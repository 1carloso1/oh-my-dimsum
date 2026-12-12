"use client";

import { createContext, useContext, type ReactNode } from "react";
import { noTimes, type DeliveryTimes } from "@/lib/deliveryTimes";

const Ctx = createContext<DeliveryTimes>(noTimes);

/** Horarios por punto que el servidor leyó al armar la página (se actualizan cada minuto o al guardarlos en el panel). */
export function DeliveryTimesProvider({ times, children }: { times: DeliveryTimes; children: ReactNode }) {
  return <Ctx.Provider value={times}>{children}</Ctx.Provider>;
}

/** Sin proveedor (caja, pruebas) no hay horarios y se muestra el general ("3 a 5 pm"). */
export function useDeliveryTimes(): DeliveryTimes {
  return useContext(Ctx);
}
