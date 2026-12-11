import type { PushNotificationsPlugin } from "@capacitor/push-notifications";

/** O token chega por evento, não pelo retorno de register(). */
export async function registerNativeToken(plugin: PushNotificationsPlugin, timeoutMs = 20000): Promise<string> {
  const handles: Array<{ remove: () => Promise<void> }> = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let resolveToken: (token: string) => void = () => {};
  let rejectToken: (error: Error) => void = () => {};
  const token = new Promise<string>((resolve, reject) => { resolveToken = resolve; rejectToken = reject; });
  // Evita rejeição não tratada enquanto os listeners estão sendo instalados.
  void token.catch(() => {});
  try {
    handles.push(await plugin.addListener("registration", ({ value }) => {
      if (value) resolveToken(value);
      else rejectToken(new Error("Token nativo vazio"));
    }));
    handles.push(await plugin.addListener("registrationError", () => rejectToken(new Error("Falha no registro nativo"))));
    timer = setTimeout(() => rejectToken(new Error("Tempo de registro nativo esgotado")), timeoutMs);
    await plugin.register();
    return await token;
  } finally {
    if (timer) clearTimeout(timer);
    await Promise.all(handles.map((handle) => handle.remove()));
  }
}

/** Somente destinos do site oficial; ofertas mantêm o código e abrem fora do App. */
export function nativePushDestination(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  try {
    const url = new URL(raw, "https://olaaura.com.br");
    if (url.origin !== "https://olaaura.com.br" || url.username || url.password) return null;
    if (!/^\/(meu-espaco|reativar|reautorizar-pix|cancelar|episodio)(\/|$)/.test(url.pathname)) return null;
    return url.pathname + url.search + url.hash;
  } catch { return null; }
}

/** Links de planos abrem no navegador, mantendo ciclo e atribuição. */
export function nativePushOpensExternally(path: string): boolean {
  const url = new URL(path, "https://olaaura.com.br");
  return url.pathname === "/meu-espaco" && url.searchParams.get("open_plans") === "true";
}