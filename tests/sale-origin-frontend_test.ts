import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import ts from "npm:typescript@5.8.3";
import { validateSaleOrigin } from "../supabase/functions/_shared/sale-origin.ts";

const path = (file: string) => new URL(`../${file}`, import.meta.url);
const source = await Deno.readTextFile(path("src/lib/sale-origin.ts"));
const storage = new Map<string, string>();
const location = { pathname: "/v6", search: "?utm_campaign=Ol%C3%A1%2B%7C&fbclid=segredo" };
let unavailable = false;
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
  .replace(/^import[\s\S]*?;\s*/gm, "").replace(/\bexport /g, "");
const api = new Function("getAnonSessionId", "sessionStorage", "window", `${js};return {firstEntryFrom, captureFirstEntry, buildSaleOrigin, getSaleOrigin, cleanLandingSearch, cleanReferrer, FIRST_ENTRY_KEY};`)(
  () => unavailable ? "s_unavailable" : "s_abc_xyz",
  { getItem: (key: string) => { if (unavailable) throw Error("Sem armazenamento"); return storage.get(key) ?? null; }, setItem: (key: string, value: string) => { storage.set(key, value); } },
  { location },
);

Deno.test("montador recodifica acento, +, | e ID de 18 dígitos para o validador real", () => {
  for (const value of ["Campanha Olá", "Olá+direção|hoje", "123456789012345678"]) {
    const first = api.firstEntryFrom("/v6", `?utm_campaign=${encodeURIComponent(value)}`);
    const origin = api.buildSaleOrigin(first, "/v6/checkout", "?src=hero", "s_abc_xyz");
    const valid = validateSaleOrigin(origin);
    assert(valid); assertEquals(valid.utm_campaign, value); assertEquals(valid.src, "hero");
    assertEquals(Object.keys(origin).sort(), ["ad_click", "anon_session_id", "flow", "lp", "src", "utm_campaign"].sort());
    assert(!Object.values(origin).includes(null));
  }
});
Deno.test("query livre, email, token, telefone e percentuais inválidos não entram", () => {
  for (const query of ["utm_campaign=%ZZ", "utm_campaign=cliente%40example.invalid", "utm_campaign=11987654321", "utm_campaign=https%3A%2F%2Fexample.invalid", "utm_campaign=a%3Db%26c", "utm_campaign=www.example.invalid", "utm_campaign=abc%2525"]) {
    const origin = api.buildSaleOrigin(api.firstEntryFrom("/v6", `?${query}&email=a@b.test&token=privado`), "/v6/checkout", "?src=11987654321", "s_abc_xyz");
    assertEquals(origin.utm_campaign, undefined); assertEquals(origin.src, undefined);
    assert(validateSaleOrigin(origin));
    assert(!JSON.stringify(origin).includes("privado"));
  }
});
Deno.test("primeira entrada permanece depois de navegar e id é o mesmo do funil", () => {
  storage.clear(); api.captureFirstEntry("v6");
  const first = storage.get(api.FIRST_ENTRY_KEY);
  location.pathname = "/v2/checkout"; location.search = "?utm_campaign=Outra&src=pricing";
  api.captureFirstEntry();
  assertEquals(storage.get(api.FIRST_ENTRY_KEY), first);
  const result = api.getSaleOrigin(); assertEquals(result.lp, "v6"); assertEquals(result.anon_session_id, "s_abc_xyz");
  assertEquals(validateSaleOrigin(result)?.utm_campaign, "Olá+|"); assertEquals(result.flow, "/v2/checkout");
});
Deno.test("entrada direta no checkout, quiz e orações usam a própria página", () => {
  for (const [page, lp] of [["/v6/checkout", "v6-checkout"], ["/quiz", "quiz"], ["/oracoes", "oracoes"]]) {
    const origin = api.buildSaleOrigin(api.firstEntryFrom(page, ""), page, "", "s_abc_xyz");
    assertEquals(origin.lp, lp); assert(validateSaleOrigin(origin)); assertEquals(origin.ad_click, false);
  }
});
Deno.test("degustação não envia flow e servidor fixa o token; indisponibilidade não bloqueia", () => {
  assertEquals(api.getSaleOrigin(true).flow, undefined);
  assertEquals(validateSaleOrigin(api.getSaleOrigin(true), { internalFlow: "app_degustacao" })?.flow, "app_degustacao");
  unavailable = true; assertEquals(api.getSaleOrigin(), {}); api.captureFirstEntry(); unavailable = false;
  assertEquals(api.buildSaleOrigin(null, undefined, "", "s_unavailable"), {});
  assertEquals(validateSaleOrigin({}, { internalFlow: "app_degustacao" })?.flow, "app_degustacao");
});
Deno.test("limpeza mantém chaves inválidas vazias e só marcadores de clique", () => {
  const cleaned = api.cleanLandingSearch("?utm_campaign=Ol%C3%A1%2B%7C&utm_term=123456789012345678&utm_source=a%40b.test&utm_medium=11987654321&fbclid=segredo&gclid=outro&email=a@b.test&token=privado");
  const q = new URLSearchParams(cleaned);
  assertEquals(q.get("utm_campaign"), "Olá+|"); assertEquals(q.get("utm_term"), "123456789012345678");
  assertEquals(q.get("utm_source"), ""); assertEquals(q.get("utm_medium"), "");
  assertEquals(q.get("fbclid"), "1"); assertEquals(q.get("gclid"), "1");
  assert(!q.has("email")); assert(!q.has("token")); assert(cleaned.length <= 200);
  assertEquals(api.cleanLandingSearch("?email=a@b.test&token=privado&phone=11987654321"), null);
});
Deno.test("marca da migração 0038 idêntica nas queries de campanha e cliques, inclusive inválidas", () => {
  const mark = (query: string | null) => /fbclid|utm_/i.test(query ?? "");
  for (const query of ["?fbclid=segredo", "?gclid=segredo", "?utm_source=a%40b.test", "?utm_campaign=%ZZ", "?utm_campaign=123456789012345678", "?utm_source=", "?email=a@b.test&token=privado", "?utm_campaign=" + "a".repeat(500)]) {
    assertEquals(mark(api.cleanLandingSearch(query)), mark(query.slice(0, 200)), query);
  }
  assertEquals(api.firstEntryFrom("/v6", "?gclid=segredo").ad_click, true);
  assertEquals(api.firstEntryFrom("/v6", "?fbclid=segredo").ad_click, true);
  assertEquals(api.firstEntryFrom("/v6", "?utm_source=meta").ad_click, false);
});
Deno.test("referrer guarda só origem ou null, nunca caminho, contato ou token", () => {
  assertEquals(api.cleanReferrer("https://example.invalid/pessoa?email=a@b.test&token=privado#hash"), "https://example.invalid");
  for (const ref of ["", "inválido", "javascript:alert(1)"]) assertEquals(api.cleanReferrer(ref), null);
});
Deno.test("teto de bytes e query de Unicode longa não invalidam o objeto nem cortam escapes", () => {
  const query = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].map(key => `${key}=${encodeURIComponent("界".repeat(80))}`).join("&");
  const origin = api.buildSaleOrigin(api.firstEntryFrom("/v6", `?${query}`), "/v6/checkout", "?src=hero", "s_abc_xyz");
  assert(validateSaleOrigin(origin)); assert(origin.utm_source);
  const cleaned = api.cleanLandingSearch(`?${query}&fbclid=segredo&gclid=segredo`);
  assert(cleaned.length <= 200); assertEquals(new URLSearchParams(cleaned).get("gclid"), "1");
  assert(!/%[0-9A-F]?$/.test(cleaned));
});
Deno.test("regex legada pode marcar texto em chave proibida: limpeza não inventa campanha", () => {
  const raw = "?token=utm_exemplo";
  assert(/fbclid|utm_/i.test(raw)); assertEquals(api.cleanLandingSearch(raw), null);
});

