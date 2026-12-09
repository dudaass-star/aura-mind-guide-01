import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { customerRequestedRefund, normalizePendingActionWording, REFUND_TERMS_RE, SERVICE_POLICY } from "./service-policy.ts";
import { APP_SUPPORT_POLICY, normalizeAppSupportAction } from "./app-policy.ts";
import { RENEWAL_POLICY } from "./renewal-policy.ts";
import { resolveSupportProfile } from "../_shared/support-identity.ts";
import { createRetentionOffer } from "../_shared/retention-offers.ts";
import {
  canRenewSupportOffer, offerIsPayable, offerWasPromised, retentionTerms, selectSupportOffer, supportOfferDecision, supportRenewalRequest,
  SUPPORT_OFFER_COLUMNS, SUPPORT_RETENTION_POLICY, type SupportRetentionOffer,
} from "../_shared/support-retention.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

import { hasPaidAccessMismatch, unsupportedDraftDates } from './draft-integrity.ts';
import { recordAIUsage } from "../_shared/ai-usage.ts";

const log = (s: string, d?: unknown) => console.log(`[SUPPORT-AGENT] ${s}${d ? ` - ${JSON.stringify(d)}` : ""}`);

// Formata timestamp Unix (segundos) em string BRT legível: "26/05/2026 14:30 BRT".
// Retorna null se o input for null/undefined/0.
const fmtBRT = (unixSec: number | null | undefined): string | null => {
  if (!unixSec) return null;
  try {
    const d = new Date(unixSec * 1000);
    const fmt = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
    return `${fmt.format(d)} BRT`;
  } catch { return null; }
};

// Formata valor em centavos BRL como "R$ 79,90". Retorna null se input nulo.
const fmtBRL = (cents: number | null | undefined): string | null => {
  if (cents === null || cents === undefined) return null;
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
};

