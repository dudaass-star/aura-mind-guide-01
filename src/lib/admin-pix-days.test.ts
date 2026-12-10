// @ts-ignore — executor Bun do projeto.
import { test, expect } from 'bun:test';
import { pixDayPresentation, emptyPixDay } from './admin-pix-days';
test('cartões usam hoje, minilinha usa 14 dias e barras preservam a janela existente', () => {
  const days = [{ ...emptyPixDay('2026-12-10'), venceram: 7, pagos: 1, aguardando: 1, semTentativa: 3, negados: 2 }];
  const result = pixDayPresentation(days, '2026-12-10');
  expect(result.current).toEqual(days[0]);
  expect(result.series).toHaveLength(15);
  expect(result.trend).toHaveLength(14);
  expect(result.trend[0].dia).toBe('2026-11-27');
  expect(result.series.every(r => r.pagos + r.aguardando + r.semTentativa + r.negados === r.venceram)).toBe(true);
});
test('hoje sem vencimentos não herda valores de outro dia', () => {
  expect(pixDayPresentation([{ ...emptyPixDay('2026-12-09'), venceram: 1, pagos: 1 }], '2026-12-10').current).toEqual(emptyPixDay('2026-12-10'));
});