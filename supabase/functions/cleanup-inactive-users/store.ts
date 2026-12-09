import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import { allPages, type Profile } from './policy.ts';
import type { Store } from './cleanup.ts';
const fields = 'id,user_id,status,created_at,updated_at,trial_started_at,last_message_date,last_user_message_at,taster_paid_at,email,asaas_customer_id';
export function createStore(db: SupabaseClient): Store {
  const check = <T>(r: { data: T; error: unknown }): T => { if (r.error) throw new Error('Falha de leitura'); return r.data; };
  const exists = async (table: string, column: string, value: string) =>
    (check(await db.from(table).select('id').eq(column, value).limit(1)) || []).length > 0;
  return {
    trials: () => allPages<Profile>(async (from, to) => check(await db.from('profiles').select(fields)
      .eq('status', 'trial').order('id').range(from, to)) as Profile[]),
    inbound: async userId => {
      const rows = check(await db.from('messages').select('created_at').eq('user_id', userId)
        .eq('role', 'user').order('created_at', { ascending: false }).limit(1));
      return rows?.[0]?.created_at || null;
    },
    financiallyProtected: async p => {
      // Qualquer vínculo financeiro é conservadoramente preservado, mesmo ainda não pago.
      if (!p.user_id || !p.email?.trim() || p.taster_paid_at || p.asaas_customer_id) return true;
      for (const table of ['woovi_charges', 'woovi_subscriptions', 'asaas_payments', 'asaas_pix_authorizations', 'inter_pix_charges', 'inter_pix_recurrences']) {
        if (await exists(table, 'user_id', p.id)) return true;
      }
      if (await exists('dunning_attempts', 'profile_user_id', p.user_id)) return true;
      const offers = check(await db.from('retention_offers').select('id').eq('profile_user_id', p.user_id)
        .eq('gateway', 'stripe').limit(1));
      if (offers?.length) return true;
      const snapshots = await allPages<Record<string, unknown>>(async (from, to) => check(await db.from('admin_billing_provider_snapshots')
        .select('installments').eq('provider', 'stripe').order('id').range(from, to)) || []);
      const email = p.email.trim().toLowerCase();
      const matches = (value: unknown): boolean => {
        if (Array.isArray(value)) return value.some(matches);
        if (!value || typeof value !== 'object') return false;
        const row = value as Record<string, unknown>;
        if (row.user_id === p.user_id || row.profile_user_id === p.user_id ||
          [row.email, row.customer_email].some(e => typeof e === 'string' && e.toLowerCase() === email)) return true;
        return Object.values(row).some(matches);
      };
      return snapshots.some(matches);
    },
    fresh: async id => check(await db.from('profiles').select(fields).eq('id', id).maybeSingle()) as Profile | null,
    remove: async p => {
      // A condição protege mudanças concorrentes do perfil; nunca remover por telefone.
      let query = db.from('profiles').delete().eq('id', p.id).eq('user_id', p.user_id!).eq('status', 'trial').eq('updated_at', p.updated_at);
      query = p.last_user_message_at ? query.eq('last_user_message_at', p.last_user_message_at) : query.is('last_user_message_at', null);
      query = p.last_message_date ? query.eq('last_message_date', p.last_message_date) : query.is('last_message_date', null);
      return (check(await query.select('id')) || []).length === 1;
    },
  };
}
