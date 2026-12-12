## Recuperação de clientes — plano aprovado
- [x] Deduplicação PIX após pagamento do próprio mandato, classificação de mandato perdido e proteções de contrato/cancelamento voluntário.
- [x] Limpeza conferida: 439 tarefas antigas já canceladas, duas ofertas únicas e dois encerramentos agendados; cancelamento voluntário permanece excluído.
- [x] Convite válido no banner por consulta somente leitura, controle Ofertas e novidades e motivos de não envio.
- [x] Novidades únicas, domingos adaptativos, Lite D60 e janeiro somente push; WhatsApp de winback termina em D90. Cron semanal 20h30 BRT ativo.
- [x] 79 testes / 318 asserções; funções conferidas e implantadas; cinco verificações de tela com respostas controladas em celular/computador; leitura autenticada real de preferência/convite e duas inspeções dry-run com 7 elegíveis cada.
- Aguarda publicação das telas e conferência de entrega/tap em aparelho Android real; nenhum envio manual, cobrança ou alteração de agentes/conversa da AURA.

## Incentivo anual — alcance aprovado
- [x] Considerar atividade no ciclo atual, janela de sete dias e marco de 60 dias; preservar exclusões e cadência.
- [x] Testar limites e fluxo, aplicar e conferir regra privada, implantar os quatro consumidores sem disparar ofertas manualmente.
- Regra e acesso privado conferidos no Lovable Cloud; sem cobrança, envio manual, publicação ou nova validação Android. A primeira rodada automática continua aguardando seu horário abaixo.

## Incentivo anual — retentativas e avisos
- [x] Incluir recuperação silenciosa do mandato PIX atual no bloqueio da oferta, sem alterar acesso ou cobrança.
- [x] Preservar avisos específicos do PIX até a tela; fallback pelo suporte no App, sem WhatsApp.
- [x] Testar regras e aviso na tela, aplicar migração e implantar função afetada; sem cobrança ou envio.

- 41 testes/151 asserções e 13 casos SQL passaram; aviso 409 em 1280/393px e suporte no App para 502 conferidos com rede interceptada. Migração 0066 e função ativas, JWT inválido recusado antes de consultas; sem publicação, cobrança ou envio.

## Correções do incentivo anual — 11/12
- [x] Corrigir retomada de PIX expirado e troca posterior do contrato vigente, mantendo reserva única e histórico.
- [x] Informar total à vista, renovação automática anual e cancelamento na confirmação.
- [x] Excluir recuperação do mandato PIX atual e exigir três práticas em 30 dias; migração 0065 aplicada.
- [x] 33 testes/123 asserções, 14 casos SQL e telas PIX em 1280/393/320px; função PIX implantada, sem cobrança, push real ou publicação.

## Incentivo anual — plano aprovado
- [x] Persistir elegibilidade, ofertas e cadência por cliente; gatilhos neutros e push sem WhatsApp.
- [x] Cartão de 48h no Início e incentivo em Gerenciar assinatura; abrir anual, mantendo pagamento externo nas lojas.
- [x] Preservar dias pagos na migração mensal→anual PIX e conferir cancelamento remoto com retentativa.
- [x] Testar regras, acesso, telas e tipos; implantar somente as funções afetadas, sem compra/envio de teste ou publicação.

- [ ] Conferir a primeira rodada diária: aguarda 12/12 às 11h BRT; não antecipar com disparo manual.
- Telas/regras e funções conferidas; detalhes em docs/annual-upgrade/validacao.md. Sem publicação, compra ou push de teste; pacote Android e aparelho real não conferidos.

## Previsão — plano aprovado (11/12/2026)
- [x] Lote 1: auditoria somente leitura (docs/admin/previsao-lote-1.md): livro-razão por pessoa, retenção madura PIX/cartão, ATIVA vencidas e exclusões. Parado para conferência.
- [x] Lote 2: RPC viva, registro mensal de anúncios e testes de acesso/regras aplicados; relatório em docs/admin/previsao-lote-2.md. Sem tela, implantação de funções ou publicação.
- [x] Lote 2 conferido pelo dono: acessos, escopo e valores aceitos. Base em reconciliação (192 × 167) permanece isolada; não otimizar RPC no lote 3.
- [x] Lote 3: motor puro e adaptador tipado; 24 testes Vitest passaram, 12 meses + faixas em 14,09 ms, exemplos com CPV hipotético R$1/R$2 documentados. Build OK.
- [x] Lote 3 conferido pelo dono.
- [x] Lote 4: autorização/cobertura separadas, tela /admin/previsao, gastos/custos administrativos; 36 testes, duas configurações de tipos e compilação; reautorização histórica sem dupla penalidade; navegador real em 1280/393/320px. Gravações interceptadas, tabelas vazias; relatório previsao-lote-4.md. Parado para conferência, sem publicar/implantar funções.
- [x] Lote 5: LTV/faixas, CPA só anúncio, payback por turma, equilíbrios, sensibilidade e metas locais; 52 testes, dois tipos, compilação e navegador admin 1280/393/320 passaram. Relatório previsao-lote-5.md; parado para conferência, sem publicar. Foto diária futura, sem rotina/cron.
- Não publicar.

## Origem das vendas novas — plano aprovado
- [x] Lote 1: migração 0041, validador/primeira origem e guarda; testes simulados e tipos verificados, apenas os dois consumidores da guarda reimplantados. Sem origem em checkout nem foto v2; parado para conferência.
- [x] Lote 2: origem pós-resposta conectada nas duas funções e implantação aceita; 73 testes simulados e deno check passaram. Frontend intacto; parado antes do lote 3.
- [ ] Conferência de versões/inicialização do lote 2: a ferramenta confirmou implantação com hashes de fonte, mas não expõe listagem de versões e os logs estão vazios; aguarda diagnóstico disponível ou tráfego real, sem compra de teste.
- [x] Lote 3: captura seletiva/primeira entrada, envio nas vendas novas e limpeza de search/referrer; testes simulados e navegador 1280/393/320. Sem compras, implantação ou publicação; parado para conferência.
- [ ] Lote 4: RPC/foto v2 e comparativo administrativo; aguarda conferência do lote 3.
- Não publicar; sem backfill, reativação, reautorização, troca de plano ou mudanças em mensagens.

## Indicadores — Fase 8, etapa 2
- [x] Lote 1: Receita e base + Uso e custos; 34 testes/103 asserções e Playwright das duas abas/Visão geral passaram. Build OK, sem publicação. Parado para conferência do dono.
- [x] Lote 2: Receita histórica, consulta/foto leve, Conversão/comparativo e Cancelamentos; 288 linhas preenchidas, acessos e telas simuladas conferidos. Sem publicar; parado para conferência.
- [ ] Medir a primeira revisão diária de 60 dias + mês antigo: aguarda primeira execução após 03:05 UTC de 11/12, pois o backfill já marcou a cobertura de hoje. Não alterar o cron para antecipar.
- [x] Lote 3: PIX, taxas/amostra por linha e revisão preservada; 26 testes Bun, 8 Deno, deno check e navegador 1280/393/320 claro/escuro passaram. Sem publicar; parado para conferência.
- [x] Correção PIX: pagos pela parcela/vencimento, base de entrada alternativa e paginação; 9 testes e navegador de 6 telas passaram. Banco conferido: hoje 13/5 e janela 125/67. Parado para conferência, sem publicar.
- Sem publicação; ações, pagamentos, agentes e crons preservados.

## Painel de gestão — Fase 8: piloto visual da Visão geral
- [x] Reorganizar somente a Visão geral com cinco números-chave, receita atual × anterior e detalhes recolhíveis, sem alterar cálculos.
- [x] Reutilizar cache do Panorama e churn; pagantes sem comparação porque as cinco fotos v10 atuais não preservam histórico.
- [x] 97 testes/306 asserções, dois Playwright simulados, claro/escuro e 320/393/1280px; tipagem e build OK. Documentado em docs/admin/fase-8-visual.md; aguardando aprovação visual, sem publicar.

## Painel de gestão — Fase 7: menu e áreas
- [x] Reorganizar menu por tarefa, dar acesso próprio à recuperação e abrir Indicadores após login.
- [x] Realocar blocos existentes e sincronizar abas com URL, preservando fontes, cálculos e links.
- [x] Navegação desktop/mobile, login simulado, filtro, recarga, voltar/avançar e destaque único validados; 53 testes/140 asserções e build OK. 24 cartões idênticos; lógica preservada. Relatório fase-7-menu.md; sem publicação, escrita, envio, IA ou provedor real.

## Política de guarda de dados
- [x] Suporte aditivo, política compartilhada R1–R4, prévia/confirmacão admin e documentação; somente limpeza e admin-data-erasure implantadas, sem exclusão real/publicação.
- [x] Testes simulados, SQL × dry-run todos zero, acessos, navegador interceptado e tipagem/build; 114 cancelados, 10 sem data, zero estados/auditorias reais.
- [x] Proteção contra reimportação (HMAC + filtro em admin-billing-refresh); R2/R4 financeiras liberadas; 58 testes simulados.
- [x] Disputas e evidências na regra dos 5 anos (R4 guarda até o prazo, aberta bloqueia); dry_run e SQL zero; job 29255 em dry_run:false às 06:00 UTC, sem disparo manual.
- [x] Disputa Woovi com status final (mesmo conjunto do painel) conta como encerrada; data = resolved_at ou updated_at; 5 anos do mais recente com o marco R2. 21/21 encerradas; dry_run zero; prévias sem bloqueio por disputa.

## Preservação de perfis e limpeza protegida
- [x] Corrigida somente cleanup-inactive-users: cancelados preservados, trials nunca pagantes após 12 meses.
- [x] Dry_run admin e cron: HTTP200, zero candidatos/zero exclusões; SQL concorda, 20 testes e deno check OK.
- [x] Implantada só a limpeza; job gerenciado29255 conferido às06:00UTC; job15 removido; dry_run:false apenas no próximo horário agendado.
- [x] Relatório docs/admin/limpeza-perfis.md; 114 cancelados preservados; nenhuma exclusão, mensagem, IA ou publicação na validação.

## Painel de gestão — Fase 6: conversão
- [x] Aplicar agregações administrativas de conversão e recuperação histórica.
- [x] Cron gerenciado: simulação22:41 e execução22:44 HTTP200, cinco ofertas/zero mudanças/zero erros; antigo removido, minuto17 preservado.
- [x] RPC × SQL iguais; referência207/11,200/2,95/4/0 reproduzida. 52 testes Bun, quatro Deno, onze SQL e guardas não-admin; navegador, tipagem e build OK. Relatório em docs/admin/fase-6-validacao.md; sem publicar.

## Painel de gestão — Fase 5: indicadores
- [x] Período BRT/URL unificado, exclusivos e duplicações removidos; tabela completa em docs/admin/fase-5-validacao.md.
- [x] Estrela-guia e avisos conferidos no Panorama real; 137 sessões, semanas iguais ao SQL (26/10 diverge da tabela informada); 28 dias = 63 falhas e 296 enviados, dos quais 18 do mesmo tipo/canal das falhas.
- [x] 48 testes/126 asserções e 2 testes de acesso do handler passaram, deno check das duas funções OK, navegador admin sem escritas/envios/IA, SQL e build OK. Implantadas só admin-business-dashboard e admin-engagement-metrics; sem publicar.

## Painel de gestão — Fase 4: ajustes de borda
- [x] Bloquear somente o lembrete taster durante tomada humana, concluindo sem envio nem reagendamento e tolerando falha de leitura.
- [x] Deduplicar o registro do pulo por tomada, sem fechar etapa, e impedir que erro de leitura derrube a rodada; telefone normalizado para PIX sem sessão.
- [x] Limpar a fila noturna somente ao devolver à IA, preservando a ação de assumir; painel conferido com dados fictícios e escritas/envios interceptados.
- [x] 38 testes/90 asserções, tipos sem erros novos ou Cannot find name e build OK. Implantadas somente execute-scheduled-tasks e recover-abandoned-checkout-whatsapp, sem mensagens, IA ou publicação.

## Painel de gestão — Fase 4: recuperação de checkout
- [x] Aplicar e conferir colunas de tomada humana antes de implantar funções.
- [x] Implementar fila paginada, motivos, assumir/devolver com confirmação e tomada automática antes da resposta manual.
- [x] Checagens antes do atendimento e da drenagem; pulos de templates sem marcar etapa enviada. Diffs restritos, cobrança e tarefas preservadas.
- [x] RPC administrativa materializada: 30 dias = 129 abordados, 44 responderam, 5 assinaram, 14 com humano e 2 desses assinaram; SQL independente idêntico, 1 já pagante excluído.
- [x] 30 testes unitários e 2 do handler real com rede simulada; navegador admin com escritas interceptadas, RPC anônima 401 e build OK. Implantadas só as três funções, sem IA/mensagens/publicação. deno check: nenhum Cannot find name; sete erros anteriores idênticos ao HEAD, helpers novos e resposta manual sem erros.

