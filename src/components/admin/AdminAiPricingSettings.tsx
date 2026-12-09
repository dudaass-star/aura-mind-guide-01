import { useEffect, useState } from 'react';
import { DollarSign, Save } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { Json } from '@/integrations/supabase/types';

export default function AdminAiPricingSettings() {
  const { toast } = useToast();
  const [pricingText, setPricingText] = useState('{"text":{},"voice":{},"image":{}}');
  const [exchange, setExchange] = useState('5.10');
  const [initial, setInitial] = useState('');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase.from('system_config').select('key,value,updated_at').in('key', ['ai_pricing', 'usd_to_brl']);
      if (error) {
        toast({ title: 'Erro ao carregar preços', description: error.message, variant: 'destructive' });
        setLoading(false);
        return;
      }
      let nextPricing = '{"text":{},"voice":{},"image":{}}';
      let nextExchange = '5.10';
      const dates: string[] = [];
      for (const row of data || []) {
        dates.push(row.updated_at);
        if (row.key === 'ai_pricing') nextPricing = JSON.stringify(typeof row.value === 'string' ? JSON.parse(row.value) : row.value, null, 2);
        if (row.key === 'usd_to_brl') nextExchange = String(row.value).replace(/"/g, '');
      }
      setPricingText(nextPricing);
      setExchange(nextExchange);
      setInitial(JSON.stringify([nextPricing, nextExchange]));
      const sortedDates = dates.sort();
      setUpdatedAt(sortedDates[sortedDates.length - 1] ?? null);
      setLoading(false);
    };
    void load();
  }, [toast]);

  const handleSave = async () => {
    let parsed: Json;
    const rate = Number(exchange.replace(',', '.'));
    try {
      const candidate = JSON.parse(pricingText) as { text?: unknown; voice?: unknown; image?: unknown } | null;
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate) || !candidate.text || !candidate.voice || !candidate.image) throw new Error('Use os grupos text, voice e image.');
      parsed = candidate as Json;
      if (!Number.isFinite(rate) || rate <= 0) throw new Error('Informe um câmbio maior que zero.');
    } catch (error) {
      toast({ title: 'Configuração inválida', description: error instanceof Error ? error.message : 'Revise o JSON e o câmbio.', variant: 'destructive' });
      return;
    }

    setSaving(true);
    const now = new Date().toISOString();
    const { error } = await supabase.from('system_config').upsert([
      { key: 'ai_pricing', value: parsed, updated_at: now },
      { key: 'usd_to_brl', value: rate, updated_at: now },
    ], { onConflict: 'key' });
    setSaving(false);
    if (error) {
      toast({ title: 'Erro ao salvar preços', description: error.message, variant: 'destructive' });
      return;
    }
    setUpdatedAt(now);
    setInitial(JSON.stringify([pricingText, exchange]));
    toast({ title: 'Preços e câmbio atualizados', description: 'Os próximos cálculos usarão estes valores. O histórico de consumo não foi alterado.' });
  };

  const changed = initial !== JSON.stringify([pricingText, exchange]);
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2"><DollarSign className="h-5 w-5 text-primary" /><CardTitle>Preços de IA e câmbio</CardTitle></div>
        <CardDescription>Texto por 1 milhão de tokens, voz por 1 milhão de caracteres e imagem por unidade, em US$. Modelos ausentes ficam “sem preço”, sem tarifa padrão.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground" htmlFor="ai-pricing-json">Tabela de preços e fontes (JSON)</label>
          <Textarea id="ai-pricing-json" value={pricingText} onChange={(event) => setPricingText(event.target.value)} disabled={loading || saving} className="min-h-[320px] font-mono text-xs" spellCheck={false} />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground" htmlFor="usd-to-brl">USD → BRL</label>
          <Input id="usd-to-brl" inputMode="decimal" value={exchange} onChange={(event) => setExchange(event.target.value)} disabled={loading || saving} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">Última alteração: {updatedAt ? new Date(updatedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—'}</p>
          <Button onClick={handleSave} disabled={loading || saving || !changed} variant="sage"><Save className="h-4 w-4 mr-2" />{saving ? 'Salvando...' : 'Salvar preços'}</Button>
        </div>
      </CardContent>
    </Card>
  );
}
