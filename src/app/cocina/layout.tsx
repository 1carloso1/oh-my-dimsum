import { redirect } from "next/navigation";
import { StaffTopBar } from "@/components/staff/StaffTopBar";
import { isAllowedStaff } from "@/lib/auth/staff";
import { getStaffUser } from "@/lib/supabase/server";

export default async function CocinaLayout({ children }: { children: React.ReactNode }) {
  const user = await getStaffUser();
  if (!user || !isAllowedStaff(user.email)) redirect("/login?next=/cocina");

  return (
    <div className="min-h-dvh bg-brand-bg">
      <StaffTopBar area="cocina" email={user.email} maxWidth="max-w-6xl" />
      {children}
    </div>
  );
}
