# Origem das vendas novas

## Escopo escolhido
Gravar origem opcional apenas nas vendas novas criadas por create-checkout e criar-pix-recorrente-woovi, no checkout normal. Cobrança, preço, plano, acesso, recuperação e Meta CAPI permanecem iguais. Não publicar; construir por lotes com pausa.

Entra: checkout_sessions.sale_origin, validador/guarda, CheckoutV2/Quiz/Oracoes/DegustacaoPlansDialog, helpers e comparativo/foto v2. Não haverá sale_origin_operations nem checkout artificial.

Extensões futuras, fora de qualquer construção/implantação agora: recovery-agent/pix-buttons, pix-reauth-router, change-subscription-plan, cancel-subscription, ReautorizarPix.tsx, RetentionOfferDialog.tsx, modos reauthorize/recovery_replace e registro de operações sem checkout. Links dentro de mensagens também ficam fora.

Escolha: **retirar os fluxos reservados**, não mantê-los como valores aceitos. O validador não aceita tokens internos de WhatsApp/reativação/troca. Caminhos são aceitos por formato, mas o helper não é chamado nos fluxos excluídos. /pagamento permanece intacto: a rota atual abre customer-portal, não cria checkout.

## 1. Dados e formatos
Adicionar somente `checkout_sessions.sale_origin jsonb NULL`. Recomendo JSON validado, não dez colunas: contexto opcional lido junto do checkout e apagado integralmente na anonimização. Não participa do preço. Sem default obrigatório, constraint de conteúdo ou trigger que possa derrubar o insert do checkout.

Chaves fechadas, profundidade fixa, teto de 1,5 KB:
- flow, lp, anon_session_id;
- utm_source, utm_medium, utm_campaign, utm_content, utm_term, src;
- ad_click booleano/null;
- metadados técnicos: version=1, recorded_at do servidor e provenance=recorded/backfilled_exact.

Objeto ausente/estruturalmente inválido → null; cada subcampo inválido → null e os demais seguem. Sem erro ao comprador. Nunca guardar URL completa, query livre, referrer, contato, CPF, IP, UA, respostas do quiz ou identificador de clique. IDs de campanha numéricos são permitidos e não se confundem com o ID do clique. Nenhum campo de cadastro alimenta atribuição.

### lp e flow: sem catálogo de páginas
- lp: `^[a-z0-9][a-z0-9_-]{0,15}$` (até 16 caracteres). Aceita v7/v8/quiz/oracoes, sem alterar lista. Os dados conferidos dos últimos 60 dias têm v2/v3/v4/v5/v6/quiz.
- flow de página: `^/[a-z0-9][a-z0-9/_-]{0,47}$` (até 49 caracteres incluindo /). Aceita /v7/checkout. Nunca ?, =, &, @, . ou %.
- Flow interno: somente token fixo definido pelo servidor; neste escopo, app_degustacao. Não aceitar qualquer token enviado pelo navegador. O source=degustacao atual permanece separado, pois controla o retorno do cartão.
- Flow é o lugar que cria a venda; lp é a primeira landing válida da sessão. Quiz embutido usa /quiz; contratação direta de orações usa /oracoes; degustação usa app_degustacao. Novas páginas que reutilizem os helpers aparecem sem catálogo.

### UTMs e src: formato seguro, sem catálogo
Normalização única: decodificar uma vez, aparar e contar caracteres, sem truncar. Evitar dupla decodificação após URLSearchParams; entrada malformada vira null. Aplicar a mesma regra no servidor e nos testes.

UTMs até 80 caracteres; src até 32. Aceitar letras Unicode, inclusive acentos, números, espaço e `._-|+:/()`. Rejeitar @, ://, www., =, &, ?, e qualquer % restante depois da decodificação. www. é bloqueado sem distinção de maiúsculas.

Rejeitar telefone/CPF: detectar sequências numéricas máximas de 9 a 14 dígitos, ignorando espaço, ponto, hífen e parênteses. Não usar uma busca que encontre 14 dígitos dentro de um ID maior. IDs numéricos puros de 15 ou mais dígitos são aceitos, respeitando o teto do campo. Foram confirmadas 146 visitas nos últimos 60 dias com IDs de 18 dígitos em utm_campaign/content/term.

Src usa o mesmo formato, não catálogo; hero/sticky/header/pricing/final/demo continuam válidos. Campanhas novas não dependem de cadastro. Formato seguro bloqueia os casos pessoais solicitados, não comprova semanticamente que qualquer nome de campanha é não pessoal; o helper nunca captura texto livre de formulário.

ad_click registra somente presença do parâmetro de clique, sem copiar seu valor; UTM sozinho não prova clique. A origem do navegador é declarada, não prova financeira.

## 2. Captura e gravação sem interferência
Capturar entrada/UTMs seletivamente na sessão, preservando a primeira lp válida e o ID existente de checkout-funnel. Sem armazenamento, campos ficam null; não usar s_unavailable como sessão compartilhada. Os dados persistentes ficam na coluna do checkout, não só no aparelho.

