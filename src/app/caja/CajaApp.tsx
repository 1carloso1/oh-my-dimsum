"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { PlateBuilderModal } from "@/components/ui/PlateBuilderModal";
import { OrderProvider, useOrder, type StorageKeys } from "@/hooks/useOrder";
import { formatMXN } from "@/lib/utils";
import type { OrderRow } from "@/lib/panel/orders";
import { CajaMenu } from "./CajaMenu";
import { CheckoutDialog, type CompletedSale } from "./CheckoutDialog";
import { SaleToast } from "./SaleToast";
import { SalesList } from "./SalesList";

// Propias de la caja: así la venta en curso no se mezcla con el pedido de un cliente en el mismo navegador.
const cajaKeys: StorageKeys = { order: "ohmydimsum:caja:venta:v1", last: "ohmydimsum:caja:ultima:v1" };

type View = "vender" | "ventas";

export function CajaApp({ sales }: { sales: OrderRow[] }) {
  return (
    <OrderProvider storageKeys={cajaKeys}>
      <CajaScreen sales={sales} />
      <PlateBuilderModal />
    </OrderProvider>
  );
}

function CajaScreen({ sales }: { sales: OrderRow[] }) {
  const router = useRouter();
  const { totalItems, totalPrice } = useOrder();
  const [view, setView] = useState<View>("vender");
  const [checkout, setCheckout] = useState(false);
  const [done, setDone] = useState<CompletedSale | null>(null);
  const closeCheckout = useCallback(() => setCheckout(false), []);
  const closeToast = useCallback(() => setDone(null), []);

  const tabs: { id: View; label: string }[] = [
    { id: "vender", label: "Vender" },
    { id: "ventas", label: `Ventas de hoy (${sales.filter((s) => s.status !== "cancelada").length})` },
  ];

  return (
    <>
      <nav aria-label="Caja" className="mt-5 flex gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setView(t.id);
              if (t.id === "ventas") router.refresh();
            }}
            aria-pressed={view === t.id}
            className={`rounded-full px-4 py-2 font-display text-base font-semibold transition-colors ${
              view === t.id ? "bg-brand-berry text-white" : "bg-brand-cream text-brand-cocoa hover:bg-brand-blush/50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="mt-5 pb-28">{view === "vender" ? <CajaMenu /> : <SalesList sales={sales} />}</div>

      {view === "vender" && totalItems > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-dashed border-brand-blush bg-brand-bg/95 px-5 pb-4 pt-3 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
            <p className="font-display text-lg font-semibold text-brand-cocoa">
              {totalItems} {totalItems === 1 ? "producto" : "productos"}
              <span className="ml-2 text-2xl font-bold">{formatMXN(totalPrice)}</span>
            </p>
            <button
              type="button"
              onClick={() => setCheckout(true)}
              className="rounded-full bg-brand-berry px-8 py-3 font-display text-xl font-bold text-white shadow-plate hover:bg-brand-berryHover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
            >
              Cobrar
            </button>
          </div>
        </div>
      )}

      <CheckoutDialog
        open={checkout}
        onClose={closeCheckout}
        onDone={(sale) => {
          setCheckout(false);
          setDone(sale);
          router.refresh();
        }}
      />
      {done && <SaleToast sale={done} onClose={closeToast} />}
    </>
  );
}
