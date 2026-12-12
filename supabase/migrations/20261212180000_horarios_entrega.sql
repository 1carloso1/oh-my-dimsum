-- Horarios de entrega por punto, editables desde el panel (Panel → Horarios).
-- Se corre una sola vez en Supabase → SQL Editor, después de 20261203120000_pedidos.sql.
--
--  · delivery_point_times: la hora de SIEMPRE de cada punto (ej. Office Depot a las 15:00).
--  · delivery_day_times:   ajuste para UNA fecha concreta (ej. el jueves 17 dic, OXXO a las 18:00).
--
-- Sin hora capturada, la página sigue mostrando el horario general de src/lib/data/schedule.ts ("3 a 5 pm").
-- `point_id` es el id del punto en schedule.ts (ej. "guadalupe-zac-sam-s-club"); el servidor descarta cualquier otro.
-- La página pública las lee a través del servidor (llave de servicio): las tablas no se exponen a visitantes.

create table if not exists public.delivery_point_times (
  point_id text primary key check (char_length(point_id) <= 80),
  at time not null,
  updated_by text check (updated_by is null or char_length(updated_by) <= 200),
  updated_at timestamptz not null default now()
);

create table if not exists public.delivery_day_times (
  day date not null,
  point_id text not null check (char_length(point_id) <= 80),
  at time not null,
  updated_by text check (updated_by is null or char_length(updated_by) <= 200),
  updated_at timestamptz not null default now(),
  primary key (day, point_id)
);

alter table public.delivery_point_times enable row level security;
alter table public.delivery_day_times enable row level security;

-- Se parte de cero: solo el personal lee y escribe. Quitar un horario sí se permite (vuelve al de siempre).
revoke all on table public.delivery_point_times, public.delivery_day_times from anon, authenticated;
grant select, insert, update, delete on public.delivery_point_times, public.delivery_day_times to authenticated;

create policy point_times_staff_all on public.delivery_point_times for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy day_times_staff_all on public.delivery_day_times for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- La llave de servicio (solo del servidor de la página) puede todo.
grant all on public.delivery_point_times, public.delivery_day_times to service_role;
