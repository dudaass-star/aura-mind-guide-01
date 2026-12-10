import type { AdminPageRow } from './admin-page-history';

export const formatPageCount = (value: number) => value.toLocaleString('pt-BR');
export const formatPageRate = (numerator: number, denominator: number) => denominator > 0
  ? `${(numerator / denominator * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—';
export const smallPageSample = (row: AdminPageRow) => row.humans < 100 || row.paid < 10;
export function pageRates(row: AdminPageRow): ReadonlyArray<readonly [string, number, number]> {
  return row.type === 'landing' ? [
    ['Abriu checkout ÷ humanas', row.checkout, row.humans],
    ['Pagou ÷ humanas', row.paid, row.humans],
    ['Pagou ÷ abriu checkout', row.paid, row.checkout],
  ] as const : [
    ['Pagou ÷ abriu', row.paid, row.humans],
    ['PIX pago ÷ código gerado', row.pix_paid, row.pix_generated],
    ['Cartão pago ≈ ÷ formulário aberto', row.card_paid, row.card_mounted],
  ] as const;
}