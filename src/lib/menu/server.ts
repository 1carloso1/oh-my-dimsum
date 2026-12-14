import "server-only";
import { zonaHoraria } from "@/lib/data/schedule";
import { keyOfDate, nowInZone } from "@/lib/deliveryDates";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadLiveMenu } from "./load";
import type { MenuReader } from "./read";
import type { LiveMenu } from "./types";

const reader = () => createAdminClient() as unknown as MenuReader | null;
const today = () => keyOfDate(nowInZone(zonaHoraria));

/** Menú para mostrar (página y caja): si la base falla, usa el menú del código. */
export async function loadMenu(): Promise<LiveMenu> {
  return loadLiveMenu(reader(), today());
}

/** Menú para validar pedidos y ventas: si la base falla, lanza MenuUnavailableError (no se adivinan precios). */
export async function loadMenuStrict(): Promise<LiveMenu> {
  return loadLiveMenu(reader(), today(), { strict: true });
}
