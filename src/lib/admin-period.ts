export interface AdminDateRange { from: string; to: string }
export type AdminPreset = '7' | '30' | '90' | 'month' | 'previous-current' | 'custom';
const DAY = 86_400_000;
export const adminBrtDay = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
export const validAdminDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export const shiftAdminDay = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
export function validAdminRange(range: AdminDateRange) { return validAdminDay(range.from) && validAdminDay(range.to) && range.from <= range.to && (Date.parse(range.to) - Date.parse(range.from)) / DAY <= 365; }
export function adminPeriod(preset: Exclude<AdminPreset, 'custom'>, now = new Date()): AdminDateRange {
  const today = adminBrtDay(now);
  if (preset === 'month' || preset === 'previous-current') {
    const first = `${today.slice(0, 7)}-01`;
    const month = new Date(`${first}T12:00:00Z`);
    month.setUTCMonth(month.getUTCMonth() + 1); month.setUTCDate(0);
    const from = preset === 'month' ? first : `${shiftAdminDay(first, -1).slice(0, 7)}-01`;
    return { from, to: month.toISOString().slice(0, 10) };
  }
  return { from: shiftAdminDay(today, 1 - Number(preset)), to: today };
}
export function adminPeriodBounds(range: AdminDateRange) { return { start: `${range.from}T00:00:00-03:00`, end: `${shiftAdminDay(range.to, 1)}T00:00:00-03:00` }; }
export function adminPeriodFromUrl(params: URLSearchParams, now = new Date()) {
  const from = params.get('from'), to = params.get('to');
  const range = { from: from || '', to: to || '' };
  const invalid = Boolean((from || to) && !validAdminRange(range));
  const preset = params.get('period');
  return { range: validAdminRange(range) ? range : adminPeriod('30', now), invalid, preset: (['7', '30', '90', 'month', 'previous-current', 'custom'].includes(preset || '') ? preset : from && to ? 'custom' : '30') as AdminPreset };
}
export function adminPeriodUrl(params: URLSearchParams, range: AdminDateRange, preset: AdminPreset) { const next = new URLSearchParams(params); next.set('from', range.from); next.set('to', range.to); next.set('period', preset); return next; }
export const adminWeekStart = (day: string) => { const weekday = new Date(`${day}T12:00:00Z`).getUTCDay(); return shiftAdminDay(day, -((weekday + 6) % 7)); };
export const attendanceRate = (completed: number, missed: number) => completed + missed > 0 ? completed / (completed + missed) * 100 : null;
export function weeklyAdminSessions(days: { date: string; completed: number; missed: number }[], range: AdminDateRange, today = adminBrtDay()) {
  const groups = new Map<string, { week: string; completed: number; missed: number }>();
  for (let week = adminWeekStart(range.from); week <= range.to; week = shiftAdminDay(week, 7)) groups.set(week, { week, completed: 0, missed: 0 });
  for (const day of days) { if (day.date < range.from || day.date > range.to || day.date > today) continue; const group = groups.get(adminWeekStart(day.date)); if (group) { group.completed += day.completed; group.missed += day.missed; } }
  return [...groups.values()].map(g => ({ ...g, attendance: attendanceRate(g.completed, g.missed), status: g.week === adminWeekStart(today) ? 'em andamento' : g.week > today ? 'ainda não começou' : g.week < range.from || shiftAdminDay(g.week, 6) > range.to ? 'parcial no período' : 'fechada' }));
}
export const formatAdminDate = (value: string) => new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
