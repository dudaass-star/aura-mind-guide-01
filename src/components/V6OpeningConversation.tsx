import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, RotateCcw } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { checkoutHref, trackLandingCta } from '@/lib/landing-analytics';
import { INITIAL_OFFER, offerForCheckout } from '@/lib/quiz/offer';
import portrait from '@/assets/aura-fundo-lavanda.png.asset.json';

const entry = offerForCheckout(INITIAL_OFFER.plan, INITIAL_OFFER.billing);
const messageSchema = z.string().trim().min(1).max(250);
const replySchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('eligible'), bubbles: z.array(z.string().min(1).max(180)).length(3).refine(b => (b[0]?.length ?? 999) <= 40 && (b[2]?.length ?? 999) <= 140), canStart: z.literal(true) }),
  z.object({ status: z.enum(['off_scope', 'safety']), message: z.string(), canStart: z.literal(false) }),
]);
type Reply = z.infer<typeof replySchema>;

export default function V6OpeningConversation() {
  const [draft, setDraft] = useState('');
  const [sent, setSent] = useState('');
  const [reply, setReply] = useState<Reply | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [revealed, setRevealed] = useState(0);
  const busy = useRef(false);
  const mounted = useRef(true);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (reply?.status !== 'eligible') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setRevealed(3); return; }
    setRevealed(1);
    const second = window.setTimeout(() => setRevealed(2), 1600);
    const third = window.setTimeout(() => setRevealed(3), 3300);
    return () => { window.clearTimeout(second); window.clearTimeout(third); };
  }, [reply]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy.current) return;
    const parsed = messageSchema.safeParse(draft);
    if (!parsed.success) { setNotice('Escreva uma mensagem de até 250 caracteres.'); return; }
    busy.current = true;
    setPending(true); setNotice(''); setReply(null); setRevealed(0); setSent(parsed.data);
    try {
      const { data, error } = await supabase.functions.invoke('v6-opening', { body: { message: parsed.data } });
      if (!mounted.current) return;
      if (error) {
        let message = 'Não foi possível responder agora. Tente novamente.';
        if ('context' in error && error.context instanceof Response) {
          const response = await error.context.json().catch(() => null);
          if (response && typeof response.error === 'string') message = response.error;
        }
        setSent(''); setNotice(message); return;
      }
      const checked = replySchema.safeParse(data);
      if (!checked.success) throw new Error('Resposta inválida');
      setReply(checked.data);
      if (checked.data.status !== 'eligible') { setSent(''); setNotice(checked.data.message); }
    } catch {
      if (mounted.current) { setSent(''); setNotice('Não foi possível responder agora. Sua mensagem continua aqui.'); }
    } finally {
      busy.current = false;
      if (mounted.current) setPending(false);
    }
  };
  const reset = () => {
    setReply(null); setSent(''); setDraft(''); setNotice(''); setRevealed(0);
    requestAnimationFrame(() => input.current?.focus());
  };
  const eligible = reply?.status === 'eligible';

  return <div className="v6-product-stage">
    <div className="v6-stage-lines" aria-hidden="true" />
    <div className="v6-opening-interface">
      {!sent && <div className="v6-opening-intro"><img src={portrait.url} alt="Aura" /><p>Um novo olhar começa<br />com uma conversa.</p></div>}
      {sent && <div className="v6-opening-dialog" aria-live="polite" aria-busy={pending}>
        <div className="v6-example-user">{sent}</div>
        {(pending || eligible) && <div className="v6-opening-replies">
          <img src={portrait.url} alt="Aura" className="v6-opening-portrait" />
          <div className="v6-opening-bubbles">
            {reply?.status === 'eligible' && reply.bubbles.slice(0, revealed).map((text, i) => <p className="v6-opening-bubble" key={i}>{text}</p>)}
            {(pending || (eligible && revealed < 3)) && <div className="v6-opening-typing" role="status" aria-label="Aura está respondendo"><span /><span /><span /></div>}
          </div>
        </div>}
      </div>}
      {eligible && revealed === 3 ? <div className="v6-opening-actions">
        <Button asChild className="v6-cta v6-opening-start"><Link to={checkoutHref('demo', 'v6')} onClick={() => trackLandingCta('demo', 'Começar meu primeiro encontro', 'v6')}>Começar meu primeiro encontro<ArrowRight /></Link></Button>
        <p>7 dias por R$ {entry.today} · Depois R$ {entry.renewal}/mês.<br />No aplicativo · Cancele quando quiser.</p>
        <Button variant="ghost" size="sm" onClick={reset}><RotateCcw />Voltar</Button>
      </div> : !eligible && !pending && <form onSubmit={submit} className="v6-opening-form">
        <div className="v6-prompt">
          <textarea ref={input} aria-label="O que você quer conversar hoje?" placeholder="O que você quer conversar hoje?" value={draft} onChange={e => setDraft(e.target.value)} maxLength={250} rows={2} disabled={pending} />
          <Button type="submit" size="icon" className="v6-prompt-send" disabled={pending || !draft.trim()} aria-label="Enviar mensagem" title="Enviar mensagem">{pending ? <Loader2 className="animate-spin" /> : <ArrowRight />}</Button>
        </div>
        {draft.length >= 200 && <span className="v6-opening-count">{draft.length}/250</span>}
      </form>}
      {notice && <p className="v6-opening-notice" role="alert">{notice}</p>}
    </div>
  </div>;
}