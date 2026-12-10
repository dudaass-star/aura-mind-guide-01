import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { hmacHex, loadTombstones, redactProviderCopy } from "./redaction.ts";
// Somente dados simulados; nenhum provedor real é chamado.
const KEY = "chave-simulada-de-teste";
const tombsFor = async (values: string[], at: string) =>
  new Map(await Promise.all(
    values.map(async (v) => [await hmacHex(KEY, v), Date.parse(at)] as const),
  ));
const stripe = () => [{
  invoices: [
    {
      id: "in_1",
      customer: "cus_A",
      customer_email: "Fulana@Exemplo.invalid",
      customer_name: "Fulana",
      customer_phone: "+55 11 98888-7777",
      amount_paid: 3990,
      status: "paid",
      created: Date.parse("2021-01-10T00:00:00Z") / 1000,
      metadata: { plan: "direcao", email: "fulana@exemplo.invalid" },
    },
    {
      id: "in_2",
      customer: "cus_B",
      customer_email: "outra@exemplo.invalid",
      customer_name: "Outra",
      amount_paid: 2990,
      status: "paid",
      created: Date.parse("2021-01-10T00:00:00Z") / 1000,
    },
  ],
}];
Deno.test("sem registros de proteção a cópia é gravada como veio", async () => {
  const payload = stripe();
  const r = await redactProviderCopy("stripe:billing", payload, new Map(), "");
  assertEquals(r.payload, payload);
  assertEquals(r.redacted, 0);
});
Deno.test("anonimizada não volta: tira nome/email/telefone/metadata e mantém valor, data, status e plano", async () => {
  const tombs = await tombsFor(["e:fulana@exemplo.invalid"], "2026-12-10T06:00:00Z");
  const r = await redactProviderCopy("stripe:billing", stripe(), tombs, KEY);
  const [mine, other] = (r.payload[0] as any).invoices;
  assertEquals(mine, {
    id: "in_1",
    customer: "cus_A",
    amount_paid: 3990,
    status: "paid",
    created: Date.parse("2021-01-10T00:00:00Z") / 1000,
    metadata: { plan: "direcao" },
  });
  assertEquals(other.customer_email, "outra@exemplo.invalid");
  assertEquals(other.customer_name, "Outra");
  assertEquals(r.redacted, 1);
});
Deno.test("CPF e cliente aninhado também são reconhecidos pelo hash", async () => {
  const tombs = await tombsFor(["d:12345678901"], "2026-12-10T06:00:00Z");
  const payload = [{
    id: "sub_1",
    status: "canceled",
    customer: {
      id: "cus_A",
      name: "Fulana",
      email: "x@y.invalid",
      taxID: { taxID: "123.456.789-01", type: "BR:CPF" },
      created: 1600000000,
    },
    created: 1600000000,
  }];
  const r = await redactProviderCopy("x", payload, tombs, KEY);
  assertEquals(r.payload, [{
    id: "sub_1",
    status: "canceled",
    customer: { id: "cus_A", created: 1600000000 },
    created: 1600000000,
  }]);
});
Deno.test("retorno posterior da pessoa não é apagado da nova relação", async () => {
  const tombs = await tombsFor(["e:fulana@exemplo.invalid"], "2026-12-10T06:00:00Z");
  const payload = [{
    id: "in_new",
    customer_email: "fulana@exemplo.invalid",
    amount_paid: 3990,
    created: Date.parse("2027-02-01T00:00:00Z") / 1000,
  }];
  const r = await redactProviderCopy("stripe:billing", payload, tombs, KEY);
  assertEquals(r.payload, payload);
});
Deno.test("cópia Woovi de mandato anonimizado perde todos os dados pessoais", async () => {
  const tombs = await tombsFor(["r:woovi-sub-1"], "2026-12-10T06:00:00Z");
  const payload = [{
    status: "COMPLETED",
    value: 3990,
    dueDate: "2021-02-01",
    customer: { name: "Fulana", email: "f@x.invalid", phone: "11988887777" },
  }];
  const r = await redactProviderCopy("woovi-sub-1", payload, tombs, KEY);
  assertEquals(r.payload, [{
    status: "COMPLETED",
    value: 3990,
    dueDate: "2021-02-01",
    customer: {},
  }]);
});
Deno.test("sem chave e com registros existentes, nada é gravado", async () => {
  const tombs = await tombsFor(["e:a@b.invalid"], "2026-12-10T06:00:00Z");
  await assertRejects(() => redactProviderCopy("x", stripe(), tombs, ""));
});
Deno.test("falha ao ler o registro preserva a cópia anterior", async () => {
  const db = {
    from: () => ({
      select: () => ({
        like: () => ({
          order: () => ({ range: async () => ({ data: null, error: "x" }) }),
        }),
      }),
    }),
  };
  await assertRejects(() => loadTombstones(db));
});
