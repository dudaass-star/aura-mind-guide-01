import {test,expect,afterEach} from 'bun:test';
import {sendPushToUser} from '../supabase/functions/_shared/push-notifications';
const oldDeno=Object.getOwnPropertyDescriptor(globalThis,'Deno');const oldFetch=globalThis.fetch;
afterEach(()=>{globalThis.fetch=oldFetch;if(oldDeno)Object.defineProperty(globalThis,'Deno',oldDeno);else Reflect.deleteProperty(globalThis,'Deno');});
function fake(disabled:any,devices:any[]=[]){
 Object.defineProperty(globalThis,'Deno',{configurable:true,value:{env:{get:()=> 'somente-teste'}}});
 const calls:any[]=[];
 const db={rpc:async()=>({data:true,error:null}),from:(table:string)=>{let head=false;let value:any;const q:any={select:(_:any,o:any)=>{head=!!o?.head;return q},eq:()=>q,insert:(v:any)=>{calls.push([table,'insert',v]);return q},update:(v:any)=>{calls.push([table,'update',v]);return q},maybeSingle:async()=>({data:{promotional_push_disabled_at:disabled},error:null}),then:(r:any)=>r({data:table==='push_devices'&&!head?devices:null,count:devices.length,error:null})};return q}};
 globalThis.fetch=async()=>{throw new Error('não enviar neste cenário')};
 return {db,calls};
}
test('preferência desligada bloqueia anual sem tentar enviar',async()=>{
 const {db}=fake('2026-12-01');expect((await sendPushToUser(db,'owner',{title:'t',body:'b',path:'/meu-espaco',type:'annual_upgrade'})).reason).toBe('promotional_push_disabled');
});
test('ausência de escolha continua permitida e registra inexistência de aparelho',async()=>{
 const {db}=fake(null);const result=await sendPushToUser(db,'owner',{title:'t',body:'b',path:'/meu-espaco',type:'annual_upgrade'});
 expect(result.reason).toBe('no_devices');expect(result.diagnostics?.devices_enabled).toBe(0);
});
test('serviço ignora preferência promocional e registra aplicativo em primeiro plano',async()=>{
 const {db}=fake('2026-12-01',[{id:'d',token:'teste',is_foreground:true,last_seen_at:new Date().toISOString()}]);
 expect((await sendPushToUser(db,'owner',{title:'t',body:'b',path:'/meu-espaco',type:'new_reply'})).reason).toBe('app_visible');
});
test('token inválido fica desativado e diagnóstico preserva falha e quantidade',async()=>{
 const {db,calls}=fake(null,[{id:'d',token:'teste',is_foreground:false,last_seen_at:new Date().toISOString()}]);
 globalThis.fetch=async()=>new Response('{"error":"UNREGISTERED"}',{status:404});
 const result=await sendPushToUser(db,'owner',{title:'t',body:'b',path:'/meu-espaco',type:'annual_upgrade'});
 expect(result.reason).toBe('stale_devices');expect(result.diagnostics?.stale_tokens).toBe(1);expect(result.diagnostics?.provider_statuses).toEqual([404]);expect(result.diagnostics?.invalidation_codes).toEqual(['UNREGISTERED']);
 expect(calls).toContainEqual(['push_devices','update',{enabled:false}]);
});
test('falha transitória fica registrada sem desativar aparelho',async()=>{
 const {db,calls}=fake(null,[{id:'d',token:'teste',is_foreground:false,last_seen_at:new Date().toISOString()}]);
 globalThis.fetch=async()=>{throw new Error('rede')};
 const result=await sendPushToUser(db,'owner',{title:'t',body:'b',path:'/meu-espaco',type:'annual_upgrade'});
 expect(result.reason).toBe('delivery_failed');expect(result.diagnostics?.failed).toBe(1);
 expect(calls.some(r=>r[0]==='push_devices'&&r[1]==='update')).toBe(false);
 expect(calls.some(r=>r[2]?.metadata?.reason==='provider_network_error')).toBe(true);
});

test('desligar continua bloqueando mesmo quando serviço push não está configurado',async()=>{
 const {db}=fake('2026-12-01');Object.defineProperty(globalThis,'Deno',{configurable:true,value:{env:{get:()=> undefined}}});
 expect((await sendPushToUser(db,'owner',{title:'t',body:'b',path:'/meu-espaco',type:'annual_upgrade'})).reason).toBe('promotional_push_disabled');
});
