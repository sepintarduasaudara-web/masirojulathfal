// Naikkan versi ini SETIAP kali file frontend diubah agar HP pengguna mengambil versi baru
const CACHE_NAME = 'sim-sirfal-shell-v1.13.1';
const SHELL_ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/config.js',
  './js/api.js',
  './js/charts.js',
  './js/export.js',
  './js/auth.js',
  './js/app.js',
  './js/views/public.js',
  './js/views/dashboard.js',
  './js/views/master.js',
  './js/views/kartu.js',
  './js/views/akademik.js',
  './js/views/kesiswaan.js',
  './js/views/materi.js',
  './js/views/osis.js',
  './js/views/penilaian.js',
  './js/views/bukuinduk.js',
  './js/views/keuangan.js',
  './js/views/honor.js',
  './js/views/ekskul.js',
  './js/views/laporan.js',
  './js/views/banksoal.js',
  './js/views/profil.js',
  './js/views/admin.js',
  './img/logo.png',
  './img/favicon.png',
  './img/icon-192.png',
  './img/icon-512.png',
  './img/icon-maskable-192.png',
  './img/icon-maskable-512.png',
  './img/apple-touch-icon.png',
  './manifest.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(SHELL_ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || e.request.url.includes('script.google.com')) return;
  const url = new URL(e.request.url);
  const simpan = (res) => {
    if (res && res.status === 200) {
      const clone = res.clone();
      caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
    }
    return res;
  };
  // Buka aplikasi (navigasi) saat offline → tampilkan halaman aplikasi dari cache
  if (e.request.mode === 'navigate' && url.origin === self.location.origin) {
    e.respondWith(fetch(e.request).then(simpan).catch(() => caches.match(e.request).then((c) => c || caches.match('./index.html'))));
    return;
  }
  if (url.origin === self.location.origin) {
    // File aplikasi: utamakan versi terbaru dari jaringan, pakai cache hanya saat offline
    e.respondWith(fetch(e.request).then(simpan).catch(() => caches.match(e.request)));
    return;
  }
  // Library CDN & font: cache dulu (jarang berubah)
  e.respondWith(caches.match(e.request).then((cached) => cached || fetch(e.request).then(simpan)));
});
