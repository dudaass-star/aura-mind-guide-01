/**
 * Agente de resposta automática para leads que responderam ao template de
 * recuperação de carrinho abandonado (subaccount Twilio de recovery).
 *
 * Fluxo (chamado fire-and-forget pelo webhook-twilio-recovery):
 *  1. Carrega config (kill switch)
 *  2. GUARD: telefone pertence a usuário ativo/trial/canceling? → pausa, NÃO responde
 *  3. Quiet hours 22-08 BRT → skip
 *  4. Conversa já bateu limite ou foi pausada → skip
 *  5. Saudação muito curta → skip
 *  6. Stop words (atendente/humano/parar) → pausa, NÃO responde
 *  7. Carrega histórico + contexto checkout + KB injetada
 *  8. Chama Lovable AI Gateway (Gemini Flash)
 *  9. Parse tags [ENVIAR_LINK]/[ESCALAR_HUMANO]/[STOP]
 * 10. Envia via Twilio subaccount, grava recovery_messages, atualiza conversa
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getPhoneVariations, normalizeBrazilianPhone } from "../_shared/zapi-client.ts";
import { classifyPixButton, handlePixButton, classifyTasterIntent, wantsSingleSessionNow, handleTasterAccept, tasterOfferAlreadySent, isBlankDoubt, phoneMatchList } from "./pix-buttons.ts";
import { isTasterTestPhone } from "../_shared/taster.ts";
import { classifyRecoveryIntentWithAI, type RecoveryIntent } from "./intent-classifier.ts";
import { isExplicitStopRequest, isHumanRequest, isLiteAcceptance } from "./retention-intents.ts";
import { recordAIUsage } from "../_shared/ai-usage.ts";
import { readHumanTakeover, shouldPauseRecovery } from "../_shared/recovery-human-takeover.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const CHECKOUT_URL = "https://olaaura.com.br/v2/checkout?utm_source=whatsapp&utm_medium=recovery_agent&utm_campaign=auto_reply";
const SUPPORT_EMAIL = "suporte@olaaura.com.br";
// `duvida_tecnica` (16 itens, quase todos sobre PIX Automático) SAIU do
// always-include: quando ela entrava em todo prompt, o agente explicava
// autorização/8º dia mesmo pra quem falou de outra coisa. Agora entra por
// relevância (palavra do lead ou contexto de "copiou o código").
const ALWAYS_CATEGORIES = [
  "preco", "garantia", "como_funciona", "pagamento", "seguranca", "beneficio",
  "objecao",
];

const HISTORY_LIMIT = 12;
const MAX_KB_ITEMS = 40;

/**
 * Valores por plano, alinhados a `src/pages/CheckoutV2.tsx` (1ª semana) e
 * `src/lib/plan-pricing.ts` (mensal). Ficam aqui pra que o agente fale sempre
 * o número do plano DAQUELE lead, em vez de número chumbado no prompt.
 */
const PLAN_VALUES: Record<string, { label: string; trial: string; monthly: string }> = {
  essencial: { label: "Essencial", trial: "6,90", monthly: "29,90" },
  direcao: { label: "Direção", trial: "9,90", monthly: "49,90" },
  transformacao: { label: "Transformação", trial: "19,90", monthly: "79,90" },
};

function normalizePlanKey(plan?: string | null): string | null {
  if (!plan) return null;
  const p = plan.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (p.includes("essencial")) return "essencial";
  if (p.includes("direcao")) return "direcao";
  if (p.includes("transforma")) return "transformacao";
  return null;
}

/**
 * O lead abriu o assunto cobrança automática / banco / autorização? Só nesse
 * caso o agente recebe a explicação completa do PIX Automático.
 */
const RE_PIX_TOPIC =
  /(pix autom|autoriza|autoriz[aá]|d[eé]bito|debitar|recorren|mandato|banco|app do banco|assinatura recorrente|cobran[cç]a autom|desconta|8[ºo]?\s*dia|oitavo dia|revoga|cart[aã]o|renova)/i;

/** O lead está pedindo o link / dizendo que vai pagar agora? */
const RE_ASK_LINK =
  /(manda(r)? o link|me manda o link|qual o link|link do checkout|onde (eu )?pago|quero (pagar|assinar|continuar|fechar)|vou pagar|como (eu )?pago|manda o c[oó]digo|reenvia)/i;

function pixTopicActive(text: string, historyTxt: string): boolean {
  if (RE_PIX_TOPIC.test(text || "")) return true;
  // Só o rabo do histórico: assunto de 5 mensagens atrás não deve reabrir aula de PIX.
  const tail = (historyTxt || "").split("\n").slice(-2).join("\n");
  return RE_PIX_TOPIC.test(tail);
}

/** Bloco de valores concretos do plano escolhido (só o mensal tem 1ª semana). */
function renderPlanValues(plan?: string | null, billing?: string | null, pixContext = false): string {
  const key = normalizePlanKey(plan);
  if (!key) {
    return `- Plano não identificado no checkout: NÃO cite valor específico. Se o lead perguntar preço, pergunte qual plano ele quer ou use a faixa da base.`;
  }
  const v = PLAN_VALUES[key];
  const isMonthly = !billing || /month|mensal/i.test(billing);
  if (!isMonthly) {
    return `- Plano: ${v.label} (ciclo ${billing}). Ciclo longo NÃO tem 1ª semana promocional: é pagamento à vista do ciclo. Valor mensal cheio de referência: R$ ${v.monthly}. Use os valores por mês do ciclo que estão na base.`;
  }
  if (!pixContext) {
    // Versão enxuta: o lead não falou de banco/autorização. Nada de 8º dia aqui.
    return [
      `- Plano: ${v.label} mensal.`,
      `- Sai HOJE (1ª semana): R$ ${v.trial}. Mensalidade depois: R$ ${v.monthly}.`,
      `- Use SOMENTE esses números. Nunca cite valor de outro plano.`,
      `- NÃO explique autorização bancária, débito automático nem "8º dia": ele não perguntou isso.`,
    ].join("\n");
  }
  const firstCharge = new Date(Date.now() + 7 * 86400000).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return [
    `- Plano: ${v.label} mensal.`,
    `- Sai HOJE (1ª semana): R$ ${v.trial}.`,
    `- Valor que o app do banco mostra como autorização (mensalidade): R$ ${v.monthly} — NÃO é cobrado hoje.`,
    `- 1º débito do valor cheio: 8º dia (por volta de ${firstCharge}). Cancelando antes, não paga nada.`,
    `- Use SOMENTE esses números. Nunca cite valor de outro plano.`,
  ].join("\n");
}


function isShortGreeting(text: string): boolean {
  const cleaned = text.trim().toLowerCase().replace(/[!.?,;]+/g, "");
  if (cleaned.length === 0) return true;
  const words = cleaned.split(/\s+/);
  if (words.length > 5) return false;
  const greetingTokens = new Set([
    "oi", "ola", "olá", "bom", "boa", "dia", "tarde", "noite",
    "obrigado", "obrigada", "obg", "vlw", "valeu", "blz", "ok",
    "sim", "beleza", "perfeito", "combinado", "certo", "entendi",
    "fechado", "tá", "ta", "tudo", "bem", "então", "entao", "isso",
    "👍", "🙏", "❤", "❤️", "👋", "🌿",
  ]);
  return words.every(w => greetingTokens.has(w) || /^[\p{Emoji}]+$/u.test(w));
}

/**
 * Lead JÁ DECIDIU: declarou intenção futura de entrar ("segunda vou fazer",
 * "ok até segunda", "depois eu assino"). Vender pra quem já disse sim é o que
 * fazia o agente bombardear cena hipotética em cima de "Ok até segunda".
 */
const RE_DECIDED = /(vou (fazer|assinar|entrar|pagar|come[çc]ar|tentar)|j[áa] vou|(na|até|ate|no|nesta|essa|dia) (segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo|semana que vem|pr[óo]xima semana|m[êe]s que vem)|depois eu (fa[çc]o|assino|vejo|entro)|amanh[ãa] eu|semana que vem eu|assim que (eu )?(receber|puder|der))/i;
const RE_OBJECTION_HINT = /(\?|caro|n[ãa]o tenho|n[ãa]o consigo|d[úu]vida|erro|problema|como|quanto|por que|porqu[êe]|golpe|confio|desisti|cancelar)/i;

function isDecided(text: string): boolean {
  const t = text.trim();
  if (t.length > 160) return false;
  if (RE_OBJECTION_HINT.test(t)) return false;
  return RE_DECIDED.test(t);
}

/**
 * Diferencia uma solicitação real de suporte de uma confirmação curta.
 * A cota limita insistência comercial; nunca pode silenciar uma pergunta
 * feita pela própria pessoa sobre plano, pagamento, acesso ou funcionamento.
 */
function isSupportRequest(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  if (!normalized || isShortGreeting(normalized)) return false;
  return normalized.includes("?") ||
    /\b(como|quando|onde|qual|quais|quanto|quantas?|por que|porque|posso|consigo|terei|tenho|tem|ter[aá]|pagar|cobran[çc]a|plano|sess[aã]o|sess[oõ]es|acesso|cancel|pix|cart[aã]o|valor|pre[çc]o|funciona|d[úu]vida|erro|problema)\b/i.test(normalized);
}


function isQuietHourBRT(start: number, end: number): boolean {
  // BRT = UTC-3
  const nowUtc = new Date();
  const brtHour = (nowUtc.getUTCHours() - 3 + 24) % 24;
  if (start === end) return false;
  if (start < end) return brtHour >= start && brtHour < end;
  // janela cruza meia-noite (ex: 22 → 8)
  return brtHour >= start || brtHour < end;
}

interface KbItem { id: string; category: string; question: string; answer: string; keywords: string[]; }

