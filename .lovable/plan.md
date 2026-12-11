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

Confirmado no código: Indicadores inicia análises mesmo com seus detalhes fechados; `admin-messages` busca todos os perfis e faz três consultas por pessoa; Clientes percorre perfis em lotes de 1.000 antes de paginar visualmente 20. Recuperação já pagina 50; suporte limita 200 sem paginação real. Previsão descarta cache ao desmontar.

Banco: `admin_billing_provider_snapshots`, 5.988 leituras amplas, média 312 ms/máximo 7,23 s; `admin_ai_usage_aggregates`, 1.923 chamadas, 835 ms/6,54 s; Previsão, 22 chamadas, 4,12 s/6,37 s. São estatísticas acumuladas; registrar janela/reset no lote 1. Não somar médias de consultas concorrentes.

O job 93 está ativo a cada cinco minutos: até 288 partidas e 1.440 cálculos/dia. Últimas fotos: 17–73 s por janela, cinco janelas em paralelo. Isso não mede CPU. `admin_metrics_daily` tem apenas pagantes/contratos/receita, duas datas; não é foto do painel inteiro. `admin_page_metrics_daily` tem 289 linhas desde 01/09 até 10/12; tabela versionada vazia. Fotos auditadas têm RLS admin. Filtros personalizados podem cair no cálculo ao vivo.

## 3. Medição completa: primeiro lote obrigatório

Completar três aberturas sem cache e três reaberturas por tela/aba, sequencialmente: estrutura, primeiro número, último bloco, erros, chamadas, bytes e linhas. Separar autorização, SQL, função, API externa e apresentação pelos registros disponíveis.

Cobrir seis abas de Indicadores, `meta-insights`, `admin_billing_retention_conversion`, PIX/disputas somente leitura; recuperação “Precisa de humano”, conversas, suporte, clientes, sessões e Movimento. Completar Conhecimento, Perguntas sem cobertura, Templates, E-mails, Meditações, Instâncias, Configurações, Instagram, Testes e popup. Seus caminhos foram localizados, mas os tempos restantes não foram medidos. Inspecionar efeitos automáticos antes de abrir; não disparar saúde, sincronização, envio ou IA para medir.

Entrega: matriz por tela, orçamento das fotos e ordem ajustada. Prioridade inicial segue pedido e demora medida; frequência real de uso ainda não foi comprovada.

## 4. Arquitetura proposta

```text
Fontes e regras atuais
        ↓ uma execução diária autorizada
Cálculos administrativos → validação → fotos agregadas
                                        ↓ leitura pequena
Admin → cache compartilhado → números + data da atualização

Filas → consultas paginadas ao vivo → ações e atualização existentes
```

### Dados e igualdade

Uma tabela comum de fotos, chave por conjunto/versão/data BRT/período exato; resultado agregado, cálculo, atualização das fontes, cobertura e duração. Reutilizar históricos existentes quando suficientes. Conjuntos: negócio, uso/custos, churn mensal, diagnóstico precoce, degustação, funil/Meta, conversão de cobrança/retenção, recuperação e Previsão.

Não copiar respostas inteiras: algumas incluem pessoas. Fotos sem nomes, contatos, IDs de pessoas/checkout, textos ou URLs livres. A cópia de provedores existente não é uma foto anônima.

Preservar filtros atuais até 366 dias. Receita pode somar dias; pessoas únicas, cancelamento prevalecente e coortes NÃO. Lote 1 fecha resultados exatos por intervalo ou resumos anônimos suficientes, sem consultar eventos/pessoas na abertura. Não chamar milhares de vezes os handlers completos nem tirar média de taxas. Medir tamanho/custo antes da migração. Se cobertura personalizada não couber, parar para decisão do dono; não remover filtro, aproximar ou voltar silenciosamente ao cálculo ao vivo.

Reutilizar regras atuais; diagnóstico precoce não vira churn mensal. Igualdade por campo com mesmas fontes congeladas e instante de observação: contagens exatas e precisão monetária atual. Meta/Stripe mostram horário da fonte. Comparar cálculos em instantes diferentes pode refletir pagamentos novos, não erro.

Leitura só admin; escrita serviço autorizado; negar anônimo/usuário comum. Validar formato/versão. Gravação atômica por conjunto, execução sem sobreposição e falhas isoladas. Conservar última foto boa; mostrar “atualizado em DD/MM HH:MM”, BRT, e atraso. Sem foto: “não informado”, nunca zero ou cálculo automático.

Documentar em `docs/admin/politica-dados.md`: somente agregados, guarda indefinida, fora da limpeza pessoal, job 29255 intacto. Logs sem dados pessoais.

## 5. Tela e operação

Cache em memória compartilhado por admin/conjunto/versão/período, limpo no logout/troca de conta; reabrir usa cache e verifica atualização por leitura pequena. Sem dados pessoais persistidos no navegador nem pré-carga de todo o admin. Esqueleto por cartão; uma métrica não bloqueia menu, filtros ou filas. “Atualizar” relê foto, não recalcula. Reduzir verificações redundantes de autorização sem enfraquecer servidor/RLS.

Previsão: trocar apenas leitura da base em `src/lib/forecast/source.ts`; preservar motor, adaptador e simulações. Custos/gastos administrativos continuam vivos/editáveis e invalidam só seu cache. Mostrar idade da base e de cada fonte.

Operação: colunas necessárias, filtros/ordenação globais no servidor, páginas de 20–50 e mensagens progressivas. Última mensagem/contadores agrupados para a página, não três buscas por cliente. Recuperação não carrega conversas da Aura; conversão diária independente da fila. Examinar índices/plano antes de propor índice. Suporte e clientes mantêm ações, busca e atualização viva.

