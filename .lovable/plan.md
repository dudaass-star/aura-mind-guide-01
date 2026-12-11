# Previsão — auditoria primeiro, tela depois

## 1. Escopo

**Previsão**, Negócio, `/admin/previsao`: 12 meses/editáveis/metas. Auditoria antes da tela; lacuna não vira zero.

Leitura em 11/12 UTC, 10/12/2026 BRT: código, SQL próprio, RPC/políticas/fotos. Retenção/custo por pagante não certificados: lote1.

## 2. Variáveis e auditoria atual

Períodos: aquisição set–nov; preços/custos nov; retenção ago–out madura; estoque atual. Corte **01/08/2026 BRT**; legado pago só no estoque. Dezembro parcial não extrapolado.

| Variável / fórmula | Fonte e valor conferido por SQL | Amostra, exclusões e confiança |
|---|---|---|
| Visitas mensais | `checkout_funnel_events` (sid/step/meta/data), primeira landing/sessão/mês; `admin_page_metrics_daily` landing v1: humanos 3.951/3.247/4.208, checkouts 757/658/745, pagos 137/132/117; cobertura completa. | Sessões, não pessoas únicas; média. |
| Automação | SQL sem contar `landing_exit` como interação: humanos 3.702/3.161/4.190; mais 249/86/18 suspeitos retirados; média 3.684/mês. | Excluir 1920×1080 sem interação, não todo viewport. Painel atual considera saída interação; não alterá-lo. |
| % anúncio | fbclid/gclid ou utm_medium pago: 3.110/2.783/3.585 após filtro; 9.478/11.053 = 85,75%. | Marcador ≠ gasto; desconhecido ≠ orgânico. Média. |
| Visita → checkout | `page_view` na mesma sessão: 2.160/11.053 = 19,54%; novembro 745/4.190 = 17,78%. | Sem prewarm/form_submit/testes/sid inválido/grátis identificado; média. |
| Checkout → entrada | Fotos: 386/2.160 = 17,87%. PIX 368/739 modais = 49,80%; cartão 18/96 montagens = 18,75%. | Etapas por meio ≠ checkout geral. PIX: vínculo único/completed; cartão: retorno, não pagamento. Provisórias; conciliar. |
| Preço/mistura de entrada | Nov Woovi: 101/32/5 entradas a 6,90/9,90/19,90; Stripe weeklyPayments: 5/2/1. Total 146/R$1.187,40; média R$8,13; planos 72,60%/23,29%/4,11%. | 138 pessoas +8 pagamentos: validar união. Sem taster/native/renovação; média. |
| Retenção por vida | `woovi_charges` (kind/status/paid_at/value/payload) + `admin_billing_provider_snapshots.installments`; `woovi_subscriptions`→profiles.id/user_id/email único. | 308 entradas mensais compostas ago–out, turmas 49/141/118. Não usar cycle_index local; pendente de certificação, seção 3. |
| Ticket/base atual | `admin_metrics_daily`: 167 pagantes, R$5.733,30 recorrentes, conciliação completa, v10; ticket R$34,33. | Uma foto; não caixa. Ticket real = mensalidades após descontos / pessoas-mês cobertas, normalizando antecipados. Média; realizado pendente. |
| IA | `token_usage_logs` + `system_config.ai_pricing/usd_to_brl`: tokens sem cache×tarifa + cache×tarifa + saída×tarifa, por milhão; câmbio 5,10. Nov: texto R$577,51, 51.082 chamadas. | 135 cobrados Woovi: R$195,62/R$1,45 por cliente, exploratório. Incluir cartão/pessoas-mês; separar grátis/aquisição/operação/conteúdo. |
| Voz | `aura-tts` grava caracteres em prompt_tokens; tarifa inworld/aura US$25/1M. Nov R$38,69, 1.139 chamadas. | Sem user_id: rateio manual, sem duplicar; baixa. |
| Taxas de pagamento | Cobranças/fotos têm valores brutos; não localizada tarifa efetiva conciliável por transação. | Manual: % + fixa/cobrança, por meio; sem API. |
| Impostos/fixos/anúncios | Manuais: alíquota/base tributável, custos mensais e orçamento. SQL não encontrou tabela de gasto publicitário. | Sem valor; informar para resultado. Sem preço ≠ custo zero. |
| Outras premissas | Base por idade/plano/meio/cobertura, ciclos, orgânico/sazonalidade, D7, crescimento/escala/cauda, custo de não convertido. | Base/ciclos: financeiro; ausentes: manual. Escala/cauda não certificadas. |

## 3. Retenção: conferir antes de usar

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

Preservar churn: **“Cancelamentos recorrentes confirmados no mês”** = perdas/(base inicial + convertidos). **“Renovação paga por mês de vida”** aparece somente dentro da Previsão, com rótulo próprio. A Visão geral e o churn atual não mudam. Calendário/fim contratual ≠ sobrevivência econômica: inadimplência sem cancelamento pode explicar diferenças; não trocar 15–20% por ~40%.

## 4. Contaminações e tratamento

