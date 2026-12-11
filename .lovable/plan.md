# Painel instantâneo

## 1. Objetivo

Admin quase imediato, sem reconstruir análises ao abrir. Fotos diárias para indicadores; filas, suporte, clientes e disputas ao vivo. Fórmulas, filtros e churn intactos. Agora só plano: nenhuma migração, código, implantação, rotina alterada ou publicação.

Metas a validar: navegação interna/estrutura ≤500 ms; foto ≤1 s no percentil 95; reabertura em cache ≤200 ms; primeira página operacional ≤1 s. Separar autenticação, rede, consulta e desenho; primeira visita pode incluir download.

## 2. Auditoria já realizada

Auditoria de código/SQL/acessos/rotinas e aberturas com sessão admin, 1280×1800, na prévia ligada ao Cloud real. Sem acionar envios, pagamentos ou defesa. Amostras pequenas, não percentis nem tempos do site publicado.

| Tela | Tempo até conteúdo / chamadas medidas | Classificação |
|---|---|---|
| Visão geral | 15,07 s; `admin-business-dashboard` atual/anterior 13,10/13,45 s; churn mensal 7,03 s; diagnóstico 6,06 s; métricas 0,95 s | Foto |
| Previsão | 5,87–8,83 s; RPC 4,52–6,38 s; gastos/custos 0,17–0,28 s | Foto da base |
| Degustação | 1,38–2,41 s; função 0,73–1,77 s | Números foto, leads vivos |
| Recuperação | conversão 5,89 s; RPC 1,23–4,89 s; lista 0,10–0,20 s | Conversão foto, fila viva |
| Conversas carregadas junto | `admin-messages?action=list` 12,07 s | Viva, só aba aberta |
| Clientes | lista 2,36 s; múltiplas páginas de sessões/avaliações | Viva/paginada |
| Suporte | lista cerca de 6,79 s; autorização ~4 s; tickets 2,39 s | Viva |
| Sessões | 1,47 s; leituras 0,17–0,20 s | Viva |
| Movimento | estrutura/participantes ~1,07 s | Moderação viva; resumo separado |

Segunda abertura de Clientes falhou com 503 na autorização; causa ainda não confirmada. Saúde: memória 77%, conexões 34/60, sem alerta recente de esgotamento. Não há comprovação para recomendar aumentar instância.

Código confirmado: análises iniciam com detalhes fechados; conversas faz três consultas por perfil de toda a base; Clientes busca lotes de 1.000 antes de paginar 20 na tela; recuperação pagina 50; suporte limita 200 sem paginação real; Previsão descarta cache na saída.

Estatísticas acumuladas: leitura ampla de `admin_billing_provider_snapshots`, 5.988 chamadas, média/máximo 312 ms/7,23 s; `admin_ai_usage_aggregates`, 1.923, 835 ms/6,54 s; Previsão, 22, 4,12 s/6,37 s. Registrar janela/reset no lote 1; médias concorrentes não somam o tempo da tela.

Job 93: ativo a cada 5 min, até 288 partidas/1.440 cálculos por dia; últimas fotos 17–73 s/janela, cinco em paralelo. Isso não mede CPU. `admin_metrics_daily` só contém resumo de pagantes/contratos/receita, duas datas; páginas: 289 linhas desde 01/09 até 10/12; tabela versionada vazia. RLS admin confirmada. Fotos atuais não cobrem todos os filtros personalizados.

## 3. Medição completa: primeiro lote obrigatório

Completar três aberturas e três reaberturas por tela: estrutura, primeiro/último número, erros, chamadas, bytes e linhas; separar autorização, SQL, função, API externa e apresentação.

Todas as seis abas de Indicadores; funil/`meta-insights`, cancelamentos/`admin_billing_retention_conversion`, PIX/disputas só leitura; recuperação “Precisa de humano”, conversas, suporte, clientes, sessões e Movimento. Completar Conhecimento, Perguntas sem cobertura, Templates, E-mails, Meditações, Instâncias, Configurações, Instagram, Testes e popup. Seus caminhos foram localizados; faltam tempos. Inspecionar efeitos antes de abrir, sem disparar sincronização, saúde, envio ou IA.

Entrega: matriz completa, orçamento diário e ordem. Prioridade inicial segue pedido e demora; uso mais frequente ainda não comprovado.

## 4. Arquitetura proposta

```text
Fontes e regras atuais
        ↓ uma execução diária autorizada
Cálculos administrativos → validação → fotos agregadas
                                        ↓ leitura pequena
Admin → cache compartilhado → números + data da atualização

Filas → consultas paginadas ao vivo → ações e atualização existentes
```

Uma tabela comum, chave conjunto/versão/data BRT/período exato; resultado agregado, atualização das fontes, cobertura e duração. Reutilizar históricos suficientes. Conjuntos: negócio, uso/custos, churn mensal, diagnóstico, degustação, funil/Meta, conversões de cobrança/recuperação e Previsão.

Não copiar respostas inteiras: algumas incluem pessoas. Fotos sem nomes, contatos, IDs de pessoas/checkout, textos ou URLs livres. A cópia de provedores existente não é uma foto anônima.

Preservar filtros até 366 dias. Receita soma dias; pessoas únicas, cancelamento prevalecente e coortes NÃO. Lote 1 fecha pré-cálculo exato por intervalo ou resumos anônimos suficientes, sem eventos/pessoas na abertura. Medir custo/tamanho; não fazer milhares de chamadas completas ou médias de taxas. Se não couber, parar para decisão, nunca retirar filtros, aproximar ou voltar ao cálculo ao vivo.

