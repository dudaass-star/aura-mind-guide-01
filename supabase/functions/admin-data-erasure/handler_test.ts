import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
Deno.env.set("SUPABASE_URL", "https://erasure-test.invalid");
Deno.env.set("SUPABASE_ANON_KEY", "test-anon");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-service");
const serve = Deno.serve;
Deno.serve = (() => ({})) as unknown as typeof Deno.serve;
const { handler } = await import("./index.ts");
Deno.serve = serve;
Deno.test("exclusão admin: sem login não consulta dados nem envia", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (() => {
    calls++;
    throw Error("Rede proibida");
  }) as typeof fetch;
  try {
    const response = await handler(
      new Request("https://test.invalid", { method: "POST", body: "{}" }),
    );
    assertEquals(response.status, 401);
    assertEquals(calls, 0);
  } finally {
    globalThis.fetch = original;
  }
});
Deno.test("exclusão admin: token inválido não passa para leitura de clientes", async () => {
  const original = globalThis.fetch;
  let reads = 0;
  globalThis.fetch = (async (input) => {
    if (String(input).includes("/rest/v1/")) reads++;
    return new Response("{}", { status: 401 });
  }) as typeof fetch;
  try {
    const response = await handler(
      new Request("https://test.invalid", {
        method: "POST",
        headers: { Authorization: "Bearer invalid" },
        body: "{}",
      }),
    );
    assertEquals(response.status, 401);
    assertEquals(reads, 0);
  } finally {
    globalThis.fetch = original;
  }
});
Deno.test("exclusão admin: preflight não tem efeito", async () => {
  assertEquals(
    (await handler(new Request("https://test.invalid", { method: "OPTIONS" })))
      .status,
    200,
  );
  assertEquals(
    (await handler(new Request("https://test.invalid", { method: "GET" })))
      .status,
    405,
  );
});

Deno.test("exclusão admin: não-admin recusado antes dos dados de cliente", async () => {
  const { verifyErasureAdmin } = await import("./auth.ts");
  let calls = 0;
  const auth = {
    auth: {
      getClaims: async () => ({
        data: { claims: { sub: "simulated-user" } },
        error: null,
      }),
    },
    rpc: async () => {
      calls++;
      return { data: false, error: null };
    },
  };
  assertEquals(await verifyErasureAdmin(auth, "simulated-token"), {
    status: 403,
  });
  assertEquals(calls, 1);
});
Deno.test("exclusão admin: papel validado com cliente do chamador", async () => {
  const { verifyErasureAdmin } = await import("./auth.ts");
  const auth = {
    auth: {
      getClaims: async () => ({
        data: { claims: { sub: "simulated-admin" } },
        error: null,
      }),
    },
    rpc: async () => ({ data: true, error: null }),
  };
  assertEquals(await verifyErasureAdmin(auth, "simulated-token"), {
    status: 200,
    uid: "simulated-admin",
  });
});
