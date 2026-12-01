import { authenticateCronRequest } from '../_shared/cron-auth.ts';

// A chave pública nunca autoriza envios; administradores seguem limitados ao dry_run.
export function isTrustedWinbackRequest(request: Request, service: string): boolean {
  if (service && request.headers.get('Authorization') === `Bearer ${service}`) return true;
  return authenticateCronRequest(request) === null;
}