async function loadKb(supabase: any, lastInbound: string, pixContext = false): Promise<KbItem[]> {
  // Always-include base
  const { data: base } = await supabase
    .from("recovery_knowledge_base")
    .select("id, category, question, answer, keywords, priority")
    .eq("is_active", true)
    .in("category", ALWAYS_CATEGORIES)
    .order("priority", { ascending: false });

  const lowered = (lastInbound || "").toLowerCase();
  const tokens = lowered.split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 3);

  // Keyword match (fora dos always)
  const { data: matches } = await supabase
    .from("recovery_knowledge_base")
    .select("id, category, question, answer, keywords, priority")
    .eq("is_active", true)
    .not("category", "in", `(${ALWAYS_CATEGORIES.map(c => `"${c}"`).join(",")})`);

  const scored = (matches || []).map((m: any) => {
    let score = 0;
    for (const kw of (m.keywords || [])) {
      if (lowered.includes(String(kw).toLowerCase())) score += 3;
    }
    for (const t of tokens) {
      if ((m.question || "").toLowerCase().includes(t)) score += 1;
    }
    // Dúvida técnica (PIX Automático) só ganha peso quando o assunto está na mesa.
    if (m.category === "duvida_tecnica") {
      if (!pixContext && score < 3) score = 0;
      else if (pixContext && score > 0) score += 2;
    }
    return { item: m, score };
  }).filter((x: any) => x.score > 0)
    .sort((a: any, b: any) => b.score - a.score)
    .slice(0, pixContext ? 6 : 5)

    .map((x: any) => x.item);

  const merged: KbItem[] = [...(base || []), ...scored].slice(0, MAX_KB_ITEMS);
  // dedupe por id
  const seen = new Set<string>();
  return merged.filter(m => { if (seen.has(m.id)) return false; seen.add(m.id); return true; });
}

function renderKb(items: KbItem[]): string {
  return items.map(it => `- (${it.category}) ${it.question}\n  → ${it.answer}`).join("\n");
}

/**
 * Vitrine de valor em 3 níveis de desejo (regra: memória e conveniência são
 * pressupostos, não argumentos de venda — o lead já espera isso).
 *  - A "CENAS QUE GERAM DESEJO": o que a pessoa QUER pra si. É daqui que o
 *    agente escolhe, sempre.
 *  - B "PROVAS DE APOIO": conforto/prova — só como reforço de uma cena A.
 *  - C "PRESSUPOSTOS": só se o lead perguntar diretamente.
 * Itens já citados no histórico são marcados como "JÁ CITADO" (anti-repetição).
 */
type Tier = "A" | "B" | "C";
const VALUE_SHOWCASE: { id: string; tier: Tier; text: string; probe: RegExp }[] = [
  // ---- NÍVEL A — cenas que geram desejo ----
  {
    id: "encontro",
    tier: "A",
    text: "Encontro guiado de 45 minutos, marcado pra hoje à noite se você quiser: você marca a hora no app Olá Aura e, naquele horário, o encontro começa ali. Quarenta e cinco minutos só seus, sem espera de semanas, sem sala de espera, sem ter que contar sua vida do começo. Ela puxa o fio de onde parou, vai fundo no que está travando de verdade — e você sai dali com uma leitura do que está acontecendo e um caminho concreto pra semana, escrito, guardado no seu espaço. Não é o bate-papo do dia a dia.",
    probe: /45\s*min|sess(ão|ao|ões|oes)|encontro guiado/i,
  },
  {
    id: "meditacao",
    tier: "A",
    text: "Meditação guiada na hora exata em que aperta: 23h, você deitada sem conseguir desligar a cabeça, escreve pra ela que não consegue dormir — e em segundos chega um áudio, a voz dela te conduzindo, respiração por respiração, até o corpo soltar. Não é link pra procurar depois, não é abrir outro app: é um áudio feito pra aquele momento, pra sono, ansiedade, medo, culpa, cansaço. Você escuta e dorme.",
    probe: /medita/i,
  },
  {
    id: "jornada",
    tier: "A",
    text: "Uma trilha sua, com episódio novo chegando toda semana: sobre o que VOCÊ está vivendo agora — ansiedade, sono, propósito, autoestima, relacionamento — em pedaços curtos no app Olá Aura que conversam com o que você contou. Ela te conduz no seu ritmo, e uma semana depois você olha pra trás e percebe que entendeu algo que antes só doía. Na semana seguinte tem mais.",
    probe: /jornada|trilha|epis[oó]dio/i,
  },

  // ---- NÍVEL B — provas de apoio (reforço, nunca argumento principal) ----
  {
    id: "audio",
    tier: "B",
    text: "Você pode responder por áudio quando não dá pra digitar — no carro, na fila, deitado — e ela escuta, às vezes responde por áudio também.",
    probe: /\báudio\b|\baudio\b/i,
  },
  {
    id: "madrugada",
    tier: "B",
    text: "Sem horário comercial e sem fila: responde em minutos, de madrugada ou fim de semana.",
    probe: /madrugada|3h|24\/7|24 horas|qualquer hora/i,
  },
  {
    id: "portal",
    tier: "B",
    text: "Seu espaço no site (olaaura.com.br/meu-espaco) guarda histórico dos encontros, insights, meditações recebidas e jornadas em curso. Login sem senha.",
    probe: /meu-espaco|meu espaço|portal/i,
  },
  // ---- NÍVEL C — pressupostos (só se o lead perguntar) ----
  {
    id: "memoria",
    tier: "C",
    text: "Ela lembra do que você contou — não te faz recomeçar do zero nem repetir sua vida. (Isso o lead já espera; não use como argumento de venda, só se ele perguntar.)",
    probe: /lembra|memór|memor/i,
  },
];

function renderValueShowcase(historyTxt: string): string {
  const block = (tier: Tier, title: string, note: string) => {
    const items = VALUE_SHOWCASE.filter(v => v.tier === tier).map(v => {
      const used = v.probe.test(historyTxt);
      return `- ${v.text}${used ? "  [JÁ CITADO — não repita]" : ""}`;
    });
    return `${title} (${note}):\n${items.join("\n")}`;
  };
  return [
    block("A", "NÍVEL A — CENAS QUE GERAM DESEJO", "escolha UMA destas, sempre em cena e no presente"),
    "",
    block("B", "NÍVEL B — PROVAS DE APOIO", "só como reforço de uma cena do nível A, nunca sozinho"),
    "",
    block("C", "NÍVEL C — PRESSUPOSTOS (NÃO VENDA)", "o lead já espera isso; só mencione se ELE perguntar"),
  ].join("\n");
}

/**
 * PROVAS DE CONSTRUÇÃO — munição para a pergunta "é robô? é tipo ChatGPT?".
 * Cada item mostra que a Aura é de outra categoria: metodologia, treino,
 * estrutura de condução, voz própria e iniciativa. Tudo aqui é verdade do que
 * ela já faz hoje; nunca inflar nem inventar número novo.
 */
const AURA_BUILD_PROOFS: string[] = [
  "Ela tem metodologia por trás: a condução é baseada em logoterapia — presença, sentido e movimento. Não é resposta improvisada, é um caminho conduzido.",
  "Ela foi treinada e é ajustada continuamente sobre conversas reais de acompanhamento emocional em português, com revisão humana do que funciona e do que não funciona.",
  "Ela conduz encontros guiados de 45 minutos com estrutura de verdade: abertura, exploração, uma releitura do que você trouxe e um fecho com caminho escrito no seu espaço. Chat comum não conduz nada, só responde.",
  "Ela tem voz própria: fala por áudio, conduz meditação na hora em que aperta e entrega um episódio novo da sua trilha toda semana.",
  "Ela vive no app Olá Aura (olaaura.com.br/meu-espaco, sem senha e sem loja de aplicativos) e toma iniciativa: te avisa do encontro marcado, volta no assunto que ficou aberto e aparece quando faz sentido — você não precisa ir atrás dela.",
];

/**
 * Cooldown de cena: se a ÚLTIMA mensagem nossa já trouxe uma cena da vitrine,
 * a próxima responde só o que foi perguntado. Sem isso o agente empilhava cena
 * em cima de cena e parecia robô.
 */
function sceneUsedRecently(historyAsc: { direction: string; body?: string | null }[]): boolean {
  for (let i = historyAsc.length - 1; i >= 0; i--) {
    if (historyAsc[i].direction !== "out") continue;
    const b = historyAsc[i].body || "";
    return VALUE_SHOWCASE.some(v => v.tier === "A" && v.probe.test(b)) ||
      /45 minutos|encontro guiado|medita|trilha|epis[óo]dio/i.test(b);
  }
  return false;
}




/**
 * Retorna o perfil do telefone quando ele JÁ é cliente (ativo/trial/canceling/past_due).
 * Antes isso derrubava a execução (`skip: active_user`) e o cliente ficava sem
 * resposta nenhuma — agora só muda o modo do agente para SUPORTE.
 */
async function getCustomer(supabase: any, phone: string): Promise<{ status: string; name: string | null; plan: string | null } | null> {
  const variations = getPhoneVariations(phone);
  const { data } = await supabase
    .from("profiles")
    .select("id, status, name, plan")
    .in("phone", variations)
    .in("status", ["active", "trial", "canceling", "past_due"])
    .limit(1)
    .maybeSingle();
  return data ? { status: data.status, name: data.name ?? null, plan: data.plan ?? null } : null;
}

