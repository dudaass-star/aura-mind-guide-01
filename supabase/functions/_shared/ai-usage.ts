import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type UsageEnvelope = {
  usage?: {
    prompt_tokens?: number | null;
    completion_tokens?: number | null;
    input_tokens?: number | null;
    output_tokens?: number | null;
    prompt_tokens_details?: { cached_tokens?: number | null } | null;
  } | null;
  usageMetadata?: {
    promptTokenCount?: number | null;
    candidatesTokenCount?: number | null;
    thoughtsTokenCount?: number | null;
    cachedContentTokenCount?: number | null;
  } | null;
};

export type AIUsageEntry = {
  functionName: string;
  callType: string;
  model: string;
  userId?: string | null;
};

/**
 * Registra o envelope já recebido sem alterar a chamada nem atrasar a resposta.
 * Ausência de usage ainda gera uma linha de contagem, com unidades nulas.
 */
export function recordAIUsage(
  entry: AIUsageEntry,
  payload?: UsageEnvelope | null,
) {
  const usage = payload?.usage;
  const metadata = payload?.usageMetadata;
  const candidates = metadata?.candidatesTokenCount;
  const thoughts = metadata?.thoughtsTokenCount;
  const completion = candidates == null && thoughts == null ? null : (candidates ?? 0) + (thoughts ?? 0);
  const prompt = usage?.prompt_tokens ?? usage?.input_tokens ?? metadata?.promptTokenCount ?? null;
  const output = usage?.completion_tokens ?? usage?.output_tokens ?? completion;
  const cached = usage?.prompt_tokens_details?.cached_tokens ?? metadata?.cachedContentTokenCount ?? null;
  const row = {
    function_name: entry.functionName,
    call_type: entry.callType,
    model: entry.model,
    prompt_tokens: prompt,
    completion_tokens: output,
    total_tokens: prompt == null && output == null ? null : (prompt ?? 0) + (output ?? 0),
    cached_tokens: cached,
    user_id: entry.userId ?? null,
  };

  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const write = Promise.resolve(supabase.from("token_usage_logs").insert(row))
      .then(() => undefined)
      .catch(() => undefined);
    const runtime = (globalThis as { EdgeRuntime?: { waitUntil: (promise: Promise<unknown>) => void } }).EdgeRuntime;
    if (runtime) runtime.waitUntil(write);
    else void write;
  } catch {
    // Telemetria nunca interfere na resposta da função.
  }
}
