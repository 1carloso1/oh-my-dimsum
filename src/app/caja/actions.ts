"use server";

import { requireStaff } from "@/lib/auth/requireStaff";
import { createCajaSale, type SaleResult } from "@/lib/orders/createCajaSale";
import { findActiveLocalSale, type LocalSaleReader } from "@/lib/orders/localSale";
import { createAdminClient } from "@/lib/supabase/admin";

const noAccess = "Tu sesión no tiene acceso. Vuelve a iniciar sesión.";

/** Registra una venta de caja o un pedido de WhatsApp. Solo personal con sesión; el servidor recalcula precios y total. */
export async function createSale(raw: unknown): Promise<SaleResult> {
  if (!(await requireStaff())) return { ok: false, error: noAccess };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Falta configurar SUPABASE_SECRET_KEY en el servidor." };

  return createCajaSale(raw, {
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
