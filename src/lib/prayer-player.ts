export const PRAYER_IMMERSION_DELAY = 5000;

type Cue = { start: number; end: number; text: string };

// Equilibra o trecho inteiro: uma vírgula não isola palavras nem sobra uma no fim.
export function prayerCaptionSegments(text: string): string[][] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 5 && (words.length <= 3 || text.trim().length <= 30)) return words.length ? [words] : [];
  const costs = Array(words.length + 1).fill(Infinity);
  const sizes = Array(words.length).fill(0);
  costs[words.length] = 0;
  for (let start = words.length - 1; start >= 0; start--) {
    for (let size = 3; size <= 5 && start + size <= words.length; size++) {
      const part = words.slice(start, start + size);
      const length = part.join(" ").length;
      const internalStops = part.slice(0, -1).filter((word) => /[.!?]$/.test(word)).length;
      const boundary = /[.!?,;:]$/.test(part[size - 1]) ? -2 : 0;
      const cost = costs[start + size] + (size - 4) ** 2 + Math.max(0, length - 30) ** 2 + internalStops * 12 + boundary;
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

// Distribui frases curtas dentro do intervalo já sincronizado, sem alterar o áudio.
export function prayerCaptionFrameAt(cues: Cue[], time: number): { key: string; words: string[]; visibleWords: number } | null {
  const cue = cues.find((item) => time >= item.start && time < item.end);
  if (!cue || !cue.text.trim()) return null;
  const words = cue.text.trim().split(/\s+/);
  let chunks = segmentCache.get(cue);
  if (!chunks) { chunks = prayerCaptionSegments(cue.text); segmentCache.set(cue, chunks); }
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