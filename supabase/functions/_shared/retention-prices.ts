export function offerValueCents(tier: string, fullCents: number): number {
  if (tier === "discount_30") return Math.round(fullCents * 0.7);
  if (tier === "lite") return 1990;
  if (tier === "base") return 990;
  return fullCents;
}

export function retentionBillingCycle(tier: string | null, currentCycle: string): string {
  return tier === "lite" || tier === "base" ? "monthly" : currentCycle;
}
// Ofertas antigas mantêm a duração registrada; novas ofertas de winback são permanentes.
export function reactivationDiscountDuration(offer?: { metadata?: Record<string, unknown> } | null) {
  return offer?.metadata?.discount_duration === "permanent" ? "permanent" : "temporary";
}
export function reactivationCoupon(offer?: { metadata?: Record<string, unknown> } | null) {
  return reactivationDiscountDuration(offer) === "permanent"
    ? { percent_off: 30, duration: "forever" as const, name: "Reativação 30% de desconto permanente" }
    : { percent_off: 30, duration: "repeating" as const, duration_in_months: 3, name: "Reativação 30% off - 3 meses" };
}
