# Fase 8 — Piloto visual da Visão geral

## Objetivo e limites

Responder: **“o negócio está melhor ou pior que no período anterior, e onde agir?”**. Alterar somente `/admin/engajamento` → **Visão geral**, seu período e componentes reutilizáveis. Demais abas intactas; expansão só após aprovação na prévia.

Somente frontend, mesmas funções/RPCs, cálculos e denominadores. Sem métrica/meta nova, backend, banco, cron, rota, agente, prompt, template ou mudança na fila/suporte. Nada removido. Sem publicação, escrita, envio ou IA.

## 1. Cinco números-chave

| Cartão | Valor e fonte existente | Comparação/tendência | Definição no “?” |
|---|---|---|---|
| **Receita recebida em mensalidades** | Soma de `paidRows` por data de pagamento, `receivedCents ?? cents`, todos os meios e independente do filtro inferior. | Δ absoluta e % contra o período realizado anterior; minilinha diária. | Ciclos mensais integrais; entradas no dia do pagamento; semana paga fora. |
| **Assinantes pagantes ativos** | `revenueReconciliation.recurring.customers`, pessoas com mensalidade cheia paga e cobertura vigente; não usar o legado `activeSubscribers`. | Hoje **sem Δ nem tendência: “posição atual · sem histórico v10 preservado”**, pela auditoria abaixo. Marcar “base parcial” se aplicável. | Estoque atual, não entradas do período nem potencial contratado. |
| **Cancelamento recorrente** | `recRate` do último mês fechado de `admin-monthly-churn`, com mês e perdas/base. | Δ em **pontos percentuais** contra o mês fechado anterior; minilinha mensal. Alta = ruim. | Perdidos ÷ (assinantes no dia 1º + novos mensais); semana paga fora; troca de plano não é perda. |
| **Conversão da primeira mensalidade** | `converted ÷ conversionRows.length`, todos os meios, coorte do Panorama; sem denominador = “—”, não 0%. | Δ em **pontos percentuais** contra a coorte anterior; minilinha de previstas × pagas, não taxa diária inventada. | Pagas do previsto pelo vencimento original; tardio permanece; semanas não vencidas ficam fora. |
| **Sessões guiadas concluídas** | Total de `completed` pela data agendada, sem demo, igual à soma da estrela-guia. | Δ absoluta e % contra o período anterior; minilinha semanal. | Estrela-guia; semanas BRT de segunda a domingo; atual/parcial identificada. |

O cartão de sessões compara totais em períodos iguais; a leitura **por semana** fica no primeiro gráfico secundário, sem inventar média. Churn permanece mensal, com mês explícito, sem rateio para 7/30/90 dias. Não usar `metrics.churnRate`, cuja coorte é exclusiva do cartão.

## 2. Comparação e carregamento

- Helper puro calcula o período anterior imediato em datas civis BRT. Para realizados, o fim corrente é limitado a hoje e o anterior tem o **mesmo número de dias realizados**; assim, “Mês atual” não compara alguns dias com um mês inteiro. Exibir as duas datas. Previsões mantêm o período original completo.
- `admin-business-dashboard` atual e anterior em paralelo, `queryKey` com datas/`refreshKey`, `staleTime` de 5 minutos. Valores atuais não esperam o anterior; só as variações carregam.
- **Uma única chamada extra fria**: o Panorama anterior. A base atual reutiliza `metrics`; um hook compartilha a query existente `['admin-monthly-churn', 6]` entre cartão e gráfico. Nenhuma segunda chamada a `admin-engagement-metrics` nem consulta a provedores.
- Cache evita chamadas ao voltar à aba/período. “Atualizar” revalida ambos. Falha do anterior preserva os atuais e oferece retry.
- Dinheiro/contagem: Δ absoluta e relativa; taxas: p.p. Base anterior zero = “sem base percentual”; ambos zero = neutro; denominador ausente = “sem base”, não zero. Período futuro = sem comparação realizada.
- Sempre seta + texto + cor: bom `primary`, ruim `destructive`, neutro `muted-foreground`; churn tem polaridade invertida.

### Auditoria das fotos de pagantes

- A tabela `admin_metrics_snapshots` existe desde **04/07/2026** e tem `window_key` como chave primária. O lote a cada 5 minutos faz **UPSERT por janela**, substituindo a foto anterior; não grava uma série temporal.
- Hoje há **5 linhas**, todas **v10**, todas com `revenueReconciliation.recurring.customers` e valor **168**: `today`, `7d`, `14d`, `30d`, `90d`. Foram computadas entre **02:30:23 e 02:31:18 UTC de 10/12/2026**, com `date_to=09/12/2026`. São cinco recortes atuais, não cinco datas: **cobertura histórica v10 = 0 dias**.
- A versão v10 entrou na fase 5, commit de **09/12/2026**. Não há fotos anteriores preservadas para comparar; as cinco atuais guardam o campo com a definição exigida.
- O frontend admin já pode ler: existe `GRANT SELECT` para autenticado e política `has_role(auth.uid(), 'admin')`. Não precisa de backend, RLS ou RPC novo, mas isso não cria histórico.
- **Vale o segundo caso.** O cartão permanece “posição atual · sem histórico v10 preservado”. Não mostrar “comparação disponível a partir de” uma data fictícia: com a sobrescrita atual, nenhuma data futura resolve. O marco v10 conhecido é 10/12/2026, mas ele não está preservado como ponto histórico.

### Gráfico principal de receita

