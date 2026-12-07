import { test, expect } from 'bun:test';
import { canRunWooviTask } from '../supabase/functions/execute-scheduled-tasks/woovi-task-policy';
import { hasPaidAccessMismatch, unsupportedDraftDates } from '../supabase/functions/support-agent/draft-integrity';

const mandate = { user_id: 'perfil', status: 'ATIVA', replaced_by_subscription_id: null };
test('mandato antigo não executa recuperação após migração para cartão', () => {
  expect(canRunWooviTask({ id: 'perfil', card_gateway: 'stripe' }, mandate)).toBe(false);
});
test('mandato substituído não executa recuperação', () => {
  expect(canRunWooviTask({ id: 'perfil', card_gateway: 'woovi' }, { ...mandate, replaced_by_subscription_id: 'novo' })).toBe(false);
});
test('mandato cancelado não executa recuperação', () => {
  expect(canRunWooviTask({ id: 'perfil', card_gateway: 'woovi' }, { ...mandate, status: 'CANCELADA' })).toBe(false);
});
test('recuperação válida continua permitida apenas ao dono do mandato', () => {
  expect(canRunWooviTask({ id: 'perfil', card_gateway: 'woovi' }, mandate)).toBe(true);
  expect(canRunWooviTask({ id: 'outro', card_gateway: 'woovi' }, mandate)).toBe(false);
});
test('mandato aguardando autorização preserva somente a recuperação específica', () => {
  const pending = { ...mandate, status: 'CRIADA' };
  expect(canRunWooviTask({ id: 'perfil', card_gateway: 'woovi' }, pending)).toBe(false);
  expect(canRunWooviTask({ id: 'perfil', card_gateway: 'woovi' }, pending, true)).toBe(true);
});
const now = Date.parse('2026-12-07T17:00:00Z');
const context = {
  profile: { status: 'canceled' },
  stripe: { subscriptions: [{ status: 'active', latest_invoice_id: 'fatura', current_period_end: Date.parse('2026-12-21T17:41:21Z') / 1000 }], invoices: [{ id: 'fatura', status: 'paid', amount_paid: 2990, created_at_brt: '21/11/2026, 14:41 BRT' }] },
};
test('pagamento vigente com perfil bloqueado exige análise de liberação, não diagnóstico de login', () => {
  expect(hasPaidAccessMismatch(context, now)).toBe(true);
  expect(hasPaidAccessMismatch({ ...context, profile: { status: 'active' } }, now)).toBe(false);
  expect(hasPaidAccessMismatch(context, Date.parse('2027-01-01T00:00:00Z'))).toBe(false);
});
test('pagamento de outro contrato não comprova vigência paga', () => {
  expect(hasPaidAccessMismatch({ ...context, stripe: { ...context.stripe, invoices: [{ id: 'antiga', status: 'paid', amount_paid: 2990 }] } }, now)).toBe(false);
});
test('rascunho rejeita o ano inventado e aceita a data comprovada', () => {
  expect(unsupportedDraftDates('Pago em 21/11/2024', context)).toEqual(['21/11/2024']);
  expect(unsupportedDraftDates('Pago em 21/11/2026', context)).toEqual([]);
});