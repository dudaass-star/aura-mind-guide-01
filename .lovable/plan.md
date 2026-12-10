# Fase 8 — etapa 2: cinco abas de Indicadores

## Objetivo e limites

Aplicar o padrão aprovado de cartões, gráficos, avisos e detalhes às cinco abas, sem mudar valores, fórmulas, denominadores, fontes ou ações. Só frontend; nenhuma alteração ou implantação de banco, RPC, função ou cron. Nada de agentes, prompts, templates, configurações ou publicação.

A Visão geral permanece intacta. Não substituir seu conteúdo nem transportar seus gráficos para outras abas como novas fontes. Figtree apenas no painel admin, tokens existentes e funcionamento em claro/escuro, celular e teclado.

## Auditoria e regras comuns

- `AdminEngagement.tsx` carrega um único `admin-engagement-metrics` para as datas atuais; trocar a aba não dispara outra chamada. Preservar esse caminho e o botão Atualizar.
- As cinco fotos prontas terminam hoje. O código reconhece datas exatas, não o nome do seletor: os deslocamentos de `7d/14d/30d/90d` são 7/14/29/90 dias. Alguns filtros atuais já podem recalcular; esta etapa não corrige isso nem acrescenta recálculos.
- O período anterior não corresponde às fotos atuais. **Zero chamada adicional a `admin-engagement-metrics`**, inclusive ao abrir detalhes. Sem comparação por outra janela, por média ou por uma foto atual disfarçada de passado.
- Consulta real nesta auditoria: `admin_metrics_daily` tem uma linha, de 10/12/2026, e uma versão. Portanto, hoje não há fechamento anterior nem tendência financeira com dois pontos. A tela deve evoluir quando os dados existirem, sem preencher passado.
- Comparações usam `adminComparisonRanges`: realizados até hoje BRT e anterior imediatamente contíguo, de igual tamanho. Estoques comparam a posição atual ao fechamento exato de `previous.to`, não à média do período. Mesma versão; base parcial identificada.
- Reutilizar `compareAdminValues` e a formatação aprovada: seta + texto + cor; igualdade neutra; contagens/dinheiro com diferença absoluta e percentual; taxas em p.p.; base zero sem percentual inventado. Sem dados anteriores, sem seta de melhora/piora. Erro não vira zero.
- Cada cartão recebe “?” com a definição/subtítulo já existente, sem mudar conceitos. Aumentar volume de mensagens não será apresentado como garantia de melhora. Séries fixas, estoques atuais e coortes mantêm rótulos próprios.
- Minilinhas somente da mesma medida e universo do cartão, com pelo menos dois pontos. Não ligar dias ausentes, inventar zeros ou misturar versões. Gráficos de distribuição não serão chamados de tendência.

## 1. Receita e base

**Pergunta:** Quanto da base vigente está adimplente, e quanto ainda é potencial ou risco?

Cinco cartões; `R` = `metrics.revenueReconciliation`:

| Cartão / valor atual | Definição do “?” | Comparação e minilinha |
|---|---|---|
| Recorrência adimplente — `R.recurring.brl`, em R$ | Mensalidades pagas com cobertura vigente, mensalizadas; não caixa recebido no período | Histórico `recurring_brl`; maior é melhor; fechamentos diários |
| Assinantes pagantes — `R.recurring.customers` | Pessoas com mensalidade paga e cobertura vigente | Histórico `paying_subscribers`; maior é melhor; fechamentos |
| Contratos adimplentes — `R.recurring.contracts` | Contratos da mesma recorrência; não pessoas únicas | Histórico `recurring_contracts`; crescimento indicado com a ressalva de contratos, não clientes; fechamentos |
| Potencial mensal — `R.contracted.brl`, em R$ | Contratos vigentes mensalizados, incluindo experimentação e risco; não receita garantida | **Posição atual**, sem histórico compatível, sem variação/minilinha |
| Cobranças em risco — `R.risk.brl ?? metrics.mrrAtRiskBRL`, em R$ | Incluídas no potencial, não na recorrência adimplente | **Posição atual**, sem histórico; redução seria desejável, mas sem variação/minilinha |

**Custo:** uma leitura admin pequena de `admin_metrics_daily` para os três campos, primeira data e intervalo necessário; nenhuma conferência Stripe/Woovi. Cache React Query de cinco minutos e chave com datas/atualização. Sem fechamento exato: “posição atual · histórico desde DD/MM”; falha do histórico não apaga o valor atual.

**Principal:** evolução da recorrência adimplente pelos fechamentos diários anteriores a hoje; dia corrente separado como posição parcial. Sem dois fechamentos compatíveis, estado “Histórico desde DD/MM; tendência ainda indisponível”, não linha fictícia. Secundários: composição vigente por provedor e classificação da base, usando os mesmos valores existentes.

