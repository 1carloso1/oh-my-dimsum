import { describe, expect, it } from "vitest";
import { deliveryPoints } from "@/lib/data/schedule";
import { adjustHorizonDays, adjustableDays, saveTimeChange, validateTimeChange, type TimesWriter } from "./deliveryTimesAdmin";

const sams = deliveryPoints.find((p) => p.label === "Sam's Club")!; // jueves y sábados
const today = "2026-12-12"; // sábado

describe("validateTimeChange", () => {
  it("acepta la hora de siempre de un punto", () => {
    expect(validateTimeChange({ pointId: sams.id, time: "15:00" }, today)).toEqual({ ok: true, pointId: sams.id, day: null, time: "15:00" });
  });

  it("una hora vacía significa quitarla", () => {
    expect(validateTimeChange({ pointId: sams.id, time: "" }, today)).toMatchObject({ ok: true, time: null });
  });

  it("rechaza puntos inventados y horas inválidas", () => {
    expect(validateTimeChange({ pointId: "otro-lado", time: "15:00" }, today)).toMatchObject({ ok: false });
    expect(validateTimeChange({ pointId: 5, time: "15:00" }, today)).toMatchObject({ ok: false });
    expect(validateTimeChange({ pointId: sams.id, time: "25:00" }, today)).toMatchObject({ ok: false });
    expect(validateTimeChange({ pointId: sams.id, time: "tres" }, today)).toMatchObject({ ok: false });
  });

  it("un ajuste de fecha debe ser un día de entrega de ese punto, de hoy en adelante y no muy lejano", () => {
    expect(validateTimeChange({ pointId: sams.id, time: "16:00", day: "2026-12-12" }, today)).toMatchObject({ ok: true, day: "2026-12-12" }); // hoy, sábado
    expect(validateTimeChange({ pointId: sams.id, time: "16:00", day: "2026-12-17" }, today)).toMatchObject({ ok: true }); // jueves
    expect(validateTimeChange({ pointId: sams.id, time: "16:00", day: "2026-12-16" }, today)).toMatchObject({ ok: false }); // miércoles
    expect(validateTimeChange({ pointId: sams.id, time: "16:00", day: "2026-12-10" }, today)).toMatchObject({ ok: false }); // ya pasó
    expect(validateTimeChange({ pointId: sams.id, time: "16:00", day: "2027-03-04" }, today)).toMatchObject({ ok: false }); // lejano
    expect(validateTimeChange({ pointId: sams.id, time: "16:00", day: "2026-02-30" }, today)).toMatchObject({ ok: false }); // no existe
    expect(validateTimeChange({ pointId: sams.id, time: "16:00", day: "mañana" }, today)).toMatchObject({ ok: false });
  });
});

describe("adjustableDays", () => {
  it("lista solo los jueves y sábados de las próximas semanas, en orden", () => {
    const days = adjustableDays(sams, today);
    expect(days[0]).toMatchObject({ key: "2026-12-12" });
    expect(days.map((d) => d.key).slice(0, 4)).toEqual(["2026-12-12", "2026-12-17", "2026-12-19", "2026-12-24"]);
    expect(days.every((d) => d.key <= "2027-01-16")).toBe(adjustHorizonDays === 35);
    expect(days[1].label).toMatch(/^Jueves 17 dic/);
  });
});

describe("saveTimeChange", () => {
  function fake(fail = false) {
    const calls: unknown[] = [];
    const db: TimesWriter = {
      from: (table) => ({
        upsert: async (values, options) => (calls.push({ op: "upsert", table, values, options }), { error: fail ? { message: "boom" } : null }),
        delete: () => {
          const filters: string[] = [];
          const q: ReturnType<ReturnType<TimesWriter["from"]>["delete"]>["eq"] extends (...a: never[]) => infer R ? R : never = {
            eq: (c: string, v: string) => (filters.push(`${c}=${v}`), q),
            then: (ok: (r: { error: { message: string } | null }) => unknown) => (
              calls.push({ op: "delete", table, filters }),
              Promise.resolve({ error: fail ? { message: "boom" } : null }).then(ok)
            ),
          } as never;
          return q as never;
        },
      }),
    };
    return { db, calls };
  }

  it("guarda la hora de siempre", async () => {
    const { db, calls } = fake();
    const r = await saveTimeChange(db, { ok: true, pointId: sams.id, day: null, time: "15:00" }, "carlos@correo.com");
    expect(r).toEqual({ ok: true });
    expect(calls[0]).toMatchObject({ op: "upsert", table: "delivery_point_times", options: { onConflict: "point_id" }, values: { point_id: sams.id, at: "15:00", updated_by: "carlos@correo.com" } });
  });

  it("guarda el ajuste de un día", async () => {
    const { db, calls } = fake();
    await saveTimeChange(db, { ok: true, pointId: sams.id, day: "2026-12-17", time: "16:00" }, null);
    expect(calls[0]).toMatchObject({ table: "delivery_day_times", options: { onConflict: "day,point_id" }, values: { day: "2026-12-17", at: "16:00", updated_by: null } });
  });

  it("quitar la hora borra solo esa fila", async () => {
    const { db, calls } = fake();
    await saveTimeChange(db, { ok: true, pointId: sams.id, day: "2026-12-17", time: null }, "x");
    await saveTimeChange(db, { ok: true, pointId: sams.id, day: null, time: null }, "x");
    expect(calls).toEqual([
      { op: "delete", table: "delivery_day_times", filters: [`point_id=${sams.id}`, "day=2026-12-17"] },
      { op: "delete", table: "delivery_point_times", filters: [`point_id=${sams.id}`] },
    ]);
  });

  it("si la base falla devuelve un mensaje que menciona el SQL", async () => {
    const { db } = fake(true);
    const r = await saveTimeChange(db, { ok: true, pointId: sams.id, day: null, time: "15:00" }, "x");
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/SQL de horarios/) });
    const d = await saveTimeChange(db, { ok: true, pointId: sams.id, day: null, time: null }, "x");
    expect(d).toMatchObject({ ok: false });
  });
});
