import { useState } from "react";
import type { Stripe as StripeJs } from "@stripe/stripe-js";
import {
  CheckoutElementsProvider,
  PaymentElement,
  useCheckoutElements,
} from "@stripe/react-stripe-js/checkout";
import { Lock, Loader2 } from "lucide-react";
import { logFunnel } from "@/lib/checkout-funnel";
import { Button } from "@/components/ui/button";
import figtreeFont from "@fontsource/figtree/files/figtree-latin-400-normal.woff2?url";

/**
 * Formulário de cartão compacto (Payment Element + Checkout Sessions ui_mode=elements).
 * Mostra só número/validade/CVC; o botão de pagar é o nosso, para caber na
 * primeira dobra do celular. A conclusão continua chegando pelo webhook
 * checkout.session.completed, igual ao formato anterior.
 */
interface Props {
  stripe: Promise<StripeJs | null>;
  clientSecret: string;
  amountLabel: string;
  renewalLabel: string;
  plan: string;
  billing: string;
  onReady: () => void;
  visualTheme?: "v6";
}

const appearance = {
  theme: "stripe" as const,
  variables: {
    colorPrimary: "#7f66b3",
    colorBackground: "#ffffff",
    colorText: "#2b2f36",
    colorDanger: "#c2473b",
    borderRadius: "12px",
    spacingUnit: "3px",
    fontSizeBase: "15px",
  },
};

function Inner({ amountLabel, renewalLabel, plan, billing, onReady, visualTheme }: Omit<Props, "stripe" | "clientSecret">) {
  const state = useCheckoutElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async () => {
    if (state.type !== "success") return;
    setBusy(true);
    setError(null);
    logFunnel("card_submit_clicked", { plan, billing, paymentMethod: "card" });
    const res = await state.checkout.confirm();
    if (res.type === "error") {
      setError(res.error.message || "Não foi possível concluir. Confira os dados do cartão.");
      logFunnel("card_confirm_error", { plan, billing, paymentMethod: "card", detail: res.error.message });
      setBusy(false);
    }
    // Sucesso: a Stripe redireciona para /obrigado.
  };

  return (
    <div className="space-y-3">
      <PaymentElement
        options={{ layout: "tabs", fields: { billingDetails: { address: "never" } }, terms: { card: "never" } } as any}
        onReady={onReady}
      />
      {error && <p className="text-xs text-red-300">{error}</p>}
      <Button
        type="button"
        onClick={pay}
        disabled={busy || state.type !== "success"}
        className={visualTheme === "v6" ? "ck-v6-pay-button w-full h-12 font-semibold text-base gap-2 disabled:opacity-60" : "w-full h-12 rounded-xl rounded-full bg-[hsl(var(--ck-cta))] hover:bg-[hsl(var(--ck-cta-hover))] text-[hsl(var(--ck-cta-fg))] font-semibold text-base flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"}
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
        {busy ? "Confirmando…" : `Pagar ${amountLabel}`}
      </Button>
      <p className="text-[11px] text-white/60 text-center leading-snug">{renewalLabel}</p>
    </div>
  );
}

export function StripeNativeCardForm({ stripe, clientSecret, ...rest }: Props) {
  const surface = document.querySelector(".ck-v6");
  const tokens = rest.visualTheme === "v6" && surface ? getComputedStyle(surface) : null;
  const themedAppearance = tokens ? {
    ...appearance,
    variables: {
      ...appearance.variables,
      colorPrimary: `hsl(${tokens.getPropertyValue("--ck-accent").trim()})`,
      colorBackground: `hsl(${tokens.getPropertyValue("--ck-card").trim()})`,
      colorText: `hsl(${tokens.getPropertyValue("--ck-text").trim()})`,
      colorDanger: `hsl(${tokens.getPropertyValue("--ck-error").trim()})`,
      fontFamily: "Figtree, Arial, sans-serif",
    },
  } : appearance;
  return (
    <CheckoutElementsProvider
      stripe={stripe}
      options={{ clientSecret, elementsOptions: { appearance: themedAppearance, ...(tokens ? { fonts: [{ family: "Figtree", src: `url(${new URL(figtreeFont, window.location.origin).href})`, weight: "400" }] } : {}) } } as any}
    >
      <Inner {...rest} />
    </CheckoutElementsProvider>
  );
}
