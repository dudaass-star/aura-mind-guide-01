// A fronteira é o pagamento do próprio mandato, nunca uma reconciliação tardia.
export async function recoveryPaymentBoundary(db: any, mandate: any): Promise<string> {
  const { data, error } = await db.from('woovi_charges').select('paid_at').eq('subscription_id', mandate.subscription_id).not('paid_at', 'is', null).order('paid_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  const paid = [mandate.entry_paid_at,data?.paid_at].filter(Boolean).map((at: string)=>Date.parse(at));
  return new Date(paid.length ? Math.max(...paid) : Date.parse(mandate.created_at || '1970-01-01')).toISOString();
}
export function recoveryAlreadyHandled(at: string | null, boundary: string) { return !!at && Date.parse(at) > Date.parse(boundary); }
export async function enqueueWooviRecovery(db: any, task: any): Promise<boolean> {
  const { data, error } = await db.rpc('enqueue_woovi_recovery', { _user_id: task.user_id, _subscription_id: task.payload.subscription_id, _execute_at: task.execute_at, _payload: task.payload });
  if (error) throw error;
  return data === true;
}
export async function voluntarilyCanceled(db: any, profile: any): Promise<boolean> {
  if (['canceling', 'canceled_by_user'].includes(profile?.status)) return true;
  let q = db.from('cancellation_feedback').select('created_at,action_taken').eq('user_id', profile.user_id);
  if (profile.converted_at) q = q.gte('created_at', profile.converted_at);
  const { data, error } = await q.order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return !!data && ['cancel','canceled','canceled_immediate_unpaid'].includes(data.action_taken);
}
