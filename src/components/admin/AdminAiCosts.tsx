import { AlertCircle, DollarSign, TrendingUp, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface AiCostDetail {
  function_name: string;
  call_type: string;
  model: string;
  calls: number;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  cached_tokens: number | null;
  unit: 'tokens' | 'caracteres' | 'imagens';
  priceUsed: string | null;
  priced: boolean;
  costUSD: number;
  costBRL: number;
  source: string | null;
}

interface AiCostGroup {
  key: 'aura' | 'business' | 'content' | 'other';
  costUSD: number;
  costBRL: number;
  calls: number;
  details: AiCostDetail[];
}

export interface AiCostMetrics {
  totalCostUSD?: number;
  totalCostBRL?: number;
  avgDailyCostBRL?: number;
  dailyCostAlertBRL?: number;
  costAlertActive?: boolean;
  projected30DayCostBRL?: number;
  aiCostPerActiveCustomerMonthlyBRL?: number;
  activeCustomersForAiCost?: number;
  totalCostMonthlyBRL?: number;
  grossMarginBRL?: number;
  grossMarginPct?: number;
  cacheHitRate?: number;
  totalCacheSavings?: number;
  aiCostGroups?: AiCostGroup[];
  unpricedAiUsage?: AiCostDetail[];
  aiExpandedTrackingSince?: string;
  usdToBrl?: number;
}

const groupLabels = { aura: 'Aura', business: 'Agentes de negócio', content: 'Conteúdo', other: 'Outros' };
const brl = (value = 0) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const usd = (value = 0) => `US$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;
const number = (value = 0) => value.toLocaleString('pt-BR');

function usageLabel(item: AiCostDetail) {
  if (item.unit === 'caracteres') return `${number(item.prompt_tokens ?? 0)} caracteres`;
  if (item.unit === 'imagens') return `${number(item.calls)} imagens`;
  return `${number(item.prompt_tokens ?? 0)} entrada · ${number(item.completion_tokens ?? 0)} saída · ${number(item.cached_tokens ?? 0)} cache`;
}

export default function AdminAiCosts({ metrics, periodLabel, showAlerts = true }: { metrics: AiCostMetrics; periodLabel: string; showAlerts?: boolean }) {
  const unpriced = metrics.unpricedAiUsage ?? [];
  return (
    <>
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-2"><DollarSign className="h-4 w-4" />Custo de IA no período</h2>
        <p className="text-xs text-muted-foreground">Câmbio configurado: {metrics.usdToBrl?.toFixed(2) ?? '—'} · As novas funções registram consumo desde {metrics.aiExpandedTrackingSince?.split('-').reverse().join('/') ?? 'hoje'}; o histórico anterior permanece parcial.</p>
      </div>

      {showAlerts && metrics.costAlertActive && <div className="border border-destructive/50 bg-destructive/10 rounded-md px-3 py-2 text-xs text-destructive">Custo diário médio ({brl(metrics.avgDailyCostBRL)}) acima do limite de {brl(metrics.dailyCostAlertBRL)}/dia.</div>}
      {unpriced.length > 0 && (
        <div className="border border-border bg-muted/30 rounded-md px-3 py-2 text-xs text-muted-foreground flex gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span><strong className="text-foreground">{unpriced.length} agregados sem preço:</strong> {unpriced.map((item) => `${item.function_name}/${item.model} (${number(item.calls)} chamadas)`).join(' · ')}. Eles não entram no total.</span>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { title: 'Custo total', value: brl(metrics.totalCostBRL), sub: `${usd(metrics.totalCostUSD)} · ${periodLabel}` },
          { title: 'Projeção de 30 dias', value: brl(metrics.projected30DayCostBRL), sub: 'mesma média do período' },
          { title: 'IA por cliente ativo hoje/mês', value: brl(metrics.aiCostPerActiveCustomerMonthlyBRL), sub: `${number(metrics.activeCustomersForAiCost)} clientes ativos` },
          { title: 'Margem após IA · base atual + projeção do período', value: brl(metrics.grossMarginBRL), sub: `${metrics.grossMarginPct ?? 0}% da receita recorrente` },
          { title: 'Custo/dia', value: brl(metrics.avgDailyCostBRL), sub: `alerta: ${brl(metrics.dailyCostAlertBRL)}/dia` },
          { title: 'Cache em texto', value: `${(metrics.cacheHitRate ?? 0).toFixed(1)}%`, sub: `economia: ${usd(metrics.totalCacheSavings)}` },
        ].map((card) => (
          <Card key={card.title}>
            <CardHeader className="p-3 pb-1"><CardTitle className="text-xs font-medium text-muted-foreground">{card.title}</CardTitle></CardHeader>
            <CardContent className="p-3 pt-0"><div className="text-lg font-bold text-foreground">{card.value}</div><p className="text-[11px] text-muted-foreground">{card.sub}</p></CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-4">
        {(metrics.aiCostGroups ?? []).map((group) => (
          <Card key={group.key}>
            <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between">
              <div><CardTitle className="text-sm">{groupLabels[group.key]}</CardTitle><p className="text-xs text-muted-foreground">{number(group.calls)} chamadas</p></div>
              <div className="text-right"><div className="font-semibold">{brl(group.costBRL)}</div><div className="text-[11px] text-muted-foreground">{usd(group.costUSD)}</div></div>
            </CardHeader>
            <CardContent className="p-0">
              {group.details.length === 0 ? <p className="px-4 pb-4 text-xs text-muted-foreground">Sem registros no período.</p> : (
                <Table>
                  <TableHeader><TableRow><TableHead className="text-[11px]">Função / tipo / modelo</TableHead><TableHead className="text-[11px] text-right">Chamadas</TableHead><TableHead className="text-[11px]">Consumo</TableHead><TableHead className="text-[11px]">Preço usado</TableHead><TableHead className="text-[11px] text-right">Custo</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {group.details.map((item) => (
                      <TableRow key={`${item.function_name}-${item.call_type}-${item.model}`}>
                        <TableCell className="text-[11px] py-2"><div className="font-medium">{item.function_name} · {item.call_type}</div><div className="font-mono text-muted-foreground">{item.model}</div></TableCell>
                        <TableCell className="text-[11px] py-2 text-right">{number(item.calls)}</TableCell>
                        <TableCell className="text-[11px] py-2">{usageLabel(item)}</TableCell>
                        <TableCell className="text-[11px] py-2">{item.priceUsed ? <>{item.priceUsed}{item.source && <a className="block text-primary underline" href={item.source} target="_blank" rel="noreferrer">Fonte oficial</a>}</> : <span className="font-medium">sem preço</span>}</TableCell>
                        <TableCell className="text-[11px] py-2 text-right font-semibold">{item.priced ? <>{brl(item.costBRL)}<span className="block font-normal text-muted-foreground">{usd(item.costUSD)}</span></> : '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground flex items-center gap-1"><TrendingUp className="h-3 w-3" />Projeção e margem usam custo mensalizado; margem = receita recorrente mensal − IA mensal estimada. <Users className="h-3 w-3 ml-2" />Cliente ativo usa a mesma base do Panorama.</p>
    </>
  );
}
