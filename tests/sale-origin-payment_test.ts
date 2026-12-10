import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import ts from "npm:typescript@5.8.3";
import { validateSaleOrigin, recordFirstSaleOrigin, type SaleOrigin } from "../supabase/functions/_shared/sale-origin.ts";

// Executa o handler real transpilado. Toda dependência externa é substituída;
// nenhuma função publicada, credencial real ou rede financeira é acessada.
const id = "00000000-0000-4000-8000-000000000001";
const origin = { flow: "/v6/checkout", lp: "v6", anon_session_id: "s_abc_xyz", utm_campaign: "Campanha%20Ol%C3%A1" };
const base = { plan: "essencial", billing: "monthly", name: "Pessoa Fictícia", email: "fixture@example.invalid", phone: "11900000000", cpf: "52998224725", paymentMethod: "card" };
type Kind = "create-checkout" | "criar-pix-recorrente-woovi";
type Options = { failure?: boolean; missingId?: boolean; initial?: SaleOrigin; claim?: boolean; reused?: boolean; persistFailure?: boolean };

async function harness(kind: Kind, options: Options = {}) {
  const provider: unknown[] = [], critical: unknown[] = [], writes: SaleOrigin[] = [], warnings: string[] = [], claims: unknown[] = [];
  const tasks: Promise<unknown>[] = [];
  let handler!: (request: Request) => Promise<Response>;
  let stored = options.initial ?? null;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const previous = { id, subscription_id: "previous", creation_status: "completed", customer_name: base.name, customer_email: base.email, customer_phone: base.phone, customer_cpf: base.cpf, plan: base.plan, billing_period: base.billing, is_trial: false };
  function query(table: string) {
    let op = "read", payload: any = null;
    const filters: unknown[] = [];
    const q: any = {
      select() { return q; }, insert(value: any) { op = "insert"; payload = value; return q; },
      update(value: any) { op = "update"; payload = value; return q; }, delete() { op = "delete"; return q; },
      eq(...args: unknown[]) { filters.push(["eq", ...args]); return q; }, is(...args: unknown[]) { filters.push(["is", ...args]); return q; },
      gte(...args: unknown[]) { filters.push(["gte", ...args]); return q; },
      in() { return q; }, not() { return q; }, or() { return q; }, limit() { return q; }, order() { return q; },
      async maybeSingle() { return finish(true); },
      then(resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) { return finish(false).then(resolve, reject); },
    };
    async function finish(single: boolean) {
      if (payload?.sale_origin) {
        assertEquals(table, "checkout_sessions");
        assertEquals(Object.keys(payload), ["sale_origin"]);
        assertEquals(filters, [["eq", "id", id], ["is", "sale_origin", null]]);
        await gate;
        if (options.failure) return { data: null, error: { message: "Não deve aparecer no log" } };
        if (stored) return { data: [], error: null };
        stored = payload.sale_origin; writes.push(stored!);
        return { data: [{ id }], error: null };
      }
      critical.push({ table, op, payload, filters });
      if (options.persistFailure && table === "woovi_subscriptions" && payload?.creation_status === "completed") return { data: null, error: { message: "Falha simulada" } };
      if (table === "checkout_sessions" && op === "insert") return { data: options.missingId ? null : { id }, error: null };
      if (table === "user_portal_tokens") return { data: { user_id: "user_fixture" }, error: null };
      if (table === "profiles" && single && filters.some((f: any) => f[1] === "user_id")) return { data: { id: "profile_fixture", user_id: "user_fixture", ...base }, error: null };
      if (table === "woovi_subscriptions" && single && filters.some((f: any) => f[1] === "subscription_id")) return { data: previous, error: null };
      if (options.reused && table === "woovi_subscriptions" && single && filters.some((f: any) => f[1] === "request_key")) return { data: { ...previous, value_cents: 2990, qr_payload: "qr_fixture", qr_expires_at: "2026-12-12T00:00:00Z", status: "AGUARDANDO" }, error: null };
      return { data: single ? null : [], error: null };
    }
    return q;
  }
  const client = { from: query };
  class StripeMock {
    constructor(...args: unknown[]) { provider.push(["Stripe", ...args]); }
    customers = {
      search: (...args: unknown[]) => { provider.push(["customers.search", ...args]); return Promise.resolve({ data: [] }); },
      list: (...args: unknown[]) => { provider.push(["customers.list", ...args]); return Promise.resolve({ data: [] }); },
      create: (...args: unknown[]) => { provider.push(["customers.create", ...args]); return Promise.resolve({ id: "cus_fixture" }); },
      update: (...args: unknown[]) => { provider.push(["customers.update", ...args]); return Promise.resolve({}); },
    };
    subscriptions = { list: (...args: unknown[]) => { provider.push(["subscriptions.list", ...args]); return Promise.resolve({ data: [] }); } };
    checkout = { sessions: {
      create: (...args: unknown[]) => { provider.push(["sessions.create", ...args]); return Promise.resolve({ id: "cs_fixture", url: "https://fixture.invalid", client_secret: "cs_fixture_secret" }); },
      update: (...args: unknown[]) => { provider.push(["sessions.update", ...args]); return Promise.resolve({}); },
    } };
  }
  let uuid = 0;
  const fixed = new Date("2026-12-10T18:32:00Z").getTime();
  class FixedDate extends Date { constructor(value?: any) { super(value ?? fixed); } static override now() { return fixed; } }
  const wooviFetch = (...args: unknown[]) => { provider.push(["wooviFetch", ...args]); return Promise.resolve({ ok: true, status: 200, data: null, raw: "" }); };
  const bindings: Record<string, unknown> = {
    serve: (fn: typeof handler) => { handler = fn; }, Stripe: StripeMock, createClient: () => client,
    getPhoneVariations: (phone: string) => [phone], saveMetaIdentity: async () => {},
    isCheckoutAccessToken: () => false, saveCheckoutAccessClaim: async (_client: unknown, claim: unknown) => { claims.push(claim); return options.claim ? "claim_fixture" : null; },
    validateSaleOrigin, recordFirstSaleOrigin,
    offerValueCents: (_tier: string, price: number) => price, retentionBillingCycle: (_tier: string, period: string) => period,
    PRICES: { essencial: { monthly: 2990, yearly: 11880 } }, offerIsPayable: () => true, retentionTerms: () => null, SUPPORT_OFFER_COLUMNS: "*",
    QRCode: { toString: async () => "<svg/>" }, wooviFetch,
    brtDate: (date: Date) => new Date(date.getTime() - 3 * 3600000).toISOString().slice(0, 10), WOOVI_FREQUENCY: { monthly: "MONTHLY", yearly: "ANNUALLY" },
    normalizeMandateStatus: () => "AGUARDANDO", MANDATE_ACTIVE_STATUSES: ["ATIVA"],
    composeQr: () => "qr_fixture", extractWooviUrl: () => "fixture.invalid/rec/test",
    buildFixedPixRecurringOptions: (journey: string) => ({ journey }),
    createWithWooviReconciliation: async (fetcher: typeof wooviFetch, config: any) => {
      const result = await fetcher(config.createPath, { method: "POST", body: JSON.stringify(config.body) });
      return { outcome: "created", response: { ...result, data: config.createPath.includes("subscriptions")
        ? { subscription: { globalID: "sub_fixture", value: config.body.value, pixRecurring: { emv: "qr_fixture" } } }
        : { charge: { brCode: "qr_fixture" } } } };
    },
    testEnv: { get: (key: string) => key === "STRIPE_SECRET_KEY" ? undefined : key.includes("PRICE") ? "price_fixture" : "fixture" },
    testGlobal: { EdgeRuntime: { waitUntil: (task: Promise<unknown>) => { tasks.push(task); } } },
    testCrypto: { randomUUID: () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}` },
    Date: FixedDate, fetch: () => { throw Error("Rede proibida no teste"); },
    console: { log() {}, info() {}, warn: (...args: unknown[]) => { warnings.push(args.join(" ")); }, error() {} },
  };
  if (kind === "create-checkout") bindings.testEnv = { get: (key: string) => key.includes("PRICE") ? "price_fixture" : "fixture" };
  const source = await Deno.readTextFile(new URL(`../supabase/functions/${kind}/index.ts`, import.meta.url));
  const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
    .replace(/^import[\s\S]*?;\s*/gm, "").replace(/^export \{\};?$/gm, "").replace(/\bDeno\.serve\(/g, "serve(").replace(/\bDeno\.env/g, "testEnv")
    .replace(/\bglobalThis\b/g, "testGlobal").replace(/\bcrypto\./g, "testCrypto.");
  const execute = new Function("bindings", `const {${Object.keys(bindings).join(",")}} = bindings;\n${js}`);
  execute(bindings);
  assert(handler, "O handler real deve ser registrado sem iniciar servidor");
  return { async run(body: Record<string, unknown>) {
    const response = await handler(new Request("https://fixture.invalid", { method: "POST", headers: { "Content-Type": "application/json", authorization: "Bearer fixture" }, body: JSON.stringify(body) }));
    const text = await response.text();
    return { status: response.status, headers: [...response.headers], body: JSON.parse(text) };
  }, provider, critical, writes, warnings, claims, tasks, stored: () => stored,
  async drain() { release(); await Promise.all(tasks); } };
}

for (const kind of ["create-checkout", "criar-pix-recorrente-woovi"] as const) {
  for (const variant of kind === "create-checkout" ? [{ embedded: true }, {}, { prewarm: true, embedded: true }, { embedded: true, nativeCard: true }, { trial: true }] : [{}, { billing: "yearly" }]) {
    Deno.test(`${kind}: provedor, preço, ordem, quantidade, persistência e resposta idênticos ${JSON.stringify(variant)}`, async () => {
      const a = await harness(kind, { claim: true }), b = await harness(kind, { claim: true });
      assertEquals(await a.run({ ...base, ...variant }), await b.run({ ...base, ...variant, sale_origin: origin }));
      assertEquals(a.provider, b.provider); assertEquals(a.critical, b.critical); assertEquals(a.claims, b.claims);
      assertEquals(b.writes.length, 0, "A resposta não aguarda update");
      await a.drain(); await b.drain();
      assertEquals(b.writes.length, 1); assertEquals(b.stored()!.flow, "/v6/checkout");
      assertEquals(JSON.stringify(b.provider).includes("sale_origin"), false);
    });
  }
  Deno.test(`${kind}: ausente, inválido e chave extra não escrevem e não mudam compra`, async () => {
    const baseline = await harness(kind); const expected = await baseline.run(base); await baseline.drain();
    for (const value of [undefined, null, "inválido", [], {}, { flow: "app_degustacao" }, { flow: "url_invalida" }, { ...origin, extra: "proibido" }]) {
      const h = await harness(kind); assertEquals(await h.run({ ...base, sale_origin: value }), expected); await h.drain();
      assertEquals(h.provider, baseline.provider); assertEquals(h.critical, baseline.critical); assertEquals(h.writes, []);
    }
  });
  Deno.test(`${kind}: falha só gera log técnico e resposta não espera gravação`, async () => {
    const a = await harness(kind), b = await harness(kind, { failure: true });
    assertEquals(await a.run(base), await b.run({ ...base, sale_origin: origin }));
    assertEquals(b.tasks.length, 1); await a.drain(); await b.drain();
    assertEquals(b.writes, []); assertEquals(b.warnings, [`[${kind}][sale-origin] write_failed`]);
    assertEquals(a.provider, b.provider);
  });
  Deno.test(`${kind}: primeira origem preservada e linha inexistente não é inferida`, async () => {
    const initial = validateSaleOrigin({ ...origin, lp: "v2" })!;
    const h = await harness(kind, { initial }); await h.run({ ...base, sale_origin: origin }); await h.drain();
    assertEquals(h.stored(), initial); assertEquals(h.writes, []);
    const missing = await harness(kind, { missingId: true }); await missing.run({ ...base, sale_origin: origin }); await missing.drain();
    assertEquals(missing.tasks.length, 0); assertEquals(missing.writes, []);
  });
  Deno.test(`${kind}: degustação fixa flow pelo source e mantém provedor e resposta`, async () => {
    const a = await harness(kind), b = await harness(kind);
    assertEquals(await a.run({ ...base, source: "degustacao", embedded: true }), await b.run({ ...base, source: "degustacao", embedded: true, sale_origin: { ...origin, flow: "/oracoes" } }));
    await a.drain(); await b.drain(); assertEquals(a.provider, b.provider); assertEquals(b.stored()!.flow, "app_degustacao");
  });
}
Deno.test("cartão: fallback mantém dedup e sem vínculo exato não grava; warmup não cria", async () => {
  for (const variant of [{ fallback: true }, { warmup: true }]) {
    const a = await harness("create-checkout"), b = await harness("create-checkout");
    assertEquals(await a.run({ ...base, ...variant }), await b.run({ ...base, ...variant, sale_origin: origin }));
    await a.drain(); await b.drain(); assertEquals(a.provider, b.provider); assertEquals(a.critical, b.critical);
    assertEquals(b.tasks.length, 0); assertEquals(b.writes, []);
    assertEquals(b.critical.filter((c: any) => c.table === "checkout_sessions" && c.op === "insert"), []);
  }
});
Deno.test("PIX: reauthorize e recovery_replace não agendam origem e preservam chamadas", async () => {
  for (const mode of ["reauthorize", "recovery_replace"]) {
    const a = await harness("criar-pix-recorrente-woovi"), b = await harness("criar-pix-recorrente-woovi");
    const input = { ...base, mode, token: "token_fixture", previousSubscriptionId: "previous" };
    const ra = await a.run(input), rb = await b.run({ ...input, sale_origin: origin });
    assertEquals(ra.status, 200); assertEquals(ra, rb); await a.drain(); await b.drain();
    assertEquals(a.provider, b.provider); assertEquals(a.critical, b.critical); assertEquals(b.tasks.length, 0);
  }
});
Deno.test("PIX: compensação por falha crítica continua intacta e não agenda origem", async () => {
  const a = await harness("criar-pix-recorrente-woovi", { persistFailure: true }), b = await harness("criar-pix-recorrente-woovi", { persistFailure: true });
  const ra = await a.run(base), rb = await b.run({ ...base, sale_origin: origin });
  assertEquals(ra.status, 500); assertEquals(ra, rb); await a.drain(); await b.drain();
  assertEquals(a.provider, b.provider); assertEquals(a.critical, b.critical); assertEquals(b.tasks.length, 0);
  assert(a.provider.some((call: any) => call[1].endsWith("/cancel")));
});
Deno.test("validações existentes continuam recusando pedidos inválidos sem depender da origem", async () => {
  for (const kind of ["create-checkout", "criar-pix-recorrente-woovi"] as const) {
    const a = await harness(kind), b = await harness(kind);
    const input = { ...base, plan: "inexistente" };
    const ra = await a.run(input), rb = await b.run({ ...input, sale_origin: origin });
    assertEquals(ra.status, 400); assertEquals(ra, rb); await a.drain(); await b.drain();
    assertEquals(a.provider, b.provider); assertEquals(b.tasks, []);
  }
});
Deno.test("PIX: QR reutilizado sem id exato de checkout não ganha leitura ou gravação adicional", async () => {
  const a = await harness("criar-pix-recorrente-woovi", { reused: true }), b = await harness("criar-pix-recorrente-woovi", { reused: true });
  const input = { ...base, requestKey: "fixture_request_key_1234" };
  const ra = await a.run(input), rb = await b.run({ ...input, sale_origin: origin });
  assertEquals(ra.status, 200); assertEquals(ra.body.reused, true); assertEquals(ra, rb);
  await a.drain(); await b.drain(); assertEquals(a.provider, b.provider); assertEquals(a.critical, b.critical); assertEquals(b.tasks, []);
});
