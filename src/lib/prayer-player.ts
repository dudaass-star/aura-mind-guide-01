export const PRAYER_IMMERSION_DELAY = 5000;

type Cue = { start: number; end: number; text: string };

// Distribui frases curtas dentro do intervalo já sincronizado, sem alterar o áudio.
export function prayerCaptionAt(cues: Cue[], time: number): string {
  const cue = cues.find((item) => time >= item.start && time < item.end);
  if (!cue) return "";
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
  return (chunks.find((part) => { count += part.length; return position < count; }) || chunks[chunks.length - 1] || []).join(" ");
}