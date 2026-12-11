import { adminAnalyticsCache } from '@/lib/admin-analytics-cache';
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { supabase } from '@/integrations/supabase/client';
import type { Metrics } from '@/lib/admin-engagement-types';
import { adminBrtDay, type AdminDateRange } from '@/lib/admin-period';
import { adminComparisonRanges, formatAdminDay } from '@/lib/admin-comparison';
import { adminStockDelta, buildAdminRevenueHistory, type AdminRevenueDailyRow } from '@/lib/admin-revenue-history';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { AdminMetricCard } from './AdminMetricCard';
import { AdminChartCard } from './AdminChartCard';
import { AdminAlertStrip } from './AdminAlertStrip';
import { AdminSparkline } from './AdminSparkline';

const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const chartConfig = { revenue: { label: 'Recorrência adimplente', color: 'hsl(var(--primary))' } };

async function readHistory(): Promise<AdminRevenueDailyRow[]> {
  const rows: AdminRevenueDailyRow[] = [];
  // A leitura ordenada não depende do teto de mil linhas do serviço.
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from('admin_metrics_daily')
      .select('day,paying_subscribers,recurring_contracts,recurring_brl,reconciliation_complete,metrics_version')
      .order('day').range(offset, offset + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

export default function RevenueBaseTab({ metrics, loading, dateRange, refreshKey, children }: {
  metrics: Metrics | null; loading: boolean; dateRange: AdminDateRange; refreshKey: number; children: ReactNode;
}) {
  const today = adminBrtDay();
  const comparison = adminComparisonRanges(dateRange, today);
  const historyQuery = useQuery({ queryKey: ['admin-revenue-daily-history', refreshKey], queryFn: readHistory, enabled: Boolean(metrics), ...adminAnalyticsCache, retry: false });
  const history = buildAdminRevenueHistory(historyQuery.data ?? [], comparison, metrics?._metricsVersion, today);
  const revenue = metrics?.revenueReconciliation;
  const warnings = [...(metrics?.metricWarnings ?? [])];
  if (metrics && !revenue) warnings.push('Conciliação ainda indisponível; valores não são apresentados como confirmados.');
  if (revenue && !revenue.complete) warnings.push('Conciliação parcial: aguardando atualização completa do cartão.');
  if (historyQuery.isError) warnings.push(history.historical ? 'Histórico diário indisponível; o fechamento passado não é substituído pela posição atual.' : 'Histórico diário indisponível; a posição atual permanece visível.');
  const snapshotDetail = `Posição atual${revenue && !revenue.complete ? ' · parcial' : ''} · ${historyQuery.isError ? 'histórico indisponível' : history.baseline ? `fechamento de ${formatAdminDay(history.baseline.day)}${!history.baseline.reconciliation_complete ? ' · base parcial' : ''}` : historyQuery.isPending ? 'carregando histórico' : history.historySince ? `histórico desde ${formatAdminDay(history.historySince)}` : 'histórico ainda não iniciado'}`;
  const measures = [
    { title: 'Recorrência adimplente', value: revenue?.recurring.brl, field: 'recurring_brl' as const, money: true, definition: 'Contratos com mensalidade cheia paga e cobertura vigente, normalizados por mês. Não é caixa do período. Compara com o fechamento exato anterior, da mesma versão.' },
    { title: 'Assinantes pagantes ativos', value: revenue?.recurring.customers, field: 'paying_subscribers' as const, money: false, definition: 'Pessoas com mensalidade cheia paga e cobertura vigente. Estoque atual, não entradas no período, nem pessoas em experimentação.' },
    { title: 'Contratos adimplentes', value: revenue?.recurring.contracts, field: 'recurring_contracts' as const, money: false, definition: 'Contratos com pagamento integral e cobertura vigente. Contratos não são pessoas únicas; o aumento não prova crescimento de clientes.' },
  ];
  const series = history.points.map(point => ({ day: point.day, revenue: point.row?.recurring_brl ?? null }));
  const validPoints = series.filter(point => point.revenue !== null).length;
  const pending = loading && !metrics;
  return <div className="space-y-5 py-4 font-admin">
    <div><h2 className="text-lg font-semibold">Receita e base</h2><p className="mt-1 text-sm text-muted-foreground">Quanto da receita está em dia, em experimentação ou em risco?</p></div>
    <AdminAlertStrip groups={warnings.length ? [{ title: 'Receita e histórico', warnings }] : []} />
    <section aria-label="Números-chave de receita" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
      {measures.map(measure => {
        const value = history.historical ? history.closing?.[measure.field] : measure.value;
        const detail = history.historical ? history.closing ? `Fechamento de ${formatAdminDay(history.closing.day)}${!history.closing.reconciliation_complete ? ' · parcial' : ''}${history.baseline ? ` · comparação com ${formatAdminDay(history.baseline.day)}` : ' · sem fechamento anterior compatível'}` : `sem fechamento em ${formatAdminDay(comparison!.current.to).slice(0,5)}` : snapshotDetail;
        const definition = `${measure.definition} ${history.historical ? `Neste período passado, o valor é o fechamento de ${formatAdminDay(comparison!.current.to)}, da mesma versão, não a posição de hoje.` : 'Valor da posição atual.'}`;
        const values = history.points.map(point => point.row?.[measure.field] ?? null);
        return <AdminMetricCard key={measure.title} title={measure.title} value={value === undefined ? '—' : measure.money ? brl(value) : value.toLocaleString('pt-BR')} definition={definition} loading={pending} detail={detail} delta={history.baseline && value !== undefined ? adminStockDelta(value, history.baseline[measure.field], measure.money) : undefined} trend={values.filter(value => value !== null).length >= 2 ? <AdminSparkline values={values} label={`Fechamentos diários de ${measure.title.toLowerCase()}`} /> : undefined} />;
      })}
      <AdminMetricCard title="Potencial mensal" value={revenue ? brl(revenue.contracted.brl) : '—'} definition="Contratos vigentes normalizados por mês, incluindo experimentação e risco. Não é dinheiro recebido nem receita garantida." loading={pending} detail="Posição atual · sem histórico comparável" />
      <AdminMetricCard title="Cobranças em risco" value={revenue ? brl(revenue.risk.brl ?? metrics?.mrrAtRiskBRL ?? 0) : '—'} definition="Valor em risco incluído no potencial, não na recorrência adimplente. Mesma conciliação atual, sem nova fórmula." loading={pending} detail="Posição atual · sem histórico comparável" />
    </section>
    <AdminChartCard title="Recorrência adimplente ao longo do tempo" description="Fechamentos diários BRT · mesma versão do cálculo · lacunas não são ligadas" definition="Estoque mensalizado da base adimplente em cada fechamento, não receita recebida por dia. Hoje ainda é parcial e aparece somente nos números de posição atual." loading={historyQuery.isPending && Boolean(metrics)} error={historyQuery.isError ? 'Não foi possível carregar o histórico diário.' : undefined} onRetry={() => historyQuery.refetch()} empty={validPoints < 2 ? 'Histórico insuficiente para mostrar tendência: são necessários dois fechamentos compatíveis.' : undefined}>
      <ChartContainer config={chartConfig} className="h-[300px] w-full aspect-auto">
        <LineChart accessibilityLayer data={series} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid vertical={false} /><XAxis dataKey="day" tickFormatter={day => formatAdminDay(day).slice(0, 5)} minTickGap={24} /><YAxis tickFormatter={value => value.toLocaleString('pt-BR')} width={64} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={day => formatAdminDay(String(day))} />} />
          <Line dataKey="revenue" stroke="var(--color-revenue)" strokeWidth={2} dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ChartContainer>
    </AdminChartCard>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <AdminChartCard title="Base por provedor" description="Contratos vigentes e potencial mensal · posição atual">
        {revenue ? <dl className="space-y-3">{Object.entries(revenue.contracted.providers).map(([provider, value]) => <div key={provider} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-sm"><dt>{({ stripe: 'Cartão', woovi: 'Woovi', asaas: 'Asaas', inter: 'Inter' } as Record<string, string>)[provider] ?? provider}</dt><dd className="tabular-nums">{value.contracts} contratos · {brl(value.brl)}</dd></div>)}</dl> : <p className="text-sm text-muted-foreground">Conciliação indisponível.</p>}
      </AdminChartCard>
      <AdminChartCard title="Classificação da base" description="Posição atual · sem somar potencial e recorrência">
        {revenue ? <dl className="space-y-3">{[
          ['Adimplentes', revenue.recurring.contracts, revenue.recurring.brl], ['Em experimentação', revenue.trial.contracts, revenue.trial.brl], ['Em risco', revenue.risk.contracts, revenue.risk.brl], ['A conferir', revenue.unverified.contracts, revenue.unverified.brl],
        ].map(([label, count, value]) => <div key={label} className="flex flex-wrap justify-between gap-2 border-b pb-2 text-sm"><dt>{label}</dt><dd className="tabular-nums">{count} contratos · {brl(Number(value))}</dd></div>)}</dl> : <p className="text-sm text-muted-foreground">Conciliação indisponível.</p>}
      </AdminChartCard>
    </div>
    {children}
  </div>;
}
