# Fase 8 — etapa 2: cinco abas de Indicadores

## Escopo e regras verificadas

Só frontend; números preservados, exceto custo de IA por pagante, retenção por pessoas e correções do funil aprovados pelo dono. Sem backend/banco/RPC nova/função/cron/agentes/prompts/templates/configurações/publicação. Figtree só admin; tokens/claro/escuro aprovados; Visão geral intacta.

Auditoria: trocar abas não repete métricas; Atualizar preservado. Fotos terminam hoje: **zero chamada anterior de `admin-engagement-metrics`** (recálculo/provedores). Histórico real: só 10/12/2026, uma versão; sem base anterior/backfill.

Comparação aprovada: realizados até hoje BRT, anterior contíguo/igual tamanho; seta/texto/cor, igualdade neutra, absoluto/percentual, taxas em p.p., base zero sem percentual fictício. Erro ≠ zero. Estoques: **`previous.to` exato**, mesma versão/parcial identificado; sem base: “posição atual · histórico desde DD/MM”. Minilinha mesma medida, ≥2 pontos, sem conectar lacunas/versões; “?”/janelas/coortes preservados. Valores neutros: remover cortes de correções ≤4/≤8, diálogo ≥75%/≥55% e fbc ≥80%/≥50%; bom/ruim apenas no delta. Todo o histórico vai para detalhes; pessoas ficam recolhidas por padrão.

## 1. Receita e base

**Pergunta:** Quanto é adimplência, potencial ou risco?

`R = metrics.revenueReconciliation`.

| Cartão: valor | “?” existente | Comparação/minilinha |
|---|---|---|
| Recorrência: `R.recurring.brl`, R$ | Mensalizado, pago e com cobertura; não caixa do período | Histórico `recurring_brl`; ↑ favorável |
| Pagantes: `R.recurring.customers` | Pessoas com mensalidade cheia paga e cobertura | Histórico `paying_subscribers`; ↑ favorável |
| Contratos adimplentes: `R.recurring.contracts` | Contratos, não pessoas únicas | Histórico `recurring_contracts`; ↑ favorável com ressalva |
| Potencial: `R.contracted.brl`, R$ | Vigentes mensalizados, inclui experimentação/risco; não garantia | Posição atual, sem variação/série |
| Risco: `R.risk.brl ?? metrics.mrrAtRiskBRL`, R$ | No potencial, não na recorrência adimplente | Posição atual, sem variação/série; redução desejável |

**Custo:** 1 leitura admin de histórico (3 campos/primeira data/intervalo), cache 5 min, sem provedores. Topo: 3 deltas/minilinhas com cobertura; hoje nenhum.

**Principal:** recorrência diária fechada; hoje parcial separado. Sem dois pontos compatíveis, histórico insuficiente.

```text
Pergunta/avisos → 5 cartões → recorrência diária
Provedor | classificação → ARR/ARPU/conciliação recolhíveis
```

**Mapa:** avisos/sem conciliação/parcial → faixa; potencial/recorrência/experimentação/risco → topo/composição; contratos/clientes/valores por provedor e `activeProfiles`/cinco estados → composição/detalhes; mensalização/a conferir/sem perfil/última conferência → critérios; ARR/ARPU → detalhes, mesmos fallbacks.

## 2. Uso e custos

**Pergunta:** Qual o uso, a qualidade e o custo?

Topo: `activeUsers` (pessoas no período); `activationRate` (`activatedUsersCount/payingUsersCount`); `silentPayersCount`; `closureDialogadaPct` (contexto `closureDialogada/closureTotal`); `totalCostBRL` com USD. Todos sem delta: exigiria recálculo completo, proibido. Nenhuma série própria/minilinha do topo; zero leitura adicional.

“?” explicita: ativação e silenciosos usam active/trial com início de experimentação, primeira mensagem até3 dias de `created_at`, não do início do trial. **Não são exclusivos dos pagantes recorrentes**: manter números, rotular “Sem conversa · base ativa/trial”, não recalcular terceira métrica. Diálogo usa sessões agendadas no período; custo usa consumo precificado/câmbio existente.

Novo valor junto ao custo: **`totalCostBRL / revenueReconciliation.recurring.customers`**, R$/pagante, período explícito, sem mensalização. “?” distingue custo do período de estoque atual; zero/ausente → “—”. Custo mensal por cliente ativo antigo permanece nos detalhes.

Principal: correções/usuário, única série retornada, 8 semanas fixas, qualidade e não uso geral; sem delta/cortes de cor.

```text
Pergunta/avisos → 5 cartões (custo + R$/pagante)
Correções (8 semanas) → conversa/fechamento | custos
Detalhes: volume/jornadas/custos/critérios
```

