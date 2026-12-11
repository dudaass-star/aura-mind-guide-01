# Previsão — lote 3: motor puro e conferência

## Entrega e escopo
Motor TypeScript sem RPC, banco, rede ou relógio corrente; entra a base agregada tipada e as premissas, sai uma projeção central e duas faixas de 12 meses. Adaptador separado recebe o contrato atual, sem buscar dados; uma futura foto diária pode substituir a origem sem alterar o motor. Não foi criada rotina diária nem alterada a RPC.

Não há tela, rota, menu, migração, função de backend, implantação ou publicação. Visão geral, churn, pagamentos, agentes, voz, crons e os arquivos pendentes de origem das vendas permanecem intactos. Metas/LTV/payback continuam no lote 5; interface no lote 4.

## Premissas da base conferida
Fixture exclusivamente de teste: resposta real agregada salva na conferência do lote 2, `calculated_at=2026-12-11T02:43:18.632689+00:00` (10/12, 23:43 BRT). Não é uma base fixa do produto, nem nova leitura em produção neste lote. O motor não usa a fixture; ela serve aos testes e exemplos.

- Funil: 19,5475% visita → checkout, setembro–novembro, n=11.050.
- Checkout → entrada: 146/745 = 19,5973%, novembro, **agregado, sem vínculo por sessão**, inclui PIX e cartão; editável. Não substitui conversão certificada da RPC.
- Sem marcador: 599 visitas/mês de novembro, aproximação de orgânico, não atribuição comprovada. Não escala com anúncios.
- Entrada média R$8,1329; mistura conjunta por plano e meio da própria base, normalizada a 100% depois de qualquer edição.
- Ticket de novas turmas: R$33,2483, 176,2333 pessoas-mês; inclui descontos reais. Ticket global editável; não inventa preço recorrente por plano. Base existente preserva receita equivalente de cada grupo.
- Renovação por vida: 194/338, 113/184, 50/73; cauda 5/7 com faixa Wilson de 35,89% a 91,78%, apenas no horizonte finito. Estimativas centrais não perpetuam essa amostra.
- Base inicial: 192 pessoas por vida × plano × meio, com aviso **base em reconciliação** frente às 167 da Visão geral; nenhuma alteração na RPC ou na Visão geral.
- IA: R$1,2054 por pessoa-mês; (R$120,7860 + R$149,7333)/146 = R$1,8529 por entrada não convertida. Multiplica apenas entradas × (1−r1), não todas as entradas.
- Rateio mensal: R$94,5602 + R$38,6943 = R$133,2546. Nunca também incluído na tarifa individual.
- Sem gasto registrado: CPV manual obrigatório com orçamento positivo. Com orçamento zero não exige CPV.
- Taxas por meio (% e fixa/cobrança), impostos sobre receita e fixos: não informados. Nenhum é preenchido automaticamente com zero.

Cada premissa carrega valor, origem, período, n, confiança e atualização verificável quando disponível. Todas as atualizações originais seguem no objeto de saída; ausência de horário não vira horário da simulação. `editPremise` permite alteração sem modificar o indicador original; `adaptBaseline` restaura o atual carregado.

## Calendário e interpretação
Dias civis BRT independentes do fuso do dispositivo. Entradas uniformes nos dias de cada mês: receita de entrada no D0, primeira cobrança recorrente no D7 (podendo cair no mês seguinte), seguintes no mesmo dia mensal com ajuste ao último dia do mês. Renovação altera sobrevivência por vida; r1 não se aplica novamente à base existente.

A RPC agregada não fornece datas individuais de vencimento da base, nem ciclo antecipado por grupo. Portanto, a base distribui a próxima renovação uniformemente no primeiro mês e envelhece por vida. Receita recorrente é reconhecida proporcionalmente aos dias de cobertura de cada ciclo; pessoas-mês usa dias cobertos/dias do mês. Ativos = cobertura no último dia do mês. Novos pagantes = primeira mensalidade efetivamente projetada no mês, não entrada × r1 instantânea.

