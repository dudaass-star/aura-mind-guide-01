# Fase 6 — conversão básica de cobrança, retenção e reativação

## Objetivo e limites

Corrigir a autenticação da reconciliação, adicionar uma única tabela no topo de **Checkout e cobrança** em `/admin/engajamento` e retirar do navegador a contagem histórica de recuperação de checkout.

Não alterar Aura, TTS, micro-agentes, agentes de negócio, templates, `system_config.ai_model`, `recovery_agent_config` ou webhooks. Não apagar dados, tabelas ou colunas. Apenas o cron do item 1 poderá mudar. Sem envios reais, chamadas reais de IA ou publicação do site. Nesta etapa foi feita somente auditoria; a execução depende de aprovação.

## Auditoria confirmada

- Job `1414`, `reconcile-retention-offers-hourly`: ativo em `17 * * * *`, sem metadados gerenciados. A migração original envia o segredo `email_queue_service_role_key`, mas o handler compara literalmente com a chave interna de serviço. O helper `_shared/cron-auth.ts` existe e o winback tem agendamento gerenciado.
- Cinco ofertas `payment_pending`: quatro Stripe de 01/12 e uma Woovi de 28/11. O reconciliador também consulta `accepted` e `paid`; seu dry-run evita gravações.
- `checkout_recovery_attempts` tem 21.645 linhas. `fetchAllPages` limita a 40 páginas; o painel busca tentativas, checkouts e pagamentos históricos para calcular lista e contadores no cliente.
- Não foi localizada tabela dedicada de faturas Stripe. O snapshot Stripe local mais recente auditado contém 863 faturas e 187 pagamentos semanais; isso permite leitura local, mas não comprova cobertura histórica completa.
- Woovi e Asaas vinculam `user_id` a `profiles.id`; ofertas e feedback utilizam `profiles.user_id`.
- A referência difere da união solicitada: em 90 dias móveis, ofertas dunning têm 207 identidades; com `dunning_attempts`, são 266. Reativação tem 200; feedback de cancelamento tem 95, mas sua união com eventos `cancel_flow` tem 98. Feedback tem quatro pessoas com aceite; incluindo eventos `accepted`, há oito. São levantamentos preliminares, não totais finais BRT.
- Existem identidades históricas sem perfil atual: 97 das 200 pessoas de reativação. Elas não podem desaparecer do denominador ou ser tratadas como demo; sua cobertura de pagamento precisa ficar explícita.

## 1. Corrigir somente o cron da reconciliação

1. Adaptar `reconcile-retention-offers` para `authenticateCronRequest`, mantendo temporariamente a autenticação interna existente durante a troca. Permitir JWT admin via `getClaims` + `has_role` exclusivamente com `dry_run:true`.
2. Validar `dry_run` e `limit`; retornar quantidades examinadas, mudanças propostas e erros. Não alterar a lógica comercial de reconciliação nem permitir gravações/eventos na simulação.
3. Implantar a função e executar uma simulação autenticada. Mostrar quantas ofertas foram examinadas, mudariam para `paid/applied`, permaneceriam ou tiveram erro. Não presumir que as cinco pendentes terão mudança. A leitura real da Stripe necessária a essa conferência é permitida; não é envio nem chamada de IA.
4. Criar o substituto gerenciado `reconcile-retention-offers-hourly-managed`, mesmo minuto 17, alvo `reconcile-retention-offers`, inicialmente com `{ "dry_run": true, "limit": 100 }`. A ferramenta estruturada gera o comando `lovable:authenticated-cron:v1`; não escrever SQL HTTP ou credenciais manualmente.
5. Verificar uma execução agendada em simulação antes de ativar `dry_run:false`. Se houver erro de autenticação ou conferência, manter a execução efetiva desativada e registrar a pendência.
6. Após a simulação válida, pausar somente o job antigo identificado e atualizar o gerenciado para execução efetiva. Conferir sua primeira reconciliação bem-sucedida; só então retirar o job antigo e sua compatibilidade de autenticação. Preservar a idempotência existente.

