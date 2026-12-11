# Previsão — lote 2: implementação e conferência

## Situação
A RPC `admin_forecast_baseline()` e o registro `admin_forecast_ad_spend` foram aplicados em Lovable Cloud por migrações aditivas. A consulta é STABLE SECURITY DEFINER, com caminho de busca fixo, guarda por admin/service_role, sem EXECUTE para PUBLIC/anon. Os auxiliares que leem pagamentos são privados e SECURITY INVOKER; auxiliares puramente matemáticos são imutáveis e não consultam tabelas.

**Não considero toda a certificação fechada.** O alvo de tempo não foi alcançado; cartão no funil não tem vínculo exato de entrada; as 9 pessoas compartilhadas do relatório anterior não se reproduziram como 9 nesta seleção; e a base por cobertura não coincide com a foto do painel. Não avancei ao lote 3.

Nenhuma tela, função de pagamento, webhook, agente, voz, cron, modelo, template, disputa ou arquivo pendente de origem das vendas foi alterado. Nenhuma Edge Function implantada, nenhuma publicação. A consulta só executa quando chamada; a abertura da futura tela ainda não está conectada. Não existe cron novo.

## Valores reais devolvidos
Aquisição: setembro–novembro/2026 completos BRT. Entrada e custos: novembro. Renovação: primeira aquisição em agosto–outubro, maturidade aplicada por pessoa. Estoque: instante da leitura.

| Indicador | Lote 1 / diagnóstico do plano | RPC atual |
|---|---|---|
| Visitas humanas set/out/nov | 3.702 / 3.161 / 4.190 | 3700 / 3161 / 4189 |
| Média mensal humana | 3.684 | 3683.33 |
| % com marcador de anúncio | 85,75% | 85,95% |
| Visita → checkout | 2.160/11.053 = 19,54% | 2.160/11050 = 19,55% |
| PIX: abriu modalidade → primeira entrada comprovada | 368/739 = 49,80% | 340/739 = 46,01% |
| Cartão: abriu modalidade → entrada | 18/96 = 18,75% aproximado | null: não certificado; 18 retornos do navegador continuam apenas proxy |
| Checkout geral → entrada | 386/2.160 = 17,87% aproximado | null: não certificado; limite inferior PIX 340/2.160 = 15,74% |
| Entrada média e amostra | 146 entradas, R$ 8,13 | 146 pessoas; R$ 8,13 |
| Ticket real mensal | R$ 34,20 por pagamento / R$ 34,33 na foto | R$ 33,25; 176.2333 pessoas-mês; 242 pessoas |
| IA por pagante | R$ 1,45, exploratório, só 135 Woovi | R$ 1,21/pessoa-mês; PIX + cartão durante cobertura |
| Voz sem usuário | R$ 38,69 | R$ 38,69 |
| Base atual | 167 / R$ 5.733,30 na foto v10 | 192 observadas; R$ 6.557,33 equivalentes mensais |

### Renovação paga por mês de vida
Não soma percentuais PIX/cartão. Reúne pagamentos por pessoa, ordena a cobertura e separa retornos após mais de 37 dias sem cobertura. Uma troca no mesmo mês de vida não cria outra renovação. A entrada tem idade 0; mensalidades são agrupadas pelo mês de 30 dias arredondado desde a primeira mensalidade, com tolerância de 15 dias. Essa regra nova não é idêntica ao contador sequencial do lote 1.

Elegibilidade: máximo entre pagamento anterior +37 dias e fim da cobertura anterior +7 dias. Mês/ciclo de pagamento antecipado não vira mensalidade sucessiva fictícia. Retenção da aquisição exige primeiro ciclo mensal; anuais/trimestrais não entram nessa curva mensal, mas entram no estoque e ticket com normalização.

| Transição | Lote 1 PIX | RPC PIX | Lote 1 cartão | RPC cartão | RPC unida |
|---|---|---|---|---|---|
| Entrada → 1ª | 179/312 = 57,4% | 174/307 = 56,68% | 22/33 = 66,7% | 20/32 = 62,50% | 194/338 = 57,40% |
| 1ª → 2ª | 106/171 = 62,0% | 102/166 = 61,45% | 12/21 = 57,1% | 10/19 = 52,63% | 113/184 = 61,41% |
| 2ª → 3ª | 42/66 = 63,6% | 41/65 = 63,08% | 6/7 = 85,7% | 6/6 = 100,00% | 50/73 = 68,49% |
| 3ª → 4ª | 4/6 = 66,7% | 4/5 = 80,00% | 1/2 = 50% | 1/2 = 50,00% | 5/7 = 71,43% |

