# Painel instantâneo

## 1. Objetivo e limites

Abrir o admin quase imediatamente, sem reconstruir indicadores na abertura. Análises recebem uma foto diária; atendimento, recuperação, suporte, disputas, clientes e sessões continuam ao vivo. Datas, fórmulas, exclusões, versões e churn permanecem iguais.

Agora: apenas plano e auditoria de leitura. Nenhum código, migração, implantação, alteração de rotina ou publicação. Execução posterior por lotes, cada um com autorização e pausa.

Metas de aceitação, não promessas: estrutura visível em até 500 ms numa navegação interna; números da foto em até 1 s no percentil 95; reabertura com cache em até 200 ms; primeira página operacional em até 1 s. Medir separadamente autenticação, rede, consulta e desenho da tela; primeira visita pode incluir download do aplicativo.

## 2. Auditoria já realizada

Leitura das telas, funções, SQL, políticas de acesso, memória, rotina de fotos e plano de origem das vendas. Aberturas com sessão admin em 1280×1800 na prévia, usando o Lovable Cloud real. Não acionados botões de envio, pagamento, defesa ou gravação. Tempos abaixo são amostras pequenas, não percentis nem medição do site publicado.

| Tela/bloco | Tempo observado | Fontes e trabalho dominante | Destino |
|---|---|---|---|
| Indicadores / Visão geral | estrutura 1,14 s; receita/churn 15,07 s | `admin-business-dashboard` atual/anterior: 13,10/13,45 s; `admin-monthly-churn`: 7,03 s; `admin-churn-diagnosis`: 6,06 s; `admin-engagement-metrics`: 0,95 s | Foto analítica |
| Previsão | base visível 5,87–8,83 s | `admin_forecast_baseline`: 4,52–6,38 s; custos/gastos: 0,17–0,28 s | Foto da base; custos/gastos continuam editáveis |
| Degustação | números 1,38–2,41 s | `admin-degustacao-metrics`: 0,73–1,77 s | Foto dos números; leads ao vivo |
| Recuperação | conversão 5,89 s | `admin_recovery_conversion`: 1,23–4,89 s; lista 0,10–0,20 s | Conversão diária; fila viva |
| Conversas carregadas junto da recuperação | requisição 12,07 s | `admin-messages?action=list`, embora outra aba esteja aberta | Operação leve e carregamento somente da aba aberta |
| Clientes | lista 2,36 s numa abertura | perfis + várias páginas de sessões/avaliações | Paginação no servidor |
| Suporte | lista concluída em cerca de 6,79 s | autorização perto de 4 s; tickets 2,39 s | Ao vivo; separar autorização/lista |
| Sessões | carregamento concluído em 1,47 s | sessões, perfis e análises: 0,17–0,20 s por leitura | Ao vivo |
| Movimento | estrutura/participantes perto de 1,07 s | membros, reconhecimentos, atribuições e resumo | Moderação viva; resumo analítico separado |

Clientes teve uma segunda abertura interrompida por 503 na verificação de autorização. Não atribuir esse erro à paginação nem considerá-lo corrigido. A saúde consultada mostrou memória 77%, conexões 34/60 e nenhum alerta recente de esgotamento; isso não comprova saturação nem justifica aumentar a instância agora.

Outras descobertas confirmadas:
- Indicadores inicia métricas, diagnóstico de churn, recuperação histórica e leitura de `meta_capi_log` mesmo sem abrir os respectivos detalhes.
- `admin-messages` busca todos os perfis e faz três consultas de mensagens por perfil. É trabalho proporcional ao total de clientes, não ao tamanho da primeira página.
- Clientes pagina visualmente 20 pessoas, mas primeiro percorre a base filtrada em blocos de 1.000, além de sessões/avaliações. Suporte limita 200 tickets, sem paginação real; recuperação já pagina 50, mas detalhes chegam a 500 mensagens.
- Previsão usa `gcTime: 0` e recarrega a cada montagem. Há cache compartilhado em outras partes, mas não cobre todos os caminhos.

### Banco e fotos existentes

Estatísticas acumuladas confirmadas: leitura ampla de `admin_billing_provider_snapshots`, 5.988 chamadas, média 312 ms/máximo 7,23 s; `admin_ai_usage_aggregates`, 1.923 chamadas, média 835 ms/máximo 6,54 s; Previsão, 22 chamadas, média 4,12 s/máximo 6,37 s. Não somar essas médias para obter tempo da tela; há consultas concorrentes. A janela/reset das estatísticas ainda precisa ser registrada no lote 1.

