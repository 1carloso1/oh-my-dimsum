-- ============================================================================
-- Oh My Dimsum! — Fase 3a: pedidos, folio por día y reglas de acceso
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO este archivo → Run.
-- Después (una sola vez) dar de alta a quien podrá ver los pedidos:
--
--     insert into public.staff (email) values ('tu-correo@ejemplo.com');
--
-- Principios:
--  * Nadie sin sesión puede leer ni escribir pedidos.
--  * Los pedidos NUNCA se crean directo desde el navegador: los crea el servidor de la página
--    con la función create_order (solo la puede ejecutar la llave de servicio), que calcula el total.
--  * El personal (tabla `staff`) puede ver pedidos y cambiar su estado y pago, nada más.
-- ============================================================================

-- ───────── Quién es personal ─────────
-- Correos con acceso a los datos. Sin políticas: nadie la lee ni la edita desde la API.
create table public.staff (
  email text primary key check (email = lower(email))
);
alter table public.staff enable row level security;
revoke all on table public.staff from anon, authenticated;

-- ¿La sesión actual es de alguien del personal? (compara el correo del token con `staff`)
create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s
    where s.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- ───────── Pedidos ─────────
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  -- Día del pedido en hora de Zacatecas (el folio se reinicia cada día)
  order_date date not null default ((now() at time zone 'America/Mexico_City')::date),
  number int not null check (number > 0),
  source text not null check (source in ('web', 'caja')),
  status text not null default 'nueva'
    check (status in ('nueva', 'preparando', 'lista', 'entregada', 'cancelada')),
  payment_method text not null check (payment_method in ('efectivo', 'transferencia')),
  payment_status text not null default 'pendiente' check (payment_status in ('pendiente', 'confirmado')),
  -- Solo efectivo: lo que entregó el cliente (para calcular el cambio)
  cash_received int check (cash_received >= 0),
  total int not null check (total >= 0),
  customer_name text check (char_length(customer_name) <= 60),
  note text check (char_length(note) <= 300),
  -- Entrega (pedidos de la web)
  delivery_day date,
  -- Texto ya armado, ej. "Sam's Club (Guadalupe, Zac.)" u "Otra ubicación: Calle Hidalgo 12"
  delivery_point text check (char_length(delivery_point) <= 200),
  delivery_is_other boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_date, number),
  constraint cash_only_in_cash check (cash_received is null or payment_method = 'efectivo'),
  constraint cash_covers_total check (cash_received is null or cash_received >= total),
  -- Un pedido de la web siempre trae nombre, día y punto de entrega
  constraint web_needs_delivery check (
    source <> 'web'
    or (char_length(btrim(coalesce(customer_name, ''))) >= 2 and delivery_day is not null and delivery_point is not null)
  )
);
create index orders_status_idx on public.orders (status) where status in ('nueva', 'preparando', 'lista');
create index orders_created_idx on public.orders (created_at desc);

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger orders_touch_updated_at before update on public.orders
  for each row execute function public.touch_updated_at();

-- ───────── Productos de cada pedido ─────────
-- Se guarda el nombre y el precio del momento: si el menú cambia, los pedidos viejos no.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  item_id text not null check (char_length(item_id) <= 60),
  name_snapshot text not null check (char_length(name_snapshot) <= 120),
  price_snapshot int not null check (price_snapshot >= 0),
  quantity int not null check (quantity between 1 and 99),
  -- Reparto de piezas, ej. {"dumpling": 3, "gyoza": 3}
  split jsonb check (split is null or jsonb_typeof(split) = 'object')
);
create index order_items_order_idx on public.order_items (order_id);

-- ───────── Folio por día ─────────
-- Una fila por día con el último número usado. Se incrementa dentro de create_order, que bloquea la fila:
-- dos pedidos al mismo tiempo nunca reciben el mismo número.
create table public.order_counters (
  order_date date primary key,
  last_number int not null
);
alter table public.order_counters enable row level security;
revoke all on table public.order_counters from anon, authenticated;

