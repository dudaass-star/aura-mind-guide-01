import { test, expect } from 'bun:test';
import ts from 'typescript';
import { releaseExpiredWooviRequest } from '../supabase/functions/_shared/woovi-request-key';

const key = 'reauthorize:fixture:';
function fixture(prior: any, concurrent = false) {
  const writes: any[] = [];
  const admin = { from: () => {
    let updating = false;
    const q: any = { select: () => q, eq: () => q, is: () => q, not: () => q,
      update: (v: any) => { updating = true; writes.push(v); return q; },
      maybeSingle: async () => ({ error: null, data: updating ? concurrent ? null : { id: prior.id } : prior }) };
    return q;
  } };
  return { admin, writes };
}
async function actualReservation(prior: any, concurrent = false, billing = 'yearly', source: string | null = null) {
  const fileSource = await Bun.file('supabase/functions/criar-pix-recorrente-woovi/index.ts').text();
  const block = fileSource.slice(fileSource.indexOf('let priorIntent:'), fileSource.indexOf('    const now = new Date();', fileSource.indexOf('let priorIntent:')));
  const code = ts.transpileModule('async function runReservation(){'+block+';return {newAttempt:!priorIntent,reconciling:!!priorIntent};}', { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  const f = fixture(prior, concurrent);
  const run = new Function('supabase','requestKey','plan','billing','amountCents','releaseExpiredWooviRequest','json','isReauth','deferReplacement','previousSubscriptionId',code+';return runReservation();');
  const result = await run(f.admin, key, 'essencial', billing, 11880, releaseExpiredWooviRequest, (body: any, status=200) => ({body,status}),true,true,source);
  return {result,writes:f.writes};
}
const expired = { id:'old',creation_status:'completed',status:'CRIADA',plan:'essencial',billing_period:'yearly',value_cents:11880,qr_payload:'fixture',subscription_id:'old',qr_expires_at:'2020-01-01T00:00:00Z' };

test('handler real permite nova tentativa após expiração sem apagar histórico', async () => {
  const h = await actualReservation(expired);
  expect(h.result.newAttempt).toBe(true);
  expect(h.writes).toEqual([{request_key:null}]);
});
test('handler real reutiliza QR válido e não altera reserva', async () => {
  const h = await actualReservation({...expired,qr_expires_at:'2099-01-01T00:00:00Z'});
  expect(h.result.body.reused).toBe(true);expect(h.writes).toEqual([]);
});
test('handler real recusa nova intenção enquanto outro QR incompatível segue válido', async () => {
  const h = await actualReservation({...expired,qr_expires_at:'2099-01-01T00:00:00Z',billing_period:'monthly'});
  expect(h.result.status).toBe(409);expect(h.writes).toEqual([]);
});
test('handler real nunca libera autorização paga ou aprovada', async () => {
  for (const change of [{entry_paid_at:'2026-12-11'},{mandate_approved_at:'2026-12-11'},{access_granted_at:'2026-12-11'},{status:'APROVADA'}]) {
    const h=await actualReservation({...expired,...change});expect(h.result.status).toBe(409);expect(h.writes).toEqual([]);
  }
});
test('concorrência não prossegue quando outra requisição já liberou a reserva',async()=>{
  const h=await actualReservation(expired,true);expect(h.result.status).toBe(409);
});
test('reconciliação preserva identificadores da tentativa financeira inconclusa',async()=>{
  const h=await actualReservation({...expired,creation_status:'reconciling'});
  expect(h.result.reconciling).toBe(true);expect(h.writes).toEqual([]);
});

test('troca posterior libera chave do contrato vigente sem cancelar nem apagar pagamento',async()=>{
  const h=await actualReservation({...expired,status:'ATIVA',entry_paid_at:'2026-12-11',qr_expires_at:'2099-01-01T00:00:00Z'},false,'yearly','old');
  expect(h.result.newAttempt).toBe(true);expect(h.writes).toEqual([{request_key:null}]);
});