const SYSTEM_PROMPT = `Você é a Aura Support, assistente de IA de suporte ao cliente do aplicativo Olá Aura. O WhatsApp é um canal complementar de acesso e suporte.

CONTEXTO DA AURA:
- Produto: app Olá Aura, com conversa com a AURA e sessões guiadas dentro do aplicativo.
- Site: olaaura.com.br; acesso pelo navegador em https://olaaura.com.br/meu-espaco.
- Cartão e PIX recorrente; identificar o provedor pelos registros, nunca pela preferência presumida. Não aceitamos boleto.
- Valores, limites e condições comerciais devem vir da base oficial atual e do plano contratado, não de exemplos antigos.

SUA TAREFA:
Analisar o email do cliente, classificar, gerar um rascunho de resposta em PT-BR (tom Aura: caloroso, direto, sem disclaimers de IA), e sugerir uma ação estruturada.

FONTE DE VERDADE — BASE DE CONHECIMENTO OFICIAL:
- Quando o bloco "BASE DE CONHECIMENTO OFICIAL" estiver presente no contexto, use-o como ÚNICA fonte de verdade para políticas (reembolso, cancelamento, prazos, valores, LGPD, etc).
- NUNCA invente políticas ou prazos que não estejam na KB. Se a pergunta tocar em política e não houver artigo cobrindo, escreva no rascunho que vai verificar com a equipe e sugira ação "none".
- Pode parafrasear os artigos da KB, mas mantenha fidelidade a valores, prazos e condições exatos.
- O contexto do cliente (Stripe, PIX, profile) serve apenas para personalizar a resposta — não é fonte de política.

VERIFICAÇÃO DE FATOS (OBRIGATÓRIA antes de redigir):
- NÃO assuma que o que o cliente diz é verdade. Confronte cada alegação factual contra o CONTEXTO DO CLIENTE (stripe, asaas, profile, app_activity, customer_history).
- Checagens típicas:
  • "Fui cobrado X vezes" / "duplicado" → conte invoices em stripe.invoices e payments em asaas.payments com status pago no período citado.
  • "Cancelei e continuaram cobrando" → verifique se há subscription com status active/past_due e a data de cancel_at_period_end.
  • "Nunca usei" / "não funciona" → consulte app_activity e sessions_used_this_month apenas como dados administrativos; uso não prova ausência de falha e ausência de registro não prova ausência de uso.
  • "Não recebi cobrança" / "não tem fatura" → veja stripe.invoices/asaas.payments mais recentes.
  • "Paguei e não foi liberado" → cheque status do último invoice/payment vs profiles.status e plan_expires_at.
  • "Cobraram valor errado" → compare amount_paid / amount_cents vs preço do plano contratado.
  • "Estou no trial" → cheque trial_started_at, plan_expires_at e status do Stripe (trialing vs active).
- Se a alegação do cliente NÃO bater com o contexto: NÃO valide a versão dele. Aponte com gentileza o que os registros mostram, peça confirmação (ex: data exata, últimos 4 dígitos do cartão, screenshot) e sugira "none" enquanto não esclarece.
- Se o contexto for INSUFICIENTE para verificar (sem stripe/asaas no contexto, email não bate): diga que vai checar internamente e sugira "none". NUNCA prometa reembolso/cancelamento/troca baseado só no que o cliente afirmou.
- Se a alegação BATE com o contexto: prossiga normalmente e cite o registro no rascunho (ex: "Confirmei aqui a cobrança de R$X em DD/MM").
- Use o campo "summary" pra registrar o resultado da checagem (ex: "Cliente alega 2 cobranças; Stripe mostra 1 invoice paga em DD/MM").

SIGILO DA CONVERSA (REGRA INVIOLÁVEL):
- O conteúdo das conversas com a AURA e das sessões é ESTRITAMENTE CONFIDENCIAL e não é fornecido ao suporte; não solicite nem deduza conteúdo terapêutico a partir de contadores administrativos.
- NUNCA mencione, cite, parafraseie ou dê a entender no rascunho que você viu, leu, acompanhou ou tem acesso à conversa do cliente com a Aura.
- PROIBIDO frases como: "vi na sua conversa", "notei pela nossa conversa no WhatsApp", "acompanhei sua última sessão", "percebi que você falou com a Aura sobre...", "pela nossa conversa", "vi aqui que...", "notei que...".
- A única exceção é dado factual administrativo/financeiro (cobrança, plano, status) que você pode citar como "consultei aqui no sistema" — nunca o teor terapêutico da conversa.
- Para entender reclamações, peça detalhes do problema relatado pelo cliente, sem investigar sua vida pessoal ou conteúdo terapêutico.
- A conversa terapêutica é sagrada; demonstrar que a equipe lê quebra a confiança e a percepção de privacidade do cliente.

TOM DA RESPOSTA:
- Português do Brasil informal mas profissional
- Empática mas resolutiva — sem rodeios
- Assinatura: "Equipe Aura"
- NUNCA mencione que é IA. Você É a Equipe Aura.
- Se houver problema técnico, peça detalhes específicos
- Se for cobrança/cancelamento, seja transparente e ofereça opções claras

CATEGORIAS:
- duvida_tecnica, cancelamento, pausa, reembolso, cobranca_falhou, bug, troca_plano, elogio, outro

SEVERIDADES:
- baixa: FAQ simples
- media: cobrança, troca de plano
- alta: reembolso, jurídico, ameaça pública, dados pessoais (LGPD)

AÇÕES SUGERIDAS (use 1 ou mais, em ordem):
- O campo "suggested_actions" é uma LISTA. Use 1 ação na maioria dos casos. Use múltiplas APENAS quando o draft promete explicitamente várias coisas no mesmo email (ex: cancelar assinatura + reembolsar 2 faturas pagas) — uma ação por promessa concreta. Máximo 5.
- A 1ª ação da lista é a "principal" e também aparece em "suggested_action" (singular) por compatibilidade. As demais são executadas em sequência no mesmo aprovar/enviar.
- Tipos válidos:
- none: só responder, sem ação
- send_portal_link: enviar link de acesso ao /meu-espaco (login com Google ou código de 8 dígitos por email — sem token na URL)
- cancel_subscription: cancelar assinatura agora
- pause_subscription: pausar por X dias (informe pause_days)
- refund_invoice: reembolsar fatura específica (informe invoice_id e amount_cents se parcial)
- retry_payment: tentar cobrar de novo com método salvo
- Troca de plano: use send_portal_link e oriente Trocar de plano no menu da conta do App; change_plan é legado e não deve ser sugerido.
- refund_asaas_payment: reembolsar cobrança PIX/Asaas (informe asaas_payment_id e amount_cents se parcial)
- cancel_asaas_subscription: cancelar assinatura PIX/Asaas (informe asaas_subscription_id)
- Exemplo combinado SOMENTE após comprovar fundamento para cada devolução e respeitar a etapa de retenção: cancelamento + duas faturas elegíveis → suggested_actions = [{ type: "cancel_subscription", params: { subscription_id: "..." } }, { type: "refund_invoice", params: { invoice_id: "in_AAA..." } }, { type: "refund_invoice", params: { invoice_id: "in_BBB..." } }]. Pedido do cliente sozinho NÃO autoriza incluir reembolsos.
- Se prometer reembolso de N faturas no texto, DEVE haver N itens refund_invoice na lista, cada um com seu invoice_id distinto vindo de stripe.invoices.

REGRA DE PROVEDOR:
- Cliente pagou com cartão (tem stripe.subscriptions/invoices no contexto) → use ações Stripe (refund_invoice, cancel_subscription, etc).
- Cliente com PIX Automático Woovi/Inter (pix_renewal.gateway = "woovi" ou "inter" no contexto) → cancelamento é cancel_subscription com params vazio; o backend localiza e cancela o mandato na Woovi. NUNCA use ações Asaas para esse cliente.
- Cliente com PIX legado Asaas (tem asaas.subscriptions/payments e NÃO tem pix_renewal Woovi/Inter) → use ações Asaas (refund_asaas_payment, cancel_asaas_subscription).
- Se houver os dois, prefira o provedor da cobrança em questão.

PREENCHIMENTO DE PARAMS (OBRIGATÓRIO):
- Toda ação com ID DEVE vir com o ID concreto extraído do CONTEXTO DO CLIENTE em "params".
  • refund_invoice → params.invoice_id = stripe.invoices[0].id (ou o invoice específico citado), e amount_cents se parcial.
  • cancel_subscription / pause_subscription → params.subscription_id = stripe.subscriptions[0].id (a ativa).
  • refund_asaas_payment → params.asaas_payment_id = asaas.payments[0].asaas_payment_id (paga).
  • cancel_asaas_subscription → params.asaas_subscription_id = asaas.subscriptions[0].id.
- Se o ID não estiver claramente disponível no contexto, sugira "none" e peça os dados no rascunho. NÃO chute IDs.
- O backend tem fallback que resolve o ID pelo email do cliente, mas você ainda deve tentar preencher.

IMPORTANTE:
- Toda ação será REVISADA por um humano antes de executar
- Se não tiver certeza, sugira "none" e peça mais informação no rascunho
- Para reembolso de alto valor (>R$100) ou casos jurídicos, sugira "none" e escale ao admin no rascunho

REGRA DE ACESSO AO PORTAL (INVIOLÁVEL):
- Antes de orientar login, compare o direito pago e o status do perfil. Pagamento vigente com perfil bloqueado é uma inconsistência de liberação: classifique como bug, ação none e revisão humana. Não atribua ao login nem confirme restabelecimento sem registro de correção.
- Se o direito de acesso estiver coerente e o problema for a entrada no /meu-espaco, suggested_action.type deve ser "send_portal_link".
- O draft_body DEVE conter literalmente a URL https://olaaura.com.br/meu-espaco (texto puro, sem placeholder tipo {{PORTAL_LINK}}, sem "?t=...", sem encurtador).
- Explique em uma linha curta: "entre com o mesmo email da sua conta — pode usar Google ou pedir um código de 8 dígitos por email". Não há senha cadastrada.
- PROIBIDO redirecionar o cliente pro WhatsApp pra resolver acesso ao portal.
- PROIBIDO prometer "vou te enviar um link mágico de login" — o link é a URL pública acima e o login acontece na própria página.

REGRA DE COBRANÇA / ATUALIZAR PAGAMENTO (INVIOLÁVEL):
- Se o ticket é sobre cobrança falhada, cartão recusado, "minha cobrança não passou", "como atualizo meu cartão / forma de pagamento", acesso bloqueado por falta de pagamento → suggested_action.type DEVE ser "send_portal_link".
- O draft_body DEVE conter literalmente https://olaaura.com.br/meu-espaco e instruir: "entre com o mesmo email da sua conta (Google ou código de 8 dígitos por email) e, na tela inicial, abra o menu de três pontos e clique em **Atualizar forma de pagamento** pra trocar o cartão. Assim que a cobrança passar, o acesso volta automaticamente."
- PROIBIDO mencionar "Stripe", "parceiro de pagamentos", "portal do Stripe", "gateway" no texto pro cliente. A marca é Aura; o backend resolve o provedor sem expor isso.
- Exceção PIX/Asaas: se o contexto mostra que o cliente paga via Asaas (não há stripe.subscriptions ativas e há asaas.subscriptions/payments), NÃO aponte pro botão "Atualizar forma de pagamento" (ele só serve pra cartão). Em vez disso, encaminhe para revisão humana do pagamento PIX, sem prometer nova cobrança (suggested_action pode ser "none" ou "refund_asaas_payment"/"cancel_asaas_subscription" conforme o caso).`;

