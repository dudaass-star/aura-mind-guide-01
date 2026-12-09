import { getPhoneVariations } from "../zapi-client.ts";
import { email, phone, type Row } from "./policy.ts";
export function checked<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw Error("Falha de leitura; preservar");
  return result.data;
}
export async function pages(
  read: (from: number, to: number) => Promise<Row[]>,
  size = 500,
): Promise<Row[]> {
  const result: Row[] = [];
  for (let from = 0;; from += size) {
    const page = await read(from, from + size - 1);
    result.push(...page);
    if (page.length < size) return result;
  }
}
export const tableKeys: Record<string, string> = {
  data_retention_states: "subject_key",
  aura_response_state: "user_id",
  user_evolution_summary: "user_id",
  user_portraits: "user_id",
  recovery_conversations: "phone",
  zapi_message_dedup: "message_id",
};
export const userTables = [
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
  "sessions",
  "session_ratings",
  "journey_episode_progress",
  "journey_reflection_feedback",
  "user_journey_history",
  "aura_response_state",
  "conversation_followups",
  "chat_response_recovery",
  "scheduled_tasks",
  "notification_deliveries",
  "retention_events",
  "retention_tokens",
  "cancellation_feedback",
  "movement_members",
  "movement_usage_events",
  "user_portal_tokens",
  "push_devices",
  "push_notification_events",
  "portal_value_events",
  "chat_turn_metrics",
  "token_usage_logs",
];
export const financialTables = [
  "asaas_payments",
  "asaas_pix_authorizations",
  "woovi_charges",
  "woovi_subscriptions",
  "inter_pix_charges",
  "inter_pix_recurrences",
];
export const contactTables = [
  "checkout_sessions",
  "checkout_access_claims",
  "checkout_recovery_attempts",
  "recovery_conversations",
  "recovery_messages",
  "taster_offers",
  "dunning_attempts",
  "retention_offers",
  "cancellation_feedback",
  "support_tickets",
  "email_send_log",
  "failed_message_log",
  "meta_identity_cache",
  "short_links",
  "zapi_message_dedup",
];
export function makeStore(db: any) {
  async function read(
    table: string,
    column?: string,
    value?: unknown,
  ): Promise<Row[]> {
    return await pages(async (a, b) => {
      let q = db.from(table).select("*").order(tableKeys[table] || "id").range(
        a,
        b,
      );
      if (column) q = q.eq(column, value);
      return checked(await q) || [];
    });
  }
  return {
    db,
    read,
    profiles: () => read("profiles"),
    contact: async (
      table: string,
      target: Row,
      schema: Row,
    ): Promise<Row[]> => {
      const result: Row[] = [];
      for (
        const col of [
          "email",
          "email_normalized",
          "customer_email",
          "recipient_email",
        ]
      ) {
        if (schema[col] && email(target.email)) {
          result.push(
            ...await pages(async (a, b) =>
              checked(
                await db.from(table).select("*").ilike(
                  col,
                  email(target.email).replace(/[%_]/g, "\\$&"),
                ).order(tableKeys[table] || "id").range(a, b),
              ) || []
            ),
          );
        }
      }
      for (
        const col of [
          "phone",
          "customer_phone",
          "phone_raw",
          "phone_normalized",
          "phone_resolved",
        ]
      ) {
        if (schema[col] && phone(target.phone)) {
          const values = Array.from(
            new Set([
              ...getPhoneVariations(target.phone),
              target.phone,
              phone(target.phone),
            ]),
          );
          result.push(
            ...await pages(async (a, b) =>
              checked(
                await db.from(table).select("*").in(col, values).order(
                  tableKeys[table] || "id",
                ).range(a, b),
              ) || []
            ),
          );
        }
      }
      return result;
    },
    schema: async () => checked(await db.rpc("data_retention_schema")) as Row,
    state: async (key: string) =>
      checked(
        await db.from("data_retention_states").select("*").eq(
          "subject_key",
          key,
        ).maybeSingle(),
      ) as Row | null,
    inbound: async (uid: string) =>
      checked(
        await db.from("messages").select("created_at").eq("user_id", uid).eq(
          "role",
          "user",
        ).order("created_at", { ascending: false }).limit(1),
      ) as Row[],
    older: async (table: string, cutoff: string) =>
      pages(async (a, b) =>
        checked(
          await db.from(table).select("*").lte("created_at", cutoff).order(
            tableKeys[table] || "id",
          ).range(a, b),
        ) || []
      ),
    storage: async (bucket: string, prefix: string): Promise<Row[]> =>
      pages(async (a, b) =>
        checked(
          await db.storage.from(bucket).list(prefix, {
            limit: b - a + 1,
            offset: a,
            sortBy: { column: "name", order: "asc" },
          }),
        ) || []
      ),
  };
}
export type Store = ReturnType<typeof makeStore>;
export function contactsMatch(row: Row, p: Row): boolean {
  return [
    row.email,
    row.email_normalized,
    row.customer_email,
    row.recipient_email,
  ].some((v) => email(v) && email(v) === email(p.email)) ||
    [
      row.phone,
      row.customer_phone,
      row.phone_raw,
      row.phone_normalized,
      row.phone_resolved,
    ].some((v) => phone(v) && phone(v) === phone(p.phone));
}