`cashEquivalent` é separado e explicitamente mensal equivalente: não representa caixa real de anuais/trimestrais, pois a base não permite inferir datas/valores integrais. Cobertura já paga da base inicial gera reconhecimento, mas não cobrança duplicada. Sem extrapolação automática de retornos: a RPC já os separa da continuidade.

Orçamento B1×(1+g)^m; custo por visita Cref×(B/Bref)^log2(1+Y). Sem orçamento de referência registrado, o primeiro orçamento positivo do cenário serve de referência. Dobrar investimento com Y=20% aumenta CPV em 20%. Gasto registrado de campanhas sem venda é excluído da calibração do CPV, nunca apresentado como aquisição eficiente. O investimento informado do cenário permanece inteiro no custo global.

## Testes e desempenho
24 testes Vitest simulados, incluindo orçamento zero/ausente, orgânico, Y=0/Y>0, mistura, D7 cruzando mês, base envelhecendo, faixa finita, entrada sem conversão, lacunas, custos por meio, rateio único, imutabilidade, validação e desempenho. Comando: `bunx vitest run src/lib/forecast/forecast.test.ts --maxWorkers=2`.

Última medição registrada: **14,09 ms para 12 meses + as duas faixas**, com base real e investimento R$20.000, após uma execução de aquecimento. Teste exige <50 ms. Tempo local do sandbox, não promessa de mesma duração em todo dispositivo. Sem consulta à RPC e sem sua otimização.

## Exemplos solicitados
**CPV de R$1,00 e R$2,00 são hipotéticos**, não desempenho medido de anúncios. Orçamento R$20.000/mês fixo por 12 meses; g=0 e Y=0 como cenário explícito. Mesmos indicadores atuais nos dois exemplos.

Horizonte ilustrativo de meses completos: dezembro/2026–novembro/2027, usando a base atual como abertura do primeiro mês; não é previsão do restante de dezembro nem realizado. Valores fracionários representam expectativas; não arredondar pessoas antes das contas.

Custos conhecidos incluem investimento, IA individual, não convertidos e rateio mensal. **Resultado completo = não informado em todos os meses**, porque taxas, impostos e fixos não foram preenchidos. Saldo parcial = receita − custos conhecidos, não lucro. A receita inclui entradas e mensalidades reconhecidas; a faixa da cauda é calculada também para receita e custos.

### CPV hipotético R$1,00

| Mês | Visitas | Entradas | Novos pagantes | Ativos | Receita R$ | Custos conhecidos R$ | Saldo parcial R$ | Resultado completo |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| 2026-12 | 20.599,00 | 789,10 | 350,65 | 479,32 | 16.651,20 | 21.118,63 | -4.467,43 | Não informado |
| 2027-01 | 20.599,00 | 789,10 | 452,92 | 758,87 | 27.754,40 | 21.526,27 | 6.228,14 | Não informado |
| 2027-02 | 20.599,00 | 789,10 | 441,96 | 932,33 | 34.030,03 | 21.799,39 | 12.230,64 | Não informado |
| 2027-03 | 20.599,00 | 789,10 | 463,88 | 1.077,39 | 41.508,23 | 21.972,87 | 19.535,36 | Não informado |
| 2027-04 | 20.599,00 | 789,10 | 449,51 | 1.164,65 | 43.311,90 | 22.112,47 | 21.199,44 | Não informado |
| 2027-05 | 20.599,00 | 789,10 | 456,33 | 1.234,83 | 46.914,88 | 22.201,88 | 24.713,00 | Não informado |
| 2027-06 | 20.599,00 | 789,10 | 449,51 | 1.277,73 | 47.702,94 | 22.275,13 | 25.427,80 | Não informado |
| 2027-07 | 20.599,00 | 789,10 | 456,33 | 1.315,74 | 50.146,22 | 22.317,37 | 27.828,85 | Não informado |
| 2027-08 | 20.599,00 | 789,10 | 452,92 | 1.338,93 | 50.487,95 | 22.353,58 | 28.134,37 | Não informado |
| 2027-09 | 20.599,00 | 789,10 | 449,51 | 1.352,30 | 50.624,26 | 22.383,23 | 28.241,03 | Não informado |
| 2027-10 | 20.599,00 | 789,10 | 456,33 | 1.369,07 | 52.294,23 | 22.394,15 | 29.900,09 | Não informado |
| 2027-11 | 20.599,00 | 789,10 | 449,51 | 1.373,61 | 51.431,14 | 22.413,18 | 29.017,96 | Não informado |

