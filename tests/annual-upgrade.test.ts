import { test, expect } from 'bun:test';
import { annualEligible, annualInUse, annualTrigger, annualPushAllowed, annualCadenceAllowed, annualDismissDays, type AnnualContext } from '../supabase/functions/_shared/annual-upgrade-rules';
import { annualReplacementExpiry, retireWooviMandate } from '../supabase/functions/_shared/woovi-replacement';
import { nativePushDestination, nativePushOpensExternally } from '../src/lib/native-push-core';

const now = Date.parse('2026-12-11T16:00:00Z');
const day = 86_400_000;
const iso = (days: number) => new Date(now - days * day).toISOString();
const c: AnnualContext = { status: 'active', plan: 'essencial', billing_cycle: 'monthly', contract_active: true, coverage_until: '2026-12-21T16:00:00Z', first_full_paid_at: iso(40), full_paid_count: 2, cycle_key: 'cycle-two', last_activity_at: iso(11), activity_in_cycle: true, session_in_cycle: false, retention_recent: false, active_session: false };

test('somente plano cheio mensal ativo e realmente vigente recebe incentivo', () => {
  expect(annualEligible(c, now)).toBe(true);
  for (const change of [{ status: 'demo' }, { status: 'degustacao' }, { status: 'past_due' }, { status: 'canceling' }, { status: 'canceled' }, { tier: 'lite' }, { tier: 'base' }, { billing_cycle: 'yearly' }, { billing_cycle: 'quarterly' }, { billing_cycle: 'semiannual' }, { contract_active: false }, { coverage_until: iso(1) }, { plan: 'oracoes' }, { retention_recent: true }, { payment_problem: true }]) expect(annualEligible({ ...c, ...change }, now)).toBe(false);
});
test('entrada paga de sete dias e tempo de casa curto não habilitam o anual', () => {
  expect(annualEligible({ ...c, full_paid_count: 0 }, now)).toBe(false);
  expect(annualEligible({ ...c, full_paid_count: 1, first_full_paid_at: iso(29) }, now)).toBe(false);
  expect(annualEligible({ ...c, full_paid_count: 1, first_full_paid_at: iso(30) }, now)).toBe(true);
  expect(annualEligible({ ...c, full_paid_count: 2, first_full_paid_at: iso(29) }, now)).toBe(true);
});
test('push frio aceita onze e doze dias, mas não treze', () => {
  expect(annualInUse(c, now)).toBe(true);
  expect(annualInUse({ ...c, last_activity_at: iso(12) }, now)).toBe(true);
  expect(annualInUse({ ...c, last_activity_at: iso(13) }, now)).toBe(false);
});
test('marco neutro exige atividade recente no ciclo, não encontro concluído', () => {
  const milestone = { ...c, first_full_paid_at: iso(90) };
  expect(annualTrigger(milestone, now)).toBe('calendar');
  expect(annualTrigger({ ...milestone, activity_in_cycle: false, session_in_cycle: true }, now)).toBeNull();
  expect(annualTrigger({ ...milestone, last_activity_at: iso(13) }, now)).toBeNull();
});
test('cada marco aceita exatamente sete dias, incluindo o novo marco de 60', () => {
  for (const mark of [30, 60, 90, 180, 365, 730]) {
    expect(annualTrigger({ ...c, first_full_paid_at: iso(mark - 0.001) }, now)).toBeNull();
    for (let offset = 0; offset < 7; offset++) {
      expect(annualTrigger({ ...c, first_full_paid_at: iso(mark + offset) }, now)).toBe('calendar');
    }
    expect(annualTrigger({ ...c, first_full_paid_at: iso(mark + 6.999) }, now)).toBe('calendar');
    expect(annualTrigger({ ...c, first_full_paid_at: iso(mark + 7) }, now)).toBeNull();
  }
});
test('Ano Novo segue 1–7 de janeiro BRT e exige atividade no ciclo', () => {
  for (const [date, expected] of [
    ['2027-01-01T02:59:59Z', null], ['2027-01-01T03:00:00Z', 'calendar'],
    ['2027-01-08T02:59:59Z', 'calendar'], ['2027-01-08T03:00:00Z', null],
  ] as const) {
    const at = Date.parse(date);
    const holiday = { ...c, first_full_paid_at: new Date(at - 45 * day).toISOString(), last_activity_at: date };
    expect(annualTrigger(holiday, at)).toBe(expected);
    expect(annualTrigger({ ...holiday, activity_in_cycle: false }, at)).toBeNull();
  }
});
test('momento quente usa a atividade validada sem excluir o ritmo quinzenal', () => {
  expect(annualTrigger({ ...c, hot_kind: 'session', hot_at: iso(0), last_activity_at: iso(13) }, now)).toBe('session');
  expect(annualTrigger({ ...c, hot_kind: 'practice', hot_at: iso(0) }, now)).toBe('practice');
  expect(annualTrigger({ ...c, hot_kind: 'journey', hot_at: iso(0) }, now)).toBe('journey');
  expect(annualTrigger({ ...c, hot_kind: 'session', hot_at: iso(1) }, now)).toBeNull();
});
test('véspera da renovação e datas de saúde não são gatilhos', () => {
  expect(annualTrigger({ ...c, coverage_until: new Date(now + 3 * day).toISOString() }, now)).toBeNull();
  for (const date of ['2026-09-10T16:00:00Z', '2026-01-20T16:00:00Z']) expect(annualTrigger({ ...c, first_full_paid_at: new Date(Date.parse(date) - 40 * day).toISOString(), last_activity_at: date }, Date.parse(date))).toBeNull();
});
test('push respeita 22h–08h BRT, encontro em andamento e DND', () => {
  expect(annualPushAllowed(c, now)).toBe(true);
  expect(annualPushAllowed(c, Date.parse('2026-12-12T01:00:00Z'))).toBe(false);
  expect(annualPushAllowed(c, Date.parse('2026-12-11T10:59:00Z'))).toBe(false);
  expect(annualPushAllowed({ ...c, active_session: true }, now)).toBe(false);
  expect(annualPushAllowed({ ...c, dnd_until: new Date(now + day).toISOString() }, now)).toBe(false);
});
test('cadência guarda 21 dias e no máximo um push por ciclo pago', () => {
  expect(annualCadenceAllowed(iso(20), 'old', 'new', null, now)).toBe(false);
  expect(annualCadenceAllowed(iso(21), 'old', 'new', null, now)).toBe(true);
  expect(annualCadenceAllowed(iso(40), 'same', 'same', null, now)).toBe(false);
  expect(annualCadenceAllowed(null, null, 'new', new Date(now + day).toISOString(), now)).toBe(false);
});
test('primeira dispensa silencia 21 dias e segunda silencia 90', () => {
  expect(annualDismissDays(0)).toBe(21);
  expect(annualDismissDays(1)).toBe(90);
});
test('PIX mensal→anual soma o ano a partir da validade já paga', () => {
  expect(annualReplacementExpiry('2026-12-11T16:00:00Z', '2026-12-21T16:00:00Z')).toBe('2027-12-21T16:00:00.000Z');
  expect(annualReplacementExpiry('2026-12-11T16:00:00Z', '2026-12-01T16:00:00Z')).toBe('2027-12-11T16:00:00.000Z');
});
test('replay mantém validade fixa e ano bissexto não pula para março', () => {
  expect(annualReplacementExpiry('2026-12-15T16:00:00Z', '2027-12-21T16:00:00Z', '2027-12-21T16:00:00.000Z')).toBe('2027-12-21T16:00:00.000Z');
  expect(annualReplacementExpiry('2028-02-20T16:00:00Z', '2028-02-29T16:00:00Z')).toBe('2029-02-28T16:00:00.000Z');
});
test('falha remota nunca marca cancelamento concluído, mas protege contrato novo', async () => {
  const writes: Record<string, unknown>[] = [];
  const admin = { from: () => { const q: any = { update: (v: any) => { writes.push(v); return q; }, eq: () => q, then: (resolve: any) => Promise.resolve({ error: null }).then(resolve) }; return q; } };
  expect(await retireWooviMandate(admin, { id: 'old', subscription_id: 'old' }, 'new', async () => ({ ok: false, status: 503 }))).toBe(false);
  expect(writes[0].replaced_by_subscription_id).toBe('new');
  expect(writes[1]).not.toHaveProperty('status');
  expect(writes[1].last_error).toBe('replacement_cancel_pending: HTTP 503');
  expect(await retireWooviMandate(admin, { id: 'old', subscription_id: 'old' }, 'new', async () => ({ ok: true, status: 200 }))).toBe(true);
  expect(writes[3].status).toBe('CANCELADA');
});
test('notificação anual preserva intenção e atribuição e abre fora do Android', () => {
  const path = '/meu-espaco?open_plans=true&annual=true&push=open&type=annual_upgrade';
  expect(nativePushDestination(path)).toBe(path);
  expect(nativePushOpensExternally(path)).toBe(true);
  expect(nativePushOpensExternally('/meu-espaco?open=1&type=new_reply')).toBe(false);
});