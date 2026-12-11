# Previsão — lote 5: conferência final

## Entrega
- Equilíbrio mensal e acumulado com resultado completo; sem custos, “não informado”. CPA por entrada e novo pagante usa somente o tráfego esperado de anúncio, não orgânico ou base inicial; é estimativa do funil, não atribuição certificada.
- LTV de receita e contribuição por pagante/entrada, com cauda baixa/central/alta. Pagante: 12 ciclos desde a primeira mensalidade. Entrada: D0 + r1 × recorrência; contribuição desconta taxas, impostos e IA, inclusive dos não convertidos. Nunca perpetua a cauda. Ausências preservam “não informado” e parcial “não é margem”.
- Payback de cada turma de anúncio: calendário do motor, 12 meses próprios, sem orgânico/base inicial/fixos/rateio. Inclui IA dos não convertidos. Não fecha: “mais de 12 meses”; sem custos: não informado e leitura parcial identificada.
- Sensibilidade +10% relativa de nove indicadores, um por vez, taxas até 100%, mistura normalizada e referência de investimento preservada. Comparação de resultado ou saldo parcial explicitamente rotulado.
- Meta reversa para ativos M12, resultado ou saldo parcial 12m. Ajusta um indicador, faz varredura limitada e refina por busca numérica; informa meta inviável e melhor valor aproximado encontrado. Taxas 0–100%, investimento/ticket até 10× o atual, CPV positivo entre máximo de R$0,01/1% do atual e 10×. Limites são explícitos, não causalidade comprovada.
- Cálculos pesados de turmas/sensibilidade/metas são acionados na própria tela e descartados quando premissas mudam. Aplicar meta não consulta nem grava dados.

## Verificações
- 52 testes Vitest sem rede passaram (30 de motor/adaptador, seis de fonte e 16 de insights); tipos do app/testes por `oj typecheck --noEmit -p tsconfig.app.json` e `oj typecheck --noEmit -p tsconfig.test.json` passaram. Compilação Vite passou em 18,07 s; motor com três faixas em 14,26 ms. Gerador de sitemap não executado, para preservar escopo. Avisos existentes de CSS/Browserslist/chunks não impedem compilação.
- Prévia com sessão admin, 1280×1800, 393×852 e 320×852: carregamento, aviso de CPV ausente, LTV, cálculo de turmas, tabela de nove sensibilidades, meta alcançável/inviável e aplicação da meta conferidos; sem transbordamento, tabelas rolam no cartão. Uma RPC na conferência bem-sucedida, sem gravações administrativas.
- Uma tentativa inicial de leitura falhou; diagnóstico posterior e conferências completas retornaram 200. Uma espera auxiliar por resposta também venceu enquanto a tela ainda carregava; a conferência final passou aguardando o conteúdo visível, sem alterar limites da RPC. A RPC permanece lenta e intacta; foto diária continua futura.
- Testes cobrem LTV com taxas conhecidas, cauda finita, contribuição incompleta, CPA sem orgânico, payback com IA de não convertidos, equilíbrio acumulado, +10% isolado, custo maior, metas alcançáveis/inviáveis e limites.

## Exemplo hipotético
Base viva de 189 pessoas na leitura desta conferência. R$20 mil/mês, crescimento 0%, escala 0%, CPV **hipotético** R$1, outras premissas atuais, taxas/impostos/fixos vazios.

| Indicador | Hipótese |
| --- | ---: |
| Ativos M12 | 1.373,2 |
| Receita 12m | R$511.320,45 |
| Saldo parcial 12m — não é lucro | R$246.511,77 |
| CPA por entrada de anúncio | R$26,10 |
| CPA por novo pagante de anúncio | R$45,48 |
| Payback completo de todas as turmas | Não informado |
| Payback parcial das turmas — não é margem | 2 meses |
| LTV receita/pagante: baixa / central / alta | R$75,48 / R$100,92 / R$151,64 |
| LTV receita/entrada: baixa / central / alta | R$51,46 / R$66,06 / R$95,17 |
| LTV contribuição/pagante ou entrada | Não informado |
| Parcial central/pagante — não é margem | R$97,26 |
| Parcial central/entrada — não é margem | R$63,17 |

Meta de **1.500 ativos M12**, ajustando só investimento: aproximadamente **R$21.904,90/mês** nesta hipótese. Meta de 100 mil ativos ajustando só r1: inviável; melhor valor encontrado 100%, cerca de 2.390,5 ativos. Resultado/equilíbrios completos não informados por custos ausentes. Não é promessa de resultado.

## Escopo e encerramento
Somente frontend: módulo puro `insights.ts`, testes, `ForecastInsights.tsx`, integração em `AdminPrevisao`/`ForecastResults`, documentação e roadmap. Política da tabela administrativa do lote 4 permanece válida e inalterada. Nenhuma migração, mudança da RPC, função implantada, publicação, provedor, IA, pagamento ou alteração nas áreas protegidas.

Lote 5 encerrado para conferência. A publicação não foi autorizada; foto diária permanece futura.