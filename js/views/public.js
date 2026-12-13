/**
 * public.js — Landing Page Publik, PPDB (SPMB) Online, Form Kontak,
 * Halaman Masuk & Pemilihan Peran, serta Verifikasi Kwitansi QR Publik.
 */
(function (global) {
  'use strict';

  var _landingData = null;

  function renderLanding(root) {
    // Render instan dari data cache atau default agar 0ms tanpa delay
    paintLanding(root, _landingData || {
      settings: {
        nama_madrasah: 'MTs Siraj Al-Falah',
        hero_badge: 'Akreditasi A • Terintegrasi SIM-SIRFAL',
        hero_judul: "Membentuk Generasi Qur'ani, Cerdas, dan Berakhlak Mulia",
        hero_subjudul: 'Madrasah modern dengan kurikulum terpadu, pembinaan tahfidz, riset sains, dan keterbukaan informasi akademik serta keuangan langsung bagi orang tua.',
        hero_cta_daftar: 'Daftar PPDB 2026/2027',
        hero_cta_masuk: 'Masuk Portal',
        ppdb_aktif: 'Ya',
        alamat: 'Jl. Pendidikan Islam No. 45, Kota Nusantara',
        telepon: '(021) 8890-4412',
        email_resmi: 'info@sirajalfalah.sch.id'
      },
      stats: { siswaAktif: 1228, guruTersertifikasi: 86, pendaftarPpdb: 184, kuotaPpdb: 250 },
      artikel: [],
      pengumuman: []
    });

    API.swr('public.landing', {}, function (data) {
      _landingData = data;
      if (App.currentRoute() === 'landing') paintLanding(root, data);
    });
  }

  function paintLanding(root, data) {
    var s = data.settings || {};
    var st = data.stats || {};
    var ppdbAktif = s.ppdb_aktif !== 'Tidak';
    var artikel = data.artikel || [];
    var pengumuman = data.pengumuman || [];

    root.innerHTML =
      '<div class="min-h-screen flex flex-col view-enter">' +
        /* Header Navigasi Publik */
        '<header class="sticky top-0 z-30 bg-white/95 dark:bg-dark-surface/95 backdrop-blur border-b border-slate-200/70 dark:border-white/10">' +
          '<div class="max-w-[1360px] mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-4">' +
            '<a href="#landing" class="flex items-center gap-3 shrink-0">' +
              '<div class="w-10 h-10 rounded-xl bg-light-primary text-white flex items-center justify-center shadow-sm">' +
                '<span class="material-symbols-outlined text-xl" aria-hidden="true">mosque</span>' +
              '</div>' +
              '<div>' +
                '<p class="font-title font-bold text-base text-slate-900 dark:text-white leading-tight">' + UI.esc(s.nama_madrasah || 'MTs Siraj Al-Falah') + '</p>' +
                '<p class="text-xs text-slate-500 dark:text-slate-400">Portal Resmi & SIM-SIRFAL</p>' +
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
                '<a href="#login" class="btn-pill btn-outline">Masuk Portal Aplikasi</a>' +
                '<a href="#kwitansi" class="btn-pill btn-mint"><span class="material-symbols-outlined text-lg">qr_code_scanner</span><span>Verifikasi Kwitansi</span></a>' +
              '</div>' +
              '<div class="grid grid-cols-3 gap-4 pt-5 border-t border-slate-200 dark:border-white/10">' +
                '<div><p class="font-headline font-bold text-2xl sm:text-3xl tabular-nums text-light-primary dark:text-dark-primary">' + Number(st.siswaAktif || 1228).toLocaleString('id-ID') + '</p><p class="text-xs sm:text-sm text-slate-500">Siswa Aktif</p></div>' +
                '<div><p class="font-headline font-bold text-2xl sm:text-3xl tabular-nums text-light-primary dark:text-dark-primary">' + (st.guruTersertifikasi || 86) + '</p><p class="text-xs sm:text-sm text-slate-500">Guru & Staf</p></div>' +
                '<div><p class="font-headline font-bold text-2xl sm:text-3xl tabular-nums text-emerald-accent">' + (st.pendaftarPpdb || 184) + '/' + (st.kuotaPpdb || 250) + '</p><p class="text-xs sm:text-sm text-slate-500">Pendaftar PPDB</p></div>' +
              '</div>' +
            '</div>' +

            /* Kartu Ringkasan Ekosistem Finora-Style */
            '<div class="lg:col-span-5 flex flex-col gap-4">' +
              '<div class="sirfal-hero-card p-6 sm:p-8 flex flex-col gap-5">' +
                '<div class="flex items-center justify-between">' +
                  '<span class="px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">Ekosistem Digital Madrasah</span>' +
                  '<span class="material-symbols-outlined text-2xl text-emerald-300">cloud_done</span>' +
                '</div>' +
                '<div>' +
                  '<p class="text-sm text-emerald-100">Transparansi Akademik & Keuangan</p>' +
                  '<h2 class="font-headline font-bold text-2xl mt-1">Satu Portal 16 Peran Stakeholder</h2>' +
                '</div>' +
                '<div class="grid grid-cols-2 gap-3 text-sm">' +
                  '<div class="p-3 rounded-xl bg-white/10"><p class="font-semibold">Presensi & WA</p><p class="text-xs text-emerald-100 mt-0.5">Notifikasi real-time ke wali</p></div>' +
                  '<div class="p-3 rounded-xl bg-white/10"><p class="font-semibold">SPP & Kwitansi QR</p><p class="text-xs text-emerald-100 mt-0.5">Verifikasi HMAC anti-palsu</p></div>' +
                  '<div class="p-3 rounded-xl bg-white/10"><p class="font-semibold">E-Raport & LMS</p><p class="text-xs text-emerald-100 mt-0.5">Nilai, tugas & ujian CBT</p></div>' +
                  '<div class="p-3 rounded-xl bg-white/10"><p class="font-semibold">Laporan Dana BOS</p><p class="text-xs text-emerald-100 mt-0.5">Siap diaudit Excel/Word/PDF</p></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</section>' +

          /* Profil & Keunggulan */
          '<section id="sec-profil" class="grid grid-cols-1 md:grid-cols-3 gap-5">' +
            '<article class="sirfal-card p-6 flex flex-col gap-2">' +
              '<span class="w-11 h-11 rounded-xl bg-mint-surface text-on-mint-surface flex items-center justify-center"><span class="material-symbols-outlined">menu_book</span></span>' +
              '<h3 class="font-title font-bold text-lg mt-1">Kurikulum Terpadu</h3>' +
              '<p class="text-sm text-slate-600 dark:text-slate-300">Memadukan Kurikulum Nasional, Diniyah, dan program Tahfidz Al-Qur\'an bersanad.</p>' +
            '</article>' +
            '<article class="sirfal-card p-6 flex flex-col gap-2">' +
              '<span class="w-11 h-11 rounded-xl bg-info-bg text-info flex items-center justify-center"><span class="material-symbols-outlined">payments</span></span>' +
              '<h3 class="font-title font-bold text-lg mt-1">Keuangan Transparan</h3>' +
              '<p class="text-sm text-slate-600 dark:text-slate-300">Wali murid bebas mengecek tagihan SPP, unggah bukti, dan unduh kwitansi PDF ber-QR kapan saja.</p>' +
            '</article>' +
            '<article class="sirfal-card p-6 flex flex-col gap-2">' +
              '<span class="w-11 h-11 rounded-xl bg-warning-bg text-warning flex items-center justify-center"><span class="material-symbols-outlined">monitoring</span></span>' +
              '<h3 class="font-title font-bold text-lg mt-1">Pantau Kehadiran & Nilai</h3>' +
              '<p class="text-sm text-slate-600 dark:text-slate-300">Presensi siswa, pengajuan izin digital, ekstrakurikuler, hingga E-Raport dalam satu portal.</p>' +
            '</article>' +
          '</section>' +

          /* Berita & Pengumuman */
          '<section id="sec-berita" class="grid grid-cols-1 lg:grid-cols-12 gap-6">' +
            '<div class="lg:col-span-7 flex flex-col gap-4">' +
              '<div class="flex items-center justify-between"><h2 class="font-headline font-bold text-xl">Berita & Prestasi Madrasah</h2></div>' +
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
              '<h2 class="font-headline font-bold text-xl">Pengumuman Resmi</h2>' +
              '<div class="flex flex-col gap-3">' +
                (pengumuman.length ? pengumuman.map(function (p) {
                  return '<article class="sirfal-card p-4 flex items-start gap-3">' +
                    '<span class="w-10 h-10 rounded-xl bg-info-bg text-info flex items-center justify-center shrink-0"><span class="material-symbols-outlined">campaign</span></span>' +
                    '<div><p class="font-semibold text-sm text-slate-900 dark:text-white">' + UI.esc(p.Judul) + '</p>' +
                    '<p class="text-xs text-slate-600 dark:text-slate-300 mt-1">' + UI.esc(p.Isi) + '</p>' +
                    '<p class="text-[11px] text-slate-400 mt-1">' + UI.esc(p.Kategori || '') + ' • ' + UI.esc(p.TanggalTerbit || '') + '</p></div>' +
                  '</article>';
                }).join('') : '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat pengumuman...</div>') +
              '</div>' +
            '</div>' +
          '</section>' +

          /* Galeri & PPDB CTA */
          '<section id="sec-ppdb" class="sirfal-hero-card p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">' +
            '<div class="max-w-xl">' +
              '<span class="px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">SPMB / PPDB Online ' + UI.esc(s.tahun_akademik_aktif || '2026/2027') + '</span>' +
              '<h2 class="font-headline font-bold text-2xl sm:text-3xl mt-3">Penerimaan Peserta Didik Baru Telah Dibuka</h2>' +
              '<p class="text-sm sm:text-base text-emerald-100 mt-2">Daftar secara daring dari rumah, dapatkan nomor pendaftaran otomatis, dan pantau status verifikasi berkas secara real-time.</p>' +
            '</div>' +
            '<div class="flex flex-wrap gap-3 shrink-0">' +
              '<a href="#ppdb" class="btn-pill bg-white text-light-primary hover:bg-mint-surface shadow-md">Isi Formulir PPDB</a>' +
              '<a href="#ppdb-cek" class="btn-pill bg-white/15 text-white hover:bg-white/25">Cek Status Pendaftaran</a>' +
            '</div>' +
          '</section>' +

          /* Galeri & Form Kontak */
          '<section id="sec-galeri" class="grid grid-cols-1 lg:grid-cols-12 gap-6">' +
            '<div class="lg:col-span-6 sirfal-card p-6 flex flex-col gap-4">' +
              '<h2 class="font-headline font-bold text-xl">Galeri Kegiatan Madrasah</h2>' +
              '<div class="grid grid-cols-2 gap-3">' +
                '<div class="rounded-xl p-4 bg-light-surface-low dark:bg-dark-surface-2 flex flex-col gap-1"><span class="material-symbols-outlined text-light-primary text-2xl">menu_book</span><p class="font-semibold text-sm">Wisuda Tahfidz</p><p class="text-xs text-slate-500">Angkatan ke-12 Tahun 2026</p></div>' +
                '<div class="rounded-xl p-4 bg-light-surface-low dark:bg-dark-surface-2 flex flex-col gap-1"><span class="material-symbols-outlined text-emerald-accent text-2xl">science</span><p class="font-semibold text-sm">Klub Riset & Sains</p><p class="text-xs text-slate-500">Juara 1 OSM Provinsi</p></div>' +
                '<div class="rounded-xl p-4 bg-light-surface-low dark:bg-dark-surface-2 flex flex-col gap-1"><span class="material-symbols-outlined text-info text-2xl">computer</span><p class="font-semibold text-sm">Lab Komputer CBT</p><p class="text-xs text-slate-500">Ujian Digital Terintegrasi</p></div>' +
                '<div class="rounded-xl p-4 bg-light-surface-low dark:bg-dark-surface-2 flex flex-col gap-1"><span class="material-symbols-outlined text-warning text-2xl">hiking</span><p class="font-semibold text-sm">Pramuka & Ekskul</p><p class="text-xs text-slate-500">Pembinaan Karakter & Bakat</p></div>' +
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
          '© ' + new Date().getFullYear() + ' ' + UI.esc(s.nama_madrasah || 'MTs Siraj Al-Falah') + ' • Ditenagai SIM-SIRFAL (Google Apps Script + GitHub Pages)' +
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

  /* ==========================================================================
   * FORMULIR PPDB (SPMB) ONLINE & CEK STATUS
   * ========================================================================== */
  function renderPpdb(root, tab) {
    var activeTab = tab === 'cek' ? 'cek' : 'daftar';
    root.innerHTML =
      '<div class="min-h-screen py-8 px-4 max-w-4xl mx-auto flex flex-col gap-6 view-enter">' +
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
        var res = await API.call('public.ppdbSubmit', payload);
        var box = document.getElementById('ppdb-result-box');
        if (res.success) {
          box.classList.remove('hidden');
          box.innerHTML = '<p class="font-bold text-lg">Pendaftaran Berhasil!</p><p class="mt-1">Nomor Pendaftaran: <strong class="font-mono text-xl">' + UI.esc(res.data.NoPendaftaran) + '</strong></p><p class="text-sm mt-1">Simpan nomor ini untuk memantau hasil seleksi di menu Cek Status.</p>';
          fSubmit.reset();
          UI.toast(res.message, 'success');
        } else {
          UI.toast(res.message, 'error');
        }
      });
    }

    var fTrack = document.getElementById('form-ppdb-track');
    if (fTrack) {
      fTrack.addEventListener('submit', async function (e) {
        e.preventDefault();
        var kode = new FormData(fTrack).get('kode');
        var res = await API.call('public.ppdbTrack', { kode: kode });
        var box = document.getElementById('ppdb-track-result');
        if (res.success && res.data) {
          var d = res.data;
          box.innerHTML = '<div class="p-5 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 border border-slate-200 dark:border-white/10 flex flex-col gap-2">' +
            '<div class="flex items-center justify-between"><span class="font-mono font-bold text-light-primary">' + UI.esc(d.NoPendaftaran) + '</span>' + UI.statusBadge(d.Status) + '</div>' +
            '<p class="font-bold text-lg">' + UI.esc(d.NamaLengkap) + '</p>' +
            '<p class="text-sm text-slate-600 dark:text-slate-300">' + UI.esc(d.Gelombang) + ' • Jalur ' + UI.esc(d.Jalur) + ' • Asal: ' + UI.esc(d.AsalSekolah || '-') + '</p>' +
            '<p class="text-sm mt-1 p-3 rounded-xl bg-white dark:bg-dark-surface">' + UI.esc(d.CatatanVerifikasi || '-') + '</p>' +
          '</div>';
        } else {
          box.innerHTML = '<p class="text-sm text-danger font-semibold">' + UI.esc(res.message) + '</p>';
        }
      });
    }
  }

  /* ==========================================================================
   * VERIFIKASI KWITANSI QR PUBLIK (#kwitansi=KW-2026-000001.HMAC)
   * ========================================================================== */
  function renderKwitansiVerify(root, initialCode) {
    root.innerHTML =
      '<div class="min-h-screen py-10 px-4 max-w-xl mx-auto flex flex-col gap-5 view-enter">' +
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
      } else {
        box.innerHTML = '<div class="p-4 rounded-2xl bg-danger-bg text-danger text-sm font-semibold">' + UI.esc(res.message) + '</div>';
      }
    }

    document.getElementById('form-cek-kw').addEventListener('submit', function (e) {
      e.preventDefault();
      cek(document.getElementById('inp-kw-kode').value.trim());
    });
    if (initialCode) cek(initialCode);
  }

  /* ==========================================================================
   * HALAMAN MASUK & PEMILIHAN PERAN (Stitch Desktop/Mobile Split Card)
   * ========================================================================== */
  function renderLogin(root) {
    var selectedRole = 'SUPERADMIN';
    var demoBanner = API.isDemoMode()
      ? '<div class="p-3.5 rounded-xl bg-info-bg text-info text-xs font-medium flex items-start gap-2">' +
          '<span class="material-symbols-outlined text-base shrink-0">info</span>' +
          '<span><strong>Mode Pratinjau Lokal Aktif:</strong> URL backend GAS di <code>js/config.js</code> belum diisi. Anda dapat langsung memilih peran dan klik <strong>Masuk Instan</strong> untuk mencoba seluruh aplikasi.</span>' +
        '</div>'
      : '';

    var featuredRoles = Auth.ALL_ROLES.slice(0, 11);

    root.innerHTML =
      '<div class="min-h-screen flex items-center justify-center p-4 sm:p-8 view-enter">' +
        '<main class="w-full max-w-5xl rounded-3xl bg-white dark:bg-dark-surface shadow-xl border border-slate-200/60 dark:border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">' +
          /* Panel Hijau Kiri */
          '<section class="lg:col-span-5 sirfal-hero-card rounded-none p-7 sm:p-9 flex flex-col justify-between gap-6">' +
            '<div class="flex flex-col gap-5">' +
              '<a href="#landing" class="self-start btn-pill bg-white/15 text-white hover:bg-white/25 text-xs min-h-[40px] px-4">' +
                '<span class="material-symbols-outlined text-base">arrow_back</span><span>Kembali ke Beranda</span>' +
              '</a>' +
              '<div class="flex items-center gap-3">' +
                '<div class="w-12 h-12 rounded-2xl bg-white text-light-primary flex items-center justify-center shadow-sm"><span class="material-symbols-outlined text-2xl">mosque</span></div>' +
                '<div><p class="font-title font-bold text-lg">MTs Siraj Al-Falah</p><p class="text-xs text-emerald-100">Sistem Informasi Manajemen Madrasah</p></div>' +
              '</div>' +
              '<h1 class="font-headline font-bold text-2xl leading-snug">Satu Portal Terpadu untuk Seluruh Ekosistem Madrasah</h1>' +
              '<p class="text-sm text-emerald-100 leading-relaxed">Akses akademik, presensi GPS, E-Raport, keuangan SPP, laporan BOS, dan PPDB berbasis hak akses peran (RBAC).</p>' +
            '</div>' +
            '<div class="pt-5 border-t border-white/20 flex flex-col gap-2 text-xs text-emerald-100">' +
              '<div class="flex items-center gap-2"><span class="material-symbols-outlined text-base">verified_user</span><span>16 Peran Stakeholder (Kepala Madrasah s.d. Wali Murid)</span></div>' +
              '<div class="flex items-center gap-2"><span class="material-symbols-outlined text-base">bolt</span><span>Arsitektur Turbo SWR — Navigasi Instan Tanpa Delay</span></div>' +
            '</div>' +
          '</section>' +

          /* Panel Form Login Kanan */
          '<section class="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center gap-5">' +
            '<div class="flex items-start justify-between gap-3">' +
              '<div><h2 class="font-headline font-bold text-2xl text-slate-900 dark:text-white">Masuk ke Akun Anda</h2>' +
              '<p class="text-sm text-slate-500 mt-1">Pilih peran akses lalu masuk dengan akun Google atau kredensial lokal/darurat.</p></div>' +
              '<span class="px-3 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold shrink-0">RBAC Aktif</span>' +
            '</div>' +

            demoBanner +

            '<div class="flex flex-col gap-2">' +
              '<div class="flex items-center justify-between"><span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Pilih Sudut Pandang Peran</span><span id="login-role-label" class="text-xs font-bold text-light-primary dark:text-dark-primary">Superadmin</span></div>' +
              '<div id="login-role-pills" class="flex flex-wrap gap-1.5">' +
                featuredRoles.map(function (r, idx) {
                  return '<button type="button" data-role="' + r.kode + '" data-nama="' + UI.esc(r.nama) + '" class="login-role-btn px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ' + (idx === 0 ? 'bg-light-primary text-white' : 'bg-light-surface-low dark:bg-dark-surface-2 text-slate-600 dark:text-slate-300 hover:bg-mint-surface') + '">' + UI.esc(r.nama) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +

            '<div id="google-signin-wrap" class="hidden flex flex-col gap-2">' +
              '<div id="google-btn-container"></div>' +
              '<div class="relative flex py-1 items-center"><div class="flex-grow border-t border-slate-200 dark:border-white/10"></div><span class="mx-3 text-xs text-slate-400">atau kredensial darurat / lokal</span><div class="flex-grow border-t border-slate-200 dark:border-white/10"></div></div>' +
            '</div>' +

            '<form id="form-login-darurat" class="flex flex-col gap-3">' +
              '<div><label class="text-xs font-semibold block mb-1">Username / Email</label><input id="login-user" required value="' + (API.isDemoMode() ? 'admin@sirajalfalah.sch.id' : '') + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm" placeholder="darurat atau email@madrasah.sch.id"></div>' +
              '<div><label class="text-xs font-semibold block mb-1">Kata Sandi</label><input id="login-pass" type="password" required value="' + (API.isDemoMode() ? 'demo1234' : '') + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm" placeholder="Masukkan kata sandi"></div>' +
              '<button type="submit" id="btn-login-submit" class="btn-pill btn-primary w-full mt-1 shadow-md">' +
                '<span class="material-symbols-outlined text-lg">login</span>' +
                '<span>' + (API.isDemoMode() ? 'Masuk Instan (Mode Pratinjau)' : 'Masuk ke SIM-SIRFAL') + '</span>' +
              '</button>' +
            '</form>' +
          '</section>' +
        '</main>' +
      '</div>';

    document.querySelectorAll('.login-role-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedRole = btn.getAttribute('data-role');
        document.getElementById('login-role-label').textContent = btn.getAttribute('data-nama');
        document.querySelectorAll('.login-role-btn').forEach(function (b) {
          b.className = 'login-role-btn px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ' +
            (b === btn ? 'bg-light-primary text-white' : 'bg-light-surface-low dark:bg-dark-surface-2 text-slate-600 dark:text-slate-300 hover:bg-mint-surface');
        });
      });
    });

    document.getElementById('form-login-darurat').addEventListener('submit', async function (e) {
      e.preventDefault();
      var btn = document.getElementById('btn-login-submit');
      btn.disabled = true;
      var res = await Auth.loginEmergency(
        document.getElementById('login-user').value.trim(),
        document.getElementById('login-pass').value,
        selectedRole
      );
      btn.disabled = false;
      if (res && res.success) {
        UI.toast(res.message, 'success');
        App.navigate('app/dashboard');
      } else {
        UI.toast((res && res.message) || 'Gagal masuk', 'error');
      }
    });

    // Muat Google Sign-In jika Client ID tersedia di server
    if (!API.isDemoMode()) {
      API.call('auth.config', {}).then(function (res) {
        if (res && res.success && res.data && res.data.googleLoginEnabled && global.google && global.google.accounts) {
          document.getElementById('google-signin-wrap').classList.remove('hidden');
          global.google.accounts.id.initialize({
            client_id: res.data.googleClientId,
            callback: async function (resp) {
              var gRes = await Auth.loginGoogle(resp.credential, selectedRole);
              if (gRes && gRes.success) {
                UI.toast(gRes.message, 'success');
                App.navigate('app/dashboard');
              } else {
                UI.toast((gRes && gRes.message) || 'Login Google ditolak', 'error');
              }
            }
          });
          global.google.accounts.id.renderButton(document.getElementById('google-btn-container'), { theme: 'outline', size: 'large', width: '100%' });
        }
      });
    }
  }

  global.PublicViews = {
    renderLanding: renderLanding,
    renderPpdb: renderPpdb,
    renderKwitansiVerify: renderKwitansiVerify,
    renderLogin: renderLogin
  };
})(window);
