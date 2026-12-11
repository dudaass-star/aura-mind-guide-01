import { expect, test } from 'bun:test';
import ts from 'typescript';
import { pixPlanChangeError } from '../supabase/functions/change-subscription-plan/pix-plan-change-error';
const notices = [
 'Já existe uma autorização válida para outra escolha. Aguarde a expiração antes de gerar uma nova.',
 'Sua assinatura mudou. Atualize a tela antes de tentar a troca novamente.',
 'Sua autorização ainda está sendo preparada. Tente novamente em alguns segundos.',
 'Esta autorização já foi aprovada ou paga. Atualize seu plano antes de tentar novamente.',
 'Sua autorização está sendo atualizada. Tente novamente em alguns segundos.',
];
for (const message of notices) test('aviso PIX chega intacto: '+message, async()=>{
 expect(await pixPlanChangeError(null,{context:Response.json({error:message},{status:409})})).toEqual({message,status:409});
 expect(await pixPlanChangeError({error:message},null)).toEqual({message,status:409});
});
test('erro interno ou rede não expõe provedor e orienta suporte no App',async()=>{
 for(const error of [new Error('private-provider-detail'),{context:new Response('invalid-json',{status:502})},{context:Response.json({error:'private-provider-detail'},{status:500})}]) {
  const result=await pixPlanChangeError(null,error);
  expect(result.status).toBe(502);expect(result.message).toContain('suporte no App');expect(result.message).not.toContain('WhatsApp');expect(result.message).not.toContain('private-provider-detail');
 }
});
async function harness(valid=true,subject='owner') {
 const source=await Bun.file('supabase/functions/change-subscription-plan/index.ts').text();
 const code=ts.transpileModule(source.replace(/^import .*;\n/gm,''),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
 let handler:any;let reads=0;
 const client={auth:{getClaims:async()=>({data:valid?{claims:{sub:subject}}:null,error:valid?null:new Error('invalid')})},from:()=>{reads++;throw new Error('must not read');}};
 new Function('serve','Stripe','createClient','stripeSubscriptionDescription','pixPlanChangeError','Deno','exports',code)((h:any)=>handler=h,{},()=>client,()=>'',pixPlanChangeError,{env:{get:()=> 'fixture'}},{});
 return {handler,reads:()=>reads};
}
test('troca real recusa anônimo e JWT inválido antes de consultar assinatura',async()=>{
 const h=await harness(false);
 for(const authorization of ['', 'Bearer invalid']) {
 const r=await h.handler(new Request('https://fixture.invalid',{method:'POST',headers:{'Content-Type':'application/json',Authorization:authorization},body:JSON.stringify({userId:'owner',targetPlan:'essencial',billing:'yearly'})}));
 expect(r.status).toBe(401);await r.text();expect(h.reads()).toBe(0);
 }
});
test('troca real recusa identidade de outro cliente antes de consultar assinatura',async()=>{
 const h=await harness(true,'another');const r=await h.handler(new Request('https://fixture.invalid',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer fixture'},body:JSON.stringify({userId:'owner',targetPlan:'essencial',billing:'yearly'})}));expect(r.status).toBe(403);await r.text();expect(h.reads()).toBe(0);
});
