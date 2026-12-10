import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { recordFirstSaleOrigin, safeMarketingValue, SALE_ORIGIN_MAX_BYTES, validateSaleOrigin, type SaleOrigin, type SaleOriginClient } from "./sale-origin.ts";

const now = new Date("2026-12-11T02:59:59Z");
const id = "00000000-0000-4000-8000-000000000001";
const input = { flow: "/v6/checkout", lp: "v6", anon_session_id: "s_abc123_xyz456", utm_campaign: "Campanha%20Ol%C3%A1", ad_click: true };
const origin = validateSaleOrigin(input, { now })!;

Deno.test("ausente, formato errado, chaves livres e metadados do cliente não viram origem", () => {
  for (const value of [undefined, null, "", [], {}, { url: "https://exemplo.invalid" }, { ...input, version: 9 }, { ...input, gclid: "clique" }, { ...input, recorded_at: now.toISOString() }]) {
    assertEquals(validateSaleOrigin(value, { now }), null);
  }
});
Deno.test("página nova aparece sem catálogo e metadados são gerados pelo servidor", () => {
  const result = validateSaleOrigin({ ...input, flow: "/v10/checkout", lp: "v10" }, { now })!;
  assertEquals(result.flow, "/v10/checkout");
  assertEquals(result.lp, "v10");
  assertEquals(result.utm_campaign, "Campanha Olá");
  assertEquals(result.version, 1);
  assertEquals(result.provenance, "recorded");
  assertEquals(result.recorded_at, "2026-12-11T02:59:59.000Z");
});
Deno.test("páginas e fluxos rejeitam URL, query, traversal e excesso de tamanho", () => {
  for (const flow of ["/v6/checkout?livre=1", "https://exemplo.invalid", "/../checkout", "/" + "a".repeat(49)]) {
    assertEquals(validateSaleOrigin({ ...input, flow }, { now })!.flow, null);
  }
  for (const lp of ["V6", "/v6", "v6?x=1", "a".repeat(17)]) {
    assertEquals(validateSaleOrigin({ ...input, lp }, { now })!.lp, null);
  }
});
Deno.test("token interno só vem do chamador servidor, nunca do campo do cliente", () => {
  assertEquals(validateSaleOrigin({ ...input, flow: "app_degustacao" }, { now })!.flow, null);
  assertEquals(validateSaleOrigin(input, { now, internalFlow: "app_degustacao" })!.flow, "app_degustacao");
});
Deno.test("sessão anônima estrita; fallback indisponível é nulo", () => {
  for (const anon_session_id of ["s_unavailable", "s_nome_email@x", "visitante", "s_abc", "s_ABC_xyz", "s_" + "a".repeat(17) + "_abc"]) {
    assertEquals(validateSaleOrigin({ ...input, anon_session_id }, { now })!.anon_session_id, null);
  }
  assertEquals(origin.anon_session_id, input.anon_session_id);
});
Deno.test("campanhas aceitam acentos, espaços, separadores e IDs de 15+ dígitos", () => {
  for (const value of ["Ol%C3%A1%20Aura", "Lançamento - mobile | feed + stories: v6/(teste)", "120000000000000001", "123456789012345", "campanha_120000000000000001"]) {
    assertEquals(safeMarketingValue(value), decodeURIComponent(value));
  }
});
Deno.test("e-mail, URL, telefone e CPF com ou sem máscara não são guardados", () => {
  for (const value of ["pessoa@example.invalid", "https://exemplo.invalid", "www.exemplo.invalid", "5511999999999", "(11) 99999-9999", "123.456.789-00", "12345678901", "999999999", "12345678901234", "campanha_12345678901", "x=y", "x&y", "x?y"]) {
    assertEquals(safeMarketingValue(value), null, value);
  }
});
Deno.test("decodifica uma vez, sem transformar dupla codificação em informação livre", () => {
  assertEquals(safeMarketingValue("Ol%C3%A1%20Aura"), "Olá Aura");
  assertEquals(safeMarketingValue("%2540pessoa"), null);
  assertEquals(safeMarketingValue("%40pessoa"), null);
  assertEquals(safeMarketingValue("%ZZ"), null);
  assertEquals(safeMarketingValue("x%26y"), null);
  assertEquals(safeMarketingValue("a%2Bb"), "a+b");
});
Deno.test("valores nunca são truncados; limites de UTM, src e controles", () => {
  assertEquals(safeMarketingValue("a".repeat(80)), "a".repeat(80));
  assertEquals(safeMarketingValue("a".repeat(81)), null);
  assertEquals(safeMarketingValue("a".repeat(32), 32), "a".repeat(32));
  assertEquals(safeMarketingValue("a".repeat(33), 32), null);
  assertEquals(safeMarketingValue("a\nb"), null);
  assertEquals(safeMarketingValue("a\u0000b"), null);
});
Deno.test("booleano estrito e campos inválidos isolados não apagam campos válidos", () => {
  const result = validateSaleOrigin({ ...input, ad_click: "true", utm_source: "pessoa@example.invalid" }, { now })!;
  assertEquals(result.ad_click, null);
  assertEquals(result.utm_source, null);
  assertEquals(result.flow, input.flow);
  assertEquals(validateSaleOrigin({ ...input, ad_click: false }, { now })!.ad_click, false);
});
Deno.test("tamanho total em bytes é limitado inclusive com campanhas multibyte", () => {
  const result = validateSaleOrigin({ ...input, utm_source: "漢".repeat(80), utm_medium: "漢".repeat(80), utm_campaign: "漢".repeat(80), utm_content: "漢".repeat(80), utm_term: "漢".repeat(80), src: "漢".repeat(32) }, { now });
  assertEquals(result, null);
  assert(new TextEncoder().encode(JSON.stringify(origin)).length <= SALE_ORIGIN_MAX_BYTES);
});

