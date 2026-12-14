import type { MenuTone } from "@/types";

// Recuadros con "pestaña" de título, igual que el menú impreso del cliente.
export const tones: Record<MenuTone, { box: string; tab: string }> = {
  blush: { box: "bg-brand-blush/45 border-brand-rose", tab: "bg-brand-rose text-white" },
  coral: { box: "bg-brand-coral/20 border-brand-coral", tab: "bg-brand-coral text-brand-cocoa" },
  cream: { box: "bg-brand-cream/70 border-brand-blush", tab: "bg-brand-blush text-brand-cocoa" },
  outline: { box: "bg-white border-brand-rose", tab: "bg-white text-brand-berryText border-[3px] border-brand-rose" },
  ice: { box: "bg-brand-ice border-brand-iceBorder", tab: "bg-brand-iceTab text-brand-cocoa" },
};

// Pestaña activa del selector de hojas: mismo color que su categoría, pero con anillo (no borde)
// para que no cambie de tamaño al seleccionarla.
export const pillActive: Record<MenuTone, string> = {
  blush: "bg-brand-rose text-white",
  coral: "bg-brand-coral text-brand-cocoa",
  cream: "bg-brand-blush text-brand-cocoa",
  outline: "bg-white text-brand-berryText ring-[3px] ring-brand-rose",
  ice: "bg-brand-iceTab text-brand-cocoa",
};
