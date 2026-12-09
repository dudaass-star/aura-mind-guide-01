# Política de dados — implementação e validação em 09/12/2026

## Resultado e pendência explícita
A política compartilhada, a prévia administrativa e o suporte transacional foram adicionados. Só `cleanup-inactive-users` e `admin-data-erasure` são implantadas. Nenhuma exclusão ou anonimização real, envio, IA ou publicação do site foi executada na validação.

**Não declarar a política integralmente concluída:** a atualização `admin-billing-refresh` faz upsert de cópias financeiras a partir do provedor e pode repor dados pessoais retirados pela anonimização. O código desse escritor não foi alterado. R2 e R4 com vínculo financeiro estão bloqueadas até a decisão do dono sobre uma proteção de gravação. A pergunta correspondente foi enviada; o job 29255 permanece em **dry_run:true**, às 06:00 UTC, até essa conclusão. R1/R3 e as prévias já estão implementadas e testadas.

## Regras aprovadas
1. Conteúdo de quem está atualmente canceled: prazo máximo de 12 meses do cancelamento atual. Quem voltou não entra. Perfil, plano, pagamentos e fatos numéricos de sessões permanecem.
2. Identidade de relação encerrada: cinco anos do pagamento positivo local ou do cancelamento, o que for mais recente. Valores, datas, status e plano permanecem. O login é removido para eliminar também metadata e identidades OAuth; o perfil conserva seu identificador técnico, sem chave nova de métricas.
3. Trial/degustação e contatos externos comprovadamente nunca pagantes: 12 meses sem interação. Qualquer vínculo financeiro, identidade ambígua ou falha de leitura preserva.
4. Pedido da pessoa: prévia e confirmação exclusiva de admin; conteúdo/arquivos/perfil/login removidos, pagamentos anonimizados. Bloqueio por relação ativa, mandato incerto, disputa aberta ou proteção financeira pendente. Não confundir essa ação com cancelar assinatura.

### Exceções intactas
- `cleanup-tts-audios` e seu cron não mudam: voz de quem não tem acesso segue descartável após 60 dias; texto até 12 meses permite regeneração. A rotina central cobre somente sobras. `shared` continua com sete dias.
- `suppressed_emails` e `email_unsubscribe_tokens` não são lidas nem alteradas pela política; permanecem como estão para respeitar o descadastro. Sem HMAC/migração de emails ou mudança nos emissores.
- Disputas/evidências permanecem enquanto abertas ou no prazo de contestação. Não há prazo oficial estruturado confirmado neste projeto; preservar, sem inventar prazo de sete dias a partir da URL assinada.
- Demos e catálogo/editorial/configurações permanecem.

## Datas conservadoras
Dez canceled não têm `canceled_at`. A primeira observação da rotina efetiva fixa um marco conservador, combinado com `updated_at`, vigência, interação e pagamento; a simulação usa hoje sem escrever o relógio. Não usar criação de perfil como data de cancelamento. Datas inválidas preservam.

## Simulação e SQL independente
Dry-run real como administrador em **09/12/2026 23:49:07 UTC**: HTTP200, success true, candidates0, deleted0, content_12m0, identity_5y0, unpaid_12m0, requested0; canceled_without_date10; errors[]; pending_manifests0. O cenário de pedido não é automático; nenhum perfil real foi usado para executar exclusão.

SQL independente de leitura (na mesma leitura, 114 cancelados, dez sem data, zero estados operacionais e zero auditorias; as quatro RPCs privadas recusam anon/authenticated e permitem service_role):
```sql
SELECT
 count(*) FILTER (WHERE status='canceled' AND canceled_at<now()-interval '12 months') AS content_12m,
 count(*) FILTER (WHERE status='canceled' AND canceled_at<now()-interval '5 years') AS identity_5y_before_payment_guard,
 count(*) FILTER (WHERE status IN ('trial','degustacao') AND
   greatest(created_at,last_user_message_at,last_message_date::timestamp AT TIME ZONE 'America/Sao_Paulo')
   <now()-interval '12 months') AS unpaid_12m_before_payment_guard,
 count(*) FILTER (WHERE status='canceled' AND canceled_at IS NULL) AS canceled_without_date
FROM profiles;
```
Resultado: **0, 0, 0, 10**. Financeiro e interação persistida só reduzem esse conjunto vazio. Checkouts/recuperação/pagamentos pesquisados não têm registros com 12 meses. A função final repete a checagem de contatos externos por idade e depois por identidade/interação. Não houve inserção de perfil de teste nem execução mutante de SQL para testar apagamento.

## Mapa completo e vínculos
“R1/R2/R3/R4” indica a regra; “manter” não contém histórico pessoal do cliente ou é catálogo/configuração necessária.