Mapa: mensagens/média diária/mensagens por sessão/tempo médio/ativos atuais → detalhes; ativação/silenciosos/diálogo/custo → topo; Jornadas (5 contadores) → detalhes; p50/p95/faixas/falhas/turnos/correções por100 → secundário; unilateral/no-show → fechamento; correções/tipos/pico → principal/detalhes. IA: 4 grupos → distribuição; 6 cartões/tabelas função/tipo/modelo/consumo/preço/fontes/rodapé → detalhes; limite/sem preço/cobertura → faixa. Valores antigos neutros.

## 3. Conversão e recuperação

**Pergunta:** Onde perdemos pessoas e onde começa a continuidade?

| Número-chave / fonte | Definição/base e taxa permitida |
|---|---|
| Abriu a /v2: `landing_view` | Sessões anônimas distintas no período, sem IDs vazios |
| Abriu o checkout: `page_view` | Sessões anônimas distintas; taxa da /v2 usa apenas a interseção dos mesmos `anon_session_id` ÷ sessões da /v2 |
| Começou o checkout: `metrics.checkoutCreatedTotalInPeriod` | Agregado carregado, deduplicado entre cartão e PIX; não `form_submit` |
| Pagou: `metrics.checkoutCompletedTotalInPeriod` | Agregado carregado, mesma base de Começou; taxa = Pagou ÷ Começou, sem denominador → “—” |

Os **4 números-chave** têm “?” com fonte/identidade/filtro; sem variação anterior/minilinha (não chamar métricas anteriores). Taxas entre etapas não são variações temporais. Começou→Pagou reutiliza os dois agregados existentes, sem consulta extra, recalcular denominadores ou misturar contagens cruas por método.

Auditoria de 11/11–10/12 BRT: 1.196 sessões com `page_view`, 825 também com `landing_view`, 41 com `form_submit`; nenhuma identidade comum entre `purchase_confirmed` e `page_view`. A taxa /v2→checkout usa **825 ÷ total de sessões da /v2**, não 1.196 ÷ esse total nem 825 ÷ 1.196. A leitura confirmou 13.741 sessões da /v2 (6,0% com checkout identificado); aberturas de checkout sem landing no período permanecem no total, fora desse numerador. Usar os conjuntos já lidos, compartilhados entre painéis, sem evento ou instrumento novo.

**Não ligar Abriu o checkout→Começou por taxa ou barras de queda:** identidades diferentes. Separar visualmente os pares “Navegação anônima” e “Checkout criado/pago”; explicar a quebra de identidade. `form_submit` fica nos detalhes como instrumentação incompleta, nunca etapa Começou.

**Correção aprovada em `CheckoutFunnelPanel`:** substituir `status === 'paid'` por `status === 'completed'` nos dois caminhos (cartão/PIX); corrige a linha PAGOU e seu numerador na linha “Conversão (pagou / formulário)”. Preservar filtros/denominadores legados, com rótulo de diagnóstico nos detalhes: essa taxa mistura sessões de checkout e eventos de formulário e **não é taxa do percurso principal**. Não deixar qualquer variante com `paid`. Histórico consultado: só `created`, `completed`, `rejected_card_type`; nenhum `paid`.

Referência fornecida pelo dono: 267 começaram/139 pagaram (52,1%). Na conferência desta revisão, a foto 30d já retornou **268/139** (51,9%); são valores móveis, não constantes a implantar. 1ª mensalidade segue **separada**: `conversion.converted`, coorte por vencimento, paga até hoje; semanas futuras fora. Não conectar às quatro etapas por taxa.

Panorama: mesma chave `['admin-business-dashboard',from,to,refreshKey]`, cache5min; já fresco → zero chamada, ausente → uma leitura local atual, sem provedores/refresh financeiro. Sem deltas/minilinhas das etapas; sem anterior de métricas.

Logo abaixo: **tabela `BillingRetentionConversion` em destaque**, mesmos 3 fluxos/denominadores maduros/cobertura. Comparação: uma RPC local anterior compartilhada, cache5min, p.p.; sem provedores, sem transformar tabela em cartões.

**Sem gráfico principal:** checkout não carrega datas de criação/pagamento para uma série honesta começados×pagos. Não ampliar dados/coortes; retirar aberturas acumuladas. Profundidade/posições ficam como distribuições.

```text
Pergunta/avisos → 4 cartões
Navegação: /v2 → checkout (taxa por identidade comum)
Quebra de identidade → Começou → Pagou (taxa da mesma base)
1ª mensalidade separada
Tabela de cobrança/retenção/reativação
Distribuições → detalhes analíticos/operacionais recolhidos
```

