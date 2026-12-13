import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { site } from "@/lib/data/site";
import { zonaHoraria } from "@/lib/data/schedule";
import { keyOfDate, nowInZone } from "@/lib/deliveryDates";
import { noTimes, normalizeTime, readDeliveryTimes, timeFor, type DeliveryTimesReader } from "@/lib/deliveryTimes";
import type { DueOrder } from "./alerts";
import { todayKey } from "@/lib/orders/localSale";
import { runDueAlerts } from "./due";
import { newOrderMessage, pointOfPlace, type NewOrderInfo, type PushMessage } from "./message";
import { notifyStaff, type SubscriptionStore } from "./send";
import { createWebPushSender } from "./webpush";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

function subscriptionStore(admin: Admin): SubscriptionStore {
  return {
    async list() {
      const { data, error } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth");
      if (error) throw new Error(error.message);
      return (data ?? []) as { endpoint: string; p256dh: string; auth: string }[];
    },
    async remove(endpoints) {
      await admin.from("push_subscriptions").delete().in("endpoint", endpoints);
    },
  };
}

/** Manda un aviso a todos los dispositivos del personal. Nunca lanza: un aviso que falla no debe romper un pedido. */
export async function notifyStaffSafe(message: PushMessage, admin: Admin | null = site.registrarPedidos ? createAdminClient() : null) {
  const sender = createWebPushSender();
  if (!admin || !sender) return null;
  try {
    return await notifyStaff(subscriptionStore(admin), sender, message);
  } catch (error) {
    console.error("No se pudo mandar el aviso:", error instanceof Error ? error.message : error);
    return null;
  }
}

/** Aviso de pedido nuevo de la página, con la hora del punto si ya está capturada. */
export async function notifyNewOrder(order: Omit<NewOrderInfo, "time">) {
  const admin = site.registrarPedidos ? createAdminClient() : null;
  if (!admin || !createWebPushSender()) return null;
  let time: string | null = null;
  try {
    const point = pointOfPlace(order.place);
    if (point) {
      const { times } = await readDeliveryTimes(admin as unknown as DeliveryTimesReader, keyOfDate(nowInZone(zonaHoraria)));
      time = timeFor(times, point.id, order.deliveryDay);
    }
  } catch {
    // sin hora, el aviso sale igual
  }
  return notifyStaffSafe(newOrderMessage({ ...order, time }), admin);
}

/** Una vuelta de avisos programados (recordatorio y atrasado). La llama `/api/avisos` desde el cron. */
export async function runScheduledAlerts() {
  const admin = site.registrarPedidos ? createAdminClient() : null;
  if (!admin) return { ok: false as const, reason: "not_configured" };
  if (!createWebPushSender()) return { ok: false as const, reason: "no_vapid" };
  const result = await runDueAlerts({
    now: () => nowInZone(zonaHoraria),
    loadTimes: async (today) => {
      const { times, error } = await readDeliveryTimes(admin as unknown as DeliveryTimesReader, today);
      if (error) console.error("Avisos: no se pudieron leer los horarios:", error);
      return error ? noTimes : times;
    },
    loadOrders: async (today) => {
      const { data, error } = await admin
        .from("orders")
        .select("status, delivery_day, delivery_point, created_at")
        .eq("delivery_day", today)
        .in("status", ["nueva", "preparando", "lista"]);
      if (error) throw new Error(error.message);
      return (data ?? []).map(
        (r): DueOrder => ({
          status: String(r.status),
          deliveryDay: r.delivery_day ?? null,
          deliveryPoint: r.delivery_point ?? null,
          // Día (hora del negocio) en que se hizo: un pedido para hoy hecho hoy es de venta local
          createdDay: typeof r.created_at === "string" ? todayKey(new Date(r.created_at)) : null,
        }),
      );
    },
    loadLocalEnd: async (today) => {
      // La hora final cuenta aunque ya se haya cerrado la venta en línea: los pedidos hechos siguen por entregar
      const { data, error } = await admin.from("local_sale_days").select("ends_at").eq("day", today).maybeSingle();
      return error ? null : normalizeTime(data?.ends_at);
    },
    claim: async (key) => {
      // Solo la primera vez que se inserta la clave regresa una fila
      const { data, error } = await admin.from("push_log").upsert({ key }, { onConflict: "key", ignoreDuplicates: true }).select("key");
      if (error) throw new Error(error.message);
      return (data ?? []).length > 0;
    },
    notify: (message) => notifyStaffSafe(message, admin),
  });
  return { ok: true as const, ...result };
}
