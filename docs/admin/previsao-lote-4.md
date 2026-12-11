# Previsão — lote 4: conferência

## Entrega
- `/admin/previsao`, no grupo Negócio: carregamento da base, premissas com fontes/períodos/amostras/confiança/atualização, retorno individual e geral ao atual, tabela e gráfico de 12 meses com faixa da cauda.
- Investimento fixo/crescente, escala e custo por visita explícito. Sem investimento ou CPV informado não se inventa cenário. Resultado depende dos custos completos; saldo parcial está marcado como “não é lucro”.
- Registro administrativo de anúncios e custos salvos. Nenhum dado de cliente novo. A consulta está isolada em `source.ts`; simulação local não repete a RPC, inclusive após salvar.

## Base viva e ressalvas
Consulta real em 11/12/2026, aproximadamente 00h21 BRT: 189 pessoas na Previsão, 158 na foto da Visão geral. Esses valores não são constantes da tela.

- Base paga bruta: 191; dois sem perfil excluídos. PIX de R$6,90 com cobertura anual não comprovada e cartão anual sem perfil não foram reclassificados sem evidência.
- 165 com autorização normal, 24 sem autorização: 18 rejeitadas, duas canceladas, um cartão sem contrato vivo, três outros estados.
- Seis PIX com cobertura encerrada pela regra de vencimento da Visão geral, mas ainda cobertos pela regra de pagamento. Uma pessoa tem contratos vivos simultâneos. São diagnósticos com possível sobreposição, não parcelas independentes de uma equação; horários e unidade pessoa/contrato também diferem. A tela não força as bases a coincidirem.
- “Volta a autorizar” começa em 0 conservador não medido. A amostra auxiliar contém 119 rejeições maduras e 15 recuperações; não representa cancelamentos sem data histórica confiável e por isso não vira taxa padrão geral.
- Cobertura já paga é preservada; reautorização é aplicada uma única vez na próxima renovação, além da taxa por vida.
- RPC em cerca de 4,1 s, sem otimização, conforme escopo. Foto diária permanece futura.

## Validação nesta retomada
- 33 testes Vitest passaram: 28 de motor/adaptador, cinco de fonte/custos/gastos. Motor de 12 meses com faixas em 17,83 ms na execução registrada, abaixo de 50 ms.
- `oj typecheck -b --noEmit` passou; ferramenta de tipos permitida pelo ambiente em substituição ao `tsc`. Configuração de testes permanece separada. Entradas automáticas de compilação: `build OK` após os ajustes.
- Navegador administrativo real: 1280×1800, 393×852 e 320×852, sem transbordamento da página; tabela rolável interna com 12 linhas mensais. Link ativo do menu, cálculo com R$20 mil/CPV R$1, retorno por campo e geral conferidos. Uma chamada à RPC durante todo o teste.
- Formulários de custos e anúncios exercitados com gravações interceptadas. Nenhuma gravação real de teste. Ambas as tabelas administrativas continuam vazias.
- Bloqueio anônimo real HTTP 401 na RPC e nas duas tabelas. RLS/grants conferidos por consulta: políticas exclusivas de admin autenticado, service role autorizado. Testes transacionais de usuário comum/admin/service role estão nas migrações aditivas já aplicadas; não foram repetidos com criação de contas nesta retomada.
- Sem erros de execução no navegador. Precisão monetária ajustada para centavos; datas financeiras usam atualizações retornadas pelas fontes, não data inventada.

## Escopo e conferência
Nesta retomada não houve migração, implantação de função, publicação, mudança em pagamentos/webhooks/agentes/crons, Visão geral/churn, ConversionTab ou trabalho de origem de vendas. As migrações administrativas e a correção da RPC já estavam aplicadas no início da retomada.

Arquivos alterados nesta retomada: `ForecastField.tsx`, `adapter.ts`, `source.ts`, testes de forecast/fonte, política de dados, relatório e roadmap. Rota, menu, página e componentes restantes fazem parte do commit anterior do lote 4.

Lote 4 encerrado para conferência do dono. Metas, LTV e payback aguardam autorização do lote 5; foto diária não foi implementada. Não publicar sem aprovação.