| Dados | Destino e vínculo |
| --- | --- |
| `messages`, `weekly_questions`, `user_insights`, `checkins`, `commitments`, `weekly_reports`, `time_capsules`, `user_meditation_history` | **R1/R3/R4**, por `profiles.user_id`; apagar conteúdo e referências de áudio. |
| `monthly_reports`, `monthly_letters`, `weekly_plans`, `user_evolution_summary`, `user_memory_corrections`, `user_milestones`, `user_portraits`, `user_portrait_feedback`, `session_themes`, `thematic_snapshots` | **R1/R3/R4**: memórias e conteúdo derivado também precisam desaparecer. |
| `sessions`, `session_coverage_analyses` | **R1/R3/R4**: limpar resumos, foco, insights, compromissos, preparação, reframes, continuidade e diagnósticos; manter data/status/duração para a estrela-guia. `session_ratings` mantém somente nota/data até R3/R4. |
| `journey_episode_progress`, `journey_reflection_feedback`, `user_journey_history` | **R1**: apagar reflexões/respostas, preservar progresso numérico; **R3/R4**: excluir vínculo pessoal. |
| `profiles`, `aura_response_state`, `conversation_followups`, `chat_response_recovery`, `scheduled_tasks`, `notification_deliveries` | **R1**: limpar insights/cápsulas/rascunhos/contextos pendentes e cancelar trabalho futuro; **R2/R3/R4**: anonimizar ou excluir identidade e tokens. |
| `chat-audios`, `aura-tts-audios` | **R1/R3/R4**, pelas pastas `${user_id}/...`; manifesto e reconciliação de objetos. Em `aura-tts-audios`, a rotina central cobre só o que sobrar da limpeza existente de 60 dias para quem não tem acesso; texto até 12 meses permite regenerar voz. `shared` segue sete dias. `cleanup-tts-audios` e seu cron ficam intactos. |
| `asaas_payments`, `asaas_pix_authorizations`, `woovi_charges`, `woovi_subscriptions`, `inter_pix_charges`, `inter_pix_recurrences` | **R2/R4**: `profiles.id`; retirar identidade, CPF, atribuição e `raw_payload`, preservando fatos financeiros. Nunca R3 quando houver evidência de cliente. |
| `admin_billing_provider_snapshots`, `inter_webhook_events`, `woovi_webhook_events` | **R2/R4**: remover partes pessoais dos JSONs sem apagar valores/datas/status. `stripe_webhook_events` não contém identidade pessoal explícita: **manter**. |
| `checkout_sessions`, `checkout_access_claims`, `checkout_recovery_attempts`, `checkout_funnel_events`, `recovery_conversations`, `recovery_messages`, `taster_offers` | **R3** para nunca clientes após 12 meses; **R2/R4** para clientes. Resolver por `profile_id`/checkout/provedor e somente então telefone/email únicos. Tentativas podem cair em cascata do checkout; mensagens por telefone exigem vínculo validado. |
| `dunning_attempts`, `retention_offers`, `retention_events`, `retention_offer_events`, `retention_tokens`, `cancellation_feedback` | **R2/R4**: preservar fatos e contagens sem identidade/payloads pessoais. Não apagar como lead quando indicam relação financeira. |
| `support_tickets`, `support_ticket_messages`, `support_ticket_drafts`, `support_ticket_actions`, `support_kb_gaps`, `support-attachments` | **R3** para contato nunca cliente; **R2/R4** para cliente. Ticket liga mensagens/drafts/ações em cascata, mas objetos `${ticket_id}/...` exigem exclusão explícita. Assuntos, corpos, headers e snapshots entram. |
| `woovi_disputes`, `dispute-evidence` | **Exceção/R2/R4**: preservar integralmente enquanto aberta ou no prazo de contestação. Sem prazo oficial confirmado, preservar; URL assinada de sete dias não é prazo jurídico. |
| `email_send_log`, `failed_message_log`, `meta_identity_cache`, `short_links`, `zapi_message_dedup`, filas `auth_emails`/`transactional_emails` e DLQs | **R2/R3/R4**, por usuário ou contato único; incluir conteúdo, metadata, erros, URLs e mensagens ainda enfileiradas. |
| `suppressed_emails`, `email_unsubscribe_tokens` | **Manter como estão — exceção documentada:** guardar o email de quem pediu para sair respeita o descadastro. R2, R3 e R4 não tocam nessas tabelas; sem HMAC, migração de emails ou mudança na leitura do envio de emails. |
| `movement_members`, `movement_recognitions`, `movement_referrals`, `movement_usage_events` | **R2/R4**: remover nome público, consentimentos/vínculos e hashes quando houver identidade; **R1** não apaga participação comunitária automaticamente. |
| `portal_access_requests`, `user_portal_tokens`, `push_devices`, `push_notification_events`, `portal_value_events`, `demo_access_invites` | **R2/R3/R4**: revogar acesso/dispositivos e anonimizar eventos; demos reais fictícias permanecem fora da limpeza automática. |
| `chat_turn_metrics`, `token_usage_logs` | **R1 mantém métricas**; **R2/R4** desvincula identidade sem apagar agregados de custo/latência. |
| `instagram_interactions` | **R3** após 12 meses para conteúdo social antigo; não associar a cliente por suposição. |
| `meditations`, `meditation_audios`, `meditation_audio_chunks`, bucket `meditations`; jornadas/episódios; blog/`blog-covers`; KBs curadas; planos, templates, configurações e snapshots agregados sem identidade | **Manter**: catálogo, conteúdo editorial ou configuração, não histórico individual. `gemini_cache` guarda apenas hash/nome/expiração e segue expiração existente. |


