import { useEffect } from "react";
import { App as CapApp } from "@capacitor/app";
import { isNativeApp } from "@/lib/native-platform";

// Botão/gesto de voltar do Android: fecha janela aberta ou volta uma tela, sem fechar o app.
export function NativeBackButton() {
  useEffect(() => {
    if (!isNativeApp()) return;
    const handle = CapApp.addListener("backButton", ({ canGoBack }) => {
      const dialog = document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
      if (dialog) {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        return;
      }
      if (canGoBack && window.history.length > 1) window.history.back();
      else void CapApp.minimizeApp();
    });
    return () => { void handle.then((h) => h.remove()); };
  }, []);
  return null;
}
