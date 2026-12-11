import { describe, expect, it } from 'vitest';
import fixture from './baseline.fixture.json';
import { adaptBaseline, editPremise } from './adapter';
import { normalizeMix, projectForecast } from './engine';
import type { Assumptions, ForecastBaseline } from './types';
const baseline = fixture as ForecastBaseline;
function scenario(): Assumptions {
  const a = adaptBaseline(baseline);
  const set = (key: keyof Assumptions, value: unknown) => { (a[key] as {value: unknown}).value = value; };
  for (const k of ['budget','organicVisits','scale','growth','aiPaying','aiNonConverted','monthlyAllocation','taxes','fixedCosts']) set(k as keyof Assumptions, 0);
  for (const k of ['r1','r2','r3','tail','tailLow','tailHigh','visitCheckout','checkoutEntry']) set(k as keyof Assumptions, 1);
  set('mix', [{plan:'essencial', provider:'pix', share:1, entryPrice:6.9}]);
  set('ticket', 30); set('base', []); set('fees', {pix:{percent:0,fixed:0},card:{percent:0,fixed:0}});
  return a;
}
const project = (a: Assumptions) => projectForecast(baseline, a, '2026-12');
describe('adaptador da base real conferida', () => {
  it('usa 146/745 como agregado sem vínculo, não taxa PIX', () => {
    const a = adaptBaseline(baseline);
    expect(a.checkoutEntry.value).toBe(146/745);
    expect(a.checkoutEntry.note).toContain('sem vínculo por sessão');
    expect(a.checkoutEntry.n).toBe(745);
    expect(a.checkoutEntry.period).toContain('2026-11-01');
  });
  it('separa IA de pagante, não convertido e rateio sem dupla contagem', () => {
    const a = adaptBaseline(baseline);
    expect(a.aiPaying.value).toBe(baseline.ai_per_paying_person_month);
    expect(a.aiNonConverted.value).toBeCloseTo((120.7859687025+149.73333525)/146);
    expect(a.monthlyAllocation.value).toBeCloseTo(94.5602424+38.6943375);
  });
  it('gasto sem venda fica fora da calibração de aquisição', () => {
    const b=structuredClone(baseline); b.ad_spend=[{month:'2026-11-01',amount_cents:100000,non_sales_cents:20000}];
    const a=adaptBaseline(b); expect(a.referenceBudget.value).toBe(800); expect(a.adVisitCost.value).toBeCloseTo(800/3590);
  });
  it('não inventa gasto, impostos, taxas ou fixos', () => {
    const a = adaptBaseline(baseline);
    for (const k of ['adVisitCost','fees','taxes','fixedCosts'] as const) {
      expect(a[k].value).toBeNull(); expect(a[k].confidence).toBe('não informado');
    }
  });
  it('ausência de custo de grupo continua lacuna', () => {
    const b = structuredClone(baseline); b.ai_costs = b.ai_costs.filter(g => g.cost_group !== 'uncovered');
    expect(adaptBaseline(b).aiNonConverted.value).toBeNull();
  });
  it('usa base 192 sem substituir pela foto 167 e preserva fontes', () => {
    const a = adaptBaseline(baseline);
    expect(a.base.value!.reduce((s,g)=>s+g.people,0)).toBe(192);
    expect(a.base.note).toContain('192'); expect(a.base.note).toContain('167');
    expect(project(a).sourceUpdates).toEqual(baseline.sources);
  });
  it('edição e voltar ao atual não mutam a base', () => {
    const a = adaptBaseline(baseline), edited = editPremise(a.r1, 0.9);
    expect(edited.value).toBe(0.9); expect(adaptBaseline(baseline).r1.value).toBe(194/338);
    expect(a.r1.value).toBe(194/338);
  });
});
describe('motor puro mensal BRT', () => {
  it('orçamento zero não exige custo por visita e não cria tráfego pago', () => {
    const a = scenario(), rows = project(a).months;
    expect(rows).toHaveLength(12);
    expect(rows.every(r=>r.adVisits===0 && r.entries===0 && r.result===0)).toBe(true);
  });
  it('orgânico continua com investimento zero', () => {
    const a=scenario(); a.organicVisits.value=31;
    expect(project(a).months[0].entries).toBe(31);
  });
  it('D7 cruza mês; D0 é entrada e não mensalidade imediata', () => {
    const a=scenario(); a.organicVisits.value=31;
    const rows=project(a).months;
    expect(rows[0].entryRevenue).toBeCloseTo(31*6.9);
    expect(rows[0].newPaying).toBeCloseTo(24);
    expect(rows[0].active).toBeCloseTo(24);
    expect(rows[0].recurringRevenue).toBeCloseTo(30*300/31);
    expect(rows[1].newPaying).toBeCloseTo(31);
  });
  it('crescimento segue B1(1+g)^m e Y=0 mantém custo constante', () => {
    const a=scenario(); a.budget.value=100; a.adVisitCost.value=1; a.growth.value=1;
    const r=project(a).months;
    expect(r[1].budget).toBe(200); expect(r[2].budget).toBe(400);
    expect(r[1].adVisits).toBe(200); expect(r[1].adVisitCost).toBe(1);
  });
  it('Y>0 dobra orçamento e aumenta custo por visita, sem escalar orgânico', () => {
    const a=scenario(); a.budget.value=100; a.adVisitCost.value=1; a.growth.value=1; a.scale.value=.2; a.organicVisits.value=10;
    const r=project(a).months;
    expect(r[1].adVisitCost).toBeCloseTo(1.2); expect(r[1].adVisits).toBeCloseTo(200/1.2);
    expect(r[1].organicVisits).toBe(10);
  });
  it('mistura renormaliza e respeita preços e meios', () => {
    const mix=normalizeMix([{plan:'essencial',provider:'pix',share:2,entryPrice:6.9},{plan:'direcao',provider:'card',share:1,entryPrice:9.9}]);
    expect(mix[0].share).toBe(2/3);
    const a=scenario(); a.mix.value=mix; a.organicVisits.value=30;
    expect(project(a).months[0].entryRevenue).toBeCloseTo(30*7.9);
    expect(()=>normalizeMix([{plan:'x',provider:'pix',share:0,entryPrice:6.9}])).toThrow();
  });
  it('base envelhece por vida e não aplica r1 novamente', () => {
    const a=scenario(); a.base.value=[{life:1,plan:'essencial',provider:'pix',people:10,monthly_cents:30000}];
    a.r1.value=0; a.r2.value=.5; a.r3.value=.2;
    const r=project(a).months;
    expect(r[0].active).toBeCloseTo(5); expect(r[1].active).toBeCloseTo(1);
    expect(r[0].newPaying).toBe(0);
  });
  it('cauda é faixa em horizonte finito, com amostra pequena', () => {
    const a=scenario(); a.organicVisits.value=31; a.tailLow.value=.3; a.tail.value=.6; a.tailHigh.value=.9;
    const r=project(a);
    expect(r.low[11].active!).toBeLessThan(r.months[11].active!);
    expect(r.high[11].active!).toBeGreaterThan(r.months[11].active!);
    expect(r.high).toHaveLength(12);
  });
  it('entrada sem conversão tem receita, custo de aquisição e zero pagante', () => {
    const a=scenario(); a.organicVisits.value=31; a.r1.value=0; a.aiNonConverted.value=2;
    const r=project(a).months[0];
    expect(r.recurringRevenue).toBe(0); expect(r.newPaying).toBe(0);
    expect(r.costs.aiNonConverted).toBe(62); expect(r.result).toBeCloseTo(31*6.9-62);
  });
  it('taxas, impostos e fixos ausentes não viram custo zero nem lucro', () => {
    const a=scenario(); a.organicVisits.value=31; a.fees.value=null; a.taxes.value=null; a.fixedCosts.value=null;
    const r=project(a).months[0];
    expect(r.totalCosts).toBeNull(); expect(r.result).toBeNull(); expect(r.accumulated).toBeNull();
    expect(r.partialResult).not.toBeNull(); expect(r.incomplete).toContain('custo: fees');
  });
  it('orçamento ausente permanece não informado, nunca zero', () => {
    const a=scenario(); a.budget.value=null;
    const r=project(a).months[0]; expect(r.budget).toBeNull(); expect(r.costs.ads).toBeNull(); expect(r.result).toBeNull();
  });
  it('sem CPV com orçamento positivo pede informe o custo', () => {
    const a=scenario(); a.budget.value=20000;
    const r=project(a).months[0];
    expect(r.adVisits).toBeNull(); expect(r.entries).toBeNull(); expect(r.result).toBeNull();
    expect(r.incomplete).toContain('informe o custo por visita de anúncio');
  });
  it('mistura ou retenção ausente não cria zero falso', () => {
    const a=scenario(); a.r2.value=null;
    expect(project(a).months[0].active).toBeNull();
    a.r2.value=1; a.mix.value=null;
    expect(project(a).months[0].entryRevenue).toBeNull();
  });
  it('taxas são separadas por meio e rateio mensal contado uma vez', () => {
    const a=scenario(); a.organicVisits.value=31; a.r1.value=0; a.monthlyAllocation.value=133.25;
    a.fees.value={pix:{percent:.01,fixed:.5},card:{percent:.1,fixed:1}};
    const r=project(a).months[0];
    expect(r.costs.fees).toBeCloseTo(31*(6.9*.01+.5)); expect(r.costs.allocation).toBe(133.25);
  });
  it('não muda seus inputs, datas BRT ou chamadas de rede', () => {
    const a=scenario(), before=JSON.stringify(a), b=JSON.stringify(baseline);
    project(a);
    expect(JSON.stringify(a)).toBe(before); expect(JSON.stringify(baseline)).toBe(b);
    expect(projectForecast(baseline,a).months[0].month).toBe('2026-12');
  });
  it('rejeita premissas inválidas e faixa invertida', () => {
    const a=scenario(); a.r1.value=1.1; expect(()=>project(a)).toThrow();
    a.r1.value=1; a.tailLow.value=1; a.tailHigh.value=.2; expect(()=>project(a)).toThrow();
  });
  it('12 meses e três faixas em menos de 50 ms, com base real', () => {
    const a=adaptBaseline(baseline); a.budget.value=20000; a.adVisitCost.value=1;
    project(a);
    const start=performance.now(); const r=project(a); const ms=performance.now()-start;
    console.log(`Motor, 12 meses + faixas: ${ms.toFixed(2)} ms`);
    expect(r.months[11].revenue).not.toBeNull(); expect(ms).toBeLessThan(50);
  });
});


