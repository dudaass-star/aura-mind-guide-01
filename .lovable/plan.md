# Fase 8 — etapa 2: cinco abas de Indicadores

## Escopo e auditoria

Só frontend: mesmos valores, fórmulas, denominadores, fontes, filtros e ações. Nada de backend, banco, RPC nova, função, cron, agente, prompt, template, configuração ou publicação. Figtree só no admin; tokens aprovados, claro/escuro. Visão geral sem refatoração.

Auditoria de `AdminEngagement`, componentes filhos, funções de métricas, RPC de conversão, componentes aprovados e histórico real:
- Há uma chamada atual de `admin-engagement-metrics`; trocar abas não a repete. Preservar esse caminho e Atualizar.
- As cinco fotos prontas terminam hoje: nenhuma cobre o anterior. **Zero chamada adicional à função**, inclusive nos detalhes. Datas anteriores poderiam recalcular tudo e consultar Stripe/Woovi.
- O matcher exige datas exatas, não nomes dos seletores: deslocamentos today/7d/14d/30d/90d = 0/7/14/29/90 dias. Alguns filtros atuais já podem recalcular; corrigir isso não pertence à etapa.
- Leitura real: `admin_metrics_daily` tem uma linha, 10/12/2026, uma versão. Hoje não há fechamento anterior nem tendência financeira com dois pontos. Sem preenchimento retroativo.

## Regras comuns

Pergunta → avisos compactos → cartões → tendência → secundários → detalhes. “?” usa definições/subtítulos existentes. Distribuição não será chamada de tendência.

`adminComparisonRanges`/`compareAdminValues`: realizados até hoje BRT, anterior contíguo de igual tamanho; seta/texto/cor; igualdade neutra; contagem/dinheiro com diferença absoluta e percentual; taxas em p.p.; base zero sem percentual inventado. Sem anterior, sem seta favorável/desfavorável. Erro não vira zero.

Estoques: posição atual contra fechamento **exato de `previous.to`**, mesma versão, base parcial identificada. Sem base: “posição atual · histórico desde DD/MM”; falha do histórico mantém atuais. Minilinha da mesma medida/universo, ≥2 pontos, sem ligar lacunas/misturar versões. Janelas fixas e coortes explicitadas.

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

**Custo:** uma leitura admin pequena de histórico para três campos, primeira data e intervalo; cache de cinco minutos, zero provedores. Os três primeiros ganham delta/minilinha quando houver cobertura; **hoje, nenhum terá variação**.

**Principal:** fechamentos diários da recorrência anteriores a hoje; atual parcial separado. Sem dois pontos compatíveis: histórico insuficiente, não linha fictícia.

```text
Pergunta/período → avisos → 5 cartões
Recorrência: fechamentos diários
Composição por provedor | classificação da base
Detalhes: ARR/ARPU, conciliação e critérios
```

**Mapa dos blocos:** avisos/falta de conciliação/total parcial → faixa; grande potencial → topo/composição; recorrência/experimentação/risco → topo/secundário; contratos/clientes/valores por provedor → composição; `activeProfiles` e cinco estados → composição/detalhes; mensalização, a conferir, sem perfil e última conferência → critérios/detalhes, ressalvas na faixa; ARR/ARPU → recolhível, mesmos fallbacks.

## 2. Uso e custos

**Pergunta:** Como as pessoas usam a experiência, com qual qualidade e custo?

| Cartão: valor | “?” existente | Variação/série |
|---|---|---|
| Pessoas: `activeUsers` | Conversaram no período; contexto `activeUsersBase` | Não; sem série |
| Mensagens: `userMessagesInPeriod` | Usuário; total usuário + Aura como contexto | Não; sem série; volume não prova melhora |
| Mediana no App: `conversationResponseP50Seconds`, s | Mediana; p95/base nos detalhes | Não; sem série; menor latência desejável |
| IA: `totalCostBRL`, com USD | Consumo precificado, câmbio configurado | Não; sem série; menor custo não prova qualidade |
| Correções/usuário: `correctionsPerUserInPeriod` | Correções/usuários do período | Sem delta; minilinha `correctionsWeekly.per_user`, **8 semanas fixas** |

**Custo adicional:** zero. Comparar exigiria recálculo completo; histórico diário não cobre estes números. Não inferir série diária de custo.

**Principal:** correções/usuário em oito semanas fixas, única série temporal retornada; tendência de qualidade, não uso geral. Menos correções é desejável sem causalidade; preservar total/usuários e lacunas.

```text
Pergunta/período → avisos → 5 cartões
Correções/usuário: 8 semanas fixas
Conversa/fechamento | distribuição de custo
Detalhes: uso/jornadas, custos e critérios
```

