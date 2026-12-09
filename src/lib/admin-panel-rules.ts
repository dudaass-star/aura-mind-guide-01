export const MESSAGE_STATUS_FILTERS = [
  { key: 'all', label: 'Todos' },
  { key: 'active', label: 'Ativos' },
  { key: 'degustacao', label: 'Degustação' },
  { key: 'taster', label: 'Taster' },
  { key: 'past_due', label: 'Inadimplentes' },
  { key: 'canceling', label: 'Cancelando' },
  { key: 'canceled', label: 'Cancelados' },
] as const;

export type MessageStatusFilter = typeof MESSAGE_STATUS_FILTERS[number]['key'];

export function countMessageStatuses<T extends { status: string | null }>(users: T[]) {
  const counts = Object.fromEntries(MESSAGE_STATUS_FILTERS.map(({ key }) => [key, 0])) as Record<MessageStatusFilter, number>;
  counts.all = users.length;
  for (const user of users) {
    if (user.status && user.status in counts) counts[user.status as MessageStatusFilter] += 1;
  }
  return counts;
}

export function getMessageStatusColor(status: string | null) {
  switch (status) {
    case 'active': return 'bg-green-500';
    case 'degustacao':
    case 'taster': return 'bg-yellow-500';
    case 'past_due':
    case 'canceling': return 'bg-orange-500';
    case 'canceled': return 'bg-red-500';
    default: return 'bg-muted-foreground';
  }
}

export const ADMIN_USER_STATUSES = ['active', 'degustacao', 'taster', 'past_due', 'canceling', 'canceled', 'demo'] as const;
export const ADMIN_USER_PLANS = ['essencial', 'direcao', 'transformacao'] as const;

export type D0Status = 'pendente' | 'tentando' | 'recusado' | 'agendado' | 'concluido' | 'sem_dados';
export type AdminSessionFilter = 'all' | 'with_abandoned' | 'with_noshow' | 'done_without_rating' | 'low_rating';

interface D0Profile {
  user_id: string;
  pending_first_session_invite: boolean | null;
  first_session_invite_attempts: number | null;
  needs_schedule_setup: boolean | null;
}

interface SessionSummary {
  done: number;
  abandoned: number;
  noshow: number;
  upcoming: number;
}

export function getD0Status(
  profile: Pick<D0Profile, 'pending_first_session_invite' | 'first_session_invite_attempts' | 'needs_schedule_setup'>,
  stats?: SessionSummary,
): D0Status {
  const pending = profile.pending_first_session_invite;
  const attempts = profile.first_session_invite_attempts ?? 0;
  const needsSetup = profile.needs_schedule_setup;
  if (pending && attempts === 0) return 'pendente';
  if (pending && attempts >= 1) return 'tentando';
  if (!pending && needsSetup) return 'recusado';
  if (stats) {
    if (stats.done >= 1) return 'concluido';
    if (stats.upcoming >= 1 || stats.abandoned >= 1 || stats.noshow >= 1) return 'agendado';
  }
  return 'sem_dados';
}

export function filterAdminUsers<T extends D0Profile>(
  users: T[],
  options: {
    d0Filter: 'all' | D0Status;
    sessionFilter: AdminSessionFilter;
    sessionStats: Record<string, SessionSummary>;
    ratings: Record<string, { avg: number }>;
  },
) {
  return users.filter((profile) => {
    if (options.d0Filter !== 'all' && getD0Status(profile, options.sessionStats[profile.user_id]) !== options.d0Filter) return false;
    if (options.sessionFilter === 'all') return true;
    const stats = options.sessionStats[profile.user_id];
    const rating = options.ratings[profile.user_id];
    if (options.sessionFilter === 'with_abandoned') return (stats?.abandoned ?? 0) > 0;
    if (options.sessionFilter === 'with_noshow') return (stats?.noshow ?? 0) > 0;
    if (options.sessionFilter === 'done_without_rating') return (stats?.done ?? 0) > 0 && !rating;
    return Boolean(rating && rating.avg <= 3);
  });
}

export function paginateAdminUsers<T>(users: T[], page: number, pageSize = 20) {
  const total = users.length;
  const totalPages = Math.ceil(total / pageSize);
  return {
    total,
    totalPages,
    items: users.slice(page * pageSize, (page + 1) * pageSize),
  };
}

export const RECOVERY_PAUSE_REASONS: Record<string, string> = {
  user_requested_human: 'Pediu atendimento humano',
  lead_declined: 'Recusou ou pediu para parar',
  escalated_email: 'Pergunta fora da base (encaminhada por e-mail; pausa de 6 h)',
  limit_reached: 'Atingiu o limite de respostas automáticas',
  active_user: 'Legado: já era cliente',
};

export function recoveryPauseReason(reason: string | null | undefined): string | null {
  return reason ? (Object.prototype.hasOwnProperty.call(RECOVERY_PAUSE_REASONS, reason) ? RECOVERY_PAUSE_REASONS[reason] : reason) : null;
}

export function recoveryReturnNeedsConfirmation(reason: string | null | undefined): boolean {
  return reason === 'lead_declined' || reason === 'user_requested_human';
}

export function recoveryTakeoverValues(release: boolean, adminId: string, now: string) {
  if (release) {
    return {
      human_takeover_at: null,
      human_takeover_by: null,
      needs_human: false,
      auto_paused_reason: null,
      auto_reply_count: 0,
      pending_reply_at: null,
      pending_inbound: null,
    };
  }
  return { human_takeover_at: now, human_takeover_by: adminId };
}

export interface RecoveryQueueState {
  needs_human: boolean | null;
  human_takeover_at: string | null;
  last_inbound_at: string | null;
  last_outbound_at: string | null;
}

export function recoveryNeedsHuman(conversation: RecoveryQueueState): boolean {
  return conversation.needs_human === true && !conversation.human_takeover_at;
}

export function recoveryAwaitingReply(conversation: Pick<RecoveryQueueState, 'last_inbound_at' | 'last_outbound_at'>): boolean {
  return Boolean(conversation.last_inbound_at && (!conversation.last_outbound_at || Date.parse(conversation.last_inbound_at) > Date.parse(conversation.last_outbound_at)));
}

export function recoveryPeriodBounds(period: '7' | '30' | 'month', now = new Date()) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const start = new Date(`${day}T00:00:00-03:00`);
  if (period === 'month') start.setUTCDate(1);
  else start.setUTCDate(start.getUTCDate() - Number(period) + 1);
  const end = new Date(`${day}T00:00:00-03:00`);
  end.setUTCDate(end.getUTCDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}