describe('autorização da base inicial', () => {
  it('primeira renovação usa somente volta a autorizar, sem dupla penalidade', () => {
    const a=scenario(); a.reauthorize.value=.5;
    a.base.value=[{life:1,plan:'essencial',provider:'pix',people:10,monthly_cents:30000,authorization_class:'no_authorization'}];
    a.r2.value=.8;
    const r=project(a).months;
    expect(r[0].active).toBeCloseTo(5);
    expect(r[1].active).toBeCloseTo(5);
    expect(r[0].recurringRevenue!).toBeGreaterThan(120);
  });
  it('zero conservador preserva cobertura já paga sem cobrar renovação', () => {
    const a=scenario(); a.reauthorize.value=0;
    a.base.value=[{life:1,plan:'essencial',provider:'pix',people:10,monthly_cents:30000,authorization_class:'no_authorization'}];
    const r=project(a).months;
    expect(r[0].active).toBe(0);
    expect(r[0].recurringRevenue!).toBeGreaterThan(0);
    expect(r[1].recurringRevenue).toBe(0);
  });
  it('contrato normal não depende da premissa de reautorização', () => {
    const a=scenario(); a.reauthorize.value=0;
    a.base.value=[{life:1,plan:'essencial',provider:'card',people:10,monthly_cents:30000,authorization_class:'normal'}];
    expect(project(a).months[0].active).toBeCloseTo(10);
  });
  it('metadados financeiros usam a atualização real das fontes', () => {
    const a=adaptBaseline(baseline);
    for (const k of ['ticket','base','mix','r1','r2','r3','tail'] as const) expect(a[k].updatedAt).toBe(baseline.sources.woovi_snapshot.latest_fetched_at);
  });
});

it('reautorização 1 preserva todo o grupo na primeira renovação; depois usa a curva', () => {
 const a=scenario(); a.reauthorize.value=1; a.r2.value=.2; a.r3.value=.5;
 a.base.value=[{life:1,plan:'essencial',provider:'pix',people:10,monthly_cents:30000,authorization_class:'no_authorization'}];
 const r=project(a).months;
 expect(r[0].active).toBeCloseTo(10); expect(r[1].active).toBeCloseTo(5);
});
it('adaptador usa rejected_only_rate com amostra, período e confiança baixa', () => {
 const b=structuredClone(baseline); b.reauthorization={rate:0,measured:false,n:119,rejected_recovered:15,rejected_only_rate:15/119,period_from:'2026-08-16',period_to:'2026-11-03',reason:'auxiliar'};
 const p=adaptBaseline(b).reauthorize;
 expect(p.value).toBe(15/119); expect(p.n).toBe(119); expect(p.confidence).toBe('baixa'); expect(p.period).toBe('2026-08-16 — 2026-11-03'); expect(p.note).toBe('medido nas autorizações rejeitadas; cancelamentos sem histórico');
 b.reauthorization.rejected_only_rate=null; expect(adaptBaseline(b).reauthorize.value).toBe(0);
});
