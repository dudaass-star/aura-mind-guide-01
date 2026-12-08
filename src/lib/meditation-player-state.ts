export const MEDITATION_IMMERSION_DELAY = 5000;

export function canImmerseMeditation(playing: boolean, waiting: boolean, error: string) {
  return playing && !waiting && !error;
}