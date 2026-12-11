import type { Assumptions, Confidence, ForecastBaseline, Premise } from './types';
/** Adaptador sem rede: uma foto diária futura pode fornecer o mesmo contrato. */
export function adaptBaseline(b: ForecastBaseline): Assumptions {
  const costPeriod = `${b.periods.cost_from} — ${b.periods.cost_to}`;
  const costMonth = new Date(`${b.periods.cost_from}T12:00:00Z`);
  const cohortFrom = new Date(Date.UTC(costMonth.getUTCFullYear(), costMonth.getUTCMonth() - 3, 1)).toISOString().slice(0, 10);
  const cohortTo = new Date(Date.UTC(costMonth.getUTCFullYear(), costMonth.getUTCMonth(), 0)).toISOString().slice(0, 10);
  const acquisitionPeriod = `${b.periods.acquisition_from} — ${b.periods.acquisition_to}`;
  const financialUpdate = [b.sources.woovi_local?.updated_at, b.sources.woovi_snapshot?.latest_fetched_at, b.sources.stripe_snapshot?.fetched_at].filter((v): v is string => Boolean(v)).sort().slice(-1)[0] ?? null;
  const p = <T>(value: T | null, source: string, period: string | null, n: number | null, confidence: Confidence, note?: string): Premise<T> => ({
    value, source, period, n, confidence: value === null ? 'não informado' : confidence, note,
    updatedAt: source.includes('ai_') ? b.sources.token_usage_logs?.latest_record_at ?? null : source.startsWith('ad_spend') ? b.sources.ad_spend?.updated_at ?? null : source.includes('funnel') ? b.sources.events?.latest_record_at ?? null : source === 'current_base' || source.startsWith('renewal') || source.startsWith('ticket') || source === 'entries' || source.includes('reautorização') ? financialUpdate : null,
  });
  const manual = <T>(note: string) => p<T>(null, 'manual', null, null, 'manual', note);
  const latest = b.funnel.find(f => f.month === b.periods.cost_from);
  const spend = b.ad_spend.find(s => s.month === b.periods.cost_from);
  const acquisitionSpend = spend ? ((spend.amount_cents ?? spend.total_cents ?? 0) - spend.non_sales_cents) / 100 : null;
  const group = (name: string) => b.ai_costs.find(c => c.cost_group === name);
  const sumCost = (names: string[]) => {
    const groups = names.map(group);
    return groups.every(g => g && g.brl !== null && g.unpriced_calls === 0) ? groups.reduce((s, g) => s + g!.brl!, 0) : null;
  };
  const nonConverted = sumCost(['never_converted', 'uncovered']);
  const mixN = b.entries.reduce((s, e) => s + e.people, 0);
  const r = (stage: number, field: 'rate' | 'low' | 'high' = 'rate') => {
    const t = b.renewal.transitions.find(t => t.stage === stage);
    return p(t && t.denominator > 0 ? t[field] : null, `renewal.transitions[${stage}].${field}`, `turmas maduras: ${cohortFrom} — ${cohortTo}`, t?.denominator ?? null, stage === 3 ? 'baixa' : 'média', stage === 3 ? 'Cauda finita: faixa Wilson, não perpetuidade.' : undefined);
  };
  return {
    budget: manual<number>('Informe o investimento mensal.'), growth: p(0, 'cenário: investimento fixo', null, null, 'manual'), scale: p(0, 'cenário: sem penalidade de escala', null, null, 'manual'),
    referenceBudget: p(acquisitionSpend !== null && acquisitionSpend > 0 ? acquisitionSpend : null, 'ad_spend.amount_cents − non_sales_cents', costPeriod, spend ? 1 : null, 'média', 'Sem referência registrada usa o primeiro orçamento positivo do cenário.'),
    adVisitCost: p(acquisitionSpend !== null && acquisitionSpend > 0 && latest && latest.ad_visits > 0 ? acquisitionSpend / latest.ad_visits : null, 'ad_spend aquisição ÷ funnel.ad_visits', costPeriod, latest?.ad_visits ?? null, 'baixa', 'Sem gasto registrado: informe o custo por visita de anúncio; marcador não prova atribuição.'),
    organicVisits: p(latest ? latest.humans - latest.ad_visits : null, 'funnel.humans − ad_visits', costPeriod, latest?.humans ?? null, 'baixa', 'Sem marcador é aproximação de orgânico, não origem comprovada.'),
    visitCheckout: p(b.acquisition.visit_checkout, 'acquisition.visit_checkout / funnel', acquisitionPeriod, b.funnel.reduce((s, f) => s + f.humans, 0), 'média'),
    checkoutEntry: p(latest && latest.checkouts > 0 ? b.entry_summary.people / latest.checkouts : null, 'entry_summary.people ÷ funnel.checkouts', costPeriod, latest?.checkouts ?? null, 'baixa', 'Agregado, sem vínculo por sessão; inclui PIX e cartão.'),
    mix: p(mixN > 0 ? b.entries.map(e => ({ plan: e.plan, provider: e.provider, share: e.people / mixN, entryPrice: e.value_cents / 100 })) : null, 'entries', costPeriod, mixN, 'média'),
    ticket: p(b.ticket.average_cents === null ? null : b.ticket.average_cents / 100, 'ticket.average_cents', costPeriod, b.ticket.people_months, 'média', 'Ticket real normalizado, inclui descontos; novas turmas usam este ticket global editável.'),
    reauthorize: p(b.reauthorization?.rejected_only_rate ?? 0, b.reauthorization?.rejected_only_rate != null ? 'histórico de reautorização: rejeições maduras' : 'padrão conservador não medido', b.reauthorization ? `${b.reauthorization.period_from ?? 'não informado'} — ${b.reauthorization.period_to ?? 'não informado'}` : null, b.reauthorization?.n ?? null, 'baixa', b.reauthorization?.rejected_only_rate != null ? 'medido nas autorizações rejeitadas; cancelamentos sem histórico' : '0 conservador: taxa das rejeições maduras não informada.'),
    r1: r(0), r2: r(1), r3: r(2), tailLow: r(3, 'low'), tail: r(3), tailHigh: r(3, 'high'),
    base: p(b.current_base === null ? null : b.current_base.map(g => ({ ...g })), 'current_base', b.calculated_at, b.current_base_summary.people, 'baixa', `Base em reconciliação: ${b.current_base_summary.people} na RPC × ${b.admin_daily_reference?.paying_subscribers ?? 'não informado'} na Visão geral.`),
    aiPaying: p(group('paying')?.unpriced_calls === 0 ? b.ai_per_paying_person_month : null, 'ai_per_paying_person_month', costPeriod, b.ticket.people_months, 'média'),
    aiNonConverted: p(nonConverted !== null && b.entry_summary.people > 0 ? nonConverted / b.entry_summary.people : null, 'ai_costs.never_converted + uncovered ÷ entry_summary.people', costPeriod, b.entry_summary.people, 'baixa', 'Aplicado só às entradas que não convertem.'),
    monthlyAllocation: p(sumCost(['unattributed', 'voice_allocation']), 'ai_costs.unattributed + voice_allocation', costPeriod, (group('unattributed')?.calls ?? 0) + (group('voice_allocation')?.calls ?? 0), 'baixa', 'Rateio mensal, separado do custo individual.'),
    fees: manual<Record<'pix' | 'card', {percent: number; fixed: number}>>('Informe percentual e valor fixo por cobrança em cada meio.'),
    taxes: manual<number>('Informe a alíquota sobre receita reconhecida.'), fixedCosts: manual<number>('Informe o custo fixo mensal.'),
  };
}
export function editPremise<T>(original: Premise<T>, value: T | null): Premise<T> {
  return { ...original, value, source: 'manual', confidence: value === null ? 'não informado' : 'manual' };
}
