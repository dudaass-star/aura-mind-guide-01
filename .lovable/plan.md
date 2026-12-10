# Origem das vendas novas

## Escopo
Somente vendas novas no checkout normal de create-checkout e criar-pix-recorrente-woovi. Origem opcional; cobrança/preço/plano/acesso/recuperação/Meta CAPI intactos. Lotes com pausa; não publicar.

Entra: sale_origin, validador/guarda, CheckoutV2/Quiz/Oracoes/DegustacaoPlansDialog, helpers e painel/foto v2. Não criar checkout artificial ou sale_origin_operations.

Fora, como extensão futura: recovery-agent/pix-buttons, pix-reauth-router, change-subscription-plan, cancel-subscription, ReautorizarPix.tsx, RetentionOfferDialog.tsx, reauthorize/recovery_replace e links dentro de mensagens. /pagamento permanece intacto: abre customer-portal, não cria checkout.

**Escolha: retirar os fluxos reservados.** Não aceitar tokens internos de WhatsApp/reativação/troca. Caminhos são validados por formato, mas os helpers não são chamados nos fluxos excluídos. Único token interno desta entrega: app_degustacao, fixado pelo servidor.

## 1. Dados e validação
Adicionar `checkout_sessions.sale_origin jsonb NULL`. Recomendo JSON fechado em vez de dez colunas: contexto opcional lido com checkout e descartado integralmente na anonimização. Não participa do preço. Sem default obrigatório, CHECK de conteúdo ou trigger que possa derrubar insert.

Chaves: flow, lp, anon_session_id, utm_source/utm_medium/utm_campaign/utm_content/utm_term, src, ad_click; técnicos version=1, recorded_at do servidor, provenance=recorded/backfilled_exact. Teto de 1,5 KB, profundidade/chaves fixas.

Ausente/estruturalmente inválido → null; subcampo inválido → null, demais seguem. Nunca URL completa/query livre/referrer/contato/CPF/IP/UA/respostas do quiz/ID de clique. IDs de campanha são permitidos, distintos do clique. Nunca alimentar origem com campos de cadastro.

### Páginas sem catálogo
- lp: `^[a-z0-9][a-z0-9_-]{0,15}$`. Aceitar v7/v8/quiz/oracoes automaticamente. Dados conferidos dos últimos 60 dias: v2/v3/v4/v5/v6/quiz.
- flow: `^/[a-z0-9][a-z0-9/_-]{0,47}$`, inclusive /v7/checkout; nunca ?, =, &, @, . ou %.
- Token interno somente fixo no servidor: app_degustacao. Source=degustacao atual permanece separado, pois controla retorno do cartão.
- Flow é quem cria a venda; lp é a primeira landing válida da sessão. Quiz embutido usa /quiz; orações /oracoes. Nova página que reutilize os helpers aparece sem cadastro.

### UTMs/src sem catálogo
Decodificar **uma vez**, aparar, contar caracteres, sem truncar. Evitar segunda decodificação após URLSearchParams; entrada malformada → null. Mesma normalização no servidor/testes.

UTMs até 80 caracteres; src até 32. Aceitar letras Unicode/acentos, números, espaço e `._-|+:/()`. Rejeitar @, ://, www. (case-insensitive), =, &, ?, qualquer % residual.

Telefone/CPF: detectar sequências numéricas **máximas** de 9–14 dígitos, ignorando espaço/ponto/hífen/parênteses. Não reconhecer 14 dígitos dentro de um número maior. IDs numéricos puros de 15+ dígitos são aceitos dentro do teto; confirmadas 146 visitas com IDs de 18 dígitos em utm_campaign/content/term nos últimos 60 dias.

Src usa o mesmo formato, não catálogo; hero/sticky/header/pricing/final/demo válidos. Campanhas novas não dependem de cadastro. Formato bloqueia os casos pessoais pedidos, não garante o significado de todo nome de campanha; não capturar texto livre de formulário.

ad_click booleano/null registra presença do parâmetro de clique, sem copiar seu valor; UTM sozinho não prova clique. Origem declarada não prova pagamento.

## 2. Captura e primeira origem
Captura temporária seletiva na sessão; primeira lp válida e mesmo ID existente do funil. anon_session_id até 64 caracteres/formato atual; s_unavailable rejeitado. Sem armazenamento, null, nunca ID compartilhado. Persistência fica no checkout.

