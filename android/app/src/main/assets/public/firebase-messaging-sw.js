/* VidMate LIVE Firebase Cloud Messaging Service Worker */
self.addEventListener('push', function (event) {
  let payload = { title: 'VidMate LIVE', body: 'New live activity!' };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: parsed?.notification?.title || parsed?.data?.title || 'VidMate LIVE',
        body: parsed?.notification?.body || parsed?.data?.body || 'You have a new notification',
      };
    }
  } catch {
    // ignore malformed push payload
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: 'vidmate-live-notif',
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(clients.openWindow('/'));
});
