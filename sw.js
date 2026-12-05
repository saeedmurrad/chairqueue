// ChairQueue's service worker. It lets the site be added to a phone's home screen as an app,
// shows the turn alerts the queue sends (even while the phone is locked), and opens the
// customer's ticket when they tap one. It does not store pages or work offline: the queue
// is live, so the page always comes fresh from the internet.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data ? event.data.text() : '' }; }
  const title = typeof d.title === 'string' && d.title ? d.title.slice(0, 120) : 'ChairQueue';
  event.waitUntil(self.registration.showNotification(title, {
    body: typeof d.body === 'string' ? d.body.slice(0, 300) : '',
    tag: 'cq-turn',     // a newer alert replaces the older one instead of piling up
    renotify: true,     // ...and still buzzes the phone
    requireInteraction: d.stage === 'called' || d.stage === 'next',
    icon: 'icon-192.png',
    vibrate: [220, 120, 220],
    data: { url: typeof d.url === 'string' && d.url.startsWith('/') ? d.url : './' },
  }));
});

// Tapping an alert opens the ticket, or brings an open one to the front.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = open.find((c) => c.url.split(/[?#]/)[0] === url.split(/[?#]/)[0]);
    if (same) { await same.focus(); return; }
    await self.clients.openWindow(url);
  })());
});
