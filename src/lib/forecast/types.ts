/** Contrato agregado da versão 1; nenhuma identidade de cliente atravessa o adaptador. */
export type Provider = 'pix' | 'card';
export interface Transition { stage: number; rate: number | null; low: number | null; high: number | null; numerator: number; denominator: number }
export interface BaseGroup { life: number; plan: string; provider: Provider; people: number; monthly_cents: number; authorization_class?: 'normal' | 'no_authorization' }
export interface ForecastBaseline {
  version: number; calculated_at: string; timezone: string;
  periods: { cost_from: string; cost_to: string; acquisition_from: string; acquisition_to: string; product_cutoff: string };
  sources: Record<string, Record<string, string | null>>;
  funnel: Array<{ month: string; humans: number; ad_visits: number; checkouts: number; pix_open: number; pix_paid: number; card_open: number; card_paid_confirmed: number; card_return_proxy: number }>;
  acquisition: { monthly_humans: number; ad_share: number | null; visit_checkout: number | null; checkout_entry_certified: number | null };
  entry_summary: { people: number; value_cents: number; average_cents: number | null };
  entries: Array<{ plan: string; provider: Provider; people: number; value_cents: number; cents: number }>;
  renewal: { transitions: Transition[]; cohort_people: number };
  current_base: BaseGroup[]; current_base_summary: { people: number; monthly_cents: number };
  admin_daily_reference: { paying_subscribers: number; day: string } | null;
  ticket: { average_cents: number | null; people: number; people_months: number };
  ai_per_paying_person_month: number | null;
  ai_costs: Array<{ cost_group: string; brl: number | null; calls: number; unpriced_calls: number }>;
  ad_spend: Array<{ month: string; amount_cents?: number; total_cents?: number; non_sales_cents: number }>;
  base_reconciliation?: { paid_before_exclusions: number; without_profile_excluded: number; excluded_pix_suspicious_coverage: number; excluded_card_without_profile: number; normal: number; no_authorization: number; rejected_without_replacement: number; canceled_without_replacement: number; card_without_live: number; multiple_live_contracts: number; due_coverage_ended?: number; paid_after_due: number; rule: string };
  reauthorization?: {rate: number; measured: boolean; n: number; rejected_recovered: number; rejected_only_rate: number | null; period_from: string | null; period_to: string | null; reason: string};
  warnings: string[];
}
export type Confidence = 'alta' | 'média' | 'baixa' | 'manual' | 'não informado';
export interface Premise<T> { value: T | null; source: string; period: string | null; n: number | null; confidence: Confidence; updatedAt: string | null; note?: string }
export interface MixItem { plan: string; provider: Provider; share: number; entryPrice: number }
export interface PaymentFee { percent: number; fixed: number }
export interface Assumptions {
  budget: Premise<number>; growth: Premise<number>; scale: Premise<number>; referenceBudget: Premise<number>; adVisitCost: Premise<number>;
  organicVisits: Premise<number>; visitCheckout: Premise<number>; checkoutEntry: Premise<number>; mix: Premise<MixItem[]>; ticket: Premise<number>;
  reauthorize: Premise<number>; r1: Premise<number>; r2: Premise<number>; r3: Premise<number>; tailLow: Premise<number>; tail: Premise<number>; tailHigh: Premise<number>;
  base: Premise<BaseGroup[]>; aiPaying: Premise<number>; aiNonConverted: Premise<number>; monthlyAllocation: Premise<number>;
  fees: Premise<Record<Provider, PaymentFee>>; taxes: Premise<number>; fixedCosts: Premise<number>;
}
export interface ForecastMonth {
  month: string; budget: number | null; adVisitCost: number | null; adVisits: number | null; organicVisits: number | null; visits: number | null;
  checkouts: number | null; entries: number | null; newPaying: number | null; active: number | null; peopleMonths: number | null;
  entryRevenue: number | null; recurringRevenue: number | null; revenue: number | null; cashEquivalent: number | null;
  costs: { ads: number | null; aiPaying: number | null; aiNonConverted: number | null; allocation: number | null; fees: number | null; taxes: number | null; fixed: number | null };
  knownCosts: number; totalCosts: number | null; result: number | null; partialResult: number | null; accumulated: number | null; incomplete: string[];
}
export interface Projection { months: ForecastMonth[]; low: ForecastMonth[]; high: ForecastMonth[]; warnings: string[]; baselineAt: string; sourceUpdates: ForecastBaseline['sources'] }
