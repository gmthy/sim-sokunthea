// Service Worker — ស៊ីម សុគន្ធា
// HTML = ទាញថ្មីជានិច្ចជាមុន (network-first) ដូច្នេះពេល upload កំណែថ្មី អ្នកប្រើឃើញភ្លាម មិនជាប់ cache ចាស់
const VERSION = 'skt-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // មិន cache API ផ្ទាល់ (អត្រាប្តូរប្រាក់, GitHub, Telegram)
  if (/open\.er-api\.com|api\.github\.com|api\.telegram\.org|raw\.githubusercontent\.com/.test(url.host)) return;

  const sameOrigin = url.origin === self.location.origin;
  const isPage = sameOrigin && (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.endsWith('manifest.webmanifest'));

  if (isPage) {
    e.respondWith(
      fetch(url.href, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // ឯកសារផ្សេង (រូប, CDN, ពុម្ពអក្សរ): បង្ហាញពី cache ភ្លាម រួច refresh ក្រោយ
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
