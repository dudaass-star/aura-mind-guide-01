import { compareAdminValues, type AdminComparisonRanges } from './admin-comparison';
import { shiftAdminDay } from './admin-period';

export interface AdminRevenueDailyRow {
  day: string;
  paying_subscribers: number;
  recurring_contracts: number;
  recurring_brl: number;
  reconciliation_complete: boolean;
  metrics_version: number;
}

// As três medidas são estoques: só o fechamento exato e da mesma versão é comparável.
export function buildAdminRevenueHistory(rows: AdminRevenueDailyRow[], comparison: AdminComparisonRanges | null, version: number | undefined, today: string) {
  const ordered = [...rows].sort((a, b) => a.day.localeCompare(b.day));
  const candidate = comparison ? ordered.find(row => row.day === comparison.previous.to) : undefined;
  const baseline = candidate && version !== undefined && candidate.metrics_version === version ? candidate : null;
  const points: { day: string; row: AdminRevenueDailyRow | null }[] = [];
  if (comparison) {
    for (let day = comparison.current.from; day <= comparison.current.to && day < today; day = shiftAdminDay(day, 1)) {
      const row = ordered.find(value => value.day === day);
      points.push({ day, row: row && version !== undefined && row.metrics_version === version ? row : null });
    }
  }
  const historical = Boolean(comparison && comparison.current.to < today);
  const endCandidate = comparison ? ordered.find(row => row.day === comparison.current.to) : undefined;
  const closing = endCandidate && version !== undefined && endCandidate.metrics_version === version ? endCandidate : null;
  return { baseline, historical, closing, historySince: ordered[0]?.day ?? null, points };
}

export function adminStockDelta(current: number, previous: number, money = false) {
  const delta = compareAdminValues(current, previous);
  const number = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const currency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const sign = (delta.absolute ?? 0) > 0 ? '+' : '-';
  const absolute = money ? currency(Math.abs(delta.absolute ?? 0)) : number(Math.abs(delta.absolute ?? 0));
  const text = delta.direction === 'flat' ? 'Sem variação vs. período anterior'
    : delta.direction === 'unavailable' ? 'Comparação indisponível'
    : delta.hasPercentBase ? `${sign}${number(Math.abs(delta.percent!))}% · ${sign}${absolute} · ${delta.tone === 'good' ? 'melhor' : 'pior'}`
    : `${sign}${absolute} · sem base percentual`;
  return { direction: delta.direction, tone: delta.tone, text };
}

// Custo do período dividido pelo estoque atual, sem projetar ou mensalizar.
export function aiCostPerPayingSubscriber(cost: number | undefined, paying: number | undefined): number | null {
  if (typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0 || typeof paying !== 'number' || !Number.isFinite(paying) || paying <= 0) return null;
  return cost / paying;
}
