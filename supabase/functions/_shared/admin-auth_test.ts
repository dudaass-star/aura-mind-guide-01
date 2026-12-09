import { isServiceRoleRequest, requireAdminOrServiceRole } from "./admin-auth.ts";

function assertEquals(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`Esperado ${JSON.stringify(expected)}, recebido ${JSON.stringify(actual)}`);
  }
}

const request = (authorization?: string) => new Request("https://example.test", {
  headers: authorization ? { Authorization: authorization } : {},
});

Deno.test("aceita somente a service role exata como credencial interna", () => {
  assertEquals(isServiceRoleRequest(request("Bearer servico-interno"), "servico-interno"), true);
  assertEquals(isServiceRoleRequest(request("Bearer chave-publica"), "servico-interno"), false);
  assertEquals(isServiceRoleRequest(request(), "servico-interno"), false);
});

Deno.test("recusa chamada sem login antes de qualquer consulta", async () => {
  const response = await requireAdminOrServiceRole(request(), { "Access-Control-Allow-Origin": "*" });
  assertEquals(response?.status, 401);
  assertEquals(await response?.json(), { error: "Unauthorized" });
});
