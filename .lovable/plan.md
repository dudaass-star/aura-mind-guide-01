# Fase 5 — Indicadores corretos em /admin/engajamento

## Objetivo e limites

Uma seleção de período em BRT para a tela, menos indicadores concorrentes e dois acréscimos ao Panorama: sessões semanais e avisos de sessão que falharam.

Não alterar Aura, micro-agentes, agentes de negócio, cron, webhooks, templates, system_config nem recovery_agent_config. Não apagar dados, chamar IA, disparar mensagens ou publicar. Retenção, cobrança, PIX, disputas e recuperação terão apenas remoção de recortes exclusivos e ajustes de período/apresentação necessários; suas regras ficam para a fase 6.

## Auditoria confirmada

- A Visão geral monta `BusinessDashboard` sem `dateRange`; por isso usa seleção própria. Engajamento já passa o período, mas repete os gráficos diários do Panorama.
- O filtro geral usa datas locais do navegador e não persiste na URL. As opções de últimos dias têm contagem inconsistente. Retenção também monta os limites no fuso do navegador.
- **O código atual já conta sessões concluídas pela data agendada**, tanto em `admin-engagement-metrics` quanto no Panorama, excluindo demo. O texto “finalizadas no período” está desatualizado. Não reescrever essa regra como se ainda estivesse pela data de término.
- `MonthlyChurnChart` usa o indicador oficial, mas tem seleção própria de 3/6/12 meses. Os números de churn na aba Cancelamentos e no bloco de cartão vêm de outra base.
- Checkout, landing e cobrança têm períodos próprios. PIX diário é um recorte fixo; disputas usam uma lista recente limitada e pagamentos históricos; recuperação usa todo o histórico. Esses recortes não podem parecer resultados do período geral.
- `notification_deliveries` guarda o motivo em `metadata.error`. Sua política de leitura autoriza somente as próprias entregas, não uma visão administrativa de todas. A consulta do novo bloco ficará no endpoint já protegido do Panorama, sem abrir acesso público ou alterar políticas.

### Conferência inicial dos dados — 09/12/2026

Consultas independentes, BRT, `scheduled_at`, status `completed`/`no_show`, sem demo:

| Semana | Realizadas atuais | Faltas atuais | Conferência com a tabela enviada |
|---|---:|---:|---|
| 26/10 | 20 | 31 | Diverge de 7/11 |
| 02/11 | 18 | 15 | Confere |
| 09/11 | 22 | 19 | Confere |
| 16/11 | 27 | 13 | Confere |
| 23/11 | 19 | 24 | Confere |
| 30/11 | 27 | 42 | Confere |
| 07/12 | 4 | 16 | Confere; em andamento |

A primeira semana diverge mesmo na consulta direta da regra solicitada. Conferir os recortes da comparação durante a validação; não filtrar sessões arbitrariamente para forçar 7/11, nem afirmar uma causa ainda não comprovada.

Avisos: confirmadas 144 falhas de `monthly_schedule_available` em 60 dias, WhatsApp, com o erro informado. Nos 28 dias de 12/11 a 09/12: **63 falhas e 295 enviados** para toda a categoria session. Os **18 enviados** são apenas `monthly_schedule_available` no WhatsApp; esse tipo também tem 11 enviados por push. O bloco terá totais da categoria e detalhamento por tipo/canal para não misturar denominadores.

## Ordem de implementação

### 1. Período único, BRT e URL

- Centralizar regras puras de datas: dia BRT, intervalo inclusivo de dias convertido em início inclusivo/fim exclusivo, semana segunda–domingo e limites de mês.
- Padrão de 30 dias incluindo hoje; opções 7/30/90 dias, mês atual, mês anterior + atual e personalizado. Meses abrangem o calendário completo para preservar a previsão financeira; valores realizados param em hoje. Mostrar claramente essa diferença.
- Persistir início/fim e opção na URL, preservando parâmetros existentes. Validar datas impossíveis, ordem invertida e limite existente de até 366 dias; URL inválida recebe padrão seguro e aviso.
- Passar o mesmo `dateRange` ao Panorama, métricas e componentes que consultam diretamente o período; remover seleções internas quando incorporados nesta tela. Preservar funcionamento independente dos componentes em outros lugares.
- Aplicar os limites BRT às consultas locais de retenção, checkout, landing e cobrança, sem mudar suas definições de negócio. Corrigir datas exibidas no navegador para BRT.
- Recortes realmente fixos/históricos/atuais ficam assim identificados no próprio título, sem sugerir que obedecem ao filtro. Não converter indicadores de estoque atual em indicadores históricos inventados.
- No churn mensal, remover seletor interno nesta tela e mostrar os meses que intersectam o período. Preservar a coorte de mês inteiro e identificar isso no título; não recalcular churn diário nem ratear meses.

