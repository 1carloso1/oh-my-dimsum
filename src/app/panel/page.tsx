import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui/Button";
import { site } from "@/lib/data/site";
import { isAllowedStaff } from "@/lib/auth/staff";
import { getStaffUser } from "@/lib/supabase/server";
import { signOut } from "../login/actions";

export const metadata: Metadata = {
  title: `Panel | ${site.name}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PanelPage() {
  // El proxy ya protege esta ruta; se revisa otra vez aquí por si alguna vez no corriera.
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/panel");

  return (
    <main className="mx-auto min-h-dvh max-w-2xl bg-brand-bg px-5 py-10">
      <h1 className="font-display text-3xl font-bold text-brand-cocoa">Panel</h1>
      <p className="mt-2 text-lg text-brand-cocoaMuted">
        Sesión iniciada como <span className="font-semibold text-brand-cocoa">{user.email}</span>.
      </p>

      <div className="mt-8 rounded-blob border-[3px] border-white bg-brand-cream/60 p-6 shadow-plate">
        <p className="text-lg text-brand-cocoa">
          Aquí estarán la <strong>caja</strong> y la <strong>cocina</strong> (Fase 4). Por ahora este panel solo confirma que el acceso funciona.
        </p>
      </div>

      <form action={signOut} className="mt-8">
        <button type="submit" className={buttonClass("outline")}>
          Cerrar sesión
        </button>
      </form>
    </main>
  );
}
