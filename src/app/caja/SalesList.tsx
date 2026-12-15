"use client";

import { useState } from "react";
import { describeSplit } from "@/lib/orderLines";
import { describeNamedFillings } from "@/lib/fillings";
import { sortActiveSales, summarizeSales } from "@/lib/caja/sales";
import {
  activeStatuses,
  filterByOrigin,
  formatDay,
  formatTime,
  isLocal,
  originTabs,
  paymentLabel,
  sourceLabel,
  statusLabels,
  type Origin,
  type OrderRow,
} from "@/lib/panel/orders";
import { formatMXN } from "@/lib/utils";
import { DeliveryTimer } from "../panel/DeliveryTimer";
import { OrderActions } from "../panel/OrderActions";

/**
 * Ventas de hoy, de la caja y de la página, con pestañas por origen. Las que siguen por entregar van arriba (las
 * locales primero, con su barra de tiempo) y el resumen del día corresponde a la pestaña elegida.
 */
export function SalesList({ sales }: { sales: OrderRow[] }) {
  const [origin, setOrigin] = useState<Origin>("todas");
  const shown = filterByOrigin(sales, origin);
  const summary = summarizeSales(shown);
  const active = sortActiveSales(shown.filter((o) => activeStatuses.includes(o.status)));
  const closed = shown.filter((o) => !activeStatuses.includes(o.status));
  const countOf = (o: Origin) => filterByOrigin(sales, o).filter((x) => activeStatuses.includes(x.status)).length;

  return (
    <div>
      <nav aria-label="Origen de las ventas" className="flex flex-wrap gap-2">
        {originTabs.map((t) => {
          const n = countOf(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setOrigin(t.id)}
              aria-pressed={origin === t.id}
              className={`rounded-full px-4 py-2 font-display text-base font-semibold transition-colors ${
                origin === t.id
                  ? "bg-brand-cocoa text-white"
                  : "bg-white text-brand-cocoa ring-2 ring-brand-cocoa/15 hover:bg-brand-blush/30"
              }`}
            >
              {t.label}
              {n > 0 && <span className="ml-2 rounded-full bg-brand-berry px-2 py-0.5 text-sm text-white">{n}</span>}
            </button>
          );
        })}
      </nav>

      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-brand-cream/70 p-4 text-brand-cocoa">
        <Stat label="Ventas" value={String(summary.count)} />
        <Stat label="Total" value={formatMXN(summary.total)} />
        <Stat label="Efectivo" value={formatMXN(summary.cash)} />
        <Stat label="Transferencia" value={formatMXN(summary.transferConfirmed)} />
        {summary.transferPending > 0 && (
          <div className="col-span-2 text-base font-semibold text-brand-berryText">
            Por confirmar en el banco: {formatMXN(summary.transferPending)}
          </div>
        )}
      </dl>

      {shown.length === 0 ? (
        <p className="mt-8 text-center text-lg text-brand-cocoaMuted">
          {origin === "todas" ? "Todavía no hay ventas hoy." : "No hay ventas de este tipo hoy."}
        </p>
      ) : (
        <>
          <Section title="Por entregar" orders={active} empty="No hay ventas por entregar." />
          {closed.length > 0 && <Section title="Entregadas y canceladas" orders={closed} />}
        </>
      )}
    </div>
  );
}

function Section({ title, orders, empty }: { title: string; orders: OrderRow[]; empty?: string }) {
  return (
    <section className="mt-6">
      <h2 className="font-display text-xl font-bold text-brand-cocoa">{title}</h2>
      {orders.length === 0 ? (
        <p className="mt-2 text-base text-brand-cocoaMuted">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {orders.map((o) => (
            <SaleCard key={o.id} order={o} />
          ))}
        </ul>
      )}
    </section>
  );
}

function SaleCard({ order: o }: { order: OrderRow }) {
  const cancelled = o.status === "cancelada";
  return (
    <li className={`rounded-2xl border-2 border-brand-blush/60 bg-white/70 p-4 ${cancelled ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-bold leading-none text-brand-cocoa">#{o.number}</p>
          <p className="mt-1 text-sm text-brand-cocoaMuted">
            {sourceLabel(o)} · {formatTime(o.createdAt)}
            {o.customerName && ` · ${o.customerName}`}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-xl font-bold text-brand-cocoa">{formatMXN(o.total)}</p>
          <p className="text-sm font-semibold text-brand-cocoaMuted">{statusLabels[o.status]}</p>
        </div>
      </div>
      {isLocal(o) && activeStatuses.includes(o.status) && <DeliveryTimer createdAt={o.createdAt} />}
      {!isLocal(o) && (
        <p className="mt-2 text-sm font-semibold text-brand-cocoa">
          Entrega: {formatDay(o.deliveryDay)}
          {o.deliveryPoint && ` · ${o.deliveryPoint}`}
          {o.deliveryIsOther && <span className="text-brand-berryText"> · costo extra por confirmar</span>}
        </p>
      )}
      <p className="mt-2 text-sm text-brand-cocoa">
        {o.items
          .map((i) => {
            const detail = [i.split ? describeSplit(i.split) : "", i.fillings ? describeNamedFillings(i.fillings) : ""].filter(Boolean).join(" · ");
            return `${i.quantity} × ${i.name}${detail ? ` (${detail})` : ""}`;
          })
          .join(" · ")}
      </p>
      <p className="mt-1 text-sm font-semibold text-brand-cocoa">
        {paymentLabel(o)}
        {o.note && <span className="font-normal"> · Nota: {o.note}</span>}
      </p>
      <OrderActions order={o} />
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-brand-cocoaMuted">{label}</dt>
      <dd className="font-display text-2xl font-bold">{value}</dd>
    </div>
  );
}
