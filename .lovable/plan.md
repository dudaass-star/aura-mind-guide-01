# Fase 8 — etapa 2: cinco abas de Indicadores

## Escopo e padrão
Preservar o aprovado: Figtree só admin, cores neutras fora das variações, pessoas recolhidas, componentes de dashboard e Visão geral. Exceção nova: migração em `drizzle/migrations` para consulta admin e tabela por página; só a foto existente grava agregados. Sem alterar pagamentos/webhooks/cron/aura-agent/aura-tts/micro-agentes/prompts/templates/system_config/recovery_agent_config. Sem publicar.
Comparação: admin-comparison, período realizado BRT e anterior contíguo/igual tamanho; seta/cor/texto, igualdade neutra, taxas em p.p., zero sem percentual fictício, erro≠zero. Nunca chamar admin-engagement-metrics com datas anteriores que recalculam/provedores. React Query5min, chaves por datas/versão/refresh; compartilhar leituras. “?” define fonte/base/janela; minilinha mesma medida≥2pontos, sem unir lacunas/versões.

## 1. Receita e base
**Pergunta:** Quanto da receita está em dia, em experimentação ou em risco?
`R=metrics.revenueReconciliation`.
| Topo / definição do “?” | Anterior e série |
|---|---|
| R.recurring.brl: mensalizado pago/com cobertura, não caixa | daily.recurring_brl; ↑ favorável |
| R.recurring.customers: pagantes com mensalidade cheia/com cobertura | daily.paying_subscribers; ↑ favorável |
| R.recurring.contracts: contratos, não pessoas | daily.recurring_contracts; ↑ com ressalva |
| R.contracted.brl: potencial, inclui experimentação/risco | Posição atual; sem variação |
| R.risk.brl ?? mrrAtRiskBRL: risco no potencial | Posição atual; sem variação |
Custo: uma leitura compartilhada admin_metrics_daily. Estoque compara previous.to exato/mesma versão, parcial identificado; sem base “posição atual · histórico desde DD/MM”. Conferido:1linha,10/12/2026,versão10; hoje nenhum desses3deltas.
```text
5 números → recorrência diária → provedores | classificação → detalhes
```
Mapa: conciliação/parcial→faixa; potencial/recorrência/experimentação/risco→topo/composição; contratos/clientes/valores por provedor/activeProfiles/cinco estados→secundários/detalhes; ARR/ARPU/fallbacks/mensalização/a conferir/sem perfil/última conferência→detalhes. Sem dois pontos compatíveis, principal informa histórico insuficiente.

## 2. Uso e custos
**Pergunta:** Qual o uso, a qualidade e o custo?
5números: activeUsers; activationRate(activatedUsersCount/payingUsersCount); silentPayersCount; closureDialogadaPct(closureDialogada/closureTotal); totalCostBRL+USD. **Todos sem delta/minilinha**, anterior exigiria recálculo proibido; zero leitura extra.
“?”: ativação/silenciosos=ativa/trial, mensagem até3dias de created_at, não início trial; “Sem conversa · base ativa/trial”, não pagantes recorrentes. Diálogo por sessão agendada; preços/câmbio iguais. Junto ao custo: **totalCostBRL/R.recurring.customers**, R$/pagante, período versus estoque atual, sem mensalizar; zero/ausente→“—”. Custo mensal antigo distinto nos detalhes.
```text
5 números → correções/usuário(8semanas fixas) → conversa/fechamento | custos → detalhes
```
Mapa: mensagens/médias/por sessão/tempo/ativos atuais/Jornadas5→detalhes; p50/p95/faixas/falhas/turnos/correções por100→secundário; unilateral/no-show→fechamento; tipos/pico correções→principal/detalhes; IA4grupos→distribuição; 6cartões/tabelas função/tipo/modelo/consumo/preço/fontes/rodapé→detalhes; limites/sem preço/cobertura→faixa. Série de qualidade, não de uso geral; sem cortes de cor.

