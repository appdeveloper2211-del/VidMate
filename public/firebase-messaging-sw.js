/* Alpha Party Live Firebase Cloud Messaging Service Worker */
self.addEventListener('push', function (event) {
  let payload = { title: 'Alpha Party Live', body: 'New live activity!' };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: parsed?.notification?.title || parsed?.data?.title || 'Alpha Party Live',
        body: parsed?.notification?.body || parsed?.data?.body || 'You have a new notification',
      };
    }
  } catch {
    // ignore malformed push payload
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192x192.png',
      badge: '/icons/favicon-64x64.png',
      tag: 'alpha-party-live-notif',
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(clients.openWindow('/'));
});