## Painel de gestão — Fase 3: custos de IA
- [x] Preços oficiais e câmbio editáveis em `system_config`, sem tarifa padrão; texto por tokens, voz por caracteres e imagem por unidade. Voz corrigida apenas no cálculo, sem reescrever histórico.
- [x] Consumo novo registrado de forma assíncrona nas funções auditadas; Aura recebeu somente três registros no agente principal e registros equivalentes nas auxiliares, sem mudar modelo, prompt, limites ou resposta.
- [x] Painel agrupado por Aura, negócio, conteúdo e outros, com agregação administrativa no banco, projeção, custo por cliente ativo e margem após IA. Alerta diário de R$30 preservado.
- [x] Período independente de 30 dias: painel e SQL coincidem em US$131,012653/R$668,16 para Aura; voz antes US$191,205415/R$975,15 e depois US$8,548325/R$43,60. Onze testes, build e telas autenticadas OK; nenhuma IA/mensagem executada, nenhuma gravação nas telas e sem publicar.

## Painel de gestão — Fase 2: bugs e menu
- [x] Mensagens usa os sete status reais com contagens; 663 total, 309 ativos, 191 degustação, 15 taster, 17 inadimplentes, 12 cancelando e 114 cancelados conferidos no navegador e no banco.
- [x] “Ver conversa” padronizado em `?user=`; pessoa escolhida abriu selecionada. Edição oferece os planos e status reais, preservando valores legados atuais.
- [x] Filtros D0 e sessões calculados antes da paginação: 78 D0 concluídos em quatro páginas e 2 com abandono em duas linhas; consulta de tela inicial agrupada por página.
- [x] `google/gemini-3.8-flash` aparece selecionado sem gravação habilitada e valor salvo permanece inalterado; aviso datado removido.
- [x] Menu sem Instagram, Testes, Preview Popup e Inbox Recuperação; rotas/arquivos preservados. Atalho de Indicadores abre Mensagens na aba Recuperação.
- [x] Seis testes passaram, build OK, nenhum erro de tela/rede e nenhuma escrita, configuração, mensagem ou publicação realizada.

## Painel de gestão — Fase 1: segurança
- [x] Remover de Indicadores os dois botões de disparo, seus handlers e estados exclusivos; ausência conferida no navegador administrativo.
- [x] Desativar notify-users-email com HTTP 410, sem consultas, envios ou exposição de e-mails; resposta real 410 confirmada também com administrador.
- [x] Proteger as 35 funções indicadas por administrador autenticado ou service role antes de qualquer operação; nenhuma já tinha o padrão exigido e não havia chamadas reais por cron, webhook ou outra função.
- [x] Enviar a sessão administrativa em AdminTests via invoke e preservar AdminInstances, que já usava invoke; Authorization confirmado em chamada interceptada, sem execução real.
- [x] Validar 35 recusas anônimas 401, administrador 200 apenas listando testes e usuário comum 403; 38 testes locais passaram e build OK. Nenhum disparo ou teste interno executado; sem publicar.

## Jornadas — limpeza dos disparos antigos
- [x] Remover os agendamentos periodic-content-tuesday (13) e periodic-content-friday (14); remoção confirmada pela nova listagem. Outros agendamentos preservados e operação legada conferida no banco como inativa. Convite inicial às Jornadas, relatórios, leituras e reflexões não alterados.

## Jornadas — catálogo 100% livre
- [x] Liberar leitura de qualquer jornada com progresso preservado e continuidade pela última leitura.
- [x] Teste transacional hospedado confirmou alternância, reflexões, conclusão integral cruzada, idempotência e acesso, sem deixar leitores de teste. Onze testes locais passaram; catálogo de duas jornadas, oito links, primeiro/último episódio, retorno e recarga conferidos em 320/393/1280px com gravações interceptadas. Sem publicar.

## Jornadas — episódios livres
- [x] Liberar todos os episódios da jornada escolhida, preservar progresso e corrigir conclusão fora de ordem. Antiga operação de liberação desativada; dois agendamentos legados removidos na limpeza técnica posterior.
- [x] Treze testes passaram; regressão transacional hospedada validou temporada completa, leitura fora de ordem, conclusão integral e idempotência sem deixar leitor fictício. Oito episódios e retorno conferidos no App em 393/1280px com escritas interceptadas; build OK. Hoje implantado com continuidade alinhada; chamada sem autenticação retornou 401. Sem publicar.

## Jornadas — navegação de retorno
- [x] Retorno do cabeçalho e da conclusão reabre a jornada; contexto preservado em recarga e links da vitrine/lista. Cabeçalho e atualização de perfil alinhados, sem antecipar liberações. Conferência autenticada em 320/393/1280px com escritas interceptadas, sete testes passaram e build OK; sem publicar.

## Jornadas — catálogo e leitura
- [x] Renovar vitrine com oito capas próprias, detalhes de cada jornada e continuidade de leitura; texto existente e liberação preservados.
- [x] Conferir sessão autenticada em 320/393/1280px, oito capas, detalhe, estado concluído/último lido, bloqueio de episódio futuro e abertura de texto (escritas interceptadas no teste); quatro testes de leitura passaram e build OK. Vídeos não inseridos, sem publicar.

[x] Padronizar episódios e conclusão de Jornadas com o visual atual do aplicativo e confirmar o acesso global isolado por cliente.
- [x] Transformar a antiga entrada do Meu Espaço na entrada visual e textual do aplicativo Olá Aura.
- [x] Padronizar Olá Aura como nome do aplicativo e AURA como a pessoa da conversa, deixando WhatsApp apenas como recuperação de acesso.
- [x] Corrigir os destinos de Hoje e Sobre você para abrir a conversa interna com contexto, sem desviar o cliente ao WhatsApp.
- [x] Separar resumo semanal e relatório mensal, com cartões na conversa e histórico no Percurso.
# Roadmap

## V6 — Pausa e Oração imersiva
- [x] Dissolver apresentação inicial e manter apenas o título no topo; abertura, reinício, áudio real, pausa, avanço e composição conferidos em 320/393/1280px e movimento reduzido. Build OK; sem publicar.
- [x] Integrar capa cinematográfica, título, legenda e trecho real de “Por quem eu amo” sem alterar outras cenas ou App.
- [x] Conferidos 320/393/1280px, reprodução real, pausa, avanço, fim do trecho, reinício e movimento reduzido. Onze testes de legenda passaram; build OK. Mídia oficial encaminhada no localhost; sem publicar.

## V6 — entrada das etapas do Encontro Guiado
- [x] Dar destaque ampliado às etapas 01/02/03 e assentamento suave, preservando composição e ritmo da demonstração.
- [x] Conferir entrada ampliada, sequência, pausa, reinício e movimento reduzido em 320/393/1280px; composição sem cortes e build OK. Sem publicar.

## Conversa oficial — refúgio noturno
- [x] Aplicar o visual aprovado somente à conversa: verde-noturno fosco, sálvia, lavanda no áudio, Figtree/Nunito, sem doodles nem recibos/horários individuais. Ações e demais abas preservadas.
- [x] Conferir histórico autenticado, leitura sem carregar áudio, digitação sem envio e largura em 320/393/1280px; sessão simulada apenas na rede confirma tempo/progresso e fundo aprofundado, sem criar encontro real. Build OK; reprodução/envio reais não repetidos nesta alteração visual. Sem publicar.

## Correção do acesso e do suporte da Erika
- [x] Auditar contrato ativo e fatura paga diretamente no Stripe; vigência oficial até 21/12/2026.
- [x] Impedir recuperação Woovi obsoleta de afetar contrato atual e preservar acesso vigente na escrita final.
- [x] Validar datas e inconsistência de acesso nos rascunhos; oito testes passaram, funções verificadas e implantadas.
- [x] Conferir diagnóstico no agente e no painel reais, sem envio; reconciliar perfil com contrato pago.
- [x] Conferir rascunho final no painel e entrada no App como Erika, sem bloqueio e sem abrir conversa ou enviar email.

## Prévia visual isolada do App
- [x] Conferir refúgio noturno com balões compactos e sem recibos/horários individuais somente na prévia; leitura, envio fictício, alternância de sessão e largura em 320/393/1280px verificados. Retrato real encaminhado do site oficial no teste local; App oficial preservado, sem publicar.
- [x] Testar conversa Sálvia & Linho com sessão em sálvia profundo, falas claras e áudio slim somente na prévia; alternância, leitura e envio fictício conferidos em 320/393/1280px, sem transbordamento. App oficial preservado; sem publicação.
- [x] Refinar somente prévia: card/respostas claros, Jornadas fosca lavanda, Explorar 3:4 e paisagem de login no topo rolável de 220px. Conferidos 320/455/1280px, imagens, navegação, leitura e alternância ilustrativa de sessão com cor final verde-profundo; build OK. Sem ações reais nem publicação; avisos de referências do ambiente de desenvolvimento permanecem.
- [x] Alinhar somente o Início da prévia: cabeçalho, conversa horizontal com retrato, Hoje e práticas 3:4; navegação e imagens conferidas em 320/455/1280px, build OK. App oficial e outras abas preservados; sem publicar.
- [x] Corrigir fidelidade da prévia: Hoje sem blocos extras, conversa de 13px com doodles/player slim e leitura independente, calendário no agendamento, Percurso com livros/evolução/marcos, capas proporcionais; navegação, agendamento/reagendamento, capítulos e filtros conferidos em 320/393/1280px, sem operações de clientes e build OK. Conteúdo fictício; App oficial preservado, sem publicar.
- [x] Lapidar somente prévia com base marinho fosco, paleta completa V6, Figtree e Percurso editorial; áreas, capítulos, confirmação ilustrativa e conversa local conferidos em 320/393/1280px sem operações de clientes. App oficial preservado; sem publicar.
- [x] Refinar apenas a prévia com atmosfera pérola/sálvia, conversa protagonista, práticas horizontais, superfícies orgânicas, amostra de voz e navegação translúcida; telas e controles conferidos em 320/393/1280px, sem chamadas de ações de clientes, entrada oficial separada. Sem publicar ou aplicar ao App oficial.
- [x] Criar /previa-app com telas atuais, exemplos fictícios e aparência alinhada ao site, sem alterar o App oficial.
- [x] Conferir todas as áreas em 320/393/1280px, conversa local, calendário, confirmação ilustrativa, filtros, imagens e Escape, sem transbordamento nem operações de clientes; entrada oficial separada, build OK. Não publicado.

## Teste público da V6
- [x] Direcionar raiz e V2–V5 à V6 com parâmetros preservados, retorno padrão compartilhado e medição direta habilitada; nove testes passaram, entradas e contratação conferidas no navegador sem erros, celular/computador sem transbordamento e build OK. Publicação solicitada para olaaura.com.br; conclusão da implantação ainda não confirmada.

## Acesso público ao cancelamento
- [x] Remover os links de cancelamento dos rodapés de todas as versões e atualizar Termos e Guia para o App; oito páginas conferidas no navegador, build OK. Fluxo do App e links enviados preservados, sem publicar.

