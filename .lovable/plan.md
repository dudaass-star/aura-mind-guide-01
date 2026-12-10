# Origem de cada venda

## Auditoria e decisões
Captura opcional, sem alterar cobrança, acesso, recuperação ou Meta CAPI. Lotes com pausa; não publicar.

Confirmado: checkout_sessions tem 26 colunas, nenhuma origem; 2.203 registros, 1.193 com sessão Stripe; claims com 614 vínculos Woovi e 150 Stripe. As 288 fotos por página são v1. Cartão embutido e hospedado usam create-checkout.

Há diferenças em relação ao diagnóstico inicial:
- /pagamento usa Pagamento.tsx → customer-portal, para atualizar/quitar cobrança existente. Não é Checkout.tsx; /checkout redireciona. Abrir portal não comprova venda.
- /reativar usa ReactivationContent: cartão → cancel-subscription; PIX → /reautorizar-pix → pix-reauth-router.
- Woovi não cria checkout em reauthorize/recovery_replace; troca de plano Stripe altera assinatura, sem checkout. Linhas artificiais alterariam indicadores/recuperação.

Recomendo origem no checkout existente e registro mínimo separado para operações sem checkout. Atualizar cartão, reutilizar QR ou trocar plano sem cobrança não vira venda. Cobertura universal não é possível apenas acrescentando colunas.

## 1. Dados e validação
Adicionar `checkout_sessions.sale_origin jsonb NULL`. Recomendo JSON validado, não dez colunas: contexto opcional lido com o checkout, formato fechado e descarte integral na anonimização. Valores usados para cobrar continuam fora dele.

| Campo | Regra no servidor |
|---|---|
| flow | Enum /v6/checkout, /v2/checkout, /quiz, /oracoes, app_degustacao, /pagamento, /reativar, /reautorizar-pix, whatsapp_recovery, troca_de_plano |
| lp | Enum v2/v3/v4/v5/v6/quiz/oracoes; null sem entrada comprovada |
| anon_session_id | Até 64 caracteres, formato do helper aura_funnel_sid; rejeitar s_unavailable, tokens/IDs de conta |
| utm_source/medium/campaign/content/term | Até 80 caracteres cada, rótulos aprovados em catálogo de código |
| src | Até 32; catálogo hero/pricing/sticky/header/final/demo e rótulos internos aprovados |
| ad_click | Booleano/null: presença de clique de anúncio, nunca seu ID. UTM sozinho não prova clique |
| técnicos | version=1, recorded_at do servidor, provenance=recorded/backfilled_exact |

Objeto até 1,5 KB, profundidade fixa, sem chaves extras. Nunca URL/query livre/referrer, contato, CPF, IP, UA, fbclid/gclid/fbc/fbp ou respostas do quiz. UTMs só do catálogo confirmado; rótulos adicionais aguardam a lista real do dono, senão ficam null. Isso evita aceitar texto arbitrário como “sem dado pessoal”.

Ausente/inválido → null e pagamento segue; subcampo inválido → null; objeto estruturalmente inválido → null. Não mudar source existente: source=degustacao já controla o retorno do cartão.

Flow é quem cria a operação; lp é a primeira landing válida da sessão, não a última. Captura seletiva temporária usando o mesmo ID do funil; sem armazenamento, null, nunca um ID compartilhado. Dados do navegador são atribuição declarada, não prova financeira. Flow fixo do servidor prevalece.

### Caminhos sem checkout
Proponho `sale_origin_operations`: id, contexto validado, tipo, gateway, referência exata existente da sessão/mandato/fatura, vínculo ao registro de negócio e data. Sem contatos/valores. Unicidade por operação/referência, não apenas assinatura; índices nos vínculos/data. Necessária para preservar várias trocas sem contaminar checkout_sessions.

Escrita service_role; SELECT authenticated com RLS admin por `(select public.has_role((select auth.uid()), 'admin'))`; revogar anon/PUBLIC. Só registrar operação criada após sucesso. Pagamento exige ligação exata local/na cópia existente do provedor; sem prova, “operação criada; pagamento não comprovado”. Nenhuma chamada extra à Stripe/Woovi.

/pagamento fica reservado, mas abrir portal não atribui quitação. Reenvio de QR conserva origem original; marcar QR reutilizado como venda criada no WhatsApp seria falso.

## 2. Arquivos, funções e riscos
Novos `_shared/sale-origin.ts` (validação/gravação) e `src/lib/sale-origin.ts` (captura). `src/lib/checkout-funnel.ts` expõe ID existente; `src/lib/landing-analytics.ts` captura entrada/UTMs permitidos. Risco baixo.

