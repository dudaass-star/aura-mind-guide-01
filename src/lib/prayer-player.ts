export const PRAYER_IMMERSION_DELAY = 5000;

type Cue = { start: number; end: number; text: string };

// Distribui frases curtas dentro do intervalo já sincronizado, sem alterar o áudio.
export function prayerCaptionFrameAt(cues: Cue[], time: number): { key: string; words: string[]; visibleWords: number } | null {
  const cue = cues.find((item) => time >= item.start && time < item.end);
  if (!cue || !cue.text.trim()) return null;
  const words = cue.text.trim().split(/\s+/);
  const chunks: string[][] = [];
  let chunk: string[] = [];
  for (const word of words) {
    chunk.push(word);
    if (chunk.length >= 8 || /[.!?,;:]$/.test(word)) { chunks.push(chunk); chunk = []; }
  }
  if (chunk.length) chunks.push(chunk);
  const position = ((time - cue.start) / (cue.end - cue.start)) * words.length;
  let count = 0;
  for (const part of chunks) {
    const start = count;
    count += part.length;
    if (position < count) {
      return { key: `${cue.start}:${start}`, words: part, visibleWords: Math.min(part.length, Math.floor(position - start) + 1) };
    }
  }
  return null;
}

export function prayerCaptionAt(cues: Cue[], time: number): string {
  return prayerCaptionFrameAt(cues, time)?.words.join(" ") || "";
}