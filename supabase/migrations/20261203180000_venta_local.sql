-- Venta local: los días en que se vende en persona se pueden aceptar pedidos en línea "para hoy"
-- (recoger en la venta o entregar en un punto al terminar). Se corre una sola vez en Supabase → SQL Editor,
-- después de 20261203120000_pedidos.sql.
--
-- Una fila por día: `ended_at` vacío = la venta local está activa. Al cambiar el día deja de valer sola
-- (la página solo mira la fila de hoy). La escribe el personal desde el panel; la página pública la lee a
-- través del servidor (llave de servicio), así que la tabla no se expone a visitantes.

create table if not exists public.local_sale_days (
  day date primary key,
  -- Lugar donde se vende (opcional); se le muestra al cliente en "Recoger en la venta local".
  place text check (place is null or char_length(place) <= 80),
  started_by text check (started_by is null or char_length(started_by) <= 200),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

alter table public.local_sale_days enable row level security;

-- Se parte de cero y solo el personal lee y escribe. No se borra nada: terminar la venta llena `ended_at`.
revoke all on table public.local_sale_days from anon, authenticated;
grant select, insert, update on public.local_sale_days to authenticated;

create policy local_sale_staff_select on public.local_sale_days for select to authenticated
  using (public.is_staff());
create policy local_sale_staff_insert on public.local_sale_days for insert to authenticated
  with check (public.is_staff());
create policy local_sale_staff_update on public.local_sale_days for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- La llave de servicio (solo del servidor de la página) puede todo.
grant all on public.local_sale_days to service_role;
