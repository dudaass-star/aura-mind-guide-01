import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buildPlan,
  finishManifest,
  rememberRedaction,
  runRetention,
} from "./engine.ts";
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
Deno.test("manifesto: checkout inclui origem completa e agregados versionados ficam fora da guarda", async () => {
  let sale_origin = { flow: "/v7/checkout", lp: "v7", version: 1 };
  const f = fixture(old, {
    read: async (table: string) => {
      assertEquals(table.startsWith("admin_page_metrics_daily"), false);
      return table === "checkout_sessions"
        ? [{ id: "checkout", email: old.email, created_at: "2020-01-01", status: "created", sale_origin }]
        : [];
    },
  });
  const schema = { profiles: {}, checkout_sessions: { sale_origin: { nullable: true, type: "jsonb" } } };
  const first = await buildPlan(f.store, old, "unpaid_12m", [old], schema);
  const op = first.operations.find((op) => op.table === "checkout_sessions")!;
  assertEquals(first.blocked, []);
  assertEquals(op.action, "delete");
  assertEquals(op.before.sale_origin, sale_origin);
  sale_origin = { ...sale_origin, lp: "v8" };
  const next = await buildPlan(f.store, old, "unpaid_12m", [old], schema);
  assertEquals(first.fingerprint === next.fingerprint, false);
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
const canceled = {
  ...old,
  status: "canceled",
  canceled_at: "2021-03-01T12:00:00Z",
  phone: "11988887777",
  name: "Fulana",
};
const disputeSchema = {
  profiles: {},
  woovi_disputes: {
    customer_name: { type: "text", nullable: true },
    raw_payload: { type: "jsonb", nullable: true },
    user_id: { type: "uuid", nullable: true },
    profile_id: { type: "uuid", nullable: true },
  },
};
function financial(dispute: Record<string, unknown>) {
  return async (table: string) =>
    table === "woovi_charges"
      ? [{ id: "c1", user_id: "p", paid_at: "2021-01-02", value_cents: 100 }]
      : table === "woovi_disputes"
      ? [{
        id: "d1",
        dispute_id: "X",
        charge_id: "c1",
        profile_id: "p",
        user_id: "u",
        customer_name: "Fulana",
        raw_payload: { payer: "Fulana" },
        ...dispute,
      }]
      : [];
}
const closed = { status: "REJECTED", resolved_at: "2021-02-01" };
Deno.test("R4 com vínculo financeiro é liberada e guarda disputa até os 5 anos", async () => {
  const f = fixture(canceled, { read: financial(closed) });
  const plan = await buildPlan(f.store, canceled, "requested", [canceled], disputeSchema);
  assertEquals(plan.blocked, []);
  assertEquals(plan.operations.some((op) => op.table === "woovi_disputes"), false);
  assertEquals(plan.files.some((x) => x.bucket === "dispute-evidence"), false);
  assertEquals(plan.deferred, [{ id: "d1", marker: "2021-03-01T12:00:00.000Z" }]);
  assertEquals(plan.counts["woovi_disputes:preserved"], 1);
  assertEquals(plan.notes[0].includes("até 01/03/2026"), true);
  assertEquals(f.writes(), 0);
});
Deno.test("R2 anonimiza disputa encerrada e apaga sua evidência", async () => {
  const f = fixture(canceled, {
    read: financial(closed),
    storage: async (bucket: string) =>
      bucket === "dispute-evidence" ? [{ id: "o", name: "dispute-X.pdf" }] : [],
  });
  const plan = await buildPlan(f.store, canceled, "identity_5y", [canceled], disputeSchema);
  assertEquals(plan.blocked, []);
  const op = plan.operations.find((o) => o.table === "woovi_disputes");
  assertEquals(op?.patch, {
    customer_name: null,
    raw_payload: null,
    user_id: null,
    profile_id: null,
  });
  assertEquals(plan.files, [{ bucket: "dispute-evidence", name: "dispute-X.pdf" }]);
  assertEquals(f.writes(), 0);
});
Deno.test("disputa aberta continua bloqueando R2 e R4", async () => {
  for (const kind of ["identity_5y", "requested"] as const) {
    const f = fixture(canceled, { read: financial({ status: "OPEN", resolved_at: null }) });
    const plan = await buildPlan(f.store, canceled, kind, [canceled], disputeSchema);
    assertEquals(plan.blocked.includes("Disputa aberta ou encerramento não comprovado"), true);
  }
});
Deno.test("registro de proteção guarda apenas HMAC, antes de qualquer mutação", async () => {
  Deno.env.set("DATA_RETENTION_HMAC_KEY", "chave-simulada-de-teste");
  const f = fixture(canceled, { read: financial(closed) });
  const plan = await buildPlan(f.store, canceled, "requested", [canceled], disputeSchema);
  const written: unknown[] = [];
  const db = {
    from: () => ({
      upsert: async (rows: unknown) => {
        written.push(rows);
        return { data: null, error: null };
      },
    }),
  };
  await rememberRedaction({ db } as unknown as Store, plan);
  const text = JSON.stringify(written);
  for (const raw of ["lead@example.invalid", "11988887777", "Fulana", '"p"', '"u"']) {
    assertEquals(text.includes(raw), false);
  }
  const keys = (written[0] as { subject_key: string }[]).map((r) => r.subject_key);
  assertEquals(keys.length >= 4, true);
  assertEquals(keys.every((k) => /^redacted:[0-9a-f]{64}$/.test(k)), true);
  assertEquals(JSON.stringify(written[1]).includes("dispute:d1"), true);
});
Deno.test("sem chave de proteção a exclusão não começa", async () => {
  Deno.env.delete("DATA_RETENTION_HMAC_KEY");
  const f = fixture(canceled, { read: financial(closed) });
  const plan = await buildPlan(f.store, canceled, "requested", [canceled], disputeSchema);
  await assertRejects(() => rememberRedaction(f.store, plan), Error, "Chave");
  assertEquals(f.writes(), 0);
});
Deno.test("disputa guardada só entra na simulação após 5 anos e se continuar encerrada", async () => {
  const run = async (marker: string, dispute: Record<string, unknown>) => {
    const f = fixture(old, {
      profiles: async () => [],
      read: async (table: string) =>
        table === "data_retention_states"
          ? [{ subject_key: "dispute:d1", manifest: { marker } }]
          : table === "woovi_disputes"
          ? [{ id: "d1", dispute_id: "X", ...dispute }]
          : [],
    });
    const r = await runRetention(f.store, true, new Date("2026-12-10T06:00Z"));
    assertEquals(f.writes(), 0);
    return r;
  };
  assertEquals((await run("2021-03-01T12:00:00Z", closed)).breakdown.disputes_5y, 1);
  assertEquals((await run("2023-03-01T12:00:00Z", closed)).breakdown.disputes_5y, 0);
  const open = await run("2021-03-01T12:00:00Z", { status: "OPEN" });
  assertEquals([open.breakdown.disputes_5y, open.preserved], [0, 1]);
});
Deno.test("REJECTED sem resolved_at libera R4 e conta 5 anos do updated_at mais recente", async () => {
  const woovi = { status: "REJECTED", resolved_at: null, updated_at: "2026-04-10T15:00:00Z" };
  const f = fixture(canceled, { read: financial(woovi) });
  const plan = await buildPlan(f.store, canceled, "requested", [canceled], disputeSchema);
  assertEquals(plan.blocked, []);
  assertEquals(plan.deferred, [{ id: "d1", marker: "2026-04-10T15:00:00.000Z" }]);
  assertEquals(plan.notes[0].includes("até 10/04/2031"), true);
  assertEquals(f.writes(), 0);
});
Deno.test("status nulo ou desconhecido continua bloqueando", async () => {
  for (const status of [null, "IN_ANALYSIS"]) {
    const f = fixture(canceled, {
      read: financial({ status, resolved_at: null, updated_at: "2021-01-05" }),
    });
    const plan = await buildPlan(f.store, canceled, "requested", [canceled], disputeSchema);
    assertEquals(plan.blocked.includes("Disputa aberta ou encerramento não comprovado"), true);
  }
});
Deno.test("R2 não anonimiza disputa encerrada há menos de 5 anos; guarda até o prazo", async () => {
  const recent = { status: "REJECTED", resolved_at: null, updated_at: "2024-06-01T12:00:00Z" };
  const f = fixture(canceled, {
    read: financial(recent),
    storage: async (bucket: string) =>
      bucket === "dispute-evidence" ? [{ id: "o", name: "dispute-X.pdf" }] : [],
  });
  const plan = await buildPlan(f.store, canceled, "identity_5y", [canceled], disputeSchema);
  assertEquals(plan.blocked, []);
  assertEquals(plan.operations.some((o) => o.table === "woovi_disputes"), false);
  assertEquals(plan.files, []);
  assertEquals(plan.deferred, [{ id: "d1", marker: "2024-06-01T12:00:00.000Z" }]);
  assertEquals(f.writes(), 0);
});
Deno.test("encerramento posterior ao marco guardado adia a disputa guardada", async () => {
  const f = fixture(old, {
    profiles: async () => [],
    read: async (table: string) =>
      table === "data_retention_states"
        ? [{ subject_key: "dispute:d1", manifest: { marker: "2021-03-01T12:00:00Z" } }]
        : table === "woovi_disputes"
        ? [{ id: "d1", dispute_id: "X", status: "REJECTED", updated_at: "2023-01-01T12:00:00Z" }]
        : [],
  });
  const r = await runRetention(f.store, true, new Date("2026-12-10T06:00Z"));
  assertEquals(r.breakdown.disputes_5y, 0);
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
