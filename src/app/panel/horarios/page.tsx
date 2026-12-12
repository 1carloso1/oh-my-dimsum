import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { isAllowedStaff } from "@/lib/auth/staff";
import { site } from "@/lib/data/site";
import { deliveryPoints, zonaHoraria } from "@/lib/data/schedule";
import { keyOfDate, nowInZone } from "@/lib/deliveryDates";
import { readDeliveryTimes, type DeliveryTimesReader } from "@/lib/deliveryTimes";
import { adjustableDays } from "@/lib/deliveryTimesAdmin";
import { createClient, getStaffUser } from "@/lib/supabase/server";
import { HorariosEditor } from "./HorariosEditor";

export const metadata: Metadata = {
  title: `Horarios de entrega | ${site.name}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function HorariosPage() {
  // El proxy ya protege esta ruta; se revisa otra vez aquí por si alguna vez no corriera.
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/panel/horarios");

  const today = keyOfDate(nowInZone(zonaHoraria));
  const supabase = await createClient();
  const { times, error } = await readDeliveryTimes(supabase as unknown as DeliveryTimesReader, today);
  const items = deliveryPoints.map((point) => ({ point, days: adjustableDays(point, today) }));

  return (
    <main className="mx-auto min-h-dvh max-w-2xl bg-brand-bg px-5 py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-brand-cocoa">Horarios de entrega</h1>
          <p className="mt-1 text-base text-brand-cocoaMuted">
            La hora a la que llegas a cada punto. El cliente la ve al pedir y en el mensaje de WhatsApp; también sirve para los avisos.
          </p>
        </div>
        <Link href="/panel" className={buttonClass("outline", "whitespace-nowrap")}>
          Pedidos
        </Link>
      </header>

      {error ? (
        <p role="alert" className="mt-6 rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
          Para usar los <strong>horarios</strong> corre en Supabase → SQL Editor el archivo{" "}
          <code>supabase/migrations/20261212180000_horarios_entrega.sql</code>.
        </p>
      ) : (
        <>
          <p className="mt-4 rounded-2xl bg-brand-cream p-3 text-base text-brand-cocoa">
            Pon la <strong>hora de siempre</strong> de cada punto antes de que empiecen los días de entrega. Si un día cambia,
            ábrelo en <em>Cambiar la hora de un día</em>; los demás días siguen igual.
          </p>
          <HorariosEditor items={items} times={times} />
        </>
      )}
    </main>
  );
}
