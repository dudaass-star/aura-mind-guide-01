import { normalizeMix, projectForecast } from './engine';
import type { Assumptions, ForecastBaseline, ForecastMonth, Projection } from './types';

export const total = (values: Array<number | null>): number | null => values.some(v => v === null) ? null : values.reduce<number>((s, v) => s + v!, 0);
export function equilibrium(months: ForecastMonth[], accumulated = false): string {
  const key = accumulated ? 'accumulated' : 'result';
  const hit = months.find(m => m[key] !== null && m[key]! >= 0);
  if (hit) return hit.month;
  return months.some(m => m[key] === null) ? 'Não informado' : 'Não alcançado em 12 meses';
}
export function acquisitionCosts(p: Projection, a: Assumptions) {
  const spend = total(p.months.map(m => m.budget));
  const entries = total(p.months.map(m => m.adVisits === null || a.visitCheckout.value === null || a.checkoutEntry.value === null ? null : m.adVisits * a.visitCheckout.value * a.checkoutEntry.value));
  const payers = entries === null || a.r1.value === null ? null : entries * a.r1.value;
  return { spend, entries, payers, perEntry: spend === null || !entries ? null : spend / entries, perPayer: spend === null || !payers ? null : spend / payers };
}

/** LTV finito: 12 ciclos desde a primeira mensalidade; não inclui anúncios, fixos ou rateio. */
export function lifetime(a: Assumptions, tail = a.tail.value) {
  const unavailable = { payerRevenue:null, entryRevenue:null, payerContribution:null, entryContribution:null, payerPartial:null, entryPartial:null };
  if (a.ticket.value === null || a.r1.value === null || a.r2.value === null || a.r3.value === null || tail === null || !a.mix.value) return unavailable;
  const mix = normalizeMix(a.mix.value);
  const ticket = a.ticket.value;
  const entry = mix.reduce((s, item) => s + item.share * item.entryPrice, 0);
  const fee = (price:number) => a.fees.value === null ? null : mix.reduce((s, item) => s + item.share * (price * a.fees.value![item.provider].percent + a.fees.value![item.provider].fixed), 0);
  const entryFees = a.fees.value === null ? null : mix.reduce((s, item) => s + item.share * (item.entryPrice * a.fees.value![item.provider].percent + a.fees.value![item.provider].fixed), 0);
  let survival = 1, months = 0;
  for (let life=1; life<=12; life++) { if (life>1) survival *= life===2 ? a.r2.value : life===3 ? a.r3.value : tail; months += survival; }
  const payerRevenue = months * ticket;
  const payerPartial = payerRevenue - months * ((a.aiPaying.value ?? 0) + (fee(ticket) ?? 0) + ticket * (a.taxes.value ?? 0));
  // Entrada líquida de taxas/impostos e IA de quem não converteu, mais r1 × contribuição recorrente.
  const entryPartial = entry - (entryFees ?? 0) - entry * (a.taxes.value ?? 0) - (1-a.r1.value) * (a.aiNonConverted.value ?? 0) + a.r1.value * payerPartial;
  const complete = a.fees.value !== null && a.taxes.value !== null && a.aiPaying.value !== null;
  return { payerRevenue, entryRevenue:entry + a.r1.value * payerRevenue, payerPartial, entryPartial,
    payerContribution:complete ? payerPartial : null, entryContribution:complete && a.aiNonConverted.value !== null ? entryPartial : null };
}

export function contribution(m: ForecastMonth) {
  const costs = [m.costs.aiPaying, m.costs.aiNonConverted, m.costs.fees, m.costs.taxes];
  const partial = m.revenue === null ? null : m.revenue - costs.reduce<number>((s,v)=>s+(v??0),0);
  return { complete: costs.some(v=>v===null) ? null : partial, partial };
}
export function payback(values: Array<number | null>, acquisition: number | null) {
  if (acquisition === null || acquisition <= 0 || values.some(v=>v===null)) return 'Não informado';
  let accumulated = 0;
  for (let m=0;m<Math.min(12,values.length);m++) { accumulated += values[m]!; if (accumulated >= acquisition) return `${m+1} ${m===0?'mês':'meses'}`; }
  return 'Mais de 12 meses';
}
/** Turmas de anúncio isoladas pelo mesmo calendário do motor; 12 meses próprios por turma. */
export function cohortPaybacks(b: ForecastBaseline, a: Assumptions, p: Projection) {
  return p.months.map(m => {
    if (m.budget === null || m.budget<=0 || m.adVisitCost === null || m.adVisitCost<=0) return { month:m.month, value:'Não informado', partial:'Não informado' };
    const c=structuredClone(a);
    c.budget.value=m.budget; c.adVisitCost.value=m.adVisitCost; c.growth.value=-1; c.scale.value=0; c.referenceBudget.value=m.budget; c.organicVisits.value=0; c.base.value=[];
    const rows=projectForecast(b,c,m.month).months;
    return { month:m.month, value:payback(rows.map(r=>contribution(r).complete),m.budget), partial:payback(rows.map(r=>contribution(r).partial),m.budget) };
  });
}

