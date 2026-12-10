import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, CreditCard, Check, Shield, Lock, Gift, QrCode, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  trackBeginCheckout,
  trackAddPaymentInfo,
  trackExitIntent,
  getGaClientId,
  trackReturningCustomerMonthly,
} from "@/lib/ga4";
import { getExternalId, setAdvancedMatching, trackMetaViewContent } from "@/lib/meta-pixel";
import { oaiqCheckoutStarted } from "@/lib/openai-pixel";
import logoOlaAura from "@/assets/logo-ola-aura-horizontal.png";
import "@/styles/v2-theme.css";
import "@/styles/checkout-theme.css";
import { loadStripe, type Stripe as StripeJs } from "@stripe/stripe-js";
import { logFunnel } from "@/lib/checkout-funnel";
import { AsaasCardForm } from "@/components/checkout/AsaasCardForm";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { StripeNativeCardForm } from "@/components/checkout/StripeNativeCardForm";
import { CycleTabs, type CycleTabItem } from "@/components/checkout/CycleTabs";
import { OrderSummary } from "@/components/checkout/OrderSummary";
import { TrustRow } from "@/components/checkout/TrustRow";
import { StickyMobileCta } from "@/components/checkout/StickyMobileCta";
import { PaymentMethodToggle, type PayMethod } from "@/components/checkout/PaymentMethodToggle";
import { CheckoutObjections } from "@/components/checkout/CheckoutObjections";
import { CheckoutTestimonials } from "@/components/checkout/CheckoutTestimonials";
import { V6CheckoutContent, V6CheckoutSummary } from "@/components/checkout/V6CheckoutContent";
import "@fontsource/figtree/400.css";
import "@fontsource/figtree/500.css";
import "@fontsource/figtree/600.css";
import "@/styles/v6-theme.css";
import "@/styles/checkout-v6-theme.css";
import { supabasePortal } from "@/integrations/supabase/portal-client";
import { DEFAULT_PUBLIC_LANDING } from "@/lib/public-landing";
import { captureFirstEntry, getSaleOrigin, safeDecodedMarketing } from "@/lib/sale-origin";

type PlanId = "essencial" | "direcao" | "transformacao";
type BillingPeriod = "monthly" | "quarterly" | "semestral" | "yearly";

const getCheckoutAccessToken = (): string => {
  const key = "aura_checkout_access";
  const current = localStorage.getItem(key);
  if (current && /^[a-f0-9]{64}$/i.test(current)) return current;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  localStorage.setItem(key, token);
  return token;
};

interface PlanConfig {
  name: string;
  monthlyPrice: string;
  yearlyPrice: string;
  yearlyMonthlyEquivalent: string;
  yearlyDiscount: number;
  quarterlyPrice: string;
  quarterlyMonthlyEquivalent: string;
  quarterlyDiscount: number;
  semestralPrice: string;
  semestralMonthlyEquivalent: string;
  semestralDiscount: number;
  trialPrice: string;
  sessions: number;
  highlights: string[];
}

// Ritmo e selo de cada plano na seleção simplificada do checkout.
const PLAN_RHYTHM: Record<PlanId, { rhythm: string; tag: string }> = {
  essencial: { rhythm: "A cada 15 dias", tag: "Para começar" },
  direcao: { rhythm: "Toda semana", tag: "★ Mais escolhido" },
  transformacao: { rhythm: "2x por semana", tag: "Momentos de virada" },
};

const plans: Record<PlanId, PlanConfig> = {
  essencial: {
    name: "Essencial",
    monthlyPrice: "29,90",
    yearlyPrice: "118,80",
    yearlyMonthlyEquivalent: "9,90",
    yearlyDiscount: 67,
    quarterlyPrice: "59,70",
    quarterlyMonthlyEquivalent: "19,90",
    quarterlyDiscount: 33,
    semestralPrice: "89,40",
    semestralMonthlyEquivalent: "14,90",
    semestralDiscount: 50,
    trialPrice: "6,90",
    sessions: 2,
    highlights: ["Conversas ilimitadas 24/7", "2 encontros guiados/mês", "Todas as orações e meditações"],
  },
  direcao: {
    name: "Direção",
    monthlyPrice: "49,90",
    yearlyPrice: "202,80",
    yearlyMonthlyEquivalent: "16,90",
    yearlyDiscount: 66,
    quarterlyPrice: "101,70",
    quarterlyMonthlyEquivalent: "33,90",
    quarterlyDiscount: 32,
    semestralPrice: "149,40",
    semestralMonthlyEquivalent: "24,90",
    semestralDiscount: 50,
    trialPrice: "9,90",
    sessions: 4,
    highlights: ["Tudo do Essencial", "4 encontros guiados/mês", "Resumo após cada encontro", "Orações e meditações guiadas"],
  },
  transformacao: {
    name: "Transformação",
    monthlyPrice: "79,90",
    yearlyPrice: "322,80",
    yearlyMonthlyEquivalent: "26,90",
    yearlyDiscount: 66,
    quarterlyPrice: "161,70",
    quarterlyMonthlyEquivalent: "53,90",
    quarterlyDiscount: 32,
    semestralPrice: "239,40",
    semestralMonthlyEquivalent: "39,90",
    semestralDiscount: 50,
    trialPrice: "19,90",
    sessions: 8,
    highlights: ["Tudo do Direção", "8 encontros guiados/mês", "Prioridade em momentos difíceis", "Orações e meditações guiadas"],
  },
};

// Helpers de período: PIX é one-time pros 3 planos longos.
// Cartão (com trial 7 dias) só faz sentido em Mensal/Anual hoje.
const isPixPeriod = (b: BillingPeriod) => b !== "monthly";
const periodLabelMap: Record<BillingPeriod, string> = {
  monthly: "mês",
  quarterly: "trimestre",
  semestral: "semestre",
  yearly: "ano",
};
const periodShortMap: Record<BillingPeriod, string> = {
  monthly: "Mensal",
  quarterly: "Trim",
  semestral: "Sem",
  yearly: "Anual",
};
const periodFullMap: Record<BillingPeriod, string> = {
  monthly: "Plano mensal",
  quarterly: "Plano trimestral",
  semestral: "Plano semestral",
  yearly: "Plano anual",
};
// Meses cobrados em cada ciclo — base do cálculo de economia em reais.
const periodMonthsMap: Record<BillingPeriod, number> = {
  monthly: 1,
  quarterly: 3,
  semestral: 6,
  yearly: 12,
};
/** "118,80" → 118.8 */
const parseBRL = (v: string) => Number(v.replace(/\./g, "").replace(",", ".")) || 0;

function getPeriodPrice(plan: PlanConfig, b: BillingPeriod): string {
  switch (b) {
    case "monthly": return plan.monthlyPrice;
    case "quarterly": return plan.quarterlyPrice;
    case "semestral": return plan.semestralPrice;
    case "yearly": return plan.yearlyPrice;
  }
}
function getPeriodDiscount(plan: PlanConfig, b: BillingPeriod): number {
  switch (b) {
    case "quarterly": return plan.quarterlyDiscount;
    case "semestral": return plan.semestralDiscount;
    case "yearly": return plan.yearlyDiscount;
    default: return 0;
  }
}
function getPeriodMonthlyEquivalent(plan: PlanConfig, b: BillingPeriod): string | null {
  switch (b) {
    case "quarterly": return plan.quarterlyMonthlyEquivalent;
    case "semestral": return plan.semestralMonthlyEquivalent;
    case "yearly": return plan.yearlyMonthlyEquivalent;
    default: return null;
  }
}

