import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCheck, Pause, Play, RotateCcw, Mic, CalendarDays, Check, ArrowRight, ScanSearch, HeartHandshake, Route, Bookmark, BookOpen, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import portrait from '@/assets/aura-fundo-lavanda.png.asset.json';
import voiceSample from '@/assets/cuidar-tambem-de-voce.mp3.asset.json';
import nightArtwork from '@/assets/prayer-night-painting.webp.asset.json';
import nightAudio from '@/assets/prayer-night-audio.asset.json';
import nightCues from '@/lib/prayer-night-cues.json';
import { v6DemoPhase } from '@/lib/v6-demo-timing';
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
  const composition = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [prayerTime, setPrayerTime] = useState(0);
  const elapsed = useRef(0);
  const [inView, setInView] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [phase, setPhase] = useState(0);
  const [scheduled, setScheduled] = useState(false);
  const [reading, setReading] = useState<boolean | null>(null);
  const [exits, setExits] = useState(0);
  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const visibilityThreshold = scene === 'naturalidade' ? .5 : .35;
    // Pausa ao perder visibilidade parcial; reinicia só quando a cena sai totalmente da tela.
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting && entry.intersectionRatio >= visibilityThreshold);
      if (!entry.isIntersecting) setExits(count => count + 1);
    }, { threshold: [0, visibilityThreshold] });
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
  const prayerPreviewEnd = nightCues[4]?.end ?? 17.66;
  const prayerCue = nightCues.slice(0, 5).reverse().find(cue => cue.start <= prayerTime) ?? nightCues[0];
  useEffect(() => {
    if (!inView || !pageVisible) audio.current?.pause();
  }, [inView, pageVisible]);
  useEffect(() => {
    const element = audio.current;
    return () => { element?.pause(); };
  }, []);
  const toggleAudio = async () => {
    const element = audio.current;
    if (!element) return;
    setPaused(true);
    setAudioError(false);
    if (!element.paused) { element.pause(); return; }
    if (scene === 'oracoes' && element.currentTime >= prayerPreviewEnd) {
      element.currentTime = 0;
      setPrayerTime(0);
    }
    try { await element.play(); } catch { setAudioError(true); }
  };
  useEffect(() => {
    if (!running || scene === 'oracoes') return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      elapsed.current += now - last;
      last = now;
      setPhase(v6DemoPhase(scene, elapsed.current));
    }, 100);
    return () => window.clearInterval(timer);
  }, [running, scene]);

  const step = reduced ? (scene === 'naturalidade' ? 6 : scene === 'encontros' ? 5 : 3) : phase;
  const readOpen = reading === true;
  useEffect(() => {
    const element = composition.current;
    if (scene !== 'naturalidade' || !element) return;
    if (step === 0) element.scrollTop = 0;
    else element.scrollTo({ top: element.scrollHeight, behavior: reduced ? 'instant' : 'smooth' });
  }, [scene, step, reading, reduced]);
  const restart = () => {
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
    elapsed.current = 0;
    setPrayerTime(0);
    setPhase(0); setReading(null); setScheduled(false); setShowSummary(false); setPaused(scene === 'oracoes');
  };
  // Ao voltar a uma demonstração depois de sair totalmente da tela, ela começa do início.
  useEffect(() => {
    if (exits > 0) restart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exits]);

  return <div ref={root} className={`v6-motion v6-motion-${scene}`} role="group" aria-label={`Demonstração: ${label}`} data-phase={step} data-running={running}>
    <div ref={composition} className="v6-motion-composition" tabIndex={scene === 'naturalidade' ? 0 : undefined}>
      {scene === 'encontros' && <>
        <div className="v6-guided-intro" data-docked={step >= 2} hidden={showSummary}><strong>Encontro Guiado</strong><p data-visible={step >= 1} aria-hidden={step < 1}>45 minutos · método Olá Aura</p></div>
        <div className="v6-method v6-guided-steps" aria-label="Fases do encontro guiado" hidden={showSummary}>
          <Piece visible={step >= 3} className="v6-method-card v6-method-welcome"><span className="v6-method-number">01</span><div><span className="v6-method-label">Início e acolhimento</span><p>O que merece sua atenção hoje?</p></div><HeartHandshake aria-hidden="true" /></Piece>
          <Piece visible={step >= 4} className="v6-method-card v6-method-depth"><span className="v6-method-number">02</span><div><span className="v6-method-label">Investigação e aprofundamento</span><p>Conectar o que se repete. Entender o que importa.</p></div><ScanSearch aria-hidden="true" /></Piece>
          <Piece visible={step >= 5} className="v6-method-card v6-method-direction"><span className="v6-method-number">03</span><div><span className="v6-method-label">Direção e fechamento</span><p>Um novo olhar. Caminhos para seguir.</p></div><Route aria-hidden="true" /></Piece>
        </div>
        {showSummary && <Piece visible className="v6-perspective"><span><Bookmark aria-hidden="true" />Síntese do encontro</span><div><p><span>O ponto de partida</span>Preciso dizer sim para não decepcionar.</p><ArrowRight aria-hidden="true" /><p><span>Uma perspectiva possível</span>Posso cuidar da relação sem abandonar minhas escolhas.</p></div><small>Seu resumo no Percurso. Continuidade no próximo encontro.</small></Piece>}
      </>}
      {scene === 'naturalidade' && <>
        <Piece visible className="v6-conversation-user"><Bubble mine time="16:24">Parece que todo mundo depende de mim pra tudo, mas ninguém nunca para pra me perguntar como eu tô.</Bubble></Piece>
        <div className="v6-conversation-turn">
          <div className="v6-typing" data-visible={running && step === 1} aria-hidden={!(running && step === 1)} aria-label="AURA digitando"><i /><i /><i /></div>
          <Piece visible={step >= 2}><Bubble time="16:25">Você tá cansada de cuidar de tudo, ou de se sentir sozinha no meio de tanta gente?</Bubble></Piece>
        </div>
        <div className="v6-conversation-turn">
          <div className="v6-typing" data-visible={running && step === 3} aria-hidden={!(running && step === 3)} aria-label="AURA digitando"><i /><i /><i /></div>
          <Piece visible={step >= 4}><Bubble time="16:25">Quero te escutar de verdade agora.</Bubble></Piece>
        </div>
        <div className="v6-conversation-turn">
          <div className="v6-typing" data-visible={running && step === 5} aria-hidden={!(running && step === 5)} aria-label="AURA digitando"><i /><i /><i /></div>
          <Piece visible={step >= 6}><div className="v6-motion-bubble v6-motion-voice"><audio ref={audio} src={voiceSample.url} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} /><div className="v6-motion-audio"><Button variant="ghost" size="icon" className="v6-motion-play" aria-label={playing ? 'Pausar voz da AURA' : 'Ouvir voz da AURA'} onClick={toggleAudio}>{playing ? <Pause /> : <Play />}</Button><Wave active={playing && !reduced} /><img src={portrait.url} alt="" /></div><div className="v6-motion-audio-meta"><span aria-label="Duração: 13 segundos">0:13</span><Button variant="ghost" size="icon" aria-label={readOpen ? 'Ocultar texto' : 'Ler mensagem'} title={readOpen ? 'Ocultar texto' : 'Ler mensagem'} aria-expanded={readOpen} onClick={() => { setReading(!readOpen); setPaused(true); }}>{readOpen ? <X aria-hidden="true" /> : <BookOpen aria-hidden="true" />}</Button></div>{audioError && <p role="alert" className="text-xs mt-2">Não foi possível ouvir agora. Tente novamente.</p>}<div className="v6-motion-reading" data-open={reading === true} aria-hidden={reading !== true}><p>Cuidar de tudo vira um hábito tão silencioso que as pessoas ao redor se acostumam a ver você de pé o tempo todo. Só que ser forte sempre não é virtude, é solidão. Me conta onde começou essa obrigação de dar conta de tudo.</p></div></div></Piece>
        </div>
      </>}
      {scene === 'praticidade' && <>
        <Piece visible className="v6-autonomy-intro"><CalendarDays /><span>Quando fica bom para você?</span></Piece>
        <Piece visible={step >= 1} className="v6-schedule-demo"><strong>Você escolhe o horário.</strong><div className="v6-demo-slot"><span>Domingo</span><strong>19:00</strong></div><Button variant="default" onClick={() => { setScheduled(!scheduled); setPaused(true); }}>{scheduled ? <><Check />Horário escolhido</> : <>Escolher este horário<ArrowRight /></>}</Button><small>Exemplo ilustrativo · não cria agendamento</small></Piece>
        <Piece visible={step >= 2} className="v6-autonomy-line"><Check /><div><strong>Conversa disponível, 24h.</strong><span>Quando você quiser conversar.</span></div></Piece>
        <Piece visible={step >= 3} className="v6-autonomy-line"><Check /><div><strong>A assinatura fica nas suas mãos.</strong><span>Gerencie ou cancele pelo aplicativo.</span></div></Piece>
      </>}
      {scene === 'oracoes' && <>
        <Piece visible className="v6-motion-prayer-cover"><img src={nightArtwork.url} alt="Pintura texturizada de uma paisagem noturna serena" loading="lazy" /></Piece>
        <Piece visible className="v6-motion-prayer-title"><span>Para esta noite</span><p>Para entregar a Deus o que ficou sem resolver hoje</p></Piece>
        <div className="v6-motion-lyrics"><p>{prayerCue?.text}</p></div>
        <Piece visible className="v6-motion-prayer-audio">
          <audio ref={audio} src={nightAudio.url} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onTimeUpdate={event => {
            const element = event.currentTarget;
            setPrayerTime(Math.min(element.currentTime, prayerPreviewEnd));
            if (element.currentTime >= prayerPreviewEnd) element.pause();
          }} />
          <Button variant="ghost" size="icon" className="v6-motion-play" aria-label={playing ? 'Pausar oração' : 'Ouvir prévia da oração'} title={playing ? 'Pausar oração' : 'Ouvir prévia da oração'} onClick={toggleAudio}>{playing ? <Pause /> : <Play />}</Button>
          <Wave active={playing && !reduced} /><span>Voz da AURA<br />Prévia · 0:18</span>
        </Piece>
        {audioError && <p role="alert" className="text-xs mt-2">Não foi possível ouvir agora. Tente novamente.</p>}
      </>}
    </div>
    <div className="v6-motion-bottom">{scene !== 'encontros' && <span>{scene === 'naturalidade' ? 'Conversa ilustrativa. Situação adaptada para preservar a privacidade.' : 'Demonstração ilustrativa'}</span>}<div className="v6-motion-controls">
      {scene === 'encontros' && <Button variant="ghost" size="icon" disabled={step < 5} aria-label={showSummary ? 'Rever as três fases' : 'Ver uma síntese do encontro'} title={showSummary ? 'Rever as três fases' : 'Ver uma síntese do encontro'} aria-expanded={showSummary} onClick={() => { setShowSummary(!showSummary); setPaused(true); }}>{showSummary ? <Route aria-hidden="true" /> : <Bookmark aria-hidden="true" />}</Button>}
      {scene !== 'oracoes' && <Button variant="ghost" size="icon" disabled={reduced} aria-label={`${paused ? 'Continuar' : 'Pausar'} demonstração: ${label}`} title={reduced ? 'Movimento reduzido ativado' : paused ? 'Continuar demonstração' : 'Pausar demonstração'} onClick={() => setPaused(!paused)}>{paused || reduced ? <Play /> : <Pause />}</Button>}
      <Button variant="ghost" size="icon" aria-label={scene === 'oracoes' ? 'Reiniciar prévia da oração' : `Reiniciar demonstração: ${label}`} title={scene === 'oracoes' ? 'Reiniciar prévia da oração' : 'Reiniciar demonstração'} onClick={restart}><RotateCcw /></Button>
    </div></div>
  </div>;
}