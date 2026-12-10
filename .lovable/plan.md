# Origem de cada venda

## Objetivo e decisões
Gravar atribuição opcional, sem alterar cobrança, preço, acesso, recuperação ou Meta CAPI. Construção em lotes com pausa. Não publicar o site.

A auditoria confirmou: `checkout_sessions` tem 26 colunas e nenhuma origem; há 2.203 checkouts, 1.193 com sessão Stripe, 614 vínculos Woovi e 150 Stripe em `checkout_access_claims`. As 288 fotos por página são v1. Cartão embutido e hospedado usam `create-checkout`; não existe um gerador separado de embedded.

Há diferenças em relação ao diagnóstico inicial:
- `/pagamento` usa `Pagamento.tsx` → `customer-portal`: atualiza/quita cobrança existente. `Checkout.tsx` não é essa rota; `/checkout` redireciona. Não contar abrir o portal como venda.
- `/reativar` usa `ReactivationContent`; cartão chama `cancel-subscription`, PIX navega para `/reautorizar-pix` → `pix-reauth-router`.
- Woovi não cria checkout em `reauthorize`/`recovery_replace`; troca de plano Stripe altera a assinatura e pode cobrar proporcional, sem criar checkout. Inserir linhas artificiais contaminaria os números e a recuperação existentes.

Recomendação: origem nos checkouts existentes e registro separado, mínimo, para operações que não têm checkout. Não prometer cobertura universal só acrescentando uma coluna. Abrir portal, reutilizar QR e atualizar plano sem cobrança não viram vendas.

## 1. Dados e validação
Adicionar `checkout_sessions.sale_origin jsonb NULL`. Recomendo JSON validado, não dez colunas: o contexto é opcional, é lido junto do checkout e deve ser descartado inteiro na anonimização. Chaves fechadas, nenhuma query livre. Campos técnicos de versão/data/proveniência também ficam no objeto.

| Campo | Regra no servidor |
|---|---|
| `flow` | Enum: `/v6/checkout`, `/v2/checkout`, `/quiz`, `/oracoes`, `app_degustacao`, `/pagamento`, `/reativar`, `/reautorizar-pix`, `whatsapp_recovery`, `troca_de_plano` |
| `lp` | Enum: v2, v3, v4, v5, v6, quiz, oracoes; nulo sem entrada comprovada |
| `anon_session_id` | Até 64 caracteres; formato do helper `aura_funnel_sid`; rejeitar `s_unavailable`, tokens e identificadores de conta |
| cinco `utm_*` | Até 80 caracteres cada; somente rótulos de campanha aprovados em catálogo de código, sem texto livre |
| `src` | Até 32; catálogo de posições existentes, como hero/pricing/sticky/header/final/demo, e rótulos internos aprovados |
| `ad_click` | Booleano ou nulo; presença local de clique de anúncio, nunca o identificador. UTM sozinho não prova clique |
| técnicos | `version=1`, `recorded_at` gerado no servidor e `provenance=recorded/backfilled_exact` |

Objeto até 1,5 KB, profundidade fixa, sem chaves extras. Não aceitar URL, query, referrer, email, telefone, CPF, IP, UA, fbclid/gclid/fbc/fbp ou respostas do quiz. O catálogo de UTMs começa só com os rótulos confirmados no código; campanhas adicionais aguardam a lista real do dono, senão ficam nulas. Isso evita classificar texto arbitrário como “sem dado pessoal”.

Campo ausente/inválido → null; subcampo inválido → null; objeto estruturalmente inválido → null. Sem erro ao comprador. Não reutilizar `source`, `landingVariant` ou `ctaSource` para decisões financeiras: `source=degustacao` já controla o retorno do cartão.

O fluxo é quem cria a operação, não a primeira página visitada. Guardar a primeira landing válida da sessão, separada do fluxo; não substituir por uma landing posterior. Reutilizar o mesmo ID do funil, sem gerar um segundo. Sem acesso ao armazenamento, IDs ficam nulos; nunca compartilhar o ID de fallback. Origem declarada pelo navegador é atribuição, não prova de pagamento nem de identidade.

