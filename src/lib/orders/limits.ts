/** Límites del pedido que recibe el servidor. Sirven para rechazar mensajes absurdos o abusivos. */
export const orderLimits = {
  /** Líneas distintas en un pedido. */
  maxLines: 40,
  /** Máximo de un mismo producto con el mismo reparto. */
  maxQuantity: 99,
  /** Tamaño máximo del cuerpo de la petición, en caracteres. */
  maxBodyChars: 20_000,
  /** Intentos por persona (IP) en la ventana: protege contra pedidos falsos en masa. */
  rateLimit: { max: 6, windowMs: 10 * 60 * 1000 },
} as const;
