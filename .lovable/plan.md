# Recuperação de clientes no App: PIX, push, convite ativo e conformidade nas lojas

## 1. Objetivo e limites

Corrigir a recuperação de débitos PIX perdidos, tornar o canal de push mensurável, reaproveitar convites de retorno válidos e criar uma única abordagem de novidades para quem cancelou por “Não gostei do serviço”. Preparar o fluxo para o app de loja sem antecipar regras do Android para o iPhone.

Não alterar a conversa da AURA, seus agentes, prompts, metodologia ou regras clínicas. Não ampliar cobranças, não reenviar a fila histórica e não usar benchmarks sem fonte. O WhatsApp existente para os demais segmentos não muda neste trabalho; o novo push de novidades nunca terá WhatsApp.

## 2. Diagnóstico confirmado no código e nos dados

### A. O laço da recuperação PIX

Não é uma régua funcionando repetidamente: é uma tarefa criada e invalidada sem nunca chegar ao envio.

1. Na varredura de entrada paga, a auditoria considera `approved` somente pelo status atual do mandato. Um mandato que já foi aprovado e depois ficou `REJEITADA` ou `CANCELADA` entra no caminho `mandate_never_authorized`, embora `mandate_approved_at` esteja preenchido.
2. Depois do prazo, a auditoria cria `woovi_recovery_offer`, mas só procura tarefas anteriores nos estados `pending`, `executing` e `completed`. O executor grava `canceled` ou `executed`, portanto a tarefa anterior não impede a próxima criação.
3. O executor chama `canRunWooviTask(..., allowPending=true)`. Essa guarda aceita mandato ativo ou, na exceção, apenas `CRIADA`/`PENDENTE`; ela cancela justamente as tarefas dos mandatos `REJEITADA`/`CANCELADA` que precisam de reautorização.
4. Nesse caminho, `reauth_notified_at` não é preenchido. Na rodada seguinte, a auditoria repete todo o ciclo.

Os registros fecham a causa: três mandatos concentram 431 tarefas de origem `mandate_never_authorized`; dois tiveram 194 criações cada, quase todas a cada 15 minutos, sem uma oferta executada. Não houve envio correspondente a essas centenas de tentativas.

### B. Por que somente 10 dos 57 convites saíram por push

A divisão real é: 10 por push, 46 por WhatsApp imediato e 1 suprimido por falta de telefone. Entre os 46 fallbacks imediatos:

- 43 não tinham aparelho registrado na conta; somente 2 têm evento histórico de permissão negada, então não se pode chamar todos de “permissão negada”. Para os demais, a ativação não foi concluída ou não há evidência suficiente para distinguir o motivo.
- 2 tinham token que o provedor respondeu `404/UNREGISTERED`; o backend já desativa esses tokens.
- 1 tinha somente aparelho desativado, sem falha de token registrada nesse convite.
- Nenhum caiu no WhatsApp por `app_visible`; portanto, app em primeiro plano não explica estes 46 casos.

Existe ainda outra métrica, que não deve ser misturada: 7 dos 10 pushes geraram fallback por WhatsApp depois de 48 horas sem abertura. Hoje a entrega final guarda o canal WhatsApp, mas perde o motivo detalhado da tentativa de push, dificultando o diagnóstico sem reconstruir o histórico.

### C. “Não gostei do serviço”

`winbackSegment` transforma `not_satisfied` em `excluded`, e `readWinbackContext` encerra a elegibilidade. Existem 22 cancelados com esse motivo na consulta atual. Não há hoje qualquer caminho de novidades para eles.

### D. Aviso de assinatura inativa

O botão “Reativar agora” chama `openDegustacaoPlans("reactivate")`, que abre a lista geral de planos. Ele não consulta o convite de retorno. Na consulta havia 34 convites `winback` válidos, de 34 clientes, que poderiam ser reutilizados. Além disso, `portal-retention-offer/current` cria uma nova oferta quando chamado sem código, em vez de primeiro procurar uma válida.

### E. Consentimento promocional e regras da Apple