O job 93 está ativo a cada cinco minutos: até 288 partidas/dia e cinco cálculos por partida, até 1.440 cálculos/dia. As últimas fotos registram 17,04–73,01 s por janela. São tempos de cálculo, não consumo medido de CPU. O código dispara as cinco janelas em paralelo e depois grava os históricos.

`admin_metrics_daily` contém somente um resumo de pagantes/contratos/receita, não o painel completo: duas datas, 10 e 11/12. `admin_page_metrics_daily` tem 289 linhas desde 01/09 até 10/12; a tabela versionada está vazia. As quatro tabelas auditadas têm RLS e leitura admin. As janelas de `admin_metrics_snapshots` não cobrem todos os filtros personalizados: nesses casos a função pode calcular ao vivo. Existirem fotos não significa que todas as telas as utilizem.

## 3. Medição completa: primeiro lote obrigatório

Antes de implementar, completar o inventário com três aberturas sem cache e três reaberturas por tela/aba, sequencialmente, sem teste de carga. Registrar: estrutura, primeiro número, último bloco, erros, chamadas, duração, bytes e quantidade de linhas; separar consulta SQL, função, API externa e apresentação. Usar logs disponíveis, sem inferir duração interna pelo tempo de rede.

Cobrir todas as seis abas de Indicadores e seus detalhes: CheckoutFunnelPanel/`meta-insights`, cancelamentos/`admin_billing_retention_conversion`, PIX e disputas somente leitura. Completar recuperação no filtro “Precisa de humano”, conversas, suporte, clientes, sessões e Movimento. Não medir ações que enviem ou alterem dados.

Completar também Conhecimento do suporte (`support_knowledge_base`), Perguntas sem cobertura (`support_kb_gaps`, limite 100), Templates (`whatsapp_templates`), E-mails (`admin-preview-emails`), Meditações (catálogo/áudios), Instâncias (instâncias/logs), Configurações, Instagram (interações/configuração), Testes e prévia do popup. Para telas com efeito automático externo, inspecionar antes de abrir; não disparar saúde, sincronização, testes ou IA apenas para medir. Configurações/templates são leituras leves cacheáveis, não fotos diárias nem conteúdo a modificar.

Entrega: matriz por tela, tempos reais restantes e ordem ajustada. Não há evidência de frequência de uso para chamar uma tela de “mais usada”: a prioridade inicial segue o pedido do dono e a demora medida.

## 4. Arquitetura proposta

```text
Fontes e regras atuais
        ↓ uma execução diária autorizada
Cálculos administrativos → validação → fotos agregadas
                                        ↓ leitura pequena
Admin → cache compartilhado → números + data da atualização

Filas → consultas paginadas ao vivo → ações e atualização existentes
```

### Fotos e períodos: sem mudar a conta

Uma nova tabela comum de fotos analíticas, com chave por conjunto, versão, data BRT e período exato. Guardar somente resultado agregado validado, horário do cálculo, horário das fontes, cobertura e duração. Reutilizar os históricos diários existentes onde realmente atendem; não transformar o JSON atual de provedores, que inclui identidade, em foto pública de análise.

Conjuntos: negócio/receita, uso/custos, churn mensal, diagnóstico precoce, degustação, funil/Meta, conversão de cobrança/retenção, conversão de recuperação e base da Previsão. Não gravar nomes, contatos, IDs de pessoas/checkout, textos, URLs livres ou listas individuais. Validar o formato permitido; copiar integralmente respostas atuais seria inseguro porque várias misturam números com pessoas.

Preservar filtros de 7/30/90 dias, mês atual, meses anteriores e personalizado até 366 dias. Somar dias funciona para receita e contagens aditivas, NÃO para pessoas únicas, cancelamento prevalecente ou coortes.

O lote 1 deve fechar a solução exata desses filtros: resultados pré-calculados por intervalo ou resumos anônimos suficientes para reconstruir a mesma conta, sem acessar eventos/pessoas na abertura. Não executar milhares de chamadas completas, nem tirar média de taxas. Validar custo/tamanho da cobertura de intervalos antes de criar a tabela. Se um filtro exato não couber no orçamento diário, parar e apresentar a limitação ao dono; não retirar filtros, aproximar ou reintroduzir cálculo ao vivo silenciosamente. Esse é um bloqueio de arquitetura, não um detalhe a adiar para depois da tela.

