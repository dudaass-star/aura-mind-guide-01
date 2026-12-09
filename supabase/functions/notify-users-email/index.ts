import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

// Função desativada: o aviso antigo de manutenção não pode mais ser disparado.
// Nenhuma credencial, tabela ou provedor é consultado, inclusive para administradores.
Deno.serve((req) => {
  return new Response(
    JSON.stringify({ error: "Função desativada." }),
    {
      status: 410,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
});