Mapa: dois funis → percurso de dois pares; formulário/eventos intermediários/definições/taxa legada corrigida → detalhes rotulados, sem segundo funil; plano/CAPI7dias/Consultar Meta → detalhes, ação igual; landing profundidade → secundário, cliques/sem rolar/origens → detalhes; Match Meta/WhatsApp/checkout histórico → detalhes rotulados; recuperação/lista/links/atribuição/Mostrar mais e `PaymentDunningPanel` → recolhidos, intactos; erro/cobertura → faixa. Fila em Mensagens/atalho.

## 4. PIX e disputas

**Pergunta:** Dentro do que venceu, o que foi pago ou aguarda cobrança?

Topo: Venceram/Pagos/Aguardando/Sem cobrança da linha de hoje em `PixAutomaticoDiaPanel.days`; critérios iguais. Sem delta: ciclos atuais, não fechamentos; minilinhas das mesmas colunas, janela fixa14dias (até15datas inclusivas). Valores neutros; zero consulta adicional, callback só compartilha carga/estado.

**Barras empilhadas por vencimento:** `pagos+aguardando+semTentativa+negados=venceram`, confirmado na classificação exclusiva. Incluir negados; venceram é total, não parcela. `valorPago` não entra no eixo de pessoas. Situação observada agora, não caixa por pagamento.

Asaas confirmado nas fotos today/30d: zero contratos/autorizações; fora do desenho, código condicional preservado.

```text
Pergunta/avisos → 4 cartões → barras Woovi
Detalhes: tabela diária | pessoas de hoje recolhidas
Disputas: sem mudança
```

Mapa: diário → topo/barras; tabela/valor pago/negados/definições/Atualizar → detalhes; pessoas → recolhidas; Asaas → sem bloco zerado. Disputas absolutamente intacto (números/listas/erros/Rodar defesa); sem filtro/ação/defesa/denominador MED novo.

## 5. Cancelamentos e retenção

**Pergunta:** Quem fica, quem cancela e o que se comprova depois do contato?

| Topo | Base/comparação |
|---|---|
| Save Rate por pessoas | Só aceitaram÷(só aceitaram+cancelaram), `user_id`, mesmos eventos/filtros/demos; anterior local, ↑ favorável/p.p. |
| Retidos | Pessoas, eventos no detalhe; anterior mesma regra, ↑ favorável |
| Cancelados | Pessoas, eventos no detalhe; anterior mesma regra, ↓ favorável |
| Voltaram a pagar em30dias · cancelamento | RPC `cancel_flow.mature_returned`, base `mature`/taxa `rate`; outra coorte; anterior via RPC local |
| Churn recorrente | Último `status='closed'`, `recRate`, mesma seleção da Visão geral; anterior mês fechado, ↓ favorável; minilinha dos fechados |

**Cancelamento sempre prevalece (decisão aprovada):** no intervalo BRT, formar C com pessoas com `action='applied'` e `tier='cancel'`; formar A com pessoas com `action='accepted'`. Cancelados = |C|; retidos = |A \ C|; Save Rate = |A \ C| ÷ (|A \ C| + |C|). Excluir demos como hoje; não contar oferta sozinha; sem resultado → “—”. A pessoa cancelada entra só em C, tenha aceitado antes ou depois, independentemente da ordem dos registros. Mesma regra para atual e anterior; não arrastar evento externo ao intervalo.

Conferência 11/11–10/12: **3 só aceitaram, 30 só cancelaram, 2 aceitaram e cancelaram → 3 retidos, 32 cancelados, 3 ÷ 35 = 8,6%**. Mostrar uma casa decimal e delta em p.p. Aceite após cancelamento é reativação: não vira retenção, não somar a nova linha; reativação existente continua com seu critério próprio de pagamento comprovado, sem equivaler aceite a pagamento.

**RPC:** `accepted` e `mature_returned` vêm separados; não prova interseção “aceitou E pagou” nem pagamento após aceite. Usar rótulo honesto “Voltaram a pagar”, outra base madura de30dias, não Save Rate. Resultado exato pedido não é demonstrável nesse payload/escopo.

**Churn:** cache compartilhado `['admin-monthly-churn',6]`,5min, sem chamada duplicada fresca. `voluntary/involuntary/unknown` existem, mas são `losses` **consolidadas**, não `recLosses`. Divisão recorrente indisponível; só mostrar composição consolidada em detalhe separado incluindo semana paga, nunca dividir `recRate` por esses campos.

