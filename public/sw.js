// Push only: no caching, so a deploy is live the moment it ships.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = {};
  }
  // Every push has to show something, or iOS takes the permission back.
  event.waitUntil(
    self.registration.showNotification(message.title || 'WordMates', {
      body: message.body || 'Something happened. Go look.',
      icon: '/brand/icon-192.png',
      tag: message.tag || undefined,
      data: { url: message.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin);
  if (target.origin !== self.location.origin) return;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows[0];
      if (!open) return self.clients.openWindow(target.href);
      await open.focus();
      // The home page target means "just bring the app up": don't yank someone out of a game.
      if (target.pathname !== '/' && open.url !== target.href) {
        let openPath = '/';
        try {
          openPath = new URL(open.url).pathname;
        } catch {
          openPath = '/';
        }
        const inActiveGame = /^\/(game|play|speed|daily)(\/|$)/.test(openPath);
        if (inActiveGame && target.pathname !== openPath) {
          open.postMessage({ type: 'wm:navigate-prompt', url: target.href });
          return;
        }
        await open.navigate(target.href).catch(() => self.clients.openWindow(target.href));
      }
    })()
  );
});