async function sendTwilioFreeText(phone: string, text: string): Promise<{ ok: boolean; sid?: string; error?: string }> {
  const sid = Deno.env.get("TWILIO_RECOVERY_ACCOUNT_SID");
  const token = Deno.env.get("TWILIO_RECOVERY_AUTH_TOKEN");
  const from = Deno.env.get("TWILIO_RECOVERY_FROM");
  if (!sid || !token || !from) return { ok: false, error: "twilio_recovery_secrets_missing" };
  const fromFormatted = from.startsWith("whatsapp:") ? from : `whatsapp:${from}`;
  const toFormatted = `whatsapp:+${normalizeBrazilianPhone(phone)}`;
  const basic = btoa(`${sid}:${token}`);
  const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { "Authorization": `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ To: toFormatted, From: fromFormatted, Body: text }),
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) return { ok: false, error: json?.message || `HTTP ${resp.status}` };
  return { ok: true, sid: json?.sid };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const payload = await req.json().catch(() => ({}));
    const { phone: rawPhone, inbound_text, flush_pending, preview } = payload || {};
    // preview = gera a resposta e devolve no retorno, SEM enviar no WhatsApp
    // nem gravar no histórico. Usado para conferir o texto antes de mandar.
    const previewMode = preview === true;

    // ─── Modo cron: responde o que chegou durante o horário silencioso ───
    // Sem isso, mensagem de madrugada era descartada e nunca voltava.
    if (flush_pending) {
      const { data: pendentes } = await supabase
        .from("recovery_conversations")
        .select("phone, pending_inbound")
        .not("pending_reply_at", "is", null)
        .limit(50);
      let flushed = 0;
      for (const p of pendentes || []) {
        try {
          if (shouldPauseRecovery(await readHumanTakeover(supabase, getPhoneVariations(p.phone)))) continue;
        } catch (error) {
          console.warn("[recovery-agent] leitura da pausa humana falhou:", error);
        }
        await supabase.from("recovery_conversations")
          .update({ pending_reply_at: null, pending_inbound: null })
          .eq("phone", p.phone);
        try {
          await supabase.functions.invoke("recovery-agent", {
            body: { phone: p.phone, inbound_text: p.pending_inbound || "" },
          });
          flushed++;
        } catch (e) {
          console.error("[recovery-agent] flush falhou para", p.phone.slice(0, 6) + "***", e);
        }
      }
      console.log(`[recovery-agent] flush_pending: ${flushed}/${(pendentes || []).length}`);
      return new Response(JSON.stringify({ ok: true, flushed }), { status: 200, headers: corsHeaders });
    }

    if (!rawPhone || typeof rawPhone !== "string") {
      return new Response(JSON.stringify({ skipped: "missing_phone" }), { status: 200, headers: corsHeaders });
    }
    const phone = rawPhone.replace(/\D/g, "");
    let text = (inbound_text || "").toString();

    // 1. Config + kill switch
    const { data: cfg } = await supabase.from("recovery_agent_config").select("*").eq("id", 1).maybeSingle();
    if (!cfg || !cfg.enabled) {
      console.log(`[recovery-agent] disabled (cfg.enabled=${cfg?.enabled})`);
      return new Response(JSON.stringify({ skipped: "disabled" }), { status: 200, headers: corsHeaders });
    }

    // Tomada humana precede suporte, fila, fast paths e pausas automáticas.
    if (!previewMode) {
      try {
        if (shouldPauseRecovery(await readHumanTakeover(supabase, getPhoneVariations(phone)))) {
          return new Response(JSON.stringify({ skipped: "human_takeover" }), { status: 200, headers: corsHeaders });
        }
      } catch (error) {
        console.warn("[recovery-agent] leitura da pausa humana falhou:", error);
      }
    }

    // 2. Já é cliente? Não cala mais — muda para modo SUPORTE (sem venda, sem link).
    const customer = await getCustomer(supabase, phone);
    let planSupportFacts = "";
    if (customer) {
      const { data: plans } = await supabase
        .from("plan_configs")
        .select("plan_id, name, price_monthly_cents, sessions_per_month, session_duration_minutes")
        .order("price_monthly_cents", { ascending: true });
      if (plans?.length) {
        planSupportFacts = plans.map((plan: {
          plan_id: string;
          name: string;
          price_monthly_cents: number;
          sessions_per_month: number;
          session_duration_minutes: number;
        }) => `- ${plan.name}: R$ ${(plan.price_monthly_cents / 100).toFixed(2).replace(".", ",")}/mês, ${plan.sessions_per_month} encontro(s) guiado(s) de ${plan.session_duration_minutes} minutos por mês.`).join("\n");
      }
    }

    // 3. Quiet hours: só vale para iniciativa NOSSA. Quem escreveu pra nós agora
    //    (reativo a um contato nosso das últimas 24h, ou com o PIX na mão) é
    //    respondido na hora — está acordado, no banco, decidindo a compra.
    // Prévia nunca entra em fila nem altera estado por horário silencioso.
    if (!previewMode && isQuietHourBRT(cfg.silent_hours_start, cfg.silent_hours_end)) {
      let reactive = false;
      try {
        const since24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
        const { data: lastOut } = await supabase
          .from("recovery_messages")
          .select("created_at")
          .eq("phone", phone).eq("direction", "out")
          .gte("created_at", since24h)
          .order("created_at", { ascending: false }).limit(1).maybeSingle();
        reactive = !!lastOut;
        if (!reactive) {
          const { data: ckQ } = await supabase
            .from("checkout_sessions")
            .select("pix_copied_at")
            .in("phone", getPhoneVariations(phone))
            .not("pix_copied_at", "is", null)
            .gte("pix_copied_at", since24h)
            .order("pix_copied_at", { ascending: false }).limit(1).maybeSingle();
          reactive = !!ckQ?.pix_copied_at;
        }
      } catch (e) {
        console.warn("[recovery-agent] check reativo falhou:", (e as Error)?.message);
      }

      if (!reactive) {
        // Enfileira SEM perder o que já estava pendente (antes o último texto
        // sobrescrevia as perguntas de verdade).
        const { data: prevPend } = await supabase
          .from("recovery_conversations")
          .select("pending_inbound")
          .eq("phone", phone).maybeSingle();
        const merged = [prevPend?.pending_inbound, text].filter(Boolean).join("\n").slice(-1000);
        await supabase.from("recovery_conversations").update({
          pending_reply_at: new Date().toISOString(),
          pending_inbound: merged,
          updated_at: new Date().toISOString(),
        }).eq("phone", phone);
        console.log("[recovery-agent] quiet_hours → enfileirado");
        return new Response(JSON.stringify({ skipped: "quiet_hours", queued: true }), { status: 200, headers: corsHeaders });
      }
      console.log("[recovery-agent] quiet_hours ignorado: inbound reativo (responde na hora)");
    }


    // 4. Conversa
    const { data: conv } = await supabase
      .from("recovery_conversations")
      .select("phone, auto_reply_count, needs_human, auto_paused_reason, checkout_session_id, name, last_inbound_at, last_bot_reply_at")
      .eq("phone", phone).maybeSingle();

    // Pedido de experimentar (clique do template / "quero a sessão avulsa") fura
    // QUALQUER pausa criada por nós — nunca deixamos alguém pedindo pra entrar sem resposta.
    // Só pedido explícito de parar / recusa continua sendo respeitado.
    const tasterFastPath = !previewMode && (!!classifyTasterIntent(text) || wantsSingleSessionNow(text));

    // Aceite do Lite é contextual: "Life" só vale como Lite quando uma oferta
    // Lite foi realmente entregue recentemente para este telefone.
    let liteAttempt: { profile_user_id?: string | null; created_at?: string | null } | null = null;
    if (isLiteAcceptance(text)) {
      const since30d = new Date(Date.now() - 30 * 86400000).toISOString();
      const { data } = await supabase
        .from("dunning_attempts")
        .select("profile_user_id, created_at")
        .in("phone_resolved", phoneMatchList(phone))
        .eq("offer_tier", "lite")
        .in("delivery_status", ["sent", "delivered", "read"])
        .gte("created_at", since30d)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      liteAttempt = data || null;
    }
    const liteFastPath = !!liteAttempt?.profile_user_id;

    // Pausas definitivas: só quando o próprio lead pediu para parar / recusou.
    const HARD_PAUSES = ["user_requested_human", "lead_declined"];
    if (conv?.needs_human && HARD_PAUSES.includes(conv?.auto_paused_reason || "") && !liteFastPath) {
      console.log(`[recovery-agent] pausa definitiva (${conv?.auto_paused_reason})`);
      return new Response(JSON.stringify({ skipped: conv?.auto_paused_reason }), { status: 200, headers: corsHeaders });
    }

    // Pausa por pergunta fora da base (escalada pro e-mail) tem VALIDADE: vale só
    // pro assunto do momento. Se a pessoa voltar depois, o agente atende de novo.
    const ESCALATION_TTL_MS = 6 * 3600 * 1000;
    const lastBotReply = conv?.last_bot_reply_at ? new Date(conv.last_bot_reply_at).getTime() : 0;
    if (conv?.needs_human && conv?.auto_paused_reason === "escalated_email" && !tasterFastPath) {
      if (lastBotReply > 0 && Date.now() - lastBotReply < ESCALATION_TTL_MS) {
        console.log("[recovery-agent] pausa temporária (escalated_email, dentro da janela)");
        return new Response(JSON.stringify({ skipped: "escalated_email" }), { status: 200, headers: corsHeaders });
      }
      console.log("[recovery-agent] escalated_email expirado → volta a atender");
      await supabase.from("recovery_conversations").update({
        needs_human: false, auto_paused_reason: null,
      }).eq("phone", phone);
    }

    // Cota de respostas: zera quando o lead reabre a conversa depois de 48h.
    // ATENÇÃO: recovery_conversations.last_inbound_at já foi sobrescrito pelo
    // webhook com a mensagem que acabou de chegar. O sinal de reabertura é o
    // inbound ANTERIOR (ou a nossa última resposta).
    let replyCount = conv?.auto_reply_count ?? 0;
    const { data: prevIn } = await supabase
      .from("recovery_messages")
      .select("created_at")
      .eq("phone", phone).eq("direction", "in")
      .order("created_at", { ascending: false })
      .range(1, 1).maybeSingle();
    const prevContact = Math.max(
      prevIn?.created_at ? new Date(prevIn.created_at).getTime() : 0,
      lastBotReply,
    );
    const reopened = prevContact > 0 && Date.now() - prevContact > 48 * 3600 * 1000;
    if (reopened && (replyCount > 0 || conv?.needs_human)) {
      replyCount = 0;
      await supabase.from("recovery_conversations").update({
        auto_reply_count: 0, needs_human: false, auto_paused_reason: null,
      }).eq("phone", phone);
      console.log("[recovery-agent] cota resetada (conversa reaberta)");
    }
    const supportRequest = isSupportRequest(text);
    const cappedSupport = !customer && replyCount >= cfg.max_auto_replies && supportRequest;
    if (!previewMode && !customer && !tasterFastPath && replyCount >= cfg.max_auto_replies && !supportRequest) {
      await supabase.from("recovery_conversations").update({
        needs_human: true, auto_paused_reason: "limit_reached", updated_at: new Date().toISOString(),
      }).eq("phone", phone);
      console.log("[recovery-agent] limit_reached (sem solicitação de suporte)");
      return new Response(JSON.stringify({ skipped: "limit_reached" }), { status: 200, headers: corsHeaders });
    }

    if (!previewMode && customer && conv?.auto_paused_reason === "limit_reached") {
      await supabase.from("recovery_conversations").update({
        needs_human: false, auto_paused_reason: null, updated_at: new Date().toISOString(),
      }).eq("phone", phone);
      console.log("[recovery-agent] limit_reached removido: cliente em modo suporte");
    }

    // 5. Mensagem só com anexo: descreve o anexo em vez de sumir.
    let mediaOnly = false;
    if (!text.trim()) {
      const { data: lastIn2 } = await supabase
        .from("recovery_messages")
        .select("media_url, body")
        .eq("phone", phone).eq("direction", "in")
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (lastIn2?.media_url) {
        mediaOnly = true;
        text = "[o lead enviou um anexo sem texto — normalmente é comprovante de pagamento ou print da tela do banco]";
      } else {
        return new Response(JSON.stringify({ skipped: "empty_inbound" }), { status: 200, headers: corsHeaders });
      }
    }

    // 5b. Mensagem curta ("ok", "obrigada") não é mais ignorada: vira resposta curta.
    let shortAck = !mediaOnly && isShortGreeting(text);

    // 5c. "Ficou uma dúvida" sem dizer qual: o agente NÃO adivinha, ele pergunta.
    let blankDoubt = !mediaOnly && isBlankDoubt(text);

    // 5d. Lead já decidiu ("segunda vou fazer"): confirma e para. Não vende.
    let decided = !mediaOnly && !blankDoubt && isDecided(text);



    // 6. Pedido real de interrupção ou atendimento humano. Uma objeção como
    // "não quero autorizar R$ 29,90" não silencia contatos futuros.
    if (isExplicitStopRequest(text) || isHumanRequest(text)) {
      await supabase.from("recovery_conversations").update({
        needs_human: true, auto_paused_reason: "user_requested_human", updated_at: new Date().toISOString(),
      }).eq("phone", phone);
      console.log("[recovery-agent] stop_word");
      return new Response(JSON.stringify({ skipped: "stop_word" }), { status: 200, headers: corsHeaders });
    }

    // 6a. Aceite inequívoco do Lite após oferta entregue: responde sem LLM,
    // reabre apenas esta conversa e usa o token seguro já existente.
    if (liteFastPath) {
      const { data: tokenRow } = await supabase
        .from("user_portal_tokens")
        .select("token")
        .eq("user_id", liteAttempt?.profile_user_id)
        .maybeSingle();
      if (!tokenRow?.token) {
        console.error("[recovery-agent] aceite Lite sem token do portal");
        return new Response(JSON.stringify({ error: "lite_token_missing" }), { status: 200, headers: corsHeaders });
      }

      const { data: liteProfile } = await supabase
        .from("profiles")
        .select("name")
        .eq("user_id", liteAttempt?.profile_user_id)
        .maybeSingle();
      const firstName = (liteProfile?.name || conv?.name || "").trim().split(/\s+/)[0] || "";
      const greeting = firstName ? `Claro, ${firstName}.` : "Claro.";
      const liteLink = `https://olaaura.com.br/cancelar?t=${tokenRow.token}&offer=lite`;
      const liteBody = `${greeting} O plano Lite fica por R$ 19,90 por mês e mantém sua conversa com a Aura. Você pode ativar por aqui:\n\n${liteLink}`;

      if (previewMode) {
        return new Response(JSON.stringify({ preview: true, body: liteBody, retention: "lite" }), {
          status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const sendLite = await sendTwilioFreeText(phone, liteBody);
      if (!sendLite.ok) {
        console.error("[recovery-agent] envio aceite Lite falhou", sendLite.error);
        return new Response(JSON.stringify({ error: "twilio_failed", details: sendLite.error }), { status: 200, headers: corsHeaders });
      }

      const nowLite = new Date().toISOString();
      await supabase.from("recovery_messages").insert({
        phone, direction: "out", body: liteBody, message_sid: sendLite.sid || null, sent_by_admin: false,
        metadata: { bot: true, retention_acceptance: "lite", dunning_offer_created_at: liteAttempt?.created_at || null },
      });
      await supabase.from("recovery_conversations").upsert({
        phone,
        last_outbound_at: nowLite,
        last_bot_reply_at: nowLite,
        last_message_preview: liteBody.slice(0, 200),
        auto_reply_count: (conv?.auto_reply_count ?? 0) + 1,
        needs_human: false,
        auto_paused_reason: null,
        pending_reply_at: null,
        pending_inbound: null,
        updated_at: nowLite,
      }, { onConflict: "phone" });
      console.log(`[recovery-agent] aceite Lite enviado phone=${phone.slice(0, 6)}***`);
      return new Response(JSON.stringify({ ok: true, sid: sendLite.sid, retention: "lite" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 7. Contexto
    const { data: history } = await supabase
      .from("recovery_messages")
      .select("direction, body, created_at, sent_by_admin, metadata")
      .eq("phone", phone)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT);
    const historyAsc = (history || []).reverse();

    // 7b. Todas as mensagens do lead desde a nossa última resposta.
    // O clique em "Ficou uma dúvida" não pode apagar o que ele já escreveu antes.
    const lastOutIdx = (() => {
      for (let i = historyAsc.length - 1; i >= 0; i--) if (historyAsc[i].direction === "out") return i;
      return -1;
    })();
    const unanswered = historyAsc
      .slice(lastOutIdx + 1)
      .filter(m => m.direction === "in")
      .map(m => (m.body || "").trim())
      .filter(Boolean);
    if (unanswered.length && !unanswered.includes(text.trim())) unanswered.push(text.trim());

    if (!mediaOnly && unanswered.length > 1) {
      // Só é "dúvida em branco" se NADA do que ele mandou disse qual é a dúvida.
      blankDoubt = unanswered.every(t => isBlankDoubt(t));
      // O modelo passa a ver o conjunto, não só o último clique.
      text = unanswered.join("\n");
      shortAck = unanswered.every(t => isShortGreeting(t));
      decided = !blankDoubt && unanswered.some(t => isDecided(t)) &&
        unanswered.every(t => isDecided(t) || isShortGreeting(t));
      console.log(`[recovery-agent] inbounds não respondidos=${unanswered.length} blankDoubt=${blankDoubt} decided=${decided}`);

    }


    let checkout: any = null;
    if (conv?.checkout_session_id) {
      const { data: ck } = await supabase
        .from("checkout_sessions")
        .select("plan, billing, name, email, created_at, pix_copied_at")
        .eq("id", conv.checkout_session_id).maybeSingle();
      checkout = ck;
    }
    if (!checkout) {
      // Clique de botão pode chegar antes de o checkout estar vinculado à conversa.
      const { data: ck2 } = await supabase
        .from("checkout_sessions")
        .select("plan, billing, name, email, created_at, pix_copied_at")
        .in("phone", getPhoneVariations(phone))
        .order("created_at", { ascending: false })
        .limit(1).maybeSingle();
      checkout = ck2 || null;
    }

    // 6b. Clique de quick reply do trilho "copiou o código PIX": resolve na hora.
    const recentOutboundForPix = historyAsc
      .filter(m => m.direction === "out")
      .slice(-2)
      .map(m => m.body || "")
      .join("\n");
    let pixIntent = classifyPixButton(text, recentOutboundForPix);

    // Camada 2: micro-classificador semântico, só quando os regex não pegaram.
    // A IA só rotula; a geração de cobrança continua determinística abaixo.
    let aiIntent: RecoveryIntent = "general_doubt";
    if (!previewMode && !pixIntent && !classifyTasterIntent(text) && !wantsSingleSessionNow(text)) {
      const lastAura = historyAsc.filter(m => m.direction === "out").slice(-1)[0]?.body || "";
      if (lastAura) {
        aiIntent = await classifyRecoveryIntentWithAI(lastAura, text);
        console.log(`[recovery-agent] ai_intent=${aiIntent}`);
        if (aiIntent === "replace_pix") pixIntent = "replace_code";
        else if (aiIntent === "already_paid") pixIntent = "already_paid";
      }
    }
    if (!previewMode && (pixIntent === "replace_code" || pixIntent === "resend_code" || pixIntent === "already_paid")) {
      const res = await handlePixButton(supabase, pixIntent, phone, checkout);
      if (res.handled && res.body) {
        const sendBtn = await sendTwilioFreeText(phone, res.body);
        const nowBtn = new Date().toISOString();
        await supabase.from("recovery_messages").insert({
          phone, direction: "out", body: res.body, message_sid: sendBtn.sid || null, sent_by_admin: false,
          metadata: { bot: true, ...(res.metadata || {}) },
        });
        await supabase.from("recovery_conversations").upsert({
          phone,
          last_outbound_at: nowBtn,
          last_bot_reply_at: nowBtn,
          last_message_preview: res.body.slice(0, 200),
          auto_reply_count: replyCount + 1,
          pending_reply_at: null,
          pending_inbound: null,
          updated_at: nowBtn,
        }, { onConflict: "phone" });
        console.log(`[recovery-agent] pix_button=${pixIntent} resolution=${res.metadata?.resolution} sent=${sendBtn.ok}`);
        return new Response(JSON.stringify({ ok: sendBtn.ok, pix_button: pixIntent, resolution: res.metadata?.resolution }), {
          status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // 6c. Encontro avulso de R$ 6,90: elegibilidade SEMPRE do backend.
    // O LLM nunca decide se pode oferecer, e nunca gera código.
    let tasterEligible = false;
    try {
      const { data: tEl } = await supabase.functions.invoke("criar-pix-taster", {
        body: { phone, email: checkout?.email ?? null, dryRun: true },
      });
      tasterEligible = tEl?.eligible === true;
    } catch (e) {
      console.warn("[recovery-agent] dryRun taster falhou:", (e as Error)?.message);
    }

    // Bypass de TESTE: telefones em system_config.taster_test_phones passam
    // pelo trilho mesmo sendo cliente ativo, senão é impossível validar ponta
    // a ponta com a própria conta. Não afeta nenhum outro número.
    const tasterTestBypass = await isTasterTestPhone(supabase, phone);

    // Pedido de pagamento único / sem autorização = pedido do encontro avulso,
    // mesmo sem o lead saber esse nome. Vale a mensagem atual e tudo que ele
    // escreveu desde a nossa última resposta.
    const singleSessionAsk = wantsSingleSessionNow(text) || unanswered.some(t => wantsSingleSessionNow(t));

    // Aceite: clique do template (Porta B), pedido de sessão única (Porta C) ou
    // "quero/bora" depois de a oferta ter saído.
    // Aceite semântico vira "short_accept": só gera se a oferta já saiu de fato.
    const tasterIntent = classifyTasterIntent(text) || (singleSessionAsk ? "single_request" : null) ||
      (aiIntent === "accept_taster" ? "short_accept" as const : null);
    if (!previewMode && (!customer || tasterTestBypass) && tasterEligible && tasterIntent) {
      const okToGenerate = tasterIntent === "button" || tasterIntent === "single_request" ||
        await tasterOfferAlreadySent(supabase, phone);
      if (okToGenerate) {
        const res = await handleTasterAccept(
          supabase, phone, checkout,
          tasterIntent === "button" ? "porta_b" : (tasterIntent === "single_request" ? "porta_c" : "porta_a"),
        );
        if (res.handled && res.body) {
          const sendT = await sendTwilioFreeText(phone, res.body);
          const nowT = new Date().toISOString();
          await supabase.from("recovery_messages").insert({
            phone, direction: "out", body: res.body, message_sid: sendT.sid || null, sent_by_admin: false,
            metadata: { bot: true, ...(res.metadata || {}) },
          });
          await supabase.from("recovery_conversations").upsert({
            phone,
            last_outbound_at: nowT,
            last_bot_reply_at: nowT,
            last_message_preview: res.body.slice(0, 200),
            auto_reply_count: replyCount + 1,
            pending_reply_at: null,
            pending_inbound: null,
            updated_at: nowT,
          }, { onConflict: "phone" });
          console.log(`[recovery-agent] taster=${tasterIntent} resolution=${res.metadata?.resolution} sent=${sendT.ok}`);
          return new Response(JSON.stringify({ ok: sendT.ok, taster: tasterIntent, resolution: res.metadata?.resolution }), {
            status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }
    }

    // PIX Automático só entra em cena se o lead abriu o assunto (mensagem atual
    // ou as 2 últimas trocas) ou se ele já copiou o código.
    const recentHistoryTxt = historyAsc.slice(-2).map(m => m.body || "").join("\n");
    const pixContext = !blankDoubt && (
      pixTopicActive(text, recentHistoryTxt) || !!checkout?.pix_copied_at || pixIntent === "conversational"
    );
    const kbItems = await loadKb(supabase, text, pixContext);


    // 8. Monta prompt
    const planTxt = checkout?.plan ? `${checkout.plan}${checkout.billing ? ` (${checkout.billing})` : ""}` : "não identificado";
    const nameTxt = conv?.name || checkout?.name || customer?.name || "alguém";
    const historyTxt = historyAsc.map(m => {
      const who = m.direction === "in" ? "Lead" : (m.sent_by_admin ? "Admin" : "Aura");
      return `${who}: ${(m.body || "[mídia]").slice(0, 300)}`;
    }).join("\n");

    // Modo SUPORTE: já é cliente. Resolve a dúvida, não vende, não manda checkout.
    const supportBlock = customer ? `
MODO SUPORTE (IMPORTANTE): esta pessoa JÁ É CLIENTE (status: ${customer.status}). NÃO venda, NÃO ofereça plano, NÃO mande link de checkout, NÃO mostre vitrine de valor.
Responda a dúvida dela de forma direta e resolutiva usando a base de conhecimento (cobrança, acesso, como usar, cancelamento).
- Plano atual cadastrado: ${customer.plan || "não identificado"}.
${planSupportFacts ? `PLANOS VIGENTES (fonte oficial):\n${planSupportFacts}` : ""}
- O encontro avulso de R$ 6,90 é uma experiência única para quem ainda não é cliente. NÃO diga que ele pode ser comprado como sessão extra por um assinante. Se a pessoa quiser mais encontros mensais, explique qual plano vigente inclui essa quantidade, sem pressionar a troca.
- Acesso e histórico: olaaura.com.br/meu-espaco (login sem senha, pelo email/telefone do cadastro).
- A conversa com a Aura acontece no app Olá Aura (olaaura.com.br/meu-espaco), não no WhatsApp. O WhatsApp serve só para avisos, lembretes e suporte.
- Cancelamento: com um toque dentro do app Olá Aura, no menu de três pontinhos → Gerenciar assinatura, sem precisar falar com ninguém. No PIX Automático também dá para revogar no app do banco.
- Se for caso de cobrança específica que você não tem como conferir, oriente o email ${SUPPORT_EMAIL} e emita [ESCALAR_HUMANO].
` : cappedSupport ? `
MODO SUPORTE APÓS COTA (IMPORTANTE): esta pessoa fez uma pergunta real depois do limite comercial. Responda SOMENTE o que ela perguntou, de forma direta e curta. NÃO venda, NÃO ofereça plano ou encontro avulso, NÃO mande link de checkout, NÃO mostre vitrine de valor e NÃO faça nova pergunta comercial.
` : "";

    const modeInstructions = customer
      ? `Responda curto (2-4 frases), humano, resolvendo o que a pessoa perguntou. Sem venda e sem cena de valor.
NUNCA responda uma dúvida que ela não formulou: se a mensagem não diz QUAL é a dúvida, apenas pergunte, em uma frase.
Termine com UMA das tags em linha separada: [ESCALAR_HUMANO] ou nenhuma.`
      : `Antes de escrever: identifique a trava real de ${nameTxt} e defina O QUE essa mensagem precisa fazer o lead entender ou sentir. Escreva com suas próprias palavras, ancorado no que ele acabou de dizer — sem abertura padrão, sem bordão, sem repetir formulação já usada no histórico.
Sua mensagem SEMPRE destrava o que ele perguntou. A cena de valor (NÍVEL A da vitrine) é CONDICIONAL, não obrigatória: só entra quando ele está em dúvida, objeção, comparação ou perguntando o que a Aura é/faz — e só quando o bloco de instrução desta mensagem autorizar. Se ele já decidiu, agradeceu, marcou um dia ou só confirmou algo, responda aquilo e PARE.
PROIBIDO MANDAR ELE IMAGINAR: nunca escreva "imagina", "pensa no dia em que", "já pensando nos primeiros dias", "vamos supor", "suponha", "quando bater a ansiedade". Cena só pode ser contada quando ancorada em algo que ELE disse (falou de sono, de ansiedade, de falta de tempo). Sem esse gancho, não conte cena nenhuma.
Nunca abra a mensagem por um item do nível C. Se as cenas A que conversam com a mensagem já estão marcadas como JÁ CITADO, aprofunde uma delas com um detalhe novo em vez de descer pra B ou C. Itens do nível B só entram como reforço de uma cena A; nunca como argumento principal.
NUNCA SE DIMINUA: não abra a mensagem por negação ("não é...", "não faz...", "não substitui..."), não se posicione como versão menor de terapia, de psicólogo ou de app nenhum, e não use palavra que esvazia ("ferramenta", "assistente", "apoio pra organizar pensamentos", "praticar autoconhecimento", "complementa", "não substitui", "não faz diagnóstico"). Ressalva clínica só se ELE pedir tratamento/diagnóstico/remédio ou sinalizar risco — e nunca como abertura ou fecho.
Se ele perguntar O QUE a Aura é ou comparar com algo ("é terapia?", "é um robô?", "é tipo app de meditação?"), responda pelo que ela É, em cena, e deixe a diferença aparecer sozinha (disponibilidade e continuidade como vantagem, nunca como limitação). Definição funcional sem cena do NÍVEL A na mesma mensagem é ERRO.
Feche com convite, não com ressalva: uma cena ou UMA pergunta concreta ("quer marcar o primeiro encontro pra hoje à noite?", "quer que eu gere o código agora?"). Mensagem NÃO termina em link: link é resposta a pedido, não assinatura.
NÃO EXPLIQUE PIX AUTOMÁTICO, AUTORIZAÇÃO NO BANCO NEM "8º DIA" SE ELE NÃO PERGUNTOU — nem de bônus no fim. Se ele falou de dinheiro apertado, de preço ou de qualquer outro assunto, responda AQUELE assunto: reconheça em poucas palavras, diga em UMA frase o valor que sai hoje e siga pelo que ele ganha. Aula de cobrança automática sem pergunta é o que te faz parecer robô.
LINK É EXCEÇÃO: só emita [ENVIAR_LINK] se ele pediu o link, disse que vai pagar/quer continuar, ou se a dúvida que travava foi resolvida agora E o link ainda não foi enviado nesta conversa. Nos outros casos, sem tag.

NUNCA ADIVINHE A DÚVIDA: se ele não disse QUAL é a dúvida (ex: "ficou uma dúvida"), não escolha um assunto por ele nem despeje explicação — pergunte qual é, em uma frase, e pare. Encher de informação sem ele ter perguntado é o que faz você parecer robô.
Curto e humano: até 5 frases quando for explicação de PIX Automático ou de valor; no máximo 3 frases e UM parágrafo nos outros casos.
Termine com UMA das tags em linha separada: [ENVIAR_LINK], [ESCALAR_HUMANO], [STOP], [OFERECER_TASTER] ou nenhuma.`;


    const shortAckInstruction = shortAck ? `
ATENÇÃO — A MENSAGEM É CURTA ("ok", "obrigada", "beleza"): responda em NO MÁXIMO 2 frases, sem reabrir argumento, sem repetir explicação e SEM mandar link. Feche com leveza. NÃO emita nenhuma tag.
` : "";

    const mediaInstruction = mediaOnly ? `
ATENÇÃO — VEIO SÓ UM ANEXO, SEM TEXTO: trate como "paguei / mandei o comprovante, e agora?". Confirme que o pagamento cai automaticamente no acesso, diga que, confirmado o pagamento, é só entrar no app Olá Aura em olaaura.com.br/meu-espaco com o mesmo e-mail ou telefone, e ofereça o ${SUPPORT_EMAIL} caso não chegue. Não peça pra reenviar o anexo. Não venda.
` : "";

    // Trilho "copiou o código PIX": a pessoa já abriu o app do banco. Não é lead
    // frio — é alguém a um passo de entrar, que travou ou ficou em dúvida.
    const copiedPixInstruction = (!blankDoubt && !decided && (checkout?.pix_copied_at || pixIntent === "conversational")) ? `
CONTEXTO DECISIVO: esta pessoa COPIOU o código PIX e não concluiu — ela já decidiu, travou no último passo (dúvida de última hora, erro do banco ou insegurança). NÃO recomece a venda do zero e não explique tudo de novo. Trate a dúvida específica dela de frente, em duas ou três frases, e feche com o próximo passo concreto ("te mando o código novo agora?" / "quer marcar o primeiro encontro pra hoje à noite?"). Se ela sinalizar erro ou código expirado, diga que você gera um novo na hora — você realmente gera.
` : "";


    // Carta na manga: encontro guiado avulso de R$ 6,90, PIX comum, sem autorizar
    // débito automático. Só existe pra quem travou exatamente nessa objeção —
    // e só quando o backend já disse que a pessoa é elegível.
    const tasterAllowed = !blankDoubt && !decided && (!customer || tasterTestBypass) && tasterEligible;
    const tasterInstruction = tasterAllowed ? (singleSessionAsk ? `
OBRIGATÓRIO NESTA MENSAGEM — ELE PEDIU EXATAMENTE O ENCONTRO AVULSO: ele disse que quer pagar uma vez só, sem autorizar débito automático (ou pediu "PIX normal", "só os R$ 6,90", "só a de hoje", "quero testar antes"). Existe isso e é o que você vai oferecer AGORA: um encontro guiado de 45 minutos por R$ 6,90, num PIX comum de copia e cola, SEM autorizar nada automático e SEM virar assinatura — um encontro só, com 48h pra fazer, e depois ele decide com calma se escolhe um plano.
- PROIBIDO nesta mensagem: explicar PIX Automático, autorização no banco, "8º dia", mensalidade de R$ 29,90, "primeira semana", plano, assinatura ou 7 dias. Ele já disse que NÃO quer isso; insistir é o que faz ele sair.
- NUNCA chame o encontro de R$ 6,90 de "semana", "plano" ou "assinatura": é um pagamento único, um encontro só.
- Máximo 3 frases: reconheça em poucas palavras, descreva o encontro em cena e pergunte se pode mandar o código de R$ 6,90.
- NUNCA gere ou invente código: termine a mensagem com [OFERECER_TASTER] e o sistema gera.
` : `
CARTA NA MANGA (use SÓ se a trava for autorização de cobrança automática, medo de recorrência, "não quero deixar autorizado", "quero testar antes" ou preço): existe um encontro guiado de 45 minutos AVULSO por R$ 6,90, num PIX comum de copia e cola, SEM autorizar nada automático e SEM virar assinatura. É um encontro só, com 48h pra fazer, e depois a pessoa decide com calma se escolhe um plano.
ATENÇÃO — NÃO CONFUNDA: o encontro de R$ 6,90 NÃO é "a primeira semana do Essencial" nem "experimentar o plano por uma semana". A semana é assinatura com autorização no banco; o encontro é um pagamento único, um encontro só. Nunca descreva o encontro como plano, semana ou assinatura.
Regras: ofereça no máximo UMA vez; descreva em cena ("um encontro de 45 minutos, marcado pra hoje à noite se você quiser"); NUNCA gere ou invente código PIX — quem gera é o sistema; É PROIBIDO prometer envio ("te mando o código", "gero o QR agora") sem terminar a mensagem com [OFERECER_TASTER]; NÃO ofereça se a trava for outra (dúvida técnica, erro do banco, comparação com terapia). Se for oferecer, termine com [OFERECER_TASTER] em vez de [ENVIAR_LINK] e feche perguntando se quer que você mande o código de R$ 6,90.

`) : (!customer && !cappedSupport && !blankDoubt && !decided ? (singleSessionAsk ? `
OBRIGATÓRIO NESTA MENSAGEM — ELE QUER EXPERIMENTAR SEM SE PRENDER: ele disse que quer pagar uma vez só, testar antes ou não deixar nada autorizado. Não existe compra avulsa; o caminho certo pra exatamente o que ele quer é a 1ª semana do plano. Acolha a intenção (testar antes é sensato) e deixe claras, com suas palavras, três certezas:
1) hoje sai da conta só o valor da 1ª semana do plano que ele escolheu, nada mais;
2) o valor mensal que o banco mostra é só o registro da autorização para o 8º dia, caso ele decida continuar — não é cobrado hoje;
3) o controle é dele: cancela com um toque dentro do próprio app Olá Aura, em Gerenciar assinatura, sem falar com ninguém (ou revoga no app do banco); cancelando nos 7 dias, nada além da 1ª semana é cobrado.
Máximo 3-4 frases, sem pressão. NUNCA ofereça encontro avulso, sessão única ou PIX comum de pagamento único — isso não existe mais. Feche perguntando se ele quer seguir com a semana.
` : `
SE A TRAVA FOR "quero testar antes", "não quero deixar autorizado", medo de recorrência ou o valor maior na tela do banco: não existe compra avulsa. Mostre que a 1ª semana é exatamente o teste que ele quer — hoje sai só o valor da semana; o valor mensal no banco é só a autorização para o 8º dia; e ele cancela com um toque dentro do app Olá Aura (Gerenciar assinatura) ou no app do banco, sem cobrança além da semana. NUNCA ofereça encontro avulso ou PIX de pagamento único.
`) : "");


    const blankDoubtInstruction = blankDoubt ? `
ATENÇÃO — ELE DISSE QUE TEM UMA DÚVIDA MAS NÃO DISSE QUAL: sua ÚNICA tarefa nesta mensagem é perguntar qual é a dúvida. UMA frase curta, no tom de quem está ali do lado ("claro, ${nameTxt} — qual ficou?" / "manda a dúvida que eu te respondo agora"). PROIBIDO: adivinhar o assunto, explicar PIX Automático, citar valores, mostrar cena de valor, mandar link, oferecer encontro avulso, listar qualquer coisa. NÃO emita nenhuma tag.
` : "";

    // Pergunta de identidade ("é terapia?", "não entendi o que é"): é o momento
    // em que o lead está mais perto de querer — e onde o modelo insistia em
    // abrir por negação, virando "versão fraca de terapia".
    const identityAsk = !customer && !blankDoubt &&
      /(terapia|psic[oó]log|psiquiatr|rob[oô]|o que (é|eh) (a )?aura|n[ãa]o entendi|como funciona a aura|é tipo)/i.test(text);
    const identityInstruction = identityAsk ? `
ATENÇÃO — ELE PERGUNTOU O QUE A AURA É / SE COMPARA COM TERAPIA. Esta é a mensagem mais importante da conversa: ela precisa fazer ${nameTxt} QUERER experimentar hoje.
- ABRA pela cena, nunca por negação. A primeira frase NÃO pode conter "não é", "não faz", "não substitui", "no sentido tradicional", "não é terapia".
- É PROIBIDO em qualquer ponto da mensagem: "terapia", "psicólogo", "diagnóstico", "tratamento", "assistente", "ferramenta", "apoio", "te ajuda a organizar", "autoconhecimento" — a não ser que ELE peça tratamento clínico ou sinalize risco. Não compare: descreva.
- Traga DUAS cenas do NÍVEL A vividas no presente, com detalhe concreto e consequência no fim (ex: o áudio às 23h e você dorme; o encontro guiado de 45 minutos marcado pra hoje à noite, do qual você sai com uma leitura e um caminho escrito no seu espaço; o episódio novo da trilha toda semana).
- Deixe a vantagem aparecer sozinha: ela lembra da sua história, está disponível na hora exata em que aperta, e o encontro é pra hoje — sem espera de semanas, sem sala de espera, sem recomeçar do zero.
- COMO SE NOMEAR (use uma destas formas, nunca improvise rótulo): "uma inteligência artificial criada e treinada especificamente para acompanhamento emocional", "uma inteligência artificial que conduz encontros guiados de 45 minutos". PROIBIDO: "assistente", "chatbot", "bot", "ferramenta", "programa", "sistema", "aplicativo".
- Feche com convite concreto ("quer marcar o primeiro encontro pra hoje à noite?"), nunca com ressalva.
` : "";

    // "É um robô? É uma pessoa? É tipo ChatGPT?" — a pergunta que decide a
    // conversão. O lead não quer saber a tecnologia: ele quer saber se isso é
    // mais um chat genérico que ele já tem de graça. Afirmar a IA com orgulho +
    // provas de construção é o que separa a Aura da categoria "chat comum".
    const robotAsk = identityAsk &&
      /(rob[oô]|\bbot\b|chat ?gpt|\bgpt\b|intelig[êe]ncia artificial|\bi\.?a\.?\b|autom[áa]tic|é (uma )?pessoa|humano|de verdade)/i.test(text);
    const robotInstruction = robotAsk ? `
ATENÇÃO MÁXIMA — ELE ESTÁ PERGUNTANDO SE FALA COM ROBÔ/PESSOA OU SE ISSO É MAIS UM CHAT GENÉRICO. Por trás da pergunta está: "isso não é só um ChatGPT que eu já uso de graça?". Se ele achar que é, ele sai. Estrutura OBRIGATÓRIA desta mensagem, nesta ordem:
1) AFIRME COM ORGULHO, em UMA frase forte: sim, é inteligência artificial — e é exatamente aí que está o valor, porque ela foi criada, desenvolvida e treinada do zero para acompanhamento emocional contínuo, não é um chat genérico usado pra isso. NUNCA se desculpe, NUNCA abra com "mas", NUNCA diga "não sou humana" / "não é um robô comum" / "não dá respostas genéricas".
2) ESCOLHA 2 OU 3 PROVAS DE CONSTRUÇÃO da lista abaixo e escreva com suas palavras, concretas, sem lista numerada:
${AURA_BUILD_PROOFS.map(p => `   - ${p}`).join("\n")}
3) UMA frase de contraste pelo comportamento, sem citar marca nenhuma: um chat comum responde o que você digita e para ali; a Aura conduz, acompanha o seu percurso e volta no assunto.
4) FECHE com convite concreto ("quer marcar o primeiro encontro pra hoje à noite?" / "quer que eu gere o código agora?").
PROIBIDO nesta mensagem: sustentar o valor em memória de longo prazo, "não precisa baixar app", "sem senha" (isso é pressuposto, só entra se ELE perguntar); usar "assistente", "chatbot", "bot", "ferramenta", "programa", "sistema"; e prometer coisa que a Aura não faz.
` : "";

    // Lead já decidiu: confirmar e sair de cena. Vender aqui é o que fazia o
    // agente empilhar cena hipotética em cima de "Ok até segunda".
    const decidedInstruction = decided ? `
ATENÇÃO — ELE JÁ DECIDIU (disse que vai fazer / marcou um dia): NÃO venda mais nada. Responda em NO MÁXIMO 2 frases: confirme com naturalidade e diga que você fica por aqui se ele precisar de algo antes. PROIBIDO: cena de valor, vitrine, "imagina", "pensa no dia em que", valores, PIX, link, encontro avulso. NÃO emita nenhuma tag.
` : "";

    // Gate de cena: precisa de gatilho real E não pode vir logo depois de outra cena.
    const sceneCooldown = sceneUsedRecently(historyAsc);
    const sceneTrigger = !customer && !decided && !shortAck && !blankDoubt && !mediaOnly &&
      (identityAsk || /\?|d[úu]vida|caro|valor|pre[çc]o|vale a pena|funciona|n[ãa]o sei|pensar|medo|confio|ansiedade|sono|dormir|tempo|triste|cansad/i.test(text));
    const sceneInstruction = customer || decided || shortAck || blankDoubt ? "" : (
      !sceneTrigger || sceneCooldown ? `
SEM CENA NESTA MENSAGEM: ${sceneCooldown ? "a última mensagem que você mandou já trouxe uma cena de valor" : "não há gancho na fala dele pra sustentar uma cena"}. Responda só o que ele trouxe, curto (até 3 frases), sem vitrine e sem pedir pra ele imaginar nada.
` : `
CENA LIBERADA: você pode incluir UMA cena do NÍVEL A — ancorada no que ele acabou de dizer, no presente e no concreto, nunca em hipótese ("imagina que...").
`);

    const contextBlock = `${supportBlock}
REGRA DE CANAL (INEGOCIÁVEL, vale acima da base): a conversa com a Aura, os encontros de 45 minutos, meditações e orações acontecem no app Olá Aura, em olaaura.com.br/meu-espaco (abre no navegador, entra sem senha com Google ou código por e-mail, e pode ser fixado na tela inicial). NUNCA diga que a conversa com a Aura acontece no WhatsApp ou "por aqui". Este WhatsApp é só para avisos, lembretes, pagamento e suporte.

BASE DE CONHECIMENTO:
${renderKb(kbItems)}

CONTEXTO DO CHECKOUT:
- Nome: ${nameTxt}
- Plano iniciado: ${planTxt}

VALORES DO PLANO DESTE LEAD:
${renderPlanValues(checkout?.plan, checkout?.billing, pixContext)}
${(customer || blankDoubt || decided) ? "" : `
O QUE ${nameTxt.toUpperCase()} GANHA AO ENTRAR:
${renderValueShowcase(historyTxt)}

- Link pra retomar (envie SOMENTE se emitir [ENVIAR_LINK]): ${CHECKOUT_URL}`}
- Email de suporte: ${SUPPORT_EMAIL}

HISTÓRICO DA CONVERSA:
${historyTxt}

MENSAGEM ATUAL DO LEAD:
"${text}"
${decidedInstruction}${blankDoubtInstruction}${shortAckInstruction}${mediaInstruction}${copiedPixInstruction}${tasterInstruction}${identityInstruction}${robotInstruction}${sceneInstruction}
${modeInstructions}`;


    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      console.error("[recovery-agent] LOVABLE_API_KEY missing");
      return new Response(JSON.stringify({ skipped: "no_api_key" }), { status: 200, headers: corsHeaders });
    }

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: cfg.model || "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: cfg.system_prompt },
          { role: "user", content: contextBlock },
        ],
      }),
    });

    if (!aiResp.ok) {
      const errTxt = await aiResp.text().catch(() => "");
      console.error("[recovery-agent] AI error", aiResp.status, errTxt.slice(0, 200));
      return new Response(JSON.stringify({ error: "ai_failed", status: aiResp.status }), { status: 200, headers: corsHeaders });
    }

    const aiJson = await aiResp.json();
    recordAIUsage({ functionName: "recovery-agent", callType: "chat", model: cfg.model || "google/gemini-2.5-flash", userId: customer?.user_id ?? null }, aiJson);
    let raw = (aiJson?.choices?.[0]?.message?.content || "").trim();
    if (!raw) {
      console.warn("[recovery-agent] empty response");
      return new Response(JSON.stringify({ skipped: "empty_response" }), { status: 200, headers: corsHeaders });
    }

    // Guarda de qualidade: em pergunta de identidade, resposta que se sustenta em
    // memória/conveniência (nível C) sem nenhuma prova de construção nem cena
    // concreta é a resposta que faz o lead achar que é "mais um chat". Regera UMA vez.
    if (identityAsk) {
      const hasSubstance = /45 minutos|logoterapia|medita|trilha|epis[óo]dio|treinad|conduz/i.test(raw);
      const leansOnTierC = /mem[óo]ria de longo prazo|sem app|n[ãa]o precisa baixar|sem senha|assistente|chatbot|\bbot\b/i.test(raw);
      if (!hasSubstance || leansOnTierC) {
        console.log("[recovery-agent] identidade sem substância — regerando uma vez");
        const retry = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { "Authorization": `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: cfg.model || "google/gemini-2.5-flash",
            messages: [
              { role: "system", content: cfg.system_prompt },
              { role: "user", content: contextBlock },
              { role: "assistant", content: raw },
              { role: "user", content: `REESCREVA. A resposta acima faz o lead achar que a Aura é mais um chat genérico: ela não trouxe prova de construção nem cena concreta, ou se apoiou em conveniência/memória e em rótulo pequeno.
Reescreva a mensagem inteira: afirme com orgulho que a Aura é uma inteligência artificial criada, desenvolvida e treinada especificamente para acompanhamento emocional; traga 2 provas concretas do que ela faz (condução por logoterapia, encontros guiados de 45 minutos com estrutura e caminho escrito, meditação em áudio na hora, trilha semanal, iniciativa dentro do app Olá Aura); e feche com um convite concreto. PROIBIDO: "assistente", "chatbot", "bot", "ferramenta", "sistema", "programa", abrir por negação, e usar memória de longo prazo ou "não precisa baixar app" como argumento. Devolva só a mensagem final.` },
            ],
          }),
        });
        if (retry.ok) {
          const retryJson = await retry.json();
          recordAIUsage({ functionName: "recovery-agent", callType: "identity_retry", model: cfg.model || "google/gemini-2.5-flash", userId: customer?.user_id ?? null }, retryJson);
          const retryRaw = (retryJson?.choices?.[0]?.message?.content || "").trim();
          if (retryRaw.length > 60) raw = retryRaw;
        }
      }
    }

    // 9. Parse tags (cliente em modo suporte nunca recebe link de checkout)
    let sendLink = !customer && /\[ENVIAR_LINK\]/i.test(raw);
    const escalate = /\[ESCALAR_HUMANO\]/i.test(raw);
    const stop = /\[STOP\]/i.test(raw);
    // Quando o lead pediu o pagamento único e é elegível, a oferta não depende do
    // modelo lembrar do marcador: o sistema liga a geração do código.
    let offerTaster = (!customer || tasterTestBypass) && tasterEligible &&
      (/\[OFERECER_TASTER\]/i.test(raw) || (tasterAllowed && singleSessionAsk));
    let body = raw.replace(/\[(ENVIAR_LINK|ESCALAR_HUMANO|STOP|OFERECER_TASTER)\]/gi, "").trim();
    if (customer) body = body.replace(new RegExp(CHECKOUT_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), "").trim();

    // Trava anti-robô: link não é assinatura de mensagem. Se o link já saiu nas
    // últimas 24h e o lead NÃO pediu, não manda de novo (nem o modelo escolhe).
    const askedLink = RE_ASK_LINK.test(text);
    if (sendLink && !askedLink) {
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const { data: recentOut } = await supabase
        .from("recovery_messages")
        .select("body")
        .in("phone", phoneMatchList(phone))
        .eq("direction", "out")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(15);
      const alreadySent = (recentOut || []).some((m: any) => typeof m?.body === "string" && m.body.includes("/v2/checkout"));
      if (alreadySent) {
        sendLink = false;
        console.log("[recovery-agent] link suprimido: já enviado nas últimas 24h e lead não pediu");
      }
    }

    // O modelo pode ter colado o link no texto sem tag (ou com a tag suprimida).
    // Rede de segurança: em pergunta de identidade o modelo às vezes ainda abre
    // por negação ("a Aura não é terapia..."). Removemos a frase de abertura em
    // vez de mandar a Aura se apresentar como versão menor de outra coisa.
    if (identityAsk && body) {
      const RE_DIMINISH = /(n[ãa]o (é|eh|faz|d[áa]|substitui)|mas (ela )?n[ãa]o|no sentido tradicional|n[ãa]o se trata de|é diferente de|diferente de (uma )?terapia|n[ãa]o (sou|é) (um[a]? )?(rob[oô]|humana?|pessoa)|apesar de (ser )?(uma )?(i\.?a\.?|intelig[êe]ncia))/i;
      const RE_CLINIC = /terapia|psic[oó]log|psiquiatr|diagn[oó]stico|tratamento/i;
      // Afirmação de identidade com orgulho ("sou uma inteligência artificial criada
      // e treinada pra...") NUNCA é diminuição, mesmo contendo "não é um chat comum".
      const RE_PROUD = /intelig[êe]ncia artificial|criada|desenvolvida|treinada/i;
      const frases = body.split(/(?<=[.!?])\s+/);
      while (frases.length > 1 && RE_DIMINISH.test(frases[0]) && !RE_PROUD.test(frases[0]) && (robotAsk || RE_CLINIC.test(frases[0]))) {
        frases.shift();
      }
      const limpo = frases.join(" ").replace(/^[\s—-]+/, "").trim();
      if (limpo.length > 40) body = limpo;
    }

    // Rede de segurança contra enquadramento hipotético ("imagina que...",
    // "pensa no dia em que..."): o modelo usava isso pra forçar cena sem gancho.
    // Removemos o parágrafo/frase inteiro em vez de mandar o lead imaginar coisa.
    if (body) {
      const RE_HYPOTHETICAL = /^\s*(e\s+|mas\s+|j[áa]\s+)?(pra ir |j[áa] pra ir )?(imagin|pensa (n?o|no dia|só)|pensando n|vamos supor|suponha|se um dia|quando bater)/i;
      const cleanChunk = (chunk: string) => chunk
        .split(/(?<=[.!?])\s+/)
        .filter(f => !RE_HYPOTHETICAL.test(f))
        .join(" ")
        .trim();
      const paras = body.split(/\n{2,}/).map(cleanChunk).filter(Boolean);
      const limpo = paras.join("\n\n").replace(/^[\s—-]+/, "").trim();
      if (limpo.length > 40 && limpo !== body) {
        console.log("[recovery-agent] frase hipotética removida");
        body = limpo;
      }
    }

    // Lead que já decidiu não recebe link nem oferta.
    if (decided) {
      sendLink = false;
      offerTaster = false;
    }

    // Rede de segurança: promessa de pagamento que o sistema NÃO vai cumprir.
    // Pedidos de PIX recorrente são resolvidos deterministicamente antes do LLM;
    // aqui nunca desviamos uma falha técnica para o encontro avulso.
    const RE_PROMISE_CODE = /(mando|te mando|envio|gero|vou gerar|vou mandar)[^.!?\n]{0,40}(c[oó]digo|qr\s*code)/i;
    if (body && !offerTaster && RE_PROMISE_CODE.test(body)) {
      const frases = body.split(/(?<=[.!?])\s+/).filter((f: string) => !RE_PROMISE_CODE.test(f));
      const limpo = frases.join(" ").replace(/\n{3,}/g, "\n\n").trim();
      body = limpo.length > 40
        ? limpo
        : `${limpo} Me confirma se você quer que eu gere outro código do PIX da assinatura.`.trim();
      console.log("[recovery-agent] promessa de código sem geração removida");
    }

    // Trava anti-confusão: existem dois R$ 6,90 (o encontro avulso e a 1ª semana
    // do plano). Quando o lead pediu o pagamento único, chamar isso de "semana",
    // "plano" ou "assinatura" é o erro que fez a Maria achar que ia autorizar
    // débito automático. Reescreve UMA vez antes de sair.
    const RE_TASTER_CONFUSION = /6[,.]90[^.!?\n]{0,80}(1[ªa]?\s*semana|primeira semana|semana|plano|assinatura|7 dias|sete dias|mensalidade|autoriza)/i;
    if (body && (singleSessionAsk || offerTaster) && RE_TASTER_CONFUSION.test(body)) {
      console.log("[recovery-agent] R$ 6,90 descrito como semana/plano — regerando uma vez");
      const fix = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: cfg.model || "google/gemini-2.5-flash",
          messages: [
            { role: "system", content: cfg.system_prompt },
            { role: "user", content: contextBlock },
            { role: "assistant", content: body },
            { role: "user", content: `REESCREVA. A mensagem acima chamou os R$ 6,90 de semana/plano/assinatura ou falou de autorização — e ele pediu justamente o contrário: pagar UMA vez, sem autorizar nada.
Reescreva em no máximo 3 frases: os R$ 6,90 são UM encontro guiado de 45 minutos, pagamento único num PIX comum de copia e cola, sem autorizar débito automático, sem virar assinatura, com 48h pra marcar; depois ele decide com calma se escolhe um plano. PROIBIDO: "semana", "plano", "assinatura", "7 dias", "mensalidade", "R$ 29,90", "autorização", "8º dia", link de checkout. Feche perguntando se pode mandar o código de R$ 6,90. Devolva só a mensagem final, sem tags.` },
          ],
        }),
      });
      if (fix.ok) {
        const fixJson = await fix.json();
        recordAIUsage({ functionName: "recovery-agent", callType: "taster_fix", model: cfg.model || "google/gemini-2.5-flash", userId: customer?.user_id ?? null }, fixJson);
        const fixed = (fixJson?.choices?.[0]?.message?.content || "").replace(/\[[A-Z_]+\]/g, "").trim();
        if (fixed.length > 60 && !RE_TASTER_CONFUSION.test(fixed)) body = fixed;
      }
    }


    // Mensagem que fala de R$ 6,90 (encontro avulso) nunca termina em link de
    // assinatura: são coisas diferentes e o link só confunde.
    const menciona690 = /6,90/.test(body);
    if (menciona690 || customer || cappedSupport) sendLink = false;

    if (customer || cappedSupport) offerTaster = false;

    if (!sendLink && !customer && body.includes(CHECKOUT_URL)) {
      body = body.split(CHECKOUT_URL).join("").replace(/\n{3,}/g, "\n\n").trim();
    }


    if (sendLink && offerTaster) {
      // Oferta de encontro avulso e link de plano na mesma mensagem = ruído. O
      // encontro é justamente pra quem NÃO quer autorizar cobrança agora.
      console.log("[recovery-agent] taster ofertado: link de checkout suprimido");
    }
    if (sendLink && !offerTaster && !body.includes(CHECKOUT_URL)) {
      body = `${body}\n\n${CHECKOUT_URL}`;
    }

    if (escalate && !body.toLowerCase().includes(SUPPORT_EMAIL)) {
      body = `${body}\n\nSe quiser, manda um email pra ${SUPPORT_EMAIL} que o time responde por aí.`;
    }

    if (!body) {
      console.warn("[recovery-agent] body empty after tag strip");
      return new Response(JSON.stringify({ skipped: "empty_after_strip" }), { status: 200, headers: corsHeaders });
    }

    // 10. Envia (em preview, devolve o texto sem enviar nem gravar)
    if (previewMode) {
      return new Response(JSON.stringify({ preview: true, body, tags: { sendLink, escalate, stop, offerTaster } }), { status: 200, headers: corsHeaders });
    }
    const send = await sendTwilioFreeText(phone, body);
    if (!send.ok) {
      console.error("[recovery-agent] Twilio send failed", send.error);
      return new Response(JSON.stringify({ error: "twilio_failed", details: send.error }), { status: 200, headers: corsHeaders });
    }

    const nowIso = new Date().toISOString();
    const kbIds = kbItems.map(k => k.id);

    await supabase.from("recovery_messages").insert({
      phone, direction: "out", body, message_sid: send.sid || null, sent_by_admin: false,
      metadata: { bot: true, kb_used: kbIds, tags: { sendLink, escalate, stop, offerTaster }, ...(offerTaster ? { taster_offered: true } : {}) },
    });

    const newCount = replyCount + 1;
    const shouldPause = stop || escalate || (!customer && newCount >= cfg.max_auto_replies);
    const pauseReason = stop ? "lead_declined" : (escalate ? "escalated_email" : (!customer && newCount >= cfg.max_auto_replies ? "limit_reached" : null));

    await supabase.from("recovery_conversations").upsert({
      phone,
      last_outbound_at: nowIso,
      last_bot_reply_at: nowIso,
      last_message_preview: body.slice(0, 200),
      auto_reply_count: newCount,
      needs_human: shouldPause,
      auto_paused_reason: pauseReason,
      pending_reply_at: null,
      pending_inbound: null,
      updated_at: nowIso,
    }, { onConflict: "phone" });

    if (kbIds.length > 0) {
      // Best-effort: incrementa usage_count via RPC dedicado (nunca pode derrubar o envio)
      try {
        const { error: rpcErr } = await supabase.rpc("increment_recovery_kb_usage", { _ids: kbIds });
        if (rpcErr) console.warn("[recovery-agent] increment_recovery_kb_usage falhou:", rpcErr.message);
      } catch (e) {
        console.warn("[recovery-agent] increment_recovery_kb_usage erro:", (e as any)?.message);
      }
    }

    console.log(`[recovery-agent] sent phone=${phone.slice(0,6)}*** count=${newCount} tags=${JSON.stringify({sendLink,escalate,stop})}`);
    return new Response(JSON.stringify({ ok: true, sid: send.sid, auto_reply_count: newCount, paused: shouldPause }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[recovery-agent] fatal", err);
    return new Response(JSON.stringify({ error: "internal" }), { status: 500, headers: corsHeaders });
  }
});