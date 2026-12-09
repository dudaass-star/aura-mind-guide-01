# Fase 4 — Recuperação de checkout com supervisão humana enxuta

## Objetivo e limites

Atualizar somente a recuperação em `/admin/mensagens?tab=recuperacao`: fila humana, assumir/devolver conversas e conversão básica. Sem outra tela ou rota, níveis de autonomia, simulador, versionamento, atribuição, SLA ou etiquetas.

Não alterar Aura, TTS, micro-agentes, prompt/modelo/fast paths/cotas/pausas/horário silencioso do recovery-agent, cron, webhooks, `system_config.ai_model` ou `recovery_agent_config`. Não apagar dados, publicar, enviar mensagens ou executar IA nos testes.

## Auditoria confirmada

- `RecoveryInbox.tsx` tem filtros Todas, Não lidas, Responderam e Só envio; não apresenta motivos ou `needs_human`. A lista está limitada a 400 conversas.
- O banco confirma 71 conversas sinalizadas: 27 `escalated_email`, 11 `user_requested_human`, 11 `limit_reached`, 11 `lead_declined` e 10 `active_user`.
- As colunas humanas ainda não existem. A tabela tem RLS e políticas administrativas de leitura/atualização.
- A resposta manual verifica admin e envia pela subconta Twilio de recuperação, mas não assume a conversa.
- O atendimento individual permite inserir a checagem antes de `getCustomer` e das demais decisões. Porém, `flush_pending` limpa pendências antes de invocá-lo: também precisa da checagem nova.
- `markSkipped` fecha a etapa como enviada. A pausa humana precisa registrar o pulo sem esse efeito.

## 1. Migração antes da implantação

Adicionar a `recovery_conversations`, sem alterar registros históricos:

- `human_takeover_at timestamptz null`;
- `human_takeover_by uuid null`, sem vínculo com tabelas de autenticação.

Conferir privilégios efetivos e preservar acesso somente de administradores/serviço. Acrescentar apenas índices necessários. Criar também a RPC de conversão do item 4.

Confirmar colunas, RPC e permissões no banco após aplicar a migração. Só então implantar funções que as utilizam.

## 2. Inbox e ações humanas

### Filtros e motivos

Substituir os filtros pelos três solicitados:

- **Todas**;
- **Precisa de humano**, com contagem: `needs_human = true` e sem `human_takeover_at`;
- **Com humano**, com contagem: `human_takeover_at` preenchido.

Buscar filtros/contagens no banco, sem depender do recorte de 400. Preservar busca por nome/telefone e carregar páginas para nenhuma conversa sinalizada desaparecer fora do primeiro recorte.

Ordenar Precisa de humano por `last_inbound_at` decrescente, ausentes ao final. Destacar **Aguardando resposta** quando a entrada for posterior à saída, independentemente de o admin ter lido.

Centralizar em `src/lib/admin-panel-rules.ts`, com teste:

| Código | Texto |
|---|---|
| `user_requested_human` | Pediu atendimento humano |
| `lead_declined` | Recusou ou pediu para parar |
| `escalated_email` | Pergunta fora da base (encaminhada por e-mail; pausa de 6 h) |
| `limit_reached` | Atingiu o limite de respostas automáticas |
| `active_user` | Legado: já era cliente |
| Desconhecido | Código original |

Mostrar motivo na lista e no cabeçalho, sem inventar motivo para valores vazios. Indicar **Com humano** nas assumidas.

### Assumir e devolver

Atualizar pela sessão admin e RLS administrativa existente:

- **Assumir conversa**: registrar horário e UUID do admin autenticado; preservar a tomada existente se já assumida.
- **Devolver à IA**: numa atualização, limpar `human_takeover_*`, definir `needs_human = false`, limpar `auto_paused_reason` e zerar `auto_reply_count`. Não enviar nem invocar o agente.
- Por `lead_declined` ou `user_requested_human`, exigir confirmação explicando que a pessoa pediu para parar/falar com humano. Cancelar não escreve.
- Atualizar lista, cabeçalho e contagens só após sucesso.

Em `whatsapp-recovery-admin-reply`, assumir automaticamente **antes do envio**, se ainda não assumida. Preservar autor/horário anteriores, janela de 24 h e envio existente. Se a tomada falhar, não enviar. Reutilizar a autorização da fase 1, obtendo identidade do token validado, nunca do corpo da requisição.

## 3. Pausa nos caminhos automáticos solicitados

### recovery-agent: apenas checagem nova

Após carregar configuração/normalizar telefone e antes de `getCustomer`, horário silencioso, fast paths, validade de 6 h, reabertura de 48 h e cota:

1. Fora do modo prévia, consultar `human_takeover_at`.
2. Se preenchido, retornar HTTP 200 `{ skipped: "human_takeover" }`.
3. Não enviar, executar IA, enfileirar ou alterar campos.
4. Em erro de leitura, registrar erro e continuar o fluxo atual.
5. Prévia mantém comportamento existente, sem executá-la com IA real nos testes.

Aplicar a mesma checagem em `flush_pending`, **antes de limpar cada pendência**. Assumidas ficam intactas e não são invocadas. Isso integra somente a checagem nova, sem alterar cron ou regras da fila.

Criar predicado puro mínimo e usá-lo na checagem/testes: tomada humana vence sinais lite, taster, escalada expirada e reabertura. Não modificar esses caminhos existentes.

### recover-abandoned-checkout-whatsapp: somente pulo

Usar as variações de telefone já presentes em todos os trilhos: genérico 15 min/24 h, fonte PIX legada e PIX copiado/taster.

