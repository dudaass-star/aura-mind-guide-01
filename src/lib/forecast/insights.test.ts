import { describe, expect, it } from 'vitest';
import fixture from './baseline.fixture.json';
import { adaptBaseline } from './adapter';
import { projectForecast } from './engine';
import { acquisitionCosts, adjust, cohortPaybacks, equilibrium, lifetime, payback, reverseGoal, sensitivity } from './insights';
import type { ForecastBaseline, ForecastMonth } from './types';
const b=fixture as ForecastBaseline;
function scenario() {
  const a=adaptBaseline(b);
  for(const key of ['budget','growth','scale','organicVisits','aiPaying','aiNonConverted','monthlyAllocation','taxes','fixedCosts'] as const) a[key].value=0;
  for(const key of ['visitCheckout','checkoutEntry','r1','r2','r3','tail','tailLow','tailHigh'] as const) a[key].value=1;
  a.ticket.value=10;a.adVisitCost.value=1;a.base.value=[];a.mix.value=[{plan:'essencial',provider:'pix',share:2,entryPrice:5}];
  a.fees.value={pix:{percent:0,fixed:0},card:{percent:0,fixed:0}};
  return a;
}
describe('LTV finito e contribuição',()=>{
  it('12 ciclos, entrada líquida e IA dos não convertidos com custos conhecidos',()=>{
    const a=scenario();a.r1.value=.5;a.aiPaying.value=1;a.aiNonConverted.value=2;a.taxes.value=.1;a.fees.value={pix:{percent:.1,fixed:1},card:{percent:.2,fixed:2}};
    const r=lifetime(a);
    expect(r.payerRevenue).toBe(120);expect(r.entryRevenue).toBe(65);
    expect(r.payerContribution).toBe(72);expect(r.entryContribution).toBe(38);
  });
  it('não perpetua cauda e mostra faixa baixa/central/alta',()=>{
    const a=scenario();expect(lifetime(a,0).payerRevenue).toBe(30);expect(lifetime(a,1).payerRevenue).toBe(120);expect(lifetime(a,.5).payerRevenue!).toBeGreaterThan(30);expect(lifetime(a,.5).payerRevenue!).toBeLessThan(120);
  });
  it('taxas/impostos ausentes não viram contribuição completa',()=>{
    const a=scenario();a.fees.value=null;a.taxes.value=null;
    const r=lifetime(a);expect(r.payerContribution).toBeNull();expect(r.entryContribution).toBeNull();expect(r.payerPartial).toBe(120);
  });
});
describe('CPA, payback e equilíbrio',()=>{
  it('CPA exclui orgânico e base inicial',()=>{
    const a=scenario();a.budget.value=100;a.organicVisits.value=1000;a.r1.value=.5;
    const r=acquisitionCosts(projectForecast(b,a),a);
    expect(r.entries).toBe(1200);expect(r.perEntry).toBe(1);expect(r.perPayer).toBe(2);
  });
  it('sem entrada de anúncio ou gasto não há CPA/payback falso',()=>{
    const a=scenario();a.organicVisits.value=100;
    expect(acquisitionCosts(projectForecast(b,a),a).perEntry).toBeNull();expect(payback([1,2],0)).toBe('Não informado');
  });
  it('payback usa soma de contribuições e respeita 12 meses',()=>{
    expect(payback([3,4,5],10)).toBe('3 meses');expect(payback(Array(12).fill(1),13)).toBe('Mais de 12 meses');expect(payback([3,null,100],10)).toBe('Não informado');
  });
  it('payback da turma inclui IA dos não convertidos e exclui orgânico',()=>{
    const a=scenario();a.budget.value=31;a.r1.value=0;a.aiNonConverted.value=10;a.organicVisits.value=1000;
    const r=cohortPaybacks(b,a,projectForecast(b,a));expect(r[0].value).toBe('Mais de 12 meses');
    a.aiNonConverted.value=0;expect(cohortPaybacks(b,a,projectForecast(b,a))[0].value).toBe('1 mês');
    a.fees.value=null;expect(cohortPaybacks(b,a,projectForecast(b,a))[0].value).toBe('Não informado');
  });
  it('equilíbrio mensal não é equilíbrio acumulado',()=>{
    const rows=[{month:'2026-12',result:-10,accumulated:-10},{month:'2027-01',result:6,accumulated:-4},{month:'2027-02',result:5,accumulated:1}] as ForecastMonth[];
    expect(equilibrium(rows)).toBe('2027-01');expect(equilibrium(rows,true)).toBe('2027-02');expect(equilibrium(rows.slice(0,2),true)).toBe('Não alcançado em 12 meses');
    expect(equilibrium([{month:'2026-12',result:null,accumulated:null}] as ForecastMonth[],true)).toBe('Não informado');
  });
});
describe('sensibilidade isolada e busca reversa',()=>{
  it('+10% mantém os outros indicadores, normaliza mistura e limita taxas',()=>{
    const a=scenario();a.visitCheckout.value=.95;const before=JSON.stringify(a),c=adjust(a,'visitCheckout',a.visitCheckout.value*1.1);
    expect(c.visitCheckout.value).toBe(1);expect(c.ticket.value).toBe(10);expect(c.mix.value![0].share).toBe(1);expect(JSON.stringify(a)).toBe(before);
  });
  it('custo por visita maior piora resultado, sem mudança no orgânico',()=>{
    const a=scenario();a.budget.value=100;a.organicVisits.value=10;
    const rows=sensitivity(b,a);expect(rows).toHaveLength(9);expect(rows.find(r=>r.key==='adVisitCost')!.deltaBalance!).toBeLessThan(0);
  });
  it('meta alcançável encontra investimento dentro de 10×',()=>{
    const a=scenario();a.budget.value=10;
    const r=reverseGoal(b,a,'budget','active',200);
    expect(r.feasible).toBe(true);expect(r.value).toBeGreaterThan(10);expect(r.value).toBeLessThanOrEqual(100);expect(r.achieved).toBeCloseTo(200,2);
  });
  it('meta inviável informa o melhor limite e não passa de 100%',()=>{
    const a=scenario();a.budget.value=10;a.r1.value=.5;
    const r=reverseGoal(b,a,'r1','active',10000);
    expect(r.feasible).toBe(false);expect(r.value).toBe(1);expect(r.upper).toBe(1);expect(r.achieved).toBeGreaterThan(0);
  });
  it('busca CPV decrescente, estritamente positivo; sem custos não busca lucro',()=>{
    const a=scenario();a.budget.value=10;
    const r=reverseGoal(b,a,'adVisitCost','active',200);expect(r.feasible).toBe(true);expect(r.value).toBeGreaterThan(0);expect(r.value).toBeLessThan(1);
    a.fees.value=null;expect(()=>reverseGoal(b,a,'budget','result',100)).toThrow('Complete');expect(()=>reverseGoal(b,a,'budget','active',-1)).toThrow();
  });
});
it('investimento atual zero limita a busca a zero, sem orçamento inventado',()=>{
 const a=scenario(); const r=reverseGoal(b,a,'budget','active',100);
 expect(r.feasible).toBe(false);expect(r.lower).toBe(0);expect(r.upper).toBe(0);expect(r.value).toBe(0);
});
it('IA dos não convertidos ausente deixa só contribuição por entrada incompleta',()=>{
 const a=scenario();a.aiNonConverted.value=null;const r=lifetime(a);
 expect(r.payerContribution).toBe(120);expect(r.entryContribution).toBeNull();expect(r.entryPartial).not.toBeNull();
});
it('meta financeira busca resultado completo ou saldo parcial explicitamente',()=>{
 const a=scenario();a.budget.value=10;
 const result=reverseGoal(b,a,'budget','result',10000);
 expect(result.feasible).toBe(true);expect(result.achieved).toBeCloseTo(10000,2);
 a.fees.value=null;a.taxes.value=null;
 const partial=reverseGoal(b,a,'budget','partial',10000);
 expect(partial.feasible).toBe(true);expect(partial.achieved).toBeCloseTo(10000,2);
});
