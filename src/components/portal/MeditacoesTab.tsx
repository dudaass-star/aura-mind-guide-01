import { useEffect, useMemo, useRef, useState } from "react";
import { requestDegustacaoContent } from "@/lib/degustacao";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { supabasePortal } from "@/integrations/supabase/portal-client";
import { Headphones, Search, CheckCircle2, Play, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PortalLoadingInline } from "./shared";
import { MeditationPlayer, type MeditationTrack } from "./MeditationPlayer";
import restImage from "@/assets/meditation-sono-cinema.jpg.asset.json";
import presenceImage from "@/assets/meditation-clareza-cinema.jpg.asset.json";
import stormImage from "@/assets/meditation-tempestade-cinema.jpg.asset.json";
import muscleImage from "@/assets/meditation-muscular-cinema.jpg.asset.json";
import clarityImage from "@/assets/meditation-clareza-cinema.jpg.asset.json";
import gratitudeImage from "@/assets/meditation-gratidao-cinema.jpg.asset.json";
import breathImage from "@/assets/meditation-respiracao-cinema.jpg.asset.json";
import { reportPushConversion } from "@/lib/push-notifications";
import { reportTodayDirectionProgress } from "@/lib/today-direction";
import { recordPracticeAudio } from "@/lib/practice-analytics";

interface MeditacoesTabProps {
  userId?: string;
  isActive?: boolean;
  isDegustacao?: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  ansiedade: "Ansiedade",
  sono: "Sono",
  foco: "Foco",
  estresse: "Estresse",
  autocompaixao: "Autocompaixão",
  geral: "Geral",
  gratidao: "Gratidão",
  respiracao: "Respiração",
};

const MEDITATION_COVERS: Record<string, string> = {
  "med-ansiedade-tempestade": stormImage.url,
  "med-estresse-muscular": muscleImage.url,
  "med-foco-clareza": clarityImage.url,
  "med-gratidao-olhar": gratitudeImage.url,
  "med-respiracao-478": breathImage.url,
  "med-sono-relaxamento": restImage.url,
};

