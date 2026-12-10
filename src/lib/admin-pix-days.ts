export type PixDayRow = { dia: string; venceram: number; pagos: number; aguardando: number; semTentativa: number; negados: number; valorPago: number };
export const emptyPixDay = (dia: string): PixDayRow => ({ dia, venceram: 0, pagos: 0, aguardando: 0, semTentativa: 0, negados: 0, valorPago: 0 });
export type PixSubscription = { subscription_id: string | null; customer_name: string | null; plan: string | null; value_cents: number | null; status: string | null; next_charge_date: string | null; entry_paid_at: string | null; replaced_by_subscription_id: string | null };
export type PixCharge = { id: string; subscription_id: string | null; kind: string | null; status: string | null; due_date: string | null; paid_at: string | null; value_cents: number | null };
export const pixBrtDay = (date: Date | string = new Date()) => new Date(new Date(date).getTime() - 3 * 3600000).toISOString().slice(0, 10);
export const pixWindowStart = (today: string) => new Date(Date.parse(`${today}T12:00:00Z`) - 14 * 86400000).toISOString().slice(0, 10);
export function classifyPixDays(subscriptions: PixSubscription[], inputCharges: PixCharge[], today: string) {
  const from = pixWindowStart(today);
  const charges = [...new Map(inputCharges.map(c => [c.id, c])).values()];
  const base = new Map(subscriptions.filter(s => s.subscription_id && (s.entry_paid_at || charges.some(c => c.subscription_id === s.subscription_id && c.kind === 'entry' && c.paid_at))).map(s => [s.subscription_id!, s]));
  const cycles = new Map<string, { dia: string; sub: PixSubscription; key: string; valor: number }>();
  for (const c of charges) {
    const sub = base.get(c.subscription_id ?? '');
    if (!sub || !c.kind || c.kind === 'entry' || !c.paid_at || !c.due_date || c.due_date < from || c.due_date > today || pixBrtDay(c.paid_at) < c.due_date) continue;
    const id = `${c.subscription_id}|${c.due_date}`;
    const prior = cycles.get(id);
    const nextDay = new Date(Date.parse(`${c.due_date}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
    cycles.set(id, { dia: c.due_date, sub, key: prior?.key === 'pago' ? 'pago' : pixBrtDay(c.paid_at) === nextDay ? 'pago_janela' : 'pago', valor: (prior?.valor ?? 0) + Number(c.value_cents ?? 0) });
  }
  for (const sub of base.values()) {
    const dia = sub.next_charge_date;
    if (!dia || dia < from || dia > today || sub.replaced_by_subscription_id || cycles.has(`${sub.subscription_id}|${dia}`)) continue;
    const pending = charges.some(c => c.subscription_id === sub.subscription_id && c.kind && c.kind !== 'entry' && (!c.due_date || c.due_date >= dia) && ['RETRY_REQUESTED', 'COBR_CREATED', 'ACTIVE', 'CREATED', 'PENDING'].includes((c.status ?? '').toUpperCase()));
    const key = ['REJEITADA', 'CANCELADA', 'ABANDONADA'].includes((sub.status ?? '').toUpperCase()) ? 'negado' : pending ? 'aguardando' : 'sem_tentativa';
    cycles.set(`${sub.subscription_id}|${dia}`, { dia, sub, key, valor: 0 });
  }
  const days = new Map<string, PixDayRow>();
  const labels: Record<string, string> = { pago: 'Pago', pago_janela: 'Pago na janela seguinte', negado: 'Autorização negada', aguardando: 'Aguardando veredito', sem_tentativa: 'Sem cobrança' };
  for (const cycle of cycles.values()) {
    const row = days.get(cycle.dia) ?? emptyPixDay(cycle.dia);
    row.venceram++;
    if (cycle.key.startsWith('pago')) { row.pagos++; row.valorPago += cycle.valor; }
    else if (cycle.key === 'negado') row.negados++;
    else if (cycle.key === 'aguardando') row.aguardando++;
    else row.semTentativa++;
    days.set(row.dia, row);
  }
  return { days: [...days.values()].sort((a, b) => b.dia.localeCompare(a.dia)), people: [...cycles.values()].filter(c => c.dia === today).map(c => ({ nome: c.sub.customer_name || '—', plano: c.sub.plan || '—', valor: c.key.startsWith('pago') ? c.valor : Number(c.sub.value_cents ?? 0), situacao: labels[c.key] })).sort((a, b) => a.situacao.localeCompare(b.situacao)) };
}
export function pixDayPresentation(days: PixDayRow[], today: string) {
  const series = Array.from({ length: 15 }, (_, i) => {
    const dia = new Date(Date.parse(`${today}T12:00:00Z`) - (14 - i) * 86400000).toISOString().slice(0, 10);
    return days.find(d => d.dia === dia) ?? emptyPixDay(dia);
  });
  return { current: days.find(d => d.dia === today) ?? emptyPixDay(today), series, trend: series.slice(-14) };
}