# Fase 6 — conversão básica de cobrança, retenção e reativação

## Objetivo e limites

Corrigir a autenticação da reconciliação de ofertas, acrescentar uma única tabela de conversão no topo de **Checkout e cobrança** em `/admin/engajamento` e retirar do navegador a contagem histórica de recuperação de checkout.

Não alterar Aura, TTS, micro-agentes, agentes de negócio, templates, `system_config.ai_model`, `recovery_agent_config` ou webhooks. Não apagar dados, tabelas ou colunas. Apenas o agendamento de `reconcile-retention-offers` pode mudar. Sem envios reais, chamadas reais de IA ou publicação do site. Nesta etapa foi feita somente auditoria; a execução abaixo depende de aprovação.

## Auditoria confirmada

- O job `1414`, `reconcile-retention-offers-hourly`, está ativo em `17 * * * *`, sem metadados de agendamento gerenciado. A migração original envia o segredo `email_queue_service_role_key`; o handler exige igualdade literal com a chave interna de serviço. O helper gerado `_shared/cron-auth.ts` existe, e o winback já tem um agendamento gerenciado.
- Há cinco ofertas `payment_pending`: quatro Stripe, de 01/12, e uma Woovi, de 28/11. O handler também consulta `accepted` e `paid`, não apenas as cinco pendentes. O modo `dry_run` já evita suas gravações.
- Existem 21.645 linhas em `checkout_recovery_attempts`. `fetchAllPages` tem teto de 40 páginas; `fetchRecoverySessions` busca tentativas, checkouts e pagamentos históricos para montar a lista e os contadores no cliente.
- Não foi localizada tabela dedicada de faturas Stripe. Há dados locais em `admin_billing_provider_snapshots`: o snapshot Stripe mais recente auditado tem 863 faturas e 187 pagamentos semanais. Isso permite leitura local, mas não prova cobertura histórica completa.
- As relações Woovi e Asaas de `user_id` apontam para `profiles.id`; ofertas e feedback usam a identidade `profiles.user_id`.
- Os números de referência não representam exatamente a união solicitada: em 90 dias móveis, ofertas de cobrança têm 207 identidades; a união com `dunning_attempts` tem 266. Reativação tem 200; feedback de cancelamento tem 95, mas sua união com `retention_events.cancel_flow` tem 98. O feedback registra quatro pessoas com aceite; incluindo eventos `accepted`, há oito. Estes são levantamentos preliminares, não os resultados finais BRT.
- Há identidades históricas sem perfil atual: 97 das 200 pessoas de reativação. Elas não podem desaparecer do denominador nem ser classificadas como demo por ausência de perfil; sua cobertura de pagamento precisa ficar explícita.

## 1. Reconciliação e único cron autorizado

1. Adaptar apenas `reconcile-retention-offers` para autenticação gerenciada com `authenticateCronRequest`, preservando temporariamente a autenticação interna existente durante a troca. Permitir JWT admin validado com `getClaims` + `has_role` exclusivamente para `dry_run:true`; admin não executa reconciliação efetiva por esse caminho.
2. Validar `dry_run` e `limit`; retornar quantidades consultadas, mudanças propostas e erros por oferta. Não mudar a lógica comercial de reconciliação. Na simulação, nenhuma atualização nem registro de evento pode ocorrer.
3. Implantar a função e executar uma simulação autenticada. Consultas de leitura à Stripe necessárias à reconciliação são permitidas aqui; não são chamadas de IA nem envios. Mostrar total examinado, quantas mudariam para `paid/applied`, quantas permaneceriam e quais não puderam ser conferidas. Não presumir que todas as cinco terão mudança.
4. Criar o substituto gerenciado, com nome estável `reconcile-retention-offers-hourly-managed`, mesmo minuto 17, alvo `reconcile-retention-offers` e corpo inicial `{ "dry_run": true, "limit": 100 }`. A ferramenta estruturada gera o comando com marcador `lovable:authenticated-cron:v1`; não escrever SQL HTTP ou credenciais manualmente.
5. Conferir a primeira execução gerenciada em simulação antes de qualquer `dry_run:false`. Se houver erro de autenticação ou de conferência, não ativar a execução efetiva; registrar a pendência.
6. Após simulação válida, pausar somente o job antigo identificado, atualizar o gerenciado para `dry_run:false` e verificar a primeira reconciliação efetiva. Só então retirar o job antigo e a compatibilidade com seu segredo. Preservar os eventos e atualizações idempotentes existentes; não efetuar migração dos outros jobs.

