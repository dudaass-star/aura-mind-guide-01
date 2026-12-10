import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BarChart, Bar, CartesianGrid, XAxis, YAxis } from 'recharts';
import { AdminMetricCard } from './dashboard/AdminMetricCard';
import { AdminChartCard } from './dashboard/AdminChartCard';
import { AdminDetails } from './dashboard/AdminDetails';
import { AdminAlertStrip } from './dashboard/AdminAlertStrip';
import { AdminSparkline } from './dashboard/AdminSparkline';
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from '@/components/ui/chart';
import { classifyPixDays, pixBrtDay, pixWindowStart, pixDayPresentation, type PixDayRow, type PixSubscription, type PixCharge } from '@/lib/admin-pix-days';
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// Painel do débito mensal do PIX Automático (Woovi), dia a dia.
//
// Por que existe: quando o mensal do 8º dia não sai, o dinheiro simplesmente não
// entra e ninguém percebe — foi o caso dos mandatos cuja tentativa foi disparada
// contra a parcela errada (vencimento em 2027). Aqui cada dia mostra, no mesmo
// universo: quem venceu, quem pagou, quem ainda aguarda veredito da tentativa e
// quem teve a autorização negada pelo banco (esses não são cobráveis).

type DayRow = PixDayRow;
const subscriptionFields = 'subscription_id, customer_name, plan, value_cents, status, next_charge_date, entry_paid_at, replaced_by_subscription_id';
const chargeFields = 'id, subscription_id, kind, status, due_date, paid_at, value_cents';
async function readPages<T>(query: (offset: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await query(offset);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}
const brtToday = () => pixBrtDay();

function money(cents: number) {
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

export default function PixAutomaticoDiaPanel() {
  const [loading, setLoading] = useState(true);
  const [readError, setReadError] = useState<string | null>(null);
  const [days, setDays] = useState<DayRow[]>([]);
  const [hojeDetalhe, setHojeDetalhe] = useState<
    { nome: string; plano: string; valor: number; situacao: string }[]
  >([]);

  useEffect(() => {
    void load();
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      setReadError(null);
      const hoje = brtToday(), desde = pixWindowStart(hoje);
      const [stoppedSubs, paidCharges] = await Promise.all([
        readPages<PixSubscription>(offset => supabase.from('woovi_subscriptions').select(subscriptionFields).not('subscription_id', 'is', null).gte('next_charge_date', desde).lte('next_charge_date', hoje).order('id').range(offset, offset + 999)),
        readPages<PixCharge>(offset => supabase.from('woovi_charges').select(chargeFields).not('paid_at', 'is', null).neq('kind', 'entry').gte('due_date', desde).lte('due_date', hoje).order('id').range(offset, offset + 999)),
      ]);
      const subsById = new Map(stoppedSubs.map(s => [s.subscription_id, s]));
      const paidIds = [...new Set(paidCharges.map(c => c.subscription_id).filter((id): id is string => !!id))];
      // Lê também mandatos cujo próximo vencimento já avançou após o pagamento.
      for (let offset = 0; offset < paidIds.length; offset += 200) {
        const batch = paidIds.slice(offset, offset + 200);
        const found = await readPages<PixSubscription>(page => supabase.from('woovi_subscriptions').select(subscriptionFields).in('subscription_id', batch).order('id').range(page, page + 999));
        found.forEach(s => subsById.set(s.subscription_id, s));
      }
      const ids = [...subsById.keys()].filter((id): id is string => !!id);
      const charges = [...paidCharges];
      // Inclui parcelas de entrada para reconhecer a base sem alterar o financeiro.
      for (let offset = 0; offset < ids.length; offset += 200) {
        const batch = ids.slice(offset, offset + 200);
        charges.push(...await readPages<PixCharge>(page => supabase.from('woovi_charges').select(chargeFields).in('subscription_id', batch).order('id').range(page, page + 999)));
      }
      const result = classifyPixDays([...subsById.values()], charges, hoje);
      setDays(result.days);
      setHojeDetalhe(result.people);
    } catch {
      setReadError('Não foi possível carregar os ciclos PIX; ausência de leitura não é zero.');
    } finally {
      setLoading(false);
    }
  };

  const badge = (situacao: string) => {
    if (situacao === "Pago") return <Badge className="bg-emerald-600 text-white text-[10px]">Pago</Badge>;
    if (situacao === "Pago na janela seguinte") return <Badge variant="outline" className="border-emerald-600 text-emerald-700 text-[10px]">Pago na janela seguinte</Badge>;
    if (situacao === "Aguardando veredito") return <Badge variant="secondary" className="text-[10px]">Aguardando veredito</Badge>;
    if (situacao === "Autorização negada") return <Badge variant="outline" className="text-[10px]">Autorização negada</Badge>;
    return <Badge variant="destructive" className="text-[10px]">Sem cobrança</Badge>;
  };

  const today = brtToday();
  const { current, series, trend } = pixDayPresentation(days, today);
  const keys = [['venceram', 'Venceram', 'Mandatos com débito previsto para hoje, pagos ou não. Base: entrada paga no mandato ou em parcela de entrada. Cada mandato/vencimento conta uma vez; pagos continuam mesmo após substituição.'], ['pagos', 'Pagos', 'Parcelas não-entry pagas com vencimento hoje e dia do pagamento em BRT igual ou posterior ao vencimento. Pagamento anterior ao vencimento não conta; inclui pagamento na janela seguinte e mandatos já avançados ou substituídos.'], ['aguardando', 'Aguardando', 'Vencimentos de hoje com tentativa pedida à Woovi e ainda sem veredito.'], ['semTentativa', 'Sem cobrança', 'Vencimentos de hoje sem pagamento, sem tentativa pendente e sem autorização negada. Negados ficam separados nas barras.']] as const;
  return (
    <div className="space-y-5 py-4 font-admin">
      <div><h2 className="text-lg font-semibold">PIX e disputas</h2><p className="text-sm text-muted-foreground">Dentro do que venceu, o que foi pago ou aguarda cobrança?</p></div>
      <AdminAlertStrip groups={[{title:'Janela e base',warnings:['Exceção ao filtro do painel: cartões mostram hoje (BRT); barras preservam a janela fixa de 14 dias mais hoje. São ciclos por vencimento, não receita recebida no período. Base com entrada paga no mandato ou em parcela. Pagos continuam após substituição; parados substituídos ficam fora.']}]} />
      <section aria-label="Números-chave de PIX" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {keys.map(([key,title,definition])=><AdminMetricCard key={key} title={title} value={current[key].toLocaleString('pt-BR')} definition={definition} detail={`Hoje · ${today.split('-').reverse().join('/')} · posição atual`} loading={loading} error={readError ?? undefined} trend={<AdminSparkline values={trend.map(d=>d[key])} label={`${title}: últimos 14 dias por vencimento`} />} />)}
      </section>
      <AdminChartCard title="PIX por data de vencimento" description="Pagos + aguardando + sem cobrança + negados = venceram" error={readError ?? undefined} loading={loading} empty={!days.length&&!loading?'Nenhum vencimento nos últimos 14 dias.':undefined}>
        <ChartContainer config={{pagos:{label:'Pagos',color:'hsl(var(--primary))'},aguardando:{label:'Aguardando',color:'hsl(var(--chart-2))'},semTentativa:{label:'Sem cobrança',color:'hsl(var(--muted-foreground))'},negados:{label:'Autorização negada',color:'hsl(var(--chart-4))'}}} className="h-[300px] w-full aspect-auto">
          <BarChart accessibilityLayer data={series}><CartesianGrid vertical={false}/><XAxis dataKey="dia" tickFormatter={d=>d.slice(5).split('-').reverse().join('/')}/><YAxis allowDecimals={false}/><ChartTooltip content={<ChartTooltipContent/>}/><ChartLegend content={<ChartLegendContent/>}/>{['pagos','aguardando','semTentativa','negados'].map(key=><Bar key={key} dataKey={key} stackId="vencimentos" fill={`var(--color-${key})`} isAnimationActive={false}/>)}</BarChart>
        </ChartContainer>
      </AdminChartCard>
      <AdminDetails title="Tabela de vencimentos e critérios">
        <div className="flex items-center justify-between gap-3"><p className="text-xs text-muted-foreground">Entrada paga pelo mandato ou pela parcela de entrada. Pago: parcela não-entry com vencimento no dia e pagamento em BRT igual ou posterior ao vencimento; pagamento anterior não conta (inclui o registro inconsistente de 91 dias antes). Deduplicação por mandato e vencimento. Parados substituídos ficam fora; pagos substituídos permanecem. Recebido soma as parcelas pagas atribuídas ao vencimento, não o caixa por data de pagamento.</p><Button variant="ghost" size="sm" className="text-xs" onClick={()=>void load()}>Atualizar</Button></div>
        {loading ? <p className="text-xs text-muted-foreground">Carregando…</p> : <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-muted-foreground">
                  <tr className="text-left">
                    <th className="py-1 pr-3">Dia</th>
                    <th className="py-1 pr-3">Venceram</th>
                    <th className="py-1 pr-3">Pagos</th>
                    <th className="py-1 pr-3">Aguardando</th>
                    <th className="py-1 pr-3">Sem cobrança</th>
                    <th className="py-1 pr-3">Aut. negada</th>
                    <th className="py-1">Recebido</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((d) => (
                    <tr key={d.dia} className="border-t">
                      <td className="py-1 pr-3 font-medium">{d.dia.split("-").reverse().join("/")}</td>
                      <td className="py-1 pr-3">{d.venceram.toLocaleString('pt-BR')}</td>
                      <td className="py-1 pr-3 font-medium">{d.pagos.toLocaleString('pt-BR')}</td>
                      <td className="py-1 pr-3">{d.aguardando.toLocaleString('pt-BR')}</td>
                      <td className="py-1 pr-3 ">{d.semTentativa.toLocaleString('pt-BR')}</td>
                      <td className="py-1 pr-3">{d.negados.toLocaleString('pt-BR')}</td>
                      <td className="py-1">{money(d.valorPago)}</td>
                    </tr>
                  ))}
                  {days.length === 0 && (
                    <tr><td colSpan={7} className="py-2 text-muted-foreground">Nenhum vencimento nos últimos 14 dias.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

        </>}
      </AdminDetails>
      <AdminDetails title="Hoje, pessoa por pessoa">

              {hojeDetalhe.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhum débito previsto para hoje.</p>
              ) : (
                <ul className="space-y-1">
                  {hojeDetalhe.map((p, i) => (
                    <li key={`${p.nome}-${i}`} className="flex items-center justify-between gap-2 text-xs border-t pt-1">
                      <span className="truncate">{p.nome}</span>
                      <span className="text-muted-foreground whitespace-nowrap">{p.plano} · {money(p.valor)}</span>
                      {badge(p.situacao)}
                    </li>
                  ))}
                </ul>
              )}
      </AdminDetails>
    </div>
  );
}
