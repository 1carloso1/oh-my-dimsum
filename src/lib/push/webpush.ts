import "server-only";
import { sendNotification } from "web-push";
import type { PushSender } from "./send";

/** Llaves VAPID (se generan una vez con `npx web-push generate-vapid-keys`). Solo del servidor, sin NEXT_PUBLIC_. */
export function vapidConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:contacto@ohmydimsum.mx";
  return publicKey && privateKey ? { publicKey, privateKey, subject } : null;
}

/** El envío real con `web-push`. Null si faltan las llaves (los avisos quedan apagados, sin romper nada). */
export function createWebPushSender(): PushSender | null {
  const vapid = vapidConfig();
  if (!vapid) return null;
  return {
    async send(sub, message) {
      try {
        await sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(message),
          {
            TTL: 60 * 60, // si el teléfono está apagado, el aviso vale una hora
            urgency: "high",
            vapidDetails: { subject: vapid.subject, publicKey: vapid.publicKey, privateKey: vapid.privateKey },
          },
        );
        return { ok: true };
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        return { ok: false, gone: status === 404 || status === 410, error: error instanceof Error ? error.message : String(error) };
      }
    },
  };
}
