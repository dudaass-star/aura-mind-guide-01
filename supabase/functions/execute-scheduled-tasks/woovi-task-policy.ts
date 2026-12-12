// Uma tarefa antiga nunca governa o contrato atual do cliente.
export function canRunWooviTask(
  profile: { id?: string; card_gateway?: string | null } | null,
  mandate: { user_id?: string; status?: string; replaced_by_subscription_id?: string | null } | null,
  allowPending = false,
): boolean {
  return !!profile && !!mandate && mandate.user_id === profile.id
    && (!profile.card_gateway || profile.card_gateway === 'woovi')
    && !mandate.replaced_by_subscription_id
    && (['APROVADA', 'ATIVA'].includes(String(mandate.status).toUpperCase())
      || (allowPending && ['CRIADA', 'PENDENTE'].includes(String(mandate.status).toUpperCase())));
}
// Somente oferta e conclusão local podem tratar um mandato perdido; nunca novo débito.
export function canRunLostMandateTask(profile: any, mandate: any, taskType: string, voluntary: boolean): boolean {
  return !voluntary && ['woovi_recovery_offer','woovi_recovery_final'].includes(taskType)
    && !!profile && !!mandate && profile.id === mandate.user_id
    && (!profile.card_gateway || profile.card_gateway === 'woovi')
    && !mandate.replaced_by_subscription_id && !!mandate.mandate_approved_at
    && ['REJEITADA','CANCELADA'].includes(String(mandate.status).toUpperCase());
}
