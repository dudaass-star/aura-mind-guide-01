// Edge function: webhook da Woovi/OpenPix — trilho PIX Automático (Bacen), Jornada 3.
//
// Eventos que importam (a Woovi envia tudo para a mesma URL):
//   • assinatura/mandato: PIX_AUTOMATIC_* / SUBSCRIPTION_* → CREATED → APPROVED
//     | REJECTED | CANCELED. APPROVED = banco do cliente autorizou os débitos.
//   • cobrança: CHARGE_COMPLETED / PIX_AUTOMATIC_COBR_COMPLETED → dinheiro entrou.
//     É AQUI que o acesso é liberado (nunca na aprovação sozinha).
//
// Segurança: não confiamos no corpo. Antes de liberar acesso, consultamos a
// própria API da Woovi para confirmar o status real do recurso — payload forjado
// não sobrevive a essa checagem (mesmo padrão do webhook-inter).
//
// Idempotência: woovi_webhook_events.event_key. A Woovi reenvia até receber 200.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { annualReplacementExpiry, retireWooviMandate } from "../_shared/woovi-replacement.ts";
import { sendProactive } from "../_shared/whatsapp-provider.ts";
import { sendWelcomeWhatsApp, logWhatsappFailure } from "../_shared/welcome-delivery.ts";
import { resolveMetaIdentity } from "../_shared/meta-identity.ts";
import { sendOpenAiConversion } from "../_shared/openai-capi.ts";
import { sendGa4Purchase } from "../_shared/ga4-purchase.ts";
import { fireSubscribeConversion } from "../_shared/meta-subscribe.ts";
import { normalizeBrazilianPhone } from "../_shared/zapi-client.ts";
import { isTasterCorrelationId, TASTER_WINDOW_HOURS, cancelTasterReminders } from "../_shared/taster.ts";
import { recordRetentionOfferEvent } from "../_shared/retention-offers.ts";
import { markCheckoutAccessPaidByReference } from "../_shared/checkout-access.ts";
import { localizarEndToEndId } from "../_shared/woovi-dispute-matcher.ts";
import { extractRecurringPayment, findPaidInstallment, installmentAliases } from "../_shared/woovi-recurring-payment.ts";
import {
  wooviFetch, brtDate, listTransactions, listInstallments,
  WOOVI_APPROVED_STATUSES as APPROVED_STATUSES,
  WOOVI_REJECTED_STATUSES as REJECTED_STATUSES,
  WOOVI_CANCELED_STATUSES as CANCELED_STATUSES,
  WOOVI_PAID_STATUSES as PAID_STATUSES,
  MANDATE_ACTIVE_STATUSES,
} from "../_shared/woovi.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-signature",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

const PLAN_NAMES: Record<string, string> = {
  essencial: "Essencial", direcao: "Direção", transformacao: "Transformação", oracoes: "Orações e Meditações",
};
const CYCLE_MONTHS: Record<string, number> = {
  monthly: 1, quarterly: 3, semestral: 6, yearly: 12,
};
const PLAN_SESSIONS: Record<string, number> = { essencial: 2, direcao: 4, transformacao: 8, oracoes: 0 };

// Vocabulário de status vive em _shared/woovi.ts (ponto único de tradução).
// Cobrança do mandato que NÃO entrou. No PIX Automático NÃO avisamos o cliente
// da falha: um clique no app do banco derruba o mandato pra sempre. Em vez de
// dunning falante, entramos na RECUPERAÇÃO SILENCIOSA de ~30 dias (reciclagem
// da parcela a cada 7 dias) e só falamos com ele no fim, já com oferta.
const UNPAID_CHARGE_STATUSES = [
  "EXPIRED", "OVERDUE", "FAILED", "REJECTED", "DECLINED", "ERROR",
  "PIX_AUTOMATIC_COBR_FAILED", "PIX_AUTOMATIC_COBR_REJECTED", "PIX_AUTOMATIC_COBR_EXPIRED",
];
// Rejeição de TENTATIVA intermediária (a própria Woovi ainda vai retentar
// dentro da política 3R/7D). Não é o fim da linha do ciclo: só registramos.
const TRY_LEVEL_MARKERS = ["TRY_REJECTED", "TRY_FAILED", "COBR_TRY"];

function addMonths(d: Date, months: number): Date {
  const r = new Date(d);
  const day = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + months);
  const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(day, last));
  return r;
}

function addDaysUTC(d: Date, days: number): Date {
  const r = new Date(d);
  r.setUTCDate(r.getUTCDate() + days);
  return r;
}

// Trial pago do PIX: a entrada compra 7 dias; o débito do dia 8 abre o mês.
const TRIAL_DAYS = 7;

// Purchase no Meta CAPI, dedup por event_id (paridade com webhook-inter/asaas):
// sem isso a venda por PIX fica invisível para os anúncios.
async function fireMetaCapiPurchase(
  supabase: any,
  args: {
    eventId: string; email: string; phone?: string; firstName?: string;
    fbp?: string | null; fbc?: string | null; value: number; plan: string;
    isFirstPurchase: boolean;
  },
): Promise<void> {
  try {
    // Regra do projeto: Purchase mede AQUISIÇÃO. Retorno/reativação não dispara.
    if (!args.isFirstPurchase) {
      console.log("[webhook-woovi] ⏭️ Purchase não disparado — cliente retornante (não é 1ª compra)");
      return;
    }
    const { data: prior } = await supabase
      .from("meta_capi_log").select("id")
      .eq("event_id", args.eventId).eq("event_name", "Purchase")
      .eq("meta_status", 200).limit(1).maybeSingle();
    if (prior) return;

    // Sem cookie na transação (compra em outro dispositivo, cookie apagado),
    // recupera o último fbp/fbc conhecido do lead.
    const ident = await resolveMetaIdentity(supabase, {
      email: args.email, phone: args.phone, fbp: args.fbp, fbc: args.fbc,
    });

    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    await fetch(`${url}/functions/v1/meta-capi`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        event_name: "Purchase",
        event_id: args.eventId,
        event_source_url: "https://olaaura.com.br/obrigado",
        source: "webhook-woovi",
        is_first_purchase: true,
        user_data: {
          email: args.email,
          phone: args.phone || undefined,
          first_name: args.firstName || undefined,
          // Chave estável do funil: telefone (normalizado no meta-capi) + o
          // external_id do navegador guardado no InitiateCheckout.
          ...(ident.externalId && {
            external_id: [args.phone || "", ident.externalId].filter(Boolean),
          }),
          ...(ident.fbp && { fbp: ident.fbp }),
          ...(ident.fbc && { fbc: ident.fbc }),
        },
        custom_data: {
          value: args.value, currency: "BRL",
          content_name: `Plano ${PLAN_NAMES[args.plan] || args.plan}`,
          content_category: args.plan,
        },
      }),
    });
    // ChatGPT Ads (OpenAI) — mesma conversão, mesmo event_id.
    await sendOpenAiConversion({
      eventType: "purchase",
      eventId: args.eventId,
      value: args.value,
      currency: "BRL",
      contentName: `Plano ${PLAN_NAMES[args.plan] || args.plan}`,
      source: "webhook-woovi",
    });
    // GA4 (Measurement Protocol) — paridade com o trilho do cartão.
    await sendGa4Purchase({
      email: args.email,
      transactionId: args.eventId,
      value: args.value,
      plan: args.plan,
      planName: PLAN_NAMES[args.plan] || args.plan,
      eventSourceUrl: "https://olaaura.com.br/obrigado",
      source: "webhook-woovi",
    });
  } catch (e) {
    console.warn("[webhook-woovi] CAPI Purchase falhou (non-blocking):", (e as Error)?.message);
  }
}

// Claim reentrante: eventos concluídos não repetem; falhas e processamentos
// abandonados podem ser retomados.
async function claimEvent(supabase: any, key: string, kind: string, payload: unknown): Promise<boolean> {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - 5 * 60 * 1000).toISOString();
  const { data: prior } = await supabase.from("woovi_webhook_events")
    .select("processing_status, attempts, updated_at").eq("event_key", key).maybeSingle();
  if (prior?.processing_status === "processed") {
    console.log(`[webhook-woovi] evento concluído ignorado: ${key}`);
    return false;
  }
  if (prior?.processing_status === "processing" && prior.updated_at > staleBefore) {
    console.log(`[webhook-woovi] evento já em processamento: ${key}`);
    return false;
  }
  if (prior) {
    const { error } = await supabase.from("woovi_webhook_events").update({
      processing_status: "processing",
      attempts: Number(prior.attempts || 0) + 1,
      processing_started_at: now.toISOString(),
      last_error: null, payload,
    }).eq("event_key", key).neq("processing_status", "processed");
    return !error;
  }
  const { error } = await supabase.from("woovi_webhook_events").insert({
    event_key: key, kind, payload, processing_status: "processing",
    attempts: 1, processing_started_at: now.toISOString(),
  });
  if (error) {
    if ((error.code || "") === "23505") return false;
    console.warn("[webhook-woovi] falha registrando evento (segue processando):", error.message);
  }
  return true;
}

