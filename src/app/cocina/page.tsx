import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { isAllowedStaff } from "@/lib/auth/staff";
import { dateKey } from "@/lib/caja/sales";
import { kitchenGroupTitle, kitchenStatuses, kitchenViews, ordersInView, parseKitchenView } from "@/lib/cocina/queue";
import { site } from "@/lib/data/site";
import { zonaHoraria } from "@/lib/data/schedule";
import { nowInZone } from "@/lib/deliveryDates";
import {
  filterByOrigin,
  groupOrders,
  ordersSelect,
  originTabs,
  parseOrderRows,
  parseOrigin,
} from "@/lib/panel/orders";
import { createClient, getStaffUser } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { KitchenCard } from "./KitchenCard";
import { KitchenTools } from "./KitchenTools";
import { LiveRefresh } from "./LiveRefresh";

export const metadata: Metadata = {
  title: `Cocina | ${site.name}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Pedidos activos que se cargan (más que suficiente para un negocio pequeño). */
const MAX_ORDERS = 200;

export default async function CocinaPage({
  searchParams,
}: {
  searchParams: Promise<{ ver?: string; origen?: string }>;
}) {
  // El proxy ya protege esta ruta; se revisa otra vez aquí por si alguna vez no corriera.
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/cocina");

  const params = await searchParams;
  const view = parseKitchenView(params.ver);
  const origin = parseOrigin(params.origen);
  const today = dateKey(nowInZone(zonaHoraria));

  // Con la sesión de la persona: las reglas de la base deciden qué ve. Solo pedidos activos.
  const supabase = await createClient();
  const [{ data, error }, staffCheck] = await Promise.all([
    supabase
      .from("orders")
      .select(ordersSelect)
      .in("status", kitchenStatuses)
      .order("created_at", { ascending: true })
      .limit(MAX_ORDERS),
    supabase.rpc("is_staff"),
  ]);
  const active = parseOrderRows(data);
  const visible = filterByOrigin(ordersInView(active, view), origin);
  // Locales primero (la más antigua arriba) y luego los pedidos en línea por día de entrega
  const groups = groupOrders(visible, "pendientes");
  const notInStaffTable = !error && staffCheck.data === false;

  const href = (v: string, o: string) => {
    const q = new URLSearchParams();
    if (v !== "preparar") q.set("ver", v);
    if (o !== "todas") q.set("origen", o);
    return q.size ? `/cocina?${q}` : "/cocina";
  };
  const countIn = (v: (typeof kitchenViews)[number]["id"]) => filterByOrigin(ordersInView(active, v), origin).length;
  const countOrigin = (o: (typeof originTabs)[number]["id"]) => filterByOrigin(ordersInView(active, view), o).length;

  return (
    <main className="mx-auto min-h-dvh max-w-6xl bg-brand-bg px-5 py-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold text-brand-cocoa">Cocina</h1>
          <p className="mt-1 text-base text-brand-cocoaMuted">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/caja" className={buttonClass("outline")}>
            Caja
          </Link>
          <Link href="/panel" className={buttonClass("outline")}>
            Pedidos
          </Link>
          <form action={signOut}>
            <button type="submit" className={buttonClass("outline")}>
              Salir
            </button>
          </form>
        </div>
      </header>

      {/* Vista: lo que falta preparar o lo que ya está listo para entregar */}
      <nav aria-label="Vista de la cocina" className="mt-6 flex flex-wrap gap-3">
        {kitchenViews.map((v) => {
          const n = countIn(v.id);
          return (
            <Link
              key={v.id}
              href={href(v.id, origin)}
              aria-current={view === v.id ? "page" : undefined}
              className={`rounded-full px-6 py-3 font-display text-xl font-bold transition-colors ${
                view === v.id
                  ? "bg-brand-berry text-white"
                  : "bg-brand-cream text-brand-cocoa hover:bg-brand-blush/50"
              }`}
            >
              {v.label}
              <span
                className={`ml-2 rounded-full px-2.5 py-0.5 text-base ${view === v.id ? "bg-white text-brand-berryText" : "bg-brand-berry text-white"}`}
              >
                {n}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Origen y herramientas */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Origen de los pedidos" className="flex flex-wrap gap-2">
          {originTabs.map((o) => (
            <Link
              key={o.id}
              href={href(view, o.id)}
              aria-current={origin === o.id ? "page" : undefined}
              className={`rounded-full px-4 py-2 font-display text-base font-semibold transition-colors ${
                origin === o.id
                  ? "bg-brand-cocoa text-white"
                  : "bg-white text-brand-cocoa ring-2 ring-brand-cocoa/15 hover:bg-brand-blush/30"
              }`}
            >
              {o.label}
              <span className="ml-2 text-sm opacity-80">{countOrigin(o.id)}</span>
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <KitchenTools orderIds={active.map((o) => o.id)} />
          <LiveRefresh />
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-2xl bg-brand-blush/40 p-4 text-lg text-brand-cocoa">
          No se pudieron cargar los pedidos: {error.message}. Revisa que hayas corrido el SQL de la carpeta{" "}
          <code>supabase/migrations</code>.
        </p>
      )}

      {notInStaffTable && (
        <p role="alert" className="mt-6 rounded-2xl bg-brand-blush/40 p-4 text-lg text-brand-cocoa">
          Tu correo ({user.email}) no está en la tabla <code>staff</code>, por eso no ves pedidos. Agrégalo en Supabase
          → SQL Editor: <code>insert into public.staff (email) values (&apos;{user.email}&apos;);</code>
        </p>
      )}

      {!error && !notInStaffTable && groups.length === 0 && (
        <p className="mt-16 text-center font-display text-3xl font-semibold text-brand-cocoaMuted">
          {view === "preparar" ? "No hay nada por preparar. ¡Buen trabajo!" : "No hay pedidos listos esperando entrega."}
        </p>
      )}

      <div className="mt-8 space-y-12">
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={`grupo-${group.id}`}>
            <h2 id={`grupo-${group.id}`} className="font-display text-3xl font-bold text-brand-cocoa">
              {kitchenGroupTitle(group, today)}
              <span className="ml-3 text-xl font-semibold text-brand-cocoaMuted">
                {group.orders.length} {group.orders.length === 1 ? "pedido" : "pedidos"}
              </span>
            </h2>

            {(group.production.pieces.length > 0 || group.production.others.length > 0) && (
              <div className="mt-3 rounded-2xl bg-brand-cream/70 p-4">
                <p className="font-display text-xl font-semibold text-brand-cocoa">Total por preparar</p>
                <ul className="mt-1 flex flex-wrap gap-x-8 gap-y-1 text-xl text-brand-cocoa">
                  {group.production.pieces.map((p) => (
                    <li key={p.id}>
                      <span className="font-display text-3xl font-bold">{p.count}</span> {p.label}
                    </li>
                  ))}
                  {group.production.others.map((o) => (
                    <li key={o.name}>
                      <span className="font-display text-3xl font-bold">{o.count}</span> × {o.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <ul className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {group.orders.map((order) => (
                <KitchenCard key={order.id} order={order} showPayment={view === "listas"} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
