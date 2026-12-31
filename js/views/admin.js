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

  /* v1.13.15: tanggal berakhir, edit, dan hapus. "Hapus" = Dipublikasikan 'Tidak' (baris tetap ada di database). */
  function renderPengumuman(body) {
    var bisaTulis = Auth.hasRole(['KEPALA_MADRASAH', 'PEMBINA_OSIS', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN']);
    var KATEGORI = ['Akademik', 'PPDB', 'Keuangan', 'Kesiswaan'];
    var KOLOM = ['PengumumanID', 'Judul', 'Kategori', 'TargetPeran', 'Isi', 'TanggalTerbit', 'BerlakuSampai', 'Prioritas', 'Dipublikasikan'];
    var kelasInput = 'rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm';
    var daftar = [], sedangEdit = null;

    body.innerHTML =
      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
        (bisaTulis ? '<div class="lg:col-span-5 sirfal-card p-5"><h3 id="png-form-judul" class="font-title font-bold text-base mb-3">Buat Pengumuman Sekolah</h3>' +
          '<form id="form-cms-png" class="flex flex-col gap-3">' +
            '<input required name="Judul" placeholder="Judul Pengumuman *" class="' + kelasInput + '">' +
            '<select name="Kategori" class="' + kelasInput + '">' + KATEGORI.map(function (k) { return '<option>' + k + '</option>'; }).join('') + '</select>' +
            '<label class="flex flex-col gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Ditujukan untuk' +
              '<input name="TargetPeran" value="Semua" placeholder="Semua" class="' + kelasInput + ' font-normal">' +
              '<span class="font-normal text-slate-500">Contoh: Semua — Siswa,Ortu — Guru (semua guru & staf) — Wali Kelas</span></label>' +
            '<textarea required name="Isi" rows="4" placeholder="Isi pengumuman..." class="' + kelasInput + '"></textarea>' +
            '<label class="flex flex-col gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Tampil sampai tanggal' +
              '<input type="date" name="BerlakuSampai" class="' + kelasInput + ' font-normal">' +
              '<span class="font-normal text-slate-500">Kosongkan bila tidak ada batas waktu.</span></label>' +
            '<div class="flex flex-wrap gap-2"><button type="submit" id="png-simpan" class="btn-pill btn-emerald text-xs flex-1">Terbitkan Pengumuman</button>' +
              '<button type="button" id="png-batal" class="btn-pill btn-outline text-xs hidden">Batal Edit</button></div>' +
          '</form></div>' : '') +
        '<div class="' + (bisaTulis ? 'lg:col-span-7' : 'lg:col-span-12') + ' sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Daftar Pengumuman</h3><div id="png-list-tbl">Memuat...</div></div>' +
      '</div>';

    var form = document.getElementById('form-cms-png');

    function gambar() {
      var el = document.getElementById('png-list-tbl');
      if (!el) return;
      var list = bisaTulis ? daftar : daftar.filter(PengumumanPortal.berlaku);
      el.innerHTML = list.length ? list.map(function (x) {
        var habis = !PengumumanPortal.berlaku(x);
        var info = [PengumumanPortal.tanggal(x.TanggalTerbit), x.Kategori, x.TargetPeran, x.BerlakuSampai ? 'Sampai ' + PengumumanPortal.tanggal(x.BerlakuSampai) : ''].filter(Boolean).join(' • ');
        return '<div class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 mb-2">' +
          '<p class="text-[11px] text-slate-500">' + UI.esc(info) + (habis ? ' <span class="ml-1 px-2 py-0.5 rounded-full bg-warning-bg text-amber-900 font-semibold">Sudah berakhir</span>' : '') + '</p>' +
          '<p class="font-bold text-sm break-words">' + UI.esc(x.Judul) + '</p>' +
          '<p class="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line break-words">' + UI.esc(x.Isi || '') + '</p>' +
          (bisaTulis ? '<div class="flex gap-2 mt-3">' +
            '<button type="button" data-png-edit="' + UI.esc(x.PengumumanID) + '" class="btn-pill btn-outline text-xs">Edit</button>' +
            '<button type="button" data-png-hapus="' + UI.esc(x.PengumumanID) + '" class="btn-pill bg-danger-bg text-danger text-xs">Hapus</button></div>' : '') +
        '</div>';
      }).join('') : '<p class="text-sm text-slate-500">Belum ada pengumuman.</p>';
      el.querySelectorAll('[data-png-edit]').forEach(function (b) { b.onclick = function () { mulaiEdit(cari(b.getAttribute('data-png-edit'))); }; });
      el.querySelectorAll('[data-png-hapus]').forEach(function (b) { b.onclick = function () { hapus(cari(b.getAttribute('data-png-hapus')), b); }; });
    }
    function cari(id) { return daftar.filter(function (x) { return String(x.PengumumanID) === id; })[0]; }

    function muat() {
      return API.call('public.announcements', {}, { force: true }).then(function (res) {
        if (res && res.success) { daftar = res.data || []; gambar(); return; }
        throw new Error((res && res.message) || 'Gagal memuat pengumuman.');
      }).catch(function (err) {
        var el = document.getElementById('png-list-tbl');
        if (el && !daftar.length) el.innerHTML = '<p class="text-sm text-danger">' + UI.esc(err.message || 'Gagal memuat pengumuman.') + '</p>';
      });
    }

    /** Baris lengkap untuk disimpan: kolom lain (tanggal terbit, prioritas) tidak ikut berubah */
    function baris(x, ubah) {
      var r = {};
      KOLOM.forEach(function (k) { if (x[k] !== undefined && x[k] !== null) r[k] = x[k]; });
      return Object.assign(r, ubah);
    }
    async function simpan(row) {
      try {
        var res = await API.call('cms.savePengumuman', { row: row });
        return res || { success: false, message: 'Server tidak menjawab.' };
      } catch (e) { return { success: false, message: 'Gagal terhubung ke server. Periksa koneksi internet.' }; }
    }

    function modeForm(x) {
      sedangEdit = x || null;
      form.reset();
      var sel = form.elements.Kategori;
      sel.querySelectorAll('[data-lama]').forEach(function (o) { o.remove(); });
      if (x) {
        if (x.Kategori && KATEGORI.indexOf(x.Kategori) === -1) {
          var o = document.createElement('option'); o.textContent = x.Kategori; o.setAttribute('data-lama', '1'); sel.appendChild(o);
        }
        form.elements.Judul.value = x.Judul || '';
        if (x.Kategori) sel.value = x.Kategori;
        form.elements.TargetPeran.value = x.TargetPeran || 'Semua';
        form.elements.Isi.value = x.Isi || '';
        form.elements.BerlakuSampai.value = String(x.BerlakuSampai || '').slice(0, 10);
      }
      document.getElementById('png-form-judul').textContent = x ? 'Edit Pengumuman' : 'Buat Pengumuman Sekolah';
      document.getElementById('png-simpan').textContent = x ? 'Simpan Perubahan' : 'Terbitkan Pengumuman';
      document.getElementById('png-batal').classList.toggle('hidden', !x);
    }
    function mulaiEdit(x) {
      if (!x) return;
      modeForm(x);
      form.scrollIntoView({ block: 'center' });
      form.elements.Judul.focus({ preventScroll: true });
    }
    async function hapus(x, btn) {
      if (!x || !confirm('Hapus pengumuman "' + String(x.Judul || '').trim() + '"?\n\nPengumuman tidak akan tampil lagi di portal dan halaman depan.')) return;
      btn.disabled = true;
      var res = await simpan(baris(x, { Dipublikasikan: 'Tidak' }));
      UI.toast(res.success ? 'Pengumuman dihapus.' : res.message, res.success ? 'success' : 'error');
      if (!res.success) { btn.disabled = false; return; }
      if (sedangEdit && sedangEdit.PengumumanID === x.PengumumanID && document.body.contains(form)) modeForm(null);
      daftar = daftar.filter(function (y) { return y.PengumumanID !== x.PengumumanID; });
      gambar();
    }

    muat();

    if (!form) return;
    document.getElementById('png-batal').onclick = function () { modeForm(null); };
    form.onsubmit = async function (e) {
      e.preventDefault();
      var btn = document.getElementById('png-simpan');
      var isi = {}; new FormData(form).forEach(function (v, k) { isi[k] = v; });
      btn.disabled = true;
      var res = await simpan(sedangEdit ? baris(sedangEdit, isi) : isi);
      btn.disabled = false;
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (!res.success || !document.body.contains(form)) return;
      modeForm(null);
      muat();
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

    var pilihYa = function (name, label, ya, tidak) {
      return '<div><label class="text-xs font-semibold block mb-1">' + label + '</label><select name="' + name + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<option value="Ya"' + (s[name] !== 'Tidak' ? ' selected' : '') + '>' + ya + '</option><option value="Tidak"' + (s[name] === 'Tidak' ? ' selected' : '') + '>' + tidak + '</option></select></div>';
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


          /* v1.13.7 */
          '<p class="sm:col-span-2 font-bold text-xs uppercase text-light-primary pt-3 border-t border-slate-200 dark:border-white/10">6. Tampilan 3D & Statistik Kunjungan</p>' +
          pilihYa('tampilan_3d', 'Tampilan 3D Landing Page', 'Aktif (3 dimensi)', 'Nonaktif (datar, untuk HP lama)') +
          pilihYa('kunjungan_tampil', 'Statistik Kunjungan di Landing', 'Tampilkan', 'Sembunyikan (tetap dihitung)') +
          inp('kunjungan_awal', 'Angka awal total kunjungan (mis. dari penghitung lama; 0 = mulai dari nol)', '0') +
          '<div class="flex items-end gap-2"><button type="button" id="btn-kunj-lihat" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">monitoring</span>Lihat Statistik</button>' +
            '<button type="button" id="btn-kunj-reset" class="btn-pill text-xs bg-danger-bg text-danger"><span class="material-symbols-outlined text-base">restart_alt</span>Nol-kan</button></div>' +
          '<div id="kunj-ringkas" class="sm:col-span-2 text-xs text-slate-500"></div>' +

          '<p class="sm:col-span-2 font-bold text-xs uppercase text-light-primary pt-3 border-t border-slate-200 dark:border-white/10">7. Instagram & TikTok Madrasah</p>' +
          inp('instagram_url', 'Akun Instagram (contoh: @masirojulathfal atau tautan profil)', '') +
          inp('tiktok_url', 'Akun TikTok (contoh: @masirojulathfal atau tautan profil)', '') +
          '<div><label class="text-xs font-semibold block mb-1">Postingan / Reel Instagram yang ditampilkan (maks. 3, satu tautan per baris)</label><textarea name="instagram_post" rows="3" placeholder="https://www.instagram.com/p/XXXXXXXXX/" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm font-mono">' + UI.esc(s.instagram_post || '') + '</textarea></div>' +
          '<div><label class="text-xs font-semibold block mb-1">Video TikTok yang ditampilkan (maks. 3, satu tautan per baris)</label><textarea name="tiktok_video" rows="3" placeholder="https://www.tiktok.com/@akun/video/1234567890123456789" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm font-mono">' + UI.esc(s.tiktok_video || '') + '</textarea></div>' +
          '<p class="sm:col-span-2 text-[11px] text-slate-500 -mt-1">Salin tautan dari tombol <b>Bagikan → Salin tautan</b>. Untuk TikTok pakai tautan lengkap yang memuat <code>/video/</code> (bukan tautan pendek vt.tiktok.com). Akun harus publik agar bisa tampil.</p>' +

          '<p class="sm:col-span-2 font-bold text-xs uppercase text-light-primary pt-3 border-t border-slate-200 dark:border-white/10">8. Juara 1 Setiap Kelas</p>' +
          pilihYa('juara_tampil', 'Bagian Juara Kelas di Landing', 'Tampilkan', 'Sembunyikan') +
          inp('juara_judul', 'Judul Bagian', 'Juara 1 Setiap Kelas') +
          '<div><label class="text-xs font-semibold block mb-1" for="juara-per">Isi juara untuk semester</label><select id="juara-per" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></select></div>' +
          '<div><label class="text-xs font-semibold block mb-1" for="juara-tayang">Semester yang tampil di halaman depan</label><select id="juara-tayang" name="juara_periode" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></select></div>' +
          '<input type="hidden" name="juara_kelas" id="inp-juara">' +
          '<div id="juara-daftar" class="sm:col-span-2 flex flex-col gap-2"></div>' +
          '<p class="sm:col-span-2 text-[11px] text-slate-500">Nama dan foto diambil langsung dari <b>Data Siswa & Kartu Pelajar</b>. Bila datanya diubah di sana, halaman depan ikut berubah. Halaman ini bisa dilihat siapa saja, jadi pastikan orang tua/wali mengizinkan. Hilangkan centang <b>Foto</b> bila hanya nama yang boleh tampil.</p>' +
          '<div class="sm:col-span-2 flex justify-end pt-3"><button type="submit" class="btn-pill btn-primary text-xs">Simpan Seluruh Pengaturan Landing</button></div>' +
        '</form>' +
      '</div>';

    /* v1.13.19 Juara 1 per kelas & semester (disimpan bersama tombol Simpan) */
    var bd = App.bootData || {}, inpJuara = document.getElementById('inp-juara');
    var selPer = document.getElementById('juara-per'), selTayang = document.getElementById('juara-tayang');
    var siswaPeta = {}, juara = [];
    var siswaUrut = (bd.siswa || []).slice().sort(function (a, b) { return String(a.NamaLengkap).localeCompare(String(b.NamaLengkap), 'id'); });
    siswaUrut.forEach(function (x) { siswaPeta[x.SiswaID] = x; });
    function bacaJuara(teks) { try { var a = JSON.parse(teks || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    juara = bacaJuara(s.juara_kelas);
    var periodeAktif = (s.tahun_akademik_aktif || '') + ' ' + (s.semester_aktif || 'Ganjil');
    function daftarPeriode() {
      var set = {}, ok = /^\d{4}\/\d{4} (Ganjil|Genap)$/;
      (bd.tahunAkademik || []).map(function (t) { return t.NamaTahun; }).concat(s.tahun_akademik_aktif || []).forEach(function (t) {
        t = (String(t || '').match(/\d{4}\/\d{4}/) || [])[0];
        if (t) { set[t + ' Ganjil'] = 1; set[t + ' Genap'] = 1; }
      });
      juara.forEach(function (x) { set[x.Periode] = 1; });
      return Object.keys(set).filter(function (x) { return ok.test(x); }).sort().reverse();
    }
    function isiPilihanPeriode() {
      var list = daftarPeriode(), kini = selPer.value || (list.indexOf(periodeAktif) > -1 ? periodeAktif : list[0]) || '';
      var tayang = selTayang.options.length ? selTayang.value : (s.juara_periode || '');
      var jml = function (p) { return juara.filter(function (x) { return x.Periode === p; }).length; };
      selPer.innerHTML = list.map(function (p) { return '<option value="' + UI.esc(p) + '">' + UI.esc(p) + (jml(p) ? ' (' + jml(p) + ' kelas terisi)' : '') + '</option>'; }).join('');
      selPer.value = kini;
      selTayang.innerHTML = '<option value="">Otomatis: semester terbaru yang sudah diisi</option>' + list.filter(function (p) { return jml(p) || p === tayang; }).map(function (p) { return '<option value="' + UI.esc(p) + '">' + UI.esc(p) + '</option>'; }).join('');
      selTayang.value = tayang;
    }
    function cariJuara(kelasId) { return juara.filter(function (x) { return x.Periode === selPer.value && x.KelasID === kelasId; })[0]; }
    function gambarJuara() {
      inpJuara.value = JSON.stringify(juara);
      isiPilihanPeriode();
      var kelas = (bd.kelas || []).map(function (k) { return { KelasID: k.KelasID, NamaKelas: k.NamaKelas, Tingkat: k.Tingkat }; });
      // kelas yang sudah dihapus/diganti tetapi punya juara di semester ini tetap ditampilkan
      juara.forEach(function (x) { if (x.Periode === selPer.value && !kelas.some(function (k) { return k.KelasID === x.KelasID; })) kelas.push({ KelasID: x.KelasID, NamaKelas: x.NamaKelas }); });
      if (UI.bandingKelas) kelas.sort(UI.bandingKelas);
      var el = document.getElementById('juara-daftar');
      if (!selPer.value || !kelas.length) {
        el.innerHTML = '<p class="text-sm text-slate-500 p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2">' + (kelas.length ? 'Tahun akademik belum ada. Isi dulu di Master Data → Tahun Akademik.' : 'Data kelas belum ada. Isi dulu di Master Data → Kelas.') + '</p>';
        return;
      }
      var opsi = function (x, pilih) { return '<option value="' + UI.esc(x.SiswaID) + '"' + (x.SiswaID === pilih ? ' selected' : '') + '>' + UI.esc(x.NamaLengkap) + (x.NamaKelas ? ' (' + UI.esc(x.NamaKelas) + ')' : '') + '</option>'; };
      el.innerHTML = kelas.map(function (k) {
        var j = cariJuara(k.KelasID) || {}, sis = siswaPeta[j.SiswaID];
        var sekelas = siswaUrut.filter(function (x) { return x.KelasID === k.KelasID && x.Status !== 'Nonaktif'; });
        var luar = sis && sekelas.indexOf(sis) === -1 ? '<optgroup label="Terpilih (kelas sekarang berbeda)">' + opsi(sis, j.SiswaID) + '</optgroup>' : '';
        var ket = !j.SiswaID ? '' : !sis ? '<span class="text-danger">Siswa sudah tidak ada di Data Siswa</span>' : sis.FotoDriveID ? '<span class="text-emerald-700 dark:text-emerald-300">Foto tersedia</span>' : '<span class="text-amber-700 dark:text-amber-300">Belum ada foto, tampil inisial nama</span>';
        return '<div class="p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 grid grid-cols-1 sm:grid-cols-[7rem_minmax(0,1fr)_auto] gap-x-3 gap-y-2 sm:items-center">' +
          '<p class="font-bold text-sm">' + UI.esc(k.NamaKelas) + '</p>' +
          '<div class="min-w-0"><select data-jk="' + UI.esc(k.KelasID) + '" data-nama="' + UI.esc(k.NamaKelas) + '" aria-label="Juara 1 kelas ' + UI.esc(k.NamaKelas) + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="">— Belum dipilih —</option>' + luar +
            '<optgroup label="Siswa kelas ini">' + sekelas.map(function (x) { return opsi(x, luar ? '' : j.SiswaID); }).join('') + '</optgroup>' +
            '<option value="*">Cari dari kelas lain...</option></select>' +
            (ket ? '<p class="text-[11px] mt-1 font-semibold">' + ket + '</p>' : '') + '</div>' +
          '<label class="flex items-center gap-2 text-xs font-semibold min-h-[40px]' + (j.SiswaID ? '' : ' opacity-40') + '"><input type="checkbox" data-jf="' + UI.esc(k.KelasID) + '" class="rounded text-emerald-700"' + (j.Foto === 'Tidak' ? '' : ' checked') + (j.SiswaID ? '' : ' disabled') + '>Foto</label>' +
        '</div>';
      }).join('');
      el.querySelectorAll('[data-jk]').forEach(function (b) {
        b.onchange = function () {
          var id = b.getAttribute('data-jk');
          if (b.value === '*') { b.innerHTML = '<option value="">— Pilih dari semua siswa —</option>' + siswaUrut.map(function (x) { return opsi(x, ''); }).join(''); b.focus(); return; }
          var lama = cariJuara(id);
          juara = juara.filter(function (x) { return x !== lama; });
          if (b.value) juara.push({ Periode: selPer.value, KelasID: id, NamaKelas: b.getAttribute('data-nama'), SiswaID: b.value, Foto: (lama && lama.Foto) || 'Ya' });
          gambarJuara();
        };
      });
      el.querySelectorAll('[data-jf]').forEach(function (b) {
        b.onchange = function () { var x = cariJuara(b.getAttribute('data-jf')); if (x) { x.Foto = b.checked ? 'Ya' : 'Tidak'; inpJuara.value = JSON.stringify(juara); } };
      });
    }
    selPer.onchange = gambarJuara;
    gambarJuara();

    /* v1.13.7 Statistik kunjungan untuk Superadmin */
    function tulisRingkas(k) {
      var el = document.getElementById('kunj-ringkas');
      if (el && k) el.innerHTML = 'Hari ini <b>' + Number(k.hariIni || 0).toLocaleString('id-ID') + '</b> • Kemarin <b>' + Number(k.kemarin || 0).toLocaleString('id-ID') + '</b> • 7 hari <b>' + Number(k.mingguIni || 0).toLocaleString('id-ID') + '</b> • 30 hari <b>' + Number(k.bulanIni || 0).toLocaleString('id-ID') + '</b> • Total <b>' + Number(k.total || 0).toLocaleString('id-ID') + '</b> kunjungan (' + Number(k.totalPengunjung || 0).toLocaleString('id-ID') + ' pengunjung)';
    }
    document.getElementById('btn-kunj-lihat').onclick = async function () {
      var r = await API.call('public.kunjungan', { catat: false });
      if (r.success) tulisRingkas(r.data); else UI.toast(r.message, 'error');
    };
    document.getElementById('btn-kunj-reset').onclick = async function () {
      if (!confirm('Nol-kan seluruh penghitung kunjungan website? Angka yang sudah tercatat akan hilang.')) return;
      var r = await API.call('kunjungan.reset', {});
      UI.toast(r.message, r.success ? 'success' : 'error');
      if (r.success) tulisRingkas(r.data);
    };

    document.getElementById('form-landing-edit').onsubmit = async function (e) {
      e.preventDefault();
      inpJuara.value = JSON.stringify(juara);
      var settings = {}; new FormData(e.target).forEach(function (v, k) { settings[k] = v; });
      var res = await API.call('cms.saveLanding', { settings: settings });
      if (res.success && res.data && res.data.juara_kelas === undefined) UI.toast('Pengaturan lain tersimpan, tetapi Juara Kelas BELUM: tempel Config.gs, Core.gs, Publik.gs terbaru ke Apps Script lalu terapkan Versi baru.', 'error');
      else UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success && App.bootData) App.bootData.settings = res.data;
      if (res.success && res.data && res.data.juara_kelas !== undefined) { s = res.data; juara = bacaJuara(res.data.juara_kelas); gambarJuara(); }
      if (res.success) {
        // Tampilkan akun hasil rapikan server (mis. @akun → tautan resmi)
        ['instagram_url', 'tiktok_url', 'instagram_post', 'tiktok_video', 'kunjungan_awal'].forEach(function (k) {
          var el = e.target.querySelector('[name="' + k + '"]');
          if (el && res.data && res.data[k] !== undefined) el.value = res.data[k];
        });
      }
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

  /* ==========================================================================
   * v1.13.4 ANALITIK SUPABASE — ukuran database & kuota, baris/ukuran per tabel, aktivitas harian
   * ========================================================================== */
  var _sa = { hari: 14, metrik: 'ukuran' };
  var HIJAU = 'fill-[#16a34a] dark:fill-[#26b35b]', HIJAU_BG = 'bg-[#16a34a] dark:bg-[#26b35b]';
  function fmtByte(b) {
    if (b === null || b === undefined) return '–';
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' KB';
    return (b / 1048576).toLocaleString('id-ID', { maximumFractionDigits: b < 104857600 ? 1 : 0 }) + ' MB';
  }
  function fmtAngka(n) { return n === null || n === undefined ? '–' : Number(n).toLocaleString('id-ID'); }
  function tglPendek(iso) { var b = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']; var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? parseInt(m[3], 10) + ' ' + b[parseInt(m[2], 10) - 1] : iso; }
  function tipSa() {
    var t = document.getElementById('sa-tip');
    if (!t) { t = document.createElement('div'); t.id = 'sa-tip'; t.className = 'fixed z-[90] pointer-events-none px-3 py-2 rounded-xl bg-slate-900 text-white text-xs shadow-lg'; t.style.display = 'none'; document.body.appendChild(t); }
    return t;
  }
  function pasangTip(root) {
    var t = tipSa();
    root.querySelectorAll('[data-tip]').forEach(function (el) {
      var tampil = function (e) { t.innerHTML = el.getAttribute('data-tip'); t.style.display = 'block'; var x = (e.touches ? e.touches[0] : e).clientX, y = (e.touches ? e.touches[0] : e).clientY; t.style.left = Math.min(window.innerWidth - t.offsetWidth - 8, x + 12) + 'px'; t.style.top = Math.max(8, y - t.offsetHeight - 10) + 'px'; el.classList.add('sa-aktif'); };
      var sembunyi = function () { t.style.display = 'none'; el.classList.remove('sa-aktif'); };
      el.addEventListener('mousemove', tampil); el.addEventListener('mouseleave', sembunyi);
      el.addEventListener('touchstart', tampil, { passive: true }); el.addEventListener('touchend', function () { setTimeout(sembunyi, 1400); });
    });
  }
  function segmen(id, opsi, nilai) {
    return '<div class="inline-flex p-1 rounded-full bg-light-surface-low dark:bg-white/5" id="' + id + '">' + opsi.map(function (o) {
      return '<button type="button" data-v="' + o[0] + '" class="px-3 py-1 rounded-full text-xs font-semibold ' + (String(o[0]) === String(nilai) ? 'bg-white dark:bg-dark-surface text-light-primary dark:text-dark-primary shadow-sm' : 'text-slate-500') + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function grafikTabel(tabel, metrik) {
    var kunci = metrik === 'baris' ? 'baris' : 'ukuran';
    var data = tabel.filter(function (t) { return t[kunci] !== null && t[kunci] !== undefined; }).sort(function (a, b) { return b[kunci] - a[kunci]; }).slice(0, 10);
    if (!data.length) return '<p class="text-xs text-slate-500 py-6 text-center">Belum ada data ' + (kunci === 'ukuran' ? 'ukuran tabel (perlu fungsi SQL v1.13.4)' : 'tabel') + '.</p>';
    var maks = data[0][kunci] || 1;
    return '<div class="flex flex-col gap-1.5" role="list" aria-label="10 tabel terbesar menurut ' + (kunci === 'ukuran' ? 'ukuran' : 'jumlah baris') + '">' + data.map(function (t) {
      var w = Math.max(0.6, t[kunci] / maks * 100);
      var tip = '<b>' + UI.esc(t.tabel) + '</b><br>' + fmtAngka(t.baris) + ' baris • ' + fmtByte(t.ukuran);
      return '<div role="listitem" data-tip="' + UI.esc(tip) + '" class="grid items-center gap-2 text-xs rounded-lg px-1 py-0.5 hover:bg-light-surface-low dark:hover:bg-white/5 cursor-default" style="grid-template-columns:minmax(84px,128px) 1fr auto">' +
        '<span class="truncate font-medium text-slate-700 dark:text-slate-200">' + UI.esc(t.tabel) + '</span>' +
        '<span class="h-3.5 rounded-r bg-transparent"><span class="block h-full rounded-r ' + HIJAU_BG + '" style="width:' + w.toFixed(1) + '%"></span></span>' +
        '<span class="font-mono text-slate-600 dark:text-slate-300 text-right min-w-[64px]">' + (kunci === 'ukuran' ? fmtByte(t.ukuran) : fmtAngka(t.baris)) + '</span></div>';
    }).join('') + '</div>';
  }
  function grafikAktivitas(akt, lebarPx) {
    // lebar viewBox = lebar layar wadah → teks sumbu tetap ±10–11px di HP maupun desktop
    var W = Math.max(280, Math.min(900, Math.round(lebarPx || 640))), H = W < 480 ? 170 : 190, pl = 34, pr = 6, pt = 10, pb = 24;
    var maks = Math.max(1, Math.max.apply(null, akt.map(function (a) { return a.jumlah; })));
    var langkah = maks <= 4 ? 1 : Math.pow(10, Math.floor(Math.log10(maks / 2)));
    var atas = Math.ceil(maks / langkah / 2) * langkah * 2 || 2;
    var lebar = (W - pl - pr) / akt.length, bw = Math.max(3, lebar - 2);
    var y = function (v) { return pt + (H - pt - pb) * (1 - v / atas); };
    var grid = [0, atas / 2, atas].map(function (v) { return '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="stroke-slate-200 dark:stroke-white/10" stroke-width="1"/>' +
      '<text x="' + (pl - 6) + '" y="' + (y(v) + 3.5) + '" text-anchor="end" class="fill-slate-400" font-size="10">' + fmtAngka(v) + '</text>'; }).join('');
    var tiap = Math.max(1, Math.ceil(48 / ((W - pl - pr) / akt.length)));
    var batang = akt.map(function (a, i) {
      var x = pl + i * lebar + 1, h = Math.max(a.jumlah ? 2 : 0, (H - pt - pb) * a.jumlah / atas), yy = H - pb - h;
      var r = Math.min(4, bw / 2, h);
      var path = h ? 'M' + x + ',' + (H - pb) + 'V' + (yy + r) + 'Q' + x + ',' + yy + ' ' + (x + r) + ',' + yy + 'H' + (x + bw - r) + 'Q' + (x + bw) + ',' + yy + ' ' + (x + bw) + ',' + (yy + r) + 'V' + (H - pb) + 'Z' : '';
      var tip = '<b>' + tglPendek(a.tanggal) + '</b><br>' + fmtAngka(a.jumlah) + ' aktivitas';
      return '<g data-tip="' + UI.esc(tip) + '"><rect x="' + (pl + i * lebar) + '" y="' + pt + '" width="' + lebar + '" height="' + (H - pt - pb) + '" fill="transparent"/>' +
        (path ? '<path d="' + path + '" class="' + HIJAU + '"/>' : '') +
        ((i % tiap === 0 || i === akt.length - 1) && (i === akt.length - 1 || akt.length - 1 - i >= tiap) ? '<text x="' + (i === akt.length - 1 ? x + bw : x + bw / 2) + '" y="' + (H - 7) + '" text-anchor="' + (i === akt.length - 1 ? 'end' : 'middle') + '" class="fill-slate-400" font-size="10">' + tglPendek(a.tanggal) + '</text>' : '') + '</g>';
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="w-full h-auto" role="img" aria-label="Aktivitas per hari">' + grid +
      '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + (H - pb) + '" y2="' + (H - pb) + '" class="stroke-slate-300 dark:stroke-white/20" stroke-width="1"/>' + batang + '</svg>';
  }
  function kartuAngkaSa(label, nilai, ket, ikon, ekstra) {
    return '<div class="rounded-2xl border border-slate-200 dark:border-white/10 p-4 flex flex-col gap-1">' +
      '<span class="text-[11px] font-semibold text-slate-500 flex items-center gap-1"><span class="material-symbols-outlined text-base">' + ikon + '</span>' + label + '</span>' +
      '<span class="font-title font-bold text-2xl text-slate-900 dark:text-white">' + nilai + '</span>' + (ekstra || '') +
      '<span class="text-[11px] text-slate-500">' + ket + '</span></div>';
  }
  /* v1.25.0 Kapasitas Supabase: terpakai sekarang & perkiraan 1, 3, 5 tahun lagi */
  function kartuKapasitas(d) {
    if (d.ukuranDb === null || d.ukuranDb === undefined) return '';
    var k = d.kapasitas || { lajuHari: 0, hari: 0, sumber: '' }, batas = d.kuotaMb * 1048576, persen = d.ukuranDb / batas * 100, laju = Number(k.lajuHari) || 0;
    var id = function (n, x) { return n.toLocaleString('id-ID', { maximumFractionDigits: x === undefined ? 1 : x }); };
    var tahun = laju > 0 ? Math.max(0, batas - d.ukuranDb) / laju / 365 : null, pesan, warna = '';
    if (d.ukuranDb >= batas) { pesan = 'Kapasitas sudah penuh. Bersihkan data lama atau naikkan paket Supabase.'; warna = 'text-danger'; }
    else if (tahun === null) pesan = k.sumber === 'catatan' ? 'Ukuran database tidak bertambah dalam ' + k.hari + ' hari terakhir.' : 'Perkiraan muncul setelah ukuran database tercatat beberapa hari.';
    else if (tahun > 20) pesan = 'Dengan kecepatan sekarang, cukup untuk lebih dari 20 tahun.';
    else if (tahun >= 1) pesan = 'Dengan kecepatan sekarang, cukup untuk sekitar ' + id(tahun, tahun < 5 ? 1 : 0) + ' tahun.';
    else { pesan = 'Dengan kecepatan sekarang, penuh dalam sekitar ' + Math.max(1, Math.round(tahun * 12)) + ' bulan.'; warna = 'text-danger'; }
    var baris = [['Sekarang', d.ukuranDb]].concat(laju > 0 ? [1, 3, 5].map(function (t) { return [t + ' tahun lagi', d.ukuranDb + laju * 365 * t]; }) : []);
    return '<section id="sa-kapasitas" class="rounded-2xl border border-slate-200 dark:border-white/10 p-4 sm:p-5 mt-4 flex flex-col gap-3">' +
      '<div><h4 class="font-title font-bold text-base">Kapasitas Supabase</h4><p class="text-xs text-slate-500 dark:text-slate-400">Isi database dibanding batas paket gratis, ' + d.kuotaMb + ' MB.</p></div>' +
      '<p><span class="font-title font-bold text-2xl text-slate-900 dark:text-white tabular-nums">' + fmtByte(d.ukuranDb) + '</span> <span class="text-sm text-slate-500 dark:text-slate-400">terpakai, ' + id(persen) + '% dari ' + d.kuotaMb + ' MB</span></p>' +
      '<p class="font-semibold text-sm ' + (warna || 'text-slate-800 dark:text-slate-100') + '">' + pesan + '</p>' +
      '<div class="flex flex-col gap-3">' + baris.map(function (b) {
        var p = b[1] / batas * 100, lewat = p >= 100;
        return '<div><div class="flex items-baseline justify-between gap-3 text-sm"><span class="text-slate-700 dark:text-slate-200">' + b[0] + '</span><span class="font-semibold tabular-nums ' + (lewat ? 'text-danger' : 'text-slate-900 dark:text-white') + '">' + (lewat ? 'melewati batas • ' : '') + fmtByte(Math.round(b[1])) + '</span></div>' +
          '<div class="relative h-4 mt-1 pr-0.5"><div class="absolute inset-y-0.5 left-0 rounded-r-md ' + (lewat ? 'bg-red-600' : p >= 75 ? 'bg-amber-500' : HIJAU_BG) + '" style="width:' + Math.min(100, Math.max(0.6, p)).toFixed(1) + '%"></div><div class="absolute inset-y-0 right-0 border-r-2 border-dashed border-slate-500 dark:border-slate-300"></div></div></div>';
      }).join('') + '</div>' +
      '<p class="text-[11px] text-slate-500 dark:text-slate-400">Garis putus-putus adalah batas ' + d.kuotaMb + ' MB. ' + (laju > 0 ? (k.sumber === 'catatan'
        ? 'Perkiraan dari rata-rata ' + fmtByte(Math.round(laju)) + ' per hari selama ' + k.hari + ' hari terakhir.' + (k.hari < 30 ? ' Datanya masih sedikit, jadi bisa berubah banyak.' : '')
        : 'Perkiraan awal dari isi tabel selama ' + k.hari + ' hari (' + fmtByte(Math.round(laju)) + ' per hari), termasuk data yang diimpor sekaligus di awal. Akan lebih tepat setelah ukuran tercatat beberapa hari.') : '') + '</p></section>';
  }
  function renderAnalitikSupabase(el, force) {
    if (!el) return;
    var kepala = '<div class="flex flex-wrap items-center justify-between gap-3">' +
      '<div><h3 class="font-title font-bold text-base flex items-center gap-2"><span class="material-symbols-outlined">monitoring</span>Analitik Database Supabase</h3>' +
      '<p class="text-xs text-slate-500" id="sa-sub">Ukuran database, pemakaian kuota, isi tabel, dan aktivitas harian.</p></div>' +
      '<div class="flex flex-wrap items-center gap-2">' + segmen('sa-hari', [[7, '7 hari'], [14, '14 hari'], [30, '30 hari']], _sa.hari) + segmen('sa-metrik', [['ukuran', 'Ukuran'], ['baris', 'Baris']], _sa.metrik) +
        '<button type="button" id="sa-ulang" class="btn-pill btn-outline text-xs min-h-[34px] px-3"><span class="material-symbols-outlined text-base">refresh</span>Muat ulang</button></div></div>';
    el.innerHTML = kepala + '<div id="sa-isi"><div class="h-48 rounded-3xl bg-light-surface-low dark:bg-white/5 animate-pulse"></div></div>';
    var ikat = function (d) {
      el.querySelectorAll('#sa-hari [data-v]').forEach(function (b) { b.onclick = function () { _sa.hari = Number(b.getAttribute('data-v')); renderAnalitikSupabase(el, false); }; });
      el.querySelectorAll('#sa-metrik [data-v]').forEach(function (b) { b.onclick = function () { _sa.metrik = b.getAttribute('data-v'); if (d) gambar(d); else renderAnalitikSupabase(el, false); el.querySelectorAll('#sa-metrik [data-v]').forEach(function (x) { var on = x === b; x.className = 'px-3 py-1 rounded-full text-xs font-semibold ' + (on ? 'bg-white dark:bg-dark-surface text-light-primary dark:text-dark-primary shadow-sm' : 'text-slate-500'); }); }; });
      var u = document.getElementById('sa-ulang'); if (u) u.onclick = function () { renderAnalitikSupabase(el, true); };
    };
    var gambar = function (d) {
      var isi = document.getElementById('sa-isi'); if (!isi) return;
      var persen = d.ukuranDb !== null ? Math.min(100, d.ukuranDb / (d.kuotaMb * 1048576) * 100) : null;
      var meter = persen === null ? '' : '<div class="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden mt-1" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + persen.toFixed(1) + '" aria-label="Pemakaian kuota database"><div class="h-full rounded-full ' + (persen >= 90 ? 'bg-red-600' : persen >= 75 ? 'bg-amber-500' : HIJAU_BG) + '" style="width:' + Math.max(1.5, persen).toFixed(1) + '%"></div></div>';
      var totAkt = d.aktivitas.reduce(function (a, x) { return a + x.jumlah; }, 0);
      isi.innerHTML =
        (d.butuhSql ? '<div class="text-[11px] p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 mb-3"><b>Ukuran database & per tabel belum tersedia.</b> Jalankan <code>supabase/PERUBAHAN_v1.13.4.sql</code> di SQL Editor Supabase (aman diulang), lalu klik <b>Muat ulang</b>. Jumlah baris di bawah sudah akurat.</div>' : '') +
        (d.tabelBelumAda && d.tabelBelumAda.length ? '<div class="text-[11px] p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 mb-3">' + d.tabelBelumAda.length + ' tabel belum ada di Supabase: ' + UI.esc(d.tabelBelumAda.slice(0, 8).join(', ')) + (d.tabelBelumAda.length > 8 ? ' …' : '') + '. Jalankan SQL patch terbaru.</div>' : '') +
        '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' +
          kartuAngkaSa('Ukuran database', fmtByte(d.ukuranDb), persen === null ? 'Perlu fungsi SQL v1.13.4' : persen.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '% dari ' + d.kuotaMb + ' MB (paket Free)', 'database', meter) +
          kartuAngkaSa('Total baris data', fmtAngka(d.totalBaris), 'di ' + d.jumlahTabel + ' tabel aplikasi', 'table_rows') +
          kartuAngkaSa('Aktivitas ' + d.hari + ' hari', fmtAngka(totAkt), d.sumberAktivitas === 'supabase' ? 'catatan Audit Log di Supabase' : 'catatan Audit Log (engine ' + UI.esc(String(d.dbMode || '')) + ')', 'history') +
          kartuAngkaSa('Koneksi aktif', fmtAngka(d.koneksi), d.versi ? 'PostgreSQL ' + UI.esc(String(d.versi).split(' ')[0]) : 'engine aplikasi: ' + UI.esc(String(d.dbMode || '')), 'lan') +
        '</div>' +
        kartuKapasitas(d) +
        '<div class="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">' +
          '<div class="rounded-2xl border border-slate-200 dark:border-white/10 p-4"><h4 class="text-sm font-bold mb-1">10 tabel ' + (_sa.metrik === 'baris' ? 'dengan baris terbanyak' : 'terbesar') + '</h4><p class="text-[11px] text-slate-500 mb-3">' + (_sa.metrik === 'baris' ? 'Jumlah baris tepat per tabel.' : 'Ukuran tabel + indeks di Supabase.') + ' Sentuh/arahkan ke batang untuk detail.</p><div id="sa-tabel">' + grafikTabel(d.tabel, _sa.metrik) + '</div></div>' +
          '<div class="rounded-2xl border border-slate-200 dark:border-white/10 p-4"><h4 class="text-sm font-bold mb-1">Aktivitas per hari</h4><p class="text-[11px] text-slate-500 mb-3">Jumlah perubahan data (simpan, hapus, login, pembayaran, dll.) yang tercatat di Audit Log.</p><div id="sa-akt"></div></div>' +
        '</div>' +
        '<details class="mt-3 text-xs"><summary class="cursor-pointer font-semibold text-light-primary dark:text-dark-primary">Lihat tabel lengkap (' + d.tabel.length + ' tabel)</summary><div class="mt-2 max-h-[340px] overflow-auto">' +
          UI.responsiveTable(d.tabel.slice().sort(function (a, b) { return (b.ukuran || 0) - (a.ukuran || 0) || (b.baris || 0) - (a.baris || 0); }), [
            { key: 'tabel', label: 'Tabel', bold: true }, { key: 'baris', label: 'Baris', mono: true, render: function (r) { return fmtAngka(r.baris); } }, { key: 'ukuran', label: 'Ukuran', mono: true, render: function (r) { return fmtByte(r.ukuran); } }
          ], { limit: 200 }) + '</div></details>' +
        '<p class="text-[10px] text-slate-400 mt-2">Diambil ' + UI.esc(String(d.diambil || '').replace('T', ' ').slice(0, 16)) + ' • data di-cache 5 menit, klik Muat ulang untuk angka terbaru.</p>';
      var wa = document.getElementById('sa-akt');
      wa.innerHTML = grafikAktivitas(d.aktivitas, wa.clientWidth);
      pasangTip(isi);
      ikat(d);
    };
    ikat(null);
    API.call('supabase.analitik', { hari: _sa.hari, force: !!force }, { force: true }).then(function (res) {
      var isi = document.getElementById('sa-isi'); if (!isi) return;
      if (!res || !res.success) {
        isi.innerHTML = '<div class="text-xs p-4 rounded-2xl bg-light-surface-low dark:bg-white/5 text-slate-600 dark:text-slate-300"><b>Analitik belum bisa dimuat.</b> ' + UI.esc(res ? res.message : 'Periksa koneksi.') + '<br><span class="text-slate-500">Isi SUPABASE_URL & SUPABASE_SERVICE_KEY di Koneksi Database di atas, jalankan SQL Supabase, lalu klik Muat ulang.</span></div>';
        return;
      }
      gambar(res.data);
    });
  }

  /* ==========================================================================
   * v1.13.5 BERSIHKAN LOG AKTIVITAS — arsip CSV diunduh dulu, baru dihapus. Khusus Superadmin.
   * ========================================================================== */
  var _lb = { hari: 90, tabel: { Audit_Log: true, ReminderLog: true } };
  var NAMA_LOG = { Audit_Log: 'Audit Log aktivitas', ReminderLog: 'Log pengingat WhatsApp' };
  function unduhCsv(namaFile, kolom, rows) {
    var sel = function (v) { var s = v === null || v === undefined ? '' : String(v); return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var isi = [kolom.join(',')].concat(rows.map(function (r) { return kolom.map(function (k) { return sel(r[k]); }).join(','); })).join('\r\n');
    var blob = new Blob(['\ufeff' + isi], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = namaFile;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function tglId(iso) { var b = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']; var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? parseInt(m[3], 10) + ' ' + b[parseInt(m[2], 10) - 1] + ' ' + m[1] : '–'; }
  function renderBersihLog(el) {
    if (!el) return;
    el.innerHTML = '<div><h3 class="font-title font-bold text-base flex items-center gap-2"><span class="material-symbols-outlined">cleaning_services</span>Bersihkan Log Aktivitas</h3>' +
      '<p class="text-xs text-slate-500">Log aktivitas terus bertambah dan membuat database berat. Hapus log lama di sini — <b>data siswa, nilai, pembayaran, dan lainnya tidak tersentuh</b>. Arsip CSV diunduh otomatis sebelum dihapus.</p></div>' +
      '<div id="lb-isi"><div class="h-24 rounded-2xl bg-light-surface-low dark:bg-white/5 animate-pulse"></div></div>';
    API.call('system.logInfo', { simpanHari: _lb.hari }, { force: true }).then(function (res) {
      var isi = document.getElementById('lb-isi'); if (!isi) return;
      if (!res || !res.success) { isi.innerHTML = '<p class="text-xs text-danger">' + UI.esc(res ? res.message : 'Gagal memuat info log.') + '</p>'; return; }
      var d = res.data, peta = {};
      d.tabel.forEach(function (t) { peta[t.tabel] = t; });
      var akanHapus = d.tabel.filter(function (t) { return _lb.tabel[t.tabel]; }).reduce(function (a, t) { return a + t.lama; }, 0);
      isi.innerHTML =
        '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + d.tabel.map(function (t) {
          return '<label class="flex items-start gap-3 p-4 rounded-2xl border cursor-pointer ' + (_lb.tabel[t.tabel] ? 'border-light-primary bg-mint-surface/30' : 'border-slate-200 dark:border-white/10') + '">' +
            '<input type="checkbox" data-lb-tabel="' + t.tabel + '" class="rounded mt-1" ' + (_lb.tabel[t.tabel] ? 'checked' : '') + '>' +
            '<span class="flex-1 min-w-0"><span class="block text-sm font-bold">' + NAMA_LOG[t.tabel] + '</span>' +
              '<span class="block text-[11px] text-slate-500">' + Number(t.total).toLocaleString('id-ID') + ' baris • tertua ' + tglId(t.tertua) + '</span>' +
              '<span class="block text-xs mt-1 ' + (t.lama ? 'text-amber-700 dark:text-amber-300 font-semibold' : 'text-slate-500') + '">' + (t.lama ? Number(t.lama).toLocaleString('id-ID') + ' baris akan dihapus' : 'Tidak ada yang perlu dihapus') + '</span></span></label>';
        }).join('') + '</div>' +
        '<div class="flex flex-wrap items-end gap-3">' +
          '<label class="text-xs font-semibold flex flex-col gap-1">Simpan log terakhir<select id="lb-hari" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            [[30, '30 hari'], [90, '90 hari (disarankan)'], [180, '180 hari'], [365, '1 tahun']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === _lb.hari ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
          '<p class="text-[11px] text-slate-500 flex-1 min-w-[200px]">Log sebelum <b>' + tglId(d.batas) + '</b> akan dihapus.</p>' +
          '<button type="button" id="lb-jalan" class="btn-pill text-xs min-h-[40px] px-4 ' + (akanHapus ? 'bg-danger text-white' : 'bg-slate-200 text-slate-500 dark:bg-white/10') + '"' + (akanHapus ? '' : ' disabled') + '><span class="material-symbols-outlined text-base">delete_sweep</span>Unduh Arsip & Bersihkan' + (akanHapus ? ' (' + akanHapus.toLocaleString('id-ID') + ')' : '') + '</button>' +
        '</div>' +
        '<div id="lb-progres" class="text-xs text-slate-500"></div>' +
        '<div class="p-4 rounded-2xl bg-light-surface-low dark:bg-white/5 flex flex-wrap items-center justify-between gap-3">' +
          '<div class="min-w-0"><p class="text-sm font-bold">Pembersihan otomatis mingguan</p><p class="text-[11px] text-slate-500">Seminggu sekali log lama dihapus otomatis (tanpa arsip CSV). ' +
            (d.otomatis ? 'Status: <b class="text-emerald-700 dark:text-emerald-300">aktif, simpan ' + d.otomatis + ' hari</b>' : 'Status: <b>mati</b>') + (d.terakhir ? ' • terakhir dibersihkan ' + tglId(d.terakhir) : '') + '</p></div>' +
          '<div class="flex items-center gap-2"><select id="lb-oto" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs">' +
            [[0, 'Mati'], [90, 'Simpan 90 hari'], [180, 'Simpan 180 hari'], [365, 'Simpan 1 tahun']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === d.otomatis ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
          '<button type="button" id="lb-oto-simpan" class="btn-pill btn-outline text-xs min-h-[36px] px-3">Simpan</button></div>' +
        '</div>';
      isi.querySelectorAll('[data-lb-tabel]').forEach(function (c) { c.onchange = function () { _lb.tabel[c.getAttribute('data-lb-tabel')] = c.checked; renderBersihLog(el); }; });
      document.getElementById('lb-hari').onchange = function (e) { _lb.hari = Number(e.target.value); renderBersihLog(el); };
      document.getElementById('lb-oto-simpan').onclick = function () {
        var b = this;
        UI.withBusy(b, async function () { var r = await API.call('system.logOtomatis', { simpanHari: Number(document.getElementById('lb-oto').value) }); UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) renderBersihLog(el); });
      };
      var tombol = document.getElementById('lb-jalan');
      tombol.onclick = function () {
        var pilih = Object.keys(_lb.tabel).filter(function (t) { return _lb.tabel[t] && peta[t] && peta[t].lama; });
        if (!pilih.length) return;
        var total = pilih.reduce(function (a, t) { return a + peta[t].lama; }, 0);
        if (!confirm('Hapus ' + total.toLocaleString('id-ID') + ' baris log sebelum ' + tglId(d.batas) + '?\n\nArsip CSV akan diunduh lebih dulu. Data siswa, nilai, dan pembayaran tidak tersentuh.')) return;
        var progres = document.getElementById('lb-progres');
        UI.withBusy(tombol, async function () {
          // 1. unduh arsip lengkap (per halaman) — penghapusan hanya dilakukan bila semua arsip berhasil
          for (var i = 0; i < pilih.length; i++) {
            var t = pilih[i], semua = [], kolom = null, offset = 0;
            while (true) {
              progres.textContent = 'Mengunduh arsip ' + NAMA_LOG[t] + '… ' + semua.length.toLocaleString('id-ID') + ' / ' + peta[t].lama.toLocaleString('id-ID');
              var a = await API.call('system.logArsip', { tabel: t, simpanHari: _lb.hari, offset: offset }, { force: true, noBatch: true });
              if (!a || !a.success) { progres.textContent = ''; UI.toast('Arsip gagal diunduh — tidak ada yang dihapus. ' + (a ? a.message : ''), 'error'); return; }
              kolom = a.data.kolom; semua = semua.concat(a.data.rows); offset += a.data.rows.length;
              if (!a.data.lanjut) break;
            }
            unduhCsv('arsip-' + t.toLowerCase().replace(/_/g, '-') + '-sebelum-' + d.batas + '.csv', kolom, semua);
          }
          // 2. hapus
          progres.textContent = 'Menghapus log lama…';
          var r = await API.call('system.logBersihkan', { tabel: pilih, simpanHari: _lb.hari });
          progres.textContent = '';
          UI.toast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            renderBersihLog(el);
            API.call('system.auditList', {}, { force: true }).then(function (x) { var at = document.getElementById('audit-tbl'); if (at && x && x.success) at.innerHTML = UI.responsiveTable(x.data || [], [
              { key: 'Waktu', label: 'Waktu', mono: true }, { key: 'ActorEmail', label: 'Aktor', bold: true }, { key: 'Aksi', label: 'Aksi', mono: true }, { key: 'Target', label: 'Target' },
              { key: 'Status', label: 'Status', render: function (q) { return UI.statusBadge(q.Status); } }]); });
            var sa = document.getElementById('sb-analitik'); if (sa && sa.querySelector('#sa-isi .grid')) renderAnalitikSupabase(sa, true);
          }
        });
      };
    });
  }

  function renderDatabaseBackup(body) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-6 flex flex-col gap-4">' +
          '<h2 class="font-title font-bold text-lg">Koneksi Database & Kunci Rahasia (Tanpa Google Auth)</h2>' +
          '<div id="db-secrets-wrap">Memuat...</div>' +
        '</div>' +
        // v1.13.4: grafik analitik Supabase
        '<div class="sirfal-card p-6 flex flex-col gap-4" id="sb-analitik"></div>' +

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
        ((API.getStoredUser() || {}).role === 'SUPERADMIN' ? '<div class="sirfal-card p-6 flex flex-col gap-4" id="log-bersih"></div>' : '') +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Audit Log Aktivitas</h3><div id="audit-tbl">Memuat...</div></div>' +
      '</div>';
    if (document.getElementById('hapus-contoh')) pasangHapusContoh();
    renderAnalitikSupabase(document.getElementById('sb-analitik'), false);
    renderBersihLog(document.getElementById('log-bersih'));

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
