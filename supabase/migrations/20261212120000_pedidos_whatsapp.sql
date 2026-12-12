-- Pedidos de WhatsApp: los que el personal captura a mano en la caja (con nombre, día y lugar de entrega).
-- Se corre una sola vez en Supabase → SQL Editor, después de 20261203120000_pedidos.sql.
-- Agrega el origen 'whatsapp' junto a 'web' y 'caja'. Todo pedido que NO es de caja (web o WhatsApp)
-- debe traer nombre, día y punto de entrega, igual que antes se exigía a los de la web.
-- Los pedidos que ya existen no cambian.

alter table public.orders drop constraint if exists orders_source_check;
alter table public.orders
  add constraint orders_source_check check (source in ('web', 'caja', 'whatsapp'));

alter table public.orders drop constraint if exists web_needs_delivery;
alter table public.orders
  add constraint online_needs_delivery check (
    source = 'caja'
    or (char_length(btrim(coalesce(customer_name, ''))) >= 2 and delivery_day is not null and delivery_point is not null)
  );
