# Fase 4 — Recuperação de checkout com supervisão humana enxuta

## Objetivo e limites

Atualizar somente a recuperação em `/admin/mensagens?tab=recuperacao`: fila de quem precisa de humano, assumir/devolver conversas e conversão básica. Não criar outra tela ou rota.

Não alterar Aura, TTS, micro-agentes, prompts/modelo do recovery-agent, fast paths, cotas, pausas existentes, horários silenciosos, cron, webhooks, `system_config.ai_model` ou `recovery_agent_config`. Não apagar nem reescrever dados históricos. Não publicar, enviar mensagens ou executar IA nos testes.

## O que a auditoria confirmou

- A inbox é `src/components/admin/RecoveryInbox.tsx`. Hoje tem filtros Todas, Não lidas, Responderam e Só envio; não apresenta `needs_human` nem `auto_paused_reason`. Sua lista está limitada a 400 conversas.
- O banco tem 71 conversas com `needs_human = true`: 27 `escalated_email`, 11 `user_requested_human`, 11 `limit_reached`, 11 `lead_declined` e 10 `active_user`.
- As duas colunas de tomada humana ainda não existem. A tabela já tem RLS e políticas administrativas de leitura/atualização.
- A resposta manual verifica admin e envia pela subconta Twilio de recuperação, mas não assume a conversa.
- No recovery-agent, configuração/telefone precedem `getCustomer`, horário silencioso e demais decisões. O ramo `flush_pending`, porém, limpa pendências antes de invocar o atendimento individual: também precisa de uma checagem nova para não modificar conversas assumidas.
- `markSkipped` na recuperação de checkout grava a coluna da etapa como enviada. Não pode ser reutilizado sem distinção para a pausa humana.

## 1. Migração primeiro, antes de implantar as funções

Adicionar somente em `recovery_conversations`:

- `human_takeover_at timestamptz null`;
- `human_takeover_by uuid null`, sem vínculo com tabelas de autenticação.

Preservar os registros existentes, que começam sem tomada humana. Conferir privilégios efetivos e manter acesso restrito a administradores e serviço interno. Acrescentar apenas índices necessários às consultas desta fase.

Na mesma entrega de banco, criar a RPC administrativa de conversão descrita no item 4. Confirmar no banco as colunas, a função e seus acessos depois da aplicação. Só então implantar código que os utiliza.

## 2. Inbox: motivos, filtros e atendimento

### Fila enxuta

Usar os três filtros solicitados:

- **Todas**;
- **Precisa de humano**, com contagem: `needs_human = true` e sem `human_takeover_at`;
- **Com humano**, com contagem: `human_takeover_at` preenchido.

Buscar filtros/contagens no banco, sem depender do recorte atual de 400 registros. Manter busca por nome/telefone e paginação/carregamento compatível com a inbox, para nenhuma conversa sinalizada desaparecer por estar fora do primeiro recorte.

Em Precisa de humano, ordenar por `last_inbound_at` decrescente, com valores ausentes ao final. Destacar **Aguardando resposta** quando a última mensagem for do lead, comparando entrada e saída, não o estado de leitura do administrador.

Centralizar o mapa em `src/lib/admin-panel-rules.ts`, com teste:

| Código | Texto |
|---|---|
| `user_requested_human` | Pediu atendimento humano |
| `lead_declined` | Recusou ou pediu para parar |
| `escalated_email` | Pergunta fora da base (encaminhada por e-mail; pausa de 6 h) |
| `limit_reached` | Atingiu o limite de respostas automáticas |
| `active_user` | Legado: já era cliente |
| Desconhecido | Código original |

Mostrar o motivo na lista e no cabeçalho; não inventar motivo para valores vazios. Conversas assumidas recebem indicação clara **Com humano**.

### Assumir e devolver

Fazer as atualizações pela sessão admin e RLS administrativa existente:

- **Assumir conversa**: registrar horário e UUID do admin autenticado. Se já estiver assumida, preservar o registro existente; não criar atribuição a atendentes.
- **Devolver à IA**: limpar as duas colunas humanas, `needs_human`, `auto_paused_reason` e zerar `auto_reply_count`, em uma atualização. Não enviar mensagens nem invocar o agente.
- Antes de devolver por `lead_declined` ou `user_requested_human`, pedir confirmação, avisando que a pessoa pediu para parar ou falar com um humano. Cancelar a confirmação não escreve nada.
- Atualizar cabeçalho, lista, contagens e indicadores após sucesso, sem exibir uma mudança que o banco recusou.

