import { annualEligible, annualTrigger, annualPushAllowed, annualInUse, type AnnualContext } from './annual-upgrade-rules.ts';
import { PIX_PLAN_PRICES } from './pix-plan-prices.ts';
import { sendPushToUser } from './push-notifications.ts';
import { evaluateNotificationPersonalization } from './notification-personalization.ts';

export async function readAnnualContext(admin: any, userId: string): Promise<AnnualContext | null> {
  const { data, error } = await admin.rpc('annual_upgrade_context', { _user_id: userId });
  if (error) throw error;
  return data;
}

export async function readAnnualOffer(admin: any, userId: string) {
  const context = await readAnnualContext(admin, userId);
  if (!annualEligible(context) || (!annualInUse(context!) && !context?.hot_kind)) return { eligible: false, offer: null };
  const { data, error } = await admin.rpc('manage_annual_upgrade', {
    _user_id: userId, _action: 'get', _plan: context!.plan,
    _trigger: annualTrigger(context!), _cycle: context!.cycle_key, _hot_at: context!.hot_at,
  });
  if (error) throw error;
  return { eligible: !data?.suppressed, offer: data?.offer?.plan === context!.plan ? data.offer : null, plan: context!.plan };
}

export function annualPushCopy(plan: string) {
  const prices = PIX_PLAN_PRICES[plan];
  if (!prices) throw new Error('Plano anual indisponível');
  const monthly = (prices.yearly / 1200).toFixed(2).replace('.', ',');
  const percent = Math.round((1 - prices.yearly / 12 / prices.monthly) * 100);
  return { title: `Seu ano com a Aura por R$ ${monthly}/mês`, body: `Plano Anual com ${percent}% de desconto. Veja no seu espaço.` };
}

export async function scanAnnualOffers(admin: any, afterId?: string) {
  let query = admin.from('profiles').select('user_id').eq('status', 'active').eq('billing_cycle', 'monthly').is('plan_tier', null)
    .in('plan', ['essencial', 'direcao', 'transformacao']).order('user_id').limit(20);
  if (afterId) query = query.gt('user_id', afterId);
  const { data, error } = await query;
  if (error) throw error;
  // Dois contextos por vez mantêm a rodada pequena, sem competir com a conversa.
  for (let i = 0; i < (data || []).length; i += 2) {
    await Promise.all(data.slice(i, i + 2).map((p: { user_id: string }) => readAnnualOffer(admin, p.user_id)));
  }
  if (data?.length === 20) {
    const { error } = await admin.from('scheduled_tasks').insert({ user_id: data[19].user_id, task_type: 'annual_upgrade_scan', execute_at: new Date(Date.now() + 60_000).toISOString(), status: 'pending', payload: { after_id: data[19].user_id } });
    if (error) throw error;
  }
  return data?.length || 0;
}

export async function deliverAnnualPush(admin: any, userId: string, offerId: string) {
  const { data: offer, error } = await admin.from('annual_upgrade_offers').select('*').eq('id', offerId).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!offer || offer.push_status !== 'pending') return;
  const c = await readAnnualContext(admin, userId);
  const suppress = async () => {
    const { error } = await admin.from('annual_upgrade_offers').update({ push_status: 'suppressed' }).eq('id', offerId).eq('push_status', 'pending');
    if (error) throw error;
  };
  if (!annualEligible(c) || !annualInUse(c!) || offer.plan !== c!.plan || offer.dismissed_at || Date.parse(offer.expires_at) <= Date.now()) return suppress();
  // Não interromper sessão, silêncio noturno, DND ou outra notificação não urgente.
  const personal = await evaluateNotificationPersonalization(admin, { userId, category: 'engagement', priority: 'low' });
  if (!annualPushAllowed(c!) || !personal.allowed) {
    const now = new Date();
    const next = new Date(now.getTime() + 3_600_000);
    const hour = new Date(next.getTime() - 3 * 3_600_000).getUTCHours();
    if (hour < 8 || hour >= 22) {
      next.setUTCHours(11, 0, 0, 0);
      if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
    }
    if (next.getTime() >= Date.parse(offer.expires_at)) return suppress();
    const { error } = await admin.from('scheduled_tasks').insert({ user_id: userId, task_type: 'annual_upgrade_push', execute_at: next.toISOString(), status: 'pending', payload: { offer_id: offerId } });
    if (error) throw error;
    return;
  }
  const { data: claimed, error: claimError } = await admin.rpc('manage_annual_upgrade', { _user_id: userId, _action: 'claim_push', _offer_id: offerId, _cycle: c!.cycle_key });
  if (claimError) throw claimError;
  if (!claimed) return suppress();
  const path = '/meu-espaco?open_plans=true&annual=true';
  const { data: delivery, error: deliveryError } = await admin.from('notification_deliveries').insert({ user_id: userId, idempotency_key: `${userId}:annual:${offerId}`, category: 'engagement', notification_type: 'annual_upgrade', priority: 'low', status: 'pending', path, expires_at: offer.expires_at, metadata: { privacy_safe: true } }).select('id').single();
  if (deliveryError) throw deliveryError;
  try {
    const result = await sendPushToUser(admin, userId, { ...annualPushCopy(c!.plan), path, type: 'annual_upgrade', deliveryId: delivery.id });
    const status = result.sent > 0 ? 'sent' : result.reason === 'delivery_failed' ? 'failed' : 'suppressed';
    const { error: updateError } = await admin.from('annual_upgrade_offers').update({ push_status: status }).eq('id', offerId);
    if (updateError) throw updateError;
    await admin.from('notification_deliveries').update({ status, selected_channel: result.sent > 0 ? 'push' : 'none', metadata: { privacy_safe: true, reason: result.reason || null, ...result.diagnostics } }).eq('id', delivery.id);
  } catch (error) {
    await admin.from('annual_upgrade_offers').update({ push_status: 'failed' }).eq('id', offerId);
    await admin.from('notification_deliveries').update({ status: 'failed', selected_channel: 'none' }).eq('id', delivery.id);
    throw error;
  }
}