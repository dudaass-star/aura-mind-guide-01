export interface Profile {
  id: string; user_id: string | null; status: string; created_at: string;
  updated_at: string; trial_started_at: string | null; last_message_date: string | null;
  last_user_message_at: string | null; taster_paid_at: string | null; email: string | null;
  asaas_customer_id: string | null;
}
export type Group = 'ghost_trials' | 'expired_trials';
export function cutoff12Months(now: Date): Date {
  // BRT não tem horário de verão; preservar a hora civil e ajustar 29/fevereiro.
  const brt = new Date(now.getTime() - 3 * 3600000);
  const year = brt.getUTCFullYear() - 1;
  const month = brt.getUTCMonth();
  const day = Math.min(brt.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return new Date(Date.UTC(year, month, day, brt.getUTCHours(), brt.getUTCMinutes(), brt.getUTCSeconds(), brt.getUTCMilliseconds()) + 3 * 3600000);
}
export function eligibility(p: Profile, inbound: string | null, now: Date): Group | null {
  if (p.status !== 'trial' || !p.user_id || p.taster_paid_at) return null;
  const dates = [p.created_at, p.trial_started_at || p.created_at, inbound, p.last_user_message_at,
    p.last_message_date ? `${p.last_message_date}T00:00:00-03:00` : null].filter(Boolean) as string[];
  const times = dates.map(d => Date.parse(d));
  if (!p.created_at || times.some(t => !Number.isFinite(t))) return null;
  if (Math.max(...times) >= cutoff12Months(now).getTime()) return null;
  return inbound || p.last_user_message_at ? 'expired_trials' : 'ghost_trials';
}
export async function allPages<T>(read: (from: number, to: number) => Promise<T[]>, size = 500): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const page = await read(from, from + size - 1);
    rows.push(...page);
    if (page.length < size) return rows;
  }
}
