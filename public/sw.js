const VERSION = '__STREAK_BUILD__';
const FILES = '__SHELL_FILES__';
const BASE = self.registration.scope;
const PREFIX = `streak-shell-${new URL(BASE).pathname}-`;
const CACHE = PREFIX + VERSION;
const PAGE = new URL('index.html', BASE).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map(async file => {
      const key = new URL(file, BASE);
      const request = new URL(key);
      request.searchParams.set('streak-build', VERSION);
      const response = await fetch(request, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Offline shell unavailable: ${file}`);
      if (key.href === PAGE && !(await response.clone().text()).includes(`name="streak-build" content="${VERSION}"`)) {
        throw new Error('Deployment not ready');
      }
      await cache.put(key, response);
    }));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys())
      .filter(key => key.startsWith(PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(BASE) || request.url === new URL('sw.js', BASE).href) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = request.mode === 'navigate' ? PAGE : request.url;
    return (await cache.match(key)) ?? fetch(request);
  })());
});
