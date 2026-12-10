import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

export interface AdminMetricsDailyRow {
  day: string;
  paying_subscribers: number;
  recurring_contracts: number;
  recurring_brl: number;
  reconciliation_complete: boolean;
  metrics_version: number;
  computed_at: string;
}

export interface AdminMetricsDailyResult {
  ok: boolean;
  skipped?: boolean;
  row?: AdminMetricsDailyRow;
  error?: string;
}

// BRT é o padrão fixo do painel; 00:00 em Brasília corresponde a 03:00 UTC.
export function adminMetricsBrtDay(value: string | number | Date): string {
  const instant = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(instant.getTime())) throw new Error('Data inválida para o histórico diário');
  return new Date(instant.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function objectValue(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`Campo ${field} ausente no histórico diário`);
  return value as Record<string, unknown>;
}

function nonNegativeInteger(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) throw new Error(`Campo ${field} inválido no histórico diário`);
  return value;
}

function nonNegativeNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error(`Campo ${field} inválido no histórico diário`);
  return value;
}

export function buildAdminMetricsDailyRow(payload: unknown, day: string, computedAt: string): AdminMetricsDailyRow {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || adminMetricsBrtDay(`${day}T12:00:00Z`) !== day) throw new Error('Dia BRT inválido no histórico diário');
  if (!Number.isFinite(Date.parse(computedAt))) throw new Error('Data de cálculo inválida no histórico diário');
  const root = objectValue(payload, 'payload');
  const reconciliation = objectValue(root.revenueReconciliation, 'revenueReconciliation');
  const recurring = objectValue(reconciliation.recurring, 'recurring');
  if (typeof reconciliation.complete !== 'boolean') throw new Error('Estado da conciliação inválido no histórico diário');
  return {
    day,
    paying_subscribers: nonNegativeInteger(recurring.customers, 'recurring.customers'),
    recurring_contracts: nonNegativeInteger(recurring.contracts, 'recurring.contracts'),
    recurring_brl: nonNegativeNumber(recurring.brl, 'recurring.brl'),
    reconciliation_complete: reconciliation.complete,
    metrics_version: nonNegativeInteger(root._metricsVersion, '_metricsVersion'),
    computed_at: computedAt,
  };
}

// A rotina atual nunca é interrompida por um erro do histórico complementar.
export async function tryRecordAdminMetricsDaily(
  client: SupabaseClient,
  payload: unknown,
  day: string,
  computedAt: string,
  enabled = true,
): Promise<AdminMetricsDailyResult> {
  if (!enabled) return { ok: true, skipped: true };
  try {
    const row = buildAdminMetricsDailyRow(payload, day, computedAt);
    const { error } = await client.from('admin_metrics_daily').upsert(row, { onConflict: 'day' });
    if (error) throw new Error(error.message);
    return { ok: true, row };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
