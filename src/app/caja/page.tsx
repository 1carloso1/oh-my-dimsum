import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAllowedStaff } from "@/lib/auth/staff";
import { dateKey } from "@/lib/caja/sales";
import { site } from "@/lib/data/site";
import { zonaHoraria } from "@/lib/data/schedule";
import { nowInZone } from "@/lib/deliveryDates";
import { MenuProvider } from "@/hooks/useMenu";
import { loadMenu } from "@/lib/menu/server";
import { readLocalSaleStatus, type LocalSaleStaffReader } from "@/lib/orders/localSale";
import { withFillingsFallback, parseOrderRows } from "@/lib/panel/orders";
import { createClient, getStaffUser } from "@/lib/supabase/server";
import { LocalSaleControl } from "../panel/LocalSaleControl";
import { CajaApp } from "./CajaApp";

export const metadata: Metadata = {
  title: `Caja | ${site.name}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function CajaPage() {
  // El proxy ya protege esta ruta; se revisa otra vez aquí por si alguna vez no corriera.
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/caja");

  const supabase = await createClient();
  const today = dateKey(nowInZone(zonaHoraria));
  const [{ data, error }, staffCheck, localSale, menu] = await Promise.all([
    withFillingsFallback((select) =>
      supabase
        .from("orders")
        .select(select)
        // "De hoy": lo que se vendió hoy (local o en línea) y los pedidos en línea que se entregan hoy
        .or(`order_date.eq.${today},delivery_day.eq.${today}`)
        .order("created_at", { ascending: false })
        .limit(300),
    ),
    supabase.rpc("is_staff"),
    readLocalSaleStatus(supabase as unknown as LocalSaleStaffReader),
    loadMenu(),
  ]);
  const sales = parseOrderRows(data);
  const notStaff = staffCheck.data === false;

  return (
    <MenuProvider menu={menu}>
      <CajaApp
        sales={sales}
        notice={
          <>
            {notStaff && (
              <p role="alert" className="mb-4 rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
                Tu correo ({user.email}) no está en la tabla <code>staff</code>: no podrás registrar ventas. Agrégalo en
                Supabase → SQL Editor: <code>insert into public.staff (email) values (&apos;{user.email}&apos;);</code>
              </p>
            )}
            {error && (
              <p role="alert" className="mb-4 rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
                No se pudieron cargar las ventas de hoy: {error.message}
              </p>
            )}
            <div className="mb-4">
              <LocalSaleControl status={localSale} />
            </div>
          </>
        }
      />
    </MenuProvider>
  );
}
