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