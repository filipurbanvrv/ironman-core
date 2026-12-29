// Offline režim: kód a data nejdřív ze sítě (vždy aktuální verze), videa a hlas nejdřív z paměti telefonu.
const SHELL = 'shell-v13', MEDIA = 'media-v3';
const FILES = ['./', 'index.html', 'app.js', 'engine.js', 'figures.js', 'music.js', 'exercises.json', 'gym.js', 'sync.js', 'gym.json', 'voice-pack.json', 'youtube.json', 'manifest.webmanifest', 'hero.jpg', 'silence.mp3', 'hero-gym.jpg'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => Promise.allSettled(FILES.map(f => c.add(f)))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => ![SHELL, MEDIA].includes(n)).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(videos|voice)\//.test(u.pathname)) {
    e.respondWith(caches.open(MEDIA).then(async c => {
      const hit = await c.match(u.href); if (hit) return hit;
      const r = await fetch(u.href);                          // celý soubor bez Range, aby šel uložit
      if (r.status === 200) c.put(u.href, r.clone());
      return r;
    }));
  } else e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(SHELL).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
