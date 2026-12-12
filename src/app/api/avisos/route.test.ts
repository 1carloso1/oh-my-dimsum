import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const run = vi.fn();
vi.mock("@/lib/push/server", () => ({ runScheduledAlerts: () => run() }));

import { GET, POST } from "./route";

const req = (auth?: string) => new Request("https://sitio.test/api/avisos", { headers: auth ? { authorization: auth } : {} });

beforeEach(() => run.mockResolvedValue({ ok: true, due: 1, sent: 1 }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("/api/avisos", () => {
  it("sin CRON_SECRET en el servidor responde 503 y no hace nada", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(req("Bearer algo"))).status).toBe(503);
    expect(run).not.toHaveBeenCalled();
  });

  it("rechaza a quien no manda el secreto correcto", async () => {
    vi.stubEnv("CRON_SECRET", "secreto-largo-123");
    for (const auth of [undefined, "", "Bearer otro", "secreto-largo-123", "Bearer secreto-largo-1234"]) {
      expect((await GET(req(auth))).status).toBe(401);
    }
    expect(run).not.toHaveBeenCalled();
  });

  it("con el secreto correcto corre los avisos (GET o POST)", async () => {
    vi.stubEnv("CRON_SECRET", "secreto-largo-123");
    const res = await GET(req("Bearer secreto-largo-123"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, due: 1, sent: 1 });
    expect((await POST(req("Bearer secreto-largo-123"))).status).toBe(200);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("503 si faltan las llaves de avisos y 500 si algo truena (sin filtrar el error)", async () => {
    vi.stubEnv("CRON_SECRET", "s");
    run.mockResolvedValueOnce({ ok: false, reason: "no_vapid" });
    expect((await GET(req("Bearer s"))).status).toBe(503);
    vi.spyOn(console, "error").mockImplementation(() => {});
    run.mockRejectedValueOnce(new Error("password authentication failed"));
    const res = await GET(req("Bearer s"));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("password");
  });
});
