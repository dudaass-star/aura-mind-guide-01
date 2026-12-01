import { afterAll, expect, test } from 'bun:test';
import { isTrustedWinbackRequest } from '../supabase/functions/winback-canceled-users/auth.ts';

const originalDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
const secrets = new Map([
  ['LOVABLE_CRON_SECRET', 'segredo-agendador-teste'],
  ['LOVABLE_CRON_SECRET_PREVIOUS', 'segredo-anterior-teste'],
]);
Object.defineProperty(globalThis, 'Deno', {
  configurable: true,
  value: { env: { get: (name: string) => secrets.get(name) } },
});
afterAll(() => {
  if (originalDeno) Object.defineProperty(globalThis, 'Deno', originalDeno);
  else Reflect.deleteProperty(globalThis, 'Deno');
});

const request = (headers: HeadersInit = {}) => new Request('https://example.test', { headers });

test('agendador autenticado pode executar recuperação real', () => {
  expect(isTrustedWinbackRequest(request({ Authorization: 'Bearer segredo-agendador-teste' }), 'servico-teste')).toBe(true);
});
test('credencial interna existente permanece válida', () => {
  expect(isTrustedWinbackRequest(request({ Authorization: 'Bearer servico-teste' }), 'servico-teste')).toBe(true);
});
test('chave pública em apikey nunca autoriza envio', () => {
  expect(isTrustedWinbackRequest(request({ apikey: 'chave-publica-teste' }), 'servico-teste')).toBe(false);
});
test('chave pública em Authorization nunca autoriza envio', () => {
  expect(isTrustedWinbackRequest(request({ Authorization: 'Bearer chave-publica-teste' }), 'servico-teste')).toBe(false);
});
test('requisição sem credencial não é interna', () => {
  expect(isTrustedWinbackRequest(request(), 'servico-teste')).toBe(false);
});
test('rotação mantém temporariamente a credencial anterior válida', () => {
  expect(isTrustedWinbackRequest(request({ Authorization: 'Bearer segredo-anterior-teste' }), 'servico-teste')).toBe(true);
});