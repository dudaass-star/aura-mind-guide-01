import type { ReactNode } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import type { Metrics } from '@/lib/admin-engagement-types';
import { aiCostPerPayingSubscriber } from '@/lib/admin-revenue-history';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import AdminAiCosts from '../AdminAiCosts';
import { AdminMetricCard } from './AdminMetricCard';
import { AdminChartCard } from './AdminChartCard';
import { AdminDetails } from './AdminDetails';
import { AdminAlertStrip } from './AdminAlertStrip';
const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const groupNames: Record<string, string> = { aura: 'Aura', business: 'Agentes de negócio', content: 'Conteúdo', other: 'Outros' };

export default function UsageCostsTab({ metrics, loading, periodLabel, conversation, closure, children }: {
  metrics: Metrics | null; loading: boolean; periodLabel: string; conversation: ReactNode; closure: ReactNode; children: ReactNode;
}) {
  const perPaying = aiCostPerPayingSubscriber(metrics?.totalCostBRL, metrics?.revenueReconciliation?.recurring.customers);
  const warnings: string[] = [];
  if (metrics?.costAlertActive) warnings.push(`Custo diário médio (${brl(metrics.avgDailyCostBRL)}) acima do limite de ${brl(metrics.dailyCostAlertBRL)}/dia.`);
  if (metrics?.unpricedAiUsage?.length) warnings.push(`${metrics.unpricedAiUsage.length} agregados sem preço não entram no custo total. Consulte as funções e modelos nos detalhes.`);
  if (metrics?.aiExpandedTrackingSince) warnings.push(`Consumo ampliado registrado desde ${metrics.aiExpandedTrackingSince.split('-').reverse().join('/')}; o histórico anterior permanece parcial.`);
  const weekly = metrics?.correctionsWeekly ?? [];
  const pending = loading && !metrics;
  return <div className="space-y-5 py-4 font-admin">
    <div><h2 className="text-lg font-semibold">Uso e custos</h2><p className="mt-1 text-sm text-muted-foreground">Qual o uso, a qualidade e o custo?</p></div>
    <AdminAlertStrip groups={warnings.length ? [{ title: 'Custos e cobertura', warnings }] : []} />
    <section aria-label="Números-chave de uso e custos" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
      <AdminMetricCard title="Pessoas no período" value={metrics?.activeUsers ?? '—'} definition="Pessoas únicas com uso no período selecionado, conforme a métrica existente. Não é o estoque de clientes ativos hoje." detail={periodLabel} loading={pending} />
      <AdminMetricCard title="Início de conversa em até 3 dias" value={metrics ? `${metrics.activationRate}%` : '—'} definition="Perfis ativos/trial com início de experimentação que falaram em até três dias de created_at, não do início do trial. Mesma base histórica atual; não apenas pagantes recorrentes." detail={metrics ? `${metrics.activatedUsersCount}/${metrics.payingUsersCount} perfis · base ativa/trial` : undefined} loading={pending} />
      <AdminMetricCard title="Sem conversa · base ativa/trial" value={metrics?.silentPayersCount ?? '—'} definition="Perfis ativos/trial com início de experimentação e sem mensagem. Mesma coorte histórica da base atual, não pessoas pagantes recorrentes do período." detail="Coorte histórica da base atual" loading={pending} />
      <AdminMetricCard title="Sessões encerradas em diálogo" value={metrics ? `${(metrics.closureDialogadaPct ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : '—'} definition="Sessões dialogadas divididas pelo total de sessões agendadas no período, com os mesmos critérios existentes. Unilateral e no-show permanecem no detalhe." detail={metrics ? `${metrics.closureDialogada ?? 0} dialogadas · ${metrics.closureTotal ?? 0} sessões` : undefined} loading={pending} />
      <AdminMetricCard title="Custo de IA no período" value={metrics?.totalCostBRL === undefined ? '—' : brl(metrics.totalCostBRL)} definition="Consumo precificado do período no câmbio configurado. R$/pagante divide este custo pelos pagantes da conciliação atual, sem mensalizar; não é o custo mensal estimado por cliente ativo." detail={`${metrics?.totalCostUSD === undefined ? 'US$ —' : `US$ ${metrics.totalCostUSD.toLocaleString('pt-BR', { maximumFractionDigits: 6 })}`} · ${perPaying === null ? 'R$/pagante indisponível' : `${brl(perPaying)} por pagante`} · ${periodLabel}`} loading={pending} />
    </section>
    <AdminChartCard title="Correções por usuário ao longo do tempo" description="Últimas 8 semanas BRT · janela fixa de qualidade, não uso geral" definition="Mesma série correctionsWeekly.per_user já carregada. Não representa a soma ou média do período selecionado." loading={pending} empty={!pending && weekly.length < 2 ? 'Sem duas semanas disponíveis para mostrar evolução.' : undefined}>
      <ChartContainer config={{ per_user: { label: 'Correções por usuário', color: 'hsl(var(--primary))' } }} className="h-[300px] w-full aspect-auto">
        <LineChart accessibilityLayer data={weekly} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}><CartesianGrid vertical={false} /><XAxis dataKey="week" minTickGap={20} /><YAxis width={44} /><ChartTooltip content={<ChartTooltipContent />} /><Line dataKey="per_user" stroke="var(--color-per_user)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} connectNulls={false} /></LineChart>
      </ChartContainer>
    </AdminChartCard>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <AdminChartCard title="Conversa no aplicativo" description="Latência, faixas e falhas · período selecionado">{conversation}</AdminChartCard>
      <AdminChartCard title="Fechamento de sessões" description="Sessões agendadas no período · mesma classificação">{closure}</AdminChartCard>
    </div>
    <AdminChartCard title="Distribuição dos custos de IA" description="Mesmos grupos e custos já carregados · período selecionado">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{(metrics?.aiCostGroups ?? []).map(group => <div key={group.key} className="rounded-lg border p-3"><p className="text-sm font-medium">{groupNames[group.key] ?? group.key}</p><p className="mt-2 text-xl font-semibold tabular-nums">{brl(group.costBRL)}</p><p className="mt-1 text-xs text-muted-foreground">{group.calls.toLocaleString('pt-BR')} chamadas · US$ {group.costUSD.toLocaleString('pt-BR', { maximumFractionDigits: 6 })}</p></div>)}</div>
      {!metrics?.aiCostGroups?.length && <p className="text-sm text-muted-foreground">Sem grupos de custo disponíveis no período.</p>}
    </AdminChartCard>
    {children}
    {metrics && <AdminDetails title="Detalhamento de custos, consumo e preços"><AdminAiCosts metrics={metrics} periodLabel={periodLabel} showAlerts={false} /></AdminDetails>}
  </div>;
}