O job continua horário, 24 verificações por dia, para reconciliar estados de pagamento com atraso de até aproximadamente uma hora após a oferta ficar elegível. Não aumentar frequência nem alterar o segredo compartilhado.

## 2. Único bloco novo de conversão

Criar **Cobrança, retenção e reativação · período** antes dos blocos atuais da aba **Checkout e cobrança**. Reutilizar integralmente o filtro BRT/URL da fase 5, sem seletor novo.

| Linha | Pessoas abordadas | Voltaram a pagar em até 30 dias | % entre pessoas com 30 dias completos | Ainda dentro dos 30 dias |
|---|---:|---:|---:|---:|
| Cobrança | quantidade | quantidade | percentual | quantidade |
| Retenção no cancelamento | quantidade | quantidade | percentual | quantidade |
| Reativação | quantidade | quantidade | percentual | quantidade |

Na linha de cancelamento, uma informação secundária mostra **Aceitaram a oferta: N**. Sem gráfico novo, cadastro, edição ou botão de disparo.

### Regras da coorte

- Selecionar registros de entrada no período `[início BRT, dia seguinte ao fim BRT)`, até o instante observado. Agrupar por pessoa e linha, tomando o primeiro contato **dentro do período**. Contatos anteriores não eliminam nova entrada na janela; a mesma pessoa pode aparecer em linhas diferentes, nunca duas vezes na mesma linha.
- Cobrança: união das ofertas `origin='dunning'` com tentativas da régua em `dunning_attempts`. Reativação: `winback_d3`, `winback_d14`, `winback_d30` e `app_winback`. Cancelamento: união de `cancellation_feedback` e eventos `origin='cancel_flow'`.
- “Abordadas” nesta tabela significa **entrada registrada no fluxo**, conforme o pedido; não afirmar entrega efetiva de mensagem quando há apenas oferta criada ou tentativa com falha. Explicar isso em uma nota curta.
- Excluir demos comprovadas pelo perfil. Manter identidades históricas válidas sem perfil atual no denominador, com aviso compacto de cobertura. Registros sem identidade resolvível não contam como pessoas; informar seu volume na validação, sem associação heurística.
- “Voltou a pagar”: existe pagamento de valor positivo, comprovado, **depois** do primeiro contato e até 30 dias depois, nunca no futuro. A coluna de quantidade inclui quem já pagou em coorte ainda aberta.
- Percentual: pessoas que pagaram em até 30 dias **e já completaram a janela** ÷ todas as pessoas que completaram a janela. Não dividir conversões imaturas pelo denominador maduro. Sem pessoas maduras, mostrar “—”.
- “Ainda dentro”: todas as pessoas cujo primeiro contato tem menos de 30 dias, inclusive quem já pagou. O fim do filtro limita a entrada, não corta a observação posterior dos pagamentos até hoje.
- Aceite: evidência de `save_offer_accepted=true` ou evento de oferta `accepted` no fluxo de cancelamento; excluir `tier='cancel'`, deduplicar pessoas e relacionar o aceite após a entrada da coorte. Aceite/aplicação e pagamento são resultados separados.

### Pagamentos locais e identidade

- Woovi: `woovi_charges` com valor positivo e `paid_at`, `LEFT JOIN woovi_subscriptions` por `subscription_id`, depois `profiles.id = coalesce(c.user_id,s.user_id)`; resultado identificado por `profiles.user_id`. A ausência de assinatura local não deve esconder cobrança com perfil direto.
- Asaas: `asaas_payments` com valor positivo e pagamento comprovado, via `profiles.id = payment.user_id`, utilizando a autorização vinculada somente quando necessário à identidade.
- Cartão: faturas pagas e pagamentos concluídos do snapshot local Stripe já utilizado pelo painel, com data efetiva de pagamento e valor positivo. Resolver identidade pelos vínculos verificáveis existentes; exigir unicidade, sem atribuir por coincidência ambígua. Deduplicar referências de pagamento antes de unir fontes.
- Não usar status da oferta, acesso ativo ou checkout concluído como substituto de pagamento. Não consultar provedores ao carregar o novo bloco. Mostrar data de atualização do snapshot e sinalizar cobertura parcial; ausência de evidência local não vira prova de ausência de pagamento.

## 3. Recuperação de checkout sem teto de leitura no cliente

Criar agregação SQL para substituir a leitura integral de `checkout_recovery_attempts`, sem aumentar o teto de `fetchAllPages`.

