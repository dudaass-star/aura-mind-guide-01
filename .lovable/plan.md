# Origem de cada venda

## Auditoria e decisões
Captura opcional, sem alterar cobrança, acesso, recuperação ou Meta CAPI. Lotes com pausa; não publicar.

Confirmado: checkout_sessions não tem origem; 288 fotos por página são v1. Cartão embedded/hospedado usa create-checkout.

Há diferenças em relação ao diagnóstico inicial:
- /pagamento é Pagamento.tsx → customer-portal: atualiza/quita cobrança, não cria checkout. /checkout redireciona; Checkout.tsx não é /pagamento.
- /reativar usa ReactivationContent: cartão → cancel-subscription; PIX → /reautorizar-pix → pix-reauth-router.
- Reauthorize/recovery_replace Woovi e troca Stripe não criam checkout. Linhas artificiais alterariam indicadores/recuperação.

Recomendo origem no checkout e registro separado para operações sem checkout. Atualizar cartão/reutilizar QR/trocar plano sem cobrança não vira venda.

## 1. Dados e validação
Adicionar `checkout_sessions.sale_origin jsonb NULL`: JSON fechado, opcional, lido com checkout e descartado inteiro na anonimização; não dez colunas. Não participa do preço.

| Campo | Regra no servidor |
|---|---|
| flow | Enum /v6/checkout, /v2/checkout, /quiz, /oracoes, app_degustacao, /pagamento, /reativar, /reautorizar-pix, whatsapp_recovery, troca_de_plano |
| lp | Enum v2/v3/v4/v5/v6/quiz/oracoes; null sem entrada comprovada |
| anon_session_id | Até 64 caracteres, formato do helper aura_funnel_sid; rejeitar s_unavailable, tokens/IDs de conta |
| utm_source/medium/campaign/content/term | Até 80 caracteres cada, rótulos aprovados em catálogo de código |
| src | Até 32; catálogo hero/pricing/sticky/header/final/demo e rótulos internos aprovados |
| ad_click | Booleano/null: presença de clique de anúncio, nunca seu ID. UTM sozinho não prova clique |
| técnicos | version=1, recorded_at do servidor, provenance=recorded/backfilled_exact |

Até 1,5 KB, profundidade fixa/chaves fechadas. Nunca URL/query/referrer, contato/CPF/IP/UA, IDs de anúncio ou respostas do quiz. UTMs só do catálogo confirmado; novos rótulos aguardam lista do dono, senão null. Não aceitar texto arbitrário como dado não pessoal.

Ausente/inválido → null e segue; subcampo inválido → null. Source existente permanece: degustacao controla retorno do cartão.

Flow é quem cria; lp é a primeira landing válida. Captura temporária com mesmo ID do funil; sem armazenamento, null. Origem do navegador é declarada, não prova financeira. Flow fixo do servidor prevalece.

### Caminhos sem checkout
Proponho `sale_origin_operations`: id/contexto/tipo/gateway/referência existente de sessão-mandato-fatura/vínculo ao registro/data. Sem contatos/valores. Única por operação/referência, índices vínculos/data. Preserva várias trocas sem contaminar checkout.

Escrita service_role; SELECT authenticated/RLS `(select public.has_role((select auth.uid()), 'admin'))`; revogar anon/PUBLIC. Registrar após sucesso. Paga só com prova exata local/cópia existente; senão “pagamento não comprovado”. Sem chamadas extras ao provedor.

/pagamento reservado, sem atribuir quitação por abertura. QR reutilizado conserva origem original.

## 2. Arquivos, funções e riscos
Helpers novos: `_shared/sale-origin.ts` e `src/lib/sale-origin.ts`. checkout-funnel.ts expõe ID; landing-analytics.ts captura entrada/UTMs. Risco baixo. Na tabela, funções sob supabase/functions; telas sob src/pages.

