/**
 * public.js — Landing Page Publik Dinamis, PPDB (SPMB) Online, Form Kontak,
 * Halaman Masuk (Kode Pegawai Guru / NISN Siswa / Admin Darurat — Tanpa Google Auth),
 * serta Verifikasi Kwitansi QR Publik.
 */
(function (global) {
  'use strict';

  var _landingData = null;

  function renderLanding(root) {
    paintLanding(root, _landingData || {
      settings: {
        nama_madrasah: 'MAS Sirojul Athfal',
        subjudul_portal: 'Portal Resmi & SIM-SIRFAL',
        hero_badge: 'Akreditasi A • Terintegrasi SIM-SIRFAL',
        hero_judul: "Membentuk Generasi Qur'ani, Cerdas, dan Berakhlak Mulia",
        hero_subjudul: 'Madrasah modern dengan kurikulum terpadu, pembinaan tahfidz, riset sains, dan keterbukaan informasi akademik serta keuangan langsung bagi orang tua.',
        hero_cta_daftar: 'Daftar PPDB 2026/2027',
        hero_cta_masuk: 'Masuk Portal',
        eko_badge: 'Ekosistem Digital Madrasah',
        eko_label: 'Transparansi Akademik & Keuangan',
        eko_judul: 'Satu Portal 16 Peran Stakeholder',
        eko_fitur_1_judul: 'Presensi & WA', eko_fitur_1_desc: 'Notifikasi real-time ke wali',
        eko_fitur_2_judul: 'SPP & Kwitansi QR', eko_fitur_2_desc: 'Verifikasi HMAC anti-palsu',
        eko_fitur_3_judul: 'E-Raport & LMS', eko_fitur_3_desc: 'Nilai, tugas & ujian CBT',
        eko_fitur_4_judul: 'Laporan Dana BOS', eko_fitur_4_desc: 'Siap diaudit Excel/Word/PDF',
        profil_1_judul: 'Kurikulum Terpadu', profil_1_isi: "Memadukan Kurikulum Nasional, Diniyah, dan program Tahfidz Al-Qur'an bersanad.",
        profil_2_judul: 'Keuangan Transparan', profil_2_isi: 'Wali murid bebas mengecek tagihan SPP, unggah bukti, dan unduh kwitansi PDF ber-QR kapan saja.',
        profil_3_judul: 'Pantau Kehadiran & Nilai', profil_3_isi: 'Presensi siswa, pengajuan izin digital, ekstrakurikuler, hingga E-Raport dalam satu portal.',
        ppdb_banner_judul: 'Penerimaan Peserta Didik Baru Telah Dibuka',
        ppdb_banner_subjudul: 'Daftar secara daring dari rumah, dapatkan nomor pendaftaran otomatis, dan pantau status verifikasi berkas secara real-time.',
        footer_teks: '© 2026 MAS Sirojul Athfal • Ditenagai SIM-SIRFAL (Google Apps Script + GitHub Pages)',
        ppdb_aktif: 'Ya',
        alamat: 'Jl. Pendidikan Islam No. 45, Kota Nusantara',
        telepon: '(021) 8890-4412',
        email_resmi: 'info@sirojulathfal.sch.id'
      },
      stats: { siswaAktif: 0, guruTersertifikasi: 0, pendaftarPpdb: 0, kuotaPpdb: 0 },
      artikel: [],
      pengumuman: [],
      galeri: [],
      kalender: []
    });

    API.swr('public.landing', {}, function (data) {
      _landingData = data;
      if (App.currentRoute() === 'landing') paintLanding(root, data);
    });
  }

  function paintLanding(root, data) {
    var s = data.settings || {};
    var st = data.stats || {};
    var ppdbAktif = s.ppdb_aktif !== 'Tidak' && s.fitur_ppdb !== 'Tidak';
    var artikel = data.artikel || [];
    var pengumuman = data.pengumuman || [];
    var galeri = data.galeri || [];
    var kalender = data.kalender || [];

    root.innerHTML =
      '<div class="min-h-dvh flex flex-col view-enter">' +
        '<header class="sticky top-0 z-30 bg-white/95 dark:bg-dark-surface/95 backdrop-blur border-b border-slate-200/70 dark:border-white/10">' +
          '<div class="max-w-[1360px] mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-4">' +
            '<a href="#landing" class="flex items-center gap-3 shrink-0">' +
              '<div class="w-11 h-11 rounded-xl bg-white flex items-center justify-center shadow-sm border border-slate-200/70 overflow-hidden"><img src="img/logo.png" alt="Logo MAS Sirojul Athfal" class="w-10 h-10 object-contain"></div>' +
              '<div>' +
                '<p class="font-title font-bold text-base text-slate-900 dark:text-white leading-tight">' + UI.esc(s.nama_madrasah || 'MAS Sirojul Athfal') + '</p>' +
                '<p class="text-xs text-slate-500 dark:text-slate-400">' + UI.esc(s.subjudul_portal || 'Portal Resmi & SIM-SIRFAL') + '</p>' +
              '</div>' +
            '</a>' +
            '<nav aria-label="Navigasi publik utama" class="hidden lg:flex items-center gap-6">' +
              '<a href="#sec-beranda" class="text-sm font-semibold text-light-primary dark:text-dark-primary">Beranda</a>' +
              '<a href="#sec-profil" class="text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-light-primary">Profil</a>' +
              '<a href="#sec-berita" class="text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-light-primary">Berita</a>' +
              '<a href="#sec-pengumuman" class="text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-light-primary">Pengumuman</a>' +
              '<a href="#sec-galeri" class="text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-light-primary">Galeri</a>' +
              (ppdbAktif ? '<a href="#sec-ppdb" class="text-sm font-semibold text-emerald-accent hover:underline">PPDB</a>' : '') +
              '<a href="#sec-kontak" class="text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-light-primary">Kontak</a>' +
            '</nav>' +
            '<div class="flex items-center gap-2 sm:gap-3 shrink-0">' +
              '<button type="button" onclick="App.toggleTheme()" aria-label="Ubah tema" class="w-11 h-11 rounded-full bg-light-surface-low dark:bg-dark-surface-2 flex items-center justify-center text-slate-700 dark:text-slate-200">' +
                '<span class="material-symbols-outlined text-xl">dark_mode</span>' +
              '</button>' +
              '<a href="#login" class="btn-pill btn-mint text-sm">' + UI.esc(s.hero_cta_masuk || 'Masuk') + '</a>' +
              (ppdbAktif ? '<a href="#ppdb" class="hidden sm:inline-flex btn-pill btn-primary text-sm shadow-sm">Daftar PPDB</a>' : '') +
            '</div>' +
          '</div>' +
        '</header>' +

        '<main class="max-w-[1360px] mx-auto w-full px-4 sm:px-8 py-8 sm:py-12 flex flex-col gap-12 sm:gap-16">' +
          /* Hero Section */
          '<section id="sec-beranda" class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">' +
            '<div class="lg:col-span-7 flex flex-col gap-5">' +
              '<span class="self-start inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-mint-surface text-on-mint-surface dark:bg-emerald-950 dark:text-emerald-300 font-semibold text-xs">' +
                '<span class="material-symbols-outlined text-sm" aria-hidden="true">verified</span>' +
                '<span>' + UI.esc(s.hero_badge || 'Akreditasi A • Terintegrasi SIM-SIRFAL') + '</span>' +
              '</span>' +
              '<h1 class="font-display font-bold text-3xl sm:text-5xl leading-tight tracking-tight text-slate-900 dark:text-white">' +
                UI.esc(s.hero_judul || "Membentuk Generasi Qur'ani, Cerdas, dan Berakhlak Mulia") +
              '</h1>' +
              '<p class="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">' +
                UI.esc(s.hero_subjudul || '') +
              '</p>' +
              '<div class="flex flex-wrap items-center gap-3 pt-1">' +
                (ppdbAktif ? '<a href="#ppdb" class="btn-pill btn-primary shadow-md"><span>' + UI.esc(s.hero_cta_daftar || 'Daftar PPDB 2026/2027') + '</span><span class="material-symbols-outlined text-lg">arrow_forward</span></a>' : '') +
                '<a href="#login" class="btn-pill btn-outline">' + UI.esc(s.hero_cta_masuk || 'Masuk Portal') + '</a>' +
                '<a href="#kwitansi" class="btn-pill btn-mint"><span class="material-symbols-outlined text-lg">qr_code_scanner</span><span>Verifikasi Kwitansi</span></a>' +
              '</div>' +
              '<div class="grid grid-cols-3 gap-4 pt-5 border-t border-slate-200 dark:border-white/10">' +
                '<div><p class="font-headline font-bold text-2xl sm:text-3xl tabular-nums text-light-primary dark:text-dark-primary">' + Number(st.siswaAktif || 0).toLocaleString('id-ID') + '</p><p class="text-xs sm:text-sm text-slate-500">Siswa Aktif</p></div>' +
                '<div><p class="font-headline font-bold text-2xl sm:text-3xl tabular-nums text-light-primary dark:text-dark-primary">' + (st.guruTersertifikasi || 0) + '</p><p class="text-xs sm:text-sm text-slate-500">Guru & Staf</p></div>' +
                '<div><p class="font-headline font-bold text-2xl sm:text-3xl tabular-nums text-emerald-accent">' + (st.pendaftarPpdb || 184) + '/' + (st.kuotaPpdb || 250) + '</p><p class="text-xs sm:text-sm text-slate-500">Pendaftar PPDB</p></div>' +
              '</div>' +
            '</div>' +

            /* Kartu Ekosistem (Kustomisasi dari Pengaturan Landing Page) */
            '<div class="lg:col-span-5 flex flex-col gap-4">' +
              '<div class="sirfal-hero-card p-6 sm:p-8 flex flex-col gap-5">' +
                '<div class="flex items-center justify-between">' +
                  '<span class="px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">' + UI.esc(s.eko_badge || 'Ekosistem Digital Madrasah') + '</span>' +
                  '<span class="material-symbols-outlined text-2xl text-emerald-300">cloud_done</span>' +
                '</div>' +
                '<div>' +
                  '<p class="text-sm text-emerald-100">' + UI.esc(s.eko_label || 'Transparansi Akademik & Keuangan') + '</p>' +
                  '<h2 class="font-headline font-bold text-2xl mt-1">' + UI.esc(s.eko_judul || 'Satu Portal 16 Peran Stakeholder') + '</h2>' +
                '</div>' +
                '<div class="grid grid-cols-2 gap-3 text-sm">' +
                  '<div class="p-3 rounded-xl bg-white/10"><p class="font-semibold">' + UI.esc(s.eko_fitur_1_judul || 'Presensi & WA') + '</p><p class="text-xs text-emerald-100 mt-0.5">' + UI.esc(s.eko_fitur_1_desc || 'Notifikasi real-time ke wali') + '</p></div>' +
                  '<div class="p-3 rounded-xl bg-white/10"><p class="font-semibold">' + UI.esc(s.eko_fitur_2_judul || 'SPP & Kwitansi QR') + '</p><p class="text-xs text-emerald-100 mt-0.5">' + UI.esc(s.eko_fitur_2_desc || 'Verifikasi HMAC anti-palsu') + '</p></div>' +
                  '<div class="p-3 rounded-xl bg-white/10"><p class="font-semibold">' + UI.esc(s.eko_fitur_3_judul || 'E-Raport & LMS') + '</p><p class="text-xs text-emerald-100 mt-0.5">' + UI.esc(s.eko_fitur_3_desc || 'Nilai, tugas & ujian CBT') + '</p></div>' +
                  '<div class="p-3 rounded-xl bg-white/10"><p class="font-semibold">' + UI.esc(s.eko_fitur_4_judul || 'Laporan Dana BOS') + '</p><p class="text-xs text-emerald-100 mt-0.5">' + UI.esc(s.eko_fitur_4_desc || 'Siap diaudit Excel/Word/PDF') + '</p></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</section>' +

          /* Profil & Keunggulan (3 Kartu Dinamis + Sambutan & Visi Misi) */
          '<section id="sec-profil" class="flex flex-col gap-5">' +
            (s.sambutan_kepsek ? '<div class="sirfal-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-light-primary"><div><p class="text-xs font-semibold text-light-primary uppercase">Sambutan & Visi Madrasah</p><p class="text-sm text-slate-700 dark:text-slate-200 mt-1">' + UI.esc(s.sambutan_kepsek) + '</p>' + (s.visi_misi ? '<p class="text-xs text-slate-500 mt-1"><strong>Visi:</strong> ' + UI.esc(s.visi_misi) + '</p>' : '') + '</div></div>' : '') +
            '<div class="grid grid-cols-1 md:grid-cols-3 gap-5">' +
              '<article class="sirfal-card p-6 flex flex-col gap-2"><span class="w-11 h-11 rounded-xl bg-mint-surface text-on-mint-surface flex items-center justify-center"><span class="material-symbols-outlined">menu_book</span></span><h3 class="font-title font-bold text-lg mt-1">' + UI.esc(s.profil_1_judul || 'Kurikulum Terpadu') + '</h3><p class="text-sm text-slate-600 dark:text-slate-300">' + UI.esc(s.profil_1_isi || '') + '</p></article>' +
              '<article class="sirfal-card p-6 flex flex-col gap-2"><span class="w-11 h-11 rounded-xl bg-info-bg text-info flex items-center justify-center"><span class="material-symbols-outlined">payments</span></span><h3 class="font-title font-bold text-lg mt-1">' + UI.esc(s.profil_2_judul || 'Keuangan Transparan') + '</h3><p class="text-sm text-slate-600 dark:text-slate-300">' + UI.esc(s.profil_2_isi || '') + '</p></article>' +
              '<article class="sirfal-card p-6 flex flex-col gap-2"><span class="w-11 h-11 rounded-xl bg-warning-bg text-warning flex items-center justify-center"><span class="material-symbols-outlined">monitoring</span></span><h3 class="font-title font-bold text-lg mt-1">' + UI.esc(s.profil_3_judul || 'Pantau Kehadiran & Nilai') + '</h3><p class="text-sm text-slate-600 dark:text-slate-300">' + UI.esc(s.profil_3_isi || '') + '</p></article>' +
            '</div>' +
          '</section>' +

          /* Berita & Pengumuman */
          '<section id="sec-berita" class="grid grid-cols-1 lg:grid-cols-12 gap-6">' +
            '<div class="lg:col-span-7 flex flex-col gap-4">' +
              '<h2 class="font-headline font-bold text-xl">Berita & Prestasi Madrasah</h2>' +
              '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
                (artikel.length ? artikel.map(function (a) {
                  return '<article class="sirfal-card p-5 flex flex-col justify-between gap-3">' +
                    '<div><span class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">' + UI.esc(a.Kategori || 'Berita') + '</span>' +
                    '<h3 class="font-title font-bold text-base mt-2.5 text-slate-900 dark:text-white">' + UI.esc(a.Judul) + '</h3>' +
                    '<p class="text-sm text-slate-600 dark:text-slate-300 mt-1.5">' + UI.esc(a.Ringkasan || '') + '</p></div>' +
                    '<p class="text-xs text-slate-400">' + UI.esc(a.Penulis || 'Humas') + ' • ' + UI.esc(a.TanggalTerbit || '') + '</p>' +
                  '</article>';
                }).join('') : '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat berita madrasah...</div>') +
              '</div>' +
            '</div>' +
            '<div id="sec-pengumuman" class="lg:col-span-5 flex flex-col gap-4">' +
              '<h2 class="font-headline font-bold text-xl">Pengumuman & Kalender</h2>' +
              '<div class="flex flex-col gap-3">' +
                (pengumuman.length ? pengumuman.map(function (p) {
                  return '<article class="sirfal-card p-4 flex items-start gap-3">' +
                    '<span class="w-10 h-10 rounded-xl bg-info-bg text-info flex items-center justify-center shrink-0"><span class="material-symbols-outlined">campaign</span></span>' +
                    '<div><p class="font-semibold text-sm text-slate-900 dark:text-white">' + UI.esc(p.Judul) + '</p>' +
                    '<p class="text-xs text-slate-600 dark:text-slate-300 mt-1">' + UI.esc(p.Isi) + '</p>' +
                    '<p class="text-[11px] text-slate-400 mt-1">' + UI.esc(p.Kategori || '') + ' • ' + UI.esc(p.TanggalTerbit || '') + '</p></div>' +
                  '</article>';
                }).join('') : '') +
                (kalender.slice(0, 3).map(function (k) {
                  return '<article class="sirfal-card p-3.5 flex items-center justify-between gap-3">' +
                    '<div><p class="font-semibold text-xs text-slate-900 dark:text-white">' + UI.esc(k.Judul) + '</p><p class="text-[11px] text-slate-500">' + UI.esc(k.Lokasi || '') + '</p></div>' +
                    '<span class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface font-mono text-[11px] font-semibold shrink-0">' + UI.esc(k.TanggalMulai) + '</span>' +
                  '</article>';
                }).join('')) +
              '</div>' +
            '</div>' +
          '</section>' +

          /* PPDB CTA Banner */
          (ppdbAktif ?
            '<section id="sec-ppdb" class="sirfal-hero-card p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">' +
              '<div class="max-w-xl">' +
                '<span class="px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">SPMB / PPDB Online ' + UI.esc(s.tahun_akademik_aktif || '2026/2027') + '</span>' +
                '<h2 class="font-headline font-bold text-2xl sm:text-3xl mt-3">' + UI.esc(s.ppdb_banner_judul || 'Penerimaan Peserta Didik Baru Telah Dibuka') + '</h2>' +
                '<p class="text-sm sm:text-base text-emerald-100 mt-2">' + UI.esc(s.ppdb_banner_subjudul || '') + '</p>' +
              '</div>' +
              '<div class="flex flex-wrap gap-3 shrink-0">' +
                '<a href="#ppdb" class="btn-pill bg-white text-light-primary hover:bg-mint-surface shadow-md">Isi Formulir PPDB</a>' +
                '<a href="#ppdb-cek" class="btn-pill bg-white/15 text-white hover:bg-white/25">Cek Status Pendaftaran</a>' +
              '</div>' +
            '</section>' : '') +

          /* Galeri Foto & Form Kontak */
          '<section id="sec-galeri" class="grid grid-cols-1 lg:grid-cols-12 gap-6">' +
            '<div class="lg:col-span-6 sirfal-card p-6 flex flex-col gap-4">' +
              '<h2 class="font-headline font-bold text-xl">Galeri Kegiatan Madrasah</h2>' +
              '<div class="grid grid-cols-2 gap-3">' +
                (galeri.length ? galeri.slice(0, 4).map(function (g) {
                  return '<div class="rounded-2xl overflow-hidden bg-light-surface-low dark:bg-dark-surface-2 border border-slate-200/60 dark:border-white/10">' +
                    (g.GambarURL ? '<img src="' + UI.esc(g.GambarURL) + '" alt="' + UI.esc(g.Judul) + '" class="w-full h-28 object-cover">' : '<div class="h-20 flex items-center justify-center text-light-primary"><span class="material-symbols-outlined text-3xl">photo_library</span></div>') +
                    '<div class="p-3"><p class="font-semibold text-xs text-slate-900 dark:text-white">' + UI.esc(g.Judul) + '</p><p class="text-[11px] text-slate-500 mt-0.5">' + UI.esc(g.Deskripsi || g.Kategori || '') + '</p></div>' +
                  '</div>';
                }).join('') :
                  '<div class="rounded-xl p-4 bg-light-surface-low dark:bg-dark-surface-2"><span class="material-symbols-outlined text-light-primary text-2xl">menu_book</span><p class="font-semibold text-sm mt-1">Wisuda Tahfidz</p><p class="text-xs text-slate-500">Angkatan ke-12</p></div>' +
                  '<div class="rounded-xl p-4 bg-light-surface-low dark:bg-dark-surface-2"><span class="material-symbols-outlined text-emerald-accent text-2xl">science</span><p class="font-semibold text-sm mt-1">Klub Riset Sains</p><p class="text-xs text-slate-500">Juara 1 OSM Provinsi</p></div>'
                ) +
              '</div>' +
            '</div>' +

            '<div id="sec-kontak" class="lg:col-span-6 sirfal-card p-6 flex flex-col gap-4">' +
              '<h2 class="font-headline font-bold text-xl">Hubungi Tata Usaha</h2>' +
              '<p class="text-sm text-slate-500">' + UI.esc(s.alamat || '') + ' • Telp: ' + UI.esc(s.telepon || '') + '</p>' +
              '<form id="form-kontak-publik" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
                '<div><label class="text-xs font-semibold block mb-1">Nama Lengkap</label><input required name="nama" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm" placeholder="Nama Bapak/Ibu"></div>' +
                '<div><label class="text-xs font-semibold block mb-1">No. WhatsApp / Email</label><input required name="kontak" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm" placeholder="0812..."></div>' +
                '<div class="sm:col-span-2"><label class="text-xs font-semibold block mb-1">Pesan</label><textarea required name="pesan" rows="2" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm" placeholder="Tulis pertanyaan Anda..."></textarea></div>' +
                '<div class="sm:col-span-2 flex justify-end"><button type="submit" class="btn-pill btn-primary text-sm">Kirim Pesan</button></div>' +
              '</form>' +
            '</div>' +
          '</section>' +
        '</main>' +

        '<footer class="mt-auto border-t border-slate-200/70 dark:border-white/10 py-6 px-6 text-center text-xs text-slate-500">' +
          UI.esc(s.footer_teks || ('© ' + new Date().getFullYear() + ' ' + (s.nama_madrasah || 'MAS Sirojul Athfal') + ' • Ditenagai SIM-SIRFAL')) +
        '</footer>' +
      '</div>';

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
  function renderLogin(root) {
    var mode = 'guru'; // 'guru' | 'siswa' | 'admin'
    var demoBanner = API.isDemoMode()
      ? '<div class="p-3 rounded-xl bg-info-bg text-info text-xs font-medium flex items-start gap-2">' +
          '<span class="material-symbols-outlined text-base shrink-0">info</span>' +
          '<span><strong>Mode Pratinjau Lokal:</strong> Coba Kode Pegawai <code>GRU-0001</code> (Kepsek) / <code>GRU-0002</code> (Bendahara) / <code>GRU-0003</code> (Guru), NISN <code>0112345671</code>, atau <code>darurat</code>.</span>' +
        '</div>'
      : '';

    root.innerHTML =
      '<div class="min-h-dvh flex items-center justify-center p-4 sm:p-8 view-enter">' +
        '<main class="w-full max-w-5xl rounded-3xl bg-white dark:bg-dark-surface shadow-xl border border-slate-200/60 dark:border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">' +
          /* Panel Hijau Kiri */
          '<section class="lg:col-span-5 sirfal-hero-card rounded-none p-7 sm:p-9 flex flex-col justify-between gap-6">' +
            '<div class="flex flex-col gap-5">' +
              '<a href="#landing" class="self-start btn-pill bg-white/15 text-white hover:bg-white/25 text-xs min-h-[40px] px-4">' +
                '<span class="material-symbols-outlined text-base">arrow_back</span><span>Kembali ke Beranda</span>' +
              '</a>' +
              '<div class="flex items-center gap-3">' +
                '<div class="w-14 h-14 rounded-2xl bg-white flex items-center justify-center shadow-sm overflow-hidden"><img src="img/logo.png" alt="Logo MAS Sirojul Athfal" class="w-12 h-12 object-contain"></div>' +
                '<div><p class="font-title font-bold text-lg">MAS Sirojul Athfal</p><p class="text-xs text-emerald-100">Sistem Informasi Manajemen Madrasah</p></div>' +
              '</div>' +
              '<h1 class="font-headline font-bold text-2xl leading-snug">Masuk Portal dengan Kode Pegawai atau NISN</h1>' +
              '<p class="text-sm text-emerald-100 leading-relaxed">Guru dan staf masuk menggunakan Kode Pegawai atau NIK, sedangkan siswa dan wali murid masuk menggunakan NISN.</p>' +
            '</div>' +
            '<div class="pt-5 border-t border-white/20 flex flex-col gap-2 text-xs text-emerald-100">' +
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
        App.navigate('app/dashboard');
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
      v2.placeholder = siswa ? '' : 'NIK / NUPTK (kosongkan bila tidak punya)';
      document.getElementById('akt-ver2-label').textContent = siswa ? 'Tanggal lahir siswa' : 'NIK / NUPTK';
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