**Update separado: `WHERE id = ? AND sale_origin IS NULL`.** Somente sale_origin, id exato da linha existente; nunca telefone/email/“último checkout”. Fora do insert e da persistência crítica Woovi. Null/inválido não ocupa a primeira origem; primeira válida ganha atomicamente, sem substituição posterior.

Prewarm: id da tentativa realmente criada, mantendo a recriação atual. Fallback: não criar linha/mudar dedup; só atualizar com vínculo exato à original. Sem vínculo, null/aviso de cobertura, nunca heurística. Webhook intacto; testar origem preservada e update permitido mesmo após completed.

Sem I/O extra aguardado antes da resposta/retry síncrono/chamada ao provedor. Validar execução pós-resposta gerenciada; se indisponível, parar essa parte, não usar await. Falha só log técnico sem conteúdo pessoal. Captura best-effort pode faltar; compra nunca depende dela.

## 3. Arquivos e riscos
| Arquivo | Mudança / risco |
|---|---|
| supabase/functions/_shared/sale-origin.ts (novo) | Validar/update isolado id/null; baixo |
| src/lib/sale-origin.ts (novo) | Captura seletiva; baixo |
| src/lib/checkout-funnel.ts | Expor mesmo anon_session_id; baixo |
| src/lib/landing-analytics.ts | Primeira entrada/UTMs permitidos; baixo |
| supabase/functions/create-checkout/index.ts | Campo opcional nos normais prewarm/embedded/hospedado/fallback; parâmetros Stripe/source intactos; médio |
| supabase/functions/criar-pix-recorrente-woovi/index.ts | Somente normal, após id; reauthorize/recovery_replace/compensação/valores intactos; alto |
| src/pages/CheckoutV2.tsx | Contexto em cada criação real, não warmup/polling; médio |
| src/pages/Quiz.tsx e Oracoes.tsx | Contexto nos métodos existentes, sem respostas do quiz; baixo/médio |
| src/components/portal/DegustacaoPlansDialog.tsx | Contexto nos dois meios; médio |
| supabase/functions/_shared/data-retention/policy.ts | R2/R4 descartam JSON; baixo |
| docs/admin/politica-dados.md | Prazo/anonimização/agregados; baixo |

Outros geradores/meios intactos: cobertura indisponível se usados, sem trocar provedor. Tracking/webhooks/retorno/troca não mudam.

## 4. Painel/foto v2
admin_page_metrics: sobrecarga de quatro argumentos/versão obrigatória; três argumentos continuam v1 para o site publicado. V2 STABLE/SECURITY DEFINER/search_path fixo/admin-service_role/período limitado; sem EXECUTE público.

Origem gravada quando existir. PIX conserva pix_copy → checkout; dedup com origem pela referência, nunca somar provas. Cartão usa completed/vínculo exato; aproximação embedded_mounted+return_view só antes de T. Depois, sem origem = não atribuída, não estimada.

T = data/hora BRT real da captura pública, não implantação do servidor. Manter visitas/denominadores; vendas sem sessão não fabricam visitantes. Vendas por lp/flow sem evento ficam separadas, sem taxa artificial; distinguir vendas de sessões pagantes.

Preservar v1. Nova `admin_page_metrics_daily_versions`, chave `(day,type,page,metrics_version)`, agregados sem IDs/UTMs. SELECT authenticated/RLS `(select public.has_role((select auth.uid()), 'admin'))`, escrita service_role, anon/PUBLIC revogados, índices versão/dia. A chave atual não permite versões coexistentes.

Alterar supabase/functions/_shared/admin-page-metrics.ts e admin-engagement-metrics-snapshot/index.ts: bloco v2 isolado, hoje/ontem, revisão diária após 03:05 UTC/rotação antiga, cron 93 intacto. Não exigir v2 antes de T nem gravar definição nova em v1. Falha só loga, resto continua.

Adaptar src/lib/admin-page-history.ts, admin-page-rates.ts e src/components/admin/dashboard/ConversionTab.tsx. Mês da transição separado em v1/v2, primeiro dia parcial, “origem gravada desde DD/MM”. Variação/minilinha só entre versões/cobertura compatíveis; nenhum mês antigo reescrito.

**Outros caminhos de compra:** só fluxos reais de venda nova e novas vendas não atribuídas; nada fictício ou taxa sem base. Não incluir retornos/trocas como não atribuídas. Aviso: **“Reativação, reautorização e troca de plano ainda não entram neste comparativo.”** Demais abas intactas.

