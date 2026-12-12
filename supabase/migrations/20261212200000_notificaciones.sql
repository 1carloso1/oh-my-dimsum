-- Notificaciones push del panel (pedido nuevo, recordatorio de entrega, atrasado).
-- Se corre una sola vez en Supabase → SQL Editor.
--
--  · push_subscriptions: un teléfono o computadora del personal que activó los avisos (la llave que da el navegador).
--  · push_log: qué avisos programados ya se mandaron (para no repetirlos cada vez que corre el cron).
--
-- Quien tiene sesión del personal puede dar de alta y quitar SUS dispositivos desde el panel. El envío y la bitácora los
-- hace solo el servidor de la página (llave de servicio); nadie más lee estas tablas.

create table if not exists public.push_subscriptions (
  endpoint text primary key check (char_length(endpoint) between 20 and 1000),
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth text not null check (char_length(auth) between 8 and 100),
  user_email text check (user_email is null or char_length(user_email) <= 200),
  created_at timestamptz not null default now()
);

create table if not exists public.push_log (
  key text primary key check (char_length(key) <= 200),
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;
alter table public.push_log enable row level security;

revoke all on table public.push_subscriptions, public.push_log from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

create policy push_subscriptions_staff_all on public.push_subscriptions for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- push_log: sin políticas ni permisos para sesiones; solo la llave de servicio.
grant all on public.push_subscriptions, public.push_log to service_role;
