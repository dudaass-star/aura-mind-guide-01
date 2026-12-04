import { test, expect } from 'bun:test';
import { v6DemoPhase } from '../src/lib/v6-demo-timing';

test('conversa revela a primeira resposta em menos de um segundo e termina em três segundos', () => {
  expect(v6DemoPhase('naturalidade', 799)).toBe(1);
  expect(v6DemoPhase('naturalidade', 800)).toBe(2);
  expect(v6DemoPhase('naturalidade', 2999)).toBe(5);
  expect(v6DemoPhase('naturalidade', 3000)).toBe(6);
});

test('as demais demonstrações completam as entradas em menos de três segundos sem reinício automático', () => {
  expect(v6DemoPhase('praticidade', 1600)).toBe(2);
  expect(v6DemoPhase('praticidade', 18000)).toBe(3);
});

test('encontro abre com título, acrescenta duração, sobe e só depois revela as três etapas', () => {
  expect(v6DemoPhase('encontros', 349)).toBe(0);
  expect(v6DemoPhase('encontros', 350)).toBe(1);
  expect(v6DemoPhase('encontros', 949)).toBe(1);
  expect(v6DemoPhase('encontros', 950)).toBe(2);
  expect(v6DemoPhase('encontros', 1549)).toBe(2);
  expect(v6DemoPhase('encontros', 1550)).toBe(3);
  expect(v6DemoPhase('encontros', 2150)).toBe(4);
  expect(v6DemoPhase('encontros', 2750)).toBe(5);
  expect(v6DemoPhase('encontros', 18000)).toBe(5);
});