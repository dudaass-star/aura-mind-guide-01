# Política de dados — implementação e validação em 09/12/2026

## Resultado
A política compartilhada, a prévia administrativa e o suporte transacional foram adicionados. Implantadas: `cleanup-inactive-users`, `admin-data-erasure` e `admin-billing-refresh` (somente o filtro de gravação). Nenhuma exclusão ou anonimização real, envio, IA, chamada manual a provedores ou publicação do site foi executada na validação.

**10/12/2026 — proteção contra reimportação autorizada e concluída.** R2 e R4 com vínculo financeiro estão liberadas. O job 29255 voltou para `{"dry_run":false}` às 06:00 UTC, sem disparo manual; a primeira execução efetiva é a agendada.

### Proteção contra reimportação financeira
- Antes de qualquer mutação de R2/R4, a política grava em `data_retention_states` apenas `redacted:<HMAC-SHA256>` dos identificadores normalizados (email, telefone, CPF, ids de perfil/login e referências de provedor: assinatura, mandato, pagamento, cliente Stripe). Chave própria: segredo `DATA_RETENTION_HMAC_KEY`. Nenhum dado legível é guardado; sem a chave, a exclusão/anonimização não começa.
- `admin-billing-refresh` passa toda cópia de provedor por `_shared/data-retention/redaction.ts` antes do upsert. No objeto ligado à pessoa (e em tudo que está dentro dele) saem nome, email, telefone, CPF/documento, endereço, ids de usuário e metadata pessoal; ficam valores, datas, status e a classificação do plano (`metadata.plan`/ciclo/trial). Cópia Woovi/Asaas de mandato ou pagamento anonimizado perde todos os dados pessoais.
- Objeto de provedor criado depois do registro não é filtrado: se a pessoa voltar como cliente nova, a nova relação aparece normalmente. Objeto sem data é filtrado (conservador).
- Falha ao ler o registro ou chave ausente com registros existentes: nada é gravado e a cópia anterior permanece. Sem registros, a cópia é gravada como antes.
- Limite assumido: webhooks, auditorias PIX e `woovi-dispute-defense` não foram alterados, por decisão do dono. R2 exige mandato encerrado e R4 exige nenhuma relação ativa, então esses caminhos não devem receber novos eventos dessa relação; se receberem, podem gravar dados novos do provedor.

## Regras aprovadas
1. Conteúdo de quem está atualmente canceled: prazo máximo de 12 meses do cancelamento atual. Quem voltou não entra. Perfil, plano, pagamentos e fatos numéricos de sessões permanecem.
2. Identidade de relação encerrada: cinco anos do pagamento positivo local ou do cancelamento, o que for mais recente. Valores, datas, status e plano permanecem. O login é removido para eliminar também metadata e identidades OAuth; o perfil conserva seu identificador técnico, sem chave nova de métricas.
3. Trial/degustação e contatos externos comprovadamente nunca pagantes: 12 meses sem interação. Qualquer vínculo financeiro, identidade ambígua ou falha de leitura preserva.
4. Pedido da pessoa: prévia e confirmação exclusiva de admin; conteúdo/arquivos/perfil/login removidos, pagamentos anonimizados. Bloqueio por relação ativa, mandato incerto ou disputa aberta. Não confundir essa ação com cancelar assinatura.

