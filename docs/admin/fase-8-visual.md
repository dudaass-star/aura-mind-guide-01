# Fase 8 — Piloto visual da Visão geral

## Resultado

A Visão geral de `/admin/engajamento` foi reorganizada para responder se o negócio melhorou ou piorou e onde agir. As outras abas mantêm seu visual e sua composição. Nenhuma função, migração, RPC, URL, regra de cálculo ou denominador mudou. Nada foi publicado.

Cinco números-chave: receita recebida em mensalidades, assinantes pagantes ativos, cancelamento recorrente, conversão da primeira mensalidade e sessões guiadas concluídas. Cada cartão tem definição acessível, estado de carregamento/erro e, quando existe série, minilinha. Variações usam seta, texto e cor; taxas comparam pontos percentuais e churn tem polaridade invertida.

O gráfico principal mostra receita atual × anterior pela data real de pagamento, usando `receivedCents ?? cents`. Até 45 dias é diário, 46–180 semanal BRT e acima de 180 mensal BRT. A linha anterior reutiliza a mesma chamada do Panorama anterior, sem consulta adicional. Sessões por semana é o primeiro gráfico secundário. Todos os blocos antigos permanecem: mensalidades, pessoas, sessões diárias, churn/conversão, comparativo mensal, fontes, consulta diária e avisos de sessão. Detalhes e tabelas ficam recolhíveis.

## Período e cache

O período atual realizado é limitado ao dia atual BRT; o anterior tem o mesmo número de dias realizados. Previsões continuam no período original. O Panorama atual e anterior usa React Query com cinco minutos de `staleTime`; a query de churn é compartilhada pelo cartão e pelo gráfico. Não há segunda chamada a `admin-engagement-metrics` nem consulta a provedores. Falha do período anterior não apaga valores atuais.

## Auditoria das fotos de pagantes

- Tabela criada em 04/07/2026; `window_key` é chave primária e o lote de cinco minutos sobrescreve cada janela por UPSERT.
- A versão v10 entrou no código em 09/12/2026.
- Na leitura de 10/12/2026: cinco linhas, cinco v10, cinco com `revenueReconciliation.recurring.customers`, todas com 168. Janelas: today, 7d, 14d, 30d e 90d.
- Fotos computadas entre 02:30:23 e 02:31:18 UTC, com `date_to=09/12/2026`. São cinco recortes atuais, não cinco pontos temporais. Cobertura histórica v10: zero dias.
- Admin autenticado já tem leitura por grant e política existentes. Nenhuma mudança de acesso foi necessária.

Por isso, o cartão mostra **posição atual · sem histórico v10 preservado**. Não foi prometida uma data futura de comparação: a gravação atual substitui as fotos e não criará histórico. O número 168 acima é somente o resultado da auditoria naquele horário, não um valor embutido na tela.

## Validação

- `oj typecheck -b --noEmit`: sem erros.
- 97 testes Bun, 306 asserções, zero falhas: comparação/período, regras do painel, acessos, custos e supervisão humana.
- `tests/admin-overview-browser.py`: sessão admin e todas as leituras simuladas. Conferidos cinco valores e variações, linhas atual/anterior, granularidade diária/semanal, cache sem duplicidade, tooltips, avisos, recolhíveis, loading, vazio, erro atual/anterior, retry e 320/393/1280 px em claro/escuro. Zero erro de página, escrita, envio, IA ou provedor.
- `tests/admin-menu-browser.py`: navegação da fase 7, seis abas, menu, recuperação, login e celular preservados.
- Build recente: OK. Capturas em `/tmp/browser/fase8` durante a validação.

Valores usados no navegador são fictícios: R$170 × R$85, 168 pagantes, churn 4,8%, conversão 75% e 12 sessões. Eles não são apresentados como resultado real do negócio.

## Ajustes encontrados pela validação

- O “?” foi alterado para um popover acessível por clique/toque/teclado depois que o tooltip não abriu de forma confiável no teste.
- Avisos e títulos recolhíveis receberam quebra de linha; o seletor de churn quebra em 320 px. Não foi usado `overflow-x-hidden` para esconder problemas.
- A minilinha do cartão de conversão usa sempre cartão + PIX; o filtro de meio afeta apenas o detalhe da coorte.

## Histórico diário de pagantes — 10/12/2026