## V6 editorial para comparação
- [x] Ajustar menu móvel como painel abaixo do botão, com Como funciona, Depoimentos, Planos, Dúvidas e Entrar; quatro tamanhos conferidos, toque fora, Escape e todos os destinos funcionando sem deslocar o título; build OK, sem publicar.
- [x] Aplicar ancoragem anual com mensal regular riscado, economia pelo cálculo compartilhado e total à vista claro; mensal/anual e entrada na contratação conferidos em 320/393/1366px, três testes passaram e build OK; mensal, cobrança e V5 preservados, sem publicar.
- [x] Aplicar deslize horizontal nativo nos cinco depoimentos no celular, com próximo cartão parcialmente visível, e centralizar a segunda linha com larguras iguais no computador; cinco tamanhos, acesso a todas as falas e teclado conferidos, sem transbordamento nem erros, build OK; falas e V5 preservadas, sem publicar.
- [x] Substituir os depoimentos pelas cinco falas recebidas, preservando textos e assinaturas; composição de três mais dois no computador e cartões empilhados no celular, conferidos em 320/393/820/1366px sem transbordamento, build OK; V5 preservada, sem publicar.
- [x] Compactar seção entre recursos e planos como chamadas editoriais sem depoimentos inventados; FAQ encurtado sem restringir todos os usos dos dados ao histórico. Conferidos 320/393/455/1366px, sem transbordamento nem erros, abertura da política funcionando e build OK; V5 preservada, sem publicar.
- [x] Criar três relatos viscerais entre recursos e planos, conforme autorização do usuário, identificando personagens e histórias como fictícios; não apresentar como prova social real nem incluir índices sem comprovação. Conferidos em 320/393/1366px, sem transbordamento.
- [x] Incluir privacidade nas dúvidas e junto aos planos, sem sigilo absoluto ou cancelamento em um toque; preservar comparação com IA comum e V5, sem publicar. Dúvida e link da política conferidos em três tamanhos; sete testes passaram e build OK.
- [x] Destacar o preço dos primeiros sete dias nos planos mensais, com renovação legível e botão alinhado; mensal/anual e contratação Direção com atribuição V6 conferidos em 320/393/1366px, sem transbordamento; três testes passaram e build OK. Anual, preços e cobrança preservados, sem publicar.
- [x] Integrar player da oração ao palco, sem cápsula de conversa, e ampliar a faixa da letra; quatro tamanhos conferidos, áudio, pausa e avanço reais funcionando, verso mais longo inteiro e quatro testes passaram; sem publicar.
- [x] Harmonizar agendamento com abertura editorial, horário e reserva demonstrativa em um toque, confirmação em balão e respiro sem rolagem; seis tamanhos, reinício e movimento reduzido conferidos, quatro testes passaram e build OK. App e V5 preservados, sem publicar.
- [x] Harmonizar Escuta Real com abertura central, título ancorado, duas mensagens e voz sem rolagem ou legenda; seis tamanhos conferidos sem sobreposição, leitura independente do áudio, reprodução e reinício reais verificados, três testes passaram; V5 preservada, sem publicar.
- [x] Trocar a cena da transformação por uma foto mais despojada e quente: mulher deitada no sofá, pés levantados, rindo com o celular na luz dourada do fim de tarde; conferida em 1440×900, 1366×577 e 393×852, rosto e celular livres das pílulas no celular com enquadramento e tamanhos ajustados, V5 preservada, sem publicar.
- [x] Testar transformação como cena humana central com três possibilidades concretas, substituindo a lista; seis tamanhos conferidos, imagem carregada e textos contidos, V5 preservada, sem publicar.
- [x] Corrigir apresentação dos seis benefícios para composição editorial aberta, sem caixas ou bordas, com símbolos sólidos e espaçamento amplo; conferidos 320/393/536/1366/1440px, sem transbordamento, build OK; textos, V5 e demonstrações preservados, sem publicar.
- [x] Incluir seis benefícios de transformação após a abertura, com apresentação editorial em duas colunas no computador e uma no celular; cinco tamanhos conferidos (320/393/536/1366/1440px), sem transbordamento nem erros, demonstrações preservadas em 350px móvel e 400–520px desktop. Build OK; V5 preservada, sem publicar.
- [x] Ajustar apresentações desktop à altura útil da janela (400–520px): oito tamanhos conferidos, incluindo 1366×577 e 820×577, quatro pares inteiros abaixo do cabeçalho, sem cortes de controles ou transbordamento; síntese, leitura e escolha ilustrativa funcionando. Celular preservado em 350px, dois testes passaram e build OK; V5 preservada, sem publicar.
- [x] Padronizar os quatro pares de apresentação no desktop em 560px, com controles separados do conteúdo; seis tamanhos conferidos, fases completas, síntese, leitura e escolha ilustrativa funcionando, sem transbordamento nem erros. Celular preservado em 350px, dois testes passaram; sem publicar.
- [x] Padronizar as quatro apresentações e abertura em 350px, com cenas reorganizadas e entradas concluídas em até três segundos; seis tamanhos conferidos, leitura sem áudio, voz e oração reais, síntese, escolha ilustrativa, retorno ao início e contratação com atribuição V6 verificados. Dois testes passaram; V5 preservada, sem publicar.
- [x] Revisar toda a V6 com mais respiro no slogan, identificações, explicações, práticas, planos e rodapé; conferidos 320x575, 360x640, 393x575/740/852, 430x780, tablet e desktop, menu, mensal/anual, dúvidas e contratação com atribuição; V5 preservada, sem publicar.
- [x] Reduzir cabeçalho móvel para 46px, manter Começar visível e Entrar no menu, devolver 40px de respiro ao slogan; conferidos 320/360/393px e desktop, menu e contratação com atribuição V6, sem transbordamento nem erros; sem publicar.
- [x] Simplificar abertura com quatro identificações curtas em duas linhas, sem ponte intermediária; conferidos 393x575, 320/360px e desktop, sem transbordamento; card móvel de aproximadamente 300px, slogan preservado e botão com atribuição V6, sem publicar.
- [x] Compactar cabeçalho e abertura móvel, preservando slogan; quatro pílulas e botão inteiros em 320/360/393px, menu e contratação conferidos, desktop preservado, sem publicar.
- [x] Trocar pergunta aberta por quatro pílulas fixas de identificação, preservando foto/frase e colocando a chamada para o primeiro passo abaixo; conferidos 320/393/1440px, botão abre contratação com atribuição V6 e sem chamadas ao agente público, sete testes passaram, sem publicar.
- [x] Compartilhar identidade oficial da Aura entre App e abertura, retirar linguagem analítica e faixa mínima; 22 simulações e 7 testes locais passaram, além de 5 testes públicos de proteção. App preservado byte a byte após expansão da identidade; conversa e checkout conferidos em 393/1440px. Última repetição visual bloqueada pelo limite de rede já exercitado; naturalidade ainda sujeita à revisão humana, sem publicação.
- [x] Substituir pílulas por pergunta livre, três balões curtos contextuais e convite; 11 testes passaram com chamadas reais, incluindo ataques, relato com palavrão, segurança e limite de rede. Celular/computador, recusa direta, texto preservado e checkout conferidos; contadores privados, V5 preservada, sem publicação.
- [x] Reconstruir naturalidade exclusivamente com balões isolados da conversa, entrada cadenciada e voz oficial, sem alternativa genérica nem card interno; conferidos 320/393/820/1440px, altura estável, leitura sem carregar áudio, reprodução/pausa, retorno ao início e movimento reduzido. Mídia oficial encaminhada para teste local; V5 preservada, sem publicação.
- [x] Harmonizar o card explicativo do comparativo com título editorial curto “Escuta real, não conselhos prontos.”, descrição enxuta e tipografia/espaçamentos compartilhados, preservando a demonstração.
- [x] Colocar as explicações antes das quatro apresentações no celular e reconstruir comparação sequencial: mensagem → IA comum → saída completa → Olá Aura em largura integral, com mudança suave para sálvia. Conferidos 320/393/820/1440px, altura estável, leitura sem áudio, reprodução/pausa oficiais, reinício ao sair e movimento reduzido; sem transbordamento nem erros, build OK. Mídia oficial encaminhada no teste local; V5 preservada, sem publicação.
- [x] Restaurar explicação editorial com texto reforçado: ao lado no computador e abaixo no celular. Conferidos 320/393/820/1440px, sequência completa, leitura/recolhimento e reinício, sem sobreposição/transbordamento nem erros; build OK. Áudio e V5 preservados, sem publicação.
- [x] Substituir oficina por cuidado não reconhecido (opção 3), com falas adaptadas sem dados pessoais e nova voz oficial Inworld (12,816 s). Conferidos 320/393/1440px: mensagem central → IA comum → Aura, altura estável, sem sobreposição/transbordamento, leitura sem carregar áudio, reprodução completa/pausa/reinício e movimento reduzido; build OK. Mídia real encaminhada pelo domínio oficial no teste local; V5 preservada, sem publicação.
- [x] Revelar mensagem central por 3 segundos, subida suave, IA comum e Olá Aura em sequência, mantendo o resultado final; início somente com metade do palco visível. Conferidos 320/393/1440px, altura estável, pausa/reinício, leitura sem áudio e movimento reduzido; build OK. V5 preservada, sem publicação.
- [x] Ajustar rótulo IA comum, leitura por ícone junto à duração e alturas alinhadas; remover identificação da Olá Aura como inteligência artificial na apresentação do site. Conferidos 320/393/536/1440px sem transbordamento; 667px no celular de 393px, leitura sem carregar áudio, reprodução/pausa reais e FAQ/abertura verificados; build OK. V5 e avisos profissionais preservados, sem publicação.
- [x] Compactar comparativo e diferenciar IA genérica em cinza, com 64% da largura para a Olá Aura no celular: bloco completo 682px em 393px (antes 1.213px), arte 580px; arte 653px em 320px. Conferidos 320/393/536/1440px, leitura sem carregar áudio, reprodução/pausa, movimento/reinício e movimento reduzido; sem transbordamento nem erros, build OK. Voz oficial preservada, mídia real encaminhada pelo domínio oficial no teste local; V5 preservada, sem publicação.
- [x] Reconstruir o comparativo lado a lado e gerar a continuação aprovada na voz oficial Inworld da Aura (11,616 s, transcrição conferida); 320/536/1440px, leitura sem carregar áudio, reprodução integral, pausa/reinício e movimento reduzido verificados, build OK. Mídia real do domínio oficial encaminhada no teste local; V5 preservada, sem publicação.
- [x] Substituir “Uma resposta em bloco” por comparação ilustrativa da mesma situação: orientações de IA geral versus conversa da AURA, com títulos legíveis e voz existente. Conferidos 320/536/1440px, leitura sem reprodução, pausa/reinício e movimento reduzido; sem erros de tela, build OK. Não é teste entre modelos; V5 preservada, sem publicação.
- [x] Destacar o Encontro Guiado com estrutura Olá Aura, fases em cartões contrastantes, síntese e movimento; conferidos 320/393/536/820/1440px, pausa, reinício e movimento reduzido, sem sobreposição nem erros. V5 e funcionamento do App preservados; sem publicação.
- [x] Reorganizar em quatro valores distintos: encontros, naturalidade cadenciada, praticidade e práticas; 320/393/1440px, pausas, leitura, escolha ilustrativa de horário, contratação e movimento reduzido conferidos. Amostra de voz Erinome com reprodução/pausa real verificada via CDN oficial; três testes de oferta passaram, build OK. V5/preços preservados, sem publicação.
- [x] Substituir as cinco telas inteiras por elementos isolados do App, rotulados como demonstrações ilustrativas, com entradas cadenciadas ao rolar. Conferidos 320/393/820/1440px sem cortes internos, pausa/continuação/reinício, leitura, movimento reduzido e contratação; oito testes passaram. V5 e preços preservados, sem publicação.
- [x] Reconstruir V6 com abertura interativa, contraste vivo e cinco benefícios pareados; remover fotos conceituais e apresentação redundante. Conversa/agendamento/oração usam gravações reais; voz/percurso usam enquadramentos animados de capturas reais fictícias, não novas interações. Conferidos 320/393/1440px, reprodução/pausa, movimento reduzido, menu e checkout; seis testes passaram. CDN retornou os arquivos reais pelo navegador do site; localhost precisou encaminhar mídia no teste. V5/preços preservados, sem publicação.
- [x] Produzir e integrar apresentação de marca horizontal/mobile e cinco recortes animados: conversa, voz/leitura, encontro, percurso e autocuidado por último. Reprodução, pausa, reinício, movimento reduzido e contratação conferidos em 320/393/1440px; seis testes passaram. Arquivos reais servidos localmente no teste, sem comprovar entrega CDN no navegador. V5 preservada, sem publicação.
- [x] Renovar a V6 com seis situações e imagens próprias, abertura humana, contraste cromático e movimento; conferir 320/393/536/768/1440/1920px, menu, planos, contratação e preferência por movimento reduzido. Oito testes passaram; V5 e preços preservados, sem publicação.
- [x] Integrar a nova apresentação dinâmica de 20,4s, com pôster e reprodução silenciosa ao rolar; pausa e reinício verificados em 393/1440px com o arquivo final servido localmente. V5 preservada, sem publicação.
- [x] Redesenhar a composição: conversa no início, superfície contínua, hierarquia editorial e planos amplos; 320px, 393px e desktop sem transbordamento, exemplos/alternância anual/destino de contratação verificados. Três testes passaram e build OK. Imagens gerenciadas conferidas com respostas reais do domínio oficial; V5 e preços preservados, sem publicação.
- [x] Criar /v6 clara com tipografia chumbo, sálvia e demonstração da conversa; /v5 e contratação preservadas.
- [x] Conferir navegação móvel, seleção da conversa, mensal/anual, plano/ciclo no checkout, vídeo/som/pausa e dúvidas; 320px, 393px, 536px e desktop sem transbordamento. Seis testes de preços passaram, build OK; mídia gerenciada validada com arquivos reais do domínio oficial porque localhost não serve essa mídia. Sem cobrança ou publicação.

