import { Capacitor } from "@capacitor/core";

// App das lojas (Capacitor): pagamentos digitais não podem acontecer dentro do app.
export const isNativeApp = () => Capacitor.isNativePlatform();

const SITE = "https://olaaura.com.br";

/** Abre a área do cliente no navegador do aparelho (fora do app da loja). */
export function openInExternalBrowser(path = "/meu-espaco") {
  window.open(`${SITE}${path}`, "_system");
}
