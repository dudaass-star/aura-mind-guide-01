# Fase 8 — etapa 2: cinco abas de Indicadores

## Regras comuns
Só frontend; sem backend/banco/RPC nova/edge/cron/configurações/agentes/prompts/templates. Não publicar. Só mudam números aprovados abaixo. Figtree/admin, claro/escuro; Visão geral intacta.
Zero chamada anterior de admin-engagement-metrics: datas livres podem consultar provedores. Usar admin-comparison: BRT realizado, anterior contíguo/igual tamanho, seta/cor/texto existentes, taxas em p.p., igualdade neutra, zero sem percentual fictício, erro≠zero. Estoques: previous.to exato/mesma versão, parcial identificado; sem base “posição atual · histórico desde DD/MM”. Histórico confirmado: 1 linha,10/12,versão10; hoje nenhum delta de estoque.
Minilinha da mesma medida com ≥2pontos, sem ligar lacunas/versões; “?” preserva definição/coorte/janela. Sem cortes arbitrários de cor em correções/diálogo/fbc. Histórico e pessoas nos detalhes, pessoas recolhidas. Atualizar/carga ao trocar abas preservados.

## 1. Receita e base

**Pergunta:** Quanto é adimplência, potencial ou risco?

`R = metrics.revenueReconciliation`.

| Número / definição do “?” | Variação / minilinha |
|---|---|
| Recorrência `R.recurring.brl`: mensalizado, pago/com cobertura; não caixa | `daily.recurring_brl`; ↑ favorável |
| Pagantes `R.recurring.customers`: pessoas com mensalidade cheia paga/com cobertura | `daily.paying_subscribers`; ↑ favorável |
| Contratos adimplentes `R.recurring.contracts`: contratos, não pessoas | `daily.recurring_contracts`; ↑ favorável com ressalva |
| Potencial `R.contracted.brl`: inclui experimentação/risco; não garantia | Posição atual; sem delta/série |
| Risco `R.risk.brl ?? metrics.mrrAtRiskBRL`: potencial, não recorrência adimplente | Posição atual; sem delta/série |

Custo: 1 leitura admin do histórico, compartilhada, cache5min; nenhum provedor. Três deltas/minilinhas quando houver cobertura; hoje nenhum. Principal: recorrência diária fechada, hoje parcial separado; sem dois pontos, histórico insuficiente.

```text
5 cartões → recorrência diária
Provedores | classificação → detalhes recolhíveis
```

Mapa: conciliação incompleta/parcial → faixa; potencial/recorrência/experimentação/risco → topo/composição; contratos/clientes/valores por provedor e activeProfiles/cinco estados → composição/detalhes; mensalização/a conferir/sem perfil/última conferência → critérios; ARR/ARPU → detalhes, mesmos fallbacks.

## 2. Uso e custos

**Pergunta:** Qual o uso, a qualidade e o custo?

5 cartões: `activeUsers`; `activationRate` (`activatedUsersCount/payingUsersCount`); `silentPayersCount`; `closureDialogadaPct` (`closureDialogada/closureTotal`); `totalCostBRL` com USD. Todos **sem delta/minilinha**, pois anterior exigiria recálculo completo; zero leitura adicional. “?” mantém definições existentes.

“?”: ativação/silenciosos=ativa/trial, mensagem até3dias de created_at, não início trial. “Sem conversa · base ativa/trial”, não pagantes recorrentes; diálogo por sessão agendada; custo/preço/câmbio iguais.

Custo também mostra **totalCostBRL÷R.recurring.customers**, R$/pagante do período versus estoque atual; sem mensalizar; zero/ausente→“—”. Custo mensal antigo nos detalhes.

Principal: correções/usuário,8semanas fixas, qualidade/não uso geral; sem delta/cortes de cor.

```text
5 cartões (custo + R$/pagante)
Correções (8 semanas) → conversa/fechamento | custos
Detalhes de volume/jornadas/custos/critérios
```

Mapa: mensagens/média diária/por sessão/tempo médio/ativos atuais/Jornadas(5) → detalhes; ativação/silenciosos/diálogo/custo → topo; p50/p95/faixas/falhas/turnos/correções por100 → secundário; unilateral/no-show → fechamento; tipos/pico de correções → principal/detalhes. IA: 4 grupos → distribuição; 6 cartões/tabelas função/tipo/modelo/consumo/preço/fontes/rodapé → detalhes; limite/sem preço/cobertura → faixa. Valores antigos neutros.

## 3. Conversão e recuperação

**Pergunta:** Onde perdemos pessoas e onde começa a continuidade?

