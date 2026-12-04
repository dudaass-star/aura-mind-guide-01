import { test, expect } from 'bun:test';
import { v6DemoPhase } from '../src/lib/v6-demo-timing';

test('escuta abre com título, revela subtítulo, ancora e apresenta mensagem, resposta e voz em até três segundos', () => {
  expect(v6DemoPhase('naturalidade', 349)).toBe(0);
  expect(v6DemoPhase('naturalidade', 350)).toBe(1);
  expect(v6DemoPhase('naturalidade', 950)).toBe(2);
  expect(v6DemoPhase('naturalidade', 1550)).toBe(3);
  expect(v6DemoPhase('naturalidade', 2200)).toBe(4);
  expect(v6DemoPhase('naturalidade', 2799)).toBe(4);
  expect(v6DemoPhase('naturalidade', 2800)).toBe(5);
  expect(v6DemoPhase('naturalidade', 18000)).toBe(5);
});

test('oração revela subtítulo, ancora, apresenta capa, verso e voz em até três segundos', () => {
  expect(v6DemoPhase('oracoes', 349)).toBe(0);
  expect(v6DemoPhase('oracoes', 350)).toBe(1);
  expect(v6DemoPhase('oracoes', 950)).toBe(2);
  expect(v6DemoPhase('oracoes', 1550)).toBe(3);
  expect(v6DemoPhase('oracoes', 2200)).toBe(4);
  expect(v6DemoPhase('oracoes', 2800)).toBe(5);
  expect(v6DemoPhase('oracoes', 18000)).toBe(5);
});

test('agendamento apresenta subtítulo, ancora o título e revela horário e ação em até três segundos', () => {
  expect(v6DemoPhase('praticidade', 349)).toBe(0);
  expect(v6DemoPhase('praticidade', 350)).toBe(1);
  expect(v6DemoPhase('praticidade', 949)).toBe(1);
  expect(v6DemoPhase('praticidade', 950)).toBe(2);
  expect(v6DemoPhase('praticidade', 1550)).toBe(3);
  expect(v6DemoPhase('praticidade', 2199)).toBe(3);
  expect(v6DemoPhase('praticidade', 2200)).toBe(4);
  expect(v6DemoPhase('praticidade', 18000)).toBe(4);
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