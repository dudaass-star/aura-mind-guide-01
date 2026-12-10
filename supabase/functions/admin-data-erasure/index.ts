import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2.120.0/cors";
import { z } from "https://esm.sh/zod@3.25.76";
import { makeStore } from "../_shared/data-retention/store.ts";
import { buildPlan, executePlan } from "../_shared/data-retention/engine.ts";
import { verifyErasureAdmin } from "./auth.ts";
import {
  confirmToken,
  validateToken,
} from "../_shared/data-retention/confirmation.ts";
const input = z.object({
  profile_id: z.string().uuid(),
  action: z.enum(["preview", "execute"]).default("preview"),
  confirmation: z.string().max(2000).optional(),
}).strict();
export async function handler(req: Request): Promise<Response> {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Método não permitido" }, 405);
  }
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "Não autorizado" }, 401);
  }
  const url = Deno.env.get("SUPABASE_URL"),
    anon = Deno.env.get("SUPABASE_ANON_KEY"),
    key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !key) {
    return json({ error: "Serviço indisponível" }, 503);
  }
  const auth = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
  });
  const verified = await verifyErasureAdmin(auth, authorization.slice(7));
  if (verified.status !== 200) {
    return json({
      error: verified.status === 403
        ? "Somente administrador"
        : "Não autorizado",
    }, verified.status);
  }
  const uid = verified.uid!;
  let body;
  try {
    body = input.parse(await req.json());
  } catch {
    return json({ error: "Parâmetros inválidos" }, 400);
  }
  try {
    const store = makeStore(createClient(url, key));
    const profiles = await store.profiles();
    const profile = profiles.find((p) => p.id === body.profile_id);
    if (!profile) return json({ error: "Perfil não encontrado" }, 404);
    const plan = await buildPlan(
      store,
      profile,
      "requested",
      profiles,
      await store.schema(),
    );
    if (body.action === "preview") {
      return json({
        dry_run: true,
        counts: plan.counts,
        blocked: plan.blocked,
        notes: plan.notes,
        confirmation: plan.blocked.length
          ? null
          : await confirmToken(key, uid, profile.id, plan.fingerprint),
        expires_in_seconds: 300,
        historical_impact:
          "A pessoa excluída deixa os números históricos; impacto estimado de uma pessoa por pedido.",
      });
    }
    if (plan.blocked.length) {
      return json({ error: "Exclusão bloqueada", blocked: plan.blocked }, 409);
    }
    if (
      !body.confirmation ||
      !await validateToken(
        key,
        body.confirmation,
        uid,
        profile.id,
        plan.fingerprint,
      )
    ) {
      return json({
        error: "Prévia expirada ou dados alterados. Confira novamente.",
      }, 409);
    }
    await executePlan(store, plan, uid);
    return json({ success: true, counts: plan.counts });
  } catch {
    console.error("Falha na política de dados; operação não concluída");
    return json({
      error:
        "Não foi possível concluir. Dados preservados ou manifesto pendente para reconciliação.",
    }, 500);
  }
}
Deno.serve(handler);
