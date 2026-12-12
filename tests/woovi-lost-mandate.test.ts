import {test,expect} from 'bun:test';
import {readFileSync} from 'node:fs';
import {canRunLostMandateTask,canRunWooviTask} from '../supabase/functions/execute-scheduled-tasks/woovi-task-policy';
import {recoveryAlreadyHandled,recoveryPaymentBoundary,enqueueWooviRecovery,voluntarilyCanceled} from '../supabase/functions/_shared/woovi-recovery';
const profile={id:'p',user_id:'auth',card_gateway:'woovi'};
const mandate={user_id:'p',status:'CANCELADA',mandate_approved_at:'2026-12-01',replaced_by_subscription_id:null};
test('mandate_revoked_webhook entra na exceção sem liberar débito ou cancelamento voluntário',()=>{
  const source=readFileSync(new URL('../supabase/functions/execute-scheduled-tasks/index.ts',import.meta.url),'utf8');
  const expression=source.match(/const lostSource = ([^;]+);/)?.[1];
  expect(expression).toBeDefined();
  const lostSource=new Function('payload',`return ${expression}`)({source:'mandate_revoked_webhook'});
  expect(lostSource).toBe(true);
  const allowed=(type:string,voluntary=false,laterPayment=false)=>!voluntary && !laterPayment
    && (canRunWooviTask(profile,mandate,false) || (lostSource && canRunLostMandateTask(profile,mandate,type,voluntary)));
  expect(allowed('woovi_recovery_offer')).toBe(true);
  expect(allowed('woovi_recovery_final')).toBe(true);
  expect(allowed('woovi_cycle_recycle')).toBe(false);
  expect(allowed('woovi_recovery_offer',true)).toBe(false);
  expect(allowed('woovi_recovery_offer',false,true)).toBe(false);
});
test('mandato morto só permite reautorização comprovada e encerramento local',()=>{
  expect(canRunWooviTask(profile,mandate,true)).toBe(false);
  for(const status of ['CANCELADA','REJEITADA']) {
    expect(canRunLostMandateTask(profile,{...mandate,status},'woovi_recovery_offer',false)).toBe(true);
    expect(canRunLostMandateTask(profile,{...mandate,status},'woovi_recovery_final',false)).toBe(true);
    for(const type of ['woovi_cycle_recycle','woovi_retry_confirm','woovi_next_cycle_cobr']) expect(canRunLostMandateTask(profile,{...mandate,status},type,false)).toBe(false);
  }
});
test('proteções do contrato antigo, titular, cartão e voluntário permanecem',()=>{
  expect(canRunLostMandateTask({...profile,card_gateway:'stripe'},mandate,'woovi_recovery_offer',false)).toBe(false);
  expect(canRunLostMandateTask(profile,{...mandate,user_id:'other'},'woovi_recovery_offer',false)).toBe(false);
  expect(canRunLostMandateTask(profile,{...mandate,replaced_by_subscription_id:'new'},'woovi_recovery_offer',false)).toBe(false);
  expect(canRunLostMandateTask(profile,{...mandate,mandate_approved_at:null},'woovi_recovery_offer',false)).toBe(false);
  expect(canRunLostMandateTask(profile,mandate,'woovi_recovery_offer',true)).toBe(false);
});
test('carimbo de falha anterior não bloqueia pagamento posterior',()=>{
  expect(recoveryAlreadyHandled('2026-12-02','2026-12-01')).toBe(true);
  expect(recoveryAlreadyHandled('2026-12-02','2026-12-03')).toBe(false);
  expect(recoveryAlreadyHandled(null,'2026-12-03')).toBe(false);
});
test('fronteira consulta apenas pagamento do mesmo mandato e não data da reconciliação',async()=>{
  const calls:any[]=[];const q:any={select:()=>q,eq:(k:any,v:any)=>{calls.push([k,v]);return q},not:()=>q,order:()=>q,limit:()=>q,maybeSingle:async()=>({data:{paid_at:'2026-12-03T12:00:00Z'},error:null})};
  expect(await recoveryPaymentBoundary({from:()=>q},{subscription_id:'same',created_at:'2026-12-01',entry_paid_at:'2026-12-02'})).toBe('2026-12-03T12:00:00.000Z');
  expect(calls).toEqual([['subscription_id','same']]);
});
test('enfileiramento respeita resultado transacional e propaga erro, sem marcar sucesso fictício',async()=>{
  const task={user_id:'auth',execute_at:'2026-12-12',payload:{subscription_id:'same',offer_step:1}};
  expect(await enqueueWooviRecovery({rpc:async()=>({data:false,error:null})},task)).toBe(false);
  expect(await enqueueWooviRecovery({rpc:async(name:string,args:any)=>{expect(name).toBe('enqueue_woovi_recovery');expect(args._subscription_id).toBe('same');expect(args._payload.offer_step).toBe(1);return {data:true,error:null}}},task)).toBe(true);
  await expect(enqueueWooviRecovery({rpc:async()=>({error:new Error('falha')})},task)).rejects.toThrow('falha');
});
test('último feedback prevalece e status voluntário evita toda consulta',async()=>{
  expect(await voluntarilyCanceled({from:()=>{throw new Error('não consultar')}},{...profile,status:'canceling'})).toBe(true);
  const q:any={select:()=>q,eq:()=>q,gte:()=>q,order:()=>q,limit:()=>q,maybeSingle:async()=>({error:null,data:{action_taken:'cancel'}})};
  expect(await voluntarilyCanceled({from:()=>q},profile)).toBe(true);
  q.maybeSingle=async()=>({error:null,data:{action_taken:'retained'}});
  expect(await voluntarilyCanceled({from:()=>q},profile)).toBe(false);
});
test('pagamento anterior em segundos à criação continua sendo a fronteira efetiva',async()=>{
 const q:any={select:()=>q,eq:()=>q,not:()=>q,order:()=>q,limit:()=>q,maybeSingle:async()=>({data:{paid_at:'2026-12-03T11:39:01Z'},error:null})};
 expect(await recoveryPaymentBoundary({from:()=>q},{subscription_id:'same',created_at:'2026-12-03T11:39:09Z',entry_paid_at:'2026-12-03T11:39:01Z'})).toBe('2026-12-03T11:39:01.000Z');
});
