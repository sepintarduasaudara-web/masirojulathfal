/**
 * public.js — Landing Page Publik Dinamis, PPDB (SPMB) Online, Form Kontak,
 * Halaman Masuk (Kode Pegawai Guru / NISN Siswa / Admin Darurat — Tanpa Google Auth),
 * serta Verifikasi Kwitansi QR Publik.
 */
(function (global) {
  'use strict';

  var _landingData = null;
  var _kunj = null;          // v1.13.7 ringkasan kunjungan (sekali per sesi)
  var _kunjDiminta = false;

  /*
   * v1.13.16: selama data server belum ada, yang tampil hanya layar muat netral — tidak ada lagi isi contoh
   * (akreditasi, alamat, telepon, status PPDB) yang bisa disangka data asli madrasah.
   */
  function paintMuatLanding(root, galat) {
    root.innerHTML =
      '<div id="lp-muat" class="min-h-dvh flex flex-col view-enter bg-[#F7F8F6] dark:bg-dark-bg">' +
        '<header class="bg-white dark:bg-dark-surface border-b border-slate-200/70 dark:border-white/10">' +
          '<div class="max-w-[1320px] mx-auto px-4 sm:px-8 h-[72px] flex items-center justify-between gap-4">' +
            '<div class="flex items-center gap-3 min-w-0"><img src="img/logo.png" alt="" class="w-11 h-11 object-contain">' +
              '<p class="font-title font-extrabold text-[15px] sm:text-base text-[#0B4D22] dark:text-white leading-tight">MAS Sirojul Athfal</p></div>' +
            '<a href="#login" class="btn-pill text-sm text-white bg-[#0B6B2B] hover:bg-[#095723] shrink-0"><span class="material-symbols-outlined text-lg">login</span><span>Masuk</span></a>' +
          '</div></header>' +
        '<main class="flex-1 flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">' +
          '<img src="img/logo.png" alt="Logo MAS Sirojul Athfal" class="w-28 h-28 object-contain">' +
          '<h1 class="font-display font-extrabold text-2xl sm:text-3xl text-[#0B3D1C] dark:text-white">MAS Sirojul Athfal</h1>' +
          '<p role="status" class="text-sm text-slate-600 dark:text-slate-300 max-w-sm">' + (galat ? 'Informasi madrasah belum bisa dimuat. Periksa koneksi internet, lalu coba lagi.' : 'Memuat informasi madrasah...') + '</p>' +
          (galat ? '<button type="button" id="lp-muat-ulang" class="btn-pill btn-primary text-sm">Coba Lagi</button>' : '') +
        '</main></div>';
    if (galat) document.getElementById('lp-muat-ulang').onclick = function () { renderLanding(root); };
  }

  function renderLanding(root) {
    if (_landingData) paintLanding(root, _landingData); else paintMuatLanding(root, false);
    var gagal = function () { if (!_landingData && App.currentRoute() === 'landing') paintMuatLanding(root, true); };
    var batas = setTimeout(gagal, 25000);

    // Kunjungan berikutnya memakai data asli terakhir (maks. 7 hari) sambil diperbarui dari server
    API.swr('public.landing', {}, function (data) {
      clearTimeout(batas);
      _landingData = data;
      if (App.currentRoute() === 'landing') paintLanding(root, data);
    }, { ttlMs: 7 * 864e5, onError: function () { clearTimeout(batas); gagal(); } });
  }

  /** Hanya gambar https:// atau berkas lokal img/ yang boleh dipakai dari pengaturan */
  function urlGambarAman(u) {
    u = String(u || '').trim();
    return /^https:\/\/[^\s"'<>]+$/i.test(u) || /^img\/[\w.\-\/]+$/.test(u) ? u : '';
  }
  function tglPanjang(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return String(iso || '');
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    var hari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][d.getDay()];
    var bln = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][d.getMonth()];
    return hari + ', ' + d.getDate() + ' ' + bln + ' ' + d.getFullYear();
  }

  /** Daftar layanan (ubin di pita hijau) */
  function daftarLayanan(ppdbAktif) {
    return [
      ppdbAktif ? { href: '#ppdb', ikon: 'how_to_reg', label: 'Pendaftaran PPDB', warna: '#0B6B2B' } : null,
      ppdbAktif ? { href: '#ppdb-cek', ikon: 'manage_search', label: 'Cek Status PPDB', warna: '#0E7490' } : null,
      { href: '#kwitansi', ikon: 'qr_code_scanner', label: 'Verifikasi Kwitansi', warna: '#B45309' },
      { href: '#login', ikon: 'school', label: 'Portal Siswa & Wali', warna: '#1D4ED8' },
      { href: '#login', ikon: 'co_present', label: 'Portal Guru & Staf', warna: '#7C3AED' },
      { href: '#sec-agenda', ikon: 'event', label: 'Kalender Kegiatan', warna: '#BE185D' },
      { href: '#sec-berita', ikon: 'newspaper', label: 'Berita Madrasah', warna: '#0F766E' },
      { href: '#sec-galeri', ikon: 'photo_library', label: 'Galeri Kegiatan', warna: '#C2410C' },
      { href: '#sec-kontak', ikon: 'support_agent', label: 'Hubungi Tata Usaha', warna: '#475569' }
    ].filter(Boolean);
  }

  /* ==========================================================================
   * v1.13.7 — LANDING 3D, TESTIMONI ALUMNI, INSTAGRAM & TIKTOK, VOLUME KUNJUNGAN
   * ========================================================================== */
  var IKON_IG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.2" fill="currentColor" stroke="none"/></svg>';
  var IKON_TT = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M16.6 3c.3 2.4 1.7 3.9 4 4.1v3.2c-1.5.1-2.8-.4-4-1.2v6.4c0 3.3-2.6 5.8-5.8 5.8S5 18.8 5 15.6c0-3.4 2.9-6 6.4-5.6v3.3c-1.6-.4-3.2.6-3.2 2.3 0 1.4 1.1 2.4 2.5 2.4 1.5 0 2.6-1.1 2.6-2.7V3h3.3z"/></svg>';
  var REDUKSI_GERAK = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function sisiKubus() { return '<span></span><span></span><span></span><span></span><span></span><span></span>'; }

  function ambilTestimoni(data) {
    var list = data.testimoni;
    if (!Array.isArray(list)) {
      try { list = JSON.parse((data.settings || {}).testimoni_alumni || '[]'); } catch (e) { list = []; }
    }
    return (Array.isArray(list) ? list : []).filter(function (t) { return t && t.Nama && t.Isi && t.Tampil !== 'Tidak'; }).slice(0, 12);
  }

  /** Normalisasi akun/tautan profil (cadangan bila server belum v1.13.7) */
  function urlSosmed(jenis, v) {
    v = String(v || '').trim();
    if (!v) return '';
    var dom = jenis === 'instagram' ? 'instagram\\.com' : 'tiktok\\.com';
    var m = v.match(new RegExp('^(?:https?:\\/\\/)?(?:www\\.|m\\.)?' + dom + '\\/@?([A-Za-z0-9_.]{1,30})\\/?(?:[?#].*)?$', 'i'));
    var akun = m ? m[1] : (/^@?[A-Za-z0-9_.]{1,30}$/.test(v) ? v.replace(/^@/, '') : '');
    if (!akun) return '';
    return jenis === 'instagram' ? 'https://www.instagram.com/' + akun + '/' : 'https://www.tiktok.com/@' + akun;
  }
  function embedSosmed(jenis, v) {
    var hasil = [];
    String(v || '').split(/[\s,]+/).forEach(function (u) {
      if (!u || hasil.length >= 3) return;
      var m;
      if (jenis === 'instagram' && (m = u.match(/^https:\/\/(?:www\.)?instagram\.com\/(?:[A-Za-z0-9_.]+\/)?(p|reel|tv)\/([A-Za-z0-9_-]{5,40})/i))) {
        hasil.push({ url: 'https://www.instagram.com/' + m[1].toLowerCase() + '/' + m[2] + '/', embed: 'https://www.instagram.com/' + m[1].toLowerCase() + '/' + m[2] + '/embed' });
      } else if (jenis === 'tiktok' && (m = u.match(/^https:\/\/(?:www\.|m\.)?tiktok\.com\/@[A-Za-z0-9_.]+\/video\/(\d{8,25})/i))) {
        hasil.push({ url: u.split('?')[0], embed: 'https://www.tiktok.com/embed/v2/' + m[1] });
      }
    });
    return hasil;
  }
  /** Hanya alamat sematan resmi yang boleh masuk ke iframe */
  function embedAman(u) {
    u = String(u || '');
    return /^https:\/\/www\.instagram\.com\/(p|reel|tv)\/[A-Za-z0-9_-]+\/embed$/.test(u) || /^https:\/\/www\.tiktok\.com\/embed\/v2\/\d+$/.test(u) ? u : '';
  }
  function ambilSosmed(data) {
    var s = data.settings || {}, x = data.sosmed || {};
    var ig = urlSosmed('instagram', x.instagram || s.instagram_url);
    var tt = urlSosmed('tiktok', x.tiktok || s.tiktok_url);
    var igp = (Array.isArray(x.instagramPost) ? x.instagramPost : embedSosmed('instagram', s.instagram_post)).filter(function (e) { return embedAman(e.embed); });
    var ttv = (Array.isArray(x.tiktokVideo) ? x.tiktokVideo : embedSosmed('tiktok', s.tiktok_video)).filter(function (e) { return embedAman(e.embed); });
    return { instagram: ig, tiktok: tt, instagramPost: igp, tiktokVideo: ttv };
  }
  function akunDari(url) { return '@' + String(url || '').replace(/\/$/, '').split('/').pop().replace(/^@/, ''); }

  function inisial(nama) {
    return String(nama || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
  }

  function htmlTestimoni(s, list) {
    var kepala =
      '<div class="flex flex-wrap items-end justify-between gap-3"><div><h2 id="judul-alumni" class="font-display text-2xl text-[#0B4D22] dark:text-emerald-200">' + UI.esc(s.testimoni_judul || 'Kata Alumni Kami') + '</h2><span class="block w-14 h-1 rounded-full bg-[#0B6B2B] mt-2"></span></div>' +
      '<p class="text-sm text-slate-500 dark:text-slate-400 max-w-md">Cerita para lulusan ' + UI.esc(s.nama_madrasah || 'madrasah') + ' tentang pengalaman belajar dan perjalanan mereka sekarang.</p></div>';
    if (!list.length) {
      return '<section id="sec-alumni" class="lp-muncul flex flex-col gap-5" aria-labelledby="judul-alumni">' + kepala +
        '<div class="lp-timbul rounded-2xl bg-white dark:bg-dark-surface border border-slate-200/70 dark:border-white/10 p-8 flex flex-col items-center gap-2 text-center">' +
          '<span class="material-symbols-outlined text-4xl text-[#F2C200]">format_quote</span>' +
          '<p class="text-sm text-slate-500">Testimoni alumni akan tampil di sini.</p></div></section>';
    }
    var kartu = list.map(function (t, i) {
      var foto = urlGambarAman(t.Foto);
      var ket = [t.Angkatan, t.Kegiatan].filter(Boolean).map(UI.esc).join(' • ');
      return '<article class="lp-cf-kartu" data-i="' + i + '" role="group" aria-roledescription="slide" aria-label="Testimoni ' + (i + 1) + ' dari ' + list.length + '">' +
        '<div class="lp-cf-isi flex flex-col gap-3">' +
          '<span class="material-symbols-outlined text-[40px] leading-none text-[#F2C200]" aria-hidden="true">format_quote</span>' +
          '<p class="text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">' + UI.esc(t.Isi) + '</p>' +
          '<div class="flex items-center gap-3 pt-3 mt-1 border-t border-slate-100 dark:border-white/10">' +
            (foto ? '<img src="' + UI.esc(foto) + '" alt="" loading="lazy" class="w-12 h-12 rounded-full object-cover ring-2 ring-[#F2C200] shrink-0">'
                  : '<span class="w-12 h-12 rounded-full bg-[#0B6B2B] text-white font-title font-bold flex items-center justify-center ring-2 ring-[#F2C200] shrink-0">' + UI.esc(inisial(t.Nama)) + '</span>') +
            '<div class="min-w-0"><p class="font-title font-bold text-[15px] text-slate-900 dark:text-white">' + UI.esc(t.Nama) + '</p>' +
            (ket ? '<p class="text-xs text-slate-500 dark:text-slate-400">' + ket + '</p>' : '') + '</div>' +
          '</div>' +
        '</div></article>';
    }).join('');
    var titik = list.length > 1 ? list.map(function (t, i) {
      return '<button type="button" class="lp-cf-titik" data-ke="' + i + '" aria-label="Tampilkan testimoni ' + (i + 1) + '"></button>';
    }).join('') : '';
    return '<section id="sec-alumni" class="lp-muncul flex flex-col gap-5" aria-labelledby="judul-alumni" aria-roledescription="carousel">' + kepala +
      '<div class="lp-cf overflow-hidden -mx-4 sm:mx-0 px-4 pt-3 pb-8" id="lp-cf">' +
        '<div class="lp-cf-jalur" id="lp-cf-jalur" style="height:320px">' + kartu + '</div>' +
      '</div>' +
      (list.length > 1 ?
        '<div class="flex items-center justify-center gap-4 -mt-2">' +
          '<button type="button" id="lp-cf-kiri" aria-label="Testimoni sebelumnya" class="w-11 h-11 rounded-full bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/10 shadow-sm flex items-center justify-center text-[#0B6B2B] dark:text-emerald-300 hover:bg-mint-surface"><span class="material-symbols-outlined">chevron_left</span></button>' +
          '<div class="flex items-center gap-1.5">' + titik + '</div>' +
          '<button type="button" id="lp-cf-kanan" aria-label="Testimoni berikutnya" class="w-11 h-11 rounded-full bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/10 shadow-sm flex items-center justify-center text-[#0B6B2B] dark:text-emerald-300 hover:bg-mint-surface"><span class="material-symbols-outlined">chevron_right</span></button>' +
        '</div>' : '') +
    '</section>';
  }

  function htmlSosmed(x) {
    var kartu = function (jenis, url) {
      var ig = jenis === 'instagram';
      return '<a href="' + UI.esc(url) + '" target="_blank" rel="noopener noreferrer" class="lp-sosmed-kartu ' + (ig ? 'lp-sosmed-ig' : 'lp-sosmed-tt') + ' relative overflow-hidden rounded-3xl p-5 sm:p-6 text-white flex items-center gap-4">' +
        (ig ? '' : '<span class="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-[#25F4EE]/25" aria-hidden="true"></span><span class="absolute right-10 -bottom-8 w-24 h-24 rounded-full bg-[#FE2C55]/30" aria-hidden="true"></span>') +
        '<span class="relative w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">' + (ig ? IKON_IG : IKON_TT).replace('width="20" height="20"', 'width="28" height="28"') + '</span>' +
        '<span class="relative flex-1 min-w-0"><span class="block text-xs font-semibold uppercase tracking-wide text-white/80">' + (ig ? 'Instagram' : 'TikTok') + '</span>' +
        '<span class="block font-title font-extrabold text-lg truncate">' + UI.esc(akunDari(url)) + '</span>' +
        '<span class="block text-xs text-white/85">' + (ig ? 'Foto & cerita kegiatan madrasah' : 'Video kegiatan & prestasi siswa') + '</span></span>' +
        '<span class="relative shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-white text-slate-900 text-xs font-bold">Ikuti<span class="material-symbols-outlined text-base">open_in_new</span></span>' +
      '</a>';
    };
    var sematan = x.instagramPost.map(function (e) {
      return '<div class="lp-sosmed-sematan"><iframe src="' + UI.esc(embedAman(e.embed)) + '" title="Postingan Instagram" loading="lazy" class="w-full block" style="height:560px;border:0" allow="encrypted-media; clipboard-write" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
    }).concat(x.tiktokVideo.map(function (e) {
      return '<div class="lp-sosmed-sematan flex justify-center" style="background:#000"><iframe src="' + UI.esc(embedAman(e.embed)) + '" title="Video TikTok" loading="lazy" class="w-full max-w-[340px] block" style="height:740px;border:0" allow="encrypted-media; fullscreen; clipboard-write" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
    }));
    return '<section id="sec-sosmed" class="lp-muncul flex flex-col gap-5" aria-labelledby="judul-sosmed">' +
      '<div><h2 id="judul-sosmed" class="font-display text-2xl text-[#0B4D22] dark:text-emerald-200">Ikuti Kami di Media Sosial</h2><span class="block w-14 h-1 rounded-full bg-[#0B6B2B] mt-2"></span></div>' +
      ((x.instagram || x.tiktok) ? '<div class="grid grid-cols-1 ' + (x.instagram && x.tiktok ? 'md:grid-cols-2' : '') + ' gap-4">' +
        (x.instagram ? kartu('instagram', x.instagram) : '') + (x.tiktok ? kartu('tiktok', x.tiktok) : '') + '</div>' : '') +
      (sematan.length ? '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">' + sematan.join('') + '</div>' : '') +
    '</section>';
  }

  function angkaId(n) { return Number(n || 0).toLocaleString('id-ID'); }

  function htmlKunjungan(k) {
    var nilai = function (v) { return k ? '<span data-hitung="' + Number(v || 0) + '">' + angkaId(v) + '</span>' : '<span class="inline-block w-12 h-6 rounded bg-slate-200 dark:bg-white/10 animate-pulse align-middle"></span>'; };
    var ubin = [
      ['today', 'Hari Ini', k && k.hariIni, true],
      ['history', 'Kemarin', k && k.kemarin],
      ['date_range', '7 Hari Terakhir', k && k.mingguIni],
      ['calendar_month', '30 Hari Terakhir', k && k.bulanIni],
      ['public', 'Total Kunjungan', k && k.total, false, true]
    ].map(function (u) {
      return '<div class="lp-stat3d' + (u[3] ? ' lp-utama' : '') + (u[4] ? ' col-span-2 sm:col-span-1' : '') + ' flex flex-col gap-1.5">' +
        '<span class="flex items-center gap-2 text-xs font-semibold ' + (u[3] ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400') + '"><span class="material-symbols-outlined text-lg ' + (u[3] ? 'text-[#F2C200]' : 'text-[#0B6B2B] dark:text-emerald-300') + '">' + u[0] + '</span>' + u[1] + '</span>' +
        '<span class="font-headline font-extrabold text-[26px] sm:text-3xl tabular-nums ' + (u[3] ? 'text-white' : 'text-slate-900 dark:text-white') + '">' + nilai(u[2]) + '</span>' +
      '</div>';
    }).join('');
    return '<div class="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">' + ubin + '</div>' +
      '<div class="lp-timbul mt-5 rounded-2xl bg-white dark:bg-dark-surface border border-slate-200/70 dark:border-white/10 p-4 sm:p-5">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
          '<p class="font-title font-bold text-sm text-slate-900 dark:text-white">Kunjungan 14 hari terakhir</p>' +
          '<p class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5"><span class="inline-block w-2.5 h-2.5 rounded-sm bg-[#F2C200]"></span>Hari ini' +
            (k ? ' • <b class="text-slate-700 dark:text-slate-200 tabular-nums">' + angkaId(k.pengunjungHariIni) + '</b> pengunjung berbeda' : '') + '</p>' +
        '</div>' +
        '<div id="lp-grafik" class="lp-grafik relative" style="height:210px">' + (k ? '' : '<div class="h-full rounded-xl bg-slate-100 dark:bg-white/5 animate-pulse"></div>') + '</div>' +
      '</div>';
  }

  var NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var NAMA_BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function tglPendek(iso, lengkap) {
    var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return iso;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return lengkap ? NAMA_HARI[d.getDay()] + ', ' + d.getDate() + ' ' + NAMA_BLN[d.getMonth()] + ' ' + d.getFullYear() : d.getDate() + ' ' + NAMA_BLN[d.getMonth()];
  }

  /** Grafik batang SVG: lebar viewBox = lebar wadah (teks tetap terbaca di HP) */
  function gambarGrafik(el, seri) {
    if (!el || !seri || !seri.length) return;
    var W = Math.max(280, el.clientWidth || 600), H = 210;
    var kiri = 34, kanan = 6, atas = 12, bawah = 26;
    var maks = 0; seri.forEach(function (x) { maks = Math.max(maks, x.kunjungan || 0); });
    var langkah = maks <= 4 ? 1 : Math.pow(10, Math.floor(Math.log10(maks / 3)));
    [1, 2, 5, 10].some(function (f) { if (maks / (langkah * f) <= 4) { langkah *= f; return true; } return false; });
    var puncak = Math.max(langkah * Math.ceil((maks || 1) / langkah), langkah);
    var tinggi = H - atas - bawah, n = seri.length, pita = (W - kiri - kanan) / n, lb = Math.max(6, Math.min(36, pita * 0.62));
    var y = function (v) { return atas + tinggi - (v / puncak) * tinggi; };
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" role="img" aria-label="Grafik kunjungan 14 hari terakhir">';
    for (var g = 0; g <= puncak; g += langkah) {
      svg += '<line class="lp-grafik-sumbu" x1="' + kiri + '" x2="' + (W - kanan) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke-width="1"' + (g ? ' stroke-dasharray="3 4"' : '') + '/>' +
        '<text class="lp-grafik-teks" x="' + (kiri - 6) + '" y="' + (y(g) + 4) + '" text-anchor="end">' + angkaId(g) + '</text>';
    }
    // Label tanggal: mulai dari "Hari ini" ke kiri, lewati yang akan bertabrakan
    var batasKiri = W + 10, labelX = '';
    for (var li = n - 1; li >= 0; li--) {
      var kiniL = li === n - 1, teksL = kiniL ? 'Hari ini' : tglPendek(seri[li].tanggal);
      var lebarL = teksL.length * 6.3, cxL = kiri + pita * li + pita / 2;
      var kananL = kiniL ? Math.min(cxL + 22, W - 2) : cxL + lebarL / 2;
      if (kananL > batasKiri - 8) continue;
      labelX += '<text class="lp-grafik-teks" x="' + (kiniL ? kananL : cxL) + '" y="' + (H - 8) + '" text-anchor="' + (kiniL ? 'end' : 'middle') + '"' + (kiniL ? ' font-weight="700"' : '') + '>' + teksL + '</text>';
      batasKiri = kananL - lebarL;
    }
    svg += labelX;
    seri.forEach(function (x, i) {
      var cx = kiri + pita * i + pita / 2, v = x.kunjungan || 0, kini = i === n - 1;
      if (v > 0) {
        var y0 = y(v), bx = cx - lb / 2, base = y(0), r = Math.min(4, (base - y0), lb / 2);
        svg += '<path class="lp-batang' + (kini ? ' lp-kini' : '') + '" data-i="' + i + '" d="M' + bx + ',' + base + 'V' + (y0 + r) + 'Q' + bx + ',' + y0 + ' ' + (bx + r) + ',' + y0 + 'H' + (bx + lb - r) + 'Q' + (bx + lb) + ',' + y0 + ' ' + (bx + lb) + ',' + (y0 + r) + 'V' + base + 'Z"/>';
      }
      svg += '<rect data-i="' + i + '" x="' + (kiri + pita * i) + '" y="' + atas + '" width="' + pita + '" height="' + tinggi + '" fill="transparent" class="lp-zona"/>';
    });
    svg += '</svg>';
    el.innerHTML = svg + '<div id="lp-grafik-tip" role="status" class="pointer-events-none absolute hidden z-10 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs shadow-lg whitespace-nowrap"></div>';
    var tip = el.querySelector('#lp-grafik-tip');
    var tunjuk = function (i) {
      el.querySelectorAll('.lp-batang').forEach(function (b) { b.classList.toggle('lp-aktif', b.getAttribute('data-i') === String(i)); });
      if (i === null) { tip.classList.add('hidden'); return; }
      var x = seri[i], cx = (kiri + pita * i + pita / 2) * (el.clientWidth / W);
      tip.innerHTML = '<b>' + UI.esc(tglPendek(x.tanggal, true)) + '</b><br>' + angkaId(x.kunjungan) + ' kunjungan • ' + angkaId(x.pengunjung) + ' pengunjung';
      tip.classList.remove('hidden');
      var lebarTip = tip.offsetWidth, tinggiTip = tip.offsetHeight, skalaY = el.clientHeight / H;
      var puncakBatang = y(x.kunjungan || 0) * skalaY;
      if (puncakBatang - tinggiTip - 8 >= 0) {
        tip.style.left = Math.max(0, Math.min(el.clientWidth - lebarTip, cx - lebarTip / 2)) + 'px';
        tip.style.top = (puncakBatang - tinggiTip - 8) + 'px';
      } else {
        // Batang terlalu tinggi: letakkan di samping agar tidak menutupi batang
        var sisi = (lb / 2 + 8) * (el.clientWidth / W);
        tip.style.left = (cx > el.clientWidth / 2 ? Math.max(0, cx - sisi - lebarTip) : Math.min(el.clientWidth - lebarTip, cx + sisi)) + 'px';
        tip.style.top = Math.max(0, puncakBatang) + 'px';
      }
    };
    el.querySelectorAll('.lp-zona').forEach(function (z) {
      var i = Number(z.getAttribute('data-i'));
      z.addEventListener('mouseenter', function () { tunjuk(i); });
      z.addEventListener('click', function () { tunjuk(i); });
    });
    el.addEventListener('mouseleave', function () { tunjuk(null); });
  }

  /** Angka naik bertahap saat bagian statistik terlihat */
  function animasiAngka(wadah) {
    var el = wadah.querySelectorAll('[data-hitung]');
    if (REDUKSI_GERAK || !el.length) return;
    var mulai = null, dur = 1100;
    var target = Array.prototype.map.call(el, function (e) { return Number(e.getAttribute('data-hitung')) || 0; });
    el.forEach(function (e) { e.textContent = '0'; });
    var langkah = function (t) {
      if (!mulai) mulai = t;
      var p = Math.min(1, (t - mulai) / dur), e = 1 - Math.pow(1 - p, 3);
      el.forEach(function (x, i) { x.textContent = angkaId(Math.round(target[i] * e)); });
      if (p < 1) global.requestAnimationFrame(langkah);
    };
    global.requestAnimationFrame(langkah);
  }

  function isiKunjungan(animasi) {
    var wadah = document.getElementById('lp-kunj');
    if (!wadah || !_kunj) return;
    wadah.innerHTML = htmlKunjungan(_kunj);
    var sejak = document.getElementById('lp-kunj-sejak');
    if (sejak) sejak.textContent = 'Tercatat sejak ' + tglPanjang(_kunj.sejak) + ' • Total ' + angkaId(_kunj.totalPengunjung) + ' pengunjung';
    gambarGrafik(document.getElementById('lp-grafik'), _kunj.seri);
    if (!animasi) return;
    if ('IntersectionObserver' in global) {
      var io = new IntersectionObserver(function (en) {
        if (en.some(function (e) { return e.isIntersecting; })) { io.disconnect(); animasiAngka(wadah); }
      }, { threshold: 0.3 });
      io.observe(wadah);
    }
  }

  function tanggalLokal() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /** Catat kunjungan sekali per sesi peramban; pengunjung unik = perangkat berbeda per hari */
  function mulaiKunjungan() {
    if (_kunj) { isiKunjungan(false); return; }
    if (_kunjDiminta) return;
    _kunjDiminta = true;
    var sesi = false, hariLalu = '';
    try { sesi = sessionStorage.getItem('sirfal_kunj_sesi') === '1'; hariLalu = localStorage.getItem('sirfal_kunj_hari') || ''; } catch (e) {}
    var hari = tanggalLokal();
    var muat = function () {
      API.call('public.kunjungan', { catat: !sesi, baru: !sesi && hariLalu !== hari }).then(function (res) {
        if (!res || !res.success || !res.data) { _kunjDiminta = false; return; }
        try { sessionStorage.setItem('sirfal_kunj_sesi', '1'); localStorage.setItem('sirfal_kunj_hari', hari); } catch (e) {}
        _kunj = res.data;
        if (App.currentRoute() === 'landing') isiKunjungan(true);
      }).catch(function () { _kunjDiminta = false; });
    };
    // Tunda sedikit agar tidak berebut dengan pemuatan isi landing
    setTimeout(muat, 900);
  }

  /** Efek 3D: kemiringan kartu hero mengikuti kursor + bagian muncul saat digulir */
  function pasang3D(root, aktif) {
    var akar = document.getElementById('lp-akar');
    if (!akar || !aktif) return;
    var stack = document.getElementById('lp-stack');
    var halus = global.matchMedia && global.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (stack && halus && !REDUKSI_GERAK) {
      var hero = document.getElementById('sec-beranda'), raf = 0;
      hero.addEventListener('pointermove', function (e) {
        if (raf) return;
        raf = global.requestAnimationFrame(function () {
          raf = 0;
          var r = stack.getBoundingClientRect();
          var dx = (e.clientX - (r.left + r.width / 2)) / global.innerWidth;
          var dy = (e.clientY - (r.top + r.height / 2)) / global.innerHeight;
          stack.style.setProperty('--ry', (-10 + dx * 16).toFixed(2) + 'deg');
          stack.style.setProperty('--rx', (5 - dy * 10).toFixed(2) + 'deg');
        });
      });
      hero.addEventListener('pointerleave', function () { stack.style.removeProperty('--ry'); stack.style.removeProperty('--rx'); });
    }
    if (REDUKSI_GERAK || !('IntersectionObserver' in global)) return;
    var bagian = root.querySelectorAll('.lp-muncul');
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('lp-in'); io.unobserve(e.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    bagian.forEach(function (b) {
      // Bagian yang sudah terlihat saat halaman dibuka langsung tampil (tanpa kedip)
      var r = b.getBoundingClientRect();
      if (r.top < global.innerHeight) b.classList.add('lp-in'); else io.observe(b);
    });
    akar.classList.add('lp-anim');
    // Pengaman: apa pun yang terjadi, semua bagian tampil setelah 4 detik
    setTimeout(function () { bagian.forEach(function (b) { b.classList.add('lp-in'); }); }, 4000);
  }

  /** Karusel testimoni 3D (coverflow): geser, tombol, titik, dan putar otomatis */
  function pasangKarusel(root, n, tigaD) {
    var cf = document.getElementById('lp-cf'), jalur = document.getElementById('lp-cf-jalur');
    if (!cf || !jalur) return;
    var kartu = Array.prototype.slice.call(jalur.querySelectorAll('.lp-cf-kartu'));
    var titik = Array.prototype.slice.call(root.querySelectorAll('.lp-cf-titik'));
    var kini = 0, jeda = false;
    var ukur = function () {
      var t = 0; kartu.forEach(function (k) { t = Math.max(t, k.offsetHeight); });
      jalur.style.height = (t + 6) + 'px';
    };
    var atur = function () {
      var lebar = kartu[0].offsetWidth, hp = global.innerWidth < 640;
      kartu.forEach(function (k, i) {
        var d = i - kini;
        if (d > n / 2) d -= n;
        if (d < -n / 2) d += n;
        var a = Math.abs(d);
        var geser = d * lebar * (hp ? 0.84 : 0.7);
        k.style.transform = tigaD
          ? 'translateX(' + geser + 'px) translateZ(' + (-a * 170) + 'px) rotateY(' + (-d * 32) + 'deg)'
          : 'translateX(' + (d * (lebar + 20)) + 'px) scale(' + (a ? 0.92 : 1) + ')';
        var sembunyi = a > 2 || (a === 2 && n <= 4);
        k.style.opacity = sembunyi ? '0' : (a === 0 ? '1' : (a === 1 ? '0.75' : '0.35'));
        k.style.filter = a ? 'saturate(.75)' : '';
        k.style.zIndex = String(20 - a);
        k.style.pointerEvents = sembunyi ? 'none' : '';
        k.setAttribute('data-pusat', a === 0 ? '1' : '0');
        k.setAttribute('aria-hidden', a === 0 ? 'false' : 'true');
      });
      titik.forEach(function (t, i) { t.setAttribute('aria-current', i === kini ? 'true' : 'false'); });
    };
    var ke = function (i) { kini = (i + n) % n; atur(); };
    ukur(); atur();
    var bKiri = document.getElementById('lp-cf-kiri'), bKanan = document.getElementById('lp-cf-kanan');
    if (bKiri) bKiri.onclick = function () { ke(kini - 1); };
    if (bKanan) bKanan.onclick = function () { ke(kini + 1); };
    titik.forEach(function (t) { t.onclick = function () { ke(Number(t.getAttribute('data-ke'))); }; });
    kartu.forEach(function (k, i) { k.addEventListener('click', function () { if (i !== kini) ke(i); }); });
    var x0 = null;
    cf.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    cf.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) ke(kini + (dx < 0 ? 1 : -1));
    });
    cf.addEventListener('mouseenter', function () { jeda = true; });
    cf.addEventListener('mouseleave', function () { jeda = false; });
    cf.addEventListener('focusin', function () { jeda = true; });
    cf.addEventListener('focusout', function () { jeda = false; });
    var ubah = function () { if (!document.body.contains(cf)) { global.removeEventListener('resize', ubah); return; } ukur(); atur(); };
    global.addEventListener('resize', ubah);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (document.body.contains(cf)) ukur(); });
    if (n > 1 && !REDUKSI_GERAK) {
      var jam = setInterval(function () {
        if (!document.body.contains(cf)) { clearInterval(jam); return; }
        if (!jeda && !document.hidden) ke(kini + 1);
      }, 6500);
    }
  }

  function paintLanding(root, data) {
    var s = data.settings || {};
    var st = data.stats || {};
    var ppdbAktif = s.ppdb_aktif !== 'Tidak' && s.fitur_ppdb !== 'Tidak';
    var artikel = data.artikel || [];
    // v1.13.15: yang sudah lewat tanggal berakhir tidak ditampilkan
    var pengumuman = (data.pengumuman || []).filter(function (x) { return !global.PengumumanPortal || PengumumanPortal.berlaku(x); });
    var galeri = data.galeri || [];
    var kalender = data.kalender || [];
    var nama = s.nama_madrasah || 'MAS Sirojul Athfal';
    var gambarHero = urlGambarAman(s.hero_gambar) || urlGambarAman((galeri.filter(function (g) { return g.GambarURL; })[0] || {}).GambarURL);
    var fotoKepsek = urlGambarAman(s.foto_kepsek);
    var layanan = daftarLayanan(ppdbAktif);
    var tileUtama = layanan.slice(0, 8);
    var utama = artikel.filter(function (a) { return urlGambarAman(a.GambarURL); })[0] || artikel[0];
    var lainnya = artikel.filter(function (a) { return a !== utama; }).slice(0, 4);

    var ikonTile = function (l) {
      return '<a href="' + l.href + '" class="lp-tile shrink-0 w-[132px] sm:w-auto bg-white dark:bg-dark-surface rounded-2xl shadow-md border border-slate-100 dark:border-white/10 px-3 py-4 flex flex-col items-center justify-center gap-2.5 text-center min-h-[112px]">' +
        '<span class="w-12 h-12 rounded-full flex items-center justify-center ring-4" style="background:' + l.warna + '14;color:' + l.warna + ';--tw-ring-color:' + l.warna + '1f"><span class="material-symbols-outlined text-[26px]">' + l.ikon + '</span></span>' +
        '<span class="text-[12.5px] leading-snug font-semibold text-slate-800 dark:text-slate-100">' + UI.esc(l.label) + '</span></a>';
    };
    var indeks = [
      ['Siswa Aktif', Number(st.siswaAktif || 0).toLocaleString('id-ID')],
      ['Guru & Staf', Number(st.guruTersertifikasi || 0).toLocaleString('id-ID')],
      ['Pendaftar PPDB', (st.pendaftarPpdb || 0) + (st.kuotaPpdb ? ' / ' + st.kuotaPpdb : '')],
      ['Tahun Akademik', (s.tahun_akademik_aktif || '-') + (s.semester_aktif ? ' ' + s.semester_aktif : '')],
      ['Akreditasi', s.akreditasi || '-'],
      ['Berita Terbit', String(artikel.length)],
      ['Agenda Mendatang', String(kalender.length)]
    ];
    /* v1.13.7 */
    var pakai3d = s.tampilan_3d !== 'Tidak';
    var testimoni = ambilTestimoni(data);
    var sosmed = ambilSosmed(data);
    var adaSosmed = !!(sosmed.instagram || sosmed.tiktok || sosmed.instagramPost.length || sosmed.tiktokVideo.length);
    var tampilKunj = s.kunjungan_tampil !== 'Tidak';
    var tampilTesti = s.testimoni_tampil !== 'Tidak';
    var itemIndeks = indeks.map(function (x) {
      return '<span class="inline-flex items-center gap-2 text-sm"><span class="text-light-primary dark:text-emerald-300 font-semibold">' + UI.esc(x[0]) + '</span><span class="font-headline font-bold text-slate-900 dark:text-white tabular-nums">' + UI.esc(x[1]) + '</span><span class="text-slate-300">•</span></span>';
    }).join('');

    root.innerHTML =
      '<div id="lp-akar" class="min-h-dvh flex flex-col view-enter bg-[#F7F8F6] dark:bg-dark-bg' + (pakai3d ? ' lp-3d' : '') + '">' +
        /* Header */
        '<header class="sticky top-0 z-30 bg-white/95 dark:bg-dark-surface/95 backdrop-blur border-b border-slate-200/70 dark:border-white/10">' +
          '<div class="max-w-[1320px] mx-auto px-4 sm:px-8 h-[72px] flex items-center justify-between gap-4">' +
            '<a href="#landing" class="flex items-center gap-3 shrink-0">' +
              '<img src="img/logo.png" alt="Logo ' + UI.esc(nama) + '" class="w-11 h-11 object-contain">' +
              '<div><p class="font-title font-extrabold text-[15px] sm:text-base text-[#0B4D22] dark:text-white leading-tight">' + UI.esc(nama) + '</p>' +
              '<p class="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">' + UI.esc(s.subjudul_portal || 'Portal Resmi & SIM-SIRFAL') + '</p></div>' +
            '</a>' +
            '<nav aria-label="Navigasi publik utama" class="hidden lg:flex items-center gap-7">' +
              [['#sec-beranda', 'Beranda'], ['#sec-layanan', 'Layanan'], ['#sec-pojok', 'Profil'], ['#sec-berita', 'Berita'], ['#sec-agenda', 'Agenda'], ['#sec-galeri', 'Galeri'], ['#sec-kontak', 'Kontak']].map(function (n, i) {
                return '<a href="' + n[0] + '" class="text-sm font-semibold ' + (i === 0 ? 'text-[#0B6B2B] dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300 hover:text-[#0B6B2B]') + '">' + n[1] + '</a>';
              }).join('') +
            '</nav>' +
            '<div class="flex items-center gap-2 shrink-0">' +
              '<button type="button" onclick="App.toggleTheme()" aria-label="Ubah tema" class="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-dark-surface-2 flex items-center justify-center text-slate-600 dark:text-slate-200"><span class="material-symbols-outlined text-xl">dark_mode</span></button>' +
              (ppdbAktif ? '<span class="hidden sm:inline-flex"><a href="#ppdb" class="btn-pill btn-outline text-sm">Daftar PPDB</a></span>' : '') +
              '<a href="#login" class="btn-pill text-sm text-white bg-[#0B6B2B] hover:bg-[#095723] shadow-sm"><span class="material-symbols-outlined text-lg">login</span><span class="sm:hidden">Masuk</span><span class="hidden sm:inline">' + UI.esc(s.hero_cta_masuk || 'Masuk') + '</span></a>' +
            '</div>' +
          '</div>' +
        '</header>' +

        /* Hero + pita hijau melengkung + ubin layanan */
        '<section id="sec-beranda" class="lp-hero relative overflow-hidden">' +
          '<div class="lp-hero-dots absolute inset-0 pointer-events-none" aria-hidden="true"></div>' +
          '<div class="lp-kubus lp-kubus-lg" style="--s:34px;left:47%;top:34%" aria-hidden="true">' + sisiKubus() + '</div>' +
          '<div class="lp-kubus lp-kubus-lg" style="--s:22px;left:44%;top:9%;animation-duration:22s;animation-direction:reverse" aria-hidden="true">' + sisiKubus() + '</div>' +
          '<div class="relative max-w-[1320px] mx-auto px-4 sm:px-8 pt-10 sm:pt-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">' +
            '<div class="lg:col-span-6 flex flex-col gap-5 pb-6 lg:pb-28">' +
              (s.hero_badge ? '<span class="self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-white/10 border border-emerald-200/70 dark:border-white/10 text-[#0B6B2B] dark:text-emerald-300 text-xs font-semibold"><span class="material-symbols-outlined text-sm">verified</span>' + UI.esc(s.hero_badge) + '</span>' : '') +
              '<h1 class="font-display font-extrabold text-[34px] leading-[1.12] sm:text-5xl sm:leading-[1.1] xl:text-[56px] tracking-tight">' +
                '<span class="block text-[#0B3D1C] dark:text-white">' + UI.esc(s.hero_judul || 'Yuk, Belajar di') + '</span>' +
                '<span class="lp-swoosh text-[#11843A] dark:text-emerald-400">' + UI.esc(s.hero_judul_2 || (nama + '!')) +
                  '<svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13 C 70 4, 160 3, 297 9" fill="none" stroke="#F2C200" stroke-width="5" stroke-linecap="round"/></svg></span>' +
              '</h1>' +
              '<p class="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">' + UI.esc(s.hero_subjudul || '') + '</p>' +
              '<div class="flex flex-wrap gap-3 pt-1">' +
                (ppdbAktif ? '<a href="#ppdb" class="btn-pill text-white bg-[#0B6B2B] hover:bg-[#095723] shadow-md"><span>' + UI.esc(s.hero_cta_daftar || 'Daftar PPDB') + '</span><span class="material-symbols-outlined text-lg">arrow_forward</span></a>' : '') +
                '<a href="#sec-layanan" class="btn-pill btn-outline bg-white/70 dark:bg-transparent">Lihat Layanan</a>' +
              '</div>' +
            '</div>' +
            '<div class="lg:col-span-6 relative lp-scene">' +
              '<div id="lp-stack" class="lp-stack ml-auto w-full max-w-[640px]">' +
              '<div class="lp-slab lp-slab-2" aria-hidden="true"></div><div class="lp-slab lp-slab-1" aria-hidden="true"></div>' +
              '<div class="lp-foto relative ml-auto w-full max-w-[640px] aspect-[16/10] rounded-t-[56px] rounded-b-none overflow-hidden shadow-2xl ring-1 ring-black/5 bg-gradient-to-br from-[#0B6B2B] to-[#16A34A]">' +
                (gambarHero
                  ? '<img src="' + UI.esc(gambarHero) + '" alt="Kegiatan ' + UI.esc(nama) + '" class="w-full h-full object-cover">'
                  : '<div class="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white"><span class="w-32 h-32 rounded-full bg-white flex items-center justify-center shadow-xl"><img src="img/logo.png" alt="" class="w-24 h-24 object-contain"></span><p class="font-title font-bold text-lg">' + UI.esc(nama) + '</p><p class="text-xs text-emerald-100">Atur foto hero di Informasi → Pengaturan Landing Page</p></div>') +
                '<div class="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/25 to-transparent"></div>' +
              '</div>' +
              '<div class="lp-koin" aria-hidden="true"><div class="lp-koin-putar">' +
                '<span class="lp-koin-tepi" style="transform:translateZ(-3px)"></span><span class="lp-koin-tepi" style="transform:translateZ(-1px)"></span><span class="lp-koin-tepi" style="transform:translateZ(1px)"></span><span class="lp-koin-tepi" style="transform:translateZ(3px)"></span>' +
                '<span class="lp-koin-muka lp-koin-depan"><img src="img/logo.png" alt=""></span>' +
                '<span class="lp-koin-muka lp-koin-belakang"><img src="img/logo.png" alt=""></span>' +
              '</div></div>' +
              '<div class="lp-chip lp-chip-a" aria-hidden="true"><span class="lp-chip-ikon"><span class="material-symbols-outlined text-xl">groups</span></span><span><small>Siswa Aktif</small>' + Number(st.siswaAktif || 0).toLocaleString('id-ID') + '</span></div>' +
              (s.akreditasi ? '<div class="lp-chip lp-chip-b" aria-hidden="true"><span class="lp-chip-ikon"><span class="material-symbols-outlined text-xl">workspace_premium</span></span><span><small>Akreditasi</small>' + UI.esc(s.akreditasi) + '</span></div>' : '') +
              '</div>' +
            '</div>' +
          '</div>' +
          /* pita hijau melengkung dengan tepi kuning */
          '<div class="relative -mt-16 sm:-mt-24 lg:-mt-32" aria-hidden="true">' +
            '<svg viewBox="0 0 1440 140" preserveAspectRatio="none" class="block w-full h-[70px] sm:h-[110px] lg:h-[140px]">' +
              '<path d="M0,52 C360,128 980,128 1440,22 L1440,140 L0,140 Z" fill="#F2C200"/>' +
              '<path d="M0,64 C360,140 980,140 1440,34 L1440,140 L0,140 Z" fill="#0B6B2B"/>' +
            '</svg>' +
          '</div>' +
          '<div id="sec-layanan" class="lp-band relative pb-8 sm:pb-10">' +
            '<div class="max-w-[1320px] mx-auto px-4 sm:px-8 -mt-10 sm:-mt-14 lg:-mt-20">' +
              '<div class="lp-ubin-wadah flex sm:grid sm:grid-cols-3 lg:grid-cols-9 gap-3 overflow-x-auto pb-2 sm:pb-0 snap-x">' +
                tileUtama.map(ikonTile).join('') +
                '<button type="button" id="lp-semua" class="lp-tile shrink-0 w-[132px] sm:w-auto bg-white dark:bg-dark-surface rounded-2xl shadow-md border border-slate-100 dark:border-white/10 px-3 py-4 flex flex-col items-center justify-center gap-2.5 text-center min-h-[112px]">' +
                  '<span class="w-12 h-12 rounded-full flex items-center justify-center bg-[#0B6B2B] text-white"><span class="material-symbols-outlined text-[26px]">apps</span></span>' +
                  '<span class="text-[12.5px] font-semibold text-[#0B6B2B] dark:text-emerald-300">Semua Layanan</span></button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<main class="max-w-[1320px] mx-auto w-full px-4 sm:px-8 py-8 sm:py-10 flex flex-col gap-8 sm:gap-10">' +
          /* Ticker data madrasah */
          '<div class="lp-timbul flex items-stretch rounded-xl overflow-hidden bg-white dark:bg-dark-surface border border-slate-200/80 dark:border-white/10 shadow-sm">' +
            '<span class="shrink-0 px-4 flex items-center bg-[#0B6B2B] text-white text-xs sm:text-sm font-bold tracking-wide">DATA MADRASAH</span>' +
            '<div class="lp-ticker flex-1 py-2.5"><div class="lp-ticker-track">' + itemIndeks + itemIndeks + '</div></div>' +
          '</div>' +

          /* Pojok Kepala Madrasah */
          '<section id="sec-pojok" class="lp-pojok lp-timbul lp-muncul relative rounded-2xl border border-emerald-100 dark:border-white/10 shadow-sm p-5 sm:p-7 overflow-hidden">' +
            '<div class="flex items-start justify-between gap-4">' +
              '<div><h2 class="font-display text-2xl sm:text-[28px] text-[#0B4D22] dark:text-emerald-200 tracking-tight">POJOK KEPALA MADRASAH</h2><span class="block w-14 h-1 rounded-full bg-[#0B6B2B] mt-2"></span></div>' +
              '<a href="#sec-berita" class="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-[#0B6B2B] dark:text-emerald-300 hover:underline">Selengkapnya<span class="material-symbols-outlined text-lg">arrow_forward</span></a>' +
            '</div>' +
            '<div class="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">' +
              '<div class="lg:col-span-9 flex flex-col gap-5">' +
                (s.sambutan_kepsek ? '<blockquote class="text-[15px] leading-relaxed text-slate-700 dark:text-slate-200 border-l-4 border-[#F2C200] pl-4 italic">“' + UI.esc(s.sambutan_kepsek) + '”' + (s.nama_kepsek ? '<footer class="not-italic text-xs font-semibold text-[#0B6B2B] dark:text-emerald-300 mt-2">— ' + UI.esc(s.nama_kepsek) + ', Kepala Madrasah</footer>' : '') + '</blockquote>' : '') +
                (artikel.length ? '<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">' + artikel.slice(0, 4).map(function (a) {
                  return '<a href="#sec-berita" class="group flex flex-col gap-1.5"><p class="font-semibold text-[15px] leading-snug text-slate-900 dark:text-white group-hover:text-[#0B6B2B]">' + UI.esc(a.Judul) + '</p><p class="text-xs text-slate-400">' + UI.esc(tglPanjang(a.TanggalTerbit)) + '</p></a>';
                }).join('') + '</div>' : '') +
                (s.visi_misi ? '<p class="text-sm text-slate-600 dark:text-slate-300"><b class="text-[#0B4D22] dark:text-emerald-200">Visi:</b> ' + UI.esc(s.visi_misi) + '</p>' : '') +
              '</div>' +
              '<div class="hidden lg:flex lg:col-span-3 justify-end">' +
                (fotoKepsek
                  ? '<img src="' + UI.esc(fotoKepsek) + '" alt="' + UI.esc(s.nama_kepsek || 'Kepala Madrasah') + '" class="w-40 h-48 object-cover rounded-3xl shadow-lg ring-4 ring-white dark:ring-dark-surface">'
                  : '<div class="w-40 h-48 rounded-3xl bg-white/70 dark:bg-white/5 ring-1 ring-emerald-100 dark:ring-white/10 flex items-center justify-center"><img src="img/logo.png" alt="" class="w-28 h-28 object-contain opacity-90"></div>') +
              '</div>' +
            '</div>' +
          '</section>' +

          /* Berita: utama besar di kiri, daftar di kanan */
          '<section id="sec-berita" class="lp-muncul grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">' +
            '<div class="lg:col-span-7">' +
              (utama ?
                '<article class="lp-angkat relative rounded-2xl overflow-hidden bg-slate-900 min-h-[300px] sm:min-h-[420px] flex items-end shadow-md">' +
                  (urlGambarAman(utama.GambarURL) ? '<img src="' + UI.esc(urlGambarAman(utama.GambarURL)) + '" alt="" class="absolute inset-0 w-full h-full object-cover">' : '<div class="absolute inset-0 bg-gradient-to-br from-[#0B6B2B] to-[#0E7490]"></div>') +
                  '<div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"></div>' +
                  '<div class="relative p-5 sm:p-7 text-white flex flex-col gap-2">' +
                    '<span class="self-start px-2.5 py-0.5 rounded bg-[#F2C200] text-[#0B3D1C] text-[11px] font-bold uppercase tracking-wide">' + UI.esc(utama.Kategori || 'Berita') + '</span>' +
                    '<h3 class="font-display font-bold text-xl sm:text-3xl leading-tight">' + UI.esc(utama.Judul) + '</h3>' +
                    (utama.Ringkasan ? '<p class="text-sm text-white/85 max-w-2xl line-clamp-2">' + UI.esc(utama.Ringkasan) + '</p>' : '') +
                    '<p class="text-xs text-white/70">' + UI.esc(utama.Penulis || 'Humas') + ' • ' + UI.esc(tglPanjang(utama.TanggalTerbit)) + '</p>' +
                  '</div>' +
                '</article>'
                : '<div class="rounded-2xl bg-white dark:bg-dark-surface p-8 text-sm text-slate-500 border border-slate-200/70">Belum ada berita yang diterbitkan.</div>') +
            '</div>' +
            '<div class="lg:col-span-5 flex flex-col divide-y divide-slate-200 dark:divide-white/10">' +
              lainnya.map(function (a) {
                var g = urlGambarAman(a.GambarURL);
                return '<article class="py-4 first:pt-0 flex gap-4">' +
                  '<div class="flex-1 min-w-0"><p class="text-[11px] font-semibold uppercase tracking-wide text-[#11843A] dark:text-emerald-300">' + UI.esc(a.Kategori || 'Berita') + '</p>' +
                  '<h3 class="font-semibold text-[15px] leading-snug text-slate-900 dark:text-white mt-1">' + UI.esc(a.Judul) + '</h3>' +
                  '<p class="text-xs text-slate-400 mt-1.5">' + UI.esc(tglPanjang(a.TanggalTerbit)) + '</p></div>' +
                  (g ? '<img src="' + UI.esc(g) + '" alt="" class="w-24 h-24 sm:w-28 sm:h-24 rounded-xl object-cover shrink-0">' : '<div class="w-24 h-24 sm:w-28 sm:h-24 rounded-xl bg-mint-surface dark:bg-emerald-950 flex items-center justify-center shrink-0 text-[#0B6B2B]"><span class="material-symbols-outlined text-3xl">article</span></div>') +
                '</article>';
              }).join('') +
              (!lainnya.length && utama ? '<p class="text-sm text-slate-500 py-4">Berita lainnya akan tampil di sini.</p>' : '') +
            '</div>' +
          '</section>' +

          /* Pengumuman & agenda */
          '<section id="sec-agenda" class="lp-muncul grid grid-cols-1 lg:grid-cols-2 gap-6">' +
            '<div class="lp-timbul lp-angkat bg-white dark:bg-dark-surface rounded-2xl border border-slate-200/70 dark:border-white/10 p-5 sm:p-6 flex flex-col gap-3">' +
              '<h2 class="font-headline font-bold text-lg text-[#0B4D22] dark:text-white flex items-center gap-2"><span class="material-symbols-outlined">campaign</span>Pengumuman</h2>' +
              (pengumuman.length ? pengumuman.slice(0, 4).map(function (p) {
                return '<article class="p-3.5 rounded-xl bg-[#F7F8F6] dark:bg-dark-surface-2"><p class="font-semibold text-sm text-slate-900 dark:text-white">' + UI.esc(p.Judul) + '</p><p class="text-xs text-slate-600 dark:text-slate-300 mt-1">' + UI.esc(p.Isi) + '</p><p class="text-[11px] text-slate-400 mt-1">' + UI.esc(tglPanjang(p.TanggalTerbit)) + '</p></article>';
              }).join('') : '<p class="text-sm text-slate-500">Belum ada pengumuman.</p>') +
            '</div>' +
            '<div class="lp-timbul lp-angkat bg-white dark:bg-dark-surface rounded-2xl border border-slate-200/70 dark:border-white/10 p-5 sm:p-6 flex flex-col gap-3">' +
              '<h2 class="font-headline font-bold text-lg text-[#0B4D22] dark:text-white flex items-center gap-2"><span class="material-symbols-outlined">event</span>Agenda Madrasah</h2>' +
              (kalender.length ? kalender.slice(0, 5).map(function (k) {
                var m = String(k.TanggalMulai || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
                var bl = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
                return '<article class="flex items-center gap-3.5">' +
                  '<div class="w-14 shrink-0 rounded-xl overflow-hidden text-center border border-emerald-100 dark:border-white/10"><p class="bg-[#0B6B2B] text-white text-[10px] font-bold py-0.5">' + (m ? bl[Number(m[2]) - 1] : '-') + '</p><p class="font-headline font-bold text-xl py-1 text-slate-900 dark:text-white">' + (m ? Number(m[3]) : '') + '</p></div>' +
                  '<div class="min-w-0"><p class="font-semibold text-sm text-slate-900 dark:text-white">' + UI.esc(k.Judul) + '</p><p class="text-xs text-slate-500">' + UI.esc(k.Lokasi || '') + '</p></div></article>';
              }).join('') : '<p class="text-sm text-slate-500">Belum ada agenda.</p>') +
            '</div>' +
          '</section>' +

          /* Banner PPDB */
          (ppdbAktif ?
            '<section id="sec-ppdb" class="lp-muncul relative overflow-hidden rounded-3xl bg-[#0B6B2B] text-white p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">' +
              '<div class="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-[#F2C200]/20" aria-hidden="true"></div>' +
              '<div class="lp-kubus lp-kubus-md" style="--s:40px;right:30%;top:18%" aria-hidden="true">' + sisiKubus() + '</div>' +
              '<div class="relative max-w-xl"><span class="px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">PPDB / SPMB ' + UI.esc(s.tahun_akademik_aktif || '') + '</span>' +
                '<h2 class="font-headline font-bold text-2xl sm:text-3xl mt-3">' + UI.esc(s.ppdb_banner_judul || 'Penerimaan Peserta Didik Baru Telah Dibuka') + '</h2>' +
                '<p class="text-sm sm:text-base text-emerald-100 mt-2">' + UI.esc(s.ppdb_banner_subjudul || '') + '</p></div>' +
              '<div class="relative flex flex-wrap gap-3 shrink-0"><a href="#ppdb" class="btn-pill bg-[#F2C200] text-[#0B3D1C] hover:bg-yellow-300 font-bold shadow-md">Isi Formulir PPDB</a><a href="#ppdb-cek" class="btn-pill bg-white/15 text-white hover:bg-white/25">Cek Status</a></div>' +
            '</section>' : '') +

          /* v1.13.7 Testimoni alumni (karusel 3D) */
          (tampilTesti ? htmlTestimoni(s, testimoni) : '') +

          /* Galeri & kontak */
          '<section id="sec-galeri" class="lp-muncul flex flex-col gap-4">' +
            '<div class="flex items-end justify-between"><div><h2 class="font-display text-2xl text-[#0B4D22] dark:text-emerald-200">Galeri Kegiatan</h2><span class="block w-14 h-1 rounded-full bg-[#0B6B2B] mt-2"></span></div></div>' +
            '<div class="grid grid-cols-2 md:grid-cols-4 gap-3">' +
              (galeri.length ? galeri.slice(0, 8).map(function (g, i) {
                var u = urlGambarAman(g.GambarURL);
                return '<figure class="lp-angkat relative rounded-2xl overflow-hidden bg-white dark:bg-dark-surface border border-slate-200/70 dark:border-white/10 ' + (i === 0 ? 'md:col-span-2 md:row-span-2' : '') + '">' +
                  (u ? '<img src="' + UI.esc(u) + '" alt="' + UI.esc(g.Judul) + '" class="w-full h-full min-h-[140px] object-cover">' : '<div class="h-full min-h-[140px] flex items-center justify-center text-[#0B6B2B]"><span class="material-symbols-outlined text-4xl">photo_library</span></div>') +
                  '<figcaption class="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/70 to-transparent text-white text-xs font-semibold">' + UI.esc(g.Judul) + '</figcaption></figure>';
              }).join('') : '<p class="col-span-full text-sm text-slate-500">Belum ada foto kegiatan.</p>') +
            '</div>' +
          '</section>' +

          /* v1.13.7 Instagram & TikTok */
          (adaSosmed ? htmlSosmed(sosmed) : '') +

          '<section id="sec-kontak" class="lp-timbul lp-muncul grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white dark:bg-dark-surface rounded-2xl border border-slate-200/70 dark:border-white/10 p-5 sm:p-7">' +
            '<div class="lg:col-span-5 flex flex-col gap-3">' +
              '<h2 class="font-display text-2xl text-[#0B4D22] dark:text-emerald-200">Hubungi Kami</h2>' +
              '<p class="text-sm text-slate-600 dark:text-slate-300 flex gap-2"><span class="material-symbols-outlined text-[#0B6B2B]">location_on</span>' + UI.esc(s.alamat || '') + '</p>' +
              (s.telepon ? '<p class="text-sm text-slate-600 dark:text-slate-300 flex gap-2"><span class="material-symbols-outlined text-[#0B6B2B]">call</span>' + UI.esc(s.telepon) + '</p>' : '') +
              (s.email_resmi ? '<p class="text-sm text-slate-600 dark:text-slate-300 flex gap-2"><span class="material-symbols-outlined text-[#0B6B2B]">mail</span>' + UI.esc(s.email_resmi) + '</p>' : '') +
            '</div>' +
            '<form id="form-kontak-publik" class="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">' +
              '<div><label class="text-xs font-semibold block mb-1">Nama Lengkap</label><input required name="nama" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm" placeholder="Nama Bapak/Ibu"></div>' +
              '<div><label class="text-xs font-semibold block mb-1">No. WhatsApp / Email</label><input required name="kontak" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm" placeholder="0812..."></div>' +
              '<div class="sm:col-span-2"><label class="text-xs font-semibold block mb-1">Pesan</label><textarea required name="pesan" rows="3" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm" placeholder="Tulis pertanyaan Anda..."></textarea></div>' +
              '<div class="sm:col-span-2 flex justify-end"><button type="submit" class="btn-pill text-sm text-white bg-[#0B6B2B] hover:bg-[#095723]">Kirim Pesan</button></div>' +
            '</form>' +
          '</section>' +

          /* v1.13.7 Volume kunjungan web */
          (tampilKunj ?
            '<section id="sec-kunjungan" class="lp-muncul flex flex-col gap-4" aria-labelledby="judul-kunjungan">' +
              '<div class="flex flex-wrap items-end justify-between gap-2"><div><h2 id="judul-kunjungan" class="font-display text-2xl text-[#0B4D22] dark:text-emerald-200">Statistik Kunjungan Website</h2><span class="block w-14 h-1 rounded-full bg-[#0B6B2B] mt-2"></span></div>' +
              '<p id="lp-kunj-sejak" class="text-xs text-slate-500 dark:text-slate-400"></p></div>' +
              '<div id="lp-kunj">' + htmlKunjungan(_kunj) + '</div>' +
            '</section>' : '') +
        '</main>' +

        '<footer class="mt-auto bg-[#0B3D1C] text-emerald-50">' +
          '<div class="h-1.5 bg-[#F2C200]"></div>' +
          '<div class="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">' +
            '<div class="flex items-center gap-3"><img src="img/logo.png" alt="" class="w-12 h-12 object-contain bg-white rounded-xl p-1"><div><p class="font-title font-bold">' + UI.esc(nama) + '</p><p class="text-xs text-emerald-200">' + UI.esc(s.alamat || '') + '</p></div></div>' +
            '<div class="flex flex-col items-start md:items-end gap-3">' +
              (sosmed.instagram || sosmed.tiktok ? '<div class="flex items-center gap-2">' +
                (sosmed.instagram ? '<a href="' + UI.esc(sosmed.instagram) + '" target="_blank" rel="noopener noreferrer" aria-label="Instagram ' + UI.esc(nama) + '" class="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">' + IKON_IG + '</a>' : '') +
                (sosmed.tiktok ? '<a href="' + UI.esc(sosmed.tiktok) + '" target="_blank" rel="noopener noreferrer" aria-label="TikTok ' + UI.esc(nama) + '" class="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">' + IKON_TT + '</a>' : '') +
              '</div>' : '') +
              '<p class="text-xs text-emerald-200">' + UI.esc(s.footer_teks || ('© ' + new Date().getFullYear() + ' ' + nama + ' • Ditenagai SIM-SIRFAL')) + '</p>' +
            '</div>' +
          '</div>' +
        '</footer>' +
      '</div>';

    var btnSemua = document.getElementById('lp-semua');
    if (btnSemua) btnSemua.onclick = function () {
      var semuaLayanan = layanan.concat([
        tampilTesti ? { href: '#sec-alumni', ikon: 'reviews', label: 'Testimoni Alumni', warna: '#A16207' } : null,
        adaSosmed ? { href: '#sec-sosmed', ikon: 'share', label: 'Instagram & TikTok', warna: '#BE185D' } : null,
        tampilKunj ? { href: '#sec-kunjungan', ikon: 'monitoring', label: 'Statistik Kunjungan', warna: '#0B6B2B' } : null
      ].filter(Boolean));
      UI.openModal('Semua Layanan', '<div class="grid grid-cols-2 sm:grid-cols-3 gap-3">' + semuaLayanan.map(function (l) {
        return '<a href="' + l.href + '" onclick="UI.closeModal()" class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 flex flex-col items-center gap-2 text-center hover:ring-2 hover:ring-emerald-300">' +
          '<span class="w-11 h-11 rounded-full flex items-center justify-center" style="background:' + l.warna + '14;color:' + l.warna + '"><span class="material-symbols-outlined">' + l.ikon + '</span></span><span class="text-xs font-semibold">' + UI.esc(l.label) + '</span></a>';
      }).join('') + '</div>');
    };
    // Tautan jangkar di dalam halaman: gulir halus tanpa mengubah rute hash
    root.querySelectorAll('a[href^="#sec-"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var t = document.getElementById(a.getAttribute('href').slice(1));
        if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
    });

    /* v1.13.7: efek 3D, karusel testimoni, dan penghitung kunjungan */
    pasang3D(root, pakai3d);
    if (tampilTesti && testimoni.length) pasangKarusel(root, testimoni.length, pakai3d);
    mulaiKunjungan();

    var fKontak = document.getElementById('form-kontak-publik');
    if (fKontak) {
      fKontak.addEventListener('submit', async function (e) {
        e.preventDefault();
        var fd = new FormData(fKontak);
        var res = await API.call('public.contact', { nama: fd.get('nama'), kontak: fd.get('kontak'), pesan: fd.get('pesan') });
        if (res.success) { UI.toast(res.message, 'success'); fKontak.reset(); }
        else UI.toast(res.message, 'error');
      });
    }
  }

  function renderPpdb(root, tab) {
    var activeTab = tab === 'cek' ? 'cek' : 'daftar';
    root.innerHTML =
      '<div class="min-h-dvh py-8 px-4 max-w-4xl mx-auto flex flex-col gap-6 view-enter">' +
        '<div class="flex items-center justify-between gap-3">' +
          '<a href="#landing" class="btn-pill btn-outline text-sm"><span class="material-symbols-outlined text-lg">arrow_back</span><span>Kembali ke Beranda</span></a>' +
          '<div class="inline-flex p-1 rounded-full bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/10">' +
            '<a href="#ppdb" class="px-4 py-2 rounded-full text-sm font-semibold ' + (activeTab === 'daftar' ? 'bg-light-primary text-white' : 'text-slate-600 dark:text-slate-300') + '">Formulir Daftar</a>' +
            '<a href="#ppdb-cek" class="px-4 py-2 rounded-full text-sm font-semibold ' + (activeTab === 'cek' ? 'bg-light-primary text-white' : 'text-slate-600 dark:text-slate-300') + '">Cek Status</a>' +
          '</div>' +
        '</div>' +
        '<div class="sirfal-card p-6 sm:p-8">' +
          (activeTab === 'daftar' ?
            '<h1 class="font-headline font-bold text-2xl">Formulir Pendaftaran PPDB (SPMB)</h1>' +
            '<p class="text-sm text-slate-500 mt-1">Isi biodata calon peserta didik dengan benar untuk mendapatkan nomor pendaftaran otomatis.</p>' +
            '<form id="form-ppdb-submit" class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">' +
              '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">' +
              '<div><label class="text-xs font-semibold block mb-1">Gelombang</label><select name="Gelombang" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Gelombang 1</option><option>Gelombang 2</option></select></div>' +
              '<div><label class="text-xs font-semibold block mb-1">Jalur Pendaftaran</label><select name="Jalur" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Reguler</option><option>Tahfidz</option><option>Prestasi</option><option>Afirmasi</option></select></div>' +
              '<div class="sm:col-span-2"><label class="text-xs font-semibold block mb-1">Nama Lengkap Calon Siswa *</label><input required name="NamaLengkap" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm" placeholder="Sesuai Akta / Ijazah"></div>' +
              '<div><label class="text-xs font-semibold block mb-1">NISN *</label><input required name="NISN" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 font-mono text-sm" placeholder="10 digit NISN"></div>' +
              '<div><label class="text-xs font-semibold block mb-1">NIK</label><input name="NIK" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 font-mono text-sm" placeholder="16 digit NIK"></div>' +
              '<div><label class="text-xs font-semibold block mb-1">Jenis Kelamin</label><select name="JenisKelamin" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div>' +
              '<div><label class="text-xs font-semibold block mb-1">Asal Sekolah (SD/MI) *</label><input required name="AsalSekolah" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></div>' +
              '<div><label class="text-xs font-semibold block mb-1">Nama Orang Tua / Wali *</label><input required name="NamaOrtu" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></div>' +
              '<div><label class="text-xs font-semibold block mb-1">No. WhatsApp Orang Tua *</label><input required name="NoWAOrtu" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 font-mono text-sm" placeholder="0812xxxxxxxx"></div>' +
              '<div class="sm:col-span-2"><label class="text-xs font-semibold block mb-1">Alamat Lengkap</label><textarea name="Alamat" rows="2" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea></div>' +
              '<div class="sm:col-span-2 flex justify-end gap-3 pt-2"><button type="submit" class="btn-pill btn-primary">Kirim Pendaftaran PPDB</button></div>' +
            '</form>' +
            '<div id="ppdb-result-box" class="hidden mt-6 p-5 rounded-2xl bg-mint-surface text-on-mint-surface"></div>'
            :
            '<h1 class="font-headline font-bold text-2xl">Cek Status Pendaftaran PPDB</h1>' +
            '<p class="text-sm text-slate-500 mt-1">Masukkan Nomor Pendaftaran (misal: <code>SPMB-2026-0001</code>) atau NISN.</p>' +
            '<form id="form-ppdb-track" class="flex flex-col sm:flex-row gap-3 mt-5">' +
              '<input required name="kode" class="flex-1 rounded-full border-slate-300 dark:bg-dark-surface-2 px-5 py-3 text-sm font-mono" placeholder="Contoh: SPMB-2026-0001 atau 0139988771">' +
              '<button type="submit" class="btn-pill btn-primary">Cek Status</button>' +
            '</form>' +
            '<div id="ppdb-track-result" class="mt-6"></div>'
          ) +
        '</div>' +
      '</div>';

    var fSubmit = document.getElementById('form-ppdb-submit');
    if (fSubmit) {
      fSubmit.addEventListener('submit', async function (e) {
        e.preventDefault();
        var fd = new FormData(fSubmit);
        var payload = {};
        fd.forEach(function (v, k) { payload[k] = v; });
        var btnPpdb = fSubmit.querySelector('button[type="submit"]');
        if (btnPpdb && btnPpdb.disabled) return;
        if (btnPpdb) { btnPpdb.disabled = true; btnPpdb.classList.add('opacity-60'); }
        var res;
        try { res = await API.call('public.ppdbSubmit', payload); }
        finally { if (btnPpdb) { btnPpdb.disabled = false; btnPpdb.classList.remove('opacity-60'); } }
        var box = document.getElementById('ppdb-result-box');
        if (res.success) {
          box.classList.remove('hidden');
          box.innerHTML = '<p class="font-bold text-lg">Pendaftaran Berhasil!</p><p class="mt-1">Nomor Pendaftaran: <strong class="font-mono text-xl">' + UI.esc(res.data.NoPendaftaran) + '</strong></p>';
          fSubmit.reset();
          UI.toast(res.message, 'success');
        } else UI.toast(res.message, 'error');
      });
    }

    var fTrack = document.getElementById('form-ppdb-track');
    if (fTrack) {
      fTrack.addEventListener('submit', async function (e) {
        e.preventDefault();
        var res = await API.call('public.ppdbTrack', { kode: new FormData(fTrack).get('kode') });
        var box = document.getElementById('ppdb-track-result');
        if (res.success && res.data) {
          var d = res.data;
          box.innerHTML = '<div class="p-5 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 border border-slate-200 dark:border-white/10 flex flex-col gap-2">' +
            '<div class="flex items-center justify-between"><span class="font-mono font-bold text-light-primary">' + UI.esc(d.NoPendaftaran) + '</span>' + UI.statusBadge(d.Status) + '</div>' +
            '<p class="font-bold text-lg">' + UI.esc(d.NamaLengkap) + '</p>' +
            '<p class="text-sm text-slate-600 dark:text-slate-300">' + UI.esc(d.Gelombang) + ' • Jalur ' + UI.esc(d.Jalur) + '</p>' +
            '<p class="text-sm mt-1 p-3 rounded-xl bg-white dark:bg-dark-surface">' + UI.esc(d.CatatanVerifikasi || '-') + '</p>' +
          '</div>';
        } else box.innerHTML = '<p class="text-sm text-danger font-semibold">' + UI.esc(res.message) + '</p>';
      });
    }
  }

  function renderKwitansiVerify(root, initialCode) {
    root.innerHTML =
      '<div class="min-h-dvh py-10 px-4 max-w-xl mx-auto flex flex-col gap-5 view-enter">' +
        '<a href="#landing" class="self-start btn-pill btn-outline text-sm"><span class="material-symbols-outlined">arrow_back</span><span>Kembali ke Beranda</span></a>' +
        '<div class="sirfal-card p-6 sm:p-8 flex flex-col gap-4">' +
          '<div class="flex items-center gap-3"><span class="w-12 h-12 rounded-2xl bg-mint-surface text-on-mint-surface flex items-center justify-center"><span class="material-symbols-outlined text-2xl">verified_user</span></span>' +
          '<div><h1 class="font-headline font-bold text-xl">Verifikasi Keaslian Kwitansi</h1><p class="text-xs text-slate-500">Validasi Tanda Tangan Digital HMAC SIM-SIRFAL</p></div></div>' +
          '<form id="form-cek-kw" class="flex gap-2">' +
            '<input id="inp-kw-kode" value="' + UI.esc(initialCode || '') + '" class="flex-1 rounded-full border-slate-300 dark:bg-dark-surface-2 px-4 text-sm font-mono" placeholder="KW-2026-000001.xxxx">' +
            '<button type="submit" class="btn-pill btn-primary">Periksa</button>' +
          '</form>' +
          '<div id="kw-verify-result"></div>' +
        '</div>' +
      '</div>';

    async function cek(kode) {
      if (!kode) return;
      var box = document.getElementById('kw-verify-result');
      box.innerHTML = '<p class="text-sm text-slate-500">Memverifikasi tanda tangan kriptografi...</p>';
      var res = await API.call('kwitansi.verify', { kode: kode });
      if (res.success && res.data) {
        var d = res.data;
        box.innerHTML = '<div class="p-5 rounded-2xl bg-mint-surface text-on-mint-surface flex flex-col gap-2">' +
          '<p class="font-bold flex items-center gap-2"><span class="material-symbols-outlined">check_circle</span> ' + UI.esc(res.message) + '</p>' +
          '<p class="text-sm">No. Kwitansi: <strong class="font-mono">' + UI.esc(d.noKwitansi) + '</strong></p>' +
          '<p class="text-sm">Atas Nama: <strong>' + UI.esc(d.namaSiswa) + '</strong> (' + UI.esc(d.kelas) + ')</p>' +
          '<p class="text-sm">Tanggal Bayar: ' + UI.esc(d.tanggalBayar) + ' • Total: <strong class="tabular-nums">' + Exporter.formatRp(d.totalNominal) + '</strong></p>' +
        '</div>';
      } else box.innerHTML = '<div class="p-4 rounded-2xl bg-danger-bg text-danger text-sm font-semibold">' + UI.esc(res.message) + '</div>';
    }

    document.getElementById('form-cek-kw').addEventListener('submit', function (e) {
      e.preventDefault(); cek(document.getElementById('inp-kw-kode').value.trim());
    });
    if (initialCode) cek(initialCode);
  }

  /* ==========================================================================
   * HALAMAN MASUK: KODE PEGAWAI (GURU) • NISN (SISWA/WALI) • ADMIN DARURAT
   * (Tanpa Google Authentication)
   * ========================================================================== */
  /* v1.13.18: benda 3D di latar halaman masuk (gambar jadi, bukan render langsung, agar ringan di HP).
   * Angka = kedalaman gerak saat kursor digeser. Al-Qur'an selalu di atas, tidak tertutup kartu, dan tidak diayun. */
  var BENDA_LOGIN = [['kaca', 10], ['globe', 18], ['labu', 26], ['mikro', 20], ['penggaris', 14], ['buka', 24], ['alat', 16], ['tumpuk', 22], ['quran', 8]];
  function htmlLatarLogin() {
    return '<div class="lg-latar" aria-hidden="true">' + BENDA_LOGIN.map(function (b, i) {
      return '<div class="lg-benda lg-' + b[0] + '" data-dalam="' + b[1] + '" style="--tunda:' + (-i * 1.3) + 's"><img src="img/login/' + b[0] + '.webp" alt="" decoding="async" draggable="false"></div>';
    }).join('') + '</div>';
  }
  function hidupkanLatarLogin(root) {
    var wadah = root.querySelector('.lg-halaman');
    if (!wadah) return;
    wadah.querySelectorAll('.lg-benda img').forEach(function (g) {
      var siap = function () { g.parentNode.classList.add('lg-siap'); };
      if (g.complete && g.naturalWidth) siap(); else g.onload = siap;
    });
    if (REDUKSI_GERAK || !global.matchMedia || !global.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var benda = [].slice.call(wadah.querySelectorAll('.lg-benda')), raf = 0, x = 0, y = 0;
    wadah.addEventListener('pointermove', function (e) {
      x = e.clientX / global.innerWidth - .5; y = e.clientY / global.innerHeight - .5;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        benda.forEach(function (b) {
          var d = Number(b.getAttribute('data-dalam'));
          b.style.transform = 'translate3d(' + (-x * d).toFixed(1) + 'px,' + (-y * d).toFixed(1) + 'px,0)';
        });
      });
    }, { passive: true });
  }

  function renderLogin(root) {
    var mode = 'guru'; // 'guru' | 'siswa' | 'admin'
    var demoBanner = API.isDemoMode()
      ? '<div class="p-3 rounded-xl bg-info-bg text-info text-xs font-medium flex items-start gap-2">' +
          '<span class="material-symbols-outlined text-base shrink-0">info</span>' +
          '<span><strong>Mode Pratinjau Lokal:</strong> Coba Kode Pegawai <code>GRU-0001</code> (Kepsek) / <code>GRU-0002</code> (Bendahara) / <code>GRU-0003</code> (Guru), NISN <code>0112345671</code>, atau <code>darurat</code>.</span>' +
        '</div>'
      : '';

    root.innerHTML =
      '<div class="lg-halaman min-h-dvh flex justify-center p-4 sm:p-8 view-enter">' + htmlLatarLogin() +
        '<main class="lg-kartu w-full max-w-5xl rounded-3xl bg-white dark:bg-dark-surface border border-slate-200/60 dark:border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">' +
          /* Panel Hijau Kiri */
          '<section class="lg-panel lg:col-span-5 sirfal-hero-card rounded-none p-7 sm:p-9 flex flex-col justify-between gap-6">' +
            '<div class="flex flex-col gap-5">' +
              '<a href="#landing" class="self-start btn-pill bg-white/15 text-white hover:bg-white/25 text-xs min-h-[40px] px-4">' +
                '<span class="material-symbols-outlined text-base">arrow_back</span><span>Kembali ke Beranda</span>' +
              '</a>' +
              '<div class="flex items-center gap-3">' +
                '<div class="w-14 h-14 rounded-2xl bg-white flex items-center justify-center shadow-sm overflow-hidden"><img src="img/logo.png" alt="Logo MAS Sirojul Athfal" class="w-12 h-12 object-contain"></div>' +
                '<div><p class="font-title font-bold text-lg">MAS Sirojul Athfal</p><p class="text-xs text-emerald-100">Sistem Informasi Manajemen Madrasah</p></div>' +
              '</div>' +
              '<h1 class="font-headline font-bold text-2xl leading-snug">Masuk Portal dengan Kode Pegawai atau NISN</h1>' +
              '<p class="hidden sm:block text-sm text-emerald-100 leading-relaxed">Guru dan staf masuk menggunakan Kode Pegawai atau NIK, sedangkan siswa dan wali murid masuk menggunakan NISN.</p>' +
            '</div>' +
            '<div class="pt-5 border-t border-white/20 hidden sm:flex flex-col gap-2 text-xs text-emerald-100">' +
              '<div class="flex items-center gap-2"><span class="material-symbols-outlined text-base">badge</span><span>Guru/Staf: Kode Pegawai (contoh: GRU-0003 / NIK)</span></div>' +
              '<div class="flex items-center gap-2"><span class="material-symbols-outlined text-base">school</span><span>Siswa/Wali: Nomor Induk Siswa Nasional (NISN)</span></div>' +
            '</div>' +
          '</section>' +

          /* Panel Form Login Kanan */
          '<section class="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center gap-5">' +
            '<div class="flex items-start justify-between gap-3">' +
              '<div><h2 class="font-headline font-bold text-2xl text-slate-900 dark:text-white">Masuk ke SIM-SIRFAL</h2>' +
              '<p class="text-sm text-slate-500 mt-1">Pilih jenis akun Anda lalu masukkan kredensial.</p></div>' +
              '<span class="px-3 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold shrink-0">RBAC Aktif</span>' +
            '</div>' +

            demoBanner +

            /* Segmented Tab Jenis Akun */
            '<div role="tablist" class="grid grid-cols-3 p-1 rounded-full bg-light-surface-container dark:bg-dark-surface-2 gap-1">' +
              '<button type="button" data-lmode="guru" class="l-mode-btn py-2.5 px-2 rounded-full text-xs sm:text-sm font-semibold bg-light-primary text-white shadow-sm">Guru & Staf</button>' +
              '<button type="button" data-lmode="siswa" class="l-mode-btn py-2.5 px-2 rounded-full text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">Siswa / Wali</button>' +
              '<button type="button" data-lmode="admin" class="l-mode-btn py-2.5 px-2 rounded-full text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">Admin</button>' +
            '</div>' +

            '<form id="form-login-main" class="flex flex-col gap-3.5">' +
              '<div>' +
                '<label id="lbl-login-id" class="text-xs font-semibold block mb-1">Kode Pegawai / NIK *</label>' +
                '<input id="inp-login-id" required value="' + (API.isDemoMode() ? 'GRU-0001' : '') + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 font-mono text-sm" placeholder="Contoh: GRU-0001 atau NIK">' +
              '</div>' +
              '<div id="wrap-siswa-role" class="hidden">' +
                '<label class="text-xs font-semibold block mb-1">Masuk Sebagai</label>' +
                '<select id="inp-siswa-role" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="SISWA">Siswa</option><option value="ORTU">Orang Tua / Wali Murid</option></select>' +
              '</div>' +
              '<div id="wrap-admin-role" class="hidden">' +
                '<label class="text-xs font-semibold block mb-1">Sudut Pandang Peran</label>' +
                '<select id="inp-admin-role" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                  Auth.ALL_ROLES.map(function (r) { return '<option value="' + r.kode + '">' + UI.esc(r.nama) + '</option>'; }).join('') +
                '</select>' +
              '</div>' +
              '<div>' +
                '<label class="text-xs font-semibold block mb-1">Kata Sandi *</label>' +
                '<input id="inp-login-pass" type="password" required value="' + (API.isDemoMode() ? 'demo1234' : '') + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm" placeholder="Masukkan kata sandi">' +
              '</div>' +
              '<button type="submit" id="btn-login-submit" class="btn-pill btn-primary w-full mt-1 shadow-md">' +
                '<span class="material-symbols-outlined text-lg">login</span><span>Masuk ke Portal</span>' +
              '</button>' +
            '</form>' +

            '<div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10 text-xs">' +
              '<span class="text-slate-500">Baru pertama kali masuk dengan Kode Pegawai / NISN?</span>' +
              '<button type="button" id="btn-open-aktivasi" class="font-bold text-light-primary dark:text-dark-primary hover:underline">Aktivasi Akun & Buat Sandi →</button>' +
            '</div>' +
          '</section>' +
        '</main>' +
      '</div>';

    hidupkanLatarLogin(root);

    function switchMode(newMode) {
      mode = newMode;
      document.querySelectorAll('.l-mode-btn').forEach(function (b) {
        var active = b.getAttribute('data-lmode') === mode;
        b.className = 'l-mode-btn py-2.5 px-2 rounded-full text-xs sm:text-sm font-semibold transition-colors ' +
          (active ? 'bg-light-primary text-white shadow-sm' : 'text-slate-600 dark:text-slate-300');
      });
      var lbl = document.getElementById('lbl-login-id');
      var inp = document.getElementById('inp-login-id');
      document.getElementById('wrap-siswa-role').classList.toggle('hidden', mode !== 'siswa');
      document.getElementById('wrap-admin-role').classList.toggle('hidden', mode !== 'admin');

      if (mode === 'guru') {
        lbl.textContent = 'Kode Pegawai / NIK *';
        inp.placeholder = 'Contoh: GRU-0001 atau NIK';
        if (API.isDemoMode()) inp.value = 'GRU-0001';
      } else if (mode === 'siswa') {
        lbl.textContent = 'NISN Siswa *';
        inp.placeholder = 'Contoh: 0112345671 (10 digit NISN)';
        if (API.isDemoMode()) inp.value = '0112345671';
      } else {
        lbl.textContent = 'Username Darurat / Email Admin *';
        inp.placeholder = 'darurat';
        if (API.isDemoMode()) inp.value = 'darurat';
      }
    }

    document.querySelectorAll('.l-mode-btn').forEach(function (b) {
      b.onclick = function () { switchMode(b.getAttribute('data-lmode')); };
    });

    document.getElementById('form-login-main').onsubmit = async function (e) {
      e.preventDefault();
      var btn = document.getElementById('btn-login-submit');
      btn.disabled = true;
      var roleKode = mode === 'siswa'
        ? document.getElementById('inp-siswa-role').value
        : (mode === 'admin' ? document.getElementById('inp-admin-role').value : '');
      var res = await Auth.loginByCredential({
        tipe: mode,
        identifier: document.getElementById('inp-login-id').value.trim(),
        password: document.getElementById('inp-login-pass').value,
        roleKode: roleKode
      });
      btn.disabled = false;
      if (res && res.success) {
        UI.toast(res.message, 'success');
        if (App.masukPortal) App.masukPortal(); else App.navigate('app/dashboard');
      } else {
        UI.toast((res && res.message) || 'Gagal masuk', 'error');
        if (res && res.code === 'NEEDS_ACTIVATION') openAktivasiModal(mode);
      }
    };

    document.getElementById('btn-open-aktivasi').onclick = function () { openAktivasiModal(mode === 'siswa' ? 'siswa' : 'guru'); };
  }

  function openAktivasiModal(defaultTipe) {
    UI.openModal('Aktivasi Akun Pertama Kali',
      '<form id="form-aktivasi-akun" class="flex flex-col gap-3">' +
        '<p class="text-xs text-slate-500">Buat kata sandi pribadi untuk masuk menggunakan Kode Pegawai (Guru/Staf) atau NISN (Siswa/Wali). Data verifikasi harus sama persis dengan data di madrasah.</p>' +
        '<select id="akt-tipe" name="tipe" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="guru" ' + (defaultTipe === 'guru' ? 'selected' : '') + '>Guru / Staf (Kode Pegawai)</option><option value="siswa" ' + (defaultTipe === 'siswa' ? 'selected' : '') + '>Siswa / Wali (NISN)</option></select>' +
        '<input required id="akt-id" name="identifier" autocomplete="username" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 font-mono text-sm">' +
        '<input required id="akt-ver" name="verifier" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 font-mono text-sm">' +
        '<div id="akt-ver2-wrap" class="flex flex-col gap-1"><label id="akt-ver2-label" class="text-xs font-semibold text-slate-600 dark:text-slate-300"></label><input id="akt-ver2" name="verifier2" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 font-mono text-sm"></div>' +
        '<input id="akt-ver3" name="verifier3" inputmode="numeric" maxlength="4" placeholder="4 digit terakhir No. WA wali yang terdaftar" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 font-mono text-sm">' +
        '<input required type="password" minlength="8" name="password" autocomplete="new-password" placeholder="Kata Sandi Baru (min. 8 karakter)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<div class="flex justify-end gap-2 pt-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-emerald text-xs">Aktifkan Akun</button></div>' +
      '</form>'
    );
    var tipeEl = document.getElementById('akt-tipe');
    function aturField() {
      var siswa = tipeEl.value === 'siswa';
      document.getElementById('akt-id').placeholder = siswa ? 'NISN (10 digit)' : 'Kode Pegawai (GRU-0001) atau NIK';
      document.getElementById('akt-ver').placeholder = siswa ? 'NIS siswa' : 'No. WhatsApp yang terdaftar di madrasah';
      var v2 = document.getElementById('akt-ver2');
      v2.type = siswa ? 'date' : 'text';
      v2.required = siswa;
      v2.placeholder = siswa ? '' : 'NUPTK atau tanggal lahir (yyyy-mm-dd)';
      document.getElementById('akt-ver2-label').textContent = siswa ? 'Tanggal lahir siswa' : 'NUPTK / Tanggal Lahir';
      var v3 = document.getElementById('akt-ver3');
      v3.style.display = siswa ? '' : 'none';
      v3.required = siswa;
    }
    tipeEl.onchange = aturField;
    aturField();
    document.getElementById('form-aktivasi-akun').onsubmit = async function (e) {
      e.preventDefault();
      var form = e.target;
      var fd = new FormData(form);
      await UI.withBusy(form.querySelector('button[type="submit"]'), async function () {
        var res = await Auth.activateAccount({
          tipe: fd.get('tipe'),
          identifier: fd.get('identifier'),
          verifier: fd.get('verifier'),
          verifier2: fd.get('verifier2') || '',
          verifier3: fd.get('verifier3') || '',
          password: fd.get('password')
        });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) UI.closeModal();
      });
    };
  }

  global.PublicViews = {
    renderLanding: renderLanding,
    renderPpdb: renderPpdb,
    renderKwitansiVerify: renderKwitansiVerify,
    renderLogin: renderLogin
  };
})(window);
