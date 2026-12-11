import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Premise } from '@/lib/forecast/types';
export const formatNumber = (v: number | null | undefined) => v === null || v === undefined ? 'Não informado' : new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(v);
export const formatMoney = (v: number | null | undefined) => v === null || v === undefined ? 'Não informado' : new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:2}).format(v);
export const formatTime = (s?: string | null) => s ? new Date(s).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}) + ' BRT' : 'Não informado';
export function ForecastField({title, premise, current, onChange, onReset, percent=false, money=false, min=0, max}: {
  title:string; premise:Premise<number>; current:Premise<number>; onChange:(v:number|null)=>void; onReset:()=>void; percent?:boolean; money?:boolean; min?:number; max?:number;
}) {
  const factor=percent?100:1;
  return <div className="min-w-0 space-y-2">
    <label className="block text-sm font-medium" htmlFor={title}>{title}{percent?' (%)':money?' (R$)':''}</label>
    <Input id={title} type="number" inputMode="decimal" min={min} max={max} step="any" placeholder="Não informado" value={premise.value === null ? '' : Number((premise.value*factor).toFixed(6))} onChange={e=>onChange(e.target.value===''?null:Number(e.target.value)/factor)} />
    <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground"><span>Atual: {current.value === null ? 'Não informado' : money?formatMoney(current.value):`${formatNumber(current.value*factor)}${percent?'%':''}`}</span><Button type="button" variant="ghost" size="sm" className="h-6 px-1 text-xs" aria-label={`Voltar ao atual: ${title}`} onClick={onReset}>Voltar ao atual</Button></div>
    <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Fonte e amostra · {current.confidence}</summary><div className="mt-2 space-y-1 break-words"><p>Fonte: {current.source}</p><p>Período: {current.period ?? 'Não informado'}</p><p>Amostra: {formatNumber(current.n)}</p><p>Atualização da fonte: {formatTime(current.updatedAt)}</p>{current.note&&<p className="leading-relaxed">{current.note}</p>}</div></details>
  </div>;
}
