"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ReactNode } from "react";
import { modeLabels, modeOf, toneLabels, type AdminResult, type MenuKind, type StatusMode } from "@/lib/menu/admin";
import { menuTones, type CategoryRow, type FillingRow, type ItemRow, type MenuRows, type SheetRow } from "@/lib/menu/types";
import { tones } from "@/components/sections/menu/tones";
import { cn, formatMXN } from "@/lib/utils";
import {
  addMenuCategory,
  addMenuFilling,
  addMenuItem,
  addMenuSheet,
  deleteMenuCategory,
  deleteMenuFilling,
  deleteMenuItem,
  deleteMenuSheet,
  moveMenuRow,
  saveMenuCategory,
  saveMenuFilling,
  saveMenuItem,
  saveMenuSheet,
  setMenuStatus,
} from "./actions";

const focus = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brand-cocoa";
const btn = `min-h-11 rounded-full px-4 py-2 font-display text-base font-bold ring-2 transition-colors disabled:cursor-wait disabled:opacity-60 ${focus}`;
const primary = `${btn} bg-brand-berry text-white ring-brand-berry hover:bg-brand-berryHover`;
const quiet = `${btn} bg-white text-brand-cocoaMuted ring-brand-cocoa/25 hover:bg-brand-blush/30`;
const danger = `${btn} bg-white text-brand-berryText ring-brand-berry hover:bg-brand-blush/30`;
const input = `w-full min-h-11 rounded-2xl border-2 border-brand-blush bg-white px-3 py-2 text-lg text-brand-cocoa ${focus}`;

const byPosition = <T extends { position: number; id: string }>(a: T, b: T) => a.position - b.position || a.id.localeCompare(b.id);

/** Ejecuta una acción del servidor y vuelve a cargar la pantalla si salió bien. */
function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<AdminResult>, onOk?: () => void, onFail?: () => void) =>
    start(async () => {
      const result = await action();
      if (result.ok) {
        setError(null);
        onOk?.();
        router.refresh();
      } else {
        setError(result.error);
        onFail?.();
      }
    });
  return { run, pending, error, clearError: () => setError(null) };
}

const ErrorText = ({ text }: { text: string | null }) =>
  text ? (
    <p role="alert" className="mt-2 text-base font-semibold text-brand-berryText">
      {text}
    </p>
  ) : null;

// ───────── Estado ─────────

const modes: StatusMode[] = ["disponible", "hoy", "agotado", "oculto"];
const modeStyle: Record<StatusMode, string> = {
  disponible: "border-brand-blush bg-white text-brand-cocoa",
  hoy: "border-brand-coral bg-brand-coral/25 text-brand-cocoa",
  agotado: "border-brand-coral bg-brand-coral/25 text-brand-cocoa",
  oculto: "border-brand-cocoa/30 bg-brand-cocoa/10 text-brand-cocoaMuted",
};

function StatusSelect({ kind, id, name, mode }: { kind: MenuKind; id: string; name: string; mode: StatusMode }) {
  const [value, setValue] = useState(mode);
  const { run, pending, error } = useRun();
  return (
    <div>
      <select
        aria-label={`Estado de ${name}`}
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as StatusMode;
          setValue(next);
          run(() => setMenuStatus(kind, id, next), undefined, () => setValue(mode));
        }}
        className={cn("min-h-11 max-w-full rounded-full border-2 px-3 py-2 font-display text-base font-bold", modeStyle[value], focus)}
      >
        {modes.map((m) => (
          <option key={m} value={m}>
            {modeLabels[m]}
          </option>
        ))}
      </select>
      <ErrorText text={error} />
    </div>
  );
}

function MoveButtons({ kind, id, name }: { kind: MenuKind; id: string; name: string }) {
  const { run, pending, error } = useRun();
  return (
    <div>
      <div className="flex gap-2">
        <button type="button" disabled={pending} aria-label={`Subir ${name}`} onClick={() => run(() => moveMenuRow(kind, id, "up"))} className={quiet}>
          ↑ Subir
        </button>
        <button type="button" disabled={pending} aria-label={`Bajar ${name}`} onClick={() => run(() => moveMenuRow(kind, id, "down"))} className={quiet}>
          ↓ Bajar
        </button>
      </div>
      <ErrorText text={error} />
    </div>
  );
}

