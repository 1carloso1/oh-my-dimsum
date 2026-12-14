// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MenuProvider } from "@/hooks/useMenu";
import { OrderProvider } from "@/hooks/useOrder";
import { menu } from "@/lib/data/menu";
import { buildLiveMenu } from "@/lib/menu/build";
import { codeMenuRows } from "@/lib/menu/fallback";
import { CategoryBox } from "./CategoryBox";

afterEach(cleanup);

const rollos = menu.find((c) => c.id === "rollos")!;

function renderBox(change?: (r: ReturnType<typeof codeMenuRows>) => void) {
  const rows = codeMenuRows();
  change?.(rows);
  const live = buildLiveMenu(rows, "2026-12-13");
  const category = live.categories.find((c) => c.id === "rollos")!;
  return render(
    <MenuProvider menu={live}>
      <OrderProvider>
        <CategoryBox category={category} />
      </OrderProvider>
    </MenuProvider>,
  );
}

describe("CategoryBox con el menú de la base", () => {
  it("todo disponible: sin etiquetas y con botones activos", () => {
    renderBox();
    expect(screen.queryByText("Agotado")).toBeNull();
    for (const item of rollos.items) expect((screen.getByRole("button", { name: `Agregar ${item.name} al pedido` }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("un producto agotado muestra 'Agotado' y no se puede agregar; los demás siguen igual", () => {
    renderBox((r) => {
      r.items.find((i) => i.id === "rp-3")!.status = "agotado";
    });
    const row = screen.getByText("Rollo primavera (3 pzas.)").closest("li")!;
    expect(within(row).getByText("Agotado")).toBeTruthy();
    expect((within(row).getByRole("button", { name: "Rollo primavera (3 pzas.): agotado" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByText("Agotado")).toHaveLength(1);
    expect((screen.getByRole("button", { name: "Agregar Rollo primavera (1 pza.) al pedido" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("muestra el precio de la base de datos", () => {
    renderBox((r) => {
      r.items.find((i) => i.id === "rp-1")!.price = 40;
    });
    const row = screen.getByText("Rollo primavera (1 pza.)").closest("li")!;
    expect(within(row).getByText("$40")).toBeTruthy();
  });

  it("una categoría agotada marca todos sus productos", () => {
    renderBox((r) => {
      r.categories.find((c) => c.id === "rollos")!.status = "agotado";
    });
    expect(screen.getAllByText("Agotado")).toHaveLength(rollos.items.length);
  });
});