Custo: uma leitura anterior paginada `retention_events`, mesmos campos/filtros/demos/cache5min, por página, sem provedores. RPC atual/anterior compartilha cache de Conversão. Pausados (zero na foto30d)/gateway → detalhes. Sem origem nova.

Principal: eventos/dia BRT, explicitamente eventos; somas conferem com detalhes, não com pessoas. Secundários: tiers e D8–D30 (60diasfixos/idade). Não minilinha de eventos nos cartões de pessoas.

```text
Pergunta/avisos → 5 cartões com bases distintas
Eventos/dia → tiers | D8–D30
Detalhes: eventos/gateway/pausas/diagnóstico/motivos
```

Mapa: Save Rate/retidos/cancelados → topo por pessoas; RPC/churn → topo com ressalvas; Pausados/gateway → detalhes; tiers → secundário; diagnóstico → histograma/detalhes integrais (veredicto/3segmentos/8exposições/4volumes/razões/base/exclusões/Atualizar); motivos/percentuais → detalhes; cobertura → faixa.

## Números que mudam

1. **R$/pagante:** custo de IA do período ÷ pagantes atuais; não mensalizado. Custo mensal por cliente ativo antigo permanece distinto nos detalhes.
2. **Save Rate:** eventos→pessoas, cancelamento sempre prevalece. Referência auditada: 8,6%, não percentual por eventos; regra igual no anterior.
3. **Retidos/cancelados:** pessoas no topo (3/32 na referência); eventos preservados nos detalhes. Quem aceitou e cancelou não duplica denominador.
4. **PAGOU por cartão/PIX e “Conversão (pagou / formulário)” legada:** o numerador passa de `paid` inexistente para `completed`; deixam de zerar por erro. Denominadores/filtros legados preservados, taxa apenas em diagnóstico, não no percurso.
5. **Começou no percurso principal:** substitui `form_submit` incompleto (41) pelo agregado `checkoutCreatedTotalInPeriod` (267 na referência do dono; 268 na última foto). O evento não é apagado.
6. **Pagou e taxa Começou→Pagou principais:** usam `checkoutCompletedTotalInPeriod` (139) e o agregado de começos, já carregados/deduplicados. Não confundir com soma crua das linhas cartão/PIX do painel legado.
7. **Taxa /v2→checkout:** somente interseção anônima ÷ sessões da /v2; sem taxa checkout aberto→começado. As contagens de abertura não mudam, sua ligação passa a respeitar identidade.

RPC/churn/ativação/silenciosos/diálogo e demais antigos: valores iguais, só local/cor/rótulo. Asaas/pausas zerados não apagados. Nenhum backfill, meta ou métrica financeira nova.

## Técnica, ordem e testes

Módulos de apresentação/adaptadores sem recálculo; React Query: datas/versão/atualização, sem refazer fetching global. Ajustes comuns opcionais: grupos em `AdminAlertStrip`, pontos datados/lacunas em `AdminSparkline`; defaults iguais. Demais componentes intactos; `AdminPeriodBar` via props novas, Visão geral/`BusinessDashboard`/histórico iguais.

Disputas/PaymentDunning/fila/controles de mutação intactos, contêineres abertos. Avisos internos inline; faixa só dos disponíveis, sem editar/consultar painel. Preservar condições/estados/URL/conteúdo; montagem não age.

**3 lotes:** Receita + Uso; Conversão + Cancelamentos; PIX. Testar entre lotes isola regressões/risco, sem publicação.

Testes simulados ampliados: valores/denominadores/fallbacks/BRT/parciais/deltas/p.p./base zero; histórico vazio/exato/versão/parcial/erro/lacunas/3 campos; maduros/aceite ≠ pagamento; eventos versus pessoas/demos/repetições; aceite antes/depois de cancelar sempre cancelado nos dois períodos; fixture 3 só aceites + 30 só cancelamentos + 2 ambos = 8,6%; IA por pagante/zero; barras PIX somam total; funil: `completed` em cartão/PIX corrige PAGOU e taxa legada, `created`/recusado não contam como pago; Começou/Pagou usam agregados carregados (267/139), nunca 41 formulários; interseção /v2→checkout exclui aberturas sem landing, IDs vazios/repetidos; sem taxa entre identidades incompatíveis; 1ª mensalidade separada; cores neutras; requests/cache sem duplicação ou anterior de métricas. Navegador 1280/393/320 px, claro/escuro, teclado/“?”/avisos/recolhíveis, inventário/regressão Visão geral/menu. Fixtures de autenticação/leituras: bloquear escrita/mensagem/IA/provedores/defesa real; não disparar ações. Conferir build na implementação.

Entrega: prévia e testes; sem publicação.
