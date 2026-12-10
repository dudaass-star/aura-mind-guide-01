# Fase 8, etapa 2 — lote 2 (10/12/2026)

## Entrega e limites
Receita histórica corrigida, Conversão com comparativo de páginas e Cancelamentos com retenção por pessoas/semanas. Visão geral, Uso/custos e PIX preservados. DisputasPixPanel, PaymentDunningPanel, fila, botões e funções de pagamento/webhooks não foram alterados. Nenhum cron criado ou agendamento modificado, nenhum envio ou chamada de IA; não publicado. A migração e a foto estão em produção; o frontend depende de publicação e permanece na prévia. Lote 3 não iniciado.

## Migrações, consulta e segurança
- `0038_admin_page_metrics_history`: tabela `admin_page_metrics_daily` e RPC `admin_page_metrics(_from date, _to date, _daily boolean=false)`.
- `0039_admin_page_card_click_event`: corrigiu o nome de clique para o evento real `card_submit_clicked`, sem alterar instrumentação.
- `0040_verify_admin_page_metrics_access`: validação transacional dos acessos, sem criar contas ou dados.
- RPC `STABLE`, `SECURITY DEFINER`, `search_path=public, pg_temp`; tabelas qualificadas; exige `has_role(auth.uid(),'admin')` ou service_role. Rejeita datas inválidas/período >367 dias. Retorna um JSON agregado, sem teto de linhas antes da agregação e sem identificadores ou metadata.
- PUBLIC/anon sem EXECUTE; authenticated/service_role com EXECUTE (não-admin barrado dentro da função). Tabela: RLS ligada, única política SELECT TO authenticated com `(select has_role((select auth.uid()),'admin'))`. Authenticated só SELECT; service_role ALL. Sem grant anon/PUBLIC. Grants reservados da plataforma não foram alterados.
- Migração testou papel anon e authenticated com sub sintético sem role admin: anon recebeu insufficient_privilege na tabela e RPC; não-admin zero linhas e RPC insufficient_privilege. Nenhuma conta criada. Teste HTTP com tabela já preenchida: anon tabela/RPC **401, 42501**; admin **200**, tabela **288 linhas**, RPC setembro **4 grupos**. O teste não-admin da migração foi anterior ao backfill; comprovou a política e bloqueio da função, não usou um cliente real.

## Definição de páginas
Primeiro landing_view ordenado por created_at/id → lp; primeiro page_view → path, nunca lp do checkout. Sessões distintas por janela exata. No histórico diário, consultas mensais atribuem cada sessão ao primeiro dia de entrada no mês; taxas de períodos personalizados não somam distintos diários.
Suspeita = primeiro landing_view com viewport1920x1080 e nenhum evento além de landing_view/ad_landing. Humanas = registradas menos suspeitas; páginas sem identificação têm linha própria. Normalização elimina query/fragmento e rejeita identificações que possam expor contato/IDs. Anúncio/celular são dimensões observadas.
PIX requer pix_copy.checkoutSessionId válido, sem colisão entre sessões, e checkout_sessions.completed; contas de teste fora. Cartão = embedded_mounted + return_view, aproximado. União evita dupla contagem. form_submit, purchase_confirmed, subscription_confirmed e pix_authorized não definem esse comparativo.

## Tempos e gravação
- Consulta RPC com sessão **authenticated/admin**, janela 12/09–10/12 (90 dias): **1.315 ms**, inclui rede; abaixo de 8 s. Não é um EXPLAIN do tempo interno do PostgreSQL.
- Preenchimento mensal 01/09–10/12, pela própria foto em `pages_only/backfill`: **7.097 ms**, **288 upserts**, zero avisos. Admin validado em código, escreve somente na nova tabela, sem executar as cinco métricas ou histórico de pagantes.
- Rodada leve manual: **378 ms**, **4 upserts**; execução real do cron em 14:36:27 UTC: **910 ms**, modo light, 4 upserts, zero avisos.
- Hoje/ontem BRT em toda execução. Após 03:05 UTC, revisão de 60 dias + um mês antigo rotativo (mais antigo computed_at). O backfill já marcou a cobertura de hoje: **a revisão diária isolada ainda não ocorreu**, portanto não há duração real desse modo a declarar. Primeira medição restante: após **11/12 03:05 UTC**, sem alterar o cron ou forçar a revisão. O backfill de quatro meses em 7,1 s é referência mais ampla, não duração medida da rodada diária.
- Decide já-fez-hoje pela cobertura de cada dia/tipo da janela e computed_at BRT/versão. Consultas de meses inteiros preservam dedup; somente dias necessários são gravados (mais o mês rotativo). Upserts em lotes até500, chave day/type/page; leitura paginada. Dias sem atividade recebem linhas zero de cobertura, sem criar página fictícia no comparativo.
- Erro retorna/loga resultado isolado, sem interromper fotos atuais. Fonte reduzida preserva foto anterior e loga. Desligamento: `PAGE_HISTORY_ENABLED=false` e reimplantar somente admin-engagement-metrics-snapshot; nada no cron. Grants/RLS e histórico ficam.