```text
Pergunta + período → avisos compactos → 5 cartões
Recorrência adimplente: fechamentos diários
Composição por provedor | adimplência / experimentação / risco
Detalhes: ARR e ARPU; conciliação, base e critérios
```

**Destino de todos os blocos atuais:** avisos `metricWarnings`, falta de conciliação e total parcial → faixa; cartão grande de potencial → cartões + composição; recorrência/experimentação/risco → cartões + secundário; contratos e clientes por provedor → composição; explicação de mensalização/valores por provedor → critérios; `activeProfiles` e cinco estados → composição + detalhes; contratos a conferir, sem perfil e última conferência → detalhes, com ressalvas resumidas na faixa; ARR e ARPU → bloco recolhível, com seus valores e fallbacks atuais.

## 2. Uso e custos

**Pergunta:** Como as pessoas estão usando a experiência, com qual qualidade e custo?

| Cartão / valor | Definição existente | Comparação / série |
|---|---|---|
| Pessoas que conversaram — `activeUsers` | Pessoas com conversa no período; manter contexto de `activeUsersBase` | Sem variação: exigiria recálculo completo; sem série |
| Mensagens do usuário — `userMessagesInPeriod` | Mensagens do usuário; total usuário + Aura como contexto | Sem variação/série; volume não equivale a qualidade |
| Mediana da resposta no App — `conversationResponseP50Seconds`, em s | Mediana; p95 e base de turnos concluídos nos detalhes | Sem variação/série; menor latência é desejável |
| Custo total de IA — `totalCostBRL`, com USD | Consumo registrado e precificado no período, com câmbio configurado | Sem variação/série; menor custo não prova melhora de serviço |
| Correções por usuário — `correctionsPerUserInPeriod` | Correções e usuários do período | Sem delta; minilinha `correctionsWeekly.per_user`, **oito semanas fixas** |

**Custo adicional:** zero leitura de métricas ou consumo. `admin_metrics_daily` não cobre estes números. Não recalcular custos no navegador nem inferir uma série diária a partir do total.

**Principal:** “Correções por usuário · últimas 8 semanas”, única série temporal já retornada nesta aba. É tendência de qualidade, não de uso geral; manter `total/users`, janela fixa e semanas ausentes. Menos correções é desejável, sem atribuir causalidade. Secundários: qualidade/fechamento da conversa e distribuição do custo pelos quatro grupos existentes.

```text
Pergunta + período → avisos → 5 cartões
Correções por usuário: últimas 8 semanas fixas
Qualidade da conversa e fechamento | custos por grupo
Detalhes de uso e jornadas | custos, preços e critérios
```

**Destino dos blocos:** seis cartões de engajamento → dois no topo, demais em detalhes (tempo médio, mensagens/sessão, média diária e ativos atuais que conversaram); Jornadas → detalhes com todos os cinco contadores; Conversa no App → mediana no topo, p95/faixas/falhas/turnos/correções por 100 no secundário; ativação em três dias e silenciosos → detalhes, mantendo “coorte histórica da base atual”; correções/tipos/pico → topo + principal + detalhes; fechamento dialogado/unilateral/no-show → secundário. `AdminAiCosts`: custo no topo; quatro grupos → distribuição; seis cartões completos, tabelas por função/tipo/modelo, consumo, preços/fontes e rodapé → detalhes. Alertas de limite, uso sem preço e cobertura parcial → faixa com conteúdo integral acessível. Não criar metas nem novos limites.

## 3. Conversão e recuperação

**Pergunta:** Onde a contratação perde pessoas e quais contatos resultam em pagamento comprovado?

| Cartão / valor | Definição existente | Variação / minilinha |
|---|---|---|
| Finalização de checkout | Mesmos totais cartão + PIX e mesma taxa do `Funil de Checkout` atual | Sem variação/série: campos de `metrics`, sem nova chamada |
| Conversão de cobrança — linha `dunning.rate` | Pagantes após contato, somente janelas com 30 dias completos | Sim, p.p.; maior é melhor; sem série retornada |
| Conversão de retenção — `cancel_flow.rate` | Pagamento comprovado, distinto de aceitar oferta | Sim, p.p.; maior é melhor; sem série |
| Conversão de reativação — `winback.rate` | Mesmo critério de primeiro contato e pagamento até 30 dias | Sim, p.p.; maior é melhor; sem série |
| Pessoas que abriram /v2 — `LandingEngagementPanel.views` | Sessões anônimas distintas em `landing_view`, no período | Sem delta; minilinha do acumulado descrito abaixo |

