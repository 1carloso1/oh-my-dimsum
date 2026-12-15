# Menú en la base de datos

El menú (hojas/pestañas, categorías y productos, con nombres, textos, precios y orden) vive en Supabase, en las tablas
`menu_sheets`, `menu_categories` y `menu_items`. De ahí lo leen la **página**, el **servidor de pedidos** y la **caja**.

- **Los precios que se cobran salen siempre de la base de datos**, leídos en el servidor. El navegador nunca manda precios.
- Los pedidos ya hechos guardan el nombre y precio del momento: cambiar el menú no los altera.
- Las **fotos** de cada hoja siguen en `src/lib/data/menuSheets.ts` (se unen por el `id` de la hoja).
- Los tipos de pieza (dumpling/gyoza) siguen en `src/lib/data/pieceTypes.ts`.
- `src/lib/data/menu.ts` y `menuSheets.ts` quedan como **respaldo**: si las tablas aún no existen o la base no responde, la
  página muestra ese menú (todo disponible). Ya no son la fuente principal: **editar `menu.ts` no cambia lo que se ve** una vez
  creadas las tablas.

## Instalarlo (una sola vez)

En Supabase → SQL Editor, pegar y correr `supabase/migrations/20261213120000_menu.sql`. Crea las tablas con el menú actual
(mismos ids y precios). Si se corre otra vez no pasa nada: no pisa lo que ya editaste.

## Estados

Cada hoja, categoría y producto tiene `status`:

| status | En la página | En la caja | Al enviar un pedido |
|---|---|---|---|
| `disponible` | normal | normal | se acepta |
| `agotado` | se ve con la etiqueta **Agotado** y el + desactivado | igual | se rechaza con aviso |
| `oculto` | no se ve | no se ve | se rechaza ("ya no está en el menú") |

Un producto hereda el estado de su categoría y de su hoja: si la categoría está `agotado`, todos sus productos aparecen
agotados; si está `oculta`, desaparecen. Una categoría u hoja sin nada visible no se muestra.

**Agotado solo por hoy:** pon también `sold_out_until` con la fecha de hoy. Pasando ese día (hora de Zacatecas, a la
medianoche) se reactiva solo. Sin `sold_out_until`, queda agotado hasta que lo regreses a `disponible`.

## Editar desde el panel (Panel → Menú)

En `/panel` hay cuatro pestañas: **Pedidos, Menú, Horarios y Cierre**. En **Menú** puedes, sin tocar SQL:

- **Cambiar el estado** de un producto, una categoría o una pestaña con el selector: *Disponible*, *Agotado hoy* (se reactiva
  solo a la medianoche), *Agotado (hasta avisar)* u *Oculto*.
- **Editar** nombre, precio (pesos enteros), descripción y, en platos y paquetes, las piezas.
- **Agregar** productos, categorías (con su color) y pestañas nuevas.
- **Subir y bajar** el orden de productos, categorías y pestañas (botones dentro de *Editar*).
- **Borrar** un producto (con confirmación). Los pedidos ya hechos no cambian. Si solo es temporal, mejor *Oculto*.
- **Borrar una categoría o una pestaña** (dentro de su «Editar»): la confirmación dice cuántos productos (y categorías) se van con ella. Los pedidos ya hechos no cambian porque guardan su propio nombre y precio. Si solo es temporal, mejor *Oculto*.

Los cambios se guardan al momento; la página pública los muestra en menos de un minuto y la caja y los pedidos al instante.
Las categorías y pestañas no se borran (se ocultan). Una pestaña nueva usa la mascota como foto hasta que se agregue una en
`src/lib/data/menuSheets.ts` con el mismo `id`.

## Cambiar cosas desde Supabase (alternativa con SQL)

Table Editor → tabla `menu_items` → editar la celda `status` (o `price`, `name`, `description`). Para ver todo junto y con
nombres legibles, abre la vista **`menu_resumen`** (muestra hoja, categoría, producto, precio y el estado real de hoy).
La página se actualiza sola en máximo 1 minuto; los pedidos y la caja leen el cambio al instante.

O con SQL Editor:

```sql
-- Agotar un producto SOLO HOY (se reactiva mañana solo)
update public.menu_items
set status = 'agotado', sold_out_until = (now() at time zone 'America/Mexico_City')::date
where id = 'gd-12';

-- Agotarlo hasta nuevo aviso
update public.menu_items set status = 'agotado', sold_out_until = null where id = 'gd-12';

-- Volver a ponerlo disponible
update public.menu_items set status = 'disponible', sold_out_until = null where id = 'gd-12';

-- Ocultar / mostrar un producto
update public.menu_items set status = 'oculto' where id = 'ex-arroz';
update public.menu_items set status = 'disponible' where id = 'ex-arroz';

-- Agotar una categoría completa (todos sus productos) o una hoja completa
update public.menu_categories set status = 'agotado' where id = 'rollos';
update public.menu_sheets set status = 'oculto' where id = 'congelados';

-- Cambiar un precio
update public.menu_items set price = 130 where id = 'gd-6';

-- Cambiar texto / descripción de un producto
update public.menu_items set name = 'Plato de 6 piezas', description = 'Texto nuevo' where id = 'gd-6';

-- Agregar un producto nuevo (id en minúsculas, sin espacios; position define el orden dentro de su categoría)
insert into public.menu_items (id, category_id, name, description, price, position)
values ('ex-nuevo', 'extras', 'Extra nuevo', '', 15, 50);
```