| Número-chave / “?” | Base |
|---|---|
| Abriu /v2 | `landing_view`, sessões anônimas distintas |
| Abriu checkout | `page_view`, sessões anônimas distintas |
| Começou checkout | `metrics.checkoutCreatedTotalInPeriod`, agregado deduplicado cartão/PIX |
| Pagou | `metrics.checkoutCompletedTotalInPeriod`, mesma base de Começou |

4 cartões sem delta/minilinha. Taxa entre etapas≠delta temporal.

- /v2→checkout: interseção dos mesmos `anon_session_id` ÷ sessões da /v2; IDs vazios fora. Conferência 11/11–10/12: 13.741 landing, 1.196 page_view, interseção825 → 6,0%. Não usar 1.196 como numerador, nem825/1.196. Aberturas sem landing permanecem no total, fora da taxa. Compartilhar conjuntos já lidos; nenhuma instrumentação/consulta nova.
- Começou→Pagou: agregados carregados, sem somar linhas cruas por método; sem denominador → “—”. Referência do dono267/139=52,1%; foto atual268/139=51,9%. Valores móveis, não constantes.
- Checkout aberto→Começou: **sem taxa/barras de queda**, identidades diferentes; purchase_confirmed e page_view têm zero IDs comuns. `form_submit` (41) fica em detalhes como instrumentação incompleta, nunca Começou.
- 1ª mensalidade separada: `conversion.converted`, coorte por vencimento/paga até hoje, futuras fora; sem taxa ligada ao percurso.

Correção aprovada: CheckoutFunnelPanel troca paid→completed em cartão/PIX, corrigindo PAGOU e o numerador de “Conversão (pagou / formulário)”. Histórico só tem created/completed/rejected_card_type. Denominadores/filtros legados intactos; taxa legada apenas diagnóstico, com aviso de identidades incompatíveis, não taxa do percurso.
Custo: agregados/conjuntos já carregados; Panorama cache5min (zero se fresco/uma leitura local se ausente). Tabela BillingRetentionConversion em destaque, mesmos3fluxos/denominadores maduros/cobertura; uma RPC local anterior compartilhada/cache5min para delta em p.p., sem provedores. Aceite≠pagamento.

**Sem tendência inventada:** checkout não carrega datas para série começados×pagos. Principal é o percurso; profundidade/posição são distribuições secundárias.

```text
4 cartões
Navegação: /v2 → checkout (taxa por ID comum)
Quebra de identidade → Começou → Pagou (mesma base)
1ª mensalidade separada → tabela cobrança/retenção/reativação
Distribuições → detalhes analíticos/operacionais
```

Mapa: dois funis → dois pares; formulário/eventos intermediários/definições/taxa legada corrigida → detalhes; plano/CAPI7dias/Consultar Meta → detalhes, ação igual; profundidade landing → secundário; cliques/sem rolar/origens/Match Meta/WhatsApp/histórico checkout → detalhes rotulados; recuperação/lista/links/atribuição/Mostrar mais e PaymentDunningPanel → conteúdo/ações intactos; erro/cobertura → faixa. Fila mantém Mensagens/atalho.

## 4. PIX e disputas

**Pergunta:** Dentro do que venceu, o que foi pago ou aguarda cobrança?

4 cartões: Venceram/Pagos/Aguardando/Sem cobrança da linha de hoje em `PixAutomaticoDiaPanel.days`; critérios/“?” atuais. **Sem delta**: ciclos atuais, não fechamentos; minilinhas dessas colunas na janela fixa14dias (até15datas inclusivas). Valores neutros; zero consulta adicional, callback compartilha carga/estado.

Principal: barras por vencimento; pagos+aguardando+semTentativa+negados=venceram(total). ValorPago fora do eixo de pessoas; situação atual/não caixa por pagamento. Asaas zerado nas fotos: ocultar bloco zerado, preservar condição.

```text
4 cartões → barras Woovi
Detalhes: tabela diária | pessoas de hoje recolhidas
Disputas: conteúdo e comportamento intactos
```

Mapa: diário → topo/barras; tabela/valorPago/negados/definições/Atualizar → detalhes; pessoas → recolhidas. DisputasPixPanel mantém números/listas/erros/Rodar defesa; sem filtro/ação/defesa/denominador MED novo.

## 5. Cancelamentos e retenção

**Pergunta:** Quem fica, quem cancela e o que se comprova depois do contato?

| Número / “?” | Variação |
|---|---|
| Save Rate por pessoas | Eventos locais anteriores, mesma regra; ↑ favorável/p.p. |
| Retidos: só aceitaram | Mesma leitura anterior; ↑ favorável |
| Cancelados: cancelaram no fluxo | Mesma leitura anterior; ↓ favorável |
| Voltaram a pagar em30dias · cancelamento | RPC cancel_flow.mature_returned; base mature/rate, outra coorte; anterior local |
| Churn recorrente | Último mês closed/recRate, mesma seleção da Visão geral; anterior fechado; ↓ favorável, minilinha dos meses fechados |