Reutilizar regras atuais, separando diagnóstico e churn mensal. Igualdade campo a campo com fontes congeladas no mesmo instante, contagens exatas e precisão atual. Fontes externas mostram horário próprio; pagamentos novos entre duas medições não são erro da foto.

Leitura só admin; escrita serviço autorizado; negar anônimo/usuário comum. Validar formato/versão. Gravação atômica por conjunto, execução sem sobreposição e falhas isoladas. Conservar última foto boa; mostrar “atualizado em DD/MM HH:MM”, BRT, e atraso. Sem foto: “não informado”, nunca zero ou cálculo automático.

Documentar em `docs/admin/politica-dados.md`: somente agregados, guarda indefinida, fora da limpeza pessoal, job 29255 intacto. Logs sem dados pessoais.

## 5. Tela e operação

Cache em memória por admin/conjunto/versão/período, limpo no logout/troca de conta. Reabrir reaproveita cache e verifica atualização por leitura leve. Sem persistir pessoas no navegador ou pré-carregar todo o admin. Esqueleto por cartão; menu/filtros/filas não esperam uma métrica. “Atualizar” relê foto. Reduzir autorização redundante sem enfraquecer servidor/RLS.

Previsão: trocar só leitura da base em `src/lib/forecast/source.ts`; preservar motor/simulações. Gastos/custos continuam vivos e editáveis, invalidando só seu cache. Mostrar idade da base/fontes.

Operação: colunas necessárias, filtros/ordenação globais no servidor, páginas 20–50, mensagens progressivas e contadores agrupados por página. Recuperação não carrega conversas da Aura; conversão diária independente. Examinar índices antes de propor novos. Preservar ações e atualização viva.

Disputas/defesa são intocáveis: medir apenas; gargalo interno exige escopo separado.

## 6. Rotinas propostas — nenhuma autorizada agora

| Rotina | Proposta / horário UTC (BRT) | Duração e custo esperado |
|---|---|---|
| Nova atualização analítica consolidada | Uma vez/dia, 03:38 (00:38), somente após OK explícito | Orçamento inicial 2–5 min, ainda a medir; Previsão 4–7 s, negócio 13–14 s por período observado. Demais conjuntos/intervalos precisam de orçamento no lote 1. Poucos conjuntos em paralelo, sem cinco varreduras concorrentes repetidas |
| Job 93 existente | Depois do lote 4 de origem das vendas, integrar sua tarefa à execução diária e alterar de 5 min para diária, ou substituí-lo após teste de compatibilidade | Elimina partidas repetidas; até 288→1 por dia. Não é promessa de igual redução de créditos ou CPU |
| Job 29255 | Manter 06:00 (03:00), corpo e frequência intactos | Nenhuma mudança; rotina analítica termina antes de 05:30 UTC e não inicia nova etapa próxima da limpeza |
| Job 1840, `admin-billing-refresh-6h` | Só auditar: apesar do nome, está a cada 15 min | Não mudar: pode alimentar outras necessidades. Mapear consumidores antes de qualquer proposta separada |

Um agendamento novo, piloto só Previsão com OK específico. Job 93 só muda após origem das vendas e autorização específica; preservar autenticação existente, pois não veio com metadados gerenciados. Confirmar dependências/execução antes de reduzir frequência. Sem dois responsáveis pelo mesmo conjunto; preservar hoje/ontem, revisão histórica e versões.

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

Total provisório: 30–45 h e 70–120 créditos, não garantidos nem derivados de horas. Reestimar após lote 1; parar ao exceder faixa. Uma estrutura e até duas migrações consolidadas: estrutura/acesso; índices comprovados. Sem dezenas de tentativas.

Funcionamento separado: pedidos registrados de 05/12 a 11/12 parcial, projeto inteiro: banco 15,46 créditos, rede 19,45, funções 0,63. Sem atribuição ao admin ou economia comprovada. Menos trabalho não garante menos horas de instância/cobrança.

Pausar cada lote: tempos antes/depois, igualdade, acessos e rotinas ligadas. Migração/implantação afetam Cloud compartilhado e exigem autorização. Desligar só rotina nova, conservar foto com aviso; não restaurar recálculo na abertura sem decisão.

## 9. Coordenação e conferência final

Até concluir origem das vendas lote 4, não tocar: `admin-engagement-metrics-snapshot`, `admin-page-metrics`, `admin-page-history`, `admin-page-rates`, `ConversionTab` e helpers de gravação. Depois reler versão final e preservar v1/v2, marcos e regras. Piloto Previsão e filas são independentes.

Testar igualdade dos intervalos/conjuntos, pessoas únicas, cancelamento prevalecente, coortes, datas BRT, precisão e pagamentos tardios; acesso, ausência de dados pessoais, falha/atraso/idempotência. Testes locais sem rede, tipos e compilação; navegador em 1280/393/320 comprova cache, filas e nenhuma chamada pesada ao abrir/trocar filtros. Sem pagamentos/envios/IA reais.

Intocáveis: pagamentos, webhooks, aura-agent, aura-tts, micro-agentes, prompts, `system_config.ai_model`, templates e defesa/painel de disputas. Definições e churn intactos. Conferência final, sem publicação automática.
