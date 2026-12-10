# Fase 8 — Piloto visual da Visão geral

## Objetivo e limites

Responder: **“o negócio está melhor ou pior que no período anterior, e onde agir?”**. Alterar somente `/admin/engajamento` → **Visão geral**, seu período e componentes reutilizáveis. Demais abas intactas; expansão só após aprovação na prévia.

Somente frontend, mesmas funções/RPCs, cálculos e denominadores. Sem métrica/meta nova, backend, banco, cron, rota, agente, prompt, template ou mudança na fila/suporte. Nada removido. Sem publicação, escrita, envio ou IA.

## 1. Cinco números-chave

| Cartão | Valor/fonte existente | Comparação e tendência | “?” |
|---|---|---|---|
| **Receita recebida em mensalidades** | `paidRows` por data de pagamento, `receivedCents ?? cents`, todos os meios, independente do filtro inferior. | Δ absoluta/% contra o período realizado anterior; minilinha diária. | Ciclos mensais; semana paga fora. |
| **Assinantes pagantes ativos** | `revenueReconciliation.recurring.customers`; mensalidade cheia paga e cobertura vigente. Não usar `activeSubscribers`. | Hoje **“posição atual · sem histórico v10 preservado”**, sem Δ/tendência; marcar base parcial. | Estoque atual, não entradas nem potencial. |
| **Cancelamento recorrente** | `recRate` do último mês fechado de `admin-monthly-churn`, com mês e perdas/base. | Δ em **p.p.** contra o mês fechado anterior; minilinha mensal. Alta = ruim. | Perdidos ÷ (base dia 1º + novos mensais); troca de plano não é perda. |
| **Conversão da primeira mensalidade** | `converted ÷ conversionRows.length`, todos os meios; sem denominador = “—”, não 0%. | Δ em **p.p.** contra a coorte anterior; minilinha previstas × pagas, não taxa diária nova. | Vencimento original; tardio permanece; não vencidas fora. |
| **Sessões guiadas concluídas** | Total `completed` pela data agendada, sem demo, igual à estrela-guia. | Δ absoluta/% contra o período anterior; minilinha semanal. | Semanas BRT, segunda–domingo; parcial identificada. |

Sessões compara totais em períodos iguais; a leitura por semana será o primeiro secundário, sem média nova. Churn continua mensal, sem rateio; não usar `metrics.churnRate`, exclusivo do cartão.

## 2. Comparação, fotos e carregamento

- Helper puro calcula o período anterior em datas civis BRT. Para realizados, o fim atual é limitado a hoje e o anterior tem o **mesmo número de dias realizados**; exibir ambas as datas. Previsões mantêm o período original.
- `admin-business-dashboard` atual/anterior em paralelo, `queryKey` com datas/`refreshKey`, `staleTime` 5 min. Valores atuais não esperam o anterior. **Uma única chamada extra fria**: o Panorama anterior.
- Base atual reutiliza `metrics`; hook compartilha `['admin-monthly-churn', 6]`. Nenhuma segunda chamada a `admin-engagement-metrics` ou provedores. Cache evita repetição; “Atualizar” revalida ambos; erro anterior preserva o atual e oferece retry.
- Dinheiro/contagem: Δ absoluta/relativa; taxas: p.p. Base zero = “sem base percentual”; ambos zero = neutro; denominador ausente = “sem base”; futuro = sem comparação. Sempre seta + texto + cor (`primary`/`destructive`/muted), com polaridade invertida no churn.

### Auditoria das fotos de pagantes

- `admin_metrics_snapshots` existe desde **04/07/2026**, com `window_key` como chave primária. O lote de 5 minutos faz **UPSERT por janela**, substituindo a foto; não grava série temporal. A v10 entrou na fase 5, commit de **09/12/2026**.
- Hoje: **5 linhas, 5 v10, 5 com o campo exigido**, todas `recurring.customers=168`, nas janelas `today/7d/14d/30d/90d`; computadas entre **02:30:23 e 02:31:18 UTC de 10/12/2026**, `date_to=09/12/2026`. São recortes atuais, não datas históricas: **cobertura v10 = 0 dias**.
- O frontend admin já pode ler (`GRANT SELECT` autenticado + política `has_role(...,'admin')`), sem backend/RLS/RPC novo. Não há fotos anteriores preservadas.
- **Vale o segundo caso.** Exibir “posição atual · sem histórico v10 preservado”. Não prometer “comparação disponível a partir de” data fictícia: a sobrescrita atual não criará histórico. O marco v10 conhecido, 10/12/2026, não está preservado como ponto histórico.

### Gráfico principal de receita

- Mesmos `paidRows`/`receivedCents ?? cents` do primeiro cartão, todos os meios. Só muda a apresentação: **até 45 dias = diária; 46–180 = semanal BRT; >180 = mensal BRT**. Agrupar os mesmos valores; identificar grupo parcial.
- Linha anterior tracejada usa o Panorama anterior já previsto, **sem chamada adicional**. Alinhar pela posição relativa e mostrar as datas reais no tooltip. Falha do anterior remove só sua linha.

## 3. Wireframe

```text
┌ Indicadores do negócio                    [Recuperação de checkout] ┐
│ [30 dias] [De] [Até] [Aplicar] [Atualizar]  10/11–09/12/2026 · BRT │ ← fixo só nesta aba
└ Comparação: 10/10–09/11/2026 · realizados até hoje                 ┘
[!] Conciliação · Conversão parcial · 3 avisos             [Detalhes]

┌ Receita em mensalidades ? ┐ ┌ Pagantes ativos ? ┐ ┌ Cancelamento ? ┐
│ R$ 12.345,67              │ │ 168               │ │ 4,8% · nov/26  │
│ ↑ +8,2% · +R$ 935,00      │ │ posição atual     │ │ ↓ 0,7 p.p. · melhor │
│ ── diária                 │ │ sem histórico v10 │ │ ── mensal      │
└───────────────────────────┘ └───────────────────┘ └────────────────┘
┌ Conversão da 1ª mensalidade ? ┐ ┌ Sessões concluídas ? ┐
│ 66,7% · ↑ +4,2 p.p.           │ │ 137 · ↑ +12/+9,6%    │
│ ── previstas × pagas          │ │ ── semanal           │
└───────────────────────────────┘ └──────────────────────┘

GRÁFICO PRINCIPAL — Receita recebida ao longo do tempo ?
[atual diária/semanal/mensal + anterior tracejada; datas no tooltip]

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
[Comparativo mensal] [Fontes/critérios/provedores] [Consulta por dia]
[Avisos de sessão: grupos, motivos e 20 recentes]
```

## 4. Destino dos blocos atuais

| Atual | Depois |
|---|---|
| Cabeçalho/seletor BRT | Barra fixa somente na Visão geral; mesma URL; datas recolhíveis no celular. |
| Título “Panorama”/período | “Visão geral” + período/comparação, sem título duplicado. |
| Receita diária | Gráfico principal com granularidade responsiva e anterior da mesma query. |
| Estrela-guia | Primeiro secundário, logo após receita; tabela recolhível. |
| Cinco totais + previstas × recebidas | Secundário seguinte; filtros, unidades e legenda preservados. |
| Avisos de sessão | Resumo superior; grupos/motivos/recentes no recolhível final. |
| Pessoas + sessões diárias | Dois secundários, lado a lado no desktop. |
| Churn + Semana paga/consolidado | Bloco seguinte; KPIs, coorte, filtros e critérios preservados; tabela recolhível. |
| Comparativo mensal, fontes e consulta por dia | Recolhíveis finais; cálculos, clientes e timestamps mantidos. |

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