**Gravação obrigatoriamente separada:** `UPDATE ... WHERE id = ? AND sale_origin IS NULL`. Atualizar apenas sale_origin, com o id exato obtido do registro existente; não localizar por telefone, email ou “último checkout”. Fora do insert e da persistência crítica Woovi. Null/inválido não ocupa a primeira origem; a primeira origem válida ganha atomicamente, independentemente da ordem de conclusão das tarefas.

Prewarm: usar o id da linha realmente criada; se a lógica atual recriar a tentativa, cada linha mantém seu próprio contexto. Fallback: não criar linha nem alterar dedup atual; atualizar apenas quando houver vínculo exato com a linha original. Sem esse vínculo, preservar null e registrar falta de cobertura, sem associação heurística. Webhook permanece intacto; testar que completed não impede a atualização e não sobrescreve origem já gravada.

Nenhum await extra de gravação antes da resposta, retry síncrono ou nova chamada ao provedor. Validar execução pós-resposta gerenciada antes de implantar; se não houver suporte, parar essa parte, não substituí-la por await. Falha gera só log técnico sem conteúdo pessoal. Captura é best-effort: origem pode faltar, compra não depende dela.

## 3. Arquivos que mudam e risco
| Arquivo | Mudança / risco |
|---|---|
| supabase/functions/_shared/sale-origin.ts (novo) | Validação e atualização isolada por id/null; baixo |
| src/lib/sale-origin.ts (novo) | Captura seletiva; baixo |
| src/lib/checkout-funnel.ts | Expor leitura do mesmo anon_session_id; baixo |
| src/lib/landing-analytics.ts | Preservar primeira entrada/UTMs permitidos; baixo |
| supabase/functions/create-checkout/index.ts | Receber campo opcional nos checkouts normais, prewarm/embedded/hospedado/fallback; sem tocar parâmetros Stripe ou source atual; médio |
| supabase/functions/criar-pix-recorrente-woovi/index.ts | Somente checkout normal, após obter id; nada em reauthorize/recovery_replace/compensação/valores; alto |
| src/pages/CheckoutV2.tsx | Contexto em cada criação real, não warmup/polling; médio |
| src/pages/Quiz.tsx, Oracoes.tsx | Contexto correto nos métodos existentes, sem respostas do quiz; baixo/médio |
| src/components/portal/DegustacaoPlansDialog.tsx | Contexto da degustação nos dois meios; médio |
| supabase/functions/_shared/data-retention/policy.ts | Classificação para R2/R4; baixo |
| docs/admin/politica-dados.md | Prazo/anonimização/fotos; baixo |

Outros geradores/meios não são modificados. Se um caminho escolher gerador fora dos dois aprovados, a cobertura fica indisponível, sem trocar o provedor. Nada em tracking existente, webhooks, pagamentos de retorno ou troca.

## 4. Painel v2 e fotos
admin_page_metrics ganha sobrecarga de quatro argumentos, versão obrigatória; assinatura atual de três permanece v1 para o site publicado. V2 STABLE/SECURITY DEFINER/search_path fixo, admin/service_role, período limitado e sem EXECUTE público.

V2 usa origem gravada quando existe. PIX conserva pix_copy → checkout como prova atual e é deduplicado com origem pelo checkout/referência, nunca somando provas. Cartão usa checkout completed e vínculo exato; aproximação embedded_mounted+return_view só antes de T. Após T, sem origem = não atribuída, não estimada.

T é data/hora BRT real de ativação da captura pública, não data presumida de implantação do servidor. Não fabricar visitantes para vendas sem sessão observada; manter denominadores atuais e distinguir vendas de sessões pagantes. Vendas por lp/flow sem evento recebem contagem separada, não taxa de visitas artificial.

Preservar todas as fotos v1. Nova `admin_page_metrics_daily_versions`, chave `(day,type,page,metrics_version)`, agregados v2 sem IDs/UTMs. SELECT authenticated com RLS `(select public.has_role((select auth.uid()), 'admin'))`; escrita service_role, anon/PUBLIC revogados; índices de versão/dia. A chave atual não comporta versões coexistentes.

Alterar somente `_shared/admin-page-metrics.ts` e admin-engagement-metrics-snapshot/index.ts para bloco v2 isolado: hoje/ontem, revisão diária após 03:05 UTC e rotação antiga, cron 93 intacto. Não exigir v2 antes de T, não escrever definição nova em v1. Falha apenas loga, sem afetar lote atual de métricas.

Adaptar src/lib/admin-page-history.ts, admin-page-rates.ts e src/components/admin/dashboard/ConversionTab.tsx. Mês de transição tem partes v1/v2 identificadas, primeiro dia parcial e “origem gravada desde DD/MM”. Variação/minilinha só entre versões/cobertura compatíveis; nenhum mês antigo reescrito.

