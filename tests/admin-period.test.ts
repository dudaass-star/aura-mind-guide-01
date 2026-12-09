import { describe, expect, test } from 'bun:test';
import { adminBrtDay, adminPeriod, adminPeriodBounds, adminPeriodFromUrl, adminPeriodUrl, adminWeekStart, attendanceRate, validAdminRange, weeklyAdminSessions } from '../src/lib/admin-period';
import { averageMessagesPerSession } from '../supabase/functions/admin-engagement-metrics/session-average';
describe('períodos administrativos BRT', () => {
  test('últimos N dias incluem hoje sem dia extra', () => { for (const n of [7,30,90] as const) { const r=adminPeriod(String(n) as '7'|'30'|'90', new Date('2026-12-10T02:59:59Z')); expect(r.to).toBe('2026-12-09'); expect((Date.parse(r.to)-Date.parse(r.from))/864e5+1).toBe(n); } });
  test('virada do dia usa Brasília, não o navegador', () => { expect(adminBrtDay(new Date('2026-12-10T02:59:59Z'))).toBe('2026-12-09'); expect(adminBrtDay(new Date('2026-12-10T03:00:00Z'))).toBe('2026-12-10'); });
  test('meses completos, ano anterior e fevereiro bissexto', () => { expect(adminPeriod('previous-current',new Date('2027-01-10T12:00Z'))).toEqual({from:'2026-12-01',to:'2027-01-31'}); expect(adminPeriod('month',new Date('2024-02-10T12:00Z'))).toEqual({from:'2024-02-01',to:'2024-02-29'}); expect(adminPeriod('month',new Date('2026-02-10T12:00Z')).to).toBe('2026-02-28'); });
  test('início inclusivo e fim exclusivo em BRT', () => { expect(adminPeriodBounds({from:'2026-12-01',to:'2026-12-31'})).toEqual({start:'2026-12-01T00:00:00-03:00',end:'2027-01-01T00:00:00-03:00'}); });
  test('URL preserva parâmetros e rejeita datas inválidas', () => { const p=adminPeriodUrl(new URLSearchParams('tab=trial&user=x'),{from:'2026-12-01',to:'2026-12-09'},'custom'); expect(p.get('user')).toBe('x'); expect(adminPeriodFromUrl(p).range.from).toBe('2026-12-01'); expect(adminPeriodFromUrl(new URLSearchParams('from=2026-02-30&to=2026-03-01')).invalid).toBe(true); expect(validAdminRange({from:'2026-12-09',to:'2026-12-01'})).toBe(false); expect(validAdminRange({from:'2025-01-01',to:'2026-12-09'})).toBe(false); });
});
describe('semanas e comparecimento', () => {
  test('segunda a domingo, inclusive entre anos', () => { expect(adminWeekStart('2026-11-01')).toBe('2026-10-26'); expect(adminWeekStart('2026-11-02')).toBe('2026-11-02'); expect(adminWeekStart('2027-01-01')).toBe('2026-12-28'); });
  test('taxa realizada / realizada + falta; vazio não é 0%', () => { expect(attendanceRate(18,15)).toBeCloseTo(54.54545); expect(attendanceRate(0,3)).toBe(0); expect(attendanceRate(0,0)).toBeNull(); });
  test('soma dias, não cruza período e identifica semana atual/parcial', () => { const rows=weeklyAdminSessions([{date:'2026-11-02',completed:18,missed:15},{date:'2026-12-07',completed:4,missed:16},{date:'2026-12-10',completed:99,missed:0}],{from:'2026-11-02',to:'2026-12-09'},'2026-12-09'); expect(rows[0]).toMatchObject({completed:18,missed:15,status:'fechada'}); expect(rows.at(-1)).toMatchObject({completed:4,missed:16,attendance:20,status:'em andamento'}); expect(rows[1].attendance).toBeNull(); expect(weeklyAdminSessions([],{from:'2026-11-04',to:'2026-11-08'},'2026-12-09')[0].status).toBe('parcial no período'); });
});
test('média por sessão não dá o mesmo peso a usuários com quantidades diferentes', () => { expect(averageMessagesPerSession([10,10,10,50])).toBe(20); expect(averageMessagesPerSession([])).toBe(0); });

import { summarizeSessionNotifications, type SessionDelivery } from '../supabase/functions/admin-business-dashboard/session-notifications';
test('avisos contam entregas, excluem demo, agrupam motivos e limitam recentes', () => {
  const base = { user_id:'real', notification_type:'monthly_schedule_available', selected_channel:'whatsapp',status:'failed',created_at:'2026-12-09T12:00Z', metadata:{error:'Template indisponível'} };
  const rows: SessionDelivery[] = Array.from({length:25},(_,i)=>({...base,id:String(i)}));
  rows.push({...base,id:'demo',user_id:'demo'}); rows.push({...base,id:'sent',status:'sent'});
  const result=summarizeSessionNotifications(rows,new Set(['demo']),new Map([['real','Pessoa de teste']]));
  expect(result.failed).toBe(25); expect(result.sent).toBe(1); expect(result.groups).toHaveLength(1); expect(result.groups[0].count).toBe(25); expect(result.groups[0].sent).toBe(1); expect(result.recent).toHaveLength(20); expect(result.recent[0].person).toBe('Pessoa de teste');
});
