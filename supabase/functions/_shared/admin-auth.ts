import { createClient } from "npm:@supabase/supabase-js@2";

type CorsHeaders = Record<string, string>;

function authResponse(
  status: 401 | 403 | 500,
  corsHeaders: CorsHeaders,
): Response {
  return new Response(
    JSON.stringify({ error: status === 401 ? "Unauthorized" : status === 403 ? "Forbidden" : "Configuração de autenticação indisponível" }),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}

export function isServiceRoleRequest(req: Request, serviceRoleKey: string): boolean {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ") || !serviceRoleKey) return false;
  return authHeader.slice("Bearer ".length).trim() === serviceRoleKey;
}

/**
 * Permite apenas a service role interna ou um usuário autenticado com papel admin.
 * Deve ser chamada antes de ler o corpo, consultar dados ou acionar provedores.
 */
export async function requireAdminOrServiceRole(
  req: Request,
  corsHeaders: CorsHeaders,
): Promise<Response | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return authResponse(401, corsHeaders);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return authResponse(500, corsHeaders);
  }

  if (isServiceRoleRequest(req, serviceRoleKey)) return null;

  const token = authHeader.slice("Bearer ".length).trim();
  const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string" || !userId) {
    return authResponse(401, corsHeaders);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
  const { data: isAdmin, error: adminError } = await supabaseAdmin.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (adminError || isAdmin !== true) return authResponse(403, corsHeaders);

  return null;
}
