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

| Topo: valor atual | Definição / comparação |
|---|---|
| Pessoas que conversaram: `activeUsers` | No período; sem delta/série |
| Ativação em 3 dias: `activationRate` | `activatedUsersCount/payingUsersCount`; base atual active/trial com início de experimentação, primeira mensagem até 3 dias de `created_at`, não do início do trial; sem delta |
| Sem conversa: `silentPayersCount` | Mesma coorte active/trial sem mensagem; posição da base atual, sem delta |
| Encerradas em diálogo: `closureDialogadaPct` | Percentual e `closureDialogada/closureTotal` como contexto, agendadas no período; sem delta |
| Custo IA: `totalCostBRL`, com USD | Consumo precificado do período; sem delta. Junto: novo custo por pagante abaixo |

**Ressalva:** `silentPayersCount` não é exclusivo dos pagantes recorrentes. Não renomear para “pagantes sem conversa” nem recalcular uma terceira métrica; usar “Sem conversa · base ativa/trial” e definição explícita. Ativação também não é coorte do filtro; os dois rótulos deixam a exceção visível.

**Novo número autorizado:** `totalCostBRL / revenueReconciliation.recurring.customers`, em R$/pagante, no cartão de custo. “?”: custo do período dividido pela posição atual de pagantes; sem mensalização. Denominador zero/ausente → “—”, nunca infinito/zero fictício. Não substituir o custo mensal por cliente ativo existente.

**Custo adicional:** zero; comparação exigiria recálculo completo, proibido. Nenhum topo tem minilinha disponível. Principal permanece correções/usuário: única série retornada, 8 semanas fixas, qualidade e não uso geral; sem delta ou cores de corte.

```text
Pergunta/avisos → 5 cartões (custo + R$/pagante)
Correções: 8 semanas → conversa/fechamento | custos
Detalhes recolhidos: volume/jornadas/custos/critérios
```

**Mapa:** mensagens/média diária/mensagens por sessão/tempo médio/ativos atuais que conversaram → detalhes; ativação/silenciosos/diálogo/custo → topo; Jornadas (5 contadores) → detalhes; p50/p95/faixas/falhas/turnos/correções por100 → secundário; unilateral/no-show → fechamento; correções/tipos/pico → principal/detalhes. IA: quatro grupos → distribuição, seis cartões/tabelas de função/tipo/modelo/consumo/preço/fontes/rodapé → detalhes; limite/sem preço/cobertura → faixa. Todos os valores antigos ficam, neutros.

## 3. Conversão e recuperação

**Pergunta:** Onde a contratação perde pessoas e onde começa a continuidade?

Um único percurso no topo, com definições nas etapas:

| Etapa / fonte já carregada | Base e comparabilidade |
|---|---|
| Abriu /v2: `LandingEngagementPanel.views` | `landing_view`, sessão anônima distinta no período |
| Começou checkout: `CheckoutFunnelPanel` → `uniq('form_submit')` | Sessões anônimas que enviaram formulário; não confundir com `page_view` ou sessão de pagamento criada |
| Pagou: mesma linha `PAGOU`, cartão + PIX | `checkout_sessions.status='paid'`, por criação no período, excluindo domínio de teste; contagem de sessões, não visitantes únicos |
| 1ª mensalidade paga: Panorama `conversion.converted` | Coorte por vencimento da primeira mensalidade no período, paga até hoje; semanas ainda não vencidas fora |

As primeiras duas usam identificador anônimo, mas o payload não garante que começou pertença aos visitantes /v2; a terceira usa outra identidade/contagem e a quarta outra coorte. **Não ligar as quatro por taxa ou barras de queda.** Mostrar percurso com etapas de escopo explícito; mensalidade em cartão separado com aviso “coorte por vencimento, não continuação dos visitantes acima”. Nenhuma taxa entre populações incompatíveis.

Reaproveitar Panorama pela chave exata `['admin-business-dashboard', from, to, refreshKey]` da Visão geral, cache 5 min. Se já carregado, zero nova leitura; se não, uma leitura local atual, sem refresh financeiro/provedores. Não chamar anterior de `admin-engagement-metrics`. Etapas sem delta/minilinha; não duplicar eventos/Meta para compará-las.

