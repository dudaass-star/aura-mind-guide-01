import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.25.76';
import { streamChatCompletion, GatewayError } from 'npm:@lovable.dev/ai-gateway@0.1.21';
import type {} from '../_shared/ai-gateway/models.d.ts';
import { MAX_MESSAGE_LENGTH, MAX_CONTEXT_LENGTH, MAX_INVITE_LENGTH, OPENING_PROMPT, parseOpeningReply } from './rules.ts';

const schema = z.object({ message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH) }).strict();
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  if (Number(req.headers.get('content-length') || 0) > 4096) return json({ error: 'Mensagem muito longa.' }, 413);
  try {
    const raw = await req.text();
    if (raw.length > 4096) return json({ error: 'Mensagem muito longa.' }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json({ error: 'Mensagem inválida.' }, 400); }
    const input = schema.safeParse(body);
    if (!input.success) return json({ error: `Escreva uma mensagem de até ${MAX_MESSAGE_LENGTH} caracteres.` }, 400);

    // Entrada pública intencional: não consulta perfis nem permite iniciar sessão.
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const salt = Deno.env.get('INTERNAL_WEBHOOK_SECRET');
    if (!url || !key || !salt) throw new Error('Configuração indisponível');
    const network = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    if (!network) return json({ error: 'Não foi possível verificar este acesso. Tente novamente mais tarde.' }, 503);
    const hashKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const signature = await crypto.subtle.sign('HMAC', hashKey, new TextEncoder().encode(`v6-opening:${network}`));
    const accessHash = Array.from(new Uint8Array(signature), b => b.toString(16).padStart(2, '0')).join('');
    const admin = createClient(url, key, { auth: { persistSession: false } });
    const { data: allowed, error } = await admin.rpc('consume_v6_opening_attempt', { p_access_hash: accessHash });
    if (error) throw new Error('Proteção de uso indisponível');
    if (allowed !== true) return json({ error: 'Você enviou várias mensagens. Aguarde alguns minutos para tentar novamente.' }, 429);

    const stream = await streamChatCompletion({
      model: 'google/gemini-3-flash-preview',
      messages: [{ role: 'system', content: OPENING_PROMPT }, { role: 'user', content: input.data.message }],
      response_format: { type: 'json_schema', json_schema: { name: 'opening_reply', strict: true, schema: {
        type: 'object', additionalProperties: false, required: ['status', 'context', 'invitation'],
        properties: {
          status: { type: 'string', enum: ['eligible', 'off_scope', 'safety'] },
          context: { type: 'string', maxLength: MAX_CONTEXT_LENGTH },
          invitation: { type: 'string', maxLength: MAX_INVITE_LENGTH },
        },
      } } },
      // O orçamento inclui raciocínio; limites de fala são validados separadamente.
      max_tokens: 2500,
      temperature: 0.6,
      reasoning: { effort: 'low' },
    });
    let output = '';
    let finishReason: string | null = null;
    for await (const event of stream) {
      if ('choices' in event) {
        output += event.choices?.[0]?.delta?.content || '';
        finishReason = event.choices?.[0]?.finish_reason || finishReason;
      }
    }
    // Nenhum texto pessoal ou resposta é persistido em tabelas ou logs da aplicação.
    console.info('v6-opening-output', { characters: output.length, finishReason });
    return json(parseOpeningReply(JSON.parse(output)));
  } catch (error) {
    const safeErrors = ['Configuração indisponível', 'Proteção de uso indisponível', 'Formato inválido', 'Falas inválidas', 'Falas fora do limite', 'Metadados na fala'];
    console.error('v6-opening', error instanceof GatewayError ? { code: error.code, ids: error.ids } : error instanceof SyntaxError ? 'JSON inválido' : error instanceof Error && safeErrors.includes(error.message) ? error.message : { category: error instanceof Error ? error.name : typeof error });
    return json({ error: 'Não consegui responder agora. Sua mensagem continua aqui para você tentar novamente.' }, 503);
  }
});