/* Service worker del panel de Oh My Dimsum: recibe los avisos push y los muestra como notificación del sistema.
   No guarda nada en caché: la página y el panel siempre se piden en vivo. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Oh My Dimsum";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      tag: data.tag || undefined,
      icon: "/icons/panel-192.png",
      badge: "/icons/panel-192.png",
      data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/panel" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/panel";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      // Si el panel ya está abierto se enfoca esa ventana; si no, se abre una
      for (const w of windows) {
        if (new URL(w.url).pathname.startsWith("/panel") && "focus" in w) return w.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
