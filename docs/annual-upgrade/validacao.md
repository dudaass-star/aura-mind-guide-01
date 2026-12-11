# Incentivo anual — escopo aplicado e validação

## Entrega

- Cartão discreto no Início por 48 horas e incentivo em Gerenciar assinatura, com abertura do plano atual já no ciclo anual.
- Preços existentes preservados: Essencial R$ 9,90/mês, total R$ 118,80/ano, economia R$ 240 (67%); Direção R$ 16,90/mês, total R$ 202,80/ano, economia R$ 396 (66%); Transformação R$ 26,90/mês, total R$ 322,80/ano, economia R$ 636 (66%). Sem parcelamento em 12x e sem urgência falsa.
- A troca continua no fluxo financeiro existente. A conversa, o agendamento pós-sessão, Hoje e os caminhos de cancelamento não recebem ofertas.
- Não foi criada Central de Notificações. O push não tem fallback para WhatsApp.

## Público e momentos

O serviço exige plano cheio mensal ativo, validade futura, contrato vigente e pagamento mensal cheio comprovado. A elegibilidade só começa após a segunda mensalidade cheia ou 30 dias da primeira. Demos, degustação/entrada semanal, planos de retenção, outros ciclos, falha de pagamento posterior ao último pagamento e retenção nos últimos 30 dias ficam excluídos.

A prova financeira reutiliza o livro-razão existente. No cartão, o contrato vem da última foto do provedor e a foto não pode ter mais de 48 horas; a confirmação financeira da troca continua no provedor, pelo fluxo existente. Sem evidência suficiente, não há incentivo automático.

- Momento quente: avaliação explícita 4–5 estrelas, conclusão de uma prática ou conclusão validada de uma Jornada. O conteúdo clínico, a nota do avaliador clínico e o texto das conversas não são usados para vender.
- Momento frio: marcos de 30/90/180/365/730 dias da primeira mensalidade cheia, ou Ano Novo (1–7 de janeiro), com atividade em até 12 dias e encontro concluído no ciclo pago atual. Não há mensagem na véspera da renovação, em relatório mensal ou em campanhas de saúde mental.
- O push posterior à avaliação fica programado para 45 minutos após o sinal. Silêncio 22h–08h BRT, DND, sessão em andamento e limite diário de notificação não urgente adiam a entrega.
- O serviço revalida plano, cobertura, atividade e dispensa antes de reservar o envio.

## Cadência e privacidade

Ofertas e dispensas são registradas por cliente no Lovable Cloud, sem depender do aparelho. A primeira dispensa silencia por 21 dias; a segunda, por 90. A reserva de envio é transacional: intervalo mínimo de 21 dias e máximo de um push por ciclo mensal pago. Falha de configuração ou ausência de aparelhos não vira entrega fictícia nem WhatsApp.

As novas tabelas e operações são exclusivas do serviço. A identidade vem do JWT validado no servidor. A rotina de campanha só aceita a credencial do agendador; um JWT comum não executa a varredura.

## PIX e Android

A troca mensal→anual guarda o mandato de origem e o período pago. A primeira ativação soma um ano à data posterior entre pagamento e validade já paga, guardando o resultado antes de atualizar o perfil. Replays reaplicam esse mesmo resultado; renovações posteriores mantêm o cálculo comum.

O mandato anterior só é aposentado na aprovação do novo. Primeiro ele é marcado como substituído para não afetar mais o perfil; somente uma confirmação remota marca CANCELADA. Falhas mantêm um erro explícito e são retomadas pela auditoria existente, com conferência do vínculo e da aprovação do sucessor.

No Android, links de plano mantêm a intenção anual e a atribuição, abrindo o site fora do aplicativo. A alteração do código Android depende da próxima versão empacotada para chegar a instalações existentes; aparelho real e pacote de loja não foram validados nesta entrega.

## Verificações realizadas

