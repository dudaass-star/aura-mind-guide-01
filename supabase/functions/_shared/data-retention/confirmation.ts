import { digest } from "./policy.ts";
const encode = (s: string) =>
  btoa(s).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const decode = (s: string) => atob(s.replaceAll("-", "+").replaceAll("_", "/"));
async function signature(secret: string, payload: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return encode(
    String.fromCharCode(
      ...new Uint8Array(
        await crypto.subtle.sign(
          "HMAC",
          key,
          new TextEncoder().encode(payload),
        ),
      ),
    ),
  );
}
export async function confirmToken(
  secret: string,
  admin: string,
  profile: string,
  fingerprint: string,
  now = Date.now(),
) {
  const payload = encode(
    JSON.stringify({ admin, profile, fingerprint, expires: now + 300000 }),
  );
  return payload + "." + await signature(secret, payload);
}
export async function validateToken(
  secret: string,
  token: string,
  admin: string,
  profile: string,
  fingerprint: string,
  now = Date.now(),
): Promise<boolean> {
  try {
    const [payload, sig, ...rest] = token.split(".");
    if (rest.length || !payload || !sig) return false;
    const expected = await signature(secret, payload);
    if (await digest(sig) !== await digest(expected)) return false;
    const claims = JSON.parse(decode(payload));
    return claims.admin === admin && claims.profile === profile &&
      claims.fingerprint === fingerprint && claims.expires > now &&
      claims.expires <= now + 300000;
  } catch {
    return false;
  }
}
