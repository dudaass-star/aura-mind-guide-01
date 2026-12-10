# Fase 8 — Piloto visual da Visão geral

## Objetivo e limites

Responder rapidamente: **“o negócio está melhor ou pior que no período anterior, e onde agir?”**. O piloto altera somente `/admin/engajamento` → **Visão geral**, o seletor de período nessa aba e componentes visuais reutilizáveis. As outras abas continuam com a apresentação atual; o novo padrão só será expandido depois da aprovação visual do dono.

Somente frontend. Mesmas RPCs/funções, cálculos, denominadores e dados. Nenhuma métrica/meta nova, banco, backend, cron, rota, agente, prompt, template, fila ou suporte. Nenhum bloco removido. Sem publicação; testes apenas com respostas simuladas, sem escrita, envio ou IA.

## Leitura confirmada

Hoje a Visão geral renderiza apenas `BusinessDashboard`. Nela já existem: estrela-guia semanal, avisos de sessão, churn mensal/conversão, cinco totais de cobrança, gráfico previstas × recebidas, comparativo mensal, pessoas que conversaram, sessões diárias, fontes e consulta por dia. O período BRT fica em `AdminEngagement` e na URL. `admin-business-dashboard` aceita datas e lê cópias preparadas; `admin-monthly-churn` já devolve a série histórica. A base atual de pagantes vem de `revenueReconciliation.recurring.customers` em `admin-engagement-metrics`.

## 1. Cinco números-chave no topo

| Cartão | Valor e fonte existente | Comparação e tendência | “?” com a definição existente |
|---|---|---|---|
| **Receita recebida em mensalidades** | Soma em R$ de `paidRows`, por data real de pagamento, usando `receivedCents ?? cents`; todos os meios, sem herdar o filtro do gráfico abaixo. | Variação absoluta e percentual contra o período realizado anterior; minilinha diária das mensalidades recebidas. | Ciclos mensais integrais; entradas no dia do pagamento; semana paga não é mensalidade. |
| **Assinantes pagantes ativos** | `revenueReconciliation.recurring.customers`: pessoas com mensalidade cheia paga e cobertura vigente. Não usar o legado `activeSubscribers`. | **Sem variação e sem minilinha: “posição atual”**. Se a conciliação estiver incompleta, marcar “base parcial”. | Estoque atual, não clientes que entraram no período nem potencial contratado. |
| **Cancelamento recorrente** | `recRate` do último mês fechado da série `admin-monthly-churn`; mostrar mês e perdas/base no detalhe. | Diferença em **pontos percentuais** contra o mês fechado imediatamente anterior; minilinha dos `recRate` fechados. Alta = ruim, baixa = bom. | Assinantes perdidos ÷ (assinantes no dia 1º + quem virou mensal); semana paga fora; troca de plano não é perda. |
| **Conversão da primeira mensalidade** | `converted ÷ conversionRows.length`, todos os meios, da coorte de `admin-business-dashboard`; sem denominador mostrar “—”, nunca 0%. | Diferença em **pontos percentuais** contra a coorte do período anterior; minilinha de previstas × pagas do previsto, não uma taxa diária inventada. | Pagas do previsto pelo vencimento original; pagamento tardio permanece na coorte; semanas ainda não vencidas ficam fora. |
| **Sessões guiadas concluídas** | Total de `completed` no período, pela data agendada e sem demo, igual à soma da estrela-guia. | Variação absoluta e percentual contra o período anterior; minilinha semanal de concluídas. | Estrela-guia; semanas BRT de segunda a domingo; semana atual/parcial identificada. |

**Decisão sobre “por semana”:** o cartão compara o total de sessões em períodos do mesmo tamanho; a leitura semanal permanece no gráfico principal. Não criar uma média semanal nova.

O churn é a exceção de calendário: permanece mensal, com o mês explicitado, sem ratear nem criar uma taxa para 7/30/90 dias. Não usar `metrics.churnRate`, cuja coorte é exclusiva do cartão e concorreria com o churn oficial.

## 2. Comparação, zeros e custo de carregamento

