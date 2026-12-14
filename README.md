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
| `npm run optimize:images -- --dry` | Simula qué haría con las imágenes de `public/` (no escribe nada) |
| `npm run optimize:images` | Convierte los `.jpg` nuevos a `.webp` (y **borra** esos `.jpg`) y aligera los `.webp` (ver "Fotos nuevas") |
| `npm run optimize:images -- --conservar` | Igual, pero deja los `.jpg` donde están |

Antes de subir cambios: `npm run typecheck`, `npm test` y `npm run build`.

## Acceso del personal (`/login`) con Supabase

El sitio público funciona sin Supabase. El acceso (`/login`) y las rutas privadas (`/inicio`, `/panel`, `/caja` y `/cocina`) usan Supabase Auth con correo y contraseña. Al iniciar sesión se llega a `/inicio`.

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

Qué crea: `orders` y `order_items` (pedidos y sus productos, con el precio y reparto del momento), `order_counters` (folio que se reinicia cada día), `item_availability` ("agotado hoy", reemplazada por el estado del menú: ver `docs/menu.md`), `staff` (correos con acceso) y la función `create_order`.

Reglas de acceso (probadas en `src/lib/db/pedidos.migration.test.ts`, con un Postgres en memoria que no toca tu Supabase):
- Sin sesión no se lee ni se escribe ningún pedido.
- Los pedidos solo los crea el **servidor** de la página con la llave de servicio (`create_order` calcula el total); nadie puede crearlos ni cambiar totales desde el navegador.
- El personal (`staff`) ve los pedidos y solo cambia estado, pago, efectivo recibido y nota. Para cancelar se usa el estado `cancelada`; no se borra nada.
- "Agotado hoy" lo lee cualquiera y solo lo cambia el personal.

### Cómo se guarda un pedido de la web

1. El cliente da "Confirmar pedido": el navegador manda a `POST /api/pedidos` **solo** qué productos, cuántos, el reparto y los datos de entrega (nunca precios).
2. El servidor (`src/lib/orders/`) vuelve a calcular todo con el menú de la base de datos (`docs/menu.md`; respaldo: `src/lib/data/menu.ts`): precios, que el reparto sume las piezas, que el día sea una fecha de entrega vigente (en la zona horaria `zonaHoraria` de `schedule.ts`) y que nada esté "agotado hoy". Luego llama a `create_order` con la llave de servicio y responde con el folio.
3. La página muestra "¡Pedido #N registrado!" y un botón para abrir WhatsApp con el mensaje que ya incluye el folio.
4. Si no se pudo guardar (Supabase pausado, sin internet, límite de peticiones), el cliente puede mandar el pedido directo por WhatsApp, sin folio, como antes. Si la respuesta se perdió (puede que sí se haya guardado) no se ofrece reintentar, para no duplicar el pedido.

Para apagar el registro sin tocar nada más: `registrarPedidos: false` en `src/lib/data/site.ts` (vuelve el flujo directo a WhatsApp).

**Llave de servicio.** Agrega `SUPABASE_SECRET_KEY` (Supabase → Project Settings → API Keys → *Secret key*) en `.env.local` y en Vercel → Settings → Environment Variables (Production y Preview). Es solo del servidor: nunca con prefijo `NEXT_PUBLIC_`, nunca en el navegador ni en el repositorio. Si falta, la ruta responde 503 y la página usa el WhatsApp directo. Tras agregarla en Vercel hay que volver a desplegar.

**Límite de peticiones.** `/api/pedidos` acepta 6 intentos por IP cada 10 minutos (`src/lib/orders/limits.ts`). Se lleva en memoria de cada instancia del servidor, así que frena abusos simples pero no es una barrera total; si algún día hay spam real, se suma Cloudflare Turnstile o un límite con Upstash.

### Pantalla de pedidos (`/panel`)

Después de iniciar sesión, `/panel` muestra los pedidos guardados. Dos filas de pestañas:
- **Origen:** *Todas*, *En línea* (pedidos de la página) y *Venta local* (ventas de la caja), con un contador de pedidos activos.
- **Estado:** *Por entregar* (nueva, preparando, lista) e *Historial* (entregada, cancelada).

