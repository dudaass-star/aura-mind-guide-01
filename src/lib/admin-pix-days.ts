export type PixDayRow = { dia: string; venceram: number; pagos: number; aguardando: number; semTentativa: number; negados: number; valorPago: number };
export const emptyPixDay = (dia: string): PixDayRow => ({ dia, venceram: 0, pagos: 0, aguardando: 0, semTentativa: 0, negados: 0, valorPago: 0 });
export function pixDayPresentation(days: PixDayRow[], today: string) {
  const series = Array.from({ length: 15 }, (_, i) => {
    const dia = new Date(Date.parse(`${today}T12:00:00Z`) - (14 - i) * 86400000).toISOString().slice(0, 10);
    return days.find(d => d.dia === dia) ?? emptyPixDay(dia);
  });
  return { current: days.find(d => d.dia === today) ?? emptyPixDay(today), series, trend: series.slice(-14) };
}