### Operações sem checkout
Proponho `sale_origin_operations`, pois são operações diferentes e uma assinatura pode ter várias trocas: id técnico, contexto validado, tipo da operação, gateway, referência exata existente da sessão/mandato/fatura, referência ao registro de negócio quando disponível e data. Sem copiar contatos ou valores. Unicidade por operação/referência, não apenas pela assinatura.

Escrita só service_role; SELECT authenticated com RLS admin via `(select public.has_role((select auth.uid()), 'admin'))`; revogar anon/PUBLIC. Índices em referências e data. Não abrir acesso aos clientes.

Só registrar operação realmente criada, após sucesso da chamada já existente. Venda paga exige ligação exata a pagamento local/à cópia já existente do provedor; status de mandato, retorno de tela e sucesso de troca não bastam. Sem prova, mostrar “operação criada; pagamento não comprovado”. Não fazer novas chamadas à Stripe/Woovi. `/pagamento` fica reservado no enum, mas sem atribuir uma quitação apenas porque a pessoa abriu o portal.

## 2. Arquivos e funções: mudanças aditivas
Novo `_shared/sale-origin.ts`: sanitização e gravação isolada; `src/lib/sale-origin.ts`: captura seletiva; exportar leitura do ID em `src/lib/checkout-funnel.ts` e capturar entrada em `src/lib/landing-analytics.ts`. Risco baixo, com testes de privacidade e ID único.

| Arquivo / ponto | Mudança e risco |
|---|---|
| `supabase/functions/create-checkout/index.ts` | Aceitar contexto separado nos modos embutido, hospedado e prewarm; anexar ao registro existente, preservando warmup, fallback e dedup. Risco médio: há múltiplas sessões para a mesma tentativa |
| `supabase/functions/criar-pix-recorrente-woovi/index.ts` | Checkout normal recebe contexto; reauth/recovery_replace registram operação separada pelo mandato retornado. Nunca incluir a nova gravação na persistência crítica que cancela o mandato em caso de falha. Risco alto, por compensação/idempotência |
| `supabase/functions/recovery-agent/pix-buttons.ts`, `handlePixButton` | Só argumento fixo `whatsapp_recovery` ao gerar outro QR; nenhum texto, prompt ou decisão muda. QR reaproveitado conserva origem original. Risco médio |
| `supabase/functions/pix-reauth-router/index.ts` | Origem fixa `/reautorizar-pix` no encaminhamento; vindo de retorno validado, preservar `/reativar`. A escolha de provedor permanece intacta. Risco médio |
| `supabase/functions/change-subscription-plan/index.ts` | Origem fixa `troca_de_plano`; Woovi encaminha, Stripe registra referência da operação/fatura já retornada. Não mexer em proration, itens ou contrato. Risco alto |
| `supabase/functions/cancel-subscription/index.ts`, apenas action reactivate | Registrar sessão Stripe existente com origem fixa `/reativar`; não alterar cancelamento, ofertas ou eventos atuais. Risco alto por arquivo compartilhado |
| `src/pages/CheckoutV2.tsx` | Enviar contexto em cada criação real; identificar quiz quando embutido nele. Risco médio: prewarm/fallback |
| `src/pages/Quiz.tsx`, `Oracoes.tsx`; `src/components/portal/DegustacaoPlansDialog.tsx` | Enviar fluxo correto nos dois métodos, sem respostas do quiz nem alterar tracking. Risco baixo/médio |
| `src/pages/ReautorizarPix.tsx`; `src/components/portal/RetentionOfferDialog.tsx` | Encaminhar contexto restrito na criação/retorno, não no polling. Distinguir entrada direta de retorno. Risco médio |
| `src/pages/Checkout.tsx` | Código sem a rota alegada; não reativar nem mudar nesta entrega. `Pagamento.tsx`/`customer-portal` permanecem intactos |

