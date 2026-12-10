# Origem de cada venda

## 1. Auditoria e cobertura real
Objetivo: atribuição opcional, sem alterar cobrança, acesso, recuperação ou Meta CAPI. Lotes com pausa; não publicar.

Confirmado no banco: `checkout_sessions` tem 26 colunas, nenhuma origem; 2.203 registros, 1.193 com sessão Stripe. Há 614 vínculos Woovi e 150 Stripe em `checkout_access_claims`. As 288 fotos por página são v1.

Diferenças importantes em relação ao diagnóstico:
- Cartão embutido e hospedado usam `create-checkout`, não funções separadas.
- `/pagamento` é `Pagamento.tsx` → `customer-portal`, para atualizar/quitar cobrança existente. Não é `Checkout.tsx`; `/checkout` redireciona. Abrir portal não comprova venda.
- `/reativar` usa `ReactivationContent`: cartão → `cancel-subscription`; PIX → `/reautorizar-pix` → `pix-reauth-router`.
- Woovi não cria checkout em reauthorize/recovery_replace. Troca de plano Stripe altera assinatura e pode cobrar proporcional, sem checkout. Criar linhas artificiais alteraria indicadores e recuperação.

Recomendo origem nos checkouts existentes e registro separado mínimo para operações sem checkout. Não prometer cobertura universal só acrescentando colunas. Reutilizar QR, atualizar cartão e trocar plano sem cobrança não viram vendas.

## 2. Dados: JSON anulável e validado
Adicionar `checkout_sessions.sale_origin jsonb NULL`. Recomendo JSON em vez de dez colunas: contexto opcional lido com o checkout, formato fechado e descarte integral na anonimização. Valores usados para cobrar continuam fora dele.

| Campo | Validação no servidor |
|---|---|
| flow | Enum: /v6/checkout, /v2/checkout, /quiz, /oracoes, app_degustacao, /pagamento, /reativar, /reautorizar-pix, whatsapp_recovery, troca_de_plano |
| lp | Enum v2/v3/v4/v5/v6/quiz/oracoes; nulo sem entrada comprovada |
| anon_session_id | Até 64 caracteres, formato do helper aura_funnel_sid; rejeitar s_unavailable, tokens e IDs de conta |
| utm_source/medium/campaign/content/term | Até 80 caracteres cada; rótulos aprovados em catálogo de código, não texto livre |
| src | Até 32; catálogo das posições existentes hero/pricing/sticky/header/final/demo e rótulos internos aprovados |
| ad_click | Booleano/nulo: presença local de clique de anúncio, nunca seu ID. UTM sozinho não prova clique |
| técnicos | version=1, recorded_at do servidor, provenance=recorded/backfilled_exact |

Objeto até 1,5 KB, profundidade fixa, sem chaves extras. Nunca URL, query livre, referrer, contato, CPF, IP, UA, fbclid/gclid/fbc/fbp ou respostas do quiz. O catálogo começa com rótulos confirmados no código; campanhas adicionais aguardam a lista real do dono, senão ficam nulas. Não aceitar texto arbitrário e chamá-lo de “sem dado pessoal”.

Ausente/inválido → null e pagamento segue; subcampo inválido → null; objeto estruturalmente inválido → null. Não mudar o `source` existente: source=degustacao já controla o retorno do cartão.

Flow é quem cria a operação; lp é a primeira landing válida da sessão, não a última. Captura seletiva temporária na sessão, usando o mesmo ID do funil; sem armazenamento, null, nunca um ID compartilhado. Dados do navegador são atribuição declarada, não prova financeira. Origem fixa do servidor tem precedência sobre flow recebido.

### Operações sem checkout
Proponho `sale_origin_operations`: id, contexto validado, tipo, gateway, referência exata existente da sessão/mandato/fatura, vínculo ao registro de negócio e data. Sem copiar contatos/valores. Unicidade por operação/referência, não só assinatura; índices nos vínculos/data. Necessária para preservar várias trocas sem contaminar checkout_sessions.

Gravação service_role; SELECT authenticated com RLS admin por `(select public.has_role((select auth.uid()), 'admin'))`; revogar anon/PUBLIC. Nunca leitura/escrita pública. Só registrar operação criada após sucesso; “paga” exige vínculo exato ao pagamento local ou à cópia já existente do provedor. Sem prova: “operação criada; pagamento não comprovado”. Nenhuma chamada extra à Stripe/Woovi.

/pagamento fica reservado no enum, mas abrir o portal não atribui automaticamente a quitação. Reenvio de QR conserva origem original; marcar vendas reutilizadas como whatsapp_recovery falsificaria quem criou a operação.

## 3. Arquivos e funções que mudam
Novos helpers: `_shared/sale-origin.ts` (validação/gravação isolada) e `src/lib/sale-origin.ts` (captura). `src/lib/checkout-funnel.ts` expõe o ID existente; `src/lib/landing-analytics.ts` guarda somente entrada/UTMs permitidos. Risco baixo, com testes de privacidade e ID único.

