import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminAnalyticsCache, adminAnalyticsKeys } from '@/lib/admin-analytics-cache';
import { useEffect, useRef, useState } from 'react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CheckoutFunnelPanel from '@/components/admin/CheckoutFunnelPanel';
import LandingEngagementPanel from '@/components/admin/LandingEngagementPanel';
import PixAutomaticoDiaPanel from '@/components/admin/PixAutomaticoDiaPanel';
import DisputasPixPanel from '@/components/admin/DisputasPixPanel';
import PaymentDunningPanel from '@/components/admin/PaymentDunningPanel';
import BusinessDashboard from '@/components/admin/BusinessDashboard';
import { AdminPeriodBar } from '@/components/admin/dashboard/AdminPeriodBar';
import BillingRetentionConversion from '@/components/admin/BillingRetentionConversion';
import type { Metrics } from '@/lib/admin-engagement-types';
import RevenueBaseTab from '@/components/admin/dashboard/RevenueBaseTab';
import ConversionTab from '@/components/admin/dashboard/ConversionTab';
import CancellationsTab, { useRetentionData } from '@/components/admin/dashboard/CancellationsTab';
import UsageCostsTab from '@/components/admin/dashboard/UsageCostsTab';
import { AdminDetails } from '@/components/admin/dashboard/AdminDetails';

import { ArrowLeft, Users, MessageSquare, Clock, BarChart3, RefreshCw, TrendingUp, UserPlus, Percent, Timer, XCircle, ArrowRightLeft, ArrowDown, DollarSign, UserMinus, ShoppingCart, RotateCcw, CheckCircle2, AlertCircle, CreditCard, Mail, ChevronDown, MessageCircle, Heart, BookOpen } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { adminPeriod, adminPeriodBounds, adminPeriodFromUrl, adminPeriodUrl, validAdminRange, formatAdminDate, type AdminPreset } from '@/lib/admin-period';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface RecoverySession {
  id: string;
  name: string | null;
  phone: string;
  email: string | null;
  plan: string | null;
  created_at: string;
  status: string;
  recovery_last_error: string | null;
  recovery_stage1_sent_at: string | null;
  recovery_stage2_sent_at: string | null;
  recovery_stage3_sent_at: string | null;
  converted: boolean;
  /** Quando pagou (ms epoch) ou null se não voltou. */
  paid_at: number | null;
  /** A quem creditar o retorno: sozinha (antes de qualquer contato), WhatsApp ou e-mail. */
  attributed_to: 'organic' | 'whatsapp' | 'email' | null;
  /** Estágio do canal creditado: 1|2|3 para e-mail, 15|24 (h) para WhatsApp. */
  attributed_stage: number | null;
  /** Outro canal que também precedeu o pagamento (para tooltip). */
  attribution_note: string | null;
  /** Maior estágio de e-mail EFETIVAMENTE enviado (1..3) ou null. */
  email_sent_stage: number | null;
  /** Estágio de e-mail que falhou tecnicamente, se houver. */
  email_failed_stage: number | null;
  /** Motivo bruto do pulo de e-mail ("skipped: ...") ou null. */
  email_skip_reason: string | null;
  /** Datas de WhatsApp que representam envio real (pulos ficam fora). */
  wa_sent_15min_at: string | null;
  wa_sent_24h_at: string | null;
  wa_skip_reason: string | null;
  wa_error: string | null;
  whatsapp_recovery_15min_sent_at: string | null;
  whatsapp_recovery_24h_sent_at: string | null;
  whatsapp_recovery_last_error: string | null;
}

const PAGE_SIZE = 1000;

/** Lê todas as páginas de uma consulta (PostgREST corta em 1000 linhas). */
async function fetchAllPages<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; page < 40; page++) {
    const { data, error } = await build(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = (data || []) as T[];
    out.push(...rows);
    if (rows.length < PAGE_SIZE) return out;
  }
  throw new Error('Consulta excedeu o limite de leitura; dados não apresentados como completos.');
}

// Traduz "skipped: <motivo>" da recuperação (e-mail e WhatsApp) para linguagem de negócio.
// Pular NÃO é erro: é a trava de segurança do fluxo.
const SKIP_LABELS: Record<string, string> = {
  phone_window_cap: 'Pulado: cap de 30 dias no telefone',
  phone_lifetime_cap: 'Pulado: cap de 30 dias no telefone',
  active_customer_email: 'Pulado: cliente ativo',
  active_customer_phone: 'Pulado: cliente ativo',
  already_paid_email: 'Pulado: já pagou',
  already_paid_phone: 'Pulado: já pagou',
  woovi_mandate_remote: 'Pulado: mandato PIX autorizado',
  woovi_mandate_local: 'Pulado: mandato PIX autorizado',
  backlog_pre_cutoff: 'Pulado: fora do cutoff',
  no_email: 'Pulado: sem e-mail',
  no_phone: 'Pulado: sem telefone',
  quiet_hours: 'Pulado: silêncio noturno',
  duplicate_phone: 'Pulado: telefone duplicado',
  duplicate_phone_sibling: 'Pulado: mesmo checkout repetido',
  conversa_ativa: 'Adiado: conversando com a Aura',
  infra_error: 'Pulado: falha de configuração',

};

const skipLabel = (raw: string | null | undefined): string => {
  const reason = (raw || '').replace(/^skipped:\s*/, '').trim();
  return SKIP_LABELS[reason] || (reason ? `Pulado: ${reason}` : 'Pulado');
};

interface ChurnDiagnosis {
  windowDays: number;
  totalCanceledInWindow: number;
  totalCanceled8_30d: number;
  totalCancelEventsRaw?: number;
  excludedDeletedProfile?: number;
  excludedOutOfRange?: number;
  byFeatureExposure: Record<string, { count: number; pct: number }>;
  engagementVolume: {
    avgMessagesUntilChurn: number;
    medianMessagesUntilChurn: number;
    avgActiveDaysUntilChurn: number;
    silentChurners: number;
  };
  bySegment: {
    naoExperimentou: { count: number; pct: number };
    experimentouParcial: { count: number; pct: number };
    experimentouMuito: { count: number; pct: number };
  };
  cancelDayHistogram: Record<string, number>;
  topReasons: { reason: string; count: number }[];
  verdict: 'exposure_problem' | 'fit_problem' | 'mixed' | 'insufficient_data';
}

