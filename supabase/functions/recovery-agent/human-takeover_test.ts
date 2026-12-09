import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

// Captura o handler real; toda requisição externa é interceptada no teste.
let handler: (req: Request) => Promise<Response>;
const originalServe = Deno.serve;
Deno.serve = ((fn: typeof handler) => { handler = fn; return {} as any; }) as typeof Deno.serve;
Deno.env.set('SUPABASE_URL', 'https://recovery-test.invalid');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'isolated-test-key');
await import('./index.ts');
Deno.serve = originalServe;

Deno.test('handler real: tomada vence lite/taster antes de qualquer efeito', async () => {
  const originalFetch = globalThis.fetch;
  const effects: string[] = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (init?.method && !['GET','HEAD'].includes(init.method)) throw new Error('Escrita ou chamada externa proibida');
    if (url.includes('/recovery_agent_config?')) return Promise.resolve(new Response(JSON.stringify([{id:1,enabled:true}]), {headers:{'Content-Type':'application/json'}}));
    if (url.includes('/recovery_conversations?') && url.includes('human_takeover_at')) return Promise.resolve(new Response(JSON.stringify([{human_takeover_at:'2026-12-09T12:00:00Z'}]), {headers:{'Content-Type':'application/json'}}));
    effects.push(url.split('?')[0]); throw new Error('Fluxo ultrapassou a pausa humana');
  }) as typeof fetch;
  try {
    for (const text of ['Quero o Lite','Quero experimentar uma sessão avulsa','Voltei depois de 48 horas']) {
      const response = await handler(new Request('https://handler.invalid', {method:'POST',body:JSON.stringify({phone:'5511999999999',inbound_text:text})}));
      assertEquals(response.status,200); assertEquals(await response.json(),{skipped:'human_takeover'});
    }
    assertEquals(effects,[]);
  } finally { globalThis.fetch=originalFetch; }
});

Deno.test('drenagem real: não limpa nem invoca conversa assumida', async () => {
  const originalFetch=globalThis.fetch; const effects: string[]=[];
  globalThis.fetch=((input: RequestInfo|URL,init?: RequestInit) => {
    const url=String(input);
    if (init?.method && !['GET','HEAD'].includes(init.method)) {effects.push(init.method);throw new Error('Efeito proibido');}
    if (url.includes('human_takeover_at')) return Promise.resolve(new Response(JSON.stringify([{human_takeover_at:'2026-12-09'}]),{headers:{'Content-Type':'application/json'}}));
    if (url.includes('pending_reply_at')) return Promise.resolve(new Response(JSON.stringify([{phone:'5511999999999',pending_inbound:'quero o Lite'}]),{headers:{'Content-Type':'application/json'}}));
    throw new Error('Consulta inesperada');
  }) as typeof fetch;
  try {
    const response=await handler(new Request('https://handler.invalid',{method:'POST',body:JSON.stringify({flush_pending:true})}));
    assertEquals(response.status,200);assertEquals(await response.json(),{ok:true,flushed:0});assertEquals(effects,[]);
  } finally {globalThis.fetch=originalFetch;}
});
