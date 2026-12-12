import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { nowInZone, keyOfDate } from "@/lib/deliveryDates";
import { noTimes, readDeliveryTimes, type DeliveryTimes, type DeliveryTimesReader } from "@/lib/deliveryTimes";
import { site } from "@/lib/data/site";

/**
 * Horarios por punto para la página pública (llave de servicio, solo lectura). Si no hay base configurada, aún no se
 * corrió el SQL de horarios o la consulta falla, regresa sin horarios y la página muestra el general ("3 a 5 pm").
 */
export async function loadDeliveryTimes(): Promise<DeliveryTimes> {
  const admin = site.registrarPedidos ? createAdminClient() : null;
  if (!admin) return noTimes;
  try {
    const { times, error } = await readDeliveryTimes(admin as unknown as DeliveryTimesReader, keyOfDate(nowInZone()));
    if (error) console.error("No se pudieron leer los horarios de entrega:", error);
    return times;
  } catch (error) {
    console.error("No se pudieron leer los horarios de entrega:", error instanceof Error ? error.message : error);
    return noTimes;
  }
}
