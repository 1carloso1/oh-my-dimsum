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

### Cómo se guarda un pedido de la web

1. El cliente da "Confirmar pedido": el navegador manda a `POST /api/pedidos` **solo** qué productos, cuántos, el reparto y los datos de entrega (nunca precios).
2. El servidor (`src/lib/orders/`) vuelve a calcular todo con `src/lib/data/menu.ts`: precios, que el reparto sume las piezas, que el día sea una fecha de entrega vigente (en la zona horaria `zonaHoraria` de `schedule.ts`) y que nada esté "agotado hoy". Luego llama a `create_order` con la llave de servicio y responde con el folio.
3. La página muestra "¡Pedido #N registrado!" y un botón para abrir WhatsApp con el mensaje que ya incluye el folio.
4. Si no se pudo guardar (Supabase pausado, sin internet, límite de peticiones), el cliente puede mandar el pedido directo por WhatsApp, sin folio, como antes. Si la respuesta se perdió (puede que sí se haya guardado) no se ofrece reintentar, para no duplicar el pedido.

Para apagar el registro sin tocar nada más: `registrarPedidos: false` en `src/lib/data/site.ts` (vuelve el flujo directo a WhatsApp).

**Llave de servicio.** Agrega `SUPABASE_SECRET_KEY` (Supabase → Project Settings → API Keys → *Secret key*) en `.env.local` y en Vercel → Settings → Environment Variables (Production y Preview). Es solo del servidor: nunca con prefijo `NEXT_PUBLIC_`, nunca en el navegador ni en el repositorio. Si falta, la ruta responde 503 y la página usa el WhatsApp directo. Tras agregarla en Vercel hay que volver a desplegar.

**Límite de peticiones.** `/api/pedidos` acepta 6 intentos por IP cada 10 minutos (`src/lib/orders/limits.ts`). Se lleva en memoria de cada instancia del servidor, así que frena abusos simples pero no es una barrera total; si algún día hay spam real, se suma Cloudflare Turnstile o un límite con Upstash.

### Pantalla de pedidos (`/panel`)

Después de iniciar sesión, `/panel` muestra los pedidos guardados agrupados por día de entrega: cuántos son, cuánto suman y qué falta preparar (piezas de dumpling y gyoza según el reparto, más los demás productos). Pestañas: **Por entregar** (nueva, preparando, lista) e **Historial** (entregada, cancelada). Se actualiza sola cada 30 s y con el botón "Actualizar". Es solo lectura: cambiar estados llega con la cocina (Fase 4b).

Se consulta con la sesión de quien entra, no con la llave de servicio, así que las reglas de la base deciden qué ve. Si el correo no está en la tabla `staff`, la pantalla lo avisa y dice cómo agregarlo.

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
