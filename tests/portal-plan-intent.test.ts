import { describe, expect, it } from "bun:test";
import { portalPlanIntent } from "../src/lib/portal-plan-intent";

describe("abertura dos planos pelo link", () => {
  it("abre troca de plano para assinante ativo", () => {
    expect(portalPlanIntent("active", false)).toBe("change");
  });
  it("preserva contratação na degustação", () => {
    expect(portalPlanIntent("degustacao", false)).toBe("session_soon");
  });
  it("preserva reativação para assinatura encerrada", () => {
    for (const status of ["canceled", "inactive", "expired"]) {
      expect(portalPlanIntent(status, false)).toBe("reactivate");
    }
  });
  it("abre planos externamente no aplicativo de loja", () => {
    for (const status of ["active", "degustacao", "canceled"]) {
      expect(portalPlanIntent(status, true)).toBe("external");
    }
  });
  it("aguarda perfil e não oferece contratação para demo", () => {
    expect(portalPlanIntent(undefined, false)).toBeNull();
    expect(portalPlanIntent("demo", false)).toBeNull();
    expect(portalPlanIntent("demo", true)).toBeNull();
  });
});