// ───────── Color de la categoría ─────────

/** Elige el color del recuadro de una categoría viendo cómo queda (cada categoría tiene el suyo). */
function TonePicker({ value, onChange, labelledBy }: { value: string; onChange: (tone: string) => void; labelledBy: string }) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {menuTones.map((tone) => {
        const selected = value === tone;
        return (
          <button
            key={tone}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(tone)}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-2xl border-2 bg-white p-2 text-left font-display text-base font-bold text-brand-cocoa transition-colors",
              selected ? "border-brand-berry ring-2 ring-brand-berry" : "border-brand-blush hover:border-brand-rose",
              focus,
            )}
          >
            <span aria-hidden className={cn("h-8 w-8 shrink-0 rounded-lg border-[3px]", tones[tone].box)} />
            <span className="leading-tight">{toneLabels[tone]}</span>
          </button>
        );
      })}
    </div>
  );
}

// ───────── Formularios ─────────

interface Field {
  name: string;
  label: string;
  type: "text" | "textarea" | "money" | "number" | "select" | "tone";
  value: string;
  options?: { value: string; label: string }[];
  hint?: string;
  required?: boolean;
}

function EditForm({
  fields,
  submitLabel,
  onSubmit,
  onDone,
  onCancel,
}: {
  fields: Field[];
  submitLabel: string;
  onSubmit: (values: Record<string, string>) => Promise<AdminResult>;
  onDone: () => void;
  onCancel: () => void;
}) {
  const uid = useId();
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, f.value])));
  const { run, pending, error } = useRun();
  return (
    <form
      className="mt-3 space-y-3 rounded-2xl bg-brand-cream/70 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => onSubmit(values), onDone);
      }}
    >
      {fields.map((f) => {
        const id = `${uid}-${f.name}`;
        const set = (v: string) => setValues((s) => ({ ...s, [f.name]: v }));
        return (
          <div key={f.name}>
            <label id={`${id}-label`} htmlFor={f.type === "tone" ? undefined : id} className="block font-display text-base font-bold text-brand-cocoa">
              {f.label}
            </label>
            {f.type === "tone" ? (
              <TonePicker value={values[f.name]} onChange={set} labelledBy={`${id}-label`} />
            ) : f.type === "textarea" ? (
              <textarea id={id} rows={3} value={values[f.name]} onChange={(e) => set(e.target.value)} className={input} />
            ) : f.type === "select" ? (
              <select id={id} value={values[f.name]} onChange={(e) => set(e.target.value)} className={input}>
                {f.options!.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === "money" ? (
              <div className="flex items-center gap-2">
                <span aria-hidden className="font-display text-xl font-bold text-brand-cocoa">
                  $
                </span>
                <input id={id} inputMode="numeric" autoComplete="off" value={values[f.name]} onChange={(e) => set(e.target.value)} className={cn(input, "max-w-40")} />
              </div>
            ) : (
              <input id={id} type="text" inputMode={f.type === "number" ? "numeric" : undefined} value={values[f.name]} onChange={(e) => set(e.target.value)} className={cn(input, f.type === "number" && "max-w-40")} />
            )}
            {f.hint && <p className="mt-1 text-sm text-brand-cocoaMuted">{f.hint}</p>}
          </div>
        );
      })}
      <ErrorText text={error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Guardando…" : submitLabel}
        </button>
        <button type="button" disabled={pending} onClick={onCancel} className={quiet}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

const itemFields = (item: Partial<ItemRow>, withPieces: boolean): Field[] => [
  { name: "name", label: "Nombre", type: "text", value: item.name ?? "" },
  { name: "price", label: "Precio", type: "money", value: item.price !== undefined ? String(item.price) : "", hint: "En pesos enteros." },
  { name: "description", label: "Descripción (opcional)", type: "textarea", value: item.description ?? "" },
  ...(withPieces
    ? [{ name: "pieces", label: "Piezas a repartir (gyoza/dumpling)", type: "number" as const, value: item.pieces ? String(item.pieces) : "", hint: "Solo para platos y paquetes. Si se deja vacío, se agrega directo al pedido." }]
    : []),
];

const categoryFields = (c: Partial<CategoryRow>): Field[] => [
  { name: "title", label: "Título", type: "text", value: c.title ?? "" },
  { name: "description", label: "Descripción (opcional)", type: "textarea", value: c.description ?? "" },
  { name: "tone", label: "Color del recuadro", type: "tone", value: c.tone ?? "outline" },
];

/** Botón «Borrar …» que pide confirmar antes de borrar (y dice qué se va con ello). */
function DeleteWithConfirm({ label, warning, onConfirm }: { label: string; warning: ReactNode; onConfirm: () => Promise<AdminResult> }) {
  const [confirming, setConfirming] = useState(false);
  const del = useRun();
  return confirming ? (
    <div className="rounded-2xl bg-brand-blush/40 p-3">
      <p className="text-base text-brand-cocoa">{warning}</p>
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={del.pending} onClick={() => del.run(onConfirm)} className={danger}>
          Sí, borrar
        </button>
        <button type="button" onClick={() => setConfirming(false)} className={quiet}>
          No
        </button>
      </div>
      <ErrorText text={del.error} />
    </div>
  ) : (
    <button type="button" onClick={() => setConfirming(true)} className={danger}>
      {label}
    </button>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Enlace "Editar" que abre o cierra el formulario de su fila. */
function EditToggle({ open, onClick, label, name }: { open: boolean; onClick: () => void; label: string; name: string }) {
  return (
    <button type="button" aria-expanded={open} onClick={onClick} className={cn("min-h-11 text-base font-semibold text-brand-berryText underline underline-offset-4", focus)}>
      {open ? "Cerrar" : label}{" "}
      <span className="sr-only">{name}</span>
    </button>
  );
}

// ───────── Producto ─────────

function ItemRowView({ item, today, inherited }: { item: ItemRow; today: string; inherited: StatusMode }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useRun();
  const mode = modeOf(item.status, item.sold_out_until, today);
  return (
    <li className={cn("py-3", mode === "oculto" && "opacity-70")}>
      <div className="min-w-0">
        <p className="font-display text-lg font-bold leading-snug text-brand-cocoa">{item.name}</p>
        <p className="text-base text-brand-cocoaMuted">
          <span className="font-semibold text-brand-cocoa">{formatMXN(item.price)}</span>
          {item.pieces ? ` · ${item.pieces} piezas` : ""}
        </p>
        {item.description && <p className="mt-0.5 line-clamp-2 text-sm text-brand-cocoaMuted">{item.description}</p>}
        {inherited !== "disponible" && mode === "disponible" && (
          <p className="mt-0.5 text-sm font-semibold text-brand-berryText">
            {inherited === "oculto" ? "No se ve" : "Se ve agotado"} porque su categoría u hoja está así.
          </p>
        )}
      </div>
      <div className="mt-1 flex flex-wrap items-start gap-x-4 gap-y-1">
        <StatusSelect key={`${item.id}-${mode}`} kind="item" id={item.id} name={item.name} mode={mode} />
        <EditToggle open={editing} onClick={() => setEditing((v) => !v)} label="Editar" name={item.name} />
      </div>

      {editing && (
        <div>
          <EditForm
            fields={itemFields(item, item.pieces !== null)}
            submitLabel="Guardar cambios"
            onSubmit={(v) => saveMenuItem(item.id, v)}
            onDone={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
          <div className="mt-3 flex flex-wrap items-start gap-3">
            <MoveButtons kind="item" id={item.id} name={item.name} />
            {confirmDelete ? (
              <div className="rounded-2xl bg-brand-blush/40 p-3">
                <p className="text-base text-brand-cocoa">¿Borrar «{item.name}»? Los pedidos ya hechos no cambian. Si solo quieres quitarlo por un tiempo, mejor ponlo en «Oculto».</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={del.pending} onClick={() => del.run(() => deleteMenuItem(item.id))} className={danger}>
                    Sí, borrar
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(false)} className={quiet}>
                    No
                  </button>
                </div>
                <ErrorText text={del.error} />
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className={danger}>
                Borrar producto
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

// ───────── Bloques con "Agregar" y "Editar" ─────────

function AddButton({ label, children }: { label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <>{children(() => setOpen(false))}</>
  ) : (
    <button type="button" onClick={() => setOpen(true)} className={cn(quiet, "mt-3")}>
      + {label}
    </button>
  );
}

function CategoryCard({ category, items, today, sheetMode }: { category: CategoryRow; items: ItemRow[]; today: string; sheetMode: StatusMode }) {
  const [editing, setEditing] = useState(false);
  const mode = modeOf(category.status, category.sold_out_until, today);
  const inherited = sheetMode === "oculto" || mode === "oculto" ? "oculto" : sheetMode !== "disponible" || mode !== "disponible" ? "agotado" : "disponible";
  // Los productos nuevos piden "piezas" solo en categorías de platos y paquetes (donde los demás ya las tienen).
  const canHavePieces = items.some((i) => i.pieces !== null && i.pieces > 1);
  return (
    <section aria-label={category.title} className={cn("mt-4 rounded-2xl border-2 border-l-[10px] p-4", tones[category.tone].box, mode === "oculto" && "opacity-75")}>
      <div className="min-w-0">
        <h3 className="font-display text-xl font-bold text-brand-cocoa">{category.title}</h3>
        {category.description && <p className="text-sm text-brand-cocoaMuted">{category.description}</p>}
      </div>
      <div className="mt-1 flex flex-wrap items-start gap-x-4 gap-y-1">
        <StatusSelect key={`${category.id}-${mode}`} kind="category" id={category.id} name={category.title} mode={mode} />
        <EditToggle open={editing} onClick={() => setEditing((v) => !v)} label="Editar categoría" name={category.title} />
      </div>
      {editing && (
        <div>
          <EditForm
            fields={categoryFields(category)}
            submitLabel="Guardar categoría"
            onSubmit={(v) => saveMenuCategory(category.id, v)}
            onDone={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
          <div className="mt-3 flex flex-wrap items-start gap-3">
            <MoveButtons kind="category" id={category.id} name={category.title} />
            <DeleteWithConfirm
              label="Borrar categoría"
              warning={
                <>
                  ¿Borrar la categoría «{category.title}»{items.length > 0 ? <> y {plural(items.length, "producto", "productos")} que tiene</> : ""}? Los pedidos
                  ya hechos no cambian. Si solo quieres quitarla por un tiempo, mejor ponla en «Oculto».
                </>
              }
              onConfirm={() => deleteMenuCategory(category.id)}
            />
          </div>
        </div>
      )}

      <ul className="mt-2 divide-y-2 divide-dashed divide-brand-blush">
        {items.map((item) => (
          <ItemRowView key={item.id} item={item} today={today} inherited={inherited} />
        ))}
      </ul>
      {items.length === 0 && <p className="mt-2 text-base text-brand-cocoaMuted">Todavía no hay productos aquí.</p>}

      <AddButton label="Agregar producto">
        {(close) => (
          <EditForm
            fields={itemFields({}, canHavePieces)}
            submitLabel="Agregar producto"
            onSubmit={(v) => addMenuItem(category.id, v)}
            onDone={close}
            onCancel={close}
          />
        )}
      </AddButton>
    </section>
  );
}

// ───────── Rellenos ─────────

const fillingFields = (f: Partial<FillingRow>): Field[] => [
  { name: "name", label: "Nombre", type: "text", value: f.name ?? "", hint: "Corto: así se lee en el pedido y en cocina (por ejemplo: Puerco, Res)." },
  { name: "description", label: "Qué lleva (opcional)", type: "textarea", value: f.description ?? "" },
];

function FillingRowView({ filling, today }: { filling: FillingRow; today: string }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useRun();
  const mode = modeOf(filling.status, filling.sold_out_until, today);
  return (
    <li className={cn("py-3", mode === "oculto" && "opacity-70")}>
      <p className="font-display text-lg font-bold leading-snug text-brand-cocoa">{filling.name}</p>
      {filling.description && <p className="text-sm text-brand-cocoaMuted">{filling.description}</p>}
      <div className="mt-1 flex flex-wrap items-start gap-x-4 gap-y-1">
        <StatusSelect key={`${filling.id}-${mode}`} kind="filling" id={filling.id} name={`el relleno ${filling.name}`} mode={mode} />
        <EditToggle open={editing} onClick={() => setEditing((v) => !v)} label="Editar" name={`el relleno ${filling.name}`} />
      </div>
      {editing && (
        <div>
          <EditForm
            fields={fillingFields(filling)}
            submitLabel="Guardar relleno"
            onSubmit={(v) => saveMenuFilling(filling.id, v)}
            onDone={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
          <div className="mt-3 flex flex-wrap items-start gap-3">
            <MoveButtons kind="filling" id={filling.id} name={filling.name} />
            {confirmDelete ? (
              <div className="rounded-2xl bg-brand-blush/40 p-3">
                <p className="text-base text-brand-cocoa">¿Borrar el relleno «{filling.name}»? Los pedidos ya hechos no cambian. Si solo quieres quitarlo por un tiempo, mejor ponlo en «Oculto».</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={del.pending} onClick={() => del.run(() => deleteMenuFilling(filling.id))} className={danger}>
                    Sí, borrar
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(false)} className={quiet}>
                    No
                  </button>
                </div>
                <ErrorText text={del.error} />
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className={danger}>
                Borrar relleno
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/** Rellenos de gyozas y dumplings. Con un solo relleno visible no se le pregunta nada al cliente; con dos o más, sí. */
function FillingsSection({ fillings, today }: { fillings: FillingRow[] | undefined; today: string }) {
  if (!fillings) {
    return (
      <section aria-labelledby="rellenos" className="mt-8">
        <h2 id="rellenos" className="border-b-4 border-brand-rose pb-2 font-display text-2xl font-bold text-brand-cocoa">
          Rellenos
        </h2>
        <p role="alert" className="mt-3 rounded-2xl bg-brand-blush/40 p-4 text-base text-brand-cocoa">
          Para administrar los <strong>rellenos</strong> corre en Supabase → SQL Editor el archivo{" "}
          <code>supabase/migrations/20261215120000_rellenos.sql</code>.
        </p>
      </section>
    );
  }
  const visible = fillings.filter((f) => modeOf(f.status, f.sold_out_until, today) !== "oculto").length;
  return (
    <section aria-labelledby="rellenos" className="mt-8">
      <h2 id="rellenos" className="border-b-4 border-brand-rose pb-2 font-display text-2xl font-bold text-brand-cocoa">
        Rellenos
        <span className="ml-2 text-base font-semibold text-brand-cocoaMuted">(gyozas y dumplings)</span>
      </h2>
      <p className="mt-2 rounded-2xl bg-brand-cream p-3 text-base text-brand-cocoa">
        {visible >= 2
          ? "Hay dos o más rellenos visibles: cada plato y paquete le pide elegir el relleno al cliente (y puede repartirlo, por ejemplo 4 de puerco y 2 de res)."
          : "Solo hay un relleno visible, así que no se le pregunta nada al cliente. Activa otro (por ejemplo Res) cuando lo empieces a vender."}
      </p>
      <ul className="mt-2 divide-y-2 divide-dashed divide-brand-blush">
        {[...fillings].sort(byPosition).map((f) => (
          <FillingRowView key={f.id} filling={f} today={today} />
        ))}
      </ul>
      <AddButton label="Agregar relleno">
        {(close) => (
          <EditForm fields={fillingFields({})} submitLabel="Agregar relleno" onSubmit={(v) => addMenuFilling(v)} onDone={close} onCancel={close} />
        )}
      </AddButton>
    </section>
  );
}

function SheetSection({ sheet, categories, items, today }: { sheet: SheetRow; categories: CategoryRow[]; items: ItemRow[]; today: string }) {
  const [editing, setEditing] = useState(false);
  const mode = modeOf(sheet.status, sheet.sold_out_until, today);
  return (
    <section aria-labelledby={`hoja-${sheet.id}`} className="mt-8">
      <h2 id={`hoja-${sheet.id}`} className="border-b-4 border-brand-rose pb-2 font-display text-2xl font-bold text-brand-cocoa">
        {sheet.label}
        <span className="ml-2 text-base font-semibold text-brand-cocoaMuted">(pestaña del menú)</span>
      </h2>
      <div className="mt-2 flex flex-wrap items-start gap-x-4 gap-y-1">
        <StatusSelect key={`${sheet.id}-${mode}`} kind="sheet" id={sheet.id} name={`la pestaña ${sheet.label}`} mode={mode} />
        <EditToggle open={editing} onClick={() => setEditing((v) => !v)} label="Editar pestaña" name={sheet.label} />
      </div>
      {editing && (
        <div>
          <EditForm
            fields={[{ name: "label", label: "Nombre de la pestaña", type: "text", value: sheet.label }]}
            submitLabel="Guardar pestaña"
            onSubmit={(v) => saveMenuSheet(sheet.id, v)}
            onDone={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
          <div className="mt-3 flex flex-wrap items-start gap-3">
            <MoveButtons kind="sheet" id={sheet.id} name={sheet.label} />
            <DeleteWithConfirm
              label="Borrar pestaña"
              warning={
                <>
                  ¿Borrar la pestaña «{sheet.label}»
                  {categories.length > 0 ? (
                    <>
                      {" "}
                      con {plural(categories.length, "categoría", "categorías")} y{" "}
                      {plural(items.filter((i) => categories.some((c) => c.id === i.category_id)).length, "producto", "productos")}
                    </>
                  ) : (
                    ""
                  )}
                  ? Los pedidos ya hechos no cambian. Si solo quieres quitarla por un tiempo, mejor ponla en «Oculto».
                </>
              }
              onConfirm={() => deleteMenuSheet(sheet.id)}
            />
          </div>
        </div>
      )}

      {categories.map((c) => (
        <CategoryCard key={c.id} category={c} items={items.filter((i) => i.category_id === c.id).sort(byPosition)} today={today} sheetMode={mode} />
      ))}

      <AddButton label="Agregar categoría">
        {(close) => (
          <EditForm
            fields={categoryFields({})}
            submitLabel="Agregar categoría"
            onSubmit={(v) => addMenuCategory(sheet.id, v)}
            onDone={close}
            onCancel={close}
          />
        )}
      </AddButton>
    </section>
  );
}

/** Editor del menú: cambia lo que se ve en la página y en la caja. */
export function MenuEditor({ rows, today }: { rows: MenuRows; today: string }) {
  return (
    <div>
      <FillingsSection fillings={rows.fillings} today={today} />
      {[...rows.sheets].sort(byPosition).map((sheet) => (
        <SheetSection
          key={sheet.id}
          sheet={sheet}
          categories={rows.categories.filter((c) => c.sheet_id === sheet.id).sort(byPosition)}
          items={rows.items}
          today={today}
        />
      ))}
      <div className="mt-8 border-t-4 border-dashed border-brand-blush pt-2">
        <AddButton label="Agregar pestaña">
          {(close) => (
            <EditForm
              fields={[{ name: "label", label: "Nombre de la pestaña", type: "text", value: "" }]}
              submitLabel="Agregar pestaña"
              onSubmit={(v) => addMenuSheet(v)}
              onDone={close}
              onCancel={close}
            />
          )}
        </AddButton>
      </div>
    </div>
  );
}
