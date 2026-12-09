// Cada sessão participa uma vez da média, independentemente de quem a realizou.
export function averageMessagesPerSession(counts: number[]): number {
  return counts.length ? Math.round(counts.reduce((sum, count) => sum + count, 0) / counts.length * 10) / 10 : 0;
}