## Preenchimento e referências
288 linhas; min01/09, max10/12; inclui dias/tipos sem atividade. Na primeira leitura: 30.677 visitas registradas em landings, 13.394 humanas. Dezembro é aberto; visitas/eventos e pagamentos tardios podem atualizar os números.

| Mês/página | Referência humanas → checkout → pagou | Foto gravada |
|---|---|---|
| set/v2 | 3.441 → 666 → 121 | **3.441 → 666 → 121** |
| set/v4 | 355 → 55 → 7 | **355 → 55 → 7** |
| out/v2 | 3.185 → 645 → 132 | **3.185 → 644 → 132** |
| nov/v5 | 2.936 → 493 → 81 | **2.937 → 493 → 81** |
| nov/v2 | 1.176 → 220 → 36 | **1.176 → 220 → 36** |
| dez/v6 até10 | 1.208 → 213 → 19 | **1.238 → 226 → 19** |
| dez/v5 até10 | 744 → 119 → 20 | **744 → 119 → 20** |

Outubro: SQL independente confirmou **645** sessões com algum landing_view v2 e checkout, mas **644** têm v2 como primeira landing; **1** pertence à outra primeira landing. Atribuição única aprovada, não erro no denominador.
Novembro/v5: diferença de **1 humana** ainda não foi atribuída a um evento específico; o histórico atual e a consulta exata concordam em2.937. Não foi fingida equivalência com2.936 nem alterada a regra para bater fixture. Há2 sessões que visitaram v5 sem v5 como primeira landing em outra leitura por qualquer visita; isso não explica isoladamente o +1 da referência e não foi tratado como causa confirmada.
Dezembro/v6: fonte viva. Foram observados **28 landing_view v6** desde13:00UTC e **4 page_view /v6/checkout** desde13:00UTC na leitura de conferência; não são todos os incrementos desde a referência e não foram apresentados como equivalência exata. Aumentaram humanas/aberturas; pagou19 preservado. A consulta antes do backfill tinha1.237 humanas, o backfill1.238: mais uma visita entre leituras.

Por checkout, consulta exata11/11–10/12:
- /v2/checkout **927 →117PIX +9cartão**, igual à referência.
- /v6/checkout **257 →19PIX +2cartão**; referência244 →19+2. Aberturas aumentaram13, pagamentos iguais; janela ainda aberta. Não somar duas fotos mensais para reproduzir essa janela personalizada.

## Cancelamentos
SQL independente11/11–10/12, sem demos: **3 retidos,32cancelados,8,6%**. Continua igual; não houve mudança dos resultados consolidados desde a referência. Aceite não prova pagamento; cancelamento sempre prevalece antes/depois. Aceite após cancelar permanece reativação em outra linha/coorte.

| Semana BRT recortada | Retidos | Cancelados |
|---|---:|---:|
| 11–15/11 (parcial) | 0 | 8 |
| 16–22/11 | 0 | 8 |
| 23–29/11 | 0 | 8 |
| 30/11–06/12 | 3 | 6 |
| 07–10/12 (parcial) | 0 | 2 |

Totais são recalculados por pessoa no período, nunca soma semanal; nesta amostra a soma coincide. Cards comparam atual/anterior de tamanho igual, mesma regra, taxas em p.p., cancelados/churn com polaridade invertida. Voluntário/involuntário não são apresentados como recLosses. Retorno30dias e churnmês fechado continuam bases separadas.

## Frontend e testes
- Receita passada usa fechamento exato de current.to, mesma versão, versus previous.to. Sem fechamento: “— / sem fechamento em DD/MM”, sem seta. Inclui hoje: posição atual. Potencial/risco sempre posição atual, também no detalhe do período passado.
- Conversão: 4cards, dois pares de bases, primeira mensalidade separada do Panorama, tendência mensal, Landings/Checkouts, histórico mensal, avisos e detalhes recolhíveis. Começou/Pagou usam agregados atuais; nenhum admin-engagement-metrics anterior. PAGOU e taxa legada corrigidos para completed, sem trocar denominadores.
- Diagnósticos crús de eventos compartilham React Query5min e paginação cursor(created_at,id), sessões por páginas ordenadas; falha não é zero. CAPI mantém7dias fixos, paginado. Painéis de ação intactos.
- Cancelamentos:5cards, gráfico de pessoas semanais, aceites por oferta/provedor, D8–D30secundário, motivos/eventos recolhidos.
- **42testes Bun/126asserções**, **7testes Deno**, zero falhas. `deno check --node-modules-dir=none` na função alterada e teste passou. Modo none resolve npm da mesma forma que o runtime, evitando o node_modules local antigo sem export cors. Versão2.120.0 do SDK CORS fixada.
- Playwright simulado: Conversão/Cancelamentos/Receita passada e atual, 1280×1800/393/320, claro/escuro, erros sem zero, 1001eventos por cursor compartilhado, histórico, detalhes, sem escrita/envio/IA/provedores. Capturas `/tmp/browser/admin-lot2`. Regressão Visão geral passou; ajuste no script para aguardar captura após resize e viewport1800, sem mudança na aba. Build mais recenteOK.

## Conferência restante
Aguardar primeira duração do modo diário; diferença de1humana em nov/v5 não identificada na referência anterior. Nenhuma publicação. Parada para o dono conferir antes do lote3.
