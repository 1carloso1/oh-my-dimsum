import type { MetadataRoute } from "next";
import { site } from "@/lib/data/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // El acceso y las rutas privadas no deben aparecer en buscadores (lib/auth/routes.ts).
    rules: { userAgent: "*", allow: "/", disallow: ["/login", "/inicio", "/panel", "/caja", "/cocina"] },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