### Exceções intactas
- `cleanup-tts-audios` e seu cron não mudam: voz de quem não tem acesso segue descartável após 60 dias; texto até 12 meses permite regeneração. A rotina central cobre somente sobras. `shared` continua com sete dias.
- `suppressed_emails` e `email_unsubscribe_tokens` não são lidas nem alteradas pela política; permanecem como estão para respeitar o descadastro. Sem HMAC/migração de emails ou mudança nos emissores.
- Disputas (`woovi_disputes`) e evidências (`dispute-evidence`, arquivo `dispute-<id>.pdf`) seguem os 5 anos de R2, junto com os pagamentos. Disputa conta como encerrada quando o status é final — o mesmo conjunto do painel de disputas PIX: `REJECTED` (contestação negada pelo Bacen, ou seja, ganhamos), `WON`, `LOST`, `CLOSED`, `REFUNDED`, `CANCELED`, `CANCELLED` — e há data de encerramento: `resolved_at` ou, se nulo, `updated_at`. Status nulo, desconhecido ou não final (ou status final sem nenhuma data) conta como aberta, bloqueia e preserva tudo. Os 5 anos contam do mais recente entre a data de encerramento e o marco R2 (cancelamento ou último pagamento; em R4 sem data de cancelamento, a data do pedido); nunca antes. Em R2, disputa encerrada há 5 anos é anonimizada e a evidência apagada; se ainda não completou, fica guardada até completar. Em R4, disputas encerradas e evidências ficam guardadas como defesa jurídica até essa data; a prévia mostra a quantidade e a data. Na rotina diária, um encerramento registrado depois do marco guardado adia o prazo. Depois disso, a rotina diária as anonimiza e apaga a evidência, desde que continuem encerradas. Cópia já enviada à Woovi fica no provedor.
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
| `woovi_disputes`, `dispute-evidence` | **R2** aos 5 anos (anonimizar disputa encerrada, apagar evidência); **R4** guarda até os 5 anos como defesa jurídica e depois segue R2; aberta bloqueia sempre. |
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
- `admin_metrics_daily`: histórico agregado de uma linha por dia BRT, somente com pagantes, contratos, receita recorrente, conciliação, versão e data do cálculo. Não contém IDs, nomes, emails, telefones nem payload de pessoas; não participa de R1–R4 e não usa chave pseudônima. Guarda indefinida para comparações administrativas de longo prazo (aproximadamente 365 linhas pequenas por ano), sem rotina de expiração. Leitura somente admin e escrita somente service role.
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
| dispute-evidence | 17 | R2 aos 5 anos; R4 guarda até os 5 anos; aberta preserva |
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
- `supabase/functions/_shared/data-retention/redaction.ts` (+ teste) e `supabase/functions/admin-billing-refresh/index.ts` (somente filtro antes da gravação).
- Migrações aditivas0030 (estado/auditoria/RPC privada),0031 (conferência atômica/filas),0032 (ponte de sessão),0033 (perguntas semanais),0034 (reconciliação de fila/arquivo), 0035 (anonimização de disputas na rotina privada). Foram separadas para corrigir contratos sem reescrever migração aplicada; nenhuma excluiu dados existentes.
- RPCs novas internas: data_retention_schema, data_retention_apply, data_retention_queue_items, data_retention_delete_queue_item. Todas são service-role-only; não são novos indicadores.
- Tipos e metadados gerados pelas ferramentas, não escritos manualmente.
- `docs/admin/politica-dados.md` e `roadmap.md`.

## Validação de 10/12/2026 (proteção e disputas)
- **58 testes Deno passaram**, todos simulados: cópia sem registros inalterada; nome/email/telefone/metadata retirados e valor/data/status/plano mantidos; CPF e cliente aninhado reconhecidos pelo hash; retorno posterior preservado; cópia Woovi de mandato anonimizado limpa; chave ausente e falha de leitura não gravam; R4 financeira liberada com disputa guardada e data na prévia; R2 anonimiza disputa encerrada e planeja apagar a evidência; disputa aberta bloqueia R2 e R4; registro grava só HMAC; sem chave a exclusão não começa; disputa guardada só entra após 5 anos e se continuar encerrada.
- Nenhum provedor foi chamado e a atualização financeira não foi disparada manualmente; o agendamento existente dela continua rodando com o filtro, que sem registros grava a cópia como antes.
- Simulação real autenticada pelo cron em **10/12/2026 00:51:22 UTC**: HTTP200, success true, candidates0, deleted0, todas as regras 0, disputes_5y0, deferred_disputes0, canceled_without_date10, errors[], pending_manifests0.
- SQL independente na mesma janela: content_12m0, identity_5y0, unpaid_12m0, canceled_without_date10 de 114 cancelados; 21 disputas, todas abertas ou sem encerramento comprovado, nenhuma resolvida há mais de 5 anos; 17 evidências; zero HMACs, zero disputas guardadas, zero estados e zero auditorias.
- Migração aditiva 0035: a rotina privada passa a aceitar a anonimização de `woovi_disputes`; continua só para service_role.
- Job 29255 restaurado para `{"dry_run":false}`, `0 6 * * *`, sem disparo manual.