## Jornada demonstrativa para UGC e lojas
- [x] Reconstruir somente a conta fictícia Marina: 138 mensagens, seis encontros de 45 minutos, dois por mês, com continuidade de setembro a novembro e sem dados de clientes.
- [x] Alinhar Percurso, três reflexões guardadas pelo fluxo existente, seis evidências, quatro viradas, duas cartas/capítulos, três leituras semanais e retrato à mesma história; próximo encontro preparado para 06/12 às 19h BRT.
- [x] Validar autenticado: todas as 138 mensagens, leitura sem reprodução, áudio individual/pausa, capítulos, calendário e preparação persistida, retrato e desktop; dez testes passaram. Corrigir datas de calendário que criavam capítulo fantasma no mês anterior: dois capítulos confirmados na prévia BRT, build OK; essa correção de código aguarda publicação.

## Apresentação do App no Instagram
- [x] Produzir rascunho do Story 2: 34 s, 1080×1920, 60fps, sem sons de digitação; quadros conferidos, telas recriadas com dados fictícios, sem alterar o App ou publicar. Voz atual não confirmada e trilha diferente do Story 1; movimento em reprodução e escuta não verificados.
- [ ] Revisar fidelidade do Story 2 antes da versão final: remover destaques artificiais da conversa, conferir telas demonstrativas contra o App e validar movimento/áudio em reprodução; rascunho entregue para avaliação, não aprovado como final.
- [x] Produzir e revisar o primeiro rascunho do Story 1: vídeo vertical 1080×1920, 32,4 s, conversa demonstrativa recriada, voz de teste existente e música; revisão de movimento e áudio relatada pelo produtor e quadros conferidos. Identidade vocal atual não confirmada; sem alterar o App ou publicar.

## Refinamento do quiz aprovado
- [x] Harmonizar toda a página de pagamento com sálvia vivo, seleção branca, textos nítidos e a mesma paleta no PIX e botão fixo, preservando preços e funcionamento.
- [x] Destacar outros planos em card “Planos com 4 ou 8 encontros” e mover aviso médico para o rodapé; quiz completo e abertura dos planos conferidos em 393px e desktop, sem erros; seis testes passaram. Aguarda publicação.
- [x] Encurtar a última pergunta e as respostas, preservar a leitura e mover Refazer teste para depois dos depoimentos.
- [x] Alinhar todos os convites à oferta mensal de sete dias por R$ 6,90, com continuidade R$ 29,90/mês; anual explícito e pagamento embutido claro, sem alterar checkout independente.
- [x] Conferir perguntas, leitura, oferta, métodos de pagamento, retorno, recomeço e recarga em 320px, 536px e desktop, sem transbordamento nem erros; seis testes passaram. Sem executar cobrança; aguarda publicação.

## Leitura das mensagens de voz
- [x] Compactar o balão com duração, leitura e horário na mesma linha; conversa autenticada verificada em 393px, 320px e desktop, sem transbordamento, reprodução ou solicitações de áudio ao abrir/recolher o texto. Aguarda publicação.
- [x] Adicionar “Ler mensagem” e “Ocultar texto” dentro do balão com o texto existente; abertura/recolhimento verificados na conversa autenticada em celular e desktop, sem carregar, recuperar ou reproduzir áudio, sem erros de tela. Aguarda publicação.

## Publicação da conversa
- [x] Excluir a página de teste da conversa: endereço agora abre 404; Checkout V2 ativo confirmado no site sem alterações nesta tarefa; compilação OK e nova verificação sem críticos. Versão limpa preparada para publicação.

## Clipes do App para anúncios
- [x] Gravar conversa v3 em velocidade normal: quatro trocas reais na conta fictícia, 139,4 segundos, 1080×1920 sem áudio; sequência visual e decodificação conferidas.
- [ ] Capturar a transição contínua ao iniciar sessão: início confirmado na conta fictícia e resposta real gravados, mas o estado visual só apareceu após recarregar na captura; clipe v2 é material parcial, não comprova a transição solicitada. Depende de investigar a atualização visual antes da gravação final.
- [x] Clipe conversa v2: envio real na conta fictícia Marina e resposta real da AURA confirmados; espera acelerada sinalizada, pergunta final inteira, 1080×1920 sem áudio; quadros e decodificação conferidos, materiais reunidos em coleção.

## Degustação gratuita (campanha "Experimente grátis")
- [x] Auditar e simular a degustação em 13/10: 48 combinações de plano/ciclo, validações e cadastro existente, PIX trimestral/identidade de repetição, falha de cópia, cancelado versus ativo, pedido de cartão com ciclo/source corretos, agendamento autenticado simulado e leitura pela tela em Android/iPhone; 32 testes internos passaram. Confirmadas colunas/funções/trigger hospedados e acesso real de Eduardo. Sem cobrança ou sessão real; sem erros de página e build OK.
- [x] Corrigir confirmação falsa de plano ativo, falha silenciosa de cópia PIX, convite ausente no Safari sem Notification, orientação iOS substituída por outro aviso, estado visual de push e perda do toque antes do pedido de permissão. Cadastro com falha de entrada não promete WhatsApp enviado.
- [ ] Validar entrada nova real e sessão cortesia completa, consumo de oração/meditação, Stripe EmbeddedCheckout com aprovação/3DS e ativação Woovi real preservando próxima sessão/cota; depende de conta isolada e transações autorizadas, não comprovado pela simulação.
- [ ] Validar permissão, registro, entrega e abertura de push em Android e iPhone físico instalado; emulação foi Chromium com perfis móveis, WebKit indisponível no sandbox.
- [x] Página /degustacao e /teste-gratis com nome, WhatsApp e e-mail, entrada direta no App, sem cartão.
- [x] Sessão cortesia isenta de cota; próximo encontro agendável, mas só começa com plano; Aura sem falar de planos e propondo o próximo encontro.
- [x] Uma oração e uma meditação de cortesia; demais abrem os planos.
- [x] Modal de planos no App com PIX Automático na própria tela, sem preço de entrada R$ 6,90; ativação inicia o ciclo no pagamento.
- [x] Cartão e PIX Automático no modal, com quatro ciclos e cartões sem transbordamento móvel.
- [ ] Teste ponta a ponta com cadastro real e pagamento real (não feito para não gerar cobrança nem mensagem real).
- [ ] Lembretes de meio de semana (push/WhatsApp) convidando ao uso — aguardando aprovação dos textos.

## Ajustes proporcionais de plano
- [x] Atualizar nome nas próximas trocas e separar ajustes de mensalidades/conversões; 28 testes/83 asserções passaram e build OK. Três eventos históricos reclassificados, incluindo R$4,30 de 09/10; auditoria do Subscribe já enviado à Meta preservada.
- [x] Corrigir a descrição da assinatura existente para Essencial mensal; retorno oficial mantém preço R$29,90 e status ativo. Pagamento de R$4,30 confirmado como succeeded, sem nova cobrança. Não simulada troca real para evitar cobrar cliente.
- [ ] Corrigir descrição do pagamento antigo: operação de atualização de pagamento/cobrança não está disponível no conector nesta sessão; assinatura corrigida, mas pagamento antigo ainda mostra Transformação.
- [ ] Confirmar execução hospedada das novas regras em ocorrência natural; testes locais passaram, sem provocar cobrança nem reenviar webhook. Subscribe histórico aceito pela Meta não foi desfeito.

## Reposição da sessão da Daiane
- [x] Compensar sessão de Daiane Petarnella de 08/10 sem apagar histórico nem alterar plano: cota hospedada 3/4, duas agendadas mantidas, regra de agendamento e agente atualizados. Aviso aceito pelo WhatsApp e registrado; a verificação repetiu indevidamente o envio (dois registros), sem nova sessão liberada. Entrega/leitura não confirmadas. Tela atualizada na prévia, publicação pendente; fluxo da cliente não simulado para não criar sessão real.

## Recuperação da conversa
- [x] Adicionar registros de falhas da geração Google com status permitido, causa classificada, duração e correlação aleatória; sem corpo bruto, conteúdo terapêutico, chamadas adicionais ou rotina periódica. Sete testes passaram, incluindo wrapper real com rede simulada (sucesso, 503 e transporte); build OK. Nenhuma falha real foi provocada; origem histórica permanece sem comprovação e registro hospedado aguarda uma ocorrência natural.
- [x] Separar leitura de balões do estado da Aura, limitar esperas e registrar duração de consultas falhas; janela sobreposta evita lacunas de sequência. App atualizado na prévia; publicação pendente.
- [x] Persistir recuperação limitada de turnos, com retomadas autorizadas e desarme após drenagem; silêncio com turno sem resposta impede conclusão e pausa no teto operacional. Funções implantadas, sem alterar o avaliador.
- [x] Seis testes passaram: consulta de estado bloqueada/falha, política de erros e proteção contra conclusão com turno sem resposta. Conversa autenticada respondeu sem erros; fila hospedada retomou pendência já respondida, resolveu e removeu o agendamento sem duplicar balões. A origem histórica exata dos 50/46 segundos continua sem comprovação; não houve simulação hospedada de indisponibilidade longa da IA.

## Suporte por e-mail
- [x] Integrar ofertas comunicadas e eventos comerciais ao suporte, com preço compartilhado com a cobrança, titularidade/validade verificadas e sem consulta ao conteúdo terapêutico. Oferta vencida bloqueia PIX cheio; renovação exige aprovação administrativa, nova oferta rastreável e revisão do rascunho. 33 testes passaram; Beatriz: oferta original preservada, condição autorizada de 30% = R$20,93/mês e rascunho persistido conferidos no painel, link real abriu no mesmo valor. Nenhum e-mail enviado nem pagamento realizado; página de reautorização aguarda publicação para repassar o ID da oferta.
- [x] Reconhecer cancelamento Woovi já confirmado no mesmo ticket e mandato e superar falha antiga após confirmação nova, sem liberar outras operações pendentes. Funções disponibilizadas, 18 testes passaram; duas aprovações autenticadas retornaram already_canceled e recibos persistidos, sem nova chamada de cancelamento. Envio bloqueado apenas na simulação para não mandar rascunho com data incorreta; entrega SMTP não verificada.
- [x] Alinhar suporte às áreas e ações reais do App; troca orientada pelo menu da conta, execução antiga bloqueada e contexto sem conteúdo terapêutico. Seis testes passaram, funções verificadas e menu/diálogo conferidos autenticados; nenhuma mensagem enviada ou cobrança executada. Rascunhos anteriores precisam ser regenerados.
- [x] Ajustar retenção breve e reembolso por garantia/evidências, incluindo histórico de respostas enviadas; seis simulações de ações com IA aprovadas sem envio nem execução financeira, e testes da política/linguagem pendente. Rascunhos financeiros continuam sujeitos à revisão humana.
- [x] Corrigir importação travada e recuperar 15 mensagens, incluindo original de 8,87 MB; entrada em lotes e agendamento protegido. Pedido de Jana recebido em 02/10 às 21h22 BRT conferido no painel autenticado; botão verifica caixa vazia, dois testes passaram e nenhuma resposta/cancelamento foi executado. Mensagens grandes ficam completas em anexo .eml para revisão humana.

