/** Saldo pago da troca mensal→anual; valor fixo impede empilhar dias no replay. */
export function annualReplacementExpiry(paidAt: string, paidUntil: string, existingTarget?: string | null): string {
  if (existingTarget && Number.isFinite(Date.parse(existingTarget))) return existingTarget;
  const base = new Date(Math.max(Date.parse(paidAt), Date.parse(paidUntil)));
  const day = base.getUTCDate();
  base.setUTCDate(1);
  base.setUTCFullYear(base.getUTCFullYear() + 1);
  const lastDay = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
  base.setUTCDate(Math.min(day, lastDay));
  return base.toISOString();
}

export async function retireWooviMandate(admin: any, old: { id: string; subscription_id: string }, replacementId: string, cancel: () => Promise<{ ok: boolean; status: number }>): Promise<boolean> {
  // Primeiro protege o perfil de pagamentos atrasados e de tarefas do contrato antigo.
  const marked = await admin.from('woovi_subscriptions').update({ replaced_by_subscription_id: replacementId, last_error: 'replacement_cancel_pending' }).eq('id', old.id);
  if (marked.error) throw marked.error;
  let result: { ok: boolean; status: number };
  try { result = await cancel(); } catch { result = { ok: false, status: 0 }; }
  const updated = await admin.from('woovi_subscriptions').update(result.ok
    ? { status: 'CANCELADA', last_error: `substituído pelo mandato ${replacementId}` }
    : { last_error: `replacement_cancel_pending: HTTP ${result.status}` }).eq('id', old.id).eq('replaced_by_subscription_id', replacementId);
  if (updated.error) throw updated.error;
  if (!result.ok) console.error(`[woovi] cancelamento pendente do mandato substituído ${old.subscription_id}`);
  return result.ok;
}