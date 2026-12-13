import { zonaHoraria } from "@/lib/data/schedule";
import { nowInZone } from "@/lib/deliveryDates";
import { parseLocalSale, parseLocalSaleStatus, type LocalSaleDay } from "@/lib/localSale";

/** Lo mínimo del cliente de Supabase que se usa aquí (para poder probarlo sin base de datos). */
export interface LocalSaleReader {
  from(table: "local_sale_days"): {
    select(columns: string): {
      eq(column: "day", value: string): {
        is(column: "ended_at", value: null): {
          maybeSingle(): PromiseLike<{ data: unknown; error: { message: string } | null }>;
        };
      };
    };
  };
}

/** "AAAA-MM-DD" de hoy en la zona horaria del negocio. */
export function todayKey(now: Date = new Date()): string {
  const d = nowInZone(zonaHoraria, now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** La venta local activa de HOY (fila de hoy sin `ended_at`), o null. Lanza si la consulta falla. */
export async function findActiveLocalSale(db: LocalSaleReader, now: Date = new Date()): Promise<LocalSaleDay | null> {
  const query = (columns: string) =>
    db.from("local_sale_days").select(columns).eq("day", todayKey(now)).is("ended_at", null).maybeSingle();
  let { data, error } = await query("day, place, city, ends_at");
  // Todavía sin la columna `ends_at` (falta el SQL de hora final) o `city` (SQL de zonas): sigue funcionando sin ellas.
  if (error) ({ data, error } = await query("day, place, city"));
  if (error) ({ data, error } = await query("day, place"));
  if (error) throw new Error(error.message);
  return parseLocalSale(data);
}

/** Lo mínimo del cliente del personal para leer la fila de hoy en el panel y la caja. */
export interface LocalSaleStaffReader {
  from(table: "local_sale_days"): {
    select(columns: string): {
      eq(column: "day", value: string): {
        limit(count: number): PromiseLike<{ data: unknown; error: unknown }>;
      };
    };
  };
}

/** Lee la venta local de hoy para el panel y la caja, con la misma tolerancia a que falten las columnas nuevas. */
export async function readLocalSaleStatus(db: LocalSaleStaffReader, now: Date = new Date()) {
  const query = (columns: string) => db.from("local_sale_days").select(columns).eq("day", todayKey(now)).limit(1);
  let res = await query("day, place, city, ends_at, started_at, ended_at");
  if (res.error) res = await query("day, place, city, started_at, ended_at");
  if (res.error) res = await query("day, place, started_at, ended_at");
  return parseLocalSaleStatus(res.data, res.error);
}