| Arquivo / função | Mudança aditiva e risco |
|---|---|
| supabase/functions/create-checkout/index.ts | Contexto separado no registro existente; modos embedded/hospedado/prewarm, preservando warmup/fallback/dedup. Médio: múltiplas sessões da mesma tentativa |
| supabase/functions/criar-pix-recorrente-woovi/index.ts | Origem no checkout normal; operação separada para reauth/recovery_replace pelo mandato retornado. Alto: não inserir atribuição na persistência crítica que cancela mandato se falhar |
| supabase/functions/recovery-agent/pix-buttons.ts / handlePixButton | Só argumento fixo whatsapp_recovery na geração de novo QR. Nenhum texto/prompt/decisão muda. Médio |
| supabase/functions/pix-reauth-router/index.ts | Flow fixo /reautorizar-pix; /reativar quando há encadeamento validado da oferta. Não mudar seleção de provedor. Médio |
| supabase/functions/change-subscription-plan/index.ts | Fixo troca_de_plano; encaminhar no Woovi e registrar operação/fatura já retornada no Stripe. Sem alterar proration/contrato. Alto |
| supabase/functions/cancel-subscription/index.ts / action reactivate | Registrar sessão Stripe existente com /reativar, sem tocar cancelamento/ofertas/eventos. Alto: arquivo compartilhado |
| src/pages/CheckoutV2.tsx | Contexto em cada criação real; identificar quiz quando embutido. Médio: prewarm/fallback |
| src/pages/Quiz.tsx e Oracoes.tsx; src/components/portal/DegustacaoPlansDialog.tsx | Origem nos dois meios, sem respostas do quiz nem alterações de tracking. Baixo/médio |
| src/pages/ReautorizarPix.tsx; src/components/portal/RetentionOfferDialog.tsx | Encaminhar contexto restrito apenas na criação, não polling; distinguir retorno de entrada direta. Médio |

`Checkout.tsx`, `Pagamento.tsx` e `customer-portal` ficam intactos; não reativar rota antiga. O roteador também pode escolher Inter/Asaas: não mudar esses geradores neste plano; declarar falta de cobertura quando forem usados, sem trocar o provedor.

Links WhatsApp existentes trazem UTMs, mas isso não prova flow fixo. Qualquer alteração de link dentro de mensagem fica fora, listada como extensão não autorizada. Não tocar recovery-agent/index.ts nem IA.

Captura não acrescenta I/O aguardado antes do retorno, retry síncrono ou chamada ao provedor. Validar suporte à execução pós-resposta gerenciada antes de implantar; se indisponível, não substituir por await: parar essa parte. Erro isolado gera log sem contexto pessoal. Não há garantia transacional de origem completa; alguma captura pode faltar, sem prejudicar pagamento. Testar coluna ausente e falha de escrita.

## 4. Painel e histórico sem reescrita
Nova sobrecarga de `admin_page_metrics` com quatro argumentos, incluindo versão obrigatória; a assinatura de três continua v1 para o site publicado. V2: STABLE, SECURITY DEFINER, search_path fixo, admin/service_role e limite de período; grants sem EXECUTE público.

PIX mantém a ligação atual pix_copy → checkout; origem complementa caminhos sem evento. Deduplicar por checkout/referência, sem somar provas. Cartão usa checkout completed e referência exata; aproximação embedded_mounted+return_view só antes de T. Após T, sem origem = não atribuída, não estimada.

T é data/hora BRT real de ativação, não uma data presumida. Separar adesão, retorno e troca; não converter troca em aquisição. Denominadores de visitas permanecem; vendas sem sessão observada não fabricam visitantes. Distinguir vendas de sessões que pagaram, evitando taxa acima de 100%.

Não alterar as 288 fotos v1. Proponho tabela isolada `admin_page_metrics_daily_versions`, chave `(day,type,page,metrics_version)`, agregados v2 com RLS/grants admin equivalentes, sem IDs/UTMs. Necessária porque a chave atual não permite versões coexistirem para o mesmo dia/página.

Bloco v2 isolado em `_shared/admin-page-metrics.ts` e `admin-engagement-metrics-snapshot/index.ts`: hoje/ontem, revisão diária após 03:05 UTC e rotação antigas, mesma agenda do cron 93. Não escrever v2 em v1. Usar o marco e a versão na cobertura/controle de revisão, não exigir v2 antes de T.

Adaptar `src/lib/admin-page-history.ts`, `admin-page-rates.ts` e `src/components/admin/dashboard/ConversionTab.tsx`. Mês de transição tem partes v1/v2 identificadas; histórico mostra “origem gravada desde DD/MM” e dia de transição parcial. Variação/minilinha só entre cobertura/definição compatíveis. Nenhuma reescrita de mês antigo.

Bloco “Outros caminhos de compra”: linhas dos fluxos realmente existentes, operações criadas, pagos comprovados e não atribuídos; sem linhas fictícias ou taxas de visita sem funil. /pagamento não ganha venda por abertura; reativação não é primeira compra. Números das demais abas intactos.

