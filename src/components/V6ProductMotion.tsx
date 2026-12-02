import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCheck, Pause, Play, RotateCcw, Compass, Mic, CalendarDays, Check, ArrowRight, ScanSearch, HeartHandshake, Route, Bookmark, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import portrait from '@/assets/aura-fundo-lavanda.png.asset.json';
import voiceSample from '@/assets/continuidade-aura.mp3.asset.json';
import nightArtwork from '@/assets/prayer-night-painting.webp.asset.json';
import nightCues from '@/lib/prayer-night-cues.json';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';

export type V6Scene = 'naturalidade' | 'praticidade' | 'encontros' | 'oracoes';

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
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const elapsed = useRef(0);
  const [inView, setInView] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [phase, setPhase] = useState(0);
  const [scheduled, setScheduled] = useState(false);
  const [reading, setReading] = useState<boolean | null>(null);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: scene === 'naturalidade' ? .15 : .35 });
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
  }, [scene]);

  const running = inView && pageVisible && !paused && !reduced;
  useEffect(() => {
    if (!inView || !pageVisible) audio.current?.pause();
  }, [inView, pageVisible]);
  const toggleAudio = async () => {
    const element = audio.current;
    if (!element) return;
    setPaused(true);
    setAudioError(false);
    if (!element.paused) { element.pause(); return; }
    try { await element.play(); } catch { setAudioError(true); }
  };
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
      setPhase(elapsed.current >= 7500 ? 3 : elapsed.current >= 4300 ? 2 : elapsed.current >= 1800 ? 1 : 0);
    }, 100);
    return () => window.clearInterval(timer);
  }, [running]);

  const step = reduced ? 3 : phase;
  const readOpen = reading === true;
  const restart = () => {
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
    elapsed.current = 0;
    setPhase(0); setReading(null); setScheduled(false); setPaused(false);
  };

  return <div ref={root} className={`v6-motion v6-motion-${scene}`} role="group" aria-label={`Demonstração: ${label}`} data-phase={step} data-running={running}>
    <div className="v6-motion-composition">
      {scene === 'encontros' && <>
        <Piece visible className="v6-guided-heading"><span className="v6-guided-kicker"><Compass aria-hidden="true" />Estrutura Olá Aura</span><strong>Encontro Guiado<br />com a AURA</strong><p><b>45 minutos</b> com método.<br />Espaço para aprofundar de verdade.</p></Piece>
        <div className="v6-method" aria-label="Fases do encontro guiado">
          <Piece visible className="v6-method-card v6-method-welcome"><span className="v6-method-number">01</span><div><span className="v6-method-label">Início e acolhimento</span><p>O que merece sua atenção hoje?</p></div><HeartHandshake aria-hidden="true" /></Piece>
          <Piece visible={step >= 1} className="v6-method-card v6-method-depth"><span className="v6-method-number">02</span><div><span className="v6-method-label">Investigação e aprofundamento</span><p>Conectar o que se repete.<br />Entender o que importa.</p></div><ScanSearch aria-hidden="true" /></Piece>
          <Piece visible={step >= 2} className="v6-method-card v6-method-direction"><span className="v6-method-number">03</span><div><span className="v6-method-label">Direção e fechamento</span><p>Um novo olhar.<br />Caminhos para seguir.</p></div><Route aria-hidden="true" /></Piece>
        </div>
        <Piece visible={step >= 3} className="v6-perspective"><span><Bookmark aria-hidden="true" />Síntese do encontro</span><div><p><span>O ponto de partida</span>Preciso dizer sim para não decepcionar.</p><ArrowRight aria-hidden="true" /><p><span>Uma perspectiva possível</span>Posso cuidar da relação sem abandonar minhas escolhas.</p></div><small>Seu resumo no Percurso. Continuidade no próximo encontro.</small></Piece>
      </>}
      {scene === 'naturalidade' && <>
        <div className="v6-comparison-heading"><span>A mesma situação. Outro jeito de conversar.</span><strong>Mais que responder.<br />Entender você.</strong><p>Veja a diferença entre receber orientações e ter espaço para descobrir o que importa.</p></div>
        <Piece visible><Bubble mine time="16:24">Quero ler meu texto na oficina. Mas tô quase desistindo.</Bubble></Piece>
        <div className="v6-comparison-columns">
          <div className="v6-comparison-general">
            <div className="v6-comparison-label"><Bot aria-hidden="true" /><strong>IA de uso geral</strong></div>
            <span className="v6-comparison-caption">Orientações sobre o que fazer</span>
            <div className="v6-comparison-advice"><p>É comum sentir insegurança ao compartilhar um texto. Algumas dicas:</p><ol><li>Ensaie a leitura antes.</li><li>Comece por um trecho curto.</li><li>Peça um retorno construtivo.</li></ol><p>Lembre-se: a prática ajuda a ganhar confiança!</p></div>
          </div>
          <div className="v6-comparison-aura">
            <div className="v6-comparison-label"><img src={portrait.url} alt="" /><strong>Olá Aura</strong></div>
            <span className="v6-comparison-caption">Uma conversa sobre o que importa</span>
            <div className="v6-comparison-dialogue">
              <Piece visible={step >= 1}><Bubble time="16:25">O que te fez querer levar esse texto?</Bubble></Piece>
              <Piece visible={step >= 2}><Bubble time="16:25">Antes de pensar em como ler, quero entender o que você queria colocar no mundo com ele.</Bubble></Piece>
              <Piece visible={step >= 3}><div className="v6-motion-bubble v6-motion-voice"><audio ref={audio} src={voiceSample.url} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} /><div className="v6-motion-audio"><Button variant="ghost" size="icon" className="v6-motion-play" aria-label={playing ? 'Pausar voz da AURA' : 'Ouvir voz da AURA'} onClick={toggleAudio}>{playing ? <Pause /> : <Play />}</Button><Wave active={playing && !reduced} /><img src={portrait.url} alt="" /></div><div className="v6-motion-audio-meta"><span>0:12 · Voz da AURA</span><Button variant="ghost" size="sm" onClick={() => { setReading(!readOpen); setPaused(true); }}>{readOpen ? 'Ocultar texto' : 'Ler mensagem'}</Button></div>{audioError && <p role="alert" className="text-xs mt-2">Não foi possível ouvir agora. Tente novamente.</p>}<div className="v6-motion-reading" data-open={reading === true} aria-hidden={reading !== true}><p>Pergunto porque às vezes a gente quer mexer tanto no texto pra proteger ele dos outros, que acaba tirando dele a coragem de existir. Se essa vontade apareceu em você, ela merece um pouco de espaço.</p></div></div></Piece>
              <div className="v6-typing" data-visible={running && step < 3} aria-label="AURA digitando"><i /><i /><i /></div>
            </div>
          </div>
        </div>
        <p className="v6-comparison-disclosure">Exemplos ilustrativos, não um teste entre modelos. As respostas de outras IAs variam. A AURA também é uma inteligência artificial.</p>
      </>}
      {scene === 'praticidade' && <>
        <Piece visible className="v6-autonomy-intro"><CalendarDays /><span>Quando fica bom para você?</span></Piece>
        <Piece visible={step >= 1} className="v6-schedule-demo"><span>Seu próximo encontro</span><strong>Você escolhe o horário.</strong><div className="v6-demo-slot"><span>Domingo</span><strong>19:00</strong></div><Button variant="default" onClick={() => { setScheduled(!scheduled); setPaused(true); }}>{scheduled ? <><Check />Horário escolhido</> : <>Escolher este horário<ArrowRight /></>}</Button><small>Exemplo ilustrativo · não cria agendamento</small></Piece>
        <Piece visible={step >= 2} className="v6-autonomy-line"><Check /><div><strong>Conversa disponível, 24h.</strong><span>Quando você quiser conversar.</span></div></Piece>
        <Piece visible={step >= 3} className="v6-autonomy-line"><Check /><div><strong>A assinatura fica nas suas mãos.</strong><span>Gerencie ou cancele pelo aplicativo.</span></div></Piece>
      </>}
      {scene === 'oracoes' && <>
        <Piece visible className="v6-motion-prayer-cover"><img src={nightArtwork.url} alt="Pintura texturizada de uma paisagem noturna serena" loading="lazy" /></Piece>
        <Piece visible={step >= 1} className="v6-motion-prayer-title"><span>Para esta noite</span><p>Para entregar a Deus o que ficou sem resolver hoje</p></Piece>
        <div className="v6-motion-lyrics"><Piece visible={step >= 2}><p>{nightCues[0]?.text}</p></Piece><Piece visible={step >= 3}><p>{nightCues[1]?.text}</p></Piece></div>
        <Piece visible={step >= 1} className="v6-motion-prayer-audio"><Mic aria-hidden="true" /><Wave active={running} /><span>Voz da AURA</span></Piece>
      </>}
    </div>
    <div className="v6-motion-bottom"><span>Demonstração ilustrativa{scene === 'oracoes' ? ' · sem áudio' : ''}</span><div className="v6-motion-controls">
      <Button variant="ghost" size="icon" disabled={reduced} aria-label={`${paused ? 'Continuar' : 'Pausar'} demonstração: ${label}`} title={reduced ? 'Movimento reduzido ativado' : paused ? 'Continuar demonstração' : 'Pausar demonstração'} onClick={() => setPaused(!paused)}>{paused || reduced ? <Play /> : <Pause />}</Button>
      <Button variant="ghost" size="icon" aria-label={`Reiniciar demonstração: ${label}`} title="Reiniciar demonstração" onClick={restart}><RotateCcw /></Button>
    </div></div>
  </div>;
}