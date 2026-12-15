import { fillingsData } from "@/lib/data/fillings";
import type { FillingRow } from "./types";

/** Los rellenos de respaldo con la forma de la tabla menu_fillings (y con los que se llena la primera vez). */
export function codeFillingRows(): FillingRow[] {
  return fillingsData.map((f, i) => ({
    id: f.id,
    name: f.name,
    description: f.description,
    position: (i + 1) * 10,
    status: f.status,
    sold_out_until: null,
  }));
}
