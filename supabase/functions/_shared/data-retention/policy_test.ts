import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  activeContract,
  automaticCase,
  beforeMonths,
  disputeClosedAt,
  openDispute,
  patchFor,
  shouldDelete,
  uniqueContact,
} from "./policy.ts";
import { pages } from "./store.ts";
import { confirmToken, validateToken } from "./confirmation.ts";
const now = new Date("2026-12-09T23:00:00Z");
const p = {
  id: "p",
  user_id: "u",
  status: "canceled",
  created_at: "2020-01-01T00:00Z",
  canceled_at: "2025-12-08T23:00Z",
  email: "lead@example.invalid",
  phone: "5511999990000",
};
Deno.test("origem: R2/R4 descartam JSON completo, R3 exclui checkout e R1 preserva", () => {
  const row = { sale_origin: { flow: "/v7/checkout", utm_campaign: "Campanha" }, status: "completed" };
  const schema = { sale_origin: { nullable: true, type: "jsonb" } };
  for (const kind of ["identity_5y", "requested"] as const) {
    assertEquals(patchFor("checkout_sessions", row, schema, kind), { sale_origin: null });
  }
  assertEquals(patchFor("checkout_sessions", row, schema, "content_12m"), {});
  assertEquals(shouldDelete("checkout_sessions", "unpaid_12m"), true);
});
Deno.test("conteúdo: cancelamento atual há 12 meses, quem voltou não entra", () => {
  assertEquals(automaticCase(p, now, null, null, null), "content_12m");
  for (const status of ["active", "past_due", "canceling", "demo"]) {
    assertEquals(automaticCase({ ...p, status }, now, null, null, null), null);
  }
});
Deno.test("limite exato e ano bissexto preservam aniversário civil BRT", () => {
  assertEquals(beforeMonths("2025-12-09T23:00:00Z", now, 12), false);
  assertEquals(beforeMonths("2025-12-09T22:59:59Z", now, 12), true);
  assertEquals(
    beforeMonths("2023-02-28T23:00Z", new Date("2024-02-29T23:00Z"), 12),
    false,
  );
});
Deno.test("cancelamento sem data nunca antecipa a primeira observação", () => {
  assertEquals(
    automaticCase({ ...p, canceled_at: null }, now, null, null, null),
    null,
  );
  assertEquals(
    automaticCase(
      { ...p, canceled_at: null },
      now,
      "2026-01-01T00:00Z",
      null,
      null,
    ),
    null,
  );
});
Deno.test("cinco anos: último pagamento posterga anonimização", () => {
  const old = { ...p, canceled_at: "2020-01-01T00:00Z" };
  assertEquals(
    automaticCase(old, now, null, "2020-02-01T00:00Z", null),
    "identity_5y",
  );
  assertEquals(
    automaticCase(old, now, null, "2026-01-01T00:00Z", null),
    "content_12m",
  );
});
Deno.test("trial e degustação exigem 12 meses sem interação", () => {
  for (const status of ["trial", "degustacao"]) {
    assertEquals(
      automaticCase({ ...p, status }, now, null, null, "2020-01-01T00:00Z"),
      "unpaid_12m",
    );
    assertEquals(
      automaticCase({ ...p, status }, now, null, null, "2026-12-01T00:00Z"),
      null,
    );
  }
});
Deno.test("telefone normalizado e email únicos; colisão preserva", () => {
  assertEquals(uniqueContact(p, [p]), true);
  assertEquals(
    uniqueContact(p, [p, {
      ...p,
      id: "another",
      phone: "+55 (11) 99999-0000",
    }]),
    false,
  );
  assertEquals(uniqueContact({ id: "x" }, []), false);
});
Deno.test("conteúdo conserva datas/status de sessão e apaga resumo", () => {
  const row = {
    session_summary: "conteúdo",
    status: "completed",
    scheduled_at: "2020-01-01",
  };
  assertEquals(
    patchFor("sessions", row, {
      session_summary: { nullable: true, type: "text" },
    }, "content_12m"),
    { session_summary: null },
  );
  assertEquals(shouldDelete("sessions", "content_12m"), false);
  assertEquals(shouldDelete("messages", "content_12m"), true);
});
Deno.test("pagamentos: anonimizar sem remover valor/data/status", () => {
  const row = {
    customer_name: "Pessoa",
    customer_cpf: "simulado",
    raw_payload: { name: "Pessoa" },
    amount_cents: 2990,
    status: "PAID",
    paid_at: "2020-01-01",
  };
  const schema = {
    customer_name: { nullable: true, type: "text" },
    customer_cpf: { nullable: true, type: "text" },
    raw_payload: { nullable: true, type: "jsonb" },
  };
  assertEquals(patchFor("asaas_payments", row, schema, "requested"), {
    customer_name: null,
    customer_cpf: null,
    raw_payload: null,
  });
  assertEquals(shouldDelete("asaas_payments", "requested"), false);
});
Deno.test("disputa não comprovadamente encerrada e mandato ativo bloqueiam", () => {
  assertEquals(openDispute({ status: "OPEN" }), true);
  assertEquals(openDispute({ status: null, updated_at: "2026-01-01" }), true);
  assertEquals(openDispute({ status: "IN_ANALYSIS", resolved_at: "2026-01-01" }), true);
  // Status final sem nenhuma data não comprova encerramento.
  assertEquals(openDispute({ status: "REJECTED" }), true);
  assertEquals(
    openDispute({ status: "REJECTED", resolved_at: "2026-01-01" }),
    false,
  );
  // REJECTED na Woovi é final (contestação negada): sem resolved_at, vale updated_at.
  assertEquals(
    openDispute({ status: "rejected", resolved_at: null, updated_at: "2026-05-01" }),
    false,
  );
  for (const status of ["WON", "LOST", "CLOSED", "REFUNDED", "CANCELED", "CANCELLED"]) {
    assertEquals(openDispute({ status, updated_at: "2026-05-01" }), false);
  }
  assertEquals(
    disputeClosedAt({ resolved_at: "2026-02-01", updated_at: "2026-05-01" }),
    "2026-02-01T00:00:00.000Z",
  );
  assertEquals(
    disputeClosedAt({ resolved_at: null, updated_at: "2026-05-01" }),
    "2026-05-01T00:00:00.000Z",
  );
  assertEquals(activeContract({ status: "ACTIVE" }), true);
  assertEquals(activeContract({ status: "CANCELED" }), false);
});
Deno.test("paginação não para no limite de mil", async () => {
  const simulated = Array.from({ length: 1501 }, (_, id) => ({ id }));
  assertEquals(
    (await pages(async (a, b) => simulated.slice(a, b + 1))).length,
    1501,
  );
});
Deno.test("confirmação vincula admin, perfil, contagens e prazo", async () => {
  const token = await confirmToken(
    "simulated-secret",
    "admin",
    "profile",
    "fingerprint",
    1000,
  );
  assertEquals(
    await validateToken(
      "simulated-secret",
      token,
      "admin",
      "profile",
      "fingerprint",
      2000,
    ),
    true,
  );
  for (
    const args of [["other", "profile", "fingerprint"], [
      "admin",
      "other",
      "fingerprint",
    ], ["admin", "profile", "changed"]]
  ) {
    assertEquals(
      await validateToken(
        "simulated-secret",
        token,
        ...args as [string, string, string],
        2000,
      ),
      false,
    );
  }
  assertEquals(
    await validateToken(
      "simulated-secret",
      token,
      "admin",
      "profile",
      "fingerprint",
      301000,
    ),
    false,
  );
});

Deno.test("perguntas semanais entram no conteúdo, descadastros são exceções", () => {
  assertEquals(shouldDelete("weekly_questions", "content_12m"), true);
  assertEquals(shouldDelete("suppressed_emails", "requested"), false);
  assertEquals(shouldDelete("email_unsubscribe_tokens", "requested"), false);
  assertEquals(shouldDelete("checkout_sessions", "requested"), true);
});
