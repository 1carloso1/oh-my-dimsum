export interface RateLimiter {
  /** Cuenta un intento de `key`. Si ya pasó el máximo en la ventana, `allowed` es false. */
  check: (key: string) => { allowed: boolean; retryAfterSec: number };
}

/**
 * Límite de peticiones en memoria (ventana deslizante). Es de mejor esfuerzo: en un servidor sin estado
 * (Vercel) cada instancia lleva su propia cuenta y se reinicia al reciclarse. Frena abusos simples;
 * para algo más fuerte hay que sumar un servicio externo (ver README).
 */
export function createRateLimiter(max: number, windowMs: number, now: () => number = Date.now): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    check(key) {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((ts) => t - ts < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((recent[0] + windowMs - t) / 1000)) };
      }
      recent.push(t);
      hits.set(key, recent);
      // Limpieza ocasional para que el mapa no crezca sin fin
      if (hits.size > 5000) {
        for (const [k, v] of hits) if (v.every((ts) => t - ts >= windowMs)) hits.delete(k);
      }
      return { allowed: true, retryAfterSec: 0 };
    },
  };
}
