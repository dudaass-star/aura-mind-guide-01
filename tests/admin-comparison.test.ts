import { describe, expect, test } from 'bun:test';
import { adminComparisonRanges, buildAdminRevenueSeries, compareAdminValues, revenueGranularity } from '../src/lib/admin-comparison';

describe('período anterior administrativo', () => {
  test('usa 30 dias realizados e o período imediatamente anterior', () => {
    expect(adminComparisonRanges({ from: '2026-11-11', to: '2026-12-10' }, '2026-12-10')).toEqual({
      current: { from: '2026-11-11', to: '2026-12-10' },
      previous: { from: '2026-10-12', to: '2026-11-10' },
      days: 30,
    });
  });

  test('mês com previsão futura compara somente os dez dias realizados', () => {
    expect(adminComparisonRanges({ from: '2026-12-01', to: '2026-12-31' }, '2026-12-10')).toEqual({
      current: { from: '2026-12-01', to: '2026-12-10' },
      previous: { from: '2026-11-21', to: '2026-11-30' },
      days: 10,
    });
  });

  test('fevereiro bissexto tem 29 dias e período futuro não gera comparação', () => {
    expect(adminComparisonRanges({ from: '2024-02-01', to: '2024-02-29' }, '2026-12-10')?.days).toBe(29);
    expect(adminComparisonRanges({ from: '2024-02-01', to: '2024-02-29' }, '2026-12-10')?.previous).toEqual({ from: '2024-01-03', to: '2024-01-31' });
    expect(adminComparisonRanges({ from: '2026-12-11', to: '2026-12-20' }, '2026-12-10')).toBeNull();
  });
});

describe('variação sem fórmula concorrente', () => {
  test('receita maior é boa e churn maior é ruim', () => {
    expect(compareAdminValues(120, 100)).toMatchObject({ absolute: 20, percent: 20, direction: 'up', tone: 'good' });
    expect(compareAdminValues(6, 4, false)).toMatchObject({ absolute: 2, percent: 50, direction: 'up', tone: 'bad' });
  });

  test('zero não produz infinito e ausência não vira zero', () => {
    expect(compareAdminValues(50, 0)).toMatchObject({ percent: null, hasPercentBase: false, direction: 'up' });
    expect(compareAdminValues(0, 0)).toMatchObject({ percent: 0, direction: 'flat', tone: 'neutral' });
    expect(compareAdminValues(null, 10).direction).toBe('unavailable');
  });
});

describe('receita atual × anterior', () => {
  const rows = [
    { paid: '2026-12-01', cents: 1000, receivedCents: 900 },
    { paid: '2026-12-03', cents: 500 },
    { paid: null, cents: 9999 },
    { paid: '2026-11-30', cents: 700 },
  ];

  test('mantém diária até 45, semanal até 180 e mensal acima disso', () => {
    expect(revenueGranularity({ from: '2026-11-01', to: '2026-12-15' })).toBe('daily');
    expect(revenueGranularity({ from: '2026-11-01', to: '2026-12-16' })).toBe('weekly');
    expect(revenueGranularity({ from: '2026-06-13', to: '2026-12-09' })).toBe('weekly');
    expect(revenueGranularity({ from: '2026-06-12', to: '2026-12-09' })).toBe('monthly');
  });

  test('soma receivedCents ?? cents, preserva dias vazios e alinha o anterior', () => {
    const series = buildAdminRevenueSeries(rows, { from: '2026-12-01', to: '2026-12-03' }, 'daily', rows, { from: '2026-11-28', to: '2026-11-30' });
    expect(series.map(point => point.current)).toEqual([9, 0, 5]);
    expect(series.map(point => point.previous)).toEqual([0, 0, 7]);
    expect(series[2].currentTo).toBe('2026-12-03');
    expect(series[2].previousTo).toBe('2026-11-30');
  });

  test('semanas BRT e meses parciais apenas agrupam os mesmos valores', () => {
    const weeklyRows = [{ paid: '2026-11-02', cents: 100 }, { paid: '2026-11-09', cents: 250 }];
    const weekly = buildAdminRevenueSeries(weeklyRows, { from: '2026-11-02', to: '2026-11-15' }, 'weekly');
    expect(weekly.map(point => point.current)).toEqual([1, 2.5]);
    expect(weekly.every(point => !point.partial)).toBe(true);

    const monthly = buildAdminRevenueSeries(rows, { from: '2026-11-15', to: '2026-12-10' }, 'monthly');
    expect(monthly.map(point => point.current)).toEqual([7, 14]);
    expect(monthly.map(point => point.partial)).toEqual([true, true]);
  });
});
