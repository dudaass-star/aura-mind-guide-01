# Fase 7 — Menu e áreas do painel admin

## Objetivo e limites

Organizar o painel por tarefa: atendimento humano primeiro, negócio junto, comunicação em seguida, conteúdo e sistema no fim. Depois do login, abrir Indicadores em Visão geral.

Somente frontend: nomes, ordem, navegação e realocação de blocos existentes. Sem telas de produto novas, indicadores novos, banco, funções, RPCs, cron, agentes, prompts ou alterações de templates. Nenhuma tela será apagada. A implementação e os testes aguardam aprovação deste plano; nada será publicado automaticamente.

## O que a leitura confirmou

- O menu tem Geral, Mensageria, Suporte, Conteúdo e Infra; o login abre `/admin/meditacoes`.
- `RecoveryInbox` já oferece Todas, Precisa de humano, Com humano e Assumir/Devolver dentro de `/admin/mensagens?tab=recuperacao`.
- Suporte é **por e-mail**, com rascunho sujeito a aprovação humana; E-mails administra modelos, não atendimento.
- Indicadores tem cinco abas. Receita mistura uso; Checkout mistura conversão, PIX, disputas, retenção e recuperação.
- Indicadores mantém a aba em estado local e o período na URL. Mensagens inicializa a aba pela URL, mas não acompanha todas as mudanças posteriores. O menu destaca por caminho, podendo marcar Suporte junto com suas subtelas.
- Instâncias mostra monitoramento legado de WhatsApp/Z-API; reorganizar não moderniza essa integração.

## Menu proposto — ordem final

```text
Atendimento
  Recuperação de checkout
  Suporte por e-mail
  Conhecimento do suporte
  Perguntas sem cobertura

Negócio
  Indicadores
  Clientes
  Degustação
  Sessões
  Movimento

Comunicação
  Conversas com a Aura
  Templates WhatsApp
  Modelos de e-mail

Conteúdo
  Meditações

Sistema
  Instâncias
  Configurações
```

Não adicionar contadores globais, central de notificações, atribuição, SLA ou novos filtros. Os contadores que a fila já possui continuam dentro dela.

### Antes e depois de cada item

| Antes: grupo / nome | Depois: grupo / nome | Rota depois | Onde fica o conteúdo existente |
|---|---|---|---|
| Geral / Indicadores | Negócio / Indicadores | `/admin/engajamento` | Todos os números continuam nesta tela, distribuídos nas abas abaixo. |
| Geral / Usuários | Negócio / Clientes | `/admin/usuarios` | Mesma lista, detalhe, filtros, planos, paginação e ação de exclusão a pedido. |
| Geral / Degustação | Negócio / Degustação | `/admin/degustacao` | Mesma gestão de degustação. |
| Geral / Sessões | Negócio / Sessões | `/admin/sessoes` | Mesma gestão e consulta de sessões. |
| Geral / Movimento | Negócio / Movimento | `/admin/movimento` | Mesmos marcos, Mural, reconhecimento e controles. |
| Mensageria / Mensagens — aba Recuperação | Atendimento / Recuperação de checkout | `/admin/mensagens?tab=recuperacao` | Mesma fila da fase 4, com contexto, filtros, Assumir, Devolver e resposta manual. |
| Suporte / Conversas | Atendimento / Suporte por e-mail | `/admin/suporte` | Mesmos tickets, e-mail recebido, rascunho, aprovação e resposta. |
| Suporte / Conhecimento | Atendimento / Conhecimento do suporte | `/admin/suporte/conhecimento` | Mesmos artigos e edição. |
| Suporte / Gaps | Atendimento / Perguntas sem cobertura | `/admin/suporte/gaps` | Mesmas perguntas e vínculo com os artigos. |
| Mensageria / Mensagens — aba Aura (oficial) | Comunicação / Conversas com a Aura | `/admin/mensagens` | Mesma lista de pessoas, mensagens, filtros e detalhe de conversa. |
| Mensageria / Templates | Comunicação / Templates WhatsApp | `/admin/templates` | Mesmos modelos e controles; apenas o nome no menu muda. Não alterar seu conteúdo nem testar disparos. |
| Mensageria / E-mails | Comunicação / Modelos de e-mail | `/admin/emails` | Mesmos modelos e controles; não confundir com atendimento. |
| Conteúdo / Meditações | Conteúdo / Meditações | `/admin/meditacoes` | Mesmo catálogo e administração. |
| Infra / Instâncias | Sistema / Instâncias | `/admin/instancias` | Mesmo monitoramento legado, sem mudar provedores ou configuração. |
| Infra / Configurações | Sistema / Configurações | `/admin/configuracoes` | Mesmos controles, inclusive configuração de custos da fase 3. Nenhum valor será alterado. |

