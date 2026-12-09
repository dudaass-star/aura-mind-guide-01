# Política de guarda, anonimização e exclusão de dados

## Objetivo e limites
Implementar as quatro regras decididas, sem alterar `aura-agent`, `aura-tts`, micro-agentes, prompts, templates, modelo salvo, `recovery_agent_config`, webhooks ou qualquer cron além do **29255**. Nenhum envio, IA real, exclusão ou anonimização real na validação; não publicar o site.

## Auditoria confirmada em 09/12/2026
- `cleanup-inactive-users` já está protegida: admin só simula, cron gerenciado autenticado, `dry_run` padrão true, paginação e revalidação. O job **29255** está ativo às 06:00 UTC com `dry_run:false`.
- `cleanup-tts-audios` permanece intacta: continua apagando áudios da Aura de quem não tem acesso após **60 dias da criação**; o texto da conversa fica até 12 meses e o App pode regenerar a voz pelo texto. O prazo de 12 meses é máximo, não mínimo. A rotina central cobre somente os arquivos que sobrarem em `aura-tts-audios`; a limpeza de `shared` após sete dias permanece, sem mudar a função nem seu cron.
- Identidades não são intercambiáveis: pagamentos PIX usam `profiles.id`; mensagens/conteúdo usam `profiles.user_id`; checkout, recuperação, suporte e logs podem ter somente telefone/email. Payloads e metadados também podem repetir dados pessoais.
- Há 114 cancelados, **10 sem `canceled_at`**; cinco active, três past_due e cinco canceling têm data antiga. Datas antigas só contam quando o status atual for `canceled`; quem voltou não perde conteúdo.
- Buckets confirmados: `chat-audios` 4.895, `aura-tts-audios` 966, `support-attachments` 25 e `dispute-evidence` 17. Há 21 disputas rejeitadas e nenhuma aberta; não existe prazo estruturado de contestação no modelo atual.
- A conversa aceita histórico vazio: interface tem estado inicial, `app-chat` aceita a primeira mensagem e o contexto do agente funciona com listas vazias. A política deve também limpar memórias derivadas e estados pendentes; apagar somente `messages` não basta. Nenhuma mudança no agente é necessária.

## Simulação SQL de hoje — sem executar a nova rotina
| Caso | Elegíveis agora |
| --- | ---: |
| 1. Conteúdo de cancelado há 12 meses | **0** |
| 2. Anonimização cinco anos após o marco mais recente | **0** |
| 3a. Trial/degustação nunca pagante, antes da salvaguarda financeira | **0** |
| 3b. Contatos externos nunca clientes | **0** |
| 4. Exclusão a pedido | **0 automáticos; somente ação manual** |

Os contatos mais antigos de checkout, recuperação, pagamento, suporte e logs posteriores ao corte confirmam o zero. O cancelamento datado mais antigo é 29/06/2026: conteúdo não antes de **29/06/2027** e anonimização não antes de **29/06/2031** — não 2030, pois o relógio parte do pagamento/cancelamento mais recente. Os dez sem data recebem relógio conservador, nunca `created_at`.

## Regras operacionais
1. **Conteúdo após 12 meses:** somente status atual `canceled`. Manter perfil, plano, pagamentos, datas/status de sessões e métricas numéricas. Limpar conteúdo terapêutico, memórias derivadas, estados de cápsula/conversa e tarefas pendentes que poderiam recriar ou reenviar conteúdo.
2. **Anonimização após cinco anos:** somente relação encerrada; marco = mais recente entre pagamento positivo local e cancelamento. Remover nome, telefone, email, CPF, metadados identificadores e payloads brutos; manter valores, datas, status e plano, sem criar chave pseudônima de métricas. A conta de login é desativada/anonimizada, preservando o UUID técnico para integridade histórica.
3. **Nunca pagantes após 12 meses:** estender trials a `degustacao` sem pagamento e contatos fora de `profiles`. Excluir conteúdo, contato e login. `taster_paid_at`, pagamento positivo, vínculo financeiro ou incerteza preservam e enquadram na regra 2. Demos nunca entram.
4. **Pedido da pessoa:** ação admin no diálogo existente de `AdminUsers`, separada de cancelar cobrança. Prévia por tipo, confirmação explícita e execução em função administrativa própria. Bloquear assinatura ativa/trialing/past_due/canceling ou disputa aberta; incerteza bloqueia. Apagar conteúdo, arquivos, perfil e login; anonimizar pagamentos. Registrar apenas data, admin e contagens.

**Sem `canceled_at`:** usar o marco mais recente comprovado entre `updated_at`, `plan_expires_at`, interação e pagamento, e também a primeira observação na rotina nova; assim o corte nunca antecede a implantação. Sem data válida, preservar. O dry-run mostra os **10** casos separadamente.

**Identidade:** primeiro IDs internos e referências de provedor/E2E; depois email normalizado e variações de telefone brasileiro. Telefone/email só vincula quando aponta para uma única pessoa e não colide com outro perfil ou cliente. Órfãos, colisões ou falha de leitura são preservados e contados, nunca apagados pela primeira variação.

## Mapa de dados e destino
“R1/R2/R3/R4” indica a regra; “manter” não contém histórico pessoal do cliente ou é catálogo/configuração necessária.

| Dados | Destino e vínculo |
| --- | --- |
| `messages`, `user_insights`, `checkins`, `commitments`, `weekly_reports`, `time_capsules`, `user_meditation_history` | **R1/R3/R4**, por `profiles.user_id`; apagar conteúdo e referências de áudio. |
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

