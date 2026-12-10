# Fase 7 — Menu e áreas do painel admin

## Objetivo e limites

Organizar o painel por tarefa: atendimento humano primeiro, negócio junto, comunicação em seguida, conteúdo e sistema no fim. Depois do login, abrir Indicadores em Visão geral.

Somente frontend: nomes, ordem, navegação e realocação de blocos existentes. Sem telas de produto novas, indicadores novos, banco, funções, RPCs, cron, agentes, prompts ou alterações de templates. Nenhuma tela será apagada. A implementação e os testes aguardam aprovação deste plano; nada será publicado automaticamente.

## O que a leitura confirmou

- `AdminSidebar.tsx` tem cinco grupos: Geral, Mensageria, Suporte, Conteúdo e Infra.
- `AdminLogin.tsx` encaminha o login bem-sucedido para `/admin/meditacoes`.
- A fila da fase 4 já está em `RecoveryInbox`, dentro de `/admin/mensagens?tab=recuperacao`. Há filtros Todas, Precisa de humano e Com humano, e Assumir/Devolver. Não é necessário reconstruí-la.
- `/admin/suporte` é atendimento **por e-mail**, com e-mail do cliente e rascunho sujeito a aprovação humana. Não é uma caixa unificada de todos os canais.
- Indicadores tem cinco abas. “Receita e cobranças” mistura receita com detalhes de uso; “Checkout e cobrança” mistura conversão, PIX, disputas, retenção e recuperação. Os nomes realmente se sobrepõem.
- A aba de Indicadores está em estado local; seu período já fica na URL. Em Mensagens, a aba é inicializada pela URL, mas não acompanha todas as mudanças posteriores da URL. Isso precisa ser tratado para dois itens do menu apontarem à mesma tela com abas diferentes.
- O menu atual marca rotas pelo caminho; assim, Suporte também pode ficar destacado ao abrir Conhecimento ou Gaps. A reorganização deve marcar apenas o item correto.
- E-mails administra modelos de e-mail; não é a caixa de suporte. Instâncias mostra monitoramento legado de WhatsApp/Z-API; movê-la para Sistema não significa modernizar essa integração.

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

**Recomendação: sim, item próprio no menu.** Quem precisa assumir uma conversa não deve procurar dentro de “Mensagens”.

Para manter o escopo pequeno, não criar `/admin/recuperacao` nesta fase. Reutilizar `/admin/mensagens?tab=recuperacao`, mantendo as duas abas como caminhos alternativos e renomeando-as para “Conversas com a Aura” e “Recuperação de checkout”. O título da tela acompanha a aba aberta.

- O item Recuperação abre diretamente a fila; não altera o filtro padrão Todas nem suas regras.
- Conversas com a Aura abre a aba oficial.
- Na mesma tela, mudar de aba, usar o menu, voltar/avançar no navegador e recarregar devem concordar com a URL.
- Preservar `user`, `recoveryFilter`, `recoverySearch`, `recoveryPage`, `recoveryPeriod` e outros parâmetros existentes. Não trocar os links de conversa de cliente por links de checkout.
- Em Indicadores, trocar o rótulo “Inbox WhatsApp” por “Recuperação de checkout”, mantendo seu destino atual.
- A conversão histórica de checkout continua em Indicadores; não duplicar esses gráficos na fila operacional. O período da fila continua independente do período BRT de Indicadores.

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

O período BRT permanece único. PIX do dia, posição atual e históricos mantêm suas exceções visíveis; mover um painel não o transforma em indicador do período selecionado.

## Login e compatibilidade

- Login bem-sucedido passa de `/admin/meditacoes` para `/admin/engajamento`, abrindo Visão geral. Não alterar cadastro, autenticação, permissões ou sessão.
- Nenhum caminho será renomeado; portanto, não há redirecionamento de URL antiga necessário nesta proposta. Nomes como Clientes podem continuar usando `/admin/usuarios`.
- Preservar `/admin/mensagens?tab=recuperacao`, `/admin/mensagens?user=…` e links existentes de atendimento.
- Testes, popup-preview, instagram e whatsapp-inbox continuam fora do menu, com suas telas e endereços intactos. A página legada whatsapp-inbox não será redirecionada ou reaproveitada como novo item.
- Em Indicadores, adicionar sincronização de aba por `tab`, mantendo os identificadores atuais `overview`, `revenue`, `engagement`, `trial`, `cancellations`; usar `pix` para a nova aba. Ausência ou valor inválido abre Visão geral. Manter os parâmetros de período ao trocar a aba.
- Não alterar destinos dos botões de voltar de outras telas nesta fase.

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

## Implementação após aprovação e validação

1. Registrar a fase no roadmap e ajustar grupos, nomes, links e destaque do menu; preservar ícones colapsados e o botão de expandir no cabeçalho.
2. Ajustar o destino pós-login e a navegação das abas de Mensagens, sem mexer na fila humana.
3. Reorganizar apenas a apresentação de Indicadores conforme o mapa; preservar fontes, props e estados dos painéis.
4. Conferir por diff que `admin_billing_retention_conversion`, `admin_checkout_recovery_summary`, demais chamadas, cálculos, denominadores, valores e regras das fases 3, 5 e 6 não mudaram.
5. Validar no navegador desktop e mobile: todos os itens, login, menu recolhido/expandido, destaque único, links antigos, filtros, recarga e voltar/avançar. Conferir todos os painéis movidos com o mesmo período.
6. Usar respostas simuladas/interceptadas para comparar os mesmos dados antes/depois e verificar que somente a localização mudou. Interceptar escritas, execução de funções de comunicação, sincronização de provedores e chamadas de IA; não realizar envios ou alterações reais durante os testes.
7. Conferir a tipagem da implementação e os testes de navegação aplicáveis. Documentar a validação da fase e concluir o roadmap. Não publicar nesta etapa.

### Arquivos previstos

- `src/components/admin/AdminSidebar.tsx`: grupos, nomes, acesso direto à recuperação e destaque correto.
- `src/pages/AdminLogin.tsx`: destino após login.
- `src/pages/AdminMessages.tsx`: rótulos e sincronização de aba com a URL.
- `src/pages/AdminEngagement.tsx`: nomes, ordem, URL das abas e realocação dos blocos existentes.
- Testes de navegação conforme a estrutura existente, `roadmap.md`, `docs/admin/fase-7-menu.md` e registro técnico em AGENTS.md.

Não se prevê alterar `App.tsx`, `RecoveryInbox`, as telas de suporte, templates ou os componentes que calculam os painéis. **Nenhuma função ou migração será alterada ou criada.**