## Panorama do negócio
- [x] Conferir fontes paginadas, entradas/saídas e bases mensais: corrigir atribuição por E2E oficial, duplicação de entradas e cobertura inicial imediata Asaas. Doze meses locais e hospedados coincidem; validação autenticada de gráfico/filtro sem erros. Não equivale a auditoria contábil integral.
- [x] Incluir semana paga e separar base/perdas de experimentação e recorrência; preservar cobertura histórica e ocultar taxas incertas. 16 testes/45 asserções passaram. Cálculo local sobre registros reais: outubro 157 = 26 semanas + 131 recorrentes, parcial; gráfico/filtro testados autenticados com resposta recalculada localmente, sem erros.
- [x] Confirmar disponibilização da função de churn v3: resposta real autenticada conferida, gráfico e filtro de 3 meses funcionando, sem erros; leitura em 4,43 s, sem consultar provedores na abertura. 18 testes/50 asserções passaram.
- [x] Criar e validar gráfico de churn mensal: 12 meses, filtros 3/6/12, base inicial por pessoa, taxa/perdas e mês parcial. Conta administrativa: 4,22 s, filtro correto, sem erros e sem atualização financeira na abertura; 13 testes/38 asserções passaram.
- [x] Concluir os sete casos do churn: E2E e correlação original corrigem cinco Woovi; origem IMMEDIATE_PAYMENT_AND_RECURRING_QR_CODE e start_date comprovam duas entradas Asaas. Salvas quatro cópias Woovi ausentes, paginação oficial completa. Versão 4: nenhuma identidade/fim/data pendente, outubro base 169 (33 semana/136 recorrentes), 17 perdas, 10,06% parcial; consultas oficiais Asaas seguem 401, usadas evidências contratuais já registradas. Sem alteração de cobranças ou acesso.
- [x] Corrigir regressão de receita e abertura lenta: cartão completo (290 assinaturas/742 faturas), PIX paginado, potencial separado de cobertura paga. Teste autenticado: abertura 1,99 s, cópia persistida, sem consultas de provedores; 9 testes/30 asserções passaram.
- [x] Implementar conciliação de receita por pagamento do ciclo, vínculo perfil/autenticação, ciclos semestrais e todos os meios; separar experimentação, risco e valores sem comprovação. Sete testes passaram, fontes PIX completas conferidas (517 contratos Woovi, 573 cobranças), layout sem erros.
- [x] Confirmar disponibilização da versão 8: resposta autenticada hospedada via SNAPSHOT conferida, potencial R$5.488,69 em 164 contratos/163 clientes, sem atualização financeira na abertura; pendências de comprovação continuam separadas.
- [ ] Resolver evidências ausentes: quatro contratos PIX sem cobertura comprovada e um cartão sem perfil; faltam dados oficiais, sem inventar vínculo ou cobertura e sem alterar acesso/cobranças.
- [x] Implementar gráfico de conversão semanal para primeira mensalidade com coortes, cancelados e exclusão de semanas futuras; 7 testes passaram e fórmula PIX conferida com 225 semanas reais.
- [x] Disponibilizar cópia completa do cartão e funções atualizadas; testes da conversão passaram. Leitura autenticada e filtro de 30 dias usam cópias, sem conferência financeira na abertura.
- [x] Ajustar somente a atualização financeira para cada 6 horas (00h, 06h, 12h e 18h BRT); agendamento ativo e autenticação protegida conferidos, sem chamada financeira na rotina administrativa de 5 minutos.
- [x] Separar conferência dos provedores da abertura: leitura somente das cópias persistidas, atualização no agendamento administrativo existente e última conferência visível. Testado na conta de Eduardo: abertura em 5,7 s, nenhuma chamada de conferência, filtros e valores preservados, sem erros. Asaas ainda não disponibilizou três vencimentos antigos na atualização separada.
- [x] Corrigir paginação de parcelas/extrato Woovi, recuperação Asaas e identificadores locais; 11 testes passaram, extrato real percorreu 373 lançamentos e painel autenticado foi conferido sem alterar cobranças. A inspeção do extrato não equivale à conciliação contábil individual de todas as entradas.
- [x] Corrigir mensalidades com fontes rastreáveis, recuperação em lotes de parcelas oficiais, recebimentos independentes e lacunas explícitas.
- [x] Corrigir retorno, cobrança por fatura única, cancelamento da base inicial, normalização de receita por ciclo e sessões; recortes de cartão e estimativas identificados.
- [x] Validar 13 asserções financeiras e painel autenticado com dados reais: 01–04/10 e 30 dias, sem lacunas nas parcelas consultadas, sem erros de execução. A conferência cobre fontes registradas e parcelas oficiais; não certifica auditoria contábil integral de extratos.
- [x] Criar visão geral com gráfico diário de mensalidades previstas versus recebidas, quantidade/R$, 30 dias e filtros.
- [x] Separar uso, sessões e detalhes de custos para limpar a área de Engajamento.
- [x] Validar consulta financeira real, filtros, detalhes por dia e gráficos na conta de Eduardo; previsão PIX limitada aos registros existentes e mandatos ativos/aprovados, sem inventar histórico ausente.

## Tela inicial
- [x] Testar foto com fundo pérola aquecido, liso e sem objetos no convite à conversa; avatar de 56px carregado e abertura da conversa conferidos na conta autenticada, sem erros. Foto original preservada nas demais telas; aguarda avaliação e publicação.
- [x] Testar fundo de casa com luz natural na foto do convite à conversa; duas variações guardadas, primeira aplicada apenas ao card. Foto carregada e abertura da conversa autenticada conferidas em 393×575, sem erros; entrega de imagens local encaminhada ao endereço público. Imagem original preservada nas demais telas; aguarda avaliação e publicação.
- [x] Criar capas individuais para as seis meditações; imagens distintas carregadas na biblioteca e capa correspondente na reprodução conferidas na conta de Eduardo. Aguarda publicação do App.
- [x] Meditações renovada com imagens próprias, biblioteca compacta e reprodução dedicada; áudio real, pausa, avanço, busca, filtros e telas pequena/grande conferidos na conta de Eduardo sem erros. Aguarda publicação do App.
- [x] Preparar e conferir prévias privadas da página de Meditações e da reprodução; imagens carregadas, texto legível e sem transbordamento. Somente proposta visual, sem reprodução real ou alteração no App dos clientes.
- [x] Aplicar a prévia aprovada com áreas agrupadas, práticas visuais e Movimento próprio; navegação autenticada de Eduardo, Orações, Meditações, Movimento, conversa e telas pequena/grande conferidos sem erros. Aguarda publicação do App.

## Orações
- [x] Incorporar capa em tela inteira no player oficial e abrir com legenda sincronizada visível, mantendo só ouvir opcional e fundo suavizado na leitura; três orações conferidas em 320/393/1280px, legenda na abertura, alternância, áudio real, pausa, avanço com mudança da frase e fechamento funcionando, build OK. Sem publicar.
- [x] Tornar o destaque dinâmico por horário de Brasília e dia: manhã 5h–12h, noite 18h–5h e demais temas à tarde; alternância cobre as 16 orações. Limites, madrugada, capas e reprodução dos três períodos conferidos na conta de Eduardo, sem erros; player preservado e build OK. Aguarda publicação do App.
- [x] Incluir “Deus, em Ti eu confio” no tema Fé com gravação enviada (166,860 s), capa própria e 26 frases sincronizadas à narração. Áudio hospedado idêntico ao envio; reprodução, pausa, busca por frase, modo só ouvir e retorno ao tema conferidos na conta de Eduardo, sem erros; build OK. Aguarda publicação do App.
- [x] Incluir “Deus, quero estar mais perto de Ti” no tema Fé com gravação enviada (142,885 s), capa própria e 25 frases sincronizadas; transcrições independentes coincidem e áudio hospedado é idêntico ao envio. Reprodução, pausa, busca por frase, modo só ouvir e retorno ao tema conferidos na conta de Eduardo, sem erros; build OK. Aguarda publicação do App.
- [x] Devolver impacto visual à biblioteca com oração em destaque, capas maiores, descrições e temas discretos; 14 orações, oito filtros, áudio hospedado do destaque, pausa, modo só ouvir e retorno ao tema conferidos na conta de Eduardo em telas pequena/grande, sem erros. Player preservado; aguarda publicação do App.
- [x] Reorganizar biblioteca com abertura ampla, oito filtros por tema e capas menores; 14 orações, todos os filtros, abertura do player, modo só ouvir e retorno preservando tema conferidos na conta de Eduardo em telas pequena/grande, sem erros. Player preservado; build OK. Aguarda publicação do App.
- [x] Incluir “Que eu possa florescer de novo” com áudio aprovado (171,776 s), capa própria e 27 frases extraídas da gravação; áudio hospedado idêntico ao enviado. Reprodução, pausa, busca por frase, rolagem, modo só ouvir e saída conferidos na conta de Eduardo em telas pequena/grande sem erros; build OK. Aguarda publicação do App.
- [x] Incluir “Deus, renova minha esperança” com gravação aprovada (133,322 s), capa própria e 25 frases sincronizadas; texto completo conferido por transcrição independente, áudio hospedado idêntico ao envio. Reprodução, pausa, busca, rolagem, modo só ouvir e saída testados na conta de Eduardo em telas pequena/grande sem erros; build OK. Aguarda publicação do App.
- [x] Incluir “Guia meus passos hoje” com áudio aprovado (155,532 s), capa própria e 27 frases extraídas da gravação; reprodução, pausa, busca, rolagem, modo só ouvir e saída conferidos na conta de Eduardo em telas pequena/grande sem erros. Áudio hospedado idêntico ao enviado; teste local utilizou os mesmos bytes com suporte a intervalos. Build OK; aguarda publicação do App.
- [x] Incluir “Antes de começar, estou aqui” com áudio aprovado (149,918 s), capa própria e 30 frases extraídas da gravação; reprodução, pausa, busca, rolagem de frase longa, modo só ouvir e saída conferidos na conta de Eduardo em telas pequena/grande, sem erros. Áudio hospedado idêntico ao enviado; teste local utilizou os mesmos bytes com suporte a intervalos. Build OK; aguarda publicação do App.
- [x] Incluir “Pela vida e por quem caminha comigo” com áudio aprovado (141,411 s), capa própria e 22 frases extraídas da gravação; reprodução, pausa, busca, rolagem, modo só ouvir e saída conferidos na conta de Eduardo em telas pequena/grande, sem erros. Áudio hospedado idêntico ao enviado; teste local usou esses mesmos bytes com suporte a intervalos. Build OK; aguarda publicação do App.
- [x] Incluir “Obrigado pelo cuidado de cada dia” com áudio aprovado, capa própria e 22 frases extraídas da gravação; reprodução, pausa, busca por frase, modo só ouvir e saída conferidos na conta de Eduardo sem erros. Áudio hospedado retornou 200 e é idêntico ao enviado; teste local usou os mesmos bytes com suporte a intervalos. Build OK; aguarda publicação do App.
- [x] Incluir “Coragem para ser quem sou” com áudio aprovado, capa própria e 26 frases extraídas da gravação; reprodução, pausa, busca por frase, modo só ouvir e saída conferidos na conta de Eduardo sem erros. Áudio hospedado idêntico ao enviado; teste local usou os mesmos bytes com suporte a intervalos. Build OK; aguarda publicação do App.
- [x] Incluir “Coragem para viver a vida” com áudio aprovado, capa própria e 25 frases alinhadas à gravação; reprodução, pausa, busca por frase, modo só ouvir e saída conferidos na conta de Eduardo em telas pequena/grande sem erros. Áudio hospedado retornou 200 e bytes idênticos ao enviado; teste local serviu os mesmos bytes com suporte a intervalos. Build OK; aguarda publicação do App.
- [x] Incluir “Deus, sustenta meus passos” com áudio aprovado, capa própria e 23 frases alinhadas à gravação; reprodução, pausa, busca por frase, modo só ouvir e saída conferidos na conta de Eduardo em telas pequena/grande sem erros. Áudio hospedado retornou 200 e bytes idênticos ao enviado; teste local serviu esses mesmos bytes com suporte a intervalos. Aguarda publicação do App.
- [x] Incluir “Deus, renova minhas forças” com áudio aprovado, capa própria e 24 frases alinhadas à gravação; reprodução, pausa, busca por frase, modo só ouvir e saída conferidos na conta de Eduardo sem erros. Áudio publicado retornou 200; teste local utilizou esses mesmos bytes com suporte a intervalos, pois o endereço de mídia não é servido pelo localhost. Aguarda publicação do App.
- [x] Incluir “Por quem eu amo” com áudio enviado, capa própria e 24 frases fiéis à narração sincronizadas; reprodução real, pausa, busca por frase e modo só ouvir conferidos na conta de Eduardo sem erros. Aguarda publicação do App.
- [x] Incluir “Quando a mente não desliga” com áudio enviado, capa própria e 18 frases extraídas da narração e alinhadas; reprodução real, pausa, busca por frase e modo só ouvir conferidos na conta de Eduardo sem erros. Aguarda publicação do App.
- [x] Incluir “Quando não sei qual caminho seguir” com áudio enviado, capa própria e 21 frases alinhadas; reprodução real via CDN, pausa, busca por frase, modo só ouvir e oração anterior conferidos na conta de Eduardo sem erros. Aguarda publicação do App.
- [x] Integrar a oração aprovada com player ampliado, 25 frases alinhadas ao áudio final e modo só ouvir; reprodução, pausa, avanço, início/fim e telas pequena/grande conferidos na conta de Eduardo. Áudio CDN confirmado; conferência local usa a mesma gravação com suporte a intervalos. Aguarda publicação do App.

- [x] Concluir a revisão final do Movimento: atribuição global, Voz do Movimento, mensagens editáveis, autorização individual do Mural, segurança, engajamento e validação administrativa.
- [x] Refinar a página do Movimento: enquadramento móvel da foto, primeira tela mais objetiva e adesão com mais contexto e presença visual.

