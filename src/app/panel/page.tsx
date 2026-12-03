import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { site } from "@/lib/data/site";
import { isAllowedStaff } from "@/lib/auth/staff";
import { formatMXN } from "@/lib/utils";
import {
  formatDay,
  groupByDeliveryDay,
  ordersSelect,
  panelTabs,
  parseOrderRows,
  parseTab,
  splitByTab,
} from "@/lib/panel/orders";
import { createClient, getStaffUser } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { AutoRefresh } from "./AutoRefresh";
import { OrderCard } from "./OrderCard";

export const metadata: Metadata = {
  title: `Panel | ${site.name}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Cuántos pedidos recientes se cargan (suficiente para varias semanas de un negocio pequeño). */
const MAX_ORDERS = 300;

export default async function PanelPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  // El proxy ya protege esta ruta; se revisa otra vez aquí por si alguna vez no corriera.
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/panel");

  const tab = parseTab((await searchParams).ver);

  // Se consulta con la sesión de la persona (no con la llave de servicio): las reglas de acceso de la base
  // deciden qué puede ver. Si su correo no está en la tabla `staff`, la base no le devuelve nada.
  const supabase = await createClient();
  const [{ data, error }, staffCheck] = await Promise.all([
    supabase.from("orders").select(ordersSelect).order("created_at", { ascending: false }).limit(MAX_ORDERS),
    supabase.rpc("is_staff"),
  ]);
  const allOrders = parseOrderRows(data);
  const groups = groupByDeliveryDay(splitByTab(allOrders, tab), tab === "pendientes" ? "asc" : "desc");
  const notInStaffTable = !error && staffCheck.data === false;

  return (
    <main className="mx-auto min-h-dvh max-w-2xl bg-brand-bg px-5 py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-brand-cocoa">Pedidos</h1>
          <p className="mt-1 text-base text-brand-cocoaMuted">
            Sesión de <span className="font-semibold text-brand-cocoa">{user.email}</span>
          </p>
        </div>
        <form action={signOut}>
          <button type="submit" className={buttonClass("outline")}>
            Cerrar sesión
          </button>
        </form>
      </header>

      <nav aria-label="Vista de pedidos" className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {panelTabs.map((t) => (
            <Link
              key={t.id}
              href={t.id === "pendientes" ? "/panel" : `/panel?ver=${t.id}`}
              aria-current={tab === t.id ? "page" : undefined}
              className={`rounded-full px-4 py-2 font-display text-base font-semibold transition-colors ${
                tab === t.id ? "bg-brand-berry text-white" : "bg-brand-cream text-brand-cocoa hover:bg-brand-blush/50"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </div>
        <AutoRefresh />
      </nav>

      {error && (
        <p role="alert" className="mt-6 rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
          No se pudieron cargar los pedidos: {error.message}. Revisa que hayas corrido el SQL de la carpeta{" "}
          <code>supabase/migrations</code>.
        </p>
      )}

      {notInStaffTable && (
        <p role="alert" className="mt-6 rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
          Tu correo ({user.email}) no está en la tabla <code>staff</code>, por eso no ves pedidos. Agrégalo en Supabase
          → SQL Editor: <code>insert into public.staff (email) values (&apos;{user.email}&apos;);</code>
        </p>
      )}

      {!error && !notInStaffTable && groups.length === 0 && (
        <p className="mt-10 text-center text-lg text-brand-cocoaMuted">
          {tab === "pendientes" ? "No hay pedidos por entregar." : "Todavía no hay pedidos entregados o cancelados."}
        </p>
      )}

      <div className="mt-6 space-y-10">
        {groups.map((group) => (
          <section key={group.day ?? "sin-dia"} aria-labelledby={`dia-${group.day ?? "sin"}`}>
            <h2 id={`dia-${group.day ?? "sin"}`} className="font-display text-2xl font-bold text-brand-cocoa">
              {formatDay(group.day)}
            </h2>
            <p className="mt-1 text-base text-brand-cocoaMuted">
              {group.count} {group.count === 1 ? "pedido" : "pedidos"} · {formatMXN(group.total)}
            </p>

            {(group.production.pieces.length > 0 || group.production.others.length > 0) && (
              <div className="mt-3 rounded-2xl bg-brand-cream/70 p-4">
                <p className="font-display text-lg font-semibold text-brand-cocoa">Por preparar</p>
                <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-base text-brand-cocoa">
                  {group.production.pieces.map((p) => (
                    <li key={p.id}>
                      <span className="font-display text-xl font-bold">{p.count}</span> {p.label}
                    </li>
                  ))}
                  {group.production.others.map((o) => (
                    <li key={o.name}>
                      <span className="font-display text-xl font-bold">{o.count}</span> × {o.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <ul className="mt-4 space-y-4">
              {group.orders.map((order) => (
                <OrderCard key={order.id} order={order} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