**Mapa:** seis cartões de engajamento → dois no topo/quatro em detalhes (tempo médio, mensagens/sessão, média diária, ativos atuais que conversaram); Jornadas → detalhes com cinco contadores; Conversa → mediana no topo, p95/faixas/falhas/turnos/correções por 100 no secundário; ativação/silenciosos → detalhes, mesma coorte da base atual; correções/tipos/pico → topo/principal/detalhes; fechamento dialogado/unilateral/no-show → secundário. `AdminAiCosts`: total no topo/quatro grupos em distribuição; seis cartões completos, tabelas função/tipo/modelo/consumo/preço/fontes e rodapé → detalhes; limite/sem preço/cobertura → faixa. Sem metas novas.

## 3. Conversão e recuperação

**Pergunta:** Onde a contratação perde pessoas e quais contatos resultam em pagamento comprovado?

| Cartão: valor | “?” existente | Variação/série |
|---|---|---|
| Finalização de checkout | Mesmos totais cartão + PIX e taxa do funil de `metrics` | Não; exigiria recálculo; sem série |
| Cobrança: `dunning.rate` | Pagamento após contato; taxa com 30 dias completos | Sim em p.p.; ↑ favorável; sem série |
| Retenção: `cancel_flow.rate` | Pagamento comprovado ≠ aceitar oferta | Sim em p.p.; ↑ favorável; sem série |
| Reativação: `winback.rate` | Primeiro contato/pagamento até 30 dias | Sim em p.p.; ↑ favorável; sem série |
| Aberturas /v2: `LandingEngagementPanel.views` | Sessões anônimas distintas em `landing_view` | Sem delta; minilinha acumulada |

**Custo:** compartilhar RPC atual `admin_billing_retention_conversion` entre tabela/cartões; **uma RPC anterior**, local, sem provedores, retorna três linhas. Cache de cinco minutos. Manter maduros/denominadores, observação até hoje e cobertura parcial: não é a foto conhecida naquela época. Sem maduros/erro, delta indisponível. Não repetir Meta/recuperação/eventos para outros deltas.

**Principal:** aberturas únicas acumuladas de /v2 pelos `created_at` já lidos, um único conjunto de `anon_session_id`; último ponto = `views`. Não somar únicos diários/chamar de conversão. Preservar limite 30.000, sinalizando cobertura limitada quando atingido.

```text
Pergunta/período → avisos → 5 cartões
Aberturas únicas acumuladas /v2
Funil simples | profundidade da landing
Detalhes: conversões, Meta, recuperação histórica
Disparos de cobrança: contêiner aberto
```

**Mapa:** `BillingRetentionConversion` → topo/tabela/definições/cobertura em detalhes; erro recuperação → faixa; Match Meta Purchase → detalhes, mesmos percentuais; `CheckoutFunnelPanel` → intacto (tabela, planos, CAPI 7 dias, Consultar Meta); landing → principal/profundidade + cliques/sem rolar/origens em detalhes; WhatsApp → recuperação histórica; funil simples → secundário, totais históricos mantidos; abandonados → bloco inteiro, lista limitada/atribuição/links/Mostrar mais; `PaymentDunningPanel` → contêiner aberto, intacto. Fila permanece em Mensagens e no atalho, sem cópia.

## 4. PIX e disputas

**Pergunta:** Os débitos previstos são pagos e quais situações exigem conferência?

Quatro cartões da linha de hoje em `PixAutomaticoDiaPanel.days`: **Venceram** (`venceram`), **Pagos** (`pagos`), **Aguardando veredito** (`aguardando`), **Sem cobrança** (`semTentativa`). “?” preserva critérios: entrada paga, data prevista do ciclo, tentativa pedida sem resposta, ausência de tentativa registrada. Não é a base inteira PIX.

**Variação:** nenhuma; situação atual de ciclos, sem fechamento preservado. Pagos favorável, sem cobrança desfavorável, aguardando neutro. Minilinhas das mesmas colunas nos dias disponíveis: **janela fixa 14 dias, situação observada agora**; não caixa fechado. Limites inclusivos podem abranger 15 datas. Histórico global não compara PIX.

**Custo:** zero leitura nova. Callback opcional compartilha dados/carregamento existentes sem repetir classificação/mudar Atualizar; erro/ausência não vira confirmação. Disputas: até 50 recentes e denominador histórico; nenhuma nova taxa/comparação.

