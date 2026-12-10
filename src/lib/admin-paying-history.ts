import type { AdminComparisonRanges } from './admin-comparison';

export interface AdminPayingDailyRow {
  day: string;
  paying_subscribers: number;
  reconciliation_complete: boolean;
  metrics_version: number;
}

export interface AdminPayingHistory {
  previousValue: number | null;
  baselineDay: string | null;
  baselinePartial: boolean;
  historySince: string | null;
  closedValues: number[];
}

// O estoque atual só se compara ao fechamento exato do período anterior equivalente.
export function buildAdminPayingHistory(
  rows: AdminPayingDailyRow[],
  comparison: AdminComparisonRanges | null,
  currentVersion: number | undefined,
  today: string,
): AdminPayingHistory {
  const ordered = [...rows].sort((a, b) => a.day.localeCompare(b.day));
  const baseline = comparison ? ordered.find(row => row.day === comparison.previous.to) : undefined;
  const compatible = baseline && currentVersion !== undefined && baseline.metrics_version === currentVersion;
  const closedValues = comparison ? ordered
    .filter(row => row.day >= comparison.current.from && row.day <= comparison.current.to && row.day < today)
    .map(row => row.paying_subscribers) : [];
  return {
    previousValue: compatible ? baseline.paying_subscribers : null,
    baselineDay: compatible ? baseline.day : null,
    baselinePartial: baseline ? !baseline.reconciliation_complete : false,
    historySince: ordered[0]?.day ?? null,
    closedValues,
  };
}
