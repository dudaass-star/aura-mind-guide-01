import { initializeApp, getApps } from "firebase/app";
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { supabasePortal } from "@/integrations/supabase/portal-client";
import { waitForActiveServiceWorker } from "@/lib/push-service-worker";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { PushNotifications } from "@capacitor/push-notifications";
import { registerNativeToken } from "@/lib/native-push-core";

const isAndroidNative = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
let nativeActivation: Promise<PushActivationResult> | undefined;

export async function refreshNativePushPermission() {
  if (!isAndroidNative()) return;
  const { receive } = await PushNotifications.checkPermissions();
  localStorage.setItem("aura-native-push-permission", receive === "granted" ? "granted" : receive === "denied" ? "denied" : "default");
}

async function activateNativePush(): Promise<PushActivationResult> {
  try {
    let permission = await PushNotifications.checkPermissions();
    if (permission.receive !== "granted") permission = await PushNotifications.requestPermissions();
    await refreshNativePushPermission();
    if (permission.receive !== "granted") {
      await supabasePortal.functions.invoke("register-push-device", { body: { action: "permission_denied" } });
      return { status: "denied" };
    }
    await PushNotifications.createChannel({ id: "aura", name: "Olá Aura", importance: 4, visibility: 0 });
    const token = await registerNativeToken(PushNotifications);
    const { data, error } = await supabasePortal.functions.invoke("register-push-device", {
      body: { action: "register", token, platform: "android", userAgent: navigator.userAgent },
    });
    if (error || !data?.registered || !data?.deviceId) return { status: "error" };
    localStorage.setItem("aura-push-enabled", "true");
    localStorage.setItem("aura-push-device-id", data.deviceId);
    return { status: "registered" };
  } catch {
    console.warn("Não foi possível registrar as notificações do Android");
    return { status: "error" };
  }
}

export async function restoreNativePush() {
  if (!isAndroidNative()) return;
  await refreshNativePushPermission();
  if (localStorage.getItem("aura-push-enabled") === "true" && getPushPermission() === "granted") {
    await enablePushNotifications();
    reportPushPresence((await CapApp.getState()).isActive);
  }
}

const appId = import.meta.env.VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID;
const vapidKey = import.meta.env.VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY;
const firebaseConfig = {
  apiKey: import.meta.env.VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY,
  projectId: import.meta.env.VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID,
  appId,
  messagingSenderId: appId?.split(":")[1] ?? "",
};

export type PushActivationResult =
  | { status: "registered" }
  | { status: "not-configured" | "unsupported" | "open-in-new-tab" | "denied" | "install-first" | "error" };

export function getPushPermission() {
  if (isAndroidNative()) {
    const permission = localStorage.getItem("aura-native-push-permission");
    return permission === "granted" || permission === "denied" ? permission : "default";
  }
  if (Capacitor.isNativePlatform()) return "unsupported" as const;
  if (!("Notification" in window)) return "unsupported" as const;
  return Notification.permission;
}

export function isIosPushInstallRequired() {
  if (Capacitor.isNativePlatform()) return false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches
    || ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
  return ios && !standalone;
}

export async function enablePushNotifications(): Promise<PushActivationResult> {
  if (isAndroidNative()) {
    nativeActivation ??= activateNativePush().finally(() => { nativeActivation = undefined; });
    return nativeActivation;
  }
  if (Capacitor.isNativePlatform()) return { status: "not-configured" };
  if (isIosPushInstallRequired()) return { status: "install-first" };
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !appId || !vapidKey || !firebaseConfig.messagingSenderId) {
    return { status: "not-configured" };
  }
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return { status: "unsupported" };
  if (window.top !== window.self) return { status: "open-in-new-tab" };

  try {
    // Solicita no toque original, antes de verificações assíncronas do Firebase.
    const permission = Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
    if (permission !== "granted") {
      await supabasePortal.functions.invoke("register-push-device", { body: { action: "permission_denied" } });
      return { status: "denied" };
    }
    if (!(await isSupported())) return { status: "unsupported" };
    const query = new URLSearchParams(firebaseConfig).toString();
    const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${query}`);
    const serviceWorkerRegistration = await waitForActiveServiceWorker(registration, () => navigator.serviceWorker.ready);
    const app = getApps()[0] ?? initializeApp(firebaseConfig);
    const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration });
    if (!token) return { status: "error" };

    const platform = /iphone|ipad|ipod/i.test(navigator.userAgent)
      ? "ios"
      : /android/i.test(navigator.userAgent)
        ? "android"
        : "desktop";
    const { data, error } = await supabasePortal.functions.invoke("register-push-device", {
      body: { action: "register", token, platform, userAgent: navigator.userAgent },
    });
    if (error || !data?.registered || !data?.deviceId) throw error || new Error("Falha ao registrar aparelho");
    localStorage.setItem("aura-push-enabled", "true");
    localStorage.setItem("aura-push-device-id", data.deviceId);
    return { status: "registered" };
  } catch (error) {
    console.warn("Falha ao ativar notificações", error);
    return { status: "error" };
  }
}

export async function disablePushNotifications() {
  const deviceId = localStorage.getItem("aura-push-device-id");
  if (deviceId) {
    const { error } = await supabasePortal.functions.invoke("register-push-device", { body: { action: "disable_current", deviceId } });
    if (error) throw new Error("Não foi possível desativar as notificações");
  }
  if (isAndroidNative()) await PushNotifications.unregister();
  localStorage.removeItem("aura-push-enabled");
  localStorage.removeItem("aura-push-device-id");
}

export function reportPushPresence(foreground: boolean) {
  const deviceId = localStorage.getItem("aura-push-device-id");
  if (localStorage.getItem("aura-push-enabled") !== "true" || !deviceId) return;
  void supabasePortal.functions.invoke("register-push-device", { body: { action: "presence", deviceId, foreground } });
}

const PUSH_ATTRIBUTION_KEY = "aura-push-attribution";
const PUSH_ATTRIBUTION_WINDOW_MS = 24 * 60 * 60 * 1000;

export function rememberPushAttribution(deliveryId: string, notificationType?: string) {
  localStorage.setItem(PUSH_ATTRIBUTION_KEY, JSON.stringify({
    deliveryId,
    notificationType,
    openedAt: Date.now(),
  }));
}

export async function reportPushConversion(path: string, expectedType?: string) {
  const raw = localStorage.getItem(PUSH_ATTRIBUTION_KEY) || sessionStorage.getItem(PUSH_ATTRIBUTION_KEY);
  if (!raw) return;
  try {
    const attribution = JSON.parse(raw) as { deliveryId?: string; notificationType?: string; openedAt?: number };
    if (!attribution.deliveryId || !attribution.openedAt || Date.now() - attribution.openedAt > PUSH_ATTRIBUTION_WINDOW_MS) {
      localStorage.removeItem(PUSH_ATTRIBUTION_KEY);
      sessionStorage.removeItem(PUSH_ATTRIBUTION_KEY);
      return;
    }
    if (expectedType && attribution.notificationType !== expectedType) return;
    const { error } = await supabasePortal.functions.invoke("register-push-device", {
      body: {
        action: "event",
        eventType: "converted",
        notificationType: attribution.notificationType,
        deliveryId: attribution.deliveryId,
        path,
      },
    });
    if (!error) {
      localStorage.removeItem(PUSH_ATTRIBUTION_KEY);
      sessionStorage.removeItem(PUSH_ATTRIBUTION_KEY);
    }
  } catch {
    localStorage.removeItem(PUSH_ATTRIBUTION_KEY);
    sessionStorage.removeItem(PUSH_ATTRIBUTION_KEY);
  }
}
