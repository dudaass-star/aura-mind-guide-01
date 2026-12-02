import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCheck, Pause, Play, RotateCcw, Sparkles, Compass, Mic } from 'lucide-react';
import { Button } from '@/components/ui/button';
import portrait from '@/assets/aura-fundo-lavanda.png.asset.json';
import nightArtwork from '@/assets/prayer-night-painting.webp.asset.json';
import nightCues from '@/lib/prayer-night-cues.json';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';

export type V6Scene = 'conversa' | 'voz' | 'encontros' | 'percurso' | 'oracoes';

function Piece({ visible, children, className = '' }: { visible: boolean; children: ReactNode; className?: string }) {
  return <div className={`v6-motion-piece ${className}`} data-visible={visible} aria-hidden={!visible}>{children}</div>;
}

function Bubble({ children, mine = false, time }: { children: ReactNode; mine?: boolean; time: string }) {
  return <div className={`v6-motion-bubble ${mine ? 'v6-motion-mine' : ''}`}>
    <p>{children}</p><span className="v6-motion-receipt">{time}{mine && <CheckCheck aria-hidden="true" />}</span>
  </div>;
}

function Wave({ active }: { active: boolean }) {
  return <div className={`v6-motion-wave ${active ? 'v6-motion-wave-active' : ''}`} aria-hidden="true">
    {Array.from({ length: 26 }, (_, i) => <i key={i} />)}
  </div>;
}

