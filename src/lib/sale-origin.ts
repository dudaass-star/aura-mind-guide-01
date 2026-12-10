import { getAnonSessionId } from "@/lib/checkout-funnel";

export const FIRST_ENTRY_KEY = "aura_sale_first_entry";
export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
const LP = /^[a-z0-9][a-z0-9_-]{0,15}$/;
const FLOW = /^\/[a-z0-9][a-z0-9/_-]{0,47}$/;
const SID = /^s_[a-z0-9]{1,16}_[a-z0-9]{1,16}$/;
type Utm = typeof UTM_KEYS[number];
export type FirstEntry = Partial<Record<Utm, string>> & { lp?: string; ad_click?: boolean };
export type SaleOriginInput = FirstEntry & { flow?: string; anon_session_id?: string; src?: string };

/** Mesmas regras do servidor, sobre o valor já lido por URLSearchParams. */
export function safeDecodedMarketing(value: string | null, max = 80): string | null {
  if (typeof value !== "string" || value.length > 4096) return null;
  const decoded = value.trim().normalize("NFC");
  if (!decoded || [...decoded].length > max || !/^[\p{L}\p{N} ._\-|+:/()]+$/u.test(decoded)) return null;
  if (/@|:\/\/|www\.|[=&?%]/i.test(decoded)) return null;
  const runs = decoded.replace(/[ .()\-]/g, "").match(/[0-9]+/g) || [];
  return runs.some(run => run.length >= 9 && run.length <= 14) ? null : decoded;
}

export function firstEntryFrom(path: string, search: string, landing?: string): FirstEntry {
  const params = new URLSearchParams(search);
  const lp = landing ?? path.replace(/^\//, "").replace(/\//g, "-");
  const entry: FirstEntry = { ...(LP.test(lp) ? { lp } : {}), ad_click: params.has("fbclid") || params.has("gclid") };
  for (const key of UTM_KEYS) {
    const raw = params.get(key);
    if (safeDecodedMarketing(raw)) entry[key] = encodeURIComponent(raw!);
  }
  return entry;
}

/** A captura é única na sessão; nenhuma URL ou query livre vai ao armazenamento. */
export function captureFirstEntry(landing?: string): void {
  try {
    if (sessionStorage.getItem(FIRST_ENTRY_KEY) !== null) return;
    sessionStorage.setItem(FIRST_ENTRY_KEY, JSON.stringify(firstEntryFrom(window.location.pathname, window.location.search, landing)));
  } catch { /* Origem ausente não interfere na compra. */ }
}

export function buildSaleOrigin(entry: FirstEntry | null, flow: string | undefined, search: string, sid: string): SaleOriginInput {
  const origin: SaleOriginInput = {};
  if (flow && FLOW.test(flow)) origin.flow = flow;
  if (entry?.lp && LP.test(entry.lp)) origin.lp = entry.lp;
  if (SID.test(sid) && sid !== "s_unavailable") origin.anon_session_id = sid;
  if (typeof entry?.ad_click === "boolean") origin.ad_click = entry.ad_click;
  for (const key of UTM_KEYS) {
    try {
      if (entry?.[key] && safeDecodedMarketing(decodeURIComponent(entry[key]!))) origin[key] = entry[key];
    } catch { /* Entrada corrompida é omitida. */ }
  }
  const src = new URLSearchParams(search).get("src");
  if (safeDecodedMarketing(src, 32)) origin.src = encodeURIComponent(src!);
  // Reserva espaço para campos nulos e metadados acrescentados pelo servidor.
  const decodedSize = () => new TextEncoder().encode(JSON.stringify(Object.fromEntries(
    Object.entries(origin).map(([key, value]) => [key, key === "src" || UTM_KEYS.includes(key as Utm) ? decodeURIComponent(String(value)) : value]),
  ))).length;
  for (const key of [...UTM_KEYS].reverse()) {
    if (decodedSize() <= 1100) break;
    delete origin[key];
  }
  return origin;
}

/** Só chamado ao criar venda; a degustação omite flow, que pertence ao servidor. */
export function getSaleOrigin(degustacao = false): SaleOriginInput {
  try {
    const entry = JSON.parse(sessionStorage.getItem(FIRST_ENTRY_KEY) || "null") as FirstEntry | null;
    return buildSaleOrigin(entry, degustacao ? undefined : window.location.pathname, window.location.search, getAnonSessionId());
  } catch {
    return {};
  }
}

/** Preserva chaves de campanha, inclusive inválidas vazias, sem dados livres. */
export function cleanLandingSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const clean = new URLSearchParams();
    if (params.has("fbclid")) clean.set("fbclid", "1");
    for (const [key, value] of params) {
      if (/^utm_[a-z_]{1,32}$/i.test(key)) {
        clean.set(key, safeDecodedMarketing(value) || "");
        // Reserva oito caracteres para o marcador gclid sem cortar escapes.
        if (clean.toString().length > 190) clean.set(key, "");
        if (clean.toString().length > 190) clean.delete(key);
      }
    }
    if (params.has("gclid")) clean.set("gclid", "1");
    return clean.toString() || null;
  } catch { return null; }
}

export function cleanReferrer(ref: string): string | null {
  try {
    const url = new URL(ref);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch { return null; }
}