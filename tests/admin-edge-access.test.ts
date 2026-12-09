import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
const protectedFunctions = [
  "reactivation-blast", "reengagement-blast", "rescue-sessions-blast",
  "resgate-engajados-cancelados", "resgate-engajados-lote1", "notify-reconnect-email",
  "instance-reconnect-notify", "temp-list-active-subs", "temp-export-card-customers",
  "reconcile-subscriptions", "run-system-tests", "backfill-billing-cycle",
  "backfill-meta-purchase", "cleanup-stripe-duplicates-asaas", "fix-subscription-payment-methods",
  "audit-decline-codes", "audit-orphan-subscribers", "audit-recovered-payments",
  "audit-stripe-duplicates", "debug-openai", "debug-recovery-template",
  "debug-template-structure", "meta-capi-debug", "qa-meta-diagnose",
  "qa-meta-list-templates", "qa-meta-send", "qa-meta-whoami", "test-episode-send",
  "test-gemini-cache", "test-meta-new-number", "test-recovery-template",
  "test-whatsapp-recovery", "test-whatsapp-recovery-status", "inter-probe", "inter-schema-probe",
];

describe("barreira obrigatória nas funções administrativas", () => {
  for (const name of protectedFunctions) {
    test(`${name} valida administrador antes da lógica interna`, () => {
      const source = readFileSync(`supabase/functions/${name}/index.ts`, "utf8");
      expect(source).toContain('import { requireAdminOrServiceRole } from "../_shared/admin-auth.ts";');
      expect(source).toContain("const authError = await requireAdminOrServiceRole(req,");
      expect(source).toContain("if (authError) return authError;");
      expect(source.indexOf("const authError = await requireAdminOrServiceRole(req,")).toBeLessThan(source.indexOf("Deno.env.get(\"STRIPE_SECRET_KEY\")") >= 0 ? source.indexOf("Deno.env.get(\"STRIPE_SECRET_KEY\")") : Number.MAX_SAFE_INTEGER);
    });
  }

  test("notify-users-email está desativada sem dependências de envio ou dados", () => {
    const source = readFileSync("supabase/functions/notify-users-email/index.ts", "utf8");
    expect(source).toContain("status: 410");
    expect(source).not.toContain("createClient");
    expect(source).not.toContain("sendLovableEmail");
    expect(source).not.toContain(".from(");
  });
});