- Criar um helper puro para o período anterior imediato, em datas civis BRT. Para realizados, o fim corrente é limitado a hoje; o anterior tem **o mesmo número de dias efetivamente realizados**. Assim, “Mês atual” não compara dez dias atuais com um mês anterior inteiro. As duas datas ficam visíveis no texto da comparação. Previsões continuam usando o período completo original.
- Chamadas atuais e anteriores de `admin-business-dashboard` em paralelo, com `queryKey` contendo datas e `refreshKey`, `staleTime` de 5 minutos. Valores atuais aparecem sem esperar o anterior; só as variações ficam carregando.
- **Somente uma chamada extra fria**: o `admin-business-dashboard` anterior. A base atual reutiliza `metrics`; o churn reutiliza a única query `['admin-monthly-churn', 6]`, extraída para hook compartilhado entre cartão e gráfico. Não haverá segunda chamada a `admin-engagement-metrics` nem consulta a provedores.
- Voltar a uma aba/período dentro do cache não refaz chamadas. “Atualizar” revalida atual e anterior; falha do anterior não apaga nem invalida os valores atuais.
- Dinheiro/contagem: variação relativa e absoluta; taxas: pontos percentuais. Base anterior zero não gera infinito: mostrar “sem base percentual” e os dois valores. Ambos zero = estabilidade neutra. Denominador ausente = “sem base no período”, não 0%. Período só futuro = sem comparação realizada.
- Seta + texto + cor em todo resultado: bom = `primary`, ruim = `destructive`, neutro/indisponível = `muted-foreground`. Cancelamento tem polaridade invertida. Erro de comparação mostra “Comparação indisponível” e tentar novamente.

## 3. Rascunho da nova Visão geral

```text
┌ Indicadores do negócio                         [Recuperação de checkout] ┐
│ [30 dias] [De] [Até] [Aplicar] [Atualizar]   10/11–09/12/2026 · BRT    │ ← fixo no topo só nesta aba
└ Comparação: 10/10–09/11/2026 · dados realizados até hoje                ┘

[!] Conciliação incompleta · Conversão parcial · 3 avisos de sessão  [Ver detalhes]
    (a faixa inteira só aparece quando houver algo; detalhes abrem nela)

┌ Receita em mensalidades ? ┐ ┌ Pagantes ativos ? ┐ ┌ Cancelamento ? ┐
│ R$ 12.345,67              │ │ 200               │ │ 4,8% · nov/26  │
│ ↑ +8,2% · +R$ 935,00      │ │ posição atual     │ │ ↓ 0,7 p.p. · melhor │
│ ── minilinha diária       │ │ sem histórico     │ │ ── mensal      │
└───────────────────────────┘ └───────────────────┘ └────────────────┘
┌ Conversão da 1ª mensalidade ? ┐ ┌ Sessões concluídas ? ┐
│ 66,7%                         │ │ 137                  │
│ ↑ +4,2 p.p. · melhor          │ │ ↑ +12 · +9,6%        │
│ ── previstas × pagas          │ │ ── semanal           │
└───────────────────────────────┘ └──────────────────────┘

GRÁFICO PRINCIPAL — Sessões guiadas concluídas por semana ?
[barras realizadas/faltas + linha comparecimento; semana parcial identificada]
[Ver tabela de semanas e comparecimento]

ACOMPANHAMENTO DO NEGÓCIO
┌ Mensalidades · previstas × recebidas ?       [meio] [Quantidade | R$] ┐
│ [Previstas] [Recebidas] [Vencidas] [A receber] [Projeção]            │
│ gráfico diário                                                       │
└──────────────────────────────────────────────────────────────────────┘
┌ Pessoas que conversaram no App ┐  ┌ Sessões · realizadas e faltas ┐
│ gráfico diário                 │  │ gráfico diário                │
└────────────────────────────────┘  └───────────────────────────────┘
┌ Retenção e conversão ?       [Recorrentes | Semana paga | Consolidado] ┐
│ KPIs e gráfico mensal/coorte existentes; filtros atuais preservados   │
│ [Ver base e perdas por mês]                                           │
└───────────────────────────────────────────────────────────────────────┘

DETALHES E FONTES
[Comparativo do mês anterior × atual]
[Fontes, critérios e atualizações dos provedores]
[Consultar mensalidades por dia]
[Avisos de sessão: grupos, motivos e 20 registros recentes]
```

## 4. Destino de cada bloco atual

