# Painel instantâneo

## 1. Objetivo

Admin quase imediato, sem reconstruir análises ao abrir. Fotos diárias; cartões existentes de hoje e filas ao vivo. Personalizado só após escolha explícita. Fórmulas, filtros e churn intactos. Agora só plano, sem implementação/publicação.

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

Código: análises iniciam com detalhes fechados; conversas faz três consultas/perfil; Clientes lê lotes de 1.000 antes de paginar 20; recuperação pagina 50, suporte limita 200; Previsão descarta cache.

Estatísticas acumuladas: leitura ampla de `admin_billing_provider_snapshots`, 5.988 chamadas, média/máximo 312 ms/7,23 s; `admin_ai_usage_aggregates`, 1.923, 835 ms/6,54 s; Previsão, 22, 4,12 s/6,37 s. Registrar janela/reset no lote 1; médias concorrentes não somam o tempo da tela.

Job 93: ativo a cada 5 min, até 288 partidas/1.440 cálculos por dia; últimas fotos 17–73 s/janela, cinco em paralelo. Isso não mede CPU. `admin_metrics_daily` só contém resumo de pagantes/contratos/receita, duas datas; páginas: 289 linhas desde 01/09 até 10/12; tabela versionada vazia. RLS admin confirmada. Fotos atuais não cobrem todos os filtros personalizados.

## 3. Medição completa

Reaproveitar medições feitas; completar até três aberturas/reaberturas por tela, separando SQL, função, API externa e desenho. Confirmar períodos fixos abaixo e seu custo diário; sem estudar pré-cálculo de qualquer intervalo.

Medir seis abas de Indicadores, `meta-insights`, `admin_billing_retention_conversion`, PIX/disputas só leitura; filas e telas secundárias: Conhecimento, Perguntas sem cobertura, Templates, E-mails, Meditações, Instâncias, Configurações, Instagram, Testes e popup. Faltam esses tempos; inspecionar antes de abrir, sem ações externas/IA.

Entrega: matriz e orçamento. Prioridade por demora/pedido; frequência de uso não comprovada.

## 4. Arquitetura proposta

```text
Fontes e regras atuais
        ↓ uma execução diária autorizada
Cálculos administrativos → validação → fotos agregadas
                                        ↓ leitura pequena
Admin → cache → fotos + data; cartões existentes de hoje → agregados vivos

Personalizado → escolha explícita → cálculo atual com aviso
Filas → consultas paginadas ao vivo
```

Uma tabela comum, chave conjunto/versão/data BRT/período exato; resultado agregado, atualização das fontes, cobertura e duração. Reutilizar históricos suficientes. Conjuntos: negócio, uso/custos, churn mensal, diagnóstico, degustação, funil/Meta, conversões de cobrança/recuperação e Previsão.

Não copiar respostas inteiras: algumas incluem pessoas. Fotos sem nomes, contatos, IDs de pessoas/checkout, textos ou URLs livres. A cópia de provedores existente não é uma foto anônima.

Períodos fixos confirmados → fotos:
- Indicadores: 7/30/90 dias, mês atual completo e mês anterior + atual; incluir comparações anteriores exatas já usadas.
- Panorama isolado: os mesmos, mais mês anterior fechado. Conversão/páginas: meses desde 01/09/2026. Churn: 12 meses, incluindo atual; diagnóstico: 60 dias. Meta/CAPI: 7 dias. PIX: 14 dias anteriores + hoje.
- Recuperação: 7/30 dias e mês atual até hoje. Degustação: padrão de 30 dias. Previsão: base única, preservando janelas internas da RPC.
Não criar seletores novos; manter diferenças atuais de datas. A janela legada 14d do cron não vira novo filtro.

Personalizado (até 366 dias): só calcular após o dono escolher/aplicar intervalo, com “calculando, pode levar alguns segundos”. Nunca na abertura, inclusive URL salva; exigir confirmação. Mesma regra atual e cache do resultado; sem pré-calcular intervalos arbitrários. Pessoas únicas/coortes não somam dias nem médias de taxas.

Reutilizar regras atuais, separando diagnóstico e churn mensal. Igualdade campo a campo com fontes congeladas no mesmo instante, contagens exatas e precisão atual. Fontes externas mostram horário próprio; pagamentos novos entre duas medições não são erro da foto.

Leitura admin/escrita serviço; negar demais. Validar formato/versão. Gravação atômica por conjunto, sem sobreposição; falha isolada conserva última foto. Mostrar “atualizado em DD/MM HH:MM”, BRT, e atraso. Sem foto fixa: “não informado”, nunca zero ou recálculo automático.

Documentar em `docs/admin/politica-dados.md`: somente agregados, guarda indefinida, fora da limpeza pessoal, job 29255 intacto. Logs sem dados pessoais.

## 5. Tela e operação

Cache por admin/conjunto/versão/período, limpo no logout/troca de conta. Reabertura usa cache e leitura leve. Sem persistir pessoas/pré-carregar tudo. Esqueleto por cartão, sem bloquear menu/filas. “Atualizar” relê foto. Personalizado só calcula após confirmação, sem bloquear tela. Deduplicar autorização mantendo servidor/RLS.

Previsão: trocar só leitura da base em `src/lib/forecast/source.ts`; preservar motor/simulações. Gastos/custos continuam vivos e editáveis, invalidando só seu cache. Mostrar idade da base/fontes.

