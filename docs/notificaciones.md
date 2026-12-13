# Notificaciones del panel

Avisos del sistema (como los de WhatsApp) en el teléfono o la computadora del personal:

| Aviso | Cuándo llega |
| --- | --- |
| **Pedido nuevo** | Cada vez que un cliente hace un pedido en la página. Dice folio, nombre, total, día y punto (con su hora). |
| **Recordatorio** | 30 minutos antes de la hora de un punto, si ese día hay pedidos por entregar ahí. "Hoy a las 3:00 pm: Sam's Club — 4 pedidos por entregar." |
| **Atrasado** | 10 minutos después de la hora, si siguen pedidos sin entregar (en estado nueva, preparando o lista). Se repite cada 30 minutos, máximo 3 veces. |

**Venta local:** si al empezar la venta local pones **"¿Hasta qué hora vendes hoy?"** (o con "Poner hora final" / "Cambiar hora final" durante el día), los pedidos hechos hoy para hoy se cuentan contra esa hora: "Venta local: termina a las 8:00 pm — 3 pedidos por entregar" 30 minutos antes, y "Atrasado: venta local" después. Para eso corre una vez `supabase/migrations/20261212220000_venta_local_hora.sql`. Sin hora final no hay avisos de venta local.

Los recordatorios y los atrasados de los puntos fijos usan las horas de **Panel → Horarios** (la de siempre y el ajuste del día). Un punto sin hora capturada no genera esos avisos.
Los tiempos (30 min, 10 min, cada 30 min, 3 veces) están en `alertConfig`, en `src/lib/push/alerts.ts`.

## Configuración (una sola vez)

1. **Instala la librería de envío** (la única dependencia nueva):
   ```bash
   npm install web-push
   npm install -D @types/web-push
   ```
2. **SQL:** Supabase → SQL Editor → pega `supabase/migrations/20261212200000_notificaciones.sql` → Run. (Crea `push_subscriptions` y `push_log`.)
3. **Llaves de avisos (VAPID):** genera el par con
   ```bash
   npx web-push generate-vapid-keys
   ```
4. **Variables de entorno** (en `.env.local` y en Vercel → Settings → Environment Variables, Production y Preview; después hay que volver a desplegar). Todas son **solo del servidor**: ninguna lleva `NEXT_PUBLIC_`.

   | Variable | Valor |
   | --- | --- |
   | `VAPID_PUBLIC_KEY` | La *Public Key* del paso 3 |
   | `VAPID_PRIVATE_KEY` | La *Private Key* del paso 3 (secreta: no se comparte ni se sube al repositorio) |
   | `VAPID_SUBJECT` | Un correo de contacto, con el formato `mailto:tucorreo@ejemplo.com` |
   | `CRON_SECRET` | Una clave larga inventada, por ejemplo la que sale de `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"` |

5. **Activar en cada dispositivo:** entra a **Panel** y toca **Activar avisos** (aceptas el permiso del navegador). **Enviar prueba** confirma que llegan.
   - **Android / computadora (Chrome):** funciona directo en el navegador.
   - **iPhone (iOS 16.4 o más):** primero Safari → Compartir → **Agregar a inicio**; abre la página desde el ícono nuevo y ahí activa los avisos. En Safari normal no se puede.
6. **Programar los recordatorios y atrasados:** el aviso de pedido nuevo funciona solo con los pasos anteriores, pero los otros dos necesitan que algo llame a la página cada pocos minutos. Con Supabase (gratis):
   1. Supabase → Database → Extensions: activa **pg_cron** y **pg_net**.
   2. Abre `supabase/manual/avisos_cron.sql`, cambia `TU-DOMINIO.com` y `TU_CRON_SECRET` por los reales y pégalo en SQL Editor → Run.

   (Vercel Hobby solo permite crons de una vez al día, por eso se usa Supabase. Alternativa sin Supabase: cron-job.org llamando a `https://TU-DOMINIO.com/api/avisos` cada 5 minutos con el encabezado `Authorization: Bearer <tu CRON_SECRET>`.)

## Cómo comprobar que todo funciona

- **Panel → Enviar prueba:** debe llegar "Aviso de prueba".
- **Pedido nuevo:** haz un pedido de prueba desde la página; llega "Pedido nuevo #N".
- **Cron:** en SQL Editor, `select id, status_code, content, created from net._http_response order by created desc limit 5;` debe mostrar `status_code` 200. Un 401 significa que el secreto del cron no coincide con `CRON_SECRET`; un 503, que faltan las variables en Vercel.
- **Recordatorio:** deja un pedido para hoy en un punto con hora capturada, sin entregar; 30 minutos antes de esa hora debe llegar el recordatorio.

## Cómo funciona

- `public/sw.js` (service worker) recibe el aviso y lo muestra; al tocarlo abre el panel. `src/app/manifest.ts` permite instalar el panel como app.
- Cada dispositivo activado queda en `push_subscriptions`. Si un dispositivo deja de existir (desinstalaste, revocaste el permiso), se borra solo al primer envío fallido.
- `/api/avisos` exige `Authorization: Bearer <CRON_SECRET>`. Calcula los avisos que tocan (`src/lib/push/alerts.ts`), anota cada uno en `push_log` **antes** de mandarlo (así no se repite aunque el cron se empalme) y lo envía.
- El aviso de pedido nuevo se manda después de responderle al cliente, y si falla no afecta al pedido.

## Límites

- Los avisos son "de mejor esfuerzo": si el teléfono está apagado una hora o más, ese aviso se pierde.
- Si pausas el proyecto de Supabase (plan gratuito, ~7 días sin actividad), el cron también se detiene.
- Los pedidos de WhatsApp que registras en la caja no generan "pedido nuevo" (ya los tienes en la mano), pero sí cuentan en recordatorio y atrasado.
