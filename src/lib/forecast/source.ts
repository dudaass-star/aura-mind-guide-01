import { supabase } from '@/integrations/supabase/client';
import type { Assumptions, ForecastBaseline, Premise } from './types';
export interface BusinessCosts { id: boolean; pix_fee_percent: number | null; pix_fee_fixed_cents: number | null; card_fee_percent: number | null; card_fee_fixed_cents: number | null; tax_percent: number | null; fixed_costs_cents: number | null; updated_at?: string }
export interface AdSpend { month: string; amount_cents: number; non_sales_cents: number; observation: string | null; updated_at?: string }
export interface ForecastSource { baseline: ForecastBaseline | null; snapshotAt: string | null; business: BusinessCosts | null; ads: AdSpend[] }
/** Lê somente a foto pronta; custos e gastos continuam vivos. */
export async function fetchForecastSource(): Promise<ForecastSource> {
  const [base, business, ads] = await Promise.all([
    supabase.from('admin_forecast_baseline_snapshots').select('payload,computed_at').order('day', {ascending: false}).limit(1).maybeSingle(),
    supabase.from('admin_forecast_business_assumptions').select('*').eq('id', true).maybeSingle(),
    supabase.from('admin_forecast_ad_spend').select('*').order('month', {ascending: false}),
  ]);
  if (base.error) throw base.error;
  if (business.error) throw business.error;
  if (ads.error) throw ads.error;
  return { baseline: base.data?.payload as unknown as ForecastBaseline ?? null, snapshotAt: base.data?.computed_at ?? null, business: business.data, ads: ads.data ?? [] };
}
export async function saveBusinessCosts(row: BusinessCosts) {
  validateBusiness(row);
  const { data, error } = await supabase.from('admin_forecast_business_assumptions').upsert(row).select().single();
  if (error) throw error;
  return data as BusinessCosts;
}
export async function saveAdSpend(row: AdSpend) {
  if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(row.month) || !Number.isSafeInteger(row.amount_cents) || !Number.isSafeInteger(row.non_sales_cents) || row.amount_cents < 0 || row.non_sales_cents < 0 || row.non_sales_cents > row.amount_cents || (row.observation?.length ?? 0) > 500) throw new Error('Confira o mês, os valores e a observação. A parte sem venda não pode superar o total.');
  const { data, error } = await supabase.from('admin_forecast_ad_spend').upsert(row).select().single();
  if (error) throw error;
  return data as AdSpend;
}
export function validateBusiness(row: BusinessCosts) {
  for (const key of ['pix_fee_percent','card_fee_percent','tax_percent'] as const) if (row[key] !== null && (!Number.isFinite(row[key]) || row[key] < 0 || row[key] > 1)) throw new Error('Percentuais devem ficar entre 0% e 100%.');
  for (const key of ['pix_fee_fixed_cents','card_fee_fixed_cents','fixed_costs_cents'] as const) if (row[key] !== null && (!Number.isSafeInteger(row[key]) || row[key] < 0)) throw new Error('Valores devem ser não negativos, em centavos.');
}
export function applyBusiness(a: Assumptions, row: BusinessCosts | null): Assumptions {
  if (!row) return a;
  const saved = <T>(p: Premise<T>, value: T | null): Premise<T> => ({...p, value, source:'premissas do negócio salvas', updatedAt:row.updated_at ?? null, confidence:value === null ? 'não informado' : 'manual', period:'mensal', n:null});
  const feesComplete = [row.pix_fee_percent,row.pix_fee_fixed_cents,row.card_fee_percent,row.card_fee_fixed_cents].every(v => v !== null);
  return {...a, fees:saved(a.fees, feesComplete ? {pix:{percent:row.pix_fee_percent!,fixed:row.pix_fee_fixed_cents!/100},card:{percent:row.card_fee_percent!,fixed:row.card_fee_fixed_cents!/100}} : null), taxes:saved(a.taxes,row.tax_percent), fixedCosts:saved(a.fixedCosts,row.fixed_costs_cents === null ? null : row.fixed_costs_cents/100)};
}

export function forecastSnapshotDelayed(at: string, now = Date.now()) { return now - new Date(at).getTime() > 36 * 60 * 60 * 1000; }