Mesma lógica de hoje: reaproveitar calculadores atuais; não fundir diagnóstico precoce com churn mensal. Testes de igualdade por campo usando as mesmas fontes congeladas e o mesmo instante de observação; contagens exatas e valores monetários na precisão atual. Não comparar dois cálculos separados por pagamentos/alterações e chamar a diferença de erro da foto. Meta/Stripe devem indicar o horário da cópia de origem.

### Acesso, falha e guarda

Leitura só admin, escrita só serviço autorizado; negar anônimo e usuário comum. Fotos com versão incompatível não são apresentadas como atuais. Cada conjunto conclui independentemente: uma falha conserva sua última foto boa e não bloqueia os demais. Publicar cada resultado atomicamente; impedir duas execuções simultâneas. Mostrar “atualizado em DD/MM HH:MM”, BRT, e alerta discreto se houver atraso; sem foto, “não informado”, nunca zero nem cálculo automático.

Documentar em `docs/admin/politica-dados.md`: agregados sem dados pessoais, guarda histórica indefinida, fora da limpeza pessoal e sem alterar o job 29255. Logs apenas de conjunto, versão, duração e erro técnico, sem respostas pessoais.

## 5. Tela e operação

Cache em memória compartilhado entre telas, com chaves de admin/conjunto/versão/período; reaproveitar a foto enquanto válida. Verificar sua atualização com leitura pequena ao retornar, sem reconstruir indicadores. Limpar cache no logout/troca de conta. Sem dados pessoais persistidos no navegador e sem pré-carregar todas as páginas.

Esqueleto por cartão; menu, filtros e filas ficam utilizáveis. Uma métrica lenta ou indisponível não bloqueia a tela inteira. “Atualizar” passa a reler a foto, não a recalcular o negócio. Preservar ações operacionais e atualização em tempo real; reunir verificações redundantes de autorização sem enfraquecer validações do servidor/RLS.

Previsão: substituir somente a leitura da base em `src/lib/forecast/source.ts`; preservar motor, adaptador, simulações, metas e custos editáveis. Custos/gastos salvos continuam sendo lidos diretamente e invalidam apenas seu cache; não precisam esperar a madrugada. Mostrar idade da base e de cada fonte.

Operação: consultas com colunas necessárias, filtros e ordenação no servidor; páginas de 20–50 e histórico de mensagens carregado progressivamente. Última mensagem/contadores em consulta agrupada da página, não três buscas por cliente. Examinar plano de consulta e índices existentes antes de propor índice; somente os comprovadamente necessários, numa migração consolidada. Recuperação não deve carregar a lista completa de conversas da Aura; conversão diária fica independente da fila viva. Clientes preserva filtros e ordenação global, não só da página.

Disputas continuam vivas. `woovi-dispute-defense` e `DisputasPixPanel` são intocáveis: somente medir; se a lentidão estiver dentro deles, registrar e pedir escopo separado, sem alterar seu funcionamento neste trabalho.

## 6. Rotinas propostas — nenhuma autorizada agora

| Rotina | Proposta / horário UTC (BRT) | Duração e custo esperado |
|---|---|---|
| Nova atualização analítica consolidada | Uma vez/dia, 03:38 (00:38), somente após OK explícito | Orçamento inicial 2–5 min, ainda a medir; Previsão 4–7 s, negócio 13–14 s por período observado. Demais conjuntos/intervalos precisam de orçamento no lote 1. Poucos conjuntos em paralelo, sem cinco varreduras concorrentes repetidas |
| Job 93 existente | Depois do lote 4 de origem das vendas, integrar sua tarefa à execução diária e alterar de 5 min para diária, ou substituí-lo após teste de compatibilidade | Elimina partidas repetidas; até 288→1 por dia. Não é promessa de igual redução de créditos ou CPU |
| Job 29255 | Manter 06:00 (03:00), corpo e frequência intactos | Nenhuma mudança; rotina analítica termina antes de 05:30 UTC e não inicia nova etapa próxima da limpeza |
| Job 1840, `admin-billing-refresh-6h` | Só auditar: apesar do nome, está a cada 15 min | Não mudar: pode alimentar outras necessidades. Mapear consumidores antes de qualquer proposta separada |

