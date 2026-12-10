# Fase 8 — Piloto visual da Visão geral

## Objetivo e limites

Responder: **“o negócio está melhor ou pior que no período anterior, e onde agir?”**. Alterar somente `/admin/engajamento` → **Visão geral**, seu seletor de período e componentes visuais reutilizáveis. As demais abas mantêm o visual atual; expansão só após aprovação do dono na prévia.

Somente frontend. Mesmas funções/RPCs, cálculos e denominadores. Sem métrica/meta nova, backend, banco, cron, rota, agente, prompt, template ou mudança na fila/suporte. Nada removido. Sem publicação; testes simulados, sem escrita, envio ou IA.

## Base confirmada

`BusinessDashboard` já contém estrela-guia, avisos, churn/conversão, cinco totais, previstas × recebidas, comparativo mensal, pessoas, sessões diárias, fontes e consulta por dia. O período BRT está em `AdminEngagement`/URL. `admin-business-dashboard` aceita datas; `admin-monthly-churn` já traz histórico; a base pagante atual está em `revenueReconciliation.recurring.customers` de `admin-engagement-metrics`.

## 1. Cinco números-chave

| Cartão | Valor e fonte existente | Comparação/tendência | Definição no “?” |
|---|---|---|---|
| **Receita recebida em mensalidades** | Soma de `paidRows` por data de pagamento, `receivedCents ?? cents`, todos os meios e independente do filtro inferior. | Δ absoluta e % contra o período realizado anterior; minilinha diária. | Ciclos mensais integrais; entradas no dia do pagamento; semana paga fora. |
| **Assinantes pagantes ativos** | `revenueReconciliation.recurring.customers`, pessoas com mensalidade cheia paga e cobertura vigente; não usar o legado `activeSubscribers`. | **Sem Δ nem tendência: “posição atual”**. Marcar “base parcial” se aplicável. | Estoque atual, não entradas do período nem potencial contratado. |
| **Cancelamento recorrente** | `recRate` do último mês fechado de `admin-monthly-churn`, com mês e perdas/base. | Δ em **pontos percentuais** contra o mês fechado anterior; minilinha mensal. Alta = ruim. | Perdidos ÷ (assinantes no dia 1º + novos mensais); semana paga fora; troca de plano não é perda. |
| **Conversão da primeira mensalidade** | `converted ÷ conversionRows.length`, todos os meios, coorte do Panorama; sem denominador = “—”, não 0%. | Δ em **pontos percentuais** contra a coorte anterior; minilinha de previstas × pagas, não taxa diária inventada. | Pagas do previsto pelo vencimento original; tardio permanece; semanas não vencidas ficam fora. |
| **Sessões guiadas concluídas** | Total de `completed` pela data agendada, sem demo, igual à soma da estrela-guia. | Δ absoluta e % contra o período anterior; minilinha semanal. | Estrela-guia; semanas BRT de segunda a domingo; atual/parcial identificada. |

O cartão de sessões compara totais em períodos iguais; a leitura **por semana** fica no gráfico principal, sem inventar média. Churn permanece mensal, com mês explícito, sem rateio para 7/30/90 dias. Não usar `metrics.churnRate`, cuja coorte é exclusiva do cartão.

## 2. Comparação e carregamento

- Helper puro calcula o período anterior imediato em datas civis BRT. Para realizados, o fim corrente é limitado a hoje e o anterior tem o **mesmo número de dias realizados**; assim, “Mês atual” não compara alguns dias com um mês inteiro. Exibir as duas datas. Previsões mantêm o período original completo.
- `admin-business-dashboard` atual e anterior em paralelo, `queryKey` com datas/`refreshKey`, `staleTime` de 5 minutos. Valores atuais não esperam o anterior; só as variações carregam.
- **Uma única chamada extra fria**: o Panorama anterior. A base atual reutiliza `metrics`; um hook compartilha a query existente `['admin-monthly-churn', 6]` entre cartão e gráfico. Nenhuma segunda chamada a `admin-engagement-metrics` nem consulta a provedores.
- Voltar à aba/período dentro do cache não refaz chamadas. “Atualizar” revalida atual e anterior. Falha do anterior preserva os valores atuais e mostra “Comparação indisponível” + tentar novamente.
- Dinheiro/contagem: Δ absoluta e relativa; taxas: p.p. Base anterior zero = “sem base percentual” com ambos os valores; ambos zero = neutro; denominador ausente = “sem base”, não zero. Período só futuro = sem comparação realizada.
- Sempre seta + texto + cor: bom `primary`, ruim `destructive`, neutro `muted-foreground`; churn tem polaridade invertida.

## 3. Wireframe