| Bloco atual | Depois |
|---|---|
| Cabeçalho global e seletor BRT | Permanecem; barra visual reutilizável, fixa sob o cabeçalho admin somente em Visão geral. Datas personalizadas ficam recolhíveis no celular. |
| Título interno “Panorama do negócio”/período | Substituído pela hierarquia “Visão geral” + período/comparação; sem duplicar o título global. |
| Cinco totais de mensalidades | Saem do topo e ficam no cartão secundário de mensalidades, ainda afetados por meio e Quantidade/R$. |
| Estrela-guia semanal | Gráfico principal imediatamente após os cinco números; tabela vira recolhível. |
| Avisos de sessão | Resumo na faixa de avisos; grupos/motivos/recentes no último bloco recolhível. |
| Previstas × recebidas | Primeiro gráfico secundário, com filtros e legenda atuais. |
| Comparativo do mês | Recolhível ao final, com o mesmo cálculo de ritmo no mesmo dia. |
| Pessoas que conversaram + sessões diárias | Dois gráficos secundários lado a lado no desktop e empilhados no celular. |
| Churn + aba Semana paga/consolidado | Bloco secundário seguinte; KPIs, filtros, gráfico, conversão e critérios preservados; tabela detalhada recolhível. |
| Fontes/critérios + consulta por dia | Recolhíveis ao final, sem remover avisos, tabela de clientes nem timestamps. |

## 5. Padrão visual reutilizável

- `AdminMetricCard`, `AdminDelta`, `AdminSparkline`, `AdminSectionHeader`, `AdminChartCard`, `AdminDefinitionTooltip` e estados `loading/empty/error`; `AdminPeriodBar` e `AdminAlertStrip` para os padrões do piloto.
- `Card`, `Collapsible`, `Tooltip`, `Skeleton`, `ChartContainer` e Recharts já instalados. Números com `tabular-nums`; Figtree, já carregada localmente, com token tipográfico escopado ao admin. Nada de gradientes, sombras fortes ou cores literais.
- Superfícies `card/background`, bordas `border`, texto `foreground/muted-foreground`, séries `chart-1…5`; claro e `.dark` usam os tokens existentes. Espaçamento e alturas consistentes; cinco colunas só em telas amplas, duas/no máximo uma por linha no celular.
- Tooltip “?” focável e acionável por toque/teclado; minigráficos têm resumo textual. Tabelas permanecem acessíveis nos recolhíveis. Erro não vira zero; vazio explica o recorte; carregamento preserva a geometria.

## 6. Implementação e validação

1. Extrair seleção/agregação pura sem mudar fórmulas; compartilhar a query de churn e passar a base atual já carregada ao `BusinessDashboard`.
2. Criar os componentes e montar o piloto na ordem do wireframe. Não aplicar classes/componentes novos às demais abas.
3. Testes Bun com fixtures: datas anteriores BRT/ano bissexto, corte em hoje, cinco valores iguais às fórmulas atuais, p.p. versus %, polaridade do churn, zero/ausência de denominador, posição atual sem delta, alertas condicionais e cache/chaves.
4. Playwright com todas as leituras simuladas e escritas/IA/provedores bloqueados: conferir corpos das datas atuais/anteriores, valores e variações, avisos, tooltips, recolhíveis, erro/vazio/carregamento, tentar novamente, período/URL/recarga e ausência de chamadas duplicadas no cache.
5. Revisão visual em 320/393/1280 px, claro e `.dark`, sem overflow; barra fixa não encobre conteúdo. Rodar os testes admin existentes e o teste da fase 7 para detectar regressão nas outras abas; conferir build/logs.
6. Documentar em `docs/admin/fase-8-visual.md` e no roadmap. Entregar somente na prévia para aprovação; não publicar nem expandir o padrão.

### Arquivos previstos

- `src/components/admin/BusinessDashboard.tsx`, `SessionIndicators.tsx`, `MonthlyChurnChart.tsx`: composição visual, sem alterar cálculos.
- `src/pages/AdminEngagement.tsx`: base atual e período fixo apenas na Visão geral.
- Novos componentes em `src/components/admin/dashboard/` e helpers/hook em `src/lib/`; token de fonte em `tailwind.config.ts`.
- `tests/admin-comparison.test.ts`, novo teste Playwright/fixtures da fase 8 e ajuste apenas necessário do teste visual existente.
- `docs/admin/fase-8-visual.md`, `roadmap.md` e, se necessário, regra arquitetural já existente em `src/components/admin/AGENTS.md`.

**Nenhuma função, migração ou URL muda.**
