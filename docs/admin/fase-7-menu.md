# Fase 7 — Menu e áreas

## Resultado

Menu por tarefa: Atendimento, Negócio, Comunicação, Conteúdo e Sistema. Recuperação de checkout tem item próprio em `/admin/mensagens?tab=recuperacao`, reutilizando a fila existente. Conversas com a Aura usa `/admin/mensagens`. Suporte por e-mail, Conhecimento do suporte e Perguntas sem cobertura ficam no primeiro grupo. Usuários aparece como Clientes, sem mudar `/admin/usuarios`.

Login bem-sucedido encaminha para `/admin/engajamento`, em Visão geral. Nenhuma rota renomeada; nenhum redirecionamento necessário. Testes, popup-preview, instagram e whatsapp-inbox continuam escondidos. As duas abas de Mensagens permanecem acessíveis e acompanham a URL. Item ativo distingue a recuperação e as subtelas de suporte.

## Distribuição de Indicadores

- Visão geral: Panorama, estrela-guia, avisos e gráficos existentes, intactos.
- Receita e base: receita, contratos, cobertura, ARR e ARPU.
- Uso e custos: detalhes App/WhatsApp e custos; recebeu Jornadas, Conversa no aplicativo, início de conversa, sem conversa, correções e fechamento de sessões.
- Conversão e recuperação: bloco completo da fase 6, cobrança, funis, landing, Match Meta e recuperação histórica.
- PIX e disputas: débito mensal por dia, Disputas PIX e bloco legado Asaas.
- Cancelamentos e retenção: motivos, pausados, escada de retenção e diagnóstico de churn precoce.

Seleção de aba usa `tab` na URL (`overview`, `revenue`, `engagement`, `trial`, `pix`, `cancellations`). Ausente/inválida abre Visão geral. Trocar aba preserva período e demais parâmetros. Período BRT, janelas fixas e histórico não mudaram.

## Validação em 10/12/2026

- Build OK após a última alteração de código.
- 53 testes Bun, 140 asserções: regras do painel, período, custos e supervisão humana. Todos passaram; apenas dados simulados.
- Comparação estrutural: 24 cartões de Indicadores mantêm conteúdo idêntico (normalizada apenas a whitespace); lógica anterior ao render idêntica, exceto a seleção de aba. As RPCs de conversão e resumo histórico não foram editadas, nem seus consumidores de cálculo.
- Python Playwright, sessão do dono, 1280×1800 e 393×852: seis abas, todos os itens, destaque único, suporte e subtelas, filtro de recuperação, recarga, voltar/avançar, menu recolhido e login simulado para Indicadores.
- Valores fictícios conferidos: ARPU R$29,90; nove episódios abertos; cobrança sete abordados; disputa fictícia; blocos de retenção/custos. Não são resultados reais do negócio.
- Todas as consultas administrativas interceptadas; escrita, envio, IA e funções de provedores bloqueados. Autenticação restaurada; envio do formulário de login interceptado, sem senha ou login real adicional. Zero erro de página e nenhuma ação externa tentada na execução final.
- O menu móvel recebeu título acessível apenas no admin. Nenhuma alteração no menu compartilhado ou em outros aplicativos.

Teste mantido em `tests/admin-menu-browser.py`, com fixture em `tests/fixtures/admin-menu-metrics.json`. Executar após obter a sessão com `lovable auth-session --json --self`; capturas ficam em `/tmp/browser/fase7`.

## Limites

Nenhum backend, banco, cron, agente, prompt, template ou indicador novo. Nenhuma publicação. Leituras do negócio em produção, envios, Assumir/Devolver reais e sincronizações externas não foram executados. Painéis mantêm seus efeitos existentes; somente a localização de montagem mudou. Instâncias segue legado e PIX Asaas continua identificado como tal.
