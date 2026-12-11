// Edge function: cria a autorização de PIX AUTOMÁTICO (Bacen) via Woovi/OpenPix
// na JORNADA 3 (`PAYMENT_ON_APPROVAL`) — um único QR Code que, no mesmo scan,
// cobra o valor de entrada E autoriza os débitos futuros.
//
// Por que a Woovi e não o Inter: o Inter só implementa a Jornada 2 (pagamento e
// autorização separados), o que quebrava a promo "1ª semana R$ 6,90 + mensal
// cheio". A Woovi faz a jornada composta, mesma UX do antigo QR integrado do Asaas.
//
// O trial pago usa uma cobrança avulsa de entrada e um mandato ONLY_RECURRENCY
// com `value` cheio. Campos de faixa, como `minimumValue`, não podem ser enviados:
// eles fazem o PSP registrar a autorização como variável no arranjo Pix.
//
// A ativação de acesso NUNCA acontece aqui — só no webhook, com dinheiro entrando.
import { offerValueCents, retentionBillingCycle } from "../_shared/retention-prices.ts";
import { PIX_PLAN_PRICES as PRICES } from "../_shared/pix-plan-prices.ts";
import { offerIsPayable, retentionTerms, SUPPORT_OFFER_COLUMNS } from "../_shared/support-retention.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
// @ts-expect-error A declaração CommonJS omite o default disponibilizado pelo módulo ESM em execução.
import QRCode from "https://esm.sh/qrcode@1.5.4";
import {
  wooviFetch, brtDate, WOOVI_FREQUENCY,
  normalizeMandateStatus, MANDATE_ACTIVE_STATUSES,
} from "../_shared/woovi.ts";
import { composeQr, extractWooviUrl } from "../_shared/pix-emv.ts";
import { buildFixedPixRecurringOptions } from "../_shared/woovi-subscription-payload.ts";
import { saveMetaIdentity } from "../_shared/meta-identity.ts";
import { saveCheckoutAccessClaim } from "../_shared/checkout-access.ts";
import { createWithWooviReconciliation } from "../_shared/woovi-create-recovery.ts";
import { releaseExpiredWooviRequest } from "../_shared/woovi-request-key.ts";

import { validateSaleOrigin, recordFirstSaleOrigin, type SaleOriginClient } from "../_shared/sale-origin.ts";

const saleOriginRuntime = (globalThis as typeof globalThis & {
  EdgeRuntime?: { waitUntil(task: Promise<unknown>): void };
}).EdgeRuntime;
console.info("[criar-pix-recorrente-woovi][BOOT] sale_origin waitUntil=" +
  (typeof saleOriginRuntime?.waitUntil === "function" ? "available" : "unavailable"));

