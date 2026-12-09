/**
 * Recuperação de carrinho abandonado via WhatsApp (Twilio subaccount dedicada).
 *
 * - Roda EM PARALELO ao fluxo de e-mail (recover-abandoned-checkout).
 * - 2 estágios: 15min e 24h após criação do checkout.
 * - Fontes: checkout_sessions (Stripe/cartão) + asaas_payments (PIX).
 * - Respeita silêncio 22h-08h BRT APENAS no estágio 24h (estágio 15min é continuação de interação ativa e ignora quiet hours).
 * - Pula clientes já ativos/trial (mesma lógica do fluxo de e-mail).
 * - Usa subaccount Twilio separada → NÃO interfere no número da Aura.
 * - Dedup cross-source por telefone normalizado dentro do mesmo estágio.
 *
 * Cron sugerido: a cada 5 minutos.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { normalizeBrazilianPhone, getPhoneVariations } from "../_shared/zapi-client.ts";
import { sendRecoveryTemplate } from "../_shared/twilio-recovery-client.ts";
import { loadWooviCommitmentSets, hasLiveWooviCommitment } from "../_shared/woovi-recovery-guard.ts";
import { checkTasterEligibility, isTasterEnabled } from "../_shared/taster.ts";
import { skipHumanTakeover } from "./human-takeover.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ContentSids dos templates aprovados na subaccount
// Estágio 1: recuperacao_checkout_5min (texto, {{1}} = nome) — substitui HX988544a4...
const TEMPLATE_15MIN = "HX6d9a0bda6dad14e72017547b0deb51ba";
// Estágio 2: recuperacao_checkout_24hs (texto, {{1}} = nome) — substitui HX8d40a27b...
// ATENÇÃO: SID tem 34 caracteres (HX + 32). O valor anterior estava truncado
// (HX5f0f3dffb5f95da970bdbfab08a2488) e a Twilio devolvia 20422 Invalid Parameter
// em 100% dos envios do 2º contato desde 21/08.
const TEMPLATE_24H = "HX50f03fdffb5195da970bdbfab08a2488";


// Cutoff de ativação: só dispara WhatsApp para checkouts criados a partir desta data.
// Todo backlog anterior fica restrito ao fluxo de e-mail (recover-abandoned-checkout).
const WHATSAPP_RECOVERY_CUTOFF = "2026-05-24T00:00:00Z";

interface StageConfig {
  stage: 1 | 2 | 3 | 4;
  label: "15min" | "24h" | "copiou_20min" | "copiou_2h";
  contentSid: string;
  minAgeMinutes: number;
  sentColumn: string;
  prevSentColumn: string | null;
  utmCampaign: string;
  respectsQuietHours: boolean;
  // Coluna que marca o início da contagem do estágio.
  ageColumn: "created_at" | "pix_copied_at";
  // Trilho ao qual o estágio pertence. Nunca coexistem para o mesmo lead.
  track: "generic" | "copiou";
}

const STAGES: StageConfig[] = [
  {
    stage: 1,
    label: "15min",
    contentSid: TEMPLATE_15MIN,
    minAgeMinutes: 15,
    sentColumn: "whatsapp_recovery_15min_sent_at",
    prevSentColumn: null,
    utmCampaign: "wa_stage1_15min",
    // Continuação de interação ativa: usuário acabou de quase contratar, ainda quente.
    respectsQuietHours: false,
    ageColumn: "created_at",
    track: "generic",
  },
  {
    stage: 2,
    label: "24h",
    contentSid: TEMPLATE_24H,
    minAgeMinutes: 24 * 60,
    sentColumn: "whatsapp_recovery_24h_sent_at",
    prevSentColumn: "whatsapp_recovery_15min_sent_at",
    utmCampaign: "wa_stage2_24h",
    // Cold outreach 24h depois: respeita silêncio noturno.
    respectsQuietHours: true,
    ageColumn: "created_at",
    track: "generic",
  },
];

// ============================================================
// TRILHO "COPIOU O CÓDIGO PIX E NÃO CONCLUIU"
// ------------------------------------------------------------
// Segmento de maior intenção do funil (copiou o copia-e-cola, abriu o banco e
// travou) e o que mais perdemos. Régua ÚNICA: quem copiou recebe as mensagens
// deste trilho NO LUGAR do genérico de 15min — nunca os dois. Depois os dois
// trilhos convergem no estágio de 24h.
//
// Os ContentSids vêm de system_config.wa_copiou_templates:
//   { "m1": "HX...", "m2": "HX..." }
// Sem template aprovado pela Meta cadastrado, o trilho fica DESLIGADO e a régua
// atual segue intacta — nenhum fallback improvisado.
// ============================================================
const COPY_STAGE_DEFS: Omit<StageConfig, "contentSid">[] = [
  {
    stage: 3,
    // Nome interno mantido (colunas e histórico), mas o template aprovado pela
    // Meta é o de 15 min — a régua segue o template, não o nome.
    label: "copiou_20min",
    minAgeMinutes: 15,
    sentColumn: "wa_copiou_20min_sent_at",
    prevSentColumn: null,
    utmCampaign: "wa_copiou_20min",
    // Continuação direta da tentativa de pagamento: janela quente.
    respectsQuietHours: false,
    ageColumn: "pix_copied_at",
    track: "copiou",
  },
  {
    stage: 4,
    label: "copiou_2h",
    minAgeMinutes: 120,
    sentColumn: "wa_copiou_2h_sent_at",
    prevSentColumn: "wa_copiou_20min_sent_at",
    utmCampaign: "wa_copiou_2h",
    respectsQuietHours: true,
    ageColumn: "pix_copied_at",
    track: "copiou",
  },
  {
    // Porta B do encontro avulso de R$ 6,90: quem tentou no PIX, recebeu as
    // duas mensagens do trilho e não fechou. Sai ~6h depois do checkout (ainda
    // no mesmo dia), e só para quem o backend considera elegível.
    stage: 5,
    label: "copiou_taster",
    // Âncora na régua do PIX (m2 de 2h), não mais no genérico de 24h: antes o
    // convite ficava preso atrás dele e só saía ~48h depois, num lead frio.
    minAgeMinutes: 6 * 60,
    sentColumn: "wa_copiou_taster_sent_at",
    prevSentColumn: "wa_copiou_2h_sent_at",
    utmCampaign: "wa_copiou_taster",
    respectsQuietHours: true,
    ageColumn: "created_at",
    track: "copiou",
  },
];

async function loadCopyStages(supabase: any): Promise<StageConfig[]> {
  try {
    const { data } = await supabase
      .from("system_config")
      .select("value")
      .eq("key", "wa_copiou_templates")
      .maybeSingle();
    const v = (data?.value ?? null) as { m1?: string; m2?: string; m3?: string } | null;
    const isSid = (s: unknown) => typeof s === "string" && /^HX[0-9a-f]{32}$/i.test(s);
    if (!v || !isSid(v.m1)) return [];
    const stages: StageConfig[] = [{ ...COPY_STAGE_DEFS[0], contentSid: v.m1! }];
    // 2º contato só entra se tiver template próprio aprovado (fora da janela de 24h
    // não existe texto livre).
    if (isSid(v.m2)) stages.push({ ...COPY_STAGE_DEFS[1], contentSid: v.m2! });
    // m3 (encontro avulso de R$ 6,90) exige template aprovado E kill switch ligado.
    if (isSid(v.m3) && isSid(v.m2) && await isTasterEnabled(supabase)) {
      stages.push({ ...COPY_STAGE_DEFS[2], contentSid: v.m3! });
    }
    return stages;
  } catch {
    return [];
  }
}


// === Quiet hours: 22h-08h BRT (UTC-3) ===
function isQuietHourBRT(now: Date = new Date()): boolean {
  // BRT = UTC-3
  const brtHour = (now.getUTCHours() - 3 + 24) % 24;
  return brtHour >= 22 || brtHour < 8;
}

function firstName(name: string | null | undefined): string {
  if (!name) return "tudo bem";
  const trimmed = name.trim().split(/\s+/)[0];
  return trimmed || "tudo bem";
}

// Falhas causadas pela NOSSA infraestrutura (credencial errada, remetente mal
// configurado, parâmetro inválido, instabilidade do provedor). A mensagem nunca
// chegou ao usuário, então não pode queimar o telefone para sempre.
const INFRA_FAILURE_PATTERNS = [
  /authenticate/i,
  /could not find a channel/i,
  /invalid parameter/i,
  /unauthorized/i,
  /forbidden/i,
  /internal server error/i,
  /service unavailable/i,
  /timeout/i,
  /timed out/i,
  /network/i,
  /fetch failed/i,
  /\b5\d\d\b/,
  /content(sid)?.*not found/i,
  /template.*not found/i,
];

function isInfraFailure(message: string | null | undefined): boolean {
  if (!message) return false;
  return INFRA_FAILURE_PATTERNS.some((re) => re.test(message));
}

// Trava anti-loop: falha NÃO marca a coluna de envio, então o cron de 5 minutos
// reprocessava o mesmo lead para sempre (13.953 tentativas do estágio 24h em 8
// dias). Depois de 3 falhas no mesmo estágio, o estágio é encerrado para aquele
// registro — o erro fica gravado em whatsapp_recovery_last_error.
const MAX_STAGE_FAILURES = 3;

async function stageFailureCount(
  supabase: any,
  cfg: StageConfig,
  ref: { sessionId?: string | null; phone?: string | null },
): Promise<number> {
  try {
    // Janela de 3 dias: falha antiga de outro ciclo não deve barrar lead novo.
    const since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    let q = supabase
      .from("checkout_recovery_attempts")
      .select("error_message")
      .like("status", `wa_%stage_${cfg.stage}_failed`)
      .gte("created_at", since);

    if (ref.sessionId) {
      q = q.eq("checkout_session_id", ref.sessionId);
    } else if (ref.phone) {
      q = q.eq("phone_normalized", normalizeBrazilianPhone(ref.phone));
    } else {
      return 0;
    }
    const { data } = await q;
    // Falha de configuração nossa (SID/template inválido, 5xx) não esgota o lead:
    // corrigido o template, ele tem que voltar à fila.
    return (data || []).filter((r: any) => !isInfraFailure(r.error_message)).length;
  } catch {
    return 0;
  }
}





Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // dryRun: só mostra qual trilho cada lead receberia. Nenhum envio, nenhuma
    // marcação. Usado para validar exclusividade mútua sem tocar em ninguém.
    const reqBody = await req.json().catch(() => ({})) as Record<string, unknown>;
    const dryRun = reqBody?.dryRun === true;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log(`📱 [WA-RECOVERY] Iniciando recuperação WhatsApp (subaccount)${dryRun ? " [dryRun]" : ""}...`);


    // Kill switch (system_config.twilio_recovery_enabled). Default true.
    const { data: killCfg } = await supabase
      .from("system_config")
      .select("value")
      .eq("key", "twilio_recovery_enabled")
      .maybeSingle();
    if (killCfg && killCfg.value === false) {
      console.warn("🛑 [WA-RECOVERY] Disabled via system_config.twilio_recovery_enabled=false. Skipping.");
      return new Response(
        JSON.stringify({ status: "disabled_by_config" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Pré-busca clientes ativos / trial (skip)
    const { data: activeProfiles } = await supabase
      .from("profiles")
      .select("phone, email")
      .in("status", ["active", "trial"]);

    const activePhoneSet = new Set<string>();
    const activeEmailSet = new Set<string>();
    if (activeProfiles) {
      for (const p of activeProfiles) {
        if (p.phone) {
          for (const v of getPhoneVariations(p.phone)) activePhoneSet.add(v);
        }
        if (p.email) activeEmailSet.add(p.email.toLowerCase());
      }
    }

    // Pré-busca checkouts já pagos (defesa contra race: profile ainda não virou active
    // mas o usuário já pagou em outra sessão). Janela larga para cobrir backlog.
    const { data: completedCheckouts } = await supabase
      .from("checkout_sessions")
      .select("phone, email")
      .eq("status", "completed")
      .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

    const completedPhoneSet = new Set<string>();
    const completedEmailSet = new Set<string>();
    if (completedCheckouts) {
      for (const c of completedCheckouts) {
        if (c.phone) {
          for (const v of getPhoneVariations(c.phone)) completedPhoneSet.add(v);
        }
        if (c.email) completedEmailSet.add(c.email.toLowerCase());
      }
    }

    // Pré-busca PIX já pagos (RECEIVED/CONFIRMED): mesmo telefone/email não recebe lembrete.
    const { data: paidPix } = await supabase
      .from("asaas_payments")
      .select("customer_phone, customer_email")
      .in("status", ["RECEIVED", "CONFIRMED"])
      .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

    if (paidPix) {
      for (const p of paidPix) {
        if (p.customer_phone) {
          for (const v of getPhoneVariations(p.customer_phone)) completedPhoneSet.add(v);
        }
        if (p.customer_email) completedEmailSet.add(p.customer_email.toLowerCase());
      }
    }

    // Trilho Woovi (PIX Automático): mandato aprovado, entrada paga ou parcela
    // paga = intenção concluída, nunca abandono. A parcela do carnê não vem por
    // webhook, então sem isso quem já pagou recebia o lembrete de 15min.
    try {
      const woovi = await loadWooviCommitmentSets(supabase);
      for (const e of woovi.emails) completedEmailSet.add(e);
      for (const p of woovi.phones) completedPhoneSet.add(p);
      console.log(`💚 [WA-RECOVERY] Woovi guard: ${woovi.emails.size} e-mails / ${woovi.phones.size} telefones com compromisso.`);
    } catch (wErr) {
      console.warn("⚠️ [WA-RECOVERY] Woovi guard falhou:", wErr);
    }

    // === CAP POR TELEFONE (janela de 30 dias, não vitalício) ===
    // Conta APENAS mensagens de campanha (templates proativos: metadata.template
    // ou metadata.track). Resposta do agente dentro de uma conversa iniciada pelo
    // lead NUNCA conta — lead que responde é a mais quente; punir engajamento com
    // 30 dias de silêncio é o inverso do que queremos (caso Luciana, 04/09/2026:
    // 5 mensagens de saída em 35 min, sendo 4 respostas de conversa).
    //
    // Falhas: só banem o telefone quando o erro é atribuível ao número/usuário
    // (número inválido, destinatário inexistente, opt-out). Erro da NOSSA
    // infraestrutura (credencial Twilio, remetente mal configurado, parâmetro
    // inválido, 5xx) nunca bane — foi falha nossa, a mensagem nem chegou.
    const lifetimeBannedPhones = new Set<string>();
    const CAP_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
    const CAP_LIMIT = 3; // templates proativos por número em 30 dias
    const capWindowStart = new Date(Date.now() - CAP_WINDOW_MS).toISOString();

    const { data: outboundLog } = await supabase
      .from("recovery_messages")
      .select("phone, metadata")
      .eq("direction", "out")
      .eq("sent_by_admin", false)
      .gte("created_at", capWindowStart);
    if (outboundLog) {
      const counts = new Map<string, number>();
      for (const m of outboundLog) {
        if (!m.phone) continue;
        const meta = (m.metadata ?? {}) as Record<string, unknown>;
        const isCampaign = !!(meta.template || meta.track || meta.content_sid);
        if (!isCampaign) continue; // resposta de conversa: não conta
        const norm = normalizeBrazilianPhone(m.phone);
        counts.set(norm, (counts.get(norm) ?? 0) + 1);
      }
      for (const [norm, c] of counts) {
        if (c >= CAP_LIMIT) {
          for (const v of getPhoneVariations(norm)) lifetimeBannedPhones.add(v);
        }
      }
    }

    const { data: failedAttempts } = await supabase
      .from("checkout_recovery_attempts")
      .select("phone_normalized, error_message")
      .like("status", "wa_%failed")
      .not("phone_normalized", "is", null);
    let infraSkipped = 0;
    if (failedAttempts) {
      for (const a of failedAttempts) {
        if (!a.phone_normalized) continue;
        if (isInfraFailure(a.error_message)) {
          infraSkipped++;
          continue;
        }
        for (const v of getPhoneVariations(a.phone_normalized)) lifetimeBannedPhones.add(v);
      }
    }

    // === CONVERSA ATIVA: pausa, não bane ===
    // Lead que trocou mensagem com o agente nas últimas 48h não recebe template
    // do estágio seguinte agora — mas o estágio NÃO é fechado (nada de *_sent_at),
    // então volta a ser avaliado nas rodadas seguintes.
    const activeConversationPhones = new Set<string>();
    {
      const since48h = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
      const { data: inbound } = await supabase
        .from("recovery_messages")
        .select("phone")
        .eq("direction", "in")
        .gte("created_at", since48h);
      for (const m of inbound || []) {
        if (!m.phone) continue;
        for (const v of getPhoneVariations(normalizeBrazilianPhone(m.phone))) {
          activeConversationPhones.add(v);
        }
      }
    }

    console.log(
      `🚫 [WA-RECOVERY] Cap 30d (${CAP_LIMIT} templates): ${lifetimeBannedPhones.size} variações banidas ` +
      `(${infraSkipped} falhas de infraestrutura ignoradas). ` +
      `💬 conversa ativa 48h: ${activeConversationPhones.size} variações em pausa.`,
    );



    const totals = {
      sent: 0,
      failed: 0,
      skipped: 0,
      by_stage: {} as Record<string, number>,
    };

    // === TRILHO "COPIOU" PRIMEIRO ===
    // Precisa rodar antes do genérico: ao entrar neste trilho o lead tem o
    // estágio de 15min fechado com motivo próprio, garantindo que os dois
    // trilhos nunca disparem em paralelo.
    const copyStages = await loadCopyStages(supabase);
    if (copyStages.length === 0) {
      console.log("⏸️ [WA-COPIOU] Trilho desligado: nenhum ContentSid aprovado em system_config.wa_copiou_templates.");
    }
    const dryRunReport: any[] = [];
    for (const cfg of copyStages) {
      const contactedThisStage = new Set<string>();
      const rc = await processCopyStage(
        supabase,
        cfg,
        activeEmailSet,
        activePhoneSet,
        completedEmailSet,
        completedPhoneSet,
        contactedThisStage,
        lifetimeBannedPhones,
        activeConversationPhones,

        dryRun,
        dryRunReport,
      );
      totals.sent += rc.sent;
      totals.failed += rc.failed;
      totals.skipped += rc.skipped;
      totals.by_stage[`copiou_${cfg.label}`] = rc.sent;
    }

    if (dryRun) {
      console.log("🧪 [WA-RECOVERY] dryRun: nenhum envio real, trilho genérico não avaliado.");
      return new Response(
        JSON.stringify({
          status: "dry_run",
          copy_track_enabled: copyStages.length > 0,
          copy_stages: copyStages.map((c) => c.label),
          candidates: dryRunReport,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    for (const cfg of STAGES) {
      // Set compartilhado de telefones contatados neste ciclo (dedup cross-source).
      const contactedThisStage = new Set<string>();

      const r1 = await processStage(
        supabase,
        cfg,
        activeEmailSet,
        activePhoneSet,
        completedEmailSet,
        completedPhoneSet,
        contactedThisStage,
        lifetimeBannedPhones,
        activeConversationPhones,
        copyStages.length > 0,

      );

      const r2 = await processStageAsaas(
        supabase,
        cfg,
        activeEmailSet,
        activePhoneSet,
        completedEmailSet,
        completedPhoneSet,
        contactedThisStage,
        lifetimeBannedPhones,
        activeConversationPhones,

      );
      totals.sent += r1.sent + r2.sent;
      totals.failed += r1.failed + r2.failed;
      totals.skipped += r1.skipped + r2.skipped;
      totals.by_stage[`stripe_${cfg.label}`] = r1.sent;
      totals.by_stage[`pix_${cfg.label}`] = r2.sent;
    }


    console.log(
      `✅ [WA-RECOVERY] Finalizado — sent=${totals.sent} failed=${totals.failed} skipped=${totals.skipped}`,
      totals.by_stage,
    );

    return new Response(JSON.stringify({ status: "completed", ...totals }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("❌ [WA-RECOVERY] Erro fatal:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: error instanceof Error ? error.message : String(error),
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});

async function processStage(
  supabase: any,
  cfg: StageConfig,
  activeEmailSet: Set<string>,
  activePhoneSet: Set<string>,
  completedEmailSet: Set<string>,
  completedPhoneSet: Set<string>,
  contactedThisStage: Set<string>,
  lifetimeBannedPhones: Set<string>,
  activeConversationPhones: Set<string>,
  copyTrackEnabled = false,

): Promise<{ sent: number; failed: number; skipped: number }> {
  const now = Date.now();
  const createdBefore = new Date(now - cfg.minAgeMinutes * 60 * 1000).toISOString();

  if (cfg.respectsQuietHours && isQuietHourBRT()) {
    console.log(`🌙 [WA stage ${cfg.label}] quiet hours 22h-08h BRT, pulando este estágio.`);
    return { sent: 0, failed: 0, skipped: 0 };
  }

  let query = supabase
    .from("checkout_sessions")
    .select("id, phone, name, plan, email, payment_method")
    .eq("status", "created")
    .not("phone", "is", null)
    .gte("created_at", WHATSAPP_RECOVERY_CUTOFF)
    .lt("created_at", createdBefore)
    .is(cfg.sentColumn, null)
    .limit(50);

  // Quem copiou o código PIX pertence ao trilho específico (20min/2h). O
  // genérico dispara em 15min, então sem este filtro ele sairia primeiro e
  // anularia o trilho. No estágio de 24h os dois trilhos convergem.
  if (copyTrackEnabled && cfg.stage === 1) {
    query = query.is("pix_copied_at", null);
  }

  if (cfg.prevSentColumn) {
    query = query.not(cfg.prevSentColumn, "is", null);
  }


  const { data: rows, error } = await query;
  if (error) {
    console.error(`❌ [WA stage ${cfg.label}] Query error:`, error);
    return { sent: 0, failed: 0, skipped: 0 };
  }
  if (!rows || rows.length === 0) {
    return { sent: 0, failed: 0, skipped: 0 };
  }

  console.log(`📋 [WA stage ${cfg.label}] ${rows.length} candidatos.`);

  // Dedup por phone
  const byKey = new Map<string, typeof rows[number]>();
  for (const s of rows) {
    const key = s.phone || s.email || `__${s.id}`;
    if (!byKey.has(key)) byKey.set(key, s);
  }

  let sent = 0, failed = 0, skipped = 0;

  for (const session of byKey.values()) {
    try {
      if (!session.phone) {
        await markSkipped(supabase, session.id, cfg, "no_phone");
        skipped++;
        continue;
      }

      if (await skipHumanTakeover(supabase, getPhoneVariations(session.phone), cfg.stage, session.id)) {
        skipped++;
        continue;
      }

      // Skip clientes já ativos
      if (session.email && activeEmailSet.has(session.email.toLowerCase())) {
        await markSkipped(supabase, session.id, cfg, "active_customer_email");
        skipped++;
        continue;
      }
      const phoneVars = getPhoneVariations(session.phone);
      if (phoneVars.some(v => activePhoneSet.has(v))) {
        await markSkipped(supabase, session.id, cfg, "active_customer_phone");
        skipped++;
        continue;
      }

      // CONVERSA ATIVA: pausa sem fechar o estágio (volta na próxima rodada).
      if (phoneVars.some(v => activeConversationPhones.has(v))) {
        console.log(`💬 [WA stage ${cfg.label}] conversa ativa, adiando ${session.phone}.`);
        skipped++;
        continue;
      }

      // CAP 30d: telefone já recebeu templates demais na janela OU falha atribuível ao número.
      if (phoneVars.some(v => lifetimeBannedPhones.has(v))) {
        await markSkipped(supabase, session.id, cfg, "phone_window_cap");
        skipped++;
        continue;
      }


      // Skip se já existe checkout pago para esse email/telefone (mesmo sem profile ativo)
      if (session.email && completedEmailSet.has(session.email.toLowerCase())) {
        await markSkipped(supabase, session.id, cfg, "already_paid_email");
        skipped++;
        continue;
      }
      if (phoneVars.some(v => completedPhoneSet.has(v))) {
        await markSkipped(supabase, session.id, cfg, "already_paid_phone");
        skipped++;
        continue;
      }

      // Dedup cross-source: telefone já contatado neste estágio (ex: PIX da mesma pessoa).
      if (phoneVars.some(v => contactedThisStage.has(v))) {
        await markSkipped(supabase, session.id, cfg, "already_contacted_this_stage");
        skipped++;
        continue;
      }

      // Checagem ao vivo do trilho Woovi para PIX Automático: mandato/parcela
      // podem existir na Woovi antes de virar registro local (reconciliação é
      // assíncrona). Isso mantém o gatilho em 15 min sem falso abandono.
      if (String(session.payment_method || "").startsWith("pix")) {
        const live = await hasLiveWooviCommitment(supabase, {
          email: session.email,
          phone: session.phone,
        });
        if (live.committed) {
          await markSkipped(supabase, session.id, cfg, live.reason || "woovi_committed");
          skipped++;
          continue;
        }
      }

      const fails = await stageFailureCount(supabase, cfg, { sessionId: session.id });
      if (fails >= MAX_STAGE_FAILURES) {
        await markSkipped(supabase, session.id, cfg, `max_failures_${fails}`);
        skipped++;
        continue;
      }

      const name = firstName(session.name);

      // Templates aprovados têm apenas {{1}} = nome.
      // Botão CTA tem URL fixa (https://olaaura.com.br/v2/checkout) no próprio template.
      const result = await sendRecoveryTemplate(session.phone, cfg.contentSid, {
        "1": name,
      });

      await supabase.from("checkout_recovery_attempts").insert({
        checkout_session_id: session.id,
        phone_raw: session.phone,
        phone_normalized: normalizeBrazilianPhone(session.phone),
        status: result.success ? `wa_stage_${cfg.stage}_sent` : `wa_stage_${cfg.stage}_failed`,
        error_message: result.success ? null : (result.error || "unknown"),
        provider_response: result.response ?? null,
      });

      if (result.success) {
        await supabase.from("checkout_sessions").update({
          [cfg.sentColumn]: new Date().toISOString(),
          whatsapp_recovery_last_error: null,
        }).eq("id", session.id);
        sent++;
        for (const v of phoneVars) contactedThisStage.add(v);
        // Marca registros irmãos do MESMO telefone (duplo clique no checkout cria
        // 2 linhas quase simultâneas) para não reenviar na próxima rodada do cron.
        await markPhoneSiblings(supabase, cfg, session.phone, session.id);
        console.log(`✅ [WA stage ${cfg.label}] enviado → ${session.phone.substring(0, 6)}*** sid=${result.messageSid}`);

        // Loga outbound no inbox admin (template aprovado)
        try {
          const cleanPhone = normalizeBrazilianPhone(session.phone);
          const previewBody = `[Template ${cfg.label}] Olá ${name}, finalize sua assinatura.`;
          const nowIso = new Date().toISOString();
          await supabase.from("recovery_messages").insert({
            phone: cleanPhone,
            direction: "out",
            body: previewBody,
            message_sid: result.messageSid || null,
            sent_by_admin: false,
            metadata: {
              template: cfg.label,
              content_sid: cfg.contentSid,
              checkout_session_id: session.id,
            },
          });
          await supabase.from("recovery_conversations").upsert({
            phone: cleanPhone,
            name: session.name || null,
            last_outbound_at: nowIso,
            last_message_preview: previewBody.substring(0, 200),
            checkout_session_id: session.id,
            updated_at: nowIso,
          }, { onConflict: "phone" });
        } catch (logErr) {
          console.warn(`⚠️ [WA stage ${cfg.label}] log inbox falhou:`, logErr);
        }
      } else {
        await supabase.from("checkout_sessions").update({
          whatsapp_recovery_last_error: result.error || "unknown",
        }).eq("id", session.id);
        failed++;
        console.error(`❌ [WA stage ${cfg.label}] falhou:`, result.error);
      }
    } catch (err) {
      console.error(`❌ [WA stage ${cfg.label}] exceção:`, err);
      failed++;
    }

    await new Promise(r => setTimeout(r, 300));
  }

  return { sent, failed, skipped };
}

async function markSkipped(supabase: any, id: string, cfg: StageConfig, reason: string) {
  // Marca o estágio como "enviado" para não reavaliar nesta sequência
  await supabase.from("checkout_sessions").update({
    [cfg.sentColumn]: new Date().toISOString(),
    whatsapp_recovery_last_error: `skipped: ${reason}`,
  }).eq("id", id);

  try {
    await supabase.from("checkout_recovery_attempts").insert({
      checkout_session_id: id,
      status: `wa_stage_${cfg.stage}_skipped`,
      error_message: reason,
    });
  } catch (_) {
    // ignore
  }
}

/**
 * Fecha o estágio para os registros pendentes do MESMO telefone criados nas
 * últimas 6 horas (outras checkout_sessions e cobranças PIX). Duplo clique no
 * checkout gera 2 linhas quase simultâneas; sem isso a rodada seguinte do cron
 * reenviava o template pro mesmo lead poucos minutos depois.
 *
 * Janela de 6h de propósito: tentativa de outro dia é oportunidade nova e não
 * pode ser fechada como "duplicada" (era o que barrava leads reais).
 */