async function finishEvent(supabase: any, key: string): Promise<void> {
  await supabase.from("woovi_webhook_events").update({
    processing_status: "processed", processed_at: new Date().toISOString(), last_error: null,
  }).eq("event_key", key);
}

async function failEvent(supabase: any, key: string, error: string): Promise<void> {
  await supabase.from("woovi_webhook_events").update({
    processing_status: "failed", last_error: error.slice(0, 1000),
  }).eq("event_key", key);
}

// Observabilidade por banco: a jornada composta é exibida de formas diferentes em
// cada PSP (BB mostra entrada + mandato na mesma tela; Nubank em duas telas). Saber
// de qual banco vem cada aprovação/pagamento é o que permite medir onde há queda.
function extractPayerBank(body: Record<string, any>): string | null {
  const cands = [
    body?.pixRecurring?.payer?.bank,
    body?.pixRecurring?.debtorParticipant,
    body?.subscription?.pixRecurring?.payer?.bank,
    body?.charge?.payer?.bank,
    body?.pix?.payer?.bank,
    body?.pix?.endToEndId ? String(body.pix.endToEndId).slice(1, 9) : null,
    body?.charge?.pixTransaction?.payer?.bank,
    body?.charge?.pixTransaction?.endToEndId
      ? String(body.charge.pixTransaction.endToEndId).slice(1, 9)
      : null,
  ];
  for (const c of cands) {
    if (c && typeof c === "string" && c.trim()) return c.trim().slice(0, 80);
  }
  return null;
}

/**
 * Confirma na API da Woovi que a cobrança realmente foi paga. Retorna o status
 * real ou `null` quando não deu para confirmar (aí a auditoria reconcilia).
 */
async function confirmChargePaid(correlationId: string): Promise<string | null> {
  try {
    const r = await wooviFetch<Record<string, any>>(`/api/v1/charge/${encodeURIComponent(correlationId)}`);
    if (!r.ok) return null;
    const d = r.data as Record<string, any> | null;
    return String(d?.charge?.status ?? d?.status ?? "") || "";
  } catch (e) {
    console.warn("[webhook-woovi] confirmação de cobrança falhou:", (e as Error)?.message);
    return null;
  }
}

// Reserva atômica da ativação por parcela: aprovação e cobrança podem anunciar o
// mesmo dinheiro, mas só um caminho estende acesso.
async function claimChargeActivation(supabase: any, chargeRowId: string): Promise<boolean> {
  const { data, error } = await supabase.from("woovi_charges")
    .update({ access_activated_at: new Date().toISOString() })
    .eq("id", chargeRowId).is("access_activated_at", null).select("id");
  if (error) {
    console.error("[webhook-woovi] falha reservando ativação:", error.message);
    return false;
  }
  return Array.isArray(data) && data.length === 1;
}

// Libera/estende o acesso — só quando dinheiro entra de fato.

// ============================================================
// Encontro avulso de R$ 6,90 (taster)
// ------------------------------------------------------------
// Cobrança AVULSA: não existe mandato, não existe ciclo, não renova. Libera UM
// encontro guiado de 45 minutos com 48h de validade. Nunca rebaixa quem já tem
// relação viva — se o pagador já for cliente, o dinheiro é registrado e o
// acesso atual fica intacto.
// ============================================================
async function activateTaster(
  supabase: any,
  args: { correlationId: string; valueCents: number; paidAt: string; body: any },
): Promise<boolean> {
  const { data: offer } = await supabase
    .from("taster_offers").select("*")
    .eq("charge_correlation_id", args.correlationId).maybeSingle();
  if (!offer) {
    console.warn(`[webhook-woovi] taster ${args.correlationId} sem oferta registrada`);
    return false;
  }
  if (offer.paid_at) {
    console.log(`[webhook-woovi] taster ${args.correlationId} já processado`);
    return true;
  }

  const phone = normalizeBrazilianPhone(String(offer.phone_normalized || offer.phone_raw || ""));
  const email = (offer.email as string) || "";
  const name = (offer.name as string) || "Cliente";
  const now = new Date();
  const expires = new Date(now.getTime() + TASTER_WINDOW_HOURS * 3600000).toISOString();
  const today = now.toISOString().split("T")[0];

  await supabase.from("taster_offers").update({
    paid_at: args.paidAt,
    paid_value_cents: args.valueCents,
    expires_at: expires,
    metadata: { ...(offer.metadata || {}), payer_bank: extractPayerBank(args.body) },
  }).eq("id", offer.id);

  // PIX caiu: cancela os lembretes pendentes do código na hora.
  try {
    await cancelTasterReminders(supabase, String(offer.id));
  } catch (e) {
    console.error("[webhook-woovi] falha cancelando lembretes do taster:", e);
  }

  const orParts: string[] = [];
  if (email) orParts.push(`email.eq.${email}`);
  if (phone) orParts.push(`phone.eq.${phone}`, `phone.eq.55${phone}`);
  let profile: Record<string, any> | null = null;
  if (orParts.length > 0) {
    const { data } = await supabase.from("profiles")
      .select("id, user_id, status, plan, plan_expires_at")
      .or(orParts.join(",")).limit(1).maybeSingle();
    profile = data || null;
  }

  const LIVE = ["active", "trial", "canceling", "past_due"];
  if (profile && LIVE.includes(String(profile.status || "").toLowerCase())) {
    // Não rebaixa cliente. Registra e segue — o valor entra como crédito manual.
    console.warn(`[webhook-woovi] taster pago por cliente ativo (${profile.user_id}) — acesso preservado`);
    await supabase.from("taster_offers")
      .update({ converted_plan: "cliente_ativo_preservado" }).eq("id", offer.id);
    return true;
  }

  let userId: string;
  if (!profile) {
    userId = crypto.randomUUID();
    const { error: insErr } = await supabase.from("profiles").insert({
      user_id: userId,
      name, phone: phone || null, email: email || null,
      plan: "essencial", status: "taster", plan_tier: "taster",
      plan_expires_at: expires,
      taster_paid_at: args.paidAt, taster_expires_at: expires,
      taster_source: offer.source || "porta_a",
      sessions_used_this_month: 0, sessions_reset_date: today,
      messages_today: 0, last_message_date: today,
      needs_schedule_setup: true,
      whatsapp_provider: "meta",
      card_gateway: null,
    });
    if (insErr) {
      console.error("[webhook-woovi] ❌ falha criando perfil do taster:", insErr);
      return false;
    }
    console.log(`[webhook-woovi] ✅ perfil taster criado ${userId}`);
  } else {
    userId = profile.user_id as string;
    const { error: updErr } = await supabase.from("profiles").update({
      status: "taster", plan_tier: "taster", plan: profile.plan || "essencial",
      plan_expires_at: expires,
      taster_paid_at: args.paidAt, taster_expires_at: expires,
      taster_source: offer.source || "porta_a",
      needs_schedule_setup: true,
      sessions_used_this_month: 0, sessions_reset_date: today,
      updated_at: now.toISOString(),
    }).eq("user_id", userId);
    if (updErr) {
      console.error("[webhook-woovi] ❌ falha atualizando perfil do taster:", updErr);
      return false;
    }
  }

  await supabase.from("taster_offers").update({ profile_user_id: userId }).eq("id", offer.id);

  // Purchase no Meta CAPI: o encontro avulso de R$ 6,90 também é aquisição.
  // Cliente vivo já saiu acima; fbp/fbc vêm do cache de identidade do lead.
  await fireMetaCapiPurchase(supabase, {
    eventId: `woovi-taster-${args.correlationId}-purchase`,
    email,
    phone: phone || undefined,
    firstName: name.split(" ")[0] || undefined,
    fbp: null,
    fbc: null,
    value: args.valueCents / 100,
    plan: String(offer.plan || "essencial"),
    isFirstPurchase: true,
  });

  try {
    await supabase.from("user_portal_tokens").upsert({ user_id: userId }, { onConflict: "user_id" });
  } catch (_) { /* non-blocking */ }

  const welcome =
    `Oi, ${name.split(" ")[0]}! Recebi seu PIX — seu encontro guiado de 45 minutos está garantido. ✨\n\n` +
    `Eu sou a AURA. Aqui a gente senta pra olhar de verdade o que está pesando: eu conduzo, você fala no seu ritmo, ` +
    `por texto ou áudio.\n\nMe diz o melhor dia e horário pra gente fazer esse encontro — vale até ` +
    `${new Date(expires).toLocaleDateString("pt-BR")}.`;
  await supabase.from("profiles").update({ pending_insight: `[WELCOME]${welcome}` }).eq("user_id", userId);

  if (phone) {
    try {
      await sendWelcomeWhatsApp(supabase, { phone, name, userId, functionName: "webhook-woovi-taster" });
    } catch (e) {
      await logWhatsappFailure(supabase, {
        functionName: "webhook-woovi-taster", userId, phone,
        content: `[WELCOME_TASTER] ${welcome}`, error: (e as Error)?.message,
      });
    }
  }
  return true;
}