// Só a tarefa pós-resposta escreve contexto; nenhum dado entra no provedor.
function scheduleSaleOrigin(client: SaleOriginClient, id: string | null, input: unknown, source: unknown) {
  if (!id || input == null) return;
  if (typeof saleOriginRuntime?.waitUntil !== "function") {
    console.warn("[criar-pix-recorrente-woovi][sale-origin] runtime_unavailable");
    return;
  }
  try {
    saleOriginRuntime.waitUntil(Promise.resolve().then(async () => {
      const origin = validateSaleOrigin(input, {
        ...(source === "degustacao" ? { internalFlow: "app_degustacao" as const } : {}),
      });
      const result = await recordFirstSaleOrigin(client, id, origin);
      if (result === "failed") console.warn("[criar-pix-recorrente-woovi][sale-origin] write_failed");
    }).catch(() => { console.warn("[criar-pix-recorrente-woovi][sale-origin] task_failed"); }));
  } catch {
    console.warn("[criar-pix-recorrente-woovi][sale-origin] schedule_failed");
  }
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Valor de entrada promocional: só no ciclo mensal e só na 1ª compra do cliente.
const TRIAL_PRICES: Record<string, number> = { essencial: 690, direcao: 990, transformacao: 1990, oracoes: 690 };

// Ofertas de retenção (mode=offer). O mandato novo já nasce com o valor da
// oferta: no PIX não existe cupom, o desconto É o valor da recorrência.
const PLAN_NAMES: Record<string, string> = {
  essencial: "Essencial", direcao: "Direção", transformacao: "Transformação", oracoes: "Orações",
};
const PERIOD_LABELS: Record<string, string> = {
  monthly: "mês", quarterly: "trimestre", semestral: "semestre", yearly: "ano",
};
const CYCLE_MONTHS: Record<string, number> = {
  monthly: 1, quarterly: 3, semestral: 6, yearly: 12,
};

// A Woovi expira a cobrança em `dayDue` dias; 1 dia é folga suficiente e evita QR
// velho circulando. O TTL exposto ao front segue o padrão do projeto: 24h.
const QR_TTL_SECONDS = 24 * 60 * 60;
const DAY_DUE = 3;

// A API da Woovi exige endereço do cliente, mas o checkout da Aura não pede
// endereço (e o Bacen não mostra endereço no mandato). Enviamos o endereço da
// empresa como placeholder — trocar isso exigiria um campo novo no checkout.
const PLACEHOLDER_ADDRESS = {
  zipcode: "01310100",
  street: "Avenida Paulista",
  number: "1000",
  neighborhood: "Bela Vista",
  city: "Sao Paulo",
  state: "SP",
  complement: "",
};

function cleanDigits(s: string): string {
  return (s || "").replace(/\D/g, "");
}

function isTemporaryWooviFailure(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function wooviFailureMessage(status: number): string {
  return isTemporaryWooviFailure(status)
    ? "O PIX está temporariamente indisponível. Aguarde alguns instantes e tente novamente."
    : "Não foi possível gerar o PIX. Confira os dados e tente novamente.";
}

function isValidCPF(cpf: string): boolean {
  const c = cleanDigits(cpf);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(c[i]) * (10 - i);
  let d1 = 11 - (sum % 11);
  if (d1 >= 10) d1 = 0;
  if (d1 !== parseInt(c[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(c[i]) * (11 - i);
  let d2 = 11 - (sum % 11);
  if (d2 >= 10) d2 = 0;
  return d2 === parseInt(c[10]);
}

function addMonths(d: Date, months: number): Date {
  const r = new Date(d);
  const day = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + months);
  const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(day, last));
  return r;
}

function addDays(d: Date, days: number): Date {
  const r = new Date(d);
  r.setUTCDate(r.getUTCDate() + days);
  return r;
}

// Promo de entrada = trial pago de 7 dias: o 1º débito do mandato cai no 8º dia
// (D+7), não em D+30. Folga confortável sobre o mínimo de 2 dias do arranjo Pix.
const TRIAL_DAYS = 7;

// Retornante = já pagou alguma vez (perfil, Woovi, Inter, Asaas ou Stripe).
// O valor de entrada promocional é isca de aquisição: 1× por cliente.
async function isReturningCustomer(supabase: any, email: string, phoneDigits: string): Promise<boolean> {
  try {
    const orParts = [`email.eq.${email}`];
    if (phoneDigits) orParts.push(`phone.eq.${phoneDigits}`, `phone.eq.55${phoneDigits}`);
    const { data: profiles, error: profErr } = await supabase
      .from("profiles").select("id, plan, status, asaas_customer_id")
      .or(orParts.join(",")).limit(5);
    if (profErr) {
      console.error("[criar-pix-recorrente-woovi] checagem de perfil falhou:", profErr.message);
      return true; // fail-safe: na dúvida, sem promo.
    }
    // Degustação já experimentou de graça: o semanal de entrada não se aplica.
    if ((profiles || []).some((p: any) => p.plan || p.asaas_customer_id || String(p.status || "").toLowerCase() === "degustacao")) return true;

    const { data: wooviPaid } = await supabase
      .from("woovi_subscriptions").select("id")
      .eq("customer_email", email).in("status", MANDATE_ACTIVE_STATUSES).limit(1);
    if (wooviPaid && wooviPaid.length > 0) return true;

    const { data: interPaid } = await supabase
      .from("inter_pix_recurrences").select("id")
      .eq("customer_email", email).in("status", MANDATE_ACTIVE_STATUSES).limit(1);
    if (interPaid && interPaid.length > 0) return true;

    const { data: paid } = await supabase
      .from("asaas_payments").select("id").eq("customer_email", email)
      .in("status", ["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH"]).limit(1);
    if (paid && paid.length > 0) return true;

    const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
    if (STRIPE_SECRET_KEY) {
      const resp = await fetch(`https://api.stripe.com/v1/customers?email=${encodeURIComponent(email)}&limit=1`,
        { headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` } });
      const json = await resp.json().catch(() => ({}));
      const customerId = json?.data?.[0]?.id;
      if (customerId) {
        const subs = await fetch(`https://api.stripe.com/v1/subscriptions?customer=${customerId}&status=all&limit=1`,
          { headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` } });
        const subsJson = await subs.json().catch(() => ({}));
        if ((subsJson?.data || []).length > 0) return true;
      }
    }
  } catch (e) {
    console.warn("[criar-pix-recorrente-woovi] checagem de retornante falhou:", (e as Error)?.message);
  }
  return false;
}

// Assinatura VIVA (não é só "já pagou um dia"): impede criar um 2º débito
// automático para quem já tem cobrança recorrente rodando em outro meio.
// Caso de referência: cliente com cartão ativo assinou de novo por PIX e ficou
// com dois ciclos cobrando o mesmo plano no mesmo mês.
async function findLiveSubscription(
  supabase: any,
  email: string,
  phoneDigits: string,
): Promise<string | null> {
  try {
    // 1) Perfil com acesso vigente (qualquer gateway).
    const orParts = [`email.eq.${email}`];
    if (phoneDigits) orParts.push(`phone.eq.${phoneDigits}`, `phone.eq.55${phoneDigits}`);
    const { data: profiles } = await supabase
      .from("profiles").select("status, plan, plan_expires_at, card_gateway")
      .or(orParts.join(",")).limit(5);
    const live = (profiles || []).find((p: any) =>
      p.status === "active" && p.plan_expires_at && new Date(p.plan_expires_at) > new Date()
    );
    if (live) return `perfil ativo até ${String(live.plan_expires_at).slice(0, 10)} (${live.card_gateway ?? "?"})`;

    // 2) Mandato PIX vivo (Woovi ou Inter) ainda não substituído.
    const { data: wooviLive } = await supabase
      .from("woovi_subscriptions").select("subscription_id")
      .eq("customer_email", email).in("status", MANDATE_ACTIVE_STATUSES)
      .is("replaced_by_subscription_id", null)
      .not("access_granted_at", "is", null).limit(1);
    if (wooviLive && wooviLive.length > 0) return "mandato PIX Automático ativo";

    const { data: interLive } = await supabase
      .from("inter_pix_recurrences").select("id")
      .eq("customer_email", email).in("status", MANDATE_ACTIVE_STATUSES).limit(1);
    if (interLive && interLive.length > 0) return "mandato PIX Automático ativo";

    // 3) Assinatura de cartão viva na Stripe (inclui atraso: cobrança em curso).
    const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
    if (STRIPE_SECRET_KEY) {
      const resp = await fetch(
        `https://api.stripe.com/v1/customers?email=${encodeURIComponent(email)}&limit=1`,
        { headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` } },
      );
      const json = await resp.json().catch(() => ({}));
      const customerId = json?.data?.[0]?.id;
      if (customerId) {
        const subs = await fetch(
          `https://api.stripe.com/v1/subscriptions?customer=${customerId}&status=all&limit=10`,
          { headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` } },
        );
        const subsJson = await subs.json().catch(() => ({}));
        // `incomplete` = checkout de cartão iniciado e NUNCA pago (o cliente
        // desistiu e voltou pelo PIX). Bloquear nesse caso trava venda nova,
        // então só contam status com cobrança de fato em curso.
        const liveStatuses = ["active", "trialing", "past_due", "unpaid"];
        const hit = (subsJson?.data || []).find((s: any) => liveStatuses.includes(s.status));
        if (hit) return `assinatura no cartão em status ${hit.status}`;
      }
    }
  } catch (e) {
    // Falha de checagem não pode travar venda nova: segue o fluxo normal.
    console.warn("[criar-pix-recorrente-woovi] checagem de assinatura viva falhou:", (e as Error)?.message);
  }
  return null;
}

// A Woovi devolve só o `emv` (BR Code); a imagem é gerada aqui como SVG em data
// URI — o CheckoutV2 aceita tanto base64 puro quanto valores prefixados por `data:`.
async function buildQrImage(payload: string): Promise<string | null> {
  try {
    const svg: string = await QRCode.toString(payload, { type: "svg", margin: 1, width: 320 });
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  } catch (e) {
    console.warn("[criar-pix-recorrente-woovi] falha gerando imagem do QR:", (e as Error)?.message);
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    if (!Deno.env.get("WOOVI_APP_ID")) {
      console.error("[criar-pix-recorrente-woovi] WOOVI_APP_ID ausente");
      return json({ error: "Configuração ausente" }, 500);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const body = (await req.json()) as Record<string, string>;
    let { plan, billing, name, email, phone, cpf } = body;
    const { fbp, fbc, gaClientId, accessToken } = body;
    // Guarda o par fbp/fbc do lead: se a compra concluir sem cookie,
    // o webhook recupera daqui para o Purchase não perder atribuição.
    void saveMetaIdentity(supabase, { email, phone, fbp, fbc, source: "criar-pix-recorrente-woovi" });
    const mode = body.mode || "checkout";
    const isRecoveryReplace = mode === "recovery_replace";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const authorization = req.headers.get("authorization") || "";
    const internalRecoveryKey = req.headers.get("x-internal-recovery-key") || "";
    if (isRecoveryReplace && authorization !== `Bearer ${serviceRoleKey}` && internalRecoveryKey !== serviceRoleKey) {
      return json({ error: "Operação interna não autorizada" }, 403);
    }
    const reauthToken = body.token;
    // `offer` é uma reautorização com valor de retenção (30% off ou Lite): o
    // cliente ganha um QR NOVO, então pode pagar de outra conta — a atual é
    // justamente a que ficou sem saldo.
    const offerTier = mode === "offer" ? String(body.offer || "discount_30") : null;
    if (offerTier && !["full", "discount_30", "lite", "base"].includes(offerTier)) return json({ error: "Oferta inválida" }, 400);
    const retentionOfferId = mode === "offer" && /^[0-9a-f-]{36}$/i.test(String(body.retentionOfferId || ""))
      ? String(body.retentionOfferId)
      : null;
    const isReauth = mode === "reauthorize" || mode === "offer";
    // Em ofertas, o mandato antigo continua intacto até o banco aprovar o novo.
    // A aposentadoria segura acontece no webhook de aprovação.
    const deferReplacement = mode === "offer" || body.deferReplacement === "true";
    const requestKeyInput = body.requestKey?.trim();
    const requestKey = requestKeyInput && /^[A-Za-z0-9_-]{16,100}$/.test(requestKeyInput)
      ? `${mode}:${requestKeyInput}`
      : isReauth && reauthToken
        ? `${mode}:${reauthToken}:${offerTier ?? ""}`
        : null;

    // ---- Substituição interna: código composto recusado pelo banco ------------
    let recoveryPrevious: Record<string, any> | null = null;
    if (isRecoveryReplace) {
      const previousId = body.previousSubscriptionId;
      if (!previousId) return json({ error: "Tentativa anterior ausente" }, 400);
      const { data: previous } = await supabase
        .from("woovi_subscriptions")
        .select("*")
        .eq("subscription_id", previousId)
        .maybeSingle();
      if (!previous || previous.creation_status !== "completed") {
        return json({ error: "Tentativa anterior não encontrada" }, 404);
      }
      if (previous.replaced_by_subscription_id) {
        const { data: replacement } = await supabase
          .from("woovi_subscriptions")
          .select("subscription_id, plan, billing_period, is_trial, trial_value_cents, value_cents, qr_payload, qr_encoded_image, qr_expires_at, next_charge_date")
          .eq("subscription_id", previous.replaced_by_subscription_id)
          .eq("creation_status", "completed")
          .maybeSingle();
        if (replacement?.qr_payload && replacement?.qr_expires_at &&
            new Date(replacement.qr_expires_at).getTime() > Date.now()) {
          return json({
            authorizationId: replacement.subscription_id,
            amount: (replacement.is_trial ? replacement.trial_value_cents : replacement.value_cents) / 100,
            recurringAmount: replacement.value_cents / 100,
            trial: replacement.is_trial,
            trialMode: replacement.is_trial ? "paid" : "none",
            trialDays: 0,
            authorizationOnly: false,
            firstRecurringChargeDate: replacement.next_charge_date,
            qrCodeImage: replacement.qr_encoded_image,
            copyPaste: replacement.qr_payload,
            expiresAt: replacement.qr_expires_at,
            pixAutomatic: true,
            gateway: "woovi",
            plan: replacement.plan,
            billing: replacement.billing_period,
            recoveryReplace: true,
            reused: true,
          });
        }
        return json({ error: "A tentativa anterior já foi substituída" }, 409);
      }
      if (previous.entry_paid_at || previous.mandate_approved_at || previous.access_granted_at ||
          MANDATE_ACTIVE_STATUSES.includes(String(previous.status))) {
        return json({ blocked: true, code: "ALREADY_COMMITTED" }, 409);
      }
      const previousPhone = cleanDigits(String(previous.customer_phone || ""));
      const requestedPhone = cleanDigits(phone || "");
      const previousEmail = String(previous.customer_email || "").trim().toLowerCase();
      const requestedEmail = String(email || "").trim().toLowerCase();
      const sameContact = (previousPhone && requestedPhone && previousPhone.slice(-8) === requestedPhone.slice(-8)) ||
        (previousEmail && requestedEmail && previousEmail === requestedEmail);
      if (!sameContact) return json({ error: "Tentativa anterior não pertence ao contato" }, 403);
      recoveryPrevious = previous;
      plan = plan || previous.plan || "";
      billing = billing || previous.billing_period || "monthly";
      name = name || previous.customer_name || "Cliente";
      email = email || previous.customer_email || "";
      phone = phone || previous.customer_phone || "";
      cpf = cpf || previous.customer_cpf || "";
    }

    // ---- Reautorização: mandato revogado pelo cliente no app do banco --------
    let reauthUserId: string | null = null;
    let previousSubscriptionId: string | null = null;
    let annualReplacementPaidUntil: string | null = null;
    if (isReauth) {
      if (!reauthToken) return json({ error: "Token ausente" }, 400);
      const { data: tokenRow } = await supabase
        .from("user_portal_tokens").select("user_id").eq("token", reauthToken).maybeSingle();
      if (!tokenRow?.user_id) return json({ error: "Link inválido ou expirado" }, 400);
      const { data: prof } = await supabase
        .from("profiles").select("id, user_id, name, email, phone, plan, billing_cycle, plan_expires_at, plan_tier, card_gateway, status")
        .eq("user_id", tokenRow.user_id).maybeSingle();
      if (!prof?.id) return json({ error: "Cadastro não encontrado" }, 404);
      reauthUserId = prof.id;
      let previousQuery = supabase
        .from("woovi_subscriptions")
        .select("subscription_id, plan, billing_period, customer_cpf, customer_name, customer_email, customer_phone")
        .eq("user_id", reauthUserId).is("replaced_by_subscription_id", null);
      // Troca pelo App parte do contrato vivo, nunca de um QR abandonado mais recente.
      if (mode === "reauthorize" && deferReplacement) previousQuery = previousQuery.in("status", ["ATIVA", "APROVADA"]);
      const { data: prev, error: previousError } = await previousQuery.order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (previousError) throw previousError;
      if (mode === "reauthorize" && deferReplacement && !prev?.subscription_id) {
        return json({ error: "Sua assinatura mudou. Atualize a tela antes de tentar a troca novamente." }, 409);
      }
      previousSubscriptionId = prev?.subscription_id || null;

      plan = plan || prev?.plan || prof?.plan || "";
      billing = retentionBillingCycle(offerTier, billing || prev?.billing_period || prof?.billing_cycle || "monthly");
      if (mode === "reauthorize" && deferReplacement && billing === "yearly" && previousSubscriptionId
          && prof.billing_cycle === "monthly" && !prof.plan_tier && prof.card_gateway === "woovi" && prof.status === "active") {
        annualReplacementPaidUntil = prof.plan_expires_at;
      }
      name = name || prev?.customer_name || prof?.name || "Cliente";
      email = email || prev?.customer_email || prof?.email || "";
      phone = phone || prev?.customer_phone || prof?.phone || "";
      cpf = cpf || prev?.customer_cpf || "";
      if (retentionOfferId) {
        const { data: recordedOffer, error: offerError } = await supabase.from("retention_offers")
          .select(SUPPORT_OFFER_COLUMNS).eq("id", retentionOfferId).maybeSingle();
        if (offerError || !recordedOffer || recordedOffer.gateway !== "woovi" ||
            !offerIsPayable(recordedOffer, prof.user_id, prof.id) || recordedOffer.tier !== offerTier) {
          return json({ error: "Oferta inválida, expirada ou de outro cadastro" }, 400);
        }
        const terms = retentionTerms(recordedOffer, prof.plan, prof.billing_cycle);
        if (!terms) return json({ error: "Condição da oferta precisa de revisão pela equipe" }, 409);
        plan = terms.plan;
        billing = terms.billing;
      }
      if (!cpf) return json({ error: "CPF do cadastro não encontrado — fale com o suporte" }, 400);
    }

    if (!plan || !PRICES[plan]) return json({ error: "Plano inválido" }, 400);
    if (PRICES[plan][billing] == null) return json({ error: "Ciclo indisponível para este plano" }, 400);
    if (!billing || !WOOVI_FREQUENCY[billing]) return json({ error: "Ciclo inválido" }, 400);
    if (!name || !email) return json({ error: "Nome e email são obrigatórios" }, 400);

    const cpfClean = cleanDigits(cpf);
    if (!isValidCPF(cpfClean)) return json({ error: "CPF inválido" }, 400);

    const emailClean = email.trim().toLowerCase();
    const phoneClean = cleanDigits(phone);
    const amountCents = offerTier
      ? offerValueCents(offerTier, PRICES[plan][billing])
      : PRICES[plan][billing];

    // Promo de entrada: mensal + cliente novo + checkout (nunca em reautorização).
    const returning = await isReturningCustomer(supabase, emailClean, phoneClean);

    // Assinatura já rodando em outro meio: não criamos um 2º mandato. O lugar
    // certo para trocar de meio/plano é o portal, não um novo checkout.
    if (mode === "checkout") {
      const liveReason = await findLiveSubscription(supabase, emailClean, phoneClean);
      if (liveReason) {
        console.log(`[criar-pix-recorrente-woovi] bloqueado: ${emailClean} já tem ${liveReason}`);
        return json({
          blocked: true,
          code: "ALREADY_SUBSCRIBED",
          message: "Já existe uma assinatura ativa com esses dados. Para trocar o meio de pagamento ou o plano, use o seu espaço — assinar de novo geraria cobrança dupla.",
        });
      }
    }

    const trialCents = TRIAL_PRICES[plan] ?? null;
    const withTrial = billing === "monthly" && !!trialCents && (
      (mode === "checkout" && !returning) || (isRecoveryReplace && recoveryPrevious?.is_trial === true)
    );
    const entryCents = withTrial ? (trialCents as number) : amountCents;

    // Clique repetido / retomada de página reaproveitam o mesmo mandato enquanto
    // o QR continua válido — nunca criamos dois débitos automáticos para a mesma
    // intenção de checkout.
    let priorIntent: Record<string, any> | null = null;
    if (requestKey) {
      const { data: prior, error: priorError } = await supabase
        .from("woovi_subscriptions")
        .select("id, subscription_id, correlation_id, entry_charge_correlation_id, plan, billing_period, is_trial, trial_value_cents, value_cents, qr_payload, qr_encoded_image, qr_expires_at, status, creation_status, next_charge_date, updated_at, entry_paid_at, mandate_approved_at, access_granted_at")
        .eq("request_key", requestKey).maybeSingle();
      if (priorError) throw priorError;
      const reusable = prior?.creation_status === "completed"
        && !(isReauth && deferReplacement && prior.subscription_id === previousSubscriptionId)
        && prior.plan === plan && prior.billing_period === billing && prior.value_cents === amountCents
        && prior.qr_payload
        && prior.subscription_id
        && prior.qr_expires_at
        && new Date(prior.qr_expires_at).getTime() > Date.now()
        && !["CANCELADA", "REJEITADA", "ABANDONADA", "CANCELED", "REJECTED", "INACTIVE"]
          .includes(String(prior.status));
      if (reusable) {
        return json({
          authorizationId: prior.subscription_id,
          amount: (prior.is_trial ? prior.trial_value_cents : prior.value_cents) / 100,
          recurringAmount: prior.value_cents / 100,
          trial: prior.is_trial,
          trialMode: prior.is_trial ? "paid" : "none",
          trialDays: 0,
          authorizationOnly: false,
          firstRecurringChargeDate: prior.next_charge_date,
          qrCodeImage: prior.qr_encoded_image,
          copyPaste: prior.qr_payload,
          expiresAt: prior.qr_expires_at,
          pixAutomatic: true,
          gateway: "woovi",
          plan: prior.plan,
          billing: prior.billing_period,
          reused: true,
        });
      }
      const stillOwned = prior?.creation_status === "creating"
        && Date.parse(String(prior.updated_at || "")) > Date.now() - 45_000;
      if (stillOwned) {
        return json({ error: "Sua autorização ainda está sendo preparada. Tente novamente em alguns segundos." }, 409);
      }
      if (prior && ["creating", "reconciling"].includes(String(prior.creation_status))) {
        priorIntent = prior;
      } else if (prior) {
        const currentSource = isReauth && deferReplacement ? previousSubscriptionId : null;
        const currentContract = currentSource && prior.subscription_id === currentSource;
        if (!currentContract && prior.qr_expires_at && Date.parse(prior.qr_expires_at) > Date.now()
            && !["CANCELADA", "REJEITADA", "ABANDONADA", "CANCELED", "REJECTED", "INACTIVE"].includes(String(prior.status))) {
          return json({ error: "Já existe uma autorização válida para outra escolha. Aguarde a expiração antes de gerar uma nova." }, 409);
        }
        const released = await releaseExpiredWooviRequest(supabase, prior, requestKey, currentSource);
        if (released !== "released") {
          return json({ error: released === "committed"
            ? "Esta autorização já foi aprovada ou paga. Atualize seu plano antes de tentar novamente."
            : "Sua autorização está sendo atualizada. Tente novamente em alguns segundos." }, 409);
        }
      }
    }

    const now = new Date();
    // Composto (trial): a entrada é a cobrança avulsa; a 1ª parcela do mandato
    // dispara em D+7 (dia 8). Nativo (sem trial): Jornada 3, primeira parcela
    // cobrada na própria aprovação (dayGenerateCharge = hoje).
    const firstChargeDate = withTrial ? addDays(now, TRIAL_DAYS) : now;
    const dayGenerateCharge = firstChargeDate.toISOString();
    const nextChargeDate = withTrial
      ? brtDate(firstChargeDate)
      : brtDate(addMonths(now, CYCLE_MONTHS[billing]));
    const correlationId = String(priorIntent?.correlation_id || crypto.randomUUID());
    // Campo "contrato" mostrado no mandato: a Woovi limita a 30 caracteres.
    const comment = `Aura ${PLAN_NAMES[plan]}/${PERIOD_LABELS[billing]}`.slice(0, 29);

    // Reserva local antes de criar recurso financeiro remoto: se algo cair no
    // meio, a auditoria tem evidência e consegue reconciliar.
    const attemptId = String(priorIntent?.id || crypto.randomUUID());
    const cobCorrelationId = withTrial
      ? String(priorIntent?.entry_charge_correlation_id || crypto.randomUUID())
      : null;
    const intentValues = {
      request_key: requestKey,
      correlation_id: correlationId,
      entry_charge_correlation_id: cobCorrelationId,
      plan,
      billing_period: billing,
      frequency: WOOVI_FREQUENCY[billing],
      value_cents: amountCents,
      is_trial: withTrial,
      trial_value_cents: withTrial ? trialCents : null,
      status: "CRIANDO",
      creation_status: "creating",
      start_date: brtDate(now),
      next_charge_date: nextChargeDate,
      customer_name: name,
      customer_email: emailClean,
      customer_phone: phoneClean || null,
      customer_cpf: cpfClean,
      user_id: reauthUserId,
      fbp: fbp || null,
      fbc: fbc || null,
      ga_client_id: gaClientId || null,
      retention_offer_id: retentionOfferId,
      last_error: null,
    };
    const { error: attemptErr } = priorIntent
      ? await supabase.from("woovi_subscriptions").update(intentValues).eq("id", attemptId)
      : await supabase.from("woovi_subscriptions").insert({ id: attemptId, ...intentValues });
    if (attemptErr) {
      if (attemptErr.code === "23505") {
        return json({ error: "Esta autorização já está sendo processada. Tente novamente em alguns segundos." }, 409);
      }
      throw new Error(`Não foi possível registrar a tentativa: ${attemptErr.message}`);
    }

    const customer = {
      name: name.slice(0, 200),
      taxID: cpfClean,
      email: emailClean,
      ...(phoneClean ? { phone: phoneClean.startsWith("55") ? phoneClean : `55${phoneClean}` } : {}),
      address: PLACEHOLDER_ADDRESS,
    };

    let subscriptionId = "";
    let qrPayload = "";
    let sub: Record<string, any> | undefined;
    let pixRec: Record<string, any> | undefined;
    let rawPayload: unknown = null;

    if (withTrial) {
      // ---- Composto: cobrança avulsa de entrada + mandato Jornada 2 fixo ----
      // O mandato sai com valor FIXO (R$ cheio) no app do banco — nada de "valor
      // variável". A entrada (R$ 6,90) vem de uma cobrança avulsa (tag 26 /cob/);
      // o mandato (tag 80 /rec/) só autoriza débitos a partir de D+7. O BR Code
      // final é composto manualmente (composeQr) para os dois num único scan.
      const chargePayload = {
          correlationID: cobCorrelationId,
          value: entryCents,
          paymentType: "DYNAMIC",
          comment,
          expiresIn: QR_TTL_SECONDS,
          customer,
      };
      const chargeCreation = await createWithWooviReconciliation<Record<string, any>>(wooviFetch, {
        createPath: "/api/v1/charge",
        lookupPath: `/api/v1/charge/${encodeURIComponent(String(cobCorrelationId))}`,
        body: chargePayload,
        lookupFirst: !!priorIntent,
      });
      const cobRes = chargeCreation.response;
      if (!cobRes.ok) {
        const ambiguous = chargeCreation.outcome === "unknown";
        await supabase.from("woovi_subscriptions").update({
          creation_status: ambiguous ? "reconciling" : "failed",
          status: ambiguous ? "RESULTADO_DESCONHECIDO" : "FALHA_CRIACAO",
          last_error: `cobrança de entrada HTTP ${cobRes.status}: ${cobRes.raw.slice(0, 240)}`,
        }).eq("id", attemptId);
        if (ambiguous || isTemporaryWooviFailure(cobRes.status)) {
          return json({ error: wooviFailureMessage(cobRes.status), temporary: true }, 503);
        }
        return json({ error: wooviFailureMessage(cobRes.status) }, 422);
      }
      const cobCharge = ((cobRes.data as Record<string, any>)?.charge || cobRes.data) as Record<string, any>;
      const cobBrCode = cobCharge?.brCode as string | undefined;
      if (!cobBrCode) {
        await supabase.from("woovi_subscriptions").update({
          creation_status: "failed", status: "FALHA_CRIACAO",
          last_error: "Woovi não devolveu o brCode da cobrança de entrada",
          raw_payload: cobRes.data,
        }).eq("id", attemptId);
        throw new Error("Woovi não devolveu o BR Code da cobrança de entrada");
      }

      // Mandato recorrente em Jornada 2 (só autorização; 1ª parcela em D+7).
      const subscriptionPayload = {
          name: `Aura ${PLAN_NAMES[plan]}`,
          value: amountCents,
          correlationID: correlationId,
          comment,
          frequency: WOOVI_FREQUENCY[billing],
          type: "PIX_RECURRING",
          dayGenerateCharge,
          dayDue: DAY_DUE,
          pixRecurringOptions: buildFixedPixRecurringOptions("ONLY_RECURRENCY"),
          customer,
      };
      const subscriptionCreation = await createWithWooviReconciliation<Record<string, any>>(wooviFetch, {
        createPath: "/api/v1/subscriptions",
        lookupPath: `/api/v1/subscriptions/${encodeURIComponent(correlationId)}`,
        body: subscriptionPayload,
        lookupFirst: !!priorIntent,
      });
      const created = subscriptionCreation.response;
      if (!created.ok) {
        const ambiguous = subscriptionCreation.outcome === "unknown";
        // Só compensa quando sabemos que o mandato não foi criado. Em resultado
        // desconhecido, a auditoria reconcilia antes de tocar na cobrança.
        if (!ambiguous) {
          await wooviFetch(`/api/v1/charge/${encodeURIComponent(String(cobCorrelationId))}`, { method: "DELETE" }).catch(() => {});
        }
        await supabase.from("woovi_subscriptions").update({
          creation_status: ambiguous ? "reconciling" : "failed",
          status: ambiguous ? "RESULTADO_DESCONHECIDO" : "FALHA_CRIACAO",
          last_error: `mandato HTTP ${created.status}: ${created.raw.slice(0, 240)}`,
        }).eq("id", attemptId);
        if (ambiguous || isTemporaryWooviFailure(created.status)) {
          return json({ error: wooviFailureMessage(created.status), temporary: true }, 503);
        }
        return json({ error: wooviFailureMessage(created.status) }, 422);
      }
      rawPayload = created.data;
      sub = (created.data as Record<string, any>)?.subscription as Record<string, any> | undefined;
      pixRec = sub?.pixRecurring as Record<string, any> | undefined;
      subscriptionId = String(sub?.globalID || sub?.correlationID || correlationId);
      const returnedValue = Number(sub?.value);
      if (!Number.isFinite(returnedValue) || returnedValue !== amountCents) {
        await wooviFetch(`/api/v1/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, { method: "PUT" }).catch(() => {});
        await wooviFetch(`/api/v1/charge/${encodeURIComponent(String(cobCorrelationId))}`, { method: "DELETE" }).catch(() => {});
        await supabase.from("woovi_subscriptions").update({
          creation_status: "compensated", status: "FALHA_VALIDACAO",
          last_error: `mandato retornou valor inesperado: ${Number.isFinite(returnedValue) ? returnedValue : "ausente"}`,
          raw_payload: created.data,
        }).eq("id", attemptId);
        throw new Error("A Woovi não confirmou o valor fixo da recorrência. Nenhuma cobrança foi mantida.");
      }
      const recEmv = pixRec?.emv as string | undefined;
      if (!recEmv) {
        await wooviFetch(`/api/v1/charge/${encodeURIComponent(String(cobCorrelationId))}`, { method: "DELETE" }).catch(() => {});
        await supabase.from("woovi_subscriptions").update({
          creation_status: "failed", status: "FALHA_CRIACAO",
          last_error: "mandato sem pixRecurring.emv",
          raw_payload: created.data,
        }).eq("id", attemptId);
        throw new Error("Woovi não devolveu o EMV do mandato (pixRecurring.emv)");
      }
      const recUrl = extractWooviUrl(recEmv, "rec");
      if (!recUrl) {
        await wooviFetch(`/api/v1/charge/${encodeURIComponent(String(cobCorrelationId))}`, { method: "DELETE" }).catch(() => {});
        await supabase.from("woovi_subscriptions").update({
          creation_status: "failed", status: "FALHA_CRIACAO",
          last_error: "URL /rec/ não encontrada no EMV do mandato",
          raw_payload: created.data,
        }).eq("id", attemptId);
        throw new Error("URL do mandato não encontrada no EMV da Woovi");
      }
      qrPayload = composeQr(cobBrCode, recUrl);
    } else {
      // ---- Nativo Jornada 3 (sem trial: valor fixo, sem variabilidade) ----
      const subscriptionPayload = {
          name: `Aura ${PLAN_NAMES[plan]}`,
          value: entryCents,
          correlationID: correlationId,
          comment,
          frequency: WOOVI_FREQUENCY[billing],
          type: "PIX_RECURRING",
          dayGenerateCharge,
          dayDue: DAY_DUE,
          pixRecurringOptions: buildFixedPixRecurringOptions("PAYMENT_ON_APPROVAL"),
          customer,
      };
      const subscriptionCreation = await createWithWooviReconciliation<Record<string, any>>(wooviFetch, {
        createPath: "/api/v1/subscriptions",
        lookupPath: `/api/v1/subscriptions/${encodeURIComponent(correlationId)}`,
        body: subscriptionPayload,
        lookupFirst: !!priorIntent,
      });
      const created = subscriptionCreation.response;
      if (!created.ok) {
        const ambiguous = subscriptionCreation.outcome === "unknown";
        await supabase.from("woovi_subscriptions").update({
          creation_status: ambiguous ? "reconciling" : "failed",
          status: ambiguous ? "RESULTADO_DESCONHECIDO" : "FALHA_CRIACAO",
          last_error: `Woovi recusou a assinatura HTTP ${created.status}: ${created.raw.slice(0, 240)}`,
        }).eq("id", attemptId);
        if (ambiguous || isTemporaryWooviFailure(created.status)) {
          return json({ error: wooviFailureMessage(created.status), temporary: true }, 503);
        }
        return json({ error: wooviFailureMessage(created.status) }, 422);
      }
      rawPayload = created.data;
      sub = (created.data as Record<string, any>)?.subscription as Record<string, any> | undefined;
      pixRec = sub?.pixRecurring as Record<string, any> | undefined;
      subscriptionId = String(sub?.globalID || sub?.correlationID || correlationId);
      const emv = pixRec?.emv as string | undefined;
      if (!emv) {
        await supabase.from("woovi_subscriptions").update({
          creation_status: "failed", status: "FALHA_CRIACAO",
          last_error: "Woovi não devolveu pixRecurring.emv",
          raw_payload: created.data,
        }).eq("id", attemptId);
        throw new Error("Woovi não devolveu o QR Code do mandato (pixRecurring.emv)");
      }
      qrPayload = emv;
    }

    const qrImage = await buildQrImage(qrPayload);
    const qrExpiresAt = new Date(Date.now() + QR_TTL_SECONDS * 1000).toISOString();

    // Perfil já existente (retornante ou reautorização) para amarrar o mandato.
    let userId: string | null = reauthUserId;
    if (!userId) {
      const orParts = [`email.eq.${emailClean}`];
      if (phoneClean) orParts.push(`phone.eq.${phoneClean}`, `phone.eq.55${phoneClean}`);
      const { data: prof } = await supabase.from("profiles").select("id").or(orParts.join(",")).limit(1).maybeSingle();
      userId = prof?.id || null;
    }

    const { error: persistErr } = await supabase.from("woovi_subscriptions").update({
      subscription_id: subscriptionId,
      global_id: sub?.globalID || null,
      recurrency_id: pixRec?.recurrencyId || null,
      user_id: userId,
      // Vocabulário interno (AGUARDANDO/APROVADA/...): a auditoria e a guarda
      // anti-duplicidade filtram por ele, então nunca gravamos o status cru.
      // Na criação o mandato NUNCA nasce aprovado — `subscription.status=ACTIVE`
      // só diz que a assinatura existe na Woovi. A aprovação chega no webhook
      // pelo status do `pixRecurring`, por isso rejeição/cancelamento passam e
      // qualquer outra coisa cai em AGUARDANDO.
      status: ["REJEITADA", "CANCELADA"].includes(normalizeMandateStatus(pixRec?.status, "AGUARDANDO"))
        ? normalizeMandateStatus(pixRec?.status, "AGUARDANDO")
        : "AGUARDANDO",
      pix_status: String(pixRec?.status || "CREATED"),
      qr_payload: qrPayload,
      qr_encoded_image: qrImage,
      qr_expires_at: qrExpiresAt,
      authorization_url: sub?.paymentLinkUrl || null,
      raw_payload: rawPayload,
      replacement_from_subscription_id: annualReplacementPaidUntil ? previousSubscriptionId : null,
      replacement_paid_until: annualReplacementPaidUntil,
      // Composto: liga a cobrança de entrada ao mandato e marca o modo de criação
      // para o webhook saber pular o bump de valor (mandato já é valor cheio).
      entry_charge_correlation_id: cobCorrelationId,
      creation_mode: withTrial ? "composed" : "native",
      creation_status: "completed",
      last_error: null,
    }).eq("id", attemptId);
    if (persistErr) {
      // Mandato existe na Woovi mas não conseguimos guardar: cancela para não
      // deixar débito automático órfão.
      await wooviFetch(`/api/v1/subscriptions/${subscriptionId}/cancel`, { method: "PUT" }).catch(() => {});
      await supabase.from("woovi_subscriptions").update({
        creation_status: "compensated", status: "FALHA_PERSISTENCIA",
        last_error: `mandato criado, mas persistência falhou: ${persistErr.message}`,
      }).eq("id", attemptId);
      throw new Error("A autorização não pôde ser confirmada. Nenhuma cobrança foi mantida.");
    }

    // Visibilidade de funil: PIX aparece em checkout_sessions junto com o cartão.
    // recovery_sent=true impede o carrinho abandonado (desenhado pro cartão) de
    // disparar mensagem para quem apenas gerou QR.
    // O id volta pro checkout para o trilho "copiou o código PIX" poder marcar
    // pix_copied_at nesta linha (o evento de funil é anônimo e não serve pra isso).
    let checkoutSessionId: string | null = null;
    if (!isReauth && !isRecoveryReplace) {
      const { data: funnelRow, error: funnelErr } = await supabase.from("checkout_sessions").insert({
        phone: phoneClean || "sem-telefone", email: emailClean, name, plan, billing,
        payment_method: "pix_auto", status: "created", recovery_sent: true,
      }).select("id").maybeSingle();
      if (funnelErr) console.warn("[criar-pix-recorrente-woovi] funil não logado:", funnelErr.message);
      checkoutSessionId = funnelRow?.id ?? null;
      await saveCheckoutAccessClaim(supabase, {
        token: accessToken,
        gateway: "woovi",
        providerReference: subscriptionId,
        checkoutSessionId,
        email: emailClean,
        phone: phoneClean,
        name,
        plan,
        billing,
      });
    }


    if (isReauth && previousSubscriptionId && !deferReplacement) {
      await supabase.from("woovi_subscriptions")
        .update({ replaced_by_subscription_id: subscriptionId })
        .eq("subscription_id", previousSubscriptionId);
      console.log(`[criar-pix-recorrente-woovi] reautorização: ${previousSubscriptionId} → ${subscriptionId}`);
    }

    if (isRecoveryReplace && recoveryPrevious?.subscription_id) {
      const oldSubscriptionId = String(recoveryPrevious.subscription_id);
      const cancelOld = await wooviFetch(
        `/api/v1/subscriptions/${encodeURIComponent(oldSubscriptionId)}/cancel`,
        { method: "PUT" },
      );
      const oldEntryId = recoveryPrevious.entry_charge_correlation_id
        ? String(recoveryPrevious.entry_charge_correlation_id)
        : "";
      const deleteOldEntry = oldEntryId
        ? await wooviFetch(`/api/v1/charge/${encodeURIComponent(oldEntryId)}`, { method: "DELETE" })
        : { ok: true, status: 204, data: null, raw: "" };

      // A Woovi responde 400 ao apagar cobrança já expirada/encerrada. Nesse caso
      // conferimos o status real: se não foi paga, a entrada antiga já está morta
      // e a substituição é segura. Cobrança paga continua bloqueando.
      let oldEntryClosed = deleteOldEntry.ok || deleteOldEntry.status === 404;
      if (!oldEntryClosed && deleteOldEntry.status === 400 && oldEntryId) {
        const check = await wooviFetch(`/api/v1/charge/${encodeURIComponent(oldEntryId)}`, { method: "GET" });
        // deno-lint-ignore no-explicit-any
        const st = String((check.data as any)?.charge?.status || "").toUpperCase();
        oldEntryClosed = check.status === 404 || (!!st && st !== "COMPLETED" && st !== "ACTIVE");
        console.log(`[criar-pix-recorrente-woovi] entrada antiga ${oldEntryId} status=${st || check.status} encerrada=${oldEntryClosed}`);
      }

      if (!cancelOld.ok || !oldEntryClosed) {
        await wooviFetch(`/api/v1/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, { method: "PUT" }).catch(() => {});
        if (cobCorrelationId) {
          await wooviFetch(`/api/v1/charge/${encodeURIComponent(cobCorrelationId)}`, { method: "DELETE" }).catch(() => {});
        }
        await supabase.from("woovi_subscriptions").update({
          creation_status: "compensated",
          status: "FALHA_SUBSTITUICAO",
          last_error: `não foi possível encerrar tentativa anterior: mandato=${cancelOld.status}, entrada=${deleteOldEntry.status}`,
        }).eq("id", attemptId);
        return json({ error: "Não foi possível substituir o código anterior com segurança" }, 502);
      }

      await supabase.from("woovi_subscriptions").update({
        replaced_by_subscription_id: subscriptionId,
        status: "CANCELADA",
        pix_status: "CANCELED",
        last_error: "Substituída após relato de erro do código no banco",
      }).eq("id", recoveryPrevious.id);
      console.log(`[criar-pix-recorrente-woovi] recuperação substituiu ${oldSubscriptionId} → ${subscriptionId}`);
    }

    const response = json({
      authorizationId: subscriptionId,
      checkoutSessionId,
      accessToken,
      amount: entryCents / 100,
      recurringAmount: amountCents / 100,
      trial: withTrial,

      trialMode: withTrial ? "paid" : "none",
      trialDays: 0,
      // Na jornada 3 sempre há dinheiro no ato — nunca é só autorização.
      authorizationOnly: false,
      firstRecurringChargeDate: nextChargeDate,
      qrCodeImage: qrImage,
      copyPaste: qrPayload,
      expiresAt: qrExpiresAt,
      invoiceUrl: sub?.paymentLinkUrl || null,
      frequency: WOOVI_FREQUENCY[billing],
      pixAutomatic: true,
      gateway: "woovi",
      plan,
      billing,
      reauthorize: isReauth,
      recoveryReplace: isRecoveryReplace,
      offerTier,
    });
    if (mode === "checkout") scheduleSaleOrigin(supabase, checkoutSessionId, body.sale_origin, body.source);
    return response;
  } catch (error) {
    console.error("[criar-pix-recorrente-woovi] Erro:", error);
    return json({ error: error instanceof Error ? error.message : "Erro desconhecido" }, 500);
  }
});
