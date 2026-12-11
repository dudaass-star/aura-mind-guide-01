# Previsão — lote 4: conferência final

## Ajustes finais (11/12/2026)
- Padrão de “volta a autorizar”: `rejected_only_rate`, 15/119 = 12,605%; n=119, período histórico retornado pela RPC e confiança baixa. Rótulo: “medido nas autorizações rejeitadas; cancelamentos sem histórico”. Taxa nula usa 0 conservador.
- Base sem autorização: primeira renovação usa somente volta a autorizar, sem multiplicar pela renovação por vida. Nas seguintes, curva normal. Cobertura já paga é preservada.
- Reconciliação conferida pelo dono: 189 = 158 + 24 sem autorização + 6 vencidas pelo vencimento + 1 duplicado. Na leitura de 00h27 BRT, base viva passou a 188 = 158 + 23 + 6 + 1; dois sem perfil continuam fora. Não há valores fixos na tela.

## Verificações
- 36 testes Vitest sem rede passaram (30 motor/adaptador, seis fonte/validações). Incluem reautorização 0 e 1, padrão histórico, negativos, percentuais inválidos, mês inválido e campanhas sem venda acima do total. Motor com faixas em 15,80 ms.
- Tipos do app e dos testes passaram com `oj typecheck --noEmit -p tsconfig.app.json` e `oj typecheck --noEmit -p tsconfig.test.json`. O ambiente exige esse verificador no lugar de `tsc`; não foi executado `tsc`. Configuração de testes inclui `vite/client` para reconhecer as variáveis de ambiente, sem contaminar os tipos do app.
- Compilação Vite passou. Executada diretamente, sem prebuild de sitemap para preservar o escopo. Avisos existentes de imports CSS, Browserslist e tamanho de chunks não impedem a compilação.
- Sessão admin real: carregamento visível, 1280×1800, 393×852 e 320×852 sem transbordamento; tabela rola dentro do cartão; aviso de custo ausente, simulação e retorno ao atual conferidos. Uma chamada à RPC. Nenhum gasto/custo salvo nesta conferência.
- Política de dados documenta a tabela administrativa de custos: sem dado pessoal, fora da limpeza pessoal, sem cron. Testes anteriores de acesso estão preservados nas migrações já aplicadas.

## Exemplo hipotético, não promessa
Base consultada às 00h27 BRT. R$20 mil por mês, crescimento 0%, escala 0%, custo por visita **hipotético** R$1; demais premissas atuais, taxas/impostos/fixos vazios.
- Ativos no mês 12: **1.373,2**.
- Receita reconhecida em 12 meses: **R$511.232,37**.
- Saldo parcial em 12 meses: **R$246.427,22 — não é lucro**.
- Resultado completo: não informado, pois faltam custos. Cálculo local pelo motor real, não compra nem pagamento de teste.

## Escopo
Somente frontend, testes e documentação nesta retomada. Nenhuma migração nova, função implantada, publicação, otimização da RPC ou mudança nas áreas protegidas. Arquivos: adaptador, motor, página Previsão, testes de motor/fonte, configuração de testes, relatório e roadmap. Política da tabela administrativa permanece documentada.

Lote 4 encerrado para conferência. Metas/LTV/payback aguardam lote 5; foto diária fica futura.
