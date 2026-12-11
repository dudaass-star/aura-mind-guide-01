import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { annualPushCopy, deliverAnnualPush, readAnnualOffer } from '../supabase/functions/_shared/annual-upgrade';

const originalDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
afterEach(() => {
  setSystemTime();
  if (originalDeno) Object.defineProperty(globalThis, 'Deno', originalDeno);
  else Reflect.deleteProperty(globalThis, 'Deno');
});
const context = { status: 'active', plan: 'essencial', billing_cycle: 'monthly', contract_active: true, full_paid_count: 2, cycle_key: 'paid-cycle', first_full_paid_at: '2026-10-01T16:00:00Z', coverage_until: '2026-12-21T16:00:00Z', last_activity_at: '2026-12-11T16:00:00Z', hot_kind: 'session', hot_at: '2026-12-11T16:00:00Z', active_session: false, activity_in_cycle: true, session_in_cycle: true, retention_recent: false };
function harness(change: Record<string, unknown> = {}, offerChange: Record<string, unknown> = {}) {
  setSystemTime(new Date('2026-12-11T16:45:00Z'));
  const calls: any[] = [], writes: any[] = [];
  const offer = { id: 'offer', user_id: 'owner', plan: 'essencial', push_status: 'pending', expires_at: '2026-12-13T16:00:00Z', ...offerChange };
  const admin = {
    rpc: async (name: string, args: any) => {
      calls.push({ name, args });
      return { error: null, data: name === 'annual_upgrade_context' ? { ...context, ...change } : args._action === 'claim_push' ? offer : { suppressed: false, offer } };
    },
    from: (table: string) => {
      let op = 'read';
      const q: any = { select: () => q, eq: () => q, in: () => q, not: () => q, or: () => q, neq: () => q, order: () => q, limit: () => q,
        insert: (value: any) => { op = 'insert'; writes.push({ table, value }); return q; },
        update: (value: any) => { op = 'update'; writes.push({ table, value }); return q; },
        maybeSingle: async () => ({ error: null, data: table === 'annual_upgrade_offers' ? offer : { created_at: '2026-10-01T16:00:00Z' } }),
        single: async () => ({ error: null, data: { id: 'delivery' } }),
        then: (resolve: any, reject: any) => Promise.resolve({ error: null, data: op === 'read' ? [] : null, count: 0 }).then(resolve, reject) };
      return q;
    },
  };
  return { admin, calls, writes };
}
test('push curto usa preço e percentual reais dos três planos', () => {
  for (const [plan, price, discount] of [['essencial','9,90','67'], ['direcao','16,90','66'], ['transformacao','26,90','66']]) {
    const copy = annualPushCopy(plan);
    expect(copy.title).toContain(price);
    expect(copy.body).toContain(discount + '%');
    expect(copy.title.length).toBeLessThanOrEqual(35);
    expect(copy.body.length).toBeLessThanOrEqual(75);
  }
});
test('cliente sem cobertura ou dormente não cria oferta nem cadência', async () => {
  for (const change of [{ status: 'past_due' }, { last_activity_at: '2026-11-01T16:00:00Z', hot_kind: null }]) {
    const h = harness(change);
    expect((await readAnnualOffer(h.admin, 'owner')).eligible).toBe(false);
    expect(h.calls.length).toBe(1);
  }
});
test('mudança para anual antes do envio revalida público e suprime o push', async () => {
  const h = harness({ billing_cycle: 'yearly' });
  await deliverAnnualPush(h.admin, 'owner', 'offer');
  expect(h.calls.some(c => c.args?._action === 'claim_push')).toBe(false);
  expect(h.writes).toContainEqual({ table: 'annual_upgrade_offers', value: { push_status: 'suppressed' } });
});
test('troca do plano mensal não reapresenta o preço de uma oferta antiga', async () => {
  const h = harness({ plan: 'direcao' });
  const result = await readAnnualOffer(h.admin, 'owner');
  expect(result.plan).toBe('direcao');
  expect(result.offer).toBeNull();
});
test('dispensa anterior ao envio impede reserva e qualquer envio', async () => {
  const h = harness({}, { dismissed_at: '2026-12-11T16:30:00Z' });
  await deliverAnnualPush(h.admin, 'owner', 'offer');
  expect(h.calls.some(c => c.args?._action === 'claim_push')).toBe(false);
  expect(h.writes.some(w => w.table === 'notification_deliveries')).toBe(false);
});
test('sessão em andamento adia sem reservar push', async () => {
  const h = harness({ active_session: true });
  await deliverAnnualPush(h.admin, 'owner', 'offer');
  expect(h.calls.some(c => c.args?._action === 'claim_push')).toBe(false);
  expect(h.writes.find(w => w.table === 'scheduled_tasks')?.value.task_type).toBe('annual_upgrade_push');
});
test('sem push configurado não existe fallback para WhatsApp nem falsa entrega', async () => {
  Object.defineProperty(globalThis, 'Deno', { configurable: true, value: { env: { get: () => undefined } } });
  const h = harness();
  await deliverAnnualPush(h.admin, 'owner', 'offer');
  expect(h.calls.find(c => c.args?._action === 'claim_push')?.args._user_id).toBe('owner');
  expect(h.writes).toContainEqual({ table: 'annual_upgrade_offers', value: { push_status: 'suppressed' } });
  expect(h.writes.some(w => ['dunning_attempts','messages'].includes(w.table))).toBe(false);
});
test('recuperação detectada impede criação de oferta e suprime envio já pendente', async () => {
  const h = harness({payment_problem:true});
  expect((await readAnnualOffer(h.admin,'owner')).eligible).toBe(false);
  expect(h.calls.some(c=>c.name==='manage_annual_upgrade')).toBe(false);
  await deliverAnnualPush(h.admin,'owner','offer');
  expect(h.writes).toContainEqual({table:'annual_upgrade_offers',value:{push_status:'suppressed'}});
  expect(h.writes.some(w=>w.table==='notification_deliveries')).toBe(false);
});
test('fluxo encaminha calendário dentro da janela de 60 dias sem sessão concluída', async () => {
  const h = harness({ first_full_paid_at: '2026-10-10T16:45:00Z', hot_kind: null, hot_at: null, session_in_cycle: false });
  await readAnnualOffer(h.admin, 'owner');
  expect(h.calls.find(c => c.name === 'manage_annual_upgrade')?.args._trigger).toBe('calendar');
  expect(h.writes).toEqual([]);
});
test('atividade fora do ciclo não encaminha gatilho de calendário', async () => {
  const h = harness({ first_full_paid_at: '2026-10-10T16:45:00Z', hot_kind: null, hot_at: null, activity_in_cycle: false });
  await readAnnualOffer(h.admin, 'owner');
  expect(h.calls.find(c => c.name === 'manage_annual_upgrade')?.args._trigger).toBeNull();
});
