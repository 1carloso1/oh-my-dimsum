-- Programa los avisos de entrega (recordatorio y atrasado): cada 5 minutos Supabase llama a tu página en /api/avisos.
-- NO es una migración: lleva tu dirección y tu secreto, así que se pega a mano en Supabase → SQL Editor (una sola vez).
--
-- Antes:
--   1. Supabase → Database → Extensions: activa "pg_cron" y "pg_net".
--   2. Cambia TU-DOMINIO.com por la dirección real de la página y TU_CRON_SECRET por el mismo valor que pusiste en
--      la variable CRON_SECRET de Vercel.
--
-- (pg_cron trabaja en hora UTC, pero no importa: la página decide la hora en la zona de Zacatecas.)

select cron.schedule(
  'avisos-entregas',
  '*/5 * * * *',
  $$
    select net.http_get(
      url := 'https://TU-DOMINIO.com/api/avisos',
      headers := jsonb_build_object('Authorization', 'Bearer TU_CRON_SECRET'),
      timeout_milliseconds := 20000
    );
  $$
);

-- Para revisar que corre (las últimas respuestas de tu página; debe verse status_code 200):
--   select id, status_code, content, created from net._http_response order by created desc limit 5;
-- Para ver las ejecuciones del cron:
--   select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
-- Para apagarlo:
--   select cron.unschedule('avisos-entregas');
