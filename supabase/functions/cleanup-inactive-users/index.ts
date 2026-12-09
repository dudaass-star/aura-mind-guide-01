import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2.120.0/cors";
import { z } from "https://esm.sh/zod@3.25.76";
import { authorizeCleanup } from "./auth.ts";
import { runRetention } from "../_shared/data-retention/engine.ts";
import { makeStore } from "../_shared/data-retention/store.ts";

const input = z.object({ dry_run: z.boolean().default(true) }).strict();
Deno.serve(async (req) => {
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
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !key || !anon) {
    return json({ error: "Serviço indisponível" }, 503);
  }
  const text = await req.text();
  let body: unknown;
  try {
    body = text.trim() ? JSON.parse(text) : {};
  } catch {
    return json({ error: "Corpo inválido" }, 400);
  }
  const parsed = input.safeParse(body);
  if (!parsed.success) return json({ error: "Parâmetros inválidos" }, 400);
  const { dry_run } = parsed.data;
  const status = await authorizeCleanup(req, dry_run, async (token) => {
    const authDb = createClient(url, anon, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data, error } = await authDb.auth.getClaims(token);
    if (error || typeof data?.claims?.sub !== "string") return "invalid";
    const { data: admin, error: roleError } = await authDb.rpc("has_role", {
      _user_id: data.claims.sub,
      _role: "admin",
    });
    return !roleError && admin === true ? "admin" : "user";
  });
  if (status) return json({ error: "Não autorizado" }, status);
  try {
    const result = await runRetention(
      makeStore(createClient(url, key)),
      dry_run,
    );
    console.log(JSON.stringify(result));
    return json(result, result.success ? 200 : 500);
  } catch {
    console.error("Falha na leitura da limpeza; execução interrompida");
    return json({
      success: false,
      dry_run,
      deleted: 0,
      error: "Falha de leitura; nenhum candidato autorizado",
    }, 500);
  }
});