### Complementos do inventário
- `user_roles`: direitos de login; em R3/R4 saem com a conta; em R2 a conta também é removida, sem criar conta fictícia.
- `admin_metrics_snapshots`: cache agregado de indicadores. Não reconstruir métricas nem modificar RPCs; campos auditados incluem contagens e séries por usuário; renovação continua pela rotina existente, sem chave nova de métricas.
- `instance_health_logs`, `whatsapp_instances`, `whatsapp_templates`, `template_definitions`, `email_send_state`, `system_config`, `recovery_agent_config`, `plan_configs`: manter configuração/saúde operacional e identidade do serviço, não apagar como dado de cliente.
- `blog_clusters`, `blog_posts`, `editorial_calendar`, `content_journeys`, `journey_episodes`, `meditations`, `meditation_audios`, `meditation_audio_chunks`, `support_knowledge_base`, `recovery_knowledge_base`: catálogo editorial/KB; manter. Conteúdo pessoal em gaps de suporte é tratado pelo ticket resolvido, não por busca textual presumida.
- `v6_opening_usage_limits`: controle efêmero anônimo; mantém a expiração existente. `gemini_cache` tem hash/nome/expiração, sem conteúdo individual local identificável.
- `instagram_config`: configuração do serviço, manter. `instagram_interactions` antigas sem vínculo confiável com cliente são preservadas e contadas como unresolved_social; não deduzir telefone/email a partir de username.
- `support_kb_gaps`: vínculo por `source_ticket_id`; casos sem vínculo seguro preservados. `checkout_funnel_events`/eventos de provedor: só objetos com identidade ou referência exata são associados; objeto anônimo sem vínculo não é atribuído por suposição.

### Buckets reais
| Bucket | Objetos auditados | Destino |
|---|---:|---|
| chat-audios | 4.895 | Pasta UUID de login; R1/R3/R4 e manifesto explícito |
| aura-tts-audios | 966 | Sobras da política TTS existente; pasta UUID e R1/R3/R4 |
| support-attachments | 25 | Pasta ticket UUID; R2/R3/R4, preservando exceções |
| dispute-evidence | 17 | Preservar por prazo de contestação não confirmado |
| meditations | catálogo | Manter biblioteca pública |
| blog-covers | catálogo | Manter biblioteca privada/editorial |

## Travas e execução
- Paginação de 500 registros, listagem paginada de arquivos; busca por IDs antes de telefone/email normalizados, recusa de colisão entre perfis ou vínculo financeiro de outra pessoa.
- Registros de conteúdo e financeiro são planejados por chave real da tabela, não por nome genérico `user_id`. `profiles.id` e `profiles.user_id` não são intercambiáveis.
- Banco aplica operações sob bloqueio/revalidação do perfil e imagem anterior de cada registro, na mesma transação; filhos antes dos pais, ponte de sessão eliminada antes da exclusão. Volume superior a 10.000 operações por pessoa é preservado para processamento específico, não truncado.
- Manifesto privado é gravado antes da operação e marcado atomicamente com database_done. Storage/auth/filas são reconciliados depois, de forma recuperável. Não há transação única entre banco e Storage/Auth; falha mantém manifesto e não declara conclusão.
- Login/pastas UUID não são removidos por telefone. Após R1/R2, retorno à condição active interrompe remoção de arquivos pendentes.
- Prévia não grava nem exclui; confirmação HMAC de cinco minutos vincula admin, perfil e fingerprint integral dos dados. Alteração de dados ou expiração exige nova prévia.
- Auditoria final guarda somente data, admin e contagens. O manifesto transitório é privado, contém o necessário à recuperação e é removido após reconciliação. Logs de execução não têm nome/telefone/email/texto de conversa.

