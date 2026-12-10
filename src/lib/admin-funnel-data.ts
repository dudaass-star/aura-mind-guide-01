import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
export interface AdminFunnelEvent { id:string; anon_session_id:string|null; step:string; payment_method:string|null; plan:string|null; detail:string|null; meta:Json; created_at:string }
export async function readAdminFunnelEvents(from:string,to:string):Promise<AdminFunnelEvent[]> {
 const output:AdminFunnelEvent[]=[];let cursor:AdminFunnelEvent|undefined;
 for(;;){
  let query=supabase.from('checkout_funnel_events').select('id,anon_session_id,step,payment_method,plan,detail,meta,created_at').gte('created_at',from).lt('created_at',to).order('created_at').order('id').limit(1000);
  if(cursor)query=query.or(`created_at.gt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.gt.${cursor.id})`);
  const {data,error}=await query;if(error)throw error;output.push(...(data??[]));if(!data||data.length<1000)return output;
  const next=data[data.length-1];if(next.id===cursor?.id)throw new Error('Paginação sem progresso; dados incompletos');cursor=next;
 }
}
export async function readAdminCheckoutSessions(from:string,to:string){
 const output: {id:string;email:string|null;payment_method:string|null;status:string}[]=[];
 for(let offset=0;;offset+=1000){const {data,error}=await supabase.from('checkout_sessions').select('id,email,payment_method,status').gte('created_at',from).lt('created_at',to).order('id').range(offset,offset+999);if(error)throw error;output.push(...data);if(data.length<1000)return output;}
}
export { completedCheckoutCount } from './admin-funnel-rules';
