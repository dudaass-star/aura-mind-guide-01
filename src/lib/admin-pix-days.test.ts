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
import { classifyPixDays, pixBrtDay, pixWindowStart, type PixSubscription, type PixCharge } from './admin-pix-days';
const sub = (id: string, extra: Partial<PixSubscription> = {}): PixSubscription => ({ subscription_id: id, customer_name: id, plan: 'Essencial', value_cents: 2990, status: 'ATIVA', next_charge_date: '2026-12-10', entry_paid_at: '2026-11-01T12:00:00Z', replaced_by_subscription_id: null, ...extra });
const charge = (id: string, extra: Partial<PixCharge> = {}): PixCharge => ({ id, subscription_id: id, kind: 'monthly', status: 'PAID', due_date: '2026-12-10', paid_at: '2026-12-10T12:00:00Z', value_cents: 2990, ...extra });
test('ciclo pago conta pelo vencimento mesmo com próximo ciclo avançado', () => {
  const r = classifyPixDays([sub('a', { next_charge_date: '2027-01-10' })], [charge('a')], '2026-12-10');
  expect(r.days[0]).toMatchObject({ venceram: 1, pagos: 1, valorPago: 2990 });
  expect(r.people[0]).toMatchObject({ nome: 'a', plano: 'Essencial', situacao: 'Pago' });
});
test('pagamento 91 dias antes não conta e mandato rejeitado fica negado', () => {
  const r = classifyPixDays([sub('a', { status: 'REJEITADA' })], [charge('a', { paid_at: '2026-09-10T12:00:00Z' })], '2026-12-10');
  expect(r.days[0]).toMatchObject({ venceram: 1, pagos: 0, negados: 1, valorPago: 0 });
});
test('entrada paga apenas pela parcela entra na base; entrada não é débito mensal', () => {
  const r = classifyPixDays([sub('a', { entry_paid_at: null }), sub('b', { entry_paid_at: null })], [charge('a'), charge('entry-a', { subscription_id: 'a', kind: 'entry' })], '2026-12-10');
  expect(r.days[0]).toMatchObject({ venceram: 1, pagos: 1, valorPago: 2990 });
});
test('sem repetir parcela, mandato ou ciclo entre pagos e parados', () => {
  const c = charge('a');
  const r = classifyPixDays([sub('a'), sub('a')], [c, c, charge('b', { subscription_id: 'a', value_cents: 100 })], '2026-12-10');
  expect(r.days[0]).toMatchObject({ venceram: 1, pagos: 1, semTentativa: 0, valorPago: 3090 });
  expect(r.people).toHaveLength(1);
});
test('substituído pago conta e substituído parado não conta', () => {
  const r = classifyPixDays([sub('a', { replaced_by_subscription_id: 'new' }), sub('b', { replaced_by_subscription_id: 'new' })], [charge('a')], '2026-12-10');
  expect(r.days[0]).toMatchObject({ venceram: 1, pagos: 1 });
});
test('BRT define início da janela e pagamento na janela seguinte', () => {
  expect(pixBrtDay('2026-12-11T02:59:59Z')).toBe('2026-12-10');
  expect(pixBrtDay('2026-12-11T03:00:00Z')).toBe('2026-12-11');
  expect(pixWindowStart(pixBrtDay('2026-12-11T02:59:59Z'))).toBe('2026-11-26');
  const r = classifyPixDays([sub('a'), sub('b')], [charge('a', { paid_at: '2026-12-11T03:00:00Z' }), charge('b', { paid_at: '2026-12-10T02:59:59Z' })], '2026-12-10');
  expect(r.people.find(p => p.nome === 'a')?.situacao).toBe('Pago na janela seguinte');
  expect(r.days[0]).toMatchObject({ pagos: 1, semTentativa: 1 });
});
test('classificação dos parados preserva negado, aguardando e sem cobrança', () => {
  const r = classifyPixDays([sub('a', { status: 'CANCELADA' }), sub('b'), sub('c')], [charge('a', { paid_at: null, status: 'PENDING' }), charge('b', { paid_at: null, status: 'PENDING' })], '2026-12-10');
  expect(r.days[0]).toMatchObject({ venceram: 3, pagos: 0, negados: 1, aguardando: 1, semTentativa: 1 });
});