Ativos no M12: central 1.373,61; faixa 1.025,63–2.095,29. Receita central nos 12 meses: R$512.857,39; saldo parcial acumulado: R$247.989,24. Não é resultado líquido.

### CPV hipotético R$2,00

| Mês | Visitas | Entradas | Novos pagantes | Ativos | Receita R$ | Custos conhecidos R$ | Saldo parcial R$ | Resultado completo |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| 2026-12 | 10.599,00 | 406,03 | 180,42 | 309,09 | 11.253,54 | 20.733,50 | -9.479,96 | Não informado |
| 2027-01 | 10.599,00 | 406,03 | 233,04 | 434,45 | 16.082,44 | 20.913,81 | -4.831,37 | Não informado |
| 2027-02 | 10.599,00 | 406,03 | 227,41 | 511,14 | 18.736,62 | 21.036,43 | -2.299,81 | Não informado |
| 2027-03 | 10.599,00 | 406,03 | 238,68 | 576,80 | 22.317,08 | 21.112,10 | 1.204,98 | Não informado |
| 2027-04 | 10.599,00 | 406,03 | 231,29 | 615,29 | 22.928,26 | 21.174,82 | 1.753,44 | Não informado |
| 2027-05 | 10.599,00 | 406,03 | 234,80 | 646,82 | 24.612,68 | 21.214,12 | 3.398,56 | Não informado |
| 2027-06 | 10.599,00 | 406,03 | 231,29 | 665,62 | 24.872,89 | 21.247,16 | 3.625,73 | Não informado |
| 2027-07 | 10.599,00 | 406,03 | 234,80 | 682,84 | 26.043,59 | 21.265,47 | 4.778,12 | Não informado |
| 2027-08 | 10.599,00 | 406,03 | 233,04 | 693,10 | 26.147,47 | 21.281,70 | 4.865,76 | Não informado |
| 2027-09 | 10.599,00 | 406,03 | 231,29 | 698,79 | 26.167,66 | 21.295,27 | 4.872,39 | Não informado |
| 2027-10 | 10.599,00 | 406,03 | 234,80 | 706,57 | 26.995,42 | 21.299,64 | 5.695,78 | Não informado |
| 2027-11 | 10.599,00 | 406,03 | 231,29 | 708,30 | 26.524,31 | 21.308,57 | 5.215,75 | Não informado |

Ativos no M12: central 708,30; faixa 527,73–1.103,26. Receita central nos 12 meses: R$272.681,96; saldo parcial acumulado: R$18.799,38. Não é resultado líquido.

## Arquivos e parada
`src/lib/forecast/types.ts`, `adapter.ts`, `engine.ts`, `forecast.test.ts`, `baseline.fixture.json`, `test-setup.ts`; configuração Vitest, dependências de teste, tipos de teste, este relatório, roadmap e AGENTS. Nenhum módulo está ligado à tela. Memória atualizada com a nova decisão do dono sobre foto diária futura.

Parado ao final do lote 3 para conferência. A reconciliação 192 × 167 fica a cargo da auditoria separada do dono. Custos manuais aguardam os valores reais. Foto diária depende de lote futuro aprovado, sem qualquer execução automática criada aqui.
