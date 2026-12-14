/**
 * akademik.js — Modul Akademik (Jurnal Mengajar, LMS Materi & Tugas, CBT & Ujian Online,
 * Nilai & Raport, Daftar Ekstrakurikuler, Bank Soal, Perpustakaan)
 * + Modul Kesiswaan (Presensi Siswa, Presensi Guru & Staf, BK, PPDB, Rekapitulasi Absensi).
 */
(function (global) {
  'use strict';

  /* ==========================================================================
   * 1. AKADEMIK (7 SUBMENU SESUAI STRUKTUR MENU BARU)
   * ========================================================================== */
  /** Bar submenu sesuai peran aktif (diambil dari struktur menu di auth.js) */
  function tabBar(groupId, tabs, active) {
    if (tabs.length < 2) return '';
    return '<div class="flex flex-wrap gap-1.5 p-1 rounded-2xl sm:rounded-full bg-white dark:bg-dark-surface border border-slate-200/70 dark:border-white/10">' +
      tabs.map(function (t) {
        return '<a href="#app/' + groupId + '/' + t.id + '" class="px-3.5 py-2 rounded-full text-xs font-semibold ' + (active === t.id ? 'bg-light-primary text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-light-surface-low') + '">' + UI.esc(t.label) + '</a>';
      }).join('') +
    '</div>';
  }

  function renderAkademik(container, subTab) {
    var tabs = Auth.subTabs('akademik');
    if (!tabs.length) { container.innerHTML = '<p class="text-sm text-slate-500">Menu tidak tersedia untuk peran ini.</p>'; return; }
    var active = tabs.some(function (t) { return t.id === subTab; }) ? subTab : tabs[0].id;

    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        tabBar('akademik', tabs, active) +
        '<div id="akademik-body"></div>' +
      '</div>';

    var body = document.getElementById('akademik-body');
    if (active === 'jadwal') renderJadwalSaya(body);
    else if (active === 'jurnal') renderJurnal(body);
    else if (active === 'lms') renderLms(body);
    else if (active === 'cbt') renderCbt(body);
    else if (active === 'nilai') renderNilai(body);
    else if (active === 'bank_soal') renderBankSoal(body);
    else renderPerpustakaan(body);
  }

  /* ==========================================================================
   * JADWAL PELAJARAN PER AKUN (siswa: kelasnya; guru: jadwal mengajarnya)
   * ========================================================================== */
  var _jadwalMode = '';
  var _jadwalKelas = '';
  function renderJadwalSaya(body) {
    var u = API.getStoredUser() || {};
    var bisaPilihKelas = ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN'].indexOf(u.role) > -1;
    var kelas = (App.bootData && App.bootData.kelas) || [];
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div><h2 class="font-title font-bold text-lg">Jadwal Pelajaran</h2><p id="jdw-info" class="text-xs text-slate-500">Memuat...</p></div>' +
          '<div class="flex flex-wrap gap-2">' +
            (u.role === 'WALI_KELAS' ? '<select id="jdw-mode" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><option value="">Jadwal mengajar saya</option><option value="kelas" ' + (_jadwalMode === 'kelas' ? 'selected' : '') + '>Jadwal kelas perwalian</option></select>' : '') +
            (bisaPilihKelas ? '<select id="jdw-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><option value="">Jadwal mengajar saya</option><option value="__semua" ' + (_jadwalMode === 'semua' ? 'selected' : '') + '>Semua kelas</option>' +
              kelas.map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '" ' + (_jadwalKelas === k.KelasID ? 'selected' : '') + '>Kelas ' + UI.esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' : '') +
            '<button type="button" id="jdw-pdf" class="btn-pill btn-outline text-xs min-h-[38px] px-3.5">PDF</button>' +
          '</div>' +
        '</div>' +
        '<div id="jdw-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3"></div>' +
      '</div>';
    var rowsNow = [];
    function load() {
      var q = { mode: _jadwalMode };
      if (_jadwalKelas) q.kelasId = _jadwalKelas;
      API.swr('jadwal.saya', q, function (d) {
        rowsNow = (d && d.rows) || [];
        var info = document.getElementById('jdw-info');
        if (info) info.textContent = (d && d.info ? d.info : '') + ' • ' + rowsNow.length + ' jam pelajaran';
        var grid = document.getElementById('jdw-grid');
        if (!grid) return;
        var hari = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        var hariIni = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date().getDay()];
        grid.innerHTML = hari.map(function (h) {
          var list = rowsNow.filter(function (r) { return r.Hari === h; });
          return '<div class="p-4 rounded-2xl ' + (h === hariIni ? 'bg-mint-surface dark:bg-emerald-950 ring-2 ring-emerald-accent/40' : 'bg-light-surface-low dark:bg-dark-surface-2') + '">' +
            '<p class="font-bold text-sm mb-2 flex items-center justify-between">' + h + (h === hariIni ? '<span class="text-[11px] px-2 py-0.5 rounded-full bg-light-primary text-white">Hari ini</span>' : '') + '</p>' +
            (list.length ? list.map(function (r) {
              return '<div class="py-2 border-t border-slate-200/70 dark:border-white/10 first:border-t-0">' +
                '<p class="font-mono text-xs text-slate-500">' + UI.esc(r.JamMulai) + '–' + UI.esc(r.JamSelesai) + ' • ' + UI.esc(r.Ruangan || '-') + '</p>' +
                '<p class="text-sm font-semibold">' + UI.esc(r.NamaMapel) + '</p>' +
                '<p class="text-xs text-slate-500">Kelas ' + UI.esc(r.NamaKelas) + ' • ' + UI.esc(r.NamaGuru) + '</p>' +
              '</div>';
            }).join('') : '<p class="text-xs text-slate-400">Tidak ada jadwal.</p>') +
          '</div>';
        }).join('');
      });
    }
    var sm = document.getElementById('jdw-mode');
    if (sm) sm.onchange = function () { _jadwalMode = sm.value; load(); };
    var sk = document.getElementById('jdw-kelas');
    if (sk) sk.onchange = function () {
      if (sk.value === '__semua') { _jadwalMode = 'semua'; _jadwalKelas = ''; }
      else { _jadwalMode = ''; _jadwalKelas = sk.value; }
      load();
    };
    document.getElementById('jdw-pdf').onclick = function () {
      Exporter.exportTablePdf('jadwal-pelajaran', 'Jadwal Pelajaran', document.getElementById('jdw-info').textContent, rowsNow,
        [{ key: 'Hari', label: 'Hari' }, { key: 'JamMulai', label: 'Mulai' }, { key: 'JamSelesai', label: 'Selesai' }, { key: 'NamaKelas', label: 'Kelas' }, { key: 'NamaMapel', label: 'Mapel' }, { key: 'NamaGuru', label: 'Guru' }, { key: 'Ruangan', label: 'Ruang' }]);
    };
    load();
  }

  /* Menu utama: Ekstrakurikuler & Presensi Guru & Staf */
  function renderEkskulUtama(container) {
    container.innerHTML = '<div class="flex flex-col gap-5 view-enter"><div id="ekskul-utama-body"></div></div>';
    renderEkskul(document.getElementById('ekskul-utama-body'));
  }

  function renderPresensiGuruUtama(container) {
    container.innerHTML = '<div class="flex flex-col gap-5 view-enter"><div id="presguru-utama-body"></div></div>';
    renderPresensiGuru(document.getElementById('presguru-utama-body'));
  }

  function renderJurnal(body) {
    var canSupervisi = Auth.hasRole(['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM']);
    body.innerHTML =
      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
        '<div class="lg:col-span-4 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Isi Jurnal Mengajar</h3>' +
          '<form id="form-jurnal-save" class="flex flex-col gap-3">' +
            '<input required name="NamaKelas" placeholder="Kelas (mis. VIII-A)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="NamaMapel" placeholder="Mata Pelajaran" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<textarea required name="Materi" rows="3" placeholder="Materi pokok & capaian..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
            '<input type="number" name="JumlahHadir" value="35" placeholder="Jumlah Siswa Hadir" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<button type="submit" class="btn-pill btn-primary text-xs">Simpan Jurnal</button>' +
          '</form></div>' +
        '<div class="lg:col-span-8 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Daftar Jurnal Mengajar & Supervisi</h3><div id="jurnal-tbl">Memuat...</div></div>' +
      '</div>';

    document.getElementById('form-jurnal-save').onsubmit = async function (e) {
      e.preventDefault();
      var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
      var res = await API.call('jurnal.save', { row: row });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { e.target.reset(); loadJ(); }
    };

    function loadJ() {
      API.swr('jurnal.list', {}, function (rows) {
        var cols = [
          { key: 'Tanggal', label: 'Tanggal', mono: true },
          { key: 'NamaGuru', label: 'Guru', bold: true },
          { key: 'NamaKelas', label: 'Kelas' },
          { key: 'NamaMapel', label: 'Mapel' },
          { key: 'Materi', label: 'Materi' },
          { key: 'StatusPengesahan', label: 'Supervisi', render: function (r) { return UI.statusBadge(r.StatusPengesahan); } }
        ];
        if (canSupervisi) {
          cols.push({ key: '_sah', label: 'Aksi', render: function (r) {
            return r.StatusPengesahan === 'Disahkan' ? '<span class="text-xs text-slate-400">Sah</span>' : '<button type="button" data-sah-jrn="' + r.JurnalID + '" class="px-3 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Sahkan</button>';
          }});
        }
        var el = document.getElementById('jurnal-tbl');
        if (!el) return;
        el.innerHTML = UI.responsiveTable(rows || [], cols);
        el.querySelectorAll('[data-sah-jrn]').forEach(function (b) {
          b.onclick = async function () {
            var res = await API.call('jurnal.approve', { JurnalID: b.getAttribute('data-sah-jrn') });
            UI.toast(res.message, res.success ? 'success' : 'error'); loadJ();
          };
        });
      });
    }
    loadJ();
  }

  function renderLms(body) {
    var canPost = Auth.hasRole(['SUPERADMIN', 'WAKA_KURIKULUM', 'GURU', 'WALI_KELAS']);
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex items-center justify-between"><h2 class="font-title font-bold text-lg">LMS Materi, Tugas & Live Class</h2>' +
        (canPost ? '<button type="button" id="btn-lms-add" class="btn-pill btn-primary text-xs">Buat Materi/Tugas</button>' : '') + '</div>' +
        '<div id="lms-list" class="grid grid-cols-1 md:grid-cols-2 gap-4">Memuat...</div>' +
      '</div>';

    function loadL() {
      API.swr('lms.list', {}, function (rows) {
        var el = document.getElementById('lms-list');
        if (!el) return;
        el.innerHTML = (rows || []).map(function (t) {
          return '<article class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 border border-slate-200/60 dark:border-white/10 flex flex-col gap-2">' +
            '<div class="flex items-center justify-between"><span class="px-2.5 py-0.5 rounded-full bg-info-bg text-info text-xs font-semibold">' + UI.esc(t.Tipe || 'Tugas') + ' • ' + UI.esc(t.NamaKelas || '') + '</span><span class="text-xs text-slate-400">Tenggat: ' + UI.esc(t.Tenggat || '-') + '</span></div>' +
            '<h3 class="font-bold text-base">' + UI.esc(t.Judul) + '</h3>' +
            '<p class="text-xs text-slate-600 dark:text-slate-300">' + UI.esc(t.Deskripsi || '') + '</p>' +
            '<p class="text-[11px] text-slate-400">' + UI.esc(t.NamaMapel || '') + ' • ' + UI.esc(t.NamaGuru || '') + '</p>' +
          '</article>';
        }).join('') || '<p class="text-sm text-slate-500">Belum ada materi atau tugas.</p>';
      });
    }
    loadL();

    var btn = document.getElementById('btn-lms-add');
    if (btn) {
      btn.onclick = function () {
        UI.openModal('Buat Materi / Tugas LMS',
          '<form id="form-lms-save" class="flex flex-col gap-3">' +
            '<select name="Tipe" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Tugas</option><option>Materi</option><option>Live Class</option></select>' +
            '<input required name="Judul" placeholder="Judul Materi / Tugas *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="NamaKelas" placeholder="Kelas (mis. VIII-A)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="NamaMapel" placeholder="Mata Pelajaran" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input type="date" name="Tenggat" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<textarea name="Deskripsi" rows="3" placeholder="Instruksi atau tautan video..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
            '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Publikasikan</button></div>' +
          '</form>'
        );
        document.getElementById('form-lms-save').onsubmit = async function (e) {
          e.preventDefault();
          var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
          var res = await API.call('lms.save', { row: row });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); loadL(); }
        };
      };
    }
  }

  function renderCbt(body) {
    var canAdd = Auth.hasRole(['SUPERADMIN', 'WAKA_KURIKULUM', 'GURU', 'WALI_KELAS']);
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-title font-bold text-lg">CBT & Ujian Online</h2><p class="text-xs text-slate-500">Terintegrasi otomatis dengan syarat bebas tunggakan SPP.</p></div>' +
        (canAdd ? '<button type="button" id="btn-cbt-add" class="btn-pill btn-primary text-xs">Jadwalkan Ujian CBT</button>' : '') + '</div>' +
        '<div id="cbt-list" class="grid grid-cols-1 md:grid-cols-2 gap-4">Memuat...</div>' +
      '</div>';

    function loadC() {
      API.swr('cbt.list', {}, function (rows) {
        var el = document.getElementById('cbt-list');
        if (!el) return;
        el.innerHTML = (rows || []).map(function (c) {
          return '<article class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 border border-slate-200/60 dark:border-white/10 flex flex-col gap-2">' +
            '<div class="flex items-center justify-between"><span class="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface">Token: ' + UI.esc(c.TokenUjian) + '</span><span class="text-xs text-slate-500">' + (c.DurasiMenit || 90) + ' menit</span></div>' +
            '<h3 class="font-bold text-base">' + UI.esc(c.Judul) + '</h3>' +
            '<p class="text-xs text-slate-500">' + UI.esc(c.NamaMapel || '') + ' • Tanggal: ' + UI.esc(c.TanggalMulai || '-') + '</p>' +
            (c.eligibleKartuUjian === false
              ? '<p class="text-xs font-semibold text-danger">Kartu ujian tertahan: masih ada tagihan jatuh tempo belum lunas.</p>'
              : '<p class="text-xs font-semibold text-emerald-accent">Syarat administrasi terpenuhi — Siap mengikuti ujian.</p>') +
          '</article>';
        }).join('');
      });
    }
    loadC();

    var addBtn = document.getElementById('btn-cbt-add');
    if (addBtn) {
      addBtn.onclick = function () {
        UI.openModal('Buat Jadwal Ujian CBT',
          '<form id="form-cbt-save" class="flex flex-col gap-3">' +
            '<input required name="Judul" placeholder="Judul Ujian (mis. PAS Matematika VIII)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="NamaMapel" placeholder="Mata Pelajaran" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input type="date" name="TanggalMulai" value="' + new Date().toISOString().slice(0, 10) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input type="number" name="DurasiMenit" value="90" placeholder="Durasi (menit)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<select name="SyaratBebasTunggakan" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="Ya">Wajib Bebas Tunggakan SPP</option><option value="Tidak">Bebas Tanpa Syarat</option></select>' +
            '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Ujian</button></div>' +
          '</form>'
        );
        document.getElementById('form-cbt-save').onsubmit = async function (e) {
          e.preventDefault();
          var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
          var res = await API.call('cbt.save', { row: row });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); loadC(); }
        };
      };
    }
  }

  function renderNilai(body) {
    var canEdit = Auth.hasRole(['SUPERADMIN', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU']);
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div><h2 class="font-title font-bold text-lg">Nilai & E-Raport Siswa</h2><p class="text-xs text-slate-500">Rekap nilai tugas, UTS, UAS, predikat, dan cetak rapor PDF.</p></div>' +
          '<div class="flex flex-wrap gap-2">' +
            (canEdit ? '<button type="button" id="btn-nilai-add" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">add</span><span>Input Nilai</span></button>' : '') +
            '<button type="button" id="btn-raport-pdf" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">picture_as_pdf</span><span>Cetak E-Raport PDF</span></button>' +
          '</div>' +
        '</div>' +
        '<div id="nilai-tbl">Memuat...</div>' +
      '</div>';

    var currentRows = [];
    var cols = [
      { key: 'NamaSiswa', label: 'Nama Siswa', bold: true },
      { key: 'NamaMapel', label: 'Mata Pelajaran' },
      { key: 'NilaiTugas', label: 'Tugas', mono: true },
      { key: 'NilaiUTS', label: 'UTS', mono: true },
      { key: 'NilaiUAS', label: 'UAS', mono: true },
      { key: 'NilaiAkhir', label: 'Akhir', bold: true, mono: true },
      { key: 'Predikat', label: 'Predikat', render: function (r) { return '<span class="px-2.5 py-0.5 rounded-full bg-mint-surface text-on-mint-surface font-bold text-xs">' + UI.esc(r.Predikat) + '</span>'; } },
      { key: 'Catatan', label: 'Catatan' }
    ];

    function loadN() {
      API.swr('nilai.list', {}, function (rows) {
        currentRows = rows || [];
        var el = document.getElementById('nilai-tbl');
        if (el) el.innerHTML = UI.responsiveTable(currentRows, cols);
      });
    }
    loadN();

    document.getElementById('btn-raport-pdf').onclick = function () {
      Exporter.exportTablePdf('e-raport-sim-sirfal', 'Laporan Hasil Belajar (E-Raport)', 'Tahun Akademik 2026/2027', currentRows, cols);
    };

    var addBtn = document.getElementById('btn-nilai-add');
    if (addBtn) {
      addBtn.onclick = function () {
        var boot = App.bootData || {};
        UI.openModal('Input Nilai Siswa',
          '<form id="form-nilai-save" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
            '<select name="SiswaID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + (boot.siswa || []).map(function (s) { return '<option value="' + s.SiswaID + '">' + UI.esc(s.NamaLengkap) + ' (' + UI.esc(s.NamaKelas) + ')</option>'; }).join('') + '</select>' +
            '<select name="MapelID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + (boot.mapel || []).map(function (m) { return '<option value="' + m.MapelID + '">' + UI.esc(m.NamaMapel) + '</option>'; }).join('') + '</select>' +
            '<input required type="number" name="NilaiTugas" placeholder="Nilai Tugas (0-100)" min="0" max="100" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required type="number" name="NilaiUTS" placeholder="Nilai UTS (0-100)" min="0" max="100" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required type="number" name="NilaiUAS" placeholder="Nilai UAS (0-100)" min="0" max="100" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input name="Catatan" placeholder="Catatan perkembangan" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Nilai</button></div>' +
          '</form>'
        );
        document.getElementById('form-nilai-save').onsubmit = async function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var s = (boot.siswa || []).filter(function (x) { return x.SiswaID === fd.get('SiswaID'); })[0] || {};
          var m = (boot.mapel || []).filter(function (x) { return x.MapelID === fd.get('MapelID'); })[0] || {};
          var res = await API.call('nilai.saveBatch', { items: [{
            SiswaID: s.SiswaID, NamaSiswa: s.NamaLengkap, KelasID: s.KelasID,
            MapelID: m.MapelID, NamaMapel: m.NamaMapel,
            NilaiTugas: fd.get('NilaiTugas'), NilaiUTS: fd.get('NilaiUTS'), NilaiUAS: fd.get('NilaiUAS'), Catatan: fd.get('Catatan')
          }] });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); loadN(); }
        };
      };
    }
  }

  function renderEkskul(body) {
    var canWrite = Auth.hasRole(['SUPERADMIN', 'WAKA_KESISWAAN', 'PEMBINA_EKSKUL', 'PEMBINA_OSIS']);
    var canApprove = Auth.hasRole(['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN']);
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Daftar Ekstrakurikuler Madrasah</h3><div id="eks-master-list" class="grid grid-cols-1 md:grid-cols-2 gap-3">Memuat...</div></div>' +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          (canWrite ?
            '<div class="lg:col-span-4 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Isi Jurnal Pertemuan Ekskul</h3>' +
              '<form id="form-ekskul-jurnal" class="flex flex-col gap-3">' +
                '<select id="sel-ekskul-id" name="EkskulID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></select>' +
                '<input required type="date" name="Tanggal" value="' + new Date().toISOString().slice(0, 10) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                '<textarea required name="MateriKegiatan" rows="2" placeholder="Materi kegiatan..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
                '<input required type="number" name="JumlahHadir" value="25" placeholder="Jumlah Peserta Hadir" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                '<input name="CatatanPerkembangan" placeholder="Catatan perkembangan" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                '<button type="submit" class="btn-pill btn-primary text-xs">Simpan Jurnal Ekskul</button>' +
              '</form></div>' : '') +
          '<div class="' + (canWrite ? 'lg:col-span-8' : 'lg:col-span-12') + ' sirfal-card p-5">' +
            '<h3 class="font-title font-bold text-base mb-3">Jurnal Ekskul & Supervisi Waka Kesiswaan</h3>' +
            '<div id="ekskul-jurnal-tbl">Memuat...</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var f = document.getElementById('form-ekskul-jurnal');
    if (f) {
      f.onsubmit = async function (e) {
        e.preventDefault();
        var row = {}; new FormData(f).forEach(function (v, k) { row[k] = v; });
        var res = await API.call('ekskul.jurnalSave', { row: row });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { f.reset(); loadE(); }
      };
    }

    function loadE() {
      API.swr('ekskul.list', {}, function (data) {
        var listEl = document.getElementById('eks-master-list');
        if (listEl && data.ekskul) {
          listEl.innerHTML = data.ekskul.map(function (e) {
            return '<div class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 flex items-center justify-between gap-3">' +
              '<div><p class="font-bold text-sm">' + UI.esc(e.NamaEkskul) + '</p><p class="text-xs text-slate-500">Pembina: ' + UI.esc(e.NamaPembina) + ' • ' + UI.esc(e.JadwalHari) + ' ' + UI.esc(e.Jam) + '</p></div>' +
              '<span class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Kuota ' + (e.Kuota || 40) + '</span>' +
            '</div>';
          }).join('');
        }
        var sel = document.getElementById('sel-ekskul-id');
        if (sel && data.ekskul) sel.innerHTML = data.ekskul.map(function (e) { return '<option value="' + e.EkskulID + '">' + UI.esc(e.NamaEkskul) + '</option>'; }).join('');

        var cols = [
          { key: 'Tanggal', label: 'Tanggal', mono: true },
          { key: 'NamaEkskul', label: 'Ekstrakurikuler', bold: true },
          { key: 'MateriKegiatan', label: 'Kegiatan' },
          { key: 'JumlahHadir', label: 'Hadir', mono: true },
          { key: 'StatusPengesahan', label: 'Supervisi', render: function (r) { return UI.statusBadge(r.StatusPengesahan); } }
        ];
        if (canApprove) {
          cols.push({ key: '_s', label: 'Aksi', render: function (r) {
            return r.StatusPengesahan === 'Disahkan' ? '<span class="text-xs text-slate-400">Sah</span>' : '<button type="button" data-sah-eks="' + r.JurnalEkskulID + '" class="px-3 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Sahkan</button>';
          }});
        }
        var el = document.getElementById('ekskul-jurnal-tbl');
        if (!el) return;
        el.innerHTML = UI.responsiveTable(data.jurnal || [], cols);
        el.querySelectorAll('[data-sah-eks]').forEach(function (b) {
          b.onclick = async function () {
            var res = await API.call('ekskul.jurnalApprove', { JurnalEkskulID: b.getAttribute('data-sah-eks') });
            UI.toast(res.message, res.success ? 'success' : 'error'); loadE();
          };
        });
      });
    }
    loadE();
  }

  function renderBankSoal(body) {
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-title font-bold text-lg">Bank Soal CBT & Ujian</h2><p class="text-xs text-slate-500">Koleksi butir soal per mata pelajaran dan tingkat kelas.</p></div>' +
        '<button type="button" id="btn-soal-add" class="btn-pill btn-primary text-xs">Tambah Soal Baru</button></div>' +
        '<div id="bank-soal-tbl">Memuat...</div>' +
      '</div>';

    function loadS() {
      API.swr('cbt.bankList', {}, function (rows) {
        var el = document.getElementById('bank-soal-tbl');
        if (!el) return;
        el.innerHTML = UI.responsiveTable(rows || [], [
          { key: 'NamaMapel', label: 'Mapel', bold: true },
          { key: 'Tingkat', label: 'Kelas' },
          { key: 'Pertanyaan', label: 'Pertanyaan' },
          { key: 'KunciJawaban', label: 'Kunci', mono: true },
          { key: 'Bobot', label: 'Bobot', mono: true },
          { key: '_act', label: 'Aksi', render: function (r) {
            return '<button type="button" data-del-soal="' + r.SoalID + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button>';
          }}
        ]);
        el.querySelectorAll('[data-del-soal]').forEach(function (b) {
          b.onclick = async function () {
            var res = await API.call('cbt.bankDelete', { SoalID: b.getAttribute('data-del-soal') });
            UI.toast(res.message, res.success ? 'success' : 'error'); loadS();
          };
        });
      });
    }
    loadS();

    document.getElementById('btn-soal-add').onclick = function () {
      UI.openModal('Tambah Butir Soal ke Bank Soal',
        '<form id="form-soal-save" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<input required name="NamaMapel" placeholder="Mata Pelajaran *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<input name="Tingkat" value="8" placeholder="Tingkat Kelas (7/8/9)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<textarea required name="Pertanyaan" rows="2" placeholder="Teks pertanyaan *" class="sm:col-span-2 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
          '<input name="OpsiA" placeholder="Pilihan A" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<input name="OpsiB" placeholder="Pilihan B" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<input name="OpsiC" placeholder="Pilihan C" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<input name="OpsiD" placeholder="Pilihan D" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<select name="KunciJawaban" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>A</option><option>B</option><option>C</option><option>D</option></select>' +
          '<input type="number" name="Bobot" value="10" placeholder="Bobot" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Soal</button></div>' +
        '</form>'
      );
      document.getElementById('form-soal-save').onsubmit = async function (e) {
        e.preventDefault();
        var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
        var res = await API.call('cbt.bankSave', { row: row });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); loadS(); }
      };
    };
  }

  function renderPerpustakaan(body) {
    var canManage = Auth.hasRole(['SUPERADMIN', 'WAKA_KURIKULUM']);
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-title font-bold text-lg">Katalog Buku Perpustakaan</h2>' +
          (canManage ? '<div class="flex gap-2"><button type="button" id="btn-pjm-add" class="btn-pill btn-mint text-xs">Catat Peminjaman</button><button type="button" id="btn-bku-add" class="btn-pill btn-primary text-xs">Tambah Buku</button></div>' : '') + '</div>' +
          '<div id="perpus-buku-tbl">Memuat...</div>' +
        '</div>' +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Sirkulasi Peminjaman & Pengembalian</h3><div id="perpus-pinjam-tbl">Memuat...</div></div>' +
      '</div>';

    var bukuRows = [];
    function loadP() {
      API.swr('perpus.list', {}, function (d) {
        bukuRows = (d && d.buku) || [];
        var el1 = document.getElementById('perpus-buku-tbl');
        var el2 = document.getElementById('perpus-pinjam-tbl');
        if (el1) el1.innerHTML = UI.responsiveTable(bukuRows, [
          { key: 'KodeBuku', label: 'Kode', mono: true },
          { key: 'Judul', label: 'Judul Buku', bold: true },
          { key: 'Pengarang', label: 'Pengarang' },
          { key: 'Kategori', label: 'Kategori' },
          { key: 'Rak', label: 'Rak', mono: true },
          { key: 'Tersedia', label: 'Tersedia', mono: true, render: function (r) { return r.Tersedia + ' / ' + r.Stok; } }
        ]);
        if (el2) {
          var cols2 = [
            { key: 'TanggalPinjam', label: 'Tgl Pinjam', mono: true },
            { key: 'NamaSiswa', label: 'Peminjam', bold: true },
            { key: 'JudulBuku', label: 'Judul Buku' },
            { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status === 'Dikembalikan' ? 'Lunas' : 'Menunggu'); } }
          ];
          if (canManage) {
            cols2.push({ key: '_k', label: 'Aksi', render: function (r) {
              return r.Status === 'Dikembalikan' ? '<span class="text-xs text-slate-400">Selesai</span>' : '<button type="button" data-kembali="' + r.PinjamID + '" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Kembalikan</button>';
            }});
          }
          el2.innerHTML = UI.responsiveTable((d && d.pinjam) || [], cols2);
          el2.querySelectorAll('[data-kembali]').forEach(function (b) {
            b.onclick = async function () {
              var res = await API.call('perpus.kembali', { PinjamID: b.getAttribute('data-kembali') });
              UI.toast(res.message, res.success ? 'success' : 'error'); loadP();
            };
          });
        }
      });
    }
    loadP();

    var bAdd = document.getElementById('btn-bku-add');
    if (bAdd) {
      bAdd.onclick = function () {
        UI.openModal('Tambah Koleksi Buku',
          '<form id="form-bku-save" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
            '<input required name="KodeBuku" placeholder="Kode Buku (mis. PAI-002)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="Judul" placeholder="Judul Buku *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input name="Pengarang" placeholder="Pengarang" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input name="Kategori" placeholder="Kategori" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input type="number" name="Stok" value="10" placeholder="Jumlah Stok" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input name="Rak" placeholder="Lokasi Rak" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Buku</button></div>' +
          '</form>'
        );
        document.getElementById('form-bku-save').onsubmit = async function (e) {
          e.preventDefault();
          var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
          var res = await API.call('perpus.saveBuku', { row: row });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); loadP(); }
        };
      };
    }

    var pAdd = document.getElementById('btn-pjm-add');
    if (pAdd) {
      pAdd.onclick = function () {
        var siswa = (App.bootData && App.bootData.siswa) || [];
        UI.openModal('Catat Peminjaman Buku',
          '<form id="form-pjm-save" class="flex flex-col gap-3">' +
            '<select name="BukuID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + bukuRows.map(function (b) { return '<option value="' + b.BukuID + '">' + UI.esc(b.Judul) + ' (Tersedia: ' + b.Tersedia + ')</option>'; }).join('') + '</select>' +
            '<select name="SiswaID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + siswa.map(function (s) { return '<option value="' + s.SiswaID + '">' + UI.esc(s.NamaLengkap) + '</option>'; }).join('') + '</select>' +
            '<input type="date" name="TanggalKembaliRencana" value="' + new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Pinjam</button></div>' +
          '</form>'
        );
        document.getElementById('form-pjm-save').onsubmit = async function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var bk = bukuRows.filter(function (x) { return x.BukuID === fd.get('BukuID'); })[0] || {};
          var sw = siswa.filter(function (x) { return x.SiswaID === fd.get('SiswaID'); })[0] || {};
          var res = await API.call('perpus.pinjam', { BukuID: bk.BukuID, JudulBuku: bk.Judul, SiswaID: sw.SiswaID, NamaSiswa: sw.NamaLengkap, TanggalKembaliRencana: fd.get('TanggalKembaliRencana') });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); loadP(); }
        };
      };
    }
  }

  /* ==========================================================================
   * 2. KESISWAAN (5 SUBMENU: PRESENSI SISWA, PRESENSI GURU, BK, PPDB, REKAP)
   * ========================================================================== */
  function renderKesiswaan(container, subTab) {
    var u = API.getStoredUser() || {};
    var isOrtuSiswa = u.role === 'SISWA' || u.role === 'ORTU';
    var tabs = Auth.subTabs('kesiswaan');
    if (!tabs.length) { container.innerHTML = '<p class="text-sm text-slate-500">Menu tidak tersedia untuk peran ini.</p>'; return; }
    var active = tabs.some(function (t) { return t.id === subTab; }) ? subTab : tabs[0].id;

    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        tabBar('kesiswaan', tabs, active) +
        '<div id="kesiswaan-body"></div>' +
      '</div>';

    var body = document.getElementById('kesiswaan-body');
    if (active === 'presensi_siswa') renderPresensiSiswa(body, isOrtuSiswa);
    else if (active === 'bk') renderBk(body);
    else renderRekapAbsensi(body);
  }

  function renderPresensiSiswa(body, isOrtuSiswa) {
    var canApprove = Auth.hasRole(['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WALI_KELAS']);
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        (!isOrtuSiswa ?
          '<div class="sirfal-card p-5 flex flex-col gap-3">' +
            '<div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-title font-bold text-base">Terminal Scan Presensi Siswa (QR Kartu Pelajar / NIS)</h2>' +
              '<button type="button" id="btn-scan-kamera" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">qr_code_scanner</span><span>Scan QR dengan Kamera</span></button></div>' +
            '<div id="scan-kamera-wrap" class="hidden flex-col sm:flex-row gap-3 items-start">' +
              '<div class="relative w-full sm:w-80 aspect-square rounded-2xl overflow-hidden bg-slate-900"><video id="scan-video" playsinline muted class="w-full h-full object-cover"></video><div class="absolute inset-8 border-2 border-white/80 rounded-2xl pointer-events-none"></div></div>' +
              '<div class="flex-1 flex flex-col gap-2"><p class="text-xs text-slate-500">Arahkan QR pada kartu pelajar ke kamera. Presensi tercatat otomatis.</p><div id="scan-log" class="flex flex-col gap-1.5 text-xs"></div><button type="button" id="btn-scan-stop" class="btn-pill btn-outline text-xs self-start">Tutup Kamera</button></div>' +
            '</div>' +
            '<form id="form-scan-presensi" class="flex flex-wrap gap-2.5">' +
              '<input required name="NIS" autocomplete="off" class="flex-1 min-w-[200px] rounded-full border-slate-300 dark:bg-dark-surface-2 px-4 text-sm font-mono" placeholder="Scan QR (alat scanner USB) atau ketik NIS / NISN">' +
              '<select name="Status" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm px-4"><option>Hadir</option><option>Terlambat</option><option>Izin</option><option>Sakit</option><option>Alfa</option></select>' +
              '<select name="Metode" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm px-4"><option>Scan QR</option><option>Scan RFID</option><option>Fingerprint</option><option>Face ID</option><option>Manual</option></select>' +
              '<button type="submit" class="btn-pill btn-emerald text-xs">Catat & Kirim WA Wali</button>' +
            '</form>' +
          '</div>' : '') +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          '<div class="lg:col-span-7 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Presensi Siswa Hari Ini</h3><div id="pres-siswa-tbl">Memuat...</div></div>' +
          '<div class="lg:col-span-5 sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Pengajuan & Approval Izin</h3>' +
            '<form id="form-izin-submit" class="flex flex-col gap-2 pb-3 border-b border-slate-200 dark:border-white/10">' +
              '<div class="grid grid-cols-2 gap-2"><select name="JenisIzin" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs"><option>Sakit</option><option>Izin</option><option>Dispensasi</option></select><input required type="date" name="TanggalMulai" value="' + new Date().toISOString().slice(0, 10) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs"></div>' +
              '<div class="flex gap-2"><input required name="Alasan" placeholder="Alasan izin..." class="flex-1 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs"><button type="submit" class="btn-pill btn-primary text-xs min-h-[38px] px-3">Ajukan</button></div>' +
            '</form>' +
            '<div id="izin-mini-list">Memuat...</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var f = document.getElementById('form-scan-presensi');
    if (f) {
      f.onsubmit = async function (e) {
        e.preventDefault();
        var fd = new FormData(f);
        var kode = String(fd.get('NIS') || '').trim();
        var res = await API.call('presensi.catatSiswa', { NIS: kode, Status: fd.get('Status'), Metode: /^SRF1\./.test(kode) ? 'Scan QR' : fd.get('Metode') });
        UI.toast(res.message, res.success ? 'success' : 'error');
        f.querySelector('[name="NIS"]').value = '';
        f.querySelector('[name="NIS"]').focus();
        if (res.success) loadP();
      };
      var btnCam = document.getElementById('btn-scan-kamera');
      if (btnCam) btnCam.onclick = function () { mulaiScanKamera(function () { loadP(); }); };
    }

    document.getElementById('form-izin-submit').onsubmit = async function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var res = await API.call('izin.submit', { JenisIzin: fd.get('JenisIzin'), TanggalMulai: fd.get('TanggalMulai'), Alasan: fd.get('Alasan') });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { e.target.reset(); loadI(); }
    };

    function loadP() {
      API.swr('presensi.list', { tipe: 'siswa' }, function (rows) {
        var el = document.getElementById('pres-siswa-tbl');
        if (el) el.innerHTML = UI.responsiveTable(rows || [], [
          { key: 'Tanggal', label: 'Tanggal', mono: true },
          { key: 'NamaSiswa', label: 'Nama Siswa', bold: true },
          { key: 'NamaKelas', label: 'Kelas' },
          { key: 'JamMasuk', label: 'Jam', mono: true },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
        ]);
      });
    }
    function loadI() {
      API.swr('izin.list', {}, function (rows) {
        var el = document.getElementById('izin-mini-list');
        if (!el) return;
        el.innerHTML = (rows || []).slice(0, 6).map(function (r) {
          return '<div class="p-3 rounded-xl bg-light-surface-low dark:bg-dark-surface-2 mb-2 flex items-center justify-between gap-2 text-xs">' +
            '<div><p class="font-bold">' + UI.esc(r.NamaPemohon) + ' (' + UI.esc(r.JenisIzin) + ')</p><p class="text-slate-500">' + UI.esc(r.Alasan) + '</p></div>' +
            '<div class="flex items-center gap-1">' +
              (canApprove && r.Status === 'Menunggu'
                ? '<button type="button" data-iz-ok="' + r.IzinID + '" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface font-semibold">Setujui</button>'
                : UI.statusBadge(r.Status)) +
            '</div>' +
          '</div>';
        }).join('') || '<p class="text-xs text-slate-500">Belum ada pengajuan izin.</p>';
        el.querySelectorAll('[data-iz-ok]').forEach(function (b) {
          b.onclick = async function () {
            var res = await API.call('izin.verify', { IzinID: b.getAttribute('data-iz-ok'), Status: 'Disetujui' });
            UI.toast(res.message, res.success ? 'success' : 'error'); loadI(); loadP();
          };
        });
      });
    }
    loadP(); loadI();
  }

  /* ==========================================================================
   * SCAN QR KARTU PELAJAR DENGAN KAMERA (BarcodeDetector / jsQR)
   * ========================================================================== */
  var _scan = { stream: null, timer: null, terakhir: {} };
  function hentikanScan() {
    if (_scan.timer) { clearInterval(_scan.timer); _scan.timer = null; }
    if (_scan.stream) { _scan.stream.getTracks().forEach(function (t) { t.stop(); }); _scan.stream = null; }
    var w = document.getElementById('scan-kamera-wrap');
    if (w) { w.classList.add('hidden'); w.classList.remove('flex'); }
  }
  async function mulaiScanKamera(onTercatat) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { UI.toast('Kamera tidak didukung di perangkat ini.', 'error'); return; }
    hentikanScan();
    var wrap = document.getElementById('scan-kamera-wrap');
    var video = document.getElementById('scan-video');
    var log = document.getElementById('scan-log');
    try {
      _scan.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch (e) { UI.toast('Izin kamera ditolak.', 'error'); return; }
    wrap.classList.remove('hidden'); wrap.classList.add('flex');
    video.srcObject = _scan.stream;
    try { await video.play(); } catch (e) {}
    document.getElementById('btn-scan-stop').onclick = hentikanScan;
    var detector = null;
    try { if ('BarcodeDetector' in global) detector = new global.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; }
    var canvas = document.createElement('canvas');
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    var sibuk = false;
    _scan.timer = setInterval(async function () {
      if (!document.body.contains(video)) { hentikanScan(); return; }
      if (sibuk || !video.videoWidth) return;
      sibuk = true;
      try {
        var kode = '';
        if (detector) {
          var hasil = await detector.detect(video);
          if (hasil && hasil[0]) kode = hasil[0].rawValue;
        } else if (global.jsQR) {
          var skala = Math.min(1, 640 / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * skala); canvas.height = Math.round(video.videoHeight * skala);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          var q = global.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          if (q) kode = q.data;
        }
        if (kode && (!_scan.terakhir[kode] || Date.now() - _scan.terakhir[kode] > 8000)) {
          _scan.terakhir[kode] = Date.now();
          if (navigator.vibrate) navigator.vibrate(80);
          var res = await API.call('presensi.catatSiswa', { NIS: kode, Status: 'Hadir', Metode: 'Scan QR' });
          var item = document.createElement('div');
          item.className = 'px-3 py-2 rounded-xl ' + (res.success ? 'bg-mint-surface text-on-mint-surface' : 'bg-danger-bg text-danger');
          item.textContent = new Date().toTimeString().slice(0, 8) + ' — ' + res.message;
          log.insertBefore(item, log.firstChild);
          while (log.children.length > 8) log.removeChild(log.lastChild);
          if (res.success && onTercatat) onTercatat();
        }
      } catch (e) {}
      sibuk = false;
    }, 300);
  }

  var _presGuruBulan = new Date().toISOString().slice(0, 7);
  function renderPresensiGuru(body) {
    var bisaKoreksi = Auth.hasRole(['BENDAHARA', 'KEPSEK', 'KEPALA_MADRASAH']);
    var lihatSemua = Auth.hasRole(['KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WAKA_KURIKULUM', 'BENDAHARA']);
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-4">' +
        '<div><h2 class="font-title font-bold text-base">Presensi Guru & Staf (GPS)</h2>' +
          '<p class="text-xs text-slate-500 max-w-2xl">Presensi pertama hari ini = masuk, presensi kedua = pulang. Jam mengajar (JP) dihitung otomatis dari Jadwal Pelajaran Anda hari ini dan dipakai untuk Honorarium.</p></div>' +
        '<button type="button" id="btn-guru-checkin" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">my_location</span><span>Presensi Sekarang</span></button>' +
      '</div>' +
      '<div class="sirfal-card p-5 flex flex-col gap-3">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<h3 class="font-title font-bold text-base">' + (lihatSemua ? 'Riwayat Presensi Guru & Staf' : 'Riwayat Presensi Saya') + '</h3>' +
          '<div class="flex flex-wrap items-center gap-2"><input id="pg-bulan" type="month" value="' + _presGuruBulan + '" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs">' +
          '<button type="button" id="pg-xlsx" class="btn-pill btn-mint text-xs min-h-[36px] px-3">Excel</button></div>' +
        '</div>' +
        '<div id="pg-ringkas" class="text-xs text-slate-600 dark:text-slate-300"></div>' +
        '<div id="pres-guru-tbl">Memuat...</div>' +
      '</div>';

    document.getElementById('btn-guru-checkin').onclick = function () {
      var btn = this;
      if (!navigator.geolocation) { UI.toast('Perangkat tidak mendukung GPS.', 'error'); return; }
      UI.withBusy(btn, function () {
        return new Promise(function (resolve) {
          navigator.geolocation.getCurrentPosition(async function (pos) {
            var res = await API.call('presensi.catatGuru', { lat: pos.coords.latitude, lng: pos.coords.longitude, Metode: 'GPS' });
            UI.toast(res.message, res.success ? 'success' : 'error');
            if (res.success) loadG();
            resolve();
          }, function () {
            // Tanpa lokasi asli, presensi TIDAK dikirim (versi lama memakai koordinat sekolah palsu)
            UI.toast('Aktifkan izin lokasi (GPS) di browser untuk presensi.', 'error');
            resolve();
          }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
        });
      });
    };

    var rowsNow = [];
    document.getElementById('pg-bulan').onchange = function (e) { _presGuruBulan = e.target.value; loadG(); };
    document.getElementById('pg-xlsx').onclick = function () {
      Exporter.exportExcel('presensi-guru-' + _presGuruBulan, 'Presensi Guru', rowsNow, [
        { key: 'Tanggal', label: 'Tanggal' }, { key: 'GuruID', label: 'Kode Pegawai' }, { key: 'NamaGuru', label: 'Nama' },
        { key: 'JamMasuk', label: 'Masuk' }, { key: 'JamPulang', label: 'Pulang' }, { key: 'JamMengajar', label: 'JP Mengajar' },
        { key: 'JarakMeter', label: 'Jarak (m)' }, { key: 'Status', label: 'Status' }]);
    };

    function loadG() {
      API.swr('presensi.list', { tipe: 'guru', bulan: _presGuruBulan }, function (rows) {
        rowsNow = rows || [];
        var totalJP = rowsNow.reduce(function (a, r) { return a + (Number(r.JamMengajar) || 0); }, 0);
        var ring = document.getElementById('pg-ringkas');
        if (ring) ring.innerHTML = '<span class="font-semibold">' + rowsNow.length + '</span> kehadiran • <span class="font-semibold">' + totalJP + ' JP</span> mengajar pada bulan ini';
        var el = document.getElementById('pres-guru-tbl');
        if (!el) return;
        var cols = [
          { key: 'Tanggal', label: 'Tanggal', mono: true },
          { key: 'NamaGuru', label: 'Nama Guru / Staf', bold: true },
          { key: 'JamMasuk', label: 'Masuk', mono: true },
          { key: 'JamPulang', label: 'Pulang', mono: true },
          { key: 'JamMengajar', label: 'JP Mengajar', mono: true, render: function (r) {
            var v = UI.esc(r.JamMengajar === '' || r.JamMengajar === undefined ? 0 : r.JamMengajar);
            return bisaKoreksi ? '<button type="button" data-jp="' + UI.esc(r.PresensiGuruID) + '" data-jpv="' + v + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-xs font-semibold">' + v + ' JP ✎</button>' : v + ' JP';
          } },
          { key: 'JarakMeter', label: 'Jarak (m)', mono: true },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
        ];
        el.innerHTML = UI.responsiveTable(rowsNow, cols);
        el.querySelectorAll('[data-jp]').forEach(function (b) {
          b.onclick = async function () {
            var baru = prompt('Koreksi jam mengajar (JP) untuk presensi ini:', b.getAttribute('data-jpv'));
            if (baru === null) return;
            var res = await API.call('presensi.ubahJam', { PresensiGuruID: b.getAttribute('data-jp'), JamMengajar: baru });
            UI.toast(res.message, res.success ? 'success' : 'error');
            if (res.success) loadG();
          };
        });
      });
    }
    loadG();
  }

  function renderBk(body) {
    var canBk = Auth.hasRole(['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN']);
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Catatan Pelanggaran & Level SP 1–3</h3><div id="bk-pel-tbl">Memuat...</div></div>' +
        (canBk ? '<div class="sirfal-card p-5 border-l-4 border-l-light-primary"><h3 class="font-title font-bold text-base mb-1">Catatan Konseling Rahasia (Akses Terbatas)</h3><p class="text-xs text-slate-500 mb-3">Hanya terlihat oleh Kepala Madrasah dan Waka Kesiswaan.</p><div id="bk-kon-tbl">Memuat...</div></div>' : '') +
      '</div>';

    API.swr('bk.list', {}, function (data) {
      var el1 = document.getElementById('bk-pel-tbl');
      if (el1) el1.innerHTML = UI.responsiveTable((data && data.pelanggaran) || [], [
        { key: 'Tanggal', label: 'Tanggal', mono: true },
        { key: 'NamaSiswa', label: 'Nama Siswa', bold: true },
        { key: 'Kelas', label: 'Kelas' },
        { key: 'Deskripsi', label: 'Pelanggaran' },
        { key: 'Poin', label: 'Poin', mono: true },
        { key: 'LevelSP', label: 'Status SP', render: function (r) { return UI.statusBadge(r.LevelSP); } }
      ]);
      var el2 = document.getElementById('bk-kon-tbl');
      if (el2) el2.innerHTML = UI.responsiveTable((data && data.konseling) || [], [
        { key: 'Tanggal', label: 'Tanggal', mono: true },
        { key: 'NamaSiswa', label: 'Nama Siswa', bold: true },
        { key: 'Topik', label: 'Topik Konseling' },
        { key: 'TindakLanjut', label: 'Tindak Lanjut' },
        { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
      ]);
    });
  }

  function renderRekapAbsensi(body) {
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-title font-bold text-lg">Rekapitulasi Absensi Siswa & Guru</h2><p class="text-xs text-slate-500">Unduh laporan rekap kehadiran dalam format Excel, Word, atau PDF.</p></div>' +
        '<div class="flex gap-2"><button type="button" id="rek-exp-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="rek-exp-pdf" class="btn-pill btn-primary text-xs">PDF</button></div></div>' +
        '<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">' +
          '<div><h3 class="font-semibold text-sm mb-2">Rekap Kehadiran Siswa</h3><div id="rek-siswa-tbl">Memuat...</div></div>' +
          '<div><h3 class="font-semibold text-sm mb-2">Rekap Kehadiran Guru & Staf</h3><div id="rek-guru-tbl">Memuat...</div></div>' +
        '</div>' +
      '</div>';

    var sRows = [], gRows = [];
    API.swr('presensi.list', { tipe: 'siswa' }, function (rows) {
      sRows = rows || [];
      var el = document.getElementById('rek-siswa-tbl');
      if (el) el.innerHTML = UI.responsiveTable(sRows, [
        { key: 'Tanggal', label: 'Tanggal', mono: true },
        { key: 'NamaSiswa', label: 'Siswa', bold: true },
        { key: 'NamaKelas', label: 'Kelas' },
        { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
      ]);
    });
    API.swr('presensi.list', { tipe: 'guru' }, function (rows) {
      gRows = rows || [];
      var el = document.getElementById('rek-guru-tbl');
      if (el) el.innerHTML = UI.responsiveTable(gRows, [
        { key: 'Tanggal', label: 'Tanggal', mono: true },
        { key: 'NamaGuru', label: 'Guru / Staf', bold: true },
        { key: 'JamMasuk', label: 'Masuk', mono: true },
        { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
      ]);
    });
    document.getElementById('rek-exp-xlsx').onclick = function () {
      Exporter.exportExcel('rekap-absensi-siswa', 'Presensi Siswa', sRows, [{ key: 'Tanggal', label: 'Tanggal' }, { key: 'NIS', label: 'NIS' }, { key: 'NamaSiswa', label: 'Nama Siswa' }, { key: 'NamaKelas', label: 'Kelas' }, { key: 'Status', label: 'Status' }]);
    };
    document.getElementById('rek-exp-pdf').onclick = function () {
      Exporter.exportTablePdf('rekap-absensi', 'Rekapitulasi Absensi Siswa', 'SIM-SIRFAL', sRows, [{ key: 'Tanggal', label: 'Tanggal' }, { key: 'NamaSiswa', label: 'Nama Siswa' }, { key: 'NamaKelas', label: 'Kelas' }, { key: 'JamMasuk', label: 'Jam' }, { key: 'Status', label: 'Status' }]);
    };
  }

  global.AkademikViews = {
    renderAkademik: renderAkademik,
    renderKesiswaan: renderKesiswaan,
    renderEkskulUtama: renderEkskulUtama,
    renderPresensiGuruUtama: renderPresensiGuruUtama,
    tabBar: tabBar
  };
})(window);
