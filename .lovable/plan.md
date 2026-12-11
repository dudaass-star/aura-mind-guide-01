# Previsão — auditoria primeiro, simulador depois

## 1. Escopo e condição para avançar

Adicionar **Previsão** ao grupo Negócio, em `/admin/previsao`, com simulação local de 12 meses. Primeiro certificar a base; indicadores incompletos aparecem sem valor, não como zero. Nenhuma tela deve transformar aproximação em dado confirmado.

Auditoria de leitura realizada em 11/12/2026 UTC, ainda 10/12 BRT. Consultados código, definição vigente de `admin_page_metrics`, políticas, fotos financeiras e SQL independente sobre tabelas. Os resultados abaixo são conferidos, mas a retenção consolidada e o custo por cliente ainda têm lacunas. O lote 1 deve resolvê-las ou declarar sua cobertura antes da tela.

## 2. Auditoria: variáveis, fontes e valores

Períodos: aquisição set–nov/2026, últimos três meses completos; preços de entrada nov/2026; retenção turmas ago–out, somente transições maduras; estoque na última foto; custos nov/2026. Dezembro parcial não será extrapolado silenciosamente. Corte proposto: **01/08/2026 BRT** para novas turmas; clientes antigos pagos permanecem no estoque inicial, identificados como legado.

| Variável e fórmula | Fonte/campos e SQL conferido | Amostra, exclusões e confiança |
|---|---|---|
| Visitas mensais | `checkout_funnel_events.anon_session_id,step,meta,created_at`; primeira landing por sessão/mês. Fotos `admin_page_metrics_daily`, type landing: set 3.951, out 3.247, nov 4.208 humanos; checkouts 757/658/745; pagos 137/132/117. Todos os dias cobertos, versão 1. | São **visitas/sessões**, não pessoas únicas entre dispositivos. Confiança média: navegador informa os eventos. |
| Tráfego automático | SQL próprio excluindo 1920×1080 sem interação efetiva, sem considerar `landing_exit` interação: humanos 3.702/3.161/4.190; retirados adicionais 249/86/18. Média 3.684/mês, 11.053 sessões. | A regra vigente considera qualquer evento além de landing/ad interação, inclusive saída. Nova definição só na Previsão; preservar painel atual. Não excluir toda tela 1920×1080. |
| Parcela de anúncio | SQL com fbclid/gclid ou utm_medium pago: 3.110/2.783/3.585 visitas após filtro; 9.478/11.053 = 85,75%. | Média dos três meses ponderada, não média das taxas. Marcador indica origem provável, não investimento comprovado; desconhecido separado de orgânico. Confiança média. |
| Visita → checkout | `page_view` na mesma sessão: 2.160/11.053 = 19,54% após filtro; novembro 745/4.190 = 17,78%. | Não usar form_submit, prewarm ou abertura do PIX como abertura do checkout. Excluir sessões indisponíveis, testes e canais gratuitos quando identificáveis. Média. |
| Checkout → entrada paga | Fotos de landings: 386/2.160 = 17,87%. PIX: 368/739 aberturas de modal = 49,80%; cartão: 18/96 montagens = 18,75%. | Os denominadores por meio são etapas diferentes, não toda abertura de checkout. PIX liga checkout único e completed; cartão da foto é montagem + retorno, **não prova de pagamento**. Taxas por meio ficam provisórias até conciliação. Não misturar todas as telas com landings. |
| Preço médio de entrada e planos | Nov: Woovi, primeira entrada composta por pessoa: Essencial 101×6,90; Direção 32×9,90; Transformação 5×19,90. Stripe weeklyPayments succeeded: 5×6,90; 2×9,90; 1×19,90. Total observado 146 entradas, R$1.197,20; média R$8,20; mistura 72,60%/23,29%/4,11%. | 138 pessoas Woovi + 8 pagamentos Stripe; deduplicação entre provedores é requisito do lote 1. Não incluir taster, native sem entrada ou renovação. Confiança média, não certificada entre provedores. |
| Retenção por vida | `woovi_charges.kind,status,paid_at,value_cents,raw_payload` + parcelas COMPLETED em `admin_billing_provider_snapshots.installments`; pessoas via `woovi_subscriptions.user_id` → profiles.id/user_id ou email único. | 308 entradas mensais compostas ago–out: 49/141/118 por turma. Consolidação ainda não certificada: ver seção 3. Não usar cycle_index local diretamente. |
| Ticket mensal real | Foto `admin_metrics_daily`: 167 pagantes, R$5.733,30 recorrentes, conciliação completa, versão 10; divisão R$34,33. | Uma foto diária disponível. É ticket de receita recorrente conciliada, não caixa mensal realizado. Ticket realizado será mensalidades positivas líquidas de descontos / pessoas-mês cobertas, separando ciclos antecipados. Confiança média no estoque; realizado ainda pendente. |
| IA variável | `token_usage_logs` + `system_config.ai_pricing/usd_to_brl`; entrada sem cache × tarifa + cache × tarifa + saída × tarifa, por milhão; câmbio 5,10. Nov: texto R$577,51, 51.082 chamadas. | Recorte exploratório de 135 clientes Woovi cobrados no mês: R$195,62 de texto, R$1,45/cliente. **Não é custo certificado por pagante ativo**: falta incluir cartão e exposição em pessoas-mês; separar grátis, aquisição, operação e conteúdo. |
| Voz variável | Preço inworld/aura US$25/1M caracteres; aura-tts registra caracteres em prompt_tokens. Nov: R$38,69, 1.139 chamadas. | As 1.139 chamadas estão sem user_id. Não atribuir a pagantes nem somar de novo ao texto; rateio manual explicitado até existir vínculo. Nenhuma mudança no TTS. Baixa confiança por cliente. |
| Taxas PIX/cartão | Valores brutos existem nas cobranças/fotos; não foi localizada fonte local conciliável de tarifa efetiva por transação. | Campos manuais separados: percentual + tarifa fixa por cobrança, por meio. Não inventar tabela do provedor nem consultar APIs no simulador. |
| Impostos, custos fixos, anúncios | Manuais: alíquota/base tributável, custos mensais em reais e investimento. SQL não encontrou tabela de gasto publicitário. | Sem valor atual conferível: mostrar “não informado”, nunca zero assumido. Modelos não precificados também não custam zero. |
| Outras premissas necessárias | Base inicial por mês de vida/plano/meio, mistura mensal/anual, cobertura paga, aquisição orgânica, custo por visita/venda de anúncio, sazonalidade, atraso D+7, crescimento do investimento, efeito de escala, retenção da cauda e custos das entradas não convertidas. | Fontes financeiras acima para base/cobertura/mistura; sazonalidade, crescimento, escala e custos sem vínculo são premissas manuais. Valor atual de escala/cauda não comprovado; nenhum preenchimento fictício. |

