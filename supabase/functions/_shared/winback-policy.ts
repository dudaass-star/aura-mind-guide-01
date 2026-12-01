export type WinbackStage = 'd3' | 'd14' | 'd30';
export type WinbackSegment = 'involuntary' | 'time' | 'price' | 'later' | 'unknown' | 'excluded';
export type WinbackTier = 'full' | 'discount_30' | 'lite';
export type WinbackProfile = { status?: string | null; canceled_at?: string | null; plan_expires_at?: string | null; payment_failed_at?: string | null; winback_opted_out_at?: string | null };
export function cancellationEnd(p: WinbackProfile): number | null {
  if (p.status !== 'canceled' || !p.canceled_at) return null;
  const canceled = Date.parse(p.canceled_at);
  const end = p.plan_expires_at ? Date.parse(p.plan_expires_at) : canceled;
  return Number.isFinite(canceled) && Number.isFinite(end) ? Math.max(canceled, end) : null;
}
export function eligibleWinback(p: WinbackProfile, now = Date.now()) {
  const end = cancellationEnd(p);
  return !p.winback_opted_out_at && end !== null && end <= now;
}
export function winbackStage(p: WinbackProfile, now = Date.now()): WinbackStage {
  const end = cancellationEnd(p);
  const days = end === null ? 0 : (now - end) / 86400000;
  return days >= 30 ? 'd30' : days >= 14 ? 'd14' : 'd3';
}
export function winbackSegment(reason: string | null, paymentFailed: boolean): WinbackSegment {
  if (reason === 'not_satisfied') return 'excluded';
  if (reason === 'not_using') return 'time';
  if (reason === 'expensive') return 'price';
  if (reason === 'come_back_later') return 'later';
  // Feedback de saída prevalece sobre uma falha antiga de pagamento.
  if (reason) return 'unknown';
  return paymentFailed ? 'involuntary' : 'unknown';
}
export function winbackTier(stage: WinbackStage, segment: WinbackSegment, gateway: string): WinbackTier {
  if (segment === 'excluded') return 'full';
  if (stage === 'd30') return 'lite';
  // O PIX não restaura automaticamente o valor depois de três meses.
  if (stage === 'd14' && ['price', 'time', 'later'].includes(segment) && gateway === 'stripe') return 'discount_30';
  return 'full';
}
export function canFallback(sentAt: string, opened: boolean, interactedAt: string | null, now = Date.now()) {
  const sent = Date.parse(sentAt);
  return Number.isFinite(sent) && now - sent >= 48 * 3600000 && !opened
    && (!interactedAt || Date.parse(interactedAt) < sent);
}
export const weeklyCopy = [
  'Que tal reservar um espaço para você nesta semana?',
  'O que você gostaria de compreender melhor sobre você?',
  'Suas escolhas também merecem um momento de atenção.',
  'Um convite para cuidar de você, no seu ritmo.',
];
export function winbackCopy(stage: WinbackStage, segment: WinbackSegment, tier: WinbackTier) {
  if (tier === 'lite') return 'Retome com o Plano Lite por R$ 19,90/mês.';
  if (tier === 'discount_30') return 'Retome seu plano com 30% de desconto por 3 meses.';
  if (segment === 'involuntary') return stage === 'd3'
    ? 'Seu acesso terminou. Seu espaço na AURA continua aqui.'
    : 'Quer continuar suas conversas com a AURA?';
  if (segment === 'time') return 'No meio da rotina, também pode haver espaço para você.';
  return 'Seu espaço na AURA continua aberto para você voltar.';
}
export function winbackMessage(stage: WinbackStage, segment: WinbackSegment, tier: WinbackTier, name: string, link: string) {
  const first = name.trim().split(/\s+/)[0];
  const hi = first ? `Oi, ${first}! 💜` : 'Oi! 💜';
  const context = segment === 'involuntary'
    ? 'Sua assinatura foi encerrada depois que a renovação não foi concluída. Se quiser continuar com a AURA, você pode retomar seu acesso por aqui.'
    : segment === 'time'
      ? 'Entre tantos compromissos, ter um espaço para entender o que você sente e o que quer para sua vida também importa. A AURA continua aqui para ajudar você nesse cuidado, sem transformar isso em mais uma obrigação.'
      : segment === 'price'
        ? 'Você comentou que o valor não estava funcionando para você. Se quiser voltar, deixamos uma opção para você conferir com calma.'
        : 'Se quiser voltar a conversar e olhar com mais clareza para suas escolhas, seu espaço na AURA continua aqui.';
  const offer = tier === 'discount_30' ? '\n\nSeu plano está disponível com 30% de desconto por 3 meses. Depois, volta ao valor normal.'
    : tier === 'lite' ? '\n\nO Plano Lite custa R$ 19,90/mês e inclui 1 encontro por mês e 15 minutos de áudio da AURA. É um formato diferente do plano completo.' : '';
  return `${hi}\n\n${context}${offer}\n\nConfira as condições para retomar:\n${link}\n\nSe preferir não receber estes convites, responda “parar”.`;
}
