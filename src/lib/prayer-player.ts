export const PRAYER_IMMERSION_DELAY = 5000;
export const PRAYER_CAPTION_DISSOLVE_MS = 500;
export const PRAYER_CAPTION_HOLD_SECONDS = 1.5;

type Cue = { start: number; end: number; text: string };
export type PrayerCaptionFrame = { key: string; words: string[]; visibleWords: number };

const dependentEnd = /^(pelo|pela|pelos|pelas|de|do|da|dos|das|que|e|a|o|as|os|com|para|pra|em|no|na|nos|nas|um|uma|uns|umas|se|ou|nem|mas|por|sob|sobre|entre|até|sem|meu|minha|meus|minhas|seu|sua|seus|suas)$/i;

// Equilibra espaço e permanência: evita picotar frases só para limitar palavras.
export function prayerCaptionSegments(text: string, duration = Infinity): string[][] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  if (text.trim().length <= 48 && words.length <= 10) return [words];
  const costs = Array(words.length + 1).fill(Infinity);
  const sizes = Array(words.length).fill(0);
  costs[words.length] = 0;
  for (let start = words.length - 1; start >= 0; start--) {
    for (let size = 3; size <= 10 && start + size <= words.length; size++) {
      const part = words.slice(start, start + size);
      const length = part.join(" ").length;
      const last = part[size - 1];
      const endsSentence = /[.!?]$/.test(last);
      const endsClause = /[,;:]$/.test(last);
      // Não separar artigos/preposições do termo seguinte nem puxar uma palavra
      // de uma nova oração só para preencher o bloco anterior.
      if (start + size < words.length && !endsSentence && !endsClause
        && (dependentEnd.test(last) || /[.!?,;:]$/.test(part[size - 2]))) continue;
      const internalStops = part.slice(0, -1).filter((word) => /[.!?]$/.test(word)).length;
      const boundary = endsSentence ? -24 : endsClause ? -20 : 0;
      const seconds = duration * size / words.length;
      const sizeCost = Math.max(0, 4 - size) ** 2 + Math.max(0, size - 8) ** 2;
      const cost = costs[start + size] + 10 + sizeCost
        + Math.max(0, length - 48) ** 2 * 4 + internalStops * 18 + boundary
        + Math.max(0, 2.8 - seconds) ** 2 * 12;
      if (cost < costs[start]) { costs[start] = cost; sizes[start] = size; }
    }
  }
  const chunks: string[][] = [];
  for (let start = 0; start < words.length;) {
    const size = sizes[start] || words.length;
    chunks.push(words.slice(start, start + size));
    start += size;
  }
  return chunks;
}

const segmentCache = new WeakMap<Cue, string[][]>();

// As marcações são de frases, não de palavras; não simulamos precisão de karaokê.
// A pausa curta conserva o último bloco, mas nunca invade a próxima fala.
export function prayerCaptionFrameAt(cues: Cue[], time: number): PrayerCaptionFrame | null {
  if (!Number.isFinite(time) || time < 0) return null;
  const index = cues.findIndex((item, index) => time >= item.start
    && time < Math.min(item.end + PRAYER_CAPTION_HOLD_SECONDS, cues[index + 1]?.start ?? Infinity));
  const cue = cues[index];
  if (!cue || cue.end <= cue.start || !cue.text.trim()) return null;
  let chunks = segmentCache.get(cue);
  if (!chunks) { chunks = prayerCaptionSegments(cue.text, cue.end - cue.start); segmentCache.set(cue, chunks); }
  const total = chunks.reduce((sum, part) => sum + part.length, 0);
  const position = Math.min(total - 0.001, ((time - cue.start) / (cue.end - cue.start)) * total);
  let count = 0;
  for (const part of chunks) {
    const start = count;
    count += part.length;
    if (position < count) return { key: `${index}:${cue.start}:${start}`, words: part, visibleWords: part.length };
  }
  return null;
}

export function prayerCaptionAt(cues: Cue[], time: number): string {
  return prayerCaptionFrameAt(cues, time)?.words.join(" ") || "";
}
