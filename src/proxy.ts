import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Solo el acceso y las rutas privadas: el sitio público no pasa por Supabase y funciona aunque no esté configurado.
// Al agregar una ruta privada nueva, sumarla aquí y en lib/auth/routes.ts.
export const config = {
  matcher: ["/login", "/inicio/:path*", "/panel/:path*", "/caja/:path*", "/cocina/:path*"],
};