- 53 testes Bun, 157 asserções: público, 12 dias, marcos neutros, silêncio/DND, 21/90 dias, envio único por ciclo, revalidação, ausência de WhatsApp, textos por plano, preservação/replay dos dias e ativação real com rede simulada.
- Cadência executada na base em subtransação com registros próprios de teste: 48 horas, 45 minutos, criação idempotente, reserva única, limite por ciclo, intervalo de 21 dias e dispensas 21/90. A verificação recusaria uma cadência real preexistente. Todos os registros de teste foram desfeitos.
- Serviço publicado: OPTIONS/CORS 200, anônimo/JWT inválido 401, consulta somente-leitura com JWT real 200, campanha com JWT comum 401. A consulta não criou ofertas.
- Navegador autenticado com clientes fictícios e ações interceptadas: Início, Gerenciar assinatura, anual pré-selecionado, total e confirmação, dispensa/recarga, três planos, 1280/393/320px, sem transbordamento nem erro de página. Nenhuma troca foi confirmada.
- `deno check --node-modules-dir=none --no-lock` passou nos sete serviços alterados. O código do site recebeu build OK.

## Ativação e limites da validação

Foram implantados apenas os serviços envolvidos. A rotina gerenciada `annual-upgrade-daily-managed` (29954), às 11h BRT, está ativa, com lotes pequenos e continuidade no executor existente. A primeira rodada está prevista para 12/12/2026; não houve varredura manual, push real nem compra de teste.

As telas não foram publicadas nesta entrega. A primeira execução da rotina, a entrega física de push e o comportamento de uma compra real permanecem não verificados. A versão Android instalada depende de novo empacotamento e validação em aparelho.

## Correções aprovadas em 11/12, após revisão

- Reserva PIX: QR válido reutilizado; expirado não pago libera somente a chave, com atualização condicional. Troca posterior pode liberar a chave do próprio contrato vigente sem cancelar o mandato nem apagar pagamento. QR incompatível ainda válido é recusado; tentativa financeira em reconciliação preserva os identificadores. Origem da troca vem do contrato vivo, não de QR abandonado recente.
- Confirmação anual: total à vista, 12 meses, renovação pelo total anual e cancelamento sem multa com acesso até o fim do período pago; sem destaque espontâneo de garantia/estorno.
- Migração 0065: prática exige três conclusões de orações/meditações combinadas em 30 dias e uma na última hora. Jornada permanece separada. Recuperação pendente só bloqueia quando pertence ao mandato atual, não substituído. Consulta real identificou 12 clientes nessa condição; o total amplo de 13 incluía um caso fora desse vínculo.
- 33 testes Bun e 123 asserções passaram, incluindo o bloco real de reserva. `deno check` da função PIX passou. Sete casos SQL reproduziram a expressão pura aplicada de prática, sete casos verificaram vínculos de recuperação. A execução direta da função privada pela ferramenta de leitura foi recusada, como esperado; nenhuma permissão foi ampliada para testar.
- Navegador autenticado com pessoas fictícias e rede interceptada: PIX, texto completo, controles, Início, assinatura, dispensa e três planos em 1280/393/320px, sem transbordamento nem erro de página. Nenhuma troca confirmada, cobrança ou envio. A função PIX foi implantada; chamada com token fictício retornou 400 antes do provedor.
- Nenhuma oferta anual existia na consulta, portanto não havia oferta legada de prática a suprimir. Performance e classificação de entrada permanecem fora deste ajuste. Sem publicação das telas, compra real ou teste em aparelho Android.

## Retentativas e mensagens — revisão complementar de 11/12

- Migração 0066 inclui recuperação silenciosa e confirmação de retentativa, junto às etapas finais, em estado pendente/em execução e vinculadas ao mandato atual não substituído. Não altera acesso, retentativas ou pagamentos.
- Troca de plano repassa apenas avisos PIX revisados e mantém o status; resposta inesperada orienta suporte no App, sem WhatsApp nem promessa de resolução imediata. A tela lê o JSON da resposta de erro antes do texto genérico da biblioteca.
- Proteção adicional da função afetada: JWT válido e identidade igual à solicitada, antes de consultas privilegiadas. Anônimo, token inválido e conta divergente exercitados nos testes; token inválido recusado também na função implantada com HTTP401.
- 41 testes Bun/151 asserções, 13 casos SQL e deno check passaram. Definição efetiva conferida via pg_proc. Build OK. Aviso 409 conferido na tela em 1280/393px e fallback 502 pelo suporte no App com todas as operações interceptadas.
- Sem geração de QR, cobrança, envio de mensagem ou publicação. Compra real, push real, Android em aparelho e primeira rodada automática permanecem com os limites anteriores.
