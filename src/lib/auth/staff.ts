/**
 * Lista opcional de correos con acceso al panel (variable STAFF_EMAILS, separados por coma).
 * Es un seguro extra: aunque alguien lograra crear una cuenta en Supabase, no entraría al panel.
 * Sin la variable, cualquier usuario con sesión (creado por el dueño en Supabase) tiene acceso.
 */
export function isAllowedStaff(email: string | undefined | null, list: string | undefined = process.env.STAFF_EMAILS): boolean {
  const allowed = (list ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  return typeof email === "string" && allowed.includes(email.trim().toLowerCase());
}
