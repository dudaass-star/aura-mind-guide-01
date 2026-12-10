# Fase 8 — etapa 2: cinco abas de Indicadores

## Escopo e regras verificadas

Só frontend; mesmos números, fórmulas, denominadores, fontes, filtros e ações. Sem backend/banco/RPC nova/função/cron/agentes/prompts/templates/configurações/publicação. Figtree só no admin; tokens aprovados, claro/escuro; Visão geral sem refatoração.

`AdminEngagement` carrega uma chamada atual; trocar abas não a repete. Preservar Atualizar. Fotos prontas terminam hoje: **zero chamada anterior de `admin-engagement-metrics`**, inclusive nos detalhes; ela poderia recalcular tudo e consultar provedores. Matcher exige datas exatas (deslocamentos 0/7/14/29/90); alguns filtros atuais já podem recalcular, sem correção nesta etapa. Consulta real: histórico diário tem só 10/12/2026, uma versão; sem fechamento anterior/backfill.

Reutilizar comparação aprovada: realizados até hoje BRT, anterior contíguo de igual tamanho; seta/texto/cor, igualdade neutra, contagem/dinheiro com diferença absoluta/percentual, taxas em p.p., base zero sem percentual inventado. Erro não vira zero.

Estoques: fechamento **exato de `previous.to`**, mesma versão, parcial identificado. Sem base: “posição atual · histórico desde DD/MM”; falha do histórico mantém atuais. Minilinha da mesma medida/universo, ≥2 pontos, lacunas/versões não conectadas. “?” usa definições existentes; janelas/coortes explícitas. Distribuição não é tendência.

## 1. Receita e base

**Pergunta:** Quanto da base está adimplente, e quanto ainda é potencial ou risco?

`R = metrics.revenueReconciliation`.

| Cartão: valor | “?” existente | Comparação/minilinha |
|---|---|---|
| Recorrência: `R.recurring.brl`, R$ | Mensalizado, pago e com cobertura; não caixa do período | Histórico `recurring_brl`; ↑ favorável |
| Pagantes: `R.recurring.customers` | Pessoas com mensalidade cheia paga e cobertura | Histórico `paying_subscribers`; ↑ favorável |
| Contratos adimplentes: `R.recurring.contracts` | Contratos, não pessoas únicas | Histórico `recurring_contracts`; ↑ favorável com ressalva |
| Potencial: `R.contracted.brl`, R$ | Vigentes mensalizados, inclui experimentação/risco; não garantia | Posição atual, sem variação/série |
| Risco: `R.risk.brl ?? metrics.mrrAtRiskBRL`, R$ | No potencial, não na recorrência adimplente | Posição atual, sem variação/série; redução desejável |

**Custo:** uma leitura admin de histórico (três campos, primeira data/intervalo), cache 5 min, sem provedores. Três primeiros: delta/minilinha com cobertura; hoje sem variação.

**Principal:** recorrência nos fechamentos anteriores a hoje; atual parcial separado. Sem dois pontos compatíveis, histórico insuficiente.

```text
Pergunta/período → avisos → 5 cartões
Recorrência: fechamentos diários
Composição por provedor | classificação da base
Detalhes: ARR/ARPU, conciliação e critérios
```

**Mapa:** avisos/sem conciliação/parcial → faixa; potencial/recorrência/experimentação/risco → topo/composição; contratos/clientes/valores por provedor e `activeProfiles`/cinco estados → composição/detalhes; mensalização/a conferir/sem perfil/última conferência → critérios; ARR/ARPU → detalhes, mesmos fallbacks.

## 2. Uso e custos

**Pergunta:** Como as pessoas usam a experiência, com qual qualidade e custo?

| Cartão: valor | “?” existente | Variação/série |
|---|---|---|
| Pessoas: `activeUsers` | Conversaram no período; contexto `activeUsersBase` | Não; sem série |
| Mensagens: `userMessagesInPeriod` | Usuário; total usuário + Aura como contexto | Não; sem série; volume não prova melhora |
| Mediana no App: `conversationResponseP50Seconds`, s | Mediana; p95/base nos detalhes | Não; sem série; menor latência desejável |
| IA: `totalCostBRL`, com USD | Consumo precificado, câmbio configurado | Não; sem série; menor custo não prova qualidade |
| Correções/usuário: `correctionsPerUserInPeriod` | Correções/usuários do período | Sem delta; minilinha `correctionsWeekly.per_user`, **8 semanas fixas** |

