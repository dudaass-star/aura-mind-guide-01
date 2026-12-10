# Histórico diário dos pagantes ativos

## Objetivo
Criar uma posição diária agregada das métricas recorrentes e usar esse histórico apenas no cartão **Assinantes pagantes ativos** da Visão geral. A foto atual e todos os cálculos existentes continuam intactos. O backend passa a gravar no build; a interface permanece somente na prévia, sem publicação.

## O que a auditoria confirmou
- O cron **93** (`admin-metrics-snapshot-5m`) está ativo a cada cinco minutos e chama `admin-engagement-metrics-snapshot`. Não será alterado.
- Essa função atualiza `today/7d/14d/30d/90d` em paralelo e hoje cancela os corpos das respostas; portanto, o histórico precisa capturar apenas a resposta bem-sucedida de `today`, sem outra chamada ao cálculo.
- O número vem de `revenueReconciliation.recurring.customers`, calculado por `reconcileRevenue`: mensalidade integral paga, cobertura vigente, pessoa vinculada, sem demos e sem somar contratos duplicados silenciosamente.
- A definição é a mesma nas cinco janelas, mas cada uma é computada em seu próprio instante. Na leitura de 10/12/2026 por volta de 03:00 UTC, `today/7d/14d` tinham **163**, enquanto `30d/90d` ainda tinham **168**, calculadas antes da virada BRT. Por isso, o histórico usará exclusivamente `today`, nunca uma mistura das janelas.
- `admin_metrics_snapshots` continua com cinco linhas sobrescritas por `window_key`; não é uma série temporal. O Stripe tem somente uma foto atual em `admin_billing_provider_snapshots`. Há fotos antigas da Woovi, mas elas não bastam para reproduzir vínculo de perfil, cobertura local, deduplicação entre contratos e os demais provedores. **Não existe fonte confiável para backfill com a mesma regra; nenhum dia passado será inventado.**

## 1. Tabela e segurança
Criar `public.admin_metrics_daily` por migração aditiva:

| Coluna | Conteúdo |
|---|---|
| `day DATE PRIMARY KEY` | Dia BRT da posição |
| `paying_subscribers INTEGER NOT NULL` | `recurring.customers` |
| `recurring_contracts INTEGER NOT NULL` | `recurring.contracts` |
| `recurring_brl NUMERIC(14,2) NOT NULL` | `recurring.brl`, receita recorrente mensalizada, não dinheiro recebido |
| `reconciliation_complete BOOLEAN NOT NULL` | `revenueReconciliation.complete` |
| `metrics_version INTEGER NOT NULL` | `_metricsVersion`, para não comparar definições incompatíveis no futuro |
| `computed_at TIMESTAMPTZ NOT NULL` | Momento da última gravação daquele dia |

- Uma linha por dia; a chave primária também atende as consultas por intervalo. Sem payload inteiro, IDs de pessoas, nomes, e-mails, telefones ou chaves pseudônimas.
- Não acrescentar outros indicadores agora: contratos e receita recorrente já dão contexto à mesma posição; trial, risco e `activeProfiles` ficam fora até haver uso concreto.
- `GRANT SELECT` somente para `authenticated` e `GRANT ALL` para `service_role`; nenhum privilégio para `anon`.
- RLS ativa e uma política `FOR SELECT TO authenticated` com `(select public.has_role((select auth.uid()), 'admin'))`, equivalente à proteção atual das fotos. Authenticated não recebe escrita; apenas o service role da função grava.
- Não alterar estrutura, linhas, políticas ou leitura de `admin_metrics_snapshots`.

## 2. Gravação na execução existente
Alterar somente `admin-engagement-metrics-snapshot` e acrescentar um helper compartilhado pequeno, testável, para extrair/validar o agregado e gravar o histórico.

1. Capturar o JSON somente da resposta HTTP bem-sucedida da janela `today`; as demais respostas continuam sendo descartadas como hoje.
2. Extrair apenas os seis campos da tabela. Não persistir nem registrar o restante do payload.
3. Fazer `upsert` com `onConflict: 'day'` após o lote. Novas execuções no mesmo dia substituem valores e `computed_at`; após **00:00 BRT = 03:00 UTC**, a execução seguinte cria outra linha.
4. A chave será o `dateTo` BRT enviado à janela `today`, evitando misturar data e valor. Se a virada ocorrer no meio de um lote, ele ainda fecha o dia que foi calculado; o lote seguinte abre o novo dia.
5. “Fechamento” significa a **última posição efetivamente gravada no dia**, não uma reconstituição nem garantia de execução exatamente às 23:59.
6. Conferir explicitamente o erro retornado pelo upsert. Qualquer falha de parsing, validação ou gravação fica em `try/catch` próprio, gera log sem dados pessoais e não muda o status, os resultados das cinco janelas ou a resposta normal da função.
7. Um flag interno `DAILY_HISTORY_ENABLED`, ligado por padrão, permitirá desligar somente essa gravação sem tocar no cálculo ou no cron.

Não haverá cron novo, mudança de agendamento, chamada adicional a `admin-engagement-metrics`, consulta adicional a provedores ou alteração no cálculo.

