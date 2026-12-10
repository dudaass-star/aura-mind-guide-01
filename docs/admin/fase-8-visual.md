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

## Limite da entrega

Piloto disponível somente na prévia para aprovação visual do dono. O padrão não foi expandido para outras abas ou telas. Nenhuma publicação, backend, banco, cron, agente, prompt ou template foi alterado.
