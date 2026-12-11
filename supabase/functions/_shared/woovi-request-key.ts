// Mantém o histórico financeiro e libera somente a reserva de uma intenção encerrada.
export async function releaseExpiredWooviRequest(admin: any, prior: any, requestKey: string, currentSubscriptionId: string | null = null) {
  const currentContract = currentSubscriptionId && prior.subscription_id === currentSubscriptionId;
  if (!currentContract && (prior.entry_paid_at || prior.mandate_approved_at || prior.access_granted_at ||
      ['ATIVA', 'APROVADA', 'ACTIVE', 'APPROVED'].includes(String(prior.status)))) {
    return 'committed';
  }
  let query = admin.from('woovi_subscriptions')
    .update({ request_key: null }).eq('id', prior.id).eq('request_key', requestKey);
  if (currentContract) {
    // A troca posterior parte do contrato vigente; só a chave sai, não o pagamento ou o mandato.
    query = query.eq('subscription_id', currentSubscriptionId).is('replaced_by_subscription_id', null);
  } else {
    query = query.is('entry_paid_at', null).is('mandate_approved_at', null).is('access_granted_at', null)
      .not('status', 'in', '(ATIVA,APROVADA,ACTIVE,APPROVED)');
  }
  const { data, error } = await query.select('id').maybeSingle();
  if (error) throw error;
  return data ? 'released' : 'concurrent';
}