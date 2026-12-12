# Recuperação de clientes: versão enxuta

## Objetivo e limites

Executar somente os cinco pontos aprovados: correção mínima do laço PIX, reutilização do convite válido no aviso de assinatura inativa, controle para desligar ofertas e novidades, um push único para “Não gostei do serviço” e registro do motivo de pushes não enviados.

Acrescentar a régua pós-D30: domingos às 20h30 BRT com cadência adaptativa, resgate único Lite no D60 e campanha sazonal de janeiro. As demais partes aprovadas permanecem inalteradas.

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

## 6. Régua pós-D30: domingos, D60 e janeiro

### Situação confirmada

O agendamento gerenciado existente executa somente `mode: daily`, às 10h BRT. Não existe agendamento semanal. O código tem um ramo semanal, mas exige domingo às 20h e cria uma `retention_offer` antes de enviar; seus quatro textos atuais não são os quatro do plano de 01/12. Portanto, a nova fase exige corrigir esse ramo e criar o agendamento, não apenas ativá-lo como está.

### D31 em diante — domingo às 20h30 BRT

1. Enviar somente push, sem preço, desconto, WhatsApp ou criação de `retention_offer`. Abrir `/meu-espaco?tab=conversar&open=1`, sem preencher mensagem ou modificar a conversa e suas regras de acesso. O convite válido no aviso de assinatura inativa continua sendo a porta comercial já aprovada.
2. Rotacionar os quatro textos recuperados do plano de 01/12, sem repetir o mesmo em dois envios consecutivos:
   - “A cabeça já tá na segunda-feira? Dá uma respirada aqui.”
   - “Coloque os pensamentos da semana no lugar antes de dormir.”
   - “Que tal encerrar o domingo com a cabeça mais tranquila?”
   - “Muita coisa pra resolver amanhã? Desabafe em 2 minutos.”
3. Iniciar na cadência semanal. Contar somente pushes dessa régua efetivamente aceitos para envio, não ausências de dispositivo, falhas ou supressões. Se nenhum dos últimos oito pushes tiver abertura registrada, passar a mensal: primeira oportunidade de domingo após um mês do último envio, sempre às 20h30 BRT. A abertura de um push dessa régua volta à cadência semanal; ausência de abertura mantém a mensal. Não misturar os pushes de anual, D60 ou novidades nessa contagem.
4. Usar as entregas e aberturas já registradas para calcular a cadência, com chave única por usuário, cancelamento e data de envio. Revalidar cancelamento, pagamento e opt-out antes de enviar; quem reativou deixa a régua.
5. Excluir `not_satisfied`, que terá somente seu push próprio de novidades. Respeitar “Ofertas e novidades”, `winback_opted_out_at`, “parar”, silêncio noturno e personalização existentes.

### D60 — resgate único com Lite

1. Acrescentar um marco D60 à execução diária existente, uma vez por cancelamento e sem retrodisparar para toda a base com mais de 60 dias. Se uma proteção temporária adiar o marco, preservar uma tarefa limitada ao convite ainda válido, sem reiniciar o resgate.
2. Ofertar somente **Lite R$ 19,90/mês**. Não usar Base R$ 9,90 no winback: Base permanece exclusivo da retenção durante o cancelamento.
3. Criar ou reutilizar uma única oferta Lite rastreável e abrir seu código em `/reativar`. A abertura segue o fluxo PIX/cartão já existente, sem novo cadastro.
4. Push para quem tem aparelho habilitado. WhatsApp somente para quem não tem push disponível, nunca por ausência de abertura após 48 horas. Falha transitória de entrega ou o usuário desligar “Ofertas e novidades” não autoriza WhatsApp adicional; o controle continua exclusivo de push, e “parar”/opt-out de retorno bloqueia ambos os canais.
5. Evitar sobreposição com o domingo: o resgate comercial ocupa a oportunidade de contato daquele dia, sem empilhar outro push semanal. As proteções contra pagamento e cancelamento de contato são revalidadas na execução.

### Janeiro — campanha sazonal

1. Criar uma única campanha de virada de ano por janeiro, com janela proposta de 1 a 7 de janeiro BRT, integrada ao executor diário. Não incluir Setembro Amarelo, Black Friday ou outros eventos neste escopo.
2. Somente push para cancelados elegíveis a partir de D31. Não enviar WhatsApp sazonal para ninguém. Respeitar “parar”, opt-out de retorno e “Ofertas e novidades”.
3. Usar convite de retorno válido e condições comerciais já existentes, sem inventar desconto anual, Base ou promessa nova. Reutilizar a oferta quando aplicável e não duplicar contato com D60 ou domingo na mesma data.
4. Excluir `not_satisfied`. Manter a campanha separada da cadência adaptativa: um disparo sazonal não reinicia sozinho a contagem dos oito domingos.

### Agendamento e guarda dos dados

