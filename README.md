# Oh My Dimsum! — sitio (borrador v1)

Landing de pedidos para Oh My Dimsum! (Zacatecas). Paquete **Esencial**: sin backend, alojado en Vercel.

## Arrancar

```bash
npm install
npm run dev
```

El número de WhatsApp, el nombre y la URL del sitio se editan en `src/lib/data/site.ts`. No se usan variables de entorno.

## Comandos

| Comando | Para qué |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run typecheck` | Revisa tipos de TypeScript |
| `npm test` | Pruebas (menú, mensaje de WhatsApp y pedido) |
| `npm run build` | Compilación de producción |
| `npm run optimize:images -- --dry` | Simula cuánto bajaría el peso de las imágenes de `public/` (sin el `--dry` las reemplaza) |

Antes de subir cambios: `npm run typecheck`, `npm test` y `npm run build`.

## Dónde se edita cada cosa

- Paleta y fuentes: `tailwind.config.ts` (única fuente de verdad) y `src/app/layout.tsx`.
- Contenido del cliente: `src/lib/data/` (site, products, menu, process, testimonials, faqs, socials).
- Mensaje de WhatsApp y pedido: `src/lib/services/whatsappLink.ts`; estado del pedido en `src/hooks/useOrder.tsx`.
- Menú: `src/lib/data/menu.ts`. Cada producto necesita un `id` único (minúsculas, números y guiones); `npm test` lo verifica.
- Imágenes nuevas: agregarlas a `public/` y correr `npm run optimize:images`.

## Pendientes

Todo texto faltante está marcado como `[PENDIENTE: …]`:

```bash
grep -rn "PENDIENTE" src/lib/data
```

- Confirmar el número de WhatsApp en `site.whatsappNumber` (`src/lib/data/site.ts`).
- Testimonios: reemplazar por reales aprobados o `site.showTestimonials = false`.
- Fotos de producto: agregar en `public/productos/` y el campo `image` en `products.ts`.
- Mapa: `mapsEmbedUrl` y `href` de Maps en `socials.ts`.

## Nota para el sandbox de Claude

`next/font/google` no puede descargar fuentes ahí; usar `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` + `next build --webpack`. En Vercel no hace falta.