A RPC também devolve intervalo de Wilson 95% em cada transição. O último estágio tem apenas sete pessoas elegíveis; não sustenta cauda perpétua nem afirmação de melhores benchmarks.

Retornos: 6 pessoas / 7 pagamentos no histórico; 3 pessoas da turma de aquisição tiveram retorno separado da continuidade.

## Diferenças e grau de certificação
- **Visitas:** o filtro só na Previsão não trata `landing_exit` como interação; também recusa sid inválido e sessões de testes/campanhas gratuitas identificadas. O painel existente não foi modificado. Diferença líquida de três sessões humanas para o diagnóstico.
- **Anúncio:** exige fbclid/gclid ou meio pago, não considera uma UTM genérica suficiente. São 9.497 marcadas / 11.050 humanas. Marcador não é gasto, nem prova causalidade. Sem marcador não significa orgânico comprovado.
- **Funil:** PIX exige primeira entrada paga no livro-razão, vínculo de autorização/charge exato e sessão única. Não usa apenas `checkout_sessions.status`. Há diferença de 28 conversões para o diagnóstico anterior; não há reconciliação individual dessa diferença finalizada. Cartão histórico grava `invoice`, enquanto a entrada está em `weeklyPayments` como PaymentIntent; não existe ligação exata a uma sessão anônima em todos os casos. Logo taxa de cartão e taxa geral são null, não zero nem estimativa certificada. Nenhum writer foi alterado.
- **Preço:** o conjunto de novembro reproduziu 146 pessoas e R$ 1.187,40; mistura Essencial 72,60%, Direção 23,29%, Transformação 4,11%. Apenas a primeira aquisição conhecida, sem native, taster ou oferta gratuita.
- **Turmas/união:** os conjuntos brutos por meio reproduzem 312 entradas PIX e 33 cartão. Uma pessoa teve entrada nos dois meios; oito têm histórico pago nos dois meios. A referência de nove compartilhadas não foi reproduzida. A RPC informa aquisições anteriores no outro meio (2 PIX e 1 cartão, sem somar esses conjuntos como perdas), elimina origens anteriores e aplica elegibilidade do ciclo. Não forçou a contagem nove nem preservou contratos como pessoas distintas. O fechamento dessa diferença requer a consulta/conjunto exato do levantamento anterior.
- **Mês de vida:** diferenças para o lote 1 incluem origem global entre meios, ciclo mensal, agrupamento temporal em vez de contador de parcelas, cobertura e retorno. Não considero as diferenças individuais para cada célula integralmente reconciliadas. Os números da RPC são os resultados atuais dessa definição explícita, não uma confirmação irrestrita do diagnóstico.
- **Ticket:** R$ 33,25 é valor pago/ciclo ponderado por dias cobertos em novembro, incluindo descontos reais; não é R$ 34,20 por cobrança, nem receita prevista da foto de hoje. Uma pessoa é contada uma vez por dia. Dias parcialmente cobertos contam como dia no denominador; a resolução desta versão é diária, não segundos. Esse limite é informado para não chamar o cálculo de contabilidade exata.
- **Base:** a foto administrativa v10 continua 167. A RPC usa cobertura positiva até o instante atual, escolhe a evidência mais recente por pessoa, inclui contratos antigos de cartão no estoque e não exclui toda uma pessoa só por contratos simultâneos. O painel existente usa regras de contrato/vencimento, risco e duplicidade diferentes (`recurring-revenue.ts`). Isso confirma diferença de definição, mas não fecha reconciliação individual dos 25 a mais. Não usar o estoque observado como certificado igual ao painel.

Base observada por meio: PIX 148, cartão 44. Por mês de vida: 1: 72, 2: 43, 3: 46, 4: 18, 5: 1, 6: 1, 7: 4, 8: 4, 9: 2, 10: 1. A RPC devolve o cruzamento completo mês de vida × plano × meio.

Composição por status de perfil, apenas para auditoria (não decide pagamento): active 177, canceled 3, canceling 10, unresolved 2.

Identidade financeira: 718 chaves de pessoa no histórico; 282 sem perfil e 2 sem identidade além do contrato. E-mail único comprovado pode unir sem perfil; casos só por contrato continuam ressalva, não identidade certificada.

## Custos
Tarifas vêm de `system_config.ai_pricing` e câmbio de `usd_to_brl`; nenhum modelo/preço foi gravado. Entrada não cacheada = máximo(prompt − cache, 0); custo = entrada×tarifa + cache×tarifa + saída×tarifa, por milhão. Tokens são agrupados antes da precificação. Pagante exige log dentro de cobertura recorrente; cartão está incluído. Custos anteriores à conversão/fora da cobertura não entram silenciosamente na tarifa por pagante.

