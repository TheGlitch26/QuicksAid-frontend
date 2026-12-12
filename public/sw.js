// RTTTYM service worker.
// 1) Oflayn: tətbiqin özü (HTML, JS, CSS, şəkillər, şriftlər) cihazda saxlanır ki, internet olmadan da açılsın —
//    ilk növbədə "İlk yardım" bələdçisi (girişsiz və daxil olmuş istifadəçi üçün). İlk yardım mətni və şəkilləri kodun içindədir.
// 2) API cavabları (çağırışlar, profil, xəritə) HEÇ VAXT keşlənmir: təcili yardım köhnə məlumat göstərməməlidir.
// 3) Səhifə (HTML) əvvəl şəbəkədən istənilir — internet varsa həmişə ən son versiya açılır; yoxdursa saxlanmış nüsxə.
// Versiya dəyişəndə köhnə keş silinir.
const VERSION = 'rtttym-v0.22';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/tty-logo.svg', '/icons/icon-192.png', '/icons/icon-512.png'];
const STATIC = /\.(?:js|css|svg|png|jpg|jpeg|webp|ico|woff2?|ttf)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

const putInCache = (request, response) => {
  if (response && response.ok && response.type === 'basic') {
    const copy = response.clone();
    caches.open(VERSION).then((cache) => cache.put(request, copy));
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Yalnız öz saytımızın faylları. API (başqa domen və ya /api), WebSocket və xəritə plitələri keşlənmir.
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api')) return;

  // Səhifə keçidləri (/, /ilk-yardim, /dispetcer…): şəbəkə → yoxdursa saxlanmış index.html (SPA).
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => putInCache('/index.html', response))
        .catch(() => caches.match('/index.html').then((cached) => cached ?? caches.match('/'))),
    );
    return;
  }

  // JS / CSS / şəkil / şrift: saxlanmış nüsxə dərhal, arxada yenilənir (Vite faylları hash-lidir, köhnəlmir).
  if (STATIC.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => putInCache(request, response))
          .catch(() => cached);
        return cached ?? network;
      }),
    );
  }
});

// Bildirişə basanda açıq tətbiq pəncərəsi fokuslanır, yoxdursa yenisi açılır.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => 'focus' in client);
      return open ? open.focus() : self.clients.openWindow('/');
    }),
  );
});

// Backend push göndərəndə (Web Push) bildiriş göstərilir. Format: { "title": "...", "body": "..." }
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(data.title || 'RTTTYM', { body: data.body || '', icon: '/icons/icon-192.png', tag: data.tag }));
});