## 5. Guarda/passado
Verificado: data_retention_schema enumera colunas; sale_origin não exige ajuste de schema/allowed. R3 apaga checkout inteiro; R2/R4 descartam JSON por policy.ts. Sem tabela de operações nem mudanças em engine.ts/store.ts/data_retention_apply.

Manifesto/to_jsonb incluem linha completa: migração pode invalidar prévia antiga; preservar/recomputar, nunca forçar manifesto anterior. Testes simulados. R3 mantém 12 meses sem interação para comprovadamente nunca pagantes; agregados indefinidamente. Atualizar politica-dados.md. Sem exclusão manual/mudança do job 29255; implantação de consumidores necessários da policy no lote 1, não junto dos pagamentos.

Sem backfill inicial. Extensão opcional: vínculo único pix_copy → checkoutSessionId → anon_session_id → primeira lp/path, backfilled_exact. Nada estimado; UTMs/flow sem prova null; fotos v1/T intactos.

## 6. Primeira mensalidade: somente viabilidade
Woovi: checkout → claim único → provider_reference → mandato → parcela de ciclo paga pelo subscription_id; separar entrada/ciclo. Claims dependem de accessToken/expiram em 24h: medir sobrevivência/cobertura, não associar por contato.

Stripe: stripe_session_id → sessão → assinatura → invoice subscription_cycle paga, sem prorações. Cópia atual tem invoices/subscriptions, não sessões de checkout: ponte ainda não demonstrada. Sem nova API neste escopo.

Amostra após vencimento/pagamento do ciclo: semana pode gerar D+7; outros contratos têm calendário próprio. Separar imaturos; medir antes de propor indicador. Não construir.

## 7. Lotes, custo e reversão
| Lote, com pausa | Esforço estimado | Reversão |
|---|---|---|
| 1. Migração anulável/tabela v2, validador, guarda/docs | 3–5 h | Desligar escritores/leitores; estruturas ficam, sem DROP |
| 2. Duas funções de pagamento | 3–6 h | Versões anteriores/flag de código; dados ficam |
| 3. Quatro telas; somente prévia | 2–4 h | Reverter envio; funções toleram ausência |
| 4. RPC/foto/painel/histórico v2 | 4–7 h | Leitor v1, desligar só escritor v2 |
| Opcional separado: funil/backfill | 2–4 h / 2–3 h | Desligar captura; fotos antigas ficam |

Horas não são custo real em reais/créditos. Custo futuro não é aferível: no fim de cada lote registrar créditos efetivamente reportados pela plataforma, quando disponíveis, e tempos medidos; senão “não aferido”. Incremento: até um update por checkout e consulta/foto v2; sem novo job/IA/provedor. Medir duração/volume, não prometer custo zero.

**Lote 2 muda pagamentos em produção ao implantar.** Antes de encerrá-lo: deno check nas duas funções/testes; mocks provando chamadas Stripe/Woovi idênticas com/sem origem em payload/preço/ordem/quantidade; implantar **somente create-checkout e criar-pix-recorrente-woovi**. Conferir implantação sem compra real. Parar antes do lote 3.

Ordem: migração → funções → frontend → painel. Backend aditivo afeta Lovable Cloud compartilhada; frontend público só com autorização futura de publicação. Nenhuma publicação agora.

## 8. Aceite/limites
Validador: telefone/CPF com/sem máscara, email/URL, Meta 18 dígitos, campanha com acento/espaço/|, limite excedido, v7/v8/flow proibido/src/decodificação única/% residual. Campo inválido vira null, demais seguem.

Persistência: primeira origem, concorrência/prewarm/fallback/webhook/completed, id incorreto/falha, insert crítico intacto. Guarda/RLS/v1-v2/regressão fase 8. Navegador 1280/393/320 claro/escuro com simulações. Nenhum pagamento/envio/IA/chamada real à Stripe/Woovi.

Após ativação: só observar novos checkouts reais, total/% com origem por fluxo/meio/ausentes/cobertura de fallback. Sem compra de teste. Funil opcional separado só /oracoes/degustação; reativação/WhatsApp fora.

Agentes/prompts/templates/textos/system_config/recovery_agent_config/webhooks/woovi-dispute-defense/DisputasPixPanel e todos os excluídos intactos. Nenhum cron novo/agendamento. Pausa entre lotes. Não publicar; só plano.
