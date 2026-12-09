import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { buildPlan, finishManifest, runRetention } from "./engine.ts";
import { makeStore, type Store } from "./store.ts";
const old = {
  id: "p",
  user_id: "u",
  status: "trial",
  created_at: "2020-01-01T00:00:00Z",
  updated_at: "2020-01-01T00:00:00Z",
  email: "lead@example.invalid",
};
function fixture(profile = old, overrides: Record<string, unknown> = {}) {
  let writes = 0;
  const db = {
    rpc: async () => ({ data: [], error: null }),
    from: () => {
      writes++;
      throw Error("Escrita proibida");
    },
    storage: {
      from: () => ({
        remove: async () => {
          writes++;
          throw Error("Escrita proibida");
        },
      }),
    },
  };
  const store = {
    db,
    profiles: async () => [profile],
    schema: async () => ({ profiles: {} }),
    state: async () => null,
    inbound: async () => [],
    older: async () => [],
    storage: async () => [],
    read: async () => [],
    ...overrides,
  } as unknown as Store;
  return { store, writes: () => writes };
}
Deno.test("dry-run do motor real: candidato antigo, nenhuma escrita", async () => {
  const f = fixture();
  const result = await runRetention(
    f.store,
    true,
    new Date("2026-12-09T23:00Z"),
  );
  assertEquals(result.success, true);
  assertEquals(result.breakdown.unpaid_12m, 1);
  assertEquals(result.deleted, 0);
  assertEquals(f.writes(), 0);
});
Deno.test("falha de leitura preserva e não apresenta falso sucesso", async () => {
  const f = fixture(old, {
    read: async (table: string) => {
      if (table === "messages") throw Error("simulado");
      return [];
    },
  });
  const result = await runRetention(f.store, true);
  assertEquals(result.success, false);
  assertEquals(result.candidates, 0);
  assertEquals(f.writes(), 0);
});
Deno.test("pagamento local impede exclusão de lead sem perfil", async () => {
  const target = { email: "lead@example.invalid", created_at: "2020-01-01" };
  const f = fixture(old, {
    read: async (table: string) =>
      table === "asaas_payments"
        ? [{
          id: "pay",
          customer_email: target.email,
          paid_at: "2020-01-02",
          amount_cents: 100,
        }]
        : [],
  });
  const plan = await buildPlan(f.store, target, "unpaid_12m", [], {
    profiles: {},
  });
  assertEquals(
    plan.blocked.includes(
      "Pagamento ou vínculo financeiro; não é lead comprovadamente nunca pagante",
    ),
    true,
  );
  assertEquals(f.writes(), 0);
});
Deno.test("tomada de identidade ambígua bloqueia todas as operações", async () => {
  const f = fixture();
  const plan = await buildPlan(f.store, old, "requested", [old, {
    ...old,
    id: "other",
  }], { profiles: {} });
  assertEquals(
    plan.blocked.includes("Identidade ausente ou ambígua; preservar"),
    true,
  );
  assertEquals(f.writes(), 0);
});
Deno.test("arquivos remanescentes: retorno interrompe remoção", async () => {
  const f = fixture(old, { read: async () => [{ ...old, status: "active" }] });
  await assertRejects(
    () =>
      finishManifest(f.store, "state", {
        database_done: true,
        kind: "content_12m",
        profile: old,
        files: [{ bucket: "chat-audios", name: "u/file" }],
      }),
    Error,
    "Cliente voltou",
  );
  assertEquals(f.writes(), 0);
});
Deno.test("storage: falha mantém manifesto e não declara conclusão", async () => {
  const f = fixture(old, {
    read: async () => [{ ...old, status: "canceled" }],
  });
  await assertRejects(() =>
    finishManifest(f.store, "state", {
      database_done: true,
      kind: "content_12m",
      profile: old,
      files: [{ bucket: "chat-audios", name: "u/file" }],
    })
  );
  assertEquals(f.writes(), 1);
});
Deno.test("não toca descadastro nem TTS cleanup/RPCs de indicadores", async () => {
  const f = fixture();
  const plan = await buildPlan(f.store, old, "requested", [old], {
    profiles: {},
  });
  assertEquals(
    plan.operations.some((op) =>
      ["suppressed_emails", "email_unsubscribe_tokens"].includes(op.table)
    ),
    false,
  );
});
Deno.test("anonimização financeira preserva enquanto proteção de reimportação está pendente", async () => {
  const p = { ...old, status: "canceled", canceled_at: "2020-01-02" };
  const f = fixture(p, {
    read: async (table: string) =>
      table === "asaas_payments"
        ? [{
          id: "pay",
          user_id: "u",
          paid_at: "2020-01-02",
          amount_cents: 100,
        }]
        : [],
  });
  const plan = await buildPlan(f.store, p, "identity_5y", [p], {
    profiles: {},
  });
  assertEquals(
    plan.blocked.includes(
      "Proteção contra reimportação financeira pendente; preservar dados até autorização do filtro de gravação",
    ),
    true,
  );
  assertEquals(f.writes(), 0);
});
Deno.test("retorno entre arquivos interrompe antes da próxima remoção", async () => {
  let reads = 0, removals = 0;
  const f = fixture(old, {
    read: async () => [{ ...old, status: ++reads < 3 ? "canceled" : "active" }],
    db: {
      storage: {
        from: () => ({
          remove: async () => {
            removals++;
            return { error: null };
          },
        }),
      },
    },
  });
  await assertRejects(
    () =>
      finishManifest(f.store, "state", {
        database_done: true,
        kind: "content_12m",
        profile: old,
        files: [{ bucket: "chat-audios", name: "u/one" }, {
          bucket: "chat-audios",
          name: "u/two",
        }],
      }),
    Error,
    "Cliente voltou",
  );
  assertEquals(removals, 1);
});
