# Fase 8 — etapa 2: cinco abas de Indicadores

## Escopo e padrão
Preservar o aprovado: Figtree só admin, cores neutras fora das variações, pessoas recolhidas, componentes de dashboard e Visão geral. Exceção nova: migração em `drizzle/migrations` para consulta admin e tabela por página; só a foto existente grava agregados. Sem alterar pagamentos/webhooks/cron/aura-agent/aura-tts/micro-agentes/prompts/templates/system_config/recovery_agent_config. Sem publicar.
Comparação: admin-comparison, período realizado BRT e anterior contíguo/igual tamanho; seta/cor/texto, igualdade neutra, taxas em p.p., zero sem percentual fictício, erro≠zero. Nunca chamar admin-engagement-metrics com datas anteriores que recalculam/provedores. React Query5min, chaves por datas/versão/refresh; compartilhar leituras. “?” define fonte/base/janela; minilinha mesma medida≥2pontos, sem unir lacunas/versões.

## 1. Receita e base
**Pergunta:** Quanto da receita está em dia, em experimentação ou em risco?
`R=metrics.revenueReconciliation`. 5cartões/“?”: recorrência(R.recurring.brl,paga/mensalizada,não caixa); pagantes(R.recurring.customers,mensalidade cheia/cobertura); contratos(R.recurring.contracts,não pessoas); potencial(R.contracted.brl,inclui experimentação/risco); risco(R.risk.brl??mrrAtRiskBRL,no potencial).
Primeiros3: variação/↑favorável e minilinha via admin_metrics_daily, previous.to exato/versão igual/parcial identificado; outros2 posição atual sem delta. Uma leitura/cache compartilhado. Histórico confirmado:1linha,10/12,versão10; hoje sem base anterior, “posição atual · histórico desde DD/MM”.
```text
5 números → recorrência diária → provedores | classificação → detalhes
```
Mapa: conciliação/parcial→faixa; potencial/recorrência/experimentação/risco→topo/composição; contratos/clientes/provedores/activeProfiles/cinco estados→secundários; ARR/ARPU/fallbacks/mensalização/a conferir/sem perfil/última conferência→detalhes. Principal sem2pontos informa histórico insuficiente.

## 2. Uso e custos
**Pergunta:** Qual o uso, a qualidade e o custo?
5cartões: activeUsers; activationRate(activatedUsersCount/payingUsersCount); silentPayersCount; closureDialogadaPct(closureDialogada/closureTotal); totalCostBRL+USD. **Todos sem delta/minilinha:** anterior recalcula/provedores; zero leitura extra. “?” preservados: ativação/silenciosos=ativa/trial,mensagem até3dias de created_at/não início trial; rotular “Sem conversa · base ativa/trial”, não recorrentes. Diálogo por sessão agendada; preços/câmbio iguais.
Custo também mostra **totalCostBRL/R.recurring.customers**, R$/pagante, período versus estoque atual, sem mensalizar; zero/ausente→“—”; custo mensal antigo distinto nos detalhes.
```text
5 números → correções/usuário(8semanas fixas) → conversa/fechamento | custos → detalhes
```
Mapa: mensagens/médias/por sessão/tempo/ativos/Jornadas5→detalhes; p50/p95/faixas/falhas/turnos/correções por100→secundário; unilateral/no-show→fechamento; tipos/pico correções→principal/detalhes; IA4grupos→distribuição; 6cartões/tabelas função/tipo/modelo/consumo/preço/fontes/rodapé→detalhes; limites/sem preço/cobertura→faixa. Correções é qualidade,não uso geral; sem cortes de cor.

