// Naikkan versi ini SETIAP kali file frontend diubah agar HP pengguna mengambil versi baru
const CACHE_NAME = 'sim-sirfal-shell-v1.27.0';
const SHELL_ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/config.js',
  './js/api.js',
  './js/charts.js',
  './js/grafik3d.js',
  './js/export.js',
  './js/auth.js',
  './js/app.js',
  './js/views/public.js',
  './js/views/pengumuman.js',
  './js/views/dasborsuper.js',
  './js/views/dashboard.js',
  './js/views/master.js',
  './js/views/kartu.js',
  './js/views/akademik.js',
  './js/views/koreksi.js',
  './js/ljk.js',
  './js/views/kesiswaan.js',
  './js/views/materi.js',
  './js/views/lms.js',
  './js/views/rekapnilai.js',
  './js/views/osis.js',
  './js/views/osisproker.js',
  './js/views/profilmadrasah.js',
  './js/views/administrasi.js',
  './js/views/ujian.js',
  './js/views/tpg.js',
  './js/views/penilaian.js',
  './js/views/bukuinduk.js',
  './js/views/cetaksiswa.js',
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
  // ambil versi terbaru dari server (lewati cache HTTP) agar shell versi baru tidak tercampur file lama
  e.waitUntil(caches.open(CACHE_NAME).then((c) => Promise.all(SHELL_ASSETS.map((u) =>
    fetch(new Request(u, { cache: 'reload' })).then((r) => (r && r.ok ? c.put(u, r) : null)).catch(() => null)
  ))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// v1.13.2: strategi cepat
//  - halaman (navigasi): jaringan dulu, bila >3 detik / offline → cache
//  - berkas aplikasi (js/css/img) sama-origin: CACHE DULU (tampil seketika) lalu diperbarui di latar belakang
//  - pustaka CDN & font: cache dulu (jarang berubah)
//  - Apps Script (data): tidak pernah dicache di sini
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.url.includes('script.google.com') || req.url.includes('script.googleusercontent.com')) return;
  const url = new URL(req.url);
  const simpan = (res) => {
    if (res && (res.status === 200 || res.type === 'opaque')) {
      const clone = res.clone();
      caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
    }
    return res;
  };
  if (req.mode === 'navigate' && url.origin === self.location.origin) {
    e.respondWith(new Promise((resolve) => {
      let selesai = false;
      const dariCache = () => caches.match(req).then((c) => c || caches.match('./index.html'));
      const t = setTimeout(() => { dariCache().then((c) => { if (c && !selesai) { selesai = true; resolve(c); } }); }, 3000);
      fetch(req).then((res) => { simpan(res); if (!selesai) { selesai = true; clearTimeout(t); resolve(res); } })
        .catch(() => dariCache().then((c) => { if (!selesai) { selesai = true; clearTimeout(t); resolve(c || Response.error()); } }));
    }));
    return;
  }
  if (url.origin === self.location.origin) {
    if (url.searchParams.has('segar')) { e.respondWith(fetch(req).then(simpan).catch(() => caches.match(req))); return; }
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((cached) => {
      const segar = fetch(req).then(simpan).catch(() => cached);
      return cached || segar;
    }));
    return;
  }
  e.respondWith(caches.match(req).then((cached) => cached || fetch(req).then(simpan)));
});
