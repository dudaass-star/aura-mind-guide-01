import { describe, expect, it, vi } from "vitest";
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => false } }));
import { isNativeAllowedPath } from "@/lib/native-platform";

describe("app da loja: páginas permitidas", () => {
  it("permite a área do cliente, cancelamento e páginas legais", () => {
    for (const p of ["/meu-espaco", "/meu-espaco/entrar", "/cancelar", "/termos", "/privacidade"]) expect(isNativeAllowedPath(p)).toBe(true);
  });
  it("bloqueia páginas de venda e checkout", () => {
    for (const p of ["/", "/v2", "/checkout", "/quiz", "/oracoes", "/v5"]) expect(isNativeAllowedPath(p)).toBe(false);
  });
});