Disputas continuam vivas; `woovi-dispute-defense`/`DisputasPixPanel` só leitura na auditoria. Gargalo dentro deles exige escopo separado, não alteração neste trabalho.

## 6. Rotinas propostas — nenhuma autorizada agora

| Rotina | Proposta / horário UTC (BRT) | Duração e custo esperado |
|---|---|---|
| Nova atualização analítica consolidada | Uma vez/dia, 03:38 (00:38), somente após OK explícito | Orçamento inicial 2–5 min, ainda a medir; Previsão 4–7 s, negócio 13–14 s por período observado. Demais conjuntos/intervalos precisam de orçamento no lote 1. Poucos conjuntos em paralelo, sem cinco varreduras concorrentes repetidas |
| Job 93 existente | Depois do lote 4 de origem das vendas, integrar sua tarefa à execução diária e alterar de 5 min para diária, ou substituí-lo após teste de compatibilidade | Elimina partidas repetidas; até 288→1 por dia. Não é promessa de igual redução de créditos ou CPU |
| Job 29255 | Manter 06:00 (03:00), corpo e frequência intactos | Nenhuma mudança; rotina analítica termina antes de 05:30 UTC e não inicia nova etapa próxima da limpeza |
| Job 1840, `admin-billing-refresh-6h` | Só auditar: apesar do nome, está a cada 15 min | Não mudar: pode alimentar outras necessidades. Mapear consumidores antes de qualquer proposta separada |

Um único agendamento novo, não um por tela. Piloto pode ligar só Previsão com OK específico. Job 93 só muda após origem das vendas e autorização específica; veio sem metadados gerenciados, portanto preservar autenticação, sem trocar segredo cegamente. Não manter dois responsáveis pelo mesmo conjunto. Confirmar dependências e primeira execução completa antes de reduzir frequência. Preservar hoje/ontem, revisão histórica e versões aprovadas.

Foto pode ficar cerca de 24 h defasada; pagamentos tardios/coortes atualizam na próxima rodada. Nunca usar foto para decidir atendimento. Frequência menor reduz trabalho recorrente, mas não garante mesma redução de créditos.

## 7. Botão “atualizar agora”

Não incluir recálculo manual. Pró: recuperar após incidente. Contras: custo imprevisível, concorrência e espera longa. Padrão: “reler foto”. Se solicitado depois, operação admin autenticada/assíncrona, sem concorrência e sem bloquear tela; fora destes lotes.

## 8. Lotes, pausas e estimativas

| Lote | Entrega | Esforço | Créditos estimados de implementação |
|---|---|---:|---:|
| 1 | Completar medições; fechar filtros não aditivos, orçamento diário, dependências e aprovação dos horários | 4–6 h | 8–14 |
| 2 | Piloto Previsão: estrutura comum, acesso, igualdade, primeira foto autorizada e leitura/cache. Sem peças de origem das vendas | 5–7 h | 12–20 |
| 3 | Recuperação/conversas, clientes e suporte ao vivo: consultas/paginação e carregamento por aba; ajustes leves de sessões | 6–9 h | 14–24 |
| 4 | APÓS origem das vendas lote 4: Indicadores/negócio/churn/uso, integração das fotos existentes e cron 93, somente se autorizado | 7–10 h | 18–30 |
| 5 | Degustação, conversões de cobrança/recuperação, funil/Meta e demais leituras do inventário; separar resumo e operação | 5–8 h | 12–22 |
| 6 | Comparação integrada, acessos, falha/atraso, visual 1280/393/320, documentação e conferência final | 3–5 h | 6–10 |

Total provisório: 30–45 h e 70–120 créditos de implementação, não orçamento garantido nem conversão horas→créditos. Reestimar após lote 1 e parar ao exceder faixa acordada. Uma estrutura comum, no máximo duas migrações planejadas: estrutura/acesso; índices somente se comprovados. Sem dezenas de tentativas.

Funcionamento separado: entre 05/12 e 11/12 parcial, pedidos registrados do projeto inteiro: banco 15,46 créditos, rede 19,45, funções 0,63. Não atribuídos ao admin; economia ainda não comprovada. Menos varreduras/bytes reduzem trabalho, não necessariamente horas da instância ou cobrança.

Cada lote para com tempos antes/depois, igualdade, acessos e rotinas ligadas. Migração/implantação atingem o Cloud compartilhado mesmo sem publicar; exigem autorização correspondente. Desligamento: parar só rotina nova, manter última foto com aviso; não restaurar cálculo pesado na abertura sem decisão.

## 9. Coordenação e conferência final

Até concluir origem das vendas lote 4, não tocar: `admin-engagement-metrics-snapshot`, `admin-page-metrics`, `admin-page-history`, `admin-page-rates`, `ConversionTab` e helpers de gravação. Depois reler versão final e preservar v1/v2, marcos e regras. Piloto Previsão e filas são independentes.

Testar igualdade dos intervalos/conjuntos, pessoas únicas, cancelamento prevalecente, coortes, datas BRT, precisão e pagamentos tardios; acesso, ausência de dados pessoais, falha/atraso/idempotência. Testes locais sem rede, tipos e compilação; navegador em 1280/393/320 comprova cache, filas e nenhuma chamada pesada ao abrir/trocar filtros. Sem pagamentos/envios/IA reais.

Intocáveis: pagamentos, webhooks, aura-agent, aura-tts, micro-agentes, prompts, `system_config.ai_model`, templates e defesa/painel de disputas. Definições e churn intactos. Conferência final, sem publicação automática.
