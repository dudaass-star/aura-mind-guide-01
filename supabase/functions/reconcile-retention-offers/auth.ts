import { authenticateCronRequest } from '../_shared/cron-auth.ts';

export async function authorizeReconciliation(request: Request, dryRun: boolean,
  verifyAdmin: (token: string) => Promise<boolean>, cronAuth = authenticateCronRequest): Promise<number | null> {
  const header = request.headers.get('Authorization') || '';
  if (cronAuth(request) === null) return null;
  const token = /^Bearer ([^\s,]+)$/.exec(header)?.[1];
  if (!token || !dryRun) return 401;
  try { return await verifyAdmin(token) ? null : 403; }
  catch { return 401; }
}