**Custo:** compartilhar a leitura atual de `admin_billing_retention_conversion` entre tabela e cartões; acrescentar **uma RPC anterior**, só leitura local, sem provedores. A função existente já devolve as três linhas. Query atual/anterior com cinco minutos de cache, sem duplicar ao expandir ou trocar abas. Manter `mature/mature_returned`, observação até hoje e cobertura parcial: não é uma foto do resultado conhecida naquela época. Sem maduros ou com erro, variação indisponível. Não duplicar consultas Meta, recuperação ou eventos para comparar os outros cartões.

**Principal:** pessoas que abriram /v2, acumuladas ao longo do período com os `created_at` já lidos no `LandingEngagementPanel`. Manter a mesma deduplicação por `anon_session_id`; o último ponto coincide com `views`. Não somar visitantes distintos de cada dia nem chamar essa linha de conversão. Secundários: funil simples atual e profundidade da landing. Não criar série diária de taxa da RPC, que não a fornece.

```text
Pergunta + período → avisos → 5 cartões
Aberturas únicas acumuladas de /v2
Funil de checkout | profundidade da landing
Detalhes: conversões comprovadas | instrumentação e Meta
Recuperação histórica | disparos de cobrança (contêiner aberto)
```

**Destino dos blocos:** `BillingRetentionConversion` → cartões + tabela/definições/cobertura em detalhes; erro de recuperação → faixa; Match Meta Purchase → detalhes, mesmo período e percentuais; `CheckoutFunnelPanel` → contêiner intacto (tabela, planos, CAPI fixo de sete dias e Consultar Meta); `LandingEngagementPanel` → principal + profundidade, cliques por posição/sem rolar e origens nos detalhes, preservando universo; resumo WhatsApp histórico → recuperação histórica; funil simples de métricas → secundário com totais históricos preservados; recuperação abandonada → bloco inteiro, mesma lista limitada, atribuição, links e Mostrar mais; `PaymentDunningPanel` → contêiner inicialmente aberto, sem alteração interna. A fila operacional continua em Mensagens, com o atalho atual; não copiá-la para Indicadores.

## 4. PIX e disputas

**Pergunta:** Os débitos previstos estão sendo pagos, e quais situações exigem conferência?

Quatro cartões da linha de hoje já calculada em `PixAutomaticoDiaPanel.days`: **Venceram** (`venceram`), **Pagos** (`pagos`), **Aguardando veredito** (`aguardando`), **Sem cobrança** (`semTentativa`). “?” mantém os critérios do painel: entrada paga, data prevista do ciclo, tentativa pedida sem resposta e ausência de tentativa registrada. Não é a base inteira de PIX.

**Variação:** nenhum terá delta contra período anterior. São situações atuais dos ciclos, não fechamentos preservados. Pagos é favorável; sem cobrança é desfavorável; aguardando é situação neutra. Minilinhas das mesmas colunas nos dias já disponíveis, rotuladas “janela fixa de 14 dias · situação observada agora”, nunca histórico de caixa fechado. Não usar histórico financeiro global para comparar só PIX.

**Custo:** zero consulta adicional. Compartilhar apenas o resultado já calculado do painel diário, sem repetir filtros/classificação ou alterar Atualizar. `DisputasPixPanel` não fornece um histórico completo: até 50 recentes e denominador histórico; não extrair taxa ou criar comparação dele.

```text
Pergunta → avisos → 4 cartões de hoje
Débitos previstos / pagos / aguardando: janela fixa de 14 dias
Situações por dia | funil Asaas no período
Detalhes: tabela diária e pessoas de hoje
Disputas MED: painel intacto, contêiner aberto
```

**Destino:** `PixAutomaticoDiaPanel` → topo/principal e suas duas tabelas em detalhes, com definições, valor pago, negados e atualização preservados; `DisputasPixPanel` → apenas contêiner, mantendo números/listas/erros/Rodar defesa agora; funil Asaas → secundário, com criadas/autorizadas/perdidas/taxa/ativas/aguardando; lista “Débito automático não disparou” → faixa + detalhe integral, mesmo limite atual. Exceções de período permanecem explícitas; não unificar Woovi e Asaas.

## 5. Cancelamentos e retenção

**Pergunta:** Quantas ofertas são aceitas, quantos cancelamentos seguem e o que explica essas saídas?

| Cartão / valor | Definição existente | Variação / série |
|---|---|---|
| Cancelamentos retidos — `retentionStats.accepted` | Eventos de aceite, não pessoas únicas nem pagamentos | Sim; maior é melhor; eventos por dia |
| Save Rate | Mesma taxa: aceitos ÷ (aceitos + cancelados), mesmo arredondamento/fallback | Sim em p.p.; maior é melhor; sem inventar taxa diária |
| Cancelaram no fluxo — `retentionStats.canceled` | Eventos `applied` com tier `cancel` | Sim; menor é melhor; eventos por dia |
| Pausados — `metrics.pausedInPeriod` | Ações de pausa no período | Sem delta/série: exigiria recálculo completo; não presumir sentido bom |