- Antes de enviar, verificar conversa assumida, incrementar pulos e registrar `human_takeover` no padrão dos registros de tentativa existentes.
- Não preencher a etapa enviada, fechar etapas irmãs ou marcar contato.
- Inspeção deve indicar pulo sem escrever/enviar. Testes usarão dependências simuladas, sem executar o fluxo real que também consulta provedores.
- Não reorganizar elegibilidade, oferta, cadência ou normalização.

### Mesmo número, fora do escopo

A auditoria confirmou:

- `_shared/dunning-whatsapp.ts` usa `sendRecoveryTemplate` na subconta de recuperação: avisos de falha e ofertas por tentativa/meio de pagamento; também tem aviso degradado sem perfil provisionado.
- `execute-scheduled-tasks` usa esse helper em cobranças adiadas e envio direto com `TWILIO_RECOVERY_FROM` em `taster_code_reminder`: lembretes de 45 minutos/manhã seguinte, condicionados à oferta e janela de resposta.

Ambos ficam intactos. Portanto, **Com humano pausa os dois caminhos alterados, não todos os envios desse número**. Também não cancela envio já em andamento que tenha passado pela consulta antes de Assumir; exclusão mútua exigiria outro escopo.

## 4. Conversão básica

Bloco compacto no topo: **7 dias**, **30 dias**, **mês atual**, com datas BRT. Últimos 7/30 dias incluindo hoje; mês desde o dia 1. Início inclusivo, fim exclusivo, acontecimentos observados até a consulta.

Uma RPC retorna somente agregados:

- **Abordados**: telefones únicos cujo primeiro `direction = 'out'` de todo o histórico cai no período, excluindo assinante pagante naquele momento.
- **Responderam**: abordados com entrada após o primeiro contato.
- **Assinaram**: abordados com checkout `completed` e `completed_at` posterior, por `checkout_session_id` da conversa ou telefone equivalente.
- **Tiveram humano**: abordados atualmente assumidos ou com `sent_by_admin` posterior ao primeiro contato.
- **Assinaram com participação humana**: interseção dos dois últimos grupos, sem alegação de causalidade.
- Taxas responderam/abordados e assinaram/abordados, sem divisão por zero.

Calcular primeiro envio antes do filtro temporal; deduplicar variações e múltiplos checkouts. Respostas/compras posteriores ao fim do período qualificam a coorte até a consulta: o período seleciona o primeiro contato, não a compra.

### Divergência da definição de assinante

`getCustomer` usa estados atuais `active`, `trial`, `canceling` e `past_due`, sem comprovar pagamento. Panorama usa contratos/pagamentos/cobertura; AGENTS distingue semana paga de conversão recorrente e exclui demonstrações. **Modo suporte não equivale a assinante pagante.**

Reconstruir a condição no momento do contato com pagamentos/contratos anteriores e snapshots locais, sem consultar provedores ou usar o status atual para excluir quem comprou depois. Incluir semana comprovadamente paga para excluir clientes já adquiridos; não exigir primeira mensalidade completa como no churn recorrente.

Não foi identificada tabela de histórico de status nem marcação de modo suporte nas mensagens. Conferir cobertura temporal antes de fechar exclusões. Se legados não puderem ser comprovados, quantificar casos incertos e informar a limitação, sem tratar ausência de histórico como certeza.

Consulta preliminar de 30 dias BRT, **sem excluir assinantes nem unificar variações**: 152 abordados, 36 responderam, 6 com checkout concluído, 15 com mensagem humana e 2 desses com checkout concluído. Referência de auditoria, não números finais.

## Detalhes técnicos e arquivos

- `RecoveryInbox.tsx`: filtros, motivos, ações, confirmação e conversão; atualização após ações.
- `admin-panel-rules.ts` e teste adjacente: mapa e regras da inbox.
- Helper mínimo/testes em `supabase/functions/_shared/`: predicado da pausa.
- `recovery-agent/index.ts`: import/checagens individuais e da drenagem, sem outras alterações.
- `recover-abandoned-checkout-whatsapp/index.ts`: leitura da tomada e pulos/registro.
- `whatsapp-recovery-admin-reply/index.ts`: tomada automática autenticada.
- Migração: duas colunas, RPC `admin_recovery_conversion`, permissões/índices necessários; tipos regenerados pela ferramenta.
- Na implementação aprovada, atualizar `AGENTS.md`, memória pertinente e `roadmap.md` somente para esta decisão/escopo.

RPC com checagem explícita de admin ou papel de serviço, `search_path` fixo, execução anônima revogada e permissões adequadas. Não copiar `auth.uid() IS NULL` como autorização genérica de serviço; conferir papel real. Não baixar todas as mensagens para agregar no navegador.

## 5. Validação e entrega

1. Testes do mapa/código desconhecido, classificação, ordenação e confirmação.
2. Predicado puro: tomada vence lite/taster/escalada/reabertura; ausência preserva fluxo. Testar também prévia e erro de leitura.
3. Funções com dependências simuladas: zero IA/envios/escritas no pulo do agente; drenagem não limpa assumidas; pulos não marcam etapa; tomada manual antes do envio simulado.
4. Navegador admin com todas as escritas/envios interceptados, inclusive marcação automática de leitura existente. Conferir filtros, motivos, ações e confirmação sem gravar no banco real.
5. Comparar RPC/painel de 30 dias com SQL independente no mesmo recorte, detalhando exclusões, deduplicação e diferenças da referência preliminar.
6. `deno check` nas funções alteradas, separando eventuais erros anteriores; nenhum `Cannot find name` novo. Testes aprovados e build atual OK.
7. Exibir diffs: recovery-agent só checagem nova; recuperação de checkout só pulo/registro. Listar alterações por arquivo.
8. Implantar somente as três funções alteradas **após confirmar a migração**. Sem publicar site, executar IA ou chamar endpoints de envio para validar implantação.
