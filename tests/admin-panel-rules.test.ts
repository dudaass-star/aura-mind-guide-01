import { describe, expect, test } from 'bun:test';
import {
  ADMIN_USER_PLANS,
  ADMIN_USER_STATUSES,
  MESSAGE_STATUS_FILTERS,
  countMessageStatuses,
  filterAdminUsers,
  getD0Status,
  getMessageStatusColor,
  paginateAdminUsers,
} from '../src/lib/admin-panel-rules';

describe('status reais das mensagens administrativas', () => {
  test('oferece exatamente os sete filtros solicitados', () => {
    expect(MESSAGE_STATUS_FILTERS.map(({ key }) => key)).toEqual([
      'all', 'active', 'degustacao', 'taster', 'past_due', 'canceling', 'canceled',
    ]);
  });

  test('conta canceled sem misturar paused, trial ou inactive', () => {
    const users = [
      { status: 'active' }, { status: 'active' }, { status: 'degustacao' },
      { status: 'taster' }, { status: 'past_due' }, { status: 'canceling' },
      { status: 'canceled' }, { status: 'canceled' }, { status: 'paused' },
      { status: 'trial' }, { status: 'inactive' }, { status: 'demo' },
    ];
    expect(countMessageStatuses(users)).toEqual({
      all: 12, active: 2, degustacao: 1, taster: 1, past_due: 1,
      canceling: 1, canceled: 2,
    });
    expect(getMessageStatusColor('canceled')).toBe('bg-red-500');
  });
});

describe('opções de edição de usuários', () => {
  test('usa somente status e planos reais, sem trial nos planos', () => {
    expect(ADMIN_USER_STATUSES).toEqual(['active', 'degustacao', 'taster', 'past_due', 'canceling', 'canceled', 'demo']);
    expect(ADMIN_USER_PLANS).toEqual(['essencial', 'direcao', 'transformacao']);
    expect(ADMIN_USER_PLANS).not.toContain('trial');
  });
});

describe('filtros de usuários antes da paginação', () => {
  const profile = (id: string) => ({
    user_id: id,
    pending_first_session_invite: false,
    first_session_invite_attempts: 0,
    needs_schedule_setup: false,
  });

  test('classifica D0 pelos dados da sessão', () => {
    expect(getD0Status(profile('1'), { done: 1, abandoned: 0, noshow: 0, upcoming: 0 })).toBe('concluido');
    expect(getD0Status(profile('1'), { done: 0, abandoned: 0, noshow: 1, upcoming: 0 })).toBe('agendado');
    expect(getD0Status(profile('1'), { done: 0, abandoned: 0, noshow: 0, upcoming: 0 })).toBe('sem_dados');
  });

  test('filtra a base inteira e devolve total e segunda página corretos', () => {
    const users = Array.from({ length: 45 }, (_, index) => profile(String(index + 1)));
    const sessionStats = Object.fromEntries(users.slice(0, 25).map((user) => [
      user.user_id,
      { done: 0, abandoned: 1, noshow: 0, upcoming: 0 },
    ]));
    const filtered = filterAdminUsers(users, {
      d0Filter: 'all', sessionFilter: 'with_abandoned', sessionStats, ratings: {},
    });
    expect(filtered).toHaveLength(25);
    expect(paginateAdminUsers(filtered, 1)).toEqual({
      total: 25,
      totalPages: 2,
      items: users.slice(20, 25),
    });
  });

  test('combina D0 e avaliação antes de contar', () => {
    const users = [profile('1'), profile('2'), profile('3')];
    const sessionStats = {
      '1': { done: 1, abandoned: 0, noshow: 0, upcoming: 0 },
      '2': { done: 1, abandoned: 0, noshow: 0, upcoming: 0 },
      '3': { done: 0, abandoned: 0, noshow: 0, upcoming: 0 },
    };
    const filtered = filterAdminUsers(users, {
      d0Filter: 'concluido', sessionFilter: 'low_rating', sessionStats,
      ratings: { '1': { avg: 2.5 }, '2': { avg: 4.5 } },
    });
    expect(filtered.map(({ user_id }) => user_id)).toEqual(['1']);
  });
});
