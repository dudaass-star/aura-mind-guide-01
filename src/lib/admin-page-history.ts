import type { AdminDateRange } from './admin-period';
export const PAGE_VERSION=1;
export const PAGE_FIELDS=['registered','suspicious','humans','engaged','scroll50','cta','checkout','ad','mobile','pix_modal','pix_generated','pix_copied','pix_paid','pix_abandoned','card_mounted','card_clicked','card_declined','card_paid','paid'] as const;
export type PageField=typeof PAGE_FIELDS[number];
export type AdminPageRow={day:string;type:'landing'|'checkout';page:string;metrics_version:number;coverage_complete:boolean;computed_at?:string}&Record<PageField,number>;
export function sumPageRows(rows:AdminPageRow[]){
 const output=new Map<string,AdminPageRow>();
 for(const r of rows.filter(r=>r.page!=='(sem atividade)')){const key=r.type+'|'+r.page;const old=output.get(key)??Object.fromEntries(PAGE_FIELDS.map(f=>[f,0])) as unknown as AdminPageRow;
 output.set(key,{...r,...Object.fromEntries(PAGE_FIELDS.map(f=>[f,Number(old[f]??0)+Number(r[f]??0)]))} as AdminPageRow);}
 return [...output.values()].sort((a,b)=>b.humans-a.humans);
}
export function pageTotals(rows:AdminPageRow[],type:'landing'|'checkout',field:PageField){return rows.filter(r=>r.type===type).reduce((s,r)=>s+Number(r[field]??0),0);}
export async function readPageMetrics(range:AdminDateRange){
 const {supabase}=await import('@/integrations/supabase/client');
 const {data,error}=await supabase.rpc('admin_page_metrics',{_from:range.from,_to:range.to,_daily:false});
 if(error)throw error;const result=data as unknown as {rows:AdminPageRow[];metrics_version:number};if(result?.metrics_version!==PAGE_VERSION||!Array.isArray(result.rows))throw new Error('Versão da consulta indisponível');return result.rows;
}
export async function readPageHistory(){const {supabase}=await import('@/integrations/supabase/client');const rows:AdminPageRow[]=[];for(let offset=0;;offset+=1000){const {data,error}=await supabase.from('admin_page_metrics_daily').select('*').gte('day','2026-09-01').order('day').order('type').order('page').range(offset,offset+999);if(error)throw error;rows.push(...data as AdminPageRow[]);if(data.length<1000)return rows;}}
export function coveredPageMonth(rows:AdminPageRow[],from:string,to:string){for(let d=from;d<=to;d=new Date(Date.parse(d+'T12:00:00Z')+86400000).toISOString().slice(0,10))for(const type of ['landing','checkout'])if(!rows.some(r=>r.day===d&&r.type===type&&r.metrics_version===PAGE_VERSION&&r.coverage_complete))return false;return true;}