```text
Pergunta → avisos → 4 cartões de hoje
Venceram/pagos/aguardando: janela fixa Woovi
Situações por dia | funil Asaas no período
Detalhes: tabelas diárias/pessoas de hoje
Disputas MED: contêiner aberto, painel intacto
```

**Mapa:** painel diário → topo/principal + duas tabelas em detalhes, preservando valor pago/negados/definições/atualização; Disputas → só contêiner, mesmos números/listas/erros/Rodar defesa; Asaas → secundário, todas as etapas/taxa/ativas/aguardando; débito não disparado → faixa/detalhes, mesmo limite. Sem unificar Woovi/Asaas/períodos.

## 5. Cancelamentos e retenção

**Pergunta:** Quantas ofertas são aceitas, quantos cancelamentos seguem e o que explica as saídas?

| Cartão: valor | “?” existente | Variação/série |
|---|---|---|
| Retidos: `retentionStats.accepted` | Eventos de aceite ≠ pessoas/pagamentos | Sim; ↑ favorável; eventos/dia |
| Save Rate | Aceitos ÷ (aceitos + cancelados), mesmo arredondamento/fallback | Sim em p.p.; ↑ favorável; sem taxa diária nova |
| Cancelaram: `retentionStats.canceled` | `applied`, tier `cancel` | Sim; ↓ favorável; eventos/dia |
| Pausados: `metrics.pausedInPeriod` | Ações de pausa no período | Não; exigiria recálculo; sem série/sentido bom presumido |

**Custo:** uma leitura anterior paginada de `retention_events`, mesmos campos/filtros/exclusão de demos; reutilizar lista de demos atual. Proporcional às páginas, zero provedores; cache cinco minutos. Sem deduplicação/filtro de origem novo. Erro anterior mantém atuais.

**Principal:** eventos atuais de aceite/cancelamento por dia BRT; somas iguais aos cartões, zeros só após leitura completa bem-sucedida. Secundários: tiers/gateways e histograma D8–D30, **60 dias fixos/eixo de idade**, não calendário.

```text
Pergunta/período → avisos → 4 cartões
Aceites/cancelamentos: eventos/dia
Tier/gateway | histograma D8–D30 (60 dias fixos)
Detalhes: diagnóstico completo, motivos/critérios
```

**Mapa:** Pausados/aceites/Save Rate/cancelados → topo; tiers/gateways → secundário, mesmas categorias; diagnóstico → histograma/detalhes integrais (veredicto/texto, três segmentos, oito exposições, quatro volumes, razões, base bruta/exclusões), Atualizar mantido; motivos no App → detalhes, mesmos percentuais; cobertura/exclusões → faixa/explicação. Sem outro churn/confundir aceite e conversão paga.

## Técnica, ordem e validação após aprovação

Extrair só apresentação das cinco abas em módulos admin; adaptadores puros, sem recálculo. Novas leituras via React Query, chave com datas/versão/atualização. Não refazer fetching global.

**Mudanças comuns:** `AdminAlertStrip`: grupos opcionais título/texto/conteúdo; `AdminSparkline`: pontos datados opcionais para lacunas. Sem opções, APIs/visual atuais iguais. Demais componentes sem alteração; novas abas usam `AdminPeriodBar` via props, chamada da Visão geral igual. `BusinessDashboard` e seu histórico intocados.

Disputas, PaymentDunning, fila e controles de envio/mutação intactos, só contêineres operacionais inicialmente abertos. Avisos internos ficam inline; faixa reúne os disponíveis ao contêiner, sem consultar/editar painel para extraí-los. Nenhuma ação ao montar/expandir. Preservar condições, loading/vazio/erro, URL e todos os conteúdos nos recolhíveis.

**Três lotes na mesma etapa:** Receita + Uso; Conversão + Cancelamentos; PIX. Testar cada lote antes do próximo reduz regressões e isola risco operacional; não são três publicações.

**Testes simulados:** valores antes/depois, denominadores/fallbacks, BRT/parciais, deltas/p.p./base zero; histórico vazio/primeiro dia/base exata/versão/parcial/erro/lacunas e três campos; maduros da RPC, aceite ≠ pagamento; eventos repetidos/demos/somas; acumulado com sessões repetidas. Requests: zero anterior de métricas, RPC compartilhada, cache sem duplicação.

Navegador 1280/393/320 px, claro/escuro, teclado/“?”/avisos/recolhíveis; mapa completo e regressão da Visão geral/menu. Fixtures de autenticação/leituras; bloquear escrita, mensagem, IA, provedor e defesa real. Não disparar ações. Ampliar testes existentes e conferir build na implementação.

Entrega: cinco abas na prévia, documentação e testes; sem publicar ou alterar o backend de produção.