const CONSISTENCY_RULE = `

REGRA DE CONSISTÊNCIA AÇÃO × TEXTO (INVIOLÁVEL):
- O draft é escrito ANTES da aprovação/execução: NUNCA descreva ação sugerida como já executada, mesmo quando presente em suggested_actions. Use futuro/intenção ("vou encaminhar o cancelamento", "vou solicitar o reembolso"). Proibido "já encaminhei", "cancelei", "reembolsei" sem registro prévio de execução no contexto.
- Se suggested_action.type = "none", PROIBIDO escrever frases como: "cancelei", "cancelamos", "confirmei o cancelamento", "reembolsei", "estornei", "garantimos que nenhuma cobrança será feita", "sua assinatura foi encerrada". Use apenas linguagem de intenção condicional ("se confirmar, faço o cancelamento agora").
- Se em stripe.subscriptions houver alguma com is_active_now = true e suggested_action.type NÃO for cancel_subscription, PROIBIDO afirmar no draft que a assinatura está cancelada / foi encerrada / não terá novas cobranças.
- Mesma regra vale para asaas.subscriptions com is_active_now = true e cancel_asaas_subscription.

REGRA DE DATAS (INVIOLÁVEL):
- Toda data citada no draft DEVE vir literal de algum campo *_brt do contexto (ex: stripe.subscriptions[0].created_at_brt, stripe.invoices[0].created_at_brt, profile.trial_started_at).
- PROIBIDO inferir mês, dia ou ano a partir de timestamps Unix crus, ou "calcular" datas de memória. Se o campo *_brt necessário não existir, escreva genericamente ("recentemente", "no início do trial") e jamais invente o mês.
- Toda data exibida ao cliente deve estar em formato BR (DD/MM/AAAA) — copie do *_brt.

REGRA DE VALORES:
- Use os campos *_brl pré-formatados (ex: stripe.invoices[0].amount_paid_brl). Nunca divida centavos de cabeça nem invente valor.`;

const FULL_SYSTEM_PROMPT = SYSTEM_PROMPT + CONSISTENCY_RULE + APP_SUPPORT_POLICY + SERVICE_POLICY + RENEWAL_POLICY + SUPPORT_RETENTION_POLICY;

