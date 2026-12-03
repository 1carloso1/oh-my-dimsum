# Oh My Dimsum! — sitio (borrador v1)

Landing de pedidos para Oh My Dimsum! (Zacatecas). Paquete **Esencial**: sin backend, alojado en Vercel.

## Arrancar

```bash
npm install
npm run dev
```

El número de WhatsApp, el nombre y la URL del sitio se editan en `src/lib/data/site.ts`. El sitio público **no necesita** variables de entorno; solo el acceso del personal (`/login`) usa Supabase (ver abajo).

## Comandos

| Comando | Para qué |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run typecheck` | Revisa tipos de TypeScript |
| `npm test` | Pruebas (menú, entregas, pedido, mensaje de WhatsApp y acceso) |
| `npm run build` | Compilación de producción |
| `npm run optimize:images -- --dry` | Simula cuánto bajaría el peso de las imágenes de `public/` (sin el `--dry` las reemplaza) |

Antes de subir cambios: `npm run typecheck`, `npm test` y `npm run build`.

## Acceso del personal (`/login`) con Supabase

El sitio público funciona sin Supabase. El acceso (`/login`, y las rutas privadas `/panel`, y después `/caja` y `/cocina`) usa Supabase Auth con correo y contraseña.

1. Crear el proyecto en [supabase.com](https://supabase.com) (plan gratuito).
2. **Authentication → Sign In / Providers → Email:** desactivar **Allow new users to sign up** (nadie debe poder crearse una cuenta).
3. **Authentication → Users → Add user:** crear cada usuario del personal con correo y contraseña (marcar *Auto Confirm User*).
4. **Project Settings → API Keys:** copiar la URL del proyecto y la llave **publishable** (nunca la *secret* / *service_role*).
5. Copiar `.env.example` a `.env.local` y llenar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Opcional: `STAFF_EMAILS` con los correos permitidos (separados por coma) como seguro extra.
6. En Vercel: **Settings → Environment Variables** con las mismas variables, y volver a desplegar.

Dónde está cada cosa: rutas privadas en `src/lib/auth/routes.ts` (y su `matcher` en `src/proxy.ts`), clientes de Supabase en `src/lib/supabase/`, pantalla en `src/app/login/`.

**Pausa por inactividad:** en el plan gratuito, Supabase pausa el proyecto tras ~7 días con poca actividad. Se reactiva con *Resume project* en el panel de Supabase (los datos se conservan); hasta entonces el login no funciona.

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