Por entregar muestra primero las ventas locales (la más antigua arriba) y después los pedidos en línea por día de entrega, con lo que falta preparar (piezas de dumpling y gyoza, más el resto de productos). Un pedido en línea cuyo día de entrega ya pasó y sigue abierto se marca **Atrasado**.

Cada pedido tiene sus botones: el siguiente paso (**Preparando → Lista → Entregada**), **Entregada** directo (lo pasa al historial), **Confirmar transferencia**, **Cancelar** (pide confirmación) y **Reabrir** en el historial. La pantalla se actualiza sola cada 10 s y con el botón "Actualizar".

**Nada se borra solo:** los pedidos se quedan en la base; lo único que se reinicia cada día es el folio (#1, #2…). Un pedido sigue en "Por entregar" hasta que se marque como entregado o cancelado.

**Barra de tiempo de las ventas locales** (estilo "Overcooked"): cada venta activa trae una barra que se vacía en 15 minutos, verde → naranja (últimos 5 min) → roja y parpadeando con "¡Tarde! +mm:ss". Se ve en `/panel` y en la pestaña "Ventas de hoy" de la caja, y se detiene al marcar la venta como entregada o cancelada. Los tiempos y la duración del aviso de venta se cambian en `src/lib/data/caja.ts`.

Se consulta con la sesión de quien entra, no con la llave de servicio, así que las reglas de la base deciden qué ve. Si el correo no está en la tabla `staff`, la pantalla lo avisa y dice cómo agregarlo.

### Caja (`/caja`)

Pantalla para vender en persona (bazar o local), pensada para celular o tablet:
1. Se eligen los productos (los platos y paquetes abren el reparto dumpling/gyoza) y se da **Cobrar**.
2. Forma de pago: **efectivo** (opcionalmente se captura lo que dio el cliente, con atajos de billetes y cálculo de cambio) o **transferencia** (queda *por confirmar*).
3. Al registrar, un aviso emergente muestra el **número de orden** en grande unos segundos y se cierra solo; no bloquea la pantalla, así que se sigue vendiendo.
4. La pestaña **Ventas de hoy** lista las ventas de hoy de la caja **y de la página** (más los pedidos en línea que se entregan hoy), con pestañas *Todas / En línea / Venta local*. Las que faltan por entregar van arriba (las locales primero, con su barra de tiempo) y el resumen del día (efectivo, transferencias confirmadas y por confirmar) corresponde a la pestaña elegida. Cada venta tiene sus botones de estado, **Entregada**, **Confirmar transferencia** y **Cancelar**.

Las ventas se guardan en la misma tabla `orders` que los pedidos de la web (`source = 'caja'`), así que también aparecen en `/panel`. Seguridad: la venta se registra con una acción del servidor que verifica la sesión y que el correo esté en `staff`, recalcula precios con `menu.ts` y valida que el efectivo alcance. La venta en curso se guarda en el navegador con llaves propias (`ohmydimsum:caja:*`), sin mezclarse con el pedido de un cliente. Los billetes de los atajos, el tiempo de entrega y la duración del aviso se cambian en `src/lib/data/caja.ts`.

### Cocina (`/cocina`)

Pantalla para la tablet de cocina, con tarjetas grandes y botones fáciles de tocar:
- **Dos vistas:** *Por preparar* (nuevas y en preparación) y *Listas* (esperan entrega), cada una con su contador, y los mismos filtros de origen (*Todas / En línea / Venta local*).
- **Orden por urgencia:** primero las ventas locales (la más antigua arriba, con su barra de 15 min) y luego los pedidos en línea por día de entrega, con las etiquetas **Hoy**, **Mañana** y **Atrasado**.
- **Total por preparar** arriba de cada grupo (piezas de dumpling y gyoza, y el resto de productos). Cada tarjeta muestra el reparto de cada plato y, si piden varios, cuántas piezas hay que hacer en total; la nota del cliente va resaltada.
- **Un botón grande por pedido:** *Empezar → ¡Lista! → Entregada*, y uno discreto para regresar un paso si se tocó sin querer. Cancelar y reabrir se hacen desde `/caja` o `/panel`. En *Listas* también se ve la forma de pago y el total.
- **En vivo:** la pantalla escucha los cambios de la tabla `orders` con Supabase Realtime y se actualiza al instante (un pedido nuevo de la página o de la caja aparece solo). Si el tiempo real falla, consulta cada 10 s; el indicador de arriba dice "En vivo" o "Se actualiza cada 10 s". La publicación de Realtime ya la crea la migración de pedidos; si hace falta revisarla: Supabase → Database → Publications → `supabase_realtime` debe incluir `orders`.
- **Sonido opcional:** el botón "Sonido" avisa con un tono cuando entra un pedido nuevo (se activa con un toque en cada aparato) y mientras la pantalla está abierta se pide que no se apague.

El acceso es el mismo del personal (`/login`) y la página no se indexa en buscadores.

### Inicio (`/inicio`)

Es la pantalla a la que se llega después de iniciar sesión: tres botones grandes, uno por aparato. **Caja** (vender y cobrar), **Cocina** (preparar y entregar, con el número de pedidos por preparar y listos) y **Pedidos** (historial, correcciones, transferencias y cierre del día). Cada pantalla tiene un botón "Inicio" para regresar. Para que un aparato abra directo su pantalla (por ejemplo la tablet de cocina), basta con guardar `/cocina` como favorito: si ya hay sesión, entra sin pasar por el inicio.

### Cierre del día (`/panel/cierre`)

Desde **Pedidos → Cierre del día** (o el botón del inicio). Muestra, para el día elegido (flechas para ver días anteriores; no se puede pasar de hoy):
- **Vendido** y número de pedidos y piezas.
- **Cobro:** efectivo, transferencias confirmadas y transferencias por confirmar (para revisarlas en el banco).
- **Por origen:** venta local y en línea.
- **Piezas vendidas** por tipo (dumplings y gyozas, según el reparto de cada plato) y el resto de productos, y los **más vendidos** (por cantidad, con lo que dejaron).
- **Cancelados** (no cuentan en los totales) y un aviso si quedan pedidos **sin entregar**, que sí están incluidos en los totales.

Qué día cuenta cada pedido: las ventas locales, el día en que se hicieron (se cobran en el momento); los pedidos en línea, el día en que se entregan. Es solo lectura: no cambia nada en la base. La lógica está en `src/lib/cierre/summary.ts`.

### Venta local: pedidos en línea para hoy

Los días que vendes en persona también puedes aceptar pedidos en línea **para hoy** (los dejan encargados y los recogen o los llevas a un punto al terminar). Se controla con un botón en **Pedidos** (y también en **Caja**):

- **Empezar venta local:** pide el lugar donde vendes (opcional, ej. el nombre del bazar), la **zona** con la que se agrupa (Guadalupe, Zac. / Zacatecas, Zac. / Otra) y activa HOY. En la página, "Recoger en la venta local" aparece junto a los puntos de esa ciudad; con "Otra" aparece en el grupo **Otra**, donde también está "Otra ubicación" (así no parece que es de Zacatecas). Mientras esté activa, quien pide en la página ve la opción **"Recoger en la venta local"** (con tu lugar) y el día **"Hoy · Jueves 3 dic"** también para los puntos de siempre (Office Depot, Sam's Club, OXXO). Sin "Otra ubicación" para hoy. El horario no es el de siempre: el mensaje de WhatsApp dice "horario por confirmar".
- **Terminar venta local:** apaga la opción de "hoy" (pide confirmación). Los pedidos ya hechos se conservan. Si se te olvida, se apaga sola al cambiar el día. Volver a empezarla el mismo día la reactiva.
- Los pedidos para hoy entran como pedidos en línea con entrega hoy: aparecen en la **Cocina** bajo "Hoy · …", en **Pedidos** y en el **Cierre del día** de hoy. En el lugar se lee "Recoger en la venta local: …".
- El servidor vuelve a validarlo: si el cliente tenía abierto el pedido cuando terminaste la venta local, no se guarda y la página le pide elegir otro día.

**SQL (una sola vez cada uno, en orden):** Supabase → SQL Editor → pega `supabase/migrations/20261203180000_venta_local.sql` → Run, y después `supabase/migrations/20261203190000_venta_local_zona.sql` → Run (agrega la zona; mientras no lo corras todo funciona igual, solo que la venta local aparece en "Otra"). Crea la tabla `local_sale_days` (una fila por día; solo el personal la escribe y la página pública la lee a través del servidor, sin exponerla). Mientras no lo corras, el botón avisa que falta.

Dónde se editan los textos ("Recoger en la venta local", el aviso del horario, "Hoy"): `entregaVentaLocal` en `src/lib/data/schedule.ts`.

## Dónde se edita cada cosa

- Paleta y fuentes: `tailwind.config.ts` (única fuente de verdad) y `src/app/layout.tsx`.
- Contenido del cliente: `src/lib/data/` (site, products, menu, process, testimonials, faqs, socials).
- Mensaje de WhatsApp y pedido: `src/lib/services/whatsappLink.ts`; estado del pedido en `src/hooks/useOrder.tsx`.
- Menú: `src/lib/data/menu.ts`. Cada producto necesita un `id` único (minúsculas, números y guiones); `npm test` lo verifica.
- Fotos nuevas: ver la sección siguiente.

## Fotos nuevas (paso a paso)

Las fotos viven en `public/productos/`, ordenadas por carpeta:

| Carpeta | Qué lleva |
| --- | --- |
| `public/productos/platos/` | Platos y rollos (hoja "Platos y rollos" del menú) |
| `public/productos/paquetes/` | Paquetes |
| `public/productos/congelados/` | Congelados |
| `public/productos/procesos/` | Fotos de "Cómo lo hacemos" |
| `public/productos/reseñas/` | Fotos de las reseñas |
| `public/brand/` | Logo, mascota e ilustraciones |

**Las del menú** (platos, paquetes, congelados, extras) van **cuadradas de 1000×1000**: el marco del menú es 1:1 y la foto se recorta para llenarlo, así que cuadradas no pierden nada.

1. **Copia la foto** (`.jpg` o `.webp`) a su carpeta. Nombres sin espacios ni acentos, en minúsculas y con guiones (`plato-6-piezas.jpg`).
2. **Simula** (opcional): `npm run optimize:images -- --dry`
3. **Convierte y aligera**: `npm run optimize:images`.
   - Convierte cada `.jpg` a `.webp` con el mismo nombre, lo deja a 1000 px de lado (las reseñas a 1600 px) y **borra el `.jpg`** para que no se suba al repositorio. Si quieres conservarlos: `npm run optimize:images -- --conservar` (guarda aparte los originales que quieras, porque aquí se borran).
   - Por cada foto nueva imprime una línea lista para pegar, por ejemplo `src: "/productos/platos/plato-6-piezas.webp", width: 1000, height: 1000,`.
   - Si ya existe un `.webp` con ese nombre no lo pisa: cámbiale el nombre a la foto nueva o borra el viejo.
4. **Agrégala al código** con esa línea y su `alt` (qué se ve en la foto):
   - Menú: `photos` de la hoja en `src/lib/data/menuSheets.ts`. Se muestran en el orden del arreglo. Si en el recorte se pierde algo importante, agrega `position: "center top"`.
   - "Lo que preparamos": `src/lib/data/products.ts`.
5. **Revisa** antes de subir: `npm test` (avisa si el código apunta a una foto que no existe, por ejemplo después de mover una carpeta, o si el `width`/`height` no coincide con la foto real), `npm run typecheck` y `npm run build`.

Si mueves o renombras una foto, actualiza su `src` en el código: `npm test` dice cuál ruta quedó rota.

## Pendientes

Todo texto faltante está marcado como `[PENDIENTE: …]`:

```bash
grep -rn "PENDIENTE" src/lib/data
```

- Confirmar el número de WhatsApp en `site.whatsappNumber` (`src/lib/data/site.ts`).
- Testimonios: reemplazar por reales aprobados o `site.showTestimonials = false`.
- Fotos de producto: ver "Fotos nuevas (paso a paso)".
- Mapa: `mapsEmbedUrl` y `href` de Maps en `socials.ts`.

## Nota para el sandbox de Claude

`next/font/google` no puede descargar fuentes ahí; usar `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` + `next build --webpack`. En Vercel no hace falta.