- Usar exatamente os `paidRows` e `receivedCents ?? cents` do primeiro cartão, todos os meios, por data de pagamento. A granularidade é só apresentação: **até 45 dias = diária; 46–180 = semanal BRT; acima de 180 = mensal BRT**. Agrupar os mesmos valores, sem fórmula nova; último grupo parcial identificado.
- A segunda linha usa o Panorama anterior já previsto, **sem chamada adicional**: atual em `chart-2`, anterior tracejada em `muted-foreground`. Alinhar pela posição relativa do período e mostrar as duas datas reais no tooltip. Falha/ausência do anterior remove só essa linha, nunca a atual.

## 3. Wireframe

```text
┌ Indicadores do negócio                    [Recuperação de checkout] ┐
│ [30 dias] [De] [Até] [Aplicar] [Atualizar]  10/11–09/12/2026 · BRT │ ← fixo só nesta aba
└ Comparação: 10/10–09/11/2026 · realizados até hoje                 ┘

[!] Conciliação incompleta · Conversão parcial · 3 avisos  [Ver detalhes]
    (faixa só quando existir aviso; detalhes abrem nela)

┌ Receita em mensalidades ? ┐ ┌ Pagantes ativos ? ┐ ┌ Cancelamento ? ┐
│ R$ 12.345,67              │ │ 168               │ │ 4,8% · nov/26  │
│ ↑ +8,2% · +R$ 935,00      │ │ posição atual     │ │ ↓ 0,7 p.p. · melhor │
│ ── diária                 │ │ sem histórico v10 │ │ ── mensal      │
└───────────────────────────┘ └───────────────────┘ └────────────────┘
┌ Conversão da 1ª mensalidade ? ┐ ┌ Sessões concluídas ? ┐
│ 66,7%                         │ │ 137                  │
│ ↑ +4,2 p.p. · melhor          │ │ ↑ +12 · +9,6%        │
│ ── previstas × pagas          │ │ ── semanal           │
└───────────────────────────────┘ └──────────────────────┘

GRÁFICO PRINCIPAL — Receita recebida ao longo do tempo ?
[atual diária/semanal/mensal + anterior tracejada; datas reais no tooltip]

ACOMPANHAMENTO DO NEGÓCIO
┌ Sessões guiadas concluídas por semana ? ┐
│ realizadas/faltas + comparecimento      │
│ [Ver tabela de semanas]                 │
└─────────────────────────────────────────┘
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
| Receita diária hoje embutida nas mensalidades | Gráfico principal próprio, com granularidade responsiva e linha anterior da mesma query. |
| Estrela-guia | Primeiro gráfico secundário, logo após receita; tabela recolhível. |
| Avisos de sessão | Resumo na faixa superior; grupos/motivos/recentes no recolhível final. |
| Previstas × recebidas | Secundário seguinte, com filtros e legenda atuais. |
| Comparativo do mês | Recolhível final, mesmo cálculo de ritmo no mesmo dia. |
| Pessoas + sessões diárias | Dois secundários lado a lado no desktop e empilhados no celular. |
| Churn + Semana paga/consolidado | Bloco seguinte; KPIs, filtros, gráfico, conversão e critérios preservados; tabela recolhível. |
| Fontes/critérios + consulta por dia | Recolhíveis finais, mantendo avisos, clientes e timestamps. |

## 5. Padrão visual reutilizável

- Criar `AdminMetricCard`, `AdminDelta`, `AdminSparkline`, `AdminSectionHeader`, `AdminChartCard`, `AdminDefinitionTooltip`, estados `loading/empty/error`, `AdminPeriodBar` e `AdminAlertStrip`.
- Reusar `Card`, `Collapsible`, `Tooltip`, `Skeleton`, `ChartContainer` e Recharts. Números `tabular-nums`; Figtree local com token escopado. Sem gradientes ou cores literais.
- Tokens `card/background`, `border`, `foreground/muted-foreground`, `chart-1…5`, incluindo `.dark`. Cinco colunas no desktop; duas/uma no celular.
- “?” acessível; tendências com texto. Erro não vira zero; vazio explica o recorte. Formatação `pt-BR`, R$, %, p.p. e BRT.

## 6. Implementação e validação

1. Extrair agregações sem mudar fórmulas; compartilhar churn e passar a base atual ao `BusinessDashboard`. Montar o piloto sem aplicar o padrão às outras abas.
2. Testes Bun: datas BRT/bissextas, granularidade da receita sem mudar somas, alinhamento anterior, p.p. versus %, churn invertido, zero/ausência de base, fotos v10 sem histórico, alertas e cache.
3. Playwright simulado, sem escrita/IA/provedores: linhas atual/anterior, valores, avisos, tooltips, recolhíveis, estados, URL/recarga e cache sem duplicidade.
4. Revisar 320/393/1280 px, claro/`.dark`, overflow e barra fixa. Rodar testes admin/fase 7 e conferir build/logs.
5. Documentar em `docs/admin/fase-8-visual.md` e no roadmap; entregar só na prévia, sem publicar ou expandir.

### Arquivos previstos

`BusinessDashboard.tsx`, `SessionIndicators.tsx`, `MonthlyChurnChart.tsx`, `AdminEngagement.tsx`; novos `src/components/admin/dashboard/` e helpers/hook em `src/lib/`; fonte em `tailwind.config.ts`; `tests/admin-comparison.test.ts`, teste Playwright/fixtures; documentação, roadmap e, se necessário, `src/components/admin/AGENTS.md`.

**Nenhuma função, migração ou URL muda.**
