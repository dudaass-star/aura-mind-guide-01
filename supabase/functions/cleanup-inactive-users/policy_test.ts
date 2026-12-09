import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { eligibility, cutoff12Months, allPages, type Profile } from './policy.ts';
import { cleanup, type Store } from './cleanup.ts';
import { authorizeCleanup } from './auth.ts';
const now = new Date('2026-12-09T23:00:00Z');
const p: Profile = { id:'profile',user_id:'user',status:'trial',created_at:'2024-01-01T00:00:00Z',updated_at:'2024-01-01T00:00:00Z',trial_started_at:null,last_message_date:null,last_user_message_at:null,taster_paid_at:null,email:'test@example.invalid',asaas_customer_id:null };
Deno.test('cancelados e outros status são sempre preservados',()=>{
 for(const status of ['canceled','canceling','active','degustacao','demo','taster','past_due','inactive']) assertEquals(eligibility({...p,status},null,now),null);
});
Deno.test('12 meses civis: limite exato preservado, anterior elegível',()=>{
 assertEquals(cutoff12Months(now).toISOString(),'2025-12-09T23:00:00.000Z');
 assertEquals(eligibility(p,'2025-12-09T23:00:00Z',now),null);
 assertEquals(eligibility(p,'2025-12-09T22:59:59Z',now),'expired_trials');
});
Deno.test('ano bissexto e virada de dia em BRT',()=>{
 assertEquals(cutoff12Months(new Date('2024-02-29T23:00Z')).toISOString(),'2023-02-28T23:00:00.000Z');
 assertEquals(cutoff12Months(new Date('2024-03-01T01:00Z')).toISOString(),'2023-03-01T01:00:00.000Z');
});
Deno.test('interação recente em cada fonte protege',()=>{
 assertEquals(eligibility(p,'2026-12-01T00:00Z',now),null);
 assertEquals(eligibility({...p,last_user_message_at:'2026-12-01T00:00Z'},null,now),null);
 assertEquals(eligibility({...p,last_message_date:'2026-12-01'},null,now),null);
 assertEquals(eligibility({...p,trial_started_at:'2026-12-01T00:00Z'},null,now),null);
 assertEquals(eligibility({...p,created_at:'2026-12-01T00:00Z'},null,now),null);
});
Deno.test('datas ausentes ou inválidas e identidade ausente não antecipam limpeza',()=>{
 assertEquals(eligibility({...p,created_at:''},null,now),null);
 assertEquals(eligibility({...p,last_message_date:'inválido'},null,now),null);
 assertEquals(eligibility({...p,user_id:null},null,now),null);
});
Deno.test('grupos são exclusivos e taster pago nunca entra',()=>{
 assertEquals(eligibility(p,null,now),'ghost_trials');
 assertEquals(eligibility(p,'2024-02-01T00:00Z',now),'expired_trials');
 assertEquals(eligibility({...p,taster_paid_at:'2024-01-02'},null,now),null);
});
Deno.test('paginação continua acima de mil registros',async()=>{
 const values=Array.from({length:1501},(_,i)=>i); let calls=0;
 assertEquals((await allPages(async(a,b)=>{calls++;return values.slice(a,b+1)})).length,1501);
 assertEquals(calls,4);
});
function fake(overrides: Partial<Store> = {}) { let deletes=0; const store: Store={
 trials:async()=>[p,{...p,id:'canceled',status:'canceled'}],inbound:async()=>null,financiallyProtected:async()=>false,fresh:async()=>p,
 remove:async()=>{deletes++;return true},...overrides}; return {store,deletes:()=>deletes}; }
Deno.test('dry_run conta candidatos sem nenhuma exclusão e zero cancelados',async()=>{
 const f=fake(); const result=await cleanup(f.store,true,now);
 assertEquals(result.breakdown,{ghost_trials:1,expired_trials:0,old_canceled:0});
 assertEquals(result.deleted,0);assertEquals(f.deletes(),0);
});
Deno.test('pagamento ou incerteza preserva e não conta candidato',async()=>{
 const f=fake({financiallyProtected:async()=>true});const result=await cleanup(f.store,true,now);
 assertEquals(result.candidates,0);assertEquals(result.preserved_financial_or_uncertain,1);assertEquals(f.deletes(),0);
});
Deno.test('erro de leitura financeira preserva e não oculta erro como zero bem-sucedido',async()=>{
 const f=fake({financiallyProtected:async()=>{throw Error('simulado')}});const result=await cleanup(f.store,true,now);
 assertEquals(result.success,false);assertEquals(result.errors.length,1);assertEquals(f.deletes(),0);
});
Deno.test('mudança concorrente de status, interação ou versão impede exclusão simulada',async()=>{
 for(const current of [{...p,status:'canceled'},{...p,last_user_message_at:'2026-12-01T00:00Z'},{...p,updated_at:'2026-12-01T00:00Z'}]){
 const f=fake({fresh:async()=>current});const result=await cleanup(f.store,false,now);assertEquals(result.changed_before_delete,1);assertEquals(f.deletes(),0);}
});
Deno.test('contrato de execução só usa exclusor fictício e conta exclusão efetiva',async()=>{
 const f=fake();const result=await cleanup(f.store,false,now);assertEquals(result.deleted,1);assertEquals(f.deletes(),1);
});
Deno.test('erro inicial interrompe sem deletar',async()=>{
 const f=fake({trials:async()=>{throw Error('simulado')}});try{await cleanup(f.store,true,now);throw Error('deveria falhar')}catch(e){assertEquals((e as Error).message,'simulado')} assertEquals(f.deletes(),0);
});
const denied=()=>new Response('Unauthorized',{status:401});
const request=(token?:string)=>new Request('https://test.invalid',{headers:token?{Authorization:`Bearer ${token}`}:{}});
Deno.test('anônimo, legado e não-admin recusados',async()=>{
 let checks=0; assertEquals(await authorizeCleanup(request(),true,async()=>{checks++;return 'admin'},denied),401);assertEquals(checks,0);
 assertEquals(await authorizeCleanup(request('legacy'),true,async()=> 'invalid',denied),401);
 assertEquals(await authorizeCleanup(request('user'),true,async()=> 'user',denied),403);
});
Deno.test('admin somente simula e cron autenticado permite ambos contratos',async()=>{
 assertEquals(await authorizeCleanup(request('admin'),true,async()=> 'admin',denied),null);
 assertEquals(await authorizeCleanup(request('admin'),false,async()=> 'admin',denied),403);
 for(const dryRun of [true,false]) assertEquals(await authorizeCleanup(request('cron'),dryRun,async()=> 'invalid',()=>null),null);
});
Deno.test('erro de configuração ou validação de identidade não libera',async()=>{
 assertEquals(await authorizeCleanup(request('admin'),true,async()=> 'admin',()=>new Response('config',{status:500})),500);
 assertEquals(await authorizeCleanup(request('admin'),true,async()=>{throw Error('simulado')},denied),401);
});
