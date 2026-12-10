import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { AdminDefinitionTooltip } from './AdminDefinitionTooltip';

export function AdminSectionHeader({ title, description, definition, actions }: { title: string; description?: string; definition?: string; actions?: ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-3">
    <div className="min-w-0">
      <div className="flex items-start gap-1"><h3 className="text-base font-semibold text-foreground">{title}</h3>{definition && <AdminDefinitionTooltip title={title}>{definition}</AdminDefinitionTooltip>}</div>
      {description && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>;
}

export function AdminChartCard({ title, description, definition, actions, children, loading, error, empty, onRetry, className = '' }: {
  title: string;
  description?: string;
  definition?: string;
  actions?: ReactNode;
  children: ReactNode;
  loading?: boolean;
  error?: string;
  empty?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return <Card className={`min-w-0 rounded-xl p-4 shadow-sm sm:p-5 ${className}`}>
    <AdminSectionHeader title={title} description={description} definition={definition} actions={actions} />
    <div className="mt-4">
      {loading ? <div className="space-y-3" role="status" aria-label={`Carregando ${title}`}><Skeleton className="h-5 w-40" /><Skeleton className="h-[280px] w-full" /></div> : error ? <div role="alert" className="flex min-h-32 flex-col items-center justify-center gap-3 text-center text-sm"><AlertCircle className="h-5 w-5 text-destructive" /><p className="text-destructive">{error}</p>{onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Tentar novamente</Button>}</div> : empty ? <p className="py-12 text-center text-sm text-muted-foreground">{empty}</p> : children}
    </div>
  </Card>;
}
