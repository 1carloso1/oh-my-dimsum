import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente con la llave secreta (service role): salta las reglas de acceso, así que SOLO se usa en el servidor,
 * en rutas que validan todo antes. Nunca debe llegar al navegador (no usar prefijo NEXT_PUBLIC_).
 * Devuelve null si falta la configuración.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
