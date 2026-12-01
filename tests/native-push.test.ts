import { describe, expect, it } from "bun:test";
import type { PushNotificationsPlugin } from "@capacitor/push-notifications";
import { nativePushDestination, registerNativeToken } from "../src/lib/native-push-core";

function fakePlugin(failure = false, silent = false) {
  const callbacks: Record<string, (value: any) => void> = {};
  let removed = 0;
  const plugin = {
    addListener: async (name: string, callback: (value: any) => void) => {
      callbacks[name] = callback;
      return { remove: async () => { removed++; } };
    },
    register: async () => {
      expect(Object.keys(callbacks)).toEqual(["registration", "registrationError"]);
      if (!silent) callbacks[failure ? "registrationError" : "registration"]({ value: "fcm-real-event-token" });
    },
  } as unknown as PushNotificationsPlugin;
  return { plugin, removed: () => removed };
}

describe("registro nativo", () => {
  it("instala listeners antes de registrar e retorna o token do evento", async () => {
    const fake = fakePlugin();
    expect(await registerNativeToken(fake.plugin)).toBe("fcm-real-event-token");
    expect(fake.removed()).toBe(2);
  });
  it("propaga falha e remove listeners", async () => {
    const fake = fakePlugin(true);
    await expect(registerNativeToken(fake.plugin)).rejects.toThrow("Falha no registro nativo");
    expect(fake.removed()).toBe(2);
  });
  it("limita espera quando nenhum token chega", async () => {
    const fake = fakePlugin(false, true);
    await expect(registerNativeToken(fake.plugin, 10)).rejects.toThrow("Tempo de registro");
    expect(fake.removed()).toBe(2);
  });
});

describe("toque na notificação", () => {
  it("preserva a conversa e sua atribuição", () => {
    expect(nativePushDestination("/meu-espaco?tab=conversar&push=open&type=new_reply"))
      .toBe("/meu-espaco?tab=conversar&push=open&type=new_reply");
  });
  it("preserva código e atribuição da oferta individual", () => {
    expect(nativePushDestination("https://olaaura.com.br/reativar?r=oferta123&push=open&type=winback_d14"))
      .toBe("/reativar?r=oferta123&push=open&type=winback_d14");
  });
  it("recusa outros sites, esquemas e caminhos", () => {
    for (const path of ["https://evil.test/reativar", "//evil.test/reativar", "javascript:alert(1)", "/admin", "/meu-espaco-falso", null]) {
      expect(nativePushDestination(path)).toBeNull();
    }
  });
});