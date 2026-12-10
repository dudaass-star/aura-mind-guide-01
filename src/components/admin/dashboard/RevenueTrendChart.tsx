import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip } from '@/components/ui/chart';
import { formatAdminDay, type RevenueSeriesPoint } from '@/lib/admin-comparison';

const config = {
  current: { label: 'Período atual', color: 'hsl(var(--chart-2))' },
  previous: { label: 'Período anterior', color: 'hsl(var(--muted-foreground))' },
};
const currency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const rangeLabel = (from?: string, to?: string) => from && to ? `${formatAdminDay(from)}${from === to ? '' : ` a ${formatAdminDay(to)}`}` : 'Sem dados';

function RevenueTooltip({ active, payload }: { active?: boolean; payload?: { payload: RevenueSeriesPoint }[] }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return <div className="max-w-xs rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-md">
    {point.current !== null && <p><span className="text-muted-foreground">Atual · {rangeLabel(point.currentFrom, point.currentTo)}</span><br /><strong>{currency(point.current)}</strong></p>}
    {point.previous !== null && <p className="mt-2"><span className="text-muted-foreground">Anterior · {rangeLabel(point.previousFrom, point.previousTo)}</span><br /><strong>{currency(point.previous)}</strong></p>}
    {point.partial && <p className="mt-2 text-muted-foreground">Grupo parcial no recorte ou ainda em andamento.</p>}
  </div>;
}

export function RevenueTrendChart({ data, hasPrevious }: { data: RevenueSeriesPoint[]; hasPrevious: boolean }) {
  return <ChartContainer config={config} className="h-[320px] w-full aspect-auto">
    <LineChart accessibilityLayer data={data} margin={{ top: 16, left: 4, right: 12, bottom: 4 }}>
      <CartesianGrid vertical={false} />
      <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={28} />
      <YAxis tickLine={false} axisLine={false} width={76} tickFormatter={value => `R$ ${Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`} />
      <ChartTooltip content={<RevenueTooltip />} />
      <ChartLegend content={<ChartLegendContent />} />
      <Line name="current" dataKey="current" type="monotone" stroke="var(--color-current)" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
      {hasPrevious && <Line name="previous" dataKey="previous" type="monotone" stroke="var(--color-previous)" strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4 }} connectNulls={false} isAnimationActive={false} />}
    </LineChart>
  </ChartContainer>;
}
