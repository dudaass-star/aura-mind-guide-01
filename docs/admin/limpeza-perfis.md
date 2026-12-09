# Limpeza de perfis — validação em 09/12/2026

## Resultado
Somente `cleanup-inactive-users` foi alterada e implantada. Cancelados deixaram de ser candidatos. Trials nunca pagantes exigem mais de 12 meses civis sem interação; a função preserva qualquer vínculo financeiro ou identidade incerta.

Nenhum perfil foi apagado durante os testes ou validação. Nenhuma mensagem, chamada de IA, alteração de templates, webhooks, modelo, recovery_agent_config ou outra função. Site não publicado.

## Auditoria anterior à correção
- Job 15 ativo: `cleanup-inactive-users-daily`, 06:00 UTC / 03:00 BRT; não gerenciado.
- Função sem autenticação interna e com verify_jwt=false; excluía trials após 7/30 dias e cancelados após 60 dias desde a última mensagem, não desde cancelamento.
- 114 cancelados; 43 com última mensagem anterior a 45 dias, incluindo 3 já acima de 60 dias. Um trial, nenhum com 12 meses.
- Chaves estrangeiras confirmadas: exclusões em cascata de conteúdo e histórico; pagamentos PIX mantidos com vínculo ao perfil nulo.

## Critérios novos
Só status `trial`; nunca canceled, canceling, degustacao, taster, demo, active, past_due ou inactive.

Interação: maior messages.created_at com role=user e profiles.last_user_message_at. Corte conservador também considera last_message_date convertido em BRT, created_at e trial_started_at com fallback em created_at. Datas inválidas ou identidade ausente impedem exclusão. Mensagens da Aura não contam como interação do cliente. O aniversário de 12 meses é calculado em BRT, ajustando fevereiro bissexto; limite exato é preservado.

Não existe outra exclusão automática para substituir cancelados. Política futura de 12 meses/5 anos/anonimização e exclusão a pedido permanece fora desta entrega.

### Salvaguarda financeira
Preservar taster_paid_at, asaas_customer_id, email/identidade ausente e qualquer vínculo local em Woovi, Asaas ou Inter, mesmo não pago. Preservar dunning, oferta Stripe ou correspondência de email/user_id nos snapshots locais Stripe. Não consulta provedores externos. A ausência de um histórico completo Stripe não é tratada como prova de nunca ter pago quando existe vínculo conhecido.

Leituras paginadas; revalidação antes de excluir; exclusão condicionada a id, user_id, status trial, updated_at e campos de última interação iguais. Falhas de leitura preservam candidatos e reportam erro, sem falso sucesso. Essa proteção não equivale a uma transação atômica entre tabelas de mensagens/pagamentos e perfil; a validação testou mudanças observáveis antes da exclusão e condições concorrentes do perfil.

## Autenticação e testes de acesso
- `_shared/cron-auth.ts` gerado intacto; não há fallback de service-role/vault legado.
- Credencial gerenciada aceita; administrador validado por getClaims + has_role só pode simular.
- Anônimo sem header: HTTP401 na função implantada.
- Token inválido/legado simulado: HTTP401 na função implantada; sem extrair segredo do vault.
- Administrador real: dry_run:true HTTP200; dry_run:false HTTP403 antes de qualquer limpeza.
- Credencial gerenciada real: dry_run:true HTTP200. Nunca enviada requisição autenticada de cron com dry_run:false durante validação.
- Não-admin: HTTP403 em teste simulado de autorização, sem usar conta real de cliente.
- dry_run padrão true; booleanos inválidos/campos extras/JSON inválido recusados.

## Dry-run real da função implantada
```json
{
  "success": true,
  "dry_run": true,
  "deleted": 0,
  "breakdown": {
    "ghost_trials": 0,
    "expired_trials": 0,
    "old_canceled": 0
  },
  "candidates": 0,
  "preserved_financial_or_uncertain": 0,
  "changed_before_delete": 0,
  "errors": [],
  "cutoff": "2025-12-09T23:06:35.506Z",
  "ran_at": "2026-12-09T23:06:35.506Z"
}
```

