import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { adminPeriodBounds, formatAdminDate, type AdminDateRange } from '@/lib/admin-period';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

type Line = { line: 'dunning' | 'cancel_flow' | 'winback'; approached: number; returned: number; mature: number; mature_returned: number; observing: number; accepted: number; rate: number | null; missing_profile: number };
type Summary = { rows: Line[]; stripe_snapshot_at: string | null; observed_at: string; unresolved_contacts: number; coverage_partial: boolean };
const labels = { dunning: 'Cobrança', cancel_flow: 'Retenção no cancelamento', winback: 'Reativação' };
export default function BillingRetentionConversion({ dateRange, refreshKey }: { dateRange: AdminDateRange; refreshKey: number }) {
  const { data, error, isFetching } = useQuery({ queryKey: ['billing-retention-conversion', dateRange.from, dateRange.to, refreshKey], queryFn: async () => {
    const bounds = adminPeriodBounds(dateRange);
    const { data, error } = await supabase.rpc('admin_billing_retention_conversion', { _date_from: bounds.start, _date_to: bounds.end });
    if (error) throw error;
    return data as unknown as Summary;
  } });
  return <Card role="region" aria-label="Cobrança, retenção e reativação">
    <CardHeader><CardTitle className="text-base">Cobrança, retenção e reativação · período</CardTitle></CardHeader>
    <CardContent className="space-y-3">
      {error ? <p role="alert" className="text-sm text-destructive">Não foi possível conferir a conversão. Os números não serão apresentados como zero.</p> : !data ? <p role="status">Conferindo conversão…</p> : <>
        <Table><TableHeader><TableRow><TableHead>Fluxo</TableHead><TableHead>Pessoas abordadas</TableHead><TableHead>Voltaram a pagar em até 30 dias</TableHead><TableHead>% com 30 dias completos</TableHead><TableHead>Ainda dentro dos 30 dias</TableHead></TableRow></TableHeader>
          <TableBody>{data.rows.map(r => <TableRow key={r.line}><TableCell className="font-medium">{labels[r.line]}{r.line === 'cancel_flow' && <p className="text-xs font-normal text-muted-foreground">Aceitaram a oferta: {r.accepted}</p>}</TableCell><TableCell>{r.approached}</TableCell><TableCell>{r.returned}</TableCell><TableCell>{r.rate === null ? '—' : `${r.rate.toLocaleString('pt-BR')}%`}<p className="text-xs text-muted-foreground">{r.mature_returned} de {r.mature} com janela completa</p></TableCell><TableCell>{r.observing}</TableCell></TableRow>)}</TableBody></Table>
        <p className="text-xs text-muted-foreground">Abordadas = pessoas com entrada registrada no fluxo, não confirmação de entrega. Uma pessoa por fluxo, a partir do primeiro contato no período. Pagamentos são observados até hoje; a taxa usa apenas janelas completas. Quem já pagou também pode estar dentro dos 30 dias.</p>
        <p className="text-xs text-muted-foreground">Cobertura histórica parcial: pagamentos locais comprovados; ausência de registro não comprova ausência de pagamento. Cartão atualizado em {data.stripe_snapshot_at ? formatAdminDate(data.stripe_snapshot_at) : 'data indisponível'}. {data.rows.reduce((n,r) => n+r.missing_profile,0)} participações sem perfil atual; {data.unresolved_contacts} registros sem identidade não entram na contagem de pessoas.</p>
      </>}
      {isFetching && data && <p role="status" className="text-xs">Atualizando conversão…</p>}
    </CardContent>
  </Card>;
}
