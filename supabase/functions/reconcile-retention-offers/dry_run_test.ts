import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
let handler: (req: Request)=>Promise<Response>;
const serve=Deno.serve;
Deno.serve=((fn:typeof handler)=>{handler=fn;return {} as any;}) as typeof Deno.serve;
Deno.env.set('SUPABASE_URL','https://reconciliation-test.invalid');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY','test-service');
Deno.env.set('LOVABLE_CRON_SECRET','test-managed');
Deno.env.set('STRIPE_SECRET_KEY','sk_test_simulated_only');
await import('./index.ts');Deno.serve=serve;
Deno.test('handler dry-run: pagamento encontrado não grava oferta nem evento',async()=>{
 const original=globalThis.fetch;let writes=0,providerReads=0;
 globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  const url=String(input);const method=init?.method || (input instanceof Request?input.method:'GET');
  if(!['GET','HEAD'].includes(method)){writes++;throw new Error('Escrita proibida');}
  let body:unknown;
  if(url.includes('/retention_offers?'))body=[{id:'simulated-offer',gateway:'stripe',status:'payment_pending',created_at:'2026-12-01T00:00Z',provider_subscription_id:'sub_simulated'}];
  else if(url.includes('api.stripe.com/v1/invoices')){providerReads++;body={object:'list',data:[{id:'in_simulated',amount_paid:1000,created:Date.parse('2026-12-02T00:00Z')/1000}],has_more:false};}
  else throw new Error('Rede inesperada: '+url.split('?')[0]);
  return new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}});
 }) as typeof fetch;
 try{
  const response=await handler(new Request('https://handler.invalid',{method:'POST',headers:{Authorization:'Bearer test-managed'},body:'{"dry_run":true}'}));
  assertEquals(response.status,200);const result=await response.json();assertEquals(result.processed,1);assertEquals(result.would_apply,1);assertEquals(result.errors,0);assertEquals(writes,0);assertEquals(providerReads,1);
 }finally{globalThis.fetch=original;}
});
Deno.test('handler anônimo não lê dados nem chama provedor',async()=>{
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=(()=>{calls++;throw new Error('Rede proibida');}) as typeof fetch;
 try{const response=await handler(new Request('https://handler.invalid',{method:'POST',body:'{}'}));assertEquals(response.status,401);assertEquals(calls,0);assertEquals(response.headers.get('Access-Control-Allow-Origin'),'*');}
 finally{globalThis.fetch=original;}
});
