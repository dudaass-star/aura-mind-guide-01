// @ts-ignore — bun test é o executor existente, fora da tipagem do App.
import { describe, expect, test } from 'bun:test';
import { adminComparisonRanges } from './admin-comparison';
import { buildAdminRevenueHistory, aiCostPerPayingSubscriber, adminStockDelta, type AdminRevenueDailyRow } from './admin-revenue-history';
const comparison = adminComparisonRanges({ from: '2026-12-01', to: '2026-12-10' }, '2026-12-10')!;
const row = (day: string, version = 10, complete = true): AdminRevenueDailyRow => ({ day, metrics_version: version, reconciliation_complete: complete, paying_subscribers: 160, recurring_contracts: 170, recurring_brl: 5000 });
describe('estoques de Receita e base', () => {
  test('usa somente previous.to exato para as três medidas, nunca a foto mais próxima', () => {
    expect(buildAdminRevenueHistory([row('2026-11-29')], comparison, 10, '2026-12-10').baseline).toBeNull();
    expect(buildAdminRevenueHistory([row('2026-11-30')], comparison, 10, '2026-12-10').baseline).toEqual(row('2026-11-30'));
  });
  test('não usa versão diferente e mantém identificação da base parcial', () => {
    expect(buildAdminRevenueHistory([row('2026-11-30', 9)], comparison, 10, '2026-12-10').baseline).toBeNull();
    expect(buildAdminRevenueHistory([row('2026-11-30', 10, false)], comparison, 10, '2026-12-10').baseline?.reconciliation_complete).toBe(false);
  });
  test('exclui hoje e deixa lacunas e versões incompatíveis sem ligação', () => {
    const result = buildAdminRevenueHistory([row('2026-12-01'), row('2026-12-03', 9), row('2026-12-09'), row('2026-12-10')], comparison, 10, '2026-12-10');
    expect(result.points).toHaveLength(9);
    expect(result.points[0].row?.recurring_brl).toBe(5000);
    expect(result.points[1].row).toBeNull();
    expect(result.points[2].row).toBeNull();
    expect(result.points[8].row?.paying_subscribers).toBe(160);
    expect(result.historySince).toBe('2026-12-01');
  });
  test('histórico vazio não vira zero nem base de comparação', () => {
    const result = buildAdminRevenueHistory([], comparison, 10, '2026-12-10');
    expect(result.baseline).toBeNull(); expect(result.historySince).toBeNull();
    expect(result.points.every(point => point.row === null)).toBe(true);
  });
  test('delta mantém igualdade neutra e base zero sem percentual fictício', () => {
    expect(adminStockDelta(170, 160).tone).toBe('good');
    expect(adminStockDelta(150, 160).tone).toBe('bad');
    expect(adminStockDelta(160, 160).tone).toBe('neutral');
    expect(adminStockDelta(10, 0).text).toBe('+10 · sem base percentual');
  });
});
describe('custo de IA por pagante aprovado', () => {
  test('divide custo do período por pagantes atuais sem mensalizar', () => { expect(aiCostPerPayingSubscriber(140, 35)).toBe(4); });
  test('sem custo ou sem pagantes não inventa taxa', () => { expect(aiCostPerPayingSubscriber(140, 0)).toBeNull(); expect(aiCostPerPayingSubscriber(undefined, 35)).toBeNull(); expect(aiCostPerPayingSubscriber(140, undefined)).toBeNull(); });
  test('zero de custo observado com base positiva é zero', () => { expect(aiCostPerPayingSubscriber(0, 35)).toBe(0); });
});

describe('Receita em período passado versus período com hoje', () => {
  test('outubro usa o fechamento de 31/10 e compara com 30/09, não com hoje', () => {
    const c = adminComparisonRanges({ from: '2026-10-01', to: '2026-10-31' }, '2026-12-10')!;
    const end = { ...row('2026-10-31'), paying_subscribers: 80 };
    const h = buildAdminRevenueHistory([row('2026-09-30'), end, row('2026-12-10')], c, 10, '2026-12-10');
    expect(h.historical).toBe(true); expect(h.closing?.paying_subscribers).toBe(80); expect(h.baseline?.day).toBe('2026-09-30');
  });
  test('sem fechamento exato ou versão igual não substitui por dia próximo', () => {
    const c = adminComparisonRanges({ from: '2026-10-01', to: '2026-10-31' }, '2026-12-10')!;
    expect(buildAdminRevenueHistory([row('2026-10-30'), row('2026-10-31',9)], c,10,'2026-12-10').closing).toBeNull();
  });
  test('período que inclui hoje mantém posição atual', () => {
    expect(buildAdminRevenueHistory([row('2026-12-09')],comparison,10,'2026-12-10').historical).toBe(false);
  });
});
