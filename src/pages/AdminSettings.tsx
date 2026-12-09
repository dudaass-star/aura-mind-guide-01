import { useEffect, useState } from 'react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Save, Brain, Mic, Mail, Eye, CreditCard, QrCode, Activity } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AdminAiPricingSettings from '@/components/admin/AdminAiPricingSettings';

const AI_MODELS = [
  { value: 'google/gemini-3.8-flash', label: 'Google Gemini 3.8 Flash', description: 'Modelo salvo atualmente para as conversas principais', costTier: 'normal' },
  { value: 'google/gemini-2.5-pro', label: 'Google Gemini 2.5 Pro', description: 'Melhor custo-benefício via Gateway', costTier: 'normal' },
  { value: 'google/gemini-2.5-flash', label: 'Google Gemini 2.5 Flash', description: 'Mais rápido e barato, menos preciso', costTier: 'normal' },
  { value: 'google/gemini-3-flash-preview', label: 'Gemini 3 Flash', description: 'Nova geração — padrão, sem thinking extra', costTier: 'normal' },
  { value: 'google/gemini-3-flash-preview:low', label: 'Gemini 3 Flash (Low)', description: 'Thinking mínimo — mais rápido', costTier: 'normal' },
  { value: 'google/gemini-3-flash-preview:medium', label: 'Gemini 3 Flash (Medium)', description: 'Thinking moderado — equilíbrio', costTier: 'normal' },
  { value: 'google/gemini-3-flash-preview:high', label: 'Gemini 3 Flash (High)', description: 'Thinking máximo — mais preciso', costTier: 'normal' },
  { value: 'anthropic/claude-sonnet-4-6', label: 'Claude Sonnet 4.6', description: '⚠️ CUSTO 20x MAIOR — API Anthropic direta', costTier: 'expensive' },
  { value: 'anthropic/claude-haiku-4-5', label: 'Claude Haiku 4.5', description: '⚠️ Custo alto — Anthropic rápido', costTier: 'expensive' },
  { value: 'openai/gpt-5', label: 'OpenAI GPT-5', description: '⚠️ Custo alto via Gateway', costTier: 'expensive' },
];

const TTS_MODELS = [
  { value: 'google/erinome', label: 'Google Erinome', description: 'Voz anterior via Google Cloud TTS' },
  { value: 'inworld/aura', label: 'Inworld Aura', description: 'Voz oficial da AURA no Inworld TTS-2' },
];

const CARD_GATEWAYS = [
  { value: 'stripe', label: 'Stripe', description: 'Checkout hospedado, PCI SAQ A. Padrão atual.' },
  { value: 'asaas', label: 'Asaas', description: 'Formulário nativo no /v2. PCI SAQ A-EP. Suporta parcelado.' },
];

// Trilho de PIX Automático (Bacen). A sonda serve para diagnóstico; somente a
// opção "Desligado" impede novas compras por PIX.
const PIX_RAILS = [
  { value: 'woovi', label: 'Woovi', description: 'QR composto: entrada promocional + mandato fixo em 1 scan.' },
  { value: 'inter', label: 'Banco Inter', description: 'Jornada 2 (aprovação separada). Trial de 7 dias grátis.' },
  { value: 'asaas', label: 'Asaas', description: 'Jornada 1 nativa. Conta restrita hoje (401).' },
  { value: 'off', label: 'Desligado', description: 'Esconde o PIX no checkout. Só cartão.' },
];