| Arquivo/ponto | Mudança aditiva; risco |
|---|---|
| create-checkout/index.ts | Contexto no registro existente; embedded/hospedado/prewarm, mantendo warmup/fallback/dedup. Médio |
| criar-pix-recorrente-woovi/index.ts | Checkout normal recebe origem; reauth/recovery_replace registram operação pelo mandato retornado. Nunca atribuição na persistência crítica que cancela mandato se falhar. Alto |
| recovery-agent/pix-buttons.ts / handlePixButton | Só argumento fixo whatsapp_recovery ao gerar novo QR; nenhum texto/prompt/decisão. Médio |
| pix-reauth-router/index.ts | Fixo /reautorizar-pix; /reativar quando há encadeamento validado da oferta. Não mudar provedor. Médio |
| change-subscription-plan/index.ts | Fixo troca_de_plano; encaminhar no Woovi, registrar operação/fatura já retornada no Stripe. Sem mudar proration/contrato. Alto |
| cancel-subscription/index.ts / action reactivate | Registrar sessão Stripe existente com /reativar; demais ações/ofertas/eventos intactos. Alto |
| CheckoutV2.tsx | Contexto em cada criação real; distinguir quiz embutido. Médio |
| Quiz.tsx, Oracoes.tsx; src/components/portal/DegustacaoPlansDialog.tsx | Origem nos dois meios, sem respostas do quiz ou mudança de tracking. Baixo/médio |
| ReautorizarPix.tsx; src/components/portal/RetentionOfferDialog.tsx | Contexto só na criação, não polling; distinguir retorno/entrada direta. Médio |

Checkout.tsx/Pagamento.tsx/customer-portal intactos. Inter/Asaas do roteador ficam sem cobertura, não mudar geradores. UTMs do link WhatsApp não provam flow fixo; alterar links em mensagens fica fora, como extensão. Recovery-agent/index.ts intacto.

Sem I/O extra aguardado/retry síncrono. Validar execução pós-resposta gerenciada; se indisponível, parar, nunca usar await. Falha só log sem dados pessoais. Origem pode faltar; pagamento não depende dela. Simular coluna ausente/falha.

## 3. Painel e versão
Sobrecarga de admin_page_metrics com quatro argumentos, versão obrigatória; assinatura atual de três permanece v1 para o site publicado. V2: STABLE, SECURITY DEFINER, search_path fixo, admin/service_role, período limitado e grants sem EXECUTE público.

PIX mantém pix_copy → checkout, complementado pela origem; dedup por referência. Cartão usa completed/vínculo exato; aproximação embedded_mounted+return_view só antes de T. Depois, sem origem = não atribuída.

T = ativação real BRT. Separar adesão/retorno/troca; manter visitas, não criar visitantes para vendas sem sessão. Distinguir vendas de sessões pagantes.

Preservar v1. Nova `admin_page_metrics_daily_versions`, chave `(day,type,page,metrics_version)`, agregados/RLS/grants admin, sem IDs/UTMs. A chave atual não comporta versões coexistentes.

Alterar `_shared/admin-page-metrics.ts` e `admin-engagement-metrics-snapshot/index.ts`: bloco v2 isolado, hoje/ontem, revisão diária após 03:05 UTC e rotação antiga, mesmo cron 93. Não escrever v2 em v1 nem exigir cobertura v2 antes de T.

Adaptar src/lib/admin-page-history.ts, admin-page-rates.ts e src/components/admin/dashboard/ConversionTab.tsx. Mês da transição tem partes v1/v2 identificadas; “origem gravada desde DD/MM”, com primeiro dia parcial. Variação/minilinha só entre definições/cobertura compatíveis. Nenhum mês antigo reescrito.

“Outros caminhos de compra”: fluxos reais, criadas/pagas/não atribuídas; sem taxa de visita sem funil. Portal não é venda; retorno não é primeira compra. Demais abas intactas.

## 4. Guarda e passado
data_retention_schema é dinâmico; coluna nova não requer whitelist. R3 apaga checkout inteiro. Manifesto/to_jsonb incluem linha completa: migração pode invalidar prévia antiga; preservar/recomputar, não forçar.

