# Fase 5 — Indicadores corretos

## Resultado e limites

Período único em BRT e na URL, Panorama com estrela-guia semanal e avisos de sessão, remoção de recortes exclusivos de cartão/semanal e de totais duplicados. Nenhum agente, cron, webhook, template, system_config ou regra de recuperação foi alterado. Não houve publicação, chamada de IA nem comunicação real nos testes.

## Conferência independente

Sessões: `completed` e `no_show`, pela data agendada em America/Sao_Paulo, sem perfis demo. Período de 26/10 a 09/12/2026, início inclusivo e fim exclusivo em BRT.

| Semana | Realizadas | Faltas | Comparecimento | Conferência |
|---|---:|---:|---:|---|
| 26/10 | 20 | 31 | 39,2% | SQL e tela coincidem; diverge de 7/11 informado |
| 02/11 | 18 | 15 | 54,5% | Coincide com a tabela enviada |
| 09/11 | 22 | 19 | 53,7% | Coincide |
| 16/11 | 27 | 13 | 67,5% | Coincide |
| 23/11 | 19 | 24 | 44,2% | Coincide |
| 30/11 | 27 | 42 | 39,1% | Coincide |
| 07/12 | 4 | 16 | 20,0% | Coincide; em andamento |

O endpoint de métricas retornou 137 sessões, igual à soma da série semanal. O código anterior já filtrava pela data agendada; foi removido o cartão duplicado, não reescrita uma regra correta.

**Divergência de 26/10:** a semana inteira possui 20/31. Somente 26 e 27/10 representam 7 realizadas e 18 faltas; o restante da semana tem 13 realizadas e 13 faltas. Um recorte móvel de 42 dias iniciado em 28/10 às 18h44 BRT produziu 7/12, não 7/11. Isso confirma que recortar a primeira semana muda sua contagem, mas não confirma qual filtro gerou a tabela original. Não foram ocultadas sessões para forçar os números informados. Para reproduzir 7/11, falta o SQL/intervalo original da comparação.

Avisos de sessão, sem demo:

| Período / recorte | Falharam | Enviados |
|---|---:|---:|
| 26/10–09/12, toda category=session | 144 | 435 |
| 12/11–09/12, toda category=session | 63 | 296 |
| 12/11–09/12, monthly_schedule_available / WhatsApp | 63 | 18 |
| 12/11–09/12, monthly_schedule_available / push | 0 | 11 |

Na primeira conferência, enviados eram434/295; a nova conferência SQL e tela encontrou435/296. O registro adicional é um session_reminder_24h de09/12 às19h00 BRT, produzido pelo funcionamento normal já existente, não por teste.

As 144 falhas são monthly_schedule_available no WhatsApp, com `metadata.error` indicando template checkin indisponível. O número 18 não é o total de enviados da categoria inteira. O bloco distingue totais da categoria e envios do mesmo tipo/canal. Nenhum reenvio ou alteração do template.

## Tabela de conferência dos cartões

“Sim” significa seleção geral BRT; “Não” significa posição atual, histórico ou janela fixa indicada na apresentação. “Misto” é detalhado como sim/não por subindicador. As definições de retenção, dunning, PIX, disputas e recuperação continuam para fase 6, salvo limites BRT, títulos e remoções exclusivas desta fase.

### Visão geral

