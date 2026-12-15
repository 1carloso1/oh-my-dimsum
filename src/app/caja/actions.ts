"use server";

import { requireStaff } from "@/lib/auth/requireStaff";
import { createCajaSale, type SaleResult } from "@/lib/orders/createCajaSale";
import { findActiveLocalSale, type LocalSaleReader } from "@/lib/orders/localSale";
import { liveItems } from "@/lib/menu/build";
import { MenuUnavailableError } from "@/lib/menu/load";
import { loadMenuStrict } from "@/lib/menu/server";
import { createAdminClient } from "@/lib/supabase/admin";

const noAccess = "Tu sesión no tiene acceso. Vuelve a iniciar sesión.";

/** Registra una venta de caja o un pedido de WhatsApp. Solo personal con sesión; el servidor recalcula precios y total. */
export async function createSale(raw: unknown): Promise<SaleResult> {
  if (!(await requireStaff())) return { ok: false, error: noAccess };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Falta configurar SUPABASE_SECRET_KEY en el servidor." };

  // Precios y disponibilidad salen del menú de la base de datos; si no se puede leer, mejor no cobrar a ciegas.
  let menu;
  try {
    menu = await loadMenuStrict();
  } catch (error) {
    if (!(error instanceof MenuUnavailableError)) throw error;
    console.error("No se pudo leer el menú al registrar una venta:", error.message);
    return { ok: false, error: "No se pudo cargar el menú para cobrar. Revisa la conexión e inténtalo de nuevo." };
  }

  return createCajaSale(raw, {
    items: liveItems(menu),
    fillings: menu.fillings,
    soldOutIds: menu.soldOutIds,
    findLocalSale: () => findActiveLocalSale(admin as unknown as LocalSaleReader),
    createOrder: async (args) => {
      const { data, error } = await admin.rpc("create_order", args);
      if (error) throw new Error(error.message);
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) throw new Error("create_order no devolvió datos");
      return { id: row.out_id, number: row.out_number, total: row.out_total };
    },
  });
}
