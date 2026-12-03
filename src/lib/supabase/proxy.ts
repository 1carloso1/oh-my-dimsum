import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { afterLoginPath, isProtectedPath, loginPath, safeNextPath } from "@/lib/auth/routes";
import { isAllowedStaff } from "@/lib/auth/staff";
import { getSupabaseEnv } from "./env";

/** Copia las cookies de sesión (y los encabezados anti-caché) a otra respuesta, ej. una redirección. */
function withSessionFrom(source: NextResponse, target: NextResponse): NextResponse {
  source.cookies.getAll().forEach((c) => target.cookies.set(c));
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = source.headers.get(header);
    if (value) target.headers.set(header, value);
  }
  return target;
}

/**
 * Se ejecuta antes de las rutas de acceso y privadas: refresca la sesión de Supabase y manda al login
 * a quien intente entrar a una ruta privada sin sesión (o sin permiso). La página pública nunca pasa por aquí.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const { pathname, search } = request.nextUrl;
  const toLogin = () => {
    const url = request.nextUrl.clone();
    url.pathname = loginPath;
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  };

  const env = getSupabaseEnv();
  if (!env) return isProtectedPath(pathname) ? toLogin() : response; // el login muestra el aviso de configuración

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // getClaims verifica la firma del token (y lo refresca si está por vencer). No usar getSession() aquí.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const email = typeof claims?.email === "string" ? claims.email : undefined;
  const allowed = Boolean(claims?.sub) && isAllowedStaff(email);

  if (isProtectedPath(pathname) && !allowed) return withSessionFrom(response, toLogin());

  if (pathname === loginPath && allowed) {
    const url = request.nextUrl.clone();
    url.pathname = safeNextPath(request.nextUrl.searchParams.get("next")) || afterLoginPath;
    url.search = "";
    return withSessionFrom(response, NextResponse.redirect(url));
  }

  return response;
}
