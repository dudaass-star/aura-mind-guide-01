import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { format, formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Send, Loader2, AlertTriangle, Search } from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { recoveryPauseReason, recoveryReturnNeedsConfirmation, recoveryAwaitingReply, recoveryPeriodBounds } from '@/lib/admin-panel-rules';

interface Conversation {
  needs_human: boolean | null;
  auto_paused_reason: string | null;
  human_takeover_at: string | null;
  human_takeover_by: string | null;
  phone: string;
  name: string | null;
  last_inbound_at: string | null;
  last_outbound_at: string | null;
  last_message_preview: string | null;
  last_admin_read_at: string | null;
  checkout_session_id: string | null;
}

interface RecoveryMessage {
  id: string;
  phone: string;
  direction: 'in' | 'out';
  body: string | null;
  media_url: string | null;
  sent_by_admin: boolean;
  created_at: string;
  metadata: any;
}

interface CheckoutContext {
  id: string;
  plan: string | null;
  billing: string | null;
  status: string;
  name: string | null;
  email: string | null;
  created_at: string;
  completed_at: string | null;
}

function formatPhone(p: string) {
  if (!p) return '';
  if (p.length >= 12) {
    return `+${p.slice(0, 2)} (${p.slice(2, 4)}) ${p.slice(4, -4)}-${p.slice(-4)}`;
  }
  return `+${p}`;
}

interface Props {
  /** Altura do container (default: calc(100vh-220px)). Útil quando embedado em abas. */
  heightClass?: string;
}

