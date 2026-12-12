import type { PushSubscriptionRow } from "./send";

const base64url = /^[A-Za-z0-9_-]+={0,2}$/;

/** Valida la suscripción que manda el navegador (`subscription.toJSON()`). Nunca se confía en su forma. */
export function parseSubscription(raw: unknown): PushSubscriptionRow | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const { endpoint } = r;
  const p256dh = r.keys?.p256dh;
  const auth = r.keys?.auth;
  if (typeof endpoint !== "string" || endpoint.length < 20 || endpoint.length > 1000) return null;
  try {
    if (new URL(endpoint).protocol !== "https:") return null;
  } catch {
    return null;
  }
  if (typeof p256dh !== "string" || p256dh.length < 20 || p256dh.length > 200 || !base64url.test(p256dh)) return null;
  if (typeof auth !== "string" || auth.length < 8 || auth.length > 100 || !base64url.test(auth)) return null;
  return { endpoint, p256dh, auth };
}

/** La llave pública VAPID (base64url) como la pide `pushManager.subscribe`. */
export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
