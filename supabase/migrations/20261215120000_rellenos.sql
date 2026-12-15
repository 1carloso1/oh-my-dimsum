-- ═══════════════════════════════════════════════════════════════════════════
-- Rellenos de gyozas y dumplings (puerco, res a futuro…) administrables desde el panel.
-- Correr UNA vez en Supabase → SQL Editor, ANTES de subir la versión nueva de la página
-- (si se corre otra vez no pasa nada: no cambia lo que ya editaste).
--
-- Cada relleno tiene un estado, igual que los productos del menú:
--   disponible → se puede elegir.
--   agotado    → se ve con la etiqueta "Agotado" y no se puede elegir (con sold_out_until se reactiva solo al pasar ese día).
--   oculto     → no se ve ni se puede elegir.
-- Con UN solo relleno visible no se le pregunta nada al cliente. Con dos o más, cada plato o paquete pide elegir
-- (y se puede repartir, ej. 4 de puerco y 2 de res).
--
-- Requiere haber corrido antes el SQL de pedidos y el del menú.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.menu_fillings (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  name text not null check (char_length(name) between 1 and 40),
  description text not null default '' check (char_length(description) <= 200),
  position int not null default 0,
  status text not null default 'disponible' check (status in ('disponible', 'agotado', 'oculto')),
  sold_out_until date,
  updated_at timestamptz not null default now()
);

drop trigger if exists menu_fillings_touch on public.menu_fillings;
create trigger menu_fillings_touch before update on public.menu_fillings
  for each row execute function public.touch_updated_at();

-- Sin acceso público: la página lee los rellenos desde el servidor (llave de servicio). El personal con sesión puede
-- ver y editar.
alter table public.menu_fillings enable row level security;
revoke all on table public.menu_fillings from anon, authenticated;
grant select, insert, update, delete on public.menu_fillings to authenticated;
drop policy if exists menu_fillings_staff on public.menu_fillings;
create policy menu_fillings_staff on public.menu_fillings for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
grant all on public.menu_fillings to service_role;

-- Rellenos actuales. La res queda OCULTA: se activa desde el panel cuando la empieces a vender.
insert into public.menu_fillings (id, name, description, position, status) values
  ('puerco', 'Puerco', 'Carne de puerco con calabaza, zanahoria, apio y cebollín.', 10, 'disponible'),
  ('res', 'Res', 'Carne de res con calabaza, zanahoria, apio y cebollín.', 20, 'oculto')
on conflict (id) do nothing;

-- ───────── Relleno de cada producto del pedido ─────────
-- Se guarda con el NOMBRE del momento (igual que el nombre y precio del producto): si luego cambias o borras un
-- relleno, los pedidos viejos se siguen leyendo igual. Ej. {"Puerco": 4, "Res": 2}. Vacío = sin relleno elegido
-- (pedidos anteriores, o cuando solo había un relleno).
alter table public.order_items
  add column if not exists fillings jsonb check (fillings is null or jsonb_typeof(fillings) = 'object');

-- Mismo create_order de siempre, ahora también guarda el relleno de cada línea.
-- p_items: [{"id": "gd-6", "name": "Plato de 6 piezas", "price": 125, "quantity": 2,
--            "split": {"dumpling": 3, "gyoza": 3}, "fillings": {"Puerco": 4, "Res": 2}}]
create or replace function public.create_order(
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

  insert into public.order_items (order_id, item_id, name_snapshot, price_snapshot, quantity, split, fillings)
    select v_id, i ->> 'id', i ->> 'name', (i ->> 'price')::int, (i ->> 'quantity')::int, i -> 'split', i -> 'fillings'
    from jsonb_array_elements(p_items) as i;

  return query select v_id, v_date, v_number, v_total;
end;
$$;
revoke all on function public.create_order(text, text, text, text, date, text, boolean, int, jsonb)
  from public, anon, authenticated;
grant execute on function public.create_order(text, text, text, text, date, text, boolean, int, jsonb) to service_role;
