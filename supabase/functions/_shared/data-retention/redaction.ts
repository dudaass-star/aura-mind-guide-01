// Proteção contra reimportação: lembra pessoas anonimizadas (R2) ou excluídas a pedido (R4)
// somente por HMAC dos identificadores; nenhum dado legível é guardado.
import { email, phone, type Row } from "./policy.ts";
import { checked, pages } from "./store.ts";

export const REDACTION_PREFIX = "redacted:";
// Chaves pessoais retiradas das cópias de provedores; valores, datas, status e plano continuam.
export const providerPersonalKeys = new Set([
  "name",
  "customer_name",
  "email",
  "customer_email",
  "receipt_email",
  "phone",
  "customer_phone",
  "cpf",
  "customer_cpf",
  "cpfCnpj",
  "taxID",
  "tax_id",
  "customer_tax_ids",
  "address",
  "customer_address",
  "shipping",
  "customer_shipping",
  "user_id",
  "profile_user_id",
  "profile_id",
]);
// Metadata pessoal sai; só a classificação do plano permanece para os indicadores.
const metadataKeep = new Set([
  "plan",
  "plan_tier",
  "billing_period",
  "billing_cycle",
  "cycle",
  "trial",
  "is_trial",
]);
const emailKeys = ["email", "customer_email", "receipt_email"];
const phoneKeys = [
  "phone",
  "customer_phone",
  "phone_raw",
  "phone_normalized",
  "phone_resolved",
];
const docKeys = ["cpf", "customer_cpf", "cpfCnpj", "taxID", "tax_id"];
export const referenceKeys = [
  "user_id",
  "profile_id",
  "profile_user_id",
  "customer",
  "subscription",
  "subscription_id",
  "asaas_customer_id",
  "asaas_subscription_id",
  "asaas_payment_id",
  "id_rec",
  "txid",
  "stripe_customer_id",
  "stripe_subscription_id",
];
const nested = ["customer", "billing_details", "customer_details", "payer", "metadata"];

function direct(obj: Row): string[] {
  const out: string[] = [];
  for (const k of emailKeys) if (email(obj[k])) out.push(`e:${email(obj[k])}`);
  for (const k of phoneKeys) {
    if (typeof obj[k] === "string" && phone(obj[k])) out.push(`p:${phone(obj[k])}`);
  }
  for (const k of docKeys) {
    const raw = obj[k] && typeof obj[k] === "object" ? obj[k].taxID : obj[k];
    const digits = typeof raw === "string" ? raw.replace(/\D/g, "") : "";
    if (digits.length >= 11) out.push(`d:${digits}`);
  }
  for (const k of referenceKeys) {
    const v = obj[k] && typeof obj[k] === "object" ? obj[k].id : obj[k];
    if (typeof v === "string" && v.trim()) out.push(`r:${v.trim()}`);
  }
  return out;
}
/** Identificadores normalizados de um objeto e de seus subobjetos de identidade imediatos. */
export function identifierValues(obj: Row): string[] {
  const out = direct(obj);
  for (const k of nested) {
    if (obj[k] && typeof obj[k] === "object" && !Array.isArray(obj[k])) {
      out.push(...direct(obj[k]));
    }
  }
  return Array.from(new Set(out));
}
/** Remove as chaves pessoais de um objeto (sem recursão). */
export function stripPersonal(obj: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(obj)) {
    if (providerPersonalKeys.has(k)) continue;
    if (k === "metadata" && v && typeof v === "object") {
      out[k] = Object.fromEntries(
        Object.entries(v as Row).filter(([m]) => metadataKeep.has(m)),
      );
      continue;
    }
    out[k] = v;
  }
  return out;
}
/** Remove dados pessoais do objeto atingido e de todo o seu conteúdo interno. */
export async function stripTree(
  value: unknown,
  hit: (obj: Row) => boolean | Promise<boolean>,
  strip = false,
): Promise<unknown> {
  if (Array.isArray(value)) {
    const out = [];
    for (const v of value) out.push(await stripTree(v, hit, strip));
    return out;
  }
  if (!value || typeof value !== "object") return value;
  const s = strip || await hit(value as Row);
  const base = s ? stripPersonal(value as Row) : value as Row;
  const out: Row = {};
  for (const [k, v] of Object.entries(base)) {
    out[k] = k === "metadata" && s ? v : await stripTree(v, hit, s);
  }
  return out;
}
export async function hmacHex(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0"))
    .join("");
}
export const redactionKey = () => Deno.env.get("DATA_RETENTION_HMAC_KEY") || "";
function createdMs(obj: Row): number | null {
  if (typeof obj.created === "number") return obj.created * 1000;
  for (const k of ["createdAt", "created_at", "dateCreated"]) {
    const t = Date.parse(String(obj[k] || ""));
    if (Number.isFinite(t)) return t;
  }
  return null;
}
/** Lê o registro de hashes. Falha de leitura interrompe a gravação (preserva a cópia anterior). */
export async function loadTombstones(db: any): Promise<Map<string, number>> {
  const rows = await pages(async (a, b) =>
    checked(
      await db.from("data_retention_states").select("subject_key,first_observed_at")
        .like("subject_key", `${REDACTION_PREFIX}%`).order("subject_key").range(a, b),
    ) || []
  );
  return new Map(
    rows.map((r) => [
      String(r.subject_key).slice(REDACTION_PREFIX.length),
      Date.parse(r.first_observed_at),
    ]),
  );
}
/**
 * Filtro aplicado antes de gravar uma cópia de provedor. Cópia cujo identificador
 * pertence a relação anonimizada perde todos os dados pessoais; nos demais objetos,
 * só os da pessoa registrada, criados até o registro (um retorno posterior é preservado).
 */
export async function redactProviderCopy(
  copyId: string,
  payload: unknown[],
  tombs: Map<string, number>,
  secret: string,
): Promise<{ payload: unknown[]; redacted: number }> {
  if (!tombs.size) return { payload, redacted: 0 };
  if (!secret) throw Error("Chave de proteção ausente; preservar cópia anterior");
  const cache = new Map<string, Promise<string>>();
  const h = (v: string) => {
    if (!cache.has(v)) cache.set(v, hmacHex(secret, v));
    return cache.get(v)!;
  };
  let redacted = 0;
  const whole = tombs.has(await h(`r:${copyId}`));
  const hit = async (obj: Row) => {
    const created = createdMs(obj);
    for (const v of identifierValues(obj)) {
      const t = tombs.get(await h(v));
      if (t !== undefined && (created === null || created <= t)) {
        redacted++;
        return true;
      }
    }
    return false;
  };
  const result = await stripTree(payload, hit, whole) as unknown[];
  return { payload: result, redacted: redacted + (whole ? 1 : 0) };
}
