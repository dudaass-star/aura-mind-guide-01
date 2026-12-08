import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { CheckCheck, Pause, Play, RotateCcw, CalendarDays, Check, ArrowRight, ScanSearch, HeartHandshake, Route } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import portrait from '@/assets/aura-fundo-lavanda.png.asset.json';
import voiceSample from '@/assets/cuidar-tambem-de-voce.mp3.asset.json';
import prayerArtwork from '@/assets/prayer-love-cinema.webp.asset.json';
import prayerAudio from '@/assets/prayer-loved-ones-audio.asset.json';
import prayerCues from '@/lib/prayer-loved-ones-cues.json';
import { prayerCaptionAt } from '@/lib/prayer-player';
import { v6DemoPhase } from '@/lib/v6-demo-timing';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';

export type V6Scene = 'naturalidade' | 'praticidade' | 'encontros' | 'oracoes';
const previewCues = prayerCues.slice(0, 4);
const prayerPreviewEnd = previewCues[previewCues.length - 1].end;
const formatPrayerTime = (time: number) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

function Piece({ visible, children, className = '' }: { visible: boolean; children: ReactNode; className?: string }) {
  return <div className={`v6-motion-piece ${className}`} data-visible={visible} aria-hidden={!visible}>{children}</div>;
}

function Bubble({ children, mine = false, time }: { children: ReactNode; mine?: boolean; time: string }) {
  return <div className={`v6-motion-bubble ${mine ? 'v6-motion-mine' : ''}`}>
    <p>{children}</p><span className="v6-motion-receipt">{time}{mine && <CheckCheck aria-hidden="true" />}</span>
  </div>;
}

function Wave({ progress }: { progress: number }) {
  const clipId = useId();
  const heights = [3, 5, 8, 12, 17, 14, 9, 6, 10, 18, 22, 16, 11, 7, 4, 6, 12, 19, 16, 10, 7, 11, 17, 21, 15, 8, 5, 9, 14, 18, 12, 7, 4, 6, 10, 13, 8, 5, 3, 2];
  const bars = heights.map((height, index) => <line key={index} x1={index * 5 + 2} x2={index * 5 + 2} y1={(24 - height) / 2} y2={(24 + height) / 2} />);
  return <svg className="v6-voice-wave" viewBox="0 0 200 24" preserveAspectRatio="none" aria-hidden="true">
    <defs><clipPath id={clipId}><rect width={Math.min(1, Math.max(0, progress)) * 200} height="24" /></clipPath></defs>
    <g className="v6-voice-wave-pending">{bars}</g>
    <g clipPath={`url(#${clipId})`}>{bars}</g>
  </svg>;
}

