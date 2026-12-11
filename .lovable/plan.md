# Previsão — auditoria primeiro, tela depois

## 1. Escopo

**Previsão**, grupo Negócio, `/admin/previsao`: 12 meses, premissas editáveis e metas. Certificar a base antes da tela; lacuna não vira zero.

Auditoria de leitura em 11/12 UTC, ainda 10/12/2026 BRT: código, SQL independente, RPC vigente, políticas e fotos financeiras. Retenção consolidada/custo por pagante ainda não certificados: resolver no lote 1.

## 2. Variáveis e auditoria atual

Períodos: aquisição set–nov; preços/custos nov; retenção ago–out madura; estoque na última foto. Corte: **01/08/2026 BRT**, excluindo era antiga das novas turmas, mantendo pagantes legados no estoque. Não extrapolar dezembro parcial.

| Variável / fórmula | Fonte e valor conferido por SQL | Amostra, exclusões e confiança |
|---|---|---|
| Visitas mensais | `checkout_funnel_events` (sid/step/meta/data), primeira landing/sessão/mês; `admin_page_metrics_daily` landing v1: humanos 3.951/3.247/4.208, checkouts 757/658/745, pagos 137/132/117; cobertura completa. | Visitas, **não pessoas únicas** entre dispositivos; confiança média. |
| Automação | SQL sem contar `landing_exit` como interação: humanos 3.702/3.161/4.190; mais 249/86/18 suspeitos retirados; média 3.684/mês. | Excluir 1920×1080 sem interação, não todo viewport. Painel atual considera saída interação; não alterá-lo. |
| % anúncio | fbclid/gclid ou utm_medium pago: 3.110/2.783/3.585 após filtro; 9.478/11.053 = 85,75%. | Marcador de anúncio não comprova gasto; desconhecido separado de orgânico. Média. |
| Visita → checkout | `page_view` na mesma sessão: 2.160/11.053 = 19,54%; novembro 745/4.190 = 17,78%. | Sem prewarm/form_submit. Excluir testes, sid indisponível e grátis identificáveis. Média. |
| Checkout → entrada | Fotos: 386/2.160 = 17,87%. PIX 368/739 modais = 49,80%; cartão 18/96 montagens = 18,75%. | Etapas por meio ≠ checkout geral. PIX: vínculo único/completed; cartão: retorno, não pagamento. Provisórias; conciliar. |
| Preço/mistura de entrada | Nov Woovi: 101/32/5 entradas a 6,90/9,90/19,90; Stripe weeklyPayments: 5/2/1. Total 146/R$1.187,40; média R$8,13; planos 72,60%/23,29%/4,11%. | 138 pessoas +8 pagamentos: validar união. Sem taster/native/renovação; média. |
| Retenção por vida | `woovi_charges` (kind/status/paid_at/value/payload) + `admin_billing_provider_snapshots.installments`; `woovi_subscriptions`→profiles.id/user_id/email único. | 308 entradas mensais compostas ago–out, turmas 49/141/118. Não usar cycle_index local; pendente de certificação, seção 3. |
| Ticket/base atual | `admin_metrics_daily`: 167 pagantes, R$5.733,30 recorrentes, conciliação completa, v10; ticket R$34,33. | Uma foto; não caixa realizado. Ticket real = mensalidades após descontos / pessoas-mês cobertas, normalizando antecipados. Média; realizado pendente. |
| IA | `token_usage_logs` + `system_config.ai_pricing/usd_to_brl`: tokens sem cache×tarifa + cache×tarifa + saída×tarifa, por milhão; câmbio 5,10. Nov: texto R$577,51, 51.082 chamadas. | 135 cobrados Woovi: R$195,62/R$1,45 por cliente, exploratório. Incluir cartão/pessoas-mês; separar grátis/aquisição/operação/conteúdo. |
| Voz | `aura-tts` grava caracteres em prompt_tokens; tarifa inworld/aura US$25/1M. Nov R$38,69, 1.139 chamadas. | 1.139 sem user_id: rateio manual, sem duplicar texto; baixa. |
| Taxas de pagamento | Cobranças/fotos têm valores brutos; não localizada tarifa efetiva conciliável por transação. | Manual por meio: percentual + valor fixo por cobrança. Sem tarifa inventada/API no simulador. |
| Impostos/fixos/anúncios | Manuais: alíquota/base tributável, custos mensais e orçamento. SQL não encontrou tabela de gasto publicitário. | Sem valor atual; obrigatório informar para resultado completo. Modelos sem preço não têm custo zero. |
| Outras premissas | Base por idade/plano/meio/cobertura, ciclos, orgânico/sazonalidade, D7, crescimento/escala/cauda, custo de não convertido. | Financeiro para base/ciclos; demais manuais quando ausentes. Escala/cauda sem valor certificado. |

## 3. Retenção: conferir a conta do dono antes de usar

| Transição | Referência do dono | SQL só da foto oficial Woovi, mesma seleção de entradas |
|---|---|---|
| Entrada → 1ª | 181/308 ≈59% | 174/308 =56,49% |
| 1ª → 2ª | 111/181 ≈61% | 110/174 =63,22% |
| 2ª → 3ª | 44/74 ≈59% | 45/71 =63,38%, ago/set |
| 3ª → 4ª | 7/9 ≈78% | 8/10 =80%, agosto |

Foto isolada omite pagamentos locais; **153 índices locais diferem dos oficiais**, três cycle têm R$6,90. União bruta infla parcelas; diferença individual dos sete clientes ainda não explicada.

Lote 1: E2E/aliases exatos, vínculo único, maior valor só do **mesmo pagamento**; separar entrada/ajuste/mensalidade, unir contratos por pessoa e idade da cobertura. Nunca deduplicar por valor/data. Retorno não é nova aquisição nem continuidade após lacuna.