export function MeditacoesTab({ userId, isActive = true, isDegustacao = false }: MeditacoesTabProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [duration, setDuration] = useState<string>("all");
  const [selected, setSelectedState] = useState<MeditationTrack | null>(null);
  const setSelected = (track: MeditationTrack | null) => {
    if (!track) { setSelectedState(null); return; }
    void requestDegustacaoContent("meditation", track.id, isDegustacao).then((ok) => { if (ok) setSelectedState(track); });
  };
  useEffect(() => { if (!isActive) setSelected(null); }, [isActive]);
  const trackedAudios = useRef(new Set<string>());

  const recordAudioStarted = (track: MeditationTrack) => {
    const meditationId = track.id;
    if (!userId || trackedAudios.current.has(meditationId)) return;
    trackedAudios.current.add(meditationId);
    recordPracticeAudio(userId, "meditation", "audio_started", track);
    void reportPushConversion("/meu-espaco?tab=meditacoes", "first14_practice");
    reportTodayDirectionProgress(userId, "completed", "practice");
  };

  const { data: meditations, isLoading, isError, refetch } = useQuery({
    queryKey: ["portal-all-meditations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meditations")
        .select("id, title, category, duration_seconds, description")
        .eq("is_active", true)
        .order("category")
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  const { data: audios, isLoading: audioLoading, isError: audioError, refetch: refetchAudios } = useQuery({
    queryKey: ["portal-meditation-audios"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meditation_audios")
        .select("meditation_id, public_url");
      if (error) throw error;
      return data;
    },
  });

  const { data: history } = useQuery({
    queryKey: ["portal-meditation-history", userId],
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabasePortal
        .from("user_meditation_history")
        .select("meditation_id, sent_at")
        .eq("user_id", userId)
        .order("sent_at", { ascending: false })
        .limit(500);
      if (error) return [];
      return data || [];
    },
    enabled: !!userId,
  });

  const audioMap = useMemo(
    () => new Map((audios || []).map((a: any) => [a.meditation_id, a.public_url])),
    [audios],
  );
  const heardSet = useMemo(
    () => new Set((history || []).map((h: any) => h.meditation_id)),
    [history],
  );
  const withAudio = useMemo(
    () => (meditations || []).filter((m: any) => audioMap.has(m.id)),
    [meditations, audioMap],
  );

  const allCategories = useMemo(
    () => Array.from(new Set(withAudio.map((m: any) => (m.category || "geral").toLowerCase()))),
    [withAudio],
  );

  // Sugeridas pra você: prioriza categoria mais ouvida; preenche com não ouvidas.
  const suggested = useMemo(() => {
    if (!userId || withAudio.length === 0) return [];
    const countByCat: Record<string, number> = {};
    for (const m of withAudio) {
      if (!heardSet.has(m.id)) continue;
      const c = (m.category || "geral").toLowerCase();
      countByCat[c] = (countByCat[c] || 0) + 1;
    }
    const preferredCat = Object.entries(countByCat).sort((a, b) => b[1] - a[1])[0]?.[0];
    const notHeard = withAudio.filter((m: any) => !heardSet.has(m.id));
    const pool = preferredCat
      ? notHeard.filter((m: any) => (m.category || "geral").toLowerCase() === preferredCat)
      : notHeard;
    const merged = pool.length >= 3
      ? pool
      : [...pool, ...notHeard.filter((m: any) => !pool.includes(m))];
    return merged.slice(0, 3);
  }, [withAudio, heardSet, userId]);

  if (isLoading || audioLoading) return <PortalLoadingInline />;
  if (isError || audioError) return <div className="space-y-3 py-8 text-center"><p className="text-sm text-muted-foreground">Não foi possível carregar as meditações.</p><Button variant="ghost" className="meditation-moment" onClick={() => { void refetch(); void refetchAudios(); }}>Tentar novamente</Button></div>;

  if (withAudio.length === 0) {
    return (
      <EmptyState
        icon={Headphones}
        title="Nenhuma meditação disponível"
        description="As meditações estarão disponíveis em breve!"
      />
    );
  }

  const q = query.trim().toLowerCase();
  const filtered = withAudio.filter((m: any) => {
    const cat = (m.category || "geral").toLowerCase();
    if (category !== "all" && cat !== category) return false;
    const mins = Math.round((m.duration_seconds || 0) / 60);
    if (duration === "short" && mins > 5) return false;
    if (duration === "medium" && (mins <= 5 || mins > 12)) return false;
    if (duration === "long" && mins <= 12) return false;
    if (q) {
      const haystack = `${m.title || ""} ${m.description || ""} ${cat}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const featured = suggested.find((m) => (m.category || "").toLowerCase() === "sono")
    || withAudio.find((m) => (m.category || "").toLowerCase() === "sono") || suggested[0] || withAudio[0];
  const imageFor = (m: MeditationTrack) => MEDITATION_COVERS[m.id] || presenceImage.url;
  const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  const card = (m: MeditationTrack) => <article key={m.id} className="min-w-0">
    <Button variant="ghost" className="group flex h-full w-full flex-col items-stretch justify-start gap-3 whitespace-normal rounded-lg p-0 text-left hover:bg-transparent" onClick={() => setSelected(m)} aria-label={`Ouvir ${m.title}`}>
      <span className="prayer-poster relative isolate block w-full overflow-hidden rounded-lg">
        <img src={imageFor(m)} alt={`Capa de ${m.title}`} width={1024} height={1536} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
        <span className="prayer-poster-shade absolute inset-0" aria-hidden="true" />
        <span className="prayer-poster-category absolute left-3 top-3 text-xs font-medium">{CATEGORY_LABELS[(m.category || "geral").toLowerCase()] || m.category}</span>
        <span className="prayer-poster-copy absolute inset-x-0 bottom-0 flex flex-col gap-2 p-3 sm:p-5">
          <span className="block font-display text-base font-semibold leading-tight sm:text-2xl">{m.title}</span>
          <span className="flex items-center justify-between gap-2 text-xs font-normal"><span>{formatTime(m.duration_seconds || 0)} · AURA</span><span className="prayer-poster-play flex h-8 w-8 shrink-0 items-center justify-center rounded-full" aria-hidden="true"><Play className="h-3.5 w-3.5" fill="currentColor" /></span></span>
        </span>
      </span>
      {m.description && <span className="block text-xs font-normal leading-relaxed text-muted-foreground sm:text-sm">{m.description}</span>}
      {heardSet.has(m.id) && <span className="inline-flex items-center gap-1 text-xs text-primary"><CheckCircle2 className="h-3 w-3" /> já ouvi</span>}
    </Button>
  </article>;

  return <section className="prayer-library meditations-theme space-y-7">
    <div className="space-y-2"><p className="flex items-center gap-2 text-xs font-semibold text-primary"><Headphones className="h-4 w-4" /> Um momento para você</p><h2 className="font-display text-3xl leading-tight text-foreground">Respire. O resto pode esperar.</h2><p className="text-sm text-muted-foreground">Encontre uma pausa que combine com o seu momento.</p></div>
    {featured && <div className="prayer-feature relative isolate -mx-5 overflow-hidden sm:mx-0 sm:rounded-lg">
      <img src={imageFor(featured)} width={1024} height={1536} alt={`Capa de ${featured.title}`} fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
      <div className="prayer-feature-shade absolute inset-0" aria-hidden="true" />
      <div className="prayer-feature-copy relative flex min-h-[19rem] flex-col justify-end gap-3 px-6 pb-6 pt-16 sm:min-h-[22rem] sm:px-8 sm:pb-8">
        <p className="text-xs font-semibold">Sua pausa de hoje</p>
        <h3 className="max-w-sm font-display text-3xl font-medium leading-tight sm:text-4xl">{featured.title}</h3>
        {featured.description && <p className="max-w-sm text-sm leading-relaxed">{featured.description}</p>}
        <div className="mt-1 flex items-center gap-4"><Button className="gap-2 rounded-full px-5" onClick={() => setSelected(featured)} aria-label={`Ouvir destaque: ${featured.title}`}><Play className="h-4 w-4" fill="currentColor" />Ouvir meditação</Button><span className="text-xs">{formatTime(featured.duration_seconds || 0)} · Com a Aura</span></div>
      </div>
    </div>}
    <div className="space-y-3"><h3 className="font-display text-xl font-medium text-foreground">Como você quer se sentir?</h3>
      <div role="group" aria-label="Temas das meditações" className="flex flex-wrap gap-x-1 gap-y-1 border-b border-border pb-3">
        {["all", ...allCategories].map((item) => <Button key={item} variant="ghost" size="sm" className={`min-h-10 rounded-none border-b-2 px-3 ${category === item ? "border-primary font-semibold text-primary" : "border-transparent font-normal text-muted-foreground"}`} aria-pressed={category === item} onClick={() => setCategory(item)}>{item === "all" ? "Todas" : CATEGORY_LABELS[item] || item}</Button>)}
      </div>
    </div>
    {suggested.length > 0 && category === "all" && !query && duration === "all" && <section className="space-y-3" aria-label="Sugeridas pra você"><h3 className="flex items-center gap-2 text-base font-semibold text-foreground"><Sparkles className="h-4 w-4 text-primary" /> Sugeridas pra você</h3><div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-5">{suggested.filter((m) => m.id !== featured?.id).map(card)}</div></section>}
    <section className="space-y-4" aria-label="Biblioteca de meditações">
      <div className="flex items-center justify-between gap-3"><h3 className="font-display text-sm font-semibold text-foreground">Encontre sua meditação</h3><span role="status" className="text-xs tabular-nums text-muted-foreground">{filtered.length} {filtered.length === 1 ? "prática" : "práticas"}</span></div>
      <details className="meditation-library-filters"><summary className="cursor-pointer text-xs text-muted-foreground">Buscar e filtrar por duração</summary><div className="mt-3 space-y-3">
      <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[hsl(220_12%_42%)]" /><Input aria-label="Buscar meditação" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar meditação..." className="bg-card pl-9" /></div>
      <div className="grid grid-cols-2 gap-2">
        <Select value={category} onValueChange={setCategory}><SelectTrigger aria-label="Categoria" className="min-w-0 bg-card text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas categorias</SelectItem>{allCategories.map((c) => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c] || c}</SelectItem>)}</SelectContent></Select>
        <Select value={duration} onValueChange={setDuration}><SelectTrigger aria-label="Duração" className="min-w-0 bg-card text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Qualquer duração</SelectItem><SelectItem value="short">Até 5 min</SelectItem><SelectItem value="medium">5–12 min</SelectItem><SelectItem value="long">Mais de 12 min</SelectItem></SelectContent></Select>
      </div>
      </div></details>
      {filtered.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-5">{filtered.map(card)}</div> : <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma meditação corresponde aos filtros.</p>}
    </section>
    {selected && isActive && audioMap.get(selected.id) && <MeditationPlayer key={selected.id} track={selected} src={audioMap.get(selected.id)} image={imageFor(selected)} onClose={() => setSelected(null)} onPlay={() => recordAudioStarted(selected)} onEnded={() => recordPracticeAudio(userId, "meditation", "audio_completed", selected)} />}
  </section>;
}
