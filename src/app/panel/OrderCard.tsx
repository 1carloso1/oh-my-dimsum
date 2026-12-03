import { describeSplit } from "@/lib/orderLines";
import { formatMXN } from "@/lib/utils";
import { formatTime, paymentLabel, statusLabels, type OrderRow } from "@/lib/panel/orders";

const statusStyle: Record<OrderRow["status"], string> = {
  nueva: "bg-brand-berry text-white",
  preparando: "bg-brand-blush text-brand-cocoa",
  lista: "bg-brand-cream text-brand-cocoa ring-2 ring-brand-rose",
  entregada: "bg-brand-cocoa/10 text-brand-cocoaMuted",
  cancelada: "bg-brand-cocoa/10 text-brand-cocoaMuted line-through",
};

/** Un pedido: folio, cliente, entrega, pago, productos con su reparto y total. Solo lectura. */
export function OrderCard({ order }: { order: OrderRow }) {
  const cancelled = order.status === "cancelada";
  return (
    <li className={`rounded-2xl border-2 border-brand-blush/60 bg-white/70 p-4 ${cancelled ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-bold leading-none text-brand-cocoa">#{order.number}</p>
          <p className="mt-1 text-base font-semibold text-brand-cocoa">{order.customerName || "Sin nombre"}</p>
        </div>
        <div className="text-right">
          <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${statusStyle[order.status]}`}>
            {statusLabels[order.status]}
          </span>
          <p className="mt-1 text-sm text-brand-cocoaMuted">
            {order.source === "web" ? "Web" : "Caja"} · {formatTime(order.createdAt)}
          </p>
        </div>
      </div>

      <ul className="mt-3 space-y-1 border-t-2 border-dotted border-brand-cocoa/15 pt-3">
        {order.items.map((item, i) => (
          <li key={`${item.itemId}-${i}`} className="text-base text-brand-cocoa">
            <span className="font-semibold">{item.quantity} ×</span> {item.name}
            {item.split && (
              <span className="block text-sm font-semibold text-brand-berryText">{describeSplit(item.split)}</span>
            )}
          </li>
        ))}
      </ul>

      <dl className="mt-3 space-y-1 border-t-2 border-dotted border-brand-cocoa/15 pt-3 text-base text-brand-cocoa">
        {order.deliveryPoint && (
          <div className="flex gap-2">
            <dt className="shrink-0 font-semibold">Lugar:</dt>
            <dd>
              {order.deliveryPoint}
              {order.deliveryIsOther && (
                <span className="font-semibold text-brand-berryText"> · costo extra por confirmar</span>
              )}
            </dd>
          </div>
        )}
        <div className="flex gap-2">
          <dt className="shrink-0 font-semibold">Pago:</dt>
          <dd>{paymentLabel(order)}</dd>
        </div>
        {order.note && (
          <div className="flex gap-2">
            <dt className="shrink-0 font-semibold">Nota:</dt>
            <dd className="break-words">{order.note}</dd>
          </div>
        )}
      </dl>

      <p className="mt-3 flex items-baseline justify-between border-t-2 border-dotted border-brand-cocoa/15 pt-3">
        <span className="font-display text-lg font-semibold text-brand-cocoa">Total</span>
        <span className="font-display text-2xl font-bold text-brand-cocoa">{formatMXN(order.total)}</span>
      </p>
    </li>
  );
}
