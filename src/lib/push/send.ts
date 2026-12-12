import type { PushMessage } from "./message";

export interface PushSubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export type SendResult = { ok: true } | { ok: false; /** El dispositivo ya no existe (404/410): hay que borrarlo. */ gone: boolean; error: string };

/** Quien manda un aviso a un dispositivo (en producción, `web-push`; en pruebas, un doble). */
export interface PushSender {
  send(sub: PushSubscriptionRow, message: PushMessage): Promise<SendResult>;
}

export interface SubscriptionStore {
  list(): Promise<PushSubscriptionRow[]>;
  remove(endpoints: string[]): Promise<void>;
}

export interface NotifyResult {
  sent: number;
  removed: number;
  failed: number;
}

/** Manda el aviso a todos los dispositivos del personal y borra los que ya no existen. Un fallo no detiene a los demás. */
export async function notifyStaff(store: SubscriptionStore, sender: PushSender, message: PushMessage): Promise<NotifyResult> {
  const subs = await store.list();
  const results = await Promise.all(
    subs.map(async (sub) => {
      try {
        return { sub, result: await sender.send(sub, message) };
      } catch (error) {
        return { sub, result: { ok: false as const, gone: false, error: error instanceof Error ? error.message : String(error) } };
      }
    }),
  );
  const gone = results.filter((r) => !r.result.ok && r.result.gone).map((r) => r.sub.endpoint);
  if (gone.length > 0) await store.remove(gone);
  return {
    sent: results.filter((r) => r.result.ok).length,
    removed: gone.length,
    failed: results.filter((r) => !r.result.ok && !r.result.gone).length,
  };
}