async function activateAccess(
  supabase: any,
  sub: Record<string, any>,
  opts: { isFirstPayment: boolean; valueCents: number; eventId: string; trialEntry?: boolean; cycleDueDate?: string | null; paidAt?: string | null },
): Promise<boolean> {
  try {
    const plan = sub.plan as string;
    const billing = sub.billing_period as string;
    const email = (sub.customer_email as string) || "";
    const name = (sub.customer_name as string) || "";
    const phoneRaw = (sub.customer_phone as string) || "";
    const phone = phoneRaw ? normalizeBrazilianPhone(phoneRaw) : "";

    // Mandato substituído (troca de plano no PIX ou migração pro cartão) não
    // manda mais no perfil: evento atrasado dele não pode reescrever gateway
    // nem validade de quem já está em outro trilho.
    if (sub.replaced_by_subscription_id) {
      console.warn(
        `[webhook-woovi] mandato ${sub.subscription_id} está substituído por ` +
        `${sub.replaced_by_subscription_id} — pagamento registrado, perfil intacto`,
      );
      return true;
    }

    const now = new Date();
    const profileCols = "id, user_id, plan, status, plan_expires_at, phone, email, name, card_gateway, billing_cycle";
    let profile: Record<string, any> | null = null;
    if (sub.user_id) {
      const { data: byId } = await supabase
        .from("profiles").select(profileCols).eq("id", sub.user_id).maybeSingle();
      profile = byId || null;
    }
    if (!profile) {
      const orParts = [`email.eq.${email}`];
      const digits = phoneRaw.replace(/\D/g, "");
      if (digits) orParts.push(`phone.eq.${digits}`, `phone.eq.55${digits}`);
      const { data: prof } = await supabase
        .from("profiles").select(profileCols).or(orParts.join(",")).limit(1).maybeSingle();
      profile = prof || null;
    }
    // Aquisição real: só conta como 1ª compra quem não tinha perfil antes.
    // Degustação gratuita nunca pagou: a 1ª mensalidade é aquisição real e o
    // ciclo do plano começa no pagamento, sem herdar nada da cortesia.
    const fromDegustacao = String(profile?.status || "").toLowerCase() === "degustacao";
    const isNewCustomer = !profile || fromDegustacao;

    // A validade nova SEMPRE parte do `plan_expires_at` do perfil, para a
    // renovação somar ao que o cliente ainda tem.
    const currentExpiry = !fromDegustacao && profile?.plan_expires_at ? new Date(profile.plan_expires_at) : null;
    const base = currentExpiry && currentExpiry > now ? currentExpiry : now;
    // Promo de entrada (trial pago) = 7 dias de acesso; o débito do dia 8 é que
    // estende para o ciclo mensal cheio. Demais pagamentos compram o ciclo todo.
    // Mensalidade compra o ciclo a partir do dia em que o dinheiro entrou.
    // Somar ao vencimento atual só vale para quem pagou em dia; pagamento
    // antigo reconciliado depois (webhook perdido) não pode empilhar um mês a
    // mais sobre um ciclo seguinte já pago.
    const paidAtDate = opts.paidAt ? new Date(opts.paidAt) : null;
    let newExpiry = opts.trialEntry
      ? addDaysUTC(base, TRIAL_DAYS).toISOString()
      : paidAtDate && !Number.isNaN(paidAtDate.getTime())
        ? new Date(Math.max(
          currentExpiry?.getTime() ?? 0,
          addMonths(paidAtDate, CYCLE_MONTHS[billing] ?? 1).getTime(),
        )).toISOString()
        : addMonths(base, CYCLE_MONTHS[billing] ?? 1).toISOString();
    if (!opts.trialEntry && opts.isFirstPayment && billing === "yearly" && sub.replacement_from_subscription_id && sub.replacement_paid_until && profile) {
      const paidUntil = profile.billing_cycle === "monthly" && currentExpiry
        ? new Date(Math.max(currentExpiry.getTime(), Date.parse(sub.replacement_paid_until))).toISOString()
        : sub.replacement_paid_until;
      const target = annualReplacementExpiry(paidAtDate?.toISOString() || now.toISOString(), paidUntil, sub.replacement_access_until);
      // Guarda o resultado antes do perfil; um replay sempre reaplica o mesmo saldo.
      const { error } = await supabase.from("woovi_subscriptions").update({ replacement_access_until: target }).eq("id", sub.id);
      if (error) throw error;
      newExpiry = new Date(Math.max(Date.parse(newExpiry), Date.parse(target))).toISOString();
    }
    const today = now.toISOString().split("T")[0];
    const sessionsCount = PLAN_SESSIONS[plan] ?? 0;

    let userId: string;
    let profileRowId: string | null = profile?.id ?? null;

    if (!profile) {
      // Venda nova por PIX: o perfil nasce aqui. Sem isso o cliente paga e não recebe nada.
      userId = crypto.randomUUID();
      const { data: inserted, error: insErr } = await supabase.from("profiles").insert({
        user_id: userId,
        name: name || "Cliente",
        phone: phone || phoneRaw.replace(/\D/g, "") || null,
        email, plan, status: "active",
        sessions_used_this_month: 0,
        sessions_reset_date: today,
        messages_today: 0,
        last_message_date: today,
        needs_schedule_setup: sessionsCount > 0,
        trial_started_at: now.toISOString(),
        trial_phase: "listening",
        current_journey_id: null,
        current_episode: 0,
        plan_expires_at: newExpiry,
        whatsapp_provider: "meta",
        billing_cycle: billing,
        card_gateway: "woovi",
        payment_failed_at: null,
      }).select("id").maybeSingle();
      if (insErr) {
        console.error("[webhook-woovi] ❌ erro criando profile:", insErr);
        await supabase.from("woovi_subscriptions")
          .update({ last_error: `falha criando perfil para ${email}: ${insErr.message}` })
          .eq("subscription_id", sub.subscription_id);
        return false;
      }
      profileRowId = inserted?.id ?? null;
      console.log(`[webhook-woovi] ✅ profile novo criado: ${userId} (${email})`);
    } else {
      userId = profile.user_id as string;
      const isReturning = profile.status === "canceled" || fromDegustacao;
      const updatePayload: Record<string, unknown> = {
        plan, status: "active", plan_expires_at: newExpiry,
        billing_cycle: billing, card_gateway: "woovi",
        payment_failed_at: null, updated_at: now.toISOString(),
      };
      // Oferta de retenção aceita no PIX: o mandato novo vem no valor do tier,
      // então o entitlement precisa acompanhar (senão o cliente paga Lite e
      // continua com o plano cheio liberado).
      if (billing === "monthly") {
        const mandateValue = Number(sub.value_cents || 0);
        if (mandateValue === 1990) updatePayload.plan_tier = "lite";
        else if (mandateValue === 990) updatePayload.plan_tier = "base";
        else updatePayload.plan_tier = null;
      }
      if (fromDegustacao) {
        updatePayload.degustacao_converted_at = now.toISOString();
        updatePayload.converted_at = now.toISOString();
      }
      if (isReturning) {
        updatePayload.sessions_used_this_month = 0;
        updatePayload.sessions_reset_date = today;
        updatePayload.trial_phase = "listening";
        updatePayload.needs_schedule_setup = sessionsCount > 0;
      }
      const { error: updErr } = await supabase
        .from("profiles").update(updatePayload).eq("user_id", userId);
      if (updErr) {
        console.error("[webhook-woovi] erro atualizando profile:", updErr);
        return false;
      }
    }
    console.log(`[webhook-woovi] ✅ acesso de ${userId} estendido até ${newExpiry} (plano ${plan})`);
    await markCheckoutAccessPaidByReference(supabase, "woovi", sub.subscription_id as string, userId);

    // Cobrança CHEIA do mandato (dia 8 e ciclos seguintes): conversão comercial
    // real. A entrada de R$ 6,90 (`trialEntry`) segue medida como `Purchase`.
    // Quando o mandato não tem trial, o 1º ciclo já é o próprio `Purchase` com o
    // valor cheio — aí não faz sentido duplicar com `Subscribe`.
    if (!opts.trialEntry && !(opts.isFirstPayment && !sub.is_trial)) {
      await fireSubscribeConversion(supabase, {
        eventId: `woovi-sub-${opts.eventId}`,
        email: email || null,
        phone: phone || null,
        firstName: (name || "").split(" ")[0] || null,
        fbp: sub.fbp || null,
        fbc: sub.fbc || null,
        value: opts.valueCents / 100,
        plan,
        billingCycle: billing,
        source: "webhook-woovi",
      });
      try {
        await supabase.from("checkout_funnel_events").insert({
          anon_session_id: `woovi:${sub.subscription_id}`,
          step: "subscription_confirmed",
          plan,
          billing,
          payment_method: "pix_auto",
          detail: "woovi",
          meta: { value_cents: opts.valueCents, subscription_id: sub.subscription_id },
        });
      } catch (e) {
        console.warn("[webhook-woovi] ⚠️ falha registrando subscription_confirmed:", (e as Error)?.message);
      }
    }

    await supabase.from("woovi_subscriptions").update({
      user_id: profileRowId || sub.user_id, status: "ATIVA", last_error: null,
      // Próximo débito parte do VENCIMENTO da parcela (dia-base do mandato na
      // Woovi), não do dia em que o dinheiro caiu: retentativa paga 1 dia
      // depois deslocava a data prevista e a auditoria deixava de enxergar a
      // parcela seguinte (caso 16/10 vs 18/10).
      next_charge_date: opts.trialEntry
        ? brtDate(addDaysUTC(now, TRIAL_DAYS))
        : brtDate(addMonths(
          opts.cycleDueDate ? new Date(`${opts.cycleDueDate}T12:00:00Z`) : now,
          CYCLE_MONTHS[billing] ?? 1,
        )),
    }).eq("subscription_id", sub.subscription_id);

    // Renovação silenciosa: não repete boas-vindas.
    if (!opts.isFirstPayment) return true;

    if (email) {
      try {
        await supabase.from("checkout_sessions")
          .update({ status: "completed", completed_at: new Date().toISOString() })
          .in("payment_method", ["pix", "pix_auto"]).eq("status", "created").eq("email", email);
      } catch (e) {
        console.warn("[webhook-woovi] funil PIX não fechado:", (e as Error)?.message);
      }
      await fireMetaCapiPurchase(supabase, {
        eventId: opts.eventId,
        email,
        phone: phone || undefined,
        firstName: (name || "").split(" ")[0] || undefined,
        fbp: sub.fbp || null,
        fbc: sub.fbc || null,
        value: opts.valueCents / 100,
        plan,
        isFirstPurchase: isNewCustomer,
      });
    }

    try {
      await supabase.from("user_portal_tokens").upsert({ user_id: userId }, { onConflict: "user_id" });
    } catch (e) {
      console.warn("[webhook-woovi] token do portal não criado:", (e as Error)?.message);
    }

    const welcome = plan === "oracoes"
      ? `Oi, ${name}! Seu acesso às Orações e Meditações da Olá Aura está liberado ✨\n\nPreparamos cada uma com muito carinho para trazer paz ao seu coração e renovar suas forças no dia a dia.\n\nAbra agora para ouvir: https://olaaura.com.br/meu-espaco?tab=oracoes`
      : `Oi, ${name}! Seu acesso ao app Olá Aura está liberado ✨\n\nÉ no app que você conversa comigo por texto ou áudio e encontra Sessões, Jornadas, Percurso e Meditações.\n\nAbra agora: https://olaaura.com.br/meu-espaco`;

    await supabase.from("profiles")
      .update({ pending_insight: `[WELCOME]${welcome}` }).eq("user_id", userId);

    if (phone) {
      await sendWelcomeWhatsApp(supabase, { phone, name, userId, functionName: "webhook-woovi" });
    }

    if (email) {
      try {
        await supabase.functions.invoke("send-transactional-email", {
          body: {
            templateName: "welcome",
            recipientEmail: email,
            idempotencyKey: `welcome-woovi-${sub.subscription_id}`,
            templateData: { name, portalUrl: "https://olaaura.com.br/meu-espaco" },
          },
        });
      } catch (e) {
        console.warn("[webhook-woovi] welcome email falhou (non-blocking):", e);
      }
    }
    return true;
  } catch (err) {
    console.error("[webhook-woovi] ❌ activateAccess erro (non-blocking):", err);
    return false;
  }
}

