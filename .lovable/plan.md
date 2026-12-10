# Fase 8 — etapa 2: cinco abas de Indicadores

## Escopo
Preservar piloto/componentes,Figtree admin,cores neutras,pessoas recolhidas. Exceção: migração consulta/tabela e foto existente. Sem pagamentos/webhooks/cron/aura-agent/aura-tts/micro-agentes/prompts/templates/system_config/recovery_agent_config. Não publicar.
admin-comparison: BRT realizado/anterior igual contíguo,seta/cor/texto,p.p.,igualdade neutra,zero sem percentual fictício,erro≠zero. Nunca chamar admin-engagement-metrics anterior. React Query5min/datas/versão/refresh,leituras compartilhadas. “?” fonte/base/janela; minilinha mesma medida≥2pontos,sem ligar lacunas/versões.

## 1. Receita e base
Quanto da receita está em dia, em experimentação ou em risco?
5cartões/“?” de revenueReconciliation: recurring.brl(pago/mensalizado,não caixa); recurring.customers(pessoas pagas/com cobertura); recurring.contracts(contratos); contracted.brl(potencial); risk.brl??mrrAtRiskBRL(risco). Primeiros3: daily/previous.to exato/mesma versão,↑favorável,minilinha; outros2 posição atual sem delta. Uma leitura. Hoje1linha(10/12,v10),sem anterior: “histórico desde DD/MM”.
```text
5 números → recorrência diária → provedores/classificação → detalhes
```
Mapa: conciliação/parcial→faixa; potencial/pago/experimentação/risco→composição; provedores/contratos/clientes/activeProfiles/estados→secundários; ARR/ARPU/mensalização/fallbacks/pendências/última conferência→detalhes. Principal sem2pontos informa insuficiência.

## 2. Uso e custos
Qual o uso, a qualidade e o custo?
5cartões: activeUsers; activationRate(activatedUsersCount/payingUsersCount); silentPayersCount; closureDialogadaPct(closureDialogada/closureTotal); totalCostBRL+USD. Sem delta/minilinha(recalcularia),zero leitura extra. “?” atuais: ativação/silenciosos ativa/trial,mensagem até3dias de created_at,não trial; diálogo agendado/preços/câmbio iguais. Custo mostra **totalCostBRL/recurring.customers**,R$/pagante,período/estoque atual,sem mensalizar; zero→“—”; custo mensal antigo distinto.
```text
5 números → correções/usuário(8semanas) → conversa/fechamento/custos → detalhes
```
Mapa: volumes/médias/tempo/ativos/Jornadas→detalhes; latência/falhas/turnos/correções100→secundário; unilateral/no-show→fechamento; tipos/pico→principal/detalhes; IA grupos→distribuição; cartões/tabelas/preços/fontes→detalhes; limites/cobertura→faixa. Correções é qualidade,não uso geral.

## 3. Conversão e recuperação
Onde perdemos pessoas e onde começa a continuidade?
4cartões: Abriu uma landing(humanas/consulta); Abriu checkout(sessões/consulta); Começou/Pagou(metrics.checkoutCreatedTotalInPeriod/checkoutCompletedTotalInPeriod,deduplicados cartão/PIX). “?” registrados/suspeitos,sessão≠pessoa; Pagou geral inclui sem vínculo,não soma atribuições.
Navegação: delta/↑favorável/minilinha pela consulta/foto. Começou/Pagou sem delta/minilinha. Taxa Landings→checkout por interseção humana; Começou→Pagou mesmos agregados; checkout aberto→Começou sem taxa. Taxa entre etapas≠delta.
Duas tabelas dinâmicas/volume: vazio→“(sem identificação)”. Landings: registradas/suspeitas/humanas/engajadas/scroll50/CTA/checkout/forma/PIX/cartão aproximado. Checkouts: abriu; PIX modal→gerou→copiou→pagou/abandonou; cartão montou→clicou pagar→recusado→pagou aproximado. Taxas por humanas/aberturas,mesma coorte; scroll/recusa não são requisitos.
Mensal desde01/09; atividade first/last/dias observados,não publicação; avisar dias distintos. Suspeitas(contagem/%registradas) à parte/fora das taxas. %anúncio/%celular sobre humanas/aberturas. Amostra proposta: base<100 ou vendas<10,aviso neutro,não meta.
```text
4 números → dois pares com quebra de identidade → 1ª mensalidade separada
Tendência mensal humana/checkout → Landings | Checkouts
Cobrança/retenção/reativação em destaque → distribuições → detalhes
```
Mapa: funis→pares; eventos/form_submit/definições/taxa legada→detalhes; profundidade→secundário; cliques/origens/plano/CAPI/Match/WhatsApp/histórico→detalhes; recuperação/listas/links/atribuição/Mostrar mais/PaymentDunning intactos,fila em Mensagens. Erros/cobertura/amostra/dias→faixa.
1ª mensalidade=conversion.converted,vencimento/paga até hoje,futuras fora,sem ligação. Panorama cache(0fresco/1local ausente). BillingRetentionConversion:3fluxos/bases maduras iguais,1RPC anterior local compartilhada/cache/p.p.; aceite≠pagamento.

