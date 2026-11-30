/* Service worker: cache-first untuk seluruh aset aplikasi. Semua path RELATIF (aman untuk subpath GitHub Pages).
 * Naikkan VERSION setiap kali aset berubah agar cache lama diganti. */
var VERSION = 'dpr-v5';
var ASSETS = [
  './', 'index.html', 'style.css', 'logic.js', 'layout.js', 'render.js', 'app.js',
  'manifest.webmanifest', 'vendor/jspdf.umd.min.js',
  'fonts/Carlito-Regular.subset.ttf', 'fonts/Carlito-Bold.subset.ttf',
  'fonts/LiberationSans-Regular.subset.ttf', 'fonts/LiberationSans-Bold.subset.ttf',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () { return req.mode === 'navigate' ? caches.match('index.html') : Response.error(); });
  }));
});