- [x] Corrigir a confirmação de WhatsApp no acesso ao App: enviar o telefone mesmo com verificação automática concorrente, aceitar corpo sem content-length e manter a tela estável para mostrar o resultado.
- [x] Simular a confirmação no navegador com uma conta autorizada: mostrar a solicitação, enviar telefone à função real, abrir a conta e manter o acesso após recarregar; a busca inicial foi controlada apenas para reproduzir a tela sem alterar cadastros.
- [x] Consolidar o histórico da Isabella no acesso atual e confirmar entrada, recarga e leitura completa.
- [x] Tornar atômico o vínculo de contas antigas ao acesso atual, impedindo que novas tentativas dividam dados entre identidades.
- [x] Impedir que falha momentânea ao consultar o PIX vire indisponibilidade, com novas tentativas, verificação no clique e diagnóstico detalhado.
- [x] Concluir a correção estrutural do PIX: compra independente da sonda, intenção idempotente, reconciliação de resposta ambígua e recuperação automática de tentativas presas.

- [x] Criar links individuais da conta demo válidos por 7 dias, com entrada direta e sessão persistente.
- [x] Preservar a jornada fictícia da Marina e remover somente as simulações técnicas posteriores.

- [x] Deixar um fio legítimo em cada sessão concluída, registrá-lo separadamente e retomá-lo no encontro seguinte sem fala padronizada, tarefa artificial ou cobrança.
- [ ] Validar a passagem completa do fio entre duas sessões reais novas; depende de uma sessão concluída após esta mudança e do encontro seguinte.
- [x] Impedir fechamento prematuro quando o cliente ainda revela ou narra material vivo, com classificação semântica, trava determinística e simulações contrastantes.

- [x] Comparar uma nova sessão completa da Marina, eliminar checagens mecânicas e impedir cadência de questionário sem perder profundidade.
- [x] Validar novamente o fechamento da Marina sem reabrir investigação após a despedida.

- [x] Registrar por cliente a abertura pelo ícone da tela inicial e exibir a última abertura na Gestão de Usuários, sem presumir instalação por acesso no navegador.
- [x] Corrigir e validar o botão administrativo que copia o link temporário da conta de demonstração da Marina, incluindo entrada direta no App.

- [ ] Compactar horários na conversa e corrigir a resposta automática após duas mensagens seguidas, sem botão de retomada; correção aplicada e validada no fluxo real após publicação.

- [x] Preparar a conta compartilhada fictícia da Marina (33 anos) com acesso por link temporário, histórico coerente, conversa e sessão verificadas para UGC; excluir cobranças, avisos e métricas reais.

- [x] Criar a segunda rodada de criativos estáticos para Meta Ads com produto, mecanismo e oferta compreensíveis sem depender da legenda.
- [x] Criar e validar a Landing V4 com transformação como protagonista e o App como prova concreta do valor.
- [x] Reposicionar e validar a Landing V4 com sessão guiada de 45 minutos como protagonista.
- [x] Reequilibrar a Landing V4 com conversa real do App, diálogo humano de impacto e funcionalidades com valor próprio.
- [x] Diferenciar visualmente as sessões da conversa na abertura da Landing V4 reproduzindo fielmente a tela real de Sessões.
- [x] Conectar Jornadas, Meditações, Sobre você e Percurso à demonstração de valor da Landing V4 com telas fiéis do App.
- [x] Reposicionar a oferta da Landing V4 no Essencial: entrada por R$ 6,90, continuidade por R$ 29,90 e planos maiores como opção secundária.
- [x] Enxugar a Landing V4 e aproximar da oferta a prova social confirmada por avaliações reais de sessões.
- [x] Reforçar a marca na abertura da Landing V4 e apresentar a experiência AURA antes do diferencial da sessão.
- [x] Incluir a Landing V4 no Google Analytics e Clarity e preservar origem, plano e ciclo no retorno de cancelamento do checkout externo.
- [x] Corrigir a defesa automática de disputas Woovi: sincronização recorrente, envio das elegíveis e alerta para disputa aberta sem evidência.
- [x] Corrigir a identificação de disputas Woovi pelo End-to-End ID real dentro da cobrança, bloquear vínculos ambíguos e reforçar o alerta antes do prazo.

- [x] Transformar Jornadas em continuidade ativa: cadência fixa, um episódio pendente, leitura confirmada, reflexão, escolha guiada e métricas.

- [x] Painel semanal do funil Taster no admin (TasterFunnelPanel em AdminWhatsappRecovery)
- [x] Antecipar convite m3 de ~48h para ~6h, âncora em wa_copiou_2h_sent_at (trilho separado do genérico)
- [x] Porta B: bloquear só inbound recente (<24h) ou oferta já existente — conversa fria volta a receber convite
- [x] Lembretes do código não pago (+45min e manhã seguinte 09h BRT) via execute-scheduled-tasks, cancelados no pagamento (webhook-woovi → cancelTasterReminders)
- [x] Painel separado de disparos de cobrança com filtros, pessoas distintas, status de entrega e ofertas aceitas

Tudo concluído em 10/09/2026. Funções publicadas; painel de cobrança separado da recuperação de checkout e retorno real de entrega ativado.
- [x] Remover silêncio do recovery-agent ao atingir limite, preservando pausas explícitas
- [x] Validar suporte a cliente ativo após 8 respostas e responder a pergunta pendente
- [x] Remover cirurgicamente dados pessoais reais das três orientações globais contaminadas
- [x] Limpar somente a memória incorreta de Ana e validar o isolamento entre usuários
- [x] Corrigir reenvio e regeneração do PIX recorrente no agente de recuperação, sem misturar com Taster
- [x] Separar objeção comercial de opt-out e reconhecer aceite contextual do Lite após oferta entregue
- [x] Evoluir a Landing V2 para vender transformação com clareza concreta sobre produto e oferta
- [x] Tornar a demonstração da Landing V2 mais rápida, humana e impactante com uma dor real recorrente
- [x] Tornar a chamada principal da Landing V2 mais concreta, com escuta, direção e movimento
- [x] Resolver especificamente quando o cliente não recebe o código do Meu Espaço com link seguro de uso único pelo WhatsApp cadastrado
- [x] Entregar no chat o relatório de churn por mês de vida e LTV, sem alterar o painel
- [x] Unificar o fluxo de retenção do envio à reativação, com rastreamento e reconciliação por oferta
- [x] Corrigir reativação por gateway, links de winback, PIX com menos atrito e identificação por cliente
- [x] Validar em simulação segura entrega, clique e evolução até pagamento/liberação; confirmações reais seguem por webhook e reconciliação horária
- [x] Planejar transformação da AURA em aplicativo web principal, com WhatsApp como canal auxiliar
- [x] Revisar plano do aplicativo com requisitos rigorosos de fluidez, latência e paridade com WhatsApp
- [x] Construir a base da Fase 1: conversa autenticada por texto, tempo real, idempotência, histórico e resposta persistente
- [x] Completar a Fase 1: áudio, telemetria, interrupção, fila durável e reconexão validados no aplicativo publicado
- [x] Auditar e reaproveitar no aplicativo as regras maduras de fluidez e negociação de turnos já usadas no WhatsApp, separando apenas o que depende do canal
- [x] Validar conversa web com conta isolada: envio, resposta, histórico, tempo real, idempotência, isolamento e reconexão entre três abas
- [x] Construir Fase 2 do aplicativo: navegação centrada na conversa, áudio, conta e instalação
- [ ] Executar piloto controlado e validar fluidez, segurança e continuidade antes da migração
- [x] Redesenhar o aplicativo com entrada por conversas, perfil da AURA e experiência premium familiar ao WhatsApp
- [x] Aplicar a direção Inbox-first: abertura sempre na lista, conversa principal e navegação premium para as demais áreas

- [x] Conferir se a navegação simples entre conversa e demais áreas já estava entregue antes de criar uma segunda navegação

- [x] Validar o fluxo mobile completo: lista de conversas, conversa da AURA, retorno e acesso às demais áreas sem sobreposição
- [x] Reunir pagamento, troca de plano e saída no menu de três pontos da tela inicial
- [x] Fechar instalação do Meu Espaço na tela inicial com identidade AURA e orientação para iPhone
- [x] Priorizar entrada pessoal pelo WhatsApp, preservar sessão no aparelho e usar código de email apenas como recuperação
- [x] Exibir convite pós-entrada para instalar a AURA, com instalação nativa quando disponível e guia no iPhone
- [x] Revisar e aprimorar o plano da entrada normal com referências de mercado, priorizando conversão e LTV sem descaracterizar a AURA

- [x] Implementar entrada normal integrada: intenção segura, liberação pós-pagamento, proteção de recursos e métricas de confirmação
- [ ] Validar a liberação automática com uma compra real de cada trilho (cartão, PIX Asaas, PIX Inter e PIX Woovi); depende de transações reais dos provedores
- [x] Proteger a troca de jornada no servidor com identidade válida e acesso ativo, eliminando alteração por user_id exposto
- [x] Garantir acesso automático também no fallback do cartão e oferecer recuperação clara se a entrada automática falhar
- [x] Preservar o acesso automático quando o cliente faz mais de uma tentativa de pagamento no mesmo aparelho
- [x] Tratar indisponibilidade temporária da Woovi sem expor erro técnico no checkout
- [x] Implementar notificações no aplicativo: ativação guiada, registro seguro por aparelho e aviso discreto de nova resposta
- [ ] Migrar comunicações elegíveis para estratégia push-first com fallback WhatsApp, personalização segura e métricas de conversão/LTV — roteador e primeira etapa (sessões, jornadas e resumos) implementados; falta piloto real de 7–14 dias
- [x] Personalizar a primeira semana com poucos dados: usar sinais do checkout, onboarding e primeiras interações para aumentar ativação e conversão ao mensal sem elevar a frequência
- [x] Criar descoberta guiada de valor na primeira semana: apresentar progressivamente conversa, sessão, jornada, práticas, áudios e progresso conforme o que o cliente ainda não experimentou
- [x] Fechar lacunas do push: programar avisos não urgentes no melhor horário e centralizar nova resposta com deduplicação e abertura rastreável

- [x] Simular cenários reais de notificações por perfil, canal, horário, presença, limite e fallback; corrigir divergências encontradas.
- [x] Reagendar respostas recebidas no silêncio e adiar o segundo conteúdo não urgente para o dia seguinte, sem elevar a frequência.
- [x] Ampliar cenários extremos de push e proteger métricas de abertura/conversão, tokens inválidos e duplicidade entre clientes.
- [x] Corrigir colisão global de idempotência, cap pelo dia real de entrega e duas novas tentativas em falhas transitórias.
- [x] Diferenciar entrega por aparelho, app aberto e sucesso/falha do fallback nas métricas de notificação.
- [x] Auditar a conversa em Android e iPhone e corrigir indicador de resposta coberto, áreas seguras, telas pequenas, áudio e convites que interrompiam a escrita.
- [ ] Configurar os dados públicos do Web Push com o cliente e validar ativação, registro, envio, abertura e direcionamento em aparelho real.
- [x] Refinar visual da conversa com direção grafite + jade, superfícies tonais e contraste premium, preservando a fluidez de digitação.
- [x] Adicionar cor equilibrada à tela inicial, destacando a conversa e diferenciando cada área sem perder sobriedade.
- [x] Unificar Hoje, Sessões, Percurso, Meditações e Sobre você ao novo padrão visual e estrutural do aplicativo.
- [x] Reintegrar Jornadas de Conteúdo como área própria, com progresso, episódios liberados, histórico e escolha segura.
- [x] Transformar Jornadas em biblioteca viva, com releitura das concluídas e visão segura das próximas etapas e temas.
- [x] Compactar mensagens de voz enviadas e recebidas em uma linha, com progresso, duração e velocidade.
- [x] Preservar a reprodução do áudio local depois da confirmação de envio, sem substituí-lo por um endereço privado.
- [x] Corrigir duração indefinida dos áudios gravados no celular e validar reprodução completa após reabrir a conversa.
- [x] Gravar áudio em MP4/AAC no iPhone e iPad, mantendo formato compatível nos demais aparelhos.
- [x] Corrigir o desenquadramento da conversa ao abrir o teclado, com validação em iOS e Android.
- [x] Separar pedido pontual de áudio de preferência contínua e restaurar o modo automático do perfil afetado.
- [x] Padronizar episódios e conclusão de Jornadas com o visual atual do aplicativo e confirmar o acesso global isolado por cliente.
- [x] Transformar Percurso em acompanhamento vivo, corrigindo links, confiança, retomada, marcos e validação pelo cliente.