Migrar para o servidor a classificação que hoje alimenta os contadores de e-mail, WhatsApp e resultado: universo com atividade real, sessão mais recente por identidade, tentativas enviadas/puladas/falhas, datas de pagamento e último toque. Preservar as definições e exceções atuais; não transformar pulo em envio nem reescrever atribuição nesta fase.

A resposta devolve todos os totais já calculados e, separadamente, somente a lista limitada que a tela já mostra (até 100 pessoas, inicialmente cinco). Assim nem tentativas nem checkouts históricos precisam ser transferidos integralmente para contar. Preservar o rótulo histórico do bloco; o novo bloco de conversão é o que acompanha o período. Nenhuma mudança na régua ou nos agentes de recuperação.

## Detalhes técnicos e SQL/RPC

Aplicar migração antes de implantar qualquer consumidor:

1. `public.admin_billing_retention_conversion(_date_from timestamptz, _date_to timestamptz) RETURNS jsonb` — somente três linhas de totais e metadados de período/cobertura, nunca nomes, telefones ou histórico individual.
2. `public.admin_checkout_recovery_summary(_limit integer DEFAULT 100) RETURNS jsonb` — totais históricos e lista limitada do bloco já existente, somente para admin.

Ambas com `SECURITY DEFINER`, `SET search_path=public`, verificação explícita `has_role(auth.uid(),'admin')`, validação dos parâmetros, acesso público/anon revogado e permissão a `authenticated` sujeita ao teste interno de papel. Uma sessão autenticada não-admin também deve ser recusada.

Estrutura SQL da conversão:

```text
contacts = UNION ALL(dunning offers, dunning attempts,
                     cancellation feedback, cancel_flow events,
                     winback/app_winback offers)
cohort = MIN(contact_at) GROUP BY line, canonical_person dentro do período
payments = UNION ALL(Woovi comprovado, Asaas comprovado, Stripe local comprovado)
classified = EXISTS(payment depois do contato e dentro dos 30 dias)
             + janela madura + evidência de aceite
result = GROUP BY line → abordadas, pagaram, maduras, pagaram_maduras,
                         percentual, em_observacao, aceitaram
```

CTEs materializadas onde evitarem reprocessamento do snapshot, `EXISTS` para impedir multiplicação por pagamentos repetidos e índices somente se a consulta mostrar necessidade. Usar consulta SQL independente com a mesma janela BRT, mas agregação separada, para conferir a RPC.

## Validação e entrega da implementação

- Testes simulados de cron: sem autenticação, token inválido, admin apenas em dry-run, dry-run sem gravações e leitura de provedores simulada. A única conferência real de provedor será a leitura autorizada do reconciliador; zero IA e zero comunicações.
- Testes SQL/regras: identidades `profiles.id` versus `profiles.user_id`, demos, perfil histórico ausente, fontes sobrepostas, vários pagamentos, limite exato de 30 dias, coorte imatura que já pagou, ausência de denominador e aceite sem pagamento.
- Comparar RPC e SQL independente no mesmo instante de corte, tanto nos 90 dias BRT quanto em recorte móvel equivalente à referência. Registrar diferenças de 207/11, 200/2 e 95/4/0 por fonte, identidade, janela e evidência, sem ajustar filtros para forçar coincidência.
- Testar RPCs sem login e com não-admin; conferir no navegador admin troca do filtro, totais, notas de cobertura e lista histórica, com todas as escritas e comunicações interceptadas.
- Simular mais de 40 mil tentativas sem inserir dados reais e provar que os totais continuam exatos e o cliente recebe resposta limitada. Comparar novos contadores com o cálculo anterior em amostra controlada.
- `deno check` em `reconcile-retention-offers` e somente nas funções do painel eventualmente alteradas; nenhum “Cannot find name” novo. Testes relevantes e build OK. Diferença final comprovando que Aura, agentes de negócio, webhooks e demais crons ficaram intactos.
- Registrar resultados, SQL independente, diferenças de cobertura, resultado do dry-run, validação do cron e mudanças por arquivo em `docs/admin/fase-6-validacao.md`; atualizar `roadmap.md` na execução. Não criar esses arquivos nesta etapa de plano.

Arquivos previstos: migração SQL, `reconcile-retention-offers/index.ts` e testes locais, `AdminEngagement.tsx`, um componente compacto para a tabela, testes das regras, documentação e roadmap. Não é necessário alterar `admin_recovery_conversion` da fase 4 nem criar painel adicional. Implantar somente a reconciliação e qualquer função do painel estritamente necessária; não publicar o site.
