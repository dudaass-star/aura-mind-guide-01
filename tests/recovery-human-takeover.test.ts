import { describe, test, expect } from 'bun:test';
import { shouldPauseRecovery, readHumanTakeover, takeOverBeforeReply } from '../supabase/functions/_shared/recovery-human-takeover';
import { skipHumanTakeover } from '../supabase/functions/recover-abandoned-checkout-whatsapp/human-takeover';
import { shouldSkipTasterForHuman } from '../supabase/functions/execute-scheduled-tasks/taster-human-takeover';
import { RECOVERY_PAUSE_REASONS, recoveryPauseReason, recoveryNeedsHuman, recoveryAwaitingReply, recoveryReturnNeedsConfirmation, recoveryPeriodBounds, recoveryTakeoverValues } from '../src/lib/admin-panel-rules';

function fakeClient(state: any, fail = false) {
  const writes: any[] = [];
  const reads: string[][] = [];
  const client = { from(table: string) {
    let values: any;
    const q: any = {
      select: () => q, in: (_: string, phones: string[]) => { reads.push(phones); return q; },
      not: () => q, limit: () => q, maybeSingle: async () => ({ data: state, error: fail ? new Error('leitura falhou') : null }),
      update: (v: any) => { values = v; return q; }, eq: () => q,
      is: async () => { if (!fail) writes.push({ table, values }); return { error: fail ? new Error('gravação falhou') : null }; },
      insert: async (v: any) => { writes.push({ table, values: v }); return { error: null }; },
    }; return q;
  }};
  return { client, writes, reads };
}

function fakeSkipClient(state: any, options: { readError?: boolean; dedupError?: boolean; attempts?: any[] } = {}) {
  const writes: any[] = [];
  const attempts = options.attempts || [];
  const client = { from(table: string) {
    if (table === 'recovery_conversations') {
      const q: any = {
        select: () => q, in: () => q, not: () => q, limit: () => q,
        maybeSingle: async () => ({ data: options.readError ? null : state, error: options.readError ? new Error('leitura da tomada falhou') : null }),
      };
      return q;
    }
    if (table === 'checkout_recovery_attempts') {
      const filters: Array<[string, string, any]> = [];
      const q: any = {
        select: () => q,
        eq: (key: string, value: any) => { filters.push([key, 'eq', value]); return q; },
        is: (key: string, value: any) => { filters.push([key, 'is', value]); return q; },
        gt: (key: string, value: any) => { filters.push([key, 'gt', value]); return q; },
        limit: () => q,
        maybeSingle: async () => {
          if (options.dedupError) return { data: null, error: new Error('leitura da duplicidade falhou') };
          const found = attempts.find(row => filters.every(([key, op, value]) => {
            if (op === 'gt') return Date.parse(row[key]) > Date.parse(value);
            return row[key] === value;
          }));
          return { data: found ? { id: found.id } : null, error: null };
        },
        insert: async (values: any) => {
          writes.push(values);
          attempts.push({ id: `attempt-${attempts.length + 1}`, created_at: '2026-12-09T13:00:00.000Z', ...values });
          return { error: null };
        },
      };
      return q;
    }
    throw new Error(`tabela inesperada: ${table}`);
  }};
  return { client, writes, attempts };
}

describe('mapa único da recuperação', () => {
  const expected = {
    user_requested_human: 'Pediu atendimento humano',
    lead_declined: 'Recusou ou pediu para parar',
    escalated_email: 'Pergunta fora da base (encaminhada por e-mail; pausa de 6 h)',
    limit_reached: 'Atingiu o limite de respostas automáticas',
    active_user: 'Legado: já era cliente',
  };
  for (const [code, label] of Object.entries(expected)) test(code, () => expect(recoveryPauseReason(code)).toBe(label));
  test('código desconhecido permanece cru, vazio não inventa motivo', () => {
    expect(Object.keys(RECOVERY_PAUSE_REASONS)).toHaveLength(5);
    expect(recoveryPauseReason('novo_codigo')).toBe('novo_codigo');
    expect(recoveryPauseReason('toString')).toBe('toString');
    expect(recoveryPauseReason(null)).toBeNull();
  });
  test('pedido de parar ou humano exige confirmação', () => {
    expect(recoveryReturnNeedsConfirmation('lead_declined')).toBe(true);
    expect(recoveryReturnNeedsConfirmation('user_requested_human')).toBe(true);
    expect(recoveryReturnNeedsConfirmation('limit_reached')).toBe(false);
  });
  test('precisa de humano não inclui assumida', () => {
    const c = { needs_human: true, human_takeover_at: null, last_inbound_at: null, last_outbound_at: null };
    expect(recoveryNeedsHuman(c)).toBe(true);
    expect(recoveryNeedsHuman({ ...c, human_takeover_at: '2026-12-09T12:00:00Z' })).toBe(false);
  });
  test('aguardando resposta independe da leitura administrativa', () => {
    expect(recoveryAwaitingReply({ last_inbound_at: '2026-12-09T12:01:00Z', last_outbound_at: '2026-12-09T12:00:00Z' })).toBe(true);
    expect(recoveryAwaitingReply({ last_inbound_at: '2026-12-09T12:00:00Z', last_outbound_at: '2026-12-09T12:01:00Z' })).toBe(false);
  });
});

