export type JourneyPendingProgress = {
  episode_id: string;
  journey_id: string;
  episode_number: number;
  status: string;
  last_read_at?: string | null;
  opened_at?: string | null;
};

export function pendingJourneyProgress(rows: JourneyPendingProgress[], journeyId?: string | null, paused = false) {
  if (!journeyId || paused) return null;
  return rows.filter((row) => row.journey_id === journeyId && row.status !== "completed")
    .sort((a, b) => {
      const time = (row: JourneyPendingProgress) => Date.parse(row.last_read_at || row.opened_at || "") || 0;
      return time(b) - time(a) || a.episode_number - b.episode_number;
    })[0] || null;
}
