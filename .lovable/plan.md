# Preservar perfis cancelados e proteger a limpeza

## Objetivo e limite
Corrigir exclusivamente `cleanup-inactive-users` e substituir apenas seu cron. Nenhum perfil será apagado durante a implementação ou validação. Não publicar o site.

Não alterar Aura, TTS, micro-agentes, agentes de negócio, templates, modelo salvo, recovery_agent_config, webhooks ou outros crons. Não criar política de anonimização nem rotina de exclusão a pedido nesta tarefa.

## Auditoria confirmada em 09/12/2026, aproximadamente 23:00 UTC
- `cleanup-inactive-users` não verifica o chamador e está configurada com `verify_jwt = false`. O código executa exclusões diretamente, sem `dry_run`.
- Job 15, `cleanup-inactive-users-daily`, ativo, não gerenciado, horário `0 6 * * *` (06:00 UTC / 03:00 BRT).
- Regra atual: trial sem `last_message_date` após 7 dias desde `trial_started_at`; trial com última mensagem após 30 dias; canceled com última mensagem após 60 dias. O terceiro caso não usa `canceled_at`.
- Há **114 canceled**, dos quais **43** têm `last_message_date` anterior a 45 dias e **3 já estão elegíveis** pelo corte antigo de 60 dias. Os 43 incluem esses 3, não são 43 adicionais.
- As chaves estrangeiras confirmam exclusão em cascata de mensagens, insights, check-ins, compromissos, relatórios semanais, cápsulas e histórico de meditações; Woovi, Asaas e Inter mantêm os registros financeiros com vínculo ao perfil definido como nulo.
- Há apenas **1 perfil com status trial**. Na consulta conservadora de interação, a referência mais recente dele é 07/12/2026; **0 trials** alcançam 12 meses. `degustacao` é outro status, com 191 perfis, e não será incluído por ampliação de escopo.
- `profiles.last_message_date` é um campo date, usado também no cadastro/pagamento; não é um histórico preciso de interação. `profiles.last_user_message_at` recebe mensagens nos webhooks, e `messages.created_at` com `role='user'` fornece a interação efetivamente persistida.
- A reconciliação da fase 6 já usa `_shared/cron-auth.ts` e admin via `getClaims` + `has_role` apenas em simulação. Seu cron gerenciado aparece ativo na listagem.
- Não foram encontrados outros chamadores de `cleanup-inactive-users` nos arquivos TypeScript das funções. A consulta de logs dessa função não retornou registros; isso não comprova que nunca executou.

## 1. Corrigir a elegibilidade
- Remover integralmente o caso de cancelados, sem substituição. Cancelados e todos os demais status diferentes de `trial` nunca serão candidatos, independentemente da idade ou histórico.
- Manter dois grupos de contagem de trials: nunca enviaram mensagem e já enviaram mensagem. Ambos passam a exigir **12 meses civis sem interação**, não 365 dias fixos.
- Interação principal: maior `messages.created_at` com `role='user'`, vinculada por `messages.user_id = profiles.user_id`. Levar também em conta `profiles.last_user_message_at` para proteger interação recebida ainda não persistida.
- Referência conservadora de corte: maior valor entre esses timestamps, `last_message_date` convertido em BRT, `created_at` e `coalesce(trial_started_at, created_at)`. Datas legadas ou de cadastro só adiam a limpeza, nunca a antecipam. Mensagem automática da Aura não conta como mensagem do cliente.
- Para a classificação, existência de mensagem do cliente ou `last_user_message_at` diferencia quem já interagiu; os grupos não se sobrepõem.
- Restringir a **quem nunca pagou**: `status='trial'` sozinho não comprova isso. Antes de admitir candidato, verificar pagamentos locais positivos, entrada paga Woovi, `taster_paid_at` e evidências locais de cartão, mantendo os vínculos corretos (`profiles.id` nos pagamentos PIX, `profiles.user_id` nas mensagens). Não chamar provedores externos.
- A cobertura local de Stripe não é um histórico financeiro completo; se houver indício de contratação ou vínculo financeiro cuja ausência de pagamento não possa ser comprovada, preservar o perfil e informar a exclusão da candidatura. Erro de leitura, identidade ausente/ambígua ou falha na verificação financeira não autoriza exclusão.
- Paginar as leituras para não depender do limite padrão de resultados. Na execução agendada futura, revalidar status, interação e pagamentos antes de cada exclusão; atualização concorrente ou falha impede apagar o candidato.

### Resultado preliminar, somente leitura
| Grupo | Elegíveis hoje |
| --- | ---: |
| Trial nunca interagiu, mais de 12 meses | 0 |
| Trial já interagiu, mais de 12 meses | 0 |
| Cancelados | 0 — proibidos pela nova regra |
| Total | 0 |

Estes números vêm de SQL de leitura, **não** de uma chamada à função atual, que ainda apagaria dados. Após o deploy autorizado, repetir a consulta e mostrar o `dry_run` real da função protegida.