const SIBLING_WINDOW_MS = 6 * 60 * 60 * 1000;

async function markPhoneSiblings(
  supabase: any,
  cfg: StageConfig,
  phone: string,
  sessionId: string | null,
  paymentId?: string,
) {
  const nowIso = new Date().toISOString();
  const siblingSince = new Date(Date.now() - SIBLING_WINDOW_MS).toISOString();
  const vars = getPhoneVariations(phone);
  try {
    let q = supabase.from("checkout_sessions").update({
      [cfg.sentColumn]: nowIso,
      whatsapp_recovery_last_error: "skipped: duplicate_phone_sibling",
    }).in("phone", vars).is(cfg.sentColumn, null).gte("created_at", siblingSince);
    if (sessionId) q = q.neq("id", sessionId);
    await q;

    let q2 = supabase.from("asaas_payments").update({
      [cfg.sentColumn]: nowIso,
      whatsapp_recovery_last_error: "skipped: duplicate_phone_sibling",
    }).in("customer_phone", vars).is(cfg.sentColumn, null).gte("created_at", siblingSince);
    if (paymentId) q2 = q2.neq("id", paymentId);
    await q2;

  } catch (err) {
    console.warn(`⚠️ [WA stage ${cfg.label}] markPhoneSiblings falhou:`, err);
  }
}