describe('pausa humana absoluta fora da prévia', () => {
  for (const signal of ['lite', 'taster', 'reopen', 'escalatedExpired']) test(`vence ${signal}`, () => {
    expect(shouldPauseRecovery({ human_takeover_at: '2026-12-09' }, { [signal]: true })).toBe(true);
  });
  test('vence os 16 conjuntos de sinais', () => {
    for (let i = 0; i < 16; i++) expect(shouldPauseRecovery({ human_takeover_at: 'agora' }, { lite: !!(i & 1), taster: !!(i & 2), reopen: !!(i & 4), escalatedExpired: !!(i & 8) })).toBe(true);
  });
  test('sem tomada preserva fluxo, prévia não é bloqueada', () => {
    expect(shouldPauseRecovery(null, { lite: true })).toBe(false);
    expect(shouldPauseRecovery({ human_takeover_at: null })).toBe(false);
    expect(shouldPauseRecovery({ human_takeover_at: 'agora' }, { preview: true })).toBe(false);
  });
  test('leitura usa variações e não grava nada', async () => {
    const f = fakeClient({ human_takeover_at: 'agora' });
    expect(shouldPauseRecovery(await readHumanTakeover(f.client, ['5511999999999', '551199999999']))).toBe(true);
    expect(f.reads[0]).toHaveLength(2);
    expect(f.writes).toHaveLength(0);
  });
  test('erro de leitura é propagado para o guard registrar e manter fluxo', async () => {
    const f = fakeClient(null, true);
    await expect(readHumanTakeover(f.client, ['55'])).rejects.toThrow('leitura falhou');
    expect(f.writes).toHaveLength(0);
  });
  test('pulo registra tentativa, nunca fecha etapa', async () => {
    const f = fakeSkipClient({ human_takeover_at: '2026-12-09T12:00:00.000Z' });
    expect(await skipHumanTakeover(f.client, ['55'], 5, 'id')).toBe(true);
    expect(f.writes).toEqual([{ checkout_session_id: 'id', phone_raw: '55', phone_normalized: '55', status: 'wa_stage_5_skipped', error_message: 'human_takeover' }]);
  });
  test('segunda rodada da mesma sessão não grava linha nova', async () => {
    const f = fakeSkipClient({ human_takeover_at: '2026-12-09T12:00:00.000Z' });
    expect(await skipHumanTakeover(f.client, ['5511988887777'], 1, 'session-id')).toBe(true);
    expect(await skipHumanTakeover(f.client, ['5511988887777'], 1, 'session-id')).toBe(true);
    expect(f.writes).toHaveLength(1);
    expect(f.attempts).toHaveLength(1);
  });
  test('PIX sem sessão deduplica pelo telefone normalizado', async () => {
    const f = fakeSkipClient({ human_takeover_at: '2026-12-09T12:00:00.000Z' });
    const phones = ['11988887777', '5511988887777', '551188887777'];
    expect(await skipHumanTakeover(f.client, phones, 2, null)).toBe(true);
    expect(await skipHumanTakeover(f.client, phones, 2, null)).toBe(true);
    expect(f.writes).toHaveLength(1);
    expect(f.writes[0].phone_normalized).toBe('5511988887777');
    expect(f.writes[0].checkout_session_id).toBeNull();
  });
  test('registro anterior à tomada não impede o registro da tomada atual', async () => {
    const previous = { id: 'old', created_at: '2026-12-09T11:00:00.000Z', checkout_session_id: 'session-id', phone_normalized: '5511988887777', status: 'wa_stage_1_skipped', error_message: 'human_takeover' };
    const f = fakeSkipClient({ human_takeover_at: '2026-12-09T12:00:00.000Z' }, { attempts: [previous] });
    expect(await skipHumanTakeover(f.client, ['5511988887777'], 1, 'session-id')).toBe(true);
    expect(f.writes).toHaveLength(1);
  });
  test('inspeção de pulo não escreve', async () => {
    const f = fakeSkipClient({ human_takeover_at: 'agora' });
    const report: any[] = [];
    expect(await skipHumanTakeover(f.client, ['55'], 3, 'id', true, report, 'copiou_20min')).toBe(true);
    expect(f.writes).toHaveLength(0);
    expect(report[0].skip_reason).toBe('human_takeover');
  });
  test('sem tomada o pulo não inventa tentativa', async () => {
    const f = fakeSkipClient(null);
    expect(await skipHumanTakeover(f.client, ['55'], 1, 'id')).toBe(false);
    expect(f.writes).toHaveLength(0);
  });
  test('erro de leitura não lança exceção nem grava pulo', async () => {
    const f = fakeSkipClient(null, { readError: true });
    await expect(skipHumanTakeover(f.client, ['55'], 1, 'id')).resolves.toBe(false);
    expect(f.writes).toHaveLength(0);
  });
  test('tomada manual deve terminar antes do envio simulado', async () => {
    const f = fakeClient(null);
    const effects: string[] = [];
    await takeOverBeforeReply(f.client, '55', 'admin', 'agora');
    effects.push('tomada');
    expect(f.writes[0].values).toEqual({ human_takeover_at: 'agora', human_takeover_by: 'admin' });
    effects.push('envio simulado');
    expect(effects).toEqual(['tomada', 'envio simulado']);
  });
  test('falha da tomada impede prosseguir ao envio simulado', async () => {
    const f = fakeClient(null, true);
    let sent = false;
    try { await takeOverBeforeReply(f.client, '55', 'admin', 'agora'); sent = true; } catch { }
    expect(sent).toBe(false);
  });
});