## 3. Conversão e recuperação
**Pergunta:** Onde perdemos pessoas e onde começa a continuidade?
4cartões: **Abriu uma landing**(humanas da consulta); **Abriu o checkout**(sessões da consulta); **Começou**(metrics.checkoutCreatedTotalInPeriod); **Pagou**(metrics.checkoutCompletedTotalInPeriod). “?” traz registrados/suspeitos, sessão≠pessoa e agregados criados/completados deduplicados cartão/PIX. Pagou geral não é venda atribuída à página: inclui quem não tem vínculo anônimo; não somar proxies de página para reproduzi-lo.
Começou/Pagou sem delta/minilinha: não buscar métricas anteriores. Navegação: anterior pela nova consulta local ou foto compatível, mesma base; ↑ favorável, minilinha só compatível. Taxas entre etapas≠delta temporal. Começou→Pagou=mesmos agregados; sem taxa checkout aberto→Começou(identidades diferentes). Landings→checkout só interseção de sessões humanas com landing e page_view, não todos os page_view.
**Páginas e checkouts:** duas tabelas, linhas dos dados/ordem por volume; página nova aparece, vazio→“(sem identificação)”. Landings: registradas/suspeitas/humanas/engajadas/rolou50%/CTA/checkout/forma/PIX pago/cartão aproximado. Checkouts: abriu; PIX modal→gerou→copiou→pagou, abandono; cartão montou→clicou pagar→recusado→pagou aproximado. Não sugerir que recusa é etapa obrigatória de sucesso. Taxas landing por humanas, checkout por quem abriu; numeradores restritos à mesma coorte/identidade, sem inventar sequência obrigatória de scroll.
Vista mês a mês desde01/09/2026; datas de atividade observada(first/last/dias com entrada), não prova de publicação. Avisar dias não coincidentes. Estimativa de tráfego automático separada(contagem/%registradas), fora das taxas; %anúncio/%celular sobre humanas nas landings e aberturas no checkout. Aviso neutro proposto: base<100 ou vendas atribuídas<10; não meta/qualificação de resultado.
```text
4 números → percurso em dois pares, quebra de identidade → 1ª mensalidade separada
Tendência mensal humana/checkout → tabelas Landings | Checkouts
Cobrança/retenção/reativação em destaque → distribuições → detalhes
```
Mapa: funis→pares; intermediários/form_submit/definições/taxa legada→detalhes; profundidade→secundário; cliques/sem rolar/origens/plano/CAPI7dias/Match Meta/WhatsApp/histórico→detalhes; recuperação/lista/links/atribuição/Mostrar mais/PaymentDunningPanel→conteúdo e ações intactos; fila mantém Mensagens/atalho. Erros/cobertura/amostra/dias distintos→faixa, sem ocultar avisos internos.
1ª mensalidade=Panorama conversion.converted, coorte por vencimento/paga até hoje, futuras fora; não ligar a vendas de página. Panorama cache existente(0se fresco/1leitura local se ausente). BillingRetentionConversion mantém3fluxos/denominadores maduros; uma RPC anterior local/cache compartilhado com Retenção, p.p.; aceite≠pagamento.

## 4. PIX e disputas
**Pergunta:** Dentro do que venceu, o que foi pago ou aguarda cobrança?
4cartões da linha de hoje: Venceram/Pagos/Aguardando/Sem cobrança; critérios/“?” atuais. Sem delta(ciclos atuais, não fechamentos); minilinhas das colunas na janela14dias(até15datas inclusivas). Zero consulta extra; compartilhar estado.
```text
4 números → barras Woovi por vencimento → tabela/pessoas recolhidas → Disputas intacto
```
Mapa: diário→topo/barras; pagos+aguardando+semTentativa+negados=venceram(total); valorPago fora do eixo de pessoas; tabela/valor/negados/definições/Atualizar→detalhes. Situação atual, não caixa por pagamento. Asaas zerado nas fotos auditadas: preservar condição/código. DisputasPixPanel/Rodar defesa/números/listas/erros inalterados; faixa só com avisos já disponíveis.