Nenhum outro cron ou segredo compartilhado muda. Cadência preservada: uma vez por hora, 24 verificações por dia, com atraso de até aproximadamente uma hora após a oferta ficar elegível. Sem aumentar frequência.

## 2. Uma tabela compacta de conversão

Inserir **Cobrança, retenção e reativação · período** antes dos blocos atuais de **Checkout e cobrança**, reutilizando o filtro BRT/URL da fase 5, sem seletor novo.

| Linha | Pessoas abordadas | Voltaram a pagar em até 30 dias | % com janela de 30 dias completa | Ainda dentro dos 30 dias |
|---|---:|---:|---:|---:|
| Cobrança | quantidade | quantidade | percentual | quantidade |
| Retenção no cancelamento | quantidade | quantidade | percentual | quantidade |
| Reativação | quantidade | quantidade | percentual | quantidade |

Na linha de cancelamento: informação secundária **Aceitaram a oferta: N**. Sem gráfico, cadastro, edição ou disparo.

### Regras

- Entrada em `[início BRT, dia seguinte ao fim BRT)`, até o instante observado. Uma pessoa por linha, pelo primeiro contato **dentro do período**. Contato anterior não elimina nova entrada na janela. A pessoa pode aparecer em linhas diferentes.
- Cobrança: união de ofertas `origin='dunning'` e `dunning_attempts`. Reativação: `winback_d3`, `winback_d14`, `winback_d30`, `app_winback`. Cancelamento: união de `cancellation_feedback` e eventos `origin='cancel_flow'`.
- “Abordadas” significa **entrada registrada no fluxo**, conforme o pedido, não entrega comprovada de mensagem. Explicar isso numa nota curta.
- Excluir demos comprovadas. Manter identidades históricas válidas sem perfil atual no denominador, com aviso de cobertura. Registros sem identidade resolvível ficam fora da contagem de pessoas e são quantificados na validação, sem associação heurística.
- “Voltou a pagar”: pagamento comprovado, de valor positivo, **depois** do primeiro contato e até 30 dias depois, nunca no futuro. A quantidade inclui pessoas que já pagaram em coorte ainda aberta.
- Percentual = pessoas que pagaram em até 30 dias **e já completaram a janela** ÷ todas as pessoas que completaram a janela. Sem denominador, “—”; não misturar conversões imaturas nesse numerador.
- “Ainda dentro”: todos com menos de 30 dias desde a entrada, inclusive quem já pagou. O fim do filtro limita contatos, não corta observação posterior de pagamentos até hoje.
- Aceite: `save_offer_accepted=true` ou evidência de oferta `accepted` no fluxo de cancelamento; excluir `tier='cancel'`, deduplicar pessoas e relacionar o aceite após a entrada. Aceite/aplicação não substituem pagamento.

### Pagamentos e identidade, sem API externa ao abrir o bloco

- Woovi: cobrança positiva com `paid_at`, `LEFT JOIN woovi_subscriptions` por `subscription_id`, depois `profiles.id = coalesce(c.user_id,s.user_id)`; resultado por `profiles.user_id`. Cobrança com perfil direto não desaparece por falta de assinatura local.
- Asaas: pagamento positivo comprovado, via `profiles.id = payment.user_id`, utilizando autorização vinculada somente quando necessária à identidade.
- Stripe: faturas pagas e pagamentos concluídos do snapshot local já usado no painel, com data efetiva e valor positivo. Resolver identidade por vínculos verificáveis existentes e únicos; deduplicar referências de pagamento antes de unir fontes.
- Não usar status da oferta, acesso ativo ou checkout concluído como substituto de pagamento. Mostrar atualização do snapshot e cobertura parcial; ausência de evidência local não vira certeza de ausência de pagamento.

## 3. Recuperação de checkout sem teto no cliente

Substituir a leitura integral de `checkout_recovery_attempts` por agregação SQL, sem aumentar o limite de `fetchAllPages`.

