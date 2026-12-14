-- ═══════════════════════════════════════════════════════════════════════════
-- Menú en la base de datos: hojas (pestañas), categorías y productos.
-- Correr UNA vez en Supabase → SQL Editor (si se corre otra vez no pasa nada: no cambia lo que ya editaste).
--
-- Cada hoja, categoría y producto tiene un estado:
--   disponible → se ve y se puede pedir.
--   agotado    → se ve con la etiqueta "Agotado" y no se puede agregar (página ni caja).
--                Con sold_out_until (un día) se reactiva solo al pasar ese día; sin él, hasta que lo regreses a disponible.
--   oculto     → no se ve ni se puede pedir.
-- Un producto hereda el estado de su categoría y de su hoja (si la categoría está oculta, sus productos también).
--
-- Los precios que se cobran SIEMPRE salen de estas tablas (el servidor los lee; el navegador nunca manda precios).
-- Los pedidos ya hechos guardan el nombre y precio del momento, así que cambiar el menú no los altera.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.menu_sheets (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  label text not null check (char_length(label) between 1 and 40),
  position int not null default 0,
  status text not null default 'disponible' check (status in ('disponible', 'agotado', 'oculto')),
  sold_out_until date,
  updated_at timestamptz not null default now()
);

create table if not exists public.menu_categories (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  sheet_id text not null references public.menu_sheets (id) on update cascade on delete restrict,
  title text not null check (char_length(title) between 1 and 80),
  tone text not null default 'outline' check (tone in ('blush', 'coral', 'cream', 'outline', 'ice')),
  description text not null default '' check (char_length(description) <= 400),
  position int not null default 0,
  status text not null default 'disponible' check (status in ('disponible', 'agotado', 'oculto')),
  sold_out_until date,
  updated_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  category_id text not null references public.menu_categories (id) on update cascade on delete restrict,
  name text not null check (char_length(name) between 1 and 100),
  description text not null default '' check (char_length(description) <= 300),
  price int not null check (price > 0 and price <= 100000),
  -- Piezas de gyoza/dumpling que se reparten (platos y paquetes). Vacío = se agrega directo.
  pieces int check (pieces between 1 and 100),
  position int not null default 0,
  status text not null default 'disponible' check (status in ('disponible', 'agotado', 'oculto')),
  sold_out_until date,
  updated_at timestamptz not null default now()
);

create index if not exists menu_categories_sheet_idx on public.menu_categories (sheet_id);
create index if not exists menu_items_category_idx on public.menu_items (category_id);

drop trigger if exists menu_sheets_touch on public.menu_sheets;
create trigger menu_sheets_touch before update on public.menu_sheets
  for each row execute function public.touch_updated_at();
drop trigger if exists menu_categories_touch on public.menu_categories;
create trigger menu_categories_touch before update on public.menu_categories
  for each row execute function public.touch_updated_at();
drop trigger if exists menu_items_touch on public.menu_items;
create trigger menu_items_touch before update on public.menu_items
  for each row execute function public.touch_updated_at();

-- ───────── Quién puede qué ─────────
-- Sin acceso público: la página lee el menú desde el servidor (llave de servicio). El personal con sesión puede
-- ver y editar; sin sesión no se lee ni se escribe nada.
alter table public.menu_sheets enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;

revoke all on table public.menu_sheets, public.menu_categories, public.menu_items from anon, authenticated;
grant select, insert, update, delete on public.menu_sheets, public.menu_categories, public.menu_items to authenticated;

drop policy if exists menu_sheets_staff on public.menu_sheets;
create policy menu_sheets_staff on public.menu_sheets for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists menu_categories_staff on public.menu_categories;
create policy menu_categories_staff on public.menu_categories for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists menu_items_staff on public.menu_items;
create policy menu_items_staff on public.menu_items for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

grant all on public.menu_sheets, public.menu_categories, public.menu_items to service_role;

-- ───────── Vista para mirar el menú completo en el Table Editor ─────────
-- Una fila por producto, con el nombre de su categoría y hoja y el estado real HOY (hora de Zacatecas).
create or replace view public.menu_resumen with (security_invoker = true) as
select
  s.position as hoja_orden,
  s.label as hoja,
  c.title as categoria,
  i.id,
  i.name as producto,
  i.price as precio,
  i.status as estado,
  i.sold_out_until as agotado_hasta,
  case
    when 'oculto' in (s.status, c.status, i.status) then 'oculto'
    when 'agotado' in (
      case when s.status = 'agotado' and (s.sold_out_until is null or s.sold_out_until >= (now() at time zone 'America/Mexico_City')::date) then 'agotado' end,
      case when c.status = 'agotado' and (c.sold_out_until is null or c.sold_out_until >= (now() at time zone 'America/Mexico_City')::date) then 'agotado' end,
      case when i.status = 'agotado' and (i.sold_out_until is null or i.sold_out_until >= (now() at time zone 'America/Mexico_City')::date) then 'agotado' end
    ) then 'agotado'
    else 'disponible'
  end as estado_hoy