A atualização nova é um único agendamento, sem um cron para cada tela. Antes da integração do job 93, o piloto de Previsão pode usar esse mesmo agendamento com somente esse conjunto, mas apenas com autorização específica. A alteração/substituição do 93 depende também de autorização específica; seu callback não veio com metadados de agendamento gerenciado. Preservar autenticação existente, sem troca cega de segredo.

Não manter dois responsáveis atualizando o mesmo conjunto. Confirmar primeiro uma execução diária completa e todas as dependências do 93 antes de reduzir sua frequência. Preservar revisão de hoje/ontem, históricos, versões e rotatividade histórica já aprovadas. A foto diária pode ficar até cerca de 24 h defasada; pagamentos tardios e turmas em observação atualizam na próxima rodada. Não usar foto para decidir ações operacionais.

## 7. Botão “atualizar agora”

Recomendação: NÃO incluir recálculo manual. Vantagem potencial: corrigir uma foto após incidente; desvantagens: custo imprevisível, concorrência com rotinas e retorno da espera longa. Manter apenas “reler foto”. Se o dono pedir depois, tratar como operação admin separada, autenticada, assíncrona, sem concorrência e sem bloquear a tela; não faz parte dos lotes abaixo.

## 8. Lotes, pausas e estimativas

| Lote | Entrega | Esforço | Créditos estimados de implementação |
|---|---|---:|---:|
| 1 | Completar medições; fechar filtros não aditivos, orçamento diário, dependências e aprovação dos horários | 4–6 h | 8–14 |
| 2 | Piloto Previsão: estrutura comum, acesso, igualdade, primeira foto autorizada e leitura/cache. Sem peças de origem das vendas | 5–7 h | 12–20 |
| 3 | Recuperação/conversas, clientes e suporte ao vivo: consultas/paginação e carregamento por aba; ajustes leves de sessões | 6–9 h | 14–24 |
| 4 | APÓS origem das vendas lote 4: Indicadores/negócio/churn/uso, integração das fotos existentes e cron 93, somente se autorizado | 7–10 h | 18–30 |
| 5 | Degustação, conversões de cobrança/recuperação, funil/Meta e demais leituras do inventário; separar resumo e operação | 5–8 h | 12–22 |
| 6 | Comparação integrada, acessos, falha/atraso, visual 1280/393/320, documentação e conferência final | 3–5 h | 6–10 |

Total provisório: 30–45 h e 70–120 créditos, não orçamento garantido nem conversão de horas em créditos. Reestimar após lote 1; parar ao exceder faixa acordada. Economia: uma estrutura de fotos e no máximo duas migrações consolidadas planejadas (estrutura/acesso; índices apenas se medidos), não dezenas de tentativas.

Créditos de funcionamento são separados: no intervalo consultado de 05/12 a 11/12 parcial, foram registrados pedidos de 15,46 créditos de banco, 19,45 de rede e 0,63 de funções no projeto inteiro. Não são custos atribuídos ao admin nem economia comprovada. Reduzir varreduras/bytes deve reduzir trabalho; economia financeira depende de medição posterior, não apenas de menos partidas do cron.

Pausar após cada lote com tempos antes/depois, igualdade, acessos, rotinas efetivamente ligadas e instrução para desligar. Implantação administrativa/migração atingem o Cloud compartilhado, mesmo sem publicar o site: exigem autorização no lote correspondente. Para desligar, parar só a rotina nova e manter a última foto com aviso; não religar cálculo pesado na abertura sem decisão explícita.

## 9. Coordenação e conferência final

Não tocar até concluir origem das vendas lote 4: `admin-engagement-metrics-snapshot`, `admin-page-metrics`, `admin-page-history`, `admin-page-rates`, `ConversionTab` e seus helpers de gravação. Depois, reler a versão final, preservar v1/v2, marcos de cobertura e regras; nenhuma alteração concorrente nessas peças.

Testes: igualdade dos conjuntos/intervalos, pessoas únicas, coortes, cancelamento prevalecente, arredondamento, datas BRT e pagamentos tardios; permissões; ausência de dados pessoais; atraso/falha/idempotência. Testes locais sem rede, tipos e compilação; navegador comprova ausência de chamadas pesadas ao abrir e troca de filtros, cache e listas vivas. Não executar envios, pagamentos ou IA real. Nada publicado sem aprovação.

Intocáveis: pagamentos, webhooks, aura-agent, aura-tts, micro-agentes, prompts, `system_config.ai_model`, templates e defesa/painel de disputas. Não mudar definições nem churn atual. A proposta termina em conferência, não publicação automática.
