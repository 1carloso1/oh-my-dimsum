import { after, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createWebOrder, type OrderApiResponse } from "@/lib/orders/createWebOrder";
import { findActiveLocalSale, type LocalSaleReader } from "@/lib/orders/localSale";
import { createRateLimiter } from "@/lib/orders/rateLimit";
import { orderLimits } from "@/lib/orders/limits";
import { site } from "@/lib/data/site";
import { liveItems } from "@/lib/menu/build";
import { MenuUnavailableError } from "@/lib/menu/load";
import { loadMenuStrict } from "@/lib/menu/server";
import { notifyNewOrder } from "@/lib/push/server";

export const dynamic = "force-dynamic";

// En memoria y por instancia: freno básico contra abuso (ver README para opciones más fuertes).
const limiter = createRateLimiter(orderLimits.rateLimit.max, orderLimits.rateLimit.windowMs);

function respond(body: OrderApiResponse, status: number, headers?: Record<string, string>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (forwarded?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "desconocida").trim();
}

export async function POST(request: Request) {
  const admin = site.registrarPedidos ? createAdminClient() : null;
  if (!admin) {
    return respond({ ok: false, code: "not_configured", message: "El registro de pedidos no está disponible." }, 503);
  }

  const limit = limiter.check(clientIp(request));
  if (!limit.allowed) {
    return respond(
      { ok: false, code: "rate_limited", message: "Has enviado muchos pedidos seguidos. Intenta de nuevo en unos minutos.", retryAfterSec: limit.retryAfterSec },
      429,
      { "Retry-After": String(limit.retryAfterSec) },
    );
  }

  // Precios y disponibilidad salen del menú de la base de datos (nunca del navegador). Si no se puede leer, no se
  // adivina: el cliente puede mandar su pedido directo por WhatsApp.
  let menu;
  try {
    menu = await loadMenuStrict();
  } catch (error) {
    if (!(error instanceof MenuUnavailableError)) throw error;
    console.error("No se pudo leer el menú al recibir un pedido:", error.message);
    return respond({ ok: false, code: "db_error", message: "No pudimos cargar el menú en este momento." }, 502);
  }

  const result = await createWebOrder(await request.text(), {
    now: () => new Date(),
    items: liveItems(menu),
    fillings: menu.fillings,
    findUnavailable: async (ids) => ids.filter((id) => menu.soldOutIds.includes(id)),
    findLocalSale: () => findActiveLocalSale(admin as unknown as LocalSaleReader),
    // El aviso al personal se manda después de responder al cliente (sin hacerlo esperar)
    onCreated: (order) => after(() => notifyNewOrder(order)),
    createOrder: async (args) => {
      const { data, error } = await admin.rpc("create_order", args);
      if (error) throw new Error(error.message);
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) throw new Error("create_order no devolvió datos");
      return { number: row.out_number, date: row.out_date, total: row.out_total };
    },
  });
  return respond(result.body, result.status);
}