from public.menu_items i
join public.menu_categories c on c.id = i.category_id
join public.menu_sheets s on s.id = c.sheet_id
order by s.position, c.position, i.position;
grant select on public.menu_resumen to authenticated, service_role;

-- ───────── Menú actual (los mismos ids y precios que ya usa la página) ─────────
-- Si algún día vuelves a correr este archivo no se pisa nada: solo agrega lo que falte.
insert into public.menu_sheets (id, label, position) values
  ('platos', 'Platos y rollos', 10),
  ('paquetes', 'Paquetes', 20),
  ('congelados', 'Congelados', 30),
  ('extras', 'Extras', 40)
on conflict (id) do nothing;

insert into public.menu_categories (id, sheet_id, title, tone, description, position) values
  ('gyozas-dumplings', 'platos', 'Gyozas y dumplings', 'blush', 'Rellenos de carne de puerco con verduras (calabaza, zanahoria, apio y cebollín). Cada plato incluye una porción de salsa de soya picante y una porción de ensalada de verduras.', 10),
  ('rollos', 'platos', 'Nuestros rollos', 'coral', 'Rollitos primavera rellenos de ensalada de verduras (calabaza, zanahoria, apio, cebolla morada, repollo y poro).', 20),
  ('paquetes-rollitos', 'paquetes', 'Paquetes de rollitos primavera', 'cream', 'Gyozas y dumplings rellenos de carne de puerco con verduras, y rollitos primavera rellenos de ensalada de verduras. Cada paquete incluye una porción de salsa de soya picante y una porción de ensalada de verduras.', 10),
  ('paquetes-arroz', 'paquetes', 'Paquetes de arroz', 'cream', 'Gyozas y dumplings rellenos de carne de puerco con verduras. Cada paquete incluye una porción de salsa de soya picante y una porción de ensalada de verduras.', 20),
  ('congelados', 'congelados', 'Congelados', 'ice', '', 10),
  ('extras', 'extras', 'Extras', 'outline', '', 10)
on conflict (id) do nothing;

insert into public.menu_items (id, category_id, name, description, price, pieces, position) values
  ('gd-6', 'gyozas-dumplings', 'Plato de 6 piezas', '', 125, 6, 10),
  ('gd-8', 'gyozas-dumplings', 'Plato de 8 piezas', '', 175, 8, 20),
  ('gd-12', 'gyozas-dumplings', 'Plato de 12 piezas', '', 235, 12, 30),
  ('rp-1', 'rollos', 'Rollo primavera (1 pza.)', '', 35, null, 10),
  ('rp-3', 'rollos', 'Rollo primavera (3 pzas.)', '', 90, null, 20),
  ('rp-5', 'rollos', 'Rollo primavera (5 pzas.)', '', 160, null, 30),
  ('pq-6', 'paquetes-rollitos', '6 gyozas/dumplings y 1 rollo primavera', '', 155, 6, 10),
  ('pq-8', 'paquetes-rollitos', '8 gyozas/dumplings y 2 rollos primavera', '', 240, 8, 20),
  ('pq-12', 'paquetes-rollitos', '12 gyozas/dumplings y 3 rollos primavera', '', 325, 12, 30),
  ('pa-6', 'paquetes-arroz', '6 gyozas/dumplings y 1 porción de arroz', '', 140, 6, 10),
  ('pa-8', 'paquetes-arroz', '8 gyozas/dumplings y 1 porción de arroz', '', 190, 8, 20),
  ('pa-12', 'paquetes-arroz', '12 gyozas/dumplings y 2 porciones de arroz', '', 265, 12, 30),
  ('co-10', 'congelados', '10 gyozas/dumplings', '', 125, null, 10),
  ('co-20', 'congelados', '20 gyozas/dumplings', '', 240, null, 20),
  ('co-30', 'congelados', '30 gyozas/dumplings', '', 345, null, 30),
  ('ex-pieza', 'extras', '1 pieza de gyoza/dumpling', '', 25, 1, 10),
  ('ex-verduras', 'extras', 'Porción extra de verduras', 'Ensalada de calabaza, zanahoria, apio, cebolla morada, repollo y poro, frita y sazonada con salsa de soya y vinagre de arroz.', 20, null, 20),
  ('ex-arroz', 'extras', 'Porción extra de arroz', 'Arroz blanco al vapor.', 20, null, 30),
  ('ex-salsa', 'extras', 'Porción extra de salsa', 'Salsa de soya con salsa macha, limón y rebanadas de chile serrano.', 10, null, 40)
on conflict (id) do nothing;
