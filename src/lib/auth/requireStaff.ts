import "server-only";
import { getStaffUser, createClient } from "@/lib/supabase/server";
import { isAllowedStaff } from "./staff";

/**
 * Verifica, en el servidor, que quien llama tenga sesión válida, esté en la lista de correos (si existe)
 * y esté en la tabla `staff` de la base. Devuelve el cliente con SU sesión (las reglas de la base siguen aplicando).
 * Todas las acciones del personal (caja, cocina) empiezan aquí: el proxy y la página no bastan, porque las
 * acciones se pueden llamar directo.
 */
export async function requireStaff() {
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_staff");
  if (data !== true) return null;
  return { user, supabase };
}
