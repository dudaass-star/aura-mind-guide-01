import { authenticateCronRequest } from '../_shared/cron-auth.ts';
export async function authorizeCleanup(req: Request, dryRun: boolean,
  verifyAdmin: (token: string) => Promise<'admin' | 'user' | 'invalid'>,
  cronAuth = authenticateCronRequest): Promise<number | null> {
  const cron = cronAuth(req);
  if (!cron) return null;
  if (cron.status !== 401) return cron.status;
  const token = /^Bearer ([^\s,]+)$/.exec(req.headers.get('Authorization') || '')?.[1];
  if (!token) return 401;
  try {
    const role = await verifyAdmin(token);
    if (role === 'invalid') return 401;
    if (role !== 'admin' || !dryRun) return 403;
    return null;
  } catch { return 401; }
}
