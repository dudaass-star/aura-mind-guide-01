# Fase 5 — Indicadores corretos em /admin/engajamento

## Objetivo e limites

Uma seleção de período em BRT para a tela, menos indicadores concorrentes e dois acréscimos ao Panorama: sessões semanais e avisos de sessão que falharam.

Não alterar Aura, micro-agentes, agentes de negócio, cron, webhooks, templates, system_config nem recovery_agent_config. Não apagar dados, chamar IA, disparar mensagens ou publicar. Retenção, cobrança, PIX, disputas e recuperação terão apenas remoção de recortes exclusivos e ajustes de período/apresentação necessários; suas regras ficam para a fase 6.

## Auditoria confirmada

- Visão geral monta BusinessDashboard sem dateRange; Engajamento passa o período, mas repete seus gráficos. Filtro geral usa datas do navegador, não está na URL e tem contagem inconsistente. Retenção também usa fuso local.
- **O código atual já conta sessões concluídas pela data agendada**, sem demo, nos dois endpoints. O texto “finalizadas no período” está desatualizado; não reescrever regra correta.
- MonthlyChurnChart tem o churn oficial e seleção própria 3/6/12 meses. Cancelamentos e o bloco de cartão usam outra base.
- Checkout/landing/cobrança têm períodos próprios; PIX/disputas/recuperação têm recortes fixos ou históricos.
- notification_deliveries tem metadata.error e política de leitura somente das próprias entregas. Os avisos serão lidos pelo endpoint administrativo do Panorama, sem abrir políticas.

### Conferência inicial dos dados — 09/12/2026

SQL independente: BRT, scheduled_at, completed/no_show, sem demo:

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
- Sem reenvio ou reparo de template.

### 5. Conferência dos cartões restantes

Entregar tabela individual: cartão, aba, fonte, respeita período (sim/não), decisão e motivo. Decisões-base:

- **Visão geral:** manter mensalidades, conversão D+7 e churn oficial; período geral, identificando coortes mensais inteiras. Preservar gráficos diários, retirar total de sessões duplicado.
- **Receita:** manter potencial mensal/recorrência/risco/base conciliada, ARR e ARPU como estoque/projeção atual. Jornadas, conversa, correções e fechamento permanecem se respeitarem período, demo e denominadores. Match Meta passa ao período BRT, com paginação.
- **Activation Rate e pagantes silenciosos:** hoje usam perfis com trial_started_at, não prova de pagamento. Corrigir o rótulo para essa coorte histórica da base atual, sem inventar nova métrica de pagantes.
- **Diagnóstico D8–D30:** preservar análise, retirar seletor interno e identificar janela fixa, sem alterar admin-churn-diagnosis. Recortes exclusivos de retenção Stripe saem.
- **Engajamento:** manter usuários/mensagens/médias/retorno, duração/mensagens por sessão e custos da fase 3. Rótulos distinguem atividade no período, base ativa atual e projeção. Retirar a repetição dos gráficos do Panorama.
- **Checkout e cobrança:** checkout/landing/cobrança usam período geral; retenção recebe limites BRT. PIX diário, disputas, sinal/reconciliação Meta e recuperação mantêm seus recortes identificados no título. Não alterar a lógica desses blocos nesta fase.
- **Cancelamentos:** retirar contagem exclusiva de cartão e churn legado. Preservar pausas/motivos internos com período, demo e paginação, identificando contagem de ações, não perdas de assinantes.

Incluir também os removidos. Não apresentar fallback como valor confirmado.

## Detalhes técnicos

Arquivos: AdminEngagement, BusinessDashboard, MonthlyChurnChart, componentes de checkout/landing/cobrança, títulos PIX/disputas, helper de datas e testes. No servidor, somente admin-business-dashboard (avisos) e admin-engagement-metrics (correções comprovadas dos cartões remanescentes). Preservar autenticação e chamador interno de snapshots. Nenhuma migração necessária. Documentação, regras técnicas e roadmap serão atualizados na implementação.

## Validação e entrega

1. Testes de últimos N dias inclusivos, virada BRT, segunda/domingo, mudança de mês/ano, fevereiro, personalizado inválido, URL e comparecimento com/sem denominador.
2. SQL independente das sessões semanais, incluindo comparação acima e explicação verificável da divergência de 26/10; avisos por categoria/tipo/canal/motivo com mesmos limites.
3. Navegador admin: todas as abas, URL/voltar, filtro único, períodos personalizados, exceções explícitas, ausência dos blocos removidos e dados dos novos blocos. Bloquear escritas e chamadas de envio/IA nos testes.
4. Verificar acesso administrativo do bloco de pessoas. Testes sem login/não-admin recusados; nenhuma política pública nova.
5. `deno check` nas duas funções de painel se alteradas; comparar com a base e comprovar ausência de novos “Cannot find name”. Conferir build após as últimas alterações.
6. Diff por arquivo provando que nenhuma função fora do painel mudou; tabela completa do item 5. Implantar somente as funções de painel alteradas após validação, sem publicar o site.