## 3. Conversão e recuperação
**Pergunta:** Onde perdemos pessoas e onde começa a continuidade?
4cartões: **Abriu uma landing**(humanas/consulta); **Abriu checkout**(sessões/consulta); **Começou/Pagou**(metrics.checkoutCreatedTotalInPeriod/checkoutCompletedTotalInPeriod,deduplicados cartão/PIX). “?”: registrados/suspeitos,sessão≠pessoa; Pagou geral inclui quem não tem vínculo anônimo, não é soma de vendas atribuídas às páginas.
Navegação tem delta anterior/↑favorável e minilinha compatível por consulta local/foto; Começou/Pagou **sem delta/minilinha**, sem métricas anteriores. Landings→checkout usa interseção humana; Começou→Pagou mesmos agregados; **sem taxa checkout aberto→Começou**. Taxas entre etapas≠variação temporal.
**Páginas e checkouts:** tabelas dinâmicas por volume, vazio→“(sem identificação)”; sem lista fixa. Landings: registradas/suspeitas/humanas/engajadas/rolou50%/CTA/checkout/forma/PIX pago/cartão aproximado. Checkouts: abriu; PIX modal→código→cópia→pagou,abandonou; cartão montou→clicou pagar→recusado→pagou aproximado(recusa não é requisito). Taxas por humanas na landing/aberturas no checkout, numeradores da mesma coorte; scroll não obrigatório para compra.
Vista mensal desde01/09; atividade observada(first/last/dias), não datas comprovadas de publicação; aviso de dias não coincidentes. Tráfego automático estimado à parte(contagem/%registradas), fora das taxas. %anúncio/%celular por humanas/aberturas. Proposta de amostra pequena: base<100 ou vendas<10, aviso neutro,não meta.
```text
4 números → dois pares com quebra de identidade → 1ª mensalidade separada
Tendência mensal humana/checkout → Landings | Checkouts
Cobrança/retenção/reativação em destaque → distribuições → detalhes
```
Mapa: funis→pares; eventos/form_submit/definições/taxa legada→detalhes; profundidade→secundário; cliques/sem rolar/origens/plano/CAPI7dias/Match Meta/WhatsApp/histórico→detalhes; recuperação/lista/links/atribuição/Mostrar mais/PaymentDunningPanel intactos; fila mantém Mensagens/atalho. Erros/cobertura/amostra/dias distintos→faixa.
1ª mensalidade=conversion.converted,coorte vencimento/paga até hoje,futuras fora; sem taxa de ligação. Panorama cache existente(0se fresco/1leitura local se ausente). BillingRetentionConversion mantém3fluxos/denominadores maduros; uma RPC anterior local compartilhada/cache/p.p.; aceite≠pagamento.

## 4. PIX e disputas
**Pergunta:** Dentro do que venceu, o que foi pago ou aguarda cobrança?
4cartões de hoje: Venceram/Pagos/Aguardando/Sem cobrança,“?” atuais. Sem delta(ciclos,não fechamentos); minilinhas na janela14dias(até15datas),zero consulta extra.
```text
4 números → barras por vencimento → tabela/pessoas recolhidas → Disputas intacto
```
Mapa: diário→topo/barras; pagos+aguardando+semTentativa+negados=venceram(total); valorPago fora do eixo de pessoas; tabela/valor/negados/definições/Atualizar→detalhes. Situação atual,não caixa por pagamento. Asaas zerado: preservar condição/código. DisputasPixPanel/Rodar defesa/números/listas/erros inalterados; faixa só com avisos disponíveis.