Hoje existe permissão de sistema para notificações, botão para desativar o aparelho e opção específica “Não quero receber convites de retorno”, que grava `winback_opted_out_at`. Isso não forma um consentimento promocional completo:

- O texto de ativação fala em respostas, sessões e jornadas, não em ofertas, descontos ou novidades comerciais.
- Não há preferência separada para desligar somente notificações promocionais.
- A recuperação e o incentivo anual não verificam consentimento promocional antes do push; dispensar uma oferta anual não equivale a desligar toda publicidade por push.

A regra 4.5.4 da Apple exige opt-in explícito por texto de consentimento na interface e uma forma dentro do app de desligar mensagens promocionais. Logo, o desenho atual não atende integralmente a esse requisito para recuperação e incentivo anual. [Diretrizes da Apple, item 4.5.4](https://developer.apple.com/app-store/review/guidelines/#push-notifications)

Também foi confirmado que o projeto implementa push nativo somente para Android. Em iOS nativo, a ativação responde `not-configured` e a ponte de abertura retorna antes de configurar listeners. Os aparelhos iOS encontrados no banco têm identificação de Safari; os cinco aparelhos de cancelados são registros web, não comprovação de push nativo de um app de loja.

No Brasil, a documentação atual para iOS 26.5 ou posterior permite ofertas externas, mas exige o entitlement StoreKit correspondente e os termos comerciais aplicáveis. Quando há link acionável para compra externa, exige também Apple In-App Purchase como opção na mesma tela e com pelo menos a mesma proeminência; preços e benefícios diferentes são permitidos. Portanto, “mostrar preço e abrir o pagamento fora do app”, do jeito implementado para Android, não pode ser considerado conforme no iPhone. Não há projeto iOS, entitlement ou IAP no repositório para comprovar o contrário. [Pagamentos na App Store no Brasil](https://developer.apple.com/support/payment-options-on-the-app-store-in-brazil/)

## 3. Plano de implementação

### Fase 1 — Encerrar o laço sem disparar a fila histórica

1. Separar duas autorizações hoje misturadas em `canRunWooviTask`:
   - débito, reciclagem e confirmação continuam exigindo mandato atual, pertencente ao perfil e vivo;
   - conversa de reautorização pode executar para o mandato atual não substituído que foi recusado, cancelado ou expirou, desde que não haja pagamento posterior, substituto ou cancelamento voluntário já tratado.
2. Corrigir a classificação da auditoria: `mandate_approved_at` e a transição real de status distinguem “nunca autorizou” de “autorizou e depois perdeu o mandato”.
3. Centralizar toda abertura de `woovi_recovery_offer` em uma operação transacional de banco. Ela criará um episódio durável por mandato e falha, com chave de idempotência para mandato + episódio + etapa. Todas as buscas considerarão também `executed` e `canceled`.
4. Adicionar `reauth_flow_started_at` ao mandato para representar a régua aberta. `reauth_notified_at` passa a significar somente notificação efetivamente aceita para envio, nunca mera criação de tarefa. Pagamento confirmado encerra o episódio e permite um episódio futuro; substituição cria contrato independente.
5. Preservar os dois degraus existentes, 30% e Lite, cada um no máximo uma vez por episódio. A etapa seguinte só nasce depois da anterior executar de verdade; uma etapa cancelada como obsoleta nunca reinicia a etapa 1. O encerramento final continua sujeito à cobertura paga e não tenta cancelar remotamente um mandato já morto.
6. Reconciliar os dados antes de reativar a criação: marcar como já tratados os episódios com tarefas históricas, cancelar duplicatas pendentes e não transformar os 430 registros cancelados em mensagens retroativas.

**Resultado esperado:** quem perdeu o débito entra em uma única régua por episódio; nenhuma auditoria recria a mesma oferta a cada 15 minutos.

### Fase 2 — Consentimento promocional e diagnóstico de canal

1. Criar preferência própria por usuário para `push promocional`, com data do opt-in, data do opt-out e versão do texto aceito. Leitura pelo próprio usuário; alteração por função autenticada que valide o JWT. Não inferir consentimento retroativo da permissão de sistema.
2. Na janela de notificações, apresentar uma escolha separada, desmarcada por padrão, com texto explícito para convites de retorno, descontos, ofertas de plano e novidades. Criar dois controles independentes:
   - respostas, sessões, jornadas e avisos de serviço;
   - ofertas e novidades.
3. Aplicar a verificação no ponto comum de envio e também nas tarefas anuais, para que nenhum chamador contorne a regra. `winback_opted_out_at` continua bloqueando especificamente toda recuperação, inclusive WhatsApp; o opt-out promocional bloqueia recuperação, anual e novidades sem desligar avisos de serviço.
4. Suprimir com `marketing_opt_in_required` os pushes promocionais pendentes de quem nunca optou. Não apagar ofertas nem impedir sua apresentação dentro das áreas permitidas do app.
5. Registrar em cada entrega: aparelhos encontrados, habilitados e aptos em segundo plano; motivo do push não enviado; token inválido; e fallback `immediate` ou `after_48h`. Não registrar conteúdo emocional nem dados sensíveis.

### Fase 3 — Abrir o convite válido no aviso de assinatura inativa

1. Adicionar ao `portal-retention-offer` uma consulta somente de leitura ao convite mais recente ainda válido do usuário autenticado, sem criar oferta durante a verificação.
2. Considerar válido somente convite de retorno do próprio usuário, com expiração futura, estado ainda utilizável, ausência de acesso pago e mesma condição comercial aplicável ao contrato atual.
3. No clique de “Reativar agora”:
   - se houver convite válido, abrir `/reativar?r=< código >` ou o conteúdo equivalente já existente com esse mesmo código;
   - se não houver, manter a lista geral de planos;
   - manter “Ver todos os planos” como alternativa dentro do convite.
4. Reutilizar o código também no PIX, sem gerar outra oferta a cada abertura. Registrar no evento do banner apenas o destino escolhido (`offer` ou `plans`) e a origem da oferta.
5. No Android e na web, preservar a fronteira atual de pagamento externo. No iPhone, esta abertura comercial fica bloqueada até a Fase 5; o acesso ao histórico e à conta continua disponível.

### Fase 4 — Um push de novidades para “Não gostei do serviço”

1. Criar um tipo próprio, `winback_product_news`, sem transformar o segmento em elegível para a régua comum de descontos.
2. Selecionar somente quem tem feedback mais recente `not_satisfied`, cancelamento definitivo e fim de acesso entre D30 e D60, sem entitlement, sem novo pagamento e sem `winback_opted_out_at`.
3. Exigir o novo opt-in promocional, aparelho habilitado, silêncio noturno, limite de personalização e ausência de interação nas últimas 24 horas, como nas demais regras de recuperação.
4. Enviar uma única tentativa por cancelamento, com chave própria baseada no fim do acesso. Falha ou token inválido não gera nova tentativa nem WhatsApp.
5. Não criar `retention_offers`, não mostrar preço, não oferecer desconto e não usar urgência. A primeira peça será sobre as novas orações, com texto natural e abertura do catálogo real em `/meu-espaco?tab=oracoes`; não criar Central de Notificações nem uma página fictícia de novidades.
6. A abertura registra somente métricas neutras de entrega e abertura, sem inferir interesse clínico ou usar o motivo do cancelamento na conversa da AURA.

### Fase 5 — iPhone: push nativo e decisão comercial obrigatória

1. Implementar e testar separadamente push nativo iOS: APNs/Capacitor, registro do token como `ios`, presença, token inválido, abertura da rota e desativação no aparelho. Não contar os tokens Safari existentes como cobertura nativa.
2. Antes de qualquer tela iOS com preço, desconto ou CTA para site, escolher e viabilizar uma destas configurações:
   - **Comércio completo no Brasil:** obter o entitlement aplicável, aceitar os termos, implementar StoreKit e apresentar Apple IAP junto da opção externa com a proeminência exigida, incluindo relatórios e comissões aplicáveis.
   - **App apenas de acesso:** não exibir preços, descontos, merchandising nem links/CTAs de compra no iOS; manter histórico, conta e uso do que já foi contratado. Não usar o push como artifício para contornar essa restrição.
3. Até uma dessas configurações estar comprovada, bloquear por plataforma a exibição das ofertas de recuperação e anual no iOS nativo. Não basta abrir o mesmo checkout externo usado no Android.
4. Validar em iPhone físico a permissão, o recebimento em segundo plano, a abertura, o opt-out e a tela de compra escolhida. A aprovação do entitlement e dos termos na conta Apple não pode ser confirmada pelo repositório.

## 4. Mudanças técnicas previstas

- `woovi_subscriptions`: estado durável do episódio de reautorização; operação transacional e índice/idempotência para impedir duplicação concorrente.
- Nova preferência por usuário para push promocional, com RLS e gravação autenticada; nenhum consentimento retroativo.
- Ajustes delimitados em `woovi-pix-audit`, `execute-scheduled-tasks`, `woovi-task-policy`, `winback-policy`, `winback-context`, `winback-canceled-users`, `notification-router`, `annual-upgrade` e `push-notifications`.
- Consulta de convite válido em `portal-retention-offer` e redirecionamento condicional no banner de `UserPortal`, reutilizando `ReactivationContent`.
- Preferências explícitas na janela de notificações e no envio compartilhado; app iOS nativo somente na fase específica.
- Nenhuma alteração em `aura-agent`, agentes de conversa, prompts ou regras terapêuticas.

## 5. Testes e verificação

### Recuperação PIX

- Mandato aprovado e depois `REJEITADA`: uma régua, uma execução da etapa 1 e nenhuma recriação na auditoria seguinte.
- Mandato `CANCELADA`: reautorização permitida quando cabível, sem nova chamada de cancelamento remoto no final.
- Duas auditorias concorrentes criam no máximo uma tarefa por etapa; estados `executed` e `canceled` também deduplicam.
- Pagamento, mandato substituído, outro perfil ou cancelamento voluntário bloqueiam a ação; novo pagamento permite apenas um episódio futuro.
- Backfill não produz envios retroativos; contagem de tarefas permanece estável em duas rodadas consecutivas.

### Push e consentimento

- Sem opt-in: recuperação, anual e novidades são suprimidos; aviso transacional continua.
- Opt-out promocional não desativa respostas e sessões; “parar” no WhatsApp e `winback_opted_out_at` continuam respeitados.
- Dispositivo ausente, desativado, em primeiro plano, token `UNREGISTERED` e falha genérica gravam motivos distintos.
- `winback_product_news`: somente D30–D60, uma tentativa, sem desconto, sem oferta e sem fallback; fora da janela ou com opt-out, zero envio.

### Convite no app

- Convite válido abre o mesmo código; convite expirado, pago ou incompatível abre planos; a verificação não cria oferta.
- Web e Android mantêm o pagamento externo; iOS não recebe merchandising enquanto a conformidade não estiver resolvida.
- Conferência em computador e celular, sem chamadas de cobrança ou envios reais durante os testes de interface.

## 6. Ordem de ativação e critérios de conclusão

1. Implantar primeiro as guardas que impedem novos loops e pushes sem consentimento.
2. Reconciliar o histórico em modo de inspeção e só depois executar a limpeza de duplicatas, sem fila retroativa.
3. Rodar testes e uma inspeção dry-run; ativar a recuperação somente quando duas rodadas não criarem duplicatas.
4. Publicar as telas de convite e preferências depois da validação no app web e Android.
5. Ativar o push de novidades somente para quem tiver opt-in comprovado.
6. Tratar iOS como etapa bloqueada até comprovar push nativo e a configuração comercial escolhida.

A conclusão exigirá registros de envio real apenas em uma validação controlada e autorizada, sem usar a base histórica como teste. Nenhuma publicação, cobrança ou disparo está autorizado por este plano.
