# Fase 8 — etapa 2: cinco abas de Indicadores

## Escopo e padrão

Só frontend. Números preservados, exceto as mudanças aprovadas listadas abaixo. Sem backend/banco/RPC nova/edge/cron/configurações/agentes/prompts/templates; testes simulados, sem envio/IA/escrita; não publicar. Figtree só admin; claro/escuro e tokens aprovados; Visão geral intacta.

Zero chamada anterior de `admin-engagement-metrics`: datas fora das fotos recalculam e podem consultar provedores. Comparação pelo período realizado BRT, anterior contíguo de igual tamanho; usar regras existentes de seta/cor/texto, p.p. para taxas, igualdade neutra e base zero sem percentual fictício. Erro não vira zero. Estoques: fechamento exato de `previous.to`, mesma versão, parcial identificado; sem base: “posição atual · histórico desde DD/MM”. Histórico conferido: 1 linha, 10/12/2026, versão 10; nenhum delta de estoque disponível hoje.

Minilinha: mesma medida, ≥2 pontos, sem conectar lacunas/versões. “?” preserva definição/coorte/janela. Sem cortes arbitrários de cor em correções, diálogo ou fbc; favorável/desfavorável só no delta. Histórico nos detalhes; listas de pessoas recolhidas. Troca de aba não repete métricas; Atualizar preservado.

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
Pergunta/faixa → 5 cartões → recorrência diária
Provedores | classificação → detalhes recolhíveis
```

Mapa: conciliação incompleta/parcial → faixa; potencial/recorrência/experimentação/risco → topo/composição; contratos/clientes/valores por provedor e activeProfiles/cinco estados → composição/detalhes; mensalização/a conferir/sem perfil/última conferência → critérios; ARR/ARPU → detalhes, mesmos fallbacks.

## 2. Uso e custos

**Pergunta:** Qual o uso, a qualidade e o custo?

5 cartões: `activeUsers`; `activationRate` (`activatedUsersCount/payingUsersCount`); `silentPayersCount`; `closureDialogadaPct` (`closureDialogada/closureTotal`); `totalCostBRL` com USD. Todos **sem delta/minilinha**, pois anterior exigiria recálculo completo; zero leitura adicional. “?” mantém definições existentes.

Ativação/silenciosos usam base ativa/trial, primeira mensagem até3 dias de `created_at`, não do início do trial: não chamar de pagantes recorrentes. Rótulo “Sem conversa · base ativa/trial”. Diálogo usa sessões agendadas no período; custo mantém preços/câmbio.

Junto ao custo: **R$/pagante = totalCostBRL ÷ R.recurring.customers**, período explícito, sem mensalização; zero/ausente → “—”. Explicar custo do período versus estoque atual; custo mensal por cliente ativo antigo nos detalhes.

Principal: correções/usuário, série existente de8 semanas fixas, qualidade e não uso geral; sem delta/cortes de cor.

```text
Pergunta/faixa → 5 cartões (custo + R$/pagante)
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

4 cartões **sem variação anterior/minilinha**: não chamar métricas anteriores. Taxas entre etapas não são deltas temporais.

- /v2→checkout: interseção dos mesmos `anon_session_id` ÷ sessões da /v2; IDs vazios fora. Conferência 11/11–10/12: 13.741 landing, 1.196 page_view, interseção825 → 6,0%. Não usar 1.196 como numerador, nem825/1.196. Aberturas sem landing permanecem no total, fora da taxa. Compartilhar conjuntos já lidos; nenhuma instrumentação/consulta nova.
- Começou→Pagou: agregados carregados, sem somar linhas cruas por método; sem denominador → “—”. Referência do dono267/139=52,1%; foto atual268/139=51,9%. Valores móveis, não constantes.
- Checkout aberto→Começou: **sem taxa/barras de queda**, identidades diferentes; purchase_confirmed e page_view têm zero IDs comuns. `form_submit` (41) fica em detalhes como instrumentação incompleta, nunca Começou.
- 1ª mensalidade separada: `conversion.converted`, coorte por vencimento/paga até hoje, futuras fora; sem taxa ligada ao percurso.

