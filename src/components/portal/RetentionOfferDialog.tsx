import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabasePortal } from '@/integrations/supabase/portal-client';
import { isNativeApp, openInExternalBrowser } from '@/lib/native-platform';
type Offer = { eligible: boolean; tier: string; amountCents: number; billing: string; code: string; gateway: string; discountDuration?: string; plan: string };
const money = (n: number) => (n / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export function ReactivationContent({ code, onActivated, appearance = 'dialog' }: { code?: string; onActivated?: () => void; appearance?: 'page' | 'dialog' }) {
  const navigate = useNavigate();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [stopped, setStopped] = useState(false);
  useEffect(() => {
    let live = true;
    setLoading(true); setError('');
    void supabasePortal.functions.invoke('portal-retention-offer', { body: { action: 'current', ...(code ? { code } : {}) } }).then(({ data, error }) => {
      if (!live) return;
      if (error || data?.error) setError(data?.error || 'Não conseguimos carregar seu plano. Entre no App ou tente novamente.');
      else setOffer(data as Offer);
      setLoading(false);
    }).catch(() => { if (live) { setError('Não conseguimos carregar seu plano. Tente novamente.'); setLoading(false); } });
    return () => { live = false; };
  }, [code, attempt]);
  async function pay() {
    if (!offer?.code) return;
    const path = `/reativar?r=${encodeURIComponent(offer.code)}`;
    if (isNativeApp()) { openInExternalBrowser(path); return; }
    if (offer.gateway === 'woovi') { navigate(`/reautorizar-pix?r=${encodeURIComponent(offer.code)}`); return; }
    setBusy(true); setError('');
    try {
      const { data, error } = await supabasePortal.functions.invoke('cancel-subscription', { body: { action: 'reactivate', retention_code: offer.code } });
      if (error || !data?.success || !data?.url) throw new Error(data?.message || 'Não conseguimos abrir seu pagamento. Tente novamente.');
      window.location.assign(data.url);
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível abrir o pagamento.'); }
    finally { setBusy(false); }
  }
  async function stop() {
    setBusy(true);
    const { data, error } = await supabasePortal.functions.invoke('portal-retention-offer', { body: { action: 'stop', ...(offer?.code || code ? { code: offer?.code || code } : {}) } });
    if (!error && data?.stopped) setStopped(true); else setError('Não foi possível guardar sua preferência. Tente novamente.');
    setBusy(false);
  }
  if (loading) return <div className="flex justify-center py-10" role="status"><Loader2 className="animate-spin text-primary" /><span className="sr-only">Carregando seu plano</span></div>;
  if (stopped) return <p className="py-5 text-foreground">Tudo certo. Você não receberá mais estes convites de retorno.</p>;
  return <div className="space-y-5">
    {offer?.eligible && <>
      <div className={appearance === 'page' ? 'return-card space-y-3 p-6' : 'space-y-2 border-y border-border py-5'}>
        {appearance === 'page' && offer.tier === 'discount_30' && <p className="inline-flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-bold text-accent-foreground"><Check className="h-4 w-4 text-primary" />{offer.discountDuration === 'permanent' ? '30% de desconto permanente' : '30% de desconto por 3 meses'}</p>}
        <h2 className="font-display text-xl">{offer.tier === 'lite' ? 'Plano Lite' : offer.tier === 'base' ? 'Plano Base' : `Plano ${offer.plan === 'direcao' ? 'Direção' : offer.plan === 'transformacao' ? 'Transformação' : 'Essencial'}`}</h2>
        <p className="font-display text-3xl font-extrabold text-primary">{money(offer.amountCents)}<span className="ml-1 text-base font-normal text-muted-foreground">{offer.billing === 'yearly' ? '/ano' : '/mês'}</span></p>
        {offer.tier === 'discount_30' && <p className="text-sm text-muted-foreground">{offer.discountDuration === 'permanent' ? '30% de desconto permanente nas renovações deste plano.' : '30% de desconto por 3 meses. Depois, seu plano volta ao valor normal.'}</p>}
        {offer.tier === 'lite' && <p className="text-sm text-muted-foreground">1 encontro por mês e 15 minutos de áudio da AURA, em um formato diferente do plano completo.</p>}
        {offer.tier === 'base' && <p className="text-sm text-muted-foreground">30 mensagens por mês, sem encontros e sem áudio da AURA.</p>}
        <p className="text-sm leading-relaxed text-muted-foreground">Assinatura recorrente. O acesso volta após a confirmação do pagamento.</p>
      </div>
      <Button className={appearance === 'page' ? 'return-cta w-full' : 'w-full'} disabled={busy} onClick={() => void pay()}>{busy ? <Loader2 className="animate-spin" /> : <ArrowRight />} {isNativeApp() ? 'Continuar no site' : 'Retomar meu plano'}</Button>
      <Button variant="outline" className={appearance === 'page' ? 'w-full min-h-12 bg-card text-base' : 'w-full'} onClick={() => isNativeApp() ? openInExternalBrowser('/meu-espaco?open_plans=true') : navigate('/meu-espaco?open_plans=true')}>Ver todos os planos</Button>
      {appearance === 'page' && <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><ShieldCheck className="h-4 w-4 text-primary" />Pagamento seguro</p>}
      <Button variant="ghost" className="w-full text-muted-foreground whitespace-normal h-auto leading-relaxed" disabled={busy} onClick={() => void stop()}>Não quero receber convites de retorno</Button>
    </>}
    {offer && !offer.eligible && <><p className="text-muted-foreground">Esta condição não está disponível para seu acesso atual. Entre no App para conferir seu plano.</p><Button className="w-full" onClick={() => { onActivated?.(); navigate('/meu-espaco'); }}>Ir para o App</Button></>}
    {error && <div role="alert" className="space-y-3"><p className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => setAttempt(v => v + 1)}>Tentar novamente</Button><Button variant="ghost" onClick={() => navigate('/meu-espaco/entrar')}>Entrar no App</Button></div>}
  </div>;
}
export function RetentionOfferDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="portal-dialog max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Que bom ter você de volta</DialogTitle><DialogDescription>Confira as condições para continuar com a AURA.</DialogDescription></DialogHeader>{open && <ReactivationContent onActivated={() => onOpenChange(false)} />}</DialogContent></Dialog>;
}
