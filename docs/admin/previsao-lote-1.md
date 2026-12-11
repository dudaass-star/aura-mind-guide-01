# Previsão — lote 1: auditoria dos indicadores (somente leitura)

Leitura em 11/12/2026 (UTC), datas BRT. Nenhuma tabela, função, cron ou tela alterada. Consultas-base em `previsao-lote-1.sql`.

## 1. Livro-razão de pagamentos Woovi por pessoa

- Mensalidade = parcela COMPLETED/CONCLUDED da foto oficial (`admin_billing_provider_snapshots` woovi) **unida** às cobranças locais `woovi_charges` (kind `cycle`, COMPLETED) somente quando nenhum alias exato coincide (globalID da parcela, `identifierId`, E2E da cobrança e das tentativas pagas, `correlationID`). Nunca por valor/data.
- Resultado: a foto oficial já contém praticamente todos os pagamentos; apenas **1** pagamento local não tinha alias na foto. Os “153 índices diferentes” do diagnóstico anterior são rótulos `cycle_index` locais, não pagamentos faltantes. **Não usar `cycle_index`.**
- Pessoa = `user_id` → perfil único com o mesmo e-mail → e-mail → contrato. Reautorização/substituição/reativação da mesma pessoa não cria venda nova.
- Foto oficial por mês (mensalidades): ago 16/R$548,20; set 93/R$3.031,73; out 132/R$4.456,80; nov 135/R$4.616,50 (R$34,20 por pagamento).

## 2. Retenção por mês de vida (renovação paga)

Turma = primeira entrada paga da pessoa (R$6,90/9,90/19,90) entre 01/08 e 31/10, sem pagamento anterior; mensais apenas. Elegível para a transição seguinte só quem pagou a anterior há mais de 37 dias (30 + 7 de carência). Faixa de Wilson 95%.

| Transição | PIX Woovi | Cartão Stripe | Referência do dono |
|---|---|---|---|
| Entrada → 1ª | 179/312 = 57,4% [51,8–62,7] | 22/33 = 66,7% [49,6–80,2] | 181/308 ≈ 59% |
| 1ª → 2ª | 106/171 = 62,0% [54,5–68,9] | 12/21 = 57,1% [36,5–75,5] | 111/181 ≈ 61% |
| 2ª → 3ª | 42/66 = 63,6% [51,6–74,2] | 6/7 = 85,7% | 44/74 ≈ 59% |
| 3ª → 4ª | 4/6 = 66,7% [30,0–90,3] | 1/2 | 7/9 ≈ 78% |

Diferenças para a referência: (a) denominadores aqui só contam pessoas maduras — a referência inclui turmas que ainda não tiveram tempo de pagar a próxima (ex.: outubro na 1ª→2ª); (b) identidade por pessoa unifica contratos; (c) entradas de valor cheio/retentção (R$29,90, R$20,93, anuais) ficam fora da turma de aquisição.
Por preço de entrada (PIX): R$6,90 147/257 = 57,2%; R$9,90 30/50 = 60,0%; R$19,90 2/5.
Cartão: entradas de `weeklyPayments`; mensalidades = faturas pagas > 0, sem prorrata (8 faturas de prorrata excluídas). 9 pessoas aparecem nos dois meios: na união, contar uma vez (lote 2).

**Conclusão:** os números do levantamento se mantêm — a primeira renovação fica perto de 57–58% e as seguintes perto de 62–64%. Do 3º mês em diante a amostra (6 pessoas) é pequena demais: a Previsão usa faixa, não 78% perpétuo.

## 3. Assinaturas ATIVA com cobertura vencida

193 contratos Woovi `ATIVA`: 150 cobertos hoje, 14 em carência de até 7 dias, **29 vencidos há mais de 7 dias** (cobertura = última mensalidade + ciclo, ou entrada + 7 dias). Desses 29, **18 pagaram apenas a entrada**. Não contam como pagantes. O número 31 informado não se reproduz com regra de cobertura; 29 é o valor auditado.

## 4. Efeito das exclusões na turma

- Demo, contas internas `@olaaura.com.br` e E2E: **0** pessoas na turma ago–out (já não pagavam entrada).
- Entradas repetidas da mesma pessoa no período: 11 (contadas uma vez).
- Entradas de outros valores (R$29,90, R$49,90, R$20,93, R$59,70, R$89,40, R$202,80): 14, fora da turma de aquisição.
- Campanhas gratuitas e taster não geram `woovi_charges` de entrada: não afetam retenção; afetam apenas custo por venda (tratado no registro de anúncios).

## 5. Demais indicadores (mantidos do diagnóstico do plano)

Visitas humanas, % anúncio, visita→checkout (19,54%), checkout→entrada (17,87%), mistura de entradas (72,6/23,3/4,1%), ticket (R$34,20–34,33), IA/voz e campos manuais seguem como na seção 2 do plano; serão recalculados ao vivo pela RPC `admin_forecast_baseline` no lote 2, com data e hora de atualização de cada fonte.

## 6. Pendências para o lote 2

- União PIX + cartão por pessoa (9 em comum).
- Regra de lacuna: pagamento após mais de 37 dias sem cobertura conta como retorno, não como continuidade.
- Base atual por idade de vida para somar às novas turmas.