**Custo:** zero adicional; delta exigiria recálculo completo. Histórico não cobre Uso; não inferir custo diário.

**Principal:** correções/usuário, única série temporal retornada: qualidade, não uso geral; 8 semanas fixas, total/usuários/lacunas. Redução desejável, sem causalidade.

```text
Pergunta/período → avisos → 5 cartões
Correções/usuário: 8 semanas fixas
Conversa/fechamento | distribuição de custo
Detalhes: uso/jornadas, custos e critérios
```

**Mapa:** pessoas/mensagens → topo; tempo médio/mensagens por sessão/média diária/ativos atuais → detalhes; Jornadas (5 contadores), ativação/silenciosos da base atual → detalhes; Conversa (p95/faixas/falhas/turnos/correções por 100) e fechamento dialogado/unilateral/no-show → secundários; correções/tipos/pico → principal/detalhes. IA: total → topo; 4 grupos → distribuição; 6 cartões/tabelas de função/tipo/modelo/consumo/preço/fontes/rodapé → detalhes; limite/sem preço/cobertura → faixa.

## 3. Conversão e recuperação

**Pergunta:** Onde a contratação perde pessoas e quais contatos resultam em pagamento comprovado?

| Cartão: valor | “?” existente | Variação/série |
|---|---|---|
| Finalização de checkout | Mesmos totais cartão + PIX e taxa do funil de `metrics` | Não; exigiria recálculo; sem série |
| Cobrança: `dunning.rate` | Pagamento após contato; taxa com 30 dias completos | Sim em p.p.; ↑ favorável; sem série |
| Retenção: `cancel_flow.rate` | Pagamento comprovado ≠ aceitar oferta | Sim em p.p.; ↑ favorável; sem série |
| Reativação: `winback.rate` | Primeiro contato/pagamento até 30 dias | Sim em p.p.; ↑ favorável; sem série |
| Aberturas /v2: `LandingEngagementPanel.views` | Sessões anônimas distintas em `landing_view` | Sem delta; minilinha acumulada |

**Custo:** compartilhar RPC atual `admin_billing_retention_conversion`; +1 anterior local para as 3 linhas, sem provedores, cache 5 min. Manter maduros/denominadores/observação até hoje/cobertura parcial: não é foto conhecida naquela época. Sem maduros/erro, sem delta. Não duplicar Meta/recuperação/eventos.

**Principal:** acumulado /v2 pelos `created_at` já lidos, único conjunto de `anon_session_id`; último ponto = `views`. Não somar únicos diários/chamar de conversão. Limite 30.000 preservado e sinalizado.

```text
Pergunta/período → avisos → 5 cartões
Aberturas únicas acumuladas /v2
Funil simples | profundidade da landing
Detalhes: conversões, Meta, recuperação histórica
Disparos de cobrança: contêiner aberto
```

**Mapa:** RPC → topo/tabela/definições/cobertura; erro recuperação → faixa; Match Meta → detalhes; `CheckoutFunnelPanel` intacto (tabela/planos/CAPI 7 dias/Consultar Meta); landing → principal/profundidade, cliques/sem rolar/origens em detalhes; WhatsApp/abandonados → recuperação histórica, mesma lista/atribuição/links/Mostrar mais; funil simples/totais históricos → secundário; `PaymentDunningPanel` intacto/aberto. Fila permanece em Mensagens/atalho.

## 4. PIX e disputas

**Pergunta:** Os débitos previstos são pagos e quais situações exigem conferência?

Quatro cartões da linha de hoje em `PixAutomaticoDiaPanel.days`: Venceram (`venceram`), Pagos (`pagos`), Aguardando (`aguardando`), Sem cobrança (`semTentativa`). “?”: entrada paga/data prevista/tentativa sem resposta/ausência de tentativa registrada. Não é toda a base PIX.

**Delta:** nenhum; ciclos atuais sem fechamentos. Pagos favorável, sem cobrança desfavorável, aguardando neutro. Minilinhas das mesmas colunas: 14 dias fixos/situação atual, não caixa fechado (até 15 datas inclusivas). Histórico global não compara PIX.

**Custo:** zero; callback opcional compartilha dados/loading, sem repetir classificação/mudar Atualizar. Disputas: até 50 recentes/denominador histórico, sem nova taxa/delta.