**Cancelamento prevalece:** C=user_id com applied/cancel; A=user_id com accepted no intervalo BRT, sem demos. Retidos=|A−C|; cancelados=|C|; taxa=|A−C|/(|A−C|+|C|). Oferta sozinha fora; vazio→“—”. Cancelamento vence aceite antes/depois, atual/anterior; não usar evento externo ao intervalo.

Conferência: 3 só aceites, 30 só cancelamentos, 2 ambos →3 retidos/32 cancelados/**8,6%**. Uma casa decimal; delta em p.p. Aceite posterior é reativação, não retenção; linha de reativação mantém pagamento comprovado, não somar aceites como pagamentos.

RPC accepted/mature_returned separados não provam “aceitou E pagou”. “Voltaram a pagar”=coorte madura30dias, não Save Rate. voluntary/involuntary/unknown são losses consolidadas, não recLosses: composição consolidada separada(inclui semana paga), nunca dividir recRate.

Custo: leitura anterior paginada retention_events/cache5min, campos/filtros/demos iguais; RPC compartilhada com Conversão; churn cache6meses/5min. Sem provedores. Principal eventos/dia BRT, não pessoas/não minilinha dos cartões; secundários tiers e D8–D30(60dias/idade).

```text
5 cartões com bases distintas
Eventos/dia → tiers | D8–D30
Detalhes: eventos/gateway/pausas/diagnóstico/motivos
```

Mapa: Save Rate/retidos/cancelados → topo por pessoas; RPC/churn → topo com ressalvas; pausados/gateway → detalhes; tiers → secundário; diagnóstico → histograma/detalhes integrais (veredicto/3segmentos/8exposições/4volumes/razões/base/exclusões/Atualizar); motivos/percentuais → detalhes; cobertura → faixa.

## Números que mudam
1. R$/pagante: custo IA do período÷pagantes atuais; sem mensalizar; custo mensal por cliente ativo antigo distinto.
2. Save Rate: eventos→pessoas, cancelamento prevalece; 8,6% na referência; mesma regra no anterior.
3. Retidos/cancelados: pessoas no topo(3/32), eventos nos detalhes; sem duplicar pessoa.
4. PAGOU cartão/PIX e numerador da taxa legada: paid→completed. Denominadores/filtros legados iguais, taxa só diagnóstico.
5. Começou principal: form_submit(41)→agregado criado(267 na referência/268 na foto atual); evento preservado.
6. Pagou/taxa Começou→Pagou: agregados carregados/deduplicados(139 pagos), não soma crua por método.
7. /v2→checkout: taxa pela interseção anônima; aberturas iguais; sem taxa checkout aberto→começado.
RPC/churn/ativação/silenciosos/diálogo/demais números iguais; Asaas/pausas não apagados. Sem metas/backfill.

## Técnica, lotes e testes
React Query: datas/versão/refresh, sem refazer carga global. Compartilhados opcionais: grupos em AdminAlertStrip; pontos datados/lacunas em AdminSparkline; defaults iguais. AdminPeriodBar via props. Visão geral/BusinessDashboard/histórico e demais componentes intactos.
DisputasPixPanel/PaymentDunningPanel/fila/botões de envio/mutação intactos, no máximo contêiner aberto; avisos internos permanecem, faixa só com os disponíveis. URL/condições/estados/conteúdo preservados; montagem não age.
**3 lotes:** Receita+Uso; Conversão+Cancelamentos; PIX. Testar entre lotes isola regressões e protege ações sensíveis; não publicar.
Simulações: valores/denominadores/fallbacks/BRT/deltas/p.p./zero; histórico vazio/exato/versão/parcial/erro/lacunas; maduros/aceite≠pagamento; demos/repetições/aceite antes e depois de cancelamento nos dois períodos; fixture3+30+2=8,6%; IA/pagante/zero; barras PIX somam total; completed cartão/PIX corrige PAGOU/taxa legada e created/recusado não paga; agregados267/139 nunca41formulários; interseção/IDs vazios/repetidos/abertura sem landing; sem taxa entre identidades diferentes; mensalidade separada; cache/sem duplicação/sem anterior de métricas.
Navegador1280/393/320,claro/escuro,teclado/“?”/faixa/recolhíveis; inventário/regressão Visão geral/menu. Fixtures bloqueiam escrita/envio/IA/provedores/defesa real; não disparar ações. Build só na implementação. Entrega: prévia/testes, não publicar.