// ============================================================
// Recuperação de PIX abandonado (asaas_payments)
// Mesma cadência e mesmos templates. Dedup cross-source via contactedThisStage.
// ============================================================
async function processStageAsaas(
  supabase: any,
  cfg: StageConfig,
  activeEmailSet: Set<string>,
  activePhoneSet: Set<string>,
  completedEmailSet: Set<string>,
  completedPhoneSet: Set<string>,
  contactedThisStage: Set<string>,
  lifetimeBannedPhones: Set<string>,
  activeConversationPhones: Set<string>,

): Promise<{ sent: number; failed: number; skipped: number }> {
  const now = Date.now();
  const createdBefore = new Date(now - cfg.minAgeMinutes * 60 * 1000).toISOString();

  if (cfg.respectsQuietHours && isQuietHourBRT()) {
    console.log(`🌙 [WA-PIX stage ${cfg.label}] quiet hours 22h-08h BRT, pulando este estágio.`);
    return { sent: 0, failed: 0, skipped: 0 };
  }

  let query = supabase
    .from("asaas_payments")
    .select("id, customer_phone, customer_name, customer_email, plan, billing_period, payment_method")
    .eq("status", "PENDING")
    .not("customer_phone", "is", null)
    .gte("created_at", WHATSAPP_RECOVERY_CUTOFF)
    .lt("created_at", createdBefore)
    .is(cfg.sentColumn, null)
    .limit(50);

  if (cfg.prevSentColumn) {
    query = query.not(cfg.prevSentColumn, "is", null);
  }

  const { data: rows, error } = await query;
  if (error) {
    console.error(`❌ [WA-PIX stage ${cfg.label}] Query error:`, error);
    return { sent: 0, failed: 0, skipped: 0 };
  }
  if (!rows || rows.length === 0) {
    return { sent: 0, failed: 0, skipped: 0 };
  }

  console.log(`📋 [WA-PIX stage ${cfg.label}] ${rows.length} candidatos.`);

  // Dedup por telefone (mesmo cliente costuma ter PIX one-time + PIX_SUBSCRIPTION).
  const byKey = new Map<string, typeof rows[number]>();
  for (const p of rows) {
    const key = p.customer_phone || p.customer_email || `__${p.id}`;
    if (!byKey.has(key)) byKey.set(key, p);
  }

  let sent = 0, failed = 0, skipped = 0;

  for (const payment of byKey.values()) {
    try {
      if (!payment.customer_phone) {
        await markSkippedAsaas(supabase, payment.id, cfg, "no_phone");
        skipped++;
        continue;
      }

      if (await skipHumanTakeover(supabase, getPhoneVariations(payment.customer_phone), cfg.stage, null)) {
        skipped++;
        continue;
      }

      if (payment.customer_email && activeEmailSet.has(payment.customer_email.toLowerCase())) {
        await markSkippedAsaas(supabase, payment.id, cfg, "active_customer_email");
        skipped++;
        continue;
      }
      const phoneVars = getPhoneVariations(payment.customer_phone);
      if (phoneVars.some(v => activePhoneSet.has(v))) {
        await markSkippedAsaas(supabase, payment.id, cfg, "active_customer_phone");
        skipped++;
        continue;
      }

      // CONVERSA ATIVA: pausa sem fechar o estágio.
      if (phoneVars.some(v => activeConversationPhones.has(v))) {
        console.log(`💬 [WA-PIX stage ${cfg.label}] conversa ativa, adiando ${payment.customer_phone}.`);
        skipped++;
        continue;
      }

      // CAP 30d: telefone já recebeu templates demais na janela OU falha atribuível ao número.
      if (phoneVars.some(v => lifetimeBannedPhones.has(v))) {
        await markSkippedAsaas(supabase, payment.id, cfg, "phone_window_cap");
        skipped++;
        continue;
      }


      if (payment.customer_email && completedEmailSet.has(payment.customer_email.toLowerCase())) {
        await markSkippedAsaas(supabase, payment.id, cfg, "already_paid_email");
        skipped++;
        continue;
      }
      if (phoneVars.some(v => completedPhoneSet.has(v))) {
        await markSkippedAsaas(supabase, payment.id, cfg, "already_paid_phone");
        skipped++;
        continue;
      }

      // Dedup cross-source: telefone já contatado por checkout_sessions OU outra cobrança PIX.
      if (phoneVars.some(v => contactedThisStage.has(v))) {
        await markSkippedAsaas(supabase, payment.id, cfg, "already_contacted_this_stage");
        skipped++;
        continue;
      }

      // Mesma guarda ao vivo: a pessoa pode ter desistido do PIX Asaas e
      // concluído pelo trilho Woovi (mandato/parcela ainda não reconciliados).
      {
        const live = await hasLiveWooviCommitment(supabase, {
          email: payment.customer_email,
          phone: payment.customer_phone,
        });
        if (live.committed) {
          await markSkippedAsaas(supabase, payment.id, cfg, live.reason || "woovi_committed");
          skipped++;
          continue;
        }
      }

      const failsPix = await stageFailureCount(supabase, cfg, { phone: payment.customer_phone });
      if (failsPix >= MAX_STAGE_FAILURES) {
        await markSkippedAsaas(supabase, payment.id, cfg, `max_failures_${failsPix}`);
        skipped++;
        continue;
      }

      const name = firstName(payment.customer_name);

      const result = await sendRecoveryTemplate(payment.customer_phone, cfg.contentSid, {
        "1": name,
      });

      await supabase.from("checkout_recovery_attempts").insert({
        // sem checkout_session_id (origem PIX); referência via provider_response.
        checkout_session_id: null,
        phone_raw: payment.customer_phone,
        phone_normalized: normalizeBrazilianPhone(payment.customer_phone),
        status: result.success
          ? `wa_pix_stage_${cfg.stage}_sent`
          : `wa_pix_stage_${cfg.stage}_failed`,
        error_message: result.success ? null : (result.error || "unknown"),
        provider_response: {
          source: "asaas_payments",
          asaas_payment_id: payment.id,
          plan: payment.plan,
          billing_period: payment.billing_period,
          payment_method: payment.payment_method,
          twilio: result.response ?? null,
        },
      });

      if (result.success) {
        await supabase.from("asaas_payments").update({
          [cfg.sentColumn]: new Date().toISOString(),
          whatsapp_recovery_last_error: null,
        }).eq("id", payment.id);
        sent++;
        for (const v of phoneVars) contactedThisStage.add(v);
        console.log(`✅ [WA-PIX stage ${cfg.label}] enviado → ${payment.customer_phone.substring(0, 6)}*** sid=${result.messageSid}`);
        await markPhoneSiblings(supabase, cfg, payment.customer_phone, null, payment.id);

        // Loga outbound no inbox admin.
        try {
          const cleanPhone = normalizeBrazilianPhone(payment.customer_phone);
          const previewBody = `[Template ${cfg.label} • PIX] Olá ${name}, finalize sua assinatura.`;
          const nowIso = new Date().toISOString();
          await supabase.from("recovery_messages").insert({
            phone: cleanPhone,
            direction: "out",
            body: previewBody,
            message_sid: result.messageSid || null,
            sent_by_admin: false,
            metadata: {
              template: cfg.label,
              content_sid: cfg.contentSid,
              source: "asaas_payments",
              asaas_payment_id: payment.id,
              plan: payment.plan,
              billing_period: payment.billing_period,
            },
          });
          await supabase.from("recovery_conversations").upsert({
            phone: cleanPhone,
            name: payment.customer_name || null,
            last_outbound_at: nowIso,
            last_message_preview: previewBody.substring(0, 200),
            // checkout_session_id fica null (origem PIX) — UI deve cair no fallback de metadata.
            updated_at: nowIso,
          }, { onConflict: "phone" });
        } catch (logErr) {
          console.warn(`⚠️ [WA-PIX stage ${cfg.label}] log inbox falhou:`, logErr);
        }
      } else {
        await supabase.from("asaas_payments").update({
          whatsapp_recovery_last_error: result.error || "unknown",
        }).eq("id", payment.id);
        failed++;
        console.error(`❌ [WA-PIX stage ${cfg.label}] falhou:`, result.error);
      }
    } catch (err) {
      console.error(`❌ [WA-PIX stage ${cfg.label}] exceção:`, err);
      failed++;
    }

    await new Promise(r => setTimeout(r, 300));
  }

  return { sent, failed, skipped };
}

