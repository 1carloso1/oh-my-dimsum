"use server";

import { redirect } from "next/navigation";
import { isAllowedStaff } from "@/lib/auth/staff";
import { safeNextPath } from "@/lib/auth/routes";
import { getSupabaseEnv, supabaseMissingMessage } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export interface LoginState {
  error?: string;
  /** Correo escrito, para no borrarlo si falla el intento. */
  email?: string;
}

const genericError = "Correo o contraseña incorrectos.";

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(formData.get("next"));

  if (!getSupabaseEnv()) return { email, error: supabaseMissingMessage };
  if (!email || !password) return { email, error: "Escribe tu correo y tu contraseña." };
  if (email.length > 254 || password.length > 200) return { email, error: genericError };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Mensaje igual para correo inexistente y contraseña mala: no se revela cuál falló.
    if (error.status === 429) return { email, error: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo." };
    return { email, error: genericError };
  }

  // Seguro extra: si hay lista de correos permitidos y este no está, se cierra la sesión recién abierta.
  if (!isAllowedStaff(email)) {
    await supabase.auth.signOut();
    return { email, error: "Esta cuenta no tiene acceso al panel." };
  }

  redirect(next);
}

export async function signOut(): Promise<void> {
  if (getSupabaseEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