export default function RecoveryInbox({ heightClass = 'h-[calc(100vh-180px)]' }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  type FilterKey = 'all' | 'needs_human' | 'human';
  const rawFilter = params.get('recoveryFilter');
  const filter: FilterKey = rawFilter === 'needs_human' || rawFilter === 'human' ? rawFilter : 'all';
  const search = params.get('recoverySearch') || '';
  const page = Math.max(0, Number(params.get('recoveryPage')) || 0);
  const rawPeriod = params.get('recoveryPeriod');
  const period = rawPeriod === '7' || rawPeriod === 'month' ? rawPeriod : '30';
  const updateParams = (values: Record<string, string>) => setParams(previous => {
    const next = new URLSearchParams(previous);
    Object.entries(values).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key));
    return next;
  });
  const [takingOver, setTakingOver] = useState(false);
  const [confirmReturn, setConfirmReturn] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);

  const [selectedPhone, setSelectedPhone] = useState<string | null>(null);
  const [messages, setMessages] = useState<RecoveryMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [checkout, setCheckout] = useState<CheckoutContext | null>(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  // Mapas auxiliares para enriquecer a lista
  const [stageByPhone, setStageByPhone] = useState<Record<string, number>>({});
  const [lastInboundByPhone, setLastInboundByPhone] = useState<Record<string, string>>({});
  const [loadingMedia, setLoadingMedia] = useState<string | null>(null);

  // Mídia do Twilio exige Basic Auth; buscamos pelo proxy autenticado e abrimos
  // como blob local para não cair na tela de login da API.
  const openMedia = async (url: string) => {
    setLoadingMedia(url);
    try {
      const { data, error } = await supabase.functions.invoke('recovery-media', {
        body: { url },
      });
      if (error) throw error;
      const blob = data instanceof Blob ? data : new Blob([data as BlobPart]);
      const objectUrl = URL.createObjectURL(blob);
      window.open(objectUrl, '_blank');
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (e) {
      toast({
        title: 'Não foi possível abrir a mídia',
        description: e instanceof Error ? e.message : String(e),
        variant: 'destructive',
      });
    } finally {
      setLoadingMedia(null);
    }
  };

  const endRef = useRef<HTMLDivElement>(null);

  const listQuery = useQuery({
    queryKey: ['recovery-inbox', filter, search, page],
    queryFn: async () => {
      let query = supabase.from('recovery_conversations').select('*', { count: 'exact' });
      if (filter === 'needs_human') query = query.eq('needs_human', true).is('human_takeover_at', null);
      if (filter === 'human') query = query.not('human_takeover_at', 'is', null);
      const safeSearch = search.replace(/[^\p{L}\p{N} +@._-]/gu, '').trim();
      if (safeSearch) query = query.or(`phone.ilike.%${safeSearch}%,name.ilike.%${safeSearch}%`);
      const { data, error, count } = await query
        .order(filter === 'needs_human' ? 'last_inbound_at' : 'updated_at', { ascending: false, nullsFirst: false })
        .order('phone', { ascending: true }).range(page * 50, page * 50 + 49);
      if (error) throw error;
      return { items: data as Conversation[], count: count || 0 };
    },
  });
  const conversations = listQuery.data?.items || [];
  const loadingList = listQuery.isPending;
  const countsQuery = useQuery({
    queryKey: ['recovery-inbox-counts'],
    queryFn: async () => {
      const results = await Promise.all([
        supabase.from('recovery_conversations').select('phone', { count: 'exact', head: true }),
        supabase.from('recovery_conversations').select('phone', { count: 'exact', head: true }).eq('needs_human', true).is('human_takeover_at', null),
        supabase.from('recovery_conversations').select('phone', { count: 'exact', head: true }).not('human_takeover_at', 'is', null),
      ]);
      for (const result of results) if (result.error) throw result.error;
      return { total: results[0].count || 0, needsHuman: results[1].count || 0, human: results[2].count || 0 };
    },
  });
  const counts = countsQuery.data;
  const bounds = recoveryPeriodBounds(period);
  const conversionQuery = useQuery({
    queryKey: ['recovery-conversion', bounds.from, bounds.to],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_recovery_conversion', { _date_from: bounds.from, _date_to: bounds.to });
      if (error) throw error;
      return data as unknown as { approached: number; replied: number; signed: number; human: number; human_signed: number; excluded_paying: number; historical_uncertain: number; reply_rate: number; sign_rate: number };
    },
  });
  const refreshRecovery = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['recovery-inbox'] }),
      queryClient.invalidateQueries({ queryKey: ['recovery-inbox-counts'] }),
      queryClient.invalidateQueries({ queryKey: ['recovery-conversion'] }),
      queryClient.invalidateQueries({ queryKey: ['recovery-selected'] }),
    ]);
  };

  // Carrega estágio de recuperação (por checkout_session) e última mensagem
  // inbound real (para sobrescrever o preview quando o lead respondeu).
  const enrichConversations = async (convs: Conversation[]) => {
    const checkoutIds = convs
      .map(c => c.checkout_session_id)
      .filter((x): x is string => !!x);
    const phonesWithInbound = convs
      .filter(c => c.last_inbound_at)
      .map(c => c.phone);

    const [stagesRes, inboundRes] = await Promise.all([
      checkoutIds.length
        ? supabase
            .from('checkout_sessions')
            .select('id, recovery_stage')
            .in('id', checkoutIds)
        : Promise.resolve({ data: [] as any[], error: null }),
      phonesWithInbound.length
        ? supabase
            .from('recovery_messages')
            .select('phone, body, created_at, direction')
            .in('phone', phonesWithInbound)
            .eq('direction', 'in')
            .order('created_at', { ascending: false })
            .limit(500)
        : Promise.resolve({ data: [] as any[], error: null }),
    ]);

    const stageMap: Record<string, number> = {};
    if (stagesRes.data) {
      const byId: Record<string, number> = {};
      for (const row of stagesRes.data as any[]) {
        byId[row.id] = row.recovery_stage ?? 0;
      }
      for (const c of convs) {
        if (c.checkout_session_id && byId[c.checkout_session_id] != null) {
          stageMap[c.phone] = byId[c.checkout_session_id];
        }
      }
    }
    setStageByPhone(stageMap);

    const inboundMap: Record<string, string> = {};
    if (inboundRes.data) {
      for (const row of inboundRes.data as any[]) {
        if (!inboundMap[row.phone] && row.body) {
          inboundMap[row.phone] = row.body;
        }
      }
    }
    setLastInboundByPhone(inboundMap);
  };

  useEffect(() => {
    if (listQuery.data) void enrichConversations(listQuery.data.items);
  }, [listQuery.data]);

  useEffect(() => {
    const ch = supabase.channel('recovery_conversations_admin')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recovery_conversations' }, () => {
        void refreshRecovery();
      }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [queryClient]);

  const fetchMessages = async (phone: string) => {
    setLoadingMessages(true);
    const { data, error } = await supabase
      .from('recovery_messages')
      .select('*')
      .eq('phone', phone)
      .order('created_at', { ascending: true })
      .limit(500);
    if (error) {
      console.error(error);
      toast({ title: 'Erro ao carregar mensagens', variant: 'destructive' });
    } else {
      setMessages((data || []) as RecoveryMessage[]);
    }
    setLoadingMessages(false);
  };

  const fetchCheckout = async (id: string | null) => {
    if (!id) { setCheckout(null); return; }
    const { data } = await supabase
      .from('checkout_sessions')
      .select('id, plan, billing, status, name, email, created_at, completed_at')
      .eq('id', id)
      .maybeSingle();
    setCheckout((data as CheckoutContext) || null);
  };

  useEffect(() => {
    if (!selectedPhone) return;
    fetchMessages(selectedPhone);
    const conv = conversations.find(c => c.phone === selectedPhone);
    fetchCheckout(conv?.checkout_session_id || null);

    const ch = supabase
      .channel(`recovery_messages_${selectedPhone}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'recovery_messages',
        filter: `phone=eq.${selectedPhone}`,
      }, (payload) => {
        setMessages(prev => {
          if (prev.some(m => m.id === (payload.new as any).id)) return prev;
          return [...prev, payload.new as RecoveryMessage];
        });
      })
      .subscribe();

    void supabase.from('recovery_conversations').update({
      last_admin_read_at: new Date().toISOString(),
    }).eq('phone', selectedPhone);

    return () => { supabase.removeChannel(ch); };
  }, [selectedPhone]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const filtered = conversations;
  const selectedQuery = useQuery({
    queryKey: ['recovery-selected', selectedPhone],
    enabled: Boolean(selectedPhone),
    queryFn: async () => {
      const { data, error } = await supabase.from('recovery_conversations').select('*').eq('phone', selectedPhone!).single();
      if (error) throw error;
      return data as Conversation;
    },
  });
  const selectedConv = selectedQuery.data || selectedConversation;

  const handleTakeover = async (release: boolean) => {
    if (!selectedPhone || !selectedConv) return;
    setTakingOver(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Sessão administrativa necessária');
      const values = release
        ? { human_takeover_at: null, human_takeover_by: null, needs_human: false, auto_paused_reason: null, auto_reply_count: 0 }
        : { human_takeover_at: new Date().toISOString(), human_takeover_by: session.user.id };
      let query = supabase.from('recovery_conversations').update(values).eq('phone', selectedPhone);
      if (!release) query = query.is('human_takeover_at', null);
      const { data, error } = await query.select('*');
      if (error) throw error;
      if (data?.[0]) setSelectedConversation(data[0] as Conversation);
      setConfirmReturn(false);
      await refreshRecovery();
      toast({ title: release ? 'Conversa devolvida à IA' : 'Conversa assumida', description: 'Nenhuma mensagem foi enviada.' });
    } catch (error) {
      toast({ title: 'Não foi possível atualizar a conversa', description: error instanceof Error ? error.message : String(error), variant: 'destructive' });
    } finally { setTakingOver(false); }
  };

  const windowOpen = useMemo(() => {
    if (!selectedConv?.last_inbound_at) return false;
    return Date.now() - new Date(selectedConv.last_inbound_at).getTime() < 24 * 60 * 60 * 1000;
  }, [selectedConv]);

  const handleSend = async () => {
    if (!reply.trim() || !selectedPhone) return;
    setSending(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { data, error } = await supabase.functions.invoke('whatsapp-recovery-admin-reply', {
        body: { phone: selectedPhone, text: reply.trim() },
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setReply('');
      toast({ title: 'Mensagem enviada' });
      await fetchMessages(selectedPhone);
      await refreshRecovery();
    } catch (err: any) {
      console.error(err);
      toast({
        title: 'Erro ao enviar',
        description: err?.message || 'Falha desconhecida',
        variant: 'destructive',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={`flex flex-col gap-4 ${heightClass}`}>
      <Card className="p-3 shrink-0" data-testid="recovery-conversion">
        <div className="flex flex-wrap justify-between gap-2 items-center">
          <span className="font-medium text-sm">Conversão da recuperação</span>
          <div className="flex gap-1">
            {([['7', '7 dias'], ['30', '30 dias'], ['month', 'Mês atual']] as const).map(([key, label]) => (
              <Button key={key} variant={period === key ? 'secondary' : 'ghost'} size="sm" onClick={() => updateParams({ recoveryPeriod: key })}>{label}</Button>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Primeiro contato de {new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(bounds.from))} a {new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.parse(bounds.to) - 1))} · BRT</p>
        {conversionQuery.isPending ? <Skeleton className="h-12 mt-2" /> : conversionQuery.error ? <p role="alert" className="text-sm mt-2">Não foi possível carregar a conversão.</p> : conversionQuery.data && (
          <>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm mt-3">
              <span>Abordados: <b>{conversionQuery.data.approached}</b></span>
              <span>Responderam: <b>{conversionQuery.data.replied}</b> ({conversionQuery.data.reply_rate.toLocaleString('pt-BR')}%)</span>
              <span>Assinaram: <b>{conversionQuery.data.signed}</b> ({conversionQuery.data.sign_rate.toLocaleString('pt-BR')}%)</span>
              <span>Tiveram humano: <b>{conversionQuery.data.human}</b></span>
              <span>Assinaram com humano: <b>{conversionQuery.data.human_signed}</b></span>
            </div>
            <p className="text-xs text-muted-foreground mt-2">{conversionQuery.data.excluded_paying} já pagantes excluídos. Respostas e compras acompanhadas até agora; participação humana não comprova causa da compra.</p>
            {conversionQuery.data.historical_uncertain > 0 && <p className="text-xs text-muted-foreground mt-1">{conversionQuery.data.historical_uncertain} casos sem comprovação histórica suficiente do modo suporte; não excluídos pelo status atual.</p>}
          </>
        )}
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 flex-1 min-h-0">
      {/* Lista */}
      <Card className="flex flex-col min-w-0 overflow-hidden">
        <div className="p-3 border-b">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por telefone/nome..."
              value={search}
              onChange={e => updateParams({ recoverySearch: e.target.value, recoveryPage: '' })}
              className="pl-8 h-9"
            />
          </div>
          <div className="flex flex-wrap gap-1 mt-2">
            {([
              { key: 'all', label: 'Todas', n: counts?.total },
              { key: 'needs_human', label: 'Precisa de humano', n: counts?.needsHuman },
              { key: 'human', label: 'Com humano', n: counts?.human },
            ] as { key: FilterKey; label: string; n: number | undefined }[]).map(opt => (
              <button
                key={opt.key}
                onClick={() => updateParams({ recoveryFilter: opt.key, recoveryPage: '' })}
                className={`text-[11px] px-2 py-1 rounded-full border transition-colors ${
                  filter === opt.key
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background hover:bg-muted border-border text-muted-foreground'
                }`}
              >
                {opt.label} <span className="opacity-70">({opt.n ?? '…'})</span>
              </button>
            ))}
          </div>
        </div>
        {(listQuery.error || countsQuery.error) && <p role="alert" className="p-3 text-sm">Não foi possível carregar a fila.</p>}
        <ScrollArea className="flex-1">
          {loadingList ? (
            <div className="p-4 space-y-3">
              {[1,2,3,4].map(i => <Skeleton key={i} className="h-14 w-full" />)}
            </div>
          ) : filtered.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground text-center">
              Nenhuma conversa neste filtro.
            </p>
          ) : filtered.map(conv => {
            const unread = conv.last_inbound_at && (
              !conv.last_admin_read_at ||
              new Date(conv.last_inbound_at) > new Date(conv.last_admin_read_at)
            );
            const active = selectedPhone === conv.phone;
            const inboundTs = conv.last_inbound_at ? new Date(conv.last_inbound_at).getTime() : 0;
            const outboundTs = conv.last_outbound_at ? new Date(conv.last_outbound_at).getTime() : 0;
            const lastIsInbound = inboundTs >= outboundTs && inboundTs > 0;
            const lastActivityAt = lastIsInbound
              ? conv.last_inbound_at
              : (conv.last_outbound_at || conv.last_inbound_at);
            const hasInbound = !!conv.last_inbound_at;
            const stage = stageByPhone[conv.phone];
            const inboundPreview = lastInboundByPhone[conv.phone];
            const previewText = lastIsInbound
              ? `↩ Lead: ${inboundPreview || conv.last_message_preview || '—'}`
              : (conv.last_message_preview || '—');
            return (
              <button
                key={conv.phone}
                onClick={() => { setSelectedConversation(conv); setSelectedPhone(conv.phone); }}
                aria-label={`Abrir conversa de ${conv.name || formatPhone(conv.phone)}`}
                className={`w-full text-left p-3 border-b hover:bg-muted/50 transition-colors ${
                  active ? 'bg-muted' : (unread ? 'bg-primary/5' : '')
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm truncate ${unread ? 'font-semibold' : 'font-medium'}`}>
                    {conv.name || formatPhone(conv.phone)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {stage ? (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        Estágio {stage}
                      </Badge>
                    ) : null}
                    {unread ? (
                      <Badge variant="default" className="text-[10px] px-1.5 py-0">novo</Badge>
                    ) : hasInbound ? (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">respondeu</Badge>
                    ) : null}
                  </div>
                </div>
                {conv.name && (
                  <div className="text-xs text-muted-foreground">{formatPhone(conv.phone)}</div>
                )}
                <p className={`text-xs truncate mt-1 ${hasInbound ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {previewText}
                </p>
                {recoveryPauseReason(conv.auto_paused_reason) && <p className="text-xs mt-1 whitespace-normal break-words">{recoveryPauseReason(conv.auto_paused_reason)}</p>}
                {conv.human_takeover_at && <Badge variant="secondary" className="mt-1">Com humano</Badge>}
                {recoveryAwaitingReply(conv) && <p className="text-xs font-medium text-primary mt-1">Aguardando resposta</p>}
                {lastActivityAt && (
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {lastIsInbound ? 'respondeu ' : 'enviado '}
                    {formatDistanceToNow(new Date(lastActivityAt), { addSuffix: true, locale: ptBR })}
                  </p>
                )}
              </button>
            );
          })}
        </ScrollArea>
        <div className="p-2 border-t flex items-center justify-between text-xs">
          <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => updateParams({ recoveryPage: String(page - 1) })}>Anterior</Button>
          <span>{page + 1} / {Math.max(1, Math.ceil((listQuery.data?.count || 0) / 50))}</span>
          <Button size="sm" variant="ghost" disabled={(page + 1) * 50 >= (listQuery.data?.count || 0)} onClick={() => updateParams({ recoveryPage: String(page + 1) })}>Próxima</Button>
        </div>
      </Card>

      {/* Conversa */}
      <Card className="flex flex-col min-w-0 overflow-hidden">
        {!selectedPhone ? (
          <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
            Selecione uma conversa
          </div>
        ) : (
          <>
            <div className="border-b p-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold">
                    {selectedConv?.name || formatPhone(selectedPhone)}
                  </div>
                  {selectedConv?.name && (
                    <div className="text-xs text-muted-foreground">{formatPhone(selectedPhone)}</div>
                  )}
                </div>
                {windowOpen ? (
                  <Badge variant="secondary" className="text-[10px]">janela 24h aberta</Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px]">janela 24h fechada</Badge>
                )}
              </div>
              {selectedConv && <div className="mt-2 flex flex-wrap gap-2 items-center" data-testid="recovery-takeover">
                <span className="text-xs break-words">{recoveryPauseReason(selectedConv.auto_paused_reason)}</span>
                {selectedConv.human_takeover_at && <Badge variant="secondary">Com humano</Badge>}
                <Button size="sm" variant="outline" disabled={takingOver} onClick={() => {
                  if (!selectedConv.human_takeover_at) void handleTakeover(false);
                  else if (recoveryReturnNeedsConfirmation(selectedConv.auto_paused_reason)) setConfirmReturn(true);
                  else void handleTakeover(true);
                }}>{selectedConv.human_takeover_at ? 'Devolver à IA' : 'Assumir conversa'}</Button>
                {selectedConv.human_takeover_at && <p className="text-xs text-muted-foreground w-full">Respostas e templates de recuperação pausados. Cobranças e lembretes agendados continuam independentes.</p>}
              </div>}
              {checkout && (
                <div className="mt-2 text-xs bg-muted/40 rounded p-2">
                  <span className="font-medium">Checkout:</span>{' '}
                  plano <b>{checkout.plan || '?'}</b> ({checkout.billing || '?'}) —{' '}
                  status <b>{checkout.status}</b>
                  {checkout.email && <> — {checkout.email}</>}
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    criado {format(new Date(checkout.created_at), "dd/MM HH:mm", { locale: ptBR })}
                    {checkout.completed_at && (
                      <> · concluído {format(new Date(checkout.completed_at), "dd/MM HH:mm", { locale: ptBR })}</>
                    )}
                  </div>
                </div>
              )}
            </div>

            <ScrollArea className="flex-1 p-4">
              {loadingMessages ? (
                <div className="space-y-3">
                  {[1,2,3].map(i => <Skeleton key={i} className="h-12 w-2/3" />)}
                </div>
              ) : messages.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Nenhuma mensagem ainda.
                </p>
              ) : (
                <div className="space-y-2">
                  {messages.map(m => (
                    <div
                      key={m.id}
                      className={`flex ${m.direction === 'out' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[75%] rounded-lg px-3 py-2 text-sm ${
                          m.direction === 'out'
                            ? (m.sent_by_admin ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground')
                            : 'bg-muted'
                        }`}
                      >
                        {m.sent_by_admin && (
                          <div className="text-[10px] uppercase tracking-wide opacity-70 mb-1">Admin</div>
                        )}
                        {m.direction === 'out' && !m.sent_by_admin && (
                          <div className="text-[10px] uppercase tracking-wide opacity-70 mb-1">
                            {m.metadata?.template ? `Template ${m.metadata.template}` : 'Automático'}
                          </div>
                        )}
                        <div className="whitespace-pre-wrap break-words">{m.body || (m.media_url ? '[mídia]' : '')}</div>
                        {m.media_url && (
                          <button
                            type="button"
                            onClick={() => openMedia(m.media_url!)}
                            disabled={loadingMedia === m.media_url}
                            className="text-xs underline mt-1 inline-block disabled:opacity-60"
                          >
                            {loadingMedia === m.media_url ? 'abrindo…' : 'abrir mídia'}
                          </button>
                        )}
                        <div className="text-[10px] opacity-70 mt-1">
                          {format(new Date(m.created_at), "dd/MM HH:mm", { locale: ptBR })}
                        </div>
                      </div>
                    </div>
                  ))}
                  <div ref={endRef} />
                </div>
              )}
            </ScrollArea>

            <div className="border-t p-3 space-y-2">
              {!windowOpen && (
                <div className="flex items-start gap-2 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded p-2">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>
                    Texto livre só pode ser enviado dentro de 24h após o lead responder.
                    Aguarde uma nova resposta ou envie um template aprovado.
                  </span>
                </div>
              )}
              <div className="flex gap-2">
                <Textarea
                  value={reply}
                  onChange={e => setReply(e.target.value)}
                  placeholder={windowOpen ? "Digite sua resposta..." : "Janela 24h fechada"}
                  disabled={!windowOpen || sending}
                  rows={2}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                />
                <Button
                  onClick={handleSend}
                  disabled={!windowOpen || sending || !reply.trim()}
                  size="icon"
                  aria-label="Enviar resposta manual"
                  className="self-end h-10 w-10"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
      </div>
      <AlertDialog open={confirmReturn} onOpenChange={setConfirmReturn}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Devolver esta conversa à IA?</AlertDialogTitle>
            <AlertDialogDescription>{selectedConv?.auto_paused_reason === 'lead_declined' ? 'A pessoa recusou ou pediu para parar.' : 'A pessoa pediu atendimento humano.'} Ao confirmar, a IA poderá responder à próxima mensagem do lead. Nenhuma mensagem será enviada agora.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter com humano</AlertDialogCancel>
            <AlertDialogAction disabled={takingOver} onClick={() => void handleTakeover(true)}>Confirmar devolução</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}