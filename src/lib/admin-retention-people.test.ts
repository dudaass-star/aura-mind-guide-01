// @ts-ignore — executor Bun do projeto.
import {test,expect} from 'bun:test';
import {retentionPeople,weeklyRetention,retentionDelta,type RetentionEvent} from './admin-retention-people';
const range={from:'2026-11-11',to:'2026-12-10'};
const ev=(user_id:string,action:string,tier='lite',day='2026-11-15'):RetentionEvent=>({user_id,action,tier,created_at:day+'T12:00:00Z',gateway:'stripe'});
const events=[...Array.from({length:3},(_,i)=>ev('a'+i,'accepted')),...Array.from({length:30},(_,i)=>ev('c'+i,'applied','cancel')),...['x','y'].flatMap(id=>[ev(id,'accepted'),ev(id,'applied','cancel','2026-11-16')])];
test('3 só aceites, 30 só cancelamentos e 2 ambos dá 3/32 e 8,6%',()=>{const p=retentionPeople(events,range);expect(p.retained).toBe(3);expect(p.canceled).toBe(32);expect(p.rate?.toFixed(1)).toBe('8.6');});
test('cancelamento prevalece mesmo com aceite posterior; regra igual no anterior',()=>{const rows=[ev('a','applied','cancel'),ev('a','accepted','base','2026-11-20')];expect(retentionPeople(rows,range)).toMatchObject({retained:0,canceled:1,rate:0});expect(retentionPeople([...rows].reverse(),range)).toEqual(retentionPeople(rows,range));});
test('dedup, demos e vazio não inventam taxa',()=>{expect(retentionPeople([...events,...events],range)).toMatchObject({retained:3,canceled:32});expect(retentionPeople(events,range,new Set(['a0'])).retained).toBe(2);expect(retentionPeople([],range).rate).toBeNull();});
test('semanas BRT recortadas, total não soma semanal',()=>{const rows=[ev('a','accepted','lite','2026-11-15'),ev('a','applied','cancel','2026-11-22')];const w=weeklyRetention(rows,range,new Set(),'2026-12-10');expect(w[0].partial).toBe(true);expect(w.reduce((s,r)=>s+r.retained,0)).toBe(1);expect(retentionPeople(rows,range).retained).toBe(0);expect(w[w.length-1].partial).toBe(true);});
test('BRT e polarity, vazio sem seta e p.p.',()=>{const r=retentionPeople([ev('a','accepted','lite','2026-11-10')],range);expect(r.retained).toBe(0);expect(retentionDelta(8.6,10,true,true)?.tone).toBe('bad');expect(retentionDelta(32,40,false)?.tone).toBe('good');expect(retentionDelta(null,5)).toBeUndefined();});
