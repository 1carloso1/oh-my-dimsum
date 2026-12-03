import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";

/**
 * Cliente de Supabase para el navegador (usa la sesión de las cookies y solo la llave publishable).
 * Hoy solo sirve para escuchar cambios en tiempo real: las lecturas y escrituras siguen yendo por el servidor.
 * Devuelve null si Supabase no está configurado.
 */
export function createBrowserSupabase(): SupabaseClient | null {
  const env = getSupabaseEnv();
  return env ? createBrowserClient(env.url, env.key) : null;
}