### 2. Remover recortes e duplicações

- Renomear “Semanais & Conversão” para “Checkout e cobrança”, preservando a rota e o valor interno da aba.
- Remover todos os `trialCards`, funil semanal Stripe, distribuição por plano desse funil, variação de cartão, recorrência por plano exclusiva de cartão e notas de MRR/Stripe incompatíveis.
- Remover “Cancelamento da base inicial · cartão”, seus detalhes exclusivos, “Churn Rate” e “Legado” de Cancelamentos. Churn principal permanece apenas no Panorama; deixar referência à Visão geral se necessário, sem um terceiro número.
- Remover conversão madura e recuperação de cartões, por serem recortes legados incompatíveis. Remover os recortes de retenção por coorte que dependem exclusivamente de assinaturas Stripe, sem substituí-los por um painel novo.
- Remover o cartão duplicado de sessões concluídas e a repetição do Panorama em Engajamento. Manter os detalhes complementares de duração/mensagens por sessão, com descrição correta da coorte pela data agendada.
- Preservar dados úteis do cancelamento interno, com período e sem vender contagem de ações como churn de assinantes. Remover a contagem “Cancelamentos” cuja fonte é a coorte exclusiva do cartão.
- Preservar custo de IA da fase 3; retirar apenas duplicações do mesmo saldo/margem quando já exibidos no bloco de custos.

### 3. Estrela-guia no topo do Panorama

- Antes dos demais indicadores, gráfico “Sessões guiadas concluídas por semana”: realizadas, faltas e comparecimento.
- Reutilizar os dias já produzidos pelo Panorama, com a mesma coorte: data agendada BRT, completed/no_show, sem demo. Somar segunda–domingo, incluindo semanas sem sessões.
- Comparecimento = realizadas / (realizadas + faltas). Denominador zero aparece como “—”, não como 0% ou 100%.
- Identificar semana atual como “em andamento”; semanas cortadas pelo filtro como “parcial no período”. Não buscar dias fora do intervalo ocultamente. A validação de semanas fechadas usará período que contenha as semanas inteiras.
- Manter o gráfico diário existente como detalhamento, sem duplicar o cartão de total de sessões.

### 4. Avisos de sessão que falharam

- Abaixo da estrela-guia: totais de failed e sent no mesmo período, detalhamento das falhas por tipo/motivo e lista dos 20 mais recentes.
- Consultar `notification_deliveries`, category=session, no intervalo BRT; excluir demo. Contar registros de entrega, não pessoas únicas nem inferir recebimento efetivo a partir de sent.
- Mostrar tipo, canal, motivo, data BRT e nome da pessoa; motivo ausente recebe indicação explícita. Não expor outros metadados privados.
- Leitura no `admin-business-dashboard`, após validação administrativa, usando paginação para os totais e resposta recente limitada. Falha na consulta aparece como indisponibilidade do bloco, nunca zero silencioso.
- Nenhum botão de reenvio, reparo de template ou comunicação.

### 5. Conferência dos cartões restantes

Entregar inventário final por cartão/subindicador com as colunas: cartão, aba, fonte, respeita período (sim/não), decisão e motivo. Não agrupar fontes diferentes sob uma definição única. Decisões-base:

| Cartão/bloco | Aba | Fonte conferida | Período atual | Decisão |
|---|---|---|---|---|
| Mensalidades previstas/recebidas/vencidas/a receber/projeção | Visão geral | Panorama, cobranças e cópias dos provedores | Próprio | Manter; período geral |
| Sessões realizadas e gráficos diários de uso | Visão geral | sessions.scheduled_at / messages in_app | Próprio | Manter gráficos; retirar total duplicado |
| Churn recorrente / base / perdas | Visão geral | admin-monthly-churn | Meses próprios | Manter definição oficial; meses inteiros identificados |
| Conversão D+7 / previstas / pagas / taxa | Visão geral | Coortes do Panorama | Próprio | Manter; período geral |
| Potencial mensal, recorrência adimplente, risco, base conciliada | Receita | revenueReconciliation | Agora | Manter; título “agora” |
| ARR e ARPU | Receita | Recorrência adimplente conciliada | Agora | Manter como projeção/estoque atual |
| Jornadas e conversa no aplicativo | Receita | Progresso/eventos e chat_turn_metrics | Geral | Manter; conferir demo e denominadores |
| Activation Rate / pagantes silenciosos | Receita | Perfis com trial_started_at e primeira mensagem | Histórico da base atual | Corrigir rótulo de coorte; não afirmar pagamento comprovado |
| Correções por usuário / evolução semanal | Receita | user_memory_corrections | Geral + 8 semanas fixas | Manter; identificar recorte fixo no título ou alinhar ao período |
| Match Meta (Purchase) | Receita | meta_capi_log | 30 dias fixos | Corrigir período BRT e paginação |
| Fechamento de sessões | Receita | sessions, closure_mode | Geral, agendadas | Manter como diagnóstico complementar |
| Diagnóstico D8–D30 | Receita | admin-churn-diagnosis | Janela própria | Preservar análise; retirar seletor interno e identificar janela fixa, sem mudar endpoint |
| Usuários/mensagens/médias/retorno | Engajamento | metrics, messages e base ativa atual | Geral + base atual | Manter; rótulos sem confundir atividade com retenção histórica |
| Tempo médio / mensagens por sessão | Engajamento | completed agendadas, started_at/ended_at | Geral | Manter; descrição correta |
| Custo, projeção, custo por cliente, margem, cache e tabela IA | Engajamento | Agregação da fase 3 | Geral + base atual | Manter; corrigir apenas rótulos/período e duplicações |
| PIX diário / disputas | Checkout e cobrança | Woovi, cobranças e disputas | Fixo / lista recente + histórico | Preservar; títulos com recortes explícitos, revisão na fase 6 |
| Disparos de cobrança | Checkout e cobrança | dunning_attempts | Seleção própria | Período geral; regras intactas |
| Funil de checkout / landing | Checkout e cobrança | checkout_funnel_events e checkout_sessions | Mês próprio | Período geral; definições ficam para fase 6 |
| Reconciliação/sinal Meta do funil | Checkout e cobrança | meta-insights e meta_capi_log | 7 dias fixos | Preservar; título explícito |
| Retenção: retidos/save rate/tier/meio/cancelaram | Checkout e cobrança | retention_events | Geral, fuso local | Corrigir limites BRT; regras intactas |
| Recuperação: WhatsApp e checkout abandonado | Checkout e cobrança | checkout_sessions/attempts | Todo histórico | Preservar; título “todo o histórico” |
| Pausados / motivos internos | Cancelamentos | cancellation_feedback | Geral | Manter; conferir demo/paginação; contar ações, não churn |

Os removidos também constarão na tabela final, com suas fontes e justificativas. Valores sem cobertura confiável não receberão fallback que pareça confirmado.

## Detalhes técnicos e arquivos previstos

- `src/pages/AdminEngagement.tsx`: filtro/URL, remoções, títulos e integração do período.
- `BusinessDashboard.tsx`, `MonthlyChurnChart.tsx`: período controlado e novas apresentações; reutilizar dados sem alterar definição financeira.
- Componentes de checkout, landing e cobrança: somente período controlado e títulos de exceções. PIX/disputas: apenas títulos necessários.
- Helper de datas/comparecimento com testes junto aos testes existentes.
- `admin-business-dashboard/index.ts`: leitura administrativa dos avisos. `admin-engagement-metrics/index.ts`: somente correções comprovadas dos indicadores remanescentes, paginação/demo e período; preservar autenticação e chamador interno de snapshots.
- Nenhuma migração necessária nesta proposta. Nenhuma outra função remota será alterada. Documentação de validação, regras técnicas e roadmap serão atualizados na implementação.

## Validação e entrega

1. Testes de últimos N dias inclusivos, virada BRT, segunda/domingo, mudança de mês/ano, fevereiro, personalizado inválido, URL e comparecimento com/sem denominador.
2. SQL independente das sessões semanais, incluindo comparação acima e explicação verificável da divergência de 26/10; avisos por categoria/tipo/canal/motivo com mesmos limites.
3. Navegador admin: todas as abas, URL/voltar, filtro único, períodos personalizados, exceções explícitas, ausência dos blocos removidos e dados dos novos blocos. Bloquear escritas e chamadas de envio/IA nos testes.
4. Verificar acesso administrativo do bloco de pessoas. Testes sem login/não-admin recusados; nenhuma política pública nova.
5. `deno check` nas duas funções de painel se alteradas; comparar com a base e comprovar ausência de novos “Cannot find name”. Conferir build após as últimas alterações.
6. Diff por arquivo provando que nenhuma função fora do painel mudou; tabela completa do item 5. Implantar somente as funções de painel alteradas após validação, sem publicar o site.