O roteador também pode encaminhar Inter/Asaas: nesta entrega, não implantar esses geradores; mostrar cobertura indisponível nesses casos, sem mudar o provedor. Links WhatsApp existentes já trazem UTMs; não inferir origem fixa confiável apenas deles. Alterar link dentro de mensagem para ampliar cobertura fica listado à parte e não será feito.

Persistência nova fora do caminho crítico, com execução pós-resposta gerenciada, sem await adicional antes do retorno, retry síncrono ou nova chamada ao provedor. Erro gera log técnico sem contexto pessoal. Compatibilidade com coluna ausente e falha de escrita deve ser simulada. Como não haverá gravação transacional obrigatória, alguma origem pode faltar; cobertura será observada, nunca “corrigida” bloqueando o pagamento.

## 3. Painel e versão do histórico
`admin_page_metrics` terá sobrecarga de quatro argumentos, com versão obrigatória; a assinatura atual de três argumentos continua v1 e intocada para o site publicado. A versão 2 usa origem gravada e pagamentos comprovados. Mesmas proteções: STABLE, SECURITY DEFINER, search_path fixo, admin/service_role e limites de período.

- PIX mantém a ligação atual por pix_copy; origem nova complementa os caminhos sem evento. Deduplicar pelo checkout/referência, nunca somar as duas provas.
- Cartão usa checkout completed e referência exata. Aproximação embedded_mounted + return_view só para operações anteriores ao marco T; após T, ausência de origem aparece como não atribuída, sem estimativa.
- T será a data/hora BRT real da ativação, não 10/12 presumido. Separar também trocas, retornos e novas adesões. Primeiro contexto não é substituído por reutilização de QR.
- Nas tabelas de landing/checkout, preservar denominadores de visitas e a identidade do funil. Vendas sem sessão observada não criam visitantes nem entram em taxa de visitas; exibir contagem separada. Mais de uma operação por visitante: distinguir vendas de sessões que pagaram, sem taxas acima de 100%.

Não alterar as 288 linhas v1. Nova tabela `admin_page_metrics_daily_versions`, chave `(day,type,page,metrics_version)`, guarda v2 com mesmas proteções e agregados, sem IDs/UTMs. O job existente chama a consulta v2 em bloco isolado; mantém hoje/ontem, revisão diária após 03:05 UTC e rotação, sem mudar cron 93. Nunca atualiza v1 com definição v2.

A v2 só começa em T; mês da transição tem duas partes identificadas, não uma série misturada. Mostrar “origem gravada desde DD/MM” e cobertura/definição, com o dia de transição parcial. Meses anteriores continuam v1. Variação e minilinha só entre versões e cobertura compatíveis. Adaptar `src/lib/admin-page-history.ts`, helper de taxas e aba Conversão localizada em `src/components/admin/dashboard/`, preservando números das demais abas.

Novo bloco “Outros caminhos de compra”: linhas agrupadas pelos fluxos realmente presentes, operações criadas, pagamentos comprovados e não atribuídos; sem linhas/dados fictícios. Sem taxa de visita até existir instrumentação compatível. Troca de plano não vira aquisição; reativação não vira primeira compra.

## 4. Guarda e passado
`data_retention_schema()` enumera colunas dinamicamente; não há whitelist que rejeite coluna nova. R3 apaga checkout inteiro, e manifesto guarda a linha completa antes da mutação. A comparação transacional usa `to_jsonb`: colunas adicionadas podem invalidar uma prévia/manifesto anterior; preservar e recomputar, nunca executar manifesto antigo à força.

Classificar `sale_origin` para limpeza integral em R2/R4 em `_shared/data-retention/policy.ts`; R3 segue os 12 meses sem interação para nunca pagantes comprovados, não simplesmente created_at. A nova tabela de operações exige vínculo no motor/store para seguir o registro de negócio e apagar filhos antes dos pais. Sem isso não entra em produção. Testar referências ambíguas preservadas e recuperação do manifesto. Reimplantar só consumidores da política necessários; nenhuma exclusão manual, nem mudança do job 29255. Agregados ficam com guarda indefinida em `docs/admin/politica-dados.md`.

