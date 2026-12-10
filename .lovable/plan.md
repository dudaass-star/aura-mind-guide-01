# Fase 8 — etapa 2: cinco abas de Indicadores

## Escopo e regras verificadas

Só frontend, mesmos números/fórmulas/denominadores/fontes/filtros/ações. Sem backend/banco/RPC nova/função/cron/agentes/prompts/templates/configurações/publicação. Figtree só admin; tokens/claro/escuro aprovados; Visão geral intacta.

Auditoria: trocar abas não repete a chamada atual; preservar Atualizar. Fotos prontas terminam hoje: **zero chamada anterior de `admin-engagement-metrics`**, que poderia recalcular/consultar provedores. Datas customizadas atuais ficam inalteradas. Histórico real: só 10/12/2026, uma versão; sem fechamento anterior/backfill.

Comparação aprovada: realizados até hoje BRT, anterior contíguo/igual tamanho; seta/texto/cor, igualdade neutra, diferença absoluta/percentual, taxas em p.p., base zero sem percentual inventado. Erro não vira zero. Estoques: fechamento **exato de `previous.to`**, mesma versão/parcial identificado; sem base: “posição atual · histórico desde DD/MM”. Minilinha mesma medida/universo, ≥2 pontos, sem conectar lacunas/versões. “?” reutiliza definições; janelas/coortes explícitas.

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

| Cartão: valor | “?” existente | Variação/série |
|---|---|---|
| Pessoas: `activeUsers` | Conversaram no período; contexto `activeUsersBase` | Não; sem série |
| Mensagens: `userMessagesInPeriod` | Usuário; total usuário + Aura como contexto | Não; sem série; volume não prova melhora |
| Mediana no App: `conversationResponseP50Seconds`, s | Mediana; p95/base nos detalhes | Não; sem série; menor latência desejável |
| IA: `totalCostBRL`, com USD | Consumo precificado, câmbio configurado | Não; sem série; custo não prova qualidade |
| Correções/usuário: `correctionsPerUserInPeriod` | Correções/usuários do período | Não; minilinha `correctionsWeekly.per_user` (**8 semanas fixas**) |

**Custo:** zero adicional; delta exigiria recálculo completo. Histórico não cobre Uso; não inferir custo diário.

**Principal:** correções/usuário (única série), qualidade e não uso geral; 8 semanas fixas/total/usuários/lacunas. Redução desejável, sem causalidade.

```text
Pergunta/avisos → 5 cartões → correções (8 semanas)
Conversa/fechamento | custos → uso/jornadas/critérios recolhíveis
```

**Mapa:** pessoas/mensagens → topo; tempo médio/mensagens por sessão/média diária/ativos atuais → detalhes; Jornadas (5 contadores), ativação/silenciosos da base atual → detalhes; Conversa (p95/faixas/falhas/turnos/correções por 100) e fechamento dialogado/unilateral/no-show → secundários; correções/tipos/pico → principal/detalhes. IA: total → topo; 4 grupos → distribuição; 6 cartões/tabelas de função/tipo/modelo/consumo/preço/fontes/rodapé → detalhes; limite/sem preço/cobertura → faixa.

## 3. Conversão e recuperação

**Pergunta:** Onde perdemos pessoas e quais contatos geram pagamento?

| Cartão: valor | “?” existente | Variação/série |
|---|---|---|
| Finalização de checkout | Mesmos totais cartão + PIX e taxa do funil de `metrics` | Não; exigiria recálculo; sem série |
| Cobrança: `dunning.rate` | Pagamento após contato; taxa com 30 dias completos | Sim em p.p.; ↑ favorável; sem série |
| Retenção: `cancel_flow.rate` | Pagamento comprovado ≠ aceitar oferta | Sim em p.p.; ↑ favorável; sem série |
| Reativação: `winback.rate` | Primeiro contato/pagamento até 30 dias | Sim em p.p.; ↑ favorável; sem série |
| Aberturas /v2: `LandingEngagementPanel.views` | Sessões anônimas distintas em `landing_view` | Sem delta; minilinha acumulada |

**Custo:** compartilhar RPC atual `admin_billing_retention_conversion`; +1 anterior local para as 3 linhas, sem provedores, cache 5 min. Manter maduros/denominadores/observação até hoje/cobertura parcial: não é foto conhecida naquela época. Sem maduros/erro, sem delta. Não duplicar Meta/recuperação/eventos.

**Principal:** acumulado /v2 pelos `created_at`, único conjunto `anon_session_id`, último ponto = `views`. Não somar únicos diários/chamar de conversão. Limite 30.000 sinalizado.

```text
Pergunta/avisos → 5 cartões → aberturas /v2 acumuladas
Funil | profundidade → conversões/Meta/recuperação recolhíveis
Disparos: contêiner aberto
```

**Mapa:** RPC → topo/tabela/definições/cobertura; erro recuperação → faixa; Match Meta → detalhes; `CheckoutFunnelPanel` intacto (tabela/planos/CAPI 7 dias/Consultar Meta); landing → principal/profundidade, cliques/sem rolar/origens em detalhes; WhatsApp/abandonados → recuperação histórica, mesma lista/atribuição/links/Mostrar mais; funil simples/totais históricos → secundário; `PaymentDunningPanel` intacto/aberto. Fila permanece em Mensagens/atalho.