async function markSkippedAsaas(supabase: any, id: string, cfg: StageConfig, reason: string) {
  await supabase.from("asaas_payments").update({
    [cfg.sentColumn]: new Date().toISOString(),
    whatsapp_recovery_last_error: `skipped: ${reason}`,
  }).eq("id", id);
}

// ============================================================
// Trilho "copiou o código PIX e não concluiu"
// ------------------------------------------------------------
// Seleção: checkout_sessions com pix_copied_at preenchido, ainda em `created`.
// Exclusividade mútua com o genérico:
//   • entrada no trilho exige whatsapp_recovery_15min_sent_at IS NULL
//     (se o genérico já saiu, o lead segue na régua antiga);
//   • ao enviar a 1ª mensagem daqui, fechamos whatsapp_recovery_15min_sent_at
//     com motivo `skipped: trilho_copiou` — o genérico de 15min nunca sai.
// Convergência: como o 15min fica marcado, o estágio de 24h (que exige o 15min
// preenchido) continua valendo para todos.
// ============================================================
async function processCopyStage(
  supabase: any,
  cfg: StageConfig,
  activeEmailSet: Set<string>,
  activePhoneSet: Set<string>,
  completedEmailSet: Set<string>,
  completedPhoneSet: Set<string>,
  contactedThisStage: Set<string>,
  lifetimeBannedPhones: Set<string>,
  activeConversationPhones: Set<string>,

  dryRun: boolean,
  dryRunReport: any[],
): Promise<{ sent: number; failed: number; skipped: number }> {
  const copiedBefore = new Date(Date.now() - cfg.minAgeMinutes * 60 * 1000).toISOString();

  if (cfg.respectsQuietHours && isQuietHourBRT()) {
    console.log(`🌙 [WA-COPIOU ${cfg.label}] quiet hours 22h-08h BRT, pulando.`);
    return { sent: 0, failed: 0, skipped: 0 };
  }

  const isTasterStage = cfg.label === "copiou_taster";

  let query = supabase
    .from("checkout_sessions")
    .select("id, phone, name, plan, email, payment_method, pix_copied_at, whatsapp_recovery_15min_sent_at")
    .eq("status", "created")
    .not("phone", "is", null)
    .gte("created_at", WHATSAPP_RECOVERY_CUTOFF)
    .is(cfg.sentColumn, null)
    .limit(50);

  if (isTasterStage) {
    // Porta B: intenção de PIX (gerou QR) basta — a marcação de cópia é bônus.
    query = query
      .in("payment_method", ["pix", "pix_auto", "pix_automatic"])
      .lt("created_at", copiedBefore);
  } else {
    query = query
      .not("pix_copied_at", "is", null)
      .lt("pix_copied_at", copiedBefore);
  }

  if (cfg.prevSentColumn) {
    query = query.not(cfg.prevSentColumn, "is", null);
  } else {
    // Entrada no trilho: nunca rouba lead que já recebeu o genérico de 15min.
    query = query.is("whatsapp_recovery_15min_sent_at", null);
  }

  const { data: rows, error } = await query;
  if (error) {
    console.error(`❌ [WA-COPIOU ${cfg.label}] Query error:`, error);
    return { sent: 0, failed: 0, skipped: 0 };
  }
  if (!rows || rows.length === 0) return { sent: 0, failed: 0, skipped: 0 };

  console.log(`📋 [WA-COPIOU ${cfg.label}] ${rows.length} candidatos.`);

  const byKey = new Map<string, any>();
  for (const s of rows) {
    const key = s.phone || s.email || `__${s.id}`;
    if (!byKey.has(key)) byKey.set(key, s);
  }

  let sent = 0, failed = 0, skipped = 0;

  for (const session of byKey.values()) {
    const phoneVars = getPhoneVariations(session.phone);
    if (await skipHumanTakeover(supabase, phoneVars, cfg.stage, session.id, dryRun, dryRunReport, cfg.label)) {
      skipped++;
      continue;
    }
    const emailKey = session.email ? session.email.toLowerCase() : null;

    // CONVERSA ATIVA: pausa sem fechar o estágio (volta na próxima rodada).
    if (!dryRun && phoneVars.some((v) => activeConversationPhones.has(v))) {
      console.log(`💬 [WA-COPIOU ${cfg.label}] conversa ativa, adiando ${session.phone}.`);
      skipped++;
      continue;
    }

    // Guardas idênticas ao trilho genérico.
    let reason: string | null = null;
    if (emailKey && activeEmailSet.has(emailKey)) reason = "active_customer_email";
    else if (phoneVars.some((v) => activePhoneSet.has(v))) reason = "active_customer_phone";
    else if (phoneVars.some((v) => lifetimeBannedPhones.has(v))) reason = "phone_window_cap";

    else if (emailKey && completedEmailSet.has(emailKey)) reason = "already_paid_email";
    else if (phoneVars.some((v) => completedPhoneSet.has(v))) reason = "already_paid_phone";
    else if (phoneVars.some((v) => contactedThisStage.has(v))) reason = "already_contacted_this_stage";

    if (!reason) {
      // Checagem ao vivo na Woovi: mandato/entrada podem estar pagos antes da
      // reconciliação local. Quem copiou e pagou não pode receber cobrança.
      try {
        const live = await hasLiveWooviCommitment(supabase, {
          email: session.email,
          phone: session.phone,
        });
        if (live.committed) reason = live.reason || "woovi_committed";
      } catch (_) { /* falha da guarda não bloqueia o trilho */ }
    }

    if (!reason) {
      const fails = await stageFailureCount(supabase, cfg, { sessionId: session.id });
      if (fails >= MAX_STAGE_FAILURES) reason = `max_failures_${fails}`;
    }

    // Porta B: só silenciosos RECENTES e só elegíveis. Quem respondeu nas
    // últimas 24h recebe a oferta dentro da conversa (Porta A), nunca por
    // template. Conversa fria (>24h sem inbound) volta a receber o convite —
    // antes QUALQUER resposta antiga descartava o lead para sempre.
    if (!reason && cfg.label === "copiou_taster") {
      const { data: convRow } = await supabase
        .from("recovery_conversations")
        .select("last_inbound_at")
        .in("phone", phoneVars)
        .not("last_inbound_at", "is", null)
        .limit(1)
        .maybeSingle();
      const lastInboundAt = convRow?.last_inbound_at ? new Date(convRow.last_inbound_at).getTime() : 0;
      if (lastInboundAt > Date.now() - 24 * 60 * 60 * 1000) {
        reason = "lead_respondeu_usa_porta_a";
      } else {
        // Já existe oferta de encontro para esse telefone → o convite já saiu.
        const { data: existingOffer } = await supabase
          .from("taster_offers")
          .select("id")
          .in("phone_normalized", phoneVars)
          .limit(1)
          .maybeSingle();
        if (existingOffer) reason = "taster_oferta_ja_existe";
      }
      if (!reason) {
        const elig = await checkTasterEligibility(supabase, {
          phone: session.phone,
          email: session.email,
          checkoutSessionId: session.id,
        });
        if (!elig.eligible) reason = `taster_${elig.reason}`;
      }
    }

    if (dryRun) {
      dryRunReport.push({
        stage: cfg.label,
        track: "copiou",
        session_id: session.id,
        would_send: !reason,
        skip_reason: reason,
        generic_15min_already_sent: !!session.whatsapp_recovery_15min_sent_at,
      });
      if (reason) skipped++; else sent++;
      continue;
    }

    if (reason) {
      await markSkipped(supabase, session.id, cfg, reason);
      skipped++;
      continue;
    }

    try {
      const name = firstName(session.name);
      const result = await sendRecoveryTemplate(session.phone, cfg.contentSid, { "1": name });

      await supabase.from("checkout_recovery_attempts").insert({
        checkout_session_id: session.id,
        phone_raw: session.phone,
        phone_normalized: normalizeBrazilianPhone(session.phone),
        status: result.success ? `wa_stage_${cfg.stage}_sent` : `wa_stage_${cfg.stage}_failed`,
        error_message: result.success ? null : (result.error || "unknown"),
        provider_response: { track: "copiou", stage: cfg.label, twilio: result.response ?? null },
      });

      if (!result.success) {
        await supabase.from("checkout_sessions").update({
          whatsapp_recovery_last_error: result.error || "unknown",
        }).eq("id", session.id);
        failed++;
        console.error(`❌ [WA-COPIOU ${cfg.label}] falhou:`, result.error);
        continue;
      }

      const nowIso = new Date().toISOString();
      const update: Record<string, unknown> = {
        [cfg.sentColumn]: nowIso,
        whatsapp_recovery_last_error: null,
      };
      // Fecha o genérico de 15min: uma régua só, dois trilhos nunca coexistem.
      if (!cfg.prevSentColumn && !session.whatsapp_recovery_15min_sent_at) {
        update.whatsapp_recovery_15min_sent_at = nowIso;
        update.whatsapp_recovery_last_error = "skipped: trilho_copiou";
      }
      await supabase.from("checkout_sessions").update(update).eq("id", session.id);

      sent++;
      for (const v of phoneVars) contactedThisStage.add(v);
      await markPhoneSiblings(supabase, cfg, session.phone, session.id);
      console.log(`✅ [WA-COPIOU ${cfg.label}] enviado → ${session.phone.substring(0, 6)}*** sid=${result.messageSid}`);

      try {
        const cleanPhone = normalizeBrazilianPhone(session.phone);
        const previewBody = `[Template ${cfg.label} • copiou PIX] Olá ${name}, o código travou no banco?`;
        await supabase.from("recovery_messages").insert({
          phone: cleanPhone,
          direction: "out",
          body: previewBody,
          message_sid: result.messageSid || null,
          sent_by_admin: false,
          metadata: {
            template: cfg.label,
            track: "copiou",
            content_sid: cfg.contentSid,
            checkout_session_id: session.id,
          },
        });
        await supabase.from("recovery_conversations").upsert({
          phone: cleanPhone,
          name: session.name || null,
          last_outbound_at: nowIso,
          last_message_preview: previewBody.substring(0, 200),
          checkout_session_id: session.id,
          updated_at: nowIso,
        }, { onConflict: "phone" });
      } catch (logErr) {
        console.warn(`⚠️ [WA-COPIOU ${cfg.label}] log inbox falhou:`, logErr);
      }
    } catch (err) {
      console.error(`❌ [WA-COPIOU ${cfg.label}] exceção:`, err);
      failed++;
    }

    await new Promise((r) => setTimeout(r, 300));
  }

  return { sent, failed, skipped };
}
