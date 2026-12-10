import { describe, expect, test } from 'bun:test';
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { adminMetricsBrtDay, buildAdminMetricsDailyRow, tryRecordAdminMetricsDaily, type AdminMetricsDailyRow } from './admin-metrics-daily';

const payload = {
  _metricsVersion: 10,
  revenueReconciliation: { recurring: { customers: 163, contracts: 163, brl: 5593.7 }, complete: true },
  profiles: [{ id: 'nao-pode-ser-gravado', email: 'pessoa@example.com' }],
};

function fakeWriter(fail = false) {
  const rows = new Map<string, AdminMetricsDailyRow>();
  const calls: AdminMetricsDailyRow[] = [];
  const client = {
    from: (table: string) => {
      if (table !== 'admin_metrics_daily') throw new Error('Tabela incorreta');
      return {
        upsert: async (row: AdminMetricsDailyRow, options: { onConflict: string }) => {
          expect(options.onConflict).toBe('day');
          calls.push(row);
          if (fail) return { error: { message: 'falha simulada' } };
          rows.set(row.day, row);
          return { error: null };
        },
      };
    },
  } as unknown as SupabaseClient;
  return { client, rows, calls };
}

describe('Histórico diário agregado do painel', () => {
  test('respeita a virada BRT às 03:00 UTC', () => {
    expect(adminMetricsBrtDay('2026-12-10T02:59:59Z')).toBe('2026-12-09');
    expect(adminMetricsBrtDay('2026-12-10T03:00:00Z')).toBe('2026-12-10');
  });

  test('upsert no mesmo dia conserva somente a última posição', async () => {
    const { client, rows, calls } = fakeWriter();
    await tryRecordAdminMetricsDaily(client, payload, '2026-12-10', '2026-12-10T03:00:00Z');
    const latest = { ...payload, revenueReconciliation: { recurring: { customers: 164, contracts: 164, brl: 5623.7 }, complete: true } };
    const result = await tryRecordAdminMetricsDaily(client, latest, '2026-12-10', '2026-12-10T03:05:00Z');
    expect(result.ok).toBe(true);
    expect(rows.size).toBe(1);
    expect(calls).toHaveLength(2);
    expect(rows.get('2026-12-10')?.paying_subscribers).toBe(164);
    expect(rows.get('2026-12-10')?.computed_at).toBe('2026-12-10T03:05:00Z');
  });

  test('a virada cria uma linha nova sem alterar o fechamento anterior', async () => {
    const { client, rows } = fakeWriter();
    await tryRecordAdminMetricsDaily(client, payload, adminMetricsBrtDay('2026-12-10T02:59:59Z'), '2026-12-10T02:59:59Z');
    await tryRecordAdminMetricsDaily(client, payload, adminMetricsBrtDay('2026-12-10T03:00:00Z'), '2026-12-10T03:00:00Z');
    expect([...rows.keys()]).toEqual(['2026-12-09', '2026-12-10']);
  });

  test('falha do histórico é isolada e não propaga exceção', async () => {
    const { client } = fakeWriter(true);
    const result = await tryRecordAdminMetricsDaily(client, payload, '2026-12-10', '2026-12-10T03:00:00Z');
    expect(result.ok).toBe(false);
    expect(result.error).toBe('falha simulada');
  });

  test('payload inválido não grava e desligar a gravação não chama o banco', async () => {
    const { client, calls } = fakeWriter();
    const invalid = await tryRecordAdminMetricsDaily(client, { ...payload, _metricsVersion: undefined }, '2026-12-10', '2026-12-10T03:00:00Z');
    expect(invalid.ok).toBe(false);
    const disabled = await tryRecordAdminMetricsDaily(client, payload, '2026-12-10', '2026-12-10T03:00:00Z', false);
    expect(disabled).toEqual({ ok: true, skipped: true });
    expect(calls).toHaveLength(0);
  });

  test('a linha contém apenas agregados e preserva a conciliação parcial', () => {
    const partial = { ...payload, revenueReconciliation: { ...payload.revenueReconciliation, complete: false } };
    const row = buildAdminMetricsDailyRow(partial, '2026-12-10', '2026-12-10T03:00:00Z');
    expect(row).toEqual({
      day: '2026-12-10', paying_subscribers: 163, recurring_contracts: 163,
      recurring_brl: 5593.7, reconciliation_complete: false, metrics_version: 10,
      computed_at: '2026-12-10T03:00:00Z',
    });
    expect(JSON.stringify(row)).not.toContain('pessoa@example.com');
    expect(JSON.stringify(row)).not.toContain('nao-pode-ser-gravado');
  });
});