Recomendo nenhum preenchimento passado no primeiro lançamento. Depois, lote opcional só para vínculo único pix_copy → checkoutSessionId → anon_session_id → primeira lp/path comprovada. Marcar `backfilled_exact`, não inventar UTMs/fluxo/horário de captura. Ambíguos ficam nulos. Não alterar fotos v1 nem estender o marco T com esses dados.

## 5. Primeira mensalidade por página: somente viabilidade
Woovi: checkout → claim único → provider_reference do mandato → woovi_subscriptions → parcela de ciclo paga pelo subscription_id, distinguindo entrada e ciclo. Claims dependem de accessToken e têm expires_at de 24h; não são cobertura universal. Confirmar sobrevivência real antes de usá-los como ponte histórica.

Stripe: stripe_session_id → sessão na cópia local disponível → assinatura → invoice de subscription_cycle paga. O helper `first-month-conversion.ts` já separa semana e ciclo; excluir prorações. Sem assinatura na fonte local, não associar por email/telefone nem buscar a API neste escopo. Troca de plano não vira primeira mensalidade.

Amostra futura só quando a primeira parcela vencer e pagar: semana paga pode produzir elegíveis em D+7; mensal sem semana depende do contrato, não presumir D+7. Separar safras ainda imaturas e meios/ciclos. Os vínculos atuais não demonstram amostra completa por página; será necessário medir cobertura antes de propor o indicador. Não construir agora.

## 6. Lotes, custo e reversão
Estimativas de esforço técnico, não orçamento em dinheiro/créditos. Créditos de construção e custo Cloud não são confirmáveis por esta auditoria. Zero chamada nova de IA/provedor; custo incremental é armazenamento/gravação e consulta agregada.

1. **Dados, validador e guarda: 4–7 h.** Migração anulável e tabelas isoladas; compatibilidade/retencão. Pausa. Desfazer desativando leitores/escritores; deixar estruturas vazias, sem DROP.
2. **Funções aceitam e registram: 6–10 h.** Implantação seletiva, frontend antigo continua válido. Pausa. Reversão: versão anterior das funções ou flag de código de captura, sem system_config; dados permanecem.
3. **Frontend envia: 3–5 h.** Só prévia, cartões/PIX simulados. Pausa. Reverter envio de contexto; funções toleram ausência. A captura pública só começa quando o dono autorizar publicação em outra etapa.
4. **Consulta v2, foto e comparativo: 5–8 h.** Backend aditivo pode rodar sem mudar o site; v1 intocada. Pausa final. Reverter leitor para v1 e desligar só escritor v2. Sem publicar.
5. **Opcional: funil adicional 2–4 h; backfill exato 2–3 h.** Nunca iniciar junto. Funil barato nas telas /oracoes, degustação e /reativar, usando helper existente. WhatsApp sem navegador não tem sessão anônima: não fabricar uma nem alterar mensagens; instrumentação adicional fica fora se exigir link novo.

## 7. Aceite e limites
Testes simulados: validação/PII, origem ausente e inválida, falha de escrita, prewarm/fallback, QR reutilizado/substituído, roteamento fixo, dedup PIX/cartão, pagamento não comprovado, transição de versão, RLS anon/não-admin/admin, R3/manifesta e gráficos 1280/393/320 claro/escuro. As chamadas de cobrança devem ser idênticas com/sem origem em payload, preço, sequência e quantidade. Deno check nas funções/testes alterados e regressão da fase 8.

Nenhum pagamento real, envio, IA ou chamada manual ao provedor. Depois da ativação, somente observar novos registros: totais e percentual com origem por fluxo/meio, ausentes e motivos técnicos, sem disparar compras de teste. Observar também operações sem checkout, separadas.

Não tocar aura-agent, aura-tts, micro-agentes, prompts, templates, textos, system_config, recovery_agent_config, webhooks, woovi-dispute-defense ou DisputasPixPanel. Nenhum cron novo ou agendamento alterado. A aprovação autoriza apenas o próximo lote; parar para conferência entre todos. Nada foi construído neste planejamento.