/**
 * Checagem pontual do débito de aprovação (Jornada 3 nativa). Lê só a janela
 * recente do extrato, casa por CPF + valor exato e, achando um E2E ainda não
 * registrado, faz replay de CHARGE_COMPLETED para este mesmo webhook — a trava
 * `access_activated_at` impede ativação dupla se a auditoria chegar depois.
 */
async function findApprovalDebitAndReplay(supabase: any, sub: Record<string, any>): Promise<void> {
  const cpf = String(sub.customer_cpf || "").replace(/\D/g, "");
  const value = Number(sub.value_cents || 0);
  if (!cpf || !value) return;
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const delays = [3000, 8000, 15000, 30000];
  for (const wait of delays) {
    await new Promise((r) => setTimeout(r, wait));
    const { data: paid } = await supabase.from("woovi_charges").select("id")
      .eq("subscription_id", sub.subscription_id).not("paid_at", "is", null).limit(1);
    if (Array.isArray(paid) && paid.length > 0) return; // outro caminho já registrou
    let txs: Record<string, any>[] = [];
    try {
      txs = await listTransactions({ start: since, end: new Date().toISOString() });
    } catch (e) {
      console.warn("[webhook-woovi] extrato indisponível na checagem pontual:", (e as Error)?.message);
      continue;
    }
    const hit = txs.find((t) => {
      const payerCpf = String(t?.payer?.taxID?.taxID || t?.debitParty?.holder?.taxID?.taxID || "").replace(/\D/g, "");
      return String(t?.type || "PAYMENT").toUpperCase() === "PAYMENT"
        && Number(t?.value || 0) === value && payerCpf === cpf && !!t?.endToEndId;
    });
    if (!hit) continue;
    const e2e = String(hit.endToEndId);
    const { data: known } = await supabase.from("woovi_charges").select("id")
      .eq("installment_id", e2e).maybeSingle();
    if (known?.id) return;
    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    await fetch(`${url}/functions/v1/webhook-woovi`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        event: "OPENPIX:CHARGE_COMPLETED",
        charge: {
          value, status: "COMPLETED", correlationID: e2e,
          paidAt: hit.time || hit.createdAt || new Date().toISOString(),
          comment: "checagem pontual do extrato pós-aprovação",
        },
        pix: { subType: "PIX_AUTOMATIC", endToEndId: e2e },
        subscription: {
          globalID: sub.global_id, correlationID: sub.correlation_id, subscriptionId: sub.subscription_id,
        },
      }),
    });
    console.log(`[webhook-woovi] ✅ débito de aprovação ${e2e} achado no extrato (${sub.subscription_id})`);
    return;
  }
  console.log(`[webhook-woovi] débito de aprovação ainda não está no extrato (${sub.subscription_id}) — fica com a auditoria`);
}

/** Localiza o mandato por qualquer um dos identificadores que a Woovi manda. */
async function findSubscription(
  supabase: any, ids: (string | null | undefined)[],
): Promise<Record<string, any> | null> {
  const clean = ids.filter((v): v is string => !!v);
    for (const id of clean) {
      // `entry_charge_correlation_id` liga a cobrança avulsa de entrada (Jornada
      // composta) ao mandato — sem ela, o pagamento da entrada não acha o mandato.
      for (const col of ["subscription_id", "correlation_id", "global_id", "recurrency_id", "entry_charge_correlation_id"]) {
        const { data } = await supabase.from("woovi_subscriptions").select("*").eq(col, id).maybeSingle();
        if (data) return data;
      }
    }
    return null;
}