## 4. PIX e disputas

**Pergunta:** Os débitos são pagos e onde conferir?

Quatro cartões da linha de hoje em `PixAutomaticoDiaPanel.days`: Venceram (`venceram`), Pagos (`pagos`), Aguardando (`aguardando`), Sem cobrança (`semTentativa`). “?”: entrada paga/data prevista/tentativa sem resposta/ausência de tentativa registrada. Não é toda a base PIX.

**Delta:** nenhum; ciclos atuais sem fechamentos. Pagos favorável, sem cobrança desfavorável, aguardando neutro. Minilinhas das mesmas colunas: 14 dias fixos/situação atual, não caixa fechado (até 15 datas inclusivas). Histórico global não compara PIX.

**Custo:** zero; callback opcional compartilha dados/loading, sem repetir classificação/mudar Atualizar. Disputas: até 50 recentes/denominador histórico, sem nova taxa/delta.

```text
Pergunta/avisos → 4 cartões → tendência Woovi fixa
Situações | Asaas → tabelas/pessoas recolhíveis
Disputas: contêiner aberto
```

**Mapa:** diário → topo/principal, 2 tabelas/valor pago/negados/definições/Atualizar em detalhes; Disputas → só contêiner, números/listas/erros/Rodar defesa intactos; Asaas → secundário com etapas/taxa/ativas/aguardando; débito não disparado → faixa/detalhes, mesmo limite. Não unificar provedores/períodos.

## 5. Cancelamentos e retenção

**Pergunta:** Quantas ofertas são aceitas ou viram cancelamento, e por quê?

| Cartão: valor | “?” existente | Variação/série |
|---|---|---|
| Retidos: `retentionStats.accepted` | Eventos de aceite ≠ pessoas/pagamentos | Sim; ↑ favorável; eventos/dia |
| Save Rate | Aceitos ÷ (aceitos + cancelados), mesmo arredondamento/fallback | Sim em p.p.; ↑ favorável; sem taxa diária nova |
| Cancelaram: `retentionStats.canceled` | `applied`, tier `cancel` | Sim; ↓ favorável; eventos/dia |
| Pausados: `metrics.pausedInPeriod` | Ações de pausa no período | Não; exigiria recálculo; sem série/sentido bom presumido |

**Custo:** +1 leitura anterior paginada `retention_events`, mesmos campos/filtros/demos reutilizados; por página, sem provedores, cache 5 min. Sem deduplicação/origem nova; erro mantém atuais.

**Principal:** eventos atuais por dia BRT, somas iguais aos cartões; zeros só após leitura completa. Secundários: tiers/gateways e histograma D8–D30 (60 dias fixos/eixo de idade, não calendário).

```text
Pergunta/avisos → 4 cartões → aceites/cancelamentos diários
Tier/gateway | D8–D30 → diagnóstico/motivos recolhíveis
```

**Mapa:** Pausados/aceites/Save Rate/cancelados → topo; tiers/gateways → secundário; diagnóstico → histograma/detalhes (veredicto/texto/3 segmentos/8 exposições/4 volumes/razões/base bruta/exclusões/Atualizar); motivos/percentuais → detalhes; cobertura/exclusões → faixa. Sem outro churn/aceite como pagamento.

## Técnica, ordem e testes

Módulos de apresentação/adaptadores sem recálculo; leituras React Query com datas/versão/atualização, sem refazer fetching global. Comuns: `AdminAlertStrip` ganha grupos opcionais; `AdminSparkline`, pontos datados/lacunas. Defaults iguais. Outros componentes intactos; `AdminPeriodBar` via props nas novas abas; Visão geral/`BusinessDashboard`/histórico iguais.

Disputas/PaymentDunning/fila/controles de envio ou mutação intactos, só contêineres abertos. Avisos internos ficam inline; faixa reúne os disponíveis, sem editar/consultar painel para extraí-los. Preservar condições/loading/vazio/erro/URL/conteúdo; montagem não dispara ação.

**3 lotes:** Receita + Uso; Conversão + Cancelamentos; PIX. Testar antes do próximo isola regressões/risco operacional; sem publicações intermediárias.

Ampliar testes simulados: valores/denominadores/fallbacks/BRT/parciais/deltas/p.p./base zero; histórico vazio/primeiro dia/exato/versão/parcial/erro/lacunas/3 campos; maduros/aceite ≠ pagamento; eventos/demos/somas/acumulado/repetições; requests sem anterior de métricas/duplicação, RPC/cache compartilhados.

Navegador 1280/393/320 px, claro/escuro, teclado/“?”/avisos/recolhíveis, inventário/regressão Visão geral/menu. Fixtures de autenticação/leituras; bloquear escrita/mensagem/IA/provedores/defesa real, sem disparar ações. Conferir build na implementação. Entrega: prévia/documentação/testes; sem publicar/mudar produção.
