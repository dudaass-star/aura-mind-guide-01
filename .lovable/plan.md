# Fase 8 — etapa 2: cinco abas de Indicadores

## Escopo e auditoria

Somente frontend: mesmos números, fórmulas, denominadores, fontes, filtros e ações. Sem backend, banco, RPC nova, função, cron, agente, prompt, template, configuração ou publicação. Figtree só no admin, tokens aprovados e claro/escuro. Não refatorar a Visão geral.

Confirmado no código e nas leituras desta auditoria:
- `AdminEngagement` faz uma chamada atual de `admin-engagement-metrics`; trocar abas não a repete. Preservar esse caminho e Atualizar.
- As cinco fotos prontas terminam hoje; nenhuma representa o período anterior. **Zero chamada adicional a essa função**, inclusive nos detalhes. Datas customizadas podem recalcular e consultar provedores; não acrescentar esse custo.
- O reconhecimento das fotos exige datas exatas, não o nome do seletor: deslocamentos de today/7d/14d/30d/90d são 0/7/14/29/90 dias. Alguns filtros atuais já podem recalcular; corrigir isso fica fora desta etapa.
- `admin_metrics_daily`: uma linha, 10/12/2026, uma versão. Hoje não há fechamento anterior nem tendência financeira com dois pontos; não preencher passado.

## Contrato visual e comparação

Cada aba: pergunta → faixa de avisos → 3–5 cartões → tendência principal → secundários → detalhes. “?” reutiliza as definições/subtítulos existentes. Gráficos apenas representam dados carregados; distribuição não é tendência.

Usar `adminComparisonRanges` e `compareAdminValues`: realizados até hoje BRT; anterior contíguo de mesmo tamanho; seta, texto e cor; igualdade neutra; dinheiro/contagem com diferença absoluta e percentual, taxas em p.p., base zero sem percentual inventado. Sem anterior, sem seta favorável/desfavorável. Falha não vira zero. Volume de mensagens não garante melhora.

Estoques comparam ao fechamento **exato de `previous.to`**, mesma versão, com base parcial identificada. Sem base: “posição atual · histórico desde DD/MM”; erro de leitura: histórico indisponível, valor atual preservado. Minilinha só da mesma medida/universo, com ≥2 pontos, sem ligar lacunas ou misturar versões. Janelas fixas e coortes mantêm rótulos próprios.

## 1. Receita e base

**Pergunta:** Quanto da base vigente está adimplente, e quanto ainda é potencial ou risco?

`R = metrics.revenueReconciliation`.

| Cartão: valor atual | Definição do “?” | Variação / minilinha |
|---|---|---|
| Recorrência adimplente: `R.recurring.brl`, R$ | Contratos mensalizados com pagamento e cobertura vigente; não caixa do período | Sim quando houver base; ↑ favorável; `recurring_brl` diário |
| Pagantes ativos: `R.recurring.customers` | Pessoas com mensalidade cheia paga e cobertura vigente | Sim; ↑ favorável; `paying_subscribers` diário |
| Contratos adimplentes: `R.recurring.contracts` | Contratos da recorrência, não pessoas únicas | Sim; ↑ favorável com essa ressalva; `recurring_contracts` diário |
| Potencial mensal: `R.contracted.brl`, R$ | Vigentes mensalizados, incluindo experimentação/risco; não receita garantida | Posição atual; sem variação/série |
| Cobranças em risco: `R.risk.brl ?? metrics.mrrAtRiskBRL`, R$ | Incluídas no potencial, não na recorrência adimplente | Posição atual; sem variação/série; redução desejável |

**Custo:** uma leitura admin pequena de `admin_metrics_daily` para os três campos, primeira data e intervalo necessário; nenhuma conferência Stripe/Woovi. Cache de cinco minutos. Hoje os três ficam sem variação.

**Principal:** fechamentos diários da recorrência adimplente anteriores a hoje; posição corrente separada como parcial. Sem dois fechamentos compatíveis, mostrar histórico insuficiente, não linha fictícia. Secundários: composição vigente por provedor e classificação da base.

```text
Pergunta/período → avisos → 5 cartões
Recorrência: fechamentos diários
Composição por provedor | classificação da base
Detalhes: ARR/ARPU; conciliação, base e critérios
```

