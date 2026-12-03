/** Rutas que solo ve el personal con sesión iniciada. Las páginas nuevas privadas (caja, cocina…) se agregan aquí. */
export const protectedPrefixes = ["/inicio", "/panel", "/caja", "/cocina"] as const;

/** Página de inicio de sesión y a dónde se llega después de entrar si no se pidió otra ruta. */
export const loginPath = "/login";
export const afterLoginPath = "/inicio";

export function isProtectedPath(pathname: string): boolean {
  return protectedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * Valida a dónde regresar después de iniciar sesión (parámetro `next`). Solo se aceptan rutas internas
 * privadas: nunca un sitio externo ("//otro.com", "https://…") ni rutas públicas raras.
 */
export function safeNextPath(raw: unknown): string {
  if (typeof raw !== "string") return afterLoginPath;
  // Debe empezar con una sola "/" (no "//" ni "/\"), sin saltos de línea ni caracteres de control.
  if (!/^\/(?![/\\])[^\u0000-\u001f]*$/.test(raw)) return afterLoginPath;
  const pathname = raw.split(/[?#]/)[0];
  return isProtectedPath(pathname) ? raw : afterLoginPath;
}