Em `whatsapp-recovery-admin-reply`, assumir automaticamente antes do envio manual, somente se ainda não assumida. Preservar horário/autor anteriores, janela de 24 h e comportamento de envio. Se a gravação da tomada falhar, não enviar por cima do robô. Reutilizar a autorização da fase 1 e obter o UUID do token validado, nunca do corpo da requisição.

## 3. Pausa humana nos caminhos automáticos solicitados

### recovery-agent: apenas a checagem nova

Inserir após configuração/normalização do telefone e antes de `getCustomer`, horário silencioso, fast paths, validade de 6 h, reabertura de 48 h e cota:

1. Fora do modo prévia, ler `human_takeover_at` da conversa.
2. Se preenchido, retornar HTTP 200 com `{ skipped: "human_takeover" }`.
3. Não enviar, chamar IA, enfileirar `pending_inbound` ou modificar campos.
4. Em erro de leitura, registrar o erro e continuar o fluxo atual, como solicitado.
5. Prévia continua seguindo o comportamento existente; não será executada com IA real nos testes.

No ramo `flush_pending`, aplicar a mesma checagem **antes** de limpar cada pendência. Conversas assumidas ficam intactas e não são invocadas. Isso é parte da checagem nova, sem mudar o cron ou as demais regras da fila.

Usar uma função pura pequena, compartilhada pelos testes e pela checagem: diante de tomada humana, os sinais lite, taster, escalada expirada e reabertura não liberam atendimento. Não modificar as regras desses sinais.

### recover-abandoned-checkout-whatsapp: somente o pulo

Adicionar a verificação usando as variações de telefone já empregadas pela função em todos os trilhos: checkout genérico de 15 min/24 h, fonte PIX legada e PIX copiado/taster.

- Conversa assumida: incrementar pulos e registrar `human_takeover` no padrão dos registros de tentativa existentes.
- Não preencher a coluna da etapa enviada, não fechar etapas irmãs e não marcar como contatado.
- O modo de inspeção da função deve indicar o pulo sem escrever nem enviar; testes não executarão o fluxo real, que também pode consultar provedores.
- Fazer a verificação antes dos caminhos de envio. Não reorganizar elegibilidade, oferta, cadência ou normalização existentes.

### Cobrança e tarefas: informar, não alterar

A auditoria confirmou que usam o mesmo remetente de recuperação:

- `_shared/dunning-whatsapp.ts` usa `sendRecoveryTemplate` na subconta de recuperação: avisos de falha de pagamento e ofertas de retenção conforme tentativa e meio de pagamento, incluindo avisos de renovação suportados pelo helper.
- `execute-scheduled-tasks` usa o helper de cobrança em tarefas adiadas e faz envio direto com `TWILIO_RECOVERY_FROM` no `taster_code_reminder`: lembretes de 45 minutos/manhã seguinte, condicionados à oferta e à janela de resposta.

Esses caminhos ficam intactos. Portanto, **Com humano pausa os dois caminhos alterados nesta fase, não todos os envios possíveis desse número**. Também não cancela um envio já em andamento que tenha passado pela consulta antes de Assumir; garantir exclusão mútua exigiria outro escopo.

## 4. Conversão básica no topo da inbox

Bloco compacto com **7 dias**, **30 dias** e **mês atual**, mostrando as datas em BRT. Períodos por dias de calendário: últimos 7/30 dias incluindo hoje; mês atual desde o dia 1. Consultas com início inclusivo e fim exclusivo, limitando os acontecimentos observados ao momento da consulta.

Uma RPC retorna somente agregados:

- **Abordados**: telefones únicos cujo primeiro `recovery_messages.direction = 'out'` de todo o histórico cai no período, excluindo quem já era assinante pagante naquele momento.
- **Responderam**: abordados com entrada posterior ao primeiro contato.
- **Assinaram**: abordados com checkout `completed` e `completed_at` posterior ao contato, por vínculo da conversa ou telefone equivalente.
- **Tiveram humano**: abordados atualmente assumidos ou com mensagem `sent_by_admin` posterior ao primeiro contato.
- **Assinaram com participação humana**: interseção dos dois últimos grupos; não apresentar como prova de que o humano causou a compra.
- Taxas responderam/abordados e assinaram/abordados; denominador zero não produz erro.

