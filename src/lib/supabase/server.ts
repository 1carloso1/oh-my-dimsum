import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { getSupabaseEnv, supabaseMissingMessage } from "./env";

/** Cliente de Supabase para Server Components, Server Actions y Route Handlers (lee y escribe la sesión en cookies). */
export async function createClient() {
  const env = getSupabaseEnv();
  if (!env) throw new Error(supabaseMissingMessage);
  const cookieStore = await cookies();
  return createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Desde un Server Component no se pueden escribir cookies: el proxy ya refresca la sesión.
        }
      },
    },
  });
}

/**
 * Usuario con sesión válida (la firma del token se verifica), o null. Nunca usar getSession() para decidir accesos.
 * `cache` la comparte dentro de una misma solicitud: el layout y la página preguntan, pero la consulta es una sola.
 */
export const getStaffUser = cache(async (): Promise<{ id: string; email: string } | null> => {
  if (!getSupabaseEnv()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" };
});