## 4. PIX e disputas
Dentro do que venceu, o que foi pago ou aguarda cobrança?
4cartões de hoje: Venceram/Pagos/Aguardando/Sem cobrança,“?” atuais. Sem delta(ciclos,não fechamentos); minilinhas na janela14dias(até15datas),zero consulta extra.
```text
4 números → barras por vencimento → tabela/pessoas recolhidas → Disputas intacto
```
Mapa: diário→topo/barras; pagos+aguardando+semTentativa+negados=venceram; valorPago não é pessoas. Tabela/valor/negados/definições/Atualizar→detalhes. Situação atual,não caixa; Asaas condicional preservado. DisputasPixPanel/defesa/números/listas/erros intactos; avisos disponíveis→faixa.

## 5. Cancelamentos e retenção
Quem fica, quem cancela e o que se comprova depois do contato?
5cartões: Save Rate/Retidos/Cancelados; Voltaram a pagar30dias(cancel_flow.mature_returned/mature/rate,outra coorte); Churn recorrente(último closed/recRate). Primeiros3: retention_events anterior paginado,↑/↑/↓,p.p.; retorno RPC local compartilhada; churn mês fechado anterior/↓/minilinha fechados,cache6meses. Sem provedores.
A=pessoas accepted; C=pessoas applied/cancel no intervalo BRT,sem demos. Retidos=|A−C|; cancelados=|C|; Save Rate=|A−C|/(|A−C|+|C|). Cancelamento vence aceite antes/depois,atual/anterior; oferta sozinha fora,vazio→“—”. 3só aceites+30só cancelamentos+2ambos=3/32/**8,6%**. Aceite após cancelar é reativação,não retenção/pagamento.
Principal pessoas/semana segunda→domingo BRT: A/C refeitos dentro de cada semana recortada; atual/recortada parcial. Pessoa pode mudar resultado entre semanas; total recalculado no período,não soma semanal. Sem minilinha de eventos.
```text
5 números → retidas × canceladas/semana → tiers | D8–D30 → detalhes
```
Mapa: cartões→topo; eventos/dia/gateway/pausas/motivos→detalhes; tiers/D8–D30(60dias)→secundários; diagnóstico integral/histograma→detalhes; cobertura→faixa. RPC accepted/returned≠“aceitou E pagou”. voluntary/involuntary/unknown=losses consolidadas,não recLosses; separar,nunca dividir recRate.

## Técnica: consulta, leitura completa e foto
RPC read-only por migração: has_role(auth.uid(),admin),service_role explícito para foto; negar anon/PUBLIC/não-admin. STABLE/SECURITY DEFINER/search_path fixo. Dias BRT/fim exclusivo/corte/versão; saída agregados/cobertura,sem IDs/UA/meta. Agregar antes do teto1000,paginar grupos.
Primeiro landing_view por(created_at,id)→meta.lp; primeiro page_view→meta.path; nunca lp do checkout. Suspeita=landing_view viewport1920x1080 e nenhum evento além de landing_view/ad_landing; estimativa. Humanas=registradas−suspeitas; engajadas=outro evento. PIX: pix_copy.checkoutSessionId→checkout_sessions.id/completed,deduplicar/validar/recusar ambiguidade. Cartão=embedded_mounted+return_view,aproximado; união no total evita duplicação. Não usar purchase_confirmed/subscription_confirmed/pix_authorized/form_submit. Anúncio=ad_landing ou fbclid/utm_ em search; celular=ua iphone/android/mobile. Normalizar identificação sem dados pessoais/query/fragmento,não lista fixa.
26.379eventos11/11–10/12,teto1000 corta limites20k/30k sem ordem. Cobertos→RPC; restantes/sessões legadas→leitura compartilhada/paginada,cursor(created_at,id),corte/cache/erros; CAPI janela fixa.
SELECT candidato90dias/59.889eventos:**705,7ms** versus8s authenticated. Índices created_at/step+created_at/eventos e id/status/sessões existentes; sem índice novo. Lote2 mede RPC final authenticated; acima8s,revisar execução/índice antes de liberar.
**admin_page_metrics_daily:** PK(dayBRT,type landing/checkout,page); contagens etapas/humanas/registradas/suspeitas/engajadas/anúncio/celular/união paga/métodos; versão/computed_at/cobertura. Só agregados,numeradores,não média de taxas; sem IDs/meta/PII. RLS SELECT admin,grants explícitos,escrita service_role,anon sem acesso. Guarda indefinida em politica-dados.md,fora R1–R4.
**Dedup diária:**9sessões landing/11checkout atravessam dias; não somar distintos diários como únicos. Foto atribui sessão/tipo ao primeiro dia de entrada **no mês BRT**,etapas da coorte mensal. Meses completos somam essa versão; customizado/cruzamento de meses→RPC exata,não soma como únicos.
Cron93 ativo5min/foto: bloco isolado/upsert idempotente,falha loga/segue,snapshots/daily intactos. **Revisar60dias**(PIX até55d21h,6>30dias),consultar meses para dedup/atualizar entrada; varredura antiga rotativa no mesmo job cobre maiores atrasos enquanto fonte existe. Desligar flag/reimplantar foto,não cron.
Backfill01/09/2026 mensal pela foto,rerodável sem duplicar,corte registrado/grupos reconciliados. Não recompõe apagados; fonte reduzida não substitui foto confiável por zero,gera aviso. Preservar histórico após exclusões12meses,não apagar dados existentes.
Painel: mês completo coberto→foto; atual/customizado/sem versão→RPC local/cache5min. Vendas comparáveis desde01/09(PIX agosto3/62,depois95–97%); sem fonte anterior compatível,sem delta. Mês atual parcial; pagamento tardio atualiza coorte,computed_at visível.

## Números que mudam e testes
Mudam: IA/pagante; Save Rate/retidos/cancelados por pessoa; PAGOU/taxa legada **paid→completed** em cartão/PIX(filtros/denominadores legados iguais,só diagnóstico); Começou/Pagou pelos agregados; Landings humanas/checkout completos; taxas por identidade/suspeita. Outros cálculos iguais; Pagou geral≠vendas atribuídas; 1ª mensalidade separada.
Fixtures estritas: set v2 3441→666→121,v4 355→55→7; out v2 3185→645→132; nov v5 2936→493→81,v2 1176→220→36; dezaté10 v6 1208→213→19,v5 744→119→20. Checkout11/11–10/12: /v2/checkout927→117PIX+9cartão;/v6/checkout244→19+2. Reproduzir fixtures,não congelar valores vivos; checkout confirmado,mês vivo com diferenças pequenas: conferir coorte/corte antes da migração.
Simulações: primeiras entradas/dedup/desconhecido/suspeitas/dimensões/PIX/cartão aproximado/overlap; paginação>1000/cache/erros; semanal cancelamento antes/depois/demos/parciais/3+30+2; IA/zero; histórico/versões/lacunas; backfill idempotente/03UTC/PIX60dias/falha/fonte reduzida; RLS admin/service/anon/não-admin; barrasPIX/regressão Visão geral/menu. Navegador1280/393/320,claro/escuro/teclado/“?”/faixa/recolhíveis. Sem envio/IA/escrita em testes; na implementação só migração/foto escrevem.

## Lotes e próximo plano
1. Receita+Uso, só frontend. **Parar para conferência.**
2. Migração(consulta+foto), Conversão/comparativo e Cancelamentos. **Parar.**
3. PIX. **Parar.** Testar entre lotes isola risco; não publicar.
Compartilhados: grupos opcionais AdminAlertStrip/pontos-lacunas AdminSparkline,defaults iguais; Visão geral intacta. Disputas/PaymentDunning/fila/botões preservados,no máximo contêiner; montar/recolher não age.
Próximo plano, só listar: origem(page/lp/src/utm/anon_session_id) em checkout_sessions via create-checkout/criar-pix-recorrente-woovi; instrumentar /oracoes, escolha de plano da degustação, PIX WhatsApp e /reativar; 1ª mensalidade por página. Não executar nesta etapa.