## Pendências
Nenhuma pendência de decisão. A primeira execução efetiva é a agendada; conferir o resultado dela no próximo relatório.

## Ajuste de 10/12/2026 (disputa com status final conta como encerrada)
- Motivo: as 21 disputas estavam `REJECTED` com `resolved_at` e `resolution` nulos; a regra anterior exigia `resolved_at` e as tratava como abertas, impedindo para sempre a exclusão a pedido e a anonimização aos 5 anos dos donos delas.
- Mudança só na política compartilhada (`openDispute`, novo `disputeClosedAt`) e no plano do motor; reimplantadas apenas `cleanup-inactive-users` e `admin-data-erasure`. Painel de disputas, defesa automática, crons e job 29255 (`dry_run:false`, 06:00 UTC) intactos.
- **62 testes Deno passaram** (simulados), incluindo: REJECTED sem `resolved_at` usa `updated_at`; todos os status finais encerram; nulo/desconhecido e status final sem data continuam abertos; R4 guarda até 5 anos do encerramento; R2 guarda disputa encerrada há menos de 5 anos em vez de anonimizar; encerramento posterior ao marco guardado adia a rotina diária.
- Simulação real como admin em **10/12/2026 01:24 UTC**: HTTP200, candidates0, deleted0, todas as regras 0, disputes_5y0, deferred_disputes0, canceled_without_date10, errors[].
- Prévia da exclusão a pedido (sem execução) para dois perfis cancelados donos de disputa: o motivo "Disputa aberta" sumiu; a prévia mostra "1 disputa(s) encerrada(s) e evidências guardadas como defesa jurídica até 09/12/2031". Ambas seguem bloqueadas por outros motivos legítimos (mandato não comprovadamente encerrado e assinatura de cartão ativa/cobertura), sem token de confirmação.
- SQL independente: das 21 disputas, **21 contam como encerradas**; nenhuma tem `resolved_at`, então a data usada é `updated_at`, entre 09/12/2026 11:00:08 e 11:00:14 UTC (criadas entre 10/09 e 01/12/2026). Zero estados de retenção e zero disputas guardadas depois da validação.
- Observação: a sincronização diária de `woovi-dispute-defense` (11:00 UTC) regrava status e payload de cada disputa ainda listada pela Woovi, o que renova `updated_at` todo dia. Como a data só pode adiar o prazo, isso nunca antecipa nada, mas o relógio dos 5 anos só começa a correr de fato quando a Woovi parar de devolver a disputa ou quando `resolved_at` passar a ser gravado no encerramento (mudança na defesa automática, fora deste escopo).

## Histórico agregado por página — lote 2 (10/12/2026)
`admin_page_metrics_daily` contém somente dia BRT, tipo/página normalizada, contagens de navegação e pagamentos atribuídos, versão, cobertura e computed_at. Não armazena IDs de visitante/checkout/usuário, nomes, e-mails, telefone, UA, search ou metadata. Guarda indefinida, fora das rotinas R1–R4; a fonte crua conserva a política atual. Primeira entrada da sessão no mês é a âncora diária; períodos personalizados usam consulta exata.
Somente admin pode ler, escrita somente service_role da foto; anon sem grant e usuário comum sem política de leitura. A foto preserva contagens anteriores se a fonte reduzir, registra aviso e não recompõe eventos apagados. Não muda a guarda de dados pessoais.