- [x] Separar relatórios semanais e mensais, entregá-los na conversa e arquivá-los no Percurso.
- [x] Elevar relatórios com evidências verificáveis, períodos fechados, síntese da AURA e correção pelo cliente; validar em clientes reais antes da publicação.
- [x] Unificar o pós-pagamento no app Olá Aura: confirmação, PIX, WhatsApp, e-mail, acesso e remoção de “Meu Espaço” da experiência visível.
- [x] Otimizar abertura e navegação do app e validar capacidade controlada em 50, 100, 200 e 300 acessos simultâneos (abertura e leitura autenticada; geração simultânea da AURA continua sendo uma capacidade separada).
- [x] Substituir Jornadas completas na conversa por cartões compactos que abrem diretamente o episódio no app.
- [x] Permitir agendar, reagendar e cancelar sessões diretamente no aplicativo, com lembretes de 24h e 5min.
- [x] Auditar e simular o agendamento de ponta a ponta: concorrência, limites, segurança, reagendamento, cancelamento, lembretes e tela móvel.
- [x] Permitir que o cliente agende uma, algumas ou todas as sessões do mês até a cota do plano, com gestão individual e upgrade contextual ao esgotar a cota.
- [x] Unificar as regras de cota, conflito e concorrência entre o aplicativo e todos os agendamentos feitos pela conversa, usando as sessões reais do mês em Brasília.
- [x] Evoluir Sessões para continuidade dos encontros: confiabilidade app-first, agenda mensal, entrada direta, preparação, pós-sessão, hipóteses verificáveis e métricas.
- [x] Evoluir Hoje como direção diária do cliente: prioridade contextual, continuidade entre áreas, retorno recorrente e medição de retenção/LTV.
- [x] Destacar a preparação do encontro e entregá-la à AURA na abertura, priorizando a intenção atual sem perder a ponte anterior e os compromissos relevantes.
- [x] Evoluir Conversa como núcleo do aplicativo: recuperação de falhas, resposta rápida, continuidade, descoberta progressiva e métricas de retenção/LTV.
- [x] Evoluir Jornadas como continuidade ativa: dois episódios semanais, sem acúmulo, leitura explícita, reflexão, conversa contextual, escolha guiada e métricas.
- [x] Corrigir e validar ponta a ponta todos os fluxos de Jornadas, incluindo conversa contextual real sobre o episódio.
- [x] Acelerar a reabertura já autenticada e a troca entre áreas, preservando a última tela enquanto os dados são atualizados.
- [x] Evoluir Sobre você como retrato confiável: privacidade, origem, hipóteses verificáveis, correção direta, atualização e métricas.
- [x] Substituir o nível de intimidade por continuidade qualitativa, sem pontuação, comparação ou recompensa por exposição pessoal.
- [x] Conduzir os primeiros 14 dias por Hoje + push para apresentar progressivamente duas ou três formas de valor, sem interferir no chat.
- [x] Corrigir a condução inicial para usar experiências reais, calendário BRT, novas tentativas de push e conversões específicas por ação.
- [x] Preparar a condução inicial para escala com lotes, retomada segura, leituras eficientes e conversão completa de texto/áudio/reenvio/fila offline.
- [x] Transformar Hoje no orquestrador de um único próximo passo contextual.
- [ ] Consolidar push-first e validar retorno ao aplicativo em aparelhos reais.
- [ ] Criar retenção adaptativa com um convite relevante por comportamento.
- [ ] Unificar coortes, retenção e LTV no painel administrativo.
- [ ] Executar piloto monitorado de 14–30 dias do ciclo integrado de retenção.
- [x] Refazer do zero os três conceitos prioritários de anúncios estáticos, com composições próprias para Feed e Stories e CTA previsto desde o início.
- [x] Encantar clientes na migração WhatsApp → App, comunicando ganhos reais antes da mudança de canal e reduzindo resistência.
- [x] Criar e validar a recepção ativa do cliente novo no App, com primeira sessão independente do WhatsApp.
- [ ] Corrigir os riscos residuais da conversa: detalhamento do erro 500, proteção do TypeError, espera em reenvio duplicado e teste controlado da retomada automática concluídos; causa original do erro 500 não reproduzida, acompanhar novos registros e piloto com clientes reais.
- [x] Manter a caixa de mensagem vazia visível assim que o teclado abrir no celular e validar foco e digitação em navegador móvel com teclado simulado; confirmar em aparelho físico no piloto.

- [x] Limpar as mensagens técnicas da conta Marina e validar que somente o histórico fictício coerente permanece visível, preservando sessão, resumos e memórias.
- [x] Simular seis trocas reais pelo App com a conta Marina, conferir respostas geradas pela AURA, continuidade e correção aceita; manter intacto o histórico fictício escrito anteriormente.
- [ ] Substituir o histórico escrito manualmente por conversas reais somente após aprovação explícita; preservar a sessão e os resumos existentes.
- [x] Testar pelo App uma nova sessão completa da Marina, com respostas reais da AURA, abertura, aprofundamento, fechamento e resumo; preservar a sessão anterior e avaliar honestamente o resultado; corrigir e revalidar o encerramento explícito descoberto no teste.
- [x] Solicitar e registrar a avaliação no fim da sessão dentro do App, refletindo a última nota e a média na Gestão de Usuários; validado com a sessão concluída da Marina sem repetir o encontro.
- [x] Diferenciar visualmente a conversa durante uma sessão, com estado no topo, tempo decorrido, progresso discreto e fechamento apenas no cabeçalho; validado em celular e desktop sem repetir uma sessão completa.

## Movimento Olá Aura
- [x] Corrigir medição rejeitada e instrumentar exposição, abertura, escolha, adesão, Kit e convites; painel administrativo com filtros, testes separados e histórico indisponível identificado. Fluxo autenticado de abertura, Kit, retorno e destaque conferido com leitura dos eventos no painel; administração excluída por padrão, sem erros. Coleta nos clientes depende da publicação do App.
- [x] Levar o convite aprovado ao Kit de uso real, com as duas versões editáveis e link individual; área autenticada, edição e conteúdo do WhatsApp conferidos sem envio real. Aguarda publicação do App.
- [x] Atualizar e conferir o convite aprovado na prévia privada, com versões para usuários e apoiadores; consentimento, edição e retorno testados na conta administrativa, sem erros, gravações ou envios reais.
- [x] Criar e conferir prévia administrativa interativa do primeiro gesto, convite imediato, adesão voluntária como Embaixador e retorno; percurso autenticado e recusa conferidos, sem gravações nem compartilhamentos reais.
- [x] Aplicar a prévia v3 aprovada: coletivo e histórias antes da contribuição pessoal, com pertencimento igual entre papéis; área autenticada de Eduardo, ordem das seções, foto e acesso ao Kit verificados sem alterar adesões, sem erros ou transbordamento móvel.
- [x] Entregar imagem da proposta de Mural coletivo para avaliação, sem alterar a experiência dos usuários.
- [x] Aplicar e verificar os visuais aprovados, mantendo dados reais e consentimento; área de Embaixador autenticada, botão do Kit e tela pequena conferidos.
- [x] Disponibilizar na administração a prévia da apresentação do Movimento no App, mesmo para Embaixadores, sem alterar adesão ou registrar eventos.
- [x] Apresentar o Movimento dentro do App antes da adesão, com escolha explícita entre Participante e Embaixador e sem novo login.
- [x] Criar uma prévia privada preenchida e vazia do Mural para avaliação administrativa, sem publicar histórias demonstrativas.
- [x] Organizar textos, link pessoal, compartilhamento e WhatsApp como Kit do Embaixador, sinalizando com honestidade as peças visuais ainda em preparação.
- [x] Manter o card de lançamento do Movimento até a adesão e o selo Novo por 30 dias, sem considerar uma simples visita como descoberta concluída.
- [x] Criar uma prévia administrativa privada do Kit do Embaixador com Status/Stories, post e convite por WhatsApp, sem liberar as peças aos clientes.
- [ ] Aprovar a direção visual e produzir os arquivos finais do Kit do Embaixador para liberação.
- [ ] Ativar a cadência de lançamento por push somente após revisão visual e piloto fundador.
- [x] Criar presença pública permanente, manifesto e entrada no site
- [x] Criar adesão aberta, perfil de Embaixador e acesso de não clientes
- [x] Criar entrada gratuita própria do Movimento e abrir diretamente a adesão após o acesso
- [x] Incluir retorno em todas as etapas de acesso do Movimento, preservando indicação e destino
- [x] Separar participante de Embaixador, tornando divulgação, link e impacto uma escolha voluntária posterior
- [x] Medir pessoas alcançadas, que começaram e que continuaram com proteção contra duplicidade
- [x] Criar painel, compartilhamento, conquistas, privacidade e mural sem ranking
- [x] Criar administração e validar a jornada completa no celular e no computador
- [x] Dar valor próprio ao Participante com impacto coletivo, Mural, mensagem da causa e conquistas de pertencimento antes do convite para ser Embaixador
- [x] Humanizar a seção Como participar com uma imagem documental de pertencimento e camisetas Olá Aura, preservando o grupo no recorte móvel
- [x] Refazer a imagem do Movimento com maioria feminina e camisetas verdes fotografadas de forma natural
- [x] Aplicar o logo oficial branco nas camisetas do grupo, respeitando tecido, dobras e perspectiva
- [x] Direcionar os botões do topo para a escolha de participação e destacar Embaixador primeiro no celular, mantendo Participante como alternativa clara.
- [x] Diferenciar a confirmação de entrada de Participante e Embaixador, concluindo a adesão como Embaixador em um único passo.
- [x] Apresentar concretamente o aplicativo antes da escolha e personalizar a entrada de Participante e Embaixador com benefícios próprios.
- [x] Instrumentar a latência da conversa por etapa, separando preparação, chamada ao modelo, tratamento e gravação da primeira resposta.
- [x] Comparar tempos gravados no App e WhatsApp e medir a exibição real no App; reconciliar respostas pendentes quando eventos ao vivo não chegam.
- [x] Medir primeiro e último balão visível no mesmo turno, separando geração da cadência de entrega, e validar com conversa real.
- [ ] Comparar mais turnos de texto e áudio após retirar a consulta legada; na janela 22h–00h UTC, texto com início de processamento registrado: 32 antes (média 2,05 s) e 10 depois (2,12 s); áudio: 4 antes (12,55 s) e 1 depois (12,06 s). Não há evidência de ganho consistente; falta amostra de áudio.
- [ ] Medir download e transcrição separadamente no App e conferir a primeira resposta e o último balão visível após a publicação da instrumentação, sem mudar o fluxo da conversa.
- [x] Confirmar em turnos reais os tempos detalhados da preparação da AURA (perfil, cota, agenda, sessão, contexto e lembrete) e identificar o maior gargalo antes de otimizar consultas.

## Meta Ads
- [x] Atualizar o público “Ola Aura | Compradores | Histórico total | 2026-09-07” com compradores confirmados desde 08/09/2026, sem contas demo ou duplicidades.
- [x] Automatizar diariamente a sincronização incremental desse público e validar a atualização na conta Ola Aura 2.

## Reconciliação Woovi
- [x] Corrigir a paginação crescente do extrato para alcançar pagamentos recentes e publicar a auditoria.
- [x] Reprocessar com segurança as mensalidades órfãs de 01 a 04/10 e confirmar cliente, cobrança e acesso.

## Atualização da oração de gratidão
- [x] Substituir o áudio de gratidão pela versão enviada (120,798 s), alinhar 22 frases e conferir reprodução, pausa, rolagem e modo só ouvir nas telas pequena/grande; gravação hospedada idêntica ao envio e sem erros. Aguarda publicação do App.

## Janelas do App no visual atualizado
- [x] Integrar Gerenciar assinatura ao App autenticado e validar ofertas sequenciais separadas (desconto → Lite → Base; tempo → pausa → Base), com cancelamento direto disponível. Conferido na conta autenticada em celular e computador, sem efetivar cancelamentos, descontos ou cobranças; nove testes passaram. PIX exibe apenas ofertas executáveis; pausa/desconto temporário Woovi indisponíveis. Aguarda publicação do App.
- [x] Agendar sessão, Preparar encontro, Ajustar leitura, Cancelar sessão, O que não ficou certo?, Apagar informação, Trocar de plano e próximo encontro da degustação no visual navy/sálvia; fileira de dias e horários 06h–23h. Janelas já aprovadas mantidas. Agendar conferido no celular; demais não abertas (sem dados na conta).

## Visual da pausa e cancelamento
- [x] Atualizar marca, Nunito e superfícies do fluxo existente sem alterar pagamentos; recap, motivos, desconto/Lite/Base, confirmação e retorno ao App conferidos com conta autenticada em 393×575 e desktop, sem erros ou cobranças; nove testes passaram. Aguarda publicação.

