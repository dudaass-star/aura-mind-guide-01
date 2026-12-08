import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronDown, Loader2, Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { canImmerseMeditation, MEDITATION_IMMERSION_DELAY } from "@/lib/meditation-player-state";

export interface MeditationTrack {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  duration_seconds: number | null;
}

const formatTime = (value: number) => {
  const time = Number.isFinite(value) ? Math.max(0, value) : 0;
  return `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`;
};

export function MeditationPlayer({ track, src, image, onClose, onPlay, onEnded }: {
  track: MeditationTrack;
  src: string;
  image: string;
  onClose: () => void;
  onPlay: () => void;
  onEnded?: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(track.duration_seconds || 0);
  const [error, setError] = useState("");
  const [immersed, setImmersed] = useState(false);
  const [interaction, setInteraction] = useState(0);
  const revealControls = () => { setImmersed(false); setInteraction((value) => value + 1); };
  useEffect(() => {
    if (!canImmerseMeditation(playing, waiting, error)) { setImmersed(false); return; }
    const timer = window.setTimeout(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      setImmersed(true);
    }, MEDITATION_IMMERSION_DELAY);
    return () => window.clearTimeout(timer);
  }, [playing, waiting, error, interaction]);
  useEffect(() => {
    const audio = audioRef.current;
    return () => { audio?.pause(); };
  }, []);
  const seek = (value: number) => {
    const audio = audioRef.current;
    if (!audio || !duration || audio.readyState === 0) return;
    audio.currentTime = Math.max(0, Math.min(duration, value));
    setTime(audio.currentTime);
  };
  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) { audio.pause(); return; }
    setError(""); setWaiting(true);
    if (audio.error) audio.load();
    if (audio.ended) seek(0);
    try { await audio.play(); } catch { setError("Não foi possível tocar. Tente novamente."); } finally { setWaiting(false); }
  };
  const close = () => { audioRef.current?.pause(); onClose(); };

  return <Dialog.Root open onOpenChange={(open) => { if (!open) close(); }}><Dialog.Portal>
    <Dialog.Overlay className="meditation-player-theme fixed inset-0 z-50 bg-background" />
    <Dialog.Content className="prayer-player meditation-player-theme meditation-player fixed inset-0 z-50 flex flex-col bg-background text-foreground outline-none" data-immersed={immersed} aria-describedby="meditation-player-description" onPointerDown={() => setInteraction((value) => value + 1)} onKeyDown={() => setInteraction((value) => value + 1)} onClick={(event) => { if (event.target === event.currentTarget && canImmerseMeditation(playing, waiting, error)) setImmersed(true); }}>
      <div className="prayer-player-scene" aria-hidden="true"><img src={image} alt="" className="prayer-player-backdrop" /><div className="prayer-player-shade" /></div>
      <Dialog.Description id="meditation-player-description" className="sr-only">Reprodução da meditação {track.title}</Dialog.Description>
      <header className="prayer-controls prayer-player-header">
        {!immersed && <Button size="icon" variant="ghost" className="rounded-full" onClick={close} aria-label="Fechar meditação" title="Fechar meditação"><ChevronDown /></Button>}
        <Dialog.Title className={`prayer-title ${immersed ? "sr-only" : ""}`}>{track.title}</Dialog.Title>
      </header>
      {immersed ? <>
        <Button variant="ghost" className="prayer-immersion-return" onClick={revealControls} aria-label="Mostrar controles da meditação" />
        <p className="prayer-immersion-clock" aria-label="Tempo decorrido">{formatTime(time)}</p>
      </> : <>
        <div className="prayer-controls prayer-center-controls">
          <Button size="icon" variant="ghost" className="h-12 w-12" onClick={() => seek(time - 10)} aria-label="Voltar 10 segundos" title="Voltar 10 segundos"><RotateCcw /></Button>
          <Button size="icon" className="prayer-main-play rounded-full" onClick={() => void toggle()} disabled={waiting && !playing} aria-label={playing ? "Pausar meditação" : "Tocar meditação"}>{waiting ? <Loader2 className="animate-spin" /> : playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</Button>
          <Button size="icon" variant="ghost" className="h-12 w-12" onClick={() => seek(time + 10)} aria-label="Avançar 10 segundos" title="Avançar 10 segundos"><RotateCw /></Button>
        </div>
        <footer className="prayer-controls prayer-player-footer space-y-4">
          {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
          <Slider value={[time]} min={0} max={duration || 1} step={0.1} disabled={!duration} onValueChange={([value]) => seek(value)} aria-label="Progresso da meditação" />
          <div className="flex justify-between text-xs tabular-nums text-muted-foreground"><span>{formatTime(time)}</span><span>{formatTime(duration)}</span></div>
        </footer>
      </>}
      <audio ref={audioRef} src={src} preload="metadata" onLoadedMetadata={(event) => { const value = event.currentTarget.duration; if (Number.isFinite(value)) setDuration(value); }} onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)} onPlay={() => { setPlaying(true); onPlay(); }} onPause={() => setPlaying(false)} onWaiting={() => setWaiting(true)} onPlaying={() => setWaiting(false)} onCanPlay={() => setWaiting(false)} onEnded={() => { setPlaying(false); setWaiting(false); onEnded?.(); }} onError={() => { setPlaying(false); setWaiting(false); setError("Não foi possível carregar a meditação. Tente novamente."); }} />
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}