Elegíveis: vencimento seguinte +7 dias; censurados fora. Comparar turmas completas; n/N, janela/cobertura e Wilson; cauda incerta.

Cartão disponível: stripe:billing, 323 contratos/865 faturas/188 entradas. SQL por contrato (entrada/1ª/2ª/3ª/4ª): ago 5/4/3/2/1; set 16/10/4/4/1; out 12/8/6/2/0. Incluir unindo pessoas, sem prorrata/zero/legado.

Preservar churn: **“Cancelamentos recorrentes confirmados no mês”** = perdas/(base inicial + convertidos). Ao lado **“Renovação paga por mês de vida”** para previsão. Calendário/fim contratual ≠ sobrevivência econômica: inadimplência sem cancelamento explica parte da diferença; não trocar 15–20% por ~40%.

## 4. Contaminações e tratamento

- Grátis: OlaAuraLALDegust 173/2 (1,16%), degustacao 11/0, movimento 8/0, campaignname 2/0, meta_ads_test 1/0: 195/2 marcadores, sem entrada Woovi nos dois perfis. Nomes não encontrados nas landings consultadas: não subtrair 173 visitas. Segregar leads/gasto/custos; só comprovado vira venda.
- Taster: 42 ofertas/19 pagas, R$131,10, zero converted_subscription_at. Receita avulsa separada, não 19 aquisições recorrentes.
- Demo: 16 convites ligados a um perfil; três demo, três emails internos, dois E2E, conjuntos sobrepostos. Excluir por união, não somar contagens.
- Descontos: Woovi confirma um pagamento R$20,93 e um R$19,90; Stripe três faturas R$19,90 e duas R$9,90, estas a classificar como possível ajuste. Manter preço efetivamente pago no ticket; oferta enviada não é receita. Lite/base/winback separados na mistura.
- Native: 62 sem entrada/45 identidades; prefixos checkout36/offer9/reauthorize15/recovery_replace1/ausente1. Histórico anterior define retorno, não native. Sem entrada não entram nessa aquisição; troca não é perda.
- ATIVA193: vencido >7 dias pela cobertura29/pagamento30/parcelas ACTIVE-SCHEDULED2. Não reproduziu31: conciliar no lote1. Cobertura vencida não é pagante, mesmo com acesso tolerado.
- active: 315 perfis versus 167 pagantes, diferença bruta 148, não 148 gratuidades comprovadas. Referência 168/R$5.763,20 difere em uma pessoa/R$29,90; foto/horário distintos, sem causa individual confirmada.
- Stripe: 295 faturas paid zero (293 create/2 update), todas subtotal zero; nenhuma total_discount_amounts positiva, uma assinatura antiga cancelada com referência de desconto. **Cupom 100% não confirmado**. Zero não é pagamento; trial não prova gratuidade.
- Outros: Asaas21/Inter2 pagamentos históricos; código Inter concede trial grátis. Uma mensagem menciona dias grátis/22 perfis com reativação: não prova extensão. Quantificar acesso manual/concessões por cobertura no lote1, sem texto pessoal.

## 5. Anúncios e simulação

Registro admin: mês BRT, centavos, observação e parcela para campanhas sem venda (0–total). Outubro gratuito fica no custo global, fora da calibração; só conversão paga entra na trilha própria.

CPA atribuído = gasto aquisição/entradas de anúncio comprovadas. Sem vínculo, custo misto = gasto/vendas, não CAC de anúncios. Sem gasto-base, CPA/custo-visita manual.

Premissas → projeção → metas → auditoria. Campos atual/fonte/período/n/confiança e “Voltar ao atual”; cenário em memória. B[m]=B[1]×(1+g)^(m−1); C[m]=C[ref]×(B[m]/B[ref])^log2(1+Y): dobra orçamento, custo sobe Y%. Orgânico separado; sem contar CPA/conversão duas vezes.

Motor por turmas/plano/meio/BRT: entrada D0, mensalidade D7, seguintes mensais; r1/r2/r3/r4+. Base por idade/cobertura; desconhecido manual, não 167 constantes. Antecipados: caixa ≠ receita mensal equivalente.

12 meses, tabela/gráfico: entradas novas, primeiras mensalidades, pagantes no fechamento, receita de entradas/renovações, anúncios, IA/voz/outros variáveis, taxas, impostos, fixos, resultado mensal/acumulado. Incluir custo dos não convertidos; alternar base atual/só novas turmas. Arredondar pessoas apenas na exibição.

Resumo: pagantes mês12, receita/resultado 12 meses, equilíbrio mensal/acumulado, custo por entrada/primeiro pagante, payback por turma. LTV por pagante e por entrada: receita e contribuição identificadas, horizonte 12 meses + faixa de cauda; contribuição da entrada + r1×LTV recorrente. Não perpetuar 78% de amostra pequena.

Metas: +10% relativo em cada indicador isolado, taxas ≤100%, mistura renormalizada; custo maior piora resultado. Meta reversa para pagantes/resultado mês12, variando um indicador dentro dos limites; declarar inviável. Sem prometer causalidade. Avisos de amostra pequena, estimativa, cobertura e custos ausentes.

## 6. Técnica e construção em lotes

RPC `admin_forecast_baseline`, STABLE SECURITY DEFINER/search_path fixo, has_role admin/service_role, sem EXECUTE PUBLIC/anon. Agregados/versão/cobertura, sem escrita/provedor/IA. Migração aditiva para RPC+tabela de gasto, RLS/grants admin; sem dados de clientes, guarda documentada fora da limpeza pessoal, sem cron.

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