## 2. Proteger e adicionar simulação
- Autenticação no próprio handler com `_shared/cron-auth.ts`; não editar o helper gerado e não aceitar o segredo legado/service-role como alternativa.
- Credencial de cron gerenciado pode simular ou executar. Admin autenticado por `getClaims` + `has_role` só pode usar `dry_run:true`. Anônimo e token legado: 401; usuário sem papel admin: 403; admin solicitando exclusão real: recusado antes de ler candidatos ou escrever.
- Corpo validado, `dry_run` booleano com padrão **true**; rejeitar valores inválidos. Preflight OPTIONS não lê candidatos nem produz efeitos.
- Simulação conta candidatos por caso, preservados por evidência financeira/incerteza e erros; `deleted=0` sempre. Não executar `.delete()` nesse caminho.
- Resposta identifica `dry_run`, horário, corte de 12 meses, candidatos por caso e total. Manter cancelados explicitamente em zero para facilitar conferência. Logs sem nome, telefone, conteúdo de conversas ou credenciais.
- Erro de consulta não se apresenta como simulação bem-sucedida de zero candidatos.

## 3. Troca segura do único cron autorizado
1. Implementar e testar localmente com dados simulados; implantar **somente `cleanup-inactive-users`**. A partir do deploy, o job 15 antigo será recusado com 401 e não apagará nada.
2. Executar uma simulação autenticada como admin (`dry_run:true`) e comparar com SQL independente. Conferir zero cancelados; não invocar a função anterior à proteção.
3. Criar `cleanup-inactive-users-daily-managed` pelo mecanismo gerenciado, com destino `cleanup-inactive-users`, inicialmente `dry_run:true`, no mesmo horário `0 6 * * *`. O mecanismo gera `lovable:authenticated-cron:v1`; não escrever comando HTTP/segredos manualmente.
4. Conferir na listagem nome, id, destino, horário, corpo e metadados gerenciados; verificar o contrato de autenticação e simulação em testes. A validação não exige nem permite uma chamada de limpeza efetiva. Não disparar um job efetivo manualmente.
5. Só depois dessas conferências, remover o job antigo 15 com `cron.unschedule(15)`, por ser não gerenciado. Nenhum outro job muda.
6. Atualizar o novo job para `dry_run:false`, mantendo 06:00 UTC. **A primeira exclusão possível ocorrerá somente na próxima execução agendada**, nunca durante a validação. Se alguma conferência falhar, não habilitar exclusão efetiva e manter a nova função protegida.

## 4. Validação e entrega após aprovação
- Testes simulados: cancelado antigo sempre preservado; trial abaixo/acima e exatamente no limite; 12 meses civis e BRT; interação recente em qualquer fonte impede exclusão; datas ausentes não antecipam corte; pagamento prévio ou histórico incerto impede exclusão; grupos sem duplicação; mais de uma página de resultados; mudança de status/interação durante execução impede apagar.
- Testes de simulação garantem zero chamadas de exclusão. Testes de autenticação cobrem anônimo, token legado, não-admin, admin em simulação, admin solicitando execução e cron autenticado; sem deleção real mesmo nos testes do contrato de execução.
- Conferir função implantada com admin em `dry_run:true`; testes negativos sem credencial/sem admin e para execução proibida não podem causar efeitos. Confirmar a rejeição do chamador legado com credencial simulada, sem extrair segredos do vault.
- SQL independente reproduz os dois grupos e exclusões financeiras; comparar horário/corte iguais ao retorno da função. Recontar cancelados antes/depois e registrar zero exclusões na validação.
- `deno check` da função alterada e testes; verificar ausência de novos `Cannot find name`; conferir a entrada de build após a última alteração. Revisar diff para comprovar que nenhuma outra função mudou.
- Registrar auditoria, critérios, SQL, resultado do dry_run, testes, acessos, ids/horário/corpos do cron e lista de arquivos em `docs/admin/limpeza-perfis.md`; atualizar `roadmap.md` e a decisão técnica em `AGENTS.md` durante a implementação.
- Arquivos previstos: handler e pequenos helpers/testes dentro de `supabase/functions/cleanup-inactive-users/`, relatório, roadmap e AGENTS. Nenhuma migração de schema é prevista.

## Política futura registrada, não implementada aqui
Conversas e insights: 12 meses após cancelamento. Perfil, plano e pagamentos: 5 anos, depois anonimização. Exclusão completa quando solicitada pela pessoa. Essa política terá pedido próprio; nesta correção nenhum cancelado será excluído por prazo.

## Estado até a aprovação
Só o plano e a memória da decisão foram escritos. Código, dados e cron permanecem inalterados; **o job 15 continua ativo** até a implementação aprovada. A implantação da função protegida é a primeira ação operacional após os testes, para interromper a exclusão insegura antes da troca do cron.
