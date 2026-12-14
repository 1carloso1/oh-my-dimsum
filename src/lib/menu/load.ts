import { buildLiveMenu } from "./build";
import { codeMenu } from "./fallback";
import { readMenuRows, type MenuReader } from "./read";
import type { LiveMenu } from "./types";

/** No se pudo saber qué hay en el menú (la base falló): al cobrar o recibir un pedido es mejor no adivinar. */
export class MenuUnavailableError extends Error {}

/**
 * Menú de hoy desde la base de datos.
 * - Sin base configurada (`db` null), sin las tablas del menú o con las tablas vacías: el menú de respaldo del código
 *   (todo disponible), para que la página nunca se quede sin menú.
 * - Cualquier otro fallo de la base: con `strict` lanza MenuUnavailableError (pedidos y caja); sin `strict`
 *   (la página) se muestra el respaldo y se avisa en el registro del servidor.
 */
export async function loadLiveMenu(db: MenuReader | null, today: string, options: { strict?: boolean } = {}): Promise<LiveMenu> {
  if (!db) return codeMenu();
  try {
    const result = await readMenuRows(db);
    if (!result.ok) {
      if (result.missing) return codeMenu();
      throw new MenuUnavailableError(result.message);
    }
    if (result.rows.items.length === 0) {
      console.warn("Las tablas del menú están vacías: se usa el menú del código.");
      return codeMenu();
    }
    return buildLiveMenu(result.rows, today);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (options.strict) throw error instanceof MenuUnavailableError ? error : new MenuUnavailableError(message);
    console.error("No se pudo leer el menú de la base de datos, se usa el del código:", message);
    return codeMenu();
  }
}