Correção aprovada em `CheckoutFunnelPanel`: `paid`→`completed` nos caminhos cartão/PIX, corrigindo PAGOU e o numerador de “Conversão (pagou / formulário)”. Histórico só tem created/completed/rejected_card_type. Denominadores/filtros legados intactos; taxa legada só no diagnóstico, com aviso de bases incompatíveis, não taxa do percurso.

Custo: agregados já carregados; Panorama usa cache existente5min, zero chamada se fresco/uma leitura local se ausente. Sem anterior de métricas. Tabela `BillingRetentionConversion` em destaque: mesmos3 fluxos/denominadores maduros/cobertura; uma RPC local anterior compartilhada/cache5min para delta em p.p., sem provedores. Aceite não prova pagamento.

**Sem gráfico principal de tendência:** dados do checkout não oferecem série honesta de começados×pagos; não inventar datas/coortes. Distribuições de profundidade/posição como secundárias.

```text
Pergunta/faixa → 4 cartões
Navegação: /v2 → checkout (taxa por ID comum)
Quebra de identidade → Começou → Pagou (mesma base)
1ª mensalidade separada → tabela cobrança/retenção/reativação
Distribuições → detalhes analíticos/operacionais
```

Mapa: dois funis → dois pares; formulário/eventos intermediários/definições/taxa legada corrigida → detalhes; plano/CAPI7dias/Consultar Meta → detalhes, ação igual; profundidade landing → secundário; cliques/sem rolar/origens/Match Meta/WhatsApp/histórico checkout → detalhes rotulados; recuperação/lista/links/atribuição/Mostrar mais e PaymentDunningPanel → conteúdo/ações intactos; erro/cobertura → faixa. Fila mantém Mensagens/atalho.

## 4. PIX e disputas

**Pergunta:** Dentro do que venceu, o que foi pago ou aguarda cobrança?

4 cartões: Venceram/Pagos/Aguardando/Sem cobrança da linha de hoje em `PixAutomaticoDiaPanel.days`; mesmos critérios/“?”. **Sem delta**: ciclos atuais, não fechamentos; minilinhas dessas colunas na janela fixa14dias (até15datas inclusivas). Valores neutros; zero consulta adicional, callback compartilha carga/estado.

Principal: barras por vencimento; pagos+aguardando+semTentativa+negados=venceram. Incluir negados; venceram é total, não parcela. ValorPago não entra no eixo de pessoas. Situação observada agora, não caixa por data de pagamento. Asaas zerado nas fotos auditadas: sem bloco zerado; código condicional preservado.

