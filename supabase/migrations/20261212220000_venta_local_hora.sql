-- Hora final de la venta local: "hasta qué hora vendes hoy". Se corre una sola vez en Supabase → SQL Editor,
-- después de 20261203180000_venta_local.sql.
--
-- La página le dice al cliente "Recoge hoy hasta las 8:00 pm" y los avisos del panel (recordatorio 30 min antes y
-- atrasado) cuentan los pedidos de hoy contra esta hora. Vacía = "horario por confirmar" y sin avisos, como antes.

alter table public.local_sale_days add column if not exists ends_at time;
