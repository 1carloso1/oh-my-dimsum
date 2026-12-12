"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/requireStaff";
import { zonaHoraria } from "@/lib/data/schedule";
import { keyOfDate, nowInZone } from "@/lib/deliveryDates";
import { saveTimeChange, validateTimeChange, type TimesWriter } from "@/lib/deliveryTimesAdmin";

export type TimesResult = { ok: true } | { ok: false; error: string };

/**
 * Cambia un horario: `day` vacío = la hora de SIEMPRE del punto; con fecha = ajuste solo para ese día.
 * `time` vacío lo quita (el punto vuelve a la hora de siempre o, sin ella, al horario general).
 * Con la sesión del personal: las reglas de la base solo se lo permiten al personal.
 */
export async function setDeliveryTime(pointId: unknown, time: unknown, day?: unknown): Promise<TimesResult> {
  const staff = await requireStaff();
  if (!staff) return { ok: false, error: "Tu sesión no tiene acceso. Vuelve a iniciar sesión." };
  const change = validateTimeChange({ pointId, time, day }, keyOfDate(nowInZone(zonaHoraria)));
  if (!change.ok) return change;
  const result = await saveTimeChange(staff.supabase as unknown as TimesWriter, change, staff.user.email);
  // La página pública se arma de nuevo para que el cliente vea la hora nueva enseguida
  if (result.ok) revalidatePath("/");
  return result;
}