Classificar sale_origin para limpeza integral R2/R4 em `_shared/data-retention/policy.ts`. Operações exigem vínculos em engine.ts/store.ts e inclusão no allowed de data_retention_apply por migração: essa lista existe e bloquearia tabela não classificada. Não ativar antes disso. Filhos antes dos pais; testar ambiguidade/reconciliação de manifesto.

R3: 12 meses sem interação para comprovadamente nunca pagantes, não só created_at. Operações seguem o registro de negócio; agregados ficam indefinidamente. Atualizar docs/admin/politica-dados.md. Implantar só consumidores necessários da política; nenhuma exclusão manual/mudança do job 29255.

Sem backfill inicial. Opcional: vínculo único pix_copy → checkoutSessionId → anon_session_id → primeira lp/path. backfilled_exact; UTMs/flow sem prova null. Não alterar v1/T.

## 5. Primeira mensalidade: somente viabilidade
Woovi: checkout → claim único → provider_reference → mandato → parcela de ciclo paga pelo subscription_id; separar entrada/ciclo. Claims dependem de accessToken e expiram em 24h; expiração não prova exclusão, mas exige conferir sobrevivência/guarda. Não são ponte universal.

Stripe: stripe_session_id → sessão local → assinatura → invoice subscription_cycle paga; helper first-month-conversion.ts separa semana/ciclo. Excluir prorações; sem vínculo, não usar contato/API.

Amostra após vencimento/pagamento do ciclo: semana pode gerar D+7; demais contratos têm calendário próprio. Separar safras imaturas. Cobertura atual não demonstrada; medir antes, não construir.

## 6. Lotes, custo, reversão
Estimativas de esforço, não reais/créditos. Custos Cloud/créditos não confirmados. Incremento: gravação/armazenamento/agregação, a medir; zero IA/provedor/jobs novos.

| Lote, com pausa | Esforço | Reversão |
|---|---|---|
| 1. Migração anulável, tabelas, validador, guarda/testes | 4–7 h | Desligar leitores/escritores; deixar estruturas, sem DROP |
| 2. Funções aceitam/capturam; implantação seletiva | 6–10 h | Versões anteriores/flag de código, nunca system_config; dados permanecem |
| 3. Frontend envia; somente prévia/simulações | 3–5 h | Reverter envio; funções toleram ausência |
| 4. RPC v2/foto/painel, v1 intacta | 5–8 h | Leitor v1, desligar apenas escritor v2 |
| Opcional: funil adicional / backfill exato | 2–4 h / 2–3 h | Desligar captura; manter agregados anteriores |

Ordem: migração → funções → frontend → histórico. Migrações/funções afetam Lovable Cloud compartilhada sem publicar. Frontend público só com autorização futura; pausa entre lotes.

Funil opcional nas telas /oracoes, degustação, /reativar com helper existente. WhatsApp sem navegador não tem anon_session_id: não fabricar sessão nem modificar mensagens. Não iniciar opcionais junto.

## 7. Aceite e limites
Simulações: null/inválido/PII, falha de escrita, prewarm/fallback, QR reutilizado/substituído, roteamento fixo, dedup, ausência de prova financeira, v1/v2, RLS anon/não-admin/admin, R3/manifesto; navegador 1280/393/320 claro/escuro. Chamadas financeiras idênticas com/sem origem: payload, preço, sequência, quantidade. Deno check nas funções/testes e regressão da fase 8.

Sem pagamento real/envio/IA/provedor nos testes. Após ativação, só observar novos checkouts: total/% com origem por fluxo/meio e ausentes; operações separadas.

Intactos: aura-agent, aura-tts, micro-agentes, prompts, templates, textos, system_config, recovery_agent_config, webhooks, woovi-dispute-defense, DisputasPixPanel e agendas. Não publicar. Nada construído; somente o plano foi escrito.
