import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronDown, CloudMoon, Compass, Heart, Headphones, Loader2, Moon, Pause, Play, RotateCcw, RotateCw, Sprout, Sunrise, Text } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { prayerCaptionFrameAt, PRAYER_IMMERSION_DELAY, PRAYER_CAPTION_DISSOLVE_MS, type PrayerCaptionFrame } from "@/lib/prayer-player";
import { requestDegustacaoContent } from "@/lib/degustacao";
import { MovementGiftPrompt } from "@/components/movement/MovementGiftPrompt";
import { canOfferGift, readGiftState, writeGiftState } from "@/lib/movement-gift-cadence";
import { recordPracticeAudio } from "@/lib/practice-analytics";
import { getPrayerHighlight, takeRequestedPrayer, PRAYERS, PRAYER_CATEGORIES, type PrayerCategory, type PrayerTrack } from "@/lib/prayers";

const formatTime = (time: number) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`;
const iconForPrayer = (id: string) => id === "prayer-morning-presence" || id === "prayer-morning-guidance" ? Sunrise : id === "prayer-night" ? Moon : id === "prayer-restless-mind" ? CloudMoon : id === "prayer-loved-ones" || id === "prayer-gratitude" || id === "prayer-life-companions" || id === "prayer-closeness" ? Heart : id === "prayer-strength" || id === "prayer-steps" || id === "prayer-hope" || id === "prayer-flourish" ? Sprout : Compass;

export function OracoesTab({ isActive = true, isDegustacao = false, userId, profileStatus, fullName = "", isDemo = false }: { isActive?: boolean; isDegustacao?: boolean; userId?: string; profileStatus?: string | null; fullName?: string; isDemo?: boolean }) {
  const [showGift, setShowGift] = useState(false);
  // Conta orações ouvidas até o fim; o convite só surge depois, na biblioteca, sem pop-up.
  const handlePrayerEnded = (prayer: PrayerTrack) => {
    recordPracticeAudio(userId, "prayer", "audio_completed", prayer);
    if (!userId) return;
    const state = readGiftState(userId);
    const prayersCompleted = (state.prayersCompleted || 0) + 1;
    writeGiftState(userId, { prayersCompleted });
    if (canOfferGift({ status: profileStatus, isDemo, state: { ...state, prayersCompleted }, now: Date.now(), trigger: "prayer" })) setShowGift(true);
  };
  const [selectedPrayer, setSelectedPrayerState] = useState<PrayerTrack | null>(null);
  const setSelectedPrayer = (prayer: PrayerTrack | null) => {
    if (!prayer) { setSelectedPrayerState(null); return; }
    void requestDegustacaoContent("prayer", prayer.id, isDegustacao).then((ok) => { if (ok) setSelectedPrayerState(prayer); });
  };
  const [category, setCategory] = useState<PrayerCategory | "Todas">("Todas");
  const visiblePrayers = category === "Todas" ? PRAYERS : PRAYERS.filter((prayer) => prayer.category === category);
  const [highlight, setHighlight] = useState(() => getPrayerHighlight());
  const featuredPrayer = highlight.prayer;
  useEffect(() => {
    if (!isActive) return;
    // Atualizar ao entrar ou voltar ao App, sem trocar a capa durante a leitura.
    const refresh = () => { if (document.visibilityState === "visible") setHighlight(getPrayerHighlight()); };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [isActive]);
  useEffect(() => { if (!isActive) setSelectedPrayer(null); }, [isActive]);
  useEffect(() => {
    const consume = () => { const id = takeRequestedPrayer(); const prayer = id ? PRAYERS.find((p) => p.id === id) : null; if (prayer) setSelectedPrayer(prayer); };
    if (isActive) consume();
    window.addEventListener("aura:play-prayer", consume);
    return () => window.removeEventListener("aura:play-prayer", consume);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);
  return <section className="prayer-library space-y-7">
    <div className="space-y-1.5"><p className="text-xs font-semibold text-primary">Sua fé, no seu tempo</p><h2 className="font-display text-3xl leading-tight text-foreground">Um momento com Deus</h2></div>
    {showGift && userId && !selectedPrayer && <MovementGiftPrompt userId={userId} fullName={fullName} trigger="prayer" onClose={() => setShowGift(false)} />}
    {featuredPrayer && <div className="prayer-feature relative isolate -mx-5 overflow-hidden sm:mx-0 sm:rounded-lg">
      <img src={featuredPrayer.image} alt={featuredPrayer.imageAlt} width={1536} height={1024} fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
      <div className="prayer-feature-shade absolute inset-0" aria-hidden="true" />
      <div className="prayer-feature-copy relative flex min-h-[19rem] flex-col justify-end gap-3 px-6 pb-6 pt-16 sm:min-h-[22rem] sm:px-8 sm:pb-8">
        <p className="text-xs font-semibold">{highlight.label}</p>
        <h3 className="max-w-sm font-display text-3xl font-medium leading-tight sm:text-4xl">{featuredPrayer.title}</h3>
        <p className="max-w-sm text-sm leading-relaxed">{featuredPrayer.description}</p>
        <div className="mt-1 flex items-center gap-4"><Button className="gap-2 rounded-full px-5" onClick={() => setSelectedPrayer(featuredPrayer)} aria-label={`Ouvir destaque: ${featuredPrayer.title}`}><Play className="h-4 w-4" fill="currentColor" />Ouvir oração</Button><span className="text-xs">{formatTime(featuredPrayer.duration)} · Com a Aura</span></div>
      </div>
    </div>}
    <div className="space-y-4">
      <div className="space-y-3"><h3 className="font-display text-xl font-medium text-foreground">Como está seu coração hoje?</h3>
        <div role="group" aria-label="Temas das orações" className="flex flex-wrap gap-x-1 gap-y-1 border-b border-border pb-3">
          {(["Todas", ...PRAYER_CATEGORIES] as const).map((item) => <Button key={item} variant="ghost" size="sm" className={`min-h-10 rounded-none border-b-2 px-3 ${category === item ? "border-primary font-semibold text-primary" : "border-transparent font-normal text-muted-foreground"}`} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</Button>)}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3"><h4 className="font-display text-sm font-semibold text-foreground">{category === "Todas" ? "Encontre sua oração" : category}</h4><p role="status" className="text-xs tabular-nums text-muted-foreground">{visiblePrayers.length} {visiblePrayers.length === 1 ? "oração" : "orações"}</p></div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-5">{visiblePrayers.map((prayer) => {
      return <article key={prayer.id} className="min-w-0">
        <Button variant="ghost" className="group flex h-full w-full flex-col items-stretch justify-start gap-3 whitespace-normal rounded-lg p-0 text-left hover:bg-transparent" onClick={() => setSelectedPrayer(prayer)} aria-label={`Ouvir oração: ${prayer.title}`}>
          <span className="prayer-poster relative isolate block w-full overflow-hidden rounded-lg">
            <img src={prayer.image} alt={prayer.imageAlt} width={480} height={640} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
            <span className="prayer-poster-shade absolute inset-0" aria-hidden="true" />
            <span className="prayer-poster-category absolute left-3 top-3 text-xs font-medium">{prayer.category}</span>
            <span className="prayer-poster-copy absolute inset-x-0 bottom-0 flex flex-col gap-2 p-3 sm:p-5">
              <span className="block font-display text-base font-semibold leading-tight sm:text-2xl">{prayer.title}</span>
              <span className="flex items-center justify-between gap-2 text-xs font-normal"><span>{formatTime(prayer.duration)} · AURA</span><span className="prayer-poster-play flex h-8 w-8 shrink-0 items-center justify-center rounded-full" aria-hidden="true"><Play className="h-3.5 w-3.5" fill="currentColor" /></span></span>
            </span>
          </span>
          <span className="block text-xs font-normal leading-relaxed text-muted-foreground sm:text-sm">{prayer.description}</span>
        </Button>
      </article>;
    })}</div></div>
    {selectedPrayer && <PrayerPlayer key={selectedPrayer.id} prayer={selectedPrayer} onStarted={() => recordPracticeAudio(userId, "prayer", "audio_started", selectedPrayer)} onEnded={() => handlePrayerEnded(selectedPrayer)} open onOpenChange={(value) => { if (!value) setSelectedPrayer(null); }} />}
  </section>;
}

function PrayerPlayer({ prayer, open, onOpenChange, onEnded, onStarted }: { prayer: PrayerTrack; open: boolean; onEnded?: () => void; onStarted?: () => void; onOpenChange: (value: boolean) => void }) {
  const startedRef = useRef(false);
  const cues = prayer.cues;
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(prayer.duration);
  const [showText, setShowText] = useState(false);
  const [immersed, setImmersed] = useState(false);
  const [interaction, setInteraction] = useState(0);
  const [error, setError] = useState("");
  const caption = prayerCaptionFrameAt(cues, currentTime);
  const revealControls = () => { setImmersed(false); setInteraction((value) => value + 1); };
  useEffect(() => {
    if (!playing || waiting || error || !open) { setImmersed(false); return; }
    const timer = window.setTimeout(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      setImmersed(true);
    }, PRAYER_IMMERSION_DELAY);
    return () => window.clearTimeout(timer);
  }, [playing, waiting, error, open, interaction]);
  useEffect(() => {
    if (!open) { audioRef.current?.pause(); setPlaying(false); setWaiting(false); setCurrentTime(0); setError(""); }
  }, [open]);
  useEffect(() => {
    const audio = audioRef.current;
    return () => { audio?.pause(); };
  }, []);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const update = () => { if (audioRef.current) setCurrentTime(audioRef.current.currentTime); frame = requestAnimationFrame(update); };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const seek = (time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Math.max(0, Math.min(duration, time));
    audio.currentTime = next; setCurrentTime(next);
  };
  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) { audio.pause(); return; }
    setError(""); setWaiting(true);
    if (audio.error) audio.load();
    if (audio.ended) seek(0);
    try { await audio.play(); } catch { setError("Não foi possível tocar a oração. Tente novamente."); } finally { setWaiting(false); }
  };
  return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal>
    <Dialog.Overlay className="prayer-theme fixed inset-0 z-50 bg-background" />
    <Dialog.Content className="prayer-theme prayer-player fixed inset-0 z-50 flex flex-col bg-background text-foreground outline-none" data-reading={showText} data-immersed={immersed} aria-describedby="prayer-description" onPointerDown={() => setInteraction((value) => value + 1)} onKeyDown={() => setInteraction((value) => value + 1)} onClick={(event) => { if (event.target === event.currentTarget && playing) setImmersed(true); }}>
      <div className="prayer-player-scene" aria-hidden="true"><img src={prayer.image} alt="" className="prayer-player-backdrop" /><div className="prayer-player-shade" /></div>
      <p id="prayer-description" className="sr-only">Reprodução da oração {prayer.title}</p>
      <header className="prayer-controls prayer-player-header">
        {!immersed && <>
        <Button variant="ghost" size="icon" className="rounded-full" onClick={() => onOpenChange(false)} aria-label="Fechar oração" title="Fechar oração"><ChevronDown /></Button>
        </>}
        <Dialog.Title className={`prayer-title ${immersed ? "sr-only" : ""}`}>{prayer.title}</Dialog.Title>
      </header>
      {immersed ? <>
        <Button variant="ghost" className="prayer-immersion-return" onClick={revealControls} aria-label="Mostrar controles da oração" />
        <p className="prayer-immersion-clock" aria-label="Tempo decorrido">{formatTime(currentTime)}</p>
      </> : <div className="prayer-controls prayer-center-controls">
          <Button variant="ghost" size="icon" className="h-12 w-12 rounded-full" onClick={() => seek(currentTime - 10)} aria-label="Voltar 10 segundos" title="Voltar 10 segundos"><RotateCcw /></Button>
          <Button size="icon" className="prayer-main-play rounded-full" onClick={() => void togglePlay()} aria-label={playing ? "Pausar oração" : error ? "Tentar tocar novamente" : "Tocar oração"} disabled={waiting && !playing}>{waiting ? <Loader2 className="animate-spin" /> : playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</Button>
          <Button variant="ghost" size="icon" className="h-12 w-12 rounded-full" onClick={() => seek(currentTime + 10)} aria-label="Avançar 10 segundos" title="Avançar 10 segundos"><RotateCw /></Button>
      </div>}
      <footer className="prayer-player-footer">
        <PrayerCaption frame={showText ? caption : null} enabled={showText} />
        {!immersed && <div className="prayer-controls space-y-4">
          {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
          <div className="space-y-2"><Slider value={[currentTime]} min={0} max={duration} step={0.1} onValueChange={([value]) => seek(value)} aria-label="Progresso da oração" /><div className="flex justify-between text-xs tabular-nums text-muted-foreground"><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div></div>
          <div className="flex justify-center"><Button variant="ghost" size="sm" role="switch" aria-checked={showText} aria-label="Texto da oração" className="gap-2 text-xs" onClick={() => setShowText((value) => !value)}><Text className="h-4 w-4" />{showText ? "Com texto" : "Sem texto"}<span className="prayer-text-switch" data-checked={showText} aria-hidden="true" /></Button></div>
        </div>}
      </footer>
      <audio ref={audioRef} src={prayer.audioUrl} preload="metadata" onLoadedMetadata={(event) => { const value = event.currentTarget.duration; if (Number.isFinite(value)) setDuration(value); }} onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)} onPlay={() => { setPlaying(true); if (!startedRef.current) { startedRef.current = true; onStarted?.(); } }} onPause={() => setPlaying(false)} onPlaying={() => setWaiting(false)} onWaiting={() => setWaiting(true)} onCanPlay={() => setWaiting(false)} onEnded={() => { setPlaying(false); setWaiting(false); onEnded?.(); }} onError={() => { setPlaying(false); setWaiting(false); setError("Não foi possível carregar a oração. Tente novamente."); }} />
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}

// Duas camadas na mesma área: a frase anterior dissolve sem deslocar a seguinte.
function PrayerCaption({ frame, enabled }: { frame: PrayerCaptionFrame | null; enabled: boolean }) {
  const [layers, setLayers] = useState<{ current: PrayerCaptionFrame | null; previous: PrayerCaptionFrame | null }>({ current: frame, previous: null });
  const key = frame?.key ?? null;
  useEffect(() => {
    if (!enabled) { setLayers({ current: null, previous: null }); return; }
    setLayers((old) => old.current?.key === key ? old : { current: frame, previous: old.current });
    const timer = window.setTimeout(() => setLayers((old) => ({ ...old, previous: null })), PRAYER_CAPTION_DISSOLVE_MS);
    return () => window.clearTimeout(timer);
  }, [key, enabled]);
  return <div className="prayer-caption" aria-label="Texto da oração">
    {enabled && layers.previous && <p key={`old:${layers.previous.key}`} className="prayer-caption-line prayer-caption-out" aria-hidden="true">{layers.previous.words.join(" ")}</p>}
    {enabled && layers.current && <p key={layers.current.key} className="prayer-caption-line prayer-caption-current">{layers.current.words.join(" ")}</p>}
  </div>;
}
