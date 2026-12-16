// Keeps the app shell on the phone so it opens with no signal. Data and photos go through the app's outbox, not here.
const CACHE = 'trail-ambassador-mxqqwmyf';
const FONTS = 'trail-ambassador-fonts';
const SHELL = ['./', 'index.html', 'app.js?v=mxqqwmyf', 'app.css?v=mxqqwmyf', 'manifest.webmanifest', 'logo.png', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
// How long to wait for a fresh copy of the page before opening the saved one. One bar of signal
// can hold a request open for a minute, and the trail is no place to stare at a blank screen.
const PAGE_WAIT_MS = 3500;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Google Fonts: keep a copy so the app looks the same with no signal.
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(FONTS).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
      return res;
    }))));
    return;
  }
  if (url.origin !== location.origin) return;
  // Page loads: a fresh copy if it comes quickly, otherwise the saved one.
  if (e.request.mode === 'navigate') {
    e.respondWith((async () => {
      const net = fetch(e.request);
      const saved = await caches.match('index.html');
      if (!saved) return net;
      const fallback = net.then(res => res.ok ? res : saved, () => saved);
      return Promise.race([fallback, new Promise(r => setTimeout(() => r(saved), PAGE_WAIT_MS))]);
    })());
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  })));
});
