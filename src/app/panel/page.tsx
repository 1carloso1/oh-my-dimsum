import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { site } from "@/lib/data/site";
import { isAllowedStaff } from "@/lib/auth/staff";
import { dateKey } from "@/lib/caja/sales";
import { zonaHoraria } from "@/lib/data/schedule";
import { nowInZone } from "@/lib/deliveryDates";
import { formatMXN } from "@/lib/utils";
import {
  activeStatuses,
  filterByOrigin,
  groupOrders,
  groupTitle,
  isOverdue,
  originTabs,
  ordersSelect,
  panelTabs,
  parseOrderRows,
  parseOrigin,
  parseTab,
  splitByTab,
} from "@/lib/panel/orders";
import { readLocalSaleStatus, type LocalSaleStaffReader } from "@/lib/orders/localSale";
import { createClient, getStaffUser } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { AutoRefresh } from "./AutoRefresh";
import { PushToggle } from "./PushToggle";
import { LocalSaleControl } from "./LocalSaleControl";
import { OrderCard } from "./OrderCard";

export const metadata: Metadata = {
  title: `Panel | ${site.name}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Cuántos pedidos recientes se cargan (suficiente para varias semanas de un negocio pequeño). */
const MAX_ORDERS = 300;

export default async function PanelPage({
  searchParams,
}: {
  searchParams: Promise<{ ver?: string; origen?: string }>;
}) {
  // El proxy ya protege esta ruta; se revisa otra vez aquí por si alguna vez no corriera.
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/panel");

  const params = await searchParams;
  const tab = parseTab(params.ver);
  const origin = parseOrigin(params.origen);
  const today = dateKey(nowInZone(zonaHoraria));

  // Se consulta con la sesión de la persona (no con la llave de servicio): las reglas de acceso de la base
  // deciden qué puede ver. Si su correo no está en la tabla `staff`, la base no le devuelve nada.
  const supabase = await createClient();
  const [{ data, error }, staffCheck, localSale] = await Promise.all([
    supabase.from("orders").select(ordersSelect).order("created_at", { ascending: false }).limit(MAX_ORDERS),
    supabase.rpc("is_staff"),
    readLocalSaleStatus(supabase as unknown as LocalSaleStaffReader),
  ]);
    const allOrders = parseOrderRows(data);
  // Cuántos pedidos activos hay de cada origen (para los contadores de las pestañas)
  const activeCount = (o: (typeof originTabs)[number]["id"]) =>
    filterByOrigin(allOrders, o).filter((x) => activeStatuses.includes(x.status)).length;
  const groups = groupOrders(filterByOrigin(splitByTab(allOrders, tab), origin), tab);
  const href = (o: string, t: string) => {
    const q = new URLSearchParams();
    if (o !== "todas") q.set("origen", o);
    if (t !== "pendientes") q.set("ver", t);
    return q.size ? `/panel?${q}` : "/panel";
  };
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
        <div className="flex flex-wrap gap-2">
          <Link href="/inicio" className={buttonClass("outline")}>
            Inicio
          </Link>
          <Link href="/panel/horarios" className={buttonClass("outline", "whitespace-nowrap")}>
            Horarios
          </Link>
          <Link href="/panel/cierre" className={buttonClass("outline", "whitespace-nowrap")}>
            Cierre del día
          </Link>
          <form action={signOut}>
            <button type="submit" className={buttonClass("outline", "whitespace-nowrap")}>
              Cerrar sesión
            </button>
          </form>
        </div>
      </header>

      <div className="mt-6 space-y-3">
        <LocalSaleControl status={localSale} />
        <PushToggle publicKey={process.env.VAPID_PUBLIC_KEY?.trim() || null} />
      </div>

      {/* Origen: pedidos de la página o ventas en persona */}
      <nav aria-label="Origen de los pedidos" className="mt-4 flex flex-wrap gap-2">
        {originTabs.map((o) => {
          const n = activeCount(o.id);
          return (
            <Link
              key={o.id}
              href={href(o.id, tab)}
              aria-current={origin === o.id ? "page" : undefined}
              className={`rounded-full px-4 py-2 font-display text-base font-semibold transition-colors ${
                origin === o.id
                  ? "bg-brand-cocoa text-white"
                  : "bg-white text-brand-cocoa ring-2 ring-brand-cocoa/15 hover:bg-brand-blush/30"
              }`}
            >
              {o.label}
              {n > 0 && <span className="ml-2 rounded-full bg-brand-berry px-2 py-0.5 text-sm text-white">{n}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Estado: lo que falta entregar o lo ya cerrado */}
      <nav aria-label="Estado de los pedidos" className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {panelTabs.map((t) => (
            <Link
              key={t.id}
              href={href(origin, t.id)}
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
          <section key={group.id} aria-labelledby={`grupo-${group.id}`}>
            <h2 id={`grupo-${group.id}`} className="font-display text-2xl font-bold text-brand-cocoa">
              {groupTitle(group)}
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
                <OrderCard key={order.id} order={order} overdue={isOverdue(order, today)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
