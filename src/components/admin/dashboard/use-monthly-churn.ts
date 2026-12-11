import { adminAnalyticsCache } from '@/lib/admin-analytics-cache';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface MonthlyChurnMonth {
  month: string;
  recStartBase: number;
  recNew: number;
  recExposed: number;
  recLost: number;
  recUncertain: number;
  recRate: number | null;
  base: number | null;
  lost: number | null;
  rate: number | null;
  voluntary: number | null;
  involuntary: number | null;
  unknown: number | null;
  trialBase: number | null;
  recurringBase: number | null;
  trialLost: number | null;
  recurringLost: number | null;
  uncertain: number;
  status: string;
}

export interface MonthlyChurnData {
  version: number;
  months: MonthlyChurnMonth[];
  warnings: string[];
  providerUpdatedAt: string | null;
}

export function useMonthlyChurn() {
  return useQuery({
    queryKey: ['admin-monthly-churn', 6],
    ...adminAnalyticsCache,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('admin-monthly-churn', { body: {} });
      if (error || data?.error) throw new Error('Não foi possível carregar o churn.');
      if (data?.version !== 6) throw new Error('A nova base do churn ainda está sendo disponibilizada.');
      return data as MonthlyChurnData;
    },
  });
}