## Efeito nos números
Sem chave pseudônima nova e sem alterar `admin_billing_retention_conversion` ou `admin_checkout_recovery_summary`.
- R1 conserva datas/status/duração/nota, valores e fatos necessários aos indicadores.
- Exclusão a pedido retira a pessoa dos números históricos: estimativa de **uma pessoa por pedido**. Ela pode aparecer em vários fluxos; não significa uma única linha alterada no painel. Tentativas e eventos financeiros mantidos ficam sem identidade.
- R3 pode reduzir históricos antigos de checkout/recuperação após 12 meses; não manter contatos além da política só para preservar uma contagem.
- Não prometer que apagar um perfil sozinho remove todas as participações de RPCs: o plano inclui desvincular identidade nas ofertas/dunning/feedback/eventos e remover checkouts a pedido.

## Retorno sem histórico
Auditoria de leitura: ConversarTab apresenta estado inicial com messages=[]; app-chat aceita a primeira mensagem; o agente aceita dedupedHistory vazio e acrescenta a mensagem atual. Insights/checkins/compromissos ausentes não são pré-requisitos. O perfil e direito de acesso são necessários; cancelado continua bloqueado até voltar a ter direito. Estados de cápsula, insights pendentes e memórias derivadas são limpos pela política. Não foi chamada IA nem enviada mensagem para comprovar resposta real; validação por código e fixtures. Tela aberta pode conservar itens em memória até recarga; não prometer apagar caches privados fora do projeto.

## Backups e logs externos
- Backup diário do banco, aproximadamente 14 dias; não inclui Storage, não há PITR. Inventário real de backups não foi consultado.
- Documentação não garante apagamento físico imediato de arquivos nem prazo geral de retenção dos logs de Edge Functions. Visualização de cinco dias não é prazo de guarda.
- Lookback de Server logs até 180 dias e audit logs Enterprise por 13 semanas têm escopos próprios; não são garantia geral para este projeto.
- Referências: https://docs.lovable.dev/features/database-backups , https://docs.lovable.dev/features/storage , https://docs.lovable.dev/features/logs , https://docs.lovable.dev/features/audit-logs .
- Registro fiscal completo permanece nos provedores conforme decisão do dono. Não foi executada nem declarada exclusão nos provedores externos.

## Validação
- **46 testes Deno passaram**, inteiramente simulados: política temporal/BRT, limites, retorno, data ausente, pagamento, colisão, paginação de1.501, confirmação, falhas de leitura/storage, manifesto e autenticação.
- Funções reais: anônimo/token inválido401; admin dry-run200; admin solicitando execução automática403, reconferidos após a implantação final; perfil inexistente na prévia404. Não-admin403 em teste simulado, sem usar cliente real.
- Navegador1280×1800: detalhe real de cliente active bloqueou a prévia; contagem/checkbox de confirmação testados com resposta sintética e POST execute interceptado; zero escritas reais. Screenshots temporários não são dados de produto nem prova de exclusão real.
- deno check nas duas funções e testes, sem Cannot find name; build da plataforma conferido após alterações. Sem teste mutante do banco, nem exclusão de objetos reais.

## Arquivos e migrações
- `supabase/functions/cleanup-inactive-users/index.ts`, `handler_test.ts`.
- `supabase/functions/admin-data-erasure/{index,auth,handler_test}.ts`.
- `supabase/functions/_shared/data-retention/{policy,store,engine,confirmation}.ts`, testes e AGENTS.md.
- `src/pages/AdminUsers.tsx`: ação no diálogo existente, sem rota nova.
- Migrações aditivas0030 (estado/auditoria/RPC privada),0031 (conferência atômica/filas),0032 (ponte de sessão),0033 (perguntas semanais),0034 (reconciliação de fila/arquivo). Foram separadas para corrigir contratos sem reescrever migração aplicada; nenhuma excluiu dados existentes.
- RPCs novas internas: data_retention_schema, data_retention_apply, data_retention_queue_items, data_retention_delete_queue_item. Todas são service-role-only; não são novos indicadores.
- Tipos e metadados gerados pelas ferramentas, não escritos manualmente.
- `docs/admin/politica-dados.md` e `roadmap.md`.

## Pendências que dependem de decisão/evidência
1. Autorização da proteção de gravação para evitar reimportação financeira; até lá, casos financeiros R2/R4 são preservados e o job29255 fica em simulação.
2. Prazo oficial de contestação: sem confirmação, preservar disputas/evidências; nenhuma regra de prazo fictícia foi aplicada.