// Compara AST dos corpos reais com a versão anterior, sem renderizar formulário,
// chamar handlers publicados ou permitir rede. Também executa cada corpo em mocks.
const printer = ts.createPrinter();
function bodies(text: string) {
  const sf = ts.createSourceFile("page.tsx", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const list: { name: string; body: ts.ObjectLiteralExpression; sf: ts.SourceFile }[] = [];
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "invoke") {
      const options = node.arguments[1];
      if (options && ts.isObjectLiteralExpression(options)) {
        const prop = options.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText(sf) === "body") as ts.PropertyAssignment | undefined;
        if (prop && ts.isObjectLiteralExpression(prop.initializer)) list.push({ name: node.arguments[0].getText(sf), body: prop.initializer, sf });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf); return list;
}
function normalize(body: ts.ObjectLiteralExpression, sf: ts.SourceFile, strip: boolean, degPix = false) {
  const props = body.properties.filter(prop => !strip || !prop.getText(sf).includes("sale_origin"))
    .filter(prop => !(strip && degPix && ts.isPropertyAssignment(prop) && prop.name.getText(sf) === "source"));
  return printer.printNode(ts.EmitHint.Expression, ts.factory.updateObjectLiteralExpression(body, props), sf);
}
const baseline = JSON.parse(await Deno.readTextFile(path("tests/fixtures/sale-origin-bodies.json")));
const files = ["src/pages/CheckoutV2.tsx", "src/pages/Oracoes.tsx", "src/components/portal/DegustacaoPlansDialog.tsx"];
for (const file of files) {
  Deno.test(`corpos reais preservados e origem só nas criações autorizadas: ${file}`, async () => {
    const current = bodies(await Deno.readTextFile(path(file)));
    const before = bodies(baseline[file]); assertEquals(current.length, before.length);
    for (let i = 0; i < current.length; i++) {
      const c = current[i], b = before[i], deg = file.includes("Degustacao");
      const changed = c.name === '"create-checkout"' && !c.body.getText(c.sf).includes("warmup: true") || c.name === '"criar-pix-recorrente-woovi"' || c.name === "edgeName";
      assertEquals(normalize(c.body, c.sf, true, deg && c.name.includes("woovi")), normalize(b.body, b.sf, false), `${file} ${i}`);
      assertEquals(c.body.getText(c.sf).includes("sale_origin"), changed);
      if (!changed) continue;
      const bindings = { getSaleOrigin: (internal = false) => api.getSaleOrigin(internal), selectedPlan: "essencial", billingPeriod: "monthly", isMonthlyTrial: true, name: "Fictícia", email: "fixture@example.invalid", phone: "11900000000", cpf: "00000000000", getCheckoutAccessToken: () => "fixture", landingVariant: "v6", ctaSource: "hero", fbp: undefined, fbc: undefined, gaClientId: undefined, pixMode: "subscription", pixGateway: "woovi", pixRequestKey: "fixture", edgeName: "criar-pix-recorrente-woovi", plan: "essencial", cycle: "monthly", profile: { name: "Fictícia", email: "fixture@example.invalid", phone: "11900000000" }, onlyDigits: (v: string) => v.replace(/\D/g, ""), requestKey: { current: "fixture" }, offer: "weekly", digits: "11900000000", c: "00000000000", getFbp: () => undefined, getFbc: () => undefined };
      const evaluate = (body: string) => new Function("b", `const {${Object.keys(bindings).join(",")}}=b; return (${body});`)(bindings);
      const payload = evaluate(c.body.getText(c.sf)), old = evaluate(b.body.getText(b.sf));
      assert(validateSaleOrigin(payload.sale_origin, deg ? { internalFlow: "app_degustacao" } : {}));
      if (deg) { assertEquals(payload.sale_origin.flow, undefined); assertEquals(payload.source, "degustacao"); }
      delete payload.sale_origin; if (deg && c.name.includes("woovi")) delete payload.source;
      assertEquals(payload, old);
      if (c.name === "edgeName") {
        for (const edgeName of ["criar-pix-recorrente-inter", "criar-pix-recorrente-asaas", "criar-pix-asaas"]) {
          const actual = new Function("b", `const {${Object.keys(bindings).join(",")}}=b; return (${c.body.getText(c.sf)});`)({ ...bindings, edgeName });
          assertEquals(actual.sale_origin, undefined);
        }
      }
    }
  });
}
