# Recuperação de clientes: versão enxuta

## Objetivo e limites

Executar somente os cinco pontos aprovados: correção mínima do laço PIX, reutilização do convite válido no aviso de assinatura inativa, controle para desligar ofertas e novidades, um push único para “Não gostei do serviço” e registro do motivo de pushes não enviados.

Não mexer na conversa da AURA, agentes, prompts ou metodologia. Não criar estrutura de episódios, não implantar opt-in obrigatório e não iniciar trabalho de iPhone nesta etapa. A limpeza não enviará mensagens nem fará cobranças; nos três mandatos do laço, preservará uma única régua corrigida para execução posterior, sem repetir as tarefas históricas.

## 1. Correção mínima do laço PIX

### Causa confirmada

A auditoria classifica pela situação atual do mandato. Quando ele foi autorizado e depois ficou `REJEITADA` ou `CANCELADA`, a tarefa recebe a origem `mandate_never_authorized`. O executor rejeita essa tarefa porque sua guarda não aceita esses estados, e a auditoria volta a criá-la porque:

- a deduplicação não considera `executed` nem `canceled`;
- esse caminho não grava `reauth_notified_at`;
- três mandatos chegaram a concentrar 431 tarefas, duas com 194 criações cada, sem envio correspondente.

### Correção

1. Classificar corretamente quem tem `mandate_approved_at` e depois perdeu o mandato como “autorizou e depois perdeu o mandato”, separado de quem nunca autorizou.
2. Incluir `executed` e `canceled` na deduplicação de todas as aberturas de `woovi_recovery_offer`, além dos estados já verificados, **somente para tarefas criadas depois do último pagamento confirmado do mesmo mandato**. Um pagamento posterior torna as tarefas da falha anterior inelegíveis para essa deduplicação; uma nova falha poderá ter sua própria recuperação. Na ausência de pagamento confirmado, considerar o histórico desde a criação do mandato. Usar a data efetiva do pagamento comprovado, não a data de reconciliação nem pagamento de outro contrato.
3. Ao abrir a recuperação, marcar o mandato como tratado usando o campo existente `reauth_notified_at`, sem criar episódios ou outra estrutura paralela. Esse carimbo só bloqueia uma nova abertura se também for posterior ao último pagamento confirmado do mandato. Um carimbo anterior ao pagamento não bloqueia uma falha nova. Aplicar a mesma fronteira temporal em todos os caminhos que abrem a recuperação e revalidar pagamento antes de executar tarefas antigas.
4. Permitir `woovi_recovery_offer` para `REJEITADA`/`CANCELADA` somente na exceção explícita de reautorização após perda do mandato. A liberação continuará exigindo:
   - mandato pertencente ao perfil e ainda vigente como contrato atual, sem substituto;
   - `mandate_approved_at` comprovado;
   - gateway atual Woovi, nunca migração para cartão;
   - nenhum pagamento que já tenha regularizado o contrato;
   - ausência de cancelamento voluntário, considerando `canceling`, `canceled_by_user` e o feedback mais recente com ação de cancelamento.
5. Manter bloqueadas as operações técnicas de débito para mandato morto; a exceção permite a oferta de reautorização e sua continuidade até o encerramento local normal, com as guardas de identidade, contrato atual, pagamento e cancelamento voluntário preservadas. No encerramento, não tentar cancelar remotamente um mandato já cancelado/rejeitado; finalizar localmente somente se o acesso pago expirou e não houve regularização.
6. Preservar integralmente a proteção introduzida em `b265086d`: tarefa de contrato antigo não governa contrato novo, troca para cartão e mandato substituído continuam bloqueados, e o encerramento final só altera perfil Woovi cuja cobertura paga já expirou.
7. Nos três mandatos do laço, cancelar as duplicatas e preservar ou agendar **uma única tarefa corrigida de recuperação para cada mandato**, após revalidar as guardas. Não marcar como tratado sem deixar sua continuidade agendada. Cada um terá uma oferta de recuperação e depois o encerramento normal, sem reproduzir as centenas de tarefas anteriores. Para esses três casos, a tarefa única seguirá diretamente para o encerramento normal no prazo existente, sem criar um segundo envio de oferta. Os perfis ainda ativos com acesso vencido não poderão ficar sem tarefa de encerramento. Se houver pagamento, substituição ou cancelamento voluntário antes da execução, suprimir a recuperação conforme as guardas.

**Resultado:** uma falha nova gera no máximo uma recuperação por etapa desde o último pagamento confirmado; a auditoria seguinte não recria a tarefa cancelada ou executada daquela falha. Os três mandatos do laço recebem somente a régua única corrigida, com encerramento previsto se não regularizarem.

## 2. Convite válido no aviso de assinatura inativa

1. Adicionar ao `portal-retention-offer` uma ação de consulta somente de leitura, separada da ação que pode criar ofertas.
2. Buscar o convite de retorno mais recente do próprio usuário que esteja dentro da validade e em estado utilizável. Não reutilizar convite expirado, pago, aplicado, recusado, falho ou incompatível com o acesso atual.
3. No clique em “Reativar agora”:
   - havendo convite válido, abrir `/reativar?r=< código >` com o mesmo código;
   - não havendo, manter a lista geral de planos;
   - preservar “Ver todos os planos” como alternativa dentro do convite.
4. Reutilizar o código também no PIX e manter a fronteira de pagamento externo já existente nos aplicativos nativos atuais.
5. Registrar no evento do banner somente o destino (`offer` ou `plans`) e a origem da oferta. A simples verificação não poderá criar oferta nem registrar abertura comercial.

