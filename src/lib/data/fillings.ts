/**
 * Rellenos de gyozas y dumplings que se ofrecen (menú de respaldo: se usa cuando la base de datos todavía no tiene la
 * tabla de rellenos). El día a día se administra desde Administración → Menú → Rellenos.
 *
 * Mientras haya UN solo relleno visible no se le pregunta nada al cliente (todo es de ese relleno). En cuanto haya dos o
 * más visibles, cada plato o paquete pide elegir el relleno (y se puede repartir, ej. «3 de puerco y 3 de res»).
 */
export interface FillingData {
  id: string;
  /** Nombre corto: sale en el pedido y en la cocina («Puerco», «Res»). */
  name: string;
  /** Qué lleva (se muestra al elegir). */
  description: string;
  status: "disponible" | "agotado" | "oculto";
}

export const fillingsData: FillingData[] = [
  { id: "puerco", name: "Puerco", description: "Carne de puerco con calabaza, zanahoria, apio y cebollín.", status: "disponible" },
  // Res: se activa desde el panel cuando se empiece a vender.
  { id: "res", name: "Res", description: "Carne de res con calabaza, zanahoria, apio y cebollín.", status: "oculto" },
];
