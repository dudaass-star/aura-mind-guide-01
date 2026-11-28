import { Capacitor } from "@capacitor/core";

// App das lojas (Capacitor): pagamentos digitais não podem acontecer dentro do app.
export const isNativeApp = () => Capacitor.isNativePlatform();

export const SITE_URL = "https://olaaura.com.br";

/** Caminhos que o app da loja pode exibir; o resto (vendas, checkout) fica no site. */
const NATIVE_ALLOWED = [/^\/meu-espaco/, /^\/cancelar/, /^\/termos/, /^\/privacidade/, /^\/episodio\//];
export const isNativeAllowedPath = (path: string) => NATIVE_ALLOWED.some((re) => re.test(path));

/**
 * Abre no navegador do aparelho. No app da loja, navegar para um domínio externo
 * faz o Capacitor entregar o link ao navegador do sistema (fora do app).
 */
export function openInExternalBrowser(pathOrUrl = "/meu-espaco") {
  const url = /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${SITE_URL}${pathOrUrl}`;
  window.location.href = url;
}
