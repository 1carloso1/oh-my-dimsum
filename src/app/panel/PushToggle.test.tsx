// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const save = vi.fn();
const remove = vi.fn();
const test = vi.fn();
vi.mock("./avisosActions", () => ({
  savePushSubscription: (...a: unknown[]) => save(...a),
  removePushSubscription: (...a: unknown[]) => remove(...a),
  sendTestPush: (...a: unknown[]) => test(...a),
}));

import { PushToggle } from "./PushToggle";

const KEY = "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u";
const subJson = { endpoint: "https://push.example/abcdefghijklmnop", keys: { p256dh: "x".repeat(30), auth: "y".repeat(12) } };

function fakeBrowser({ permission = "default", subscribed = false, ua = "Android Chrome" } = {}) {
  const unsubscribe = vi.fn(async () => true);
  const sub = { endpoint: subJson.endpoint, toJSON: () => subJson, unsubscribe };
  let current: typeof sub | null = subscribed ? sub : null;
  const subscribe = vi.fn(async () => (current = sub));
  const reg = { pushManager: { getSubscription: async () => current, subscribe } };
  Object.defineProperty(navigator, "userAgent", { value: ua, configurable: true });
  Object.defineProperty(navigator, "serviceWorker", {
    value: { register: vi.fn(async () => reg), ready: Promise.resolve(reg), getRegistration: async () => reg },
    configurable: true,
  });
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", Object.assign(class {}, { permission, requestPermission: vi.fn(async () => "granted") }));
  window.matchMedia = vi.fn(() => ({ matches: false })) as never;
  return { subscribe, unsubscribe };
}

beforeEach(() => {
  save.mockResolvedValue({ ok: true });
  remove.mockResolvedValue({ ok: true });
  test.mockResolvedValue({ ok: true, sent: 1 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  // @ts-expect-error se limpia lo que se agregó en cada prueba
  delete navigator.serviceWorker;
});

describe("PushToggle", () => {
  it("sin llaves en el servidor explica qué falta", async () => {
    fakeBrowser();
    render(<PushToggle publicKey={null} />);
    expect(await screen.findByText(/Faltan las llaves de avisos/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Activar avisos" })).toBeNull();
  });

  it("en un navegador sin soporte lo dice; en iPhone sin instalar explica cómo instalarlo", async () => {
    render(<PushToggle publicKey={KEY} />);
    expect(await screen.findByText(/no permite avisos del sistema/)).toBeTruthy();
    cleanup();
    Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)", configurable: true });
    window.matchMedia = vi.fn(() => ({ matches: false })) as never;
    render(<PushToggle publicKey={KEY} />);
    expect(await screen.findByText(/Agregar a inicio/)).toBeTruthy();
  });

  it("si el permiso está bloqueado, lo explica", async () => {
    fakeBrowser({ permission: "denied" });
    render(<PushToggle publicKey={KEY} />);
    expect(await screen.findByText(/bloqueados en este navegador/)).toBeTruthy();
  });

  it("activa: pide permiso, se suscribe con la llave y guarda el dispositivo", async () => {
    const { subscribe } = fakeBrowser();
    render(<PushToggle publicKey={KEY} />);
    fireEvent.click(await screen.findByRole("button", { name: "Activar avisos" }));
    expect(await screen.findByText("Avisos activados en este dispositivo")).toBeTruthy();
    expect(subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }));
    expect(save).toHaveBeenCalledWith(subJson);
  });

  it("si el servidor no pudo guardarlo, deshace la suscripción y muestra el error", async () => {
    const { unsubscribe } = fakeBrowser();
    save.mockResolvedValue({ ok: false, error: "No se pudo guardar." });
    render(<PushToggle publicKey={KEY} />);
    fireEvent.click(await screen.findByRole("button", { name: "Activar avisos" }));
    expect(await screen.findByText("No se pudo guardar.")).toBeTruthy();
    expect(unsubscribe).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Activar avisos" })).toBeTruthy();
  });

  it("ya activado: manda prueba y desactiva", async () => {
    const { unsubscribe } = fakeBrowser({ permission: "granted", subscribed: true });
    render(<PushToggle publicKey={KEY} />);
    fireEvent.click(await screen.findByRole("button", { name: "Enviar prueba" }));
    expect(await screen.findByText(/Aviso de prueba enviado/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Desactivar" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(subJson.endpoint));
    expect(unsubscribe).toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: "Activar avisos" })).toBeTruthy();
  });
});