## Implementação
1. **Migração aditiva antes do deploy:** tabelas internas para manifesto/reconciliação de objetos, relógio conservador e auditoria de pedidos, com os índices necessários. Sem chave pseudônima de métricas e sem migração de `suppressed_emails` ou `email_unsubscribe_tokens`. RLS habilitada, grants explícitos, somente service role para execução e admin autenticado para auditoria permitida; nenhum dado real apagado/alterado pela migração.
2. **Mesma rotina e job para R1–R3:** estender `cleanup-inactive-users` com casos e contagens separadas por tabela/bucket, paginação, limite por lote e revalidação imediata. Falha de leitura ou identidade preserva; execução parcial retoma pelo manifesto sem declarar sucesso integral.
3. **Cron seguro:** antes de implantar a ampliação, colocar somente o job 29255 em `dry_run:true`; depois das conferências restaurar `dry_run:false`, às 06:00 UTC, sem disparo manual efetivo.
4. **Função administrativa separada para R4:** não flexibilizar a garantia “admin só dry-run” da limpeza agendada. `admin-data-erasure` fará prévia e execução com `getClaims + has_role`; token de confirmação de curta duração vinculado à prévia evita executar uma contagem desatualizada. Testes apenas simulados.
5. **Storage não é cascata:** manifesto com bucket/chave e estado; revalidar, executar em ordem recuperável, reconciliar sobras e registrar somente contagens. Falha não gera sucesso nem perde o controle dos arquivos restantes.
6. **Exclusão a pedido:** verificar provedores localmente, sem chamadas externas; bloquear relação ativa/disputa aberta, preservar exceções, anonimizar fatos financeiros e só então excluir perfil/auth. Prévia mostra bloqueios e contagens por tipo.

## Impacto nos indicadores
- **R1:** nenhum efeito pretendido na estrela-guia ou conversão: datas/status de sessões, notas e fatos financeiros permanecem.
- **R3:** após 12 meses, históricos antigos de funil/recuperação de leads deixarão de ser reconstruíveis linha a linha e contagens históricas poderão diminuir; os 90 dias atuais não mudam hoje. Isso será documentado, não mascarado.
Quem for excluído a pedido sai dos números históricos. Documentar esse efeito em `docs/admin/politica-dados.md`, com estimativa de **uma pessoa por pedido**; uma pessoa pode participar de mais de um fluxo, portanto isso não significa uma única linha alterada no painel. Não criar chave pseudônima de métricas nem alterar `admin_billing_retention_conversion` ou `admin_checkout_recovery_summary`. As linhas financeiras mantidas ficam anonimizadas, sem reconstrução nova da identidade para os indicadores.

## Validação e registro
- Testes simulados para cada regra, limites exatos BRT, retorno do cliente, pagamento posterior, dez datas ausentes, identidade ambígua, várias páginas, mudança concorrente, falha de storage e retomada. Garantir zero escrita em todos os dry-runs e zero chamada real de IA/envio.
- Dry-run admin e cron com contagens por regra/tabela/bucket, comparado a SQL independente: esperado **0/0/0/0**, dez relógios conservadores. Acessos anônimo/não-admin/admin/cron; R4 somente prévia e execução fictícia.
- Simular retorno sem histórico por fixtures e conferir código já auditado; nenhuma exclusão em perfil real ou perfil de teste criado no banco.
- Validar métricas com dados sintéticos antes/depois e volume acima de uma página; `deno check`, testes existentes e build. Nenhuma execução efetiva manual; somente a próxima rotina agendada poderá executar após a validação.
- Registrar política, mapa, SQL, contagens, exceções e arquivos em `docs/admin/politica-dados.md`; atualizar `roadmap.md` e a memória da decisão.

## Backups e logs da plataforma — apenas documentar
Backups diários do banco ficam por **aproximadamente 14 dias**, não incluem Storage e não oferecem PITR. A documentação não garante apagamento físico imediato de objetos nem prazo geral para logs de Edge Functions. O lookback de até 180 dias de Server logs e 13 semanas de auditoria Enterprise não serão apresentados como garantia geral de retenção. Exclusões em provedores externos e cópias fora do projeto não serão declaradas sem evidência própria.


## Lista final de funções e migrações previstas
### Funções
- **Alterar somente `cleanup-inactive-users`**: estender handler, autenticação quando necessária aos novos casos, política, execução e store dentro de `supabase/functions/cleanup-inactive-users/`; atualizar seus testes e adicionar helpers/testes da política de dados. Mantém admin limitado a simulação.
- **Criar `admin-data-erasure`**: prévia e execução administrativa de R4 com autenticação, confirmação, revalidação e testes simulados. Helpers da política compartilhados apenas entre estas duas funções.
- **Não alterar** `cleanup-tts-audios`, `aura-agent`, `aura-tts`, micro-agentes, prompts, funções de envio/descadastro, webhooks, `admin_billing_retention_conversion` ou `admin_checkout_recovery_summary`.

### Migrações
- **Uma migração aditiva de suporte à política de dados**, antes do deploy: manifesto/reconciliação de objetos, relógio conservador de cancelamento sem data e auditoria mínima de pedidos; índices, RLS e permissões restritas correspondentes. Nome/numeração final serão atribuídos pela ferramenta de migração na implementação.
- **Nenhuma migração** de chave pseudônima de métricas, RPCs de indicadores, emails de descadastro ou tabelas `suppressed_emails`/`email_unsubscribe_tokens`. Nenhuma migração exclui ou anonimiza dados existentes.

### Demais arquivos e agendamento
- `src/pages/AdminUsers.tsx`: ação enxuta de prévia e confirmação no detalhe existente, sem tela nova grande.
- `docs/admin/politica-dados.md`, `roadmap.md` e testes da política: documentação e validação após aprovação, com efeitos históricos explicitados.
- Único cron permitido: **29255**, `cleanup-inactive-users-daily-managed`, mantendo 06:00 UTC; nenhuma exclusão ou anonimização real durante a validação.
