import { test, expect } from 'bun:test';
import { eligibleWinback, winbackStage, winbackSegment, winbackTier, canFallback } from '../supabase/functions/_shared/winback-policy';
const now = Date.parse('2026-12-01T17:00:00Z');
const profile = { status: 'canceled', canceled_at: '2026-11-01T17:00:00Z', plan_expires_at: '2026-11-02T17:00:00Z' };
test('retentativas e período pago não entram no resgate', () => {
  expect(eligibleWinback({ ...profile, status: 'past_due' }, now)).toBe(false);
  expect(eligibleWinback({ ...profile, plan_expires_at: '2026-12-02T00:00:00Z' }, now)).toBe(false);
  expect(eligibleWinback(profile, now)).toBe(true);
});
test('D+3, D+14 e D+30 contam do fim do acesso', () => {
  expect(winbackStage(profile, Date.parse(profile.plan_expires_at) + 3 * 86400000)).toBe('d3');
  expect(winbackStage(profile, Date.parse(profile.plan_expires_at) + 14 * 86400000)).toBe('d14');
  expect(winbackStage(profile, Date.parse(profile.plan_expires_at) + 30 * 86400000)).toBe('d30');
});
test('saída voluntária prevalece sobre falha antiga', () => { expect(winbackSegment('not_using', true)).toBe('time'); });
test('insatisfação e opt-out não recebem promoções', () => {
  expect(winbackSegment('not_satisfied', true)).toBe('excluded');
  expect(eligibleWinback({ ...profile, winback_opted_out_at: '2026-11-03' }, now)).toBe(false);
});
test('involuntário mantém valor integral D+3 e D+14; Lite só D+30', () => {
  expect(winbackTier('d3', 'involuntary', 'woovi')).toBe('full');
  expect(winbackTier('d14', 'involuntary', 'woovi')).toBe('full');
  expect(winbackTier('d30', 'involuntary', 'woovi')).toBe('lite');
});
test('voluntário recebe desconto permanente no cartão e no PIX', () => {
  expect(winbackTier('d14', 'price', 'stripe')).toBe('discount_30');
  expect(winbackTier('d14', 'price', 'woovi')).toBe('discount_30');
});
test('WhatsApp aguarda 48h e não duplica contato após abertura ou interação', () => {
  const sent = new Date(now - 48 * 3600000).toISOString();
  expect(canFallback(sent, false, null, now)).toBe(true);
  expect(canFallback(sent, true, null, now)).toBe(false);
  expect(canFallback(sent, false, new Date(now - 1000).toISOString(), now)).toBe(false);
  expect(canFallback(new Date(now - 47 * 3600000).toISOString(), false, null, now)).toBe(false);
});

test('tempo e retorno posterior recebem o mesmo desconto D+14 nos provedores disponíveis', () => {
  for (const gateway of ['stripe', 'woovi']) {
    expect(winbackTier('d14', 'time', gateway)).toBe('discount_30');
    expect(winbackTier('d14', 'later', gateway)).toBe('discount_30');
  }
  expect(winbackTier('d14', 'price', 'asaas')).toBe('full');
});
