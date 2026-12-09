# Painel de gestão — Fase 3: custos de IA

## Escopo
Corrigir a precificação e a apresentação dos custos, ampliar apenas o registro assíncrono de consumo e permitir edição administrativa de preços/câmbio. Não alterar prompts, modelos, respostas, cron, webhooks, histórico ou registros antigos.

## Implementação
- Criar configurações `ai_pricing` e `usd_to_brl`, com preços oficiais confirmados, fontes e modelos incertos explicitamente sem preço; editá-las em Configurações com validação e data de atualização.
- Centralizar normalização de modelos, grupos de funções e cálculo por unidade: tokens de texto, caracteres de voz e imagens. Ausência de preço nunca usará fallback.
- Agregar `token_usage_logs` no banco por função, tipo e modelo; retornar grupos, detalhes, itens sem preço, projeção mensal, custo por cliente ativo e margem após IA.
- Criar helper compartilhado de logging em background, tolerante a erros e a usage ausente. Instrumentar os 26 pontos auditados sem executar IA; embeddings sem usage ficarão somente com contagem e tokens nulos.
- Atualizar Indicadores com os quatro grupos, detalhes por função/modelo/unidade/preço/custo, avisos de cobertura desde hoje e alerta diário preservado.
- Adicionar testes das regras de preço, voz, aliases, grupos, ausência de preço e logging.

## Validação
Conferir diffs estáticos das funções Aura, testes locais, build e painel administrativo sem chamadas de IA nem escritas nos testes. Comparar os agregados de 30 dias com SQL independente usando os mesmos preços e demonstrar o antes/depois da voz. Implantar somente as funções alteradas para viabilizar a conferência real, sem publicar o site.

## Fontes
Google Gemini API e Google Cloud Vertex AI para textos, embeddings e imagem; Inworld oficial para voz. O preço do Gemini 3.8 Flash considerará a tarifa promocional vigente até 31/12/2026; Inworld usará o plano On-Demand de US$ 25 por milhão de caracteres.