| Cartão/indicador | Aba | Fonte | Respeita período? | Decisão | Motivo |
|---|---|---|---|---|---|
| Sessões guiadas concluídas por semana | Visão geral | Panorama: sessions.scheduled_at, completed | Sim | Adicionar | Estrela-guia; semanas BRT, sem demo |
| Faltas por semana | Visão geral | Mesma coorte, no_show | Sim | Adicionar | Mesmo denominador do diário |
| Comparecimento semanal | Visão geral | realizadas/(realizadas+faltas) | Sim | Adicionar | Sem denominador = sem taxa; semanas parciais identificadas |
| Avisos de sessão falhos | Visão geral | notification_deliveries, failed | Sim | Adicionar | Visibilidade administrativa, só leitura |
| Avisos de sessão enviados | Visão geral | notification_deliveries, sent | Sim | Adicionar | Proporção da mesma categoria e período |
| Falhas por tipo/canal/motivo e 20 recentes | Visão geral | metadata.error + perfis | Sim | Adicionar | Dados pessoais somente após validação admin |
| Mensalidades previstas | Visão geral | Cobranças e cópias dos provedores | Sim | Manter/corrigir período | Agrupar por vencimento |
| Mensalidades recebidas | Visão geral | Pagamentos comprovados do Panorama | Sim | Manter/corrigir período | Agrupar pelo pagamento, não vencimento |
| Vencidas sem pagamento | Visão geral | Vencimentos selecionados anteriores a hoje | Sim | Manter | Não confundir vencimento de hoje com atraso |
| A receber | Visão geral | Previsões de contratos ativos | Sim | Manter | Futuro dentro do período selecionado |
| Projeção de fechamento | Visão geral | Recebidas + a receber | Sim | Manter | Não é receita garantida |
| Sessões realizadas — total | Visão geral | Soma diária de sessions | Sim | Remover | Duplicado da estrela-guia/diário |
| Pessoas que conversaram no App — diário | Visão geral | messages, role=user, channel=in_app | Sim | Manter | Pessoas únicas por dia; sem demo |
| Sessões realizadas e faltas — diário | Visão geral | sessions.scheduled_at | Sim | Manter | Detalhamento da mesma coorte semanal |
| Churn recorrente / base / perdas por mês | Visão geral | admin-monthly-churn | Não: meses inteiros intersectando período | Manter/corrigir seleção | Churn principal, sem rateio diário |
| Conversão D+7 / primeiras mensalidades previstas | Visão geral | Coortes do Panorama | Sim | Manter | Coorte madura pelo vencimento original |
| Pagas do previsto / taxa de conversão D+7 | Visão geral | Mesma coorte e pagamentos comprovados | Sim, cobertura até atualização | Manter | Cancelados permanecem na base; pagamento tardio permanece na coorte |

### Receita e cobranças

| Cartão/indicador | Aba | Fonte | Respeita período? | Decisão | Motivo |
|---|---|---|---|---|---|
| Potencial mensal de assinaturas vigentes | Receita e cobranças | revenueReconciliation | Não: agora | Manter/corrigir título | Estoque contratual não é caixa |
| Recorrência adimplente | Receita e cobranças | Contratos com pagamento/cobertura vigente | Não: agora | Manter | Distinta de potencial e recebimentos |
| Em experimentação / risco / a conferir / base conciliada | Receita e cobranças | revenueReconciliation | Não: agora | Manter | Evidência de cobertura, sem tratar risco como pago |
| ARR | Receita e cobranças | Recorrência adimplente x12 | Não: projeção da base atual | Manter/corrigir título | Não é receita anual recebida |
| ARPU | Receita e cobranças | Recorrência adimplente / clientes adimplentes | Não: base atual | Manter/corrigir título | Média mensal da base conciliada |
| Jornadas: abertos/concluídos/reflexões/conversa | Receita e cobranças | portal_value_events e progresso | Sim | Manter | Uso complementar ao Panorama, sem demo |
| Conversa no App: p50/p95 e até 3/5/10/30s | Receita e cobranças | chat_turn_metrics | Sim | Manter | Latência registrada, sem alterar agente |
| Falhas e turnos concluídos / correções por100 | Receita e cobranças | chat_turn_metrics + correções | Sim | Corrigir rótulo | Unidade do cálculo é turno, não conversa terapêutica |
| Correções por usuário / tipos | Receita e cobranças | user_memory_corrections | Sim | Manter | Denominador são pessoas com correções |
| Evolução de correções | Receita e cobranças | Mesma tabela, série de8 semanas | Não:8 semanas fixas | Corrigir título | Não fingir que a série acompanha filtro |
| Match Meta (Purchase) | Receita e cobranças | meta_capi_log | Sim | Corrigir | Antes30 dias/1000 linhas; agora BRT e paginação |
| Fechamento dialogado/unilateral/no-show | Receita e cobranças | sessions, closure_mode | Sim | Manter/corrigir título | Sessões agendadas, sem demo |
| Início de conversa em até3 dias | Receita e cobranças | Perfis active/trial com trial_started_at e primeira mensagem | Não:coorte histórica da base atual | Corrigir rótulo | Não comprova que toda a população é pagante |
| Sem conversa na coorte | Receita e cobranças | Mesmo subconjunto de perfis | Não:coorte histórica da base atual | Corrigir rótulo | Não chamar esse recorte de todos os pagantes |
| Diagnóstico D8–D30: segmentos/exposição/volume/histograma/motivos | Receita e cobranças | admin-churn-diagnosis | Não:60 dias fixos | Manter/corrigir título | Sem mudar endpoint nem análise de retenção nesta fase |
| Variação cartão30d | Receita e cobranças | Cópias Stripe | Não:30 dias | Remover | Exclusivo de cartão |
| Cancelamento da base inicial, detalhes de atraso/motivos Stripe | Receita e cobranças | Base inicial Stripe | Sim/misto | Remover | Churn principal já existe no Panorama |
| Motivos internos30d dentro do bloco antigo | Receita e cobranças | cancellation_feedback | Não:30 dias | Remover duplicação | Motivos internos permanecem em Cancelamentos, no período geral |
| Retenção por coorte0–7/8–30/31–60/61–90 | Receita e cobranças | Assinaturas Stripe | Não:histórico de criação | Remover | Exclusivo cartão; não criar substituto na fase5 |
| Tempo até churn90d | Receita e cobranças | Mesmo recorte Stripe | Não:90 dias | Remover | Exclusivo cartão |
| Conversão madura | Receita e cobranças | Trials legados | Não:histórico | Remover | Semana paga tem coorte D+7 oficial |
| Recovery Rate de cartões | Receita e cobranças | Falhas/status atuais dos perfis | Não:histórico | Remover | Não representa recuperação multimeios |
| Recorrência por plano·cartão | Receita e cobranças | mrrBreakdown Stripe | Não:agora | Remover | Exclusivo cartão |
| Saldo após IA | Receita e cobranças | Recorrência atual − IA mensalizada | Não/misto | Remover duplicação | Margem permanece em Custos de IA |
| Notas MRR/Stripe em tempo real e metodologia antiga | Receita e cobranças | Texto legado | Não | Remover | Contradizem fontes preparadas e cálculo atual |

