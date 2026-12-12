import { test, expect } from 'bun:test';
import { weeklyCadence, SUNDAY_COPY, post30Kind, winbackWhatsappAllowed, promotionalPush } from '../supabase/functions/_shared/winback-cadence';
const now = Date.parse('2026-12-13T23:30:00Z');
const sent = (n: number, status = 'sent') => Array.from({length:n},(_,i)=>({status,created_at:new Date(now-(i+1)*7*86400000).toISOString()}));
test('domingo inicia semanal e falhas/supressões não contam como envio',()=>{
  expect(weeklyCadence([],now)).toEqual({due:true,monthly:false,copy:SUNDAY_COPY[0]});
  expect(weeklyCadence([...sent(7),...sent(30,'failed'),...sent(30,'suppressed')],now).monthly).toBe(false);
});
test('oito domingos sem abertura passam a mensal, antes de um mês não envia',()=>{
  expect(weeklyCadence(sent(8),now).monthly).toBe(true);
  expect(weeklyCadence(sent(8),now).due).toBe(false);
  const old = sent(8).map(r=>({...r,created_at:new Date(Date.parse(r.created_at)-31*86400000).toISOString()}));
  expect(weeklyCadence(old,now).due).toBe(true);
});
test('abertura da régua devolve cadência semanal',()=>{
  const rows=sent(8);rows[0].status='opened';
  expect(weeklyCadence(rows,now).monthly).toBe(false);
  expect(weeklyCadence(rows,now).due).toBe(true);
});
test('rotação segue os quatro textos e não repete em sequência',()=>{
  for(let n=1;n<=8;n++) expect(weeklyCadence(sent(n),now).copy).not.toBe(weeklyCadence(sent(n-1),now).copy);
});
test('D60 não retrodispara para D61 ou antigos e ocorre uma vez',()=>{
  expect(post30Kind(60,new Date(now),false,false)).toBe('d60');
  expect(post30Kind(60.9,new Date(now),false,false)).toBe('d60');
  expect(post30Kind(61,new Date(now),false,false)).toBeNull();
  expect(post30Kind(60,new Date(now),true,false)).toBeNull();
});
test('janeiro usa 1–7 BRT e uma campanha anual',()=>{
  expect(post30Kind(90,new Date('2027-01-01T02:59:59Z'),false,false)).toBeNull();
  expect(post30Kind(90,new Date('2027-01-01T03:00:00Z'),false,false)).toBe('january');
  expect(post30Kind(90,new Date('2027-01-08T02:59:59Z'),false,false)).toBe('january');
  expect(post30Kind(90,new Date('2027-01-08T03:00:00Z'),false,false)).toBeNull();
  expect(post30Kind(90,new Date('2027-01-01T03:00:00Z'),false,true)).toBeNull();
});
test('WhatsApp nunca segue janeiro ou domingo nem ultrapassa D90',()=>{
  expect(winbackWhatsappAllowed(90,'d30',true)).toBe(true);
  expect(winbackWhatsappAllowed(90.01,'d30',true)).toBe(false);
  expect(winbackWhatsappAllowed(60,'d60',false)).toBe(false);
  expect(winbackWhatsappAllowed(60,'d60',true)).toBe(true);
  for(const kind of ['january','weekly']) expect(winbackWhatsappAllowed(40,kind,true)).toBe(false);
});
test('controle só alcança push promocional, nunca cobrança PIX ou serviço',()=>{
  for(const type of ['winback_d3','winback_weekly','winback_product_news','annual_upgrade']) expect(promotionalPush(type)).toBe(true);
  for(const type of ['woovi_recovery_offer','new_reply','session_reminder','journey_ready']) expect(promotionalPush(type)).toBe(false);
});
test('cadência mensal limita dia ao fim do mês e rotação não trava na página de histórico',()=>{
 const jan=Date.parse('2027-01-31T23:30:00Z');const rows=Array.from({length:8},(_,i)=>({status:'sent',created_at:new Date(jan-i*7*86400000).toISOString()}));
 expect(weeklyCadence(rows,Date.parse('2027-02-28T23:29:59Z')).due).toBe(false);
 expect(weeklyCadence(rows,Date.parse('2027-02-28T23:30:00Z')).due).toBe(true);
 expect(weeklyCadence(rows,jan,201).copy).toBe(SUNDAY_COPY[1]);
});
