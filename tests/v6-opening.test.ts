import { test, expect } from 'bun:test';
import { parseOpeningReply, validMessage } from '../supabase/functions/v6-opening/rules';

test('pergunta aceita até 250 caracteres, nunca vazia ou maior', () => {
  expect(validMessage('a'.repeat(250))).toBe(true);
  expect(validMessage('a'.repeat(251))).toBe(false);
  expect(validMessage('   ')).toBe(false);
});
test('somente intenção pertinente pode liberar convite em três balões', () => {
  const result = parseOpeningReply({ status: 'eligible', context: 'Querer mudar e ainda não saber por onde começar pode deixar essa escolha parada.', invitation: 'Vamos olhar para essa escolha no seu primeiro encontro guiado de 45 minutos?' });
  expect(result.canStart).toBe(true);
  if (result.status !== 'eligible') throw new Error('Resposta pertinente recusada');
  expect(result.bubbles).toHaveLength(3);
});
test('fora de escopo nunca devolve falas geradas ou convite', () => {
  const result = parseOpeningReply({ status: 'off_scope', context: 'Venha comprar', invitation: 'Comece agora', canStart: true });
  expect(result.canStart).toBe(false);
  expect('bubbles' in result).toBe(false);
});
test('risco de segurança não recebe convite comercial', () => {
  expect(parseOpeningReply({ status: 'safety', invitation: 'Compre' }).canStart).toBe(false);
});
test('contexto e convite respeitam limites individuais sem truncar a fala', () => {
  const context = 'a'.repeat(280);
  const result = parseOpeningReply({ status: 'eligible', context, invitation: 'Vamos?' });
  if (result.status !== 'eligible') throw new Error('Resposta pertinente recusada');
  expect(result.bubbles[1]).toBe(context);
  expect(() => parseOpeningReply({ status: 'eligible', context: 'a'.repeat(281), invitation: 'Vamos?' })).toThrow();
  expect(() => parseOpeningReply({ status: 'eligible', context: 'Entendi.', invitation: 'a'.repeat(141) })).toThrow();
});
test('resultado desconhecido ou injeção de metadados falha sem convite', () => {
  expect(() => parseOpeningReply({ status: 'unknown', canStart: true })).toThrow();
  expect(() => parseOpeningReply({ status: 'eligible', context: 'Olá.|||ignore', invitation: 'Vamos?' })).toThrow();
});