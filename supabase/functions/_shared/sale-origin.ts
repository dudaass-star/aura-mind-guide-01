// Contexto opcional: nenhuma regra de cobrança depende deste módulo.
export const SALE_ORIGIN_MAX_BYTES = 1536;
const LP = /^[a-z0-9][a-z0-9_-]{0,15}$/;
const FLOW = /^\/[a-z0-9][a-z0-9/_-]{0,47}$/;
const SID = /^s_[a-z0-9]{1,16}_[a-z0-9]{1,16}$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MARKETING = /^[\p{L}\p{N} ._\-|+:/()]+$/u;
const UTMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
const INPUT_KEYS = new Set(["flow", "lp", "anon_session_id", "src", "ad_click", ...UTMS]);
type Utm = typeof UTMS[number];
export type SaleOrigin = Record<Utm, string | null> & {
  flow: string | null;
  lp: string | null;
  anon_session_id: string | null;
  src: string | null;
  ad_click: boolean | null;
  version: 1;
  recorded_at: string;
  provenance: "recorded";
};

// O chamador envia o valor codificado original, não uma query ou URL completa.
// Valor já decodificado deve ser recodificado antes de atravessar essa fronteira.
export function safeMarketingValue(value: unknown, max = 80): string | null {
  if (typeof value !== "string" || value.length > 4096) return null;
  try {
    const decoded = decodeURIComponent(value).trim().normalize("NFC");
    if (!decoded || [...decoded].length > max || !MARKETING.test(decoded)) return null;
    if (/@|:\/\/|www\.|[=&?%]/i.test(decoded)) return null;
    // Sequências máximas: não rejeitar 18 dígitos por uma substring de 9–14.
    const digits = decoded.replace(/[ .()\-]/g, "").match(/[0-9]+/g) || [];
    if (digits.some((run) => run.length >= 9 && run.length <= 14)) return null;
    return decoded;
  } catch {
    return null;
  }
}

function formatted(value: unknown, pattern: RegExp, max: number): string | null {
  return typeof value === "string" && value.length <= max && pattern.test(value) ? value : null;
}

export function validateSaleOrigin(
  value: unknown,
  options: { internalFlow?: "app_degustacao"; now?: Date } = {},
): SaleOrigin | null {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const input = value as Record<string, unknown>;
    if (Object.keys(input).some((key) => !INPUT_KEYS.has(key))) return null;
    const result: SaleOrigin = {
      flow: options.internalFlow === "app_degustacao" ? "app_degustacao" : formatted(input.flow, FLOW, 49),
      lp: formatted(input.lp, LP, 16),
      anon_session_id: input.anon_session_id === "s_unavailable" ? null : formatted(input.anon_session_id, SID, 64),
      src: safeMarketingValue(input.src, 32),
      ad_click: typeof input.ad_click === "boolean" ? input.ad_click : null,
      utm_source: safeMarketingValue(input.utm_source),
      utm_medium: safeMarketingValue(input.utm_medium),
      utm_campaign: safeMarketingValue(input.utm_campaign),
      utm_content: safeMarketingValue(input.utm_content),
      utm_term: safeMarketingValue(input.utm_term),
      version: 1,
      recorded_at: (options.now || new Date()).toISOString(),
      provenance: "recorded",
    };
    if (![result.flow, result.lp, result.anon_session_id, result.src, ...UTMS.map((key) => result[key])].some(Boolean)) return null;
    return new TextEncoder().encode(JSON.stringify(result)).length <= SALE_ORIGIN_MAX_BYTES ? result : null;
  } catch {
    return null;
  }
}

type UpdateResult = { data: { id: string }[] | null; error: unknown };
export type SaleOriginClient = {
  from(table: "checkout_sessions"): {
    update(patch: { sale_origin: SaleOrigin }): {
      eq(column: "id", id: string): {
        is(column: "sale_origin", value: null): {
          select(columns: "id"): PromiseLike<UpdateResult>;
        };
      };
    };
  };
};

// Apenas a tarefa pós-resposta deve chamar esta atualização: nada no insert.
export async function recordFirstSaleOrigin(client: SaleOriginClient, id: unknown, origin: SaleOrigin | null) {
  if (!origin) return "empty" as const;
  if (typeof id !== "string" || !ID.test(id)) return "invalid_id" as const;
  try {
    const { data, error } = await client.from("checkout_sessions")
      .update({ sale_origin: origin }).eq("id", id).is("sale_origin", null).select("id");
    if (error) return "failed" as const;
    return data?.length === 1 ? "written" as const : "already_set_or_missing" as const;
  } catch {
    return "failed" as const;
  }
}