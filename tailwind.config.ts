import type { Config } from "tailwindcss";

/**
 * ÚNICA fuente de verdad de la paleta de Oh My Dimsum!
 *
 * Colores de marca entregados por el cliente: #FFA2A9, #DD5761, #FFEBD2, #FC8685.
 * Contraste (WCAG AA, texto normal ≥ 4.5:1):
 *  - #DD5761 sobre crema o blanco ≈ 3.2–3.7:1 → NO se usa como color de texto
 *    ni como fondo de botón con texto blanco. Solo fondos decorativos, bordes, ilustración.
 *  - brand.berry (#C23F4A) → fondo de botones con texto blanco (≈ 5.1:1).
 *  - brand.berryText (#B8303B) → acento como TEXTO sobre crema/blanco (≈ 5.1–6:1).
 *  - brand.cocoa → texto principal, derivado del contorno café del logo.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          // Base (crema del menú impreso del cliente)
          bg: "#FFF8EF",
          cream: "#FFEBD2", // color de marca
          // Rosas / corales de marca
          blush: "#FFA2A9", // color de marca
          coral: "#FC8685", // color de marca
          rose: "#DD5761", // color de marca (principal del logo)
          // Variantes accesibles (derivadas de #DD5761)
          berry: "#C23F4A", // fondo de botón con texto blanco
          berryHover: "#A8323C",
          berryText: "#B8303B", // acento usado como texto
          // Texto
          cocoa: "#3B2418",
          cocoaMuted: "#6E4E3E",
          // Semáforo de la barra de tiempo de las ventas locales (verde → naranja → rojo)
          ok: "#2F9E5B",
          warn: "#F29B1D",
          late: "#D62839",
                    // Azul "hielo" solo para la categoría Congelados del menú
          ice: "#CFE9F7", // fondo de la caja
          iceBorder: "#5AA9D6", // borde
          iceTab: "#8CCBEE", // pestaña del título (texto cocoa encima, 8:1)
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "ui-rounded", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        blob: "2rem",
      },
      boxShadow: {
        plate: "0 6px 0 0 rgba(221, 87, 97, 0.18)",
      },
      keyframes: {
        steam: {
          "0%": { transform: "translateY(0) scale(1)", opacity: "0" },
          "30%": { opacity: "0.7" },
          "100%": { transform: "translateY(-28px) scale(1.15)", opacity: "0" },
        },
        // "Cómo lo hacemos": la foto se revela de arriba hacia abajo y el rodillo baja por su borde (misma duración y
        // curva, para que vayan juntos); el rodillo se desvanece al llegar abajo
        unroll: {
          "0%": { clipPath: "inset(0 -1rem 100% -1rem)" },
          "100%": { clipPath: "inset(0 -1rem -1rem -1rem)" },
        },
        pinRoll: {
          "0%": { top: "0%" },
          "100%": { top: "100%" },
        },
        pinFade: {
          "0%, 85%": { opacity: "1" },
          "100%": { opacity: "0" },
        },
        pop: {
          "0%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.18)" },
          "100%": { transform: "scale(1)" },
        },
        // Aviso de venta registrada en la caja: baja desde arriba; la barra inferior marca cuánto falta para que se cierre
        toastIn: {
          "0%": { transform: "translateY(-24px) scale(0.94)", opacity: "0" },
          "60%": { transform: "translateY(4px) scale(1.02)", opacity: "1" },
          "100%": { transform: "translateY(0) scale(1)", opacity: "1" },
        },
        drain: {
          "0%": { transform: "scaleX(1)" },
          "100%": { transform: "scaleX(0)" },
        },
        // Cambio de hoja del menú: entra desde la derecha (siguiente) o desde la izquierda (anterior)
        sheetNext: {
          "0%": { transform: "translateX(28px)", opacity: "0" },
          "100%": { transform: "translateX(0)", opacity: "1" },
        },
        sheetPrev: {
          "0%": { transform: "translateX(-28px)", opacity: "0" },
          "100%": { transform: "translateX(0)", opacity: "1" },
        },
      },
      animation: {
        steam: "steam 2.6s ease-out infinite",
        pop: "pop 220ms ease-out",
        unroll: "unroll 1100ms ease-in-out both",
        "pin-roll": "pinRoll 1100ms ease-in-out both, pinFade 1100ms linear both",
        "toast-in": "toastIn 380ms ease-out",
        drain: "drain 3500ms linear forwards",
        "sheet-next": "sheetNext 320ms ease-out",
        "sheet-prev": "sheetPrev 320ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
