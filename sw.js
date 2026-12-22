/* Bone Lab service worker: lets the game open offline and from the home screen.
   Pages and files are fetched from the network first, so a new upload shows up right away
   when you are online; the saved copy is only used when the network is missing or very slow. */
const CACHE = 'bone-lab-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => { })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function saved(req) {
  const c = await caches.open(CACHE);
  return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? (await c.match('./index.html')) || (await c.match('./')) : null);
}
async function netFirst(req) {
  const c = await caches.open(CACHE);
  const net = fetch(req).then(res => { if (res && res.ok) c.put(req, res.clone()).catch(() => { }); return res; });
  const slow = new Promise(res => setTimeout(() => res(null), 4500));
  try {
    const first = await Promise.race([net, slow]);
    if (first) return first;                        // answered in time
    const old = await saved(req);                   // slow connection: show the saved copy if there is one, else keep waiting
    return old || await net;
  } catch (_) {
    return (await saved(req)) || Response.error();  // offline
  }
}
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;         // fonts and everything from other sites go straight to the network
  e.respondWith(netFirst(r));
});
