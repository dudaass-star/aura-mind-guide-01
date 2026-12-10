// @ts-ignore -- executado com bun test, fora do typecheck do app
import { describe, expect, test } from 'bun:test';
import { adminComparisonRanges } from './admin-comparison';
import { buildAdminPayingHistory, type AdminPayingDailyRow } from './admin-paying-history';

const comparison = adminComparisonRanges({ from: '2026-12-01', to: '2026-12-10' }, '2026-12-10')!;
const row = (day: string, value: number, version = 10, complete = true): AdminPayingDailyRow => ({ day, paying_subscribers: value, metrics_version: version, reconciliation_complete: complete });

describe('Histórico de assinantes pagantes', () => {
  test('usa o fechamento exato do período anterior, nunca o dia mais próximo', () => {
    const result = buildAdminPayingHistory([row('2026-11-29', 150), row('2026-12-01', 161)], comparison, 10, '2026-12-10');
    expect(result.previousValue).toBeNull();
    expect(result.baselineDay).toBeNull();
    expect(result.historySince).toBe('2026-11-29');
    const exact = buildAdminPayingHistory([row('2026-11-29', 150), row('2026-11-30', 160)], comparison, 10, '2026-12-10');
    expect(exact.previousValue).toBe(160);
    expect(exact.baselineDay).toBe('2026-11-30');
  });

  test('não compara versões de cálculo diferentes e sinaliza base parcial', () => {
    const incompatible = buildAdminPayingHistory([row('2026-11-30', 160, 9)], comparison, 10, '2026-12-10');
    expect(incompatible.previousValue).toBeNull();
    const partial = buildAdminPayingHistory([row('2026-11-30', 160, 10, false)], comparison, 10, '2026-12-10');
    expect(partial.previousValue).toBe(160);
    expect(partial.baselinePartial).toBe(true);
  });

  test('a minilinha contém somente fechamentos do período atual e exclui hoje', () => {
    const result = buildAdminPayingHistory([
      row('2026-11-30', 160), row('2026-12-01', 162), row('2026-12-09', 168), row('2026-12-10', 170),
    ], comparison, 10, '2026-12-10');
    expect(result.closedValues).toEqual([162, 168]);
  });
});
