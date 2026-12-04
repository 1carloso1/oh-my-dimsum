-- Venta local: zona donde se agrupa (Guadalupe, Zacatecas…) para mostrarla junto a los puntos de esa ciudad.
-- Se corre una sola vez en Supabase → SQL Editor, después de 20261203180000_venta_local.sql.
-- Vacío = "Otra". Las zonas válidas las define src/lib/data/schedule.ts; el servidor descarta cualquier otro valor.

alter table public.local_sale_days
  add column if not exists city text check (city is null or char_length(city) <= 80);