export default function AdminSettings() {
  const { isLoading, isAdmin, redirectIfNotAdmin } = useAdminAuth();
  const [selectedModel, setSelectedModel] = useState('google/gemini-2.5-pro');
  const [currentModel, setCurrentModel] = useState('google/gemini-2.5-pro');
  const [selectedTTSModel, setSelectedTTSModel] = useState('google/erinome');
  const [currentTTSModel, setCurrentTTSModel] = useState('google/erinome');
  const [selectedCardGateway, setSelectedCardGateway] = useState('stripe');
  const [currentCardGateway, setCurrentCardGateway] = useState('stripe');
  const [selectedPixRail, setSelectedPixRail] = useState('woovi');
  const [currentPixRail, setCurrentPixRail] = useState('woovi');
  const [pixRailStatus, setPixRailStatus] = useState<any>(null);
  const [probing, setProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<any>(null);
  const [savingPixRail, setSavingPixRail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingTTS, setSavingTTS] = useState(false);
  const [savingCardGateway, setSavingCardGateway] = useState(false);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    redirectIfNotAdmin();
  }, [isLoading, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    loadConfig();
  }, [isAdmin]);

  const loadConfig = async () => {
    try {
      const { data, error } = await supabase
        .from('system_config')
        .select('key, value')
        .in('key', ['ai_model', 'tts_model', 'card_gateway', 'pix_gateway', 'pix_rail_status']);

      if (error) throw error;

      for (const row of data || []) {
        let val: string;
        try {
          val = typeof row.value === 'string' ? JSON.parse(row.value) : String(row.value);
        } catch {
          val = String(row.value).replace(/"/g, '');
        }
        if (row.key === 'ai_model') {
          setSelectedModel(val);
          setCurrentModel(val);
        } else if (row.key === 'tts_model') {
          setSelectedTTSModel(val);
          setCurrentTTSModel(val);
        } else if (row.key === 'card_gateway') {
          setSelectedCardGateway(val);
          setCurrentCardGateway(val);
        } else if (row.key === 'pix_gateway') {
          setSelectedPixRail(val);
          setCurrentPixRail(val);
        } else if (row.key === 'pix_rail_status') {
          try {
            setPixRailStatus(typeof val === 'string' ? JSON.parse(val) : val);
          } catch {
            setPixRailStatus(null);
          }
        }
      }
    } catch (e) {
      console.error('Error loading config:', e);
    } finally {
      setLoadingConfig(false);
    }
  };

  const handleSave = async () => {
    if (selectedModel === currentModel) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('system_config')
        .upsert({ key: 'ai_model', value: JSON.stringify(selectedModel), updated_at: new Date().toISOString() }, { onConflict: 'key' });

      if (error) throw error;

      setCurrentModel(selectedModel);
      toast({ title: 'Configuração salva', description: `Modelo alterado para ${AI_MODELS.find(m => m.value === selectedModel)?.label || selectedModel}` });
    } catch (e: any) {
      toast({ title: 'Erro ao salvar', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTTS = async () => {
    setSavingTTS(true);
    try {
      const { error } = await supabase
        .from('system_config')
        .upsert({ key: 'tts_model', value: JSON.stringify(selectedTTSModel), updated_at: new Date().toISOString() }, { onConflict: 'key' });

      if (error) throw error;

      setCurrentTTSModel(selectedTTSModel);
      toast({ title: 'Configuração salva', description: `Modelo de áudio alterado para ${TTS_MODELS.find(m => m.value === selectedTTSModel)?.label}` });
    } catch (e: any) {
      toast({ title: 'Erro ao salvar', description: e.message, variant: 'destructive' });
    } finally {
      setSavingTTS(false);
    }
  };

  const handleSaveCardGateway = async () => {
    setSavingCardGateway(true);
    try {
      const { error } = await supabase
        .from('system_config')
        .upsert({ key: 'card_gateway', value: JSON.stringify(selectedCardGateway), updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (error) throw error;
      setCurrentCardGateway(selectedCardGateway);
      toast({ title: 'Gateway de cartão salvo', description: `Novos checkouts vão usar ${CARD_GATEWAYS.find(g => g.value === selectedCardGateway)?.label}. Assinaturas ativas não são afetadas.` });
    } catch (e: any) {
      toast({ title: 'Erro ao salvar', description: e.message, variant: 'destructive' });
    } finally {
      setSavingCardGateway(false);
    }
  };

  // Sonda avulsa: valida o trilho ANTES de promover, sem tocar no status
  // persistido que o checkout lê.
  const handleProbePixRail = async () => {
    setProbing(true);
    setProbeResult(null);
    try {
      const { data, error } = await supabase.functions.invoke('asaas-health-check', {
        body: { probe_gateway: selectedPixRail },
      });
      if (error) throw error;
      setProbeResult(data);
    } catch (e: any) {
      toast({ title: 'Sonda falhou', description: e.message, variant: 'destructive' });
    } finally {
      setProbing(false);
    }
  };

  const handleSavePixRail = async () => {
    setSavingPixRail(true);
    try {
      const { error } = await supabase
        .from('system_config')
        .upsert({ key: 'pix_gateway', value: JSON.stringify(selectedPixRail), updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (error) throw error;
      setCurrentPixRail(selectedPixRail);
      // Reavalia a saúde do novo trilho imediatamente: sem isso o checkout
      // continuaria lendo o status do trilho anterior.
      const { data } = await supabase.functions.invoke('asaas-health-check', { body: {} });
      if (data) setPixRailStatus(data);
      toast({
        title: 'Trilho de PIX salvo',
        description: `Novos PIX vão pelo ${PIX_RAILS.find(r => r.value === selectedPixRail)?.label}. Mandatos ativos não são afetados.`,
      });
    } catch (e: any) {
      toast({ title: 'Erro ao salvar', description: e.message, variant: 'destructive' });
    } finally {
      setSavingPixRail(false);
    }
  };

  if (isLoading || loadingConfig) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!isAdmin) return null;

  const hasChanges = selectedModel !== currentModel;
  const modelOptions = AI_MODELS.some(model => model.value === currentModel)
    ? AI_MODELS
    : [{ value: currentModel, label: currentModel, description: 'Modelo salvo atualmente', costTier: 'normal' }, ...AI_MODELS];
  const hasTTSChanges = selectedTTSModel !== currentTTSModel;
  const hasCardGatewayChanges = selectedCardGateway !== currentCardGateway;
  const hasPixRailChanges = selectedPixRail !== currentPixRail;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto p-6">
        <div className="flex items-center gap-3 mb-8">
          <Button variant="ghost" size="icon" onClick={() => navigate('/admin/meditacoes')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold text-foreground">Configurações</h1>
        </div>

        <div className="space-y-6">
          <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => navigate('/admin/emails')}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="h-5 w-5 text-primary" />
                  <CardTitle>Templates de E-mail</CardTitle>
                </div>
                <ArrowLeft className="h-4 w-4 rotate-180 text-muted-foreground" />
              </div>
              <CardDescription>
                Visualize todos os templates de e-mail transacional — veja exatamente como cada e-mail chega na caixa do usuário.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => navigate('/admin/popup-preview')}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Eye className="h-5 w-5 text-primary" />
                  <CardTitle>Popup Exit-Intent</CardTitle>
                </div>
                <ArrowLeft className="h-4 w-4 rotate-180 text-muted-foreground" />
              </div>
              <CardDescription>
                Visualize o popup de exit-intent do checkout com cada plano — veja o design e conteúdo sem precisar acionar o gatilho real.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-primary" />
                <CardTitle>Modelo de IA</CardTitle>
              </div>
              <CardDescription>
                Selecione o modelo usado pela Aura nas conversas principais. Modelos auxiliares (resumo, onboarding) sempre usam Gemini Flash.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select value={selectedModel} onValueChange={setSelectedModel}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um modelo" />
                </SelectTrigger>
                <SelectContent>
                  {modelOptions.map(model => (
                    <SelectItem key={model.value} value={model.value}>
                      <div className="flex flex-col">
                        <span className="font-medium">{model.label}</span>
                        <span className="text-xs text-muted-foreground">{model.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex items-center justify-between pt-2">
                <p className="text-sm text-muted-foreground">
                  Modelo ativo: <span className="font-medium text-foreground">{AI_MODELS.find(m => m.value === currentModel)?.label || currentModel}</span>
                </p>
                <Button onClick={handleSave} disabled={saving || !hasChanges} variant="sage">
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <AdminAiPricingSettings />

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Mic className="h-5 w-5 text-primary" />
                <CardTitle>Modelo de Áudio</CardTitle>
              </div>
              <CardDescription>
                Selecione o provedor de voz usado pela Aura para gerar áudios. Se falhar, o texto é enviado no lugar.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select value={selectedTTSModel} onValueChange={setSelectedTTSModel}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um modelo" />
                </SelectTrigger>
                <SelectContent>
                  {TTS_MODELS.map(model => (
                    <SelectItem key={model.value} value={model.value}>
                      <div className="flex flex-col">
                        <span className="font-medium">{model.label}</span>
                        <span className="text-xs text-muted-foreground">{model.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex items-center justify-between pt-2">
                <p className="text-sm text-muted-foreground">
                  Modelo ativo: <span className="font-medium text-foreground">{TTS_MODELS.find(m => m.value === currentTTSModel)?.label || currentTTSModel}</span>
                </p>
                <Button onClick={handleSaveTTS} disabled={savingTTS || !hasTTSChanges} variant="sage">
                  <Save className="h-4 w-4 mr-2" />
                  {savingTTS ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-primary" />
                <CardTitle>Gateway de Cartão</CardTitle>
              </div>
              <CardDescription>
                Define qual gateway processa novos pagamentos com cartão no /v2. Assinaturas ativas continuam no gateway em que foram criadas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select value={selectedCardGateway} onValueChange={setSelectedCardGateway}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um gateway" />
                </SelectTrigger>
                <SelectContent>
                  {CARD_GATEWAYS.map(gw => (
                    <SelectItem key={gw.value} value={gw.value}>
                      <div className="flex flex-col">
                        <span className="font-medium">{gw.label}</span>
                        <span className="text-xs text-muted-foreground">{gw.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex items-center justify-between pt-2">
                <p className="text-sm text-muted-foreground">
                  Gateway ativo: <span className="font-medium text-foreground">{CARD_GATEWAYS.find(g => g.value === currentCardGateway)?.label || currentCardGateway}</span>
                </p>
                <Button onClick={handleSaveCardGateway} disabled={savingCardGateway || !hasCardGatewayChanges} variant="sage">
                  <Save className="h-4 w-4 mr-2" />
                  {savingCardGateway ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-primary" />
                <CardTitle>Trilho de PIX Automático</CardTitle>
              </div>
              <CardDescription>
                 Define qual provedor gera novos pagamentos no checkout. O teste serve para diagnóstico; apenas “Desligado” pausa o PIX para clientes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select value={selectedPixRail} onValueChange={setSelectedPixRail}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um trilho" />
                </SelectTrigger>
                <SelectContent>
                  {PIX_RAILS.map(rail => (
                    <SelectItem key={rail.value} value={rail.value}>
                      <div className="flex flex-col">
                        <span className="font-medium">{rail.label}</span>
                        <span className="text-xs text-muted-foreground">{rail.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {pixRailStatus && (
                <p className="text-xs text-muted-foreground">
                  Saúde atual: <span className="font-medium text-foreground">{pixRailStatus.gateway}</span>{' '}
                  {pixRailStatus.healthy ? 'operacional' : `indisponível — ${pixRailStatus.detail}`}
                </p>
              )}

              {probeResult && (
                <p className="text-xs text-muted-foreground">
                  Sonda de {probeResult.gateway}: {probeResult.healthy ? 'passou' : `falhou — ${probeResult.detail}`}
                </p>
              )}

              <div className="flex items-center justify-between pt-2 gap-3">
                <p className="text-sm text-muted-foreground">
                  Trilho ativo: <span className="font-medium text-foreground">{PIX_RAILS.find(r => r.value === currentPixRail)?.label || currentPixRail}</span>
                </p>
                <div className="flex gap-2">
                  <Button onClick={handleProbePixRail} disabled={probing} variant="outline">
                    <Activity className="h-4 w-4 mr-2" />
                    {probing ? 'Testando...' : 'Testar trilho'}
                  </Button>
                  <Button onClick={handleSavePixRail} disabled={savingPixRail || !hasPixRailChanges} variant="sage">
                    <Save className="h-4 w-4 mr-2" />
                    {savingPixRail ? 'Salvando...' : 'Salvar'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
