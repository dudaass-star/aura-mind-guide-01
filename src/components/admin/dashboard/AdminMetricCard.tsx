import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { DeltaDirection, DeltaTone } from '@/lib/admin-comparison';
import { AdminDefinitionTooltip } from './AdminDefinitionTooltip';

export interface AdminDelta {
  direction: DeltaDirection;
  tone: DeltaTone;
  text: string;
}

export function AdminMetricCard({ title, value, definition, delta, detail, trend, loading, error, onRetry }: {
  title: string;
  value: ReactNode;
  definition: string;
  delta?: AdminDelta;
  detail?: string;
  trend?: ReactNode;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
}) {
  const DeltaIcon = delta?.direction === 'up' ? ArrowUp : delta?.direction === 'down' ? ArrowDown : Minus;
  return <Card className="flex min-w-0 flex-col rounded-xl p-4 shadow-sm" aria-label={title}>
    <div className="flex min-h-7 items-start justify-between gap-2">
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <AdminDefinitionTooltip title={title}>{definition}</AdminDefinitionTooltip>
    </div>
    {loading ? <div className="space-y-3 pt-2" role="status" aria-label={`Carregando ${title}`}><Skeleton className="h-8 w-28" /><Skeleton className="h-4 w-36" /><Skeleton className="h-10 w-full" /></div> : error ? <div role="alert" className="space-y-2 pt-2 text-sm"><p className="text-destructive">{error}</p>{onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Tentar novamente</Button>}</div> : <>
      <div className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">{value}</div>
      {delta && <div className={cn('mt-2 flex items-start gap-1.5 text-xs font-medium', delta.tone === 'good' && 'text-primary', delta.tone === 'bad' && 'text-destructive', delta.tone === 'neutral' && 'text-muted-foreground')}>
        <DeltaIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span>{delta.text}</span>
      </div>}
      {detail && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{detail}</p>}
      {trend && <div className="mt-auto pt-3">{trend}</div>}
    </>}
  </Card>;
}
