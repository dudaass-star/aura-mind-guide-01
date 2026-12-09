import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { authorizeReconciliation } from './auth.ts';
const denied = () => new Response('Unauthorized',{status:401});
Deno.test('anônimo e token inválido são recusados; nenhum efeito',async()=>{
 let checks=0;
 assertEquals(await authorizeReconciliation(new Request('https://test.invalid'),true,async()=>{checks++;return true},denied),401);
 assertEquals(checks,0);
 assertEquals(await authorizeReconciliation(new Request('https://test.invalid',{headers:{Authorization:'Bearer invalid'}}),true,async()=>false,denied),403);
});
Deno.test('admin só pode simular; autenticação gerenciada autoriza o cron',async()=>{
 const req=new Request('https://test.invalid',{headers:{Authorization:'Bearer test-admin'}});
 assertEquals(await authorizeReconciliation(req,true,async()=>true,denied),null);
 assertEquals(await authorizeReconciliation(req,false,async()=>true,denied),401);
 assertEquals(await authorizeReconciliation(req,false,async()=>false,()=>null),null);
});