## 3. Retenção: comparação e certificação obrigatória

A conta do dono é referência de conferência, não resultado já reproduzido:

| Transição | Referência | SQL usando somente foto oficial Woovi, mesma seleção de entradas |
|---|---|---|
| Entrada → 1ª | 181/308 = 59% | 174/308 = 56,49% |
| 1ª → 2ª | 111/181 = 61% | 110/174 = 63,22% |
| 2ª → 3ª | 44/74 = 59% | 45/71 = 63,38%, ago/set |
| 3ª → 4ª | 7/9 = 78% | 8/10 = 80%, agosto |

Essas fotos isoladas não são a base final: deixam pagamentos locais de fora e números de parcelas reiniciam na troca de contrato. Encontrados **153 pagamentos com índice local diferente do oficial** e três registros cycle de R$6,90. Somar fontes ou usar seus índices brutos produz mensalidades duplicadas/incompatíveis com a idade. Ainda não foi provada a diferença individual dos sete clientes da primeira transição; não atribuir a uma campanha por suposição.

Lote 1: construir leitura canônica sem alterar dados. Deduplicar pelo E2E e aliases oficiais exatos, verificar associação única ao contrato/pessoa, tomar o maior valor apenas entre representações do **mesmo pagamento**, classificar entrada/ajuste/mensalidade e unir contratos da pessoa. Nunca deduplicar só por valor/data. Ordenar cobertura de cada mês de vida, não o contador do contrato. Mostrar retorno após interrupção à parte, não como nova aquisição nem sobrevivência contínua.

Maturidade: elegíveis somente após vencimento da próxima mensalidade + janela de 7 dias; excluir censura à direita do denominador. Comparar também turmas completas para reproduzir a conta do dono. Mostrar n/N, janela, cobertura e intervalo de Wilson; 4º mês e cauda recebem aviso forte.

Cartão **tem fonte**: foto stripe:billing com 323 contratos, 865 faturas e 188 pagamentos semanais. SQL exploratório de entradas pagas com trial por contrato: ago 5/4/3/2/1, set 16/10/4/4/1, out 12/8/6/2/0 (entrada/1ª/2ª/3ª/4ª). Incluir após unir pessoas e excluir linhas de prorrata, fatura zero e legado; não usar esses totais de contrato como retenção por pessoa.

