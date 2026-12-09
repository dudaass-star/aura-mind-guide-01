# Fase 6 — validação

## Escopo

Tabela compacta no topo de Checkout e cobrança, agregação histórica de recuperação e autenticação do único cron de reconciliação. Nenhuma mudança em Aura, TTS, micro-agentes, agentes de negócio, webhooks, templates, modelo salvo ou configuração de recuperação. Sem mensagens, IA real ou publicação.

## Conversão: RPC e SQL independente

Período: **11/09/2026 a 09/12/2026, inclusivo BRT**. Instante de observação comparado: **09/12/2026 22:30:15.718862 UTC**. SQL independente em `docs/admin/fase-6-conferencia.sql`.

| Fluxo | Abordadas | Pagaram até 30 dias | Janelas maduras | Pagaram em janela madura | Taxa madura | Em observação | Aceitaram |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cobrança | 263 | 21 | 187 | 12 | 6,4% | 76 | — |
| Retenção no cancelamento | 98 | 6 | 62 | 3 | 4,8% | 36 | 10 |
| Reativação | 200 | 3 | 127 | 1 | 0,8% | 73 | — |

A consulta independente com JOIN e COUNT, em vez do EXISTS da RPC, reproduziu todas as quantidades. O filtro limita a entrada, não o pagamento posterior observado até hoje. A quantidade paga inclui janelas abertas; a taxa não inclui essas conversões no numerador. Em 7 dias, todas as janelas estão abertas e a taxa aparece como “—”, não como 0%.

### Referência do titular reproduzida

Uma consulta separada de 90 dias móveis, somente ofertas dunning, somente ofertas winback/app_winback e somente feedback, usando pagamentos Woovi e a ligação por `profiles.id`, reproduziu **exatamente**:

| Recorte original | Pessoas | Voltaram a pagar | Aceitaram |
|---|---:|---:|---:|
| Ofertas dunning | 207 | 11 | — |
| Ofertas winback/app_winback | 200 | 2 | — |
| Feedback de cancelamento | 95 | 0 | 4 |

As diferenças da tabela nova são deliberadas pelo escopo solicitado, não correção artificial da referência:
- Cobrança inclui também `dunning_attempts`, unidas por pessoa. Em 90 dias móveis a união dá 266; no período BRT especificado dá 263. O BRT contém 12 retornos Woovi; a união com pagamentos locais de cartão leva o total comprovado a 21.
- Cancelamento inclui `retention_events.origin='cancel_flow'`, inclusive entradas sem feedback. A união dá 98. Foram encontrados três retornos Woovi nesse universo mais amplo; incluindo cartão, seis. Os dez aceites têm evidência em eventos; os quatro aceites do feedback são subconjunto da união. Aceite não significa pagamento.
- Reativação conserva 200 pessoas; o cartão local acrescenta um retorno comprovado aos dois da Woovi.
- Identidades históricas sem perfil atual: 109 participações em cobrança, 36 em cancelamento, 97 em reativação. Não são removidas do denominador. Doze registros sem identidade resolvível não entram na contagem de pessoas.
- O snapshot Stripe usado na primeira comparação era de 09/12 22:16:25 UTC, com 863 faturas e 187 pagamentos semanais. A tabela informa sua atualização e cobertura parcial. Não é possível afirmar cobertura histórica completa do cartão ou de perfis removidos.

### RPC e segurança

`admin_billing_retention_conversion(timestamptz,timestamptz)` devolve somente números/metadados. `admin_checkout_recovery_summary(integer)` devolve totais e lista limitada já existente, só para admin. Ambas verificam `has_role(auth.uid(),'admin')`, validam parâmetros, têm acesso anon/public revogado e `search_path=public,pg_temp`.

- HTTP anônimo: **401 nas duas RPCs**.
- HTTP admin: **200 nas duas RPCs**.
- Teste no servidor com identidade simulada sem papel admin, executado na migração `0027`: ambas recusaram com **42501 / Forbidden** antes da consulta; nenhum usuário/registro foi criado ou editado.

## Recuperação de checkout: sem limite de 40 mil no cliente

A RPC calcula todos os totais antes de limitar a lista a 100. O cliente mostra cinco inicialmente e cem ao expandir; total é independente do tamanho da lista.

| Medida histórica | Resultado |
|---|---:|
| Pessoas | 1.123 |
| E-mails enviados | 2.902 |
| Pessoas com e-mail enviado | 1.006 |
| E-mail pulado / falha | 105 / 0 |
| WhatsApp 15min / 24h | 630 / 657 |
| Pessoas com WhatsApp enviado | 769 |
| WhatsApp pulado / erro | 348 / 0 |
| Recuperadas | 58 |
| Atribuídas a e-mail / WhatsApp | 46 / 12 |
| Voltaram sem contato elegível | 104 |
| Não retornaram | 961 |

Invariantes: 1.123 = 58 + 104 + 961; 58 = 46 + 12. Status duplicados não multiplicam envio. Mantidos vetos de falha/pulo, fallback legado, maior estágio por canal e preferência por WhatsApp em empate. Um desempate por `id` resolve empates de `created_at` antes indefinidos; precisão de comparação preservada em milissegundos.