## 5. Cancelamentos e retenção
**Pergunta:** Quem fica, quem cancela e o que se comprova depois do contato?
5cartões: Save Rate; Retidos; Cancelados; Voltaram a pagar em30dias(cancel_flow.mature_returned/mature/rate,outra coorte); Churn recorrente(último closed/recRate). Primeiros3: retention_events anterior paginado/mesma regra,↑/↑/↓favoráveis,p.p. na taxa. Retorno: RPC anterior local compartilhada. Churn: mês fechado anterior/↓favorável/minilinha fechados,cache6meses. Sem provedores.
A=pessoas accepted; C=pessoas applied/cancel no intervalo BRT,sem demos. Retidos=|A−C|; cancelados=|C|; Save Rate=|A−C|/(|A−C|+|C|). Cancelamento vence aceite antes/depois,atual/anterior; oferta sozinha fora,vazio→“—”. 3só aceites+30só cancelamentos+2ambos=3/32/**8,6%**. Aceite após cancelar é reativação,não retenção/pagamento.
**Principal pessoas/semana:** segunda→domingo BRT,recortada pelo período; formar A/C dentro de CADA semana,mesma regra. Semana atual/recortada parcial. Pessoa retida numa semana/cancelada noutra pode aparecer em ambas; total do período recalculado,não soma semanal. Sem minilinha de eventos nos cartões.
```text
5 números → retidas × canceladas/semana → tiers | D8–D30 → detalhes
```
Mapa: cartões→topo; eventos/dia/gateway/pausas/motivos→detalhes; tiers/D8–D30(60dias/idade)→secundários; diagnóstico→histograma/detalhes integrais(veredicto/segmentos/exposições/volumes/razões/base/exclusões/Atualizar); cobertura→faixa. RPC accepted/returned separados≠“aceitou E pagou”; voluntary/involuntary/unknown são losses consolidadas,não recLosses: composição consolidada separada,nunca dividir recRate.

## Técnica: consulta, leitura completa e foto
**RPC só leitura**, migração aditiva: has_role(auth.uid(),admin) obrigatório para authenticated; service_role explícito para foto; negar anon/PUBLIC/não-admin. STABLE/SECURITY DEFINER/search_path fixo/referências qualificadas; sem escrita. Entrada dias BRT/fim exclusivo/corte/versão; saída agregados/cobertura,sem IDs/UA/meta bruto; agregar antes do teto1000,grupos pagináveis.
Primeiro landing_view por(created_at,id)→meta.lp; primeiro page_view→meta.path; nunca lp do checkout. Suspeita=landing_view viewport1920x1080 e nenhum evento além de landing_view/ad_landing; estimativa. Humanas=registradas−suspeitas; engajadas=outro evento. PIX: pix_copy.checkoutSessionId→checkout_sessions.id/completed,deduplicar/validar/recusar ambiguidade. Cartão=embedded_mounted+return_view,aproximado; união no total evita duplicação. Não usar purchase_confirmed/subscription_confirmed/pix_authorized/form_submit. Anúncio=ad_landing ou fbclid/utm_ em search; celular=ua iphone/android/mobile. Normalizar identificação sem dados pessoais/query/fragmento,não lista fixa.
26.379eventos11/11–10/12: limites20k/30k atuais sem ordem/teto1000 cortam. Cobertos→RPC; restantes→UMA leitura compartilhada/paginada/cursor(created_at,id)/corte/cache/erro explícito; sessões legadas também paginadas,CAPI mantém janela fixa.
SELECT candidato90dias(59.889eventos):**705,7ms**; authenticated tem8s. Índices created_at/step+created_at/eventos e PK/id/status/sessões existentes: não propor novo índice agora. Medir RPC final repetidamente com authenticated no lote2; acima8s,revisar execução/índice específico antes de liberar.
**admin_page_metrics_daily:** PK(dayBRT,type landing/checkout,page); contagens etapas/humanas/registradas/suspeitas/engajadas/anúncio/celular/união paga/métodos; versão/computed_at/cobertura. Só agregados,numeradores,não média de taxas; sem IDs/meta/PII. RLS SELECT admin,grants explícitos,escrita service_role,anon sem acesso. Guarda indefinida em politica-dados.md,fora R1–R4.
**Dedup diária:**9sessões landing/11checkout atravessam dias; não somar distintos diários como únicos. Foto atribui sessão/tipo ao primeiro dia de entrada **no mês BRT**,etapas da coorte mensal. Meses completos somam essa versão; customizado/cruzamento de meses→RPC exata,não soma como únicos.
Foto existente/cron93 ativo5min: bloco isolado/upsert idempotente,erro loga/segue; snapshots/admin_metrics_daily intactos. **Revisar60dias**(PIX observado até55d21h;6acima30dias),consultando meses envolvidos para dedup; atualizar dias de entrada. Sem garantia de atraso máximo: varredura histórica limitada/rotativa no mesmo job enquanto fonte existe. Flag isolada desliga histórico/reimplantar foto,não cron.
Backfill01/09/2026 em lotes mensais pela foto,rerodável sem incrementar/duplicar,corte registrado; reconciliar grupos residuais. Fonte não recompõe apagados; cobertura reduzida não substitui foto confiável por zero/fonte menor,gera aviso. Preservar histórico contra exclusões de nunca pagantes após12meses; sem apagar dados existentes.
Painel: mês completo coberto→foto; atual/customizado/sem versão→RPC local/cache5min. Vendas comparáveis desde01/09(PIX agosto3/62,depois95–97%); sem fonte anterior compatível,sem delta. Mês atual parcial; pagamento tardio atualiza coorte,computed_at visível.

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