export const indicators = ['visitCheckout','checkoutEntry','r1','r2','r3','tail','ticket','adVisitCost','budget'] as const;
export type Indicator = typeof indicators[number];
export const indicatorLabels: Record<Indicator,string> = { visitCheckout:'Visita → checkout',checkoutEntry:'Checkout → entrada',r1:'Entrada → 1ª mensalidade',r2:'1ª → 2ª mensalidade',r3:'2ª → 3ª mensalidade',tail:'Cauda',ticket:'Ticket',adVisitCost:'Custo por visita',budget:'Investimento' };
export const isRate=(k:Indicator)=>!['ticket','adVisitCost','budget'].includes(k);
/** Mantém o investimento de referência fixo entre cenários; envelope acompanha a cauda central. */
export function adjust(a: Assumptions, k: Indicator, value:number): Assumptions {
  const c=structuredClone(a); c[k].value=isRate(k)?Math.max(0,Math.min(1,value)):value;
  if (k==='budget' && c.referenceBudget.value === null && a.budget.value!>0) c.referenceBudget.value=a.budget.value;
  if (k==='tail') { c.tailLow.value=c.tailLow.value === null ? null : Math.min(c.tailLow.value,c.tail.value!); c.tailHigh.value=c.tailHigh.value === null ? null : Math.max(c.tailHigh.value,c.tail.value!); }
  if (c.mix.value) c.mix.value=normalizeMix(c.mix.value);
  return c;
}
export type Goal = 'active' | 'result' | 'partial';
export function goalValue(p:Projection, goal:Goal) { return goal==='active' ? p.months[11].active : total(p.months.map(m=>goal==='result'?m.result:m.partialResult)); }
export function sensitivity(b:ForecastBaseline,a:Assumptions,p=projectForecast(b,a)) {
  const goal:Goal=p.months.some(m=>m.result===null)?'partial':'result';
  return indicators.map(key=> {
    const value=a[key].value;
    if (value===null) return {key,value:null,active:null,balance:null,deltaActive:null,deltaBalance:null,error:'Premissa não informada'};
    const changed=adjust(a,key,value*1.1);
    try { const next=projectForecast(b,changed); const active=goalValue(next,'active'), balance=goalValue(next,goal), before=goalValue(p,goal);
      return {key,value:changed[key].value,active,balance,deltaActive:active===null||p.months[11].active===null?null:active-p.months[11].active,deltaBalance:balance===null||before===null?null:balance-before,error:null};
    } catch { return {key,value:changed[key].value,active:null,balance:null,deltaActive:null,deltaBalance:null,error:'Premissas incompletas ou inválidas'}; }
  });
}

/** Busca limitada: varredura detecta não monotonicidade e bisseção refina a primeira faixa que alcança a meta. */
export function reverseGoal(b:ForecastBaseline,a:Assumptions,key:Indicator,goal:Goal,target:number) {
  if (!Number.isFinite(target) || (goal==='active' && target<0)) throw new Error('Informe uma meta válida; ativos não podem ser negativos.');
  const current=a[key].value;
  if (current===null || (['ticket','adVisitCost'].includes(key)&&current<=0)) throw new Error('Informe um valor atual positivo para definir os limites.');
  const lower=key==='adVisitCost' ? Math.max(.01,current/100) : 0;
  const upper=isRate(key)?1:current*10;
  const evaluate=(v:number)=>{ try{return goalValue(projectForecast(b,adjust(a,key,v)),goal);}catch{return null;} };
  const initial=evaluate(current);
  if (initial===null) throw new Error('Complete as premissas deste objetivo antes de buscar a meta.');
  if (initial>=target) return { feasible:true,value:current,achieved:initial,lower,upper,already:true };
  const end=evaluate(lower), top=evaluate(upper);
  // Começa pelo limite menos favorável para buscar o menor esforço, incluindo CPV decrescente.
  const descending=key==='adVisitCost';
  const points=Array.from({length:25},(_,i)=>descending?upper-(upper-lower)*i/24:lower+(upper-lower)*i/24);
  let bestValue=current,best=initial,prev=points[0],prevResult=evaluate(prev);
  for (const value of points) {
    const reached=evaluate(value);
    if (reached!==null && reached>best) {best=reached;bestValue=value;}
    if (reached!==null && reached>=target) {
      let no=prev,yes=value;
      if (prevResult!==null && prevResult<target) for(let i=0;i<24;i++) {const mid=(no+yes)/2, result=evaluate(mid); if(result!==null&&result>=target) yes=mid; else no=mid;}
      return {feasible:true,value:yes,achieved:evaluate(yes)!,lower,upper,already:false};
    }
    prev=value;prevResult=reached;
  }
  // Refina o melhor intervalo observado sem extrapolar os limites.
  let lo=Math.max(lower,bestValue-(upper-lower)/24),hi=Math.min(upper,bestValue+(upper-lower)/24);
  for(let i=0;i<20;i++) {const left=lo+(hi-lo)/3,right=hi-(hi-lo)/3,l=evaluate(left),r=evaluate(right); for(const [v,n] of [[left,l],[right,r]]) if(n!==null&&n>best){best=n;bestValue=v;} if((l??-Infinity)<(r??-Infinity))lo=left;else hi=right;}
  for(const [v,n] of [[lower,end],[upper,top]]) if(n!==null&&n>best){best=n;bestValue=v;}
  if(best>=target) return {feasible:true,value:bestValue,achieved:best,lower,upper,already:false};
  return {feasible:false,value:bestValue,achieved:best,lower,upper,already:false};
}