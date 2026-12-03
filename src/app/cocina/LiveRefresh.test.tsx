// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

type StatusCb = (status: string) => void;
let onChange: (() => void) | null = null;
let onStatus: StatusCb | null = null;
const removeChannel = vi.fn();
let configured = true;

vi.mock("@/lib/supabase/client", () => ({
  createBrowserSupabase: () =>
    configured
      ? {
          channel: () => {
            const channel = {
              on: (_type: string, _filter: unknown, cb: () => void) => {
                onChange = cb;
                return channel;
              },
              subscribe: (cb: StatusCb) => {
                onStatus = cb;
                return channel;
              },
            };
            return channel;
          },
          removeChannel,
        }
      : null,
}));

import { DEBOUNCE_MS, LiveRefresh, POLL_LIVE_MS, POLL_MS } from "./LiveRefresh";

beforeEach(() => {
  vi.useFakeTimers();
  refresh.mockClear();
  removeChannel.mockClear();
  onChange = null;
  onStatus = null;
  configured = true;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const link = () => screen.getByRole("status").getAttribute("data-link");

describe("LiveRefresh", () => {
  it("se pone en vivo al conectarse y recarga una vez para ponerse al día", () => {
    render(<LiveRefresh />);
    expect(link()).toBe("conectando");
    act(() => onStatus!("SUBSCRIBED"));
    expect(link()).toBe("vivo");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("junta varios cambios seguidos en una sola recarga", () => {
    render(<LiveRefresh />);
    act(() => onStatus!("SUBSCRIBED"));
    refresh.mockClear();
    act(() => {
      onChange!();
      onChange!();
      onChange!();
    });
    expect(refresh).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(DEBOUNCE_MS));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("si el tiempo real falla, consulta cada 10 s", () => {
    render(<LiveRefresh />);
    act(() => onStatus!("CHANNEL_ERROR"));
    expect(link()).toBe("respaldo");
    refresh.mockClear();
    act(() => vi.advanceTimersByTime(POLL_MS));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("con tiempo real activo la consulta de respaldo es más espaciada", () => {
    render(<LiveRefresh />);
    act(() => onStatus!("SUBSCRIBED"));
    refresh.mockClear();
    act(() => vi.advanceTimersByTime(POLL_MS));
    expect(refresh).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(POLL_LIVE_MS - POLL_MS));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("sin Supabase configurado usa solo la consulta periódica", () => {
    configured = false;
    render(<LiveRefresh />);
    expect(link()).toBe("respaldo");
    act(() => vi.advanceTimersByTime(POLL_MS));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("cierra el canal al salir de la pantalla", () => {
    const { unmount } = render(<LiveRefresh />);
    unmount();
    expect(removeChannel).toHaveBeenCalledTimes(1);
  });
});