```text
Pergunta/faixa → 4 cartões → barras Woovi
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

**Cancelamento sempre prevalece:** C = user_id com action=applied/tier=cancel no período BRT; A = user_id com action=accepted. Retidos=|A−C|; cancelados=|C|; taxa=|A−C|/(|A−C|+|C|). Excluir demos como hoje; oferta sozinha não entra; sem resultado → “—”. Cancelamento vence aceite antes ou depois, independente da ordem da leitura; mesma regra atual/anterior, sem eventos externos ao intervalo.

Conferência: 3 só aceites, 30 só cancelamentos, 2 ambos →3 retidos/32 cancelados/**8,6%**. Uma casa decimal; delta em p.p. Aceite posterior é reativação, não retenção; linha de reativação mantém pagamento comprovado, não somar aceites como pagamentos.

RPC devolve accepted/mature_returned separados: não prova “aceitou E pagou” nem pagamento após aceite. Rótulo “Voltaram a pagar”, base madura30dias, nunca Save Rate. Churn voluntary/involuntary/unknown pertence a losses consolidadas, não recLosses; mostrar só composição consolidada separada (inclui semana paga), nunca dividir recRate por ela.

Custo: uma leitura anterior paginada retention_events, mesmos campos/filtros/demos, cache5min; RPC atual/anterior compartilhada com Conversão; churn cache existente6meses/5min. Sem provedores. Principal eventos/dia BRT, explicitamente eventos, não pessoas; não usar essa série nas minilinhas dos cartões de pessoas. Secundários tiers e D8–D30 (60dias fixos/idade).

```text
Pergunta/faixa → 5 cartões com bases distintas
Eventos/dia → tiers | D8–D30
Detalhes: eventos/gateway/pausas/diagnóstico/motivos
```

Mapa: Save Rate/retidos/cancelados → topo por pessoas; RPC/churn → topo com ressalvas; pausados/gateway → detalhes; tiers → secundário; diagnóstico → histograma/detalhes integrais (veredicto/3segmentos/8exposições/4volumes/razões/base/exclusões/Atualizar); motivos/percentuais → detalhes; cobertura → faixa.

## Números que mudam

1. R$/pagante: custo de IA do período÷pagantes atuais, sem mensalizar; custo mensal por cliente ativo antigo permanece distinto.
2. Save Rate: eventos→pessoas, cancelamento prevalece; referência8,6%, mesma regra no anterior.
3. Retidos/cancelados: pessoas no topo (3/32 na referência); eventos nos detalhes, sem dupla participação.
4. PAGOU cartão/PIX e numerador da taxa legada pagou/formulário: paid inexistente→completed; deixam de zerar por erro. Denominadores/filtros legados mantidos; taxa só diagnóstico.
5. Começou principal: form_submit incompleto(41)→agregado checkoutCreatedTotalInPeriod(267 na referência/268 na foto atual); evento preservado.
6. Pagou e taxa Começou→Pagou principais: agregado completedTotal(139) e createdTotal já carregados/deduplicados; não somas cruas por método.
7. /v2→checkout: taxa por interseção anônima; contagens de abertura iguais. Nenhuma taxa checkout aberto→começado.

RPC/churn/ativação/silenciosos/diálogo/demais números não mudam; Asaas/pausas zerados não apagados. Sem metas/backfill/fórmula financeira nova.

## Técnica, ordem e testes

Adaptadores de apresentação; React Query com datas/versão/refresh, sem refazer carga global. Ajustes comuns opcionais: grupos em AdminAlertStrip e pontos datados/lacunas em AdminSparkline, defaults iguais; demais componentes intactos. AdminPeriodBar via props; Visão geral/BusinessDashboard/histórico iguais.

DisputasPixPanel/PaymentDunningPanel/fila/controles de envio ou mutação intactos, no máximo contêineres abertos; pessoas recolhidas sem alterar fluxo. Avisos internos continuam inline; faixa só com avisos já disponíveis, sem consultar/editar esses painéis. Preservar URL/condições/estados/conteúdo; montagem não executa ação.

**3 lotes:** Receita+Uso; Conversão+Cancelamentos; PIX. Recomendação: testar entre lotes isola regressões e preserva ações sensíveis; não publicar.

Testes simulados: valores/denominadores/fallbacks/BRT/parciais/deltas/p.p./base zero; histórico vazio/exato/versão/parcial/erro/lacunas/3campos; maduros/aceite≠pagamento; retenção com demos/repetições/aceite antes e depois de cancelar nos dois períodos e fixture3+30+2=8,6%; IA por pagante/zero; barras PIX somam total; completed cartão/PIX corrige PAGOU/taxa legada, created/recusado não pago; agregados267/139 nunca41formulários; interseção anônima/IDs vazios/repetidos/abertura sem landing; sem taxa entre bases incompatíveis; mensalidade separada; cache/sem duplicação/sem anterior de métricas.

Navegador1280/393/320px, claro/escuro, teclado/“?”/faixa/recolhíveis; inventário de blocos e regressão Visão geral/menu. Fixtures de autenticação/leituras bloqueiam escrita/envio/IA/provedores/defesa real; não disparar ações. Conferir build só na implementação. Entrega: prévia/testes, sem publicação.