```text
┌ Indicadores do negócio                    [Recuperação de checkout] ┐
│ [30 dias] [De] [Até] [Aplicar] [Atualizar]  10/11–09/12/2026 · BRT │ ← fixo só nesta aba
└ Comparação: 10/10–09/11/2026 · realizados até hoje                 ┘

[!] Conciliação incompleta · Conversão parcial · 3 avisos  [Ver detalhes]
    (faixa só quando existir aviso; detalhes abrem nela)

┌ Receita em mensalidades ? ┐ ┌ Pagantes ativos ? ┐ ┌ Cancelamento ? ┐
│ R$ 12.345,67              │ │ 200               │ │ 4,8% · nov/26  │
│ ↑ +8,2% · +R$ 935,00      │ │ posição atual     │ │ ↓ 0,7 p.p. · melhor │
│ ── diária                 │ │ sem histórico     │ │ ── mensal      │
└───────────────────────────┘ └───────────────────┘ └────────────────┘
┌ Conversão da 1ª mensalidade ? ┐ ┌ Sessões concluídas ? ┐
│ 66,7%                         │ │ 137                  │
│ ↑ +4,2 p.p. · melhor          │ │ ↑ +12 · +9,6%        │
│ ── previstas × pagas          │ │ ── semanal           │
└───────────────────────────────┘ └──────────────────────┘

GRÁFICO PRINCIPAL — Sessões guiadas concluídas por semana ?
[realizadas/faltas + comparecimento; semana parcial identificada]
[Ver tabela de semanas]

ACOMPANHAMENTO DO NEGÓCIO
┌ Mensalidades · previstas × recebidas ?       [meio] [Quantidade | R$] ┐
│ [Previstas] [Recebidas] [Vencidas] [A receber] [Projeção]            │
│ gráfico diário                                                       │
└──────────────────────────────────────────────────────────────────────┘
┌ Pessoas que conversaram no App ┐  ┌ Sessões · realizadas e faltas ┐
│ gráfico diário                 │  │ gráfico diário                │
└────────────────────────────────┘  └───────────────────────────────┘
┌ Retenção e conversão ?       [Recorrentes | Semana paga | Consolidado] ┐
│ KPIs/gráfico/coorte existentes; filtros preservados                   │
│ [Ver base e perdas por mês]                                           │
└───────────────────────────────────────────────────────────────────────┘

DETALHES E FONTES
[Comparativo do mês anterior × atual]
[Fontes, critérios e atualizações dos provedores]
[Consultar mensalidades por dia]
[Avisos de sessão: grupos, motivos e 20 recentes]
```

## 4. Destino dos blocos atuais

| Atual | Depois |
|---|---|
| Cabeçalho/seletor BRT | Mesmos dados e URL; barra fixa sob o cabeçalho admin somente na Visão geral. Datas personalizadas recolhíveis no celular. |
| Título “Panorama do negócio”/período | Hierarquia “Visão geral” + período/comparação, sem duplicar o título global. |
| Cinco totais de mensalidades | Cartão secundário de mensalidades, ainda afetados por meio e Quantidade/R$. |
| Estrela-guia | Gráfico principal após os números; tabela recolhível. |
| Avisos de sessão | Resumo na faixa superior; grupos/motivos/recentes no recolhível final. |
| Previstas × recebidas | Primeiro secundário, com filtros e legenda atuais. |
| Comparativo do mês | Recolhível final, mesmo cálculo de ritmo no mesmo dia. |
| Pessoas + sessões diárias | Dois secundários lado a lado no desktop e empilhados no celular. |
| Churn + Semana paga/consolidado | Bloco seguinte; KPIs, filtros, gráfico, conversão e critérios preservados; tabela recolhível. |
| Fontes/critérios + consulta por dia | Recolhíveis finais, mantendo avisos, clientes e timestamps. |

## 5. Padrão visual reutilizável

- Criar `AdminMetricCard`, `AdminDelta`, `AdminSparkline`, `AdminSectionHeader`, `AdminChartCard`, `AdminDefinitionTooltip`, estados `loading/empty/error`, `AdminPeriodBar` e `AdminAlertStrip`.
- Reusar `Card`, `Collapsible`, `Tooltip`, `Skeleton`, `ChartContainer` e Recharts. Números `tabular-nums`; Figtree local com token tipográfico escopado ao admin. Sem gradientes, sombras fortes ou cores literais.
- Tokens `card/background`, `border`, `foreground/muted-foreground`, `chart-1…5`, incluindo `.dark`. Cinco colunas apenas em telas amplas; duas/uma no celular.
- “?” acessível por toque/teclado; minigráficos têm resumo textual. Erro não vira zero; vazio explica o recorte; carregamento preserva a geometria. Formatação `pt-BR`, R$, %, p.p. e datas BRT.

## 6. Implementação e validação

1. Extrair seleção/agregação pura sem mudar fórmulas; compartilhar churn e passar a base atual ao `BusinessDashboard`.
2. Montar o piloto na ordem acima, sem aplicar o padrão às outras abas.
3. Testes Bun: datas BRT/bissextas, corte em hoje, valores iguais às fórmulas atuais, p.p. versus %, churn invertido, zero/ausência de base, posição atual sem Δ, alertas e chaves de cache.
4. Playwright com leituras simuladas e escritas/IA/provedores bloqueados: datas das chamadas, valores/variações, avisos, tooltips, recolhíveis, loading/vazio/erro/retry, URL/recarga e ausência de chamadas duplicadas no cache.
5. Revisar 320/393/1280 px, claro/`.dark`, overflow e barra fixa. Rodar testes admin e fase 7; conferir build/logs.
6. Documentar em `docs/admin/fase-8-visual.md` e no roadmap. Entregar só na prévia para aprovação; não publicar nem expandir.

### Arquivos previstos

- `src/components/admin/BusinessDashboard.tsx`, `SessionIndicators.tsx`, `MonthlyChurnChart.tsx`.
- `src/pages/AdminEngagement.tsx`: base atual e período fixo apenas na Visão geral.
- Novos `src/components/admin/dashboard/`, helpers/hook em `src/lib/`; token de fonte em `tailwind.config.ts`.
- `tests/admin-comparison.test.ts`, teste Playwright/fixtures da fase 8 e ajuste estritamente necessário do teste visual atual.
- `docs/admin/fase-8-visual.md`, `roadmap.md` e, se necessário, a regra existente em `src/components/admin/AGENTS.md`.

**Nenhuma função, migração ou URL muda.**
