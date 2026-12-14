import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAllowedStaff } from "@/lib/auth/staff";
import { site } from "@/lib/data/site";
import { zonaHoraria } from "@/lib/data/schedule";
import { keyOfDate, nowInZone } from "@/lib/deliveryDates";
import { readMenuRows, type MenuReader } from "@/lib/menu/read";
import { createClient, getStaffUser } from "@/lib/supabase/server";
import { MenuEditor } from "./MenuEditor";

export const metadata: Metadata = {
  title: `Menú | ${site.name}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  // El proxy ya protege esta ruta; se revisa otra vez aquí por si alguna vez no corriera.
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/panel/menu");

  const today = keyOfDate(nowInZone(zonaHoraria));
  // Se lee con la sesión de la persona: las reglas de la base solo le muestran el menú al personal.
  const supabase = await createClient();
  const result = await readMenuRows(supabase as unknown as MenuReader);

  return (
    <main className="mx-auto max-w-2xl px-5 py-6">
      <header>
        <h1 className="font-display text-3xl font-bold text-brand-cocoa">Menú</h1>
        <p className="mt-1 text-base text-brand-cocoaMuted">
          Lo que cambies aquí se ve en la página y en la caja. La página lo muestra en menos de un minuto.
        </p>
      </header>

      {!result.ok ? (
        <p role="alert" className="mt-6 rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
          {result.missing ? (
            <>
              Para editar el <strong>menú</strong> corre en Supabase → SQL Editor el archivo{" "}
              <code>supabase/migrations/20261213120000_menu.sql</code>.
            </>
          ) : (
            <>No se pudo cargar el menú: {result.message}</>
          )}
        </p>
      ) : (
        <>
          {result.rows.items.length === 0 && (
            <p role="alert" className="mt-6 rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
              Las tablas del menú están vacías, así que la página sigue mostrando el menú de respaldo del código. Agrega
              productos aquí o vuelve a correr el SQL del menú.
            </p>
          )}
          <p className="mt-4 rounded-2xl bg-brand-cream p-3 text-base text-brand-cocoa">
            <strong>Agotado hoy</strong> se reactiva solo a la medianoche. <strong>Agotado (hasta avisar)</strong> y{" "}
            <strong>Oculto</strong> se quedan así hasta que los regreses a <em>Disponible</em>. Un producto hereda el estado de su
            categoría y de su pestaña.
          </p>
          <MenuEditor rows={result.rows} today={today} />
        </>
      )}
    </main>
  );
}
