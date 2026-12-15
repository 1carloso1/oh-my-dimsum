"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/requireStaff";
import { zonaHoraria } from "@/lib/data/schedule";
import { keyOfDate, nowInZone } from "@/lib/deliveryDates";
import * as admin from "@/lib/menu/admin";
import type { AdminResult, MenuDb, MenuKind } from "@/lib/menu/admin";

/**
 * Todas las acciones del editor de menú empiezan igual: se verifica en el servidor que quien llama sea personal
 * (el panel y el proxy no bastan: las acciones se pueden llamar directo) y se escribe con SU sesión, de modo que las
 * reglas de la base también se lo exigen. Si se guardó, la página pública se arma de nuevo al instante.
 */
async function run(change: (db: MenuDb, today: string) => Promise<AdminResult>): Promise<AdminResult> {
  const staff = await requireStaff();
  if (!staff) return { ok: false, error: "Tu sesión no tiene acceso. Vuelve a iniciar sesión." };
  const result = await change(staff.supabase as unknown as MenuDb, keyOfDate(nowInZone(zonaHoraria)));
  if (result.ok) {
    revalidatePath("/");
    revalidatePath("/panel/menu");
  }
  return result;
}

const kindOrFail = (kind: unknown): kind is MenuKind => admin.isKind(kind);
const badKind: AdminResult = { ok: false, error: "Eso no se puede cambiar." };

export async function setMenuStatus(kind: unknown, id: unknown, mode: unknown): Promise<AdminResult> {
  if (!kindOrFail(kind) || typeof id !== "string") return badKind;
  return run((db, today) => admin.setStatus(db, kind, id, mode, today));
}

export async function moveMenuRow(kind: unknown, id: unknown, direction: unknown): Promise<AdminResult> {
  if (!kindOrFail(kind) || typeof id !== "string") return badKind;
  return run((db) => admin.moveRow(db, kind, id, direction));
}

export async function saveMenuItem(id: unknown, input: unknown): Promise<AdminResult> {
  if (typeof id !== "string") return badKind;
  return run((db) => admin.saveItem(db, id, input));
}
export async function saveMenuCategory(id: unknown, input: unknown): Promise<AdminResult> {
  if (typeof id !== "string") return badKind;
  return run((db) => admin.saveCategory(db, id, input));
}
export async function saveMenuSheet(id: unknown, input: unknown): Promise<AdminResult> {
  if (typeof id !== "string") return badKind;
  return run((db) => admin.saveSheet(db, id, input));
}

export async function addMenuItem(categoryId: unknown, input: unknown): Promise<AdminResult> {
  if (typeof categoryId !== "string") return badKind;
  return run((db) => admin.addItem(db, categoryId, input));
}
export async function addMenuCategory(sheetId: unknown, input: unknown): Promise<AdminResult> {
  if (typeof sheetId !== "string") return badKind;
  return run((db) => admin.addCategory(db, sheetId, input));
}
export async function addMenuSheet(input: unknown): Promise<AdminResult> {
  return run((db) => admin.addSheet(db, input));
}

export async function deleteMenuItem(id: unknown): Promise<AdminResult> {
  if (typeof id !== "string") return badKind;
  return run((db) => admin.removeItem(db, id));
}

export async function deleteMenuCategory(id: unknown): Promise<AdminResult> {
  if (typeof id !== "string") return badKind;
  return run((db) => admin.removeCategory(db, id));
}
export async function deleteMenuSheet(id: unknown): Promise<AdminResult> {
  if (typeof id !== "string") return badKind;
  return run((db) => admin.removeSheet(db, id));
}

export async function saveMenuFilling(id: unknown, input: unknown): Promise<AdminResult> {
  if (typeof id !== "string") return badKind;
  return run((db) => admin.saveFilling(db, id, input));
}
export async function addMenuFilling(input: unknown): Promise<AdminResult> {
  return run((db) => admin.addFilling(db, input));
}
export async function deleteMenuFilling(id: unknown): Promise<AdminResult> {
  if (typeof id !== "string") return badKind;
  return run((db) => admin.removeFilling(db, id));
}
