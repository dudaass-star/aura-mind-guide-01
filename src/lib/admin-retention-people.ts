import { adminBrtDay, adminWeekStart, shiftAdminDay, type AdminDateRange } from './admin-period';
import { compareAdminValues } from './admin-comparison';
export interface RetentionEvent {user_id:string|null;action:string;tier:string;gateway:string|null;created_at:string}
export function retentionPeople(events:RetentionEvent[],range:AdminDateRange,demos=new Set<string>()){
 const filtered=events.filter(e=>e.user_id&&!demos.has(e.user_id)&&adminBrtDay(new Date(e.created_at))>=range.from&&adminBrtDay(new Date(e.created_at))<=range.to);
 const a=new Set(filtered.filter(e=>e.action==='accepted').map(e=>e.user_id));
 const c=new Set(filtered.filter(e=>e.action==='applied'&&e.tier==='cancel').map(e=>e.user_id));
 const retained=[...a].filter(id=>!c.has(id)).length,canceled=c.size;
 return {retained,canceled,rate:retained+canceled?retained/(retained+canceled)*100:null,acceptedEvents:filtered.filter(e=>e.action==='accepted').length};
}
export function weeklyRetention(events:RetentionEvent[],range:AdminDateRange,demos=new Set<string>(),today=adminBrtDay()){
 const result=[];
 for(let day=adminWeekStart(range.from);day<=range.to;day=shiftAdminDay(day,7)){
  const naturalTo=shiftAdminDay(day,6),from=day<range.from?range.from:day,to=naturalTo>range.to?range.to:naturalTo;
  result.push({week:day,from,to,partial:from!==day||to!==naturalTo||naturalTo>=today,...retentionPeople(events,{from,to},demos)});
 }return result;
}
export function retentionDelta(current:number|null,previous:number|null,higher=true,pp=false){
 const d=compareAdminValues(current,previous,higher);if(d.direction==='unavailable')return undefined;
 const n=(v:number)=>Math.abs(v).toLocaleString('pt-BR',{maximumFractionDigits:1});
 return {direction:d.direction,tone:d.tone,text:d.direction==='flat'?'Sem variação vs. período anterior':pp?`${d.absolute!>0?'+':'−'}${n(d.absolute!)} p.p. · ${d.tone==='good'?'melhor':'pior'}`:`${d.absolute!>0?'+':'−'}${n(d.absolute!)}${d.hasPercentBase?` · ${d.percent!>0?'+':'−'}${n(d.percent!)}%`:' · sem base percentual'} · ${d.tone==='good'?'melhor':'pior'}`};
}
