import Link from "next/link";
import { redirect } from "next/navigation";
import { isAllowedStaff } from "@/lib/auth/staff";
import { getStaffUser } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { PanelTabs } from "./PanelTabs";

/** Marco común del panel: quién tiene la sesión y las secciones (Pedidos, Menú, Horarios, Cierre). */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  // El proxy ya protege el panel; cada página y acción lo revisa otra vez.
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/panel");

  return (
    <div className="min-h-dvh bg-brand-bg">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 pt-4 pb-2">
        <p className="min-w-0 truncate text-base text-brand-cocoaMuted">
          Panel · <span className="font-semibold text-brand-cocoa">{user.email}</span>
        </p>
        <div className="-ml-3 flex items-center gap-1 sm:ml-0">
          <Link href="/inicio" className="min-h-11 rounded-full px-3 py-2 text-base font-semibold text-brand-berryText underline underline-offset-4">
            Inicio
          </Link>
          <form action={signOut}>
            <button type="submit" className="min-h-11 rounded-full px-3 py-2 text-base font-semibold text-brand-berryText underline underline-offset-4">
              Cerrar sesión
            </button>
          </form>
        </div>
      </div>
      <PanelTabs />
      {children}
    </div>
  );
}