Todas as rotas-base permanecem iguais. A novidade de Recuperação é um acesso no menu ao endereço que já existe, não uma tela nova.

## Recuperação: item próprio, sem duplicar a operação

**Sim, recomendo item próprio.** Assumir uma conversa não deve exigir procurar dentro de Mensagens. Reutilizar `/admin/mensagens?tab=recuperacao`; não criar outra tela ou `/admin/recuperacao`.

Manter as abas como acesso alternativo, com nomes “Conversas com a Aura” e “Recuperação de checkout”; o título acompanha a aba. Preservar o padrão Todas, filtros, contadores e regras da fila. O menu, as abas, recarga e voltar/avançar devem concordar com a URL.

Trocar “Inbox WhatsApp” em Indicadores por “Recuperação de checkout”, mantendo o destino. Os gráficos históricos continuam em Indicadores, sem duplicação na fila. Os períodos das duas telas continuam independentes.

## Indicadores — antes, depois e localização dos painéis

Manter `/admin/engajamento`, mas organizar seis abas, nesta ordem:

| Aba atual | Aba proposta | Conteúdo final |
|---|---|---|
| Visão geral | **Visão geral** | `BusinessDashboard` intacto: Panorama, gráficos de negócio, estrela-guia semanal e avisos da fase 5. |
| Receita e cobranças | **Receita e base** | Potencial mensal, recorrência adimplente, experimentação, risco, cobertura e vínculo financeiro, ARR e ARPU. Demais blocos desta aba permanecem, exceto os realocados explicitamente abaixo. |
| Engajamento | **Uso e custos** | Detalhes de App/WhatsApp e `AdminAiCosts`, com os preços e cálculos da fase 3 intactos; recebe os blocos de uso hoje misturados à receita. |
| Checkout e cobrança | **Conversão e recuperação** | `BillingRetentionConversion` completo da fase 6, `PaymentDunningPanel`, `CheckoutFunnelPanel`, `LandingEngagementPanel`, Funil de Checkout, resumo WhatsApp e histórico de recuperação de checkout. |
| Parte de Checkout e cobrança | **PIX e disputas** | `PixAutomaticoDiaPanel`, `DisputasPixPanel` e o bloco existente “PIX Automático · Asaas · período e posição atual”. Sem esconder o legado nem apresentá-lo como Woovi. |
| Cancelamentos + parte das outras abas | **Cancelamentos e retenção** | Pausados, motivos de cancelamento, “Retenção — Fluxo de Cancelamento” e diagnóstico de churn precoce. |

### Movimentos exatos

1. Da antiga Receita e cobranças para Uso e custos: cartões Jornadas, Conversa no aplicativo, Início de conversa em até 3 dias, Sem conversa, Correções/usuário e Fechamento de sessões. Preservar títulos de período, coorte histórica e janela fixa.
2. Da antiga Receita e cobranças para Conversão e recuperação: Match Meta (Purchase), sem modificar o rastreamento.
3. Da antiga Receita e cobranças para Cancelamentos e retenção: diagnóstico de churn precoce, mantendo sua janela fixa de 60 dias e controles próprios.
4. Da antiga Checkout e cobrança para PIX e disputas: os dois painéis operacionais PIX e disputas e o bloco Asaas. Não replicá-los na aba antiga.
5. Da antiga Checkout e cobrança para Cancelamentos e retenção: bloco completo de retenção no fluxo de cancelamento, incluindo retidos, save rate, tiers, gateways e cancelaram no fluxo.
6. O restante fica na aba de origem renomeada. Nenhum cartão é eliminado por parecer duplicado; limpeza de indicadores não faz parte desta fase.

