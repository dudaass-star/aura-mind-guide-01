import {test,expect} from 'bun:test';
import {currentWinbackOffer} from '../supabase/functions/_shared/current-winback-offer';
const digest = async(code:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code)))).map(b=>b.toString(16).padStart(2,'0')).join('');
function fake(offers:any[],paths:string[]){
 const filters:any[]=[];
 const db={from:(table:string)=>{const q:any={select:()=>q,eq:(k:any,v:any)=>{filters.push([table,k,v]);return q},in:(k:any,v:any)=>{filters.push([table,k,v]);return q},gt:(k:any,v:any)=>{filters.push([table,k,v]);return q},like:()=>q,order:()=>q,limit:()=>q,then:(resolve:any)=>resolve({data:table==='retention_offers'?offers:paths.map(path=>({path})),error:null})};return q}};
 return {db,filters};
}
test('consulta somente leitura recupera o mesmo código e limita titular/status/validade',async()=>{
 const f=fake([{id:'offer',public_code_hash:await digest('original-code'),origin:'winback_d30',plan:'essencial',gateway:'woovi'}],['/reativar?r=original-code']);
 expect((await currentWinbackOffer(f.db,'owner'))?.code).toBe('original-code');
 expect(f.filters).toContainEqual(['retention_offers','profile_user_id','owner']);
 expect(f.filters).toContainEqual(['notification_deliveries','user_id','owner']);
 const status=f.filters.find(r=>r[1]==='status')[2];
 for(const s of ['paid','applied','declined','failed','expired','canceled']) expect(status).not.toContain(s);
 expect(f.filters.some(r=>r[1]==='expires_at')).toBe(true);
});
test('não inventa código nem reaproveita link com hash divergente',async()=>{
 const f=fake([{id:'offer',public_code_hash:await digest('private-code'),origin:'winback_d30'}],['/reativar?r=wrong']);
 expect(await currentWinbackOffer(f.db,'owner')).toBeNull();
 expect(await currentWinbackOffer(fake([],[]).db,'owner')).toBeNull();
});
test('retém apenas convites de retorno, não oferta de cancelamento',async()=>{
 const f=fake([{id:'offer',public_code_hash:await digest('same'),origin:'cancellation'}],['/reativar?r=same']);
 expect(await currentWinbackOffer(f.db,'owner')).toBeNull();
});
test('convite incompatível mais recente não esconde um convite compatível anterior',async()=>{
 const hash=await digest('same');const f=fake([{id:'new',public_code_hash:hash,origin:'winback_d30',plan:'direcao',gateway:'woovi'},{id:'old',public_code_hash:hash,origin:'winback_d30',plan:'essencial',gateway:'woovi'}],['/reativar?r=same']);
 expect((await currentWinbackOffer(f.db,'owner',{plan:'essencial',gateway:'woovi'}))?.id).toBe('old');
});