## 3. Cartão na Visão geral
Em `BusinessDashboard.tsx`, adicionar uma query React Query direta à nova tabela, protegida pela RLS, com cache de cinco minutos e o mesmo `refreshKey` do piloto.

- Buscar somente colunas agregadas do intervalo que cobre o período anterior e o atual. A posição exibida continua vinda de `admin-engagement-metrics`, como hoje.
- Usar `adminComparisonRanges`: a base é a linha cujo `day` seja exatamente `comparison.previous.to`, isto é, o fechamento do último dia do período anterior realizado de mesmo tamanho.
- Com essa linha e a mesma `metrics_version`, calcular a variação da posição atual com `compareAdminValues`/`makeDelta`: seta, texto, percentual quando houver base e diferença absoluta; aumento de pagantes é bom e redução é ruim.
- Se a conciliação atual ou histórica estiver incompleta, manter o aviso **base parcial** junto da comparação, sem transformar o número em confirmado.
- A minilinha usa somente fechamentos anteriores a hoje dentro do período atual realizado; o dia corrente, ainda sobrescrito, não entra como fechamento. Exibir a linha quando houver pelo menos dois pontos, sem duplicar ou inventar um ponto isolado.
- Sem a data exata, sem versão compatível ou sem histórico suficiente, não mostrar delta. Manter **posição atual** e informar **histórico desde DD/MM** quando já houver uma primeira linha; antes dela, informar que o histórico ainda não começou.
- Falha ou vazio na leitura do histórico não esconde nem altera a posição atual. Os outros quatro cartões, gráficos, períodos e cálculos não mudam.

## 4. Guarda e documentação
- Guardar **indefinidamente**: são somente agregados administrativos sem dados pessoais, aproximadamente 365 linhas pequenas por ano, necessários às comparações de longo prazo. Não criar limpeza nem cron de expiração.
- Registrar em `docs/admin/politica-dados.md` que `admin_metrics_daily` não contém dado pessoal, não participa de R1–R4 e permanece como histórico agregado; `admin_metrics_snapshots` segue inalterada.
- Atualizar `docs/admin/fase-8-visual.md`, `roadmap.md`, a regra de pagantes em `src/components/admin/AGENTS.md` e a memória do Panorama, retirando a limitação “sem histórico” somente depois de validada.

## 5. Testes e validação
**Testes simulados de função/helper**
- Dois upserts no mesmo dia mantêm uma linha e a última posição prevalece.
- 02:59:59 UTC pertence ao dia BRT anterior; 03:00:00 UTC abre o novo dia.
- Falha ou payload inválido no histórico não muda o resultado bem-sucedido das cinco fotos atuais.
- Flag desligado não grava e não interfere no lote.
- Extração não inclui payload ou identificadores pessoais.

**Segurança e dados reais, somente leitura/rotina normal**
- Conferir migração, grants e política; anônimo não lê, autenticado não-admin não obtém linhas, admin lê e authenticated não tem escrita.
- Aguardar a execução agendada do cron 93, sem criar/editar cron: SQL independente confirma a primeira linha e, após outra execução, o mesmo dia continua com uma única linha e `computed_at` avança.
- Não inserir fixtures na tabela real nem executar backfill, exclusão, envio, IA ou chamada manual a provedores.

**Frontend**
- Dados simulados sem histórico, com primeira data, sem o dia exato, com baseline compatível, alta/baixa/estabilidade, versão divergente, conciliação parcial e erro de leitura.
- Conferir minilinha apenas com fechamentos reais, posição atual preservada, cache/retry e demais cartões inalterados; navegador em claro/escuro e celular.
- Rodar testes Bun/Deno existentes e novos, `deno check` da função alterada, typecheck e build; revisar logs da função após a execução agendada.

## 6. O que entra em produção no build e como desligar
- A migração cria a tabela imediatamente e somente `admin-engagement-metrics-snapshot` será implantada. Na próxima execução já agendada do cron 93, em até cinco minutos, começa **um upsert adicional por lote** na linha BRT de `today` — até 288 upserts diários, sem novas consultas aos provedores.
- A primeira linha real nasce nessa execução; não haverá histórico anterior. O frontend fica disponível apenas na prévia e **nada será publicado**.
- Para desligar: alterar `DAILY_HISTORY_ENABLED` para `false` e reimplantar somente `admin-engagement-metrics-snapshot`. O cron 93 e as cinco fotos atuais continuam normalmente; a tabela e os dias já gravados são preservados. Como alternativa operacional, restaurar a versão anterior dessa mesma função também interrompe só o histórico, sem rollback do banco.

## Arquivos previstos
- Nova migração aditiva para `admin_metrics_daily` e tipos gerados pela ferramenta.
- `supabase/functions/admin-engagement-metrics-snapshot/index.ts`.
- Novo helper e testes em `supabase/functions/_shared/` para o histórico diário.
- `src/components/admin/BusinessDashboard.tsx` e, somente se necessário para passar a versão atual, a tipagem/propriedade em `src/pages/AdminEngagement.tsx`.
- Testes admin existentes do cartão/navegador e documentação listada acima.

Fora do escopo: `admin-engagement-metrics`, `admin_metrics_snapshots`, cron/webhooks, `system_config`, `recovery_agent_config`, templates, disputas, Aura/TTS/micro-agentes/prompts e qualquer exclusão de dados.
