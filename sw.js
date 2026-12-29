// Khel ki copy phone mein: baghair internet bhi khulta hai. Internet ho to naya khel peeche se utarta hai aur agli dafa khulta hai
const GHAR = self.registration.scope, DABBA = 'lw|' + GHAR; // har khel ka alag dabba
const FILES = ['manifest.json', 'icon-192.png', 'icon-512.png', 'icon-gol-512.png'];
const nishan = r => (r.headers.get('etag') || '').replace(/^W\//, '');

self.addEventListener('install', e => e.waitUntil(caches.open(DABBA).then(c => c.addAll(['./', ...FILES])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// pehle sirf nishan (etag) dekho, taake 11 MB har dafa na utre
async function nayaDekho(c, purana) {
  try {
    const h = await fetch(GHAR, { method: 'HEAD', cache: 'no-store' });
    if (!h.ok || purana && nishan(h) && nishan(h) == nishan(purana)) return;
    const r = await fetch(GHAR, { cache: 'no-store' });
    if (r.ok) await c.put(GHAR, r); // adhoora utre to purana hi rehta hai
  } catch (_) {}
}

self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), p = u.origin + u.pathname;
  if (q.method != 'GET' || !p.startsWith(GHAR)) return;
  const f = p.slice(GHAR.length);
  if (q.mode == 'navigate' && (f == '' || f == 'index.html')) {
    const kaam = caches.open(DABBA).then(async c => [c, await c.match(GHAR)]);
    e.respondWith(kaam.then(([, r]) => r || fetch(q)));
    e.waitUntil(kaam.then(([c, r]) => nayaDekho(c, r)));
  } else if (FILES.includes(f)) e.respondWith(caches.open(DABBA).then(c => c.match(p)).then(r => r || fetch(q)));
});
