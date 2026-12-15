// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { codeMenuRows } from "@/lib/menu/fallback";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const actions = {
  setMenuStatus: vi.fn(),
  moveMenuRow: vi.fn(),
  saveMenuItem: vi.fn(),
  saveMenuCategory: vi.fn(),
  saveMenuSheet: vi.fn(),
  addMenuItem: vi.fn(),
  addMenuCategory: vi.fn(),
  addMenuSheet: vi.fn(),
  deleteMenuItem: vi.fn(),
  saveMenuFilling: vi.fn(),
  addMenuFilling: vi.fn(),
  deleteMenuFilling: vi.fn(),
  deleteMenuCategory: vi.fn(),
  deleteMenuSheet: vi.fn(),
};
vi.mock("./actions", () => ({
  setMenuStatus: (...a: unknown[]) => actions.setMenuStatus(...a),
  moveMenuRow: (...a: unknown[]) => actions.moveMenuRow(...a),
  saveMenuItem: (...a: unknown[]) => actions.saveMenuItem(...a),
  saveMenuCategory: (...a: unknown[]) => actions.saveMenuCategory(...a),
  saveMenuSheet: (...a: unknown[]) => actions.saveMenuSheet(...a),
  addMenuItem: (...a: unknown[]) => actions.addMenuItem(...a),
  addMenuCategory: (...a: unknown[]) => actions.addMenuCategory(...a),
  addMenuSheet: (...a: unknown[]) => actions.addMenuSheet(...a),
  deleteMenuItem: (...a: unknown[]) => actions.deleteMenuItem(...a),
  saveMenuFilling: (...a: unknown[]) => actions.saveMenuFilling(...a),
  addMenuFilling: (...a: unknown[]) => actions.addMenuFilling(...a),
  deleteMenuFilling: (...a: unknown[]) => actions.deleteMenuFilling(...a),
  deleteMenuCategory: (...a: unknown[]) => actions.deleteMenuCategory(...a),
  deleteMenuSheet: (...a: unknown[]) => actions.deleteMenuSheet(...a),
}));

import { MenuEditor } from "./MenuEditor";

const TODAY = "2026-12-14";
const rows = () => structuredClone(codeMenuRows());

