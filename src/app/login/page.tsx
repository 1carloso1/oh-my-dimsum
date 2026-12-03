import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { site } from "@/lib/data/site";
import { afterLoginPath, safeNextPath } from "@/lib/auth/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { getStaffUser } from "@/lib/supabase/server";
import { isAllowedStaff } from "@/lib/auth/staff";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: `Acceso | ${site.name}`,
  robots: { index: false, follow: false },
};

// La sesión vive en cookies: esta página nunca se genera de antemano.
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeNextPath(next);

  // Con sesión válida no hay nada que hacer aquí (el proxy también lo resuelve; esto cubre si no corriera).
  const user = await getStaffUser();
  if (user && isAllowedStaff(user.email)) redirect(target || afterLoginPath);

  return (
    <main className="grid min-h-dvh place-items-center bg-brand-bg px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/brand/logo-oh-my-dimsum.webp" alt="" width={96} height={96} priority className="h-24 w-24 rounded-full" />
          <h1 className="mt-4 font-display text-3xl font-bold text-brand-cocoa">Acceso del personal</h1>
          <p className="mt-1 text-lg text-brand-cocoaMuted">Caja y pedidos de {site.name}</p>
        </div>

        <div className="rounded-blob border-[3px] border-white bg-brand-cream/60 p-6 shadow-plate">
          <LoginForm next={target} configured={getSupabaseEnv() !== null} />
        </div>

        <p className="mt-6 text-center">
          <a
            href="/"
            className="text-lg font-semibold text-brand-berryText underline underline-offset-4 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa"
          >
            Volver al sitio
          </a>
        </p>
      </div>
    </main>
  );
}
