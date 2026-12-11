import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: mocks }));
import { applyBusiness, forecastSnapshotDelayed, fetchForecastSource, saveAdSpend, saveBusinessCosts, validateBusiness } from './source';
import type { BusinessCosts } from './source';
import { adaptBaseline } from './adapter';
import fixture from './baseline.fixture.json';
import type { ForecastBaseline } from './types';
const costs: BusinessCosts = { id:true, pix_fee_percent:null, pix_fee_fixed_cents:null, card_fee_percent:null, card_fee_fixed_cents:null, tax_percent:null, fixed_costs_cents:null };
beforeEach(() => vi.resetAllMocks());
describe('premissas administrativas isoladas', () => {
  it('custos ausentes continuam incompletos; zero informado é válido', () => {
    const a=adaptBaseline(fixture as ForecastBaseline);
    expect(applyBusiness(a,costs).fees.value).toBeNull();
    const complete={...costs,pix_fee_percent:0,pix_fee_fixed_cents:0,card_fee_percent:0,card_fee_fixed_cents:0,tax_percent:0,fixed_costs_cents:0};
    validateBusiness(complete);
    expect(applyBusiness(a,complete).fees.value).toEqual({pix:{percent:0,fixed:0},card:{percent:0,fixed:0}});
  });
  it('percentuais fora de 0–100% e centavos fracionados são recusados antes da gravação', async () => {
    await expect(saveBusinessCosts({...costs,tax_percent:1.1})).rejects.toThrow();
    await expect(saveBusinessCosts({...costs,fixed_costs_cents:1.5})).rejects.toThrow();
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it('campanha sem venda não pode superar investimento', async () => {
    await expect(saveAdSpend({month:'2026-11-01',amount_cents:100,non_sales_cents:101,observation:null})).rejects.toThrow();
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it('grava somente a tabela administrativa de gasto, sem chamar a RPC', async () => {
    const row={month:'2026-11-01',amount_cents:2000000,non_sales_cents:100000,observation:'Campanha institucional'};
    const upsert=vi.fn().mockReturnValue({select:()=>({single:async()=>({data:row,error:null})})});
    mocks.from.mockReturnValue({upsert});
    expect(await saveAdSpend(row)).toEqual(row);
    expect(mocks.from).toHaveBeenCalledWith('admin_forecast_ad_spend');
    expect(upsert).toHaveBeenCalledWith(row);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('lê foto pronta e custos/gastos separados, sem RPC', async () => {
    mocks.from.mockImplementation((name:string)=>({select:()=>name==='admin_forecast_baseline_snapshots'?{order:()=>({limit:()=>({maybeSingle:async()=>({data:{payload:fixture,computed_at:'2026-12-11T03:38:00Z'},error:null})})})}:name==='admin_forecast_ad_spend'?{order:async()=>({data:[],error:null})}:{eq:()=>({maybeSingle:async()=>({data:null,error:null})})}}));
    const data=await fetchForecastSource();
    expect(data.baseline).toBe(fixture);
    expect(data.snapshotAt).toBe('2026-12-11T03:38:00Z');
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(data.business).toBeNull();
  });
  it('sem foto não dispara cálculo', async () => {
    mocks.from.mockImplementation((name:string)=>({select:()=>name==='admin_forecast_baseline_snapshots'?{order:()=>({limit:()=>({maybeSingle:async()=>({data:null,error:null})})})}:name==='admin_forecast_ad_spend'?{order:async()=>({data:[],error:null})}:{eq:()=>({maybeSingle:async()=>({data:null,error:null})})}}));
    expect((await fetchForecastSource()).baseline).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('avisa apenas depois de 36 horas', () => {
    const at='2026-12-11T03:38:00Z', now=Date.parse(at);
    expect(forecastSnapshotDelayed(at,now+36*3600000)).toBe(false);
    expect(forecastSnapshotDelayed(at,now+36*3600000+1)).toBe(true);
  });
});
it('recusa negativos e mês inválido antes de acessar a rede', async () => {
 await expect(saveBusinessCosts({...costs,tax_percent:-.1})).rejects.toThrow();
 await expect(saveBusinessCosts({...costs,fixed_costs_cents:-1})).rejects.toThrow();
 for (const row of [{month:'2026-13-01',amount_cents:100,non_sales_cents:0,observation:null},{month:'2026-11-02',amount_cents:100,non_sales_cents:0,observation:null},{month:'2026-11-01',amount_cents:-1,non_sales_cents:0,observation:null}]) await expect(saveAdSpend(row)).rejects.toThrow();
 expect(mocks.from).not.toHaveBeenCalled();
});
