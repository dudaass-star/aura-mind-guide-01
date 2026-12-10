# Fase 8 — etapa 2 — lote 3

## Resultado e limites
PIX e disputas segue o padrão dos cartões e gráfico principal. Tabela de vencimentos e pessoas de hoje ficam recolhidas; Disputas continua intacto, depois dos demais blocos. Asaas preserva conteúdo e só aparece se há dados. Nenhuma ação de cobrança, envio, atualização de provedor ou defesa é executada na montagem. Nenhuma migração, alteração de cron, função de pagamento, agente ou publicação.

## PIX: fonte e valores reais em 10/12/2026
Os quatro cartões são **posição de hoje BRT**, não o total do filtro geral, conforme o plano. A exceção está explícita na faixa e em cada cartão. A leitura anterior de `woovi_subscriptions`/`woovi_charges`, seus limites e classificação foram preservados. Só mandatos com entrada paga e sem substituição; vencimento = `next_charge_date`. Sem consultas extras.

| Cartão | Hoje | Origem |
|---|---:|---|
| Venceram | 7 | Mandatos com débito previsto em 10/12 |
| Pagos | 0 | Parcela não-entry com `paid_at`, de vencimento igual/posterior ao previsto |
| Aguardando | 0 | Sem pagamento/autorização negada, com tentativa pendente |
| Sem cobrança | 5 | Restantes sem pagamento, tentativa pendente ou autorização negada |

Outros 2 de hoje têm autorização negada. Barras por vencimento preservam a janela existente 26/11–10/12 (14 dias mais hoje): 54 venceram = 0 pagos + 2 aguardando + 26 sem cobrança + 26 negados. Minilinhas têm 14 pontos (27/11–10/12). Zero em dia sem vencimento significa nenhuma ocorrência dessa base, não leitura adicional. Não reinterpretar como receita recebida ou falha de pagamento.

## Conversão
Landings: **Abriu checkout ÷ humanas**, **Pagou ÷ humanas**, **Pagou ÷ abriu checkout**. Checkouts: **Pagou ÷ abriu**, **PIX pago ÷ código gerado**, **Cartão pago ≈ ÷ formulário aberto**. História mensal acrescenta pagou/humanas e pagou/abriu checkout; para linhas de checkout, “abriu” usa as próprias aberturas humanas. Calcula após somar numeradores e denominadores, nunca média de taxas; zero no denominador mostra travessão. Números pt-BR e alinhamento à direita.

Fixtures aprovadas: outubro/v2 3185/644/132 → 4,1% e 20,5%; dezembro/v6 1238/226/19 → 1,5% e 8,4%. Leitura real das fotos durante o lote: outubro igual; dezembro/v6 já 1242/227/19, ainda 1,5% e 8,4%. O dia está em curso e as contagens de visita mudam; nenhuma referência foi fixada na interface.

Amostra pequena é neutra por linha: humanas <100 ou vendas <10; definição no “?”. Uma única legenda na faixa, sem aviso global ativado pela presença de página pequena.

## Foto preservada
Quando a fonte diminui, reapresentar as linhas anteriores no upsert com **apenas `computed_at` atualizado**. Contagens, versão, cobertura e identidade continuam iguais. A cobertura existente com a revisão de hoje faz a próxima execução ficar leve, sem estado novo nem cron novo. Aviso de fonte reduzida continua no log; falha de escrita continua isolada no bloco. Teste simulado confirma 12 registradas/10 humanas/2 pagas intactas e próxima execução leve.

Somente `admin-engagement-metrics-snapshot` reimplantada, com o helper corrigido. Sem disparo real manual de gravação para testar. A função agendada usará a correção no horário que já possui. Nenhuma migração necessária.

## Validação
- 26 testes Bun / 73 asserções: taxas, somas, zero, limites de amostra, PIX, Receita histórica e retenção.
- 8 testes Deno: gates BRT, cobertura/versão, idempotência, falha isolada, fonte reduzida e fim do laço diário.
- `deno check --node-modules-dir=none` da função de snapshot e dos testes: passou.
- Playwright de lote 3: PIX e Conversão em 1280/393/320 × claro/escuro; taxas e referências, pt-BR, marcas, colunas mensais, “?”, detalhes, Asaas com/sem dados, zero escrita/envio/IA/provedores. Também verificou Receita, Cancelamentos e paginação compartilhada.
- Regressão da Visão geral passou; tipagem automática build OK.
- Dados de navegador são simulados (PIX 7/1/1/3), não resultado real do negócio.

Parado para conferência, sem publicar. A duração da primeira revisão diária real continua aguardando o próximo dia após 03:05 UTC, sem antecipar o cron.


## Correção aprovada dos pagos — 10/12/2026

Os valores e a classificação do PIX na seção original acima foram superados pela correção a seguir. Conversão e foto por página não foram alteradas.

A base agora combina parcelas não-entry pagas por `due_date` com mandatos ainda parados por `next_charge_date`. Só conta como pago quando o dia de `paid_at` em BRT é igual/posterior ao vencimento. A entrada é comprovada por `entry_paid_at` ou parcela entry paga. Cada subscription_id/vencimento conta uma vez; parcelas lidas por dois caminhos são deduplicadas por id antes da soma do valor. Pago permanece mesmo se próximo vencimento avançou ou mandato foi substituído; parado substituído sai. Negado → aguardando → sem cobrança mantém a classificação dos parados. D+1 mantém “Pago na janela seguinte” na lista de pessoas.

Leituras somente locais e paginadas `.range` de mil linhas, com ordem por id; listas de ids em grupos de 200. A janela começa 14 dias antes do hoje BRT, não UTC. Nenhuma gravação ou ação na montagem. Erro de leitura aparece como erro, não zero.

Consulta SQL independente durante a correção confirmou **todas as referências sem diferença**:

| Janela/dia | Venceram | Pagos | Aguardando | Sem cobrança | Negados | Recebido por vencimento |
|---|---:|---:|---:|---:|---:|---:|
| 10/12 | 13 | 5 | 0 | 5 | 3 | R$169,50 |
| 26/11–10/12 | 125 | 67 | 2 | 27 | 29 | R$2.433,30 |
| 07/12 | 12 | 8 | 1 | 2 | 1 | R$299,20 |
| 28/11 | 10 | 7 | 0 | 0 | 3 | R$269,30 |

A parcela inconsistente tem vencimento 10/12 e pagamento em 10/09 (91 dias antes), mandato REJEITADA. Não conta como pagamento do vencimento; o mandato fica negado, conforme os critérios. Recebido soma valores das parcelas válidas atribuídas ao vencimento, não caixa por data de pagamento. Hoje pode mudar com novos débitos.

Validação: **9 testes Bun / 19 asserções**, cobrindo ciclo avançado, antecipação inválida, entrada só na parcela, deduplicação, substituição, BRT e classificação. Navegador simulado conferiu 13/5/0/5, totais 125/67/2/27/29, exemplos, pessoas pagas com nome/plano, D+1 e paginação de mandatos/parcelas acima de 1000; 1280/393/320 claro/escuro sem transbordamento. Tipagem automática build OK. Testes sem envio, IA, escrita ou provedor. Não houve migração, implantação de função ou publicação. Parado para conferência.
