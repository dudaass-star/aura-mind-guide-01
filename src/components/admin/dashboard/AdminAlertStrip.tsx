import { AlertTriangle, ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import type { SessionNotificationSummary } from '../SessionIndicators';

interface Issue { provider: string; reason: string; count: number; cents: number }
const currency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function AdminAlertStrip({ issues = [], conversionWarnings = [], sessionNotifications, sessionError, groups = [] }: {
  issues?: Issue[];
  conversionWarnings?: string[];
  sessionNotifications?: SessionNotificationSummary | null;
  sessionError?: string | null;
  groups?: { title: string; warnings: string[] }[];
}) {
  const failed = sessionNotifications?.failed || 0;
  const summaries = [
    issues.length ? `Conciliação incompleta (${issues.length})` : '',
    conversionWarnings.length ? 'Conversão parcial' : '',
    sessionError ? 'Avisos de sessão indisponíveis' : failed ? `${failed} aviso${failed === 1 ? '' : 's'} de sessão com falha` : '',
    ...groups.filter(group => group.warnings.length > 0).map(group => `${group.title} (${group.warnings.length})`),
  ].filter(Boolean);
  if (!summaries.length) return null;
  return <Collapsible className="rounded-lg border border-destructive/30 bg-card">
    <CollapsibleTrigger asChild><Button variant="ghost" className="group h-auto w-full flex-wrap justify-start gap-2 whitespace-normal px-4 py-3 text-left text-sm"><AlertTriangle className="h-4 w-4 shrink-0 text-destructive" /><span className="min-w-0 flex-1 break-words font-medium">{summaries.join(' · ')}</span><span className="text-xs text-muted-foreground">Ver detalhes</span><ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" /></Button></CollapsibleTrigger>
    <CollapsibleContent className="space-y-4 border-t px-4 py-4 text-sm">
      {groups.filter(group => group.warnings.length > 0).map(group => <section key={group.title}><h4 className="font-semibold">{group.title}</h4><ul className="mt-2 space-y-1 text-muted-foreground">{group.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul></section>)}
      {!!issues.length && <section><h4 className="font-semibold text-destructive">Conciliação incompleta — não usar como fechamento financeiro</h4><ul className="mt-2 space-y-1 text-muted-foreground">{issues.map((issue, index) => <li key={index}>{issue.reason}: {issue.count}{issue.cents > 0 ? ` · ${currency(issue.cents / 100)}` : ''}</li>)}</ul></section>}
      {!!conversionWarnings.length && <section><h4 className="font-semibold text-destructive">Conversão parcial</h4><ul className="mt-2 space-y-1 text-muted-foreground">{conversionWarnings.map(warning => <li key={warning}>{warning}</li>)}</ul></section>}
      {sessionError && <p role="alert" className="text-destructive">{sessionError}</p>}
      {!!sessionNotifications?.groups.length && <section><h4 className="font-semibold">Falhas por tipo, canal e motivo</h4><ul className="mt-2 space-y-2">{sessionNotifications.groups.map((group, index) => <li key={index} className="border-l-2 border-border pl-3"><strong>{group.count} · {group.type} · {group.channel}</strong><p className="text-xs text-muted-foreground">{group.sent} enviados no mesmo tipo/canal · {group.reason}</p></li>)}</ul></section>}
    </CollapsibleContent>
  </Collapsible>;
}
