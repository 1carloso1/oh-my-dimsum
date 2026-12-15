import { redirect } from "next/navigation";
import { StaffTopBar } from "@/components/staff/StaffTopBar";
import { isAllowedStaff } from "@/lib/auth/staff";
import { getStaffUser } from "@/lib/supabase/server";
import { PanelTabs } from "./PanelTabs";

/** Marco común de la administración: quién tiene la sesión y las secciones (Pedidos, Menú, Horarios, Cierre). */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  // El proxy ya protege el panel; cada página y acción lo revisa otra vez (la consulta se comparte, no se repite).
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/panel");

  return (
    <div className="min-h-dvh bg-brand-bg">
      <StaffTopBar area="panel" email={user.email} />
      <PanelTabs />
      {children}
    </div>
  );
}