### Engajamento

| Cartão/indicador | Aba | Fonte | Respeita período? | Decisão | Motivo |
|---|---|---|---|---|---|
| Pessoas que conversaram no período | Engajamento | messages:user, todos canais | Sim | Corrigir título | Não confundir com estoque de clientes ativos |
| Mensagens do usuário / total user+assistant | Engajamento | messages | Sim | Manter | Sem demo; canais complementares ao App diário |
| Sessões Completadas | Engajamento | sessions.scheduled_at, completed | Sim | Remover | Duplicação; regra já era por data agendada |
| Tempo médio de sessão | Engajamento | ended_at-started_at das concluídas agendadas | Sim | Corrigir descrição | Exige início/fim; não mudar duração real |
| Mensagens por sessão | Engajamento | Mensagens dentro dos intervalos das sessões | Sim | Corrigir cálculo | Total de mensagens / total de sessões, não média das médias por usuário |
| Média mensagens/dia por usuário | Engajamento | Mensagens / dias / pessoas que falaram | Sim | Manter | Denominador descrito |
| Ativos hoje que conversaram no período | Engajamento | messages e profiles.status=active | Sim:no numerador; não:base atual | Corrigir título | Não é retenção histórica de coorte |
| Uso e continuidade duplicado | Engajamento | Segundo BusinessDashboard | Sim | Remover | Gráficos já estão na Visão geral |
| Custo total de IA | Engajamento | admin_ai_usage_aggregates + preços existentes | Sim | Manter | Fase3 preservada |
| Projeção de30 dias | Engajamento | Média de IA do período x30 | Sim:base da projeção | Manter | Não é custo realizado do mês |
| IA por cliente ativo hoje/mês | Engajamento | IA mensalizada / base ativa conciliada | Sim:custo; não:base atual | Corrigir título | Explicita estoque atual |
| Margem após IA | Engajamento | Recorrência atual − IA mensalizada | Sim:custo; não:receita atual | Corrigir título | Não lucro; uma apresentação única |
| Custo/dia e alerta | Engajamento | Custo do período / dias | Sim | Manter | Limite existente deR$30, sem mudar configuração |
| Cache/economia e grupos função/modelo | Engajamento | Agregação de consumo existente | Sim | Manter | Tarifas sem preço continuam fora do total |

