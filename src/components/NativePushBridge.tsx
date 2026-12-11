import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { useNavigate } from "react-router-dom";
import { nativePushDestination, nativePushOpensExternally } from "@/lib/native-push-core";
import { isNativeAllowedPath, openInExternalBrowser } from "@/lib/native-platform";

export function NativePushBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;
    const listener = PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      const path = nativePushDestination(notification.data?.path);
      if (!path) return;
      if (isNativeAllowedPath(path.split("?")[0]) && !nativePushOpensExternally(path)) navigate(path);
      else openInExternalBrowser(path);
    });
    return () => { void listener.then((handle) => handle.remove()); };
  }, [navigate]);
  return null;
}