Os testes SQL sem gravação em `tests/admin-conversion-rules.sql` passaram: primeiro contato dentro do período, deduplicação, demo, histórico, limite de 30 dias, maturidade/taxa, identidade `profiles.id` e agrupamento de **50.001 tentativas simuladas**. Essa simulação exerce agrupamento sem teto, não uma inserção real de 50 mil linhas.

## Reconciliação e cron

Primeiro dry-run autenticado de admin e de credencial gerenciada: ambos **HTTP 200**, cinco ofertas examinadas, **zero mudanças propostas**, cinco permaneceriam, zero erros. Nenhuma gravação. Quatro Stripe de 01/12 e uma Woovi de 28/11 permaneceram payment_pending por ausência de pagamento posterior comprovado nessa reconciliação.

A função aceita admin apenas para dry-run; tentativa admin de execução efetiva recebeu 401 e limite inválido recebeu 400. Testes do handler usaram Stripe/banco fictícios; nenhuma chamada real de IA ou envio.

Estado final: **job gerenciado 29237**, `reconcile-retention-offers-hourly-managed`, ativo no minuto 17 de cada hora, alvo `reconcile-retention-offers`, corpo `dry_run:false, limit:100`. Comando gerenciado com marcador `lovable:authenticated-cron:v1`.

- Simulação agendada única em 09/12 **22:41 UTC**: resposta registrada às **22:41:46**, HTTP200, dry_run true, cinco examinadas, zero mudanças, cinco inalteradas e zero erros.
- Execução efetiva agendada única em **22:44 UTC**: resposta registrada às **22:44:00**, HTTP200, dry_run false, cinco examinadas, zero mudanças e zero erros. Não houve transição de oferta nessa execução.
- Somente o job antigo1414 foi pausado e retirado após sucesso. Compatibilidade com a credencial antiga foi removida do handler; admin continua limitado a simulação.
- As duas execuções pontuais serviram à validação. A rotina final foi restaurada para o minuto17, **24 vezes/dia**, atraso de até uma hora após elegibilidade; nenhuma mudança nos outros jobs ou no segredo compartilhado.

## Testes e navegador

- Quatro testes Deno passaram: anônimo, token inválido, admin limitado a simulação, cron gerenciado, pagamento encontrado no dry-run sem gravação e sem leitura externa real.
- `deno check` da reconciliação passou sem erro, incluindo “Cannot find name”. Cópia isolada sob `/tmp` evita resolução conflitante com node_modules do painel.
- 52 testes Bun / 192 asserções das regras administrativas e períodos passaram; onze verificações SQL passaram com resultados 1 (divisão por zero faria o teste falhar).
- Navegador admin, 1280×1800: tabela real de 90 dias, seletor real para sete dias, URL BRT, taxa sem denominador, cobertura e detalhe histórico com total 1.123/lista100. Sem erros de console, escritas, envios ou IA. `admin-engagement-metrics` e `admin-churn-diagnosis` foram interceptadas; a validação não exercitou esses blocos inalterados.
- O código de `fetchRecoverySessions` anterior foi auditado regra a regra; a comparação histórica não executou o cliente antigo contra uma cópia congelada do banco. A consulta nova usa snapshot consistente.

## Arquivos

- Migrações 0025/0026: RPCs de conversão e recuperação; 0027: metadados, resolução segura e testes não-admin; 0028: agrupamento linear de e-mails; 0029: comentários das consultas em português.
- `src/pages/AdminEngagement.tsx`: tabela no topo, resumo por RPC, total separado da lista e erro explícito.
- `src/components/admin/BillingRetentionConversion.tsx`: tabela, período compartilhado, notas de maturidade/cobertura.
- `src/components/admin/AGENTS.md`: regras de agregação e totais antes de limitar lista.
- `supabase/functions/reconcile-retention-offers/index.ts` e `auth.ts`: autenticação gerenciada, admin somente dry-run, entrada validada e resumo da simulação.
- `auth_test.ts`, `dry_run_test.ts`, `tests/admin-conversion-rules.sql`: testes sem envios/IA/gravações.
- `docs/admin/fase-6-conferencia.sql`, este relatório e `roadmap.md`: conferência independente e estado da entrega.
- Tipos e metadados das migrações foram gerados pelas ferramentas, não editados manualmente.

Durante uma repetição do navegador, a consulta histórica atingiu o limite de tempo. Foi removida a releitura de todos os contatos de e-mail para cada pessoa: resumo e representante são agrupados uma vez e unidos por identidade. Sem aumentar timeout. Três pedidos posteriores levaram **1,394s / 0,235s / 0,223s**, com todos os totais idênticos e cem detalhes. A conferência final do navegador passou com **101 linhas (cem pessoas + cabeçalho)** e sem erros. Houve uma tentativa intermediária com dois HTTP500 sem identificação de origem; não foram atribuídos à consulta nova, e a verificação seguinte com rastreamento de respostas não apresentou falhas.

Build: última entrada após as mudanças: **build OK**. Somente `reconcile-retention-offers` implantada, inclusive após remover a compatibilidade antiga; nenhum agente ou outra função alterado/implantado.