**Logo abaixo:** tabela `BillingRetentionConversion` em destaque, três linhas e denominadores maduros/cobertura atuais. Manter comparação anterior opcional com uma RPC local anterior compartilhada/cache 5 min, sem provedores, taxas em p.p.; não transformar a tabela em três cartões.

**Tendência:** nenhum gráfico principal nesta etapa. Checkout não carrega `created_at` nos eventos/sessões nem data de pagamento; série diária começados × pagos exigiria ampliar dados e definir outra coorte. Retirar acumulado de aberturas; manter profundidade/posições como distribuições secundárias, não tendências.

```text
Pergunta/avisos → percurso de 3 etapas + 1ª mensalidade separada
Tabela de cobrança/retenção/reativação em destaque
Distribuições → detalhes analíticos e operacionais recolhidos
```

**Mapa:** dois funis → um percurso; etapas instrumentadas intermediárias/definições e taxa antiga ficam como consulta em detalhes, sem segundo funil; por plano/CAPI 7 dias/Consultar Meta → detalhes, mesma ação; landing profundidade → secundário, cliques/sem rolar/origens → detalhes; Match Meta/WhatsApp e checkout de todo o histórico → detalhes rotulados; lista de recuperação/links/atribuição/Mostrar mais e `PaymentDunningPanel` → recolhidos, conteúdo/ações iguais; erro recuperação/cobertura → faixa. Fila permanece em Mensagens/atalho.

## 4. PIX e disputas

**Pergunta:** Dentro do que venceu, o que foi pago e o que aguarda cobrança?

Topo mantém Venceram/Pagos/Aguardando/Sem cobrança da linha de hoje em `PixAutomaticoDiaPanel.days`; critérios/definições iguais. Sem delta: situação atual, não fechamentos. Minilinhas das mesmas colunas, janela fixa de 14 dias (até 15 datas inclusivas), sem cor de bom/ruim nos valores. Zero nova leitura; callback só compartilha carga/estado existentes.

**Barras empilhadas por vencimento:** `pagos + aguardando + semTentativa + negados = venceram`, confirmado na classificação exclusiva do código. Incluir **negados**, sem omiti-los ou empilhá-los dentro de sem cobrança. Venceram é total, não quinta parcela; `valorPago` não entra no eixo de pessoas. A situação é observada agora, não caixa fechado por data de pagamento.

Asaas confirmado nas fotos today/30d: zero contratos/autorizações; sai do desenho. Código mantém condição de exibição quando zerado, sem apagar.

```text
Pergunta/avisos → 4 cartões de hoje → barras Woovi
Detalhes recolhidos: tabela diária | pessoas de hoje
Disputas: mesmo painel e comportamento
```

**Mapa:** diário → topo/barras; tabela/valor pago/negados/definições/Atualizar → detalhes; pessoas de hoje → recolhidas; Asaas → sem bloco no estado zerado; Disputas absolutamente intacto (números/listas/erros/Rodar defesa), sem novo filtro/ação. Não alterar defesa nem taxa/denominador MED.

## 5. Cancelamentos e retenção

**Pergunta:** Quantas pessoas ficam, quantas cancelam e o que se comprova depois do contato?

| Topo | Definição e comparação |
|---|---|
| Retenção por pessoas | Aceitaram ÷ (aceitaram + cancelaram); mesmos eventos/filtros/demos, identificação por `user_id`; anterior local, ↑ favorável, p.p. |
| Retidos | Pessoas, eventos como detalhe; anterior com a mesma regra, ↑ favorável |
| Cancelados no fluxo | Pessoas, eventos como detalhe; anterior com a mesma regra, ↓ favorável |
| Voltaram a pagar em até30 dias · cancelamento | RPC `cancel_flow.mature_returned`, base `mature` e taxa `rate`; outra coorte, não Save Rate; anterior via RPC local |
| Churn recorrente | `recRate` do último mês `status='closed'`, mesma seleção da Visão geral; delta contra mês fechado anterior, ↓ favorável; minilinha dos fechados |

**Tratamento de aceitou e cancelou:** aguarda resposta à pergunta enviada ao dono. Não implementar nem apresentar como decidida a precedência ou dupla participação. A mesma regra valerá no atual/anterior; não usar ordem arbitrária de leitura.

**Limitação confirmada da RPC:** retorna aceite e retorno separadamente, não a interseção “aceitou E pagou”. `mature_returned` prova retorno após contato, não após aceite. Usar rótulo honesto acima e explicar junto à taxa; “aceitaram e pagaram” exato não pode ser prometido com esse payload e escopo.