## Origem das vendas novas — lote 1 (10/12/2026)
- `checkout_sessions.sale_origin` é JSON anulável, sem valor padrão e fora do insert crítico. Aceita somente fluxo/página, sessão anônima validada, UTMs/src limitados e indicador booleano de anúncio; nunca URL/query completa, ID de clique ou dados de contato. Versão, horário e proveniência são do servidor. A primeira origem válida será preservada por atualização atômica `id + sale_origin IS NULL`, em tarefa pós-resposta, quando o lote 2 for liberado.
- A origem segue a linha de checkout: R3 elimina o checkout nunca pago após 12 meses sem interação; R2/R4 descartam integralmente o JSON junto aos demais campos pessoais, sem substituição parcial. R1 não antecipa esse descarte. `sale_origin` foi incluído em `personalColumns`; o esquema dinâmico e o manifesto `to_jsonb` já reconhecem a coluna, sem mudança em `data_retention_schema`/`data_retention_apply`.
- `admin_page_metrics_daily_versions` guarda apenas agregados com chave `(day, type, page, metrics_version)`. Leitura administrativa, gravação service_role e guarda indefinida, fora de R1–R4. Não é adicionada ao mapa de dados pessoais, ao manifesto nem à lista de mutações da retenção. Nenhuma foto v1 é copiada ou reescrita; a tabela fica vazia até o lote 4.
- Neste lote só a migração modifica o banco. Validador e testes usam dados simulados, sem compra, provedor, envio, IA ou execução manual da retenção. A origem ainda não é enviada nem gravada nos checkouts. A atualização da política só exige reimplantar `cleanup-inactive-users` e `admin-data-erasure`; agendamento 29255 permanece intacto.
- Sem preenchimento retroativo. O marco “origem gravada desde DD/MM” será definido pelo primeiro checkout real com origem, não pela data desta migração. Reativação, reautorização, troca de plano e códigos gerados pela recuperação continuam fora da cobertura inicial.


## Origem das vendas novas — lote 3 (10/12/2026)
### Captura e limites
- Frontend somente na prévia, sem publicar e sem implantar funções. Primeira entrada em `aura_sale_first_entry` (sessionStorage) uma única vez por sessão: landing ou checkout direto; neste último, `/v6/checkout` vira `lp=v6-checkout`, mantendo o fluxo real `/v6/checkout`. Quiz captura `quiz`; Orações captura `oracoes`. Guarda local efêmera, sem nova tabela ou alteração da política de retenção.
- `src/lib/sale-origin.ts` concentra a captura seletiva e a montagem; `getAnonSessionId` é o mesmo do logger do funil. UTMs/src são recodificados para a decodificação única do servidor. Chaves ausentes são omitidas, sem null, URL livre, IDs de clique ou respostas do quiz; `s_unavailable` nunca entra. Reserva conservadora de bytes omite UTMs excedentes, sem truncar valores, para não invalidar o JSON no servidor.
- Origem só nas criações reais de cartão (inclusive prewarm e fallback) e Woovi. Nenhum envio no warmup, status, checkout-app-access, Inter ou Asaas. Os dois meios da degustação enviam origem sem flow e `source=degustacao`; no PIX, a auditoria confirmou que `body.source` só é lido por `scheduleSaleOrigin`, não por preço, persistência crítica ou chamada ao provedor.
- Erro/indisponibilidade da captura retorna objeto vazio e nunca impede compra. Nada muda em layout, textos, valores, provedores, CAPI/pixel, GA4 ou retorno financeiro.