**Mapa completo:** avisos/falta de conciliação/total parcial → faixa; cartão grande de potencial → topo + composição; recorrência/experimentação/risco → topo + secundário; contratos/clientes e valores por provedor → composição; explicação da mensalização → critérios; `activeProfiles` e cinco estados → composição + detalhes; contratos a conferir/sem perfil/última conferência → detalhes e ressalvas na faixa; ARR/ARPU → recolhível, mesmos valores e fallbacks.

## 2. Uso e custos

**Pergunta:** Como as pessoas usam a experiência, com qual qualidade e custo?

| Cartão: valor | Definição existente | Variação / série |
|---|---|---|
| Pessoas que conversaram: `activeUsers` | Pessoas no período, com `activeUsersBase` como contexto | Não; sem série |
| Mensagens do usuário: `userMessagesInPeriod` | Mensagens do usuário, total usuário + Aura como contexto | Não; sem série; volume não prova qualidade |
| Mediana de resposta no App: `conversationResponseP50Seconds`, s | Mediana, p95 e base de turnos concluídos nos detalhes | Não; sem série; menor latência desejável |
| Custo total de IA: `totalCostBRL`, com USD | Consumo registrado/precificado, câmbio configurado | Não; sem série; menor custo não prova melhor serviço |
| Correções/usuário: `correctionsPerUserInPeriod` | Correções e usuários no período | Sem delta; minilinha `correctionsWeekly.per_user`, **8 semanas fixas** |

**Custo adicional:** zero. Comparar estes números pela função exigiria recálculo completo; `admin_metrics_daily` não os cobre. Não derivar custo diário do total.

**Principal:** correções/usuário nas oito semanas fixas, única série temporal já retornada. É tendência de qualidade, não de uso geral; manter total/usuários e semanas ausentes. Menos correções é desejável, sem atribuir causalidade. Secundários: conversa/fechamento e distribuição de custo pelos quatro grupos.

```text
Pergunta/período → avisos → 5 cartões
Correções/usuário: últimas 8 semanas fixas
Conversa e fechamento | custo por grupo
Detalhes: uso/jornadas | custos, preços e critérios
```

**Mapa completo:** seis cartões de engajamento → dois no topo e quatro em detalhes (tempo médio, mensagens/sessão, média diária e ativos atuais que conversaram); Jornadas → detalhes com cinco contadores; Conversa no App → mediana no topo, p95/faixas/falhas/turnos/correções por 100 no secundário; ativação e silenciosos → detalhes, mesma coorte histórica da base atual; correções/tipos/pico → topo/principal/detalhes; fechamento dialogado/unilateral/no-show → secundário. `AdminAiCosts`: total no topo, quatro grupos em distribuição; seis cartões completos, tabelas função/tipo/modelo/consumo/preço/fontes e rodapé → detalhes. Limite de custo, uso sem preço e cobertura parcial → faixa com conteúdo integral. Sem novas metas/limites.

## 3. Conversão e recuperação

**Pergunta:** Onde a contratação perde pessoas e quais contatos resultam em pagamento comprovado?

| Cartão: valor | Definição existente | Variação / série |
|---|---|---|
| Finalização de checkout | Mesmos totais cartão + PIX e mesma taxa do funil atual de `metrics` | Não; exigiria recálculo; sem série |
| Conversão de cobrança: `dunning.rate` | Pagamento após contato; taxa só de janelas com 30 dias completos | Sim em p.p.; ↑ favorável; sem série |
| Conversão de retenção: `cancel_flow.rate` | Pagamento comprovado, distinto de aceitar oferta | Sim em p.p.; ↑ favorável; sem série |
| Conversão de reativação: `winback.rate` | Primeiro contato e pagamento até 30 dias, mesma regra | Sim em p.p.; ↑ favorável; sem série |
| Aberturas de /v2: `LandingEngagementPanel.views` | Sessões anônimas distintas em `landing_view` | Sem delta; minilinha do acumulado abaixo |

