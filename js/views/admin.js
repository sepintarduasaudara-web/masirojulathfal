/**
 * admin.js — Modul Informasi (Publikasi, Kalender Kegiatan, Pengumuman Sekolah, Galeri Foto,
 * Pengaturan Landing Page Lengkap) & Modul Sistem & Keamanan (Peran & Hak Akses,
 * WhatsApp Gateway, Manajemen Modul Fitur, Database & Backup). Tanpa Google Auth.
 */
(function (global) {
  'use strict';

  /* ==========================================================================
   * 1. TABEL PPDB (Dipanggil dari menu Kesiswaan -> PPDB)
   * ========================================================================== */
  function renderPpdbTable(body) {
    var u = API.getStoredUser() || {};
    var bolehHapus = ['SUPERADMIN', 'KEPALA_MADRASAH'].indexOf(u.role) > -1;
    var dipilih = {}, semuaRows = [];
    body.innerHTML = '<div class="sirfal-card p-5 flex flex-col gap-3">' +
      '<div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-title font-bold text-lg">Daftar Pendaftar PPDB (SPMB)</h2>' +
        (bolehHapus ? '<button type="button" id="ppdb-hapus-pilih" class="btn-pill text-xs min-h-[36px] px-3.5 bg-red-50 text-red-700 border border-red-200 hover:bg-red-100" style="display:none"><span class="material-symbols-outlined text-base">delete</span><span>Hapus terpilih</span></button>' : '') +
      '</div><div id="ppdb-admin-tbl">Memuat...</div></div>';
    var tombolMassal = document.getElementById('ppdb-hapus-pilih');
    var segarkanTombol = function () {
      if (!tombolMassal) return;
      var n = Object.keys(dipilih).length;
      tombolMassal.style.display = n ? '' : 'none';
      tombolMassal.querySelector('span:last-child').textContent = 'Hapus terpilih (' + n + ')';
    };
    var hapus = async function (ids) {
      var nama = semuaRows.filter(function (r) { return ids.indexOf(r.PendaftaranID) > -1; }).map(function (r) { return r.NamaLengkap + ' (' + r.NoPendaftaran + ')'; });
      if (!nama.length) return;
      if (!confirm('Hapus ' + nama.length + ' pendaftar berikut?\n\n' + nama.slice(0, 8).join('\n') + (nama.length > 8 ? '\n…' : '') + '\n\nData pendaftaran dihapus permanen; berkas di Drive dipindah ke Sampah.')) return;
      var res = await API.call('ppdb.hapus', { ids: ids });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { ids.forEach(function (id) { delete dipilih[id]; }); load(); }
    };
    if (tombolMassal) tombolMassal.onclick = function () { hapus(Object.keys(dipilih)); };
    function load() {
      API.swr('ppdb.list', {}, function (rows) {
        var el = document.getElementById('ppdb-admin-tbl');
        if (!el) return;
        semuaRows = rows || [];
        var cols = [];
        if (bolehHapus) cols.push({ key: '_pilih', label: 'Pilih', labelHtml: '<input type="checkbox" data-ppdb-semua aria-label="Pilih semua">', render: function (r) { return '<input type="checkbox" data-ppdb-cek="' + UI.esc(r.PendaftaranID) + '"' + (dipilih[r.PendaftaranID] ? ' checked' : '') + ' aria-label="Pilih ' + UI.esc(r.NamaLengkap) + '">'; } });
        cols = cols.concat([
          { key: 'NoPendaftaran', label: 'No. Daftar', mono: true },
          { key: 'NamaLengkap', label: 'Calon Siswa', bold: true },
          { key: 'Gelombang', label: 'Gelombang' },
          { key: 'Jalur', label: 'Jalur' },
          { key: 'AsalSekolah', label: 'Asal Sekolah' },
          { key: 'NoWAOrtu', label: 'WA Ortu', mono: true },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } },
          { key: '_act', label: bolehHapus ? 'Ubah Status / Hapus' : 'Ubah Status', render: function (r) {
            return '<span class="inline-flex items-center gap-1.5"><select data-ppdb-sel="' + r.PendaftaranID + '" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1 px-2.5">' +
              ['Draft','Terdaftar','Menunggu Verifikasi','Perlu Perbaikan','Terverifikasi','Lulus','Tidak Lulus','Daftar Ulang'].map(function (st) {
                return '<option ' + (r.Status === st ? 'selected' : '') + '>' + st + '</option>';
              }).join('') +
            '</select>' + (bolehHapus ? '<button type="button" data-ppdb-hapus="' + UI.esc(r.PendaftaranID) + '" class="w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center text-red-600 hover:bg-red-50 border border-red-100" title="Hapus pendaftar" aria-label="Hapus ' + UI.esc(r.NamaLengkap) + '"><span class="material-symbols-outlined text-lg">delete</span></button>' : '') + '</span>';
          }}
        ]);
        el.innerHTML = UI.responsiveTable(semuaRows, cols);
        el.querySelectorAll('[data-ppdb-sel]').forEach(function (sel) {
          sel.onchange = async function () {
            var res = await API.call('ppdb.updateStatus', { PendaftaranID: sel.getAttribute('data-ppdb-sel'), Status: sel.value });
            UI.toast(res.message, res.success ? 'success' : 'error'); load();
          };
        });
        el.querySelectorAll('[data-ppdb-hapus]').forEach(function (b) { b.onclick = function () { hapus([b.getAttribute('data-ppdb-hapus')]); }; });
        el.querySelectorAll('[data-ppdb-cek]').forEach(function (c) {
          c.onchange = function () {
            var id = c.getAttribute('data-ppdb-cek');
            if (c.checked) dipilih[id] = 1; else delete dipilih[id];
            el.querySelectorAll('[data-ppdb-cek="' + id + '"]').forEach(function (x) { x.checked = c.checked; }); // tabel & kartu HP
            segarkanTombol();
          };
        });
        el.querySelectorAll('[data-ppdb-semua]').forEach(function (s) {
          s.onchange = function () {
            semuaRows.forEach(function (r) { if (s.checked) dipilih[r.PendaftaranID] = 1; else delete dipilih[r.PendaftaranID]; });
            el.querySelectorAll('[data-ppdb-cek]').forEach(function (x) { x.checked = s.checked; });
            segarkanTombol();
          };
        });
        segarkanTombol();
      });
    }
    load();
  }

  /** Menu utama PPDB (v1.2: dipindah dari submenu Kesiswaan) */
  function renderPpdbUtama(container) {
    container.innerHTML = '<div class="flex flex-col gap-5 view-enter"><div id="ppdb-utama-body"></div></div>';
    renderPpdbTable(document.getElementById('ppdb-utama-body'));
  }

  /* ==========================================================================
   * 2. MENU INFORMASI (5 SUBMENU)
   * ========================================================================== */
  function renderInformasi(container, subTab) {
    var tabs = Auth.subTabs('informasi');
    if (!tabs.length) { container.innerHTML = '<p class="text-sm text-slate-500">Menu tidak tersedia untuk peran ini.</p>'; return; }
    var active = tabs.some(function (t) { return t.id === subTab; }) ? subTab : tabs[0].id;

    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        AkademikViews.tabBar('informasi', tabs, active) +
        '<div id="info-body"></div>' +
      '</div>';

    var body = document.getElementById('info-body');
    if (active === 'publikasi') renderPublikasi(body);
    else if (active === 'kalender') renderKalender(body);
    else if (active === 'pengumuman') renderPengumuman(body);
    else if (active === 'galeri') renderGaleri(body);
    else renderLandingEditor(body);
  }

  function renderPublikasi(body) {
    body.innerHTML =
      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
        '<div class="lg:col-span-5 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Terbitkan Berita / Artikel</h3>' +
          '<form id="form-cms-art" class="flex flex-col gap-3">' +
            '<input required name="Judul" placeholder="Judul Berita *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input name="Kategori" value="Madrasah" placeholder="Kategori" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="Ringkasan" placeholder="Ringkasan singkat..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<textarea required name="Konten" rows="4" placeholder="Isi lengkap berita..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
            '<button type="submit" class="btn-pill btn-primary text-xs">Publikasikan Artikel</button>' +
          '</form></div>' +
        '<div class="lg:col-span-7 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Daftar Publikasi Berita</h3><div id="art-list-tbl">Memuat...</div></div>' +
      '</div>';

    function loadA() {
      API.swr('public.landing', {}, function (d) {
        var el = document.getElementById('art-list-tbl');
        if (el) el.innerHTML = UI.responsiveTable((d && d.artikel) || [], [
          { key: 'TanggalTerbit', label: 'Tanggal', mono: true },
          { key: 'Judul', label: 'Judul Berita', bold: true },
          { key: 'Kategori', label: 'Kategori' },
          { key: 'Penulis', label: 'Penulis' }
        ]);
      });
    }
    loadA();

    document.getElementById('form-cms-art').onsubmit = async function (e) {
      e.preventDefault();
      var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
      var res = await API.call('cms.saveArtikel', { row: row });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { e.target.reset(); loadA(); }
    };
  }

  function renderKalender(body) {
    var bisaTulis = Auth.hasRole(['KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'PEMBINA_OSIS']);
    var bisaHapus = Auth.hasRole(['WAKA_KURIKULUM', 'WAKA_KESISWAAN']);
    body.innerHTML =
      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
        (bisaTulis ? '<div class="lg:col-span-4 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Tambah Agenda Kalender</h3>' +
          '<form id="form-kal-save" class="flex flex-col gap-3">' +
            '<input required name="Judul" placeholder="Nama Kegiatan *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required type="date" name="TanggalMulai" value="' + new Date().toISOString().slice(0, 10) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input type="date" name="TanggalSelesai" value="' + new Date().toISOString().slice(0, 10) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<select name="Kategori" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Akademik</option><option>Kesiswaan</option><option>Hari Besar Islam</option><option>Rapat</option></select>' +
            '<input name="Lokasi" placeholder="Lokasi kegiatan" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input name="Keterangan" placeholder="Keterangan tambahan" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<button type="submit" class="btn-pill btn-primary text-xs">Simpan Agenda</button>' +
          '</form></div>' : '') +
        '<div class="' + (bisaTulis ? 'lg:col-span-8' : 'lg:col-span-12') + ' sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Kalender Kegiatan Madrasah</h3><div id="kal-tbl">Memuat...</div></div>' +
      '</div>';

    function loadK() {
      API.swr('kalender.list', {}, function (rows) {
        var el = document.getElementById('kal-tbl');
        if (!el) return;
        el.innerHTML = UI.responsiveTable(rows || [], [
          { key: 'TanggalMulai', label: 'Tanggal', mono: true },
          { key: 'Judul', label: 'Kegiatan', bold: true },
          { key: 'Kategori', label: 'Kategori' },
          { key: 'Lokasi', label: 'Lokasi' },
          { key: '_act', label: 'Aksi', render: function (r) {
            return bisaHapus ? '<button type="button" data-del-kal="' + UI.esc(r.KalenderID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button>' : '';
          }}
        ]);
        el.querySelectorAll('[data-del-kal]').forEach(function (b) {
          b.onclick = async function () {
            if (!confirm('Hapus agenda ini?')) return;
            var res = await API.call('kalender.delete', { KalenderID: b.getAttribute('data-del-kal') });
            UI.toast(res.message, res.success ? 'success' : 'error'); loadK();
          };
        });
      });
    }
    loadK();

    var fKal = document.getElementById('form-kal-save');
    if (fKal) fKal.onsubmit = async function (e) {
      e.preventDefault();
      var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
      var res = await API.call('kalender.save', { row: row });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { e.target.reset(); loadK(); }
    };
  }

  function renderPengumuman(body) {
    var bisaTulis = Auth.hasRole(['KEPALA_MADRASAH', 'PEMBINA_OSIS', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN']);
    body.innerHTML =
      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
        (bisaTulis ? '<div class="lg:col-span-5 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Buat Pengumuman Sekolah</h3>' +
          '<form id="form-cms-png" class="flex flex-col gap-3">' +
            '<input required name="Judul" placeholder="Judul Pengumuman *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<select name="Kategori" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Akademik</option><option>PPDB</option><option>Keuangan</option><option>Kesiswaan</option></select>' +
            '<input name="TargetPeran" value="Semua" placeholder="Target (Semua / Siswa,Ortu / Guru)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<textarea required name="Isi" rows="4" placeholder="Isi pengumuman..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
            '<button type="submit" class="btn-pill btn-emerald text-xs">Terbitkan Pengumuman</button>' +
          '</form></div>' : '') +
        '<div class="' + (bisaTulis ? 'lg:col-span-7' : 'lg:col-span-12') + ' sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Daftar Pengumuman Aktif</h3><div id="png-list-tbl">Memuat...</div></div>' +
      '</div>';

    function loadP() {
      API.swr('public.landing', {}, function (d) {
        var el = document.getElementById('png-list-tbl');
        var list = ((d && d.pengumuman) || []).concat(((App.bootData && App.bootData.pengumuman) || []));
        var unik = {};
        list = list.filter(function (x) { if (unik[x.PengumumanID]) return false; unik[x.PengumumanID] = true; return true; });
        if (el) el.innerHTML = list.length ? list.map(function (x) {
          return '<div class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 mb-2">' +
            '<p class="text-[11px] text-slate-500">' + UI.esc(x.TanggalTerbit) + ' • ' + UI.esc(x.Kategori || '') + (x.TargetPeran ? ' • ' + UI.esc(x.TargetPeran) : '') + '</p>' +
            '<p class="font-bold text-sm">' + UI.esc(x.Judul) + '</p>' +
            '<p class="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">' + UI.esc(x.Isi || '') + '</p></div>';
        }).join('') : '<p class="text-sm text-slate-500">Belum ada pengumuman.</p>';
      });
    }
    loadP();

    var fPng = document.getElementById('form-cms-png');
    if (fPng) fPng.onsubmit = async function (e) {
      e.preventDefault();
      var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
      var res = await API.call('cms.savePengumuman', { row: row });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { e.target.reset(); loadP(); }
    };
  }

  function renderGaleri(body) {
    body.innerHTML =
      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
        '<div class="lg:col-span-4 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Tambah Foto Galeri</h3>' +
          '<form id="form-gal-save" class="flex flex-col gap-3">' +
            '<input required name="Judul" placeholder="Judul Foto / Kegiatan *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input name="Kategori" value="Kegiatan" placeholder="Kategori" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input name="GambarURL" placeholder="URL Gambar (atau unggah file di bawah)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input id="inp-gal-file" type="file" accept="image/*" class="text-xs">' +
            '<textarea name="Deskripsi" rows="2" placeholder="Deskripsi singkat..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
            '<button type="submit" class="btn-pill btn-primary text-xs">Simpan ke Galeri</button>' +
          '</form></div>' +
        '<div class="lg:col-span-8 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Koleksi Galeri Foto</h3><div id="gal-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-3">Memuat...</div></div>' +
      '</div>';

    var fotoB64 = '';
    document.getElementById('inp-gal-file').onchange = async function (e) {
      var f = e.target.files[0]; if (!f) return;
      try { fotoB64 = await UI.readFileAsDataUrl(f); } catch (err) { UI.toast(err.message, 'error'); }
    };

    function loadG() {
      API.swr('galeri.list', {}, function (rows) {
        var el = document.getElementById('gal-grid');
        if (!el) return;
        el.innerHTML = (rows || []).map(function (g) {
          return '<div class="p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 flex flex-col justify-between gap-2">' +
            (g.GambarURL ? '<img src="' + UI.esc(g.GambarURL) + '" class="w-full h-32 object-cover rounded-xl">' : '') +
            '<div><p class="font-bold text-sm">' + UI.esc(g.Judul) + '</p><p class="text-xs text-slate-500">' + UI.esc(g.Deskripsi || g.Kategori) + '</p></div>' +
            '<button type="button" data-del-gal="' + g.GaleriID + '" class="self-end px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button>' +
          '</div>';
        }).join('') || '<p class="text-sm text-slate-500">Belum ada foto galeri.</p>';
        el.querySelectorAll('[data-del-gal]').forEach(function (b) {
          b.onclick = async function () {
            var res = await API.call('galeri.delete', { GaleriID: b.getAttribute('data-del-gal') });
            UI.toast(res.message, res.success ? 'success' : 'error'); loadG();
          };
        });
      });
    }
    loadG();

    document.getElementById('form-gal-save').onsubmit = async function (e) {
      e.preventDefault();
      var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
      var res = await API.call('galeri.save', { row: row, fotoBase64: fotoB64 });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { e.target.reset(); fotoB64 = ''; loadG(); }
    };
  }

  /**
   * Pengaturan Landing Page LENGKAP sesuai seluruh bagian tampilan publik
   */
  function renderLandingEditor(body) {
    var s = (App.bootData && App.bootData.settings) || {};
    var inp = function (name, label, def, span2) {
      return '<div class="' + (span2 ? 'sm:col-span-2' : '') + '"><label class="text-xs font-semibold block mb-1">' + label + '</label>' +
        '<input name="' + name + '" value="' + UI.esc(s[name] !== undefined ? s[name] : (def || '')) + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></div>';
    };

    body.innerHTML =
      '<div class="sirfal-card p-6">' +
        '<h2 class="font-title font-bold text-lg mb-1">Pengaturan Landing Page Lengkap (Sesuai Tampilan Publik)</h2>' +
        '<p class="text-xs text-slate-500 mb-5">Sunting seluruh bagian halaman depan: Identitas Header, Hero, Kartu Ekosistem, 3 Kartu Profil, Banner PPDB, Kontak, hingga Footer.</p>' +
        '<form id="form-landing-edit" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">' +
          '<p class="sm:col-span-2 font-bold text-xs uppercase text-light-primary pt-2 border-t border-slate-200 dark:border-white/10">1. Identitas Madrasah & Header</p>' +
          inp('nama_madrasah', 'Nama Madrasah', 'MAS Sirojul Athfal') +
          inp('subjudul_portal', 'Subjudul Header', 'Portal Resmi & SIM-SIRFAL') +
          inp('alamat', 'Alamat Lengkap', 'Jl. Pendidikan Islam No. 45, Kota Nusantara', true) +
          inp('kecamatan', 'Kecamatan (tempat tanda tangan PDF honorarium; kosong = diambil dari alamat)', '') +
          inp('telepon', 'Telepon', '(021) 8890-4412') +
          inp('email_resmi', 'Email Resmi', 'info@sirojulathfal.sch.id') +

          '<p class="sm:col-span-2 font-bold text-xs uppercase text-light-primary pt-3 border-t border-slate-200 dark:border-white/10">2. Bagian Hero Utama</p>' +
          inp('hero_badge', 'Badge Hero', 'Akreditasi A • Terintegrasi SIM-SIRFAL') +
          inp('hero_cta_daftar', 'Teks Tombol Utama', 'Daftar PPDB 2026/2027') +
          inp('hero_judul', 'Judul Hero Baris 1 (hijau tua)', 'Yuk, Belajar di') +
          inp('hero_judul_2', 'Judul Hero Baris 2 (hijau + garis kuning)', 'MAS Sirojul Athfal!') +
          inp('hero_gambar', 'URL Foto Hero (https://… atau img/hero.jpg; kosong = foto galeri terbaru)', '', true) +
          '<div class="sm:col-span-2"><label class="text-xs font-semibold block mb-1">Subjudul / Deskripsi Hero</label><textarea name="hero_subjudul" rows="2" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + UI.esc(s.hero_subjudul || '') + '</textarea></div>' +
          inp('hero_cta_masuk', 'Teks Tombol Masuk', 'Masuk Portal') +

          '<p class="sm:col-span-2 font-bold text-xs uppercase text-light-primary pt-3 border-t border-slate-200 dark:border-white/10">3. Kartu Ekosistem (Kanan Hero)</p>' +
          inp('eko_badge', 'Badge Kartu Ekosistem', 'Ekosistem Digital Madrasah') +
          inp('eko_label', 'Subjudul Kartu Ekosistem', 'Transparansi Akademik & Keuangan') +
          inp('eko_judul', 'Judul Kartu Ekosistem', 'Satu Portal 16 Peran Stakeholder', true) +
          inp('eko_fitur_1_judul', 'Kotak 1 Judul', 'Presensi & WA') + inp('eko_fitur_1_desc', 'Kotak 1 Deskripsi', 'Notifikasi real-time ke wali') +
          inp('eko_fitur_2_judul', 'Kotak 2 Judul', 'SPP & Kwitansi QR') + inp('eko_fitur_2_desc', 'Kotak 2 Deskripsi', 'Verifikasi HMAC anti-palsu') +
          inp('eko_fitur_3_judul', 'Kotak 3 Judul', 'E-Raport & LMS') + inp('eko_fitur_3_desc', 'Kotak 3 Deskripsi', 'Nilai, tugas & ujian CBT') +
          inp('eko_fitur_4_judul', 'Kotak 4 Judul', 'Laporan Dana BOS') + inp('eko_fitur_4_desc', 'Kotak 4 Deskripsi', 'Siap diaudit Excel/Word/PDF') +

          '<p class="sm:col-span-2 font-bold text-xs uppercase text-light-primary pt-3 border-t border-slate-200 dark:border-white/10">4. Pojok Kepala Madrasah & Profil</p>' +
          '<div class="sm:col-span-2"><label class="text-xs font-semibold block mb-1">Sambutan Kepala Madrasah</label><textarea name="sambutan_kepsek" rows="2" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + UI.esc(s.sambutan_kepsek || '') + '</textarea></div>' +
          inp('nama_kepsek', 'Nama Kepala Madrasah', '') +
          inp('akreditasi', 'Akreditasi', 'A') +
          inp('foto_kepsek', 'URL Foto Kepala Madrasah (https://… atau img/kepsek.jpg)', '', true) +
          inp('visi_misi', 'Visi & Misi Singkat', '', true) +
          inp('profil_1_judul', 'Kartu Profil 1 Judul', 'Kurikulum Terpadu') + inp('profil_1_isi', 'Kartu Profil 1 Isi', '') +
          inp('profil_2_judul', 'Kartu Profil 2 Judul', 'Keuangan Transparan') + inp('profil_2_isi', 'Kartu Profil 2 Isi', '') +
          inp('profil_3_judul', 'Kartu Profil 3 Judul', 'Pantau Kehadiran & Nilai') + inp('profil_3_isi', 'Kartu Profil 3 Isi', '') +

          '<p class="sm:col-span-2 font-bold text-xs uppercase text-light-primary pt-3 border-t border-slate-200 dark:border-white/10">5. Banner PPDB & Footer</p>' +
          '<div><label class="text-xs font-semibold block mb-1">Status Pendaftaran PPDB</label><select name="ppdb_aktif" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="Ya" ' + (s.ppdb_aktif !== 'Tidak' ? 'selected' : '') + '>Dibuka (Aktif)</option><option value="Tidak" ' + (s.ppdb_aktif === 'Tidak' ? 'selected' : '') + '>Ditutup</option></select></div>' +
          inp('ppdb_kuota', 'Kuota PPDB', '250') +
          inp('ppdb_banner_judul', 'Judul Banner PPDB', 'Penerimaan Peserta Didik Baru Telah Dibuka', true) +
          inp('ppdb_banner_subjudul', 'Subjudul Banner PPDB', '', true) +
          inp('footer_teks', 'Teks Footer Bawah', '© 2026 MAS Sirojul Athfal • Ditenagai SIM-SIRFAL', true) +

          '<div class="sm:col-span-2 flex justify-end pt-3"><button type="submit" class="btn-pill btn-primary text-xs">Simpan Seluruh Pengaturan Landing</button></div>' +
        '</form>' +
      '</div>';

    document.getElementById('form-landing-edit').onsubmit = async function (e) {
      e.preventDefault();
      var settings = {}; new FormData(e.target).forEach(function (v, k) { settings[k] = v; });
      var res = await API.call('cms.saveLanding', { settings: settings });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success && App.bootData) App.bootData.settings = res.data;
    };
  }

  /* ==========================================================================
   * 3. MENU SISTEM & KEAMANAN (4 SUBMENU — TANPA GOOGLE AUTH)
   * ========================================================================== */
  function renderSistem(container, subTab) {
    var tabs = Auth.subTabs('sistem');
    if (!tabs.length) { container.innerHTML = '<p class="text-sm text-slate-500">Menu tidak tersedia untuk peran ini.</p>'; return; }
    var active = tabs.some(function (t) { return t.id === subTab; }) ? subTab : tabs[0].id;

    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        AkademikViews.tabBar('sistem', tabs, active) +
        '<div id="sys-body"></div>' +
      '</div>';

    var body = document.getElementById('sys-body');
    if (active === 'rbac') renderRbac(body);
    else if (active === 'whatsapp') renderWhatsappGateway(body);
    else if (active === 'modul') renderManajemenModul(body);
    else renderDatabaseBackup(body);
  }

  function renderRbac(body) {
    body.innerHTML = '<div class="sirfal-card p-5"><h2 class="font-title font-bold text-lg mb-1">Peran & Hak Akses (RBAC)</h2><p class="text-xs text-slate-500 mb-4">Guru & staf masuk dengan Kode Pegawai atau NIK. Setiap guru memiliki <b>Akun Guru</b> dan dapat diberi satu <b>Jabatan Tambahan</b> (Kepala Madrasah, Waka, Bendahara, Wali Kelas, Pembina) di Master Data → Data Guru & Staf; jabatan dipilih lewat menu "Masuk Sebagai". Siswa/wali masuk dengan NISN.</p>' +
      UI.responsiveTable(Auth.ALL_ROLES, [
        { key: 'kode', label: 'Kode Peran', mono: true },
        { key: 'nama', label: 'Nama Peran', bold: true },
        { key: 'desc', label: 'Cakupan Hak Akses' }
      ]) +
    '</div>';
  }

  function renderWhatsappGateway(body) {
    var s = (App.bootData && App.bootData.settings) || {};
    body.innerHTML =
      '<div class="sirfal-card p-6 flex flex-col gap-4">' +
        '<div><h2 class="font-title font-bold text-lg">Konfigurasi WhatsApp Gateway (Fonnte / API Resmi)</h2><p class="text-xs text-slate-500">Token disimpan aman di Script Properties dan ditampilkan tersamar (R6). Pengiriman berjalan di antrean asinkron.</p></div>' +
        '<div id="wa-secrets-wrap">Memuat...</div>' +
      '</div>';

    API.swr('system.secretsList', {}, function (d) {
      var wrap = document.getElementById('wa-secrets-wrap');
      if (!wrap || !d) return;
      var fonnte = (d.secrets || []).filter(function (x) { return x.key === 'FONNTE_TOKEN'; })[0] || {};
      var waUrl = (d.secrets || []).filter(function (x) { return x.key === 'WA_GATEWAY_URL'; })[0] || {};
      wrap.innerHTML =
        '<form id="form-wa-save" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<div><label class="text-xs font-semibold flex justify-between mb-1"><span>FONNTE_TOKEN</span><span class="text-emerald-accent">' + (fonnte.ada ? fonnte.masked : 'Belum diatur') + '</span></label><input type="password" name="FONNTE_TOKEN" placeholder="Tempel Token Baru (kosong = tidak ubah)" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm font-mono"></div>' +
          '<div><label class="text-xs font-semibold flex justify-between mb-1"><span>WA_GATEWAY_URL</span><span class="text-slate-400">' + (waUrl.ada ? waUrl.masked : 'Default Fonnte') + '</span></label><input name="WA_GATEWAY_URL" placeholder="https://api.fonnte.com/send" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm font-mono"></div>' +
          '<div class="sm:col-span-2"><label class="text-xs font-semibold block mb-1">Status Notifikasi WA Otomatis (Presensi & Tagihan)</label><select name="notif_wa_aktif" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="Ya" ' + (s.notif_wa_aktif !== 'Tidak' ? 'selected' : '') + '>Aktif</option><option value="Tidak" ' + (s.notif_wa_aktif === 'Tidak' ? 'selected' : '') + '>Nonaktif</option></select></div>' +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" id="btn-drain-wa" class="btn-pill btn-mint text-xs">Proses Antrean WA</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Pengaturan WA</button></div>' +
        '</form>';

      document.getElementById('form-wa-save').onsubmit = async function (e) {
        e.preventDefault();
        var fd = new FormData(e.target);
        var secrets = {};
        if (fd.get('FONNTE_TOKEN')) secrets.FONNTE_TOKEN = fd.get('FONNTE_TOKEN');
        if (fd.get('WA_GATEWAY_URL')) secrets.WA_GATEWAY_URL = fd.get('WA_GATEWAY_URL');
        await API.call('cms.saveLanding', { settings: { notif_wa_aktif: fd.get('notif_wa_aktif') } });
        var res = await API.call('system.secretsSave', { secrets: secrets });
        UI.toast(res.message, res.success ? 'success' : 'error');
      };
      document.getElementById('btn-drain-wa').onclick = async function () {
        var r = await API.call('notif.drain', {});
        UI.toast(r.message, r.success ? 'success' : 'error');
      };
    });
  }

  function renderManajemenModul(body) {
    var s = (App.bootData && App.bootData.settings) || {};
    var modules = [
      { key: 'fitur_ppdb', label: 'PPDB / SPMB Online' },
      { key: 'fitur_lms', label: 'LMS Materi & Tugas' },
      { key: 'fitur_cbt', label: 'CBT & Ujian Online' },
      { key: 'fitur_ekskul', label: 'Ekstrakurikuler & Jurnal' },
      { key: 'fitur_bk', label: 'Bimbingan Konseling (BK)' },
      { key: 'fitur_perpus', label: 'Perpustakaan Digital' },
      { key: 'fitur_tabungan', label: 'Tabungan Siswa' },
      { key: 'fitur_bos', label: 'Laporan Dana BOS' },
      { key: 'fitur_presensi_gps', label: 'Presensi Guru Geofencing GPS' }
    ];

    body.innerHTML =
      '<div class="sirfal-card p-6 flex flex-col gap-4">' +
        '<div><h2 class="font-title font-bold text-lg">Manajemen Modul Fitur Aplikasi</h2><p class="text-xs text-slate-500">Aktifkan atau nonaktifkan modul fitur madrasah tanpa mengubah kode.</p></div>' +
        '<form id="form-modul-fitur" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">' +
          modules.map(function (m) {
            var aktif = s[m.key] !== 'Tidak';
            return '<label class="flex items-center justify-between p-3.5 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 cursor-pointer">' +
              '<span class="text-sm font-semibold">' + m.label + '</span>' +
              '<select name="' + m.key + '" class="rounded-full border-slate-300 dark:bg-dark-surface text-xs py-1 px-3"><option value="Ya" ' + (aktif ? 'selected' : '') + '>Aktif</option><option value="Tidak" ' + (!aktif ? 'selected' : '') + '>Nonaktif</option></select>' +
            '</label>';
          }).join('') +
          '<div class="sm:col-span-2 lg:col-span-3 flex justify-end pt-2"><button type="submit" class="btn-pill btn-primary text-xs">Simpan Status Modul</button></div>' +
        '</form>' +
      '</div>';

    document.getElementById('form-modul-fitur').onsubmit = async function (e) {
      e.preventDefault();
      var settings = {}; new FormData(e.target).forEach(function (v, k) { settings[k] = v; });
      var res = await API.call('cms.saveLanding', { settings: settings });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success && App.bootData) App.bootData.settings = res.data;
    };
  }

  /** v1.9: hapus semua data contoh (pratinjau → ketik konfirmasi → hapus) */
  function pasangHapusContoh() {
    var NAMA_TABEL = { Siswa: 'Siswa', Guru_Staff: 'Guru & staf', Pengguna: 'Akun login', Tagihan: 'Tagihan', Pembayaran: 'Pembayaran', Kas: 'Buku kas', Tabungan: 'Tabungan',
      Presensi_Siswa: 'Presensi siswa', Presensi_Guru: 'Presensi guru', Izin: 'Izin', Nilai: 'Nilai', Jadwal: 'Jadwal', Kelas: 'Kelas', Mapel: 'Mata pelajaran', Tahun_Akademik: 'Tahun ajaran',
      Tarif: 'Pos tarif lama', Kegiatan_BOS: 'Kegiatan BOS', Penerimaan_BOS: 'Penerimaan BOS', Pengeluaran_BOS: 'Pengeluaran BOS', Artikel: 'Artikel', Pengumuman: 'Pengumuman',
      Kalender_Kegiatan: 'Kalender', Galeri_Foto: 'Galeri', Bank_Soal: 'Bank soal', Perpustakaan_Buku: 'Buku perpustakaan', Ekskul: 'Ekstrakurikuler', SPMB: 'Pendaftar PPDB',
      Ekskul_Anggota: 'Anggota ekskul', Ekskul_Presensi: 'Presensi ekskul', Ekskul_Sesi: 'Sesi ekskul', Jurnal_Ekskul: 'Jurnal ekskul', Jurnal_Mengajar: 'Jurnal mengajar', PotonganTagihan: 'Beasiswa', ReminderLog: 'Log pengingat',
      Honor_Tarif: 'Satuan honor', Honor_Potongan: 'Potongan honor', Honor_Kegiatan: 'Honor kegiatan', Honor_Tambahan: 'Honor tambahan', Gaji: 'Gaji', Kasbon: 'Kasbon', Pelanggaran: 'Pelanggaran', Konseling: 'Konseling', Perpustakaan_Pinjam: 'Peminjaman buku' };
    // sebelum kotak centang tampil (pratinjau pertama) = semua kelompok
    var grupDipilih = function () { return document.querySelector('#hc-grup input') ? Array.prototype.map.call(document.querySelectorAll('#hc-grup input:checked'), function (c) { return c.value; }) : undefined; };
    function pratinjau() {
      var hasil = document.getElementById('hc-hasil');
      hasil.innerHTML = '<p class="text-xs text-slate-500">Menghitung...</p>';
      return API.call('system.hapusDataContoh', { grup: grupDipilih() }).then(function (res) {
        if (!res.success) { hasil.innerHTML = '<p class="text-xs text-danger">' + UI.esc(res.message) + '</p>'; return; }
        var d = res.data;
        if (!document.querySelector('#hc-grup input')) {
          document.getElementById('hc-grup').innerHTML = Object.keys(d.grupTersedia).map(function (g) {
            return '<label class="flex items-start gap-2 p-2.5 rounded-xl bg-light-surface-low dark:bg-dark-surface-2"><input type="checkbox" value="' + g + '" checked class="rounded mt-0.5"><span>' + UI.esc(d.grupTersedia[g]) + '</span></label>';
          }).join('');
          document.querySelectorAll('#hc-grup input').forEach(function (c) { c.onchange = pratinjau; });
        }
        var baris = Object.keys(d.ringkas).filter(function (t) { return d.ringkas[t]; });
        hasil.innerHTML = !d.total ? '<p class="text-sm font-semibold text-emerald-700 dark:text-emerald-400">✓ Tidak ada data contoh tersisa pada kelompok yang dipilih.</p>' :
          '<div class="flex flex-col gap-3"><p class="text-sm"><b>' + d.total + ' baris</b> data contoh akan dihapus:</p>' +
          '<div class="flex flex-wrap gap-1.5">' + baris.map(function (t) { return '<span class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">' + UI.esc(NAMA_TABEL[t] || t) + ': ' + d.ringkas[t] + '</span>'; }).join('') + '</div>' +
          (d.dilewati.length ? '<p class="text-[11px] text-slate-500">Dipertahankan karena dipakai data asli: ' + d.dilewati.map(UI.esc).join(', ') + '</p>' : '') +
          '<div class="flex flex-wrap items-center gap-2"><input id="hc-konfirmasi" placeholder="Ketik: HAPUS DATA CONTOH" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs min-w-[240px]">' +
          '<button type="button" id="hc-hapus" class="btn-pill text-xs bg-danger text-white"><span class="material-symbols-outlined text-base">delete_forever</span>2. Hapus Sekarang</button></div></div>';
        var bh = document.getElementById('hc-hapus');
        if (bh) bh.onclick = function () {
          var kf = document.getElementById('hc-konfirmasi').value.trim();
          if (kf.toUpperCase() !== 'HAPUS DATA CONTOH') { UI.toast('Ketik HAPUS DATA CONTOH untuk konfirmasi.', 'warning'); return; }
          UI.withBusy(bh, async function () {
            var r = await API.call('system.hapusDataContoh', { grup: grupDipilih(), jalankan: true, konfirmasi: kf });
            UI.toast(r.message, r.success ? 'success' : 'error');
            if (r.success) {
              try { var b = await API.call('app.boot', {}, { force: true }); if (b && b.success) App.bootData = b.data; } catch (e) {}
              pratinjau();
            }
          });
        };
      });
    }
    document.getElementById('hc-pratinjau').onclick = function () { UI.withBusy(this, pratinjau); };
    pratinjau();
  }

  function renderDatabaseBackup(body) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-6 flex flex-col gap-4">' +
          '<h2 class="font-title font-bold text-lg">Koneksi Database & Kunci Rahasia (Tanpa Google Auth)</h2>' +
          '<div id="db-secrets-wrap">Memuat...</div>' +
        '</div>' +

        '<div class="sirfal-card p-6 flex flex-col gap-3">' +
          '<h3 class="font-title font-bold text-base">Migrasi Antar-Spreadsheet (Mode Pindai Dry-Run & Delta-Sync)</h3>' +
          '<div class="flex flex-col sm:flex-row gap-2">' +
            '<input id="inp-mig-ss" class="flex-1 rounded-full border-slate-300 dark:bg-dark-surface-2 px-4 text-sm font-mono" placeholder="URL atau ID Spreadsheet LAMA...">' +
            '<button type="button" id="btn-mig-scan" class="btn-pill btn-mint text-xs">1. Pindai (Dry-Run)</button>' +
            '<button type="button" id="btn-mig-run" class="btn-pill btn-primary text-xs">2. Eksekusi Impor</button>' +
          '</div>' +
          '<div id="mig-result"></div>' +
        '</div>' +

        '<div class="sirfal-card p-6 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-3">' +
            '<div><h3 class="font-title font-bold text-base">Migrasi ke Supabase & Backup JSON</h3><p class="text-xs text-slate-500">Urutan: <b>1.</b> jalankan <code>supabase/SETUP_SUPABASE.sql</code> di Supabase → <b>2.</b> isi SUPABASE_URL & SUPABASE_SERVICE_KEY di atas (engine tetap <b>Google Sheets</b>) → <b>3.</b> Tes Koneksi → <b>4.</b> Migrasi → <b>5.</b> baru ganti engine ke Supabase.</p></div>' +
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" id="btn-supa-test" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">network_check</span>Tes Koneksi Supabase</button>' +
              '<button type="button" id="btn-supa-pratinjau" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">compare_arrows</span>Pratinjau Perbedaan</button>' +
              '<button type="button" id="btn-supa-migrate" class="btn-pill btn-mint text-xs">Migrasi Sheets → Supabase</button>' +
              '<button type="button" id="btn-supa-tarik" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">cloud_download</span>Tarik Supabase → Sheets</button>' +
              '<button type="button" id="btn-backup-json" class="btn-pill btn-primary text-xs">Unduh Backup JSON</button>' +
            '</div>' +
          '</div>' +
          '<div class="flex flex-col gap-1.5 text-xs" id="supa-mode">' +
            '<span class="font-semibold">Mode migrasi</span>' +
            '<label class="flex items-start gap-2 cursor-pointer"><input type="radio" name="supa-mode" value="aman" checked class="mt-0.5"><span><b>Aman (disarankan)</b> — hanya menambahkan data Sheets yang belum ada di Supabase. Data di Supabase tidak pernah diubah atau dihapus.</span></label>' +
            '<label class="flex items-start gap-2 cursor-pointer"><input type="radio" name="supa-mode" value="timpa" class="mt-0.5"><span><b>Timpa</b> — data Sheets menimpa data Supabase yang ID-nya sama. Hanya saat engine Google Sheets; cadangan Supabase otomatis disimpan ke Drive.</span></label>' +
            '<label class="flex items-start gap-2 cursor-pointer"><input type="radio" name="supa-mode" value="cermin" class="mt-0.5"><span><b class="text-danger">Samakan persis</b> — Timpa + <b>hapus</b> data yang hanya ada di Supabase. Jangan dipakai bila aplikasi sudah sempat berjalan dengan engine Supabase.</span></label>' +
          '</div>' +
          '<div class="text-[11px] p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200"><b>Penting:</b> setelah engine = Supabase, data baru (guru, jadwal, galeri, nilai, dll.) hanya tersimpan di Supabase — Google Sheets tidak ikut berubah. Sebelum mengganti engine kembali ke Google Sheets, klik <b>Tarik Supabase → Sheets</b> dulu.</div>' +
          '<div id="supa-hasil"></div>' +
        '</div>' +

        ((API.getStoredUser() || {}).role === 'SUPERADMIN' ?
        '<div class="sirfal-card p-6 flex flex-col gap-4 border border-danger/30" id="hapus-contoh">' +
          '<div><h3 class="font-title font-bold text-base text-danger">Hapus Semua Data Contoh</h3>' +
            '<p class="text-xs text-slate-500">Membersihkan data contoh bawaan instalasi (siswa SIS-0001 s.d. SIS-0005, guru GRU-0001 s.d. GRU-0005, saldo kas Rp145 jt, artikel, dll.) sebelum aplikasi dipakai sungguhan. ' +
            'Data contoh yang sudah Anda ubah menjadi data asli <b>tidak</b> dihapus; kelas, mapel, dan tahun ajaran contoh hanya dihapus bila tidak dipakai. <b>Unduh Backup JSON dulu.</b></p></div>' +
          '<div id="hc-grup" class="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">Memuat...</div>' +
          '<div class="flex flex-wrap gap-2"><button type="button" id="hc-pratinjau" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">preview</span>1. Pratinjau</button></div>' +
          '<div id="hc-hasil"></div>' +
        '</div>' : '') +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Audit Log Aktivitas</h3><div id="audit-tbl">Memuat...</div></div>' +
      '</div>';
    if (document.getElementById('hapus-contoh')) pasangHapusContoh();

    API.swr('system.secretsList', {}, function (d) {
      var wrap = document.getElementById('db-secrets-wrap');
      if (!wrap || !d) return;
      var keys = (d.secrets || []).filter(function (s) { return s.key !== 'FONNTE_TOKEN' && s.key !== 'WA_GATEWAY_URL'; });
      wrap.innerHTML =
        '<form id="form-db-sec" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<div class="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-light-surface-low dark:bg-dark-surface-2 text-xs">' +
            '<span>Engine Database Aktif: <strong class="uppercase">' + UI.esc(d.dbMode || 'sheets') + '</strong></span>' +
            '<select name="dbMode" class="rounded-full border-slate-300 dark:bg-dark-surface text-xs py-1 px-3"><option value="sheets" ' + (d.dbMode !== 'supabase' ? 'selected' : '') + '>Google Sheets + CacheX</option><option value="supabase" ' + (d.dbMode === 'supabase' ? 'selected' : '') + '>Supabase PostgreSQL</option></select>' +
          '</div>' +
          keys.map(function (s) {
            return '<div><label class="text-xs font-semibold flex justify-between mb-1"><span>' + UI.esc(s.key) + '</span><span class="text-slate-400">' + (s.ada ? s.masked : 'Belum diisi') + '</span></label>' +
              '<input type="password" name="sec_' + s.key + '" placeholder="Kosongkan jika tidak diubah" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm font-mono"></div>';
          }).join('') +
          '<div class="sm:col-span-2 flex justify-end"><button type="submit" class="btn-pill btn-primary text-xs">Simpan Konfigurasi Database</button></div>' +
        '</form>';
      document.getElementById('form-db-sec').onsubmit = async function (e) {
        e.preventDefault();
        var fd = new FormData(e.target);
        var secrets = {};
        keys.forEach(function (s) { var v = fd.get('sec_' + s.key); if (v) secrets[s.key] = v; });
        if (d.dbMode === 'supabase' && fd.get('dbMode') === 'sheets' &&
          !confirm('Ganti engine dari Supabase ke Google Sheets?\n\nData yang dibuat selama engine Supabase (guru, jadwal, galeri, dll.) BELUM ada di Google Sheets dan akan tampak hilang.\nKlik Batal, lalu jalankan "Tarik Supabase → Sheets" dulu. Klik OK hanya bila sudah menarik data.')) return;
        var res = await API.call('system.secretsSave', { secrets: secrets, dbMode: fd.get('dbMode') });
        if (res.success) d.dbMode = fd.get('dbMode');
        UI.toast(res.message, res.success ? 'success' : 'error');
      };
    });

    async function runMig(action) {
      var idOrUrl = document.getElementById('inp-mig-ss').value.trim();
      if (!idOrUrl) { UI.toast('Masukkan ID/URL Spreadsheet lama.', 'warning'); return; }
      var res = await API.call(action, { sourceIdOrUrl: idOrUrl });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success && res.data) {
        document.getElementById('mig-result').innerHTML = UI.responsiveTable(res.data.laporan || [], [
          { key: 'sheet', label: 'Sheet', bold: true }, { key: 'sourceRows', label: 'Sumber', mono: true },
          { key: 'inserted', label: 'Tambah', mono: true }, { key: 'updated', label: 'Update', mono: true }, { key: 'skipped', label: 'Lewat', mono: true }
        ]);
      }
    }
    document.getElementById('btn-mig-scan').onclick = function () { runMig('migrasi.scan'); };
    document.getElementById('btn-mig-run').onclick = function () { runMig('migrasi.execute'); };

    // v1.9.1: tes koneksi langkah demi langkah + migrasi bertahap per tabel
    var supaHasil = document.getElementById('supa-hasil');
    function tampilTes(d) {
      supaHasil.innerHTML = '<div class="flex flex-col gap-2">' + d.cek.map(function (c) {
        return '<div class="flex gap-2 items-start p-2.5 rounded-xl ' + (c.ok ? 'bg-mint-surface' : 'bg-danger-bg') + ' text-xs">' +
          '<span class="font-bold ' + (c.ok ? 'text-emerald-700' : 'text-danger') + '">' + (c.ok ? '✓' : '✗') + '</span>' +
          '<div><b>' + UI.esc(c.langkah) + '</b> — <span class="font-mono">' + UI.esc(c.keterangan) + '</span>' + (!c.ok && c.saran ? '<br><span class="text-danger">' + UI.esc(c.saran) + '</span>' : '') + '</div></div>';
      }).join('') +
      (d.bandingan ? (function () {
        var isi = d.bandingan.filter(function (b) { return b.sheets || b.supabase; });
        var beda = isi.filter(function (b) { return b.cocok === 'Tidak' || b.cocok === 'Belum Ada'; }).length;
        return '<details class="text-xs mt-1" open><summary class="cursor-pointer font-semibold">Jumlah data Sheets vs Supabase — ' + isi.length + ' tabel berisi' + (beda ? ', <span class="text-danger">' + beda + ' berbeda</span>' : (isi[0] && isi[0].supabase !== '' ? ', <span class="text-emerald-700">semua cocok</span>' : '')) + '</summary>' +
          UI.responsiveTable(isi, [
            { key: 'tabel', label: 'Tabel', bold: true }, { key: 'sheets', label: 'Google Sheets (ID unik)', mono: true },
            { key: 'supabase', label: 'Supabase', mono: true, render: function (r) { return r.supabase === '' ? '<span class="text-slate-400">—</span>' : UI.esc(r.supabase); } },
            { key: 'cocok', label: 'Status', render: function (r) { return r.cocok === 'Ya' ? '<span class="text-emerald-700 font-semibold">✓ Cocok</span>' : r.cocok === 'Tidak' ? '<span class="text-danger font-semibold">✗ Berbeda</span>' : r.cocok === 'Log' ? '<span class="text-slate-400">log berjalan</span>' : r.cocok === 'Belum Ada' ? '<span class="text-danger font-semibold">✗ Tabel belum dibuat</span>' : '<span class="text-slate-400">—</span>'; } }
          ], { limit: 100 }) + '</details>';
      })() : '') + '</div>';
    }
    async function tesKoneksi() {
      var res = await API.call('supabase.test', {});
      if (!res.success) { supaHasil.innerHTML = '<p class="text-xs text-danger">' + UI.esc(res.message) + '</p>'; return null; }
      tampilTes(res.data);
      UI.toast(res.message, res.data.siap ? 'success' : 'warning');
      return res.data;
    }
    document.getElementById('btn-supa-test').onclick = function () { UI.withBusy(this, tesKoneksi); };
    document.getElementById('btn-supa-migrate').onclick = function () {
      var btn = this;
      UI.withBusy(btn, async function () {
        var d = await tesKoneksi();
        if (!d) return;
        if (!d.siapMigrasi) {
          UI.toast(d.tabelBelumAda && d.tabelBelumAda.length
            ? 'Tabel ' + d.tabelBelumAda.join(', ') + ' belum ada di Supabase. Jalankan ulang SETUP_SUPABASE.sql terbaru dulu.'
            : 'Perbaiki dulu langkah bertanda ✗ sebelum migrasi.', 'error');
          return;
        }
        var mode = (document.querySelector('input[name="supa-mode"]:checked') || {}).value || 'aman', konfirmasi = '';
        if (mode === 'aman') {
          if (!confirm('Migrasi AMAN ' + d.tabel.length + ' tabel: hanya menambahkan data Sheets yang belum ada di Supabase.\nData yang sudah ada di Supabase tidak diubah atau dihapus. Lanjut?')) return;
        } else {
          if (d.dbMode === 'supabase') { UI.toast('Engine sedang Supabase — mode Timpa/Samakan persis dikunci agar data terbaru tidak hilang. Gunakan Tarik Supabase → Sheets atau mode Aman.', 'error'); return; }
          var pv = await API.call('supabase.pratinjau', {}, { force: true });
          if (!pv.success) { UI.toast(pv.message, 'error'); return; }
          tampilPratinjau(pv.data);
          var risiko = pv.data.rows.filter(function (x) { return x.hanyaSupabase && !x.log; });
          konfirmasi = prompt((mode === 'cermin' ? 'SAMAKAN PERSIS' : 'TIMPA') + ': data Google Sheets akan menimpa' + (mode === 'cermin' ? ' dan MENGHAPUS' : '') + ' data di Supabase.' +
            (risiko.length ? '\n\n⚠ ' + pv.data.hanyaSupabase + ' baris hanya ada di Supabase (' + risiko.slice(0, 5).map(function (x) { return x.tabel + ' ' + x.hanyaSupabase; }).join(', ') + ')' + (mode === 'cermin' ? ' AKAN DIHAPUS.' : '.') + ' Sebaiknya klik "Tarik Supabase → Sheets" dulu.' : '') +
            '\n\nCadangan Supabase disimpan otomatis ke folder Exports Drive.\nKetik TIMPA untuk melanjutkan:');
          if (String(konfirmasi || '').trim().toUpperCase() !== 'TIMPA') { UI.toast('Dibatalkan — data tidak diubah.', 'info'); return; }
        }
        var tabel = d.tabel, per = 6, total = 0, gagal = [], catatan = [];
        for (var i = 0; i < tabel.length; i += per) {
          var bagian = tabel.slice(i, i + per);
          UI.toast('Migrasi ' + Math.min(i + per, tabel.length) + ' / ' + tabel.length + ' tabel...', 'info');
          var r = await API.call('supabase.migrate', { tables: bagian, mode: mode, konfirmasi: konfirmasi });
          if (!r.success) { gagal.push(bagian.join(', ') + ': ' + r.message); break; }
          total += (r.data || []).reduce(function (a, x) { return a + x.migrated; }, 0);
          if (/Catatan: /.test(r.message || '')) catatan.push(r.message.split('Catatan: ')[1]);
        }
        if (gagal.length) { supaHasil.insertAdjacentHTML('afterbegin', '<p class="text-xs text-danger mb-2">Migrasi berhenti — ' + UI.esc(gagal[0]) + '</p>'); UI.toast('Migrasi gagal. Lihat keterangan.', 'error'); return; }
        UI.toast('Migrasi selesai: ' + total + ' baris dari ' + tabel.length + ' tabel.', 'success');
        await tesKoneksi();
        if (catatan.length) supaHasil.insertAdjacentHTML('afterbegin', '<div class="text-xs p-3 rounded-xl bg-amber-50 text-amber-800 mb-2"><b>Catatan migrasi (sudah ditangani otomatis):</b><br>' + catatan.map(UI.esc).join('<br>') + '</div>');
        supaHasil.insertAdjacentHTML('afterbegin', '<p class="text-sm font-semibold text-emerald-700 mb-2">✓ Migrasi selesai (' + total + ' baris ' + (mode === 'aman' ? 'baru' : 'dikirim') + '). Cocokkan jumlah data di bawah, lalu ganti Engine Database ke Supabase PostgreSQL dan Simpan.</p>');
      });
    };
    function tampilPratinjau(d) {
      var isi = d.rows.filter(function (x) { return x.sheets || x.supabase || x.galat; });
      var html = '<div class="flex flex-col gap-2 text-xs"><p class="font-semibold ' + (d.hanyaSupabase ? 'text-danger' : 'text-emerald-700') + '">' +
        (d.hanyaSupabase ? '⚠ ' + d.hanyaSupabase + ' baris hanya ada di Supabase — data ini belum ada di Google Sheets. Klik "Tarik Supabase → Sheets" agar tersimpan di keduanya.' : '✓ Tidak ada data yang hanya ada di Supabase.') + '</p>' +
        UI.responsiveTable(isi, [
          { key: 'tabel', label: 'Tabel', bold: true }, { key: 'sheets', label: 'Sheets', mono: true }, { key: 'supabase', label: 'Supabase', mono: true },
          { key: 'hanyaSheets', label: 'Hanya di Sheets', mono: true, render: function (r) { return r.hanyaSheets ? '<span class="text-amber-700 font-semibold">' + r.hanyaSheets + '</span>' : '0'; } },
          { key: 'hanyaSupabase', label: 'Hanya di Supabase', mono: true, render: function (r) { return r.galat ? '<span class="text-danger">' + UI.esc(r.galat) + '</span>' : r.hanyaSupabase ? '<span class="' + (r.log ? 'text-slate-400' : 'text-danger font-bold') + '">' + r.hanyaSupabase + (r.log ? ' (log)' : '') + '</span>' + (r.contohHanyaSupabase && r.contohHanyaSupabase.length && !r.log ? '<br><span class="text-[10px] text-slate-500">' + UI.esc(r.contohHanyaSupabase.join(', ')) + '</span>' : '') : '0'; } }
        ], { limit: 100 }) + '</div>';
      supaHasil.innerHTML = html;
    }
    document.getElementById('btn-supa-pratinjau').onclick = function () {
      UI.withBusy(this, async function () {
        var pv = await API.call('supabase.pratinjau', {}, { force: true });
        if (!pv.success) { UI.toast(pv.message, 'error'); return; }
        tampilPratinjau(pv.data); UI.toast(pv.message, pv.data.hanyaSupabase ? 'warning' : 'success');
      });
    };
    document.getElementById('btn-supa-tarik').onclick = function () {
      var btn = this;
      UI.withBusy(btn, async function () {
        var timpa = confirm('Tarik data Supabase → Google Sheets (pemulihan).\n\nOK = tambahkan baris yang belum ada DAN perbarui baris Sheets dengan data Supabase (Supabase jadi acuan — disarankan bila aplikasi sempat berjalan dengan engine Supabase).\nBatal = pilih mode lain.');
        var mode = 'perbarui';
        if (!timpa) {
          if (!confirm('Hanya TAMBAHKAN baris yang belum ada di Sheets (baris yang sudah ada tidak diubah)?')) return;
          mode = 'tambah';
        }
        var t = await API.call('supabase.test', {}, { force: true });
        if (!t.success || !t.data.siapMigrasi) { UI.toast(t.success ? 'Perbaiki dulu koneksi Supabase (lihat Tes Koneksi).' : t.message, 'error'); return; }
        var tabel = t.data.tabel;
        var per = 6, tambah = 0, ubah = 0;
        for (var i = 0; i < tabel.length; i += per) {
          UI.toast('Tarik ' + Math.min(i + per, tabel.length) + ' / ' + tabel.length + ' tabel...', 'info');
          var r = await API.call('supabase.tarik', { tables: tabel.slice(i, i + per), mode: mode });
          if (!r.success) { supaHasil.insertAdjacentHTML('afterbegin', '<p class="text-xs text-danger mb-2">Tarik berhenti — ' + UI.esc(r.message) + '</p>'); UI.toast('Tarik data gagal.', 'error'); return; }
          (r.data || []).forEach(function (x) { tambah += x.ditambah; ubah += x.diperbarui; });
        }
        await tesKoneksi();
        supaHasil.insertAdjacentHTML('afterbegin', '<p class="text-sm font-semibold text-emerald-700 mb-2">✓ Tarik selesai: ' + tambah + ' baris ditambahkan ke Google Sheets' + (mode === 'perbarui' ? ', ' + ubah + ' baris diperbarui' : '') + '. Data kini ada di Sheets dan Supabase.</p>');
        UI.toast('Tarik Supabase → Sheets selesai.', 'success');
      });
    };
    document.getElementById('btn-backup-json').onclick = async function () {
      var res = await API.call('system.backupJson', {});
      if (res.success && res.data) {
        var blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a'); a.href = url; a.download = 'backup-sim-sirfal-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        UI.toast('Backup JSON berhasil diunduh.', 'success');
      }
    };

    API.swr('system.auditList', {}, function (rows) {
      var el = document.getElementById('audit-tbl');
      if (el) el.innerHTML = UI.responsiveTable(rows || [], [
        { key: 'Waktu', label: 'Waktu', mono: true }, { key: 'ActorEmail', label: 'Aktor', bold: true },
        { key: 'Aksi', label: 'Aksi', mono: true }, { key: 'Target', label: 'Target' },
        { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
      ]);
    });
  }

  global.AdminViews = {
    renderPpdbTable: renderPpdbTable,
    renderInformasi: renderInformasi,
    renderPpdbUtama: renderPpdbUtama,
    renderSistem: renderSistem
  };
})(window);