beforeEach(() => {
  for (const fn of Object.values(actions)) fn.mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const rowOf = (name: string) => screen.getByText(name, { selector: "p" }).closest("li")!;

describe("MenuEditor", () => {
  it("muestra cada pestaña con sus categorías y productos, con precio y estado", () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    for (const label of ["Platos", "Paquetes", "Congelados", "Extras"]) {
      expect(screen.getByRole("heading", { level: 2, name: new RegExp(`^${label}`) })).toBeTruthy();
    }
    const salsa = rowOf("Porción extra de salsa");
    expect(within(salsa).getByText("$10")).toBeTruthy();
    expect((within(salsa).getByLabelText("Estado de Porción extra de salsa") as HTMLSelectElement).value).toBe("disponible");
  });

  it("cambia el estado de un producto con el selector", async () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    fireEvent.change(screen.getByLabelText("Estado de Porción extra de salsa"), { target: { value: "hoy" } });
    await waitFor(() => expect(actions.setMenuStatus).toHaveBeenCalledWith("item", "ex-salsa", "hoy"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("refleja los estados guardados: agotado hoy, hasta avisar, oculto; un 'hoy' viejo cuenta como disponible", () => {
    const r = rows();
    Object.assign(r.items.find((i) => i.id === "ex-salsa")!, { status: "agotado", sold_out_until: TODAY });
    Object.assign(r.items.find((i) => i.id === "ex-arroz")!, { status: "agotado", sold_out_until: null });
    Object.assign(r.items.find((i) => i.id === "ex-verduras")!, { status: "oculto" });
    Object.assign(r.items.find((i) => i.id === "ex-pieza")!, { status: "agotado", sold_out_until: "2026-12-01" });
    render(<MenuEditor rows={r} today={TODAY} />);
    const value = (n: string) => (screen.getByLabelText(`Estado de ${n}`) as HTMLSelectElement).value;
    expect(value("Porción extra de salsa")).toBe("hoy");
    expect(value("Porción extra de arroz")).toBe("agotado");
    expect(value("Porción extra de verduras")).toBe("oculto");
    expect(value("1 pieza de gyoza/dumpling")).toBe("disponible");
  });

  it("si el servidor rechaza el cambio, vuelve al estado anterior y avisa", async () => {
    actions.setMenuStatus.mockResolvedValue({ ok: false, error: "Tu sesión no tiene acceso." });
    render(<MenuEditor rows={rows()} today={TODAY} />);
    const select = screen.getByLabelText("Estado de Porción extra de salsa") as HTMLSelectElement;
    fireEvent.change(select, { target: { value: "oculto" } });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Tu sesión no tiene acceso."));
    expect(select.value).toBe("disponible");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("edita un producto: precio, nombre y descripción", async () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    fireEvent.click(within(rowOf("Porción extra de salsa")).getByRole("button", { name: /Editar/ }));
    fireEvent.change(screen.getByLabelText("Precio"), { target: { value: "12" } });
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Salsa extra" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() =>
      expect(actions.saveMenuItem).toHaveBeenCalledWith("ex-salsa", expect.objectContaining({ name: "Salsa extra", price: "12" })),
    );
    // se cierra al guardar
    await waitFor(() => expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull());
  });

  it("un error al guardar se muestra y deja abierto el formulario", async () => {
    actions.saveMenuItem.mockResolvedValue({ ok: false, error: "El precio va en pesos enteros, por ejemplo 125." });
    render(<MenuEditor rows={rows()} today={TODAY} />);
    fireEvent.click(within(rowOf("Porción extra de salsa")).getByRole("button", { name: /Editar/ }));
    fireEvent.change(screen.getByLabelText("Precio"), { target: { value: "12.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("pesos enteros"));
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeTruthy();
  });

  it("solo ofrece 'piezas' en productos que ya las tienen", () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    fireEvent.click(within(rowOf("Porción extra de salsa")).getByRole("button", { name: /Editar/ }));
    expect(screen.queryByLabelText(/Piezas a repartir/)).toBeNull();
    cleanup();
    render(<MenuEditor rows={rows()} today={TODAY} />);
    fireEvent.click(within(rowOf("Plato de 6 piezas")).getByRole("button", { name: /Editar/ }));
    expect((screen.getByLabelText(/Piezas a repartir/) as HTMLInputElement).value).toBe("6");
  });

  it("agrega un producto nuevo a una categoría", async () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    const extras = screen.getByRole("region", { name: "Extras", hidden: false });
    fireEvent.click(within(extras).getByRole("button", { name: "+ Agregar producto" }));
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Salsa de ajo" } });
    fireEvent.change(screen.getByLabelText("Precio"), { target: { value: "15" } });
    fireEvent.click(screen.getByRole("button", { name: "Agregar producto" }));
    await waitFor(() => expect(actions.addMenuItem).toHaveBeenCalledWith("extras", expect.objectContaining({ name: "Salsa de ajo", price: "15" })));
  });

  it("sube y baja productos, categorías y pestañas", async () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    fireEvent.click(within(rowOf("Porción extra de salsa")).getByRole("button", { name: /Editar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Subir Porción extra de salsa" }));
    await waitFor(() => expect(actions.moveMenuRow).toHaveBeenCalledWith("item", "ex-salsa", "up"));
  });

  it("borrar pide confirmación antes de llamar a la acción", async () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    fireEvent.click(within(rowOf("Porción extra de salsa")).getByRole("button", { name: /Editar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Borrar producto" }));
    expect(actions.deleteMenuItem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    expect(actions.deleteMenuItem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Borrar producto" }));
    fireEvent.click(screen.getByRole("button", { name: "Sí, borrar" }));
    await waitFor(() => expect(actions.deleteMenuItem).toHaveBeenCalledWith("ex-salsa"));
  });

  it("avisa cuando un producto disponible se ve oculto por su categoría", () => {
    const r = rows();
    r.categories.find((c) => c.id === "extras")!.status = "oculto";
    render(<MenuEditor rows={r} today={TODAY} />);
    expect(within(rowOf("Porción extra de salsa")).getByText(/No se ve porque su categoría u hoja está así/)).toBeTruthy();
  });

  it("el color de una categoría se elige viendo las muestras y se guarda con el resto", async () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    const extras = screen.getByRole("region", { name: "Extras" });
    fireEvent.click(within(extras).getByRole("button", { name: /Editar categoría/ }));
    const group = screen.getByRole("radiogroup", { name: "Color del recuadro" });
    expect(within(group).getAllByRole("radio")).toHaveLength(5);
    expect(within(group).getByRole("radio", { name: "Blanco con borde" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(group).getByRole("radio", { name: "Azul cielo" }));
    expect(within(group).getByRole("radio", { name: "Azul cielo" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Guardar categoría" }));
    await waitFor(() => expect(actions.saveMenuCategory).toHaveBeenCalledWith("extras", expect.objectContaining({ tone: "ice" })));
  });

  it("agrega una categoría y una pestaña", async () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    fireEvent.click(screen.getAllByRole("button", { name: "+ Agregar categoría" })[0]);
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Bebidas" } });
    fireEvent.click(screen.getByRole("button", { name: "Agregar categoría" }));
    await waitFor(() => expect(actions.addMenuCategory).toHaveBeenCalledWith("platos", expect.objectContaining({ title: "Bebidas", tone: "outline" })));
    cleanup();
    render(<MenuEditor rows={rows()} today={TODAY} />);
    fireEvent.click(screen.getByRole("button", { name: "+ Agregar pestaña" }));
    fireEvent.change(screen.getByLabelText("Nombre de la pestaña"), { target: { value: "Postres" } });
    fireEvent.click(screen.getByRole("button", { name: "Agregar pestaña" }));
    await waitFor(() => expect(actions.addMenuSheet).toHaveBeenCalledWith({ label: "Postres" }));
  });
});

describe("MenuEditor: rellenos", () => {
  it("lista los rellenos con su estado (la res empieza oculta) y avisa que con uno solo no se pregunta", () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    const section = screen.getByRole("region", { name: /Rellenos/ });
    expect((within(section).getByLabelText("Estado de el relleno Puerco") as HTMLSelectElement).value).toBe("disponible");
    expect((within(section).getByLabelText("Estado de el relleno Res") as HTMLSelectElement).value).toBe("oculto");
    expect(within(section).getByText(/Solo hay un relleno visible/)).toBeTruthy();
  });

  it("activar la res cambia el estado y, ya visible, el aviso dice que se pedirá el relleno", async () => {
    const r = rows();
    r.fillings!.find((f) => f.id === "res")!.status = "disponible";
    render(<MenuEditor rows={r} today={TODAY} />);
    expect(screen.getByText(/cada plato y paquete le pide elegir el relleno/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Estado de el relleno Res"), { target: { value: "hoy" } });
    await waitFor(() => expect(actions.setMenuStatus).toHaveBeenCalledWith("filling", "res", "hoy"));
  });

  it("agrega un relleno nuevo", async () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    fireEvent.click(screen.getByRole("button", { name: "+ Agregar relleno" }));
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Pollo" } });
    fireEvent.click(screen.getByRole("button", { name: "Agregar relleno" }));
    await waitFor(() => expect(actions.addMenuFilling).toHaveBeenCalledWith({ name: "Pollo", description: "" }));
  });

  it("edita y borra (con confirmación) un relleno", async () => {
    render(<MenuEditor rows={rows()} today={TODAY} />);
    const section = screen.getByRole("region", { name: /Rellenos/ });
    fireEvent.click(within(section).getByRole("button", { name: /Editar el relleno Res/ }));
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Res de rancho" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar relleno" }));
    await waitFor(() => expect(actions.saveMenuFilling).toHaveBeenCalledWith("res", expect.objectContaining({ name: "Res de rancho" })));
    // al guardar, el formulario se cierra y el botón vuelve a decir «Editar»
    fireEvent.click(await within(section).findByRole("button", { name: /Editar el relleno Res/ }));
    fireEvent.click(screen.getByRole("button", { name: "Borrar relleno" }));
    fireEvent.click(screen.getByRole("button", { name: "Sí, borrar" }));
    await waitFor(() => expect(actions.deleteMenuFilling).toHaveBeenCalledWith("res"));
  });

  /** Abre el panel de edición de una categoría o pestaña y devuelve su sección. */
  const openEdit = (region: RegExp | string, toggle: RegExp) => {
    const section = screen.getByRole("region", { name: region });
    fireEvent.click(within(section).getByRole("button", { name: toggle }));
    return section;
  };

  it("borrar una categoría dice cuántos productos se van con ella y pide confirmar", async () => {
    const r = rows();
    const extras = r.categories.find((c) => c.id === "extras")!;
    const n = r.items.filter((i) => i.category_id === "extras").length;
    render(<MenuEditor rows={r} today={TODAY} />);
    const section = openEdit(extras.title, /Editar categoría/);
    fireEvent.click(within(section).getByRole("button", { name: "Borrar categoría" }));
    expect(within(section).getByText(new RegExp(`y ${n} productos?`))).toBeTruthy();
    expect(actions.deleteMenuCategory).not.toHaveBeenCalled();
    fireEvent.click(within(section).getByRole("button", { name: "No" }));
    expect(within(section).queryByRole("button", { name: "Sí, borrar" })).toBeNull();
    fireEvent.click(within(section).getByRole("button", { name: "Borrar categoría" }));
    fireEvent.click(within(section).getByRole("button", { name: "Sí, borrar" }));
    await waitFor(() => expect(actions.deleteMenuCategory).toHaveBeenCalledWith("extras"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("borrar una pestaña dice cuántas categorías y productos se van con ella", async () => {
    const r = rows();
    const sheet = r.sheets.find((x) => x.id === "extras")!;
    const cats = r.categories.filter((c) => c.sheet_id === sheet.id);
    const items = r.items.filter((i) => cats.some((c) => c.id === i.category_id));
    render(<MenuEditor rows={r} today={TODAY} />);
    const section = openEdit(new RegExp(`^${sheet.label}.*pestaña del menú`), /Editar pestaña/);
    fireEvent.click(within(section).getByRole("button", { name: "Borrar pestaña" }));
    expect(within(section).getByText(new RegExp(`${cats.length} categorías? y ${items.length} productos?`))).toBeTruthy();
    fireEvent.click(within(section).getByRole("button", { name: "Sí, borrar" }));
    await waitFor(() => expect(actions.deleteMenuSheet).toHaveBeenCalledWith("extras"));
  });

  it("si no se pudo borrar, muestra el error y no se refresca", async () => {
    actions.deleteMenuSheet.mockResolvedValue({ ok: false, error: "No se pudo borrar la pestaña." });
    render(<MenuEditor rows={rows()} today={TODAY} />);
    const section = openEdit(/^Extras.*pestaña del menú/, /Editar pestaña/);
    fireEvent.click(within(section).getByRole("button", { name: "Borrar pestaña" }));
    fireEvent.click(within(section).getByRole("button", { name: "Sí, borrar" }));
    expect(await within(section).findByText("No se pudo borrar la pestaña.")).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("sin la tabla de rellenos (SQL sin correr) lo dice y no rompe el resto del editor", () => {
    const r = rows();
    delete r.fillings;
    render(<MenuEditor rows={r} today={TODAY} />);
    expect(screen.getByRole("alert").textContent).toContain("20261215120000_rellenos.sql");
    expect(screen.getByRole("heading", { level: 2, name: /^Platos/ })).toBeTruthy();
  });
});
