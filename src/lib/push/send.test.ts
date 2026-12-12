import { describe, expect, it, vi } from "vitest";
import { notifyStaff, type PushSender, type PushSubscriptionRow, type SubscriptionStore } from "./send";

const sub = (n: number): PushSubscriptionRow => ({ endpoint: `https://push.example/${n}`, p256dh: "p", auth: "a" });
const message = { title: "t", body: "b", url: "/panel", tag: "x" };

function store(subs: PushSubscriptionRow[]): SubscriptionStore & { removed: string[][] } {
  const removed: string[][] = [];
  return { removed, list: async () => subs, remove: async (e) => void removed.push(e) };
}

describe("notifyStaff", () => {
  it("manda a todos los dispositivos", async () => {
    const send = vi.fn(async () => ({ ok: true as const }));
    const r = await notifyStaff(store([sub(1), sub(2)]), { send } as PushSender, message);
    expect(r).toEqual({ sent: 2, removed: 0, failed: 0 });
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledWith(sub(1), message);
  });

  it("borra los dispositivos que ya no existen (404/410) y cuenta los demás fallos sin detener el envío", async () => {
    const sender: PushSender = {
      send: async (s) => {
        if (s.endpoint.endsWith("/2")) return { ok: false, gone: true, error: "410" };
        if (s.endpoint.endsWith("/3")) return { ok: false, gone: false, error: "500" };
        if (s.endpoint.endsWith("/4")) throw new Error("red caída");
        return { ok: true };
      },
    };
    const st = store([sub(1), sub(2), sub(3), sub(4)]);
    const r = await notifyStaff(st, sender, message);
    expect(r).toEqual({ sent: 1, removed: 1, failed: 2 });
    expect(st.removed).toEqual([[sub(2).endpoint]]);
  });

  it("sin dispositivos no hace nada", async () => {
    const st = store([]);
    expect(await notifyStaff(st, { send: vi.fn() }, message)).toEqual({ sent: 0, removed: 0, failed: 0 });
    expect(st.removed).toEqual([]);
  });
});
