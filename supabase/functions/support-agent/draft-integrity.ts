type SupportContext = {
  profile?: { status?: string; plan_expires_at?: string | null };
  stripe?: { subscriptions?: Array<{ status?: string; current_period_end?: number | null; latest_invoice_id?: string | null }>; invoices?: Array<{ id?: string; status?: string; amount_paid?: number }> };
};

// Datas são conferidas contra o contexto inteiro, sem substituir anos inventados.
export function unsupportedDraftDates(draft: string, context: unknown): string[] {
  const allowed = new Set<string>();
  function visit(value: unknown) {
    if (typeof value === 'string') {
      for (const match of value.matchAll(/\b\d{2}\/\d{2}\/\d{4}\b/g)) allowed.add(match[0]);
      if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
        const date = new Date(value);
        if (Number.isFinite(date.getTime())) allowed.add(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(date));
      }
    } else if (value && typeof value === 'object') {
      for (const child of Object.values(value)) visit(child);
    }
  }
  visit(context);
  return [...draft.matchAll(/\b\d{2}\/\d{2}\/\d{4}\b/g)].map(m => m[0]).filter(date => !allowed.has(date));
}

export function hasPaidAccessMismatch(context: SupportContext, now = Date.now()): boolean {
  if (!['canceled', 'inactive', 'trial_expired'].includes(context.profile?.status || '')) return false;
  return !!context.stripe?.subscriptions?.some(s => s.status === 'active' && Number(s.current_period_end) * 1000 > now
    && !!s.latest_invoice_id && context.stripe?.invoices?.some(i => i.id === s.latest_invoice_id && i.status === 'paid' && Number(i.amount_paid) > 0));
}