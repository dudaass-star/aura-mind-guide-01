# Previsão — auditoria primeiro, tela depois

## 1. Escopo

Adicionar **Previsão** ao grupo Negócio, em `/admin/previsao`: simulação local de 12 meses, indicadores editáveis e metas. Primeiro certificar a base; lacunas aparecem como “não informado”, nunca zero ou número inventado.

Auditoria de leitura realizada em 11/12/2026 UTC, ainda 10/12 BRT: código, SQL independente, definição vigente da RPC de páginas, políticas e fotos financeiras. Os números abaixo foram consultados; retenção consolidada e custo por pagante ainda não estão certificados. Essas divergências são o primeiro lote, antes da tela.

## 2. Variáveis e auditoria atual

Períodos propostos: aquisição set–nov/2026; preços/custos novembro; retenção turmas ago–out com transições maduras; estoque na última foto. Corte de novas turmas: **01/08/2026 BRT**. Pagantes antigos continuam na base inicial, separados como legado; dezembro parcial não vira mês completo.

| Variável / fórmula | Fonte e valor conferido por SQL | Amostra, exclusões e confiança |
|---|---|---|
| Visitas mensais | `checkout_funnel_events.anon_session_id,step,meta,created_at`: primeira landing por sessão/mês. `admin_page_metrics_daily`, landing, v1: humanos set/out/nov 3.951/3.247/4.208; checkout 757/658/745; pagos 137/132/117. Cobertura diária completa. | Visitas, **não pessoas únicas** entre dispositivos; confiança média. |
| Automação | SQL sem contar `landing_exit` como interação: humanos 3.702/3.161/4.190; mais 249/86/18 suspeitos retirados; média 3.684/mês. | Regra vigente considera saída como interação. Só Previsão usa definição nova; preservar números atuais. Excluir 1920×1080 sem interação efetiva, não toda tela desse tamanho. |
| % anúncio | fbclid/gclid ou utm_medium pago: 3.110/2.783/3.585 após filtro; 9.478/11.053 = 85,75%. | Marcador de anúncio não comprova gasto; desconhecido separado de orgânico. Média. |
| Visita → checkout | `page_view` na mesma sessão: 2.160/11.053 = 19,54%; novembro 745/4.190 = 17,78%. | Sem prewarm/form_submit. Excluir testes, sid indisponível e grátis identificáveis. Média. |
| Checkout → entrada | Fotos: 386/2.160 = 17,87%. PIX 368/739 modais = 49,80%; cartão 18/96 montagens = 18,75%. | Etapas por meio **não são toda abertura de checkout**. PIX liga checkout único completed; cartão usa montagem + retorno, não prova pagamento. Taxas por meio provisórias até conciliação, sem misturar landings e demais telas. |
| Preço/mistura de entrada | Nov, Woovi: 101 Essencial×6,90; 32 Direção×9,90; 5 Transformação×19,90. Stripe weeklyPayments succeeded: 5/2/1 nos mesmos preços. Total observado 146, R$1.187,40; média R$8,13; mistura 72,60%/23,29%/4,11%. | 138 pessoas Woovi + 8 pagamentos Stripe; validar união entre provedores. Excluir taster, native sem entrada e renovação. Média. |
| Retenção por vida | `woovi_charges.kind,status,paid_at,value_cents,raw_payload` + `admin_billing_provider_snapshots.installments`; contrato em `woovi_subscriptions`; pessoa via profiles.id/user_id ou email único. | 308 entradas mensais compostas ago–out, turmas 49/141/118. Não usar cycle_index local; pendente de certificação, seção 3. |
| Ticket/base atual | `admin_metrics_daily`: 167 pagantes, R$5.733,30 recorrentes, conciliação completa, v10; ticket R$34,33. | Uma foto diária. É ticket recorrente conciliado, não caixa realizado. Ticket real = mensalidades positivas após descontos / pessoas-mês cobertas; normalizar antecipados. Estoque: média; realizado: pendente. |
| IA | `token_usage_logs` + `system_config.ai_pricing/usd_to_brl`: tokens sem cache×tarifa + cache×tarifa + saída×tarifa, por milhão; câmbio 5,10. Nov: texto R$577,51, 51.082 chamadas. | Recorte exploratório de 135 clientes Woovi cobrados: R$195,62, R$1,45/cliente; não custo certificado de ativo. Incluir cartão/exposição em pessoas-mês e separar grátis, aquisição, operação/conteúdo. |
| Voz | `aura-tts` grava caracteres em prompt_tokens; tarifa inworld/aura US$25/1M. Nov R$38,69, 1.139 chamadas. | Todas sem user_id: não atribuir automaticamente a pagantes; rateio manual explícito. Não somar voz novamente ao texto. Baixa. |
| Taxas de pagamento | Cobranças/fotos têm valores brutos; não localizada tarifa efetiva conciliável por transação. | Manual por meio: percentual + valor fixo por cobrança. Sem tarifa inventada/API no simulador. |
| Impostos/fixos/anúncios | Manuais: alíquota/base tributável, custos mensais e orçamento. SQL não encontrou tabela de gasto publicitário. | Sem valor atual; obrigatório informar para resultado completo. Modelos sem preço não têm custo zero. |
| Outras premissas | Base por idade/plano/meio, cobertura, mistura mensal/anual; orgânico, sazonalidade, atraso D7, crescimento de anúncios, escala, cauda, custo de entrada não convertida. | Base/mistura/cobertura das fontes financeiras; demais manuais quando não comprováveis. Crescimento, escala e cauda não têm valor observado certificado. |

