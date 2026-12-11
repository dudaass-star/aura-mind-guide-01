import { QueryClient } from '@tanstack/react-query';
import { vi, describe, it, expect } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { adminAnalyticsCache, adminAnalyticsKeys } from './admin-analytics-cache';
describe('Cache analítico admin', () => {
  it('reutiliza por 30 minutos, expira e atualiza explicitamente', async () => {
    vi.useFakeTimers();
    const client = new QueryClient();
    const read = vi.fn(async () => 42);
    const options = { queryKey: ['forecast-source', 'admin'], queryFn: read, ...adminAnalyticsCache };
    await client.fetchQuery(options);
    await client.fetchQuery(options);
    expect(read).toHaveBeenCalledTimes(1);
    await client.invalidateQueries({ queryKey: options.queryKey });
    await client.fetchQuery(options);
    expect(read).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(30 * 60 * 1000 + 1);
    await client.fetchQuery(options);
    expect(read).toHaveBeenCalledTimes(3);
    client.clear(); vi.useRealTimers();
  });
  it('não aplica a política às filas operacionais', () => {
    for (const key of ['recovery-inbox', 'recovery-inbox-counts', 'recovery-selected', 'admin-users', 'admin-messages', 'support']) expect(adminAnalyticsKeys).not.toContain(key);
    expect(adminAnalyticsKeys).toContain('recovery-conversion');
  });
});
