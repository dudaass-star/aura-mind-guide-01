import { test, expect } from 'bun:test';
import ts from 'typescript';
import { z } from 'zod';
import { annualReplacementExpiry } from '../supabase/functions/_shared/woovi-replacement';

const userId = '00000000-0000-4000-8000-000000000001';
async function annualHandler(valid: boolean) {
  let handler!: (req: Request) => Promise<Response>;
  const calls: any[] = [];
  const source = await Bun.file('supabase/functions/annual-upgrade/index.ts').text();
  const code = ts.transpileModule(source.replace(/^import .*;\n/gm, ''), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  const client = { auth: { getClaims: async () => ({ data: valid ? { claims: { sub: userId } } : null, error: valid ? null : new Error('invalid') }) }, rpc: async (_: string, args: any) => { calls.push(args); return { data: { dismissed: true }, error: null }; } };
  new Function('Deno','createClient','corsHeaders','z','authenticateCronRequest','readAnnualOffer','scanAnnualOffers','readAnnualContext','annualEligible', code)(
    { env: { get: () => 'fictional-only' }, serve: (h: typeof handler) => { handler = h; } }, () => client,
    { 'Access-Control-Allow-Origin': '*' }, z, () => new Response('Unauthorized', { status: 401 }),
    async (_: unknown, uid: string) => { calls.push({ uid }); return { eligible: false, offer: null }; }, async () => { throw new Error('Must not scan'); }, async () => null, () => false,
  );
  return { handler, calls };
}
const request = (body: unknown, token?: string) => new Request('https://fixture.invalid', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });

test('handler real recusa anônimo e JWT inválido antes de consultar ofertas', async () => {
  const h = await annualHandler(false);
  const a = await h.handler(request({ action: 'get' })); expect(a.status).toBe(401); await a.text();
  const b = await h.handler(request({ action: 'get' }, 'invalid')); expect(b.status).toBe(401); await b.text();
  expect(h.calls).toEqual([]);
});
test('identidade vem do JWT e corpo não aceita dono fornecido pelo cliente', async () => {
  const h = await annualHandler(true);
  const a = await h.handler(request({ action: 'dismiss', offerId: userId, userId: 'another' }, 'valid')); expect(a.status).toBe(400); await a.text();
  const b = await h.handler(request({ action: 'dismiss', offerId: userId }, 'valid')); expect(b.status).toBe(200); await b.text();
  expect(h.calls).toEqual([{ _user_id: userId, _action: 'dismiss', _offer_id: userId }]);
});
test('campanha não aceita JWT de usuário para varrer ou enviar', async () => {
  const h = await annualHandler(true);
  const response = await h.handler(request({ action: 'campaign' }, 'valid')); expect(response.status).toBe(401); await response.text();
  expect(h.calls).toEqual([]);
});

async function activateFixture(first: boolean, currentCycle: string, target: string | null = null) {
  const source = await Bun.file('supabase/functions/webhook-woovi/index.ts').text();
  const ast = ts.createSourceFile('webhook.ts', source, ts.ScriptTarget.Latest, true);
  const fn = ast.statements.find((n): n is ts.FunctionDeclaration => ts.isFunctionDeclaration(n) && n.name?.text === 'activateAccess')!;
  const code = ts.transpileModule(fn.getText(ast), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  const writes: { table: string; value: any }[] = [];
  const profile = { id: 'profile', user_id: userId, plan: 'essencial', status: 'active', plan_expires_at: '2026-12-21T16:00:00Z', billing_cycle: currentCycle, card_gateway: 'woovi' };
  const client = { from: (table: string) => {
    const q: any = { select: () => q, eq: () => q, or: () => q, in: () => q, limit: () => q,
      update: (value: any) => { writes.push({ table, value }); return q; }, insert: () => q, upsert: () => q,
      maybeSingle: async () => ({ data: profile }), then: (resolve: any) => Promise.resolve({ error: null }).then(resolve) };
    return q;
  } };
  const addMonths = (date: Date, months: number) => { const d = new Date(date); d.setUTCMonth(d.getUTCMonth() + months); return d; };
  const noop = async () => undefined;
  const activate = new Function('annualReplacementExpiry','normalizeBrazilianPhone','addDaysUTC','addMonths','TRIAL_DAYS','CYCLE_MONTHS','PLAN_SESSIONS','markCheckoutAccessPaidByReference','fireSubscribeConversion','brtDate','fireMetaCapiPurchase','sendWelcomeWhatsApp',`${code}; return activateAccess;`)(annualReplacementExpiry, (s: string) => s, (d: Date, days: number) => new Date(d.getTime() + days * 86400000), addMonths, 7, { yearly: 12 }, { essencial: 2 }, noop, noop, (d: Date) => d.toISOString().slice(0, 10), noop, noop);
  const ok = await activate(client, { id: 'new', user_id: 'profile', plan: 'essencial', billing_period: 'yearly', subscription_id: 'new', is_trial: false, replacement_from_subscription_id: 'old', replacement_paid_until: '2026-12-21T16:00:00Z', replacement_access_until: target }, { isFirstPayment: first, valueCents: 11880, eventId: 'fictional', paidAt: '2026-12-11T16:00:00Z' });
  return { ok, writes };
}
test('ativação real preserva saldo na primeira anual e fixa resultado para replay', async () => {
  const first = await activateFixture(true, 'monthly'); expect(first.ok).toBe(true);
  const coverage = first.writes.find(w => w.table === 'profiles' && w.value.plan_expires_at)!;
  expect(coverage.value.plan_expires_at).toBe('2027-12-21T16:00:00.000Z');
  expect(first.writes.find(w => w.value.replacement_access_until)?.value.replacement_access_until).toBe('2027-12-21T16:00:00.000Z');
  const replay = await activateFixture(true, 'yearly', coverage.value.plan_expires_at); expect(replay.ok).toBe(true);
  expect(replay.writes.find(w => w.value.plan_expires_at)?.value.plan_expires_at).toBe(coverage.value.plan_expires_at);
});
test('renovação posterior mantém cálculo comum, sem somar saldo da migração de novo', async () => {
  const regular = await activateFixture(false, 'yearly'); expect(regular.ok).toBe(true);
  expect(regular.writes.find(w => w.value.plan_expires_at)?.value.plan_expires_at).toBe('2027-12-11T16:00:00.000Z');
  expect(regular.writes.some(w => w.value.replacement_access_until)).toBe(false);
});