## 3. Controle “Ofertas e novidades”

1. Adicionar em `profiles` um campo nullable para a data em que o usuário desligou o push promocional. Valor vazio significa permitido; não haverá opt-in obrigatório nem bloqueio de quem nunca fez uma escolha.
2. Exibir nas configurações de notificações um único controle **“Ofertas e novidades”**, com descrição curta informando que reúne os pushes promocionais de convite de volta (`winback`), plano anual e novidades e pode ser desligado a qualquer momento.
3. O controle não solicitará permissão de sistema nem criará aparelho/token; ele somente guarda a preferência. A permissão e a ativação do dispositivo continuam sendo requisitos técnicos para qualquer push.
4. Quando desligado, suprimir **somente push promocional** de `winback`, incentivo anual e novidades. Não afetar WhatsApp nem mensagens de recuperação de pagamento PIX (`woovi_recovery_offer` e demais caminhos de cobrança/recuperação). Não converter a recusa do push promocional em novo WhatsApp; preservar apenas os envios de WhatsApp já previstos pela régua independente. Respostas, sessões, jornadas e demais avisos de serviço continuam inalterados.
5. `winback_opted_out_at` e a opção “Não quero receber convites de retorno” continuam bloqueando especificamente toda recuperação, inclusive WhatsApp.
6. Quando existir app de iPhone, o consentimento explícito e as exigências específicas da Apple serão revistos em etapa própria; não fazem parte desta versão.

## 4. Push único de novidades para “Não gostei do serviço”

1. Criar o tipo próprio `winback_product_news`, sem incluir esse segmento na régua comum de descontos.
2. Selecionar somente quem tiver feedback mais recente `not_satisfied`, cancelamento definitivo e fim de acesso entre D30 e D60, sem acesso pago vigente ou novo pagamento.
3. Respeitar `winback_opted_out_at`, o novo controle “Ofertas e novidades”, aparelho habilitado, silêncio noturno, personalização e ausência de interação nas últimas 24 horas.
4. Fazer uma única tentativa por cancelamento, com chave de idempotência baseada no fim do acesso. Falha ou token inválido não gerará nova tentativa nem WhatsApp.
5. Não criar oferta, não mostrar preço, não dar desconto e não usar urgência. A primeira mensagem apresentará as novas orações e abrirá o catálogo real em `/meu-espaco?tab=oracoes`.
6. Registrar somente métricas neutras de entrega e abertura, sem levar o motivo do cancelamento para a conversa da AURA.

## 5. Registrar por que cada push não foi enviado

Enriquecer os metadados da entrega antes de qualquer fallback, sem conteúdo emocional ou dados sensíveis:

- aparelhos encontrados, habilitados e aptos em segundo plano;
- `no_devices`, `app_visible`, `stale_devices`, `delivery_failed`, `not_configured` ou `not_entitled`;
- resposta do provedor e invalidação de token quando houver;
- motivo do novo controle promocional ou do opt-out de recuperação;
- tipo de fallback: `immediate` ou `after_48h`.

Isso preservará a distinção entre os 46 fallbacks imediatos e os 7 fallbacks posteriores encontrados na auditoria, sem precisar reconstruir o motivo a partir do estado atual dos aparelhos.

## Verificação e ativação

### Testes obrigatórios

- Mandato autorizado e depois rejeitado/cancelado: uma oferta, sem recriação nas duas auditorias seguintes; pagamento posterior seguido de outra falha permite nova recuperação.
- Deduplicação comprovada para `pending`, `executing`, `completed`, `executed` e `canceled`, inclusive com auditorias concorrentes, limitada às tarefas posteriores ao último pagamento confirmado do mesmo mandato. Carimbo `reauth_notified_at` anterior ao pagamento não bloqueia nova falha; pagamento de outro mandato não reinicia a régua.
- Preservar as proteções dos testes de `b265086d`: outro dono, cartão, substituto e cobertura paga bloqueiam a ação. Mandato cancelado continua sem permissão de débito; somente a oferta específica e sua conclusão local protegida têm a exceção estreita.
- Cancelamento voluntário nunca entra na exceção; limpeza gera zero envios imediatos e deixa uma única régua corrigida por mandato do laço, com uma oferta e encerramento normal agendado. Testar especificamente os dois perfis ativos com acesso vencido, evitando estado sem continuidade. Regularização anterior ao envio cancela a tarefa única.
- Consulta do banner não cria oferta; convite válido reutiliza o mesmo código e convite inválido abre planos.
- Controle desligado suprime somente pushes promocionais de `winback`, anual e novidades, sem alterar WhatsApp, recuperação de pagamento PIX ou avisos de serviço; controle nunca alterado permanece permitido. Desligar o push não cria WhatsApp adicional.
- Novidades somente em D30–D60, uma tentativa, sem desconto e sem WhatsApp; motivos de não envio ficam registrados corretamente.

### Ordem segura

1. Implantar as guardas e a deduplicação antes de qualquer limpeza.
2. Inspecionar e cancelar as duplicatas, preservando uma única régua corrigida para cada um dos três mandatos, sem enviar mensagens durante a limpeza e sem repetir ofertas históricas.
3. Rodar testes e duas inspeções dry-run, exigindo quantidade estável de tarefas.
4. Validar em computador e celular o banner, o controle e a entrega de novidades com dados controlados.
5. Após aprovação e verificação, deixar a régua corrigida dos três mandatos executar uma vez para cada um, com uma oferta e encerramento normal se não regularizarem. Não fazer disparo em massa ou reproduzir as tarefas históricas; os demais envios seguem somente suas regras normais.
