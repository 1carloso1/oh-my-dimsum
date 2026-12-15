import { describeItemFillings, describeItemSplit } from "@/lib/cocina/queue";
import { isJointMix } from "@/lib/fillings";
import { formatMXN } from "@/lib/utils";
import { activeStatuses, formatDay, formatTime, isLocal, paymentLabel, sourceLabel, type OrderRow } from "@/lib/panel/orders";
import { DeliveryTimer } from "../panel/DeliveryTimer";
import { KitchenActions } from "./KitchenActions";

/**
 * Tarjeta de un pedido para la tablet de cocina: folio y productos en letra grande, el reparto de dumpling y
 * gyoza (con el total por hacer si piden varios), la nota resaltada y un solo botón grande para avanzar.
 * En "Listas" también se ve el pago y el total, que es lo que necesita quien entrega.
 */
export function KitchenCard({ order, showPayment = false }: { order: OrderRow; showPayment?: boolean }) {
  const local = isLocal(order);
  return (
    <li
      data-status={order.status}
      className={`flex flex-col rounded-3xl border-4 bg-white p-5 shadow-plate ${
        order.status === "nueva" ? "border-brand-berry" : "border-brand-blush/60"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-5xl font-bold leading-none text-brand-cocoa">#{order.number}</p>
          <p className="mt-2 text-xl font-semibold text-brand-cocoa">{order.customerName || "Sin nombre"}</p>
        </div>
        <div className="text-right">
          <span
            className={`inline-block rounded-full px-3 py-1 text-base font-bold ${
              order.status === "nueva" ? "bg-brand-berry text-white" : "bg-brand-cream text-brand-cocoa"
            }`}
          >
            {order.status === "nueva" ? "Nueva" : order.status === "preparando" ? "Preparando" : "Lista"}
          </span>
          <p className="mt-1 text-base text-brand-cocoaMuted">
            {sourceLabel(order)} · {formatTime(order.createdAt)}
          </p>
        </div>
      </div>

      {local && activeStatuses.includes(order.status) && <DeliveryTimer createdAt={order.createdAt} />}

      {!local && (order.deliveryDay || order.deliveryPoint) && (
        <p className="mt-3 rounded-xl bg-brand-cream/70 px-3 py-2 text-lg font-semibold text-brand-cocoa">
          Entrega: {order.deliveryDay ? formatDay(order.deliveryDay) : "sin fecha"}
          {order.deliveryPoint && <span className="block font-normal">{order.deliveryPoint}</span>}
        </p>
      )}

      <ul className="mt-4 space-y-3 border-t-2 border-dotted border-brand-cocoa/20 pt-4">
        {order.items.map((item, i) => {
          // Con relleno por tipo («3 dumplings de puerco…») ya dice todo: no se repite el reparto de gyoza/dumpling
          const joint = isJointMix(item.fillings);
          const split = item.split && !joint ? describeItemSplit(item.split, item.quantity) : null;
          const filling = item.fillings ? describeItemFillings(item.fillings, item.quantity) : null;
          return (
            <li key={`${item.itemId}-${i}`} className="text-xl text-brand-cocoa">
              <span className="font-display text-3xl font-bold">{item.quantity}×</span> {item.name}
              {split && (
                <span className="mt-1 block text-lg font-bold text-brand-berryText">
                  {split.each}
                  {split.total && <span className="block text-base font-semibold text-brand-cocoa">En total: {split.total}</span>}
                </span>
              )}
              {filling && filling.each && (
                <span className="mt-1 block text-lg font-bold text-brand-berryText">
                  {joint ? "" : "Relleno: "}
                  {filling.each}
                  {filling.total && <span className="block text-base font-semibold text-brand-cocoa">En total: {filling.total}</span>}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {order.note && (
        <p className="mt-4 rounded-xl bg-brand-warn/25 px-3 py-2 text-lg font-bold text-brand-cocoa ring-2 ring-brand-warn">
          Nota: <span className="break-words">{order.note}</span>
        </p>
      )}

      {showPayment && (
        <p className="mt-4 flex items-baseline justify-between gap-3 border-t-2 border-dotted border-brand-cocoa/20 pt-3 text-lg text-brand-cocoa">
          <span className="font-semibold">{paymentLabel(order)}</span>
          <span className="font-display text-2xl font-bold">{formatMXN(order.total)}</span>
        </p>
      )}

      <div className="mt-auto">
        <KitchenActions orderId={order.id} status={order.status} />
      </div>
    </li>
  );
}
