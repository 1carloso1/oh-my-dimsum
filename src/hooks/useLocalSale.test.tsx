// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useLocalSale } from "./useLocalSale";

const ok = (json: unknown) => vi.fn(async () => ({ ok: true, json: async () => json }) as Response);

describe("useLocalSale", () => {
  it("no consulta mientras no está habilitado", () => {
    const f = ok({ sale: null });
    renderHook(() => useLocalSale(false, f));
    expect(f).not.toHaveBeenCalled();
  });

  it("al habilitarse trae la venta local de hoy", async () => {
    const f = ok({ sale: { day: "2026-12-06", place: "Plaza" } });
    const { result, rerender } = renderHook(({ on }) => useLocalSale(on, f), { initialProps: { on: false } });
    rerender({ on: true });
    await waitFor(() => expect(result.current.sale).toEqual({ day: "2026-12-06", place: "Plaza", city: "" }));
    expect(f).toHaveBeenCalledWith("/api/venta-local", expect.objectContaining({ cache: "no-store" }));
  });

  it("si falla la red o la respuesta, no hay venta local", async () => {
    const bad = vi.fn(async () => Promise.reject(new Error("sin red")));
    const { result } = renderHook(() => useLocalSale(true, bad));
    await waitFor(() => expect(bad).toHaveBeenCalled());
    expect(result.current.sale).toBeNull();
    const notOk = vi.fn(async () => ({ ok: false, json: async () => ({}) }) as Response);
    const { result: r2 } = renderHook(() => useLocalSale(true, notOk));
    await waitFor(() => expect(notOk).toHaveBeenCalled());
    expect(r2.current.sale).toBeNull();
  });

  it("refresh vuelve a consultar (ej. la venta local terminó)", async () => {
    const f = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ sale: { day: "2026-12-06", place: "" } }) } as Response)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ sale: null }) } as Response);
    const { result } = renderHook(() => useLocalSale(true, f));
    await waitFor(() => expect(result.current.sale).not.toBeNull());
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.sale).toBeNull());
    expect(f).toHaveBeenCalledTimes(2);
  });
});
