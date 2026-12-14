import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { isAllowedStaff } from "@/lib/auth/staff";
import { dateKey } from "@/lib/caja/sales";
import { site } from "@/lib/data/site";
import { zonaHoraria } from "@/lib/data/schedule";
import { nowInZone } from "@/lib/deliveryDates";
import { MenuProvider } from "@/hooks/useMenu";
import { loadMenu } from "@/lib/menu/server";
import { readLocalSaleStatus, type LocalSaleStaffReader } from "@/lib/orders/localSale";
import { ordersSelect, parseOrderRows } from "@/lib/panel/orders";
import { createClient, getStaffUser } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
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
    supabase
      .from("orders")
      .select(ordersSelect)
      // "De hoy": lo que se vendió hoy (local o en línea) y los pedidos en línea que se entregan hoy
      .or(`order_date.eq.${today},delivery_day.eq.${today}`)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.rpc("is_staff"),
    readLocalSaleStatus(supabase as unknown as LocalSaleStaffReader),
    loadMenu(),
  ]);
  const sales = parseOrderRows(data);
    const notStaff = staffCheck.data === false;

  return (
    <main className="mx-auto min-h-dvh max-w-2xl bg-brand-bg px-5 py-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-brand-cocoa">Caja</h1>
          <p className="mt-1 text-sm text-brand-cocoaMuted">{user.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/inicio" className={buttonClass("outline")}>
            Inicio
          </Link>
          <form action={signOut}>
            <button type="submit" className={buttonClass("outline")}>
              Salir
            </button>
          </form>
        </div>
      </header>

      {notStaff && (
        <p role="alert" className="mt-6 rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
          Tu correo ({user.email}) no está en la tabla <code>staff</code>: no podrás registrar ventas. Agrégalo en
          Supabase → SQL Editor: <code>insert into public.staff (email) values (&apos;{user.email}&apos;);</code>
        </p>
      )}
      {error && (
        <p role="alert" className="mt-6 rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
          No se pudieron cargar las ventas de hoy: {error.message}
        </p>
      )}

      <div className="mt-4">
        <LocalSaleControl status={localSale} />
      </div>

      <MenuProvider menu={menu}>
        <CajaApp sales={sales} />
      </MenuProvider>
    </main>
  );
}
