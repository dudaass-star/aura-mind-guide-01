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