// Composição ilustrativa com elementos do App, sem fingir uma gravação ou resultado de cliente.
export default function V6ProductMotion({ scene, label }: { scene: V6Scene; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  const composition = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [prayerTime, setPrayerTime] = useState(0);
  const [voiceTime, setVoiceTime] = useState(0);
  const [voiceDuration, setVoiceDuration] = useState(13);
  const elapsed = useRef(0);
  const [inView, setInView] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [phase, setPhase] = useState(0);
  const [scheduled, setScheduled] = useState(false);
  const [reading, setReading] = useState<boolean | null>(null);
  const [exits, setExits] = useState(0);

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
  const prayerCaption = prayerTime === 0 ? previewCues[0].text : prayerCaptionAt(previewCues, Math.max(previewCues[0].start, prayerTime));
  const seekPrayer = (value: number) => {
    const element = audio.current;
    if (!element) return;
    const next = Math.max(0, Math.min(value, prayerPreviewEnd));
    element.currentTime = next;
    setPrayerTime(next);
  };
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
    if (!running) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      elapsed.current += now - last;
      last = now;
      setPhase(v6DemoPhase(scene, elapsed.current));
    }, 100);
    return () => window.clearInterval(timer);
  }, [running, scene]);

  const step = reduced ? (scene === 'praticidade' ? 4 : 5) : phase;
  const readOpen = reading === true;
  const restart = () => {
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
    elapsed.current = 0;
    setPrayerTime(0);
    setVoiceTime(0);
    setPhase(0); setReading(null); setScheduled(false); setPaused(false);
  };
  // Ao voltar a uma demonstração depois de sair totalmente da tela, ela começa do início.
  useEffect(() => {
    if (exits > 0) restart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exits]);

  return <div ref={root} className={`v6-motion v6-motion-${scene}`} role="group" aria-label={`Demonstração: ${label}`} data-phase={step} data-running={running}>
    {scene === 'oracoes' && <div className="v6-prayer-backdrop" data-visible={step >= 2} aria-hidden="true"><img src={prayerArtwork.url} alt="" loading="lazy" /><div className="v6-prayer-shade" /></div>}
    <div ref={composition} className="v6-motion-composition">
      {scene === 'encontros' && <>
        <div className="v6-guided-intro" data-docked={step >= 2}><strong>Encontro Guiado</strong><p data-visible={step >= 1} aria-hidden={step < 1}>45 minutos · método Olá Aura</p></div>
        <div className="v6-method v6-guided-steps" aria-label="Fases do encontro guiado">
          <Piece visible={step >= 3} className="v6-method-card v6-method-welcome"><span className="v6-method-number">01</span><div><span className="v6-method-label">Início e acolhimento</span><p>O que merece sua atenção hoje?</p></div><HeartHandshake aria-hidden="true" /></Piece>
          <Piece visible={step >= 4} className="v6-method-card v6-method-depth"><span className="v6-method-number">02</span><div><span className="v6-method-label">Investigação e aprofundamento</span><p>Conectar o que se repete. Entender o que importa.</p></div><ScanSearch aria-hidden="true" /></Piece>
          <Piece visible={step >= 5} className="v6-method-card v6-method-direction"><span className="v6-method-number">03</span><div><span className="v6-method-label">Direção e fechamento</span><p>Um novo olhar. Caminhos para seguir.</p></div><Route aria-hidden="true" /></Piece>
        </div>
      </>}
      {scene === 'naturalidade' && <>
        <div className="v6-guided-intro v6-listening-intro" data-docked={step >= 2}><strong>Escuta Real</strong><p data-visible={step >= 1} aria-hidden={step < 1}>Sem respostas prontas · No seu ritmo</p></div>
        <div className="v6-listening-dialogue" data-reading={readOpen}>
        <Piece visible={step >= 3} className="v6-conversation-user"><Bubble mine time="16:24">Parece que todo mundo depende de mim pra tudo, mas ninguém nunca para pra me perguntar como eu tô.</Bubble></Piece>
        <div className="v6-conversation-turn">
          <Piece visible={step >= 4}><Bubble time="16:25">Você tá cansada de cuidar de tudo, ou de se sentir sozinha no meio de tanta gente?</Bubble></Piece>
        </div>
        <p className="v6-listening-transcript" hidden={!readOpen}>Cuidar de tudo vira um hábito tão silencioso que as pessoas ao redor se acostumam a ver você de pé o tempo todo. Só que ser forte sempre não é virtude, é solidão. Me conta onde começou essa obrigação de dar conta de tudo.</p>
        <Piece visible={step >= 5} className="v6-listening-voice">
          <div className="v6-voice-capsule" data-playing={playing}>
            <audio ref={audio} src={voiceSample.url} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onLoadedMetadata={event => {
              const duration = event.currentTarget.duration;
              if (Number.isFinite(duration) && duration > 0) setVoiceDuration(duration);
            }} onTimeUpdate={event => setVoiceTime(event.currentTarget.currentTime)} />
            <div className="v6-voice-capsule-main">
              <Button variant="ghost" size="icon" className="v6-voice-capsule-play" aria-label={playing ? 'Pausar voz da AURA' : 'Ouvir voz da AURA'} title={playing ? 'Pausar voz da AURA' : 'Ouvir voz da AURA'} onClick={toggleAudio}>{playing ? <Pause /> : <Play />}</Button>
              <img className="v6-voice-capsule-avatar" src={portrait.url} alt="Aura" />
              <div className="v6-voice-track">
                <Wave progress={voiceTime / voiceDuration} />
                <input type="range" min={0} max={voiceDuration} step={0.05} value={Math.min(voiceTime, voiceDuration)} aria-label="Posição da mensagem de voz" onChange={event => {
                  const element = audio.current;
                  if (!element || element.readyState === 0) return;
                  const next = Number(event.currentTarget.value);
                  element.currentTime = next;
                  setVoiceTime(next);
                }} />
              </div>
              <span className="v6-voice-capsule-time">{`0:${String(voiceTime > 0 ? Math.floor(voiceTime) : Math.round(voiceDuration)).padStart(2, '0')}`}</span>
            </div>
            <div className="v6-voice-capsule-meta">
              <Button variant="ghost" size="sm" aria-expanded={readOpen} onClick={() => { setReading(!readOpen); setPaused(true); }}>{readOpen ? 'Ocultar texto' : 'Ler mensagem'}</Button>
            </div>
            {audioError && <p role="alert" className="text-xs mt-2">Não foi possível ouvir agora. Tente novamente.</p>}
          </div>
        </Piece>
        </div>
      </>}
      {scene === 'praticidade' && <>
        <div className="v6-guided-intro v6-scheduling-intro" data-docked={step >= 2}><strong>No seu tempo</strong><p data-visible={step >= 1} aria-hidden={step < 1}>Sua rotina · Suas escolhas</p></div>
        <div className="v6-scheduling-moment" data-reserved={scheduled}>
          <Piece visible={step >= 3} className="v6-scheduling-slot"><CalendarDays aria-hidden="true" /><span>Domingo <span>·</span> <strong>20:30</strong></span></Piece>
          <Piece visible={step >= 4} className="v6-scheduling-action"><Button variant="default" className="v6-scheduling-reserve" disabled={scheduled || step < 4} onClick={() => { setScheduled(true); setPaused(true); }}>{scheduled ? <>Reservado para você<Check aria-hidden="true" /></> : <>Reservar este momento<ArrowRight aria-hidden="true" /></>}</Button></Piece>
          <div className="v6-scheduling-reply" aria-live="polite">{scheduled && <Bubble time="20:30">Combinado. No domingo eu te espero aqui, sem pressa.</Bubble>}</div>
        </div>
      </>}
      {scene === 'oracoes' && <>
        <div className="v6-guided-intro v6-prayer-intro" data-dismissed={step >= 3} aria-hidden={step >= 3}><strong>Pausa e Oração</strong><p data-visible={step >= 1} aria-hidden={step < 1 || step >= 3}>Na voz da AURA · No seu momento</p></div>
        <div className="v6-prayer-experience">
        <Piece visible={step >= 3} className="v6-motion-prayer-title"><p>Por quem eu amo</p></Piece>
        <Piece visible={step >= 4} className="v6-motion-lyrics"><p key={prayerCaption}>{prayerCaption}</p></Piece>
        <Piece visible={step >= 5} className="v6-motion-prayer-audio">
          <div className="v6-prayer-player" data-playing={playing}>
          <audio ref={audio} src={prayerAudio.url} preload="none" onError={() => { setPlaying(false); setAudioError(true); }} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onTimeUpdate={event => {
            const element = event.currentTarget;
            setPrayerTime(Math.min(element.currentTime, prayerPreviewEnd));
            if (element.currentTime >= prayerPreviewEnd) element.pause();
          }} />
          <Button variant="default" size="icon" className="v6-prayer-play" aria-label={playing ? 'Pausar oração' : 'Ouvir prévia da oração'} title={playing ? 'Pausar oração' : 'Ouvir prévia da oração'} onClick={toggleAudio}>{playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</Button>
          <div className="v6-prayer-progress">
            <span aria-label="Tempo decorrido da prévia">{formatPrayerTime(prayerTime)}</span>
            <Slider value={[prayerTime]} min={0} max={prayerPreviewEnd} step={0.1} onValueChange={([value]) => seekPrayer(value)} aria-label="Progresso da prévia da oração" />
            <span>Prévia · {Math.ceil(prayerPreviewEnd)} s</span>
          </div>
          {audioError && <p role="alert" className="text-xs mt-2">Não foi possível ouvir agora. Tente novamente.</p>}
          </div>
        </Piece>
        </div>
      </>}
    </div>
    <div className="v6-motion-bottom"><div className="v6-motion-controls">
      {scene !== 'oracoes' && <Button variant="ghost" size="icon" disabled={reduced} aria-label={`${paused ? 'Continuar' : 'Pausar'} demonstração: ${label}`} title={reduced ? 'Movimento reduzido ativado' : paused ? 'Continuar demonstração' : 'Pausar demonstração'} onClick={() => setPaused(!paused)}>{paused || reduced ? <Play /> : <Pause />}</Button>}
      <Button variant="ghost" size="icon" aria-label={scene === 'oracoes' ? 'Reiniciar prévia da oração' : `Reiniciar demonstração: ${label}`} title={scene === 'oracoes' ? 'Reiniciar prévia da oração' : 'Reiniciar demonstração'} onClick={restart}><RotateCcw /></Button>
    </div></div>
  </div>;
}