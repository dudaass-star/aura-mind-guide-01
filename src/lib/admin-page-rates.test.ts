// @ts-ignore — executor Bun do projeto.
import { test, expect } from 'bun:test';
import { PAGE_FIELDS, sumPageRows, type AdminPageRow } from './admin-page-history';
import { pageRates, formatPageRate, formatPageCount, smallPageSample } from './admin-page-rates';
const row = (humans: number, checkout: number, paid: number) => ({ ...Object.fromEntries(PAGE_FIELDS.map(f => [f, 0])), type: 'landing', page: 'v2', humans, checkout, paid }) as AdminPageRow;
test('taxas de landing usam as contagens aprovadas de outubro e dezembro', () => {
  expect(pageRates(row(3185, 644, 132)).map(([, n, d]) => formatPageRate(n, d))).toEqual(['20,2%', '4,1%', '20,5%']);
  expect(pageRates(row(1238, 226, 19)).map(([, n, d]) => formatPageRate(n, d))).toEqual(['18,3%', '1,5%', '8,4%']);
});
test('taxas mensais são calculadas após a soma, não média de taxas', () => {
  const total = sumPageRows([row(3000, 600, 120), row(185, 44, 12)])[0];
  expect(formatPageRate(total.paid, total.humans)).toBe('4,1%');
  expect(formatPageRate(total.paid, total.checkout)).toBe('20,5%');
});
test('checkout separa união paga, código PIX e formulário de cartão', () => {
  const r = { ...row(927, 0, 126), type: 'checkout', pix_paid: 117, pix_generated: 200, card_paid: 9, card_mounted: 50 } as AdminPageRow;
  expect(pageRates(r).map(([, n, d]) => formatPageRate(n, d))).toEqual(['13,6%', '58,5%', '18%']);
  expect(formatPageRate(0, 0)).toBe('—');
});
test('amostra pequena é por linha com limites estritos e formato pt-BR', () => {
  expect(smallPageSample(row(100, 20, 10))).toBe(false);
  expect(smallPageSample(row(99, 20, 10))).toBe(true);
  expect(smallPageSample(row(1000, 20, 9))).toBe(true);
  expect(formatPageCount(3185)).toBe('3.185');
});