/**
 * Vencimento do ciclo, procurado em todos os lugares onde a Woovi pode colocá-lo.
 * Último recurso: a data prevista de débito do próprio mandato (`next_charge_date`),
 * que é o que a Aura contratou com o cliente.
 */
function cycleDueDate(
  charge: Record<string, any>,
  body: Record<string, any>,
  sub: Record<string, any>,
): string | null {
  const raw = charge?.expiresDate || charge?.dueDate || charge?.paymentDate
    || (body as any)?.cobr?.dueDate || (body as any)?.installment?.dateGenerateCharge
    || (body as any)?.pixAutomatic?.dueDate || sub?.next_charge_date || null;
  return raw ? String(raw).slice(0, 10) : null;
}

/**
 * Ciclo do mandato não pago: registra a cobrança e entra na RECUPERAÇÃO
 * SILENCIOSA de ~30 dias.
 *
 * Por que silenciosa: no PIX Automático o cliente cancela o mandato com um
 * clique no app do banco. Avisar "seu pagamento falhou" é convite pro
 * cancelamento definitivo, enquanto a chance real é simplesmente falta de saldo
 * num dia do mês. Então:
 *   • zero mensagem de falha e zero corte de acesso por ~28 dias;
 *   • reciclagem da parcela a cada 7 dias (4 tentativas, cada uma com a
 *     política técnica 3R/7D da Woovi por baixo) → cobre o mês inteiro;
 *   • só depois de esgotar tudo, UMA conversa com oferta (30% off → Lite).
 * Isso espelha o cartão, onde o acesso segue liberado durante os ~21 dias de
 * Smart Retries do Stripe e o corte só acontece no cancelamento.
 */
async function handleUnpaidCycle(
  supabase: any,
  sub: Record<string, any>,
  charge: {
    chargeId: string; status: string; valueCents: number; dueDate: string | null;
    payload: unknown; tryLevel?: boolean;
  },
): Promise<void> {
  // 1) Persistência da cobrança em aberto (kind=cycle) para auditoria.
  const { data: existing } = await supabase.from("woovi_charges")
    .select("id").eq("installment_id", charge.chargeId).maybeSingle();
  if (existing?.id) {
    await supabase.from("woovi_charges")
      .update({ status: charge.status, raw_payload: charge.payload }).eq("id", existing.id);
  } else {
    const { count } = await supabase.from("woovi_charges")
      .select("id", { count: "exact", head: true })
      .eq("subscription_id", sub.subscription_id);
    await supabase.from("woovi_charges").insert({
      subscription_id: sub.subscription_id,
      installment_id: charge.chargeId,
      user_id: sub.user_id,
      cycle_index: Number(count || 0),
      value_cents: charge.valueCents,
      due_date: charge.dueDate,
      status: charge.status,
      kind: "cycle",
      raw_payload: charge.payload,
    });
  }

  // Rejeição de tentativa intermediária: a Woovi ainda retenta sozinha.
  if (charge.tryLevel) {
    console.log(`[webhook-woovi] tentativa intermediária ${charge.chargeId} (${charge.status}) — sem ação`);
    return;
  }

  if (!sub.user_id) {
    console.warn(`[webhook-woovi] ciclo ${charge.chargeId} não pago sem user_id — recuperação não iniciada`);
    return;
  }

  const { data: profile } = await supabase.from("profiles")
    .select("id, user_id, phone, name").eq("id", sub.user_id).maybeSingle();
  if (!profile?.user_id) {
    console.warn(`[webhook-woovi] profile ${sub.user_id} não encontrado — recuperação não iniciada`);
    return;
  }

  // NÃO gravamos payment_failed_at nem cortamos acesso: durante a janela de
  // recuperação o cliente segue com a Aura normalmente (paridade com o cartão).
  await supabase.from("woovi_subscriptions")
    .update({ last_error: `ciclo ${charge.chargeId} não pago (${charge.status}) — recuperação silenciosa iniciada` })
    .eq("id", sub.id);

  // 2) Abre a recuperação agora (idempotente por subscription_id): uma
  // tentativa na CobR viva + CobR do ciclo seguinte na janela do Bacen.
  const { data: dup } = await supabase.from("scheduled_tasks")
    .select("id").in("task_type", ["woovi_cycle_recycle", "woovi_next_cycle_cobr", "woovi_recovery_offer"])
    .eq("status", "pending")
    .contains("payload", { subscription_id: sub.subscription_id }).limit(1);
  if (Array.isArray(dup) && dup.length > 0) {
    console.log(`[webhook-woovi] reciclagem já agendada para ${sub.subscription_id}`);
    return;
  }
  const { error } = await supabase.from("scheduled_tasks").insert({
    user_id: profile.user_id,
    task_type: "woovi_cycle_recycle",
    execute_at: new Date().toISOString(),
    status: "pending",
    payload: {
      provider: "woovi",
      subscription_id: sub.subscription_id,
      payment_id: charge.chargeId,
      attempt: 1,
      started_at: new Date().toISOString(),
    },
  });
  if (error) console.error("[webhook-woovi] erro agendando reciclagem:", error.message);
  else console.log(`[webhook-woovi] recuperação silenciosa iniciada para ${sub.subscription_id}`);
}

/**
 * Acha o mandato e a parcela liquidada de um débito recorrente. Procura pelo
 * recurrencyId e, na falta, pelos mandatos vivos do CPF pagador; só aceita se
 * a parcela remota CONCLUÍDA tiver o mesmo identificador (prova na fonte).
 */
