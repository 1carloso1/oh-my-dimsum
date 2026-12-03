import { describe, expect, it, vi } from "vitest";
import { menu } from "@/lib/data/menu";
import { emptyDetails } from "@/lib/orderDetails";
import type { OrderLine } from "@/types";
import { submitOrder } from "./submitOrder";

const salsa = menu.flatMap((c) => c.items).find((i) => i.id === "ex-salsa")!;
const lines: OrderLine[] = [{ key: "ex-salsa", item: salsa, quantity: 2 }];
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

describe("submitOrder", () => {
  it("manda solo ids, cantidades y datos (nunca precios) y devuelve el folio", async () => {
    const fetchImpl = vi.fn(async () => json({ ok: true, number: 12, date: "2026-12-01", total: 20 }));
    const r = await submitOrder(lines, emptyDetails, fetchImpl as unknown as typeof fetch);
    expect(r).toEqual({ kind: "ok", number: 12, total: 20 });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/pedidos");
    expect(JSON.parse(init.body as string).lines).toEqual([{ id: "ex-salsa", quantity: 2 }]);
    expect(init.body).not.toContain("price");
  });

  it("separa lo que hay que corregir de lo que es una falla", async () => {
    const f = (data: unknown, status: number) => vi.fn(async () => json(data, status)) as unknown as typeof fetch;
    expect(await submitOrder(lines, emptyDetails, f({ ok: false, code: "unavailable", message: "Se agotó" }, 409))).toMatchObject({ kind: "rejected", code: "unavailable" });
    expect(await submitOrder(lines, emptyDetails, f({ ok: false, code: "db_error", message: "Falló" }, 502))).toEqual({ kind: "failed", message: "Falló", maybeSaved: false, retryable: true });
    expect(await submitOrder(lines, emptyDetails, f({ ok: false, code: "rate_limited", message: "Espera" }, 429))).toMatchObject({ kind: "failed", maybeSaved: false, retryable: false });
  });

  it("si se pierde la respuesta (red o tiempo), avisa que quizá sí se guardó", async () => {
    const down = vi.fn(async () => { throw new TypeError("network"); }) as unknown as typeof fetch;
    expect(await submitOrder(lines, emptyDetails, down)).toMatchObject({ kind: "failed", maybeSaved: true });
    const hang = ((_u: string, init: RequestInit) =>
      new Promise((_res, rej) => init.signal!.addEventListener("abort", () => rej(new DOMException("abort", "AbortError"))))) as unknown as typeof fetch;
    expect(await submitOrder(lines, emptyDetails, hang, 20)).toMatchObject({ kind: "failed", maybeSaved: true });
  });

  it("una respuesta que no es de nuestro servidor cuenta como falla", async () => {
    const html = vi.fn(async () => new Response("<html>Bad gateway</html>", { status: 502 })) as unknown as typeof fetch;
    expect(await submitOrder(lines, emptyDetails, html)).toMatchObject({ kind: "failed" });
  });
});