// Composição ilustrativa com elementos do App, sem fingir uma gravação ou resultado de cliente.
export default function V6ProductMotion({ scene, label }: { scene: V6Scene; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const [inView, setInView] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [phase, setPhase] = useState(0);
  const [reading, setReading] = useState<boolean | null>(null);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: .35 });
    observer.observe(element);
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReduced(preference.matches);
    const updateVisibility = () => setPageVisible(!document.hidden);
    updatePreference(); updateVisibility();
    preference.addEventListener('change', updatePreference);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      observer.disconnect();
      preference.removeEventListener('change', updatePreference);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  const running = inView && pageVisible && !paused && !reduced;
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      elapsed.current += now - last;
      last = now;
      if (elapsed.current >= 18000) {
        elapsed.current = 0;
        setReading(null);
      }
      setPhase(elapsed.current >= 7600 ? 3 : elapsed.current >= 4600 ? 2 : elapsed.current >= 1800 ? 1 : 0);
    }, 100);
    return () => window.clearInterval(timer);
  }, [running]);

  const step = reduced ? 3 : phase;
  const readOpen = reading ?? step >= 2;
  const restart = () => {
    elapsed.current = 0;
    setPhase(0); setReading(null); setPaused(false);
  };

  return <div ref={root} className={`v6-motion v6-motion-${scene}`} role="group" aria-label={`Demonstração: ${label}`} data-phase={step} data-running={running}>
    <div className="v6-motion-composition">
      {scene === 'conversa' && <>
        <Piece visible><Bubble mine time="16:20">Aura, hoje reservei meu sábado de manhã pra oficina. Minha irmã pediu ajuda e eu combinei de ir depois.</Bubble></Piece>
        <Piece visible={step >= 1}><Bubble time="16:21">Você fez uma combinação simples e deixou ela existir, sem precisar convencer sua irmã de que o seu compromisso era válido.</Bubble></Piece>
        <Piece visible={step >= 2}><Bubble mine time="16:22">Senti um pouco de culpa mesmo assim. Mas não cancelei. Agora percebo que posso sentir isso e continuar com o que escolhi.</Bubble></Piece>
      </>}
      {scene === 'voz' && <>
        <Piece visible><Bubble mine time="16:24">E levei um texto pra oficina. Não tá perfeito, mas quero ler. Antes eu teria apagado.</Bubble></Piece>
        <Piece visible={step >= 1} className="v6-motion-voice-piece"><div className="v6-motion-bubble v6-motion-voice">
          <div className="v6-motion-audio" aria-hidden="true"><span className="v6-motion-play">{step < 2 ? <Pause /> : <Play />}</span><Wave active={running && step === 1} /><img src={portrait.url} alt="" /></div>
          <div className="v6-motion-audio-meta"><span>0:09</span><Button variant="ghost" size="sm" onClick={() => { setReading(!readOpen); setPaused(true); }}>{readOpen ? 'Ocultar texto' : 'Ler mensagem'}</Button><span>16:25</span></div>
          <div className="v6-motion-reading" data-open={readOpen} aria-hidden={!readOpen}><p>Que bom que você quer compartilhar. Você pode querer melhorar o texto sem tirar dele o direito de existir.</p></div>
        </div></Piece>
        <Piece visible={step >= 3}><Bubble mine time="16:26">Gostei disso. Não virei outra pessoa, só parece que tem mais espaço pra mim na minha vida.</Bubble></Piece>
      </>}
      {scene === 'encontros' && <>
        <Piece visible className="v6-motion-session"><Compass /><div><strong>Encontro com a AURA</strong><span>Um tempo para olhar para você.</span></div></Piece>
        <Piece visible={step >= 1}><Bubble mine time="19:04">Quando digo não, fico com a sensação de estar decepcionando alguém.</Bubble></Piece>
        <Piece visible={step >= 2}><Bubble time="19:05">O que você está tentando preservar quando deixa a sua escolha sempre por último?</Bubble></Piece>
        <Piece visible={step >= 3}><Bubble mine time="19:07">Talvez eu possa cuidar da relação sem desistir do que importa pra mim.</Bubble></Piece>
      </>}
      {scene === 'percurso' && <>
        <Piece visible className="v6-motion-journey-heading"><Sparkles /><div><span>Seu Percurso</span><strong>Olha o caminho que você fez.</strong></div></Piece>
        <div className="v6-motion-thread">
          <Piece visible={step >= 1}><div className="v6-motion-memory"><span>Em setembro, você trazia</span><p>Eu respondia aos pedidos antes de olhar o que cabia na minha rotina.</p></div></Piece>
          <Piece visible={step >= 2}><div className="v6-motion-memory v6-motion-memory-now"><span>Em novembro, você chegou aqui</span><p>Você passou a negociar prioridades, reservar tempo pra oficina e combinar outro horário com sua irmã.</p></div></Piece>
          <Piece visible={step >= 3}><p className="v6-motion-memory-footer">O receio ainda aparece, mas suas escolhas também participam da decisão.</p></Piece>
        </div>
      </>}
      {scene === 'oracoes' && <>
        <Piece visible className="v6-motion-prayer-cover"><img src={nightArtwork.url} alt="Pintura texturizada de uma paisagem noturna serena" loading="lazy" /></Piece>
        <Piece visible={step >= 1} className="v6-motion-prayer-title"><span>Para esta noite</span><p>Para entregar a Deus o que ficou sem resolver hoje</p></Piece>
        <div className="v6-motion-lyrics"><Piece visible={step >= 2}><p>{nightCues[0]?.text}</p></Piece><Piece visible={step >= 3}><p>{nightCues[1]?.text}</p></Piece></div>
        <Piece visible={step >= 1} className="v6-motion-prayer-audio"><Mic aria-hidden="true" /><Wave active={running} /><span>Voz da AURA</span></Piece>
      </>}
    </div>
    <div className="v6-motion-bottom"><span>Demonstração ilustrativa{scene === 'voz' || scene === 'oracoes' ? ' · sem áudio' : ''}</span><div className="v6-motion-controls">
      <Button variant="ghost" size="icon" disabled={reduced} aria-label={`${paused ? 'Continuar' : 'Pausar'} demonstração: ${label}`} title={reduced ? 'Movimento reduzido ativado' : paused ? 'Continuar demonstração' : 'Pausar demonstração'} onClick={() => setPaused(!paused)}>{paused || reduced ? <Play /> : <Pause />}</Button>
      <Button variant="ghost" size="icon" aria-label={`Reiniciar demonstração: ${label}`} title="Reiniciar demonstração" onClick={restart}><RotateCcw /></Button>
    </div></div>
  </div>;
}