import { normalizeBrazilianPhone } from "../zapi-client.ts";
export type Row = Record<string, any>;
export type Case = "content_12m" | "identity_5y" | "unpaid_12m" | "requested";
export const email = (v: unknown): string =>
  typeof v === "string" ? v.trim().toLowerCase() : "";
export const phone = (v: unknown): string =>
  typeof v === "string" && v.trim() ? normalizeBrazilianPhone(v) : "";
export function beforeMonths(
  value: unknown,
  now: Date,
  months: number,
): boolean {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    return false;
  }
  const brt = new Date(now.getTime() - 10800000);
  const target = new Date(
    Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth() - months, 1),
  );
  const day = Math.min(
    brt.getUTCDate(),
    new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0))
      .getUTCDate(),
  );
  const cutoff = Date.UTC(
    target.getUTCFullYear(),
    target.getUTCMonth(),
    day,
    brt.getUTCHours(),
    brt.getUTCMinutes(),
    brt.getUTCSeconds(),
    brt.getUTCMilliseconds(),
  ) + 10800000;
  return Date.parse(value) < cutoff;
}
export function latest(values: unknown[]): string | null {
  const valid = values.filter((v): v is string =>
    typeof v === "string" && Number.isFinite(Date.parse(v))
  );
  return valid.length
    ? new Date(Math.max(...valid.map(Date.parse))).toISOString()
    : null;
}
export function automaticCase(
  p: Row,
  now: Date,
  observed: string | null,
  lastPayment: string | null,
  interaction: string | null,
): Case | null {
  if (p.status === "demo") return null;
  if (p.status === "canceled") {
    if (p.canceled_at && !Number.isFinite(Date.parse(p.canceled_at))) {
      return null;
    }
    const canceled = p.canceled_at ||
      latest([
        observed || now.toISOString(),
        p.updated_at,
        p.plan_expires_at,
        interaction,
        lastPayment,
      ]);
    if (beforeMonths(latest([canceled, lastPayment]), now, 60)) {
      return "identity_5y";
    }
    if (beforeMonths(canceled, now, 12)) return "content_12m";
  }
  if (
    ["trial", "degustacao"].includes(p.status) &&
    beforeMonths(
      latest([
        p.created_at,
        p.trial_started_at,
        p.degustacao_started_at,
        interaction,
      ]),
      now,
      12,
    )
  ) return "unpaid_12m";
  return null;
}
export function uniqueContact(target: Row, profiles: Row[]): boolean {
  const e = email(target.email), ph = phone(target.phone);
  if (!e && !ph) return false;
  const matches = profiles.filter((p) =>
    (e && email(p.email) === e) || (ph && phone(p.phone) === ph)
  );
  return matches.length <= 1 &&
    (!matches.length || matches[0].id === target.id);
}
// Textos livres e JSONs são descartados inteiros: substituição parcial deixaria cópias de dados sensíveis.
export const personalColumns = new Set([
  "name",
  "phone",
  "email",
  "customer_name",
  "customer_email",
  "customer_phone",
  "customer_cpf",
  "phone_raw",
  "phone_normalized",
  "phone_resolved",
  "recipient_email",
  "from_email",
  "to_email",
  "public_name",
  "cpf",
  "external_id",
  "fbp",
  "fbc",
  "ga_client_id",
  "visitor_hash",
  "session_hash",
  "user_agent",
  "raw_payload",
  "payload",
  "metadata",
  "meta",
  "sale_origin",
  "provider_response",
  "headers",
  "attachments",
  "subject",
  "body",
  "body_text",
  "body_html",
  "draft_body",
  "final_body",
  "hint",
  "context_snapshot",
  "suggested_action",
  "suggested_actions",
  "stripe_response",
  "error",
  "error_message",
  "last_error",
  "recovery_last_error",
  "whatsapp_recovery_last_error",
  "whatsapp_recovery_15min_last_error",
  "defense_summary",
  "defense_decision",
  "dispute_reason",
  "evidence_error",
  "reason_detail",
  "url",
  "authorization_url",
  "invoice_url",
  "qr_payload",
  "qr_encoded_image",
  "pix_qr_code",
  "pix_copy_paste",
  "public_token",
  "token",
  "token_hash",
  "public_code_hash",
  "offer_token_code",
  "qr_image_url",
  "media_url",
  "request_key",
]);
export const sessionContent = new Set([
  "focus_topic",
  "session_summary",
  "key_insights",
  "commitments",
  "closure_text",
  "reframe_text",
  "theme_label",
  "last_user_emotional_state",
  "preparation_note",
  "reframe_feedback_text",
  "continuity_thread",
]);
export const profileContent = new Set([
  "therapy_experience",
  "main_challenges",
  "expectations",
  "preferred_support_style",
  "primary_topic",
  "awaiting_time_capsule",
  "pending_capsule_audio_url",
  "pending_insight",
  "journey_selected_goal",
]);
export const contentTables = new Set([
  "weekly_questions",
  "messages",
  "user_insights",
  "checkins",
  "commitments",
  "weekly_reports",
  "time_capsules",
  "user_meditation_history",
  "monthly_reports",
  "monthly_letters",
  "weekly_plans",
  "user_evolution_summary",
  "user_memory_corrections",
  "user_milestones",
  "user_portraits",
  "user_portrait_feedback",
  "session_themes",
  "thematic_snapshots",
  "session_coverage_analyses",
  "journey_reflection_feedback",
  "aura_response_state",
  "conversation_followups",
  "chat_response_recovery",
  "failed_message_log",
]);
export const deleteOnRequest = new Set([
  ...contentTables,
  "sessions",
  "session_ratings",
  "journey_episode_progress",
  "user_journey_history",
  "recovery_conversations",
  "recovery_messages",
  "support_ticket_messages",
  "support_ticket_drafts",
  "support_ticket_actions",
  "support_tickets",
  "support_kb_gaps",
  "failed_message_log",
  "meta_identity_cache",
  "short_links",
  "zapi_message_dedup",
  "retention_tokens",
  "movement_recognitions",
  "movement_members",
  "portal_access_requests",
  "user_portal_tokens",
  "push_devices",
  "demo_access_invites",
  "scheduled_tasks",
  "checkout_sessions",
  "checkout_access_claims",
  "checkout_recovery_attempts",
  "checkout_funnel_events",
]);
export const detachColumns = new Set([
  "user_id",
  "profile_user_id",
  "profile_id",
  "referred_user_id",
  "member_id",
  "phone_hash",
  "email_hash",
  "action_hash",
  "referral_code",
  "provider_message_id",
  "message_sid",
  "message_id_header",
  "in_reply_to",
  "email_references",
  "imap_message_id",
  "trigger_message_sid",
  "source_message_id",
]);
export function patchFor(
  table: string,
  row: Row,
  schema: Row,
  kind: Case,
): Row {
  const patch: Row = {};
  const fields = kind === "content_12m"
    ? table === "sessions"
      ? sessionContent
      : table === "profiles"
      ? profileContent
      : new Set(["reflection_text", "response", "notes"])
    : new Set([
      ...personalColumns,
      ...detachColumns,
      ...(table === "profiles" ? profileContent : []),
      ...(table === "sessions" ? sessionContent : []),
    ]);
  for (const col of fields) {
    if (!(col in row) || !schema[col]) continue;
    const info = schema[col];
    patch[col] = info.nullable
      ? null
      : info.type === "jsonb"
      ? {}
      : info.type === "ARRAY"
      ? []
      : info.type === "boolean"
      ? false
      : "";
  }
  if (kind === "identity_5y" && schema.user_id?.nullable === false) {
    delete patch.user_id;
  }
  if (table === "profiles") {
    Object.assign(patch, {
      awaiting_time_capsule: null,
      pending_capsule_audio_url: null,
      pending_insight: null,
      capsule_state_set_at: null,
      capsule_prompt_count: 0,
      extractor_pending: false,
      extractor_pending_at: null,
    });
    // A identidade técnica de R2 continua válida para as relações existentes; não é chave nova de métricas.
    if (kind === "identity_5y") {
      delete patch.user_id;
      patch.name = "Anonimizado";
    }
  }
  if (table === "journey_episode_progress") {
    Object.assign(patch, { reflection_text: null, reflection_saved_at: null });
  }
  return patch;
}
export function shouldDelete(table: string, kind: Case): boolean {
  return kind === "content_12m"
    ? contentTables.has(table) || table === "scheduled_tasks"
    : kind === "identity_5y"
    ? contentTables.has(table) ||
      ["movement_members", "movement_recognitions", "scheduled_tasks"].includes(
        table,
      )
    : kind === "unpaid_12m" ||
      (kind === "requested" && deleteOnRequest.has(table));
}
export function hasPayment(rows: Row[]): boolean {
  return rows.some((r) =>
    Boolean(
      r.paid_at || r.entry_paid_at || r.taster_paid_at ||
        r.paid_value_cents > 0,
    )
  );
}
// Status finais da Woovi, idênticos ao conjunto CLOSED do painel de disputas PIX.
// REJECTED é final: a contestação foi negada pelo Bacen.
export const FINAL_DISPUTE_STATUSES = new Set([
  "REJECTED",
  "WON",
  "LOST",
  "CLOSED",
  "REFUNDED",
  "CANCELED",
  "CANCELLED",
]);
/** Data de encerramento comprovada: resolved_at; sem ela, updated_at. */
export function disputeClosedAt(row: Row): string | null {
  return latest([row.resolved_at]) || latest([row.updated_at]);
}
/** Status desconhecido, nulo, não final ou sem data de encerramento conta como aberta. */
export function openDispute(row: Row): boolean {
  return !FINAL_DISPUTE_STATUSES.has(String(row.status ?? "").toUpperCase()) ||
    !disputeClosedAt(row);
}
export function activeContract(row: Row): boolean {
  return ![
    "CANCELED",
    "CANCELLED",
    "INACTIVE",
    "EXPIRED",
    "REJECTED",
    "FINISHED",
    "DELETED",
  ].includes(String(row.status || "").toUpperCase());
}
export async function digest(value: string): Promise<string> {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