Churn atual permanece: **“Cancelamentos recorrentes confirmados no mês”** (perdas comprovadas / recorrentes no início + quem converteu no mês). Ao lado, **“Renovação paga por mês de vida”**. O primeiro mede saída contratual no calendário; o segundo mede sobrevivência econômica das turmas e alimenta a previsão. Não são 15–20% versus 40% da mesma base. Inadimplência sem cancelamento pode não entrar no primeiro e faltar no segundo.

## 4. Contaminações e efeito confirmado

- Gratuidade: OlaAuraLALDegust 173 pessoas/2 marcadores de conversão (1,16%); degustacao 11/0, movimento 8/0, campaignname 2/0, meta_ads_test 1/0. Total 195 pessoas e 2 marcadores, não duas entradas pagas: SQL não encontrou entrada Woovi nesses dois perfis. Os nomes não apareceram nas sessões de landing set–nov pelo filtro consultado; não subtrair 173 visitas ou inventar vínculo. Segregar gasto, leads, custos e eventuais pagamentos comprovados desta turma.
- Taster: 42 ofertas, 19 pagas, R$131,10, zero converted_subscription_at. Receita avulsa separada; não 19 vendas recorrentes nem retenção zero misturada à aquisição principal.
- Demo: 16 convites ligados a um perfil, três perfis demo; três emails internos e dois E2E, conjuntos sobrepostos. Exclusão por união, não soma. Nunca confundir convite com cliente.
- Desconto: foto Woovi confirma um pagamento R$20,93 e um R$19,90; Stripe três faturas R$19,90 e duas R$9,90 (estas exigem classificação, podem ser ajuste). Preservar descontos efetivamente pagos no ticket; não contar oferta enviada como receita. Lite/base/winback separados na mistura.
- Native: **62 contratos sem entrada**, 45 identidades pelo vínculo exploratório; prefixos 36 checkout, 9 offer, 15 reauthorize, 1 recovery_replace, 1 ausente. Não tratar todos como reativação pelo nome native: classificar histórico pago anterior. Zero entradas comprovadas neste conjunto; manutenção/retorno não são vendas novas.
- ATIVA: 193 contratos; teste por última cobertura oficial vencida há sete dias encontrou 29; por última data de pagamento, 30; filtro de parcelas ainda ACTIVE/SCHEDULED só encontrou 2. Não reproduziu os 31 citados: fechar definição e vínculo no lote 1. Status de mandato/perfil não prova pagamento; excluir cobertura vencida da base econômica, mantendo atraso sinalizado.
- active: 315 perfis versus 167 pagantes da foto, diferença bruta 148, não 148 casos todos gratuitos. Referência 168/R$5.763,20 difere em uma pessoa/R$29,90; horário/foto distintos, sem causa individual confirmada.
- Stripe grátis: 295 faturas paid de valor zero, 293 subscription_create e duas update; subtotal zero em todas. Zero faturas com total_discount_amounts positivo; uma assinatura cancelada antiga tem referência de desconto. **Não confirmado cupom 100%**. Excluir zero do pagamento, não supor que todo trial foi grátis.
- Outros: 21 pagamentos Asaas e dois Inter no histórico; código Inter contém concessão de trial grátis por mandato. Uma mensagem menciona dias gratuitos (um cliente); 22 perfis têm marca de reativação. Isso não prova extensão de acesso. Conferir concessões por cobertura/contrato, sem ler texto pessoal na tela. Acesso manual sem pagamento fica fora; quantificar casos por evidência no lote 1.

## 5. Anúncios: mínimo persistente

Registro mensal administrativo: mês BRT, valor em centavos e observação; acrescentar **parcela do valor destinada a campanhas sem venda** (0 até total). Necessária para não chamar gasto de degustação de aquisição de venda; não criar cadastro de campanhas. Campos não preenchidos permanecem desconhecidos.

Mostrar gasto total e gasto de aquisição. Custo atribuído por entrada = gasto de aquisição / novas entradas comprovadamente atribuídas a anúncio. Sem atribuição exata, mostrar somente custo misto = gasto / todas as vendas elegíveis, com rótulo; não chamar de CAC de anúncios. Outubro gratuito mantém seu custo no resultado global, fora da calibração do custo por venda recorrente. As duas conversões só entram na trilha gratuita se comprovadas financeiramente.

## 6. Simulação e apresentação

Premissas → projeção → metas → auditoria. Campos com valor atual, fonte, período, amostra, confiança, editado/atual e “Voltar ao atual”; cenário só em memória, sem salvamento adicional.