| Arquivo/ponto | Mudança aditiva; risco |
|---|---|
| supabase/functions/create-checkout/index.ts | Contexto no registro existente; embedded/hospedado/prewarm, mantendo warmup/fallback/dedup. Médio |
| supabase/functions/criar-pix-recorrente-woovi/index.ts | Checkout normal recebe origem; reauth/recovery_replace registram operação pelo mandato retornado. Nunca atribuição na persistência crítica que cancela mandato se falhar. Alto |
| supabase/functions/recovery-agent/pix-buttons.ts / handlePixButton | Só argumento fixo whatsapp_recovery ao gerar novo QR; nenhum texto/prompt/decisão. Médio |
| supabase/functions/pix-reauth-router/index.ts | Fixo /reautorizar-pix; /reativar quando há encadeamento validado da oferta. Não mudar provedor. Médio |
| supabase/functions/change-subscription-plan/index.ts | Fixo troca_de_plano; encaminhar no Woovi, registrar operação/fatura já retornada no Stripe. Sem mudar proration/contrato. Alto |
| supabase/functions/cancel-subscription/index.ts / action reactivate | Registrar sessão Stripe existente com /reativar; demais ações/ofertas/eventos intactos. Alto |
| src/pages/CheckoutV2.tsx | Contexto em cada criação real; distinguir quiz embutido. Médio |
| src/pages/Quiz.tsx, Oracoes.tsx; src/components/portal/DegustacaoPlansDialog.tsx | Origem nos dois meios, sem respostas do quiz ou mudança de tracking. Baixo/médio |
| src/pages/ReautorizarPix.tsx; src/components/portal/RetentionOfferDialog.tsx | Contexto só na criação, não polling; distinguir retorno/entrada direta. Médio |

Checkout.tsx, Pagamento.tsx e customer-portal intactos; não reativar rota antiga. Roteador pode escolher Inter/Asaas: não mudar esses geradores; declarar falta de cobertura quando usados. Links WhatsApp existentes trazem UTMs, não prova de flow fixo. Alterar link em mensagem fica fora, como extensão separada. Recovery-agent/index.ts e IA intactos.

Não acrescentar I/O aguardado antes do retorno, retry síncrono ou chamadas ao provedor. Validar execução pós-resposta gerenciada antes de implantar; se indisponível, parar essa parte, nunca substituir por await. Falha isolada só gera log sem contexto pessoal. Captura não é transacionalmente obrigatória: origem pode faltar, pagamento nunca depende dela. Simular coluna ausente/falha de escrita.

## 3. Painel e versão
Sobrecarga de admin_page_metrics com quatro argumentos, versão obrigatória; assinatura atual de três permanece v1 para o site publicado. V2: STABLE, SECURITY DEFINER, search_path fixo, admin/service_role, período limitado e grants sem EXECUTE público.

PIX mantém pix_copy → checkout; origem complementa caminhos sem evento. Dedup por checkout/referência, nunca somar provas. Cartão usa checkout completed/referência exata; aproximação embedded_mounted+return_view só antes de T. Depois, ausência de origem é não atribuída, não estimada.

T = data/hora BRT real da ativação. Separar adesão/retorno/troca. Denominadores de visitas intactos; vendas sem sessão observada não fabricam visitantes. Distinguir vendas de sessões que pagaram, evitando taxas acima de 100%.

Não alterar fotos v1. Nova `admin_page_metrics_daily_versions`, chave `(day,type,page,metrics_version)`, agregados v2 com RLS/grants admin equivalentes, sem IDs/UTMs. A chave atual não permite versões coexistirem para o mesmo dia/página.

Alterar `_shared/admin-page-metrics.ts` e `admin-engagement-metrics-snapshot/index.ts`: bloco v2 isolado, hoje/ontem, revisão diária após 03:05 UTC e rotação antiga, mesmo cron 93. Não escrever v2 em v1 nem exigir cobertura v2 antes de T.

Adaptar src/lib/admin-page-history.ts, admin-page-rates.ts e src/components/admin/dashboard/ConversionTab.tsx. Mês da transição tem partes v1/v2 identificadas; “origem gravada desde DD/MM”, com primeiro dia parcial. Variação/minilinha só entre definições/cobertura compatíveis. Nenhum mês antigo reescrito.

Bloco “Outros caminhos de compra”: linhas dos fluxos realmente presentes, operações criadas/pagos comprovados/não atribuídos; sem taxas de visita sem funil. /pagamento não ganha venda por abertura; retorno não é primeira compra. Demais abas intactas.

