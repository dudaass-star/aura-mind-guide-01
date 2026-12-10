import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { pageRefreshMode,pageMonths,shiftPageDay,tryRecordAdminPageMetrics,type PageDailyRow } from './admin-page-metrics.ts';
const now=new Date('2026-12-10T14:00:00Z');
function coverage(){const rows:PageDailyRow[]=[];for(let d='2026-10-12';d<='2026-12-09';d=shiftPageDay(d,1))for(const type of ['landing','checkout'])rows.push({day:d,type,page:'(sem atividade)',registered:0,observed_events:0,metrics_version:1,coverage_complete:true,computed_at:now.toISOString()});return rows;}
Deno.test('hoje e ontem quando janela já revisada após 00:05 BRT',()=>{assertEquals(pageRefreshMode(now,coverage()).mode,'light');assertEquals(pageRefreshMode(now,coverage()).from,'2026-12-09');});
Deno.test('antes de 03:05 UTC não revisa 60 dias',()=>{assertEquals(pageRefreshMode(new Date('2026-12-10T03:04:59Z'),[]).mode,'light');assertEquals(pageRefreshMode(new Date('2026-12-10T03:05:00Z'),[]).mode,'daily');});
Deno.test('virada BRT e cobertura do dia anterior não bastam',()=>{assertEquals(pageRefreshMode(new Date('2026-12-10T02:59:59Z'),[]).today,'2026-12-09');assertEquals(pageRefreshMode(now,coverage().map(r=>({...r,computed_at:'2026-12-09T12:00:00Z'}))).mode,'daily');});
Deno.test('lacuna/versão/falha de cobertura mantém revisão pendente',()=>{assertEquals(pageRefreshMode(now,coverage().slice(1)).mode,'daily');assertEquals(pageRefreshMode(now,coverage().map(r=>({...r,metrics_version:0}))).mode,'daily');});
Deno.test('backfill desde setembro e meses inteiros para dedup',()=>{assertEquals(pageRefreshMode(now,[],true).from,'2026-09-01');assertEquals(pageMonths('2026-11-29','2026-12-10'),[{from:'2026-11-01',to:'2026-11-30'},{from:'2026-12-01',to:'2026-12-10'}]);});
function fake(existing:PageDailyRow[],fail=false){const stored=new Map(existing.map(r=>[r.day+r.type+r.page,r]));let calls=0;const writes:unknown[]=[];
 const client={from(table:string){assertEquals(table,'admin_page_metrics_daily');const q={select(){return q},gte(){return q},order(){return q},range(){return Promise.resolve({data:[...stored.values()],error:null})},upsert(payload:PageDailyRow[]){writes.push(payload);payload.forEach(r=>stored.set(r.day+r.type+r.page,r));return Promise.resolve({error:null});}};return q;},rpc(_name:string,args:{_from:string;_to:string}){calls++;if(fail)return Promise.resolve({error:{message:'falha simulada'}});const rows:PageDailyRow[]=[];for(let d=args._from;d<=args._to;d=shiftPageDay(d,1))for(const type of ['landing','checkout'])rows.push({day:d,type,page:'(sem atividade)',registered:0,observed_events:0,metrics_version:1,coverage_complete:true});return Promise.resolve({data:{rows},error:null});}} as unknown as SupabaseClient;
 return {client,stored,writes,calls:()=>calls};}
Deno.test('upsert idempotente e próxima execução leve sem outras tabelas',async()=>{const f=fake([]);const first=await tryRecordAdminPageMetrics(f.client,now,true,true);assert(first.ok);const size=f.stored.size;const second=await tryRecordAdminPageMetrics(f.client,now);assert(second.ok);assertEquals(second.mode,'light');assertEquals(f.stored.size,size);});
Deno.test('falha isolada, desligamento e fonte reduzida preservam contagens',async()=>{const f=fake([],true);const result=await tryRecordAdminPageMetrics(f.client,now);assertEquals(result.ok,false);assertEquals(f.writes.length,0);assertEquals((await tryRecordAdminPageMetrics(f.client,now,false)).skipped,true);
 const r=fake([{day:'2026-12-10',type:'landing',page:'v6',registered:12,observed_events:12,metrics_version:1,coverage_complete:true}]);const z=await tryRecordAdminPageMetrics(r.client,now);assert(z.ok);assert(z.warnings?.some(w=>w.includes('Fonte reduzida')));assertEquals(r.stored.get('2026-12-10landingv6')?.registered,12);});
Deno.test('fonte reduzida marca revisão nas linhas preservadas e não repete modo diário',async()=>{
 const prior={day:'2026-11-10',type:'landing',page:'v5',registered:12,humans:10,paid:2,observed_events:20,metrics_version:1,coverage_complete:true,computed_at:'2026-12-09T12:00:00Z'};
 const f=fake([prior]);
 const first=await tryRecordAdminPageMetrics(f.client,now);
 assert(first.ok);assertEquals(first.mode,'daily');assert(first.warnings?.some(w=>w.includes('Fonte reduzida')));
 assertEquals(f.stored.get('2026-11-10landingv5'),{...prior,computed_at:now.toISOString()});
 const second=await tryRecordAdminPageMetrics(f.client,new Date('2026-12-10T14:05:00Z'));
 assert(second.ok);assertEquals(second.mode,'light');
 assertEquals(f.stored.get('2026-11-10landingv5')?.registered,12);
});