### Limpeza dos novos eventos
- `landing_view.meta.search`: query reconstruída só com chaves de campanha, valores validados pelo mesmo formato do servidor (inválidos ficam vazios), `fbclid=1`/`gclid=1`; teto 200, sem cortar escape percentual, null quando vazia. Sem query original em armazenamento ou banco.
- `landing_view.meta.referrer`: somente origem HTTP(S), ou null. Não há leitor identificado desse campo na aplicação/migrações: 0038 usa `search`, passos e dimensões, não referrer. O botão Voltar em CheckoutV2 e PortalLogin leem `document.referrer` diretamente, que não foi alterado.
- Outra leitura seletiva neste escopo: `CheckoutV2` ainda gravava `?src=` cru em `page_view.meta.src` e aceitava `?lp=` livre em `meta.lp`. Agora src segue validação de marketing e lp segue formato de página. Os corpos para provedores e o retorno de navegação permanecem idênticos.
- Nenhuma linha histórica foi apagada ou reescrita. As oito linhas antigas citadas pelo dono aguardam decisão separada; não foram consultadas nem expostas.

### Marca de anúncio da 0038
- SELECT somente com constantes, usando o PostgreSQL real `~* '(fbclid|utm_)'`: sete exemplos iguais antes/depois (campanha válida, email em UTM, percentual inválido, fbclid, gclid, dados sem campanha e ID de 18 dígitos). Gclid isolado permanece false nessa expressão; a presença é true no novo `ad_click`, sem mudar a definição antiga.
- Limitação explícita: a expressão legada é substring sobre os primeiros 200 caracteres crus, não parser. `?token=utm_exemplo` era true e passa a null/false; é impossível conservar isso com a lista permitida sem inventar uma campanha ou preservar a chave proibida. Campanha/clique que só aparecia depois do corte antigo também pode passar a ser reconhecido. A limpeza não fabrica marcadores para reproduzir esses falsos positivos/negativos; teste documenta o caso. Nenhuma RPC/migração foi alterada.

### Outras URLs encontradas, fora do escopo
| Escritor / destino | Resultado da auditoria |
| --- | --- |
| `src/components/MetaRouteTracker.tsx`, evento `ad_landing` → `checkout_funnel_events.meta` | Referrer completo (até 200) e UTMs selecionadas sem a nova limpeza. É outro registro, fora do escopo; mantido intacto. Não grava `location.search` inteiro. |
| `src/pages/Degustacao.tsx` → `degustacao-signup` | Envia `page_url=location.href`; função repassa como `event_source_url` ao Meta. Não há insert desse page_url na tabela de perfis; `degustacao_source` vem separadamente da campanha. Fora do escopo. |
| CheckoutV2, Oracoes, `src/lib/meta-pixel.ts`, `src/lib/ga4.ts` | URLs completas para serviços externos (Meta/GA4), não uma gravação nossa de query livre. Intactos por limite explícito. `meta_capi_log` grava resposta/resultado do Meta, não o `event_source_url` enviado. |
| `recovery-agent/pix-buttons.ts` → mensagens/metadados de recuperação | `taster_page_url` é link operacional gerado no servidor, não URL de entrada do visitante; mantido intacto. |
| `short_links` e URLs de fatura/autorização/mídia | Links operacionais dos fluxos existentes, não query de aquisição copiada do navegador; política atual permanece. |

### Validação e reversão
- Resultado: 86 testes Deno passaram (13 novos + 73 dos lotes 1/2/guarda), deno check dos testes passou, tipagem automática OK e compilação Vite em 23,13 s. O prebuild de sitemap não foi executado, para não modificar arquivo fora do escopo. Aviso de chunks grandes já existente não impede a compilação.
- Testes unitários executam o montador real com dependências isoladas e passam seus objetos pelo `validateSaleOrigin` real. Corpos TSX reais são comparados à fixture dos corpos do lote 2 e executados em mocks: idênticos exceto sale_origin e source do PIX da degustação; sem envio indevido a outros meios ou consultas.
- Navegador em 1280/393/320: quatro páginas (V6, checkout, Orações, Quiz), primeira entrada preservada, busca limpa e nenhum formulário preenchido ou botão de pagamento acionado. Todas as requisições à Cloud (inclusive warmup/CAPI), WebSocket e serviços de tracking foram interceptadas; zero criação de compra.
- Reversão: retirar apenas o envio/captura frontend; as funções continuam aceitando ausência. Não reverter a limpeza com volta à query crua. Sem backfill, cron, migração, implantação ou mudança em retenção. Lote 4 aguarda conferência.


