import Image from "next/image";
import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { cn } from "@/lib/utils";
import { staffAreas, type StaffArea } from "@/lib/staffAreas";
import { HomeIcon, LogoutIcon } from "./StaffIcons";

const pill =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 font-display text-base font-bold " +
  "transition-[background-color,transform] active:translate-y-0.5 " +
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";

/**
 * Barra de arriba de todas las pantallas del personal (administración, caja y cocina): dónde estás, con qué cuenta,
 * y los dos botones de siempre: volver al Inicio y cerrar sesión.
 */
export function StaffTopBar({ area, email, maxWidth = "max-w-2xl" }: { area: StaffArea; email: string; maxWidth?: string }) {
  return (
    <header className="bg-brand-bg">
      <div className={cn("mx-auto flex flex-wrap items-center gap-x-3 gap-y-2 px-5 pb-3 pt-4", maxWidth)}>
        <div className="flex min-w-0 flex-1 basis-44 items-center gap-3">
          <Image
            src="/brand/logo-oh-my-dimsum.webp"
            alt=""
            width={44}
            height={44}
            className="h-11 w-11 shrink-0 rounded-full ring-2 ring-white"
          />
          <div className="min-w-0">
            <p className="font-display text-2xl font-bold leading-none text-brand-cocoa">{staffAreas[area].name}</p>
            <p className="mt-1 truncate text-sm text-brand-cocoaMuted">{email}</p>
          </div>
        </div>

        <nav aria-label="Cuenta" className="flex shrink-0 items-center gap-2">
          <Link href="/inicio" className={cn(pill, "border-2 border-brand-berry bg-white text-brand-berryText hover:bg-brand-blush/30")}>
            <HomeIcon />
            Inicio
          </Link>
          <form action={signOut}>
            <button type="submit" className={cn(pill, "bg-brand-cream text-brand-cocoa hover:bg-brand-blush/50")}>
              <LogoutIcon />
              <span className="hidden min-[420px]:inline">Cerrar sesión</span>
              <span className="min-[420px]:hidden">Salir</span>
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
