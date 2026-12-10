# Fase 8 — etapa 2: cinco abas de Indicadores

## Escopo e regras verificadas

Só frontend; números preservados, exceto custo de IA por pagante e retenção por pessoas aprovados pelo dono. Sem backend/banco/RPC nova/função/cron/agentes/prompts/templates/configurações/publicação. Figtree só admin; tokens/claro/escuro aprovados; Visão geral intacta.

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

| Etapa / fonte carregada | Definição/base |
|---|---|
| Abriu /v2: `LandingEngagementPanel.views` | Sessões anônimas distintas, `landing_view` no período |
| Começou: `CheckoutFunnelPanel.uniq('form_submit')` | Sessões anônimas que enviaram formulário, não `page_view` |
| Pagou: linha `PAGOU`, cartão + PIX | Sessões `status='paid'` criadas no período, excluindo domínio de teste |
| 1ª mensalidade: Panorama `conversion.converted` | Coorte por vencimento no período, paga até hoje; semanas futuras fora |

**Não há população comum comprovada:** anônimos de /v2 não necessariamente são os formulários, pagamento conta sessões com outra identidade, mensalidade usa coorte de vencimento. Um percurso visual sem taxa/barras de queda entre incompatíveis; primeira mensalidade separada com aviso. Fontes e números antigos não são corrigidos.

Panorama: mesma chave `['admin-business-dashboard',from,to,refreshKey]`, cache5min; já fresco → zero chamada, ausente → uma leitura local atual, sem provedores/refresh financeiro. Sem deltas/minilinhas das etapas; sem anterior de métricas.

Logo abaixo: **tabela `BillingRetentionConversion` em destaque**, mesmos 3 fluxos/denominadores maduros/cobertura. Comparação: uma RPC local anterior compartilhada, cache5min, p.p.; sem provedores, sem transformar tabela em cartões.

**Sem gráfico principal:** checkout não carrega datas de criação/pagamento para uma série honesta começados×pagos. Não ampliar dados/coortes; retirar aberturas acumuladas. Profundidade/posições ficam como distribuições.

```text
Pergunta/avisos → percurso (3 etapas) + mensalidade separada
Tabela de cobrança/retenção/reativação
Distribuições → detalhes analíticos/operacionais recolhidos
```

Mapa: dois funis → um percurso; etapas intermediárias/definições/taxa antiga → consulta em detalhes, sem segundo funil; plano/CAPI7dias/Consultar Meta → detalhes, ação igual; landing profundidade → secundário, cliques/sem rolar/origens → detalhes; Match Meta/WhatsApp/checkout histórico → detalhes rotulados; recuperação/lista/links/atribuição/Mostrar mais e `PaymentDunningPanel` → recolhidos, intactos; erro/cobertura → faixa. Fila em Mensagens/atalho.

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
| Save Rate por pessoas | Aceitaram÷(aceitaram+cancelaram), `user_id`, mesmos eventos/filtros/demos; anterior local, ↑ favorável/p.p. |
| Retidos | Pessoas, eventos no detalhe; anterior mesma regra, ↑ favorável |
| Cancelados | Pessoas, eventos no detalhe; anterior mesma regra, ↓ favorável |
| Voltaram a pagar em30dias · cancelamento | RPC `cancel_flow.mature_returned`, base `mature`/taxa `rate`; outra coorte; anterior via RPC local |
| Churn recorrente | Último `status='closed'`, `recRate`, mesma seleção da Visão geral; anterior mês fechado, ↓ favorável; minilinha dos fechados |

**Aceitou e cancelou:** precedência/dupla participação aguarda a resposta do dono à pergunta enviada; mesma regra no atual/anterior, nunca ordem arbitrária de leitura.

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

- Novo R$/pagante: custo do período÷pagantes atuais; não mensalizado, não substitui custo mensal por cliente ativo.
- Save Rate: eventos→pessoas, precedência pendente; repetição deixa de inflar taxa.
- Retidos/cancelados: pessoas no principal, eventos no detalhe; parte da retenção por pessoas aprovada.
- Funil único: reutiliza etapas instrumentadas, não os agregados do funil simples; valores podem diferir por identidade/status `paid` versus `completed`/filtros/coorte. Antigos documentados nos detalhes, fontes não recalculadas.
- RPC/churn/ativação/silenciosos/diálogo e demais antigos: valores iguais, só local/cor/rótulo. Asaas/pausas zerados não apagados.

## Técnica, ordem e testes

Módulos de apresentação/adaptadores sem recálculo; React Query: datas/versão/atualização, sem refazer fetching global. Ajustes comuns opcionais: grupos em `AdminAlertStrip`, pontos datados/lacunas em `AdminSparkline`; defaults iguais. Demais componentes intactos; `AdminPeriodBar` via props novas, Visão geral/`BusinessDashboard`/histórico iguais.

Disputas/PaymentDunning/fila/controles de mutação intactos, contêineres abertos. Avisos internos inline; faixa só dos disponíveis, sem editar/consultar painel. Preservar condições/estados/URL/conteúdo; montagem não age.

**3 lotes:** Receita + Uso; Conversão + Cancelamentos; PIX. Testar entre lotes isola regressões/risco, sem publicação.

Testes simulados ampliados: valores/denominadores/fallbacks/BRT/parciais/deltas/p.p./base zero; histórico vazio/exato/versão/parcial/erro/lacunas/3 campos; maduros/aceite ≠ pagamento; eventos versus pessoas/demos/repetições/ordem aceite-cancelamento; IA por pagante/zero; barras PIX somam total; coortes do funil incompatíveis; cores neutras; requests/cache sem duplicação ou anterior de métricas. Navegador 1280/393/320 px, claro/escuro, teclado/“?”/avisos/recolhíveis, inventário/regressão Visão geral/menu. Fixtures de autenticação/leituras: bloquear escrita/mensagem/IA/provedores/defesa real; não disparar ações. Conferir build na implementação.

Entrega: prévia e testes; sem publicação.
