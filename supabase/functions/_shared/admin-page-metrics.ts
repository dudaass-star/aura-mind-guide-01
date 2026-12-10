import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { adminMetricsBrtDay } from './admin-metrics-daily.ts';
export const PAGE_HISTORY_VERSION = 1;
export const PAGE_HISTORY_START = '2026-09-01';
export type PageDailyRow = { day: string; type: string; page: string; metrics_version: number; coverage_complete: boolean; computed_at?: string; observed_events: number; registered?: number; [key: string]: unknown };
export const shiftPageDay = (day: string, offset: number) => new Date(Date.parse(`${day}T12:00:00Z`) + offset * 86400000).toISOString().slice(0,10);
export function pageMonths(from: string, to: string) {
 const result: {from:string;to:string}[]=[];
 for(let month=from.slice(0,7)+'-01';month<=to;){const next=new Date(`${month}T12:00:00Z`); next.setUTCMonth(next.getUTCMonth()+1); const end=shiftPageDay(next.toISOString().slice(0,10),-1);result.push({from:month,to:end<to?end:to});month=next.toISOString().slice(0,10);}
 return result;
}
// O próprio fechamento confirma a rodada diária; não há cron ou estado operacional novo.
export function pageRefreshMode(now: Date, rows: PageDailyRow[], backfill=false) {
 const today=adminMetricsBrtDay(now), yesterday=shiftPageDay(today,-1), from=shiftPageDay(today,-59);
 const afterGate=now.getTime()>=Date.parse(`${today}T03:05:00Z`);
 const latest=rows.filter(r=>r.day>=from&&r.day<=yesterday&&r.metrics_version===PAGE_HISTORY_VERSION);
 let covered=true;
 for(let day=from;day<=yesterday;day=shiftPageDay(day,1))for(const type of ['landing','checkout']){
  if(!latest.some(r=>r.day===day&&r.type===type&&r.coverage_complete&&r.computed_at&&adminMetricsBrtDay(r.computed_at)===today))covered=false;
 }
 return {today,from:backfill?PAGE_HISTORY_START:afterGate&&!covered?from:yesterday,to:today,mode:backfill?'backfill':afterGate&&!covered?'daily':'light'};
}
export async function tryRecordAdminPageMetrics(client: SupabaseClient, now=new Date(), enabled=true, backfill=false) {
 const started=performance.now();
 if(!enabled)return {ok:true,skipped:true,ms:0};
 try {
  const today=adminMetricsBrtDay(now);
  const rows: PageDailyRow[]=[];
  for(let offset=0;;offset+=1000){
   const {data,error}=await client.from('admin_page_metrics_daily').select('*').gte('day',PAGE_HISTORY_START).order('day').order('type').order('page').range(offset,offset+999);
   if(error)throw error;rows.push(...(data??[]) as PageDailyRow[]);if(!data||data.length<1000)break;
  }
  const mode=pageRefreshMode(now,rows,backfill);
  const ranges=pageMonths(mode.from,mode.to);
  if(mode.mode==='daily'){
   const old=pageMonths(PAGE_HISTORY_START,shiftPageDay(mode.from,-1));
   old.sort((a,b)=>{
    const earliest=(m:{from:string;to:string})=>rows.filter(r=>r.day>=m.from&&r.day<=m.to).map(r=>r.computed_at??'').sort()[0]??'';
    return earliest(a).localeCompare(earliest(b));
   });
   if(old[0]&&!ranges.some(r=>r.from===old[0].from))ranges.push(old[0]);
  }
  let written=0; const warnings:string[]=[];
  for(const range of ranges){
   const {data,error}=await client.rpc('admin_page_metrics',{_from:range.from,_to:range.to,_daily:true});
   if(error)throw error;
   if(!data||!Array.isArray(data.rows))throw new Error('Resposta inválida da consulta por página');
   const isRotation=range.to<mode.from;
   const fresh=(data.rows as PageDailyRow[]).filter(r=>isRotation||r.day>=mode.from);
   // Redução da fonte não sobrescreve uma foto confiável já guardada.
   const payload: PageDailyRow[]=[];
   for(const day of [...new Set(fresh.map(r=>r.day))])for(const type of ['landing','checkout']){
    const next=fresh.filter(r=>r.day===day&&r.type===type);
    const prior=rows.filter(r=>r.day===day&&r.type===type&&r.metrics_version===PAGE_HISTORY_VERSION);
    const count=(rs:PageDailyRow[])=>rs.reduce((n,r)=>n+Number(r.registered??0),0);
    if(count(next)<count(prior)){
     warnings.push(`Fonte reduzida: ${day}/${type}; foto preservada`);
     // Marca a revisão sem trocar contagens, versão ou cobertura da foto preservada.
     payload.push(...prior.map(r=>({...r,computed_at:now.toISOString()})));
     continue;
    }
    payload.push(...next.map(r=>({...r,computed_at:now.toISOString()})));
   }
   for(let offset=0;offset<payload.length;offset+=500){const batch=payload.slice(offset,offset+500);const {error:writeError}=await client.from('admin_page_metrics_daily').upsert(batch,{onConflict:'day,type,page'});if(writeError)throw writeError;written+=batch.length;}
  }
  return {ok:true,mode:mode.mode,written,warnings,ms:Math.round(performance.now()-started)};
 }catch(error){return {ok:false,error:error instanceof Error?error.message:String((error as {message?:string})?.message??error),ms:Math.round(performance.now()-started)};}
}
