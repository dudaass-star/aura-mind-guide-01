export const ANNUAL_DAY = 86_400_000;
export type AnnualTrigger = 'session' | 'practice' | 'journey' | 'calendar';
export type AnnualContext = {
  status: string; plan: string; tier?: string | null; billing_cycle: string;
  gateway?: string | null; coverage_until?: string | null; contract_active: boolean;
  first_full_paid_at?: string | null; full_paid_count: number; cycle_key?: string | null;
  last_activity_at?: string | null; activity_in_cycle: boolean; session_in_cycle?: boolean; retention_recent: boolean;
  payment_problem?: boolean; hot_kind?: AnnualTrigger | null; hot_at?: string | null;
  active_session: boolean; dnd_until?: string | null;
};
const time = (value?: string | null) => value ? Date.parse(value) : NaN;

export function annualEligible(c: AnnualContext | null, now = Date.now()): boolean {
  if (!c || c.status !== 'active' || c.billing_cycle !== 'monthly' || c.tier || !c.contract_active || c.retention_recent || c.payment_problem) return false;
  if (!['essencial', 'direcao', 'transformacao'].includes(c.plan) || !c.cycle_key || !(time(c.coverage_until) > now)) return false;
  return c.full_paid_count >= 1 && (c.full_paid_count >= 2 || now - time(c.first_full_paid_at) >= 30 * ANNUAL_DAY);
}

export function annualInUse(c: AnnualContext, now = Date.now()): boolean {
  return time(c.last_activity_at) <= now && now - time(c.last_activity_at) <= 12 * ANNUAL_DAY;
}

export function annualTrigger(c: AnnualContext, now = Date.now()): AnnualTrigger | null {
  const hotAge = now - time(c.hot_at);
  if (c.hot_kind && hotAge >= 0 && hotAge <= 3_600_000) return c.hot_kind;
  if (!annualInUse(c, now) || !c.activity_in_cycle) return null;
  const age = Math.floor((now - time(c.first_full_paid_at)) / ANNUAL_DAY);
  const brt = new Date(now - 3 * 3_600_000);
  // Marcos de uso e datas neutras; nunca proximidade de vencimento ou campanhas de saúde.
  if ([30, 60, 90, 180, 365, 730].some(mark => age >= mark && age < mark + 7) || (brt.getUTCMonth() === 0 && brt.getUTCDate() <= 7)) return 'calendar';
  return null;
}

export function annualPushAllowed(c: AnnualContext, now = Date.now()): boolean {
  const hour = new Date(now - 3 * 3_600_000).getUTCHours();
  return annualEligible(c, now) && annualInUse(c, now) && !c.active_session && !(time(c.dnd_until) > now) && hour >= 8 && hour < 22;
}

export function annualCadenceAllowed(lastPush: string | null, lastCycle: string | null, cycle: string, suppressedUntil: string | null, now = Date.now()) {
  return !(time(suppressedUntil) > now) && !(now - time(lastPush) < 21 * ANNUAL_DAY) && lastCycle !== cycle;
}

export function annualDismissDays(previousCount: number) { return previousCount >= 1 ? 90 : 21; }