| Grupo em novembro | R$ | Chamadas |
|---|---:|---:|
| never_converted | R$ 120,79 | 12689 |
| paying | R$ 212,43 | 20652 |
| unattributed | R$ 94,56 | 1770 |
| uncovered | R$ 149,73 | 15971 |
| voice_allocation | R$ 38,69 | 1139 |

Nenhuma chamada sem tarifa nesta leitura. `unattributed` inclui a criação de cache sem usuário e não é atribuída automaticamente a um cliente. Voz sem user_id = rateio de R$38,69, não custo individual. Taxas Woovi/Stripe, impostos e fixos permanecem null para informação manual, nunca zero presumido.

## Atualização das fontes
Horário da chamada não substitui atualização de fonte. Eventos e tokens só têm data de registro, sem updated_at. Fotos do provedor mostram data real de coleta; a mais recente não esconde as antigas. Nenhuma foto foi atualizada por esta RPC.

| Fonte | Data/hora BRT devolvida |
|---|---|
| events | latest_record_at: 10/12/2026 23:43:12 |
| pricing | updated_at: 09/12/2026 15:48:59 |
| ad_spend | updated_at: sem registro |
| profiles | updated_at: 10/12/2026 22:55:02 |
| woovi_local | updated_at: 10/12/2026 18:40:30 |
| woovi_snapshot | latest_fetched_at: 10/12/2026 23:32:13; oldest_fetched_at: 08/10/2026 15:19:46 |
| stripe_snapshot | fetched_at: 10/12/2026 23:31:30 |
| token_usage_logs | latest_record_at: 10/12/2026 22:51:35 |
| woovi_subscriptions | updated_at: 10/12/2026 23:10:13 |

## Desempenho e testes
Três leituras reais autenticadas finais: 3200.939 ms internos / 3369.07 ms totais, 3278.624 ms internos / 3455.50 ms totais, 3197.167 ms internos / 3363.91 ms totais. **Alvo abaixo de 2 s não atingido.** A primeira implementação expirava; o plano de execução mostrou leituras repetidas e custo da janela grande. Agrupamentos, projeções e ajustes restritos à RPC reduziram o tempo, sem cache de valores fixos ou mudanças globais.

- Testes PostgreSQL em `tests/forecast-baseline.sql`, executados na migração0057: anon bloqueado, authenticated sem admin bloqueado, admin e service_role permitidos; RLS de leitura/escrita; edição admin/updated_at; mês normalizado e parcela≤total; nenhum gasto sintético permaneceu.
- Regras reais testadas com JSON sintético em memória: limite 37/38 dias, primeiro pagamento, desktop sem/com interação, saída sem interação, celular, campanha grátis, sid inválido, duas fontes/contratos da mesma pessoa, contrato antigo, desconto e retorno não contado como renovação.
- HTTP real final: anon RPC/tabela401; admin3×200; tabela de gastos vazia200.
- 14 testes Bun / 44 asserções passaram: custos, classificação de ajustes Stripe e regressões financeiras.
- Tipagem automática: build OK após migrações; nenhum arquivo de tela alterado. Não houve pagamento, mensagem, IA ou atualização manual de provedor.

## Registro de anúncios e guarda
`admin_forecast_ad_spend`: mês BRT (dia1 como chave), total em centavos, parcela de campanhas sem venda 0–total, observação≤500 caracteres, updated_at. RLS exclusiva de admin; authenticated tem grants mas não-admin não passa na política; anon sem grant; service_role autorizado para infraestrutura. Não há dados de clientes, nenhum gasto preenchido, nenhum cron. Guarda indefinida, fora da limpeza pessoal; não alterar o job29255.

Campanha gratuita permanece no custo global, mas sua parcela não calibra custo de aquisição paga. Sem gasto-base e sem atribuição completa, não há CAC de anúncios certificado.

## Arquivos e parada
Migrações0042–0058, tipos gerados, `tests/forecast-baseline.sql`, este relatório, política de dados, roadmap e regra no AGENTS.md. Nenhum arquivo protegido pelo escopo foi editado; tipos e metadados são gerados pela ferramenta.

Parei para conferência, sem lote3. Permanecem abertos: alvo de 2s; certificação do funil cartão/geral depende de vínculo histórico inexistente nas fontes lidas; reconciliação das 9 pessoas de antes contra as 8 atuais precisa da seleção anterior; reconciliação individual do estoque e diferenças de coortes ainda não concluída. Não chamar esses itens de certificados.

Para desligar: revogar EXECUTE da RPC para authenticated/service_role em nova migração e conservar o registro de anúncios. Nada novo roda automaticamente nem foi conectado à tela.
