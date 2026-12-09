import { requireAdminOrServiceRole } from "../_shared/admin-auth.ts";
import { getRecoveryAlerts, getRecoveryMessage, listRecoveryMessages, sendRecoveryTemplate } from "../_shared/twilio-recovery-client.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authError = await requireAdminOrServiceRole(req, corsHeaders);
  if (authError) return authError;
  try {
    const { phone, contentSid, name, messageSid, listOnly, vars, alerts } = await req.json();
    if (alerts && messageSid) {
      const a = await getRecoveryAlerts(messageSid);
      return new Response(JSON.stringify(a), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: a.success ? 200 : 500,
      });
    }
    if (messageSid) {
      const status = await getRecoveryMessage(messageSid);
      return new Response(JSON.stringify(status), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: status.success ? 200 : 500,
      });
    }
    if (listOnly && phone) {
      const messages = await listRecoveryMessages(phone);
      return new Response(JSON.stringify(messages), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: messages.success ? 200 : 500,
      });
    }
    const sid = contentSid || "HX988544a4c9dd6f79db19dc1427331f02";
    const contentVars = vars && typeof vars === "object" ? vars : { "1": name || "Robson" };
    const result = await sendRecoveryTemplate(phone, sid, contentVars);
    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: result.success ? 200 : 500,
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});