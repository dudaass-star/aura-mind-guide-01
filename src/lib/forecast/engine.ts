import type { Assumptions, ForecastBaseline, ForecastMonth, MixItem, Projection, Provider } from './types';
const DAY = 86_400_000;
const sum = (a: Array<number | null>): number | null => a.some(v => v === null) ? null : a.reduce<number>((s, v) => s + v!, 0);
const ratio = (v: number | null, label: string) => { if (v !== null && (!Number.isFinite(v) || v < 0 || v > 1)) throw new Error(`${label}: informe uma proporção entre 0 e 1.`); };
const positive = (v: number | null, label: string) => { if (v !== null && (!Number.isFinite(v) || v < 0)) throw new Error(`${label}: informe um número não negativo.`); };
function monthDay(month: string): number {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('Mês BRT inválido.');
  const [y, m] = month.split('-').map(Number);
  if (m < 1 || m > 12) throw new Error('Mês BRT inválido.');
  return Date.UTC(y, m - 1, 1) / DAY;
}
function addMonths(day: number, count: number): number {
  const d = new Date(day * DAY), y = d.getUTCFullYear(), m = d.getUTCMonth() + count;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(last, d.getUTCDate())) / DAY;
}
export function normalizeMix(items: MixItem[]): MixItem[] {
  for (const i of items) { positive(i.share, 'Mistura'); positive(i.entryPrice, 'Entrada'); if (!['pix', 'card'].includes(i.provider)) throw new Error('Meio inválido.'); }
  const total = items.reduce((s, i) => s + i.share, 0);
  if (!(total > 0)) throw new Error('Informe ao menos um plano na mistura.');
  return items.map(i => ({ ...i, share: i.share / total }));
}
/** Calendário civil BRT representado em dias UTC: não depende do fuso do dispositivo. */
export function projectForecast(b: ForecastBaseline, a: Assumptions, startMonth?: string): Projection {
  const start = monthDay(startMonth ?? new Date(Date.parse(b.calculated_at) - 3 * 3600000).toISOString().slice(0, 7));
  for (const key of ['budget','referenceBudget','adVisitCost','organicVisits','ticket','aiPaying','aiNonConverted','monthlyAllocation','fixedCosts','scale'] as const) positive(a[key].value, key);
  for (const key of ['reauthorize','r1','r2','r3','tailLow','tail','tailHigh','visitCheckout','checkoutEntry','taxes'] as const) ratio(a[key].value, key);
  if (a.growth.value !== null && (!Number.isFinite(a.growth.value) || a.growth.value < -1)) throw new Error('Crescimento deve ser maior ou igual a −100%.');
  if (a.tailLow.value !== null && a.tailHigh.value !== null && a.tailLow.value > a.tailHigh.value) throw new Error('Faixa da cauda invertida.');
  if (a.tail.value !== null && ((a.tailLow.value !== null && a.tail.value < a.tailLow.value) || (a.tailHigh.value !== null && a.tail.value > a.tailHigh.value))) throw new Error('Cauda central fora da faixa.');
  if (a.fees.value) for (const fee of Object.values(a.fees.value)) { ratio(fee.percent, 'Taxa'); positive(fee.fixed, 'Taxa fixa'); }
  if (a.base.value) for (const g of a.base.value) {
    positive(g.people, 'Base'); positive(g.monthly_cents, 'Receita da base');
    if (!Number.isInteger(g.life) || g.life < 1 || !['pix','card'].includes(g.provider)) throw new Error('Idade ou meio da base inválido.');
  }
  const mix = a.mix.value === null ? null : normalizeMix(a.mix.value);
  const bounds = Array.from({ length: 13 }, (_, i) => addMonths(start, i));
  const end = bounds[12];
  // Datas são compartilhadas entre planos e faixas; nenhuma consulta ou cache de indicadores.
  const calendars = new Map<number, number[]>();
  const calendar = (anchor: number) => {
    let dates = calendars.get(anchor);
    if (!dates) { dates = Array.from({ length: 14 }, (_, i) => addMonths(anchor, i)); calendars.set(anchor, dates); }
    return dates;
  };
  const run = (tail: number | null): ForecastMonth[] => {
    const missing = new Set<string>();
    for (const k of ['budget','growth','scale','organicVisits','visitCheckout','checkoutEntry','mix','ticket','r1','r2','r3','base'] as const) if (a[k].value === null) missing.add(k);
    if (tail === null) missing.add('cauda');
    if (a.base.value?.some(g => g.authorization_class === 'no_authorization') && a.reauthorize.value === null) missing.add('volta a autorizar');
    const rows: ForecastMonth[] = bounds.slice(0, 12).map((day, m) => {
      const budget = a.budget.value === null || a.growth.value === null ? null : a.budget.value * (1 + a.growth.value) ** m;
      const ref = a.referenceBudget.value ?? a.budget.value;
      const cpv = budget === null ? null : budget === 0 ? a.adVisitCost.value : a.adVisitCost.value === null || a.adVisitCost.value <= 0 || !ref || a.scale.value === null ? null : a.adVisitCost.value * (budget / ref) ** Math.log2(1 + a.scale.value);
      if (budget > 0 && cpv === null) missing.add('informe o custo por visita de anúncio');
      const ads = budget === null ? null : budget === 0 ? 0 : cpv === null ? null : budget / cpv;
      const visits = sum([ads, a.organicVisits.value]);
      const checkouts = visits === null || a.visitCheckout.value === null ? null : visits * a.visitCheckout.value;
      const entries = checkouts === null || a.checkoutEntry.value === null ? null : checkouts * a.checkoutEntry.value;
      const entryRevenue = entries === null || mix === null ? null : entries * mix.reduce((s, i) => s + i.share * i.entryPrice, 0);
      const nonConverted = entries === null || a.r1.value === null || a.aiNonConverted.value === null ? null : entries * (1 - a.r1.value) * a.aiNonConverted.value;
      return { month: new Date(day * DAY).toISOString().slice(0, 7), budget, adVisitCost: cpv, adVisits: ads, organicVisits: a.organicVisits.value, visits, checkouts, entries, entryRevenue,
        newPaying: 0, active: 0, peopleMonths: 0, recurringRevenue: 0, revenue: null, cashEquivalent: entryRevenue,
        costs: { ads: budget, aiPaying: null, aiNonConverted: nonConverted, allocation: a.monthlyAllocation.value, fees: a.fees.value === null ? null : 0, taxes: null, fixed: a.fixedCosts.value },
        knownCosts: 0, totalCosts: null, result: null, partialResult: null, accumulated: null, incomplete: [] };
    });
    const rateFor = (nextLife: number): number => nextLife === 1 ? a.r1.value! : nextLife === 2 ? a.r2.value! : nextLife === 3 ? a.r3.value! : tail!;
    const locate = (day: number) => bounds.findIndex((s, i) => i < 12 && day >= s && day < bounds[i + 1]);
    const charge = (day: number, people: number, amount: number, provider: Provider, first: boolean) => {
      const m = locate(day); if (m < 0) return;
      if (first) rows[m].newPaying! += people;
      rows[m].cashEquivalent = sum([rows[m].cashEquivalent, people * amount]);
      if (a.fees.value !== null) { const f = a.fees.value[provider]; rows[m].costs.fees! += people * (amount * f.percent + f.fixed); }
    };
    const coverage = (from: number, to: number, people: number, ticket: number) => {
      for (let m = 0; m < 12; m++) {
        const days = Math.max(0, Math.min(to, bounds[m + 1]) - Math.max(from, bounds[m]));
        if (days === 0) continue;
        rows[m].peopleMonths! += people * days / (bounds[m + 1] - bounds[m]);
        rows[m].recurringRevenue! += people * ticket * days / (to - from);
        if (from <= bounds[m + 1] - 1 && to > bounds[m + 1] - 1) rows[m].active! += people;
      }
    };
    // Cada entrada é distribuída uniformemente pelos dias do mês. D7 pode cair no mês seguinte.
    if (missing.size === 0) {
      for (let m = 0; m < 12; m++) {
        const row = rows[m], days = bounds[m + 1] - bounds[m];
        for (const item of mix!) {
          const people = row.entries! * item.share / days;
          if (a.fees.value !== null) { const f = a.fees.value[item.provider]; row.costs.fees! += row.entries! * item.share * (item.entryPrice * f.percent + f.fixed); }
          for (let d = bounds[m]; d < bounds[m + 1]; d++) {
            const anchor = d + 7;
            const dates = calendar(anchor);
            let survivors = people;
            for (let life = 1; life <= 13; life++) {
              const due = dates[life - 1]; if (due >= end) break;
              survivors *= rateFor(life);
              charge(due, survivors, a.ticket.value!, item.provider, life === 1);
              coverage(due, dates[life], survivors, a.ticket.value!);
            }
          }
        }
      }
      // A RPC não expõe vencimento individual: datas da base distribuídas no primeiro mês.
      const days = bounds[1] - start;
      for (const g of a.base.value!) {
        if (g.people === 0) continue;
        const ticket = g.monthly_cents / 100 / g.people;
        for (let offset = 0; offset < days; offset++) {
          let people = g.people / days;
          const anchor = start + offset;
          // Cobertura já paga: reconhecida até a primeira renovação, sem cobrar novamente.
          const dates = calendar(anchor);
          const previous = addMonths(anchor, -1);
          coverage(previous, anchor, people, ticket);
          for (let step = 0; step < 13; step++) {
            const due = dates[step]; if (due >= end) break;
            people *= rateFor(g.life + step + 1);
            if (step === 0 && g.authorization_class === 'no_authorization') people *= a.reauthorize.value!;
            charge(due, people, ticket, g.provider, false);
            coverage(due, dates[step + 1], people, ticket);
          }
        }
      }
    } else {
      for (const row of rows) { row.newPaying = row.active = row.peopleMonths = row.recurringRevenue = row.cashEquivalent = null; row.costs.fees = null; }
    }
    let accumulated: number | null = 0;
    for (const row of rows) {
      row.revenue = sum([row.entryRevenue, row.recurringRevenue]);
      row.costs.aiPaying = row.peopleMonths === null || a.aiPaying.value === null ? null : row.peopleMonths * a.aiPaying.value;
      row.costs.taxes = row.revenue === null || a.taxes.value === null ? null : row.revenue * a.taxes.value;
      row.knownCosts = Object.values(row.costs).reduce<number>((s, v) => s + (v ?? 0), 0);
      row.totalCosts = sum(Object.values(row.costs));
      row.result = row.revenue === null || row.totalCosts === null || missing.size > 0 ? null : row.revenue - row.totalCosts;
      row.partialResult = row.revenue === null ? null : row.revenue - row.knownCosts;
      accumulated = sum([accumulated, row.result]); row.accumulated = accumulated;
      row.incomplete = [...missing, ...Object.entries(row.costs).filter(([, v]) => v === null).map(([k]) => `custo: ${k}`)];
    }
    return rows;
  };
  return { months: run(a.tail.value), low: run(a.tailLow.value), high: run(a.tailHigh.value), baselineAt: b.calculated_at, sourceUpdates: b.sources,
    warnings: [...b.warnings, a.base.note!, a.checkoutEntry.note!, 'Aquisição e vencimentos da base uniformes ao longo do mês; base sem datas individuais.', 'Receita reconhecida por dias de cobertura. Caixa equivalente supõe cobranças mensais; ciclos antecipados não podem ser inferidos da base agregada.', 'Faixa de cauda aplicada somente no horizonte de 12 meses, sem perpetuidade.', 'Orgânico = visitas sem marcador; não prova origem orgânica.', 'Custos ausentes deixam resultado completo não informado; saldo parcial não é lucro.'].filter(Boolean) };
}