- Grátis: OlaAuraLALDegust 173/2 (1,16%), degustacao 11/0, movimento 8/0, campaignname 2/0, meta_ads_test 1/0: 195/2 marcadores, sem entrada Woovi nos dois perfis. Nomes não encontrados nas landings consultadas: não subtrair 173 visitas. Segregar leads/gasto/custos; só comprovado vira venda.
- Taster: 42 ofertas/19 pagas, R$131,10, zero converted_subscription_at. Receita avulsa separada, não 19 aquisições recorrentes.
- Demo: 16 convites ligados a um perfil; três demo, três emails internos, dois E2E, conjuntos sobrepostos. Excluir por união, não somar contagens.
- Descontos: Woovi1×20,93/1×19,90; Stripe3×19,90/2×9,90 (classificar ajustes). Valor pago no ticket, não oferta enviada; lite/base/winback separados.
- Native: 62 sem entrada/45 identidades; prefixos checkout36/offer9/reauthorize15/recovery_replace1/ausente1. Histórico anterior define retorno, não native. Sem entrada não entram nessa aquisição; troca não é perda.
- ATIVA193: vencido >7 dias pela cobertura29/pagamento30/parcelas ACTIVE-SCHEDULED2. Não reproduziu31: conciliar no lote1. Cobertura vencida não é pagante, mesmo com acesso tolerado.
- active315/pagantes167: diferença148 não prova gratuidade. Referência168/R$5.763,20: −1/−R$29,90, foto distinta; causa individual pendente.
- Stripe: 295 faturas zero (293create/2update), subtotal zero; sem total_discount_amounts positivo,1 contrato antigo com desconto. Cupom100% não confirmado. Zero não paga; trial não prova gratuidade.
- Outros: Asaas21/Inter2 pagamentos históricos; código Inter concede trial grátis. Uma mensagem menciona dias grátis/22 perfis com reativação: não prova extensão. Quantificar acesso manual/concessões por cobertura no lote1, sem texto pessoal.

## 5. Anúncios e simulação

Registro admin: mês BRT, centavos, observação e parcela para campanhas sem venda (0–total). Outubro gratuito fica no custo global, fora da calibração; só conversão paga entra na trilha própria.

CPA atribuído = gasto aquisição/entradas de anúncio comprovadas. Sem vínculo, custo misto = gasto/vendas, não CAC de anúncios. Sem gasto-base, CPA/custo-visita manual.

Premissas → projeção → metas → auditoria. Todos os campos continuam editáveis, com atual/fonte/período/n/confiança, data e hora da última atualização de cada fonte e “Voltar ao atual”; cenário em memória. “Voltar ao atual” restaura a base real mais recente carregada, não valores fixos no código. B[m]=B[1]×(1+g)^(m−1); C[m]=C[ref]×(B[m]/B[ref])^log2(1+Y): dobra orçamento, custo sobe Y%. Orgânico separado; sem contar CPA/conversão duas vezes.

Nenhum cenário de app de loja nem melhoria presumida pelo lançamento. Quando o app for lançado, os dados reais entram pela mesma RPC, conforme as mesmas regras de auditoria e elegibilidade.

Motor por turmas/plano/meio/BRT: entrada D0, mensalidade D7, seguintes mensais; r1/r2/r3/r4+. Base por idade/cobertura; desconhecido manual, não 167 constantes. Antecipados: caixa ≠ receita mensal equivalente.

Tabela/gráfico: entradas/novos pagantes/ativos, receita entrada+mensalidades, anúncios/variáveis/taxas/impostos/fixos, resultado mensal/acumulado. Incluir não convertidos; base atual ou novas turmas; arredondar só na exibição.

Resumo: ativos12, receita/resultado12m, equilíbrio mensal/acumulado, CPA e payback por turma. LTV receita/contribuição por pagante e entrada, 12m + faixa da cauda; entrada líquida+r1×LTV recorrente. Não perpetuar 78%.

Metas: +10% relativo isolado, taxas≤100%, mistura renormalizada; custos maiores pioram resultado. Reversa para ativos/resultado mês12 por indicador limitado; declarar inviável. Avisos: amostra/estimativa/cobertura/custos ausentes; sem causalidade prometida.

## 6. Técnica e construção em lotes

RPC `admin_forecast_baseline`, STABLE SECURITY DEFINER/search_path fixo, has_role admin/service_role, sem EXECUTE PUBLIC/anon. A cada abertura da tela, a RPC é chamada e recalcula os números de hoje a partir dos dados disponíveis, sem valor fixo no código. Retorna agregados/cobertura e a data e hora da última atualização de cada fonte para exibição na tela; horário da consulta não substitui a atualização da fonte. Fonte sem horário verificável é indicada como tal, sem inventar atualização. Sem escrita/provedor/IA. Migração aditiva para RPC+tabela de gasto, RLS/grants admin; sem dados de clientes, guarda documentada fora da limpeza pessoal, sem cron.

Nova AdminPrevisao/módulos forecast/componentes admin/forecast; App.tsx/AdminSidebar; testes/politica-dados.md/roadmap. sale_origin tem zero registros: não reconstruir passado por ela; indicadores atuais intactos.

| Lote, com pausa ao final | Entrega | Esforço |
|---|---|---|
| 1 | SQL por variável, diferenças, efeito de cada exclusão por indicador e cobertura; sem tela | 8–12 h |
| 2 | RPC/registro de anúncios; testes admin/anon e guarda | 8–12 h |
| 3 | Motor puro, calendário/base/retenção/escala/caixa/custos; testes simulados | 6–10 h |
| 4 | Campos, retorno ao atual, tabela/gráfico/avisos; visual | 6–10 h |
| 5 | Metas, LTV/faixas/payback e revisão integrada | 6–10 h |

34–54 h, não prazo/créditos. Conferência entre lotes; sem preenchimento fictício.

Testes simulados: pessoa/contratos/E2E, exclusões/desconto/maturidade/atraso/cartão/ciclos/D7, orçamento zero/escala/mistura/custos/cauda/metas. Build e visual1280/393/320; sem pagamento/envio/IA real.

Sem publicação/implantação. Reversão: remover acesso/revogar RPC, conservar gastos. Intactos: pagamentos/webhooks/agentes/TTS/micro-agentes/crons/ai_model/templates/DisputasPixPanel e admin-engagement-metrics-snapshot/admin-page-metrics/admin-page-history/admin-page-rates/ConversionTab.