describe('lembrete taster com supervisão humana', () => {
  test('conversa assumida não dispara o envio simulado', async () => {
    const f = fakeClient({ human_takeover_at: '2026-12-09T12:00:00.000Z' });
    const effects: string[] = [];
    if (!await shouldSkipTasterForHuman(f.client, ['5511988887777', '551188887777'])) effects.push('envio simulado');
    expect(effects).toEqual([]);
    expect(f.reads[0]).toEqual(['5511988887777', '551188887777']);
    expect(f.writes).toHaveLength(0);
  });
  test('falha de leitura segue o fluxo atual sem lançar exceção', async () => {
    const f = fakeClient(null, true);
    await expect(shouldSkipTasterForHuman(f.client, ['55'])).resolves.toBe(false);
  });
});

describe('devolução à IA e fila da noite', () => {
  test('Devolver limpa tomada, motivo, cota e pendências noturnas', () => {
    expect(recoveryTakeoverValues(true, 'admin', '2026-12-09T13:00:00.000Z')).toEqual({
      human_takeover_at: null,
      human_takeover_by: null,
      needs_human: false,
      auto_paused_reason: null,
      auto_reply_count: 0,
      pending_reply_at: null,
      pending_inbound: null,
    });
  });
  test('Assumir não altera a fila da noite', () => {
    const values = recoveryTakeoverValues(false, 'admin', '2026-12-09T13:00:00.000Z');
    expect(values).toEqual({ human_takeover_at: '2026-12-09T13:00:00.000Z', human_takeover_by: 'admin' });
    expect(values).not.toHaveProperty('pending_reply_at');
    expect(values).not.toHaveProperty('pending_inbound');
  });
});

describe('datas BRT da coorte', () => {
  test('30 dias incluindo hoje, madrugada UTC ainda é dia anterior em BRT', () => {
    expect(recoveryPeriodBounds('30', new Date('2026-12-10T01:00:00Z'))).toEqual({ from: '2026-11-10T03:00:00.000Z', to: '2026-12-10T03:00:00.000Z' });
  });
  test('mês atual e sete dias', () => {
    expect(recoveryPeriodBounds('month', new Date('2026-12-09T12:00:00Z')).from).toBe('2026-12-01T03:00:00.000Z');
    expect(recoveryPeriodBounds('7', new Date('2026-12-09T12:00:00Z')).from).toBe('2026-12-03T03:00:00.000Z');
  });
});