### Checkout e cobrança / Cancelamentos

| Cartão/indicador | Aba | Fonte | Respeita período? | Decisão | Motivo |
|---|---|---|---|---|---|
| PIX automático diário | Checkout e cobrança | Woovi subscriptions/charges | Não:janela fixa14 dias/posição atual | Corrigir título | Regras ficam para fase6 |
| Disparos de cobrança:pessoas/envios/entregas/falhas/ofertas | Checkout e cobrança | dunning_attempts | Sim | Corrigir período | Retirar seletor próprio; não mudar régua |
| Disputas:registradas/abertas/sem defesa/por100 pagamentos | Checkout e cobrança | Até50 disputas recentes + pagamentos históricos | Não | Corrigir título | Não fingir total completo do período; fase6 |
| Funil de checkout importado:etapas comuns/PIX/pagamento | Checkout e cobrança | checkout_funnel_events + checkout_sessions | Sim | Corrigir período | Mesma seleção; não refazer conversão na fase5 |
| Etapas exclusivas cartão/3DS/abandono/recusa/ciclo8ºdia | Checkout e cobrança | Eventos do funil | Sim | Remover nesta tela | Recortes exclusivos, restante preservado |
| Motivos de recusa do cartão | Checkout e cobrança | card_declined | Sim | Remover nesta tela | Exclusivo cartão |
| Mix de plano na abertura | Checkout e cobrança | page_view dos eventos | Sim | Manter | Não é distribuição dos trials removida |
| Qualidade CAPI/reconciliação Meta do funil | Checkout e cobrança | meta_capi_log / meta-insights | Não:7 dias fixos | Corrigir título | Não alterar função fora do painel |
| Engajamento landing:profundidade/CTA/origem | Checkout e cobrança | checkout_funnel_events | Sim | Corrigir período | Remover calendário mensal interno |
| Retidos/save rate/tier/meio/cancelaram no fluxo | Checkout e cobrança | retention_events | Sim | Corrigir BRT/demo/paginação/rótulos | Contam eventos; regras e composição por meios aguardam fase6 |
| Recuperação WhatsApp:15min/24h/pessoas/conversões/pulos/erros | Checkout e cobrança | checkout_sessions/attempts | Não:todo histórico | Corrigir título | Não reescrever atribuição na fase5 |
| Recuperação checkout:email/WhatsApp/resultados/lista | Checkout e cobrança | Mesmas fontes históricas | Não:todo histórico | Corrigir título | Supervisão e atribuição ficam intactas |
| Funil checkout geral:criados/pagos/abandono/taxa | Checkout e cobrança | Métricas locais cartão+PIX | Sim; totais históricos à parte | Manter | Não é o funil semanal removido; fase6 |
| PIX automático Asaas:criadas/autorizadas/perdidas/taxa | Checkout e cobrança | asaas_pix_authorizations | Sim:eventos; não:ativas hoje | Corrigir título | Identifica provedor e posição atual |
| Cobrados/sucesso/taxa | Checkout e cobrança | Faturas Stripe | Sim | Remover | Exclusivo cartão |
| Todos trialCards | Checkout e cobrança | Perfis trial e cópias Stripe | Misto | Remover | Plano semanal/card-only e status legados |
| Funil Conversão semanal | Checkout e cobrança | Trials Stripe/perfis | Sim | Remover | Concorria com D+7 do Panorama |
| Distribuição por Plano dos trials | Checkout e cobrança | Mesmos trials | Sim | Remover | Não distribuição do negócio |
| Cancelamentos da coorte cartão | Cancelamentos | Base inicial Stripe | Sim | Remover | Não representa todos os meios |
| Churn Rate e Legado | Cancelamentos | Coorte Stripe/ativos atuais | Misto | Remover | Churn principal apenas no Panorama |
| Pausados | Cancelamentos | cancellation_feedback | Sim | Corrigir demo/paginação/rótulo | Ações no App, não assinantes perdidos |
| Motivos de cancelamento no App | Cancelamentos | cancellation_feedback | Sim | Manter/corrigir demo/paginação | Fonte interna, não todos cancelamentos dos provedores |

## Arquivos alterados

