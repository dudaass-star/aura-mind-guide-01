export type JourneyReadingProgress = {
  episode_id: string;
  status: string;
  progress_percent: number;
  last_read_at?: string | null;
  opened_at?: string | null;
};

export function journeyReadingLabel(progress?: JourneyReadingProgress) {
  if (progress?.status === "completed") return "Concluído";
  if (progress?.status === "in_progress") return "Em leitura";
  return "Não lido";
}

export function journeyReadingContinuation<T extends { id: string; episode_number: number }>(episodes: T[], progress: JourneyReadingProgress[]) {
  const ordered = [...episodes].sort((a, b) => a.episode_number - b.episode_number);
  const unfinished = ordered.filter((episode) => progress.find((row) => row.episode_id === episode.id)?.status !== "completed");
  return [...unfinished].sort((a, b) => {
    const time = (id: string) => {
      const row = progress.find((item) => item.episode_id === id);
      return Date.parse(row?.last_read_at || row?.opened_at || "") || 0;
    };
    return time(b.id) - time(a.id) || a.episode_number - b.episode_number;
  })[0] || null;
}

export function journeyEpisodeReadable(journeyId: string, currentJourneyId?: string | null, completed = false) {
  return completed || journeyId === currentJourneyId;
}