export default function AdminEngagement() {
  const { isLoading, isAdmin, userId, redirectIfNotAdmin } = useAdminAuth();
  const queryClient = useQueryClient();
  // 🔍 Diagnóstico de Churn Precoce (D8-D30) · últimos 60 dias fixos

  const churnWindowDays = 60;
  const [searchParams, setSearchParams] = useSearchParams();
  const periodState = adminPeriodFromUrl(searchParams);
  const dateRange = periodState.range;
  const dateFrom = dateRange.from, dateTo = dateRange.to;
  const [draftFrom, setDraftFrom] = useState(dateFrom);
  const [draftTo, setDraftTo] = useState(dateTo);
  const [periodError, setPeriodError] = useState(periodState.invalid ? 'Período inválido na URL; mostrando os últimos 30 dias em BRT.' : '');
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => { setDraftFrom(dateFrom); setDraftTo(dateTo); }, [dateFrom, dateTo]);
  useEffect(() => { if (!searchParams.get('from') || periodState.invalid) setSearchParams(previous => adminPeriodUrl(previous, dateRange, '30'), { replace: true }); }, [dateFrom, dateTo, periodState.invalid]);
  function applyPeriod(preset: AdminPreset) {
    const next = preset === 'custom' ? { from: draftFrom, to: draftTo } : adminPeriod(preset);
    if (!validAdminRange(next)) { setPeriodError('Escolha um período válido de até 366 dias.'); return; }
    setPeriodError(''); setSearchParams(previous => adminPeriodUrl(previous, next, preset));
  }
  const indicatorTabs = ['overview', 'revenue', 'engagement', 'trial', 'pix', 'cancellations'];
  const requestedTab = searchParams.get('tab');
  const activeTab = requestedTab && indicatorTabs.includes(requestedTab) ? requestedTab : 'overview';
  const setActiveTab = (tab: string) => setSearchParams(previous => {
    const next = new URLSearchParams(previous);
    if (tab === 'overview') next.delete('tab'); else next.set('tab', tab);
    return next;
  });

  const [recoverySessions, setRecoverySessions] = useState<RecoverySession[]>([]);
  const [recoveryTotal, setRecoveryTotal] = useState(0);
  const [recoveryError, setRecoveryError] = useState(false);
  const [recoveryStats, setRecoveryStats] = useState<{ emailsSent: number; emailPeople: number; emailSkipped: number; emailFailed: number }>({ emailsSent: 0, emailPeople: 0, emailSkipped: 0, emailFailed: 0 });
  const [whatsappStats, setWhatsappStats] = useState<{ stage1: number; stage2: number; errors: number; skipped: number; unique: number; converted: number }>({ stage1: 0, stage2: 0, errors: 0, skipped: 0, unique: 0, converted: 0 });
  const [resultStats, setResultStats] = useState<{ recovered: number; byEmail: number; byWhatsapp: number; organic: number; notReturned: number }>({ recovered: 0, byEmail: 0, byWhatsapp: 0, organic: 0, notReturned: 0 });
  const [instrumentationOpen, setInstrumentationOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [showAllRecovery, setShowAllRecovery] = useState(false);
  const [retentionStats, setRetentionStats] = useState<{
    offered: number;
    accepted: number;
    byTier: Record<string, number>;
    byGateway: Record<string, number>;
    canceled: number;
  }>({ offered: 0, accepted: 0, byTier: {}, byGateway: {}, canceled: 0 });
  const retentionData = useRetentionData(dateRange, refreshKey, isAdmin && activeTab === 'cancellations');
  const { toast } = useToast();
  const navigate = useNavigate();
  const [elapsedSec, setElapsedSec] = useState(0);
  // Cobertura de identificadores de navegador no Purchase (qualidade do match no Meta).
  const [capiCoverage, setCapiCoverage] = useState<{
    total: number;
    fbc: number;
    fbp: number;
  } | null>(null);
  const hasRecoveryActivity = recoveryTotal > 0 || recoveryStats.emailsSent > 0 || whatsappStats.stage1 > 0 || whatsappStats.stage2 > 0 || whatsappStats.errors > 0 || whatsappStats.skipped > 0;

  // Qualidade dos Purchase no mesmo período, sem recorte silencioso.
  useEffect(() => {
    if (!isAdmin || activeTab !== 'trial' || !instrumentationOpen) return;
    let current = true;
    (async () => {
      const { start, end } = adminPeriodBounds(dateRange);
      const data = await queryClient.fetchQuery({ queryKey: ['admin-capi-coverage', userId, dateFrom, dateTo, refreshKey], ...adminAnalyticsCache, queryFn: () => fetchAllPages<{ fbc_present: boolean; fbp_present: boolean }>((from, to) => supabase.from('meta_capi_log').select('fbc_present, fbp_present').eq('event_name', 'Purchase').gte('created_at', start).lt('created_at', end).order('id').range(from, to)) });
      if (current) setCapiCoverage({ total: data.length, fbc: data.filter(r => r.fbc_present).length, fbp: data.filter(r => r.fbp_present).length });
    })().catch(() => { if (current) setCapiCoverage(null); });
    return () => { current = false; };
  }, [isAdmin, activeTab, instrumentationOpen, dateFrom, dateTo, refreshKey]);

  useEffect(() => {
    if (!isLoading) redirectIfNotAdmin();
  }, [isLoading, isAdmin]);

  const metricsQuery = useQuery({
    queryKey: ['admin-engagement-metrics', userId, dateFrom, dateTo],
    enabled: isAdmin,
    ...adminAnalyticsCache,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('admin-engagement-metrics', { body: { dateFrom, dateTo, forceRefresh: false } });
      if (error) throw error;
      return data as Metrics;
    },
  });
  useEffect(() => { if (metricsQuery.error) toast({ title: 'Erro ao carregar métricas', description: metricsQuery.error.message, variant: 'destructive' }); }, [metricsQuery.error]);
  const metrics = metricsQuery.data ?? null;
  const loading = metricsQuery.isFetching;
  const fetchMetrics = async (_from = dateFrom, _to = dateTo, forceRefresh = false) => {
    if (!forceRefresh) return metricsQuery.refetch();
    await queryClient.invalidateQueries({ queryKey: ['admin-engagement-metrics', userId, dateFrom, dateTo], refetchType: 'none' });
    try {
      await queryClient.fetchQuery({ queryKey: ['admin-engagement-metrics', userId, dateFrom, dateTo], queryFn: async () => {
        const { data, error } = await supabase.functions.invoke('admin-engagement-metrics', { body: { dateFrom, dateTo, forceRefresh: true } });
        if (error) throw error;
        return data as Metrics;
      }});
    } catch { toast({ title: 'Erro ao carregar métricas', variant: 'destructive' }); }
  };
  const diagnosisQuery = useQuery({
    queryKey: ['admin-churn-diagnosis', userId, churnWindowDays, refreshKey],
    enabled: isAdmin && activeTab === 'cancellations',
    ...adminAnalyticsCache,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('admin-churn-diagnosis', { body: { windowDays: churnWindowDays, forceRefresh: false } });
      if (error) throw error;
      return data as ChurnDiagnosis;
    },
  });
  const churnDiag = diagnosisQuery.data ?? null;
  const churnDiagLoading = diagnosisQuery.isFetching;
  const fetchChurnDiagnosis = async (windowDays = churnWindowDays, forceRefresh = false) => {
    const { data, error } = await supabase.functions.invoke('admin-churn-diagnosis', { body: { windowDays, forceRefresh } });
    if (error) { toast({ title: 'Erro ao carregar diagnóstico de churn', variant: 'destructive' }); return; }
    queryClient.setQueryData(['admin-churn-diagnosis', userId, churnWindowDays, refreshKey], data);
  };
  // Cronômetro do botão "Atualizar" para feedback visual durante esperas longas.
  useEffect(() => {
    if (!loading) {
      setElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    const id = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [loading]);

  const fetchRecoverySessions = async () => {
    try {
      const data = await queryClient.fetchQuery({ queryKey: ['admin-checkout-recovery-summary', userId, refreshKey], ...adminAnalyticsCache, queryFn: async () => {
        const { data, error } = await supabase.rpc('admin_checkout_recovery_summary', { _limit: 100 });
        if (error) throw error;
        return data;
      }});
      const summary = data as unknown as { total: number; sessions: RecoverySession[]; recoveryStats: typeof recoveryStats; whatsappStats: typeof whatsappStats; resultStats: typeof resultStats };
      setRecoverySessions(summary.sessions);
      setRecoveryTotal(summary.total);
      setRecoveryStats(summary.recoveryStats);
      setWhatsappStats(summary.whatsappStats);
      setResultStats(summary.resultStats);
      setRecoveryError(false);
    } catch (err) {
      setRecoveryError(true);
      console.error('Erro ao conferir recuperação histórica:', err);
    }
  };

  useEffect(() => {
    if (isAdmin && activeTab === 'trial' && instrumentationOpen) {
      fetchRecoverySessions();
    }
  }, [isAdmin, activeTab, instrumentationOpen, refreshKey]);

  // Os detalhes continuam por eventos; cartões de retenção usam pessoas com cancelamento prevalecente.
  useEffect(() => {
    if(!retentionData.data)return;
    const {events,demos,current}=retentionData.data;
    const stats={offered:0,accepted:current.retained,canceled:current.canceled,byTier:{} as Record<string,number>,byGateway:{} as Record<string,number>};
    for(const ev of events.filter(r=>r.user_id&&!demos.has(r.user_id))){
      if(ev.action==='offered')stats.offered++;
      if(ev.action==='accepted'){stats.byTier[ev.tier]=(stats.byTier[ev.tier]??0)+1;const gw=ev.gateway??'unknown';stats.byGateway[gw]=(stats.byGateway[gw]??0)+1;}
    }
    setRetentionStats(stats);
  },[retentionData.data]);

  if (isLoading || !isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  const periodLabel = `${dateFrom.split('-').reverse().join('/')} – ${dateTo.split('-').reverse().join('/')} · BRT`;

  const engagementCards = metrics ? [
    { title: 'Pessoas que conversaram no período', value: metrics.activeUsers, icon: Users, subtitle: `${metrics.activeUsersBase} ativos na base` },
    { title: 'Msgs do Usuário no Período', value: metrics.userMessagesInPeriod, icon: MessageSquare, subtitle: `${metrics.totalMessagesInPeriod} total (user+assistant)` },
    { title: 'Tempo Médio de Sessão', value: `${metrics.avgSessionMinutes} min`, icon: Clock, subtitle: 'concluídas, agendadas no período; com início e fim' },
    { title: 'Mensagens por Sessão', value: metrics.messagesPerSession, icon: MessageSquare, subtitle: 'mensagens do usuário ÷ sessões com início e fim' },
    { title: 'Média Msgs/Dia por Usuário', value: metrics.avgDailyMessagesPerUser, icon: TrendingUp, subtitle: periodLabel },
    { title: 'Ativos hoje que conversaram no período', value: `${metrics.returnRate}%`, icon: TrendingUp, subtitle: `${metrics.uniqueRecentUsers} de ${metrics.activeUsersBase} ativos da base` },
  ] : [];

  const SkeletonCards = () => (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {[...Array(8)].map((_, i) => (
        <Card key={i} className="animate-pulse">
          <CardHeader className="p-3 pb-1"><div className="h-3 bg-muted rounded w-24" /></CardHeader>
          <CardContent className="p-3 pt-0"><div className="h-6 bg-muted rounded w-16" /></CardContent>
        </Card>
      ))}
    </div>
  );

  const MetricCards = ({ cards }: { cards: typeof engagementCards }) => (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">{card.title}</CardTitle>
            <card.icon className="h-3.5 w-3.5 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-bold text-foreground">{card.value}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">{card.subtitle}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  const FunnelStep = ({ label, value, total, color }: { label: string; value: number; total: number; color: string }) => {
    const pct = total > 0 ? Math.round(value / total * 100) : 0;
    return (
      <div className="space-y-1.5">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-semibold text-foreground">{value} <span className="text-muted-foreground font-normal">({pct}%)</span></span>
        </div>
        <div className="h-4 bg-muted rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${Math.max(pct, 2)}%` }} />
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background p-4">
      <div className={cn("max-w-6xl mx-auto space-y-4 transition-opacity", loading && metrics && "opacity-70")}>
        <AdminPeriodBar sticky={activeTab === 'overview'}>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/admin/configuracoes')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-2xl font-bold text-foreground">Indicadores do negócio</h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => navigate('/admin/mensagens?tab=recuperacao')}>Recuperação de checkout</Button>
            <Select value={periodState.preset} onValueChange={value => value === 'custom' ? setSearchParams(previous => adminPeriodUrl(previous, dateRange, 'custom')) : applyPeriod(value as AdminPreset)}>
              <SelectTrigger className="w-[190px]" aria-label="Período dos indicadores"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="7">7 dias</SelectItem><SelectItem value="30">30 dias</SelectItem><SelectItem value="90">90 dias</SelectItem><SelectItem value="month">Mês atual</SelectItem><SelectItem value="previous-current">Mês anterior + atual</SelectItem><SelectItem value="custom">Período personalizado</SelectItem></SelectContent>
            </Select>
            <label className={cn('text-xs', activeTab === 'overview' && periodState.preset !== 'custom' && 'hidden sm:block')}>De · BRT<Input aria-label="Data inicial dos indicadores" type="date" value={draftFrom} onChange={e => setDraftFrom(e.target.value)} className="w-[150px]" /></label>
            <label className={cn('text-xs', activeTab === 'overview' && periodState.preset !== 'custom' && 'hidden sm:block')}>Até · BRT<Input aria-label="Data final dos indicadores" type="date" value={draftTo} onChange={e => setDraftTo(e.target.value)} className="w-[150px]" /></label>
            <Button variant="outline" size="sm" className={cn(activeTab === 'overview' && periodState.preset !== 'custom' && 'hidden sm:inline-flex')} onClick={() => applyPeriod('custom')}>Aplicar período</Button>
            <Button variant="outline" size="sm" onClick={() => { void queryClient.invalidateQueries({ predicate: q => adminAnalyticsKeys.includes(String(q.queryKey[0])) && q.queryKey[0] !== 'forecast-source' && q.queryKey[0] !== 'recovery-conversion', refetchType: 'none' }); fetchMetrics(dateFrom, dateTo, true); setRefreshKey(key => key + 1); }} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />{loading ? `Atualizando${elapsedSec > 2 ? ` ${elapsedSec}s` : '...'}` : 'Atualizar'}
            </Button>
            {periodError && <p role="alert" className="text-xs text-destructive">{periodError}</p>}
            {metrics?._snapshot_computed_at && (
              <span
                className="text-[11px] text-muted-foreground"
                title={`Snapshot recalculado a cada 5 min • ${new Date(metrics._snapshot_computed_at as string).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`}
              >
                atualizado há {(() => {
                  const s = Math.floor((Date.now() - new Date(metrics._snapshot_computed_at as string).getTime()) / 1000);
                  if (s < 60) return `${s}s`;
                  const m = Math.floor(s / 60);
                  if (m < 60) return `${m} min`;
                  return `${Math.floor(m / 60)}h`;
                })()}
              </span>
            )}
          </div>
        </div>

        <p className="text-xs text-muted-foreground">{periodLabel} · meses completos incluem previsão; realizados são contabilizados até hoje. Blocos atuais, históricos ou fixos indicam a exceção no título.</p>
        </AdminPeriodBar>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="flex h-auto w-full justify-start flex-wrap gap-1">
            <TabsTrigger value="overview">Visão geral</TabsTrigger>
            <TabsTrigger value="revenue">Receita e base</TabsTrigger>
            <TabsTrigger value="engagement">Uso e custos</TabsTrigger>
            <TabsTrigger value="trial">Conversão e recuperação</TabsTrigger>
            <TabsTrigger value="pix">PIX e disputas</TabsTrigger>
            <TabsTrigger value="cancellations">Cancelamentos e retenção</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-3">{isAdmin && <BusinessDashboard dateRange={dateRange} refreshKey={refreshKey} payingSubscribers={metrics?.revenueReconciliation?.recurring.customers} payingSubscribersLoading={loading && !metrics} payingSubscribersPartial={metrics?.revenueReconciliation ? !metrics.revenueReconciliation.complete : false} payingSnapshotAt={metrics?._snapshot_computed_at} payingMetricsVersion={metrics?._metricsVersion} />}</TabsContent>

          <TabsContent value="revenue" className="mt-3">
            <RevenueBaseTab metrics={metrics} loading={loading} dateRange={dateRange} refreshKey={refreshKey}>
              {metrics && <AdminDetails title="Critérios, base atual e projeções">
                {/* Hero MRR Card */}
                {!metrics.revenueReconciliation ? <div className="border-l-2 border-primary pl-4 py-3 text-sm text-muted-foreground">Receita mensal em atualização. A conciliação completa ainda não está disponível; o valor anterior não será apresentado como confirmado.</div> : <Card className="shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Potencial mensal da base de assinaturas vigentes · agora
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-4xl font-bold text-foreground">R$ {metrics.revenueReconciliation.contracted.brl.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                    <div className="text-[11px] text-muted-foreground mt-1">
                      {metrics.revenueReconciliation.contracted.contracts} contratos vigentes · {metrics.revenueReconciliation.contracted.customers} clientes vinculados
                      {' '}({metrics.revenueReconciliation.contracted.providers.stripe.contracts} no cartão + {metrics.revenueReconciliation.contracted.providers.asaas.contracts} no Asaas + {metrics.revenueReconciliation.contracted.providers.woovi.contracts} na Woovi + {metrics.revenueReconciliation.contracted.providers.inter.contracts} no Inter)
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-3 text-xs">
                      <div>
                        <span className="text-muted-foreground">Recorrência adimplente: </span>
                        <div className="font-semibold text-foreground">R$ {metrics.revenueReconciliation.recurring.brl.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                        <div className="text-[10px] text-muted-foreground">{metrics.revenueReconciliation.recurring.customers} clientes com mensalidade paga e cobertura vigente</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Em experimentação: </span>
                        <div className="font-semibold text-foreground">{metrics.revenueReconciliation?.trial.contracts ?? 0} clientes</div>
                        <div className="text-[10px] text-muted-foreground">R$ {(metrics.revenueReconciliation?.trial.brl ?? 0).toFixed(2)} mensais potenciais · incluídos no potencial</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Cobranças em risco: </span>
                        <div className="font-semibold text-foreground">R$ {(metrics.revenueReconciliation?.risk.brl ?? metrics.mrrAtRiskBRL).toFixed(2)}</div>
                        <div className="text-[10px] text-muted-foreground">{metrics.revenueReconciliation?.risk.contracts ?? 0} contratos · incluídos no potencial, não na recorrência adimplente</div>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-3">
                      Valores dos contratos vigentes normalizados por mês, incluindo experimentação e risco; não representam dinheiro recebido nem receita garantida. Cartão: R$ {metrics.revenueReconciliation.contracted.providers.stripe.brl.toFixed(2)} · Woovi: R$ {metrics.revenueReconciliation.contracted.providers.woovi.brl.toFixed(2)} · Inter: R$ {metrics.revenueReconciliation.contracted.providers.inter.brl.toFixed(2)}.
                    </p>
                    {metrics.revenueReconciliation && <div className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground space-y-1">
                      <p>{metrics.revenueReconciliation.activeProfiles} clientes ativos no App: {metrics.revenueReconciliation.activeBreakdown.recurring} recorrentes · {metrics.revenueReconciliation.activeBreakdown.trial} em experimentação · {metrics.revenueReconciliation.activeBreakdown.risk} em risco · {metrics.revenueReconciliation.activeBreakdown.unverified} a conferir · {metrics.revenueReconciliation.activeBreakdown.unlinked} sem contrato vigente conciliado.</p>
                      <p>{metrics.revenueReconciliation.unverified.contracts} contratos a conferir: R$ {metrics.revenueReconciliation.unverified.brl.toFixed(2)}/mês; incluídos no potencial quando têm valor e não são duplicados, nunca como pagamento confirmado.</p>
                      {!!metrics.revenueReconciliation.contracted.unlinkedContracts && <p>{metrics.revenueReconciliation.contracted.unlinkedContracts} contrato vigente sem perfil identificado; não contado como cliente vinculado.</p>}
                      {!metrics.revenueReconciliation.complete && <p className="text-destructive">Total parcial: aguardando atualização completa das assinaturas do cartão.</p>}
                      {metrics.revenueReconciliation.providerUpdatedAt && <p>Última conferência do cartão: {new Date(metrics.revenueReconciliation.providerUpdatedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p>}
                    </div>}
                  </CardContent>
                </Card>}

                {/* 🚀 Fase 2: Mini-cards de derivadas (ARR / ARPU / MRR Growth / Margem) */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {/* ARR */}
                  <Card>
                    <CardHeader className="p-3 pb-1">
                      <CardTitle className="text-xs font-medium text-muted-foreground">📅 ARR · projeção da base atual</CardTitle>
                    </CardHeader>
                    <CardContent className="p-3 pt-0">
                      <div className="text-xl font-bold text-foreground">
                        R$ {(metrics.arrBRL ?? metrics.mrrTotalBRL * 12).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
                      </div>
                      <p className="text-[11px] text-muted-foreground">recorrência adimplente × 12; sem semana e risco</p>
                    </CardContent>
                  </Card>



                  {/* ARPU */}
                  <Card>
                    <CardHeader className="p-3 pb-1">
                      <CardTitle className="text-xs font-medium text-muted-foreground">👤 ARPU · base atual</CardTitle>
                    </CardHeader>
                    <CardContent className="p-3 pt-0">
                      <div className="text-xl font-bold text-foreground">
                        R$ {(metrics.arpuBRL ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </div>
                      <p className="text-[11px] text-muted-foreground">recorrência adimplente / clientes adimplentes</p>
                    </CardContent>
                  </Card>

                </div>

              </AdminDetails>}
            </RevenueBaseTab>
          </TabsContent>

          <TabsContent value="engagement" className="mt-3">
            <UsageCostsTab metrics={metrics} loading={loading} periodLabel={periodLabel}
              conversation={metrics && <>
                      <div className="text-xl font-bold text-foreground">{(metrics.conversationResponseP50Seconds ?? 0).toFixed(1)}s</div>
                      <p className="text-[11px] text-muted-foreground">mediana · p95 {(metrics.conversationResponseP95Seconds ?? 0).toFixed(1)}s</p>
                      <p className="text-[11px] text-muted-foreground">
                        até 3s {metrics.conversationWithin3Seconds ?? 0}% · 5s {metrics.conversationWithin5Seconds ?? 0}% · 10s {metrics.conversationWithin10Seconds ?? 0}% · 30s {metrics.conversationWithin30Seconds ?? 0}%
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {metrics.conversationFailed ?? 0} falhas em {metrics.conversationTurns ?? 0} turnos · {(metrics.conversationCorrectionsPer100 ?? 0).toFixed(2)} turnos corrigidos/100 concluídos
                      </p>
                      <p className="text-[10px] text-muted-foreground">base: {metrics.conversationCompleted ?? 0} turnos concluídos</p>
                    </>}
              closure={metrics && <>
                      {(() => {
                        const total = metrics.closureTotal ?? 0;
                        const dPct = metrics.closureDialogadaPct ?? 0;
                        const uPct = metrics.closureUnilateralPct ?? 0;
                        const nPct = metrics.closureNoShowPct ?? 0;
                        const color = 'text-foreground';
                        return (
                          <>
                            <div className={`text-xl font-bold ${color}`}>{dPct.toFixed(1)}%</div>
                            <p className="text-[11px] text-muted-foreground">dialogadas · {total} sessões (período)</p>
                            <p className="text-[10px] text-muted-foreground mt-1">
                              unilateral {uPct.toFixed(1)}% · no-show {nPct.toFixed(1)}%
                            </p>
                          </>
                        );
                      })()}
                    </>}
            >
              {metrics && <AdminDetails title="Volume, jornadas e critérios de uso">
                <MetricCards cards={engagementCards} />
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                      <CardTitle className="text-xs font-medium text-muted-foreground">Jornadas</CardTitle>
                      <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                    </CardHeader>
                    <CardContent className="space-y-1 p-3 pt-0">
                      <div className="text-xl font-bold text-foreground">{metrics.journeyOpened ?? 0}</div>
                      <p className="text-[11px] text-muted-foreground">episódios abertos · {metrics.journeyReleased ?? 0} liberados</p>
                      <p className="text-[11px] text-muted-foreground">{metrics.journeyCompleted ?? 0} concluídos · {metrics.journeyReflections ?? 0} reflexões</p>
                      <p className="text-[10px] text-muted-foreground">{metrics.journeyDiscussion ?? 0} levaram o tema à conversa</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                      <CardTitle className="text-xs font-medium text-muted-foreground">🎯 Início de conversa em até 3 dias · coorte histórica da base atual</CardTitle>
                      <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </CardHeader>
                    <CardContent className="p-3 pt-0">
                      <div className="text-xl font-bold text-foreground">
                        {metrics.activationRate}%
                      </div>
                      <p className="text-[11px] text-muted-foreground">{metrics.activatedUsersCount}/{metrics.payingUsersCount} perfis ativos/trial com início de experimentação falaram em ≤3d</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                      <CardTitle className="text-xs font-medium text-muted-foreground">🔇 Sem conversa · coorte histórica da base atual</CardTitle>
                      <AlertCircle className="h-3.5 w-3.5 text-muted-foreground" />
                    </CardHeader>
                    <CardContent className="p-3 pt-0">
                      <div className="text-xl font-bold text-foreground">
                        {metrics.silentPayersCount}
                      </div>
                      <p className="text-[11px] text-muted-foreground">perfis ativos/trial com início de experimentação; sem mensagem</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                      <CardTitle className="text-xs font-medium text-muted-foreground">🛡️ Correções / usuário · período + evolução fixa de 8 semanas</CardTitle>
                      <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                    </CardHeader>
                    <CardContent className="p-3 pt-0">
                      {(() => {
                        const perUser = metrics.correctionsPerUserInPeriod ?? 0;
                        const total = metrics.correctionsTotalInPeriod ?? 0;
                        const users = metrics.correctionsUsersInPeriod ?? 0;
                        const weekly = metrics.correctionsWeekly ?? [];
                        const color = 'text-foreground';
                        const values = weekly.map(w => w.per_user);
                        const max = Math.max(1, ...values);
                        const w = 100;
                        const h = 24;
                        const pts = values.length > 1
                          ? values.map((v, i) => `${(i / (values.length - 1)) * w},${h - (v / max) * h}`).join(' ')
                          : '';
                        return (
                          <>
                            <div className={`text-xl font-bold ${color}`}>{perUser.toFixed(2)}</div>
                            <p className="text-[11px] text-muted-foreground">{total} correções · {users} usuários (período)</p>
                            <p className="text-[10px] text-muted-foreground">
                              hipótese {metrics.correctionsByType?.rejeicao_hipotese ?? 0} · exclusão {metrics.correctionsByType?.exclusao ?? 0} · fato {metrics.correctionsByType?.fato_pessoal ?? 0} · contexto {metrics.correctionsByType?.contexto ?? 0} · preferência {metrics.correctionsByType?.preferencia ?? 0}
                            </p>
                            {values.length > 1 && (
                              <svg viewBox={`0 0 ${w} ${h}`} className="mt-1 w-full h-6" preserveAspectRatio="none">
                                <polyline
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                  className={color}
                                  points={pts}
                                />
                              </svg>
                            )}
                            <p className="text-[10px] text-muted-foreground">últimas {values.length}sem · pico {Math.max(...values, 0).toFixed(1)}</p>
                          </>
                        );
                      })()}
                    </CardContent>
                  </Card>
                </div>
              </AdminDetails>}
            </UsageCostsTab>
          </TabsContent>

          <TabsContent value="trial" className="mt-3 space-y-4">
            <ConversionTab metrics={metrics} dateRange={dateRange} refreshKey={refreshKey} recoveryError={recoveryError}>
            {isAdmin && <BillingRetentionConversion dateRange={dateRange} refreshKey={refreshKey} />}
            {recoveryError && <p role="alert" className="text-sm text-destructive">Não foi possível conferir a recuperação histórica. Os contadores podem estar desatualizados.</p>}

            <PaymentDunningPanel dateRange={dateRange} />


            <AdminDetails title="Diagnósticos de instrumentação e recuperação histórica" onOpenChange={setInstrumentationOpen}>
            {metrics && <Card>
                    <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                      <CardTitle className="text-xs font-medium text-muted-foreground">📡 Match Meta (Purchase) · período</CardTitle>
                      <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                    </CardHeader>
                    <CardContent className="p-3 pt-0">
                      {(() => {
                        const total = capiCoverage?.total ?? 0;
                        const pctFbc = total ? (capiCoverage!.fbc / total) * 100 : 0;
                        const pctFbp = total ? (capiCoverage!.fbp / total) * 100 : 0;
                        const color = 'text-foreground';
                        return (
                          <>
                            <div className={`text-xl font-bold ${color}`}>{capiCoverage ? `${pctFbc.toFixed(0)}%` : 'Indisponível'}</div>
                            <p className="text-[11px] text-muted-foreground">fbc em {capiCoverage?.fbc ?? 0}/{total} compras no período</p>
                            <p className="text-[10px] text-muted-foreground">fbp: {pctFbp.toFixed(0)}%</p>
                          </>
                        );
                      })()}
                    </CardContent>
                  </Card>}

            <CheckoutFunnelPanel dateRange={dateRange} />

            <LandingEngagementPanel dateRange={dateRange} />

            <Card className="border-primary/20 bg-primary/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <MessageCircle className="h-4 w-4" />
                  Recuperação por WhatsApp · todo o histórico
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Checkout abandonado — 2 estágios automáticos (15min e 24h)
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                  <div>
                    <div className="text-xl font-bold text-foreground">{whatsappStats.stage1}</div>
                    <p className="text-[11px] text-muted-foreground">processados 15min</p>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-foreground">{whatsappStats.stage2}</div>
                    <p className="text-[11px] text-muted-foreground">processados 24h</p>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-foreground">{whatsappStats.unique}</div>
                    <p className="text-[11px] text-muted-foreground">usuários únicos</p>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-foreground">{whatsappStats.converted}</div>
                    <p className="text-[11px] text-muted-foreground">converteram</p>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-foreground">{whatsappStats.skipped}</div>
                    <p className="text-[11px] text-muted-foreground">pulados (trava)</p>
                  </div>
                  <div>
                    <div className={`text-xl font-bold ${whatsappStats.errors > 0 ? 'text-destructive' : 'text-foreground'}`}>{whatsappStats.errors}</div>
                    <p className="text-[11px] text-muted-foreground">erros de entrega</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {loading && !metrics ? <SkeletonCards /> : (
              <>

                {/* 3. Funil de Checkout */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <ShoppingCart className="h-4 w-4" />
                      Funil de Checkout (período)
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {periodLabel} — All-time: {metrics?.checkoutCreatedTotalAllTime ?? metrics?.checkoutCreatedAllTime ?? 0} criados, {metrics?.checkoutCompletedTotalAllTime ?? metrics?.checkoutCompletedAllTime ?? 0} finalizados (cartão + PIX)
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {metrics && (
                      (() => {
                        const created = metrics.checkoutCreatedTotalInPeriod ?? metrics.checkoutCreatedInPeriod;
                        const completed = metrics.checkoutCompletedTotalInPeriod ?? metrics.checkoutCompletedInPeriod;
                        const dropoff = Math.max(0, created - completed);
                        const rate = created > 0 ? Math.round((completed / created) * 1000) / 10 : 0;
                        return (
                          <>
                            <FunnelStep label="Clicaram para Pagar (sessão criada)" value={created} total={created} color="bg-blue-500" />
                            <FunnelStep label="Finalizaram Pagamento" value={completed} total={created} color="bg-green-500" />
                            <div className="flex justify-between text-sm pt-2 border-t border-border">
                              <span className="text-muted-foreground">Desistiram no pagamento</span>
                              <span className="font-semibold text-destructive">{dropoff} <span className="text-muted-foreground font-normal">({created > 0 ? Math.round((dropoff / created) * 100) : 0}%)</span></span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Taxa de finalização</span>
                              <span className="font-semibold text-foreground">{rate}%</span>
                            </div>
                          </>
                        );
                      })()
                    )}
                  </CardContent>
                </Card>

                {/* 4. Funil de Conversão */}
                {/* 3b. PIX Automático (Bacen) — saúde do consentimento recorrente */}

                {/* 6. Recuperação de Checkout (colapsável) */}
                {hasRecoveryActivity && (
                  <Collapsible open={recoveryOpen} onOpenChange={setRecoveryOpen}>
                    <Card>
                      <CollapsibleTrigger asChild>
                        <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-base font-semibold flex items-center gap-2">
                              <RotateCcw className="h-4 w-4" />
                              Recuperação de Checkout Abandonado · todo o histórico
                            </CardTitle>
                            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${recoveryOpen ? 'rotate-180' : ''}`} />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            <Mail className="inline h-3 w-3 mr-1" />
                            <strong>E-mail:</strong> {recoveryStats.emailsSent} e-mails enviados · {recoveryStats.emailPeople} pessoas · {recoveryStats.emailSkipped} pulados · {recoveryStats.emailFailed} falhas
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            <MessageCircle className="inline h-3 w-3 mr-1 text-emerald-600" />
                            <strong>WhatsApp:</strong> {whatsappStats.stage1} enviados em 15min · {whatsappStats.stage2} enviados em 24h · {whatsappStats.unique} pessoas · {whatsappStats.skipped} pulados · {whatsappStats.errors} erros de entrega
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            <strong>Resultado ({recoveryTotal} pessoas na recuperação):</strong> {resultStats.recovered} recuperadas ({resultStats.byWhatsapp} WhatsApp / {resultStats.byEmail} e-mail) · {resultStats.organic} voltaram sozinhas · {resultStats.notReturned} não voltaram
                          </p>
                          <p className="text-[11px] text-muted-foreground/80 mt-1">
                            Recuperada = pagou depois de um contato que saiu. Voltou sozinha = pagou antes de qualquer contato. Pulado = trava de segurança (cliente ativo, já pagou, cap de telefone), não falha de envio. Cadências: e-mail = 3 estágios (1h / 25h / 97h) · WhatsApp = 2 estágios (15min / 24h). Só entram aqui pessoas que realmente receberam ou tiveram contato tentado.
                          </p>
                        </CardHeader>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <CardContent>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Nome</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>Telefone</TableHead>
                                <TableHead>Plano</TableHead>
                                <TableHead>Abandono</TableHead>
                                <TableHead>Envio e-mail</TableHead>
                                <TableHead>Recup. WhatsApp</TableHead>
                                <TableHead>Resultado</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {(showAllRecovery ? recoverySessions.slice(0, 100) : recoverySessions.slice(0, 5)).map((s) => {
                                const planNames: Record<string, string> = { essencial: 'Essencial', direcao: 'Direção', transformacao: 'Transformação' };
                                const maskedEmail = s.email ? `${s.email.substring(0, 3)}***@${s.email.split('@')[1] || ''}` : '—';
                                // Enviado ≠ pulado: só é verde quando o e-mail saiu de verdade.
                                const sendBadge = s.email_sent_stage
                                  ? <Badge className="bg-emerald-600 text-white text-[10px]"><CheckCircle2 className="h-3 w-3 mr-1" />{s.email_sent_stage}/3 enviados</Badge>
                                  : s.email_failed_stage
                                  ? <Badge variant="destructive" className="text-[10px]" title={s.recovery_last_error || undefined}><AlertCircle className="h-3 w-3 mr-1" />Falhou no {s.email_failed_stage}º</Badge>
                                  : s.email_skip_reason
                                  ? <Badge variant="outline" className="text-[10px]" title={s.email_skip_reason}>{skipLabel(s.email_skip_reason)}</Badge>
                                  : <span className="text-xs text-muted-foreground">—</span>;
                                const show15min = !!s.wa_sent_15min_at;
                                const show24h = !!s.wa_sent_24h_at;
                                const waSkipped = !!s.wa_skip_reason;
                                const waError = !!s.wa_error;

                                return (
                                  <TableRow key={s.id}>
                                    <TableCell className="font-medium">{s.name || '—'}</TableCell>
                                    <TableCell className="text-xs">{maskedEmail}</TableCell>
                                    <TableCell className="text-xs">
                                      {s.phone ? (
                                        <a
                                          href={`https://wa.me/${s.phone.replace(/\D/g, '')}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-primary hover:underline"
                                          title="Abrir conversa no WhatsApp"
                                        >
                                          {s.phone}
                                        </a>
                                      ) : '—'}
                                    </TableCell>
                                    <TableCell>{planNames[s.plan || ''] || s.plan || '—'}</TableCell>
                                    <TableCell className="text-xs">{formatAdminDate(s.created_at)}</TableCell>
                                    <TableCell>{sendBadge}</TableCell>
                                    <TableCell>
                                      <div className="flex flex-col gap-1">
                                        {show15min && (
                                          <Badge className="bg-emerald-600 text-white text-[10px] w-fit">15min ✓</Badge>
                                        )}
                                        {show24h && (
                                          <Badge className="bg-emerald-600 text-white text-[10px] w-fit">24h ✓</Badge>
                                        )}
                                        {waSkipped && (
                                          <Badge variant="secondary" className="text-[10px] w-fit" title={s.wa_skip_reason || undefined}>
                                            {skipLabel(s.wa_skip_reason)}
                                          </Badge>
                                        )}
                                        {waError && (
                                          <Badge variant="destructive" className="text-[10px] w-fit" title={s.wa_error || undefined}>
                                            <AlertCircle className="h-3 w-3 mr-1" />Erro
                                          </Badge>
                                        )}
                                        {!show15min && !show24h && !waSkipped && !waError && (
                                          <span className="text-xs text-muted-foreground">—</span>
                                        )}
                                      </div>
                                    </TableCell>
                                    <TableCell>
                                      {!s.converted ? (
                                        <Badge variant="secondary"><AlertCircle className="h-3 w-3 mr-1" />Não voltou</Badge>
                                      ) : s.attributed_to === 'organic' ? (
                                        <Badge variant="outline" className="text-[10px]" title="Pagou antes de qualquer contato de recuperação sair">
                                          Voltou sozinha
                                        </Badge>
                                      ) : s.attributed_to === 'whatsapp' ? (
                                        <Badge className="bg-green-600 text-white text-[10px]" title={s.attribution_note || undefined}>
                                          <CheckCircle2 className="h-3 w-3 mr-1" />
                                          Recuperada · WhatsApp {s.attributed_stage === 15 ? '15min' : '24h'}
                                        </Badge>
                                      ) : (
                                        <Badge className="bg-green-600 text-white text-[10px]" title={s.attribution_note || undefined}>
                                          <CheckCircle2 className="h-3 w-3 mr-1" />
                                          Recuperada · E-mail {s.attributed_stage}/3
                                        </Badge>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                          {recoveryTotal > 5 && (
                            <Button variant="ghost" size="sm" className="w-full mt-2 text-xs" onClick={() => setShowAllRecovery(!showAllRecovery)}>
                              {showAllRecovery ? 'Mostrar menos' : `Ver mais (${recoveryTotal} no total — mostra até 100)`}
                            </Button>
                          )}
                        </CardContent>
                      </CollapsibleContent>
                    </Card>
                  </Collapsible>
                )}

              </>
            )}
                      </AdminDetails>
            </ConversionTab>
          </TabsContent>

          <TabsContent value="pix" className="mt-3 space-y-4">
            <PixAutomaticoDiaPanel />
            {loading && !metrics ? <SkeletonCards /> : <>{metrics?.pixAuto && (metrics.pixAuto.createdInPeriod > 0 || metrics.pixAuto.activeTotal > 0) && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base font-semibold flex items-center gap-2">
                        <ShoppingCart className="h-4 w-4" />
                        PIX Automático · Asaas · período e posição atual
                      </CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {periodLabel} — a etapa crítica é a autorização da cobrança automática no app do banco.
                      </p>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <FunnelStep
                        label="Autorizações criadas (QR gerado)"
                        value={metrics.pixAuto.createdInPeriod}
                        total={metrics.pixAuto.createdInPeriod}
                        color="bg-blue-500"
                      />
                      <FunnelStep
                        label="Autorizadas no banco (recorrência ativa)"
                        value={metrics.pixAuto.activatedInPeriod}
                        total={metrics.pixAuto.createdInPeriod}
                        color="bg-green-500"
                      />
                      <div className="flex justify-between text-sm pt-2 border-t border-border">
                        <span className="text-muted-foreground">Perdidas sem autorização</span>
                        <span className="font-semibold text-destructive">{metrics.pixAuto.lostInPeriod}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Taxa de autorização</span>
                        <span className="font-semibold text-foreground">{metrics.pixAuto.authorizationRate}%</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Ativas hoje / aguardando</span>
                        <span className="font-semibold text-foreground">
                          {metrics.pixAuto.activeTotal} / {metrics.pixAuto.pendingNow}
                        </span>
                      </div>
                      {metrics.pixAuto.autodebitFailures.length > 0 && (
                        <div className="pt-3 border-t border-border space-y-2">
                          <p className="text-xs font-semibold text-destructive">
                            Débito automático não disparou ({metrics.pixAuto.autodebitFailures.length})
                          </p>
                          {metrics.pixAuto.autodebitFailures.slice(0, 8).map((f, i) => (
                            <div key={i} className="flex justify-between text-xs">
                              <span className="text-muted-foreground truncate mr-2">{f.email || '—'}</span>
                              <span className="text-foreground whitespace-nowrap">
                                {f.plan || '—'}{f.hasSubscription ? '' : ' · sem assinatura'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}</>}
            <DisputasPixPanel />
          </TabsContent>

          <TabsContent value="cancellations" className="mt-3 space-y-4">
            <CancellationsTab dateRange={dateRange} refreshKey={refreshKey}>
            {metrics && <>
                  <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                          🔍 Diagnóstico de Churn Precoce (D8-D30) · últimos 60 dias fixos
                        </CardTitle>
                        <p className="text-xs text-muted-foreground mt-1">
                          Dos usuários que cancelaram entre o 8º e 30º dia, <strong>quantos efetivamente experimentaram</strong> as features de retenção que já existem? Resposta dita se o problema é <em>timing/exposição</em> ou <em>fit do produto</em>.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => fetchChurnDiagnosis(churnWindowDays, true)}
                          disabled={churnDiagLoading}
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${churnDiagLoading ? 'animate-spin' : ''}`} />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {churnDiagLoading && !churnDiag && (
                      <div className="text-sm text-muted-foreground">Carregando diagnóstico…</div>
                    )}
                    {churnDiag && churnDiag.totalCanceled8_30d === 0 && (
                      <div className="text-sm text-muted-foreground p-3 bg-muted/30 rounded-md space-y-1">
                        <p>Sem cancelamentos analisáveis no intervalo D7-D30 nos últimos {churnDiag.windowDays} dias.</p>
                        <p className="text-[11px]">Eventos brutos: {churnDiag.totalCancelEventsRaw ?? churnDiag.totalCanceledInWindow} · Profiles deletados: {churnDiag.excludedDeletedProfile ?? 0} · Fora do range: {churnDiag.excludedOutOfRange ?? 0}</p>
                      </div>
                    )}
                    {churnDiag && churnDiag.totalCanceled8_30d > 0 && (
                      <>
                        {/* Veredicto */}
                        {(() => {
                          const v = churnDiag.verdict;
                          const cfg = v === 'exposure_problem'
                            ? { color: 'border-destructive/40 bg-destructive/10 text-destructive', label: '🚨 Problema é TIMING / EXPOSIÇÃO', text: 'A maioria cancelou sem ter testado as features de retenção. Antes de adicionar coisas novas, antecipe a entrega das que já existem para o D2-D14.' }
                            : v === 'fit_problem'
                              ? { color: 'border-border bg-card text-foreground', label: '✅ Problema é FIT', text: 'A maioria experimentou várias features e ainda assim cancelou. Repensar oferta, pricing ou proposta de valor — adicionar features não vai resolver.' }
                              : v === 'mixed'
                                ? { color: 'border-border bg-card text-foreground', label: '⚠️ MISTO', text: 'Há tanto problema de exposição quanto de fit. Ataque duplo: antecipar entregas E revisar oferta.' }
                                : { color: 'border-muted bg-muted/30 text-muted-foreground', label: 'ℹ️ Dados insuficientes', text: 'Poucos cancelamentos para conclusão estatística. Aguarde mais coorte.' };
                          return (
                            <div className={`border rounded-md p-3 ${cfg.color}`}>
                              <div className="text-sm font-semibold mb-1">{cfg.label}</div>
                              <div className="text-xs">{cfg.text}</div>
                            </div>
                          );
                        })()}

                        {/* 3 buckets de segmento */}
                        <div className="grid grid-cols-3 gap-3">
                          {([
                            { key: 'naoExperimentou', label: 'Não experimentou', hint: '0-1 features tocadas', color: 'border-destructive/40 bg-destructive/10 text-destructive' },
                            { key: 'experimentouParcial', label: 'Experimentou parcial', hint: '2-3 features', color: 'border-border bg-card text-foreground' },
                            { key: 'experimentouMuito', label: 'Experimentou muito', hint: '4+ features', color: 'border-border bg-card text-foreground' },
                          ] as const).map(({ key, label, hint, color }) => {
                            const b = churnDiag.bySegment[key];
                            return (
                              <div key={key} className={`border rounded-lg p-3 ${color}`}>
                                <div className="text-[11px] font-medium text-muted-foreground mb-1">{label}</div>
                                <div className="text-2xl font-bold leading-tight">{b.pct.toFixed(1)}%</div>
                                <div className="text-[11px] text-muted-foreground mt-1">{b.count} usuários</div>
                                <div className="text-[10px] text-muted-foreground/80 mt-1.5 italic">{hint}</div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Exposição por feature */}
                        <div>
                          <div className="text-xs font-medium text-foreground mb-2">% de cancelados D8-30 que tocaram cada feature antes de churnar</div>
                          <div className="space-y-1.5">
                            {(() => {
                              const labels: Record<string, string> = {
                                completedSession: 'Sessão 45min completa',
                                startedJourney: 'Iniciou jornada',
                                receivedOracleInsight: 'Insight do Oráculo',
                                receivedTrialInsight: 'Insight inicial (trial)',
                                receivedCapsule: 'Cápsula do tempo',
                                receivedMonthlyLetter: 'Carta mensal',
                                createdCommitment: 'Criou compromisso',
                                hasThemes: 'Temas detectados',
                              };
                              return Object.entries(churnDiag.byFeatureExposure)
                                .sort((a, b) => b[1].pct - a[1].pct)
                                .map(([key, v]) => (
                                  <div key={key} className="flex items-center gap-2">
                                    <div className="text-xs text-muted-foreground w-28 sm:w-44 shrink-0">{labels[key] || key}</div>
                                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                                      <div className="h-full bg-primary" style={{ width: `${Math.min(100, v.pct)}%` }} />
                                    </div>
                                    <div className="text-[11px] text-muted-foreground w-20 text-right tabular-nums">
                                      {v.count} <span className="text-muted-foreground/70">({v.pct.toFixed(1)}%)</span>
                                    </div>
                                  </div>
                                ));
                            })()}
                          </div>
                        </div>

                        {/* Volume de engajamento */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div className="border rounded-md p-3">
                            <div className="text-[11px] text-muted-foreground">Msgs até churn (média)</div>
                            <div className="text-lg font-bold">{churnDiag.engagementVolume.avgMessagesUntilChurn}</div>
                          </div>
                          <div className="border rounded-md p-3">
                            <div className="text-[11px] text-muted-foreground">Msgs até churn (mediana)</div>
                            <div className="text-lg font-bold">{churnDiag.engagementVolume.medianMessagesUntilChurn}</div>
                          </div>
                          <div className="border rounded-md p-3">
                            <div className="text-[11px] text-muted-foreground">Dias ativos (média)</div>
                            <div className="text-lg font-bold">{churnDiag.engagementVolume.avgActiveDaysUntilChurn}</div>
                          </div>
                          <div className="border rounded-md p-3">
                            <div className="text-[11px] text-muted-foreground">Silent churners</div>
                            <div className="text-lg font-bold">{churnDiag.engagementVolume.silentChurners}</div>
                            <div className="text-[10px] text-muted-foreground/80 italic">cancelaram com 0 msgs</div>
                          </div>
                        </div>

                        {/* Histograma D8-D30 */}
                        <div>
                          <div className="text-xs font-medium text-foreground mb-2">Em qual dia cancelaram (D8 → D30)</div>
                          {(() => {
                            const days = Array.from({ length: 23 }, (_, i) => i + 8);
                            const max = Math.max(1, ...days.map(d => churnDiag.cancelDayHistogram[String(d)] || 0));
                            return (
                              <div className="flex items-end gap-1 h-24">
                                {days.map(d => {
                                  const v = churnDiag.cancelDayHistogram[String(d)] || 0;
                                  const h = (v / max) * 100;
                                  return (
                                    <div key={d} className="flex-1 flex flex-col items-center gap-0.5" title={`D${d}: ${v} cancelamento(s)`}>
                                      <div className="w-full bg-primary/70 rounded-t" style={{ height: `${h}%`, minHeight: v > 0 ? 2 : 0 }} />
                                      <div className="text-[9px] text-muted-foreground">{d}</div>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </div>

                        {/* Top razões */}
                        {churnDiag.topReasons.length > 0 && (
                          <div>
                            <div className="text-xs font-medium text-foreground mb-2">Razões declaradas no cancelamento</div>
                            <div className="flex flex-wrap gap-1.5">
                              {churnDiag.topReasons.slice(0, 8).map(({ reason, count }) => (
                                <span key={reason} className="text-[10px] px-2 py-0.5 rounded-full bg-background border">
                                  <strong>{count}</strong> · {reason}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="text-[11px] text-muted-foreground space-y-1">
                          <p>📊 Base analisada: <strong>{churnDiag.totalCanceled8_30d}</strong> cancelamentos D7-30d (com profile íntegro) — de <strong>{churnDiag.totalCancelEventsRaw ?? churnDiag.totalCanceledInWindow}</strong> eventos brutos nos últimos {churnDiag.windowDays} dias.</p>
                          {(churnDiag.excludedDeletedProfile ?? 0) > 0 && (
                            <p>⚠️ {churnDiag.excludedDeletedProfile} excluídos: profile já deletado pelo cleanup de inativos (sem como medir lifetime ou exposição).</p>
                          )}
                          {(churnDiag.excludedOutOfRange ?? 0) > 0 && (
                            <p>↳ {churnDiag.excludedOutOfRange} fora da janela D7-D30 (cancelaram antes ou depois).</p>
                          )}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>

            </>}
            <AdminDetails title="Eventos, motivos e diagnóstico de cancelamento">
            {loading && !metrics ? <SkeletonCards /> : metrics && (
              <>
                <div className="grid grid-cols-3 gap-3">

                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                      <CardTitle className="text-xs font-medium text-muted-foreground">Pausados · ações no período</CardTitle>
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    </CardHeader>
                    <CardContent className="p-3 pt-0">
                      <div className="text-xl font-bold text-foreground">{metrics.pausedInPeriod}</div>
                      <p className="text-[11px] text-muted-foreground">{periodLabel}</p>
                    </CardContent>
                  </Card>

                </div>

<div className="space-y-2">
                  <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                    <Heart className="h-4 w-4" />
                    Retenção — Fluxo de Cancelamento ({periodLabel})
                  </h2>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Retidos · pessoas no período</CardTitle>
                        <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground" />
                      </CardHeader>
                      <CardContent className="p-3 pt-0">
                        <div className="text-xl font-bold text-foreground">{retentionStats.accepted}</div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">aceitaram e não cancelaram no período</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Save Rate · pessoas no período</CardTitle>
                        <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                      </CardHeader>
                      <CardContent className="p-3 pt-0">
                        <div className="text-xl font-bold text-foreground">
                          {retentionStats.accepted + retentionStats.canceled > 0
                            ? ((retentionStats.accepted / (retentionStats.accepted + retentionStats.canceled)) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
                            : 0}%
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{retentionStats.accepted} salvos / {retentionStats.accepted + retentionStats.canceled} chegaram ao fim</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Por Tier · eventos no período</CardTitle>
                        <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
                      </CardHeader>
                      <CardContent className="p-3 pt-0">
                        <div className="text-[11px] text-muted-foreground space-y-0.5">
                          <div>Pausa: <span className="font-semibold text-foreground">{retentionStats.byTier.pause || 0}</span></div>
                          <div>30% off: <span className="font-semibold text-foreground">{retentionStats.byTier.discount_30 || 0}</span></div>
                          <div>Lite: <span className="font-semibold text-foreground">{retentionStats.byTier.lite || 0}</span></div>
                          <div>Base: <span className="font-semibold text-foreground">{retentionStats.byTier.base || 0}</span></div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Por Gateway · eventos no período</CardTitle>
                        <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
                      </CardHeader>
                      <CardContent className="p-3 pt-0">
                        <div className="text-[11px] text-muted-foreground space-y-0.5">
                          <div>Stripe: <span className="font-semibold text-foreground">{retentionStats.byGateway.stripe || 0}</span></div>
                          <div>Asaas cartão: <span className="font-semibold text-foreground">{retentionStats.byGateway.asaas_card || 0}</span></div>
                          <div>Asaas PIX: <span className="font-semibold text-foreground">{retentionStats.byGateway.asaas_pix || 0}</span></div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
                        <CardTitle className="text-xs font-medium text-muted-foreground">Cancelaram no fluxo · pessoas no período</CardTitle>
                        <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                      </CardHeader>
                      <CardContent className="p-3 pt-0">
                        <div className="text-xl font-bold text-foreground">{retentionStats.canceled}</div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">cancelaram no período; cancelamento prevalece</p>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {/* Cancellation reasons */}
                {metrics.cancellationReasons && metrics.cancellationReasons.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base font-semibold">Motivos de cancelamento no App · ações no período</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {metrics.cancellationReasons.map((item) => {
                        const reasonNames: Record<string, string> = {
                          expensive: 'Está caro pra mim',
                          not_useful: 'Não achei útil',
                          prefer_human: 'Prefiro terapia humana',
                          no_time: 'Não tenho tempo',
                          other: 'Outro motivo',
                          unknown: 'Não informado',
                        };
                        const total = metrics.cancellationReasons.reduce((s, i) => s + i.count, 0);
                        const pct = total > 0 ? Math.round(item.count / total * 100) : 0;
                        return (
                          <div key={item.reason} className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{reasonNames[item.reason] || item.reason}</span>
                            <span className="font-semibold text-foreground">{item.count} <span className="text-muted-foreground font-normal">({pct}%)</span></span>
                          </div>
                        );
                      })}
                    </CardContent>
                  </Card>
                )}
              </>
            )}
                      </AdminDetails>
            </CancellationsTab>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