**Churn:** chave compartilhada `['admin-monthly-churn',6]`, cache 5 min, sem chamada duplicada se fresco. Existem `voluntary/involuntary/unknown`, mas são de `losses` **consolidado**, não de `recLosses`. Não usá-los como divisão do `recRate`: composição recorrente indisponível. Se mostrar, apenas detalhe separado “perdas consolidadas”, incluindo semana paga; sem novas fórmulas/backend.

**Custo:** leitura anterior paginada `retention_events`, mesmos campos/filtros/demos reutilizados/cache 5 min; proporcional às páginas, sem provedores. RPC atual/anterior compartilha cache de Conversão. Pausados (zero na foto30d) e gateway → detalhes. Sem filtros novos de origem/deduplicação além da mudança por pessoas aprovada.

**Principal:** manter eventos de aceite/cancelamento por dia BRT, rotulados como eventos; reconciliar com detalhes de eventos, não somar como pessoas. Secundários: tiers e histograma D8–D30 (60 dias fixos/eixo de idade). Minilinhas de eventos não são colocadas nos cartões de pessoas.

```text
Pergunta/avisos → 5 cartões, bases distintas identificadas
Eventos/dia → tiers | D8–D30
Detalhes: eventos/gateway/pausas/diagnóstico/motivos
```

**Mapa:** Save Rate/retidos/cancelados → topo por pessoas; RPC e churn compartilhados → topo com ressalvas; Pausados/gateway → detalhes; tiers → secundário; diagnóstico → histograma/detalhes integrais (veredicto/3 segmentos/8 exposições/4 volumes/razões/base/exclusões/Atualizar); motivos/percentuais → detalhes; cobertura → faixa. Sem outro churn.

## Números que mudam e por quê

1. Novo R$/pagante: custo do período ÷ pagantes atuais; não mensalizado. Não substitui custo mensal por cliente ativo.
2. Save Rate: eventos → pessoas, com precedência ainda a decidir; repetição de eventos deixa de inflar taxa.
3. Retidos/cancelados: pessoas no valor principal, eventos preservados no detalhe; mudança acompanha a retenção por pessoas autorizada.
4. Funil único usa as etapas já existentes da instrumentação, não os agregados do antigo funil simples; valores podem diferir por identidade, status `paid` versus `completed`, filtros e coorte. Não corrigir ou recalcular suas fontes; documentar os antigos em detalhes.
5. RPC/churn apenas mudam de lugar; nenhuma alteração de valor/cálculo. Ativação/silenciosos/diálogo e todos os demais antigos mantêm números; apenas cor/rótulo/local. Asaas e pausas zerados não são apagados.

## Técnica, ordem e testes

Módulos de apresentação/adaptadores sem recálculo; React Query: datas/versão/atualização, sem refazer fetching global. Ajustes comuns opcionais: grupos em `AdminAlertStrip`, pontos datados/lacunas em `AdminSparkline`; defaults iguais. Demais componentes intactos; `AdminPeriodBar` via props novas, Visão geral/`BusinessDashboard`/histórico iguais.

Disputas/PaymentDunning/fila/controles de mutação intactos, contêineres abertos. Avisos internos inline; faixa só dos disponíveis, sem editar/consultar painel. Preservar condições/estados/URL/conteúdo; montagem não age.

**3 lotes:** Receita + Uso; Conversão + Cancelamentos; PIX. Testar entre lotes isola regressões/risco, sem publicação.

Testes simulados ampliados: valores/denominadores/fallbacks/BRT/parciais/deltas/p.p./base zero; histórico vazio/exato/versão/parcial/erro/lacunas/3 campos; maduros/aceite ≠ pagamento; eventos versus pessoas/demos/repetições/ordem aceite-cancelamento; IA por pagante/zero; barras PIX somam total; coortes do funil incompatíveis; cores neutras; requests/cache sem duplicação ou anterior de métricas. Navegador 1280/393/320 px, claro/escuro, teclado/“?”/avisos/recolhíveis, inventário/regressão Visão geral/menu. Fixtures de autenticação/leituras: bloquear escrita/mensagem/IA/provedores/defesa real; não disparar ações. Conferir build na implementação.

Entrega: prévia e testes; sem publicação.
