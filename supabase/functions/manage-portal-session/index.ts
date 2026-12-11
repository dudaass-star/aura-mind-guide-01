import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { z } from "npm:zod@3.25.76";
import { readAnnualOffer } from "../_shared/annual-upgrade.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const BodySchema = z.object({
  action: z.enum(["schedule", "reschedule", "cancel", "start", "save_preparation", "rate", "confirm_reframe", "correct_reframe", "save_takeaway"]),
  scheduledAt: z.string().datetime().nullable().optional(),
  sessionId: z.string().uuid().nullable().optional(),
  value: z.string().max(800).nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
});

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function publicError(message: string) {
  const known = [
    "access_not_available",
    "future_time_required",
    "invalid_time_interval",
    "active_session_exists",
    "duplicate_session_window",
    "monthly_limit_reached",
    "session_not_available",
    "session_already_started",
    "session_required",
    "session_start_unavailable",
    "invalid_rating",
    "reframe_not_available",
    "correction_required",
    "value_too_long",
    "plan_required",
    "degustacao_next_session_exists",
  ];
  const code = known.find((candidate) => message.includes(candidate));
  return code === "duplicate_session_window" ? "session_time_conflict" : code || "session_update_failed";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "auth_required" }, 401);

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceKey) throw new Error("Configuração interna incompleta");

    const auth = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: claims, error: claimsError } = await auth.auth.getClaims(authHeader.slice(7));
    const userId = claims?.claims?.sub as string | undefined;
    if (claimsError || !userId) return json({ error: "auth_required" }, 401);

    const parsed = BodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: "invalid_request" }, 400);
    if (["schedule", "reschedule"].includes(parsed.data.action)) {
      if (!parsed.data.scheduledAt) return json({ error: "future_time_required" }, 400);
      const scheduled = new Date(parsed.data.scheduledAt);
      if (!Number.isFinite(scheduled.getTime()) || scheduled.getUTCMinutes() % 15 !== 0 || scheduled.getUTCSeconds() !== 0) {
        return json({ error: "invalid_time_interval" }, 400);
      }
    }

    const admin = createClient(url, serviceKey);

    // Guardar "Para você levar": texto vem do próprio fechamento da sessão da cliente, nunca do app.
    if (parsed.data.action === "save_takeaway") {
      if (!parsed.data.sessionId) return json({ error: "session_required" }, 400);
      const { data: session } = await admin.from("sessions").select("id,closure_text,ended_at,status").eq("id", parsed.data.sessionId).eq("user_id", userId).maybeSingle();
      const text = String(session?.closure_text || "").replace(/\[[^\]]*\]/g, " ").replace(/\|\|\|/g, " ").replace(/\s+/g, " ").trim();
      if (!session || session.status !== "completed" || !text) return json({ error: "session_not_available" }, 409);
      const existing = await admin.from("user_milestones").select("id").eq("user_id", userId).eq("session_id", session.id).eq("source", "user_saved").maybeSingle();
      if (existing.data) return json({ result: { id: existing.data.id, already: true } });
      const inserted = await admin.from("user_milestones").insert({ user_id: userId, session_id: session.id, source: "user_saved", milestone_text: text, milestone_date: session.ended_at || new Date().toISOString() }).select("id").maybeSingle();
      if (inserted.error) {
        // Corrida de toque duplo: o índice único devolve o registro já gravado.
        const again = await admin.from("user_milestones").select("id").eq("user_id", userId).eq("session_id", session.id).eq("source", "user_saved").maybeSingle();
        if (again.data) return json({ result: { id: again.data.id, already: true } });
        return json({ error: "session_update_failed" }, 500);
      }
      return json({ result: { id: inserted.data?.id } });
    }
    const experienceActions = ["save_preparation", "rate", "confirm_reframe", "correct_reframe"];
    const { data, error } = experienceActions.includes(parsed.data.action)
      ? await admin.rpc("record_portal_session_experience", {
          _user_id: userId,
          _session_id: parsed.data.sessionId || null,
          _action: parsed.data.action,
          _value: parsed.data.value || null,
          _rating: parsed.data.rating || null,
        })
      : await admin.rpc("manage_portal_session_internal", {
          _user_id: userId,
          _action: parsed.data.action,
          _scheduled_at: parsed.data.scheduledAt || null,
          _session_id: parsed.data.sessionId || null,
        });
    if (error) return json({ error: publicError(error.message) }, 409);

    if (parsed.data.action === "rate" && (parsed.data.rating || 0) >= 4) {
      const invite = readAnnualOffer(admin, userId).catch(() => console.warn("Convite anual indisponível; avaliação preservada"));
      const runtime = (globalThis as any).EdgeRuntime;
      if (runtime?.waitUntil) runtime.waitUntil(invite);
      else await invite;
    }

    return json({ result: data });
  } catch (error) {
    console.error("Falha ao gerenciar sessão pelo aplicativo:", error);
    return json({ error: "session_update_failed" }, 500);
  }
});