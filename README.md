# Oh My Dimsum! — sitio (borrador v1)

Landing de pedidos para Oh My Dimsum! (Zacatecas). Paquete **Esencial**: sin backend, alojado en Vercel.

## Arrancar

```bash
npm install
cp .env.example .env.local   # poner el número real de WhatsApp
npm run dev
```

Antes de entregar: `npm run typecheck` y `npm run build`.

## Dónde se edita cada cosa

- Paleta y fuentes: `tailwind.config.ts` (única fuente de verdad) y `src/app/layout.tsx`.
- Contenido del cliente: `src/lib/data/` (site, products, menu, process, testimonials, faqs, socials).
- Mensaje de WhatsApp y pedido: `src/lib/services/whatsappLink.ts`.

## Pendientes

Todo texto faltante está marcado como `[PENDIENTE: …]`:

```bash
grep -rn "PENDIENTE" src/lib/data
```

- `NEXT_PUBLIC_WHATSAPP_NUMBER` en Vercel (el valor se incrusta al hacer build).
- Testimonios: reemplazar por reales aprobados o `site.showTestimonials = false`.
- Fotos de producto: agregar en `public/productos/` y el campo `image` en `products.ts`.
- Mapa: `mapsEmbedUrl` y `href` de Maps en `socials.ts`.

## Nota para el sandbox de Claude

`next/font/google` no puede descargar fuentes ahí; usar `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` + `next build --webpack`. En Vercel no hace falta.
