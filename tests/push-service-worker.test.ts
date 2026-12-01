import { describe, expect, it } from "bun:test";
import { waitForActiveServiceWorker } from "../src/lib/push-service-worker";

describe("configuração do Web Push", () => {
  it("declara o remetente fixo exigido pelo Firebase no manifesto", async () => {
    const manifest = await Bun.file(new URL("../public/manifest.webmanifest", import.meta.url)).json();
    expect(manifest.gcm_sender_id).toBe("103953800507");
  });
});

describe("ativação do service worker de push", () => {
  it("aguarda o service worker ativo antes de pedir o token", async () => {
    const active = { active: { state: "activated" } } as ServiceWorkerRegistration;
    const installing = { active: null } as ServiceWorkerRegistration;
    let readyCalls = 0;

    const result = await waitForActiveServiceWorker(installing, async () => {
      readyCalls += 1;
      return active;
    });

    expect(result).toBe(active);
    expect(readyCalls).toBe(1);
  });

  it("não espera novamente quando o registro já está ativo", async () => {
    const active = { active: { state: "activated" } } as ServiceWorkerRegistration;
    let readyCalls = 0;

    const result = await waitForActiveServiceWorker(active, async () => {
      readyCalls += 1;
      return active;
    });

    expect(result).toBe(active);
    expect(readyCalls).toBe(0);
  });
});