## Troca de plano no App
- [x] Preparar geração Android assinada e manual pelo GitHub, com arquivos locais, assinatura protegida e testes de validação.
- [ ] Executar a primeira geração na nuvem e testar em Android real — aguarda configuração dos segredos de assinatura e variáveis no GitHub pelo titular.
- [x] Adicionar alternativa PIX Woovi → cartão na confirmação, reaproveitando migração do plano/ciclo atuais; conta autenticada no cartão conferida e PIX simulado em celular/computador, com retorno e bloqueio de clique repetido. Dezesseis testes passaram; sem cobrança ou migração financeira real. PIX legado e tiers de retenção sem opção por incompatibilidade existente. Aguarda publicação.
- [x] Padronizar Nunito, destacar seleção e limitar escolha a Mensal/Anual com economia e total anual; conferido na conta autenticada em celular e computador até a confirmação, sem efetivar cobrança. Doze testes passaram; aguarda publicação.

## Reconexão de cancelados aprovada
- [x] Implementar elegibilidade pós-acesso, segmentação sem confundir falha antiga com cancelamento voluntário, push-first e alternativa após 48h.
- [x] Separar reativação de cancelamento e integrar conversa/agendamento, preservando pagamento externo no App de loja.
- [x] Implementar D+3/D+14/D+30, modo semanal de domingos e interrupção autenticada de contatos; sem envio real nos testes.
- [x] Corrigir autenticação do agendador diário às 10h BRT: agenda gerenciada ativa, função publicada e primeira execução real 200; 9 WhatsApps e 2 pushes aceitos pelos provedores, 1 contato sem telefone/canal suprimido. 14 testes passaram; rechecagem sem envios retornou zero elegíveis. Administradores continuam somente em dry_run e chave pública é recusada.
- [ ] Confirmar primeira execução automática da nova agenda em 02/12 às 10h BRT; depende de chegar o horário, não foi antecipada nem confundida com o teste manual autenticado.
- [x] 31 testes passaram e telas móvel/computador conferidas sem transbordamento; identidade autenticada sem cadastro corretamente recusada, ofertas e opt-out simulados, funções implantadas e compilação OK.
- [ ] Validar fluxo com cadastro cancelado isolado e pagamento/entrega reais: escrita de cadastro fictício recusada, teste de tela não comprova cobrança nem push real.
- [x] Aplicar desconto permanente de 30% nas novas ofertas de recuperação Stripe/Woovi e textos objetivos com primeiro nome no push; condições antigas preservadas. 35 testes passaram, tela móvel/computador conferida com oferta fictícia e pagamento bloqueado na simulação; rotina hospedada autenticada em dry_run conferiu 11 elegíveis sem enviar mensagens. Funções implantadas; tela aguarda publicação. Entrega e pagamento reais continuam não validados.

## Identidade das telas de reativação
- [x] Atualizar reativação e PIX com marca oficial, Nunito, pérola e sálvia; três ofertas, navegação PIX, cópia e opt-out conferidos com dados fictícios em 320px, 390px, 536px e desktop. Ícone da prancha corrigido; 20 testes passaram. Sem pagamento real ou publicação.

## Verificação real da reativação
- [x] Corrigir link de planos para assinante ativo: abertura/fechamento conferidos com sessão real e intenção consumida, sem cobrança; cinco testes cobrem ativo, degustação, encerrado, loja e demo. Aguarda publicação do App.
- [x] Atualizar nomes e descrições de Lite/Base no Stripe para o cliente, sem alterar preços ou contratos.
- [x] Conta isolada real: oferta Lite R$19,90 e desconto R$20,93, link sem login, checkout hospedado e opt-out conferidos sem interceptações. Cupom no provedor confirmado 30% forever; nenhuma compra concluída.
- [ ] Revisar identidade antiga do checkout hospedado e conversão automática por localização; nomes e descrições Lite/Base corrigidos, demais configurações não alteradas nesta tarefa.
- [ ] Validar PIX e confirmação de acesso após pagamento: exige cadastro bancário legítimo de teste e pagamento controlado; não reutilizar CPF ou mandato de cliente.
- [ ] Testar ponta a ponta, sem mockups, o recebimento real de push de recuperação, clique, destino, todas as telas e ações de reativação com conta cancelada isolada; telas D+14, planos, checkout e link sem login verificados com capturas. Recebimento/clique de push e PIX continuam pendentes: os navegadores do sandbox recusam a inscrição real e não foi usado CPF/mandato pessoal; nenhum pagamento concluído.
- [x] Corrigir a ativação do Web Push para aguardar o service worker ativo e declarar o remetente Firebase no manifesto; três testes passaram. A recusa posterior do navegador do sandbox impede comprovar entrega real nesta rodada.

## Integração das notificações Android
- [x] Integrar configuração pública Firebase e plugin nativo: permissão por toque, registro autenticado, renovação na reabertura, presença e desvinculação ao sair; preservar Web Push e abrir ofertas fora do App.
- [x] Validar pacote Firebase e plugin Google Services na preparação do Android, com testes de registro, falhas e destinos.
- [ ] Compilar primeiro AAB assinado e verificar recebimento/toque no Android real: dependem da assinatura configurada no GitHub e ambiente Android; não comprovados no navegador.

## Prévia da oração na V6
- [x] Harmonizar oração com abertura progressiva, capa centralizada, verso sincronizado e cápsula da voz; seis telas conferidas, áudio real até o fim, reinício e pausa ao sair funcionando; quatro testes passaram, sem publicação.
- [x] Ativar áudio original por toque, com pausa, reinício e frases sincronizadas; prévia até o fim da quinta frase, sem reprodução automática, pausando ao sair da tela. Verificado em 320, 393 e 1440px; V5 preservada e sem publicação.

## Densidade da abertura V6
- [x] Restituir as três falas confirmadas pelo titular como depoimentos reais, sem identidades inventadas, em cartões compactos; conferido em 320, 393 e 1366px, sem cortes nem erros, sem publicar.
- [x] Refinar voz da Escuta Real como cápsula de presença: foto, identificação, ondas, play e leitura explícita; quatro tamanhos conferidos sem transbordamento, leitura independente e reprodução real funcionando. Três testes passaram; sem publicar.
- [x] Refinar apresentação do Encontro Guiado: título central, duração, subida suave e três etapas soltas; aviso retirado apenas desta cena. Cinco tamanhos conferidos, controles funcionando, três testes passaram; sem publicação.
- [x] Aprofundar o segundo balão com perspectiva contextual, até 280 caracteres, sem inventar causas; seis testes passaram e três entradas reais confirmaram respostas pertinentes e recusa técnica sem convite. Leitura conferida em 320/393/1440px, sem transbordamento ou erros; V5 e demais falas preservadas. Função implantada; página sem publicação.

## Contratação V6
- [x] Adaptar visual e telas de pagamento com o checkout existente, preservando V5 e demais entradas.
- [x] Compartilhar os depoimentos e FAQ aprovados com a V6.
- [x] Conferir entrada pela V6, seleção, formulário, escolha de cartão, CPF do PIX, carrossel, FAQ e aviso anual em 320/393/1366px; V5 preservada e três testes passaram. Sem gerar cobrança, confirmar pagamento ou publicar; QR e confirmação financeira não exercitados.

## Lapidação do Início oficial
- [x] Aplicar paisagem de login, Figtree no Início, card claro da AURA e Jornadas fosca lavanda sem mudar ações ou outras telas; sem publicar.
- [x] Conferir tela oficial autenticada em 320/393/1280px, imagens, fontes, navegação e Nunito nas falas, sem enviar mensagem; build OK.

## Capas cinematográficas nas orações oficiais
- [x] Aplicar as três artes aprovadas sem texto embutido e títulos únicos sobre os cartões, preservando áudios e catálogo.
- [x] Conferir biblioteca em 320/393/1280px, títulos únicos, imagens carregadas, filtro e reprodução/pausa reais; compilação sem erros. Sem publicar.

## Legenda de cinema nas orações
- [x] Mostrar somente a frase sincronizada atual sobre a arte nítida, sem lista ou desfoque; quatro orações conferidas em 320/393/1280px, todas as frases dos quatro catálogos (incluindo a mais longa), áudio real, pausa, avanço e alternância sem cortes. Build OK; sem publicar.

## Player contemplativo de orações
- [x] Centralizar controles, limpar informações, oferecer frases curtas opcionais e imersão sálvia/lavanda; três testes passaram, reprodução, pausa e retorno por toque/teclado conferidos em 320/393/1280px, build OK; sem publicar.

## Ritmo contemplativo do player
- [x] Mostrar tempo crescente e palavras suaves com legenda elevada na imersão.
- [x] Cinco testes passaram; áudio real, tempo crescente, palavras graduais, legenda abaixo do tempo, pausa e retorno por toque/teclado conferidos em 320/393/1280px; build OK, sem publicar.

## Revisão do ritmo das legendas
- [x] Corrigir palavras órfãs e fragmentos incompletos após vírgula; 11 testes passaram nas 16 orações, 777 blocos conferidos em 320/393/1280px sem cortes, trecho da imagem corrigido no player oficial e reprodução, pausa, tempo crescente, texto opcional e dissolução preservados. Build OK; sem publicar.
- [x] Rever segmentação, permanência nas pausas e transições de todas as orações: blocos completos sem teletipo, dissolução de 500ms e pausas preservadas sem invadir a próxima fala; áudio e player aprovado mantidos.
- [x] Catálogo completo e pausas testados; 753 blocos conferidos no player oficial em 320/393/1280px (até 3 linhas em 320px e 2 nos demais), áudio real, tempo crescente, pausa, retorno, legenda opcional e movimento reduzido conferidos. Build OK; sem publicar.

## Capas restantes das orações
- [x] Gerar e revisar as 13 capas cinematográficas verticais 2:3, preservando as três aprovadas.
- [x] Integrar ao catálogo compartilhado; todas as 16 capas e fundos de player conferidos em 320/393/1280px, títulos únicos e filtro Manhã, sem transbordamento. Áudio e legendas preservados; build OK, sem publicar.

## Universo próprio por oração
- [x] Gerar e revisar quinze novas capas com cenas, enquadramentos e paletas individuais, preservando Por quem eu amo.
- [x] Todas as dezesseis capas e fundos do player conferidos em 320/393/1280px, com títulos únicos, filtro Manhã e sem transbordamento; build OK. Áudio, legendas e Por quem eu amo preservados; sem publicar.

## Calibração humana das capas de oração
- [x] Ajustar dez capas para intimidade contemporânea sem sacralidade excessiva; seis preservadas, incluindo Por quem eu amo.
- [x] Dez artes revisadas e 16 capas/fundos conferidos em 320/393/1280px; títulos únicos, filtro Manhã e sem transbordamento. Build OK; áudio e legendas intactos, sem publicar.

## Meditações no padrão das orações
- [x] Gerar seis capas cinematográficas próprias e revisar identidade por título.
- [x] Alinhar biblioteca e player ao padrão contemplativo, preservando áudio, volume, acesso e acompanhamento.
- [x] Seis capas/fundos conferidos em 320/393/455/1280px; temas, busca, duração, seis áudios reais, volume padrão, pausa, avanço/retorno, imersão e teclado conferidos. 13 testes passaram e build OK, sem publicar. Texto sincronizado não incluído sem alinhamento real das gravações.

## Histórico diário dos pagantes ativos
- [x] Criar `admin_metrics_daily` com agregados por dia BRT, RLS somente admin e escrita service role; registrar guarda indefinida sem dados pessoais na política.
- [x] Gravar a janela `today` na rotina de fotos existente, com upsert isolado, sem backfill, cron novo ou mudança de cálculo; implantar somente `admin-engagement-metrics-snapshot`.
- [x] Comparar o cartão somente com o fechamento exato do período anterior e mesma versão, mostrar minilinha de fechamentos e preservar a posição atual sem histórico ou em erro; testes simulados e navegador sem escritas.
- [x] Confirmar execuções agendadas às 03:16:16 e 03:21:08 UTC: uma única linha no dia, `computed_at` avançado, cinco fotos atuais preservadas, leitura admin, zero linhas para não-admin e 401 anônimo.

- [x] Painel instantâneo — etapa 1: cache 30 min/leitura por aba; 2 testes, oj/build e admin1280; Indicadores reabre em 0,95s sem releitura; Previsão indisponível na fonte, cache real não conferido. Sem publicação; parar para conferência.

- [x] Previsão — foto diária SQL03:38UTC (job29793): atualização5,86s, igualdade sem horários/duração, acessos;54 testes/oj/build/admin1280; abertura2,10s/reabertura1,93s sem RPC. Sem publicar; primeira execução agendada ainda pendente.
