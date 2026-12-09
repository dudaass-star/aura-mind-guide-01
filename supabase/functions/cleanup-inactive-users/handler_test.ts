import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
let handler: (req: Request) => Promise<Response>;
const serve = Deno.serve;
Deno.serve = ((fn: typeof handler) => {
  handler = fn;
  return {} as never;
}) as unknown as typeof Deno.serve;
Deno.env.set("SUPABASE_URL", "https://cleanup-test.invalid");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-service");
Deno.env.set("SUPABASE_ANON_KEY", "test-anon");
Deno.env.set("LOVABLE_CRON_SECRET", "test-managed");
await import("./index.ts");
Deno.serve = serve;
Deno.test("handler: dry_run padrão true, candidato antigo sem escrita", async () => {
  const original = globalThis.fetch;
  let writes = 0;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ||
      (input instanceof Request ? input.method : "GET");
    const readingRpc = url.includes("/rpc/data_retention_schema") ||
      url.includes("/rpc/data_retention_queue_items") ||
      url.includes("/storage/v1/object/list/");
    if (!["GET", "HEAD"].includes(method) && !readingRpc) {
      writes++;
      return new Response("{}", { status: 500 });
    }
    let rows: unknown = [];
    if (url.includes("/profiles?")) {
      rows = [{
        id: "simulated-profile",
        user_id: "simulated-user",
        status: "trial",
        created_at: "2020-01-01T00:00Z",
        updated_at: "2020-01-01T00:00Z",
        trial_started_at: null,
        last_message_date: null,
        last_user_message_at: null,
        taster_paid_at: null,
        email: "lead@example.invalid",
        asaas_customer_id: null,
      }];
    } else if (url.includes("/rpc/data_retention_schema")) {
      rows = { profiles: {} };
    } else if (
      url.includes("/data_retention_states?") && url.includes("subject_key=eq.")
    ) rows = null;
    else if (
      !url.includes("/rest/v1/") && !url.includes("/storage/v1/object/list/")
    ) return new Response("{}", { status: 500 });
    return new Response(JSON.stringify(rows), {
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  try {
    const response = await handler(
      new Request("https://handler.invalid", {
        method: "POST",
        headers: { Authorization: "Bearer test-managed" },
        body: "{}",
      }),
    );
    assertEquals(response.status, 200);
    const result = await response.json();
    assertEquals(result.dry_run, true);
    assertEquals(result.candidates, 1);
    assertEquals(result.breakdown.old_canceled, 0);
    assertEquals(result.deleted, 0);
    assertEquals(writes, 0);
  } finally {
    globalThis.fetch = original;
  }
});
Deno.test("handler: anônimo e token legado não acessam tabelas", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (() => {
    calls++;
    throw Error("Rede proibida");
  }) as typeof fetch;
  try {
    for (const token of [null, "legacy"]) {
      const response = await handler(
        new Request("https://handler.invalid", {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: "{}",
        }),
      );
      assertEquals(response.status, 401);
    }
    assertEquals(calls, 0);
  } finally {
    globalThis.fetch = original;
  }
});
Deno.test("handler: corpo inválido não executa limpeza", async () => {
  for (
    const body of ['{"dry_run":"false"}', '{"unexpected":true}', "not-json"]
  ) {
    const response = await handler(
      new Request("https://handler.invalid", {
        method: "POST",
        headers: { Authorization: "Bearer test-managed" },
        body,
      }),
    );
    assertEquals(response.status, 400);
  }
});
Deno.test("handler: falha de leitura não retorna falso sucesso", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response('{"message":"simulado"}', {
      status: 500,
      headers: { "Content-Type": "application/json" },
    })) as typeof fetch;
  try {
    const response = await handler(
      new Request("https://handler.invalid", {
        method: "POST",
        headers: { Authorization: "Bearer test-managed" },
        body: '{"dry_run":true}',
      }),
    );
    assertEquals(response.status, 500);
    assertEquals((await response.json()).deleted, 0);
  } finally {
    globalThis.fetch = original;
  }
});
