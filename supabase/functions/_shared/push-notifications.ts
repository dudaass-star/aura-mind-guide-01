import { promotionalPush } from './winback-cadence.ts';
import { readWinbackContext } from "./winback-context.ts";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/firebase_messaging";

type PushOptions = {
  title: string;
  body: string;
  path: string;
  type: string;
  deliveryId?: string;
};

export async function sendPushToUser(supabase: any, userId: string, options: PushOptions) {
  if (promotionalPush(options.type)) {
    const { data: preference, error } = await supabase.from('profiles').select('promotional_push_disabled_at').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    if (preference?.promotional_push_disabled_at) return { sent: 0, reason: 'promotional_push_disabled', diagnostics: { promotional_disabled: true } };
  }
  const lovableKey = Deno.env.get("LOVABLE_API_KEY");
  const firebaseKey = Deno.env.get("FIREBASE_MESSAGING_API_KEY");
  if (!lovableKey || !firebaseKey) return { sent: 0, reason: "not_configured" };

  const { data: entitled } = await supabase.rpc("has_portal_entitlement", { _user_id: userId });
  if (/^winback_/.test(options.type)) {
    if (!(await readWinbackContext(supabase, userId, options.type === 'winback_product_news'))) return { sent: 0, reason: "not_entitled" };
  } else if (!entitled) return { sent: 0, reason: "not_entitled" };
  const { data: devices, error } = await supabase.from("push_devices")
    .select("id,token,is_foreground,last_seen_at")
    .eq("user_id", userId)
    .eq("enabled", true);
  if (error) throw error;
  if (!devices?.length) {
    const [{ count, error: countError }, {count: denials, error: denialError}] = await Promise.all([
      supabase.from('push_devices').select('id', { count: 'exact', head: true }).eq('user_id',userId),
      supabase.from('push_notification_events').select('id',{count:'exact',head:true}).eq('user_id',userId).eq('event_type','permission_denied'),
    ]);
    if (denialError) throw denialError;
    if (countError) throw countError;
    return { sent: 0, reason: 'no_devices', diagnostics: { devices_found: count || 0, devices_enabled: 0, background_devices: 0, permission_denials_recorded: denials || 0 } };
  }

  let sent = 0;
  let failed = 0;
  let staleTokens = 0;
  const providerStatuses: number[] = [];
  const invalidationCodes: string[] = [];
  const separator = options.path.includes("?") ? "&" : "?";
  const deliveryParam = options.deliveryId ? `&delivery=${encodeURIComponent(options.deliveryId)}` : "";
  const trackedPath = `${options.path}${separator}push=open&type=${encodeURIComponent(options.type)}${deliveryParam}`;
  const backgroundDevices = devices.filter((device: { is_foreground: boolean; last_seen_at: string }) =>
    !device.is_foreground || Date.now() - new Date(device.last_seen_at).getTime() > 90_000
  );
  const { count: deviceCount } = await supabase.from('push_devices').select('id',{count:'exact',head:true}).eq('user_id',userId);
  const diagnostics = { devices_found: deviceCount ?? devices.length, devices_enabled: devices.length, background_devices: backgroundDevices.length };
  if (!backgroundDevices.length) return { sent: 0, reason: "app_visible", diagnostics };
  await Promise.all(backgroundDevices.map(async (device: { id: string; token: string }) => {
    const response = await fetch(`${GATEWAY_URL}/v1/projects/_/messages:send`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": firebaseKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token: device.token,
          notification: { title: options.title, body: options.body },
          data: { path: trackedPath, type: options.type },
          webpush: {
            notification: { icon: "/aura-icon-192.png", badge: "/aura-icon-192.png", data: { path: trackedPath } },
            fcm_options: { link: `https://olaaura.com.br${trackedPath}` },
          },
        },
      }),
    }).catch(() => null);
    if (!response) {
      failed++;
      await supabase.from('push_notification_events').insert({ user_id:userId,device_id:device.id,delivery_id:options.deliveryId||null,event_type:'failed',notification_type:options.type,path:options.path,metadata:{reason:'provider_network_error'} });
      return;
    }
    providerStatuses.push(response.status);
    if (response.ok) {
      sent += 1;
      await supabase.from("push_notification_events").insert({
        user_id: userId, device_id: device.id, delivery_id: options.deliveryId || null, event_type: "sent", notification_type: options.type, path: trackedPath,
      });
      return;
    }
    const failure = await response.text();
    const stale = (response.status === 404 && failure.includes("UNREGISTERED"))
      || (response.status === 400 && failure.includes("INVALID_ARGUMENT"));
    if (stale) invalidationCodes.push(response.status === 404 ? 'UNREGISTERED' : 'INVALID_ARGUMENT');
    if (stale) await supabase.from("push_devices").update({ enabled: false }).eq("id", device.id);
    failed += 1;
    if (stale) staleTokens += 1;
    await supabase.from("push_notification_events").insert({
      user_id: userId,
      device_id: device.id,
      delivery_id: options.deliveryId || null,
      event_type: "failed",
      notification_type: options.type,
      path: trackedPath,
      metadata: { status: response.status, stale },
    });
    console.error(`Falha no push [${response.status}]: ${failure.slice(0, 500)}`);
  }));
  return {
    sent,
    diagnostics: { ...diagnostics, failed, stale_tokens: staleTokens, provider_statuses: providerStatuses, invalidation_codes: invalidationCodes },
    reason: sent > 0 ? undefined : staleTokens === backgroundDevices.length
      ? "stale_devices"
      : failed > 0 ? "delivery_failed" : undefined,
  };
}