- Migrações aditivas 0036–0037 criaram `admin_metrics_daily`: uma linha por dia BRT com pagantes, contratos, receita recorrente mensalizada, conciliação, versão do cálculo e `computed_at`. A conferência do ACL real detectou grants padrão amplos; foram revogados, deixando `authenticated` somente com SELECT condicionado à política admin, anon sem acesso e service role com escrita. Não contém dados pessoais nem payload completo; guarda indefinida.
- Somente `admin-engagement-metrics-snapshot` foi alterada e implantada. A resposta da janela `today` alimenta um upsert isolado por dia; as cinco fotos atuais, `admin-engagement-metrics`, provedores e cron 93 continuam inalterados. O flag `DAILY_HISTORY_ENABLED=false` desliga apenas o histórico na próxima implantação dessa função.
- Não houve backfill: as fotos antigas disponíveis não reproduzem a conciliação completa. A primeira posição real começou na execução agendada posterior ao build. O fechamento é a última posição efetivamente gravada no dia.
- O cartão compara somente o fechamento exato de `comparison.previous.to` e a mesma versão do cálculo. A minilinha usa fechamentos anteriores a hoje no período atual; sem base suficiente, mostra posição atual e a primeira data do histórico. Falha do histórico não altera o valor atual nem os outros cartões.
- **79 testes relacionados passaram (277 asserções)**: 69 administrativos e 10 de conciliação, cobrindo upsert no mesmo dia, virada 03:00 UTC, falha isolada, flag desligado, ausência de dados pessoais, data exata, versão, conciliação parcial e minilinha. `deno check`, typecheck e build passaram. Navegador validou histórico, primeiro dia, vazio e erro em 320/393/1280 px, claro/escuro, sem escritas, envios, IA ou provedores. A suíte ampla teve 371 acertos e uma falha preexistente fora do escopo, no limite do dia 7 de `percurso-story`.
- Primeira execução agendada real em **10/12/2026 03:16:16 UTC**: uma linha para 10/12, 163 pagantes/contratos, R$ 5.593,70 recorrentes, conciliação completa e versão 10. O painel real exibiu 163 e “histórico desde 10/12/2026”, sem erros. Leitura admin retornou uma linha; com a linha existente, não-admin retornou zero e anônimo 401/42501. Nenhum disparo manual ou dado de teste foi inserido.
- Segunda execução agendada em **03:21:08 UTC**: o log confirmou novo upsert e o SQL independente manteve **uma única linha total**, com `computed_at` avançado e os mesmos agregados. `admin_metrics_snapshots` permaneceu com cinco linhas e atualização própria às 03:20:39 UTC.

## Limite da entrega

Piloto disponível somente na prévia para aprovação visual do dono. O padrão não foi expandido para outras abas ou telas. Nada foi publicado. A migração e a rotina de histórico entram no backend no build; nenhum cron, agente, prompt, template ou cálculo existente foi alterado.

## Etapa 2 — lote 1: Receita e base + Uso e custos

- Apenas frontend: cinco cartões em cada aba, tendência principal, secundários e detalhes recolhíveis. Critérios, valores e fórmulas anteriores preservados.
- Receita lê `admin_metrics_daily` por páginas ordenadas, sem chamar métricas anteriores ou provedores. Pagantes, contratos e recorrência comparam somente fechamento exato de `previous.to`, mesma versão; erro, ausência e lacunas não viram zero. Datas civis usam `formatAdminDay`.
- Uso/custos mantém métricas atuais sem nova leitura nem comparação que provoque recálculo. O número aprovado R$/pagante é custo do período dividido pelos pagantes atuais, sem mensalizar; custo mensal por cliente ativo permanece nos detalhes. Correções mantém a janela fixa de oito semanas.
- Avisos reunidos em `AdminAlertStrip` por grupos opcionais; detalhes sem preço continuam acessíveis. `AdminSparkline` admite lacunas nulas. Defaults e Visão geral preservados.
- Validação simulada: histórico exato/vazio/erro/versão/lacunas, IA por pagante/zero, detalhes e estados, navegação entre abas; 1280/393/320 px e claro/escuro. Sem envio, escrita, IA ou provedores reais.
- Parar após lote 1 para conferência do dono. Consulta/foto/Conversão/Cancelamentos aguardam lote 2; PIX aguarda lote 3. Nada publicado.
- Resultado do lote 1: 34 testes/103 asserções passaram; Playwright das duas abas e regressão da Visão geral passaram, incluindo histórico vazio/versão/erro, cache, detalhes e telas pequenas. Tipagem automática: build OK. Abas Conversão, PIX e Cancelamentos mantidas byte a byte após o início do bloco de Conversão.

## Etapa 2 — lote 2
Resultado, migrações/acessos, tempos, referências mensais, retenção semanal e validação registrados em [fase-8-etapa-2-lote-2.md](fase-8-etapa-2-lote-2.md). Não publicado; parada para conferência. A primeira duração da revisão diária aguarda o próximo dia, pois o backfill já cobriu hoje.

## Etapa 2 — lote 3
PIX, taxas por página, amostra por linha e revisão de fonte reduzida registrados em [fase-8-etapa-2-lote-3.md](fase-8-etapa-2-lote-3.md). Disputas e pagamentos intactos; sem publicação, parado para conferência.