## 3. Retenção: conferir a conta do dono antes de usar

| Transição | Referência do dono | SQL só da foto oficial Woovi, mesma seleção de entradas |
|---|---|---|
| Entrada → 1ª | 181/308 ≈59% | 174/308 =56,49% |
| 1ª → 2ª | 111/181 ≈61% | 110/174 =63,22% |
| 2ª → 3ª | 44/74 ≈59% | 45/71 =63,38%, ago/set |
| 3ª → 4ª | 7/9 ≈78% | 8/10 =80%, agosto |

Foto isolada deixa pagamentos locais fora e contadores reiniciam em troca de contrato. Encontrados **153 pagamentos com índice local diferente do oficial** e três cycle de R$6,90. A união bruta infla parcelas. A diferença individual dos sete clientes da primeira transição ainda não foi provada; não atribuir a campanha por suposição.

Lote 1: leitura canônica por E2E/aliases oficiais exatos, vínculo único à pessoa, maior valor somente entre representações do **mesmo pagamento**; entrada/ajuste/mensalidade separados. Unir contratos; ordenar cobertura por mês de vida, não contador do contrato. Nunca deduplicar só por valor/data. Retorno após interrupção é retorno, não nova aquisição nem sobrevivência contínua.

Maturidade: vencimento da próxima mensalidade +7 dias; excluir censura do denominador. Comparar também turmas completas para reproduzir a referência. Mostrar n/N, período, cobertura e intervalo de Wilson; cauda com aviso forte.

Cartão tem fonte: stripe:billing, 323 contratos/865 faturas/188 pagamentos semanais. SQL exploratório por contrato, entrada/1ª/2ª/3ª/4ª: ago 5/4/3/2/1; set 16/10/4/4/1; out 12/8/6/2/0. Incluir após unir pessoas, sem prorrata, fatura zero ou legado; não chamar esses totais de retenção por pessoa.

Preservar churn: **“Cancelamentos recorrentes confirmados no mês”**, perdas comprovadas / recorrentes iniciais + convertidos no mês. Ao lado: **“Renovação paga por mês de vida”**. Primeiro mede fim contratual no calendário; segundo sobrevivência econômica das turmas e alimenta previsão. Inadimplente sem fim confirmado pode faltar na renovação sem entrar no churn; 15–20% e ~40% não usam a mesma base.

## 4. Contaminações e tratamento

- Grátis: OlaAuraLALDegust 173 pessoas/2 marcadores (1,16%); degustacao 11/0, movimento 8/0, campaignname 2/0, meta_ads_test 1/0. Total 195/2; nenhum dos dois perfis tinha entrada Woovi encontrada. Nomes não apareceram no filtro das landings set–nov: não subtrair 173 visitas nem inventar atribuição. Segregar leads/gasto/custos; só pagamento positivo vira venda.
- Taster: 42 ofertas/19 pagas, R$131,10, zero converted_subscription_at. Receita avulsa separada, não 19 aquisições recorrentes.
- Demo: 16 convites ligados a um perfil; três demo, três emails internos, dois E2E, conjuntos sobrepostos. Excluir por união, não somar contagens.
- Descontos: Woovi confirma um pagamento R$20,93 e um R$19,90; Stripe três faturas R$19,90 e duas R$9,90, estas a classificar como possível ajuste. Manter preço efetivamente pago no ticket; oferta enviada não é receita. Lite/base/winback separados na mistura.
- Native: 62 contratos sem entrada; 45 identidades exploratórias. Prefixos: 36 checkout, 9 offer, 15 reauthorize, 1 recovery_replace, 1 ausente. Não inferir retorno só por native: conferir histórico anterior. Sem entrada, não contar como aquisição da entrada; manutenção/retorno não são vendas novas.
- ATIVA: 193 contratos; cobertura oficial vencida >7 dias encontrou 29; última data de pagamento, 30; parcelas ainda ACTIVE/SCHEDULED, apenas 2. Não reproduziu 31: fechar definição no lote 1. Cobertura vencida não entra como pagante econômico, mesmo com acesso tolerado.
- active: 315 perfis versus 167 pagantes, diferença bruta 148, não 148 gratuidades comprovadas. Referência 168/R$5.763,20 difere em uma pessoa/R$29,90; foto/horário distintos, sem causa individual confirmada.
- Stripe: 295 faturas paid zero (293 create/2 update), todas subtotal zero; nenhuma total_discount_amounts positiva, uma assinatura antiga cancelada com referência de desconto. **Cupom 100% não confirmado**. Zero não é pagamento; trial não prova gratuidade.
- Outros: 21 pagamentos Asaas e dois Inter históricos; código Inter concede trial grátis por mandato. Uma mensagem menciona dias grátis; 22 perfis têm marca de reativação. Não prova extensão de acesso. Conferir acesso manual/concessões por cobertura/contrato e quantificar no lote 1; nunca mostrar texto pessoal.