**Custo:** uma leitura anterior paginada de `retention_events`, mesmos campos/filtros e exclusão de demos; reutilizar a leitura atual da lista de demos. Custo cresce com o volume de eventos/páginas, não com provedores. Cache de cinco minutos; nenhum fetch por cartão. Contar eventos exatamente como hoje, sem deduplicação nova, sem filtro novo de origem. Falha anterior mantém os números atuais.

**Principal:** aceites e cancelamentos por dia BRT, agrupando os mesmos eventos atuais já carregados; somas conferem com os cartões. Secundários: aceites por tier/gateway e histograma D8–D30 do diagnóstico, **60 dias fixos e eixo de idade da assinatura**, não tendência do calendário.

```text
Pergunta + período → avisos → 4 cartões
Aceites e cancelamentos: eventos por dia
Tier / gateway | cancelamento por idade D8–D30 (60 dias fixos)
Detalhes: diagnóstico completo | motivos e critérios
```

**Destino:** Pausados → topo; aceitos/Save Rate/cancelados → topo; tier/gateway → secundário, mesmas categorias; diagnóstico → histograma secundário + detalhes completos (veredicto/texto, três segmentos, oito exposições, quatro volumes, razões, base bruta e exclusões); botão Atualizar diagnóstico preservado; motivos de cancelamento no App → detalhes, mesmos percentuais; avisos de cobertura/exclusão → faixa, sem ocultar explicação. Não introduzir outro churn nem confundir aceites com a conversão paga da outra aba.

## Detalhes técnicos e proteção do piloto

- Extrair somente a apresentação das cinco abas para módulos admin, recebendo valores atuais. Adaptadores puros não recalculam indicadores. Leituras adicionais via React Query, chave com todas as datas/versão/atualização; não refazer o fetching global nesta etapa.
- Alterações compartilhadas previstas: `AdminAlertStrip` ganha grupos opcionais de avisos com título/texto/conteúdo; `AdminSparkline` ganha pontos datados opcionais para lacunas. APIs e renderização atuais permanecem iguais sem essas opções. Demais componentes são reutilizados sem alteração; `BusinessDashboard` e a leitura de histórico da Visão geral não são refatorados.
- `AdminPeriodBar` recebe o mesmo comportamento visual nas novas abas via props; a chamada da Visão geral permanece igual. Filtros/abas continuam na URL.
- Painéis protegidos não são editados: `DisputasPixPanel`, `PaymentDunningPanel`, fila de recuperação e controles de envio/mutação. Seus avisos internos permanecem inline: a faixa reúne apenas avisos já disponíveis ao contêiner, sem consultar novamente ou mudar o painel para extraí-los. Contêineres operacionais abertos inicialmente; nenhuma ação dispara ao montar/expandir.
- Detalhes analíticos recolhíveis, títulos visíveis e conteúdo completo recuperável. Preservar condições atuais de exibição e estados vazio/loading/erro. Gráficos novos são representações de campos existentes, não indicadores novos.

## Construção e validação após aprovação

Recomendo **três lotes**, na mesma etapa: (1) Receita e base + Uso e custos, validando componentes; (2) Conversão e recuperação + Cancelamentos e retenção, validando coortes/eventos; (3) PIX e disputas, validando exceções de janela e proteção das ações. Evita trocar cinco estruturas de uma vez e facilita localizar regressões. Cada lote recebe testes antes do seguinte; não são três publicações.

Testes simulados:
- Valores idênticos antes/depois; taxas/denominadores/fallbacks e contextos históricos preservados; BRT, período parcial e anterior de igual tamanho.
- História vazia/primeiro dia/base exata ausente/versão diferente/base parcial/erro/lacunas. Três campos financeiros, sem data próxima ou backfill.
- Delta favorável/desfavorável/igual/base zero e taxa em p.p.; janela madura da RPC e aceite distinto de pagamento; eventos repetidos/demos/virada BRT e somas diárias; acumulado da landing com sessões repetidas.
- Contagem de requests: zero chamada anterior de métricas; uma RPC anterior compartilhada; histórico/eventos sem duplicação em cartões, detalhes ou navegação com cache válido.
- Navegador em 1280/393/320 px, claro/escuro, “?”, teclado, avisos e recolhíveis; todos os blocos recuperáveis; regressão da Visão geral e menu. Painéis de ação com respostas simuladas, sem disparar controles de envio.
- Interceptar leituras/autenticação com fixtures e bloquear qualquer escrita, mensagem, IA, provedor ou defesa real. Ampliar os testes administrativos e de navegador existentes; conferir erros de build no modo de implementação.

Entrega: cinco abas na prévia para revisão, documentação do mapeamento e testes; sem publicação e sem mudança do que roda no backend de produção.