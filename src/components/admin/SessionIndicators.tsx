import { Bar, Line, ComposedChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from '@/components/ui/chart';
import { adminBrtDay, formatAdminDate, weeklyAdminSessions, type AdminDateRange } from '@/lib/admin-period';
import { AdminChartCard } from './dashboard/AdminChartCard';
import { AdminDetails } from './dashboard/AdminDetails';

const config = { completed: { label: 'Realizadas', color: 'hsl(var(--chart-2))' }, missed: { label: 'Faltas', color: 'hsl(var(--destructive))' }, attendance: { label: 'Comparecimento', color: 'hsl(var(--primary))' } };
const short = (value: string) => value.split('-').reverse().slice(0, 2).join('/');
const percent = (value: number | null) => value === null ? '—' : `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

export function WeeklySessionIndicator({ days, range, loading, error, onRetry }: { days: { date: string; completed: number; missed: number }[]; range: AdminDateRange; loading?: boolean; error?: string; onRetry?: () => void }) {
  const weeks = weeklyAdminSessions(days, range, adminBrtDay());
  return <AdminChartCard title="Sessões guiadas concluídas por semana" description="Estrela-guia · segunda a domingo em BRT · completed e no_show pela data agendada · sem demo" definition="Realizadas e faltas usam completed/no_show pela data agendada. Comparecimento = realizadas ÷ (realizadas + faltas); sem denominador não há taxa." loading={loading} error={error} onRetry={onRetry}>
    <div className="space-y-4">
      <ChartContainer config={config} className="h-[280px] w-full aspect-auto"><ComposedChart accessibilityLayer data={weeks}><CartesianGrid vertical={false} /><XAxis dataKey="week" tickFormatter={short} /><YAxis yAxisId="count" allowDecimals={false} /><YAxis yAxisId="rate" orientation="right" domain={[0, 100]} tickFormatter={value => `${value}%`} /><ChartTooltip content={<ChartTooltipContent labelFormatter={value => `Semana de ${short(String(value))}`} formatter={(value, name) => <span>{config[name as keyof typeof config]?.label}: <strong>{name === 'attendance' ? percent(Number(value)) : String(value)}</strong></span>} />} /><ChartLegend content={<ChartLegendContent />} /><Bar yAxisId="count" dataKey="completed" fill="var(--color-completed)" maxBarSize={32} isAnimationActive={false} /><Bar yAxisId="count" dataKey="missed" fill="var(--color-missed)" maxBarSize={32} isAnimationActive={false} /><Line yAxisId="rate" dataKey="attendance" stroke="var(--color-attendance)" strokeWidth={2} connectNulls={false} isAnimationActive={false} /></ComposedChart></ChartContainer>
      <AdminDetails title="Ver tabela de semanas e comparecimento"><div className="overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">Sessões semanais e comparecimento</caption><thead><tr className="text-left text-muted-foreground"><th>Semana BRT</th><th>Realizadas</th><th>Faltas</th><th>Comparecimento</th><th>Situação</th></tr></thead><tbody>{weeks.map(week => <tr key={week.week} className="border-t"><td className="py-2">{short(week.week)}</td><td>{week.completed}</td><td>{week.missed}</td><td>{percent(week.attendance)}</td><td>{week.status}</td></tr>)}</tbody></table></div></AdminDetails>
    </div>
  </AdminChartCard>;
}

export interface SessionNotificationSummary { failed: number; sent: number; groups: { type: string; channel: string; reason: string; count: number; sent: number }[]; recent: { id: string; date: string; type: string; channel: string; reason: string; person: string }[] }
const types: Record<string, string> = { monthly_schedule_available: 'Agenda mensal disponível', session_reminder_5m: 'Lembrete · 5 minutos', session_reminder_24h: 'Lembrete · 24 horas', session_reminder_degustacao_5m: 'Lembrete de degustação · 5 minutos' };
const typeName = (type: string) => types[type] ? `${types[type]} (${type})` : type;

export function FailedSessionNotifications({ data, error }: { data?: SessionNotificationSummary | null; error?: string | null }) {
  return <section aria-label="Avisos de sessão" className="space-y-3"><h4 className="text-sm font-semibold">Avisos de sessão que falharam · período</h4>
    {error || !data ? <p role="alert" className="text-sm text-destructive">{error || 'Avisos de sessão indisponíveis; aguardando atualização dos dados.'}</p> : <>
      <p className="text-sm"><strong>{data.failed}</strong> falharam · <strong>{data.sent}</strong> enviados · falhas entre failed + sent: <strong>{percent(data.failed + data.sent ? data.failed / (data.failed + data.sent) * 100 : null)}</strong></p>
      <p className="text-xs text-muted-foreground">Registros de entrega, não pessoas únicas. Enviado não comprova recebimento. Sem demo. Somente leitura.</p>
      <ul className="space-y-2 text-sm">{data.groups.map((group, i) => <li key={i} className="border-l-2 pl-3"><strong>{group.count} · {typeName(group.type)} · {group.channel}</strong><p className="text-xs text-muted-foreground">{group.sent} enviados no mesmo tipo e canal</p><p className="break-words text-xs text-muted-foreground">{group.reason}</p></li>)}</ul>
      {!data.failed && <p className="text-sm text-muted-foreground">Nenhuma falha registrada no período.</p>}
      {!!data.recent.length && <details><summary className="cursor-pointer text-sm">Falhas mais recentes (até 20)</summary><div className="overflow-x-auto"><table className="mt-3 w-full text-xs"><thead><tr className="text-left"><th>Data BRT</th><th>Tipo</th><th>Canal</th><th>Motivo</th><th>Pessoa</th></tr></thead><tbody>{data.recent.map(row => <tr key={row.id} className="border-t align-top"><td className="whitespace-nowrap py-2 pr-3">{formatAdminDate(row.date)}</td><td className="pr-3">{typeName(row.type)}</td><td className="pr-3">{row.channel}</td><td className="max-w-md break-words pr-3">{row.reason}</td><td>{row.person}</td></tr>)}</tbody></table></div></details>}
    </>}
  </section>;
}