function formatCpf(value: string): string {
  const c = value.replace(/\D/g, "").slice(0, 11);
  if (c.length <= 3) return c;
  if (c.length <= 6) return `${c.slice(0, 3)}.${c.slice(3)}`;
  if (c.length <= 9) return `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6)}`;
  return `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}`;
}
function isValidCpf(cpf: string): boolean {
  const c = cpf.replace(/\D/g, "");
  if (c.length !== 11) return false;
  if (/^(\d)\1+$/.test(c)) return false;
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

// `embedded`: renderizado dentro do /quiz, sem cabeçalho nem re-escolha de plano.
const CheckoutV2 = ({ embedded = false }: { embedded?: boolean } = {}) => {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => { captureFirstEntry(); }, []);

  const searchParams = new URLSearchParams(location.search);
  const planFromUrl = searchParams.get("plan") as PlanId | null;
  const billingFromUrl = searchParams.get("billing") as BillingPeriod | null;
  const planFromState = location.state?.plan as PlanId | undefined;
  const billingFromState = location.state?.billing as BillingPeriod | undefined;
  const isV6 = !embedded && (location.pathname === "/v6/checkout" || searchParams.get("lp") === "v6");
  const landingVariant = isV6 ? "v6" : searchParams.get("lp") || undefined;
  const ctaSource = searchParams.get("src") || undefined;

  /**
   * Origem do lead: `?lp=v2`, `?lp=v3`, etc. O botão "Voltar" precisa devolver
   * o usuário pra mesma landing que trouxe ele. Se não vier `lp`, tentamos ler
   * o referrer do mesmo domínio; só então caímos na entrada pública padrão.
   */
  const backHref = (() => {
    if (isV6) return "/v6";
    const raw = (searchParams.get("lp") || "").trim().toLowerCase();
    if (/^v\d+$/.test(raw) || raw === "quiz") return `/${raw}`;
    try {
      const ref = document.referrer;
      if (ref) {
        const url = new URL(ref);
        if (url.origin === window.location.origin) {
          const path = url.pathname.replace(/\/+$/, "") || "/";
          if (/^\/v\d+$/.test(path)) return path;
        }
      }
    } catch {
      /* referrer inválido ou indisponível */
    }
    try {
      const last = sessionStorage.getItem("aura_last_landing") || "";
      if (/^\/v\d+$/.test(last)) return last;
    } catch {
      /* noop */
    }
    return DEFAULT_PUBLIC_LANDING;
  })();

  const initialPlan = planFromUrl || planFromState || "essencial";
  const rawBilling = billingFromUrl || billingFromState || "monthly";
  // Checkout oferece só Mensal e Anual; links antigos de trimestral/semestral abrem no Anual.
  const initialBilling: BillingPeriod = rawBilling === "monthly" ? "monthly" : "yearly";

  const [selectedPlan, setSelectedPlan] = useState<PlanId>(initialPlan);
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>(initialBilling);
  // Meio de pagamento escolhido explicitamente (um CTA só, sem preços concorrentes).
  // PIX é o hábito dominante no Brasil: entra pré-selecionado em todos os ciclos.
  const [payMethod, setPayMethod] = useState<PayMethod>("pix");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showExitPopup, setShowExitPopup] = useState(false);
  const [hasRedirected, setHasRedirected] = useState(false);
  // Erros inline de validação dos 3 campos do formulário. Substituem o toast,
  // que sumia em 3s e deixava o usuário perdido (especialmente no mobile, onde
  // o campo WhatsApp ficava abaixo da dobra e o usuário clicava no CTA sem ver).
  const [errors, setErrors] = useState<{ name?: string; email?: string; phone?: string }>({});
  // Estado do checkout embedado: clientSecret + promise da Stripe.js carregada com a chave pública
  // devolvida pela edge function. Quando setados, renderizamos <EmbeddedCheckout /> inline,
  // sem salto pro domínio checkout.stripe.com.
  const [embeddedClientSecret, setEmbeddedClientSecret] = useState<string | null>(null);
  // true = sessão criada no formato de cartão compacto (Payment Element).
  // Sessões antigas (embedded) continuam no formulário completo da Stripe.
  const [nativeCard, setNativeCard] = useState(false);
  const [stripePromise, setStripePromise] = useState<Promise<StripeJs | null> | null>(null);
  // Gateway de cartão vindo do system_config. Default stripe até carregar.
  const [cardGateway, setCardGateway] = useState<"stripe" | "asaas">("stripe");
  // Quando gateway=asaas, submit do form abre o AsaasCardForm ao invés do embed Stripe.
  const [asaasCardOpen, setAsaasCardOpen] = useState(false);
  // O monitoramento automático não decide mais se o cliente pode usar PIX.
  // Apenas o desligamento manual explícito (`pix_gateway = off`) bloqueia o meio.
  const [pixManuallyDisabled, setPixManuallyDisabled] = useState(false);
  // Banco que executa o PIX Automático (Bacen). Trocado por system_config.pix_gateway.
  const [pixGateway, setPixGateway] = useState<"asaas" | "inter" | "woovi">("woovi");

  // PIX (Asaas): só aparece pra trim/sem/anual. Modal abre com form de CPF
  // (resto dos dados reusa name/email/phone do form principal) e troca pra
  // tela de QR depois que a edge function retorna.
  const [pixOpen, setPixOpen] = useState(false);
  // Marca se o código foi copiado nessa abertura do modal — usado para
  // qualificar o abandono do PIX (fechou sem copiar vs copiou e não pagou).
  const pixCopiedRef = useRef(false);
  const [pixStage, setPixStage] = useState<"form" | "qr">("form");
  // Modo do PIX no modal: one-time (criar-pix-asaas) ou subscription (criar-pix-recorrente-asaas).
  // Mensal usa subscription; Trim/Sem/Anual usam one-time (à vista).
  const [pixMode, setPixMode] = useState<"one-time" | "subscription">("one-time");
  const [cpf, setCpf] = useState("");
  const [cpfError, setCpfError] = useState<string | undefined>(undefined);
  const [pixLoading, setPixLoading] = useState(false);
  // Id da linha em checkout_sessions criada junto com o QR. Serve para marcar
  // "copiou o código PIX" no lead certo (o evento de funil é anônimo).
  const pixCheckoutSessionRef = useRef<string | null>(null);

  const [pixData, setPixData] = useState<{
    qrImage: string;
    copyPaste: string;
    expiresAt: string | null;
    invoiceUrl: string | null;
    amount: number;
    authorizationId?: string | null;
    trial?: boolean;
    recurringAmount?: number | null;
    firstRecurringChargeDate?: string | null;
    // Trilho Inter na semana grátis: o QR só autoriza o débito, não cobra hoje.
    authorizationOnly?: boolean;
  } | null>(null);
  // Estado do consentimento de PIX Automático (Bacen): pending → active | expired.
  // O consentimento é a etapa que mais perdemos: o cliente paga/escaneia mas não
  // marca a autorização de cobrança automática no app do banco.
  const [authState, setAuthState] = useState<"pending" | "active" | "expired" | null>(null);
  // Autorização retomada de uma visita anterior (cliente fechou o modal do QR e
  // autorizou no banco depois). Guardamos o id no navegador por 24h.
  const [resumedAuthId, setResumedAuthId] = useState<string | null>(null);
  const [resumedState, setResumedState] = useState<"pending" | "active" | "expired" | null>(null);
  const [resumedPlan, setResumedPlan] = useState<string | null>(null);
  const [pixAccessReady, setPixAccessReady] = useState(false);

  // ViewContent + GA4 begin_checkout no mount.
  // O ViewContent passa pelo helper único (navegador + CAPI com o mesmo
  // event_id) e vai SEM `value`: preço só em InitiateCheckout/Purchase/Subscribe,
  // senão o Meta enxerga sempre o mesmo valor e reclama ("envie mais preços").
  useEffect(() => {
    const trialPriceMap: Record<string, number> = { essencial: 6.9, direcao: 9.9, transformacao: 19.9 };
    trackMetaViewContent({
      content_name: "Checkout Page V2",
      content_category: "checkout",
    });
    trackBeginCheckout({ plan: selectedPlan, value: trialPriceMap[selectedPlan] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPaymentConfig = useCallback(async () => {
    const { data: rows } = await supabase
      .from("system_config")
      .select("key, value")
      .in("key", ["card_gateway", "pix_gateway"]);
    if (!rows) return;
    const parse = (raw: unknown): unknown => {
      if (typeof raw === "string") {
        try { return JSON.parse(raw); } catch { return raw; }
      }
      return raw;
    };
    const card = rows.find((row) => row.key === "card_gateway");
    const parsedCard = card ? parse(card.value) : null;
    if (parsedCard === "asaas" || parsedCard === "stripe") setCardGateway(parsedCard);
    const rail = rows.find((row) => row.key === "pix_gateway");
    const parsedRail = rail ? parse(rail.value) : null;
    if (parsedRail === "off") {
      setPixManuallyDisabled(true);
      return;
    }
    if (parsedRail === "inter" || parsedRail === "asaas" || parsedRail === "woovi") {
      setPixGateway(parsedRail);
      setPixManuallyDisabled(false);
    }
  }, []);

  useEffect(() => {
    void loadPaymentConfig();
  }, [loadPaymentConfig]);

  // Exit-intent (mesma regra do V1: desktop >= 768px)
  useEffect(() => {
    const exitShown = sessionStorage.getItem("aura_exit_popup_shown");
    if (exitShown) return;

    const handleMouseLeave = (e: MouseEvent) => {
      if (
        e.clientY <= 0 &&
        !hasRedirected &&
        !embeddedClientSecret &&
        !sessionStorage.getItem("aura_exit_popup_shown")
      ) {
        sessionStorage.setItem("aura_exit_popup_shown", "true");
        setShowExitPopup(true);
        trackExitIntent("open");
      }
    };

    const handleVisibilityChange = () => {
      if (
        window.innerWidth >= 768 &&
        document.visibilityState === "hidden" &&
        !hasRedirected &&
        !embeddedClientSecret &&
        !sessionStorage.getItem("aura_exit_popup_shown")
      ) {
        sessionStorage.setItem("aura_exit_popup_shown", "true");
        setShowExitPopup(true);
        trackExitIntent("open");
      }
    };

    document.addEventListener("mouseleave", handleMouseLeave);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("mouseleave", handleMouseLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [hasRedirected, embeddedClientSecret]);

  const currentPlan = plans[selectedPlan];
  const currentPrice = getPeriodPrice(currentPlan, billingPeriod);
  const periodLabel = periodLabelMap[billingPeriod];
  const currentDiscount = getPeriodDiscount(currentPlan, billingPeriod);
  const currentMonthlyEquivalent = getPeriodMonthlyEquivalent(currentPlan, billingPeriod);
  const pixEnabled = isPixPeriod(billingPeriod);

  // Só troca para cartão quando um administrador desligou o PIX explicitamente.
  useEffect(() => {
    if (pixManuallyDisabled) setPayMethod("card");
  }, [pixManuallyDisabled]);

  // Abas de ciclo com preço/mês, total do ciclo e economia em reais (do plano selecionado).
  const cycleItems: CycleTabItem[] = useMemo(
    () =>
      ((searchParams.get("lp") === "quiz" ? ["monthly", "yearly"] : ["monthly", "quarterly", "semestral", "yearly"]) as BillingPeriod[]).map((p) => {
        const total = getPeriodPrice(currentPlan, p);
        const monthlyEquiv = getPeriodMonthlyEquivalent(currentPlan, p) || currentPlan.monthlyPrice;
        const months = periodMonthsMap[p];
        const savings =
          p === "monthly" ? 0 : parseBRL(currentPlan.monthlyPrice) * months - parseBRL(total);
        return {
          id: p,
          label: periodShortMap[p],
          monthlyEquivalent: monthlyEquiv,
          total,
          periodLabel: periodLabelMap[p],
          discount: p === "monthly" ? 0 : getPeriodDiscount(currentPlan, p),
          savings: savings > 0 ? savings : 0,
        };
      }),
    [currentPlan],
  );

  // Mensal tem 1ª semana promocional nos DOIS meios (cartão Stripe e PIX
  // Automático Bacen): o valor de hoje é o trial e o débito cheio vem no 8º dia.
  const todayAmount = pixEnabled ? currentPrice : currentPlan.trialPrice;
  const nextChargeLabel = pixEnabled
    ? `Renova automaticamente em R$ ${currentPrice}/${periodLabel}. Cancele quando quiser.`
    : payMethod === "pix"
      ? `Depois R$ ${currentPrice}/mês no débito automático, a partir do 8º dia. Cancele quando quiser.`
      : `Depois R$ ${currentPrice}/mês, a partir do 8º dia. Cancele antes e não paga nada.`;
  const summaryBenefits = useMemo(
    () => [
      ...currentPlan.highlights,
      currentPlan.sessions > 0
        ? `Custo por sessão: R$ ${(
            parseBRL(getPeriodMonthlyEquivalent(currentPlan, billingPeriod) || currentPlan.monthlyPrice) /
            currentPlan.sessions
          ).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        : "Memória de longo prazo das suas conversas",
    ],
    [currentPlan, billingPeriod],
  );

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, "");
    if (numbers.length <= 2) return numbers;
    if (numbers.length <= 7) return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`;
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7, 11)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatPhone(e.target.value));
    if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
  };

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneDigits = phone.replace(/\D/g, "");
  const isFormValid =
    name.trim().length > 0 && emailRegex.test(email.trim()) && phoneDigits.length >= 11;

  // ============================================================
  // VELOCIDADE DO CARTÃO
  // O gargalo antigo: só depois do clique é que (1) a edge function acordava,
  // (2) o js.stripe.com começava a baixar e (3) o iframe montava — tudo em fila.
  // Agora: aquecemos a função + carregamos o js.stripe.com no primeiro toque no
  // formulário e pré-criamos a sessão de pagamento enquanto o usuário digita.
  // ============================================================
  const warmedUpRef = useRef(false);
  const prewarmRef = useRef<{
    key: string;
    clientSecret: string;
    sessionId: string | null;
    returning: boolean;
    native: boolean;
  } | null>(null);
  const prewarmInFlightRef = useRef<string | null>(null);

  /** Chave que identifica a sessão pré-criada. Se qualquer dado muda, descartamos. */
  const prewarmKey = useMemo(
    () =>
      [selectedPlan, billingPeriod, name.trim().toLowerCase(), email.trim().toLowerCase(), phoneDigits].join(
        "|",
      ),
    [selectedPlan, billingPeriod, name, email, phoneDigits],
  );

  /** Aquece a edge function e começa a baixar o js.stripe.com com a chave pública. */
  const warmUp = useCallback(async () => {
    if (warmedUpRef.current) return;
    warmedUpRef.current = true;
    const t0 = Date.now();
    try {
      const { data } = await supabase.functions.invoke("create-checkout", {
        body: { warmup: true },
      });
      const pk = (data as any)?.publishableKey as string | undefined;
      if (pk) {
        setStripePromise((prev) => prev ?? loadStripe(pk));
        logFunnel("warmup", {
          plan: selectedPlan,
          billing: billingPeriod,
          paymentMethod: "card",
          meta: { ms: Date.now() - t0 },
        });
      }
    } catch {
      /* aquecimento é best-effort: o fluxo normal continua funcionando */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlan, billingPeriod]);

  // Pré-cria a sessão de pagamento quando os 3 campos já estão válidos.
  // A sessão só vira cobrança quando o cliente confirma o pagamento, então
  // pré-criar é seguro — e economiza todo o tempo de espera após o clique.
  useEffect(() => {
    if (cardGateway !== "stripe" || payMethod !== "card") return;
    if (!isFormValid || hasRedirected || embeddedClientSecret) return;
    if (prewarmRef.current?.key === prewarmKey) return;
    if (prewarmInFlightRef.current === prewarmKey) return;

    const timer = window.setTimeout(async () => {
      prewarmInFlightRef.current = prewarmKey;
      const t0 = Date.now();
      try {
        const { data, error } = await supabase.functions.invoke("create-checkout", {
          body: {
            plan: selectedPlan,
            billing: billingPeriod,
            trial: billingPeriod === "monthly",
            paymentMethod: "card",
            embedded: true,
            nativeCard: true,
            prewarm: true,
            sale_origin: getSaleOrigin(),
            name: name.trim(),
            email: email.trim(),
            phone,
            accessToken: getCheckoutAccessToken(),
            landingVariant,
            ctaSource,
          },
        });
        if (!error && (data as any)?.clientSecret) {
          prewarmRef.current = {
            key: prewarmKey,
            clientSecret: (data as any).clientSecret,
            sessionId: (data as any).sessionId || null,
            returning: !!(data as any).returning_customer,
            native: (data as any).uiMode === "elements",
          };
          if ((data as any).publishableKey) {
            setStripePromise((prev) => prev ?? loadStripe((data as any).publishableKey));
          }
          logFunnel("prewarm_session", {
            plan: selectedPlan,
            billing: billingPeriod,
            paymentMethod: "card",
            meta: { ms: Date.now() - t0, serverMs: (data as any)?.serverMs ?? null },
          });
        }
      } catch {
        /* silencioso: o clique refaz a chamada normalmente */
      } finally {
        prewarmInFlightRef.current = null;
      }
    }, 700);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prewarmKey, isFormValid, cardGateway, payMethod, hasRedirected, embeddedClientSecret]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Submit padrão: cartão. Mensal = trial 7d; Trim/Sem/Anual = recorrente sem trial.
    // (CTAs PIX em qualquer período chamam handleOpenPix direto, não passam por aqui.)

    // Valida tudo de uma vez e mostra os erros inline. Auto-scroll para o
    // primeiro campo inválido — o WhatsApp costuma estar abaixo da dobra no mobile.
    const nextErrors: { name?: string; email?: string; phone?: string } = {};
    if (phoneDigits.length < 11) nextErrors.phone = "Digite seu WhatsApp com DDD (11 dígitos).";
    if (!name.trim()) nextErrors.name = "Por favor, digite seu nome.";
    if (!email.trim() || !emailRegex.test(email)) nextErrors.email = "Digite um email válido.";

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      logFunnel("form_invalid", {
        plan: selectedPlan,
        billing: billingPeriod,
        paymentMethod: "card",
        detail: Object.keys(nextErrors).join(","),
      });
      const order = ["phone", "name", "email"] as const;
      const firstInvalid = order.find((field) => nextErrors[field]);
      if (firstInvalid) {
        requestAnimationFrame(() => {
          const el = document.getElementById(firstInvalid);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.focus({ preventScroll: true });
        });
      }
      return;
    }
    setErrors({});

    setIsLoading(true);
    logFunnel("form_submit", {
      plan: selectedPlan,
      billing: billingPeriod,
      paymentMethod: "card",
      meta: { gateway: cardGateway },
    });

    try {
      // Se o admin roteou cartão para o Asaas, mostra o AsaasCardForm em vez
      // de disparar o create-checkout do Stripe. Toda a validação/erros dos
      // 3 campos comuns já rodou acima.
      if (cardGateway === "asaas") {
        setAsaasCardOpen(true);
        logFunnel("asaas_card_open", { plan: selectedPlan, billing: billingPeriod, paymentMethod: "card" });
        setHasRedirected(true);
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        setIsLoading(false);
        return;
      }

      const getCookie = (name: string) => {
        const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
        return match ? match[2] : undefined;
      };
      const fbp = getCookie("_fbp");
      const fbc =
        getCookie("_fbc") ||
        (new URLSearchParams(window.location.search).get("fbclid")
          ? `fb.1.${Date.now()}.${new URLSearchParams(window.location.search).get("fbclid")}`
          : undefined);

      // Fonte única de verdade do início de checkout (Meta pixel + CAPI, GA4 e
      // ChatGPT Ads). Qualquer método novo TEM que chamar esta função.
      fireCheckoutStartTracking("card");

      const gaClientId = getGaClientId();

      const isMonthlyTrial = billingPeriod === "monthly";

      // Sessão pré-criada enquanto o usuário digitava? Então o campo de cartão
      // aparece imediatamente, sem round-trip nenhum após o clique.
      const pre = prewarmRef.current?.key === prewarmKey ? prewarmRef.current : null;
      let clientSecret: string | null = pre?.clientSecret ?? null;
      let native = pre?.native ?? false;
      let publishableKey: string | null = null;
      let outSessionId: string | null = pre?.sessionId ?? null;
      let isReturning = pre?.returning ?? false;
      let serverMs: number | null = null;

      if (pre) {
        logFunnel("prewarm_hit", { plan: selectedPlan, billing: billingPeriod, paymentMethod: "card" });
      } else {
        const t0 = Date.now();
        const { data, error } = await supabase.functions.invoke("create-checkout", {
          body: {
            plan: selectedPlan,
            billing: billingPeriod,
            trial: isMonthlyTrial,
            sale_origin: getSaleOrigin(),
            paymentMethod: "card",
            embedded: true,
            nativeCard: true,
            name: name.trim(),
            email: email.trim(),
            phone: phone,
            accessToken: getCheckoutAccessToken(),
            landingVariant,
            ctaSource,
            ...(fbp && { fbp }),
            ...(fbc && { fbc }),
            ...(gaClientId && { gaClientId }),
          },
        });

        if (error) {
          logFunnel("create_checkout_error", {
            plan: selectedPlan,
            billing: billingPeriod,
            paymentMethod: "card",
            detail: (data as any)?.error || error.message,
          });
          // Já existe assinatura viva (ativa, em teste ou com pagamento pendente):
          // em vez de deixar o lead assinar de novo e ser cobrado duas vezes,
          // mandamos pro espaço dele pra atualizar a forma de pagamento.
          const dupCode = (data as any)?.code as string | undefined;
          if (dupCode === "SUBSCRIPTION_PAST_DUE" || dupCode === "ACTIVE_SUBSCRIPTION_EXISTS") {
            toast.error(
              (data as any)?.error ||
                "Você já tem uma assinatura ativa. Abra o app Olá Aura para gerenciar o pagamento.",
              { duration: 9000 },
            );
            logFunnel("duplicate_subscription_blocked", {
              plan: selectedPlan,
              billing: billingPeriod,
              paymentMethod: "card",
              detail: dupCode,
            });
            setIsLoading(false);
            return;
          }
          throw new Error((data as any)?.error || error.message || "Erro ao processar pagamento");
        }
        clientSecret = (data as any)?.clientSecret ?? null;
        native = (data as any)?.uiMode === "elements";
        publishableKey = (data as any)?.publishableKey ?? null;
        outSessionId = (data as any)?.sessionId ?? null;
        isReturning = !!(data as any)?.returning_customer;
        serverMs = (data as any)?.serverMs ?? Date.now() - t0;
      }

      // Backend rebaixou Semanal → Mensal recorrente pra cliente retornante.
      // O Embedded Checkout já vem com o preço/custom_text corretos; só instrumentamos.
      if (isReturning) {
        trackReturningCustomerMonthly("stripe");
      }

      if (clientSecret && (publishableKey || stripePromise)) {
        // Persistimos os dados pra resgate caso o usuário recarregue durante o pagamento.
        localStorage.setItem(
          "aura_checkout",
          JSON.stringify({
            name,
            phone,
            plan: selectedPlan,
            billing: billingPeriod,
            price: currentPrice,
            returningCustomerMonthly: isReturning,
             accessToken: getCheckoutAccessToken(),
          }),
        );
        setHasRedirected(true);
        if (publishableKey) setStripePromise((prev) => prev ?? loadStripe(publishableKey as string));
        setNativeCard(native);
        setEmbeddedClientSecret(clientSecret);
        logFunnel("embedded_requested", {
          plan: selectedPlan,
          billing: billingPeriod,
          paymentMethod: "card",
          meta: { sessionId: outSessionId, serverMs, prewarmed: !!pre },
        });
        // Vai pro topo da página: a PaymentView substitui o form e o widget
        // Stripe fica logo abaixo do header — visível na dobra mobile.
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      } else {
        logFunnel("create_checkout_error", {
          plan: selectedPlan,
          billing: billingPeriod,
          paymentMethod: "card",
          detail: "clientSecret ausente",
        });
        throw new Error("clientSecret não recebido");
      }
    } catch (err) {
      console.error("Checkout V2 error:", err);
      toast.error(err instanceof Error ? err.message : "Erro ao processar pagamento. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  };

  // Options memoizado pra evitar re-mount do EmbeddedCheckoutProvider a cada render.
  const embeddedOptions = useMemo(
    () => (embeddedClientSecret ? { clientSecret: embeddedClientSecret } : null),
    [embeddedClientSecret],
  );

  // ---- Saúde do widget embedado (Stripe) ----
  // Registro de entrada no checkout (base do funil).
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    logFunnel("page_view", {
      plan: initialPlan,
      billing: initialBilling,
      // `src` vem dos CTAs da landing (?src=hero|pricing|sticky|final|header|demo):
      // permite ligar a posição do clique à conversão real.
      // `lp` separa métricas da landing V2 (padrão) vs V3 (bem-estar).
      meta: {
        src: safeDecodedMarketing(searchParams.get("src"), 32),
        lp: landingVariant && /^[a-z0-9][a-z0-9_-]{0,15}$/.test(landingVariant) ? landingVariant : "v2",
      },
    });
    // Baixa o js.stripe.com desde já (o loadStripe reaproveita esta tag) e
    // aquece a edge function — quando o usuário clicar, não sobra latência.
    try {
      if (!document.querySelector('script[src^="https://js.stripe.com/v3"]')) {
        const preload = document.createElement("link");
        preload.rel = "preload";
        preload.as = "script";
        preload.href = "https://js.stripe.com/v3";
        document.head.appendChild(preload);
      }
    } catch {
      /* noop */
    }
    const t = window.setTimeout(() => void warmUp(), 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Se o iframe não montar em 6s (rede ruim, bloqueio de terceiros, mobile lento),
  // caímos automaticamente no Checkout hospedado da Stripe em vez de deixar o
  // usuário olhando um skeleton infinito.
  const embeddedHostRef = useRef<HTMLDivElement | null>(null);
  const [embeddedMounted, setEmbeddedMounted] = useState(false);
  const [embeddedFallbackLoading, setEmbeddedFallbackLoading] = useState(false);

  const goToHostedCheckout = useCallback(
    async (reason: string) => {
      setEmbeddedFallbackLoading(true);
      try {
        const { data, error } = await supabase.functions.invoke("create-checkout", {
          body: {
            plan: selectedPlan,
            billing: billingPeriod,
            trial: billingPeriod === "monthly",
            paymentMethod: "card",
            embedded: false,
            fallback: true,
            sale_origin: getSaleOrigin(),
            name: name.trim(),
            email: email.trim(),
            phone,
            accessToken: getCheckoutAccessToken(),
            landingVariant,
            ctaSource,
          },
        });
        if (error || !data?.url) {
          throw new Error((data as any)?.error || error?.message || "Fallback indisponível");
        }
        logFunnel("embedded_fallback_redirect", {
          plan: selectedPlan,
          billing: billingPeriod,
          paymentMethod: "card",
          detail: reason,
        });
        window.location.href = data.url as string;
      } catch (err) {
        logFunnel("embedded_fallback_error", {
          plan: selectedPlan,
          billing: billingPeriod,
          paymentMethod: "card",
          detail: err instanceof Error ? err.message : String(err),
        });
        toast.error("Não conseguimos abrir o pagamento. Tente novamente ou pague via PIX.");
      } finally {
        setEmbeddedFallbackLoading(false);
      }
    },
    [selectedPlan, billingPeriod, name, email, phone, landingVariant, ctaSource],
  );

  useEffect(() => {
    if (!embeddedClientSecret) {
      setEmbeddedMounted(false);
      return;
    }
    let done = false;
    const started = Date.now();
    const poll = window.setInterval(() => {
      const iframe = embeddedHostRef.current?.querySelector("iframe");
      if (iframe) {
        done = true;
        window.clearInterval(poll);
        setEmbeddedMounted(true);
        logFunnel("embedded_mounted", {
          plan: selectedPlan,
          billing: billingPeriod,
          paymentMethod: "card",
          meta: { ms: Date.now() - started },
        });
        return;
      }
      if (Date.now() - started > 6000) {
        window.clearInterval(poll);
        if (!done) {
          logFunnel("embedded_timeout", {
            plan: selectedPlan,
            billing: billingPeriod,
            paymentMethod: "card",
            meta: { ms: Date.now() - started },
          });
          void goToHostedCheckout("embedded_timeout");
        }
      }
    }, 200);
    return () => window.clearInterval(poll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embeddedClientSecret]);

  const handleResetCheckout = useCallback(() => {
    // Voltar pra editar dados com o widget do Stripe já montado = abandono do
    // formulário de cartão. Sem isso, o funil perdia essas pessoas em silêncio.
    if (embeddedClientSecret) {
      logFunnel("card_abandoned", {
        plan: selectedPlan,
        billing: billingPeriod,
        paymentMethod: "card",
        detail: embeddedMounted ? "voltou_editar_dados" : "voltou_antes_montar",
      });
    }
    setEmbeddedClientSecret(null);
    setStripePromise(null);
    setAsaasCardOpen(false);
    setHasRedirected(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embeddedClientSecret, embeddedMounted, selectedPlan, billingPeriod]);

  // Saiu da página com o formulário de cartão aberto e sem pagar.
  useEffect(() => {
    if (!embeddedClientSecret) return;
    const onLeave = () => {
      logFunnel("card_abandoned", {
        plan: selectedPlan,
        billing: billingPeriod,
        paymentMethod: "card",
        detail: "saiu_da_pagina",
      });
    };
    window.addEventListener("pagehide", onLeave);
    return () => window.removeEventListener("pagehide", onLeave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embeddedClientSecret]);

  // Dispara os eventos de início de checkout (Meta pixel + CAPI e ChatGPT Ads).
  // REGRA: TODA forma de pagamento tem que passar por aqui. Se um método novo
  // não chamar esta função, o Meta fica cego pro início de checkout daquele
  // trilho (foi exatamente o furo do PIX em ago/2026).
  const startTrackedRef = useRef<string | null>(null);
  const fireCheckoutStartTracking = (methodLabel: string) => {
    // Um disparo por combinação plano+ciclo+método (evita duplicar em reclique).
    const key = `${selectedPlan}_${billingPeriod}_${methodLabel}`;
    if (startTrackedRef.current === key) return;
    startTrackedRef.current = key;

    const trialPriceMap: Record<string, number> = { essencial: 6.9, direcao: 9.9, transformacao: 19.9 };
    const value = trialPriceMap[selectedPlan];
    const getCookie = (n: string) => {
      const m = document.cookie.match(new RegExp("(^| )" + n + "=([^;]+)"));
      return m ? m[2] : undefined;
    };
    const fbclid = new URLSearchParams(window.location.search).get("fbclid");
    const fbp = getCookie("_fbp");
    const fbc = getCookie("_fbc") || (fbclid ? `fb.1.${Date.now()}.${fbclid}` : undefined);

    // Só InitiateCheckout: o Lead duplicava o mesmo clique e inflava os números
    // do Gerenciador de Eventos (mesma ação contada em dois eventos distintos).
    const icEventId = `ic_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const customData = {
      content_name: `Trial ${plans[selectedPlan].name}`,
      content_category: "checkout",
      value,
      currency: "BRL",
    };

    try {
      if (typeof window !== "undefined" && (window as any).fbq) {
        setAdvancedMatching({
          email: email.trim(),
          phone: phone.replace(/\D/g, ""),
          firstName: name.trim().split(" ")[0],
        });
        (window as any).fbq("track", "InitiateCheckout", customData, { eventID: icEventId });
      }

      const capiPayload = {
        event_source_url: window.location.href,
        user_data: {
          email: email.trim(),
          phone: phone.replace(/\D/g, ""),
          first_name: name.trim().split(" ")[0],
          // Dois identificadores: o telefone normalizado (que os webhooks de
          // pagamento também derivam) e o id de 1ª parte do navegador. Isso
          // costura o InitiateCheckout com o Purchase do servidor.
          external_id: [phone.replace(/\D/g, ""), getExternalId()].filter(Boolean),
          client_user_agent: navigator.userAgent,
          ...(fbp && { fbp }),
          ...(fbc && { fbc }),
        },
        custom_data: customData,
      };
      void supabase.functions
        .invoke("meta-capi", {
          body: { ...capiPayload, event_name: "InitiateCheckout", event_id: icEventId },
        })
        .catch(() => {});

      trackAddPaymentInfo({ plan: selectedPlan, billing: billingPeriod, value });
      oaiqCheckoutStarted({
        amount: Math.round(value * 100),
        currency: "BRL",
        content_name: `Trial ${plans[selectedPlan].name}`,
      });
    } catch {
      // Tracking nunca bloqueia o pagamento.
    }
  };

  // Abre o modal PIX. Valida os 3 campos comuns antes (mesma regra do CTA cartão).
  // `mode` define se vamos chamar a edge one-time ou a de subscription.
  const handleOpenPix = async (mode: "one-time" | "subscription" = "one-time") => {
    if (pixManuallyDisabled) {
      logFunnel("pix_blocked_rail_down", { plan: selectedPlan, billing: billingPeriod, paymentMethod: "pix" });
      toast.info("O PIX foi pausado temporariamente. Você pode usar cartão.");
      return;
    }
    const nextErrors: { name?: string; email?: string; phone?: string } = {};
    if (phoneDigits.length < 11) nextErrors.phone = "Digite seu WhatsApp com DDD (11 dígitos).";
    if (!name.trim()) nextErrors.name = "Por favor, digite seu nome.";
    if (!email.trim() || !emailRegex.test(email)) nextErrors.email = "Digite um email válido.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const order = ["phone", "name", "email"] as const;
      const firstInvalid = order.find((f) => nextErrors[f]);
      if (firstInvalid) {
        requestAnimationFrame(() => {
          const el = document.getElementById(firstInvalid);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.focus({ preventScroll: true });
        });
      }
      return;
    }
    setErrors({});
    setPixMode(mode);
    setPixStage("form");
    setPixData(null);
    setAuthState(null);
    setCpfError(undefined);
    setPixOpen(true);
    logFunnel("pix_modal_open", {
      plan: selectedPlan,
      billing: billingPeriod,
      paymentMethod: mode === "subscription" ? "pix_auto" : "pix",
    });
    // Paridade com o cartão: o Meta precisa ver o início de checkout do PIX.
    fireCheckoutStartTracking(mode === "subscription" ? "pix_auto" : "pix");
  };

  // Gera a cobrança PIX no Asaas e troca o modal pra tela de QR.
  const handleGeneratePix = async () => {
    if (!isValidCpf(cpf)) {
      setCpfError("CPF inválido. Confira os 11 dígitos.");
      return;
    }
    setCpfError(undefined);
    setPixLoading(true);
    logFunnel("pix_qr_requested", {
      plan: selectedPlan,
      billing: billingPeriod,
      paymentMethod: pixMode === "subscription" ? "pix_auto" : "pix",
    });
    try {
      const requestStorageKey = `aura_pix_request_${selectedPlan}_${billingPeriod}_${email.trim().toLowerCase()}`;
      let pixRequestKey = sessionStorage.getItem(requestStorageKey);
      if (!pixRequestKey) {
        pixRequestKey = crypto.randomUUID();
        sessionStorage.setItem(requestStorageKey, pixRequestKey);
      }
      const getCookie = (name: string) => {
        const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
        return match ? match[2] : undefined;
      };
      const fbp = getCookie("_fbp");
      const fbc =
        getCookie("_fbc") ||
        (new URLSearchParams(window.location.search).get("fbclid")
          ? `fb.1.${Date.now()}.${new URLSearchParams(window.location.search).get("fbclid")}`
          : undefined);
      const gaClientId = getGaClientId();
      // Recorrente (PIX Automático) vai pro banco ativo; avulso segue no Asaas.
      const edgeName = pixMode === "subscription"
        ? (pixGateway === "woovi"
            ? "criar-pix-recorrente-woovi"
            : pixGateway === "inter"
              ? "criar-pix-recorrente-inter"
              : "criar-pix-recorrente-asaas")
        : "criar-pix-asaas";
      const { data, error } = await supabase.functions.invoke(edgeName, {
        body: {
          ...(edgeName === "criar-pix-recorrente-woovi" ? { sale_origin: getSaleOrigin() } : {}),
          plan: selectedPlan,
          billing: billingPeriod,
          name: name.trim(),
          email: email.trim(),
          phone: phone.replace(/\D/g, ""),
          cpf: cpf.replace(/\D/g, ""),
          accessToken: getCheckoutAccessToken(),
          // Trial semanal também no PIX Automático (só mensal; o backend nega
          // pra retornante e cai no valor cheio sozinho).
          ...(pixMode === "subscription" && billingPeriod === "monthly" ? { trial: true } : {}),
          ...(fbp && { fbp }),
          ...(fbc && { fbc }),
          ...(gaClientId && { gaClientId }),
           // Idempotência de clique: Inter e Woovi reaproveitam o mandato já criado.
           ...(pixMode === "subscription" && (pixGateway === "inter" || pixGateway === "woovi")
             ? { requestKey: pixRequestKey }
             : {}),
        },
      });
      if (error) {
        let providerMessage = "Erro ao gerar PIX. Tente novamente.";
        const response = (error as { context?: Response }).context;
        if (response) {
          try {
            const payload = await response.clone().json() as { error?: string };
            if (payload.error) providerMessage = payload.error;
          } catch {
            // Respostas HTML ou vazias do provedor nunca devem aparecer ao cliente.
          }
        }
        throw new Error(providerMessage);
      }
      // Assinatura já ativa: o backend recusa criar um 2º débito automático.
      if (data?.blocked) {
        logFunnel("pix_qr_error", {
          plan: selectedPlan,
          billing: billingPeriod,
          paymentMethod: pixMode === "subscription" ? "pix_auto" : "pix",
          detail: `blocked:${String(data.code || "already_subscribed")}`,
        });
        toast.error(data.message || "Já existe uma assinatura ativa com esses dados.");
        return;
      }
      if (!data?.qrCodeImage || !data?.copyPaste) {
        throw new Error("PIX não retornado pelo provedor");
      }
      pixCheckoutSessionRef.current = data.checkoutSessionId || null;
      setPixData({
        qrImage: data.qrCodeImage,
        copyPaste: data.copyPaste,
        expiresAt: data.expiresAt || null,
        invoiceUrl: data.invoiceUrl || null,
        amount: data.amount || 0,
        authorizationId: data.authorizationId || null,
        trial: !!data.trial,
        recurringAmount: data.recurringAmount ?? null,
        firstRecurringChargeDate: data.firstRecurringChargeDate ?? null,
        authorizationOnly: !!data.authorizationOnly,
      });

      setAuthState(pixMode === "subscription" && data.authorizationId ? "pending" : null);
      setPixStage("qr");
      if (pixMode === "subscription" && pixGateway === "inter") {
        sessionStorage.setItem(requestStorageKey, pixRequestKey);
      }
      trackAddPaymentInfo({ plan: selectedPlan, billing: billingPeriod, value: data.amount || 0 });
      logFunnel("pix_qr_generated", {
        plan: selectedPlan,
        billing: billingPeriod,
        paymentMethod: pixMode === "subscription" ? "pix_auto" : "pix",
        meta: { amount: data.amount || 0, authorizationId: data.authorizationId || null },
      });
    } catch (err) {
      console.error("PIX V2 error:", err);
      logFunnel("pix_qr_error", {
        plan: selectedPlan,
        billing: billingPeriod,
        paymentMethod: pixMode === "subscription" ? "pix_auto" : "pix",
        detail: err instanceof Error ? err.message : String(err),
      });
      toast.error(err instanceof Error ? err.message : "Erro ao gerar PIX. Tente novamente.");
    } finally {
      setPixLoading(false);
    }
  };

  const handleCopyPix = async () => {
    if (!pixData?.copyPaste) return;
    try {
      await navigator.clipboard.writeText(pixData.copyPaste);
      pixCopiedRef.current = true;
      toast.success("Código copiado! Cole no app do seu banco.", {
        description: pixMode === "subscription" && pixData?.trial
          ? "O banco vai mostrar a autorização mensal — é normal. Hoje só sai o valor da semana."
          : undefined,
      });
      logFunnel("pix_copy", {
        plan: selectedPlan,
        billing: billingPeriod,
        paymentMethod: pixMode === "subscription" ? "pix_auto" : "pix",
        meta: { checkoutSessionId: pixCheckoutSessionRef.current },
      });
      // Marca o lead como "copiou o código" para o trilho de recuperação
      // específico. Fire-and-forget: nunca atrasa nem quebra a cópia.
      // Manda telefone/email também: se o id da sessão não vier do provedor,
      // o backend resolve a sessão PIX recente por esses dados.
      supabase.functions
        .invoke("mark-pix-copied", {
          body: {
            checkoutSessionId: pixCheckoutSessionRef.current,
            phone: phone.replace(/\D/g, ""),
            email: email.trim(),
          },
        })
        .catch(() => {});

    } catch {
      toast.error("Não foi possível copiar. Selecione manualmente.");
    }
  };

  // ---- Retomada da autorização PIX Automático ----
  // O consentimento acontece no app do banco, fora da nossa tela. Se o cliente
  // fecha o modal e autoriza depois, sem isso ele nunca vê a confirmação.
  const PIX_AUTH_LS_KEY = "aura_pix_auth_v1";
  const PIX_AUTH_TTL_MS = 24 * 60 * 60 * 1000;

  // Guarda o id da autorização recém-criada.
  useEffect(() => {
    const authId = pixData?.authorizationId;
    if (!authId) return;
    // A retomada só existe no trilho Asaas: o id salvo é consultado em
    // `asaas-pix-auto-status`. Guardar id de outro gateway gera 400 na volta.
    if (pixGateway !== "asaas") return;
    try {
      localStorage.setItem(
        PIX_AUTH_LS_KEY,
        JSON.stringify({ id: authId, plan: selectedPlan, ts: Date.now() }),
      );
    } catch {
      // navegador sem storage: retomada simplesmente não acontece
    }
  }, [pixData?.authorizationId, selectedPlan, pixGateway]);

  // Na montagem: se houver autorização recente, consulta o estado uma vez.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let saved: { id?: string; plan?: string; ts?: number } | null = null;
      try {
        saved = JSON.parse(localStorage.getItem(PIX_AUTH_LS_KEY) || "null");
      } catch {
        saved = null;
      }
      if (!saved?.id || !saved.ts || Date.now() - saved.ts > PIX_AUTH_TTL_MS) {
        if (saved?.id) {
          try { localStorage.removeItem(PIX_AUTH_LS_KEY); } catch { /* noop */ }
        }
        return;
      }
      try {
        const { data, error } = await supabase.functions.invoke("asaas-pix-auto-status", {
          body: { authorizationId: saved.id },
        });
        if (error) {
          // id inválido/expirado (ex.: salvo por outro gateway): descarta.
          try { localStorage.removeItem(PIX_AUTH_LS_KEY); } catch { /* noop */ }
          return;
        }
        if (cancelled || !data?.state) return;
        setResumedPlan(data.plan || saved.plan || null);
        setResumedState(data.state);
        if (data.state === "pending") {
          setResumedAuthId(saved.id);
        } else {
          try { localStorage.removeItem(PIX_AUTH_LS_KEY); } catch { /* noop */ }
        }
      } catch {
        // silencioso
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Polling do consentimento: vale tanto para o QR na tela quanto para a
  // autorização retomada. 4s nos 2 primeiros minutos, 10s depois, teto de 20 min.
  useEffect(() => {
    const liveAuthId =
      pixOpen && pixStage === "qr" && authState === "pending" ? pixData?.authorizationId : null;
    const authId = liveAuthId || resumedAuthId;
    if (!authId) return;
    // O status por polling é específico do Asaas; Inter/Woovi confirmam por webhook.
    if (pixGateway !== "asaas") return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const startedAt = Date.now();

    const finish = (state: "active" | "expired") => {
      if (liveAuthId) setAuthState(state);
      logFunnel(state === "active" ? "pix_authorized" : "pix_qr_error", {
        plan: selectedPlan,
        billing: billingPeriod,
        paymentMethod: "pix_auto",
        detail: state === "active" ? "authorization_active" : "authorization_expired",
      });
      setResumedState(state);
      setResumedAuthId(null);
      try { localStorage.removeItem(PIX_AUTH_LS_KEY); } catch { /* noop */ }
      if (state === "active") {
        toast.success("Cobrança automática autorizada! Sua assinatura está ativa.");
      }
    };

    const tick = async () => {
      const elapsed = Date.now() - startedAt;
      if (cancelled || elapsed > 20 * 60 * 1000) return;
      try {
        const { data } = await supabase.functions.invoke("asaas-pix-auto-status", {
          body: { authorizationId: authId },
        });
        if (cancelled) return;
        if (data?.state === "active" || data?.state === "expired") {
          finish(data.state);
          return;
        }
      } catch {
        // silencioso: polling não deve gerar ruído pro cliente
      }
      if (!cancelled) timer = setTimeout(tick, elapsed < 2 * 60 * 1000 ? 4000 : 10000);
    };

    timer = setTimeout(tick, 4000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pixOpen, pixStage, pixData?.authorizationId, authState, resumedAuthId, pixGateway]);

  // Acompanha a confirmação real do pagamento em qualquer trilho PIX. Quando o
  // webhook libera o acesso, autentica este aparelho e abre o app diretamente.
  useEffect(() => {
    if (!pixOpen || pixStage !== "qr" || !pixData) return;
    const token = getCheckoutAccessToken();
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;

    const checkAccess = async () => {
      attempts += 1;
      try {
        const status = await supabase.functions.invoke("checkout-app-access", {
          body: { action: "status", token },
        });
        if (cancelled) return;
        if (status.data?.paid) {
          setPixAccessReady(true);
          const consumed = await supabase.functions.invoke("checkout-app-access", {
            body: { action: "consume", token },
          });
          if (cancelled) return;
          if (consumed.error || !consumed.data?.token_hash) {
            navigate("/obrigado", { replace: true });
            return;
          }
          const verified = await supabasePortal.auth.verifyOtp({
            token_hash: consumed.data.token_hash,
            type: consumed.data.type || "magiclink",
          });
          if (!verified.error) {
            localStorage.removeItem("aura_checkout_access");
            navigate("/meu-espaco?tab=conversar&open=1&onboarding=new", { replace: true });
          } else {
            navigate("/obrigado", { replace: true });
          }
          return;
        }
      } catch {
        // A confirmação continua pelos canais de apoio se esta consulta oscilar.
      }
      if (!cancelled && attempts < 120) timer = setTimeout(checkAccess, 3000);
    };

    timer = setTimeout(checkAccess, 3000);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [navigate, pixData, pixOpen, pixStage]);

  const inputCls =
    "ck-field mt-1.5 h-12 text-base sm:text-sm sm:h-11 focus-visible:ring-0 focus-visible:ring-offset-0";

  return (
    <>
      {!embedded && <Helmet>
        <title>Checkout - AURA</title>
        <meta
          name="description"
          content="Finalize sua assinatura da AURA e comece sua jornada de evolução emocional."
        />
        <link rel="canonical" href={`https://olaaura.com.br/${isV6 ? "v6" : "v2"}/checkout`} />
        {isV6 && <meta name="robots" content="noindex, nofollow" />}
        <meta property="og:url" content={`https://olaaura.com.br/${isV6 ? "v6" : "v2"}/checkout`} />
        <meta property="og:title" content="Checkout - AURA" />
        <meta property="og:description" content="Finalize sua assinatura da AURA e comece sua jornada de evolução emocional." />
        <meta property="og:type" content="website" />
      </Helmet>}

      <div className={embedded ? "v2-theme checkout-dark ck-light ck-calm ck-quiz" : isV6 ? "checkout-dark ck-light theme-v6 ck-v6 min-h-screen" : "v2-theme checkout-dark min-h-screen ck-light ck-calm ck-v5"}>
        

        {!embedded && <header className="relative py-4 md:py-5">
          <div className="container mx-auto px-6 grid grid-cols-[1fr_auto_1fr] items-center">
            {/* Na etapa de pagamento não há saída para a landing: evita perder quem só quer rever o plano. */}
            {embeddedClientSecret || asaasCardOpen ? <div className="w-16" /> : <Link
              to={backHref}
              className="inline-flex items-center gap-2 text-white/70 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-sm">Voltar</span>
            </Link>}
            {embeddedClientSecret || asaasCardOpen ? <div className="flex items-center justify-self-center"><img
                src={logoOlaAura}
                alt="Olá AURA"
                className="h-8 md:h-10 w-auto"
              /></div> : <Link to={backHref} className="flex items-center justify-self-center">
              <img
                src={logoOlaAura}
                alt="Olá AURA"
                className="h-8 md:h-10 w-auto"
              />
            </Link>}
            <div className="w-16" />
          </div>
        </header>}

        <div className={embedded ? "relative pb-28" : "relative container mx-auto px-4 pt-3 md:py-12 pb-24 lg:pb-12"}>
          <div
            className={
              embeddedClientSecret || asaasCardOpen ? "max-w-xl mx-auto" : "max-w-5xl mx-auto"
            }
          >
            {/* Retomada do PIX Automático: fecha o loop pra quem autorizou (ou não)
                depois de sair da tela do QR. */}
            {!pixOpen && resumedState && (
              <div
                className={`mb-6 rounded-xl border p-4 text-sm ${
                  resumedState === "active"
                    ? "border-[hsl(140_22%_45%)]/50 bg-[hsl(140_22%_45%)]/15 text-white"
                    : resumedState === "expired"
                      ? "border-amber-400/40 bg-amber-400/10 text-white"
                      : "border-white/15 bg-white/5 text-white/85"
                }`}
              >
                {resumedState === "active" && (
                  <>
                    <p className="font-semibold">Cobrança automática autorizada</p>
                    <p className="mt-1 text-white/80">
                      Seu acesso está liberado. Abra o app Olá Aura para continuar.
                    </p>
                  </>
                )}
                {resumedState === "pending" && (
                  <>
                    <p className="font-semibold">Falta autorizar a cobrança automática</p>
                    <p className="mt-1 text-white/80">
                      Você gerou um PIX
                      {resumedPlan ? ` do plano ${plans[resumedPlan as PlanId]?.name || resumedPlan}` : ""} e ele
                      ainda está aguardando a confirmação da recorrência no app do seu banco. Assim que
                      autorizar, avisamos aqui.
                    </p>
                  </>
                )}
                {resumedState === "expired" && (
                  <>
                    <p className="font-semibold">O PIX anterior expirou</p>
                    <p className="mt-1 text-white/80">
                      A autorização não foi concluída no app do banco. Escolha o plano abaixo e gere um
                      novo PIX — leva menos de um minuto.
                    </p>
                  </>
                )}
              </div>
            )}

            {/* Progresso — barra fina em vez de stepper discreto: comunica de longe
                que o fluxo tem só 2 passos e que já está na metade. */}
            {(embeddedClientSecret || asaasCardOpen) && <div className="mb-2 md:mb-6 max-w-sm mx-auto">
              <div className="flex items-baseline justify-between text-[11px] mb-1.5">
                <span className="font-medium text-[hsl(var(--ck-text))]">
                  {embeddedClientSecret || asaasCardOpen ? "Passo 2 de 2 · Pagamento" : "Passo 1 de 2 · Seus dados"}
                </span>
                <span className="text-[hsl(var(--ck-text-muted))]">
                  {embeddedClientSecret || asaasCardOpen ? "quase lá" : "leva 2 minutos"}
                </span>
              </div>
              <div
                className="h-1.5 w-full rounded-full bg-[hsl(var(--ck-text)/0.1)] overflow-hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={2}
                aria-valuenow={embeddedClientSecret || asaasCardOpen ? 2 : 1}
              >
                <div
                  className="h-full rounded-full bg-[hsl(var(--ck-cta))] transition-all duration-500"
                  style={{ width: embeddedClientSecret || asaasCardOpen ? "100%" : "50%" }}
                />
              </div>
            </div>}

            {embeddedClientSecret && stripePromise && embeddedOptions ? (
              /* PaymentView — tela dedicada de pagamento.
                 Form some completamente; usuário vê só o widget Stripe + contexto mínimo.
                 Isso elimina a ambiguidade dos dois CTAs e do form duplicado embaixo. */
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleResetCheckout}
                    className="inline-flex items-center gap-1.5 text-sm text-white/65 hover:text-white transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Trocar plano ou dados
                  </button>
                  <span className="inline-flex items-center gap-1 text-[11px] text-white/60">
                    <Lock className="w-3 h-3 text-[hsl(140_24%_36%)]" />
                    Pagamento seguro
                  </span>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">Plano {currentPlan.name}</p>
                    <p className="text-[11px] text-white/60">{isV6 ? "Gerencie sua assinatura pelo aplicativo" : "Cancele em 1 clique · Garantia 7 dias"}</p>
                  </div>
                  <p className="text-lg font-semibold text-[hsl(var(--ck-accent))]">R$ {todayAmount}</p>
                </div>

                <div className="relative min-h-[200px]" ref={embeddedHostRef}>
                  {!embeddedMounted && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center pointer-events-none">
                      <div className="w-7 h-7 rounded-full border-2 border-[hsl(140_22%_45%)]/30 border-t-[hsl(140_22%_45%)] animate-spin" />
                      <p className="text-xs text-white/60">
                        {embeddedFallbackLoading ? "Abrindo o pagamento seguro…" : "Preparando o pagamento seguro…"}
                      </p>
                    </div>
                  )}
                  {nativeCard ? (
                  <StripeNativeCardForm
                      visualTheme={isV6 ? "v6" : undefined}
                      stripe={stripePromise}
                      clientSecret={embeddedClientSecret}
                      amountLabel={`R$ ${todayAmount}`}
                      renewalLabel={
                        billingPeriod === "monthly"
                          ? `Depois, R$ ${currentPrice}/${periodLabel}. Cancele quando quiser.`
                          : `Renova por R$ ${currentPrice}/${periodLabel}. Cancele quando quiser.`
                      }
                      plan={selectedPlan}
                      billing={billingPeriod}
                      onReady={() => setEmbeddedMounted(true)}
                    />
                  ) : (
                    <div className="relative z-10 rounded-2xl bg-white p-2">
                      <EmbeddedCheckoutProvider stripe={stripePromise} options={embeddedOptions}>
                        <EmbeddedCheckout />
                      </EmbeddedCheckoutProvider>
                    </div>
                  )}
                </div>
              </div>
            ) : asaasCardOpen ? (
              <AsaasCardForm
                plan={selectedPlan}
                billing={billingPeriod}
                name={name}
                email={email}
                phone={phone}
                amountLabel={`R$ ${currentPrice}`}
                periodLabel={periodLabel}
                installmentMax={12}
                trial={billingPeriod === "monthly"}
                fbp={(() => {
                  const m = document.cookie.match(/(?:^|; )_fbp=([^;]+)/);
                  return m ? decodeURIComponent(m[1]) : undefined;
                })()}
                fbc={(() => {
                  const m = document.cookie.match(/(?:^|; )_fbc=([^;]+)/);
                  if (m) return decodeURIComponent(m[1]);
                  // Sem cookie ainda: deriva do fbclid da URL (mesma regra do PIX).
                  const fbclid = new URLSearchParams(window.location.search).get("fbclid");
                  return fbclid ? `fb.1.${Date.now()}.${fbclid}` : undefined;
                })()}
                gaClientId={getGaClientId() || undefined}
                accessToken={getCheckoutAccessToken()}
                onBack={handleResetCheckout}
                onSuccess={(info) => {
                  // Persiste flag pro /obrigado adaptar headline (retornante).
                  try {
                    localStorage.setItem(
                      "aura_checkout",
                      JSON.stringify({
                        name,
                        phone,
                        plan: selectedPlan,
                        billing: billingPeriod,
                        price: currentPrice,
                        returningCustomerMonthly: !!info?.returningCustomerMonthly,
                        accessToken: getCheckoutAccessToken(),
                      }),
                    );
                  } catch { /* best-effort */ }
                  if (info?.returningCustomerMonthly) {
                    trackReturningCustomerMonthly("asaas");
                  }
                  window.location.href = "/obrigado";
                }}
              />
            ) : (
              <>
            <div className={embedded ? "grid gap-8" : "grid lg:grid-cols-[minmax(0,1fr)_320px] gap-8 lg:gap-10 items-start"}>
              <div className="min-w-0 max-w-xl w-full mx-auto lg:mx-0">


            <form
              id="checkout-form"
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              {/* Abas de ciclo com preço/mês visível (ver CycleTabs). */}
              {/* Seleção simplificada: primeiro o ritmo, depois Anual x Mensal (sem trimestral/semestral). */}
              {!embedded && <>
              <div className="ck-hero mb-8 pt-6 text-center">
                <h1 className="font-sans text-[32px] md:text-[42px] font-bold leading-[1.1] tracking-tight text-[hsl(var(--ck-text))]">Dê o primeiro passo <span className="text-[hsl(var(--ck-cta-light))]">por você.</span></h1>
                <p className="mt-3 text-[15px] text-[hsl(var(--ck-text-muted))]">{isV6 ? "Seu ritmo. Seu espaço. Com a AURA." : "Cancele quando quiser · Garantia de 7 dias"}</p>
              </div>
              {/* Ciclo como alternador em pílula: a hierarquia guia, sem numeração de formulário. */}
              <div role="radiogroup" aria-label="Ciclo de cobrança" className="ck-seg mx-auto grid w-full max-w-sm grid-cols-2 rounded-full p-1.5">
                {((isV6 ? ["monthly", "yearly"] : ["yearly", "monthly"]) as BillingPeriod[]).map((b) => {
                  const active = billingPeriod === b;
                  return (
                    <button key={b} type="button" role="radio" aria-checked={active} onClick={() => setBillingPeriod(b)}
                      className={`ck-seg-btn rounded-full px-3 py-2.5 text-[15px] font-bold transition-all ${active ? "ck-seg-active" : ""}`}>
                      {b === "yearly" && isV6 ? "Anual · melhor valor" : b === "yearly" ? <>Anual <span className="ck-seg-tag ml-1 rounded-full px-2 py-0.5 text-[11px]">-{currentPlan.yearlyDiscount}%</span></> : "Mensal"}
                    </button>
                  );
                })}
              </div>

              <div role="radiogroup" aria-label="Escolha do plano" className="grid gap-3 pt-6">
                {(Object.entries(plans) as [PlanId, PlanConfig][]).map(([id, plan]) => {
                  const active = selectedPlan === id;
                  const yearly = billingPeriod === "yearly";
                  return (
                    <button key={id} type="button" role="radio" aria-checked={active} onClick={() => setSelectedPlan(id)}
                      className={`ck-plan-card relative flex items-center gap-4 rounded-[24px] border-2 px-5 py-5 text-left transition-all active:scale-[0.99] ${active ? "ck-plan-card-active" : ""}`}>
                      {id === "direcao" && (
                        <span className="ck-badge absolute -top-3 right-5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold">Mais escolhido</span>
                      )}
                      <span className={`ck-radio flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${active ? "ck-radio-on" : ""}`}>{active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[18px] font-extrabold leading-tight">{plan.name}</span>
                        <span className="ck-sub mt-1 block text-[13px]">{plan.sessions} encontros/mês · {PLAN_RHYTHM[id].rhythm}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        {isV6 && yearly && <span className="ck-sub block text-xs mb-2">No mensal <s>R$ {plan.monthlyPrice}</s>/mês</span>}
                        <span className="ck-num block text-[22px] font-extrabold leading-none">R$ {yearly ? plan.yearlyMonthlyEquivalent : plan.trialPrice}</span>
                        <span className="ck-sub mt-1 block text-[11px] leading-snug">{yearly ? <>/mês<br />R$ {plan.yearlyPrice} {isV6 ? "à vista ao ano" : "por ano"}</> : <>nos 7 dias<br />depois R$ {plan.monthlyPrice}/mês</>}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <ul className="ck-box mt-6 space-y-3 rounded-[24px] px-5 py-5 text-[15px]">
                {([
                  [`${currentPlan.sessions} encontros guiados`, " por mês com a AURA"],
                  ["Áudio e texto", " a qualquer hora"],
                  ["Todas as orações", " e meditações guiadas"],
                ] as const).map(([forte, resto], i) => (
                  <li key={forte} className="flex items-center gap-3 px-1 py-1">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${i === 1 ? "bg-[hsl(var(--ck-cta)/0.22)]" : "bg-[hsl(var(--ck-accent)/0.18)]"}`}><Check className={`h-3.5 w-3.5 ${i === 1 ? "text-[hsl(var(--ck-cta-light))]" : "text-[hsl(var(--ck-accent))]"}`} strokeWidth={3} /></span>
                    <span><strong className="font-semibold text-[hsl(var(--ck-text))]">{forte}</strong>{resto}</span>
                  </li>
                ))}
              </ul>
              </>}

              {/* Confiança acima da dobra, colada na escolha do plano. */}

              {/* Formulário enxuto */}
              <div className="ck-box mt-6 space-y-4 rounded-[24px] px-5 py-6">
                <div>
                  <p className="text-[18px] font-extrabold text-[hsl(var(--ck-text))]">Para onde enviamos seu acesso</p>
                  <p className="mt-1 text-[13px] text-[hsl(var(--ck-text-muted))]">Leva menos de um minuto.</p>
                </div>
                <div>
                  <Label htmlFor="phone" className="text-[14px] font-semibold text-[hsl(var(--ck-text-soft))]">WhatsApp</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={handlePhoneChange}
                    onFocus={() => void warmUp()}
                    placeholder="(11) 99999-9999"
                    className={`${inputCls} ${errors.phone ? "border-red-400/70 focus-visible:ring-red-400/60" : ""}`}
                    maxLength={15}
                    aria-invalid={!!errors.phone}
                    aria-describedby={errors.phone ? "phone-error" : "phone-hint"}
                    inputMode="numeric"
                    autoComplete="tel-national"
                  />
                  {errors.phone ? (
                    <p id="phone-error" className="text-[11px] text-red-300 mt-1">{errors.phone}</p>
                  ) : (
                    <p id="phone-hint" className="text-[12px] text-[hsl(var(--ck-text-muted))] mt-1">
                      Para enviarmos seu link de acesso imediato ao app. Sem spam.
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="name" className="text-[14px] font-semibold text-[hsl(var(--ck-text-soft))]">Nome</Label>
                  <Input
                    id="name"
                    type="text"
                    value={name}
                    onFocus={() => void warmUp()}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                    placeholder="Seu nome"
                    className={`${inputCls} ${errors.name ? "border-red-400/70 focus-visible:ring-red-400/60" : ""}`}
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? "name-error" : undefined}
                    autoComplete="name"
                    autoCapitalize="words"
                  />
                  {errors.name && (
                    <p id="name-error" className="text-[11px] text-red-300 mt-1">{errors.name}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="email" className="text-[14px] font-semibold text-[hsl(var(--ck-text-soft))]">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onFocus={() => void warmUp()}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    placeholder="seu@email.com"
                    className={`${inputCls} ${errors.email ? "border-red-400/70 focus-visible:ring-red-400/60" : ""}`}
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "email-error" : undefined}
                    autoComplete="email"
                    inputMode="email"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  {errors.email && (
                    <p id="email-error" className="text-[11px] text-red-300 mt-1">{errors.email}</p>
                  )}
                  {!errors.email && (
                    <p className="text-[12px] text-[hsl(var(--ck-text-muted))] mt-1">
                      Só para recibo e recuperação de acesso.
                    </p>
                  )}
                </div>
              </div>

              {/* Escolha explícita do meio de pagamento: um CTA só, um preço só.
                  Antes eram dois botões com valores diferentes no rótulo e o PIX
                  parecia custar 5x mais que o cartão. */}
              <div className="space-y-4 pt-6">
                <p className="text-[18px] font-extrabold text-[hsl(var(--ck-text))]">Como prefere pagar</p>
                {!pixManuallyDisabled ? (
                  <PaymentMethodToggle
                  value={payMethod}
                  onChange={setPayMethod}
                  cardHint={
                    pixEnabled
                      ? `R$ ${currentPrice}/${periodLabel}`
                      : `7 dias por R$ ${currentPlan.trialPrice}`
                  }
                  pixHint={pixEnabled ? `R$ ${currentPrice} à vista` : `7 dias por R$ ${currentPlan.trialPrice}`}
                  />
                ) : (
                  // Trilho de PIX oscilando: o método continua visível (esconder
                  // derrubou a conversão de quem só paga por PIX), mas o clique
                  // mantém o cartão selecionado e avisa em uma linha.
                  <>
                    <PaymentMethodToggle
                      value="card"
                      onChange={(m) => {
                        if (m === "pix") {
                          logFunnel("pix_blocked_rail_down", {
                            plan: selectedPlan,
                            billing: billingPeriod,
                            paymentMethod: "pix",
                          });
                          toast.info("PIX voltando em instantes. Por ora, o cartão libera na hora.");
                          return;
                        }
                        setPayMethod("card");
                      }}
                      cardHint={
                        pixEnabled
                          ? `R$ ${currentPrice}/${periodLabel}`
                          : `7 dias por R$ ${currentPlan.trialPrice}`
                      }
                      pixHint="Voltando em instantes"
                    />
                    <p className="text-[11px] leading-tight text-[hsl(var(--ck-text-muted))]">
                      PIX em manutenção rápida. O cartão libera o acesso na hora.
                    </p>
                  </>
                )}

                <div className="ck-num text-center text-sm text-[hsl(var(--ck-text-muted))]">
                  Cobrado hoje{" "}
                  <span className="font-semibold text-[hsl(var(--ck-text))]">
                    R$ {!pixEnabled ? currentPlan.trialPrice : currentPrice}
                  </span>
                  {" · "}
                  {!pixEnabled
                    ? `depois R$ ${currentPrice}/mês`
                    : `renova em R$ ${currentPrice}/${periodLabel}`}
                </div>

                <Button
                  id="checkout-primary-cta"
                  type={payMethod === "card" ? "submit" : "button"}
                  variant="sage"
                  size="cta"
                  onClick={payMethod === "pix" ? () => void handleOpenPix("subscription") : undefined}
                  className={`ck-cta ck-cta-main w-full whitespace-normal leading-tight ${!isFormValid ? "opacity-70" : ""}`}
                   disabled={payMethod === "card" && isLoading}
                   aria-disabled={!isFormValid || (payMethod === "card" && isLoading)}
                >
                  {payMethod === "card" ? (
                    <CreditCard className="w-5 h-5" />
                  ) : (
                    <QrCode className="w-5 h-5" />
                  )}
                  <span className="ck-num">
                    {payMethod === "card"
                      ? isLoading
                        ? "Abrindo pagamento seguro..."
                        : pixEnabled
                          ? `Assinar por R$ ${currentPrice}`
                          : `Começar por R$ ${currentPlan.trialPrice}`
                       : pixEnabled
                        ? `Pagar com PIX — R$ ${currentPrice}`
                        : `Pagar com PIX — R$ ${currentPlan.trialPrice}`}
                  </span>
                  <ArrowRight className="w-5 h-5" />
                </Button>

                <p className="text-center text-[11px] text-[hsl(var(--ck-text-muted))]">
                  {payMethod === "card"
                    ? pixEnabled
                      ? "Cobrança única do ciclo • renovação automática • cancele quando quiser"
                      : "7 dias completos • Sem cobrança se cancelar antes do 8º dia"
                    : pixEnabled
                      ? "Autorize 1x no app do banco • renovação automática • cancele quando quiser"
                      : `1ª semana por R$ ${currentPlan.trialPrice} • autorize 1x no app do banco • depois R$ ${currentPrice}/mês`}
                </p>
              </div>

              {isV6 ? <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 pt-1 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" />Pagamento seguro</span><span className="inline-flex items-center gap-1.5"><Shield className="h-3.5 w-3.5" />Gerencie pelo App</span><Link to="/termos" className="underline underline-offset-4">Termos</Link><Link to="/privacidade" className="underline underline-offset-4">Privacidade</Link></div> : <TrustRow className="pt-1" />}

            </form>

              {/* Objeções no ponto de decisão (também preenche o vazio do desktop) */}
              {isV6 ? <V6CheckoutContent /> : <><CheckoutTestimonials className="mt-8" /><CheckoutObjections className="mt-8" /></>}
              </div>

              <div className="hidden lg:block">
                {isV6 ? <V6CheckoutSummary
                  planName={currentPlan.name}
                  cycleLabel={billingPeriod === "yearly" ? `R$ ${currentMonthlyEquivalent}/mês · anual à vista` : "Primeiros 7 dias · plano mensal"}
                  todayAmount={todayAmount}
                  nextChargeLabel={nextChargeLabel}
                  benefits={[`${currentPlan.sessions} encontros guiados por mês (45 min)`, PLAN_RHYTHM[selectedPlan].rhythm, "Conversas por texto e áudio, 24h", "Orações e meditações guiadas", "Memória e resumos do seu percurso"]}
                /> : <OrderSummary
                  planName={currentPlan.name}
                  cycleLabel={`${periodFullMap[billingPeriod]} · R$ ${currentPrice}/${periodLabel}`}
                  todayAmount={todayAmount}
                  nextChargeLabel={nextChargeLabel}
                  benefits={summaryBenefits}
                />}
              </div>
            </div>

              </>
            )}
          </div>
        </div>

        {/* CTA fixo no mobile quando o botão principal sai da tela */}
        {!embeddedClientSecret && !asaasCardOpen && (
          <StickyMobileCta
            anchorId="checkout-primary-cta"
            todayLabel={`R$ ${todayAmount}`}
            ctaLabel={
               payMethod === "pix" ? "Pagar com PIX" : `Começar por R$ ${todayAmount}`
            }
            onClick={() => {
              // Antes esse clique com formulário vazio virava "form_invalid" e
              // poluía a métrica de validação. Agora é um evento próprio e o
              // usuário é levado direto pro primeiro campo em branco.
              const emptyFields = [
                phoneDigits.length < 11 ? "phone" : null,
                !name.trim() ? "name" : null,
                !email.trim() ? "email" : null,
              ].filter(Boolean) as string[];
              if (emptyFields.length === 3) {
                logFunnel("cta_empty_form", {
                  plan: selectedPlan,
                  billing: billingPeriod,
                  paymentMethod: payMethod,
                  detail: emptyFields.join(","),
                });
                requestAnimationFrame(() => {
                  const el = document.getElementById("phone");
                  el?.scrollIntoView({ behavior: "smooth", block: "center" });
                  el?.focus({ preventScroll: true });
                });
                return;
              }
              document
                .getElementById("checkout-primary-cta")
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          />
        )}

        {/* Exit-intent popup */}
        {showExitPopup && (
          <div
            className={`fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm px-4 ${isV6 ? "ck-v6-exit-overlay" : "bg-black/70"}`}
            onClick={() => setShowExitPopup(false)}
          >
            <div
              className={`${isV6 ? "ck-v6-exit" : "bg-[hsl(220_35%_12%)] border-white/10"} rounded-2xl p-8 max-w-md w-full shadow-2xl border text-center space-y-5 animate-in fade-in zoom-in-95 duration-300`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-center">
                <Gift className="w-10 h-10 text-[hsl(140_24%_36%)]" />
              </div>
              <h2 className="font-display text-xl font-semibold text-white">Espera!</h2>
              <p className="text-white/70 text-sm leading-relaxed">
                {isV6 && billingPeriod === "yearly" ? "Seu plano anual está selecionado: " : "Sua oferta de trial ainda está ativa: "}
                <span className="font-semibold text-[hsl(140_24%_36%)]">
                  {isV6 && billingPeriod === "yearly" ? `R$ ${currentMonthlyEquivalent}/mês · R$ ${currentPrice} à vista ao ano` : `7 dias por apenas R$ ${currentPlan.trialPrice}`}
                </span>{" "}
                (plano {currentPlan.name})
              </p>
              <ul className="space-y-2 text-sm text-white/70 text-left mx-auto max-w-xs">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-[hsl(140_24%_36%)] flex-shrink-0" />
                  Garantia de satisfação
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-[hsl(140_24%_36%)] flex-shrink-0" />
                  Cancele quando quiser
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-[hsl(140_24%_36%)] flex-shrink-0" />
                  +5.000 pessoas já começaram
                </li>
              </ul>
              <Button
                variant="sage"
                size="lg"
                className={`w-full rounded-full ${isV6 ? "ck-v6-pay-button" : ""}`}
                onClick={() => {
                  setShowExitPopup(false);
                  trackExitIntent("convert");
                  document.getElementById("checkout-form")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                {isV6 && billingPeriod === "yearly" ? `Continuar por R$ ${currentPrice}` : `Quero experimentar por R$ ${currentPlan.trialPrice}`}
              </Button>
            </div>
          </div>
        )}

        {/* Modal PIX: form de CPF → QR code + copia-e-cola */}
        <Dialog open={pixOpen} onOpenChange={(open) => {
          setPixOpen(open);
          if (!open) {
            // Fechou com QR na tela e sem pagamento confirmado: é abandono de
            // PIX, não erro técnico. É esse número que explica o buraco entre
            // "gerou QR" e "pagou".
            if (pixStage === "qr" && pixData && authState !== "active") {
              logFunnel("pix_abandoned", {
                plan: selectedPlan,
                billing: billingPeriod,
                paymentMethod: pixMode === "subscription" ? "pix_auto" : "pix",
                detail: pixCopiedRef.current ? "copiou_codigo" : "sem_copia",
              });
            }
            pixCopiedRef.current = false;
            // ao fechar, reseta pra começar limpo na próxima abertura
            setTimeout(() => {
              setPixStage("form");
              setPixData(null);
              setCpfError(undefined);
            }, 200);
          }
        }}>
          <DialogContent className={`ck-calm-dialog ${isV6 ? "theme-v6 ck-v6-dialog" : embedded ? "ck-quiz-dialog" : "ck-v5-dialog"} border-white/10 text-white max-w-md max-h-[90vh] overflow-y-auto`}>
            {pixStage === "form" ? (
              <>
                <DialogHeader>
                  <DialogTitle className="font-display text-xl text-white">
                    Pagar com PIX
                  </DialogTitle>
                  <DialogDescription className="text-white/65">
                    Plano <span className="text-white font-medium">{currentPlan.name}</span> · {periodShortMap[billingPeriod]} —{" "}
                    {pixMode === "subscription" && billingPeriod === "monthly" ? (
                      <>
                        <span className="text-[hsl(var(--ck-accent))] font-semibold">
                          1ª semana R$ {currentPlan.trialPrice}
                        </span>{" "}
                        <span className="block text-xs mt-1 text-white/60">
                          Depois R$ {currentPrice}/mês, com autorização única no app do banco.
                          Cancele quando quiser.
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-[hsl(var(--ck-accent))] font-semibold">R$ {currentPrice}</span> à vista
                      </>
                    )}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 pt-2">
                  <div>
                    <Label htmlFor="cpf" className="text-[14px] font-semibold text-[hsl(var(--ck-text-soft))]">CPF</Label>
                    <Input
                      id="cpf"
                      type="text"
                      value={cpf}
                      onChange={(e) => {
                        setCpf(formatCpf(e.target.value));
                        if (cpfError) setCpfError(undefined);
                      }}
                      placeholder="000.000.000-00"
                      className={`mt-1.5 h-12 text-base sm:text-sm sm:h-11 bg-white/5 text-white placeholder:text-white/40 border-white/15 focus-visible:ring-0 focus-visible:ring-offset-0 ${
                        cpfError ? "border-red-400/70 focus-visible:ring-red-400/60" : ""
                      }`}
                      aria-invalid={!!cpfError}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={14}
                    />
                    {cpfError ? (
                      <p className="text-[11px] text-red-300 mt-1">{cpfError}</p>
                    ) : (
                      <p className="text-[11px] text-white/55 mt-1">
                        Obrigatório pra emissão da cobrança PIX no banco.
                      </p>
                    )}
                  </div>

                  <Button
                    variant="sage"
                    size="lg"
                    className={`w-full rounded-full ${isV6 ? "ck-v6-pay-button" : ""}`}
                    onClick={handleGeneratePix}
                    disabled={pixLoading}
                  >
                    {pixLoading
                      ? "Gerando PIX..."
                      : pixMode === "subscription" && billingPeriod === "monthly"
                        ? `Gerar PIX — R$ ${currentPlan.trialPrice}`
                        : `Gerar PIX — R$ ${currentPrice}`}
                  </Button>

                  <p className="text-[11px] text-white/55 text-center">
                    Liberação automática assim que o pagamento for confirmado.
                  </p>
                </div>
              </>
            ) : pixData ? (
              <>
                <DialogHeader>
                  <DialogTitle className="font-display text-xl text-white">
                    {pixData.authorizationOnly
                      ? "Autorize e comece agora"
                      : "Escaneie ou copie o código"}
                  </DialogTitle>
                  <DialogDescription className="text-white/65">
                    <span className="text-[hsl(var(--ck-accent))] font-semibold">
                      {pixData.authorizationOnly
                        ? "7 dias grátis"
                        : `R$ ${pixData.amount.toFixed(2).replace(".", ",")}`}
                    </span>
                    {" "}· {currentPlan.name} {periodShortMap[billingPeriod]}
                    {pixData.authorizationOnly && pixData.recurringAmount ? (
                      <span className="block text-xs mt-1 text-white/60">
                        Nada é cobrado hoje. Você autoriza o débito automático de R${" "}
                        {pixData.recurringAmount.toFixed(2).replace(".", ",")}/mês, que só
                        começa depois dos 7 dias — cancele quando quiser no app do banco.
                      </span>
                    ) : pixData.trial && pixData.recurringAmount ? (
                      <span className="block text-xs mt-1 text-white/60">
                        1ª semana. Depois R${" "}
                        {pixData.recurringAmount.toFixed(2).replace(".", ",")}/mês no débito
                        automático
                        {pixData.firstRecurringChargeDate
                          ? `, a partir de ${new Date(`${pixData.firstRecurringChargeDate}T12:00:00`).toLocaleDateString("pt-BR")}`
                          : ""}
                        {" "}— cancele quando quiser no app do banco.
                      </span>
                    ) : null}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-3 sm:space-y-4 pt-2">
                  <div className="bg-white rounded-xl p-3 sm:p-4 flex justify-center">
                    <img
                      // Asaas devolve base64 puro; o Inter devolve data URI de SVG já pronto.
                      src={pixData.qrImage.startsWith("data:")
                        ? pixData.qrImage
                        : `data:image/png;base64,${pixData.qrImage}`}
                      alt="QR Code PIX"
                      className="w-44 h-44 sm:w-56 sm:h-56"
                    />
                  </div>

                  {pixMode === "subscription" && pixData.trial && pixData.recurringAmount ? (
                    <div className="rounded-xl border border-[hsl(140_30%_60%)]/40 bg-[hsl(140_30%_45%)]/15 p-3 text-xs text-white space-y-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-white/80">Hoje <span className="text-white/50">(único débito agora)</span></span>
                        <strong className="text-sm">R$ {pixData.amount.toFixed(2).replace(".", ",")}</strong>
                      </div>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-white/80">Daqui a 7 dias <span className="text-white/50">(se continuar)</span></span>
                        <strong className="text-sm">R$ {pixData.recurringAmount.toFixed(2).replace(".", ",")}/mês</strong>
                      </div>
                      <p className="border-t border-white/10 pt-2 text-white/80">
                        Cancelou na primeira semana? <strong className="text-white">Nada a mais é cobrado</strong> — nem o mensal, nem qualquer outro valor.
                      </p>
                    </div>
                  ) : null}

                  <div>
                    <Label className="text-[14px] font-semibold text-[hsl(var(--ck-text-soft))]">Código copia-e-cola</Label>
                    <div className="mt-1.5 flex gap-2">
                      <Input
                        readOnly
                        value={pixData.copyPaste}
                        className="mt-0 h-12 sm:h-11 text-xs font-mono bg-white/5 text-white placeholder:text-white/40 border-white/15 focus-visible:ring-0 focus-visible:ring-offset-0 truncate"
                        onFocus={(e) => e.currentTarget.select()}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={handleCopyPix}
                        className="bg-transparent border-white/25 text-white hover:bg-white/10 hover:text-white shrink-0"
                        title="Copiar código"
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                    {/* Ação principal logo abaixo do código: no mobile o botão
                        ficava no fim do modal e quase ninguém copiava. */}
                    <Button
                      variant="sage"
                      size="lg"
                      className={`w-full rounded-full mt-2.5 ${isV6 ? "ck-v6-pay-button" : ""}`}
                      onClick={handleCopyPix}
                    >
                      <Copy className="w-4 h-4 mr-2" />
                      Copiar código PIX
                    </Button>
                  </div>

                  <div className="bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white/70 space-y-1.5">
                    <p>1. Abra o app do seu banco e escolha pagar com PIX.</p>
                    <p>2. Escaneie o QR Code ou cole o código copia-e-cola.</p>
                    {pixMode === "subscription" ? (
                      <>
                        <p className="text-white">
                          3. <strong>Marque a autorização de cobrança automática</strong> na tela de
                          confirmação do banco.
                        </p>
                         <p>4. Confirme o pagamento — o app Olá Aura abre assim que a liberação for reconhecida.</p>
                      </>
                    ) : (
                       <p>3. Confirme o pagamento — o app Olá Aura abre assim que a liberação for reconhecida.</p>
                    )}
                  </div>

                  {pixMode === "subscription" && (
                    <div className="bg-white/5 border border-white/10 rounded-xl p-3 text-xs space-y-2">
                      <p className="font-semibold text-white">
                        É normal o banco mostrar o valor mensal
                      </p>
                      <p className="text-white/80">
                        O app do banco pede <strong>duas confirmações</strong> no mesmo código: o pagamento
                        de hoje e a autorização do <strong>Pix Automático</strong>. Siga até o fim — sem a
                        segunda, a assinatura não é ativada.
                      </p>
                      <p className="text-white/60">
                        Você cancela a autorização quando quiser, no app Olá Aura ou no próprio banco.
                      </p>
                    </div>
                  )}

                  {authState === "pending" && (
                    <div className="flex items-center justify-center gap-2 text-xs text-white/70">
                      <span className="w-2 h-2 rounded-full bg-[hsl(35_70%_60%)] animate-pulse" />
                      Aguardando a autorização no app do banco...
                    </div>
                  )}

                  {authState === "active" && (
                    <div className="bg-[hsl(140_30%_45%)]/20 border border-[hsl(140_30%_60%)]/40 rounded-xl p-3 text-xs text-white">
                      ✅ Cobrança automática autorizada. Estamos confirmando o pagamento para abrir o app Olá Aura.
                    </div>
                  )}

                  {pixAccessReady && (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-[hsl(140_30%_60%)]/40 bg-[hsl(140_30%_45%)]/20 p-3 text-xs text-white">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Pagamento confirmado. Abrindo o app Olá Aura…
                    </div>
                  )}

                  {authState === "expired" && (
                    <div className="bg-destructive/20 border border-destructive/40 rounded-xl p-3 text-xs text-white space-y-2">
                      <p>
                        O código expirou antes da autorização ser concluída. Gere um novo PIX e
                        lembre-se de marcar a autorização de cobrança automática.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="bg-transparent border-white/25 text-white hover:bg-white/10 hover:text-white"
                        onClick={() => {
                          setPixData(null);
                          setAuthState(null);
                          setPixStage("form");
                        }}
                      >
                        Gerar novo PIX
                      </Button>
                    </div>
                  )}

                  {pixData.invoiceUrl && (
                    <a
                      href={pixData.invoiceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-center text-xs text-white/60 hover:text-white underline"
                    >
                      Ver fatura em nova aba
                    </a>
                  )}
                </div>
              </>
            ) : null}
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
};

export default CheckoutV2;