Orçamento B[m]=B[1]×(1+g)^(m−1). Escala: custo por entrada C[m]=C[ref]×(B[m]/B[ref])^log2(1+Y); dobrar investimento aumenta custo em Y%, não Y pontos percentuais. Sem orçamento de referência informado, não calibrar automaticamente. Aquisição orgânica separada; funil por meio e mistura com soma 100%. Não aplicar CPA e conversões duas vezes.

Motor por turmas, plano e meio, calendário BRT: entrada D0, primeira mensalidade D7, demais mensais; retenções condicionais r1/r2/r3/r4+, não churn único. Base existente entra por idade e cobertura auditadas; base de idade desconhecida requer premissa explícita, não repetição de 167 indefinidamente. Ciclos antecipados distinguem caixa e receita mensal equivalente; sem essa regra, não projetar anual como cobrança mensal.

Tabela/gráfico dos 12 meses: entradas, primeiras mensalidades, pagantes no fechamento, receita de entrada/renovação, anúncios, IA/voz/outros variáveis, taxas, impostos, fixos, resultado mensal/acumulado. Custos das entradas não convertidas também entram. Filtro “com base atual / somente novas turmas”; não arredondar pessoas antes das contas.

Resumo: pagantes mês 12, receita/resultado em 12 meses, equilíbrio mensal e acumulado, custo por entrada e por primeiro pagante, payback por turma. LTV por pagante e por entrada inclui margem de contribuição; mostrar horizonte de 12 meses e faixa de cauda, não perpetuidade comprovada. LTV entrada = contribuição inicial + r1×LTV recorrente. Sem dados de cauda, faixa editável com incerteza, não assumir 78% para sempre.

Metas: efeito relativo de +10% em cada indicador isolado (taxas limitadas a 100%; mistura renormalizada; aumento de custo piora resultado). Meta reversa para pagantes ou resultado do mês 12, variando um indicador dentro dos limites e mostrando alvo inviável. Sem prometer causalidade ou que melhorar tudo é simultaneamente realizável.

## 7. Técnica, lotes e limites

Uma RPC nova `admin_forecast_baseline`, STABLE SECURITY DEFINER, search_path fixo, guarda has_role admin/service_role e EXECUTE revogado de PUBLIC/anon. Só agregados, versão e cobertura, nenhuma chamada a provedor, IA ou escrita. Uma migração aditiva para RPC e tabela de gasto com RLS/grants exclusivos de admin; nenhum ajuste em tabelas financeiras. Tabela de gasto sem dados de clientes; documentar guarda fora da limpeza pessoal, sem tocar crons.

Arquivos propostos: nova página AdminPrevisao, módulos próprios de auditoria/forecast, componentes em admin/forecast, entrada em App.tsx/AdminSidebar.tsx; testes próprios, docs/admin/politica-dados.md e roadmap. Não alterar métricas existentes nem arquivos do lote 4 de origem. A origem atual tem zero checkouts preenchidos: não depender dela para reconstruir passado.

| Lote | Entrega e condição de conferência | Esforço estimado |
|---|---|---|
| 1 | Auditoria reprodutível, SQL por variável, conciliação das divergências, efeitos antes/depois e cobertura; sem tela | 8–12 h |
| 2 | RPC agregada + registro mínimo de anúncios; testes de acesso/admin/anon e compatibilidade com guarda | 8–12 h |
| 3 | Motor puro, calendário, base, retenção, escala, caixa e custos; testes simulados de cada regra | 6–10 h |
| 4 | Tela, campos, retorno ao atual, tabela/gráfico e avisos; conferência visual | 6–10 h |
| 5 | Sensibilidade, metas reversas, LTV/faixas/payback e revisão integrada | 6–10 h |

Total 34–54 horas de esforço técnico, não prazo automático nem estimativa de créditos. **Pausa ao final de cada lote**. Dados incompletos não liberam preenchimento automático; o dono aprova premissas manuais.

Testar mudanças de contrato/pessoa, E2E duplicado/ambíguo, grátis/demo/taster, descontos, censura, atraso, cartão, ciclos, D7 em virada de mês, orçamento zero, escala ao dobrar, soma de mistura, custos não informados, cauda e meta inviável. Build/checks e visual em 1280/393/320 após construção; sem formulário real, pagamento, envio ou IA.

Nada publicado sem aprovação. RPC/migração só após aprovação do lote correspondente, sem implantar funções. Reversão: retirar menu/rota e revogar execução da RPC; conservar registro de gasto, sem apagar dados. Pagamentos, webhooks, agentes, TTS, micro-agentes, crons, ai_model, templates, DisputasPixPanel e os cinco arquivos pendentes de origem ficam intactos.