“Outros caminhos de compra”: somente fluxos de venda nova realmente presentes e vendas novas não atribuídas; sem linhas fictícias ou taxa sem base. Aviso curto: **“Reativação, reautorização e troca de plano ainda não entram neste comparativo.”** Não incluir esses caminhos na linha não atribuída. Demais abas intactas.

## 5. Guarda e passado
data_retention_schema enumera colunas dinamicamente: sale_origin não exige ajuste de schema/allowed. R3 apaga checkout inteiro; R2/R4 devem apagar o JSON integralmente pela classificação em policy.ts. Não há tabela de operações nem mudança em engine.ts/store.ts/data_retention_apply.

Manifesto/to_jsonb incluem linha completa: migração pode invalidar prévia antiga; preservar/recomputar, nunca forçar manifesto anterior. Testar apenas com dados simulados. R3 mantém 12 meses sem interação para comprovadamente nunca pagantes; foto guarda agregados indefinidamente. Atualizar politica-dados.md. Sem exclusão manual/mudança do job 29255; eventual implantação dos consumidores necessários da policy fica no lote 1, não junto das funções de pagamento.

Recomendação mantida: nenhum backfill inicial. Extensão opcional posterior só com vínculo único pix_copy → checkoutSessionId → anon_session_id → primeira lp/path, marcado backfilled_exact. Nada estimado; UTMs/flow sem prova null; não alterar fotos v1/T.

## 6. Primeira mensalidade: apenas viabilidade
Woovi: checkout → claim único → provider_reference → mandato → parcela de ciclo paga pelo subscription_id; separar entrada/ciclo. Claims dependem de accessToken/expiram em 24h: medir sobrevivência/cobertura, não associar por contato.

Stripe: stripe_session_id → sessão → assinatura → invoice subscription_cycle paga, sem prorações. Cópia atual tem invoices/subscriptions, não sessões de checkout: ponte exata ainda não demonstrada. Não adicionar consulta ao provedor neste escopo.

Amostra após vencimento/pagamento do primeiro ciclo: semana pode gerar D+7; outros contratos têm calendário próprio. Separar imaturos; medir cobertura antes de propor indicador. Não construir.

## 7. Lotes, custo e reversão
| Lote, sempre com pausa | Esforço estimado | Reversão |
|---|---|---|
| 1. Migração anulável/foto v2, helpers de validação, guarda/documentação | 3–5 h | Desligar escritores/leitores; deixar estruturas, sem DROP |
| 2. Somente duas funções de pagamento | 3–6 h | Versões anteriores/flag de código; dados permanecem |
| 3. Quatro telas enviam contexto; somente prévia | 2–4 h | Reverter envio; funções toleram ausência |
| 4. RPC/foto v2/comparativo/histórico | 4–7 h | Voltar leitor v1 e desligar apenas escritor v2 |
| Opcional separado: funil/backfill exato | 2–4 h / 2–3 h | Desligar captura; preservar fotos anteriores |

Esforço não é custo real em reais/créditos. Custo real futuro não pode ser antecipado: no fim de cada lote registrar créditos efetivamente reportados pela plataforma, quando disponíveis, e tempos medidos; se indisponível, dizer não aferido. Custo incremental de execução: até um update extra por checkout normal e consulta/foto v2; sem novo job/IA/provedor. Medir duração/payload/volume no lote, não prometer custo zero.

**Lote 2 altera pagamentos em produção ao implantar, mesmo sem publicar.** Antes de encerrá-lo: deno check nas duas funções e nos testes; testes com mocks provando chamadas Stripe/Woovi idênticas com/sem origem em payload, preço, ordem e quantidade; implantar somente create-checkout e criar-pix-recorrente-woovi. Conferir implantação sem pagamento real. Parar para o dono antes do lote 3.

Ordem: migração → funções → frontend → painel. Backend aditivo afeta Lovable Cloud compartilhada; frontend público só começa com autorização futura de publicação. Nenhuma publicação nesta entrega.

## 8. Testes e limites
Validador: telefone/CPF com e sem máscara; email/URL; ID Meta de 18 dígitos; campanha com acento/espaço/|; limite excedido; v7/v8; flow proibido; src seguro; decodificação única/% residual. Campo inválido vira null sem invalidar os demais.

Persistência: null inicial, primeira origem preservada, concorrência/prewarm/fallback/webhook, linha completed, id incorreto/falha, nenhum insert crítico alterado. Guarda/RLS/v1-v2 e regressão fase 8. Navegador 1280/393/320 claro/escuro, dados simulados. Sem pagamento real, envio, IA ou chamada a Stripe/Woovi.

Após ativação, só observar checkouts reais novos: totais e percentual com origem por fluxo/meio, ausentes e cobertura de fallback; sem compras de teste. Funil opcional separado só para /oracoes/degustação; reativação/WhatsApp não entram.

Intactos: agentes/prompts/templates/textos/system_config/recovery_agent_config/webhooks/woovi-dispute-defense/DisputasPixPanel, funções e telas excluídas. Nenhum cron novo/agendamento. Parar entre lotes. Não publicar; somente o plano foi reescrito.
