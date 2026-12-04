import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { findActiveLocalSale, type LocalSaleReader } from "@/lib/orders/localSale";
import { site } from "@/lib/data/site";

export const dynamic = "force-dynamic";

/**
 * ¿Hay venta local activa hoy? La consulta el formulario de pedido para ofrecer "hoy". Pública y solo de lectura:
 * devuelve únicamente la fecha y el lugar. Si algo falla responde "no hay" (el pedido para hoy no se ofrece, y el
 * servidor lo vuelve a validar al recibir el pedido).
 */
export async function GET() {
  const none = NextResponse.json({ sale: null }, { headers: { "Cache-Control": "no-store" } });
  const admin = site.registrarPedidos ? createAdminClient() : null;
  if (!admin) return none;
  try {
    const sale = await findActiveLocalSale(admin as unknown as LocalSaleReader);
    // Se guarda unos segundos en la caché de la red para que muchas visitas no pidan lo mismo a la base.
    return NextResponse.json({ sale }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=10, stale-while-revalidate=20" } });
  } catch (error) {
    console.error("No se pudo consultar la venta local:", error instanceof Error ? error.message : error);
    return none;
  }
}
