# Origem das vendas novas — lote 2

## Entrega de 10/12/2026
Somente `create-checkout/index.ts` e `criar-pix-recorrente-woovi/index.ts` mudaram entre os arquivos de funções. O helper do lote 1, a guarda, telas, agentes, webhooks, provedores, cron e fotos não foram alterados.

O corpo aceita `sale_origin` opcional. A validação e `recordFirstSaleOrigin` rodam em tarefa entregue a `EdgeRuntime.waitUntil`, sem await no caminho da resposta. O runtime tem suporte documentado a essa API; cada módulo registra no boot apenas a disponibilidade, sem valores pessoais. Não há fallback síncrono. Falhas geram somente códigos técnicos estáticos.

A resposta é construída antes do agendamento. O update usa apenas o id da linha realmente criada e `sale_origin IS NULL`. O insert de checkout, a reserva/persistência/compensação do mandato, o claim, payloads/metadata e chamadas financeiras permanecem iguais. `source=degustacao` fixa `app_degustacao` no validador; o token enviado pelo navegador não é aceito como fluxo interno. Origem ausente permanece ausente, inclusive na degustação.

Cartão: hospedado/embedded/elements/prewarm usam o id efetivamente inserido. Warmup não cria linha. Fallback continua sem insert e sem busca heurística: não há vínculo exato disponível nesse ramo, portanto nenhuma origem é gravada. PIX: apenas o checkout normal com linha criada agenda a tarefa; reauthorize, offer, recovery_replace, compensação e QR reutilizado sem vínculo exato não recebem escrita adicional.

## Testes e tipos
- 20 testes novos em `tests/sale-origin-payment_test.ts`: handlers reais transpilados, com clientes, chamadas Stripe/Woovi, QR, relógio e banco simulados. Nenhum servidor/endpoint publicado é chamado. A rede financeira é proibida no harness.
- Com/sem origem: comparação exata da resposta (incluindo headers/status/serverMs), payload, preço, sequência e quantidade das chamadas, persistências críticas e claims. Abrange embedded, hospedado, elements, prewarm, trial, PIX mensal/anual, degustação, fallback e warmup.
- Ausente/inválida/chave extra → nenhuma gravação; falha de update → resposta não aguarda e apenas log estático; primeira origem preservada; id ausente sem inferência; modos excluídos e compensação intactos; validações existentes mantidas; QR reutilizado sem consulta adicional.
- 53 testes do lote 1/guarda novamente aprovados (sale-origin, policy, engine e redaction). Total: **73 aprovados, zero falhas**.
- `deno check --node-modules-dir=none` aprovado nas duas funções e nos cinco arquivos de testes. Duas anotações de tipo no cartão e uma diretiva pontual para a declaração CommonJS do QR corrigem incompatibilidades já existentes sem alterar o código executado, imports em execução ou respostas.
- A compilação automática informou `build OK`. Nenhuma tela foi alterada; navegador/compras reais não foram usados como teste.

## Implantação e limite de conferência
A ferramenta aceitou implantação exclusivamente das duas funções. Hashes de fonte submetida:

| Função | SHA-256 |
|---|---|
| create-checkout | 314ceeaaea61658008a1b0cdcd2afab03b8184eb9c5011826e1b6023384fb579 |
| criar-pix-recorrente-woovi | fa8ecd20891a72eccb883965ad76e0327f5d0fffb6ecd77c69371a3331b57bde |

A confirmação da ferramenta é de implantação/fonte submetida, não uma listagem de versões servidas. Os diagnósticos disponíveis não expõem essa listagem. As leituras dos logs de inicialização das duas funções retornaram vazias; portanto a versão efetivamente servida e o boot com `waitUntil=available` **não estão confirmados por logs**. Não foi feita invocação, nem mesmo warmup/OPTIONS, para forçar essa evidência. A conferência restante depende de diagnóstico de versões disponível ou do próximo tráfego real. Não houve pagamento, chamada real à Stripe/Woovi, envio, IA, checkout artificial, migração, alteração de cron ou publicação do site.

## Reversão e pausa
Reimplantar somente as versões anteriores dessas duas funções desfaz a captura, mantendo esquema/dados opcionais. Nenhuma reversão foi executada. Frontend continua sem envio de origem; lote 3 aguarda conferência do dono. Custo de créditos deste pedido será informado a partir da medição do chat, ainda parcial durante a resposta.