## 4. Guarda e passado
Verificado: data_retention_schema enumera colunas dinamicamente. Nova coluna não exige whitelist de schema. R3 apaga checkout inteiro; manifesto inclui a linha completa. Comparação to_jsonb pode invalidar prévia/manifesto anterior à migração: preservar/recomputar, nunca forçar manifesto antigo.

Classificar sale_origin para limpeza integral R2/R4 em `_shared/data-retention/policy.ts`. Operações exigem vínculos em engine.ts/store.ts e inclusão no allowed de data_retention_apply por migração: essa lista existe e bloquearia tabela não classificada. Não ativar antes disso. Filhos antes dos pais; testar ambiguidade/reconciliação de manifesto.

R3: 12 meses sem interação para comprovadamente nunca pagantes, não só created_at. Operações seguem o registro de negócio; agregados ficam indefinidamente. Atualizar docs/admin/politica-dados.md. Implantar só consumidores necessários da política; nenhuma exclusão manual/mudança do job 29255.

Recomendo nenhum backfill inicial. Opcional posterior: só vínculo único pix_copy → checkoutSessionId → anon_session_id → primeira lp/path comprovada. Marcar backfilled_exact; UTMs/flow não comprovados ficam null. Não alterar fotos v1 ou antecipar T.

## 5. Primeira mensalidade: somente viabilidade
Woovi: checkout → claim único → provider_reference → mandato → parcela de ciclo paga pelo subscription_id; separar entrada/ciclo. Claims dependem de accessToken e expiram em 24h; expiração não prova exclusão, mas exige conferir sobrevivência/guarda. Não são ponte universal.

Stripe: stripe_session_id → sessão na fonte local → assinatura → invoice subscription_cycle paga. first-month-conversion.ts separa semana/ciclo; excluir prorações. Sem assinatura na fonte local, não associar por contato nem consultar API neste escopo.

Amostra só após vencer/pagar o primeiro ciclo: semana pode gerar elegíveis D+7; outros contratos têm calendário próprio. Separar safras imaturas/ciclos. Vínculos atuais não demonstram amostra completa por página; primeiro medir cobertura. Não construir indicador.

## 6. Lotes, custo, reversão
Estimativas de esforço técnico, não orçamento em reais/créditos. Créditos de construção/custo Cloud não confirmáveis nesta auditoria. Zero chamada nova de IA/provedor; custo incremental de gravação/armazenamento/agregação a medir; sem jobs novos.

| Lote, com pausa | Esforço | Reversão |
|---|---|---|
| 1. Migração anulável, tabelas, validador, guarda/testes | 4–7 h | Desligar leitores/escritores; deixar estruturas, sem DROP |
| 2. Funções aceitam/capturam; implantação seletiva | 6–10 h | Versões anteriores/flag de código, nunca system_config; dados permanecem |
| 3. Frontend envia; somente prévia/simulações | 3–5 h | Reverter envio; funções toleram ausência |
| 4. RPC v2/foto/painel, v1 intacta | 5–8 h | Leitor v1, desligar apenas escritor v2 |
| Opcional: funil adicional / backfill exato | 2–4 h / 2–3 h | Desligar captura; manter agregados anteriores |

Ordem: migração → funções → frontend → extensão do histórico. Migrações/funções afetam Lovable Cloud compartilhada mesmo sem publicar; distinguir isso da prévia. Captura pública do frontend só começa com autorização futura de publicação. Cada lote termina em conferência antes do próximo.

Funil opcional nas telas /oracoes, degustação, /reativar com helper existente. WhatsApp sem navegador não tem anon_session_id: não fabricar sessão nem modificar mensagens. Não iniciar opcionais junto.

## 7. Aceite e limites
Simulações: null/inválido/PII, falha de escrita, prewarm/fallback, QR reutilizado/substituído, roteamento fixo, dedup, ausência de prova financeira, v1/v2, RLS anon/não-admin/admin, R3/manifesto; navegador 1280/393/320 claro/escuro. Chamadas financeiras idênticas com/sem origem: payload, preço, sequência, quantidade. Deno check nas funções/testes e regressão da fase 8.

Nenhum pagamento real, envio, IA ou chamada manual a provedor. Após ativação: só observar checkouts reais novos, total/% com origem por fluxo/meio e ausentes; operações sem checkout separadas.

Intactos: aura-agent, aura-tts, micro-agentes, prompts, templates, textos, system_config, recovery_agent_config, webhooks, woovi-dispute-defense, DisputasPixPanel e agendas. Não publicar. Nada construído; somente o plano foi escrito.