## 5. Anúncios e simulação

Registro administrativo mínimo: mês BRT, valor em centavos, observação e **parcela destinada a campanhas sem venda** (0 até total). Sem cadastro de campanhas. Outubro gratuito permanece no custo global, fora da calibração de aquisição; conversões grátis só entram na trilha própria quando pagas.

Custo atribuído por entrada = gasto de aquisição / entradas comprovadamente de anúncio. Sem atribuição exata, mostrar custo misto = gasto / vendas elegíveis, não CAC de anúncios. Sem gasto de referência, CPA/custo por visita continuam manuais.

Tela: premissas → projeção → metas → auditoria. Campos mostram atual/fonte/período/amostra/confiança e “Voltar ao atual”; cenário só em memória. Orçamento fixo ou B[m]=B[1]×(1+g)^(m−1). Escala C[m]=C[ref]×(B[m]/B[ref])^log2(1+Y): dobrar investimento aumenta custo por entrada Y%. Separar orgânico; não aplicar CPA e conversões duas vezes.

Motor por turmas/plano/meio, calendário BRT: D0 entrada, D7 primeira mensalidade, seguintes mensais; r1/r2/r3/r4+, não churn único. Base existente por idade/cobertura; idade desconhecida exige premissa explícita, não manter 167 para sempre. Antecipados distinguem caixa/receita mensal equivalente.

12 meses, tabela/gráfico: entradas novas, primeiras mensalidades, pagantes no fechamento, receita de entradas/renovações, anúncios, IA/voz/outros variáveis, taxas, impostos, fixos, resultado mensal/acumulado. Incluir custo dos não convertidos; alternar base atual/só novas turmas. Arredondar pessoas apenas na exibição.

Resumo: pagantes mês12, receita/resultado 12 meses, equilíbrio mensal/acumulado, custo por entrada/primeiro pagante, payback por turma. LTV por pagante e por entrada: receita e contribuição identificadas, horizonte 12 meses + faixa de cauda; contribuição da entrada + r1×LTV recorrente. Não perpetuar 78% de amostra pequena.

Metas: +10% relativo em cada indicador isolado, taxas ≤100%, mistura renormalizada; custo maior piora resultado. Meta reversa para pagantes/resultado mês12, variando um indicador dentro dos limites; declarar inviável. Sem prometer causalidade. Avisos de amostra pequena, estimativa, cobertura e custos ausentes.

## 6. Técnica e construção em lotes

Uma nova RPC `admin_forecast_baseline`, STABLE SECURITY DEFINER, search_path fixo, guarda has_role admin/service_role, EXECUTE revogado de PUBLIC/anon. Só agregados/versionamento/cobertura; sem escrita, provedor ou IA. Uma migração aditiva para RPC e tabela de gasto com RLS/grants só admin. Registro sem dados de clientes, guarda fora da limpeza pessoal documentada, sem cron.

Nova AdminPrevisao, módulos de forecast/auditoria, componentes admin/forecast; App.tsx/AdminSidebar.tsx para acesso; testes, politica-dados.md/roadmap. Zero checkout com sale_origin na consulta: não depender dela para reconstruir passado. Nenhuma mudança nos indicadores atuais.

| Lote, com pausa ao final | Entrega | Esforço |
|---|---|---|
| 1 | SQL por variável, conciliação das diferenças, efeitos antes/depois e cobertura; sem tela | 8–12 h |
| 2 | RPC/registro de anúncios; testes admin/anon e guarda | 8–12 h |
| 3 | Motor puro, calendário/base/retencão/escala/caixa/custos; testes simulados | 6–10 h |
| 4 | Campos, retorno ao atual, tabela/gráfico/avisos; visual | 6–10 h |
| 5 | Metas, LTV/faixas/payback e revisão integrada | 6–10 h |

34–54 horas de esforço técnico, não prazo automático/créditos. Aprovação entre lotes; indicador incompleto não autoriza preenchimento fictício.

Testes: pessoa/contratos, E2E duplicado/ambíguo, grátis/demo/taster, descontos, maturidade/atraso/cartão/ciclos, D7 em virada de mês, orçamento zero/escala/mistura/custos ausentes/cauda/meta inviável. Build e visual 1280/393/320 após construir; sem pagamento, envio ou IA real.

Nada publicado sem aprovação; nenhuma implantação de funções. Reversão: retirar menu/rota e revogar RPC, conservar gasto registrado. Intactos: pagamentos/webhooks, agentes/TTS/micro-agentes, crons, ai_model, templates, DisputasPixPanel e admin-engagement-metrics-snapshot/admin-page-metrics/admin-page-history/admin-page-rates/ConversionTab.