function mockClient(initial: SaleOrigin | null = null, failure: "error" | "throw" | null = null) {
  let stored = initial;
  let calls = 0;
  const client: SaleOriginClient = {
    from(table) {
      assertEquals(table, "checkout_sessions");
      calls++;
      return { update(patch) {
        assertEquals(Object.keys(patch), ["sale_origin"]);
        return { eq(column, value) {
          assertEquals([column, value], ["id", id]);
          return { is(column, value) {
            assertEquals([column, value], ["sale_origin", null]);
            return { async select(columns) {
              assertEquals(columns, "id");
              if (failure === "throw") throw Error("Falha simulada");
              if (failure === "error") return { data: null, error: { message: "Falha simulada" } };
              if (stored) return { data: [], error: null };
              stored = patch.sale_origin;
              return { data: [{ id }], error: null };
            } };
          } };
        } };
      } };
    },
  };
  return { client, stored: () => stored, calls: () => calls };
}
Deno.test("sem origem ou id inválido não há sequer tentativa de leitura/gravação", async () => {
  const f = mockClient();
  assertEquals(await recordFirstSaleOrigin(f.client, id, null), "empty");
  assertEquals(await recordFirstSaleOrigin(f.client, "id livre", origin), "invalid_id");
  assertEquals(f.calls(), 0);
});
Deno.test("primeira origem não é substituída por retry, troca de tela ou concorrência", async () => {
  const f = mockClient();
  const next = validateSaleOrigin({ ...input, lp: "v10" }, { now })!;
  const results = await Promise.all([recordFirstSaleOrigin(f.client, id, origin), recordFirstSaleOrigin(f.client, id, next)]);
  assertEquals(results, ["written", "already_set_or_missing"]);
  assertEquals(f.stored(), origin);
  assertEquals(await recordFirstSaleOrigin(f.client, id, next), "already_set_or_missing");
  assertEquals(f.stored(), origin);
});
Deno.test("falha de contexto é devolvida sem rejeição nem chamada a provedor", async () => {
  for (const failure of ["error", "throw"] as const) {
    const f = mockClient(null, failure);
    assertEquals(await recordFirstSaleOrigin(f.client, id, origin), "failed");
    assertEquals(f.stored(), null);
  }
});