import { eligibleWinback, cancellationEnd, winbackSegment, winbackStage, winbackTier } from './winback-policy.ts';
export async function readWinbackContext(db: any, userId: string, allowNews = false) {
  const { data: profile, error } = await db.from('profiles').select('id,user_id,name,phone,email,status,plan,plan_tier,billing_cycle,card_gateway,canceled_at,plan_expires_at,payment_failed_at,converted_at,last_user_message_at,winback_opted_out_at,winback_d3_sent_at,winback_d14_sent_at,winback_d30_sent_at').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!profile || !eligibleWinback(profile)) return null;
  const { data: entitled, error: accessError } = await db.rpc('has_portal_entitlement', { _user_id: userId });
  if (accessError) throw accessError;
  if (entitled) return null;
  let feedbackQuery = db.from('cancellation_feedback').select('reason,created_at').eq('user_id', userId).in('action_taken', ['cancel', 'canceled', 'canceled_immediate_unpaid']).order('created_at', { ascending: false }).limit(1);
  if (profile.converted_at) feedbackQuery = feedbackQuery.gte('created_at', profile.converted_at);
  const { data: feedback, error: feedbackError } = await feedbackQuery.maybeSingle();
  if (feedbackError) throw feedbackError;
  const segment = winbackSegment(feedback?.reason || null, Boolean(profile.payment_failed_at));
  if (segment === 'excluded' && !allowNews) return null;
  // Não confundir autorização ainda aguardando aprovação com cancelamento definitivo.
  if (profile.card_gateway === 'woovi') {
    const { data: mandate, error: mandateError } = await db.from('woovi_subscriptions').select('status').eq('user_id', profile.id).is('replaced_by_subscription_id', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (mandateError) throw mandateError;
    if (!mandate || !['CANCELADA', 'REJEITADA'].includes(mandate.status)) return null;
  }
  const stage = winbackStage(profile);
  return { profile, segment, stage, tier: winbackTier(stage, segment, profile.card_gateway || ''), end: cancellationEnd(profile) };
}