Ids de categorías: `gyozas-dumplings`, `rollos`, `paquetes-rollitos`, `paquetes-arroz`, `congelados`, `extras`.
Ids de hojas: `platos`, `paquetes`, `congelados`, `extras`.

### Campos

- `price`: pesos enteros (mayor a 0).
- `pieces`: solo platos y paquetes (cuántas piezas se reparten entre dumpling y gyoza). Vacío = se agrega directo.
  Si le pones `pieces` a un producto nuevo, el cliente verá el selector de piezas.
- `position`: orden (menor primero). Los ids existentes usan 10, 20, 30… para poder insertar en medio.
- `tone` (categorías): `blush`, `coral`, `cream`, `outline` o `ice` (color del recuadro).

## Si algo falla

- **Tablas sin crear** o **vacías**: la página y los pedidos usan el menú del código (todo disponible, precios de `menu.ts`).
- **La base no responde**: la página muestra el menú del código; el servidor de pedidos y la caja **no adivinan** y avisan
  ("No pudimos cargar el menú"). El cliente puede mandar su pedido directo por WhatsApp.
- Una fila con datos inválidos (precio no entero, estado desconocido…) se ignora en vez de publicarse.

## Para el que mantiene el código

- Lectura: `src/lib/menu/` (`read.ts` valida filas, `build.ts` aplica estados, `load.ts` decide el respaldo, `server.ts` lo
  conecta a Supabase). En el navegador: `MenuProvider` / `useMenu` (`src/hooks/useMenu.tsx`).
- Validación de pedidos: `api/pedidos` y la acción de la caja leen el menú con `loadMenuStrict()` y pasan los productos
  vigentes y los agotados a `createWebOrder` / `createCajaSale`.
- La prueba `src/lib/db/menu.migration.test.ts` compara lo que carga el SQL con `menu.ts`/`menuSheets.ts`: si algún día
  editas el respaldo, actualiza también el seed del SQL (o ajusta esa prueba).
- La tabla antigua `item_availability` (“agotado hoy” por id) ya no se consulta: su lugar lo tomó `menu_items.status`.

## Color de cada categoría

Cada categoría tiene su propio color de recuadro (Rosa, Coral, Crema, Blanco con borde, Azul cielo). En Administración → Menú →
«Editar categoría» se elige viendo las muestras; al agregar una categoría nueva también. En el panel la tarjeta de la categoría
lleva una franja de ese color para reconocerla de un vistazo.

## Pantallas del personal (nombres y marco común)

- Los nombres de las pantallas viven en un solo lugar: `src/lib/staffAreas.ts` (hoy: Administración, Caja, Cocina). Cambiar el
  nombre ahí lo cambia en el Inicio, en la barra de arriba y en el título.
- Administración, Caja y Cocina comparten la barra de arriba (`src/components/staff/StaffTopBar.tsx`: nombre, correo, Inicio y
  Cerrar sesión) y las pestañas (`SectionTabs.tsx`). Cada una tiene su `layout.tsx` (revisa la sesión) y su `loading.tsx`
  (esqueleto instantáneo mientras llega la pantalla).
- La pestaña que se toca se marca al instante; la consulta de la sesión (`getStaffUser`) se hace una sola vez por solicitud.

## Rellenos (puerco, res a futuro…)

- Se administran en **Administración → Menú → Rellenos**: cada relleno tiene estado (Disponible, Agotado hoy, Agotado hasta avisar, Oculto), nombre, descripción y orden; se pueden agregar y borrar. La **res** viene *oculta* desde el SQL: se activa ahí cuando la empieces a vender.
- **Con un solo relleno visible no se le pregunta nada al cliente**: el pedido se ve y se guarda igual que siempre. En cuanto hay **dos o más visibles**, cada plato, paquete o pieza suelta pide elegir el relleno **de cada tipo de pieza**: primero se reparte gyoza/dumpling y luego, de los N dumplings, cuántos son de puerco y cuántos de res, y lo mismo con las M gyozas («3 dumplings de res y 3 gyozas de puerco»). Así cocina sabe exactamente qué preparar. Un relleno agotado se ve con su etiqueta pero no se puede elegir.
- El servidor (página, caja y pedidos de WhatsApp capturados en caja) valida el relleno igual que el reparto de gyoza/dumpling; un relleno agotado u oculto se rechaza con un mensaje claro.
- En el pedido el relleno se guarda **por su nombre del momento** (`order_items.fillings`, ej. `{"dumpling|Puerco": 3, "gyoza|Res": 3}`: tipo de pieza, «|» y relleno; no necesita SQL nuevo porque la columna acepta cualquier objeto). Los pedidos de prueba anteriores, que guardaban solo `{"Puerco": 4}`, se siguen leyendo, igual que el nombre y precio del producto: si luego renombras o borras un relleno, los pedidos viejos se leen igual. Por eso dos rellenos no pueden llamarse igual.
- Se ve en cocina (por pieza y en «Total por preparar», con el desglose por relleno dentro de cada tipo: «15 dumplings · 12 de puerco · 3 de res»), en el historial y el panel de pedidos, en la caja, en el mensaje de WhatsApp, en «Por preparar» y en el cierre del día.
- Orden para actualizar: **primero** correr `supabase/migrations/20261215120000_rellenos.sql` en Supabase → SQL Editor, **después** subir la versión nueva. (Si se sube antes, la página y las pantallas del personal siguen funcionando —la columna nueva se pide con reintento— pero el editor de rellenos avisa que falta el SQL.)
- Los nombres de los rellenos de respaldo (cuando la base no tiene la tabla) están en `src/lib/data/fillings.ts`.
