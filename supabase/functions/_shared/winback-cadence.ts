const DAY = 86400000;
export const SUNDAY_COPY = [
  'A cabeça já tá na segunda-feira? Dá uma respirada aqui.',
  'Coloque os pensamentos da semana no lugar antes de dormir.',
  'Que tal encerrar o domingo com a cabeça mais tranquila?',
  'Muita coisa pra resolver amanhã? Desabafe em 2 minutos.',
];
export function weeklyCadence(rows: { status: string; created_at: string }[], now = Date.now(), totalSent?: number) {
  const sent = rows.filter(r => ['sent','opened','converted'].includes(r.status)).sort((a,b) => Date.parse(b.created_at)-Date.parse(a.created_at));
  const monthly = sent.length >= 8 && sent.slice(0,8).every(r => r.status === 'sent');
  if (!sent.length) return { due: true, monthly: false, copy: SUNDAY_COPY[0] };
  const last = new Date(sent[0].created_at);
  const next = new Date(last); next.setUTCDate(1); next.setUTCMonth(next.getUTCMonth()+1);
  const end = new Date(next); end.setUTCMonth(end.getUTCMonth()+1,0);
  next.setUTCDate(Math.min(last.getUTCDate(),end.getUTCDate()));
  return { monthly, due: monthly ? now >= next.getTime() : now-Date.parse(sent[0].created_at) >= 6*DAY, copy: SUNDAY_COPY[(totalSent ?? sent.length) % 4] };
}
export function post30Kind(age: number, now: Date, hasD60: boolean, hasJanuary: boolean) {
  if (age >= 60 && age < 61 && !hasD60) return 'd60';
  const brt = new Date(now.getTime()-3*3600000);
  return age >= 31 && brt.getUTCMonth() === 0 && brt.getUTCDate() <= 7 && !hasJanuary ? 'january' : null;
}
export function winbackWhatsappAllowed(age: number, kind: string, noPush: boolean) {
  return age <= 90 && kind !== 'january' && kind !== 'weekly' && (kind !== 'd60' || noPush);
}
export function promotionalPush(type: string) { return type.startsWith('winback_') || type === 'annual_upgrade'; }
