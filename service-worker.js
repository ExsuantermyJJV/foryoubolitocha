/* Service Worker de Nuestras Rolitas: muestra avisos enviados por Web Push. */
self.addEventListener("push", event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "Tienes un mensaje nuevo." };
  }

  const notification = payload.notification || payload;
  const title = notification.title || payload.title || "Nuestras Rolitas";
  const options = {
    body: notification.body || payload.body || "Tienes un mensaje nuevo.",
    icon: notification.icon || payload.icon || "/img/icon-192.png",
    badge: notification.badge || payload.badge || "/img/icon-192.png",
    tag: payload.tag || "nuestras-rolitas-message",
    data: payload.data || { url: "/" },
    renotify: true
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = event.notification.data?.url || "/";
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
