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
  // O desconto de recuperação é permanente nos provedores com reativação implementada.
  if (stage === 'd14' && ['price', 'time', 'later'].includes(segment) && ['stripe', 'woovi'].includes(gateway)) return 'discount_30';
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
export function winbackPush(stage: WinbackStage, segment: WinbackSegment, tier: WinbackTier, name = '') {
  const first = name.trim().split(/\s+/)[0];
  const title = (named: string, anonymous: string) => first ? `${first}, ${named}` : anonymous;
  if (tier === 'lite') return {
    title: title('quer voltar no seu ritmo?', 'Quer voltar no seu ritmo?'),
    body: 'O Plano Lite está disponível para você por R$ 19,90/mês. Toque para ver o que inclui.',
  };
  if (tier === 'discount_30') return {
    title: title('um convite especial', 'Um convite especial para você'),
    body: 'Liberamos seu plano com 30% de desconto permanente. Toque para conferir.',
  };
  if (segment === 'involuntary') return {
    title: title('sua renovação não foi concluída', 'Sua renovação não foi concluída'),
    body: 'Toque para conferir e reativar seu plano para continuar suas conversas.',
  };
  return {
    title: title('um convite para cuidar de você', 'Um convite para cuidar de você'),
    body: segment === 'time' ? 'Entre tantos compromissos, seu cuidado também importa. Toque para conhecer suas opções de retorno.' : 'Seu espaço na Olá Aura continua aqui. Toque para conferir suas opções de retorno.',
  };
}
export function winbackCopy(stage: WinbackStage, segment: WinbackSegment, tier: WinbackTier) {
  return winbackPush(stage, segment, tier).body;
}
export function winbackMessage(stage: WinbackStage, segment: WinbackSegment, tier: WinbackTier, name: string, link: string, amountCents?: number, fullCents?: number) {
  const first = name.trim().split(/\s+/)[0];
  const hi = first ? `Oi, ${first}! 💜` : 'Oi! 💜';
  const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  let context = segment === 'involuntary'
    ? 'A renovação da sua assinatura da Olá Aura não foi concluída e o seu acesso foi encerrado. Se quiser continuar suas conversas e encontros com a AURA, você pode reativar seu plano por aqui:'
    : segment === 'time'
      ? 'Entre tantos compromissos, ter um espaço para entender o que você sente e o que quer para sua vida também importa. A AURA continua aqui para ajudar você nesse cuidado, sem transformar isso em mais uma obrigação. Confira suas opções para voltar:'
      : 'Se quiser voltar a conversar e olhar com mais clareza para suas escolhas, seu espaço na Olá Aura continua aqui. Confira suas opções de retorno:';
  if (tier === 'discount_30') {
    const price = amountCents != null && fullCents != null ? ` De ${money(fullCents)} por ${money(amountCents)} a cada ciclo.` : '';
    context = `Queremos que você continue cuidando de você. Liberamos seu plano na Olá Aura com 30% de desconto permanente.${price} Você pode conferir os detalhes e reativar por aqui:`;
  } else if (tier === 'lite') {
    context = 'Se você quer voltar para a Olá Aura com um valor menor, o Plano Lite está disponível por R$ 19,90 por mês. Inclui 1 encontro mensal e 15 minutos de áudio da AURA, em um formato diferente do plano completo. Confira o que está incluído e reative quando quiser:';
  }
  return `${hi}\n\n${context}\n${link}\n\nSe preferir não receber estes convites, responda “parar”.`;
}