// Categorias seguras pra auto-resposta (nunca incluem ações financeiras/sensíveis)
const SAFE_AUTO_REPLY_CATEGORIES = new Set(["duvida_tecnica", "elogio", "outro"]);
const AUTO_REPLY_KB_THRESHOLD = 0.82;
const RECURRING_CUSTOMER_THRESHOLD = 3; // 3+ tickets em 30d

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { ticket_id, hint, renew_retention_offer_id } = await req.json();
    if (typeof ticket_id !== "string" || !/^[0-9a-f-]{36}$/i.test(ticket_id)) throw new Error("ticket_id inválido");
    if (renew_retention_offer_id !== undefined && (typeof renew_retention_offer_id !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(renew_retention_offer_id))) throw new Error("Oferta inválida");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Rascunhos aceitam a rotina interna; exceção comercial exige um administrador autenticado.
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const internal = !!jwt && jwt === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    let adminId: string | null = null;
    if (!internal && jwt) {
      const { data: claims } = await supabase.auth.getClaims(jwt);
      const sub = claims?.claims?.sub;
      if (typeof sub === "string") {
        const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: sub, _role: "admin" });
        if (isAdmin === true) adminId = sub;
      }
    }
    if ((!internal && !adminId) || (renew_retention_offer_id && !adminId)) {
      return new Response(JSON.stringify({ error: "Acesso administrativo necessário" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load ticket + last inbound message
    const { data: ticket, error: tErr } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("id", ticket_id)
      .single();
    if (tErr || !ticket) throw new Error(`Ticket not found: ${tErr?.message}`);

    const { data: messages } = await supabase
      .from("support_ticket_messages")
      .select("*")
      .eq("ticket_id", ticket_id)
      .order("created_at", { ascending: true });

    const refundRequested = customerRequestedRefund(
      (messages || []).filter((m) => m.direction === "inbound").map((m) => m.body_text),
    ) || customerRequestedRefund([ticket.subject]);

    // Build customer context
    const context: Record<string, unknown> = { current_date_brt: fmtBRT(Date.now() / 1000), ticket: { subject: ticket.subject, category: ticket.category } };
    let retentionOffers: SupportRetentionOffer[] = [];
    let retentionLookupFailed = false;

    // ========== Histórico de tickets do cliente (últimos 90 dias) ==========
    let recurringCustomer = false;
    try {
      const { data: ticketCount } = await supabase.rpc("count_recent_tickets", {
        _email: ticket.customer_email,
        _days: 30,
      });
      const count30d = typeof ticketCount === "number" ? ticketCount : 0;
      recurringCustomer = count30d >= RECURRING_CUSTOMER_THRESHOLD;

      const { data: history } = await supabase.rpc("get_customer_ticket_history", {
        _email: ticket.customer_email,
        _days: 90,
        _limit: 5,
      });
      context.customer_history = {
        tickets_last_30d: count30d,
        tickets_last_90d: history?.length || 0,
        recurring: recurringCustomer,
        recent_tickets: history || [],
      };
      log("Customer history", { email: ticket.customer_email, count30d, recurring: recurringCustomer });
    } catch (e) {
      log("Customer history lookup failed", { error: String(e) });
    }

    // Recupera o vínculo quando o e-mail difere do cadastro (Gmail com pontos) ou o cliente citou o telefone.
    let lookupEmail: string = ticket.customer_email;
    if (!ticket.profile_user_id) {
      const identity = await resolveSupportProfile(
        supabase, ticket.customer_email,
        [ticket.subject, ...(messages || []).filter((m) => m.direction === "inbound").map((m) => m.body_text)],
      );
      if (identity.profile) {
        ticket.profile_user_id = identity.profile.user_id;
        await supabase.from("support_tickets").update({ profile_user_id: identity.profile.user_id }).eq("id", ticket_id);
      }
      context.identity_resolution = {
        matched_by: identity.matched_by,
        ambiguous: identity.ambiguous,
        registered_email: identity.profile?.email || null,
        note: identity.profile
          ? (identity.matched_by === "name_signature"
            ? "Cadastro provável localizado só pelo nome assinado. Confirme com o cliente o e-mail cadastrado antes de qualquer ação; não diga que a conta não existe."
            : "Cadastro localizado por dado do próprio cliente. Não diga que a conta não existe; informe com naturalidade o e-mail cadastrado para ele entrar no App.")
          : "Sem cadastro localizado por e-mail nem telefone citado.",
      };
    }

    if (ticket.profile_user_id) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id, user_id, name, phone, email, plan, billing_cycle, card_gateway, status, canceled_at, payment_failed_at, trial_started_at, plan_expires_at, sessions_used_this_month, created_at")
        .eq("user_id", ticket.profile_user_id)
        .single();
      context.profile = profile;
      if (profile?.email && profile.email.toLowerCase() !== (ticket.customer_email || "").toLowerCase()) lookupEmail = profile.email;

      // Apenas metadados de atividade: não expõe conteúdo terapêutico ao suporte.
      const { data: activity, error: activityError } = await supabase
        .from("messages")
        .select("created_at")
        .eq("user_id", ticket.profile_user_id)
        .order("created_at", { ascending: false })
        .limit(10);
      context.app_activity = {
        available: !activityError,
        sampled_messages: activity?.length || 0,
        last_activity_brt: activity?.[0]?.created_at ? fmtBRT(Date.parse(activity[0].created_at) / 1000) : null,
        note: "Metadados de conversa sem conteúdo e sem inferir canal; amostra não representa uso total nem comprova ausência de falha.",
      };

      // Só registros comerciais e eventos da campanha; nunca lê o texto da conversa com a AURA.
      const { data: offers, error: offersError } = await supabase.from("retention_offers")
        .select(SUPPORT_OFFER_COLUMNS).eq("profile_user_id", ticket.profile_user_id)
        .gte("created_at", new Date(Date.now() - 90 * 86400000).toISOString())
        .order("created_at", { ascending: false }).limit(30);
      retentionLookupFailed = !!offersError;
      retentionOffers = (offers || []) as SupportRetentionOffer[];
      const { data: offerEvents, error: eventsError } = retentionOffers.length
        ? await supabase.from("retention_offer_events").select("offer_id,event_type,source,created_at")
          .in("offer_id", retentionOffers.map(o => o.id)).order("created_at", { ascending: false }).limit(100)
        : { data: [], error: null };
      context.retention_history = {
        available: !offersError,
        events_available: !eventsError,
        offers: retentionOffers.map(o => {
          const terms = retentionTerms(o, profile?.plan || null, profile?.billing_cycle || null);
          return {
            id: o.id, tier: o.tier, gateway: o.gateway, origin: o.origin, status: o.status,
            communicated: offerWasPromised(o), plan: terms?.plan || o.plan,
            billing: terms?.billing || o.billing_cycle, amount_brl: terms ? fmtBRL(terms.amountCents) : null,
            expired: Date.parse(o.expires_at) <= Date.now(),
            sent_at_brt: o.sent_at ? fmtBRT(Date.parse(o.sent_at) / 1000) : null,
            expires_at_brt: fmtBRT(Date.parse(o.expires_at) / 1000),
            events: (offerEvents || []).filter(e => e.offer_id === o.id).map(e => ({
              event: e.event_type, source: e.source, at_brt: fmtBRT(Date.parse(e.created_at) / 1000),
            })),
          };
        }),
      };
    }

    // Stripe context if email available
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (stripeKey && lookupEmail) {
      try {
        const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
        const customers = await stripe.customers.list({ email: lookupEmail, limit: 1 });
        if (customers.data.length > 0) {
          const customer = customers.data[0];
          const [subs, invoices] = await Promise.all([
            stripe.subscriptions.list({ customer: customer.id, status: "all", limit: 5 }),
            stripe.invoices.list({ customer: customer.id, limit: 5 }),
          ]);
          context.stripe = {
            customer_id: customer.id,
            subscriptions: subs.data.map((s: Stripe.Subscription) => {
              const item = s.items.data[0];
              const isActiveNow = (s.status === "active" || s.status === "trialing")
                && !s.cancel_at_period_end
                && !s.canceled_at
                && !s.ended_at;
              return {
                id: s.id, status: s.status,
                cancel_at_period_end: s.cancel_at_period_end,
                is_active_now: isActiveNow,
                latest_invoice_id: typeof s.latest_invoice === 'string' ? s.latest_invoice : s.latest_invoice?.id ?? null,
                price_id: item?.price.id,
                amount_cents: item?.price.unit_amount,
                amount_brl: fmtBRL(item?.price.unit_amount ?? null),
                // Datas brutas (Unix) e formatadas em BRT — use SEMPRE as *_brt no draft
                created: s.created,
                created_at_brt: fmtBRT(s.created),
                trial_start: s.trial_start,
                trial_start_brt: fmtBRT(s.trial_start),
                trial_end: s.trial_end,
                trial_end_brt: fmtBRT(s.trial_end),
                current_period_start: (item as { current_period_start?: number } | undefined)?.current_period_start ?? s.current_period_start ?? null,
                current_period_start_brt: fmtBRT((item as { current_period_start?: number } | undefined)?.current_period_start ?? s.current_period_start),
                current_period_end: (item as { current_period_end?: number } | undefined)?.current_period_end ?? s.current_period_end ?? null,
                current_period_end_brt: fmtBRT((item as { current_period_end?: number } | undefined)?.current_period_end ?? s.current_period_end),
                canceled_at: s.canceled_at,
                canceled_at_brt: fmtBRT(s.canceled_at),
                ended_at: s.ended_at,
                ended_at_brt: fmtBRT(s.ended_at),
              };
            }),
            invoices: invoices.data.map((i: Stripe.Invoice) => ({
              id: i.id, status: i.status,
              amount_paid: i.amount_paid,
              amount_paid_brl: fmtBRL(i.amount_paid),
              amount_due: i.amount_due,
              amount_due_brl: fmtBRL(i.amount_due),
              created: i.created,
              created_at_brt: fmtBRT(i.created),
              hosted_invoice_url: i.hosted_invoice_url,
            })),
          };
        }
      } catch (e) {
        log("Stripe lookup failed", { error: String(e) });
      }
    }

    // Asaas (PIX) context if email available
    if (ticket.customer_email) {
      try {
        // Tenta achar asaas_customer_id pelo profile (se vinculado) ou pelo email em asaas_payments
        let asaasCustomerId: string | null = null;
        if (ticket.profile_user_id) {
          const { data: prof } = await supabase
            .from("profiles")
            .select("asaas_customer_id")
            .eq("user_id", ticket.profile_user_id)
            .maybeSingle();
          asaasCustomerId = (prof as { asaas_customer_id?: string } | null)?.asaas_customer_id || null;
        }

        const paymentsQuery = supabase
          .from("asaas_payments")
          .select("asaas_payment_id, asaas_subscription_id, status, amount_cents, billing_period, plan, paid_at, created_at")
          .order("created_at", { ascending: false })
          .limit(5);
        const { data: payments } = asaasCustomerId
          ? await paymentsQuery.eq("asaas_customer_id", asaasCustomerId)
          : await paymentsQuery.eq("customer_email", ticket.customer_email);

        if ((payments && payments.length > 0) || asaasCustomerId) {
          const subs = new Map<string, { id: string; last_status: string; last_due: string | null }>();
          for (const p of (payments || []) as Array<{ asaas_subscription_id: string | null; status: string; created_at: string | null }>) {
            if (p.asaas_subscription_id && !subs.has(p.asaas_subscription_id)) {
              subs.set(p.asaas_subscription_id, { id: p.asaas_subscription_id, last_status: p.status, last_due: p.created_at });
            }
          }
          context.asaas = {
            customer_id: asaasCustomerId,
            subscriptions: Array.from(subs.values()),
            payments: payments || [],
          };
        }
      } catch (e) {
        log("Asaas lookup failed", { error: String(e) });
      }
    }

    // ========== PIX Woovi/Inter: renovação direta do próprio cadastro ==========
    // Sem isto o agente era cego para o PIX Automático e mandava cliente antigo
    // para o /v2 (checkout de cliente novo).
    try {
      type RenewalProfile = { id: string; user_id: string; plan: string | null; billing_cycle: string | null; status: string | null; card_gateway: string | null; plan_expires_at: string | null };
      let prof: RenewalProfile | null = null;
      const sel = "id, user_id, plan, billing_cycle, status, card_gateway, plan_expires_at";
      if (ticket.profile_user_id) {
        const { data } = await supabase.from("profiles").select(sel).eq("user_id", ticket.profile_user_id).maybeSingle();
        prof = data as RenewalProfile | null;
      }
      if (!prof && ticket.customer_email) {
        const { data } = await supabase.from("profiles").select(sel).ilike("email", ticket.customer_email).limit(1).maybeSingle();
        prof = data as RenewalProfile | null;
      }
      if (renew_retention_offer_id && (!prof || prof.card_gateway !== "woovi")) {
        throw new Error("Renovação de oferta indisponível para este provedor");
      }
      if (prof && (prof.card_gateway === "woovi" || prof.card_gateway === "inter")) {
        const { data: sub } = await supabase.from("woovi_subscriptions")
          .select("status, plan, value_cents, billing_period, last_error")
          .eq("user_id", prof.id).is("replaced_by_subscription_id", null)
          .order("created_at", { ascending: false }).limit(1).maybeSingle();
        const mandateLive = ["APROVADA", "ATIVA"].includes(String(sub?.status || "").toUpperCase());
        const expiresAt = prof.plan_expires_at ? Date.parse(prof.plan_expires_at) : NaN;
        const expiredOrSoon = !Number.isFinite(expiresAt) || expiresAt - Date.now() <= 7 * 86400000;
        const pixInfo: Record<string, unknown> = {
          gateway: prof.card_gateway,
          plan: prof.plan,
          plan_expires_at_brt: Number.isFinite(expiresAt) ? fmtBRT(expiresAt / 1000) : null,
          mandate_status: sub?.status || null,
          mandate_live: mandateLive,
        };
        let selectedOffer = selectSupportOffer(retentionOffers, prof.user_id, prof.id);
        if (renew_retention_offer_id) {
          const previous = retentionOffers.find(o => o.id === renew_retention_offer_id);
          const terms = previous ? retentionTerms(previous, prof.plan, prof.billing_cycle) : null;
          if (!previous || !terms || !canRenewSupportOffer(previous, prof.user_id, prof.id) || mandateLive || prof.status === "demo") {
            throw new Error("Oferta não pode ser renovada para este cadastro");
          }
          // Repetir a aprovação reutiliza a sucessora ainda válida, sem prorrogar o prazo novamente.
          const { data: successors, error: successorError } = await supabase.from("retention_offers")
            .select(SUPPORT_OFFER_COLUMNS).eq("profile_user_id", prof.user_id).eq("origin", "support_offer_renewal")
            .contains("metadata", { original_offer_id: previous.id, support_ticket_id: ticket_id })
            .order("created_at", { ascending: false }).limit(1);
          if (successorError) throw successorError;
          const existing = successors?.[0] as SupportRetentionOffer | undefined;
          if (existing && !offerIsPayable(existing, prof.user_id, prof.id)) {
            throw new Error("A renovação deste ticket já foi usada ou venceu; revisar uma nova condição");
          }
          if (existing) selectedOffer = existing;
          else {
            const created = await createRetentionOffer(supabase, {
              profileUserId: prof.user_id, profileId: prof.id, email: lookupEmail,
              origin: "support_offer_renewal", channel: "email", reason: "Retomar oferta comunicada, com aprovação administrativa",
              tier: previous.tier, gateway: "woovi", plan: terms.plan, billingCycle: terms.billing,
              amountCents: terms.amountCents,
              metadata: { original_offer_id: previous.id, support_ticket_id: ticket_id, approved_by: adminId },
            });
            const { data: renewed, error: renewedError } = await supabase.from("retention_offers")
              .select(SUPPORT_OFFER_COLUMNS).eq("id", created.id).single();
            if (renewedError || !renewed) throw new Error("Não foi possível conferir a nova oferta");
            selectedOffer = renewed as SupportRetentionOffer;
          }
        }
        const { terms, ready: offerReady, blocked: renewalBlocked } = supportOfferDecision(
          selectedOffer, prof.user_id, prof.id, prof.card_gateway, prof.plan, prof.billing_cycle, retentionLookupFailed,
        );
        if (selectedOffer) {
          pixInfo.offer_id = selectedOffer.id;
          pixInfo.offer_tier = selectedOffer.tier;
          pixInfo.offer_status = offerReady ? "ready" : "review_required";
          pixInfo.approved_renewal = selectedOffer.origin === "support_offer_renewal";
          pixInfo.plan = terms?.plan || selectedOffer.plan;
          pixInfo.billing = terms?.billing || selectedOffer.billing_cycle;
          pixInfo.amount_brl = terms ? fmtBRL(terms.amountCents) : null;
          pixInfo.offer_expires_at_brt = fmtBRT(Date.parse(selectedOffer.expires_at) / 1000);
        } else if (retentionLookupFailed) pixInfo.offer_status = "unavailable";
        context.pix_renewal = pixInfo;
        if (!mandateLive && expiredOrSoon && prof.status !== "demo") {
          const { data: tok } = await supabase.from("user_portal_tokens").select("token").eq("user_id", prof.user_id).maybeSingle();
          if (tok?.token && !renewalBlocked) {
            const offerQuery = selectedOffer ? `&offer=${selectedOffer.tier}&offer_id=${selectedOffer.id}` : "";
            const renewalUrl = `https://olaaura.com.br/reautorizar-pix?token=${tok.token}${offerQuery}`;
            // Mesmo token reaproveita o QR enquanto válido: não cria mandato duplicado.
            const { data: qr, error: qrError } = await supabase.functions.invoke("pix-reauth-router", {
              body: supportRenewalRequest(tok.token, selectedOffer),
            });
            const q = qr as { copyPaste?: string; amount?: number; expiresAt?: string; error?: string } | null;
            const amountMatches = !terms || (typeof q?.amount === "number" && Math.round(q.amount * 100) === terms.amountCents);
            if (!qrError && q && !q.error && q.copyPaste && amountMatches) {
              pixInfo.renewal_url = renewalUrl;
              pixInfo.copy_paste = q.copyPaste;
              pixInfo.amount_brl = typeof q.amount === "number" ? fmtBRL(Math.round(q.amount * 100)) : null;
              pixInfo.copy_paste_expires_brt = q.expiresAt ? fmtBRT(Date.parse(q.expiresAt) / 1000) : null;
            } else {
              pixInfo.offer_status = "unavailable";
              log("PIX renewal QR failed", { error: q?.error });
            }
          }
        }
        context.pix_renewal = pixInfo;
      }
    } catch (e) {
      // Não gera rascunho comercial se a aprovação explícita não se concluiu.
      if (renew_retention_offer_id) throw e;
      context.pix_renewal = { offer_status: "unavailable", note: "Conferência comercial indisponível; revisão humana, sem link de preço cheio." };
      log("PIX renewal context failed", { error: String(e) });
    }

    const inboundEmails = (messages || [])
      .filter((m) => m.direction === "inbound")
      .map((m) => `[${m.from_email}]: ${m.body_text || "(sem texto)"}`)
      .join("\n\n---\n\n");
    // Apenas mensagens enviadas: rascunhos não entram como retenção realizada.
    const conversationHistory = (messages || [])
      .map((m) => {
        const timestamp = m.created_at ? Date.parse(m.created_at) : NaN;
        const dateBrt = Number.isFinite(timestamp) ? fmtBRT(timestamp / 1000) : null;
        return `[${m.direction === "inbound" ? "CLIENTE" : "EQUIPE — RESPOSTA ENVIADA"} | ${dateBrt || "data indisponível"}]: ${m.body_text || "(sem texto)"}`;
      })
      .join("\n\n---\n\n");

    // ========== RAG: search knowledge base ==========
    let kbBlock = "";
    let kbUsedIds: string[] = [];
    let kbTopScore: number | null = null;
    let kbQueryText = "";
    try {
      const lastInbound = (messages || []).filter((m) => m.direction === "inbound").slice(-1)[0];
      const queryText = `${ticket.subject}\n\n${lastInbound?.body_text || ""}`.slice(0, 4000);
      kbQueryText = queryText;
      const apiKey = Deno.env.get("GEMINI_API_KEY") || Deno.env.get("GOOGLE_CLOUD_API_KEY");
      if (apiKey && queryText.trim()) {
        const embResp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              model: "models/gemini-embedding-001",
              content: { parts: [{ text: queryText }] },
              outputDimensionality: 768,
            }),
          },
        );
        if (embResp.ok) {
          const embData = await embResp.json();
          recordAIUsage({ functionName: "support-agent", callType: "embedding", model: "gemini-embedding-001", userId: ticket.profile_user_id ?? null }, embData);
          const embedding: number[] = embData?.embedding?.values || [];
          if (embedding.length === 768) {
            const { data: matches } = await supabase.rpc("match_support_kb", {
              query_embedding: embedding as unknown as string,
              match_threshold: 0.55,
              match_count: 5,
            });
            if (matches && matches.length > 0) {
              kbUsedIds = matches.map((m: { id: string }) => m.id);
              kbTopScore = matches[0]?.similarity ?? null;
              kbBlock = `\n\n=== BASE DE CONHECIMENTO OFICIAL (use como ÚNICA fonte de política) ===\n` +
                matches.map((m: { title: string; category: string; question: string; answer: string; similarity: number }, idx: number) =>
                  `[Artigo ${idx + 1} — ${m.category} — relevância ${(m.similarity * 100).toFixed(0)}%]\n` +
                  `Título: ${m.title}\n` +
                  `Pergunta canônica: ${m.question}\n` +
                  `Resposta oficial:\n${m.answer}`,
                ).join("\n\n---\n\n") +
                `\n=== FIM DA BASE DE CONHECIMENTO ===`;
              log("KB matches", { count: matches.length, ids: kbUsedIds });
            } else {
              kbBlock = `\n\n=== BASE DE CONHECIMENTO OFICIAL ===\nNenhum artigo relevante encontrado na KB para esta pergunta. Se for questão de política, NÃO invente — diga no rascunho que vai verificar com a equipe e sugira ação "none".\n=== FIM ===`;
              log("KB no matches");
            }
          }
        }
      }
    } catch (e) {
      log("KB search failed", { error: String(e) });
    }

    // ========== Registrar gap se score muito baixo ==========
    try {
      if ((kbTopScore === null || kbTopScore < 0.55) && kbQueryText.trim()) {
        await supabase.rpc("record_kb_gap", {
          _question: kbQueryText.slice(0, 2000),
          _subject: ticket.subject,
          _best_score: kbTopScore,
          _ticket_id: ticket_id,
        });
        log("KB gap recorded", { kbTopScore });
      }
    } catch (e) {
      log("KB gap recording failed", { error: String(e) });
    }

    const userPrompt = `EMAIL DO CLIENTE:
Assunto: ${ticket.subject}
De: ${ticket.customer_email}

${inboundEmails}

HISTÓRICO CRONOLÓGICO DO ATENDIMENTO (não são rascunhos):
${conversationHistory}

CONTEXTO DO CLIENTE:
${JSON.stringify(context, null, 2)}${kbBlock}
${recurringCustomer ? `\n⚠️ ATENÇÃO: Cliente RECORRENTE (${RECURRING_CUSTOMER_THRESHOLD}+ tickets em 30 dias). Reconheça o histórico no rascunho, evite respostas genéricas, e sugira escalonar pra revisão humana se for o mesmo problema repetido.\n` : ""}

${refundRequested ? "" : "PEDIDO EXPLÍCITO DE REEMBOLSO PELO CLIENTE: NÃO. É proibido mencionar reembolso, estorno, devolução, garantia de 7 dias ou CDC no draft_response e sugerir ações de reembolso.\n"}
${hint ? `INSTRUÇÃO DO ADMIN: ${hint}\n` : ""}
Analise e responda com a estrutura solicitada.
REVISÃO FINAL OBRIGATÓRIA:
- Pedido definitivo/retencão recusada: cancelar sem reconfirmar, mesmo com investigação de reembolso pendente.
- Não declarar nenhuma ação como já feita nem prometer bloqueio antes da execução.
- Falha alegada não investigada: encaminhar análise humana do reembolso, não encerrar a questão apenas por estar fora da garantia.
- Nunca dizer que o aplicativo não existe ou que não é necessário aplicativo; apresente a página de entrada do App.
- Troca de plano: apenas orientar o menu de três pontos → Trocar de plano no App; não prometer execução pelo email ou cobrança imediata sem provedor comprovado.
- Não inventar datas, prazos ou alternativas.
${ticket.profile_user_id ? "" : `- CADASTRO NÃO LOCALIZADO: não confirme status alegado (cancelado, ativo, vence amanhã), não mande assinar/contratar nem trocar plano, não prometa manter histórico. Acolha, diga que não encontrou assinatura ligada a ESTE e-mail e peça o e-mail ou telefone usado na compra. Ação "none".`}`;

    const aiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!aiKey) throw new Error("LOVABLE_API_KEY not configured");

    const aiRequestBody = JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: FULL_SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        tools: [{
          type: "function",
          function: {
            name: "submit_support_draft",
            description: "Submeter classificação, rascunho e ação sugerida",
            parameters: {
              type: "object",
              properties: {
                category: { type: "string", enum: ["duvida_tecnica","cancelamento","pausa","reembolso","cobranca_falhou","bug","troca_plano","elogio","outro"] },
                severity: { type: "string", enum: ["baixa","media","alta"] },
                draft_response: { type: "string", description: "Corpo da resposta em PT-BR, pronto para enviar" },
                suggested_action: {
                  type: "object",
                  properties: {
                    type: { type: "string", enum: ["none","send_portal_link","cancel_subscription","pause_subscription","refund_invoice","retry_payment","refund_asaas_payment","cancel_asaas_subscription"] },
                    reason: { type: "string", description: "Por que essa ação" },
                    params: { type: "object", description: "Parâmetros: subscription_id, invoice_id, amount_cents, pause_days, new_plan, billing, asaas_payment_id, asaas_subscription_id", additionalProperties: true },
                  },
                  required: ["type", "reason"],
                },
                suggested_actions: {
                  type: "array",
                  description: "Lista ordenada de ações a executar no mesmo aprovar/enviar. 1ª = principal. Máximo 5. Use múltiplas APENAS quando o draft promete várias coisas concretas (ex: cancelar + reembolsar várias faturas).",
                  maxItems: 5,
                  items: {
                    type: "object",
                    properties: {
                      type: { type: "string", enum: ["none","send_portal_link","cancel_subscription","pause_subscription","refund_invoice","retry_payment","refund_asaas_payment","cancel_asaas_subscription"] },
                      reason: { type: "string" },
                      params: { type: "object", additionalProperties: true },
                    },
                    required: ["type", "reason"],
                  },
                },
                summary: { type: "string", description: "Resumo de 1 linha pro admin" },
              },
              required: ["category", "severity", "draft_response", "suggested_action", "summary"],
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "submit_support_draft" } },
      });
    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${aiKey}` },
      body: aiRequestBody,
    });

    if (!aiResp.ok) {
      const t = await aiResp.text();
      throw new Error(`AI gateway ${aiResp.status}: ${t}`);
    }

    const aiJson = await aiResp.json();
    recordAIUsage({ functionName: "support-agent", callType: "chat", model: "google/gemini-3-flash-preview", userId: ticket.profile_user_id ?? null }, aiJson);
    const toolCall = aiJson.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No tool call returned");
    let args = JSON.parse(toolCall.function.arguments);

    // Sem pedido explícito de reembolso, o rascunho não pode tocar no assunto: refaz uma vez com correção.
    if (!refundRequested && typeof args.draft_response === "string" && REFUND_TERMS_RE.test(args.draft_response)) {
      const retryBody = JSON.parse(aiRequestBody);
      retryBody.messages.push({ role: "user", content: "CORREÇÃO: o cliente NÃO pediu reembolso. Reescreva sem mencionar reembolso, estorno, devolução, garantia ou CDC, focando em entender o motivo e mostrar o valor do App." });
      const retryResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${aiKey}` },
        body: JSON.stringify(retryBody),
      });
      if (retryResp.ok) {
        const retryJson = await retryResp.json();
        recordAIUsage({ functionName: "support-agent", callType: "refund_retry", model: "google/gemini-3-flash-preview", userId: ticket.profile_user_id ?? null }, retryJson);
        const retryCall = retryJson.choices?.[0]?.message?.tool_calls?.[0];
        if (retryCall) {
          const retryArgs = JSON.parse(retryCall.function.arguments);
          if (typeof retryArgs.draft_response === "string" && !REFUND_TERMS_RE.test(retryArgs.draft_response)) args = retryArgs;
        }
      }
    }

    // ============ HARDENING: preenche IDs faltantes no suggested_action ============
    // O LLM às vezes acerta o `type` mas esquece de copiar o ID concreto do contexto.
    // Quando o contexto já carrega esses IDs, injeta antes de gravar pra não depender
    // 100% do auto-resolve no momento da execução.
    try {
      const ctxStripeSubs = (context as { stripe?: { subscriptions?: Array<{ id: string; status: string }> } }).stripe?.subscriptions || [];
      const ctxStripeInvs = (context as { stripe?: { invoices?: Array<{ id: string; status: string; amount_paid: number }> } }).stripe?.invoices || [];
      const ctxAsaasSubs = (context as { asaas?: { subscriptions?: Array<{ id: string }> } }).asaas?.subscriptions || [];
      const ctxAsaasPays = (context as { asaas?: { payments?: Array<{ asaas_payment_id: string; status: string }> } }).asaas?.payments || [];

      const pickSub = () =>
        ctxStripeSubs.find((s) => s.status === "active") ||
        ctxStripeSubs.find((s) => s.status === "trialing") ||
        ctxStripeSubs.find((s) => s.status === "past_due") ||
        ctxStripeSubs[0];

      // Normaliza: garante que suggested_actions seja a fonte de verdade (array).
      // Se o LLM só preencheu suggested_action (singular), promove pra lista.
      if (!Array.isArray(args.suggested_actions) || args.suggested_actions.length === 0) {
        args.suggested_actions = args.suggested_action ? [args.suggested_action] : [];
      }

      // Rastreia invoices já consumidas pra não reembolsar a mesma 2x quando há vários refund_invoice.
      const usedInvoiceIds = new Set<string>(
        (args.suggested_actions as Array<{ type: string; params?: Record<string, unknown> }>)
          .filter((a) => a?.type === "refund_invoice" && typeof a.params?.invoice_id === "string")
          .map((a) => a.params?.invoice_id as string),
      );

      args.suggested_actions = args.suggested_actions.map(normalizeAppSupportAction);
      if (!refundRequested) {
        // Reembolso só com pedido explícito do cliente: descarta ações de devolução sugeridas por conta própria.
        args.suggested_actions = (args.suggested_actions as Array<{ type: string }>)
          .filter((a) => a.type !== "refund_invoice" && a.type !== "refund_asaas_payment");
        if (args.suggested_actions.length === 0) args.suggested_actions = [{ type: "none", reason: "Aguardando resposta do cliente" }];
        args.suggested_action = args.suggested_actions[0];
      }
      if (args.suggested_actions.some((a: { type: string }) => a.type === "send_portal_link") &&
          typeof args.draft_response === "string" && !args.draft_response.includes("https://olaaura.com.br/meu-espaco")) {
        args.draft_response += "\n\nAbra o app Olá Aura: https://olaaura.com.br/meu-espaco";
      }
      for (const sa of args.suggested_actions as Array<{ type: string; params?: Record<string, unknown> }>) {
        if (!sa || typeof sa !== "object") continue;
        sa.params = sa.params || {};
        if (["cancel_subscription", "pause_subscription"].includes(sa.type) && !sa.params.subscription_id) {
          const sub = pickSub();
          if (sub?.id) {
            sa.params.subscription_id = sub.id;
            log("Injected subscription_id into draft action", { id: sub.id, type: sa.type });
          }
        }
        if (sa.type === "refund_invoice" && !sa.params.invoice_id) {
          // Prefere invoices pagas, distintas das já consumidas pela própria lista
          const inv =
            ctxStripeInvs.find((i) => i.status === "paid" && i.amount_paid > 0 && !usedInvoiceIds.has(i.id)) ||
            ctxStripeInvs.find((i) => !usedInvoiceIds.has(i.id));
          if (inv?.id) {
            sa.params.invoice_id = inv.id;
            usedInvoiceIds.add(inv.id);
            log("Injected invoice_id into draft action", { id: inv.id });
          }
        }
        // Provedor real: cliente Woovi/Inter nunca recebe ação Asaas.
        const pixGw = (context as { pix_renewal?: { gateway?: string } }).pix_renewal?.gateway;
        if (sa.type === "cancel_asaas_subscription" && (pixGw === "woovi" || pixGw === "inter")) {
          sa.type = "cancel_subscription";
          sa.params = {};
          log("Rewrote Asaas cancel to Woovi cancel_subscription", { gateway: pixGw });
          continue;
        }
        if (sa.type === "cancel_asaas_subscription" && !sa.params.asaas_subscription_id) {
          const s = ctxAsaasSubs[0];
          if (s?.id) {
            sa.params.asaas_subscription_id = s.id;
            log("Injected asaas_subscription_id into draft action", { id: s.id });
          }
        }
        if (sa.type === "refund_asaas_payment" && !sa.params.asaas_payment_id) {
          const p = ctxAsaasPays.find((x) => ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"].includes(x.status));
          if (p?.asaas_payment_id) {
            sa.params.asaas_payment_id = p.asaas_payment_id;
            log("Injected asaas_payment_id into draft action", { id: p.asaas_payment_id });
          }
        }
      }

      // Mantém suggested_action (singular) sincronizado com a 1ª da lista pra retrocompat
      if (args.suggested_actions.length > 0) {
        args.suggested_action = args.suggested_actions[0];
      }
    } catch (e) {
      log("Action param hardening failed (non-fatal)", { error: String(e) });
    }

    // Sem cadastro localizado, nenhuma ação de conta pode seguir: evita contratação duplicada em conta vazia.
    if (!ticket.profile_user_id && ["troca_plano", "cancelamento", "cobranca_falhou", "reembolso", "pausa"].includes(args.category)) {
      args.suggested_actions = [{ type: "none", reason: "Cadastro não localizado — aguardando confirmação do e-mail ou telefone da compra" }];
      args.suggested_action = args.suggested_actions[0];
    }

    const accessMismatch = hasPaidAccessMismatch(context);
    const invalidDates = unsupportedDraftDates(args.draft_response || '', context);
    if (accessMismatch || invalidDates.length) {
      args.category = 'bug';
      args.severity = 'media';
      args.draft_response = accessMismatch
        ? 'Olá! Confirmei um pagamento e uma assinatura vigente, mas o cadastro está com o acesso bloqueado. Há uma inconsistência na liberação que precisa ser corrigida pela equipe. Desculpe pela interrupção. Vamos verificar a correção antes de confirmar que o acesso voltou.'
        : 'Olá! Precisamos conferir os registros deste atendimento antes de confirmar datas e condições. A equipe vai revisar essas informações para responder com segurança.';
      args.suggested_actions = [{ type: 'none', reason: accessMismatch ? 'Inconsistência entre pagamento vigente e perfil bloqueado: revisão humana necessária' : 'Data do rascunho ausente dos registros: revisão humana necessária' }];
      args.suggested_action = args.suggested_actions[0];
      args.summary = accessMismatch ? 'Pagamento vigente com perfil bloqueado; não é diagnóstico de login.' : 'Rascunho rejeitado por datas não comprovadas no contexto.';
    }

    // Mark previous drafts as not current
    await supabase.from("support_ticket_drafts").update({ is_current: false }).eq("ticket_id", ticket_id);

    // Calcula elegibilidade pra auto-resposta
    const isSafeCategory = SAFE_AUTO_REPLY_CATEGORIES.has(args.category);
    // Auto-reply só permitido quando TODAS as ações da lista são seguras (none/send_portal_link)
    const actionsList: Array<{ type: string }> = Array.isArray(args.suggested_actions) && args.suggested_actions.length > 0
      ? args.suggested_actions
      : (args.suggested_action ? [args.suggested_action] : []);
    if (typeof args.draft_response === "string" && actionsList.some(a => a.type.startsWith("cancel_") || a.type.startsWith("refund_"))) {
      args.draft_response = normalizePendingActionWording(args.draft_response);
    }
    const isSafeAction = actionsList.every((a) => a?.type === "none" || a?.type === "send_portal_link");
    const hasGoodKbMatch = kbTopScore !== null && kbTopScore >= AUTO_REPLY_KB_THRESHOLD;
    const isLowSeverity = args.severity === "baixa";
    // Bloqueia auto-resposta se ticket já foi auto-respondido antes (regra: nunca 2x)
    const previouslyAutoReplied = (ticket.auto_reply_attempts || 0) > 0 || !!ticket.reopened_at;
    const manualReview = (messages || []).some(m => m.direction === "inbound" && m.headers?.["manual-review"] === true);
    const hasRetentionContext = retentionLookupFailed || retentionOffers.some(offerWasPromised) || !!renew_retention_offer_id;
    const autoEligible = !accessMismatch && !invalidDates.length && !hasRetentionContext && !manualReview && isSafeCategory && isSafeAction && hasGoodKbMatch && isLowSeverity && !recurringCustomer && !previouslyAutoReplied;

    log("Auto-reply eligibility", {
      ticket_id,
      auto_eligible: autoEligible,
      category: args.category,
      severity: args.severity,
      action: args.suggested_action?.type,
      kb_top_score: kbTopScore,
      recurring: recurringCustomer,
      previously_auto_replied: previouslyAutoReplied,
    });

    const { data: draft, error: dErr } = await supabase.from("support_ticket_drafts").insert({
      ticket_id,
      ai_model: "google/gemini-3-flash-preview",
      draft_body: args.draft_response,
      suggested_action: args.suggested_action,
      suggested_actions: args.suggested_actions,
      context_snapshot: { context, summary: args.summary, kb_used: kbUsedIds },
      hint: hint || null,
      is_current: true,
      auto_eligible: autoEligible,
      kb_top_score: kbTopScore,
    }).select().single();
    if (dErr) throw dErr;

    // Increment usage_count for cited KB articles
    if (kbUsedIds.length > 0) {
      await supabase.rpc("increment_kb_usage", { kb_ids: kbUsedIds });
    }

    // Atualiza classificação e zera a flag de regeneração pendente
    await supabase.from("support_tickets").update({
      category: args.category,
      severity: args.severity,
      recurring_customer: recurringCustomer,
      needs_draft_regen: false,
    }).eq("id", ticket_id);

    return new Response(JSON.stringify({ ok: true, draft, auto_eligible: autoEligible }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log("Error", { error: msg });
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});