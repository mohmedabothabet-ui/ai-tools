/* ============================================================
   شغل محمد — service worker
   الاستراتيجية: الشبكة الأول، والكاش بديل لما النت يقطع.
   كده أي نشر جديد بيوصل فورًا، ومفيش نسخة قديمة عالقة.
   كل نشر بيغيّر رقم النسخة تحت + رقم ?v= في index.html
   ============================================================ */
const CACHE = 'work-app-v17';
const ASSETS = [
  './', './index.html',
  './styles.css?v=17', './app.js?v=17',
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


/* ============================================================
   v15: الإشعارات (push)
   ============================================================ */
const PUSH_FALLBACK = { title: 'شغل محمد', body: 'وصلك رد جديد في الشات', url: './?chat=1' };

function pushData(ev){
  let d = {};
  try {
    if (ev && ev.data) {
      try { d = ev.data.json(); }
      catch (e) { d = { body: ev.data.text() }; }
    }
  } catch (e) { d = {}; }
  if (!d || typeof d !== 'object') d = {};
  return d;
}

const PUSH_LOG = [];
function logPush(entry){
  try { PUSH_LOG.unshift(entry); if (PUSH_LOG.length > 10) PUSH_LOG.pop(); } catch (e) {}
  self.__pushLog = PUSH_LOG;
}
async function showPush(d){
  d = d || {};
  const title = d.title || PUSH_FALLBACK.title;
  const opts = {
    body: d.body || PUSH_FALLBACK.body,
    icon: './icon-192.png',
    badge: './favicon-32.png',
    dir: 'rtl',
    lang: 'ar',
    tag: d.tag || 'chat-reply',
    renotify: true,
    data: { url: d.url || PUSH_FALLBACK.url, ts: Date.now() }
  };
  await self.registration.showNotification(title, opts);
  const out = { title: title, body: opts.body, icon: opts.icon, badge: opts.badge, url: opts.data.url };
  logPush({ at: new Date().toISOString(), raw: d, shown: out });
  return out;
}

async function handleNotificationClick(data){
  const url = (data && data.url) || PUSH_FALLBACK.url;
  // يقبل الشكلين: "/ai-tools/?chat=1" (مطلق من الأصل) و "./?chat=1" (نسبي على الـscope)
  const target = new URL(url, self.registration.scope).href;
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const c of list) {
    if (c.url.indexOf(self.registration.scope) === 0) {
      try { await c.focus(); } catch (e) {}
      try { if (c.navigate) await c.navigate(target); } catch (e) {}
      return { focused: true, url: target };
    }
  }
  try { await self.clients.openWindow(target); return { opened: true, url: target }; }
  catch (e) { return { failed: true, url: target, error: String(e && e.message || e) }; }
}

self.addEventListener('push', (ev) => {
  ev.waitUntil(showPush(pushData(ev)));
});

self.addEventListener('notificationclick', (ev) => {
  const data = ev.notification && ev.notification.data ? ev.notification.data : {};
  try { ev.notification.close(); } catch (e) {}
  ev.waitUntil(handleNotificationClick(data));
});
