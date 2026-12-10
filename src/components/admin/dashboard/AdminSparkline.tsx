import { Line, LineChart } from 'recharts';
import { ChartContainer } from '@/components/ui/chart';

const config = {
  current: { label: 'Período atual', color: 'hsl(var(--chart-2))' },
  secondary: { label: 'Comparação', color: 'hsl(var(--primary))' },
};

export function AdminSparkline({ values, secondary, label }: { values: (number | null)[]; secondary?: number[]; label: string }) {
  const data = values.map((value, index) => ({ index, current: value, secondary: secondary?.[index] ?? null }));
  return <div className="h-10 w-full" role="img" aria-label={label}>
    <ChartContainer config={config} className="h-full w-full aspect-auto">
      <LineChart accessibilityLayer data={data} margin={{ top: 4, right: 2, bottom: 2, left: 2 }}>
        <Line type="monotone" dataKey="current" stroke="var(--color-current)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
        {secondary && <Line type="monotone" dataKey="secondary" stroke="var(--color-secondary)" strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls={false} />}
      </LineChart>
    </ChartContainer>
  </div>;
}