Hoje: só cartões do dia que já existem, como PIX Venceram/Pagos/Aguardando/Sem cobrança; vendas/receita/novos pagantes apenas onde já houver. Consulta admin agregada, dia BRT, sem pessoas, meta SQL <300 ms, rótulo “ao vivo”. Não alterar definição nem substituir por contagem aproximada; testar igualdade. Demais números/séries vêm da foto, sem misturar hoje vivo com acumulados defasados. Nenhuma métrica nova.

Operação: colunas necessárias, filtros/ordenação globais no servidor, páginas 20–50, mensagens progressivas e contadores agrupados por página. Recuperação não carrega conversas da Aura; conversão diária independente. Examinar índices antes de propor novos. Preservar ações e atualização viva.

Disputas/defesa: só medir, sem alteração.

## 6. Rotinas propostas — nenhuma autorizada agora

| Rotina | Horário proposto UTC (BRT) / duração e custo |
|---|---|
| Nova atualização consolidada | Diária 03:38 (00:38), só com OK. Orçamento provisório 2–5 min; Previsão medida 4–7 s, negócio 13–14 s/período. Custo das janelas fixas no lote 1; concorrência limitada |
| Job 93 | Após origem das vendas e OK: diário/integrado, em vez de 5 min. Até 288→1 partidas/dia; não equivale a mesma economia de CPU/créditos |
| Job 29255 | Manter 06:00 (03:00) intacto. Encerrar análise antes de 05:30 UTC, sem nova etapa perto da limpeza |
| Job 1840 | Só auditar consumidores: nome “6h”, mas frequência real 15 min. Nenhuma alteração proposta sem nova decisão |

Um agendamento novo, piloto só Previsão com OK específico. Job 93 só muda após origem das vendas e autorização específica; preservar autenticação existente, pois não veio com metadados gerenciados. Confirmar dependências/execução antes de reduzir frequência. Sem dois responsáveis pelo mesmo conjunto; preservar hoje/ontem, revisão histórica e versões.

Foto até ~24 h defasada; hoje vivo é separado, pagamentos tardios/coortes históricos atualizam na próxima rodada. Nunca usar foto para decidir atendimento. Frequência menor reduz trabalho recorrente, mas não garante mesma redução de créditos.

## 7. Botão “atualizar agora”

Padrão: só “reler foto”, sem recálculo manual. Pró: recuperação após incidente; contras: custo, concorrência e espera. Se pedido depois, admin autenticado/assíncrono, sem bloquear tela; fora deste escopo.

## 8. Lotes, pausas e estimativas

| Lote | Entrega | Esforço | Créditos estimados de implementação |
|---|---|---:|---:|
| 1 | Completar medição já iniciada; confirmar períodos fixos/custo diário, dependências e horários | 2–4 h | 4–8 |
| 2 | Piloto Previsão: estrutura comum, acesso, igualdade, primeira foto autorizada e leitura/cache. Sem peças de origem das vendas | 5–7 h | 12–20 |
| 3 | Indicadores/Visão geral/churn/uso, hoje vivo e cron 93. SÓ após origem das vendas lote 4: se pendente, parar e avisar | 7–10 h | 18–30 |
| 4 | Filas ao vivo: recuperação/conversas, clientes, suporte e sessões; consultas/paginação por aba | 6–9 h | 14–24 |
| 5 | Degustação, conversões de cobrança/recuperação, funil/Meta e demais leituras do inventário; separar resumo e operação | 5–8 h | 12–22 |
| 6 | Comparação integrada, acessos, falha/atraso, visual 1280/393/320, documentação e conferência final | 3–5 h | 6–10 |

Faixa mantida: 70–120 créditos, esforço revisto 28–43 h; lote 1 reduzido por medição já feita. Reestimar após lote 1; valores não garantidos, parar no limite. Até duas migrações consolidadas: estrutura/acesso e índices comprovados.

Funcionamento: pedidos registrados de 05–11/12 parcial, projeto inteiro: banco 15,46 créditos, rede 19,45, funções 0,63. Sem atribuição ao admin/economia comprovada.

Pausar cada lote: tempos antes/depois, igualdade, acessos e rotinas ligadas. Migração/implantação afetam Cloud compartilhado e exigem autorização. Desligar só rotina nova, conservar foto com aviso; sem recálculo automático.

## 9. Conferência

Antes de terminar origem das vendas lote 4, não tocar `admin-engagement-metrics-snapshot`, `admin-page-metrics`, `admin-page-history`, `admin-page-rates`, `ConversionTab` ou helpers. Depois reler versão final e preservar v1/v2, marcos/regras. Previsão e filas são independentes.

Testes: igualdade por intervalo/conjunto, pessoas únicas, cancelamento prevalecente, coortes, BRT, precisão e pagamentos tardios; acesso, ausência de pessoas, falha/atraso/idempotência. Testes sem rede, tipos e compilação; navegador 1280/393/320 comprova cache, filas e ausência de chamadas pesadas ao abrir/selecionar fixos; personalizado só após ação com aviso e hoje <300 ms. Sem pagamentos/envios/IA reais.

Intocáveis: pagamentos, webhooks, aura-agent, aura-tts, micro-agentes, prompts, `system_config.ai_model`, templates e defesa/painel de disputas. Definições/churn intactos. Nada publicado automaticamente.
