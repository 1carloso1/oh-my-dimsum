"use server";

import { requireStaff } from "@/lib/auth/requireStaff";
import { deliveryCities } from "@/lib/data/schedule";
import { normalizeTime } from "@/lib/deliveryTimes";
import { localSaleLimits } from "@/lib/localSale";
import { todayKey } from "@/lib/orders/localSale";

export type LocalSaleResult = { ok: true } | { ok: false; error: string };

/**
 * Empieza la venta local de HOY: desde ese momento el pedido en línea puede ser para hoy (recoger en la venta o en
 * un punto de entrega). Con la sesión del personal: las reglas de la base solo se lo dejan al personal.
 * Volver a empezarla el mismo día la reactiva y actualiza el lugar.
 */
export async function startLocalSale(place: unknown, city: unknown = "", endsAt: unknown = ""): Promise<LocalSaleResult> {
  const staff = await requireStaff();
  if (!staff) return { ok: false, error: "Tu sesión no tiene acceso. Vuelve a iniciar sesión." };
  const text = typeof place === "string" ? place.trim() : "";
  if (text.length > localSaleLimits.place) {
    return { ok: false, error: `El lugar es muy largo (máximo ${localSaleLimits.place} letras).` };
  }

  // Hora final opcional ("20:00"); vacía = sin hora (el horario queda "por confirmar")
  const ends = endsAt === "" || endsAt == null ? null : normalizeTime(endsAt);
  if (endsAt !== "" && endsAt != null && !ends) return { ok: false, error: "La hora final no es válida." };

  // La zona solo puede ser una de las de entrega; cualquier otra cosa (o vacío) es "Otra"
  const zone = typeof city === "string" && deliveryCities.includes(city) ? city : "";

  const row = {
    day: todayKey(),
    place: text || null,
    started_by: staff.user.email,
    started_at: new Date().toISOString(),
    ended_at: null,
  };
  const save = (values: Record<string, unknown>) =>
    staff.supabase.from("local_sale_days").upsert(values, { onConflict: "day" });

  let { error } = await save({ ...row, city: zone || null, ends_at: ends });
  // Sin la columna `ends_at` (falta el SQL de hora final) o `city` (SQL de zonas): se empieza igual sin lo que no se pidió.
  if (error && !ends) ({ error } = await save({ ...row, city: zone || null }));
  if (error && !ends && !zone) ({ error } = await save(row));
  if (error) {
    return {
      ok: false,
      error: ends
        ? "No se pudo empezar la venta local con hora final. Corre en Supabase el SQL de hora final (20261212220000_venta_local_hora.sql)."
        : zone
          ? "No se pudo empezar la venta local. Corre en Supabase el SQL de zonas (20261203190000_venta_local_zona.sql)."
          : "No se pudo empezar la venta local. ¿Ya corriste el SQL de venta local en Supabase?",
    };
  }
  return { ok: true };
}

/** Termina la venta local de hoy: el pedido en línea deja de ofrecer "hoy". Los pedidos ya hechos no se tocan. */
export async function endLocalSale(): Promise<LocalSaleResult> {
  const staff = await requireStaff();
  if (!staff) return { ok: false, error: "Tu sesión no tiene acceso. Vuelve a iniciar sesión." };
  const { error } = await staff.supabase
    .from("local_sale_days")
    .update({ ended_at: new Date().toISOString() })
    .eq("day", todayKey())
    .is("ended_at", null);
  if (error) return { ok: false, error: "No se pudo terminar la venta local." };
  return { ok: true };
}

/** Cambia (o quita, con vacío) la hora final de la venta local de hoy. */
export async function setLocalSaleEnd(endsAt: unknown): Promise<LocalSaleResult> {
  const staff = await requireStaff();
  if (!staff) return { ok: false, error: "Tu sesión no tiene acceso. Vuelve a iniciar sesión." };
  const ends = endsAt === "" || endsAt == null ? null : normalizeTime(endsAt);
  if (endsAt !== "" && endsAt != null && !ends) return { ok: false, error: "La hora final no es válida." };
  const { data, error } = await staff.supabase
    .from("local_sale_days")
    .update({ ends_at: ends })
    .eq("day", todayKey())
    .select("day");
  if (error) return { ok: false, error: "No se pudo guardar la hora. Corre en Supabase el SQL de hora final (20261212220000_venta_local_hora.sql)." };
  if (!data || data.length === 0) return { ok: false, error: "Hoy no hay venta local. Empiézala primero." };
  return { ok: true };
}