“Receita e base” responde quanto a base representa e como está coberta; “Conversão e recuperação” responde o que aconteceu depois do checkout ou do contato de cobrança/retorno. O bloco da fase 6 cobre cobrança, retenção e reativação: permanece inteiro para não separar sua coorte nem sua explicação. PIX e disputas ganha localização explícita sem acrescentar outra tela ao menu.

O período BRT e as exceções de PIX do dia, posição atual e históricos permanecem intactos.

## Login e compatibilidade

- Após login, abrir `/admin/engajamento` em Visão geral, sem alterar autenticação, cadastro ou permissões.
- Nenhum caminho muda: não há redirecionamento necessário. Clientes continua em `/admin/usuarios`.
- Preservar `user` e todos os parâmetros `recovery*`, inclusive os links antigos de Mensagens; não transformar conversa de cliente em checkout.
- Testes, popup-preview, instagram e whatsapp-inbox continuam escondidos, com telas e URLs intactas. Não reaproveitar a página legada.
- Sincronizar Indicadores por `tab`, conservando `overview`, `revenue`, `engagement`, `trial`, `cancellations`; adicionar `pix`. Sem aba válida, abrir Visão geral. Conservar parâmetros de período ao mudar aba.
- Não alterar destinos dos botões de voltar de outras telas.

## Riscos e controles

| Risco | Controle |
|---|---|
| Recuperação e Conversas com a Aura compartilham caminho e ambos ficam ativos. | Determinar o item ativo por caminho **e** aba; apenas um destaque. |
| Suporte fica destacado junto com Conhecimento ou Perguntas sem cobertura. | Correspondência específica para esses três itens. |
| Menu troca URL, mas a tela permanece na aba antiga. | Derivar/sincronizar aba pela URL e testar navegação sem recarregar. |
| Troca de aba apaga período ou filtros. | Alterar apenas o parâmetro de aba, conservando os demais. |
| Mover blocos perde props, estado, avisos ou condições de exibição. | Mover a apresentação sem reescrever cálculos; preservar dependências e condições. |
| Um painel monta/desmonta em outro momento e executa consultas ou ações. | Conferir efeitos antes da realocação; testes de navegador com escritas e ações externas interceptadas. Não acionar Atualizar, envios ou sincronizações. |
| Confundir suporte com conversa terapêutica ou PIX legado com Woovi. | Rótulos específicos; nenhum canal/provedor é substituído por este plano. |

## Implementação e validação após aprovação

1. Registrar no roadmap; ajustar menu, destaque e acesso à recuperação. Preservar ícones recolhidos e botão de expandir.
2. Ajustar pós-login e navegação das abas de Mensagens, sem mexer na fila humana.
3. Realocar a apresentação de Indicadores, preservando props, estados, condições e fontes.
4. Conferir por diff: mesmas RPCs, chamadas, cálculos, denominadores e regras das fases 3, 5 e 6, incluindo `admin_billing_retention_conversion` e `admin_checkout_recovery_summary`.
5. Validar desktop/mobile: todos os itens, login, menu recolhido, destaque único, links antigos, filtros, recarga e voltar/avançar. Conferir cada painel com o mesmo período e respostas simuladas antes/depois.
6. Interceptar escritas, envios, sincronizações externas e IA nos testes. Conferir efeitos de montagem; não acionar Atualizar ou outros comandos reais.
7. Conferir tipagem e testes de navegação; documentar em `docs/admin/fase-7-menu.md` e concluir o roadmap. Não publicar nesta etapa.

### Arquivos previstos

- `src/components/admin/AdminSidebar.tsx`: grupos, nomes, acesso direto à recuperação e destaque correto.
- `src/pages/AdminLogin.tsx`: destino após login.
- `src/pages/AdminMessages.tsx`: rótulos e sincronização de aba com a URL.
- `src/pages/AdminEngagement.tsx`: nomes, ordem, URL das abas e realocação dos blocos existentes.
- Testes de navegação conforme a estrutura existente, `roadmap.md`, `docs/admin/fase-7-menu.md` e registro técnico em AGENTS.md.

Não se prevê alterar `App.tsx`, `RecoveryInbox`, as telas de suporte, templates ou os componentes que calculam os painéis. **Nenhuma função ou migração será alterada ou criada.**