- `src/pages/AdminEngagement.tsx`: filtro/URL, remoções, títulos, período de retenção e Match Meta, proteção de leitura CAPI.
- `src/lib/admin-period.ts`: dias/meses/semanas BRT, validação URL, comparecimento e agrupamento semanal.
- `src/components/admin/BusinessDashboard.tsx`: período controlado, novos blocos e retirada do total duplicado.
- `src/components/admin/SessionIndicators.tsx`: gráfico/tabela semanal e aviso de falhas com detalhes recentes.
- `src/components/admin/MonthlyChurnChart.tsx`: meses intersectando seleção, sem ratear coortes.
- `CheckoutFunnelPanel.tsx`, `LandingEngagementPanel.tsx`, `PaymentDunningPanel.tsx`: período compartilhado; controles internos ocultos somente neste uso.
- `PixAutomaticoDiaPanel.tsx`, `DisputasPixPanel.tsx`, `AdminAiCosts.tsx`: títulos de recortes fixos/históricos e da base atual.
- `supabase/functions/admin-business-dashboard/index.ts` e `session-notifications.ts`: leitura dos avisos somente após autenticação/admin, totais paginados,20 recentes e indisponibilidade explícita.
- `supabase/functions/admin-business-dashboard/access_test.ts`: handler real sem login/não-admin, toda rede simulada.
- `supabase/functions/admin-engagement-metrics/index.ts` e `session-average.ts`: média por sessão, feedback paginado sem demo, versão de cache para não servir regra antiga e tipagem do leitor. Removida segunda propriedade idêntica `wooviActiveUsersCount`; valor mantido.
- `tests/admin-period.test.ts`: períodos, URL, semanas, comparecimento, média ponderada e avisos.
- `src/components/admin/AGENTS.md`, `roadmap.md`, plano aprovado e esta documentação: regras e validação. Memória do projeto registra as exigências permanentes.

## Validação

- 48 testes Bun passaram,126 asserções;2 testes Deno do handler real de acesso passaram. Nenhuma mensagem ou IA real.
- `deno check` das duas funções administrativas em cópia isolada: passou, zero Cannot find name. A comparação com HEAD encontrou18 erros anteriores de tipagem; os ajustes locais do leitor e propriedade duplicada resolveram a verificação sem alterar serviços externos. No diretório principal, o pacote instalado possui uma incompatibilidade local de resolução de `npm:@supabase/supabase-js@2/cors`; a cópia isolada resolve a versão Deno corretamente e verifica os mesmos fontes.
- Navegador admin1280x1800: Panorama e métricas reais para26/10–09/12,137 sessões; gráficos/tabela/avisos coincidem com SQL. Todas abas/remoções, filtros personalizados/7dias, URL/voltar/recarga, lista recente conferidos. Na verificação dos períodos padrão, métricas legadas foram simuladas para impedir gravação automática de snapshots; Panorama novo foi real. Sem erro de página e sem operação de envio. Datas inválidas recusadas e mês completo para previsão conferidos. Churn mensal e diagnóstico preservados foram simulados no roteiro; não foi feita nova auditoria dos seus endpoints. Nenhuma escrita real de teste.
- Sem login: endpoint implantado retornou401. Não-admin: handler real com rede simulada retornou403 antes das leituras privadas. Admin: Panorama real200 com dados conferidos.
- Compilação: build OK após alterações. Implantadas somente admin-business-dashboard e admin-engagement-metrics; site não publicado.

## SQL independente usado

```sql
SELECT date_trunc('week', s.scheduled_at AT TIME ZONE 'America/Sao_Paulo')::date AS semana,
 count(*) FILTER (WHERE s.status='completed') AS realizadas,
 count(*) FILTER (WHERE s.status='no_show') AS faltas
FROM public.sessions s
WHERE s.scheduled_at >= '2026-10-26 00:00:00-03'
 AND s.scheduled_at < '2026-12-10 00:00:00-03'
 AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=s.user_id AND p.status='demo')
GROUP BY 1 ORDER BY 1;

SELECT notification_type, selected_channel, status, metadata->>'error' AS motivo, count(*)
FROM public.notification_deliveries n
WHERE category='session' AND status IN ('failed','sent')
 AND created_at >= '2026-11-12 00:00:00-03' AND created_at < '2026-12-10 00:00:00-03'
 AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=n.user_id AND p.status='demo')
GROUP BY 1,2,3,4 ORDER BY 1,2,3,4;
```
