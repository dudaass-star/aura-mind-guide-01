# Painel de gestão — Fase 2: bugs e menu

## Escopo
Corrigir somente Mensagens, Usuários, Configurações, Indicadores e menu lateral, sem alterar agentes, modelo salvo, dados, rotas ou arquivos de telas.

## Implementação
- Mensagens: usar os sete status reais, corrigir o selo de cancelado e permitir conferir as quantidades por filtro.
- Usuários: padronizar “Ver conversa” em `?user=`; completar status e planos do diálogo preservando valores legados; aplicar D0 e filtros de sessões à base inteira antes de paginar; buscar aberturas pela tela inicial em uma única consulta por página.
- Configurações: incluir `google/gemini-3.8-flash`, preservar qualquer valor salvo desconhecido no seletor, bloquear gravação sem mudança deliberada e remover o aviso datado de custo.
- Menu e Indicadores: ocultar os quatro itens solicitados sem remover rotas; direcionar “Inbox WhatsApp” à aba Recuperação de Mensagens.
- Registrar a fase no roadmap e adicionar testes focados nas regras corrigidas.

## Validação
Comparar filtros e totais com o banco, abrir a conversa da pessoa escolhida, conferir o modelo sem salvar, testar paginação e menu com sessão administrativa e interceptar toda escrita. Executar os testes relevantes, conferir o build e não publicar.

## Detalhes técnicos
A listagem de Usuários reunirá os dados necessários da base filtrada, calculará D0/sessões/avaliações e somente depois recortará a página de 20 perfis. Os valores legados `trial` e `inactive` continuarão visíveis sem serem substituídos automaticamente.
