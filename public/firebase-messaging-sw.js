// Firebase Cloud Messaging background service worker for OneRoom
// Replace placeholders with your Firebase config if deploying FCM background push.
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'OneRoom', body: event.data.text() } };
  }

  const title = payload.notification?.title || 'OneRoom Global Chat';
  const options = {
    body: payload.notification?.body || 'New message in OneRoom',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    data: payload.data || {},
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('/');
    })
  );
});