## 5. Guarda e passado
Verificado: `data_retention_schema()` enumera colunas dinamicamente. Nova coluna não exige whitelist de schema. R3 apaga checkout inteiro; manifesto inclui linha completa. Comparação transacional to_jsonb pode invalidar prévia/manifesto anterior à migração: preservar/recomputar, nunca forçar manifesto antigo.

Classificar sale_origin para limpeza integral R2/R4 em `_shared/data-retention/policy.ts`. A tabela de operações exige vínculos em engine.ts/store.ts e inclusão no allowed de `data_retention_apply` por migração; essa lista existe e bloquearia uma tabela não classificada. Não ativar gravação antes disso. Filhos antes dos pais, ambiguidade preservada, recuperação de manifesto testada.

R3 segue 12 meses sem interação para comprovadamente nunca pagantes, não só created_at. Operações seguem o registro de negócio; agregados ficam indefinidamente. Atualizar `docs/admin/politica-dados.md`. Reimplantar só consumidores necessários da política; nenhuma exclusão manual/mudança do job 29255.

Recomendo nenhum backfill inicial. Lote opcional: só vínculo único pix_copy → checkoutSessionId → anon_session_id → primeira lp/path comprovada. provenance=backfilled_exact; UTMs/fluxo não comprovados ficam null. Sem estimar, alterar fotos v1 ou antecipar T.

## 6. Primeira mensalidade por página: somente viabilidade
Woovi: checkout → claim único → provider_reference do mandato → woovi_subscriptions → parcela de ciclo paga pelo subscription_id, separando entrada/ciclo. Claims dependem de accessToken e expiram em 24h; expiração não prova exclusão, mas exige conferir sobrevivência/guarda. Não são ponte universal.

Stripe: stripe_session_id → sessão disponível na cópia local → assinatura → invoice subscription_cycle paga. `first-month-conversion.ts` já separa semana/ciclo; excluir prorações. Sem assinatura na fonte local, não associar por contato nem consultar API neste escopo.

Amostra futura só após vencer/pagar o primeiro ciclo: semana paga pode gerar elegíveis D+7; outros contratos têm seu calendário. Separar safras imaturas e ciclos. Vínculos atuais não demonstram amostra completa por página; primeiro medir cobertura. Não construir indicador.

## 7. Lotes, custo e reversão
Esforço técnico estimado, não orçamento em reais/créditos. Créditos de construção e custo Cloud não são confirmáveis nesta auditoria. Zero chamada nova de IA/provedor; custo incremental: gravação/armazenamento e agregação, a medir no lote. Até uma gravação nova de origem por operação; sem novos jobs.

1. **Dados/validador/guarda, 4–7 h:** migração anulável e tabelas isoladas; testes/compatibilidade. Pausa. Desfazer desligando leitores/escritores, deixando estruturas sem DROP.
2. **Funções aceitam/capturam, 6–10 h:** implantação seletiva; frontend antigo segue válido. Pausa. Voltar versões anteriores ou desligar captura por flag de código, nunca system_config; dados permanecem.
3. **Frontend envia, 3–5 h:** apenas prévia, cartões/PIX simulados. Pausa. Reverter envio; funções toleram ausência. Captura pública só começa com autorização futura de publicação.
4. **RPC v2/foto/painel, 5–8 h:** backend aditivo sem mudar site publicado; v1 intacta. Pausa final. Reverter leitor para v1 e desligar só escritor v2.
5. **Opcional, separado:** funil adicional 2–4 h; backfill exato 2–3 h. /oracoes, degustação e /reativar usam helper atual. WhatsApp sem navegador não tem anon_session_id: não fabricar sessão nem modificar mensagens.

A ordem é migração → funções → frontend; extensão de histórico vem depois. Migrações/funções afetam Lovable Cloud compartilhada mesmo sem publicar; distinguir isso da prévia. Cada lote termina em conferência antes do seguinte.

## 8. Aceite e limites
Simulações: null/inválido/PII, falha de escrita, prewarm/fallback, QR reutilizado/substituído, roteamento fixo, dedup, ausência de prova financeira, transição v1/v2, RLS anon/não-admin/admin, R3/manifesto, navegador 1280/393/320 claro/escuro. Chamadas financeiras idênticas com/sem origem: payload, preço, sequência, quantidade. Deno check nas funções/testes e regressão da fase 8.

Nenhum pagamento real, envio, IA ou chamada manual a provedor. Após ativação: só observar checkouts novos, total/% com origem por fluxo/meio e ausentes; operações sem checkout separadas, sem testes de compra em produção.

Intactos: aura-agent, aura-tts, micro-agentes, prompts, templates, textos, system_config, recovery_agent_config, webhooks, woovi-dispute-defense, DisputasPixPanel e agendas. Não publicar. Nada construído; somente o plano foi escrito.
