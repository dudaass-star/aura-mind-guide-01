# Fase 4 — validação e limites

## Conversão: 10/11/2026–09/12/2026, BRT

| Indicador | Painel/RPC | SQL independente |
|---|---:|---:|
| Abordados | 129 | 129 |
| Responderam | 44 | 44 |
| Assinaram | 5 | 5 |
| Tiveram humano | 14 | 14 |
| Assinaram com humano | 2 | 2 |
| Já pagantes excluídos | 1 | 1 |

Taxas: resposta 34,1%; assinatura 3,9%. A coorte normalizada tinha 130 telefones antes da exclusão. A leitura preliminar sem variações tinha 152/36/6/15/2; normalização muda a primeira data por pessoa, reúne respostas e remove duplicação. Não há atribuição causal ao humano. Pagamento anterior com cobertura exclui cliente adquirido; status atual não exclui comprador posterior. Modo suporte do getCustomer usa active/trial/canceling/past_due sem comprovação, portanto difere do Panorama. Fontes locais e snapshots cobrem o recorte verificado; não há histórico completo de status.

## Validação

- 30 testes Bun: motivos, confirmação, fila, datas BRT, predicado de pausa, pulos, leitura sem escrita e tomada manual antes de envio simulado.
- 2 testes Deno do handler real, rede substituída: tomada vence entradas lite/taster/reabertura; drenagem não limpa nem invoca assumidas.
- Navegador autenticado: 70 sinalizadas no momento final, 838 conversas; períodos 7/30/mês, motivos, assumir, cancelar/confirmar devolução. Nenhuma escrita real ou função de envio chamada; ações usaram respostas de rede fictícias. Conversão usou RPC real. Anônimo recebeu 401.
- Build OK. deno check dos três endpoints executado: sete erros anteriores, exatamente iguais ao HEAD (quatro sobre stage 5/copiou_taster e três sobre customer.user_id), nenhum Cannot find name. Helpers novos e whatsapp-recovery-admin-reply passaram integralmente.
- Migrações aplicadas antes de implantar recovery-agent, recover-abandoned-checkout-whatsapp e whatsapp-recovery-admin-reply. Sem publicação, IA ou comunicações reais.

## Limites deliberados

Cobrança usa o mesmo remetente por sendRecoveryTemplate para avisos de falha e ofertas; execute-scheduled-tasks usa o helper e TWILIO_RECOVERY_FROM para taster_code_reminder. Permanecem fora da pausa humana desta fase. Uma chamada já em andamento pode ter passado pela leitura antes de Assumir; não foi criado lock de envio. Prévia preservada por código, não executada com IA real. Erro de leitura da tomada no agente registra e mantém fluxo existente.

## Diffs completos dos dois endpoints automáticos

```diff
diff --git a/supabase/functions/recover-abandoned-checkout-whatsapp/index.ts b/supabase/functions/recover-abandoned-checkout-whatsapp/index.ts
index ecf96264..25e7f537 100644
--- a/supabase/functions/recover-abandoned-checkout-whatsapp/index.ts
+++ b/supabase/functions/recover-abandoned-checkout-whatsapp/index.ts
@@ -17,6 +17,7 @@ import { normalizeBrazilianPhone, getPhoneVariations } from "../_shared/zapi-cli
 import { sendRecoveryTemplate } from "../_shared/twilio-recovery-client.ts";
 import { loadWooviCommitmentSets, hasLiveWooviCommitment } from "../_shared/woovi-recovery-guard.ts";
 import { checkTasterEligibility, isTasterEnabled } from "../_shared/taster.ts";
+import { skipHumanTakeover } from "./human-takeover.ts";
 
 const corsHeaders = {
   "Access-Control-Allow-Origin": "*",
@@ -601,6 +602,11 @@ async function processStage(
         continue;
       }
 
+      if (await skipHumanTakeover(supabase, getPhoneVariations(session.phone), cfg.stage, session.id)) {
+        skipped++;
+        continue;
+      }
+
       // Skip clientes já ativos
       if (session.email && activeEmailSet.has(session.email.toLowerCase())) {
         await markSkipped(supabase, session.id, cfg, "active_customer_email");
@@ -870,6 +876,11 @@ async function processStageAsaas(
         continue;
       }
 
+      if (await skipHumanTakeover(supabase, getPhoneVariations(payment.customer_phone), cfg.stage, null)) {
+        skipped++;
+        continue;
+      }
+
       if (payment.customer_email && activeEmailSet.has(payment.customer_email.toLowerCase())) {
         await markSkippedAsaas(supabase, payment.id, cfg, "active_customer_email");
         skipped++;
@@ -1108,6 +1119,10 @@ async function processCopyStage(
 
   for (const session of byKey.values()) {
     const phoneVars = getPhoneVariations(session.phone);
+    if (await skipHumanTakeover(supabase, phoneVars, cfg.stage, session.id, dryRun, dryRunReport, cfg.label)) {
+      skipped++;
+      continue;
+    }
     const emailKey = session.email ? session.email.toLowerCase() : null;
 
     // CONVERSA ATIVA: pausa sem fechar o estágio (volta na próxima rodada).
diff --git a/supabase/functions/recovery-agent/index.ts b/supabase/functions/recovery-agent/index.ts
index 46ccd067..d1e01012 100644
--- a/supabase/functions/recovery-agent/index.ts
+++ b/supabase/functions/recovery-agent/index.ts
@@ -22,6 +22,7 @@ import { isTasterTestPhone } from "../_shared/taster.ts";
 import { classifyRecoveryIntentWithAI, type RecoveryIntent } from "./intent-classifier.ts";
 import { isExplicitStopRequest, isHumanRequest, isLiteAcceptance } from "./retention-intents.ts";
 import { recordAIUsage } from "../_shared/ai-usage.ts";
+import { readHumanTakeover, shouldPauseRecovery } from "../_shared/recovery-human-takeover.ts";
 
 const corsHeaders = {
   "Access-Control-Allow-Origin": "*",
@@ -383,6 +384,11 @@ Deno.serve(async (req) => {
         .limit(50);
       let flushed = 0;
       for (const p of pendentes || []) {
+        try {
+          if (shouldPauseRecovery(await readHumanTakeover(supabase, getPhoneVariations(p.phone)))) continue;
+        } catch (error) {
+          console.warn("[recovery-agent] leitura da pausa humana falhou:", error);
+        }
         await supabase.from("recovery_conversations")
           .update({ pending_reply_at: null, pending_inbound: null })
           .eq("phone", p.phone);
@@ -412,6 +418,17 @@ Deno.serve(async (req) => {
       return new Response(JSON.stringify({ skipped: "disabled" }), { status: 200, headers: corsHeaders });
     }
 
+    // Tomada humana precede suporte, fila, fast paths e pausas automáticas.
+    if (!previewMode) {
+      try {
+        if (shouldPauseRecovery(await readHumanTakeover(supabase, getPhoneVariations(phone)))) {
+          return new Response(JSON.stringify({ skipped: "human_takeover" }), { status: 200, headers: corsHeaders });
+        }
+      } catch (error) {
+        console.warn("[recovery-agent] leitura da pausa humana falhou:", error);
+      }
+    }
+
     // 2. Já é cliente? Não cala mais — muda para modo SUPORTE (sem venda, sem link).
     const customer = await getCustomer(supabase, phone);
     let planSupportFacts = "";

```
