import { Button } from '@/components/ui/button';
import { annualPlanSavings, fmtBRL, PLAN_MONTHLY_EQUIVALENT, type PlanId } from '@/lib/plan-pricing';

export type AnnualOffer = { id: string; plan: PlanId; expires_at: string };
export function AnnualUpgradeBanner({ plan, onOpen, onDismiss, dismissing = false }: { plan: PlanId; onOpen: () => void; onDismiss?: () => void; dismissing?: boolean }) {
  const savings = annualPlanSavings(plan);
  return <section aria-label="Plano Anual" className="portal-annual-offer rounded-2xl border p-4">
    <h2 className="font-display text-base font-semibold">Plano Anual com {savings.percent}% de desconto</h2>
    <p className="mt-1 text-sm">Seu ano com a Aura por <strong>{fmtBRL(PLAN_MONTHLY_EQUIVALENT[plan].yearly)}/mês</strong>.</p>
    <p className="mt-1 text-xs">{fmtBRL(savings.total)} à vista por ano. Economia de {fmtBRL(savings.savings)}.</p>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button type="button" className="rounded-full" onClick={onOpen}>Ver plano anual</Button>
      {onDismiss && <Button type="button" variant="ghost" className="rounded-full" disabled={dismissing} onClick={onDismiss}>Dispensar</Button>}
    </div>
  </section>;
}