-- ───────── Agotado hoy ─────────
-- Productos que se marcan como no disponibles. Sin fila = disponible. Lo puede leer cualquiera (la página
-- lo necesita) y solo lo modifica el personal.
create table public.item_availability (
  item_id text primary key check (char_length(item_id) <= 60),
  available boolean not null default true,
  updated_at timestamptz not null default now()
);
create trigger item_availability_touch_updated_at before update on public.item_availability
  for each row execute function public.touch_updated_at();

-- ───────── Crear un pedido (solo desde el servidor) ─────────
-- p_items: [{"id": "gd-6", "name": "Plato de 6 piezas", "price": 125, "quantity": 2, "split": {"dumpling": 3, "gyoza": 3}}]
-- El servidor de la página toma id, nombre y precio del menú (nunca del navegador); aquí se calcula el total.
create function public.create_order(
  p_source text,
  p_payment_method text,
  p_customer_name text,
  p_note text,
  p_delivery_day date,
  p_delivery_point text,
  p_delivery_is_other boolean,
  p_cash_received int,
  p_items jsonb
)
returns table (out_id uuid, out_date date, out_number int, out_total int)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_date date := (now() at time zone 'America/Mexico_City')::date;
  v_number int;
  v_total int;
  v_id uuid;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no tiene productos';
  end if;

  select coalesce(sum((i ->> 'price')::int * (i ->> 'quantity')::int), 0)
    into v_total
    from jsonb_array_elements(p_items) as i;

  insert into public.order_counters as c (order_date, last_number)
    values (v_date, 1)
    on conflict (order_date) do update set last_number = c.last_number + 1
    returning c.last_number into v_number;

  insert into public.orders (
    order_date, number, source, payment_method, total, customer_name, note,
    delivery_day, delivery_point, delivery_is_other, cash_received
  ) values (
    v_date, v_number, p_source, p_payment_method, v_total, nullif(btrim(p_customer_name), ''), nullif(btrim(p_note), ''),
    p_delivery_day, p_delivery_point, coalesce(p_delivery_is_other, false), p_cash_received
  ) returning id into v_id;

  insert into public.order_items (order_id, item_id, name_snapshot, price_snapshot, quantity, split)
    select v_id, i ->> 'id', i ->> 'name', (i ->> 'price')::int, (i ->> 'quantity')::int, i -> 'split'
    from jsonb_array_elements(p_items) as i;

  return query select v_id, v_date, v_number, v_total;
end;
$$;
revoke all on function public.create_order(text, text, text, text, date, text, boolean, int, jsonb)
  from public, anon, authenticated;
grant execute on function public.create_order(text, text, text, text, date, text, boolean, int, jsonb) to service_role;

-- ───────── Quién puede qué ─────────
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.item_availability enable row level security;

-- Se parte de cero: ni siquiera los permisos que Supabase da por defecto.
revoke all on table public.orders, public.order_items, public.item_availability from anon, authenticated;

-- Personal: ve todos los pedidos y solo puede cambiar estado, pago, efectivo recibido y nota.
-- No puede crear pedidos, cambiar totales ni borrar nada (para cancelar se usa el estado "cancelada").
grant select on public.orders, public.order_items to authenticated;
grant update (status, payment_status, cash_received, note) on public.orders to authenticated;

create policy orders_staff_select on public.orders for select to authenticated using (public.is_staff());
create policy orders_staff_update on public.orders for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy order_items_staff_select on public.order_items for select to authenticated using (public.is_staff());

-- Agotado hoy: lectura pública, escritura solo del personal.
grant select on public.item_availability to anon, authenticated;
grant insert, update on public.item_availability to authenticated;
create policy availability_read on public.item_availability for select to anon, authenticated using (true);
create policy availability_staff_insert on public.item_availability for insert to authenticated
  with check (public.is_staff());
create policy availability_staff_update on public.item_availability for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- La llave de servicio (solo del servidor de la página) puede todo.
grant all on all tables in schema public to service_role;

-- ───────── Tiempo real (para la cocina) ─────────
-- Los cambios llegan solo a quien tiene permiso de leer (las políticas de arriba también aplican aquí).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.orders, public.order_items;
  end if;
end;
$$;
