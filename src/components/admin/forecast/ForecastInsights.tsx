import { useEffect, useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AdminMetricCard } from '@/components/admin/dashboard/AdminMetricCard';
import { acquisitionCosts, cohortPaybacks, equilibrium, indicatorLabels, indicators, isRate, lifetime, reverseGoal, sensitivity } from '@/lib/forecast/insights';
import type { Goal, Indicator } from '@/lib/forecast/insights';
import type { Assumptions, ForecastBaseline, Projection } from '@/lib/forecast/types';
import { formatMoney, formatNumber } from './ForecastField';
const selectClass='mt-2 h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm';
const indicatorValue=(key:Indicator,v:number|null)=>isRate(key)?`${formatNumber(v===null?null:v*100)}${v===null?'':'%'}`:formatMoney(v);

export function ForecastInsights({baseline,a,projection,onApply}:{baseline:ForecastBaseline;a:Assumptions;projection:Projection;onApply:(key:Indicator,value:number)=>void}) {
  const cpa=useMemo(()=>acquisitionCosts(projection,a),[projection,a]);
  const ltv=useMemo(()=>[lifetime(a,a.tailLow.value),lifetime(a),lifetime(a,a.tailHigh.value)],[a]);
  const [cohorts,setCohorts]=useState<ReturnType<typeof cohortPaybacks>|null>(null);
  const [rows,setRows]=useState<ReturnType<typeof sensitivity>|null>(null);
  const [goal,setGoal]=useState<Goal>('active'),[indicator,setIndicator]=useState<Indicator>('budget'),[target,setTarget]=useState('1500');
  const [answer,setAnswer]=useState<ReturnType<typeof reverseGoal>|null>(null),[error,setError]=useState<string|null>(null);
  useEffect(()=>{setCohorts(null);setRows(null);setAnswer(null);setError(null);},[a]);
  const complete=projection.months.every(m=>m.result!==null);
  const signedMoney=(v:number|null)=>v===null?'Não informado':`${v>0?'+':''}${formatMoney(v)}`;
  const signedPeople=(v:number|null)=>v===null?'Não informado':`${v>0?'+':''}${formatNumber(v)}`;
  return <div className="min-w-0 space-y-5">
    <section aria-label="Aquisição e equilíbrio" className="grid gap-3 sm:grid-cols-3">
      <AdminMetricCard title="Equilíbrio acumulado" value={equilibrium(projection.months,true)} definition="Primeiro mês em que o resultado completo acumulado é não negativo. Sem custos completos, não informado." detail={!complete?'Faltam custos; não confundir saldo parcial com lucro.':undefined}/>
      <AdminMetricCard title="CPA por entrada de anúncio" value={formatMoney(cpa.perEntry)} definition="Investimento de aquisição dividido pelas entradas esperadas de anúncio. Orgânico não entra no denominador." detail="Estimado pelo funil, não atribuição certificada."/>
      <AdminMetricCard title="CPA por novo pagante de anúncio" value={formatMoney(cpa.perPayer)} definition="Investimento dividido por entradas de anúncio × conversão à primeira mensalidade, incluindo D7 que cruza o mês." detail="Somente novas turmas; exclui a base inicial."/>
    </section>
    <Card className="min-w-0 rounded-xl p-4 sm:p-5">
      <h2 className="font-semibold">LTV em 12 meses</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Valor por pessoa, não total da base. Pagante: 12 ciclos desde a primeira mensalidade. Entrada: valor de D0 mais conversão × recorrência. A contribuição usa entrada líquida de taxas e impostos e desconta a IA de quem não converte. Sem perpetuar a cauda.</p>
      <div className="mt-4 overflow-x-auto" role="region" aria-label="LTV com faixa da cauda" tabIndex={0}>
        <table className="w-full min-w-[600px] text-right text-xs tabular-nums"><thead><tr className="border-b"><th className="py-3 text-left font-medium">Por pessoa</th>{['Baixa','Central','Alta'].map(v=><th className="px-3 py-3 font-medium" key={v}>{v}</th>)}</tr></thead><tbody>
          {([['Receita por pagante','payerRevenue'],['Receita por entrada','entryRevenue'],['Contribuição por pagante','payerContribution'],['Contribuição por entrada','entryContribution']] as const).map(([title,key])=><tr key={key} className="border-b"><th className="py-3 text-left font-medium">{title}</th>{ltv.map((r,i)=><td className="px-3 py-3 whitespace-nowrap" key={i}>{formatMoney(r[key])}</td>)}</tr>)}
          {(ltv[1].payerContribution===null||ltv[1].entryContribution===null)&&([['Parcial por pagante · não é margem','payerPartial'],['Parcial por entrada · não é margem','entryPartial']] as const).map(([title,key])=><tr key={key} className="border-b text-muted-foreground"><th className="py-3 text-left font-medium">{title}</th>{ltv.map((r,i)=><td key={i} className="px-3 py-3 whitespace-nowrap">{formatMoney(r[key])}</td>)}</tr>)}
        </tbody></table>
      </div>
      {(ltv[1].payerContribution===null||ltv[1].entryContribution===null)&&<p className="mt-3 text-xs text-muted-foreground">Contribuição não informada: faltam taxas, impostos ou IA. Parcial central por pagante: {formatMoney(ltv[1].payerPartial)}; por entrada: {formatMoney(ltv[1].entryPartial)}. <strong>Não é margem.</strong></p>}
      <p className="mt-3 text-xs text-muted-foreground">Receita é bruta; contribuição é líquida dos custos variáveis conhecidos. Fixos, anúncios e rateio não entram no LTV. Faixa da cauda com n={formatNumber(a.tail.n)} · confiança {a.tail.confidence}; não cobre toda a incerteza.</p>
    </Card>
    <Card className="min-w-0 rounded-xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Payback por turma de anúncio</h2><p className="mt-1 max-w-2xl text-xs text-muted-foreground">Meses até a contribuição da turma cobrir sua aquisição, incluindo a IA das entradas não convertidas. Cada turma tem 12 meses próprios; sem orgânico, base inicial, fixos ou rateio.</p></div><Button size="sm" variant="outline" onClick={()=>setCohorts(cohortPaybacks(baseline,a,projection))}>Calcular payback das turmas</Button></div>
      {cohorts&&<div className="mt-4 grid gap-2 sm:grid-cols-3 xl:grid-cols-4">{cohorts.map(c=><div key={c.month} className="rounded-lg border p-3 text-xs"><p className="text-muted-foreground">Turma {c.month}</p><p className="mt-1 font-semibold">{c.value}</p>{c.value==='Não informado'&&<p className="mt-1 text-muted-foreground">Parcial: {c.partial} · não é margem</p>}</div>)}</div>}
      <p className="mt-3 text-xs text-muted-foreground">Sem custos completos, payback não informado. A leitura parcial não certifica recuperação do investimento.</p>
    </Card>
    <Card className="min-w-0 rounded-xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Sensibilidade: +10% por vez</h2><p className="mt-1 text-xs text-muted-foreground">Variação relativa de um indicador, mantendo os demais. Taxas param em 100%; a mistura é renormalizada.</p></div><Button size="sm" variant="outline" onClick={()=>setRows(sensitivity(baseline,a,projection))}>Calcular sensibilidade</Button></div>
      {rows&&<div className="mt-4 overflow-x-auto" role="region" aria-label="Sensibilidade dos nove indicadores" tabIndex={0}><table className="w-full min-w-[690px] text-right text-xs tabular-nums"><thead><tr className="border-b">{['Indicador','Valor +10%','Ativos M12','Δ ativos',complete?'Resultado 12m':'Saldo parcial 12m',complete?'Δ resultado':'Δ saldo parcial'].map(v=><th key={v} className="px-3 py-3 font-medium">{v}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.key} className="border-b"><th className="px-3 py-3 text-left font-medium">{indicatorLabels[r.key]}{r.error&&<span className="block text-muted-foreground">{r.error}</span>}</th><td className="px-3 py-3">{indicatorValue(r.key,r.value)}</td><td className="px-3 py-3">{formatNumber(r.active)}</td><td className="px-3 py-3">{signedPeople(r.deltaActive)}</td><td className="px-3 py-3 whitespace-nowrap">{formatMoney(r.balance)}</td><td className="px-3 py-3 whitespace-nowrap">{signedMoney(r.deltaBalance)}</td></tr>)}</tbody></table></div>}
      {!complete&&<p className="mt-3 text-xs text-muted-foreground">Com custos ausentes, a tabela compara saldo parcial. <strong>Não é lucro nem margem.</strong></p>}
      <p className="mt-2 text-xs text-muted-foreground">+10% no custo por visita aumenta o custo, não melhora a eficiência. Estimativa de cenário, sem promessa de causalidade.</p>
    </Card>
    <Card className="min-w-0 rounded-xl p-4 sm:p-5">
      <h2 className="font-semibold">Meta reversa</h2><p className="mt-1 text-xs text-muted-foreground">Escolha um objetivo e apenas um indicador. Buscamos dentro de limites; os demais números não mudam.</p>
      <form className="mt-4 space-y-4" onSubmit={e=>{e.preventDefault();setAnswer(null);try{if(target==='')throw new Error('Informe a meta.');setAnswer(reverseGoal(baseline,a,indicator,goal,Number(target)));setError(null);}catch(e){setError((e as Error).message);}}}>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="min-w-0 text-sm font-medium">Objetivo<select aria-label="Objetivo da meta" className={selectClass} value={goal} onChange={e=>{setGoal(e.target.value as Goal);setAnswer(null);}}><option value="active">Ativos no mês 12</option><option value="result">Resultado em 12 meses</option><option value="partial">Saldo parcial em 12 meses</option></select></label>
          <label className="min-w-0 text-sm font-medium">Indicador a ajustar<select aria-label="Indicador a ajustar" className={selectClass} value={indicator} onChange={e=>{setIndicator(e.target.value as Indicator);setAnswer(null);}}>{indicators.map(k=><option value={k} key={k}>{indicatorLabels[k]}</option>)}</select></label>
          <label className="min-w-0 text-sm font-medium">Meta {goal==='active'?'(pessoas)':'(R$)'}<Input className="mt-2" aria-label="Valor da meta" type="number" min={goal==='active'?0:undefined} step="any" value={target} onChange={e=>{setTarget(e.target.value);setAnswer(null);}} required/></label>
        </div><Button type="submit">Encontrar valor necessário</Button>
      </form>
      {error&&<p className="mt-4 text-sm text-destructive" role="alert">{error}</p>}
      {answer&&<div role="status" aria-label="Resultado da meta reversa" className="mt-4 rounded-lg bg-muted/40 p-4 text-sm"><p className="font-semibold">{answer.feasible?(answer.already?'A simulação já alcança esta meta':'Meta alcançável nesta hipótese'):'Inviável com este indicador'}</p><p className="mt-2">{answer.feasible?'Valor necessário':'Melhor valor encontrado'} de {indicatorLabels[indicator]}: <strong>{indicatorValue(indicator,answer.value)}</strong>.</p><p className="mt-1">{goal==='active'?'Ativos no mês 12':'Valor em 12 meses'}: {goal==='active'?formatNumber(answer.achieved):formatMoney(answer.achieved)}.</p><p className="mt-2 text-xs text-muted-foreground">Busca entre {indicatorValue(indicator,answer.lower)} e {indicatorValue(indicator,answer.upper)}. Valor aproximado; não demonstra que alterar este indicador causará o resultado.</p>{answer.feasible&&!answer.already&&<Button variant="outline" size="sm" className="mt-3" onClick={()=>onApply(indicator,answer.value)}>Aplicar à simulação</Button>}</div>}
      {goal==='partial'&&<p className="mt-3 text-xs text-muted-foreground">A meta usa saldo parcial: não é lucro. Taxas, impostos e fixos ausentes continuam ausentes.</p>}
      <p className="mt-3 text-xs text-muted-foreground">Limites: taxas 0–100%, investimento e ticket até 10× o valor simulado; custo por visita de pelo menos R$0,01 ou 1% do atual, até 10×. Base e aquisição têm lacunas de cobertura; cauda pequena e custos ausentes limitam a leitura.</p>
    </Card>
  </div>;
}