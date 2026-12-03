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
| `npm test` | Pruebas (menú, entregas, pedido, mensaje de WhatsApp, acceso y reglas de la base de datos) |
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

## Base de datos de pedidos (Supabase)

El SQL vive en `supabase/migrations/`. Para crear las tablas: Supabase → **SQL Editor** → pegar el contenido de `20261203120000_pedidos.sql` → **Run**. Después, una sola vez, dar de alta quién podrá ver los pedidos:

```sql
insert into public.staff (email) values ('tu-correo@ejemplo.com');
```

Qué crea: `orders` y `order_items` (pedidos y sus productos, con el precio y reparto del momento), `order_counters` (folio que se reinicia cada día), `item_availability` ("agotado hoy"), `staff` (correos con acceso) y la función `create_order`.

Reglas de acceso (probadas en `src/lib/db/pedidos.migration.test.ts`, con un Postgres en memoria que no toca tu Supabase):
- Sin sesión no se lee ni se escribe ningún pedido.
- Los pedidos solo los crea el **servidor** de la página con la llave de servicio (`create_order` calcula el total); nadie puede crearlos ni cambiar totales desde el navegador.
- El personal (`staff`) ve los pedidos y solo cambia estado, pago, efectivo recibido y nota. Para cancelar se usa el estado `cancelada`; no se borra nada.
- "Agotado hoy" lo lee cualquiera y solo lo cambia el personal.

La **llave de servicio** (`secret` / `service_role`) se usará en la Fase 3b, solo como variable del servidor (sin `NEXT_PUBLIC_`). Nunca en el navegador ni en el repositorio.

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
