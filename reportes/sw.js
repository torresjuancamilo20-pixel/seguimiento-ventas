// Service worker de LEGENDARY: recibe las notificaciones push (FTD, leads, meta) y abre la plataforma al tocarlas.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'LEGENDARY', body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'LEGENDARY';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: 'icon-512.png',
    badge: 'favicon.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || '/reportes/' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/reportes/';
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) { if (w.url.includes('/reportes')) { await w.focus(); return; } }
    await self.clients.openWindow(url);
  })());
});
