import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { isAllowedStaff } from "@/lib/auth/staff";
import { kitchenStatuses } from "@/lib/cocina/queue";
import { site } from "@/lib/data/site";
import { countActive } from "@/lib/inicio/counts";
import { createClient, getStaffUser } from "@/lib/supabase/server";
import { signOut } from "../login/actions";

export const metadata: Metadata = {
  title: `Inicio | ${site.name}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const tile =
  "block rounded-blob border-[3px] border-white bg-brand-cream/60 p-6 shadow-plate transition-[transform,background-color] hover:bg-brand-cream active:translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";

/** A dónde va cada aparato: caja para cobrar, cocina para preparar y entregar, pedidos para administrar. */
export default async function InicioPage() {
  // El proxy ya protege esta ruta; se revisa otra vez aquí por si alguna vez no corriera.
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/inicio");

  // Solo para los contadores; si la consulta falla o el correo no está en `staff`, los botones salen sin número.
  const supabase = await createClient();
  const { data, error } = await supabase.from("orders").select("status").in("status", kitchenStatuses).limit(500);
  const counts = error ? null : countActive(data);
  const noun = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center bg-brand-bg px-5 py-10">
      <div className="flex flex-col items-center text-center">
        <Image src="/brand/logo-oh-my-dimsum.webp" alt="" width={80} height={80} priority className="h-20 w-20 rounded-full" />
        <h1 className="mt-3 font-display text-3xl font-bold text-brand-cocoa">{site.name}</h1>
        <p className="mt-1 text-base text-brand-cocoaMuted">
          Sesión de <span className="font-semibold text-brand-cocoa">{user.email}</span>
        </p>
      </div>

      <nav aria-label="Pantallas del personal" className="mt-8 space-y-4">
        <Link href="/caja" className={tile}>
          <span className="block font-display text-3xl font-bold text-brand-cocoa">Caja</span>
          <span className="mt-1 block text-lg text-brand-cocoaMuted">Vender, cobrar y ver las ventas de hoy</span>
        </Link>

        <Link href="/cocina" className={tile}>
          <span className="block font-display text-3xl font-bold text-brand-cocoa">Cocina</span>
          <span className="mt-1 block text-lg text-brand-cocoaMuted">Pedidos en vivo para preparar y entregar</span>
          {counts && (
            <span className="mt-3 flex flex-wrap gap-2 text-base font-semibold">
              <span className="rounded-full bg-brand-berry px-3 py-1 text-white">
                {noun(counts.toPrepare, "por preparar", "por preparar")}
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-brand-cocoa ring-2 ring-brand-cocoa/15">
                {noun(counts.ready, "lista", "listas")}
              </span>
            </span>
          )}
        </Link>

        <Link href="/panel" className={tile}>
          <span className="block font-display text-3xl font-bold text-brand-cocoa">Pedidos</span>
          <span className="mt-1 block text-lg text-brand-cocoaMuted">
            Historial, correcciones, transferencias y cierre del día
          </span>
          {counts && counts.toPrepare + counts.ready > 0 && (
            <span className="mt-3 inline-block rounded-full bg-white px-3 py-1 text-base font-semibold text-brand-cocoa ring-2 ring-brand-cocoa/15">
              {noun(counts.toPrepare + counts.ready, "pedido por entregar", "pedidos por entregar")}
            </span>
          )}
        </Link>
      </nav>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/panel/cierre" className={buttonClass("outline")}>
          Cierre del día
        </Link>
        <form action={signOut}>
          <button type="submit" className={buttonClass("outline")}>
            Cerrar sesión
          </button>
        </form>
      </div>
    </main>
  );
}