## 5. Cancelamentos e retenção
**Pergunta:** Quem fica, quem cancela e o que se comprova depois do contato?
5cartões: Save Rate; Retidos; Cancelados; Voltaram a pagar em30dias(cancel_flow.mature_returned/mature/rate, outra coorte); Churn recorrente(último closed/recRate). Primeiros3: retention_events anterior paginado, mesma regra, ↑/↑/↓favoráveis; taxa em p.p. Retorno: RPC local anterior compartilhada. Churn: mês fechado anterior/↓favorável/minilinha fechados, cache6meses. Sem provedores.
Cancelamento prevalece: A=pessoas accepted; C=pessoas applied/tier=cancel no intervalo BRT, sem demos; retidos=|A−C|, cancelados=|C|, taxa=|A−C|/(|A−C|+|C|). Oferta sozinha fora; vazio→“—”. Cancelamento vence aceite antes/depois, atual/anterior. Conferência:3só aceites+30só cancelamentos+2ambos=3retidos/32cancelados/**8,6%**. Aceite após cancelar é reativação, não retenção nem pagamento comprovado.
**Principal pessoas/semana BRT:** segunda→domingo, recortar pelo período; formar A/C novamente dentro de cada semana e aplicar a mesma diferença. Semana atual/recortada parcial. Uma pessoa pode ser retida numa semana e cancelada noutra: totais do período são recalculados no intervalo inteiro, nunca soma semanal. Sem minilinha de eventos nos cartões de pessoas.
```text
5 números → pessoas retidas × canceladas/semana → tiers | D8–D30 → detalhes
```
Mapa: Save Rate/retidos/cancelados→topo; RPC/churn→topo com bases; eventos/dia/gateway/pausas/motivos→detalhes; tiers/D8–D30(60dias/idade)→secundários; diagnóstico→histograma/detalhes integrais(veredicto/segmentos/exposições/volumes/razões/base/exclusões/Atualizar). Cobertura→faixa. RPC accepted/returned separados não provam “aceitou E pagou”; voluntary/involuntary/unknown são losses consolidadas, não recLosses; composição consolidada separada, nunca dividir recRate por ela.

## Técnica: consulta, leitura completa e foto
**Consulta só leitura:** nova RPC admin, migração aditiva; has_role(auth.uid(),admin) obrigatório para authenticated, exceção explícita service_role para foto; negar anon/PUBLIC/não-admin. STABLE/SECURITY DEFINER/search_path fixo, referências qualificadas; sem escrita. Receber dias BRT, fim exclusivo, corte/versão; retornar somente agregados/cobertura, sem IDs/UA/meta bruto. Ler no banco sem limite1000; paginar grupos se necessário.
Primeiro landing_view por(created_at,id)→meta.lp; primeiro page_view→meta.path; nunca lp do checkout. Suspeita=landing_view viewport1920x1080 e nenhum evento além de landing_view/ad_landing; estimativa, não diagnóstico. Humanas=registradas−suspeitas; engajadas=outro evento. PIX: pix_copy.checkoutSessionId→checkout_sessions.id/status completed; deduplicar cópias, validar vínculo, ambiguidade não duplica. Cartão=embedded_mounted+return_view, aproximado; união de sessões no total evita dupla contagem. Não usar purchase_confirmed/subscription_confirmed/pix_authorized/form_submit. Anúncio=ad_landing ou fbclid/utm_ em search; celular=ua iphone/android/mobile. Identificação normalizada sem query/fragmento/dado pessoal, sem lista fixa de páginas.
Auditoria:26.379eventos no intervalo11/11–10/12; leituras atuais20k/30k sem ordem e teto PostgREST1000 cortam resultados. Tudo coberto vai à RPC; restante compartilha UMA leitura paginada/cursor(created_at,id)/corte/cache/erro explícito; nunca erro→zero. Sessões legadas também paginadas; manter períodos fixos de CAPI.
Candidato SELECT de90dias(59.889eventos) medido em**705,7ms**, não tempo da futura RPC authenticated; limite8s confirmado. Índices created_at/step+created_at/eventos e PK/id/status/sessões já existem; **não propor índice novo agora**. Validar RPC final repetidamente sob authenticated no lote2; se exceder8s, revisar plano de execução e índice específico antes de liberar.
**Tabela admin_page_metrics_daily:** PK(day BRT,type landing/checkout,page); contagens de todas as etapas acima, humanos/registrados/suspeitos/engajados, anúncio/celular, união paga e métodos, versão/computed_at/cobertura da fonte. Sem IDs/meta/PII; guardar numeradores, não médias de taxas. RLS SELECT só admin; grants explícitos, escrita só service_role, anon sem acesso; guarda indefinida em politica-dados.md, fora de R1–R4.
**Distintos:** confirmado9sessões com landing e11com checkout em mais de um dia. Não somar distintos diários como únicos do período. Foto atribui cada sessão por tipo ao dia da primeira entrada **no mês BRT**; calcula etapas na coorte mensal, sem duplicar dia. Meses completos podem somar fotos dessa versão; cruzamento de meses/customizado usa RPC exata, não soma como únicos. Dias/meses com fonte incompleta ficam identificados.
Foto existente/cron93 ativo5min: bloco independente após fotos atuais, upsert/substituição idempotente, falha loga/segue sem alterar snapshots/admin_metrics_daily. **Revisar60dias**, medido PIX até55d21h após cópia(6acima30dias); consultar meses envolvidos para dedup e atualizar dias de entrada afetados. Não garantir prazo máximo: varredura histórica limitada/rotativa no mesmo job cobre atrasos maiores enquanto fonte existe. Flag isolada desliga só este histórico/reimplantar foto, sem mudar cron.
Backfill01/09/2026 em lotes mensais pela foto, repetível sem incrementar/duplicar, corte registrado. Fonte atual não recompõe apagados; se cobertura encolher, não substituir foto preservada por zero/fonte menor; sinalizar. Fora da janela corrigível, fotos antigas preservadas contra exclusão de nunca pagantes após12meses. Grupos que perderem classificação são reconciliados, não deixados como resíduos; sem apagar tabelas/dados existentes.
Painel: meses completos cobertos→foto; atual/customizado ou ausência compatível→consulta local cache5min; mês atual parcial. Comparação de vendas só desde01/09 pela cobertura PIX(agosto3/62; depois95–97%); sem fonte anterior compatível, sem delta. Foto não é congelamento de pagamento: maturação tardia atualiza coorte, computed_at visível.

## Números que mudam e testes
Mudam: IA/pagante; Save Rate/retidos/cancelados por pessoa; PAGOU/taxa legada paid→completed(denominadores legados preservados, só diagnóstico); Começou/Pagou principais pelos agregados; Landings humanas/checkout pela leitura completa; taxas por identidade e filtros de suspeita. Demais cálculos/denominadores iguais. Pagou geral≠PIX ligado+cartão aproximado; 1ª mensalidade separada.
Fixtures estritas solicitadas: set v2 3441→666→121,v4 355→55→7; out v2 3185→645→132; nov v5 2936→493→81,v2 1176→220→36; dezaté10 v6 1208→213→19,v5 744→119→20. Checkout11/11–10/12: /v2/checkout927→117PIX+9cartão; /v6/checkout244→19+2. Reproduzir fixtures, não fixar números vivos; auditoria atual confirmou checkout, mas mês vivo tem pequenas diferenças: conferir coorte/corte antes da migração.
Testes simulados: primeiras entradas/dedup/sem identificação/suspeita/dimensões/PIX inválido/cartão aproximado/overlap/sem identidade; paginação>1000/cache/erros; semanal cancelamento antes/depois/demos/parciais/3+30+2; IA/zero; histórico/versão/lacunas; backfill idempotente/virada03UTC/PIXtardio60dias/falha isolada/fonte reduzida; RLS/admin/service/anon/não-admin; barrasPIX; regressão Visão geral/menu. Navegador1280/393/320,claro/escuro/teclado/“?”/faixa/recolhíveis. Sem envio/IA/escrita em testes; migração/foto são as únicas gravações autorizadas na implementação.

## Lotes e próximo plano
1. Receita+Uso, só frontend. **Parar para conferência.**
2. Migração(consulta+foto), Conversão/comparativo e Cancelamentos. **Parar.**
3. PIX. **Parar.** Testar entre lotes isola risco; não publicar.
Compartilhados opcionais: grupos em AdminAlertStrip e pontos datados/lacunas em AdminSparkline, defaults iguais; Visão geral sem redesign. DisputasPixPanel/PaymentDunningPanel/fila/botões de envio/mutação mantêm conteúdo/comportamento, no máximo contêiner; montar/recolher não age.
Próximo plano, só listar: origem(page/lp/src/utm/anon_session_id) em checkout_sessions via create-checkout/criar-pix-recorrente-woovi; instrumentar /oracoes, escolha de plano da degustação, PIX WhatsApp e /reativar; 1ª mensalidade por página. Não executar nesta etapa.
