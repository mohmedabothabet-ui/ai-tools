/* ============================================================
   شغل محمد — service worker
   الاستراتيجية: الشبكة الأول، والكاش بديل لما النت يقطع.
   كده أي نشر جديد بيوصل فورًا، ومفيش نسخة قديمة عالقة.
   كل نشر بيغيّر رقم النسخة تحت + رقم ?v= في index.html
   ============================================================ */
const CACHE = 'work-app-v13';
const ASSETS = [
  './', './index.html',
  './styles.css?v=13', './app.js?v=13',
  './tools.json', './tracks.json', './todos.json', './updates.json',
  './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './apple-touch-icon.png', './favicon-32.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(ASSETS).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) c.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      const hit = await c.match(req);
      if (hit) return hit;
      if (req.mode === 'navigate') {
        return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
      }
      return Response.error();
    }
  })());
});
