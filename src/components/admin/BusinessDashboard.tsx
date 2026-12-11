import { adminAnalyticsCache } from '@/lib/admin-analytics-cache';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from '@/components/ui/chart';
import { Line, LineChart, CartesianGrid, XAxis, YAxis, ReferenceLine } from 'recharts';
import { RefreshCw, CalendarDays } from 'lucide-react';
import { format, subDays, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import MonthlyChurnChart from './MonthlyChurnChart';
import { WeeklySessionIndicator, FailedSessionNotifications, type SessionNotificationSummary } from './SessionIndicators';
import { adminBrtDay, weeklyAdminSessions } from '@/lib/admin-period';
import { adminComparisonRanges, buildAdminRevenueSeries, compareAdminValues, formatAdminDay, revenueGranularity, type DeltaTone } from '@/lib/admin-comparison';
import { buildAdminPayingHistory } from '@/lib/admin-paying-history';
import { AdminMetricCard, type AdminDelta } from './dashboard/AdminMetricCard';
import { AdminSparkline } from './dashboard/AdminSparkline';
import { AdminChartCard } from './dashboard/AdminChartCard';
import { AdminDetails } from './dashboard/AdminDetails';
import { AdminAlertStrip } from './dashboard/AdminAlertStrip';
import { RevenueTrendChart } from './dashboard/RevenueTrendChart';
import { useMonthlyChurn } from './dashboard/use-monthly-churn';

interface BillingEntry { id: string; name?: string; email?: string; plan: string; provider: string; due: string | null; paid: string | null; cents: number; receivedCents?: number }
interface DailyUsage { date: string; active: number; messages: number; completed: number; missed: number }
interface DashboardData { sessionNotifications?: SessionNotificationSummary | null; sessionNotificationsError?: string | null; billing: BillingEntry[]; days: DailyUsage[]; conversion?: { cohorts: { id: string; provider: string; due: string; paid: string | null }[]; expected: number; converted: number; rate: number | null; warnings: string[] }; warnings: string[]; updatedAt: string; providerUpdatedAt?: string | null; issues?: { provider: string; reason: string; count: number; cents: number }[]; completeness?: string }
const brtNow = () => new Date(`${new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10)}T12:00:00`);
const shortDate = (date: string | null) => date ? date.slice(5).split('-').reverse().join('/') : 'Não comprovado';
const currency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const number = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const pct = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const config = {
  expected: { label: 'Previstas', color: 'hsl(var(--primary))' },
  received: { label: 'Recebidas', color: 'hsl(var(--chart-2))' },
  firstExpected: { label: 'Primeiras mensalidades previstas', color: 'hsl(var(--primary))' },
  firstPaid: { label: 'Pagas do previsto', color: 'hsl(var(--chart-2))' },
  active: { label: 'Pessoas que conversaram', color: 'hsl(var(--primary))' },
  completed: { label: 'Realizadas', color: 'hsl(var(--chart-2))' },
  missed: { label: 'Faltas', color: 'hsl(var(--destructive))' },
};

function DailyChart({ data, series, money = false, today }: { data: Record<string, unknown>[]; series: string[]; money?: boolean; today?: string }) {
  return <ChartContainer config={config} className="h-[280px] w-full aspect-auto">
    <LineChart accessibilityLayer data={data} margin={{ top: 16, left: 4, right: 12, bottom: 4 }}>
      <CartesianGrid vertical={false} />
      <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={28} />
      <YAxis tickLine={false} axisLine={false} allowDecimals={money} width={money ? 70 : 35} tickFormatter={money ? v => `R$ ${v}` : undefined} />
      <ChartTooltip content={<ChartTooltipContent labelFormatter={value => shortDate(String(value))} formatter={(value, name) => <span>{config[name as keyof typeof config]?.label}: <strong>{money ? currency(Number(value)) : String(value)}</strong></span>} />} />
      <ChartLegend content={<ChartLegendContent />} />
      {series.map(key => <Line key={key} dataKey={key} type="linear" stroke={`var(--color-${key})`} strokeWidth={2} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} connectNulls={false} />)}
      {today && data.some(d => d.date === today) && <ReferenceLine x={today} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" label={{ value: 'Hoje', position: 'insideTopRight', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />}
    </LineChart>
  </ChartContainer>;
}

// Comparativo mês anterior (fechado) × mês atual (em andamento), no mesmo filtro de meio de pagamento.
function MonthComparison({ rows, money, todayStr, range }: { rows: BillingEntry[]; money: boolean; todayStr: string; range: { from: string; to: string } }) {
  const now = brtNow();
  const f = (d: Date) => format(d, 'yyyy-MM-dd');
  const prevStart = f(subMonths(startOfMonth(now), 1)), prevEnd = f(endOfMonth(subMonths(now, 1)));
  const curStart = f(startOfMonth(now)), curEnd = f(endOfMonth(now));
  if (range.from > prevStart || range.to < curEnd) return <p className="text-xs text-muted-foreground">Para ver o comparativo entre o mês anterior e o atual, escolha "Mês anterior + atual".</p>;
  const day = todayStr.slice(8, 10);
  const prevSameDay = `${prevStart.slice(0, 8)}${day}` > prevEnd ? prevEnd : `${prevStart.slice(0, 8)}${day}`;
  const val = (list: BillingEntry[], paid = false) => money ? list.reduce((s, b) => s + (paid ? (b.receivedCents ?? b.cents) : b.cents), 0) / 100 : list.length;
  const show = (v: number) => money ? currency(v) : String(v);
  const inM = (d: string | null, a: string, b: string) => !!d && d >= a && d <= b;
  const pExp = rows.filter(r => inM(r.due, prevStart, prevEnd));
  const pRec = rows.filter(r => inM(r.paid, prevStart, prevEnd));
  const pRate = val(pExp) ? val(pRec, true) / val(pExp) * 100 : 0;
  const cExp = rows.filter(r => inM(r.due, curStart, curEnd));
  const cRec = rows.filter(r => inM(r.paid, curStart, todayStr));
  const cUp = cExp.filter(r => !r.paid && r.due! >= todayStr);
  const cRecV = val(cRec, true), cExpV = val(cExp), cUpV = val(cUp);
  const cRate = cExpV ? cRecV / cExpV * 100 : 0;
  const cProj = cExpV ? (cRecV + cUpV) / cExpV * 100 : 0;
  const pace = val(rows.filter(r => inM(r.paid, prevStart, prevSameDay)), true);
  const paceDiff = pace ? (cRecV - pace) / pace * 100 : null;
  const label = (d: Date) => format(d, 'MM/yyyy');
  const Line_ = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => <div className="flex justify-between gap-4 text-sm"><span className="text-muted-foreground">{k}</span><span className={strong ? 'font-semibold' : ''}>{v}</span></div>;
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
    <div className="space-y-2 border-l-2 border-border pl-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">Mês anterior · {label(subMonths(now, 1))} · fechado</p>
      <Line_ k="Previstas" v={show(val(pExp))} /><Line_ k="Recebidas" v={show(val(pRec, true))} /><Line_ k="Diferença" v={show(Math.max(0, val(pExp) - val(pRec, true)))} /><Line_ k="Taxa de realização" v={pct(pRate)} strong />
      <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="h-full bg-[hsl(var(--chart-2))]" style={{ width: `${Math.min(100, pRate)}%` }} /></div>
    </div>
    <div className="space-y-2 border-l-2 border-primary pl-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">Mês atual · {label(now)} · em andamento</p>
      <Line_ k="Previstas no mês" v={show(cExpV)} /><Line_ k={`Já recebidas (até ${shortDate(todayStr)})`} v={show(cRecV)} /><Line_ k="A receber até o fim do mês" v={show(cUpV)} /><Line_ k="Projeção de fechamento" v={show(cRecV + cUpV)} strong /><Line_ k="Realização atual → projetada" v={`${pct(cRate)} → ${pct(cProj)}`} strong />
      <div className="h-2 rounded-full bg-muted overflow-hidden flex"><div className="h-full bg-[hsl(var(--chart-2))]" style={{ width: `${Math.min(100, cRate)}%` }} /><div className="h-full bg-primary/40" style={{ width: `${Math.max(0, Math.min(100, cProj) - Math.min(100, cRate))}%` }} /></div>
      <p className="text-xs text-muted-foreground">{paceDiff === null ? 'Sem recebimentos no mesmo período do mês anterior para comparar o ritmo.' : `Ritmo: ${paceDiff >= 0 ? '+' : ''}${pct(paceDiff)} em relação ao mês anterior no mesmo dia (${show(pace)} até ${shortDate(prevSameDay)}).`}</p>
    </div>
  </div>;
}

function makeDelta(current: number | null, previous: number | null, kind: 'money' | 'count' | 'points', higherIsBetter = true): AdminDelta {
  const result = compareAdminValues(current, previous, higherIsBetter);
  if (result.direction === 'unavailable') return { direction: 'unavailable', tone: 'neutral', text: 'Comparação indisponível' };
  if (result.direction === 'flat') return { direction: 'flat', tone: 'neutral', text: 'Sem variação vs. período anterior' };
  const toneText = result.tone === 'good' ? 'melhor' : 'pior';
  const sign = result.absolute! > 0 ? '+' : '-';
  const absolute = Math.abs(result.absolute!);
  const absoluteText = kind === 'money' ? currency(absolute) : kind === 'points' ? `${number(absolute)} p.p.` : number(absolute);
  const text = kind === 'points' ? `${sign}${absoluteText} · ${toneText}` : result.hasPercentBase ? `${sign}${number(Math.abs(result.percent!))}% · ${sign}${absoluteText} · ${toneText}` : `${sign}${absoluteText} · sem base percentual`;
  return { direction: result.direction, tone: result.tone as DeltaTone, text };
}

const unavailableDelta = (text: string): AdminDelta => ({ direction: 'unavailable', tone: 'neutral', text });
const monthLabel = (month: string) => new Date(`${month}-01T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit', timeZone: 'America/Sao_Paulo' });

export default function BusinessDashboard({ onlyUsage = false, dateRange, refreshKey = 0, payingSubscribers, payingSubscribersLoading = false, payingSubscribersPartial = false, payingSnapshotAt, payingMetricsVersion }: {
  onlyUsage?: boolean;
  dateRange?: { from: string; to: string };
  refreshKey?: number;
  payingSubscribers?: number;
  payingSubscribersLoading?: boolean;
  payingSubscribersPartial?: boolean;
  payingSnapshotAt?: string | null;
  payingMetricsVersion?: number;
}) {
  const [from, setFrom] = useState(() => format(subMonths(startOfMonth(brtNow()), 1), 'yyyy-MM-dd'));
  const [to, setTo] = useState(() => format(endOfMonth(brtNow()), 'yyyy-MM-dd'));
  const [localRange, setRange] = useState({ from, to });
  const range = dateRange || localRange;
  const [unit, setUnit] = useState('count');
  const [provider, setProvider] = useState('all');
  const [conversionProvider, setConversionProvider] = useState('all');
  const [preset, setPreset] = useState('prev+current');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [validation, setValidation] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const todayStr = adminBrtDay();
  const comparison = useMemo(() => adminComparisonRanges(range, todayStr), [range.from, range.to, todayStr]);

  async function loadDashboard(target = range): Promise<DashboardData> {
    const { data, error } = await supabase.functions.invoke('admin-business-dashboard', { body: { dateFrom: target.from, dateTo: target.to } });
    if (error || data?.error) throw new Error(data?.error || 'Não foi possível carregar os gráficos.');
    return data as DashboardData;
  }
  const query = useQuery({ queryKey: ['admin-business-dashboard', range.from, range.to, refreshKey], queryFn: () => loadDashboard(range), ...adminAnalyticsCache });
  const previousQuery = useQuery({
    queryKey: ['admin-business-dashboard', comparison?.previous.from, comparison?.previous.to, refreshKey],
    queryFn: () => loadDashboard(comparison!.previous),
    enabled: !onlyUsage && Boolean(comparison),
    ...adminAnalyticsCache,
  });
  const payingHistoryQuery = useQuery({
    queryKey: ['admin-metrics-daily', comparison?.previous.from, todayStr, refreshKey],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('admin_metrics_daily')
        .select('day,paying_subscribers,reconciliation_complete,metrics_version')
        .gte('day', comparison!.previous.from)
        .lte('day', todayStr)
        .order('day', { ascending: true });
      if (error) throw new Error('Não foi possível carregar o histórico de pagantes.');
      return data;
    },
    enabled: !onlyUsage && Boolean(comparison),
    ...adminAnalyticsCache,
  });
  const churnQuery = useMonthlyChurn();
  const refresh = async () => {
    setRefreshing(true);
    try {
      const results = await Promise.all([query.refetch(), comparison ? previousQuery.refetch() : Promise.resolve(null), comparison ? payingHistoryQuery.refetch() : Promise.resolve(null), churnQuery.refetch()]);
      if (results[0].error) throw results[0].error;
      setValidation('');
    } catch { setValidation('Não foi possível atualizar. Os dados anteriores foram mantidos.'); }
    finally { setRefreshing(false); }
  };
  function apply(nextFrom = from, nextTo = to) {
    if (!nextFrom || !nextTo || nextFrom > nextTo || (Date.parse(nextTo) - Date.parse(nextFrom)) / 864e5 > 365) { setValidation('Escolha um período válido de até 366 dias.'); return; }
    setValidation(''); setRange({ from: nextFrom, to: nextTo }); setSelectedDay(null);
  }
  useEffect(() => { setSelectedDay(null); }, [range.from, range.to]);

  const allRows = query.data?.billing || [];
  const rows = allRows.filter(b => provider === 'all' || b.provider === provider);
  const money = unit === 'money';
  const rawDays = query.data?.days || [];
  const days = rawDays.map(d => {
    const expected = rows.filter(b => b.due === d.date);
    const received = rows.filter(b => b.paid === d.date);
    const receivedValue = money ? received.reduce((s, b) => s + (b.receivedCents ?? b.cents), 0) / 100 : received.length;
    return { ...d, expected: money ? expected.reduce((s, b) => s + b.cents, 0) / 100 : expected.length, received: d.date > todayStr ? null : receivedValue };
  });
  const dueRows = rows.filter(b => b.due && b.due >= range.from && b.due <= range.to);
  const paidRows = rows.filter(b => b.paid && b.paid >= range.from && b.paid <= range.to);
  const pending = dueRows.filter(b => !b.paid && b.due && b.due < todayStr);
  const upcoming = dueRows.filter(b => !b.paid && b.due && b.due >= todayStr);
  const sumDue = (list: BillingEntry[]) => list.reduce((s, b) => s + b.cents, 0) / 100;
  const sumPaid = (list: BillingEntry[]) => list.reduce((s, b) => s + (b.receivedCents ?? b.cents), 0) / 100;
  const conversion = query.data?.conversion;
  const conversionRows = (conversion?.cohorts || []).filter(c => conversionProvider === 'all' || c.provider === conversionProvider);
  const converted = conversionRows.filter(c => c.paid).length;
  const conversionDays = days.map(d => ({ date: d.date, firstExpected: conversionRows.filter(c => c.due === d.date).length, firstPaid: conversionRows.filter(c => c.due === d.date && c.paid).length }));
  const allConversionDays = rawDays.map(d => ({ date: d.date, firstExpected: (conversion?.cohorts || []).filter(c => c.due === d.date).length, firstPaid: (conversion?.cohorts || []).filter(c => c.due === d.date && c.paid).length }));
  const totals = [
    { label: 'Mensalidades previstas', value: money ? currency(dueRows.reduce((s, b) => s + b.cents, 0) / 100) : dueRows.length, detail: 'Vencimentos no período' },
    { label: 'Mensalidades recebidas', value: money ? currency(sumPaid(paidRows)) : paidRows.length, detail: 'Entradas no dia do pagamento' },
    { label: 'Vencidas sem pagamento', value: money ? currency(sumDue(pending)) : pending.length, detail: 'Vencimentos anteriores a hoje' },
    { label: 'A receber', value: money ? currency(sumDue(upcoming)) : upcoming.length, detail: 'De hoje até o fim do período, só mandatos e cartões ativos' },
    { label: 'Projeção de fechamento', value: money ? currency(sumPaid(paidRows) + sumDue(upcoming)) : paidRows.length + upcoming.length, detail: 'Recebidas + a receber' },
  ];

  const currentRevenueRows = comparison ? allRows.filter(row => row.paid && row.paid >= comparison.current.from && row.paid <= comparison.current.to) : [];
  const previousRows = previousQuery.data?.billing || [];
  const previousRevenueRows = comparison ? previousRows.filter(row => row.paid && row.paid >= comparison.previous.from && row.paid <= comparison.previous.to) : [];
  const currentRevenue = comparison ? sumPaid(currentRevenueRows) : null;
  const previousRevenue = previousQuery.data && comparison ? sumPaid(previousRevenueRows) : null;
  const granularity = revenueGranularity(comparison?.current || range);
  const revenueSeries = comparison ? buildAdminRevenueSeries(allRows, comparison.current, granularity, previousQuery.data ? previousRows : undefined, previousQuery.data ? comparison.previous : undefined) : [];
  const revenueDaily = comparison ? buildAdminRevenueSeries(allRows, comparison.current, 'daily').map(point => point.current || 0) : [];

  const allConversionRows = conversion?.cohorts || [];
  const currentConverted = allConversionRows.filter(c => c.paid).length;
  const currentConversionRate = allConversionRows.length ? currentConverted / allConversionRows.length * 100 : null;
  const previousConversionRows = previousQuery.data?.conversion?.cohorts || [];
  const previousConverted = previousConversionRows.filter(c => c.paid).length;
  const previousConversionRate = previousQuery.data ? (previousConversionRows.length ? previousConverted / previousConversionRows.length * 100 : null) : null;
  const currentSessions = rawDays.reduce((sum, day) => sum + day.completed, 0);
  const previousSessions = previousQuery.data?.days.reduce((sum, day) => sum + day.completed, 0) ?? null;
  const weekly = weeklyAdminSessions(rawDays, range, todayStr);
  const previousDelta = !comparison ? unavailableDelta('Sem comparação realizada para período futuro') : previousQuery.isPending ? unavailableDelta('Carregando comparação…') : previousQuery.isError ? unavailableDelta('Comparação indisponível · tentar novamente') : null;

  const closedMonths = (churnQuery.data?.months || []).filter(month => month.status === 'closed' && month.recRate !== null);
  const latestClosed = closedMonths[closedMonths.length - 1], priorClosed = closedMonths[closedMonths.length - 2];
  const churnDelta = latestClosed && priorClosed ? makeDelta(latestClosed.recRate, priorClosed.recRate, 'points', false) : unavailableDelta('Sem mês anterior comparável');
  const payingHistory = buildAdminPayingHistory(payingHistoryQuery.data || [], comparison, payingMetricsVersion, todayStr);
  const currentPhoto = payingSnapshotAt ? ` · foto: ${new Date(payingSnapshotAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` : '';
  const payingHistoryDetail = payingHistoryQuery.isPending ? 'carregando histórico…'
    : payingHistoryQuery.isError && !payingHistoryQuery.data ? 'histórico indisponível'
      : payingHistory.previousValue !== null && payingHistory.baselineDay ? `fechamento de ${formatAdminDay(payingHistory.baselineDay)}`
        : payingHistory.historySince ? `histórico desde ${formatAdminDay(payingHistory.historySince)}` : 'histórico ainda não iniciado';
  const snapshotDetail = `Posição atual${currentPhoto} · ${payingHistoryDetail}${payingSubscribersPartial || payingHistory.baselinePartial ? ' · base parcial' : ''}`;
  const payingDelta = payingHistory.previousValue !== null ? makeDelta(payingSubscribers ?? null, payingHistory.previousValue, 'count')
    : payingHistoryQuery.isError ? unavailableDelta('Comparação indisponível') : undefined;

  const conversionBlock = <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">Pagas do previsto pelo vencimento original, mesmo quando pagas depois. Não representa entradas de dinheiro no dia.</p><Select value={conversionProvider} onValueChange={setConversionProvider}><SelectTrigger className="w-[160px]" aria-label="Meio da primeira mensalidade"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Cartão e PIX</SelectItem><SelectItem value="stripe">Cartão</SelectItem><SelectItem value="woovi">PIX · Woovi</SelectItem></SelectContent></Select></div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {[['Primeiras mensalidades previstas', conversion ? conversionRows.length : '—'], ['Clientes convertidos', conversion ? converted : '—'], ['Taxa de conversão', conversionRows.length ? pct(converted / conversionRows.length * 100) : '—']].map(([label, value]) => <div key={String(label)} className="rounded-lg border bg-background p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p></div>)}
    </div>
    {conversion && <DailyChart data={conversionDays} series={['firstExpected', 'firstPaid']} />}
    {conversion && !conversionRows.length && <p className="text-sm text-muted-foreground">Nenhuma semana paga com primeira mensalidade prevista neste período e meio de pagamento.</p>}
    {!conversion && <p role="status" className="text-sm text-muted-foreground">Dados de conversão aguardando atualização.</p>}
    {!!conversion?.warnings.length && <div role="alert" className="border-l-2 border-destructive pl-4 text-sm"><p className="font-semibold text-destructive">Conversão parcial</p>{conversion.warnings.map(w => <p key={w} className="text-muted-foreground">{w}</p>)}</div>}
    <p className="text-xs text-muted-foreground">Cancelamentos após a semana permanecem na base. Semanas cuja primeira mensalidade ainda não venceu ficam fora. Conversão = clientes com a primeira mensalidade paga ÷ clientes previstos; pagamentos conferidos até a última atualização.</p>
  </div>;

  const dailyGrid = <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
    <AdminChartCard title="Pessoas que conversaram no App" description="Pessoas únicas por dia · não conta apenas abrir o aplicativo" loading={query.isPending} error={query.isError ? 'Não foi possível carregar as conversas.' : undefined} onRetry={() => query.refetch()}><DailyChart data={days} series={['active']} /></AdminChartCard>
    <AdminChartCard title="Sessões · realizadas e faltas" description="Agrupadas pela data agendada · sem contas de demonstração" loading={query.isPending} error={query.isError ? 'Não foi possível carregar as sessões diárias.' : undefined} onRetry={() => query.refetch()}><DailyChart data={days} series={['completed', 'missed']} /></AdminChartCard>
  </div>;

  if (onlyUsage) return <div className="space-y-5 py-4 font-admin"><h2 className="text-xl font-semibold">Uso e continuidade</h2>{dailyGrid}</div>;

  return <div className="space-y-6 py-4 font-admin">
    {!dateRange && <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
      <div><h2 className="text-xl font-semibold">Visão geral</h2><p className="mt-1 text-sm text-muted-foreground">{shortDate(range.from)} a {shortDate(range.to)} · horário de Brasília</p></div>
      <div className="flex flex-wrap items-end gap-2">
        <Select value={preset} onValueChange={v => { setPreset(v); const now = brtNow(); const f = (d: Date) => format(d, 'yyyy-MM-dd'); let start: string, end: string;
          if (v === 'current') { start = f(startOfMonth(now)); end = f(endOfMonth(now)); }
          else if (v === 'prev+current') { start = f(subMonths(startOfMonth(now), 1)); end = f(endOfMonth(now)); }
          else if (v === 'prev') { const p = subMonths(now, 1); start = f(startOfMonth(p)); end = f(endOfMonth(p)); }
          else { end = f(now); start = f(subDays(now, Number(v) - 1)); }
          setFrom(start); setTo(end); apply(start, end); }}><SelectTrigger className="w-[190px]" aria-label="Período rápido"><CalendarDays className="mr-2 h-4 w-4" /><SelectValue placeholder="Personalizado" /></SelectTrigger><SelectContent><SelectItem value="prev+current">Mês anterior + atual</SelectItem><SelectItem value="current">Mês atual (até o fim)</SelectItem><SelectItem value="prev">Mês anterior</SelectItem>{[7, 30, 90].map(n => <SelectItem key={n} value={String(n)}>Últimos {n} dias</SelectItem>)}</SelectContent></Select>
        <label className="text-xs text-muted-foreground">De<Input aria-label="Data inicial do gráfico" type="date" value={from} onChange={e => { setPreset(''); setFrom(e.target.value); }} className="w-[145px] text-foreground" /></label>
        <label className="text-xs text-muted-foreground">Até<Input aria-label="Data final do gráfico" type="date" value={to} onChange={e => { setPreset(''); setTo(e.target.value); }} className="w-[145px] text-foreground" /></label>
        <Button variant="outline" onClick={() => apply()}>Aplicar</Button><Button variant="ghost" size="icon" aria-label="Atualizar gráficos" title="Atualizar gráficos" onClick={refresh} disabled={query.isFetching || refreshing}><RefreshCw className={`h-4 w-4 ${query.isFetching || refreshing ? 'animate-spin' : ''}`} /></Button>
      </div>
    </div>}
    <div>
      <h2 className="text-lg font-semibold">Visão geral</h2>
      <p className="mt-1 text-sm text-muted-foreground">O negócio está melhor ou pior que no período anterior, e onde agir?</p>
      {comparison && <p className="mt-2 text-xs text-muted-foreground">Realizados: {formatAdminDay(comparison.current.from)} a {formatAdminDay(comparison.current.to)} · comparação: {formatAdminDay(comparison.previous.from)} a {formatAdminDay(comparison.previous.to)}</p>}
    </div>
    {validation && <p role="alert" className="text-sm text-destructive">{validation}</p>}
    <AdminAlertStrip issues={query.data?.issues} conversionWarnings={query.data?.conversion?.warnings} sessionNotifications={query.data?.sessionNotifications} sessionError={query.data?.sessionNotificationsError} />

    <section aria-label="Números-chave" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
      <AdminMetricCard title="Receita recebida em mensalidades" value={currentRevenue === null ? '—' : currency(currentRevenue)} definition="Ciclos mensais integrais recebidos na data real do pagamento. Entradas da semana paga não são mensalidades. Cartão e PIX, sem o filtro do gráfico secundário." loading={query.isPending} error={query.isError ? 'Receita indisponível.' : undefined} onRetry={() => query.refetch()} delta={previousDelta || makeDelta(currentRevenue, previousRevenue, 'money')} trend={<AdminSparkline values={revenueDaily} label="Receita diária do período atual" />} />
      <AdminMetricCard title="Assinantes pagantes ativos" value={payingSubscribers ?? '—'} definition="Pessoas com mensalidade cheia paga e cobertura vigente na conciliação atual. É estoque atual, não entradas no período nem potencial contratado. A comparação usa o fechamento exato do período anterior equivalente." loading={payingSubscribersLoading} delta={payingDelta} detail={snapshotDetail} trend={payingHistory.closedValues.length >= 2 ? <AdminSparkline values={payingHistory.closedValues} label="Fechamentos diários de assinantes pagantes no período atual" /> : undefined} />
      <AdminMetricCard title="Cancelamento recorrente" value={latestClosed ? pct(latestClosed.recRate!) : '—'} definition="Assinantes perdidos ÷ (assinantes no dia 1º + quem pagou a primeira mensalidade no mês). Semana paga fora; troca de plano não é perda. Comparação entre meses fechados." loading={churnQuery.isPending} error={churnQuery.isError ? 'Churn indisponível.' : undefined} onRetry={() => churnQuery.refetch()} delta={churnDelta} detail={latestClosed ? `${monthLabel(latestClosed.month)} · ${latestClosed.recLost} perdidos de base ${latestClosed.recExposed}` : 'Sem mês fechado disponível'} trend={<AdminSparkline values={closedMonths.map(month => month.recRate!)} label="Churn recorrente dos meses fechados" />} />
      <AdminMetricCard title="Conversão da primeira mensalidade" value={currentConversionRate === null ? '—' : pct(currentConversionRate)} definition="Clientes com a primeira mensalidade paga ÷ clientes previstos. Pagamento tardio permanece no vencimento original; semanas ainda não vencidas ficam fora." loading={query.isPending} error={query.isError ? 'Conversão indisponível.' : undefined} onRetry={() => query.refetch()} delta={previousDelta || makeDelta(currentConversionRate, previousConversionRate, 'points')} detail={`${currentConverted} pagas de ${allConversionRows.length} previstas`} trend={<AdminSparkline values={allConversionDays.map(day => day.firstExpected)} secondary={allConversionDays.map(day => day.firstPaid)} label="Primeiras mensalidades previstas e pagas do previsto" />} />
      <AdminMetricCard title="Sessões guiadas concluídas" value={currentSessions} definition="Sessões completed pela data agendada, sem contas demo. O detalhamento usa semanas BRT de segunda a domingo; semanas atuais e parciais são identificadas." loading={query.isPending} error={query.isError ? 'Sessões indisponíveis.' : undefined} onRetry={() => query.refetch()} delta={previousDelta || makeDelta(currentSessions, previousSessions, 'count')} trend={<AdminSparkline values={weekly.map(week => week.completed)} label="Sessões concluídas por semana" />} />
    </section>

    <AdminChartCard title="Receita recebida ao longo do tempo" description={`${granularity === 'daily' ? 'Diária' : granularity === 'weekly' ? 'Semanal BRT' : 'Mensal BRT'} · mesmas mensalidades do primeiro cartão · linha tracejada = período anterior`} definition="Soma das mensalidades por data real de pagamento, usando o valor efetivamente recebido. A mudança de granularidade apenas agrupa os mesmos valores." loading={query.isPending} error={query.isError ? 'Não foi possível carregar a receita.' : undefined} onRetry={() => query.refetch()} empty={!query.isPending && !query.isError && !currentRevenueRows.length && !previousRevenueRows.length ? 'Nenhuma mensalidade recebida nos períodos comparados.' : undefined}>
      <RevenueTrendChart data={revenueSeries} hasPrevious={Boolean(previousQuery.data && comparison)} />
    </AdminChartCard>

    <section aria-label="Acompanhamento do negócio" className="space-y-5">
      <div><h3 className="text-base font-semibold">Acompanhamento do negócio</h3><p className="mt-1 text-xs text-muted-foreground">Uso, cobrança e continuidade em segundo plano.</p></div>
      <WeeklySessionIndicator days={rawDays} range={range} loading={query.isPending} error={query.isError ? 'Não foi possível carregar a estrela-guia.' : undefined} onRetry={() => query.refetch()} />
      <AdminChartCard title="Mensalidades · previstas × recebidas" description="Recebidas no dia real do pagamento até hoje; depois de hoje, apenas o previsto de mandatos e cartões ativos." definition="Previstas seguem vencimentos oficiais; recebidas seguem a data do pagamento. São séries independentes, não uma taxa de pagamento dos vencimentos." loading={query.isPending} error={query.isError ? 'Não foi possível carregar as mensalidades.' : undefined} onRetry={() => query.refetch()} actions={<><Select value={provider} onValueChange={v => { setProvider(v); setSelectedDay(null); }}><SelectTrigger className="w-[160px]" aria-label="Meio de pagamento"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Cartão e PIX</SelectItem><SelectItem value="stripe">Cartão · Stripe</SelectItem><SelectItem value="woovi">PIX · Woovi</SelectItem><SelectItem value="asaas">PIX · Asaas</SelectItem><SelectItem value="inter">PIX · Inter</SelectItem></SelectContent></Select><Tabs value={unit} onValueChange={setUnit}><TabsList><TabsTrigger value="count">Quantidade</TabsTrigger><TabsTrigger value="money">R$</TabsTrigger></TabsList></Tabs></>}>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{totals.map(total => <div key={total.label} className="rounded-lg border bg-background p-3"><p className="text-xs text-muted-foreground">{total.label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{total.value}</p><p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{total.detail}</p></div>)}</div>
          <DailyChart data={days} series={['expected', 'received']} money={money} today={todayStr} />
          {!rows.length && <p className="text-sm text-muted-foreground">Nenhuma mensalidade registrada neste período e meio de pagamento.</p>}
        </div>
      </AdminChartCard>
      {dailyGrid}
      <MonthlyChurnChart dateRange={dateRange} conversion={query.isPending ? undefined : query.isError ? <p className="text-sm text-destructive">Não foi possível carregar a conversão.</p> : conversionBlock} />
    </section>

    <section aria-label="Detalhes e fontes" className="space-y-3">
      <div><h3 className="text-base font-semibold">Detalhes e fontes</h3><p className="mt-1 text-xs text-muted-foreground">Critérios e consultas permanecem disponíveis sem competir com os números principais.</p></div>
      <AdminDetails title="Comparativo do mês anterior × atual">{query.data ? <MonthComparison rows={rows} money={money} todayStr={todayStr} range={range} /> : <p className="text-sm text-muted-foreground">Aguardando dados do Panorama.</p>}</AdminDetails>
      <AdminDetails title="Fontes, critérios e atualizações dos provedores"><div className="space-y-2 text-xs text-muted-foreground"><p>Cartão: faturas mensais do Stripe. PIX: cobranças e pagamentos conciliados; entradas semanais e tentativas repetidas não contam como mensalidades.</p>{query.data?.warnings.map(w => <p key={w}>{w}</p>)}<p>Previstas e recebidas são séries independentes. O total recebido não é uma taxa de pagamento dos vencimentos do período.</p>{query.data?.updatedAt && <p>Panorama atualizado em {new Date(query.data.updatedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.</p>}{query.data?.providerUpdatedAt && <p>Dados dos provedores conferidos em {new Date(query.data.providerUpdatedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · atualização automática.</p>}</div></AdminDetails>
      <AdminDetails title="Consultar mensalidades por dia"><div className="space-y-4"><Select value={selectedDay || ''} onValueChange={setSelectedDay}><SelectTrigger className="w-[180px]" aria-label="Consultar dia"><SelectValue placeholder="Consultar um dia" /></SelectTrigger><SelectContent>{days.map(d => <SelectItem key={d.date} value={d.date}>{shortDate(d.date)}</SelectItem>)}</SelectContent></Select>{selectedDay && <div className="overflow-x-auto"><h4 className="mb-3 font-semibold">Mensalidades de {shortDate(selectedDay)}</h4><table className="w-full text-sm"><thead><tr className="text-left text-muted-foreground"><th className="py-2">Cliente</th><th>Meio</th><th>Vencimento</th><th>Pagamento</th><th className="text-right">Valor</th></tr></thead><tbody>{rows.filter(r => r.due === selectedDay || r.paid === selectedDay).map(r => <tr key={r.id} className="border-t border-border"><td className="py-3 pr-4">{r.name || r.email || 'Cliente sem nome'}</td><td className="pr-4">{r.provider === 'stripe' ? 'Cartão' : 'PIX'}</td><td className="pr-4">{shortDate(r.due)}</td><td className="pr-4">{r.paid ? shortDate(r.paid) : 'Não registrado'}</td><td className="text-right whitespace-nowrap">{currency(r.cents / 100)}</td></tr>)}</tbody></table>{!rows.some(r => r.due === selectedDay || r.paid === selectedDay) && <p className="py-4 text-muted-foreground">Nenhuma mensalidade neste dia.</p>}</div>}</div></AdminDetails>
      <AdminDetails title="Avisos de sessão: grupos, motivos e registros recentes"><FailedSessionNotifications data={query.data?.sessionNotifications} error={query.data?.sessionNotificationsError} /></AdminDetails>
    </section>
  </div>;
}