async function resolveRecurringNotice(
  supabase: any,
  notice: { cobrId: string; endToEndId: string | null; payerCpf: string | null; recurrencyId: string | null },
): Promise<{ subscriptionId: string; installment: Record<string, any> } | null> {
  const candidates: Record<string, any>[] = [];
  if (notice.recurrencyId) {
    const { data } = await supabase.from("woovi_subscriptions").select("subscription_id")
      .eq("recurrency_id", notice.recurrencyId);
    candidates.push(...(data || []));
  }
  if (candidates.length === 0 && notice.payerCpf) {
    const { data } = await supabase.from("woovi_subscriptions").select("subscription_id")
      .eq("customer_cpf", notice.payerCpf).not("subscription_id", "is", null)
      .order("created_at", { ascending: false }).limit(5);
    candidates.push(...(data || []));
  }
  for (const c of candidates) {
    try {
      const list = await listInstallments(String(c.subscription_id));
      const hit = findPaidInstallment(list as Record<string, any>[], notice.cobrId)
        || (notice.endToEndId ? findPaidInstallment(list as Record<string, any>[], notice.endToEndId) : null);
      if (hit) return { subscriptionId: String(c.subscription_id), installment: hit };
    } catch (e) {
      // Woovi indisponível: devolve erro para ela reenviar o aviso.
      throw new Error(`parcelas indisponíveis para ${c.subscription_id}: ${(e as Error)?.message}`);
    }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  // A Woovi faz um GET/POST de validação ao registrar a URL.
  if (req.method === "GET") {
    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const body = await req.json().catch(() => ({} as Record<string, any>));
    console.log("[webhook-woovi] recebido:", JSON.stringify(body).slice(0, 1500));

    const event = String(body.event || "");
    let charge = (body.charge || {}) as Record<string, any>;
    let subPayload = (body.subscription || {}) as Record<string, any>;

    // ---- 0) Débito recorrente do PIX Automático ----------------------------
    // A mensalidade debitada no banco chega como transação (`subType:
    // PIX_AUTOMATIC`) ou objeto `cobr` — nunca em `body.charge`. Traduzimos para
    // o caminho único de cobrança paga, confirmando na parcela remota do mandato.
    if (!charge.correlationID && !charge.globalID && !charge.identifier) {
      const notice = extractRecurringPayment(body);
      if (notice) {
        const resolved = await resolveRecurringNotice(supabase, notice);
        if (!resolved) {
          console.warn(`[webhook-woovi] débito recorrente ${notice.cobrId} sem parcela confirmada — fica com a auditoria`);
          return new Response(JSON.stringify({ received: true, unmatched: notice.cobrId }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        charge = {
          correlationID: notice.cobrId,
          status: "COMPLETED",
          value: notice.valueCents || resolved.installment?.value,
          paidAt: resolved.installment?.cobr?.paymentDate || notice.paidAt,
          dueDate: resolved.installment?.dateGenerateCharge || null,
          comment: "débito recorrente PIX Automático",
        };
        subPayload = { globalID: resolved.subscriptionId, subscriptionId: resolved.subscriptionId };
        (body as Record<string, any>).installment = resolved.installment;
        (body as Record<string, any>).__installmentConfirmed = true;
      }
    }
    const pixRecurring = (body.pixRecurring || subPayload.pixRecurring || {}) as Record<string, any>;

    const subIds = [
      subPayload.globalID, subPayload.correlationID, subPayload.subscriptionId,
      pixRecurring.recurrencyId, charge.subscriptionGlobalID, charge.subscriptionID,
    ];

    // ---- 1) Ciclo de vida do mandato ---------------------------------------
    // IMPORTANTE: `subscription.status = ACTIVE` significa apenas "assinatura
    // criada na Woovi" — NÃO é a aprovação do débito automático pelo banco. Só o
    // status do `pixRecurring` autoriza marcar APROVADA; do objeto assinatura
    // aceitamos apenas cancelamento/rejeição.
    const pixMandateStatus = String(pixRecurring.status || "").toUpperCase();
    const subObjStatus = String(subPayload.status || "").toUpperCase();
    const mandateStatus = pixMandateStatus || subObjStatus;
    const canApprove = !!pixMandateStatus;
    const isMandateEvent = Boolean(subPayload.globalID || pixRecurring.recurrencyId) && !!mandateStatus;

    if (isMandateEvent) {
      const key = `mandate:${subPayload.globalID || pixRecurring.recurrencyId}:${mandateStatus}`;
      if (await claimEvent(supabase, key, "mandate", body)) {
        try {
          const sub = await findSubscription(supabase, subIds);
          if (!sub) {
            console.warn("[webhook-woovi] mandato desconhecido:", subIds.filter(Boolean).join(","));
          } else {
            const approvedNow = canApprove && APPROVED_STATUSES.includes(mandateStatus);
            let localStatus = sub.status as string;
            if (approvedNow) localStatus = "APROVADA";
            else if (REJECTED_STATUSES.includes(mandateStatus)) localStatus = "REJEITADA";
            else if (CANCELED_STATUSES.includes(mandateStatus)) localStatus = "CANCELADA";

            await supabase.from("woovi_subscriptions").update({
              status: localStatus,
              pix_status: mandateStatus,
              recurrency_id: pixRecurring.recurrencyId || sub.recurrency_id,
              raw_payload: body,
              ...(approvedNow
                ? { mandate_approved_at: sub.mandate_approved_at || new Date().toISOString() }
                : {}),
              ...(extractPayerBank(body) ? { payer_bank: extractPayerBank(body) } : {}),
            }).eq("id", sub.id);

            // Promo de entrada: o mandato foi criado com o valor promocional para
            // que o primeiro débito fosse baratinho. Depois de aprovado, subimos a
            // assinatura para o preço cheio — assim os ciclos seguintes cobram o
            // valor normal sem precisar de nova autorização (valor variável).
            // Bump do valor: só na Jornada 3 nativa. Na composta o mandato já nasce
            // no valor cheio (R$ 29,90) — a entrada vem de uma cobrança avulsa, então
            // não há valor para subir e o app do banco mostra "R$ 29,90/mês" fixo.
            if (approvedNow && sub.is_trial
                && sub.value_cents > (sub.trial_value_cents ?? 0)
                && sub.creation_mode !== "composed") {
              const upd = await wooviFetch(
                `/api/v1/subscriptions/${encodeURIComponent(sub.subscription_id)}/value`,
                { method: "PUT", body: { value: sub.value_cents } },
              );
              if (!upd.ok) {
                console.error(`[webhook-woovi] ⚠️ falha subindo valor do mandato ${sub.subscription_id}: HTTP ${upd.status}`);
                await supabase.from("woovi_subscriptions").update({
                  last_error: `valor cheio não aplicado (HTTP ${upd.status}) — ciclos podem cobrar o promocional`,
                }).eq("id", sub.id);
              } else {
                console.log(`[webhook-woovi] ✅ mandato ${sub.subscription_id} atualizado para R$ ${(sub.value_cents / 100).toFixed(2)}`);
              }
            }

            // Mandato novo aprovado = troca de plano/reentrada. Todo mandato vivo
            // ANTERIOR do mesmo cliente é aposentado aqui (na Woovi e aqui),
            // senão o cliente fica com duas autorizações ativas e leva dois
            // débitos — e a auditoria fica acusando "ciclo sem cobrança" no
            // mandato que ninguém usa mais.
            if (approvedNow) {
              const or = [
                sub.user_id ? `user_id.eq.${sub.user_id}` : null,
                sub.customer_email ? `customer_email.eq.${sub.customer_email}` : null,
              ].filter(Boolean).join(",");
              if (or) {
                const { data: siblings } = await supabase
                  .from("woovi_subscriptions")
                  .select("id, subscription_id")
                  .in("status", MANDATE_ACTIVE_STATUSES)
                  .is("replaced_by_subscription_id", null)
                  .neq("id", sub.id)
                  .or(or);
                for (const old of siblings || []) {
                  await retireWooviMandate(supabase, old, sub.subscription_id, () => wooviFetch(
                    `/api/v1/subscriptions/${encodeURIComponent(old.subscription_id)}/cancel`, { method: "PUT" },
                  ));
                  console.log(`[webhook-woovi] mandato antigo ${old.subscription_id} aposentado → ${sub.subscription_id}`);
                }
              }
            }

            // Mandato revogado no app do banco = churn silencioso. Antes só
            // gravávamos payment_failed_at e nada disparava; agora abrimos na
            // hora a oferta de reautorização (número de recuperação), desde
            // que o cliente siga no trilho Woovi — quem já migrou para outro
            // meio de pagamento não é abordado.
            if (CANCELED_STATUSES.includes(mandateStatus) && sub.user_id && !sub.replaced_by_subscription_id) {
              const { data: prof } = await supabase.from("profiles")
                .select("user_id, status, card_gateway")
                .eq("id", sub.user_id).maybeSingle();
              const noTrilhoWoovi = !prof?.card_gateway || prof.card_gateway === "woovi";
              if (prof && noTrilhoWoovi) {
                await supabase.from("profiles")
                  .update({ payment_failed_at: new Date().toISOString() })
                  .eq("id", sub.user_id);
                const vivo = ["active", "trial", "past_due"].includes(String(prof.status));
                if (vivo && prof.user_id && sub.subscription_id) {
                  const { data: pend } = await supabase.from("scheduled_tasks")
                    .select("id")
                    .in("task_type", ["woovi_recovery_offer", "woovi_recovery_final"])
                    .in("status", ["pending", "executing"])
                    .contains("payload", { subscription_id: sub.subscription_id })
                    .limit(1);
                  if (!pend?.length) {
                    await supabase.from("scheduled_tasks").insert({
                      user_id: prof.user_id,
                      task_type: "woovi_recovery_offer",
                      execute_at: new Date(Date.now() + 60 * 1000).toISOString(),
                      status: "pending",
                      payload: {
                        provider: "woovi",
                        subscription_id: sub.subscription_id,
                        offer_step: 1,
                        source: "mandate_revoked_webhook",
                      },
                    });
                    await supabase.from("woovi_subscriptions")
                      .update({ reauth_notified_at: new Date().toISOString() })
                      .eq("id", sub.id);
                  }
                }
              }
            }

            // Aprovação/recusa do mandato chegou, mas a entrada ainda não consta
            // como paga: a Woovi às vezes não manda CHARGE_COMPLETED da parcela
            // inicial. Disparamos a auditoria agora — ela só ativa o plano se
            // achar o pagamento real (E2E) no extrato; mandato sozinho não ativa.
            // A recusa do mandato NUNCA desfaz um ciclo já pago.
            // Jornada 3 nativa: o débito de aprovação só aparece no extrato. Em vez
            // de esperar a varredura geral (que levou horas), procuramos AGORA o
            // pagamento deste CPF/valor nos últimos minutos. Só libera se o dinheiro
            // estiver no extrato; a ativação continua passando pelo replay da cobrança.
            if (approvedNow && sub.creation_mode !== "composed" && !sub.replaced_by_subscription_id) {
              const job = findApprovalDebitAndReplay(supabase, sub)
                .catch((e: Error) => console.warn("[webhook-woovi] checagem pontual de extrato falhou:", e?.message));
              // deno-lint-ignore no-explicit-any
              (globalThis as any).EdgeRuntime?.waitUntil?.(job);
            }
            if ((approvedNow || REJECTED_STATUSES.includes(mandateStatus)) && !sub.entry_paid_at) {
              supabase.functions.invoke("woovi-pix-audit", { body: { extrato_days: 2, trigger: "mandate_event" } })
                .catch((e: Error) => console.warn("[webhook-woovi] auditoria pós-mandato falhou:", e?.message));
            }

            // Mandato RECUSADO pelo banco com entrada já paga: o cliente tem
            // acesso de 7 dias mas nenhuma renovação vai acontecer. Antes esse
            // caso esperava a varredura genérica de "mandato pendente"; agora
            // avisamos na hora, com o link de autorização, sem depender do cron.
            if (REJECTED_STATUSES.includes(mandateStatus)
                && sub.entry_paid_at && !sub.replaced_by_subscription_id
                && !sub.mandate_followup_sent_at) {
              const firstName = String(sub.customer_name || "").split(" ")[0] || "tudo bem";
              const link = sub.authorization_url || null;
              const text = `Oi, ${firstName}! Seu pagamento entrou e seu acesso já está liberado. `
                + `Só que o seu banco não confirmou a autorização do débito automático de `
                + `R$ ${((sub.value_cents || 0) / 100).toFixed(2).replace(".", ",")}/mês `
                + `(costuma aparecer como "Pix Automático").\n\n`
                + (link ? `Você autoriza por aqui:\n${link}\n\n` : "")
                + `Sem isso sua assinatura não renova — e eu não quero te perder no meio do caminho.`;
              const phoneR = sub.customer_phone ? normalizeBrazilianPhone(sub.customer_phone) : null;
              if (phoneR) {
                let uid: string | undefined;
                if (sub.user_id) {
                  const { data: p } = await supabase.from("profiles")
                    .select("user_id").eq("id", sub.user_id).maybeSingle();
                  uid = p?.user_id ?? undefined;
                }
                if (uid) {
                  await supabase.from("profiles")
                    .update({ pending_insight: `[CONTENT]${text}` }).eq("user_id", uid);
                }
                try {
                  const r = await sendProactive(phoneR, text, "reconnect", uid);
                  if (r?.success) {
                    await supabase.from("woovi_subscriptions")
                      .update({ mandate_followup_sent_at: new Date().toISOString() })
                      .eq("id", sub.id);
                    console.log(`[webhook-woovi] ✅ aviso de mandato recusado enviado (${sub.subscription_id})`);
                  } else {
                    await logWhatsappFailure(supabase, {
                      functionName: "webhook-woovi",
                      userId: uid ?? null,
                      phone: phoneR,
                      content: `[MANDATO_RECUSADO] ${text}`,
                      error: r?.error ?? null,
                    });
                  }
                } catch (e) {
                  await logWhatsappFailure(supabase, {
                    functionName: "webhook-woovi",
                    userId: uid ?? null,
                    phone: phoneR,
                    content: `[MANDATO_RECUSADO] ${text}`,
                    error: (e as Error)?.message,
                  });
                }
              }
            }
          }
          await finishEvent(supabase, key);
        } catch (e) {
          await failEvent(supabase, key, (e as Error)?.message || "erro no mandato");
          throw e;
        }
      }
    }

    // ---- 2) Cobrança liquidada (dinheiro entrou) ---------------------------
    const chargeStatus = String(charge.status || "").toUpperCase();
    const chargePaid = PAID_STATUSES.includes(chargeStatus)
      || PAID_STATUSES.some((s) => event.toUpperCase().includes(s));
    const chargeId = charge.correlationID || charge.globalID || charge.identifier;

    // Cobrança avulsa do encontro de R$ 6,90: caminho próprio, sem mandato.
    if (chargePaid && chargeId && isTasterCorrelationId(chargeId)) {
      const key = `charge:${chargeId}:taster`;
      if (await claimEvent(supabase, key, "charge", body)) {
        try {
          const confirmed = await confirmChargePaid(String(chargeId));
          if (confirmed !== null && !PAID_STATUSES.includes(confirmed.toUpperCase())) {
            throw new Error(`Woovi não confirma pagamento do taster ${chargeId} (status ${confirmed})`);
          }
          const ok = await activateTaster(supabase, {
            correlationId: String(chargeId),
            valueCents: Number(charge.value ?? 690),
            paidAt: charge.paidAt || new Date().toISOString(),
            body,
          });
          if (!ok) throw new Error(`falha ativando taster ${chargeId}`);
          await finishEvent(supabase, key);
        } catch (e) {
          await failEvent(supabase, key, (e as Error)?.message || "erro no taster");
          throw e;
        }
      }
      return new Response(JSON.stringify({ ok: true, taster: String(chargeId) }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (chargePaid && chargeId) {
      const key = `charge:${chargeId}:paid`;
      if (await claimEvent(supabase, key, "charge", body)) {
        try {
          const sub = await findSubscription(supabase, [
            ...subIds, charge.subscriptionCorrelationID, charge.correlationID,
          ]);
          if (!sub) {
            console.warn(`[webhook-woovi] cobrança ${chargeId} sem mandato conhecido — nada a ativar`);
            await finishEvent(supabase, key);
          } else {
            // Confiança vem da API, não do corpo do webhook.
            const confirmed = (body as Record<string, any>).__installmentConfirmed
              ? "COMPLETED"
              : await confirmChargePaid(String(charge.correlationID || chargeId));
            if (confirmed !== null && !PAID_STATUSES.includes(confirmed.toUpperCase())) {
              throw new Error(`Woovi não confirma pagamento de ${chargeId} (status ${confirmed})`);
            }

            const valueCents = Number(charge.value ?? sub.value_cents ?? 0);
            const paidAt = charge.paidAt || new Date().toISOString();
            // Entrada da jornada composta: cobrança avulsa amarrada ao mandato.
            const isEntryCharge = sub.creation_mode === "composed"
              && !!sub.entry_charge_correlation_id
              && String(chargeId) === String(sub.entry_charge_correlation_id);
            const payerBank = extractPayerBank(body);
            if (isEntryCharge) {
              await supabase.from("woovi_subscriptions").update({
                entry_paid_at: sub.entry_paid_at || paidAt,
                ...(payerBank ? { payer_bank: payerBank } : {}),
              }).eq("id", sub.id);
            }

            // Mesma parcela já gravada por outro identificador (E2E do extrato)?
            // Então este aviso é o mesmo dinheiro: não cria segunda linha.
            const inst = (body as Record<string, any>).installment;
            if (inst) {
              const aliases = installmentAliases(inst).filter((a) => a !== String(chargeId));
              if (aliases.length) {
                const { data: twin } = await supabase.from("woovi_charges").select("id")
                  .eq("subscription_id", sub.subscription_id).in("installment_id", aliases)
                  .not("paid_at", "is", null).limit(1);
                if (Array.isArray(twin) && twin.length) {
                  console.log(`[webhook-woovi] parcela ${chargeId} já registrada como ${aliases.join(",")} — ignorada`);
                  await finishEvent(supabase, key);
                  return new Response(JSON.stringify({ received: true, duplicate: true }), {
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                  });
                }
              }
            }
            const { data: existing } = await supabase.from("woovi_charges")
              .select("id, cycle_index, access_activated_at, due_date")
              .eq("installment_id", String(chargeId)).maybeSingle();

            let chargeRowId = existing?.id as string | undefined;
            let cycleIndex = existing?.cycle_index ?? 0;
            if (!chargeRowId) {
              // Ciclo 0 = pagamento de entrada da jornada 3; os seguintes contam a partir de 1.
              const { count } = await supabase.from("woovi_charges")
                .select("id", { count: "exact", head: true })
                .eq("subscription_id", sub.subscription_id);
              cycleIndex = Number(count || 0);
              const { data: inserted, error: insErr } = await supabase.from("woovi_charges").insert({
                subscription_id: sub.subscription_id,
                installment_id: String(chargeId),
                cobr_id: charge.globalID || null,
                user_id: sub.user_id,
                cycle_index: cycleIndex,
                value_cents: valueCents,
                // Vencimento do ciclo: a CobR do PIX Automático não traz
                // `expiresDate`; sem os fallbacks abaixo TODA mensalidade ficava
                // sem vencimento gravado e "pagou no dia certo?" era inverificável.
                due_date: cycleDueDate(charge, body, sub),
                status: chargeStatus || "COMPLETED",
                paid_at: paidAt,
                kind: isEntryCharge ? "entry" : (cycleIndex === 0 ? "entry" : "cycle"),
                payer_bank: payerBank,
                raw_payload: body,
              }).select("id").maybeSingle();
              if (insErr) throw new Error(`falha registrando cobrança: ${insErr.message}`);
              chargeRowId = inserted?.id;
            } else {
              // Nunca sobrescreve um vencimento já correto: só preenche o vazio.
              const due = existing?.due_date ? null : cycleDueDate(charge, body, sub);
              await supabase.from("woovi_charges").update({
                status: chargeStatus || "COMPLETED", paid_at: paidAt, raw_payload: body,
                ...(payerBank ? { payer_bank: payerBank } : {}),
                ...(due ? { due_date: due } : {}),
              }).eq("id", chargeRowId);
            }

            if (chargeRowId && await claimChargeActivation(supabase, chargeRowId)) {
              // Funil: primeira cobrança paga = compra confirmada no trilho PIX.
              if (cycleIndex === 0) {
                try {
                  await supabase.from("checkout_funnel_events").insert({
                    anon_session_id: `woovi:${sub.subscription_id}`,
                    step: "purchase_confirmed",
                    payment_method: "pix_auto",
                    detail: "woovi",
                    meta: { charge_id: String(chargeId), value_cents: valueCents, payer_bank: payerBank ?? null },
                  });
                } catch (e) {
                  console.warn("[webhook-woovi] ⚠️ falha registrando purchase_confirmed:", e instanceof Error ? e.message : e);
                }
              }
              const ok = await activateAccess(supabase, sub, {
                isFirstPayment: cycleIndex === 0,
                valueCents,
                eventId: `woovi-${chargeId}-purchase`,
                // Entrada promocional: 7 dias de acesso até o débito do dia 8.
                trialEntry: isEntryCharge && !!sub.is_trial,
                paidAt,
                cycleDueDate: (() => {
                  const raw = charge?.dueDate || (body as any)?.installment?.dateGenerateCharge || null;
                  return raw ? String(raw).slice(0, 10) : null;
                })(),
              });
              if (!ok) {
                // Libera a reserva para o reenvio da Woovi tentar de novo.
                await supabase.from("woovi_charges")
                  .update({ access_activated_at: null }).eq("id", chargeRowId);
                throw new Error("ativação de acesso falhou — devolvendo para retentativa");
              }
              if (sub.retention_offer_id) {
                await supabase.from("retention_offers").update({
                  provider_payment_id: String(chargeId),
                  provider_subscription_id: sub.subscription_id,
                  amount_cents: valueCents,
                }).eq("id", sub.retention_offer_id);
                await recordRetentionOfferEvent(supabase, sub.retention_offer_id, "paid", "webhook_woovi", String(chargeId), { value_cents: valueCents, cycle_index: cycleIndex });
                await recordRetentionOfferEvent(supabase, sub.retention_offer_id, "applied", "webhook_woovi", String(chargeId));
              }
            }

            // Dinheiro entrou: mata qualquer cadência de recuperação pendente.
            // Sem isso o cliente que regularizou ainda podia receber a oferta
            // de 30% off dias depois.
            if (sub?.subscription_id) {
              await supabase.from("scheduled_tasks")
                .update({ status: "canceled", executed_at: new Date().toISOString() })
                .in("task_type", [
                  "woovi_cycle_recycle", "woovi_next_cycle_cobr",
                  "woovi_recovery_offer", "woovi_recovery_final",
                ])
                .eq("status", "pending")
                .contains("payload", { subscription_id: sub.subscription_id });
            }
            await finishEvent(supabase, key);
          }
        } catch (e) {
          await failEvent(supabase, key, (e as Error)?.message || "erro na cobrança");
          throw e;
        }
      }
    }

    // ---- 3) Cobrança de ciclo não paga → recuperação silenciosa -----------
    // A entrada não entra aqui: QR de checkout abandonado é assunto do
    // recover-abandoned-checkout / woovi-pix-audit, não de dunning.
    const chargeUnpaid = UNPAID_CHARGE_STATUSES.includes(chargeStatus)
      || UNPAID_CHARGE_STATUSES.some((s) => event.toUpperCase().includes(s));
    if (chargeUnpaid && chargeId && !chargePaid) {
      const key = `charge:${chargeId}:unpaid:${chargeStatus || "unknown"}`;
      if (await claimEvent(supabase, key, "charge_unpaid", body)) {
        try {
          const sub = await findSubscription(supabase, [
            ...subIds, charge.subscriptionCorrelationID, charge.correlationID,
          ]);
          const isEntryCharge = !!sub && sub.creation_mode === "composed"
            && !!sub.entry_charge_correlation_id
            && String(chargeId) === String(sub.entry_charge_correlation_id);
          if (!sub || isEntryCharge) {
            console.log(`[webhook-woovi] cobrança ${chargeId} não paga ignorada (entrada ou sem mandato)`);
          } else {
            await handleUnpaidCycle(supabase, sub, {
              chargeId: String(chargeId),
              status: chargeStatus || "UNPAID",
              valueCents: Number(charge.value ?? sub.value_cents ?? 0),
              dueDate: charge.expiresDate ? String(charge.expiresDate).slice(0, 10) : null,
              payload: body,
              tryLevel: TRY_LEVEL_MARKERS.some((m) =>
                (chargeStatus || "").includes(m) || event.toUpperCase().includes(m)),
            });
          }
          await finishEvent(supabase, key);
        } catch (e) {
          await failEvent(supabase, key, (e as Error)?.message || "erro na recuperação do ciclo");
          throw e;
        }
      }
    }

    // ---- 4) Disputa (MED / chargeback) -------------------------------------
    // Numa disputa MED quem julga é o Banco Central e o silêncio conta contra
    // nós: sem evidência o valor volta E fica registro de fraude na conta, que
    // repetido desabilita a conta Woovi. Então gravamos e disparamos a defesa
    // automática no mesmo instante, sem etapa manual.
    const dispute = (body.dispute || body.med || {}) as Record<string, any>;
    const disputeId = dispute.id || dispute.globalID || dispute.disputeId || null;
    const isDisputeEvent = !!disputeId
      || event.toUpperCase().includes("DISPUTE")
      || event.toUpperCase().includes("MED");

    if (isDisputeEvent && disputeId) {
      const disputeStatus = String(dispute.status || "").toUpperCase();
      const key = `dispute:${disputeId}:${disputeStatus || "new"}`;
      if (await claimEvent(supabase, key, "dispute", body)) {
        try {
          // A Woovi varia o envelope do identificador Bacen entre eventos. A
          // defesa também faz a busca profunda na cobrança, mas persistir aqui
          // permite disparo imediato no primeiro webhook.
          const endToEndId = dispute.endToEndId || dispute.endToEndID
            || charge.endToEndId || charge.endToEndID
            || localizarEndToEndId(body)
            || null;
          const valueCents = Number(dispute.value ?? dispute.amount ?? charge.value ?? 0) || null;

          const { data: existing } = await supabase.from("woovi_disputes")
            .select("id, evidence_sent_at").eq("dispute_id", String(disputeId)).maybeSingle();

          if (existing) {
            await supabase.from("woovi_disputes").update({
              status: disputeStatus || null,
              ...(endToEndId ? { end_to_end_id: String(endToEndId) } : {}),
              raw_payload: body,
              // Fecho de disputa: guarda o resultado para o painel.
              ...(["WON", "LOST", "CLOSED", "REFUNDED", "CANCELED"].includes(disputeStatus)
                ? { resolution: disputeStatus, resolved_at: new Date().toISOString() }
                : {}),
            }).eq("id", existing.id);
          } else {
            await supabase.from("woovi_disputes").insert({
              dispute_id: String(disputeId),
              dispute_type: String(dispute.type || "MED").toUpperCase(),
              status: disputeStatus || null,
              end_to_end_id: endToEndId ? String(endToEndId) : null,
              value_cents: valueCents,
              customer_name: dispute.payer?.name || dispute.customer?.name || null,
              dispute_reason: dispute.reason || dispute.description || null,
              raw_payload: body,
            });
          }

          // Só defende disputa ainda aberta e sem evidência enviada.
          const openStatus = !["WON", "LOST", "CLOSED", "REFUNDED", "CANCELED"].includes(disputeStatus);
          if (openStatus && !existing?.evidence_sent_at) {
            const { error: invokeErr } = await supabase.functions.invoke("woovi-dispute-defense", {
              body: { disputeId: String(disputeId) },
            });
            if (invokeErr) {
              console.error("[webhook-woovi] falha ao disparar defesa:", invokeErr.message);
            }
          }
          await finishEvent(supabase, key);
        } catch (e) {
          await failEvent(supabase, key, (e as Error)?.message || "erro na disputa");
          throw e;
        }
      }
    }


    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[webhook-woovi] erro:", error);
    // 500 faz a Woovi reenviar — melhor reprocessar do que perder dinheiro.
    return new Response(JSON.stringify({ error: (error as Error)?.message || "erro" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
