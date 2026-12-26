/**
 * pengumuman.js — Jendela pengumuman setelah login (semua akun) — v1.13.14
 * - v1.13.17: hanya SATU pengumuman terakhir yang masih berlaku; pengumuman sebelumnya tidak dimunculkan.
 * - Setelah login: selalu tampil.
 * - Masuk portal tanpa login ulang: tampil hanya bila pengumuman terakhir itu belum dibaca akun ini di perangkat ini.
 * - Data memakai boot.pengumuman (app.boot), jadi tidak ada permintaan tambahan ke server.
 */
(function (global) {
  'use strict';

  var KUNCI = 'sirfal_png_dibaca_';
  var KUNCI_LOGIN = 'sirfal_png_login'; // sessionStorage: tetap ada bila halaman dimuat ulang setelah login
  var _baruLogin = false;
  var _tutup = null;

  function tandaiLogin() {
    _baruLogin = true;
    try { sessionStorage.setItem(KUNCI_LOGIN, '1'); } catch (e) {}
  }
  function ambilTandaLogin() {
    var ya = _baruLogin;
    _baruLogin = false;
    try { ya = ya || sessionStorage.getItem(KUNCI_LOGIN) === '1'; sessionStorage.removeItem(KUNCI_LOGIN); } catch (e) {}
    return ya;
  }

  function kunciAkun() {
    var u = API.getStoredUser() || {};
    return KUNCI + (u.refId || u.email || 'umum');
  }
  // Tanda "sudah dibaca" ikut isi, sehingga pengumuman yang diedit muncul lagi
  function sidik(x) {
    var s = [x.PengumumanID, x.Judul, x.Isi].join('|'), h = 0;
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return String(x.PengumumanID || '') + ':' + h;
  }
  function bacaDibaca() {
    try { var a = JSON.parse(localStorage.getItem(kunciAkun()) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function simpanDibaca(list) {
    try {
      var baru = list.map(sidik);
      var lama = bacaDibaca().filter(function (s) { return baru.indexOf(s) === -1; });
      localStorage.setItem(kunciAkun(), JSON.stringify(baru.concat(lama).slice(0, 60)));
    } catch (e) {}
  }

  function hariIni() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function tanggal(v) {
    var m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    var bl = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return m ? Number(m[3]) + ' ' + bl[Number(m[2]) - 1] + ' ' + m[1] : String(v || '');
  }
  function berlaku(x) {
    if (!x || !(x.Judul || x.Isi) || String(x.Dipublikasikan) === 'Tidak') return false;
    var s = String(x.BerlakuSampai || '').match(/^\d{4}-\d{2}-\d{2}/);
    return !s || s[0] >= hariIni();
  }

  /** Terakhir = tanggal terbit paling baru; bila sama, nomor pengumuman terbesar */
  function terakhir(list) {
    var tgl = function (x) { return String(x.TanggalTerbit || '').slice(0, 10); };
    var no = function (x) { return Number((String(x.PengumumanID || '').match(/(\d+)$/) || [])[1] || 0); };
    return list.slice().sort(function (a, b) {
      return tgl(a) === tgl(b) ? no(b) - no(a) : (tgl(a) < tgl(b) ? 1 : -1);
    }).slice(0, 1);
  }

  function cek(boot) {
    if (_tutup || !boot) return;
    var u = API.getStoredUser();
    if (!u) return;
    var dibaca = bacaDibaca();
    var aktif = terakhir((boot.pengumuman || []).filter(berlaku));
    var belum = aktif.filter(function (x) { return dibaca.indexOf(sidik(x)) === -1; });
    var list = ambilTandaLogin() ? aktif : belum;
    if (list.length) tampil(list, belum, u);
  }

  function tampil(list, belum, u) {
    var esc = UI.esc;
    var fokusLama = document.activeElement;
    var overflowLama = document.body.style.overflow;
    var el = document.createElement('div');
    el.id = 'pengumuman-portal';
    el.className = 'no-print fixed inset-0 z-[68] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4';
    el.innerHTML =
      '<div role="dialog" aria-modal="true" aria-labelledby="png-portal-judul" class="view-enter w-full max-w-lg max-h-[86dvh] flex flex-col overflow-hidden rounded-3xl bg-white dark:bg-dark-surface shadow-2xl">' +
        '<div class="shrink-0 bg-light-primary text-white px-5 py-4 flex items-center gap-3">' +
          '<span class="w-11 h-11 shrink-0 rounded-2xl bg-white/15 flex items-center justify-center"><span class="material-symbols-outlined">campaign</span></span>' +
          '<div class="min-w-0 flex-1"><h2 id="png-portal-judul" class="font-headline font-bold text-lg leading-tight">Pengumuman Madrasah</h2>' +
            '<p class="text-xs text-emerald-100 truncate">Untuk ' + esc(u.nama || 'pengguna portal') + '</p></div>' +
          '<button type="button" data-png-tutup aria-label="Tutup pengumuman" class="w-11 h-11 shrink-0 rounded-full hover:bg-white/15 flex items-center justify-center"><span class="material-symbols-outlined">close</span></button>' +
        '</div>' +
        '<div tabindex="0" role="region" aria-label="Daftar pengumuman" class="flex-1 min-h-0 overflow-y-auto px-5 divide-y divide-slate-200 dark:divide-white/10">' +
          list.map(function (x) {
            return '<article class="py-4">' +
              '<div class="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">' +
                (belum.indexOf(x) > -1 ? '<span class="px-2 py-0.5 rounded-full bg-mint-surface text-on-mint-surface font-semibold">Baru</span>' : '') +
                (String(x.Prioritas) === 'Tinggi' ? '<span class="px-2 py-0.5 rounded-full bg-danger-bg text-danger font-semibold">Penting</span>' : '') +
                '<span>' + esc([tanggal(x.TanggalTerbit), x.Kategori].filter(Boolean).join(' • ')) + '</span></div>' +
              '<h3 class="font-title font-bold text-base text-slate-900 dark:text-white mt-1.5 break-words">' + esc(String(x.Judul || '').trim()) + '</h3>' +
              '<p class="text-sm leading-relaxed text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-line break-words">' + esc(String(x.Isi || '').trim()) + '</p>' +
            '</article>';
          }).join('') +
        '</div>' +
        '<div class="shrink-0 p-4 border-t border-slate-200 dark:border-white/10"><button type="button" data-png-tutup data-png-utama class="btn-pill btn-primary w-full text-sm">Saya Sudah Membaca</button></div>' +
      '</div>';

    var tombol = function (e) {
      if (e.key === 'Escape') { tutup(); return; }
      if (e.key !== 'Tab') return;
      var f = el.querySelectorAll('button,[tabindex="0"]'), awal = f[0], akhir = f[f.length - 1];
      if (!el.contains(document.activeElement)) { e.preventDefault(); awal.focus(); }
      else if (e.shiftKey && document.activeElement === awal) { e.preventDefault(); akhir.focus(); }
      else if (!e.shiftKey && document.activeElement === akhir) { e.preventDefault(); awal.focus(); }
    };
    var tutup = function () {
      if (_tutup !== tutup) return;
      _tutup = null;
      simpanDibaca(list);
      document.removeEventListener('keydown', tombol);
      global.removeEventListener('hashchange', tutup);
      document.body.style.overflow = overflowLama;
      el.remove();
      try { if (fokusLama && document.contains(fokusLama)) fokusLama.focus(); } catch (e) {}
    };
    _tutup = tutup;
    el.querySelectorAll('[data-png-tutup]').forEach(function (b) { b.onclick = tutup; });
    document.addEventListener('keydown', tombol);
    global.addEventListener('hashchange', tutup);
    document.body.style.overflow = 'hidden';
    document.body.appendChild(el);
    el.querySelector('[data-png-utama]').focus({ preventScroll: true });
  }

  global.PengumumanPortal = { tandaiLogin: tandaiLogin, cek: cek, berlaku: berlaku, tanggal: tanggal };
})(window);