Segundo dry-run com credencial de cron: 09/12/2026 23:06:35.991 UTC, HTTP200, os mesmos zeros, nenhuma falha. Logs da função confirmam apenas simulações. Contagem antes/depois: 114 canceled, 1 trial; distribuição dos demais status permaneceu igual.

## SQL independente usado na conferência
```sql
WITH trial AS (
 SELECT p.*,
   (SELECT max(m.created_at) FROM messages m
    WHERE m.user_id=p.user_id AND m.role='user') AS inbound
 FROM profiles p WHERE p.status='trial'
), candidates AS (
 SELECT *, greatest(inbound,last_user_message_at,
   last_message_date::timestamp AT TIME ZONE 'America/Sao_Paulo',
   created_at,coalesce(trial_started_at,created_at)) AS reference
 FROM trial
)
SELECT now() AS audited_at, count(*) AS trials_total,
 count(*) FILTER(WHERE user_id IS NOT NULL AND taster_paid_at IS NULL
   AND reference < now()-interval '12 months'
   AND inbound IS NULL AND last_user_message_at IS NULL) AS ghost_trials,
 count(*) FILTER(WHERE user_id IS NOT NULL AND taster_paid_at IS NULL
   AND reference < now()-interval '12 months'
   AND (inbound IS NOT NULL OR last_user_message_at IS NOT NULL)) AS expired_trials,
 0 AS old_canceled,
 (SELECT count(*) FROM profiles WHERE status='canceled') AS canceled_preserved
FROM candidates;
```
Resultado às23:06:06 UTC: 1 trial, ghost0, expired0, canceled0, cancelados preservados114. Esta consulta confirma que ninguém chega à etapa financeira; os filtros financeiros só reduzem esse conjunto vazio. A conferência de casos financeiros positivos/incertos foi simulada, não houve candidato real elegível.

## Cron
1. Deploy protegido confirmado antes de chamar a função atualizada; o chamador legado passa a receber401.
2. Simulações admin e credencial gerenciada conferidas.
3. Novo job29255 `cleanup-inactive-users-daily-managed`: target_kind=edge_function, target_path=cleanup-inactive-users, horário `0 6 * * *`, criado inicialmente com dry_run:true.
4. Metadados e autenticação gerenciada conferidos; mecanismo `lovable:authenticated-cron:v1`, sem escrever HTTP/segredos manualmente.
5. `cron.unschedule(15)` retornou true, somente após conferências.
6. Job29255 atualizado e listado ativo com corpo {"dry_run":false}; primeira execução efetiva prevista para **10/12/2026 às06:00UTC / 03:00BRT**. Não foi executada nem antecipada durante validação; seu resultado futuro ainda não foi observado.

Nenhum outro cron foi alterado por esta tarefa. Um job transitório de recuperação de chat apareceu automaticamente na listagem final; não foi criado nem alterado pelos comandos desta tarefa.

## Testes e tipagem
20 testes Deno passaram: 16 de política/autorização e 4 do handler com rede interceptada. Cobrem cancelados, limite, BRT/bissexto, várias fontes de interação, identidade/datas inválidas, grupo exclusivo, pagamento/incer­teza, falha de leitura, paginação de1501 registros e alterações antes de excluir. Contrato de execução usa apenas exclusor fictício; dry_run do handler garante zero escritas.

`deno check --node-modules-dir=none` da função e dos dois testes passou, nenhum Cannot find name. SDK fixado em2.120.0, que exporta CORS; dependências Deno isoladas, pacotes do App não alterados. Build da plataforma OK após alterações de código; conferência final registrada no encerramento.

## Arquivos
- supabase/functions/cleanup-inactive-users/index.ts
- supabase/functions/cleanup-inactive-users/auth.ts
- supabase/functions/cleanup-inactive-users/policy.ts
- supabase/functions/cleanup-inactive-users/cleanup.ts
- supabase/functions/cleanup-inactive-users/store.ts
- supabase/functions/cleanup-inactive-users/policy_test.ts
- supabase/functions/cleanup-inactive-users/handler_test.ts
- docs/admin/limpeza-perfis.md
- roadmap.md
- Plano aprovado arquivado em .lovable/plan/.

Memória da decisão atualizada. AGENTS.md não foi alterado: limite de tamanho já excedido, preservadas todas as decisões existentes.
