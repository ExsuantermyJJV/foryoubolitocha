/* Service Worker de Nuestras Rolitas: Web Push y apertura del chat. */

self.addEventListener("install", event => {
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", event => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      body: event.data ? event.data.text() : "Tienes un mensaje nuevo."
    };
  }

  const notification = payload.notification || payload;
  const title = notification.title || payload.title || "Nuestras Rolitas";
  const options = {
    body: notification.body || payload.body || "Tienes un mensaje nuevo.",
    icon: notification.icon || payload.icon || "/img/icon-192.png",
    badge: notification.badge || payload.badge || "/img/icon-192.png",
    tag: payload.tag || "nuestras-rolitas-message",
    data: {
      ...(payload.data || {}),
      url: payload.data?.url || "/"
    },
    renotify: true
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();

  const rawTarget = event.notification.data?.url || "/";
  const target = new URL(rawTarget, self.location.origin);

  // Evita que una carga de datos externa abra otro dominio desde la notificación.
  if (target.origin !== self.location.origin) {
    target.href = self.location.origin + "/";
  }

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true
    });

    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.focus();

        if ("navigate" in client && client.url !== target.href) {
          await client.navigate(target.href);
        }

        return;
      }
    }

    if (self.clients.openWindow) {
      await self.clients.openWindow(target.href);
    }
  })());
});