## Previsão — lote 2 (11/12/2026)
- `admin_forecast_ad_spend` guarda só mês BRT, total em centavos, parcela de campanhas sem venda, observação administrativa e atualização. Não registrar nomes, telefones, e-mails ou outras informações de clientes na observação. Guarda indefinida de fatos agregados do negócio, fora de R1–R4; nenhum vínculo pessoal novo, nenhum cron nem alteração do job29255.
- Leitura/criação/edição/exclusão somente admin por RLS; anon sem grants. A infraestrutura service_role mantém o acesso previsto. Não há gastos fictícios nem reais preenchidos neste lote.
- `admin_forecast_baseline` é somente leitura e devolve agregados. Identidades são resolvidas transitóriamente dentro do banco a partir das fontes existentes; não são retornadas nem persistidas em nova tabela. A guarda das fontes pessoais não muda. Exclusões/anonimizações podem reduzir a capacidade de ligar históricos; a RPC informa lacunas em vez de reconstruir identidade.
- Regras da Previsão não substituem a Visão geral, churn ou históricos existentes. Sem atualização de provedor, envio, IA ou publicação. Testes SQL de anúncios foram revertidos internamente e a tabela terminou vazia.


## Previsão — lote 4 (11/12/2026)
- `admin_forecast_business_assumptions` guarda uma linha do negócio: taxas percentuais e fixas por PIX/cartão, impostos, custos fixos mensais e atualização. Valores ausentes são nulos; não há tarifas ou custos presumidos. Guarda indefinida de fatos administrativos, fora de R1–R4, sem identificadores de clientes e sem inclusão no job 29255.
- RLS habilitada: leitura/criação/edição/exclusão apenas para administrador autenticado; sem privilégios anônimos. Service role mantém acesso de infraestrutura. Formulários não alteram provedores ou configurações de pagamento.
- A base da Previsão separa cobertura paga de autorização viva. Os dois registros sem perfil continuam fora do estoque projetado; não houve reclassificação especulativa do histórico financeiro nem alteração de pagamentos. Renovação histórica e churn existente permanecem independentes.
- Tela consulta a base uma vez na abertura. Edições e retorno ao atual são locais; salvamentos administrativos atualizam o cache sem repetir a RPC. Nenhuma foto diária, rotina, cron ou função foi implantada neste lote.
- Conferência de formulários no navegador interceptou as gravações. Ambas as tabelas administrativas foram verificadas vazias após os testes; nenhum gasto ou custo fictício persistiu.

## Previsão — foto diária (11/12/2026)
- `admin_forecast_baseline_snapshots`: resultado agregado da RPC, dia BRT, horário, duração e versão; sem nome, contato ou identificador individual, verificado antes da primeira gravação e pela rotina. Guarda indefinida, fora da limpeza pessoal/R1–R4 e do job29255.
- Leitura somente admin com RLS, escrita/atualização somente serviço; RPC original conserva autorização e cálculo. Rotina SQL `admin-forecast-snapshot-daily` às03:38UTC/00:38BRT, timeout120s. Não altera cron93 nem outras rotinas. Para desligar, desativar apenas esta rotina; tela conserva última foto e avisa após36h.
- Tela lê foto/cache30min, nunca recalcula automaticamente; custos/gastos permanecem vivos. Sem foto informa base não calculada. Nada publicado ou implantado em função externa.