1. Criar um único agendamento gerenciado semanal, `30 23 * * 0` UTC, equivalente a domingo 20h30 BRT, chamando `winback-canceled-users` em modo semanal. Corrigir a validação de horário do handler para 20h30, mantendo autenticação gerenciada. D60 e janeiro reutilizam o diário existente; não criar novos crons para esses marcos.
2. A escolha semanal/mensal acontece dentro desse executor; clientes mensais não recebem mensagem nos domingos intermediários. Falha do cron não deve provocar recuperação em massa dos domingos perdidos.
   - Nenhum WhatsApp de convite de volta será enviado após D90, inclusive fallback pendente de convite anterior. Revalidar o tempo desde o fim do acesso no momento do envio, em todos os caminhos de winback. Essa restrição não altera as mensagens independentes de recuperação de pagamento PIX.
3. Preservar a política existente: conteúdo até 12 meses após o cancelamento atual, identidade e pagamentos até cinco anos, com exclusão a pedido e anonimização conforme suas regras. A régua não prolonga esses prazos nem recria conteúdo apagado.
4. Nunca dizer que histórico, reflexões ou conversas estão salvos quando já foram apagados. Nos textos e aviso de assinatura inativa, mostrar essa afirmação somente com confirmação do estado real de guarda; sem comprovação, usar texto neutro sem promessa de preservação. Pessoas excluídas, anonimizadas ou sem canal válido não entram no envio.

## Verificação e ativação da versão completa

### Testes obrigatórios

- Mandato autorizado e depois rejeitado/cancelado: uma oferta, sem recriação nas duas auditorias seguintes; pagamento posterior seguido de outra falha permite nova recuperação.
- Deduplicação comprovada para `pending`, `executing`, `completed`, `executed` e `canceled`, inclusive com auditorias concorrentes, limitada às tarefas posteriores ao último pagamento confirmado do mesmo mandato. Carimbo `reauth_notified_at` anterior ao pagamento não bloqueia nova falha; pagamento de outro mandato não reinicia a régua.
- Preservar as proteções dos testes de `b265086d`: outro dono, cartão, substituto e cobertura paga bloqueiam a ação. Mandato cancelado continua sem permissão de débito; somente a oferta específica e sua conclusão local protegida têm a exceção estreita.
- Cancelamento voluntário nunca entra na exceção; limpeza gera zero envios imediatos e deixa uma única régua corrigida por mandato do laço, com uma oferta e encerramento normal agendado. Testar especificamente os dois perfis ativos com acesso vencido, evitando estado sem continuidade. Regularização anterior ao envio cancela a tarefa única.
- Consulta do banner não cria oferta; convite válido reutiliza o mesmo código e convite inválido abre planos.
- Controle desligado suprime somente pushes promocionais de `winback`, anual e novidades, sem alterar WhatsApp, recuperação de pagamento PIX ou avisos de serviço; controle nunca alterado permanece permitido. Desligar o push não cria WhatsApp adicional.
- Novidades somente em D30–D60, uma tentativa, sem desconto e sem WhatsApp; motivos de não envio ficam registrados corretamente.
- Domingo somente a partir de D31, às 20h30 BRT, sem preço, WhatsApp ou `retention_offer`; rotação dos quatro textos e abertura da conversa sem alteração da AURA.
- Oito pushes de domingo enviados sem abertura passam a mensal; uma abertura retorna ao semanal. Falhas/supressões não contam, nem pushes de outras réguas; pagamento e opt-out interrompem os envios.
- D60 uma única vez por cancelamento, somente Lite; WhatsApp apenas na ausência de push disponível, sem fallback por 48 horas ou por desligamento promocional. Janeiro uma campanha por ano entre 1 e 7 de janeiro BRT, exclusivamente por push, sem WhatsApp sazonal para ninguém; sem sobreposição diária e sem Base.
- Após D90, zero WhatsApp de convite de volta, inclusive fallback de convite anterior; os pushes continuam conforme a cadência aprovada.
- `not_satisfied` fica fora de domingo, D60 e janeiro. Guarda apagada nunca produz promessa de histórico salvo; a nova régua não altera a limpeza.
- Agendamento semanal autenticado no horário correto; não recuperar em massa domingos ou marcos antigos que nunca rodaram.

### Ordem segura

1. Implantar as guardas e a deduplicação antes de qualquer limpeza.
2. Inspecionar e cancelar as duplicatas, preservando uma única régua corrigida para cada um dos três mandatos, sem enviar mensagens durante a limpeza e sem repetir ofertas históricas.
3. Rodar testes e duas inspeções dry-run, exigindo quantidade estável de tarefas.
4. Validar em computador e celular o banner, o controle e a entrega de novidades com dados controlados.
5. Após aprovação e verificação, deixar a régua corrigida dos três mandatos executar uma vez para cada um, com uma oferta e encerramento normal se não regularizarem. Não fazer disparo em massa ou reproduzir as tarefas históricas; os demais envios seguem somente suas regras normais.
6. Depois dos testes da fase pós-D30, criar o agendamento semanal e habilitar D60/janeiro no diário, sem disparo imediato à base nem recuperação dos envios históricos perdidos.