Não limitar a primeira mensagem ao período antes de calcular o mínimo. Deduplicar pessoas/telefones compatíveis e conversões, evitando contar várias sessões do mesmo telefone. Respostas e compras posteriores ao fim do período continuam qualificando a coorte até a consulta; as datas selecionam o primeiro contato, não o dia da compra.

### Divergência de assinante que precisa ficar explícita

`getCustomer` considera os estados atuais `active`, `trial`, `canceling` e `past_due` para modo suporte, sem comprovar pagamento. O Panorama usa contratos, pagamentos e cobertura; o AGENTS distingue semana paga de conversão recorrente e exclui demonstrações. Portanto, **modo suporte não equivale a assinante pagante**.

Para não excluir alguém porque comprou depois da abordagem, reconstruir a condição no momento do contato com pagamentos/contratos anteriores, usando dados locais e snapshots financeiros existentes, sem consultar provedores. Incluir semana comprovadamente paga para excluir clientes já adquiridos; não exigir a primeira mensalidade completa como na métrica de churn recorrente.

Não há tabela de histórico de status identificada nem marcação de modo suporte nas mensagens. Conferir a cobertura temporal das evidências antes de fechar a exclusão; se casos legados não puderem ser comprovados, informar a limitação e quantificar os casos incertos, sem transformar status atual ou falta de histórico em certeza.

A consulta preliminar de 30 dias BRT, **ainda sem excluir assinantes e sem unificar variações**, retornou 152 abordados, 36 responderam, 6 com checkout concluído, 15 com mensagem humana e 2 desses com checkout concluído. São referências de auditoria, não os números finais do painel nem uma alteração da sua definição.

## Detalhes técnicos e arquivos previstos

- `RecoveryInbox.tsx`: filtros, motivos, ações, confirmação e bloco de conversão; consultas com atualização após ações.
- `admin-panel-rules.ts` e teste existente/adjacente: mapa de motivos e regras de classificação da inbox.
- Novo helper mínimo e testes sob `supabase/functions/_shared/`: predicado da pausa humana, sem regras de negócio adicionais.
- `recovery-agent/index.ts`: import e checagens de tomada humana no atendimento individual e na drenagem, sem outros ajustes.
- `recover-abandoned-checkout-whatsapp/index.ts`: leitura da tomada e pulos nos trilhos, preservando etapas não enviadas.
- `whatsapp-recovery-admin-reply/index.ts`: tomada automática autenticada antes do envio.
- Migração: duas colunas, RPC `admin_recovery_conversion`, permissões e índices estritamente necessários; tipos regenerados pela ferramenta.
- `AGENTS.md`, memória pertinente e `roadmap.md`: somente na implementação aprovada, registrar a decisão e acompanhar o escopo.

RPC com checagem explícita de admin ou papel de serviço, `search_path` fixo, acesso anônimo revogado e permissões de execução ajustadas. Não copiar a condição `auth.uid() IS NULL` como autorização genérica de serviço; conferir o papel real. Nenhuma mensagem será baixada em massa para calcular conversão no navegador.

## 5. Validação e entrega

1. Testes do mapa, código desconhecido, classificação/ordenação e confirmação.
2. Testes da função pura: tomada humana vence lite, taster, escalada e reabertura; ausência de tomada preserva o fluxo; prévia e falha de leitura preservam o comportamento previsto.
3. Testes com dependências simuladas dos três arquivos de função: zero IA/envios/escritas ao pular no agente; drenagem não limpa conversa assumida; nenhuma etapa enviada nos pulos; tomada manual registrada antes do envio simulado.
4. Navegador admin com todas as escritas e envios interceptados, inclusive marcação automática de leitura já existente. Testar filtros, motivos, assumir/devolver e confirmação sem gravar no banco real.
5. Comparar a RPC/painel de 30 dias com SQL independente sobre o mesmo recorte, detalhando exclusões, deduplicação e diferenças frente à referência preliminar.
6. Executar `deno check` nas funções alteradas e identificar separadamente erros anteriores; nenhum `Cannot find name` novo pode permanecer. Conferir também os testes e a entrada atual de build.
7. Exibir os diffs: recovery-agent contém somente a checagem nova; recuperação de checkout contém somente o pulo e seu registro. Listar alterações por arquivo.
8. Implantar somente as três funções alteradas, **após confirmar a migração**. Não publicar o site e não chamar endpoints que possam enviar ou executar IA para validar a implantação.
