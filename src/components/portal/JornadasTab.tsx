import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { journeyEpisodePath } from "@/lib/journey-navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { journeyArtwork } from "@/lib/journey-artwork";
import { journeyReadingContinuation, journeyReadingLabel } from "@/lib/journey-reading";
import { ArrowRight, BookOpen, Check, LockKeyhole, Loader2, Pause, Play, RotateCcw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabasePortal } from "@/integrations/supabase/portal-client";

type JornadasTabProps = {
  userId: string;
  profile: {
    current_journey_id?: string | null;
    current_episode?: number | null;
    journeys_completed?: number | null;
    journey_paused?: boolean | null;
    journey_selected_goal?: string | null;
  } | null | undefined;
  onJourneyChanged: () => void;
};

export function JornadasTab({ userId, profile, onJourneyChanged }: JornadasTabProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const expandedJourneyId = searchParams.get("journey");
  const setExpandedJourneyId = (journeyId: string | null) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (journeyId) next.set("journey", journeyId);
      else next.delete("journey");
      return next;
    }, { replace: true });
  };
  const [pendingJourneyId, setPendingJourneyId] = useState<string | null>(null);
  const currentJourneyId = profile?.current_journey_id ?? null;
  const currentEpisode = profile?.current_episode ?? 0;
  const journeyPaused = profile?.journey_paused ?? false;
  const [selectedGoal, setSelectedGoal] = useState(profile?.journey_selected_goal || "");

  const { data: journeys = [], isLoading: loadingJourneys } = useQuery({
    queryKey: ["portal-content-journeys"],
    queryFn: async () => {
      const { data, error } = await supabasePortal
        .from("content_journeys")
        .select("id,title,description,topic,total_episodes,is_active")
        .order("title");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: history = [], isLoading: loadingHistory } = useQuery({
    queryKey: ["portal-journey-history", userId],
    queryFn: async () => {
      const { data, error } = await supabasePortal
        .from("user_journey_history")
        .select("journey_id,completed_at,status")
        .eq("user_id", userId)
        .eq("status", "completed")
        .order("completed_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: Boolean(userId),
  });

  const completedIds = useMemo(() => Array.from(new Set(history.map((item) => item.journey_id))), [history]);

  const { data: episodeProgress = [], isLoading: loadingProgress, isError: progressError } = useQuery({
    queryKey: ["portal-journey-progress", userId],
    queryFn: async () => {
      const { data, error } = await supabasePortal.from("journey_episode_progress")
        .select("episode_id,journey_id,status,progress_percent,reflection_text,last_read_at,opened_at")
        .eq("user_id", userId);
      if (error) throw error;
      return data || [];
    },
    enabled: Boolean(userId),
  });

  const { data: releasedEpisodes = [], isLoading: loadingEpisodes } = useQuery({
    queryKey: ["portal-journey-episodes", currentJourneyId, currentEpisode],
    queryFn: async () => {
      if (!currentJourneyId) return [];
      const { data, error } = await supabasePortal
        .from("journey_episodes")
        .select("id,episode_number,title,stage_title")
        .eq("journey_id", currentJourneyId)
        .lte("episode_number", currentEpisode)
        .order("episode_number");
      if (error) throw error;
      return data ?? [];
    },
    enabled: Boolean(currentJourneyId),
  });

  const { data: detailEpisodes = [], isLoading: loadingDetailEpisodes, isError: detailError } = useQuery({
    queryKey: ["portal-journey-detail", expandedJourneyId],
    queryFn: async () => {
      const { data, error } = await supabasePortal.from("journey_episodes")
        .select("id,journey_id,episode_number,title,stage_title")
        .eq("journey_id", expandedJourneyId!).order("episode_number");
      if (error) throw error;
      return data ?? [];
    },
    enabled: Boolean(expandedJourneyId),
  });

  const currentJourney = journeys.find((journey) => journey.id === currentJourneyId) ?? null;
  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);
  const completedJourneys = completedIds
    .map((journeyId) => {
      const latestCompletion = history.find((item) => item.journey_id === journeyId);
      return { ...latestCompletion, journey_id: journeyId, journey: journeys.find((journey) => journey.id === journeyId) };
    })
    .filter((item) => item.journey);
  const goalTopics: Record<string, string[]> = {
    Ansiedade: ["ansiedade"], Autoconfiança: ["autoestima"], Relações: ["relacionamentos"],
    Trabalho: ["estresse_trabalho", "Procrastinação"], Mudanças: ["medo_mudanca", "luto"], Emoções: ["inteligencia_emocional"],
  };
  const availableJourneys = journeys
    .filter((journey) => journey.is_active && journey.id !== currentJourneyId && !completedSet.has(journey.id))
    .sort((a, b) => Number(goalTopics[selectedGoal]?.includes(b.topic) || false) - Number(goalTopics[selectedGoal]?.includes(a.topic) || false));
  const completedCurrentCount = episodeProgress.filter((item) => item.journey_id === currentJourneyId && item.status === "completed").length;
  const progress = currentJourney ? Math.min(100, Math.round((completedCurrentCount / currentJourney.total_episodes) * 100)) : 0;
  const continuation = journeyReadingContinuation(releasedEpisodes, episodeProgress);
  const detailJourney = journeys.find((journey) => journey.id === expandedJourneyId);
  const lastReadId = [...episodeProgress].filter((row) => row.journey_id === expandedJourneyId && (row.last_read_at || row.opened_at))
    .sort((a, b) => Date.parse(b.last_read_at || b.opened_at!) - Date.parse(a.last_read_at || a.opened_at!))[0]?.episode_id;

  const chooseJourney = useMutation({
    mutationFn: async (journeyId: string) => {
      const { data, error } = await supabasePortal.functions.invoke("choose-next-journey", {
        body: { journey_id: journeyId, goal: selectedGoal || null },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message || "Não foi possível começar esta jornada");
    },
    onSuccess: () => {
      setPendingJourneyId(null);
      onJourneyChanged();
    },
  });

  const pauseJourney = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabasePortal.functions.invoke("manage-portal-journey", { body: { action: journeyPaused ? "resume" : "pause" } });
      if (error || data?.error) throw new Error(data?.error || error?.message || "Não foi possível atualizar a jornada");
    },
    onSuccess: onJourneyChanged,
  });

  const requestJourneyChange = (journeyId: string) => {
    if (currentJourneyId || completedSet.has(journeyId)) {
      setPendingJourneyId(journeyId);
      return;
    }
    chooseJourney.mutate(journeyId);
  };

  if (loadingJourneys || loadingHistory || loadingEpisodes || loadingProgress) {
    return <div className="flex min-h-56 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;
  }

  if (progressError) return <p role="alert" className="py-8 text-center text-muted-foreground">Não foi possível carregar seu progresso. Tente abrir Jornadas novamente.</p>;

  const poster = (journey: typeof journeys[number], label: string) => <article key={journey.id} className="min-w-0">
    <Button variant="ghost" className="journey-poster-button group h-auto w-full flex-col items-stretch gap-3 whitespace-normal p-0 text-left hover:bg-transparent" onClick={() => setExpandedJourneyId(journey.id)} aria-label={`Ver jornada: ${journey.title}`}>
      <span className="prayer-poster journey-poster relative isolate block w-full overflow-hidden rounded-lg">
        <img src={journeyArtwork(journey.id)} alt="" width={1024} height={1536} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
        <span className="prayer-poster-shade absolute inset-0" aria-hidden="true" />
        <span className="prayer-poster-category absolute left-3 top-3 text-xs font-medium">{label}</span>
        <span className="prayer-poster-copy absolute inset-x-0 bottom-0 flex flex-col gap-3 p-3 sm:p-5">
          <span className="font-display text-lg font-semibold leading-tight sm:text-2xl">{journey.title}</span>
          <span className="flex items-center justify-between text-xs font-normal"><span>{journey.total_episodes} episódios</span><BookOpen className="h-4 w-4" /></span>
        </span>
      </span>
      <span className="text-xs font-normal leading-relaxed text-muted-foreground sm:text-sm">{journey.description}</span>
    </Button>
  </article>;

  return (
    <div className="portal-area-page prayer-library journey-library space-y-7">
      <header className="space-y-1.5"><p className="text-xs font-semibold text-primary">Um tema, novos caminhos</p><h2 className="font-display text-3xl leading-tight">Suas jornadas</h2><p className="max-w-lg text-sm leading-relaxed text-muted-foreground">Explore um assunto por vez, com espaço para ler, refletir e conversar com a AURA.</p></header>
      {currentJourney && <section className="prayer-feature journey-feature relative isolate overflow-hidden rounded-lg">
        <img src={journeyArtwork(currentJourney.id)} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="prayer-feature-shade absolute inset-0" aria-hidden="true" />
        <div className="prayer-feature-copy relative flex min-h-80 flex-col justify-end gap-3 p-6 sm:min-h-96 sm:p-8">
          <p className="text-xs font-semibold">{journeyPaused ? "Pausada no seu ponto" : "Continue de onde parou"}</p>
          <h3 className="max-w-md font-display text-3xl font-medium leading-tight sm:text-4xl">{currentJourney.title}</h3>
          <div className="max-w-sm space-y-2"><span className="text-xs">{completedCurrentCount} de {currentJourney.total_episodes} concluídos</span><Progress value={progress} className="journey-progress h-1.5" /></div>
          <div className="flex flex-wrap gap-2">
            {continuation && <Button asChild className="rounded-full"><Link to={journeyEpisodePath(continuation.id, currentJourney.id, userId, searchParams.get("t"))}><BookOpen className="h-4 w-4" />{journeyReadingLabel(episodeProgress.find((row) => row.episode_id === continuation.id)) === "Em leitura" ? "Continuar leitura" : "Ler episódio"} · {continuation.episode_number}</Link></Button>}
            <Button variant="outline" className="journey-cover-action rounded-full" onClick={() => setExpandedJourneyId(currentJourney.id)}>Ver episódios</Button>
          </div>
        </div>
      </section>}
      {!currentJourney && <div className="space-y-3"><p className="text-sm text-muted-foreground">O que você quer explorar neste momento?</p><div className="flex flex-wrap gap-2">{Object.keys(goalTopics).map((goal) => <Button key={goal} size="sm" variant={selectedGoal === goal ? "default" : "outline"} aria-pressed={selectedGoal === goal} className="rounded-full" onClick={() => setSelectedGoal(selectedGoal === goal ? "" : goal)}>{goal}</Button>)}</div></div>}
      {currentJourney && <section className="space-y-4"><h3 className="font-display text-xl">Em andamento</h3><div className="grid grid-cols-2 gap-4">{poster(currentJourney, journeyPaused ? "Pausada" : `${progress}% concluída`)}</div></section>}
      {availableJourneys.length > 0 && <section className="space-y-4"><div className="flex items-center justify-between"><h3 className="font-display text-xl">Para descobrir</h3><span className="text-xs text-muted-foreground">{availableJourneys.length} jornadas</span></div><div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-5">{availableJourneys.map((journey) => poster(journey, "Para explorar"))}</div></section>}
      {completedJourneys.length > 0 && <section className="space-y-4"><h3 className="font-display text-xl">Sua biblioteca</h3><div className="grid grid-cols-2 gap-x-4 gap-y-6">{completedJourneys.map((item) => poster(item.journey!, "Concluída ✓"))}</div></section>}
      {!journeys.length && <p className="py-8 text-center text-muted-foreground">Novas jornadas estão sendo preparadas.</p>}

      <Dialog.Root open={Boolean(detailJourney)} onOpenChange={(open) => !open && setExpandedJourneyId(null)}>
        <Dialog.Portal><Dialog.Overlay className="journey-detail-overlay fixed inset-0 z-50" /><Dialog.Content className="portal-dialog prayer-library journey-detail fixed z-50 overflow-y-auto rounded-2xl">
          {detailJourney && <>
            <div className="prayer-feature relative isolate overflow-hidden rounded-t-2xl">
              <img src={journeyArtwork(detailJourney.id)} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <div className="prayer-feature-shade absolute inset-0" aria-hidden="true" />
              <div className="prayer-feature-copy relative flex min-h-64 flex-col justify-end gap-3 px-6 pb-6 pt-16">
                <p className="text-xs">{detailJourney.total_episodes} episódios · Leitura com a AURA</p>
                <Dialog.Title className="font-display text-3xl leading-tight">{detailJourney.title}</Dialog.Title>
                <Dialog.Description className="max-w-md text-sm leading-relaxed">{detailJourney.description}</Dialog.Description>
              </div>
              <Dialog.Close asChild><Button variant="ghost" size="icon" className="journey-close absolute right-3 top-3 rounded-full" aria-label="Fechar jornada"><X className="h-5 w-5" /></Button></Dialog.Close>
            </div>
            <div className="space-y-5 p-5 sm:p-6">
              {detailJourney.id === currentJourneyId && <div className="space-y-3"><div className="flex items-center justify-between text-xs"><span>{completedCurrentCount} de {detailJourney.total_episodes} concluídos</span><span>{progress}%</span></div><Progress value={progress} className="h-1.5" /><Button variant="outline" size="sm" disabled={pauseJourney.isPending} onClick={() => pauseJourney.mutate()}>{journeyPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}{journeyPaused ? "Retomar jornada" : "Pausar jornada"}</Button>{pauseJourney.isError && <p className="text-sm text-destructive">Não foi possível atualizar agora. Tente novamente.</p>}</div>}
              {!currentJourney && !completedSet.has(detailJourney.id) && <Button className="w-full rounded-full" disabled={chooseJourney.isPending} onClick={() => requestJourneyChange(detailJourney.id)}>{chooseJourney.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpen className="h-4 w-4" />}Começar esta jornada</Button>}
              {completedSet.has(detailJourney.id) && !currentJourney && <Button variant="outline" className="w-full" onClick={() => requestJourneyChange(detailJourney.id)}><RotateCcw className="h-4 w-4" />Refazer jornada</Button>}
              {currentJourney && detailJourney.id !== currentJourneyId && !completedSet.has(detailJourney.id) && <p className="text-sm text-muted-foreground">Você pode conhecer os temas agora e começar esta jornada quando concluir a atual.</p>}
              {chooseJourney.isError && <p className="text-sm text-destructive">{chooseJourney.error.message}</p>}
              <h3 className="font-display text-xl">Episódios</h3>
              {loadingDetailEpisodes && <div role="status" className="flex justify-center py-5"><Loader2 className="h-5 w-5 animate-spin" /><span className="sr-only">Carregando episódios</span></div>}
              {detailError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os episódios. Feche e tente novamente.</p>}
              <div className="space-y-2">{detailEpisodes.map((episode) => {
                const readable = completedSet.has(detailJourney.id) || (detailJourney.id === currentJourneyId && episode.episode_number <= currentEpisode);
                const state = episodeProgress.find((row) => row.episode_id === episode.id);
                const row = <><span className="portal-area-content flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-semibold">{String(episode.episode_number).padStart(2, "0")}</span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-snug">{episode.title}</span><span className="mt-1 block text-xs font-normal text-muted-foreground">{readable ? completedSet.has(detailJourney.id) ? "Concluído" : journeyReadingLabel(state) : "Ainda não liberado"}{readable && state?.status === "in_progress" ? ` · ${state.progress_percent}%` : ""}{readable && episode.id === lastReadId ? " · Último lido" : ""}</span></span>{readable ? state?.status === "completed" || completedSet.has(detailJourney.id) ? <Check className="h-4 w-4 shrink-0 text-primary" /> : <ArrowRight className="h-4 w-4 shrink-0 text-primary" /> : <LockKeyhole className="h-4 w-4 shrink-0 text-muted-foreground" />}</>;
                return readable ? <Button key={episode.id} variant="ghost" asChild className="h-auto w-full justify-start gap-3 whitespace-normal rounded-xl border px-3 py-4 text-left"><Link to={journeyEpisodePath(episode.id, detailJourney.id, userId, searchParams.get("t"))}>{row}</Link></Button> : <div key={episode.id} className="flex items-center gap-3 rounded-xl border px-3 py-4">{row}</div>;
              })}</div>
              <p className="text-xs leading-relaxed text-muted-foreground">Os conteúdos estão disponíveis em texto. Novos episódios são liberados ao longo da sua jornada; a conclusão é confirmada por você.</p>
            </div>
          </>}
        </Dialog.Content></Dialog.Portal>
      </Dialog.Root>

      <AlertDialog open={Boolean(pendingJourneyId)} onOpenChange={(open) => !open && setPendingJourneyId(null)}>
        <AlertDialogContent className="portal-dialog w-[calc(100%-2rem)] max-w-sm p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display">{currentJourney ? "Trocar sua jornada atual?" : "Refazer esta jornada?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {currentJourney
                ? `Você está acompanhando “${currentJourney.title}”. Ao trocar, a nova jornada começará do primeiro episódio.`
                : "Ela começará novamente pelo primeiro episódio. A versão concluída continuará registrada no seu histórico."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {chooseJourney.isError && <p className="text-sm text-destructive">{chooseJourney.error.message}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel>Continuar como está</AlertDialogCancel>
            <AlertDialogAction
              disabled={chooseJourney.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (pendingJourneyId) chooseJourney.mutate(pendingJourneyId);
              }}
            >
              {chooseJourney.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {currentJourney ? "Trocar jornada" : "Refazer jornada"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}