**Custo:** compartilhar RPC atual `admin_billing_retention_conversion` entre tabela/cartões e acrescentar **uma RPC anterior**, só leitura local de pagamentos/snapshot, sem provedores. Devolve as três linhas. Cache de cinco minutos, sem repetir ao expandir/trocar aba. Preservar `mature/mature_returned`, observação até hoje e cobertura parcial: não é a foto do resultado conhecida naquela época. Sem maduros/erro, delta indisponível. Não duplicar consultas de Meta, recuperação ou eventos para outros deltas.

**Principal:** aberturas únicas acumuladas de /v2 pelos `created_at` já lidos. Mesmo conjunto deduplicado de `anon_session_id` ao longo do intervalo; último ponto igual a `views`. Não somar únicos diários nem chamar a linha de conversão. Preservar limite de 30.000 eventos e identificar cobertura limitada quando atingido. Secundários: funil simples e profundidade da landing; sem taxa diária inventada para a RPC.

```text
Pergunta/período → avisos → 5 cartões
Aberturas únicas acumuladas de /v2
Funil simples | profundidade da landing
Detalhes: conversões; instrumentação/Meta; recuperação histórica
Disparos de cobrança: contêiner aberto
```

**Mapa completo:** `BillingRetentionConversion` → topo + tabela/definições/cobertura em detalhes; erro de recuperação → faixa; Match Meta Purchase → detalhes, mesmos percentuais/período; `CheckoutFunnelPanel` → contêiner intacto (tabela, planos, CAPI 7 dias e Consultar Meta); landing → principal/profundidade + cliques/sem rolar/origens em detalhes; resumo WhatsApp → recuperação histórica; funil simples → secundário, totais históricos preservados; recuperação abandonada → bloco inteiro, mesma lista limitada/atribuição/links/Mostrar mais; `PaymentDunningPanel` → contêiner aberto, intacto. Fila operacional permanece em Mensagens, com atalho atual; não copiá-la.

## 4. PIX e disputas

**Pergunta:** Os débitos previstos são pagos e quais situações exigem conferência?

Quatro cartões da linha de hoje já calculada em `PixAutomaticoDiaPanel.days`: **Venceram** (`venceram`), **Pagos** (`pagos`), **Aguardando veredito** (`aguardando`), **Sem cobrança** (`semTentativa`). “?” mantém os critérios: entrada paga, data prevista do ciclo, tentativa pedida sem resposta e ausência de tentativa registrada. Não representam toda a base PIX.

**Variação:** nenhuma; situações atuais dos ciclos, sem fechamentos preservados. Pagos é favorável; sem cobrança desfavorável; aguardando neutro. Minilinhas das mesmas colunas disponíveis, **janela fixa de 14 dias, situação observada agora**, não histórico fechado. Não usar estoque financeiro global para comparar PIX. Limites inclusivos podem abranger 15 datas, não prometer 14 pontos.

**Custo:** zero leitura adicional. Callback opcional de apresentação compartilha `days`/carregamento após a carga existente, sem repetir classificação ou mudar Atualizar. Ausência/erro não vira resultado confirmado. Disputas tem até 50 recentes e denominador histórico; não extrair taxa ou criar comparação.

```text
Pergunta → avisos → 4 cartões de hoje
Venceram/pagos/aguardando: janela fixa Woovi
Situações por dia | funil Asaas no período
Detalhes: tabela diária e pessoas de hoje
Disputas MED: contêiner aberto, painel intacto
```

**Mapa completo:** painel diário → topo/principal + duas tabelas em detalhes, preservando definições/valor pago/negados/atualização; `DisputasPixPanel` → só contêiner, mesmos números/listas/erros/Rodar defesa agora; funil Asaas → secundário, todas as etapas/taxa/ativas/aguardando; lista de débito não disparado → faixa + detalhes, mesmo limite. Não unificar Woovi/Asaas nem períodos.

## 5. Cancelamentos e retenção

**Pergunta:** Quantas ofertas são aceitas, quantos cancelamentos seguem e o que explica as saídas?

| Cartão: valor | Definição existente | Variação / série |
|---|---|---|
| Retidos: `retentionStats.accepted` | Eventos de aceite, não pessoas/pagamentos | Sim; ↑ favorável; eventos por dia |
| Save Rate | Aceitos ÷ (aceitos + cancelados), mesmos arredondamento/fallback | Sim em p.p.; ↑ favorável; sem taxa diária nova |
| Cancelaram: `retentionStats.canceled` | Eventos `applied`, tier `cancel` | Sim; ↓ favorável; eventos por dia |
| Pausados: `metrics.pausedInPeriod` | Ações de pausa no período | Não; exigiria recálculo; sem série/sentido bom presumido |

**Custo:** uma leitura anterior paginada de `retention_events`, mesmos campos/filtros/exclusão de demos; reutilizar lista de demos atual. Custo proporcional às páginas de eventos, sem provedores. Cache de cinco minutos; nenhum fetch por cartão. Não deduplicar pessoas ou filtrar nova origem. Falha anterior mantém atuais.

**Principal:** aceites/cancelamentos por dia BRT dos eventos atuais já carregados; somas iguais aos cartões, zeros só após leitura completa bem-sucedida. Secundários: tiers/gateways e histograma D8–D30, **60 dias fixos e eixo de idade da assinatura**, não calendário.

```text
Pergunta/período → avisos → 4 cartões
Aceites/cancelamentos: eventos por dia
Tier/gateway | histograma D8–D30 (60 dias fixos)
Detalhes: diagnóstico completo; motivos e critérios
```

**Mapa completo:** Pausados/aceites/Save Rate/cancelados → topo; tiers/gateways → secundário, mesmas categorias; diagnóstico → histograma + detalhes integrais (veredicto/texto, três segmentos, oito exposições, quatro volumes, razões, base bruta/exclusões), Atualizar preservado; motivos no App → detalhes, mesmos percentuais; exclusões/cobertura → faixa e explicação. Não introduzir outro churn ou confundir aceites com conversão paga.

## Implementação, proteção e ordem

Extrair só apresentação das cinco abas em módulos admin; adaptadores puros não recalculam indicadores. Leituras adicionais via React Query, chaves com datas/versão/atualização; não refazer fetching global.

Ajustes comuns previstos: `AdminAlertStrip` recebe grupos opcionais título/texto/conteúdo; `AdminSparkline`, pontos datados opcionais para lacunas. Sem as opções, APIs/visual atuais permanecem iguais. Demais componentes reutilizados sem alteração. A chamada de `AdminPeriodBar` da Visão geral permanece igual; novas abas recebem o padrão via props. Não alterar `BusinessDashboard` nem sua leitura de histórico.

Painéis protegidos intactos: Disputas, PaymentDunning, fila e controles de envio/mutação; só contêineres, abertos inicialmente. Avisos internos continuam inline: faixa reúne os disponíveis ao contêiner, sem consultar/editar painel para extraí-los. Nenhuma ação ao montar/expandir. Preservar condições atuais, loading/vazio/erro, filtros/abas na URL e conteúdo acessível nos recolhíveis.

**Três lotes na mesma etapa:** (1) Receita + Uso, validar padrão; (2) Conversão + Cancelamentos, validar coortes/eventos; (3) PIX, validar janelas e ações. Testar cada lote antes do seguinte reduz regressões; não são três publicações.

## Testes simulados e entrega

Ampliar testes administrativos/navegador existentes: valores antes/depois; denominadores/fallbacks; BRT/períodos parciais; deltas/p.p./base zero; histórico vazio/primeiro dia/data exata/versão/base parcial/erro/lacunas; três campos financeiros; maduros da RPC e aceite ≠ pagamento; eventos repetidos/demos/somas diárias; acumulado com sessões repetidas.

Conferir requests: zero chamada anterior de métricas, RPC anterior compartilhada, nenhuma duplicação com cache válido. Navegador 1280/393/320 px, claro/escuro, teclado/“?”/avisos/recolhíveis, todos os blocos recuperáveis e regressão da Visão geral/menu. Ações só preservadas e simuladas, nunca enviadas.

Interceptar autenticação/leituras com fixtures; bloquear escrita, mensagem, IA, provedor e defesa real. Conferir build no modo de implementação. Entrega: cinco abas na prévia, documentação e testes; sem publicar e sem alterar o backend de produção.