```text
Pergunta → avisos → 4 cartões de hoje
Venceram/pagos/aguardando: janela fixa Woovi
Situações por dia | funil Asaas no período
Detalhes: tabelas diárias/pessoas de hoje
Disputas MED: contêiner aberto, painel intacto
```

**Mapa:** diário → topo/principal, 2 tabelas/valor pago/negados/definições/Atualizar em detalhes; Disputas → só contêiner, números/listas/erros/Rodar defesa intactos; Asaas → secundário com etapas/taxa/ativas/aguardando; débito não disparado → faixa/detalhes, mesmo limite. Não unificar provedores/períodos.

## 5. Cancelamentos e retenção

**Pergunta:** Quantas ofertas são aceitas, quantos cancelamentos seguem e o que explica as saídas?

| Cartão: valor | “?” existente | Variação/série |
|---|---|---|
| Retidos: `retentionStats.accepted` | Eventos de aceite ≠ pessoas/pagamentos | Sim; ↑ favorável; eventos/dia |
| Save Rate | Aceitos ÷ (aceitos + cancelados), mesmo arredondamento/fallback | Sim em p.p.; ↑ favorável; sem taxa diária nova |
| Cancelaram: `retentionStats.canceled` | `applied`, tier `cancel` | Sim; ↓ favorável; eventos/dia |
| Pausados: `metrics.pausedInPeriod` | Ações de pausa no período | Não; exigiria recálculo; sem série/sentido bom presumido |

**Custo:** +1 leitura anterior paginada de `retention_events`; mesmos campos/filtros, demos atuais reutilizados. Custo por página, sem provedores, cache 5 min. Sem deduplicação/origem nova; erro mantém atuais.

**Principal:** eventos atuais por dia BRT, somas iguais aos cartões; zeros só após leitura completa. Secundários: tiers/gateways e histograma D8–D30 (60 dias fixos/eixo de idade, não calendário).

```text
Pergunta/período → avisos → 4 cartões
Aceites/cancelamentos: eventos/dia
Tier/gateway | histograma D8–D30 (60 dias fixos)
Detalhes: diagnóstico completo, motivos/critérios
```

**Mapa:** Pausados/aceites/Save Rate/cancelados → topo; tiers/gateways → secundário; diagnóstico → histograma/detalhes (veredicto/texto/3 segmentos/8 exposições/4 volumes/razões/base bruta/exclusões/Atualizar); motivos/percentuais → detalhes; cobertura/exclusões → faixa. Sem outro churn/aceite como pagamento.

## Técnica, ordem e validação após aprovação

Módulos de apresentação admin; adaptadores sem recálculo. Novas leituras React Query: chaves com datas/versão/atualização; sem reescrever fetching global.

Ajustes comuns: `AdminAlertStrip` ganha grupos opcionais título/texto/conteúdo; `AdminSparkline`, pontos datados opcionais/lacunas. Defaults iguais. Outros componentes inalterados; novas abas usam `AdminPeriodBar` via props, Visão geral mantém chamada/`BusinessDashboard`/histórico.

Disputas/PaymentDunning/fila/controles de envio ou mutação intactos, só contêineres operacionais abertos. Avisos internos ficam inline; faixa reúne os disponíveis ao contêiner, sem consultar/editar painel para extraí-los. Preservar condições/loading/vazio/erro/URL/conteúdo; montar/expandir nunca dispara ação.

**3 lotes:** Receita + Uso; Conversão + Cancelamentos; PIX. Testar antes do próximo reduz regressões/isola ações; não são três publicações.

Testes simulados ampliam os existentes: valores/denominadores/fallbacks/BRT/parciais/deltas/p.p./base zero; histórico vazio/primeiro dia/exato/versão/parcial/erro/lacunas/3 campos; maduros/aceite ≠ pagamento; eventos repetidos/demos/somas; acumulado com sessões repetidas. Requests sem anterior de métricas/duplicação, RPC compartilhada/cache.

Navegador 1280/393/320 px, claro/escuro, teclado/“?”/avisos/recolhíveis, mapa completo e regressão Visão geral/menu. Fixtures de autenticação/leituras; bloquear escrita/mensagem/IA/provedores/defesa real; não disparar ações. Conferir build na implementação.

Entrega: cinco abas na prévia, documentação e testes; sem publicação/mudança do backend de produção.
