import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
let handler: (req: Request) => Promise<Response>;
const serve = Deno.serve;
Deno.serve = ((fn: typeof handler) => { handler = fn; return {} as any; }) as typeof Deno.serve;
Deno.env.set('SUPABASE_URL','https://admin-test.invalid');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY','test-only-service');
Deno.env.set('SUPABASE_ANON_KEY','test-only-anon');
await import('./index.ts');
Deno.serve = serve;
Deno.test('Panorama: sem login é recusado antes de ler dados privados', async () => {
  const fetch = globalThis.fetch; let reads = 0;
  globalThis.fetch = (()=>{ reads++; throw new Error('Rede proibida'); }) as typeof fetch;
  try { const response = await handler(new Request('https://handler.invalid',{method:'POST',body:'{}'})); assertEquals(response.status,401);assertEquals(reads,0); }
  finally {globalThis.fetch=fetch;}
});
Deno.test('Panorama: não-admin é recusado antes de ler pessoas e avisos', async () => {
  const fetch = globalThis.fetch; const calls:string[]=[];
  const encode = (value:object)=>btoa(JSON.stringify(value)).replaceAll('=','').replaceAll('+','-').replaceAll('/','_');
  const token=`${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:'11111111-1111-4111-8111-111111111111',exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'})}.test`;
  globalThis.fetch = ((input:RequestInfo|URL)=>{
    const url=String(input);calls.push(url);
    if(url.includes('/auth/v1/user')) return Promise.resolve(new Response(JSON.stringify({id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated'}),{headers:{'Content-Type':'application/json'}}));
    if(url.includes('/rpc/has_role')) return Promise.resolve(new Response('false',{headers:{'Content-Type':'application/json'}}));
    throw new Error('Leitura privada proibida');
  }) as typeof fetch;
  try {const response=await handler(new Request('https://handler.invalid',{method:'POST',headers:{Authorization:`Bearer ${token}`},body:'{}'}));assertEquals(response.status,403);assertEquals(calls.some(url=>url.includes('notification_deliveries')),false);}
  finally {globalThis.fetch=fetch;}
});
