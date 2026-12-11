import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export const adminAnalyticsCache = {
  staleTime: 30 * 60 * 1000,
  gcTime: 30 * 60 * 1000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
};
export const adminAnalyticsKeys = ['forecast-source', 'admin-engagement-metrics', 'admin-churn-diagnosis', 'admin-checkout-recovery-summary', 'admin-capi-coverage', 'admin-business-dashboard', 'admin-monthly-churn', 'admin-metrics-daily', 'admin-revenue-daily-history', 'admin-retention-people', 'billing-retention-conversion', 'recovery-conversion'];

// Só análises; as filas operacionais mantêm suas opções de atualização.
export function AdminAnalyticsCacheBoundary() {
  const client = useQueryClient();
  useEffect(() => {
    let owner: string | null | undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user.id ?? null;
      if (owner !== undefined && owner !== next) {
        const filters = { predicate: (query: { queryKey: readonly unknown[] }) => adminAnalyticsKeys.includes(String(query.queryKey[0])) };
        void client.cancelQueries(filters);
        client.removeQueries(filters);
      }
      owner = next;
    });
    return () => subscription.unsubscribe();
  }, [client]);
  return null;
}
