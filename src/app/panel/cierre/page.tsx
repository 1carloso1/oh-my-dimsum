import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { isAllowedStaff } from "@/lib/auth/staff";
import { dateKey } from "@/lib/caja/sales";
import { neighborDays, parseDay, summarizeClosing } from "@/lib/cierre/summary";
import { site } from "@/lib/data/site";
import { zonaHoraria } from "@/lib/data/schedule";
import { nowInZone } from "@/lib/deliveryDates";
import { formatDay, withFillingsFallback, parseOrderRows, statusLabels } from "@/lib/panel/orders";
import { createClient, getStaffUser } from "@/lib/supabase/server";
import { formatMXN } from "@/lib/utils";

export const metadata: Metadata = {
  title: `Cierre del día | ${site.name}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const MAX_ORDERS = 500;

const card = "rounded-2xl border-2 border-brand-blush/60 bg-white/70 p-4";
const rowCls = "flex items-baseline justify-between gap-3 py-1.5 text-base text-brand-cocoa";

export default async function CierrePage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  // El proxy ya protege esta ruta; se revisa otra vez aquí por si alguna vez no corriera.
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/panel/cierre");

  const today = dateKey(nowInZone(zonaHoraria));
  const day = parseDay((await searchParams).dia, today);
  const { prev, next } = neighborDays(day, today);

  // Con la sesión de la persona (las reglas de la base deciden qué ve). La consulta trae todo lo que toca el día
  // (vendido o entregado ese día) y summarizeClosing se queda con lo que cuenta para el cierre.
  const supabase = await createClient();
  const [{ data, error }, staffCheck] = await Promise.all([
    withFillingsFallback((select) =>
      supabase
        .from("orders")
        .select(select)
        .or(`order_date.eq.${day},delivery_day.eq.${day}`)
        .order("created_at", { ascending: true })
        .limit(MAX_ORDERS),
    ),
    supabase.rpc("is_staff"),
  ]);
  const closing = summarizeClosing(parseOrderRows(data), day);
  const notInStaffTable = !error && staffCheck.data === false;
  const empty = closing.count === 0 && closing.cancelled.count === 0;
  const href = (d: string) => (d === today ? "/panel/cierre" : `/panel/cierre?dia=${d}`);

  return (
    <main className="mx-auto max-w-2xl px-5 py-6">
      <header>
        <h1 className="font-display text-3xl font-bold text-brand-cocoa">Cierre del día</h1>
      </header>

      {/* Día: anterior / actual / siguiente (no se pasa de hoy) */}
      <nav aria-label="Día del cierre" className="mt-6 flex items-center justify-between gap-3">
        <Link href={href(prev)} aria-label="Día anterior" className={buttonClass("outline", "min-w-14 px-4 py-2 text-xl")}>
          ←
        </Link>
        <p className="text-center font-display text-lg font-bold leading-tight text-brand-cocoa" aria-live="polite">
          {formatDay(day)}
          {day === today && <span className="block text-sm font-semibold text-brand-berryText">Hoy</span>}
        </p>
        {next ? (
          <Link href={href(next)} aria-label="Día siguiente" className={buttonClass("outline", "min-w-14 px-4 py-2 text-xl")}>
            →
          </Link>
        ) : (
          <span aria-hidden="true" className="w-14" />
        )}
      </nav>
      {day !== today && (
        <p className="mt-2 text-center">
          <Link href="/panel/cierre" className="text-base font-semibold text-brand-berryText underline underline-offset-4">
            Ir a hoy
          </Link>
        </p>
      )}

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

      {!error && !notInStaffTable && empty && (
        <p className="mt-12 text-center text-lg text-brand-cocoaMuted">No hay ventas ni pedidos en este día.</p>
      )}

      {!error && !notInStaffTable && !empty && (
        <div className="mt-6 space-y-5">
          <section aria-labelledby="c-total" className="rounded-2xl bg-brand-cocoa p-5 text-white">
            <h2 id="c-total" className="text-base font-semibold opacity-90">
              Vendido
            </h2>
            <p className="font-display text-5xl font-bold">{formatMXN(closing.total)}</p>
            <p className="mt-1 text-base opacity-90">
              {closing.count} {closing.count === 1 ? "pedido" : "pedidos"} · {closing.totalPieces} piezas
            </p>
          </section>

          {closing.open.length > 0 && (
            <section role="alert" aria-labelledby="c-open" className="rounded-2xl bg-brand-warn/25 p-4 ring-2 ring-brand-warn">
              <h2 id="c-open" className="font-display text-lg font-bold text-brand-cocoa">
                Faltan {closing.open.length} {closing.open.length === 1 ? "pedido" : "pedidos"} por entregar
              </h2>
              <p className="mt-1 text-base text-brand-cocoa">
                Están incluidos en los totales. Márcalos como entregados o cancélalos en{" "}
                <Link href="/panel" className="font-semibold underline underline-offset-4">
                  Pedidos
                </Link>
                .
              </p>
              <ul className="mt-2 space-y-0.5 text-base text-brand-cocoa">
                {closing.open.map((o) => (
                  <li key={o.id}>
                    <span className="font-semibold">#{o.number}</span> {o.customerName || "Sin nombre"} ·{" "}
                    {statusLabels[o.status]} · {formatMXN(o.total)}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="c-cobro" className={card}>
            <h2 id="c-cobro" className="font-display text-xl font-bold text-brand-cocoa">
              Cobro
            </h2>
            <dl className="mt-1 divide-y divide-dotted divide-brand-cocoa/20">
              <div className={rowCls}>
                <dt>Efectivo</dt>
                <dd className="font-display text-xl font-bold">{formatMXN(closing.cash)}</dd>
              </div>
              <div className={rowCls}>
                <dt>Transferencias confirmadas</dt>
                <dd className="font-display text-xl font-bold">{formatMXN(closing.transferConfirmed)}</dd>
              </div>
              <div className={rowCls}>
                <dt>
                  Transferencias por confirmar
                  {closing.transferPending > 0 && (
                    <span className="block text-sm text-brand-berryText">Revísalas en tu banco</span>
                  )}
                </dt>
                <dd className="font-display text-xl font-bold">{formatMXN(closing.transferPending)}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="c-origen" className={card}>
            <h2 id="c-origen" className="font-display text-xl font-bold text-brand-cocoa">
              Por origen
            </h2>
            <dl className="mt-1 divide-y divide-dotted divide-brand-cocoa/20">
              <div className={rowCls}>
                <dt>Venta local ({closing.byOrigin.local.count})</dt>
                <dd className="font-display text-xl font-bold">{formatMXN(closing.byOrigin.local.total)}</dd>
              </div>
              <div className={rowCls}>
                <dt>
                  En línea ({closing.byOrigin.online.count})
                  {closing.byOrigin.whatsapp.count > 0 && (
                    <span className="block text-sm text-brand-cocoaMuted">
                      incluye {closing.byOrigin.whatsapp.count} de WhatsApp · {formatMXN(closing.byOrigin.whatsapp.total)}
                    </span>
                  )}
                </dt>
                <dd className="font-display text-xl font-bold">{formatMXN(closing.byOrigin.online.total)}</dd>
              </div>

            </dl>
            <p className="mt-2 text-sm text-brand-cocoaMuted">
              Las ventas locales cuentan el día en que se hicieron; los pedidos en línea y de WhatsApp, el día en que se entregan.
            </p>
          </section>

          <section aria-labelledby="c-piezas" className={card}>
            <h2 id="c-piezas" className="font-display text-xl font-bold text-brand-cocoa">
              Piezas vendidas
            </h2>
            <ul className="mt-1 divide-y divide-dotted divide-brand-cocoa/20">
              {closing.production.pieces.map((p) => (
                <li key={p.id} className={rowCls}>
                  <span>
                    {p.label}
                    {p.byFilling.length > 0 && (
                      <span className="block text-sm text-brand-cocoaMuted">
                        {p.byFilling.map((f) => `${f.count} de ${f.name.toLowerCase()}`).join(" · ")}
                      </span>
                    )}
                  </span>
                  <span className="font-display text-xl font-bold">{p.count}</span>
                </li>
              ))}
              {closing.production.fillings.map((f) => (
                <li key={`relleno-${f.name}`} className={rowCls}>
                  <span>Relleno de {f.name.toLowerCase()}</span>
                  <span className="font-display text-xl font-bold">{f.count}</span>
                </li>
              ))}
              {closing.production.others.map((o) => (
                <li key={o.name} className={rowCls}>
                  <span>{o.name}</span>
                  <span className="font-display text-xl font-bold">{o.count}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="c-top" className={card}>
            <h2 id="c-top" className="font-display text-xl font-bold text-brand-cocoa">
              Más vendidos
            </h2>
            <ol className="mt-1 divide-y divide-dotted divide-brand-cocoa/20">
              {closing.top.map((t, i) => (
                <li key={t.itemId} className={rowCls}>
                  <span>
                    <span className="mr-2 font-display font-bold text-brand-berryText">{i + 1}.</span>
                    {t.name}
                  </span>
                  <span className="text-right">
                    <span className="font-display text-xl font-bold">{t.quantity}</span>
                    <span className="block text-sm text-brand-cocoaMuted">{formatMXN(t.revenue)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="c-cancel" className={card}>
            <h2 id="c-cancel" className="font-display text-xl font-bold text-brand-cocoa">
              Cancelados
            </h2>
            <p className="mt-1 text-base text-brand-cocoa">
              {closing.cancelled.count === 0
                ? "Ninguno."
                : `${closing.cancelled.count} ${closing.cancelled.count === 1 ? "pedido" : "pedidos"} · ${formatMXN(closing.cancelled.total)} (no cuentan en los totales)`}
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
