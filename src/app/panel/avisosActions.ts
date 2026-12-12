"use server";

import { requireStaff } from "@/lib/auth/requireStaff";
import { parseSubscription } from "@/lib/push/subscription";
import { notifyStaffSafe } from "@/lib/push/server";

export type AvisosResult = { ok: true } | { ok: false; error: string };

const noAccess: AvisosResult = { ok: false, error: "Tu sesión no tiene acceso. Vuelve a iniciar sesión." };

/** Da de alta este dispositivo para recibir avisos (con la sesión del personal: las reglas de la base lo exigen). */
export async function savePushSubscription(raw: unknown): Promise<AvisosResult> {
  const staff = await requireStaff();
  if (!staff) return noAccess;
  const sub = parseSubscription(raw);
  if (!sub) return { ok: false, error: "El navegador mandó una suscripción inválida." };
  const { error } = await staff.supabase
    .from("push_subscriptions")
    .upsert({ endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth, user_email: staff.user.email ?? null }, { onConflict: "endpoint" });
  if (error) {
    return { ok: false, error: "No se pudo guardar. ¿Ya corriste el SQL de notificaciones en Supabase?" };
  }
  return { ok: true };
}

/** Quita este dispositivo de los avisos. */
export async function removePushSubscription(endpoint: unknown): Promise<AvisosResult> {
  const staff = await requireStaff();
  if (!staff) return noAccess;
  if (typeof endpoint !== "string" || endpoint.length > 1000) return { ok: false, error: "Dispositivo inválido." };
  const { error } = await staff.supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return error ? { ok: false, error: "No se pudo desactivar." } : { ok: true };
}

/** Manda un aviso de prueba a todos los dispositivos activados. */
export async function sendTestPush(): Promise<AvisosResult & { sent?: number }> {
  const staff = await requireStaff();
  if (!staff) return noAccess;
  const result = await notifyStaffSafe({
    title: "Aviso de prueba",
    body: "Así te llegarán los pedidos nuevos y los recordatorios de entrega.",
    url: "/panel",
    tag: "prueba",
  });
  if (!result) return { ok: false, error: "Faltan las llaves de avisos en el servidor (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY)." };
  if (result.sent === 0) return { ok: false, error: "No hay dispositivos activados que respondan. Activa los avisos y vuelve a probar." };
  return { ok: true, sent: result.sent };
}
