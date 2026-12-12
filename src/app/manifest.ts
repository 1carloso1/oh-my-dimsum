import type { MetadataRoute } from "next";
import { site } from "@/lib/data/site";

/** Permite instalar el panel como app en el teléfono (necesario para los avisos en iPhone). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.name} · Panel`,
    short_name: "Dimsum Panel",
    description: "Pedidos, caja y avisos de entrega.",
    start_url: "/panel",
    scope: "/",
    display: "standalone",
    background_color: "#FFF8EF",
    theme_color: "#C23F4A",
    icons: [
      { src: "/icons/panel-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/panel-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