Mover para o servidor a classificação que alimenta contadores de e-mail, WhatsApp e resultado: atividade real, sessão mais recente por identidade, tentativas enviadas/puladas/falhas, datas de conclusão e último toque. Preservar regras atuais; pulo não é envio. Não reescrever atribuição nesta fase.

Devolver todos os totais já calculados e, separadamente, somente a lista limitada que a tela mostra (até 100 pessoas, inicialmente cinco). Nem tentativas nem checkouts históricos precisam ser transferidos integralmente para contar. Preservar o rótulo histórico desse bloco; a nova tabela do item 2 é que respeita o período. Nenhuma mudança nos agentes ou na régua.

## SQL/RPC e arquivos previstos

Aplicar migração antes de implantar consumidores:

1. `public.admin_billing_retention_conversion(_date_from timestamptz, _date_to timestamptz) RETURNS jsonb`: três linhas de números e metadados de período/cobertura, nunca dados pessoais.
2. `public.admin_checkout_recovery_summary(_limit integer DEFAULT 100) RETURNS jsonb`: totais históricos e lista limitada já existente, somente para admin.

Ambas com `SECURITY DEFINER`, `SET search_path=public`, `has_role(auth.uid(),'admin')` explícito, parâmetros validados, acesso público/anon revogado e permissão a `authenticated` sujeita ao teste interno de papel. Autenticado não-admin também é recusado.

Estrutura da primeira RPC:

```text
contacts = UNION ALL(fontes de entrada por linha)
cohort = MIN(contact_at) GROUP BY linha, pessoa dentro do período
payments = UNION ALL(Woovi, Asaas, Stripe local comprovados)
classified = EXISTS(pagamento depois do contato e dentro de 30 dias)
             + janela madura + aceite
result = GROUP BY linha → abordadas, pagaram, maduras,
                         pagaram_maduras, percentual, em_observacao, aceitaram
```

Usar CTEs materializadas onde evitarem repetição do snapshot e `EXISTS` para não multiplicar pessoas por pagamentos. Índices apenas se a consulta demonstrar necessidade. Conferência independente em SQL com mesma janela BRT, mas agregação separada.

Arquivos previstos: migração SQL, `reconcile-retention-offers/index.ts` e testes locais, `AdminEngagement.tsx`, um componente compacto para a tabela, testes das regras, documentação e roadmap. Não alterar `admin_recovery_conversion` da fase 4. Implantar somente reconciliação e função do painel estritamente necessária; não publicar o site.

## Validação e entrega da implementação

- Cron simulado: sem autenticação, token inválido, admin apenas em dry-run, dry-run sem gravações e provedor simulado. Única leitura real de provedor: conferência autorizada do reconciliador; zero IA e comunicações.
- Regras/SQL: `profiles.id` versus `profiles.user_id`, demos, perfil histórico ausente, fontes sobrepostas, pagamentos repetidos, limite exato de 30 dias, imaturo que já pagou, sem denominador e aceite sem pagamento.
- Comparar RPC e SQL independente no mesmo instante de corte: 90 dias BRT e recorte móvel equivalente à referência. Explicar diferenças de 207/11, 200/2 e 95/4/0 por fonte, identidade, janela e evidência, sem forçar coincidência.
- RPCs sem login e com não-admin recusadas. Navegador admin: mudança de filtro, números, cobertura e lista histórica, com escritas e comunicações interceptadas.
- Simular mais de 40 mil tentativas sem inserir dados reais; comprovar totais exatos e resposta limitada. Comparar novos contadores com cálculo anterior em amostra controlada.
- `deno check` na reconciliação e em funções do painel alteradas; nenhum “Cannot find name” novo. Testes relevantes e build OK. Diff comprovando Aura, agentes, webhooks e demais crons intactos.
- Na execução, registrar SQL independente, diferenças, dry-run, cron, validações e mudanças por arquivo em `docs/admin/fase-6-validacao.md`; atualizar `roadmap.md`. Não criar esses arquivos nesta etapa de plano.
