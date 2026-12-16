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
  /**
   * v1.4: navigasi pill submenu dihapus — submenu dipilih dari menu samping
   * (atau laci menu di ponsel). Fungsi tetap ada agar pemanggil lama aman.
   */
  function tabBar() { return ''; }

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
    else if (active === 'cbt') BankSoalView.renderCbt(body);
    else if (active === 'nilai') renderNilai(body);
    else if (active === 'bank_soal') BankSoalView.renderBankSoal(body);
    else renderPerpustakaan(body);
  }

  /* ==========================================================================
   * JADWAL PELAJARAN PER AKUN (siswa: kelasnya; guru: jadwal mengajarnya)
   * ========================================================================== */
  var _jadwalMode = '';
  var _jadwalKelas = '';
  function renderJadwalSaya(body) {
    var u = API.getStoredUser() || {};
    var bisaPilihKelas = ['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN'].indexOf(u.role) > -1;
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
    var canSupervisi = Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM']);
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
      { key: 'NilaiTugas', label: 'Rata-rata Nilai Harian', mono: true },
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
            '<input required type="number" name="NilaiTugas" placeholder="Rata-rata Nilai Harian (0-100)" title="Rata-rata nilai ulangan harian" min="0" max="100" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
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
    var canApprove = Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN']);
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
    var canApprove = Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WALI_KELAS']);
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
        var res = await API.call('presensi.catatSiswa', { NIS: kode, Status: fd.get('Status'), Metode: /SRF[12]\./.test(kode) ? 'Scan QR' : fd.get('Metode') });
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
  /** Markup kamera pemindai (dipakai Presensi Siswa & Presensi Latihan Ekskul) */
  function scanWrapHtml(petunjuk) {
    return '<div id="scan-kamera-wrap" class="hidden flex-col sm:flex-row gap-3 items-start">' +
      '<div class="relative w-full sm:w-80 aspect-square rounded-2xl overflow-hidden bg-slate-900"><video id="scan-video" playsinline muted class="w-full h-full object-cover"></video><div class="absolute inset-8 border-2 border-white/80 rounded-2xl pointer-events-none"></div></div>' +
      '<div class="flex-1 flex flex-col gap-2"><p class="text-xs text-slate-500">' + UI.esc(petunjuk || 'Arahkan QR ke kamera.') + '</p><div id="scan-log" class="flex flex-col gap-1.5 text-xs"></div><button type="button" id="btn-scan-stop" class="btn-pill btn-outline text-xs self-start">Tutup Kamera</button></div>' +
    '</div>';
  }

  /**
   * Kamera pemindai QR. handler(kode) -> Promise<{success,message}>; bila kosong,
   * kode dikirim sebagai presensi siswa (QR kartu pelajar).
   */
  async function mulaiScanKamera(onTercatat, handler) {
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
    // v1.7.1: browser tanpa BarcodeDetector (iPhone, Firefox) memakai jsQR — pastikan termuat
    if (!detector && !(await MuatLib.jsqr())) UI.toast('Pemindai QR gagal dimuat. Periksa koneksi internet, atau gunakan Chrome Android.', 'error');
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
          var res = handler ? await handler(kode) : await API.call('presensi.catatSiswa', { NIS: kode, Status: 'Hadir', Metode: 'Scan QR' });
          if (res && res.berhenti) hentikanScan();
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
    var bisaKoreksi = Auth.hasRole(['BENDAHARA', 'KEPALA_MADRASAH']);
    var lihatSemua = Auth.hasRole(['KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WAKA_KURIKULUM', 'BENDAHARA']);
    // v1.8: titik koordinat, edit & hapus riwayat khusus akun admin (Superadmin)
    var adminPresensi = (API.getStoredUser() || {}).role === 'SUPERADMIN';
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-4">' +
        '<div><h2 class="font-title font-bold text-base">Presensi Guru & Staf</h2>' +
          '<p class="text-xs text-slate-500 max-w-2xl">Langkah: <b>1.</b> isi jam mengajar (JP) hari ini → <b>2.</b> foto selfie / verifikasi wajah → <b>3.</b> lokasi GPS. Presensi cukup <b>sekali sehari</b> (tanpa presensi pulang). JP yang tersimpan otomatis dihitung di Honorarium.</p>' +
          '<p id="pg-lokasi" class="text-[11px] text-slate-500 mt-1.5"></p></div>' +
        '<div class="flex flex-wrap gap-2">' +
          (adminPresensi ? '<button type="button" id="btn-pg-lokasi" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">pin_drop</span><span>Titik Koordinat & Radius</span></button>' : '') +
          '<button type="button" id="btn-guru-checkin" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">my_location</span><span>Presensi Sekarang</span></button>' +
        '</div>' +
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

    document.getElementById('btn-guru-checkin').onclick = function () { bukaAlurPresensiGuru(function () { loadG(); }); };
    var _lokasi = null;
    function tulisLokasi() {
      var el = document.getElementById('pg-lokasi');
      if (!el || !_lokasi) return;
      el.innerHTML = _lokasi.lat && _lokasi.lng
        ? '<span class="material-symbols-outlined text-sm align-middle">location_on</span> Titik madrasah <span class="font-mono">' + _lokasi.lat.toFixed(6) + ', ' + _lokasi.lng.toFixed(6) + '</span> • radius <b>' + _lokasi.radius + ' m</b>' +
          (_lokasi.gpsWajib ? (_lokasi.tolakLuarRadius ? ' • di luar radius ditolak' : ' • di luar radius tetap dicatat (ditandai)') : ' • GPS tidak wajib') +
          ' • <a target="_blank" rel="noopener" class="underline" href="https://www.google.com/maps?q=' + _lokasi.lat + ',' + _lokasi.lng + '">lihat peta</a>'
        : '<span class="text-warning font-semibold">Titik koordinat madrasah belum diatur.</span>';
    }
    API.call('presensi.lokasi', {}).then(function (r) { if (r && r.success) { _lokasi = r.data; tulisLokasi(); } });
    var btnLok = document.getElementById('btn-pg-lokasi');
    if (btnLok) btnLok.onclick = function () { bukaFormLokasi(_lokasi || {}, function (baru) { _lokasi = baru; tulisLokasi(); }); };

    var rowsNow = [];
    document.getElementById('pg-bulan').onchange = function (e) { _presGuruBulan = e.target.value; loadG(); };
    document.getElementById('pg-xlsx').onclick = function () {
      Exporter.exportExcel('presensi-guru-' + _presGuruBulan, 'Presensi Guru', rowsNow, [
        { key: 'Tanggal', label: 'Tanggal' }, { key: 'GuruID', label: 'Kode Pegawai' }, { key: 'NamaGuru', label: 'Nama' },
        { key: 'JamMasuk', label: 'Jam Presensi' }, { key: 'JamMengajar', label: 'JP Mengajar' },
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
          { key: 'JamMasuk', label: 'Jam', mono: true },
          { key: 'JamMengajar', label: 'JP Mengajar', mono: true, render: function (r) {
            var v = UI.esc(r.JamMengajar === '' || r.JamMengajar === undefined ? 0 : r.JamMengajar);
            return bisaKoreksi ? '<button type="button" data-jp="' + UI.esc(r.PresensiGuruID) + '" data-jpv="' + v + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-xs font-semibold">' + v + ' JP ✎</button>' : v + ' JP';
          } },
          { key: 'JarakMeter', label: 'Jarak (m)', mono: true },
          { key: 'Metode', label: 'Verifikasi', render: function (r) {
            var w = /Wajah: ([^•(]+)/.exec(String(r.Keterangan || ''));
            return '<span class="inline-flex items-center gap-1">' + UI.esc(r.Metode || '-') + (w ? ' ' + UI.statusBadge(w[1].trim() === 'Cocok' ? 'Disetujui' : 'Perlu Perbaikan') : '') +
              (r.SelfieDriveID ? ' <button type="button" data-selfie="' + UI.esc(r.SelfieDriveID) + '" class="px-2 py-0.5 rounded-full bg-info-bg text-info text-[11px] font-semibold">Foto</button>' : '') + '</span>';
          } },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
        ];
        if (adminPresensi) cols.push({ key: '_aksi', label: 'Aksi', render: function (r) {
          return '<div class="flex gap-1"><button type="button" data-pg-edit="' + UI.esc(r.PresensiGuruID) + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-[11px] font-semibold">Edit</button>' +
            '<button type="button" data-pg-hapus="' + UI.esc(r.PresensiGuruID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">Hapus</button></div>';
        } });
        el.innerHTML = UI.responsiveTable(rowsNow, cols);
        el.querySelectorAll('[data-pg-edit]').forEach(function (b) {
          b.onclick = function () {
            var r = rowsNow.filter(function (x) { return x.PresensiGuruID === b.getAttribute('data-pg-edit'); })[0];
            if (r) bukaFormEditPresensiGuru(r, loadG);
          };
        });
        el.querySelectorAll('[data-pg-hapus]').forEach(function (b) {
          b.onclick = async function () {
            var r = rowsNow.filter(function (x) { return x.PresensiGuruID === b.getAttribute('data-pg-hapus'); })[0];
            if (!r) return;
            var alasan = prompt('Hapus presensi ' + r.NamaGuru + ' tanggal ' + r.Tanggal + '?\nTulis alasan penghapusan:');
            if (alasan === null) return;
            var res = await API.call('presensi.guruHapus', { PresensiGuruID: r.PresensiGuruID, alasan: alasan });
            UI.toast(res.message, res.success ? 'success' : 'error');
            if (res.success) loadG();
          };
        });
        el.querySelectorAll('[data-selfie]').forEach(function (b) { b.onclick = function () { UI.lihatBerkas(b.getAttribute('data-selfie'), 'Foto Presensi'); }; });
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

  /** Jarak dua titik GPS (meter, rumus haversine) — sama dengan perhitungan server */
  function jarakMeter(lat1, lng1, lat2, lng2) {
    var R = 6371000, rad = Math.PI / 180;
    var dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  /** v1.8: pengaturan titik koordinat & radius presensi guru (Superadmin) */
  function bukaFormLokasi(lok, onSimpan) {
    var cek = function (id, label, nyala, ket) {
      return '<label class="flex items-start gap-2 text-xs"><input type="checkbox" id="' + id + '" class="rounded mt-0.5" ' + (nyala ? 'checked' : '') + '><span><b>' + label + '</b><br><span class="text-slate-500">' + ket + '</span></span></label>';
    };
    var INP = 'rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm font-mono';
    UI.openModal('Titik Koordinat & Radius Presensi',
      '<form id="f-lokasi" class="flex flex-col gap-4">' +
        '<p class="text-xs text-slate-500">Guru & staf hanya bisa presensi bila berada di dalam radius dari titik ini. Paling mudah: buka menu ini <b>di halaman madrasah</b> lalu klik <b>Pakai Lokasi Saya Sekarang</b>. Bisa juga salin koordinat dari Google Maps (klik kanan titik → angka koordinat).</p>' +
        '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
          '<label class="flex flex-col gap-1 text-xs font-semibold">Latitude<input name="lat" required class="' + INP + '" value="' + UI.esc(lok.lat || '') + '" placeholder="-6.651234"></label>' +
          '<label class="flex flex-col gap-1 text-xs font-semibold">Longitude<input name="lng" required class="' + INP + '" value="' + UI.esc(lok.lng || '') + '" placeholder="106.829876"></label>' +
          '<label class="flex flex-col gap-1 text-xs font-semibold">Radius (meter)<input name="radius" type="number" min="10" max="5000" required class="' + INP + '" value="' + UI.esc(lok.radius || 100) + '"></label>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-2"><button type="button" id="lok-gps" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">my_location</span>Pakai Lokasi Saya Sekarang</button>' +
          '<a id="lok-peta" target="_blank" rel="noopener" class="text-xs underline text-info">Cek di Google Maps</a><span id="lok-info" class="text-[11px] text-slate-500"></span></div>' +
        '<div class="flex flex-col gap-2.5 p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2">' +
          cek('lok-wajib', 'Wajib GPS', lok.gpsWajib !== false, 'Presensi harus mengirim lokasi GPS.') +
          cek('lok-tolak', 'Tolak presensi di luar radius', lok.tolakLuarRadius !== false, 'Bila dimatikan, presensi di luar radius tetap dicatat dengan status "Di Luar Radius". Status Izin/Sakit/Dinas Luar selalu boleh.') +
          cek('lok-selfie', 'Wajib foto selfie', lok.selfie !== false, 'Selfie / verifikasi wajah sebelum presensi.') +
        '</div>' +
        '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
      '</form>');
    var f = document.getElementById('f-lokasi');
    var peta = function () { document.getElementById('lok-peta').href = 'https://www.google.com/maps?q=' + encodeURIComponent(f.lat.value + ',' + f.lng.value); };
    f.lat.oninput = f.lng.oninput = peta; peta();
    document.getElementById('lok-gps').onclick = function () {
      var info = document.getElementById('lok-info');
      if (!navigator.geolocation) { UI.toast('Perangkat tidak mendukung GPS.', 'error'); return; }
      info.textContent = 'Mengambil lokasi...';
      navigator.geolocation.getCurrentPosition(function (pos) {
        f.lat.value = pos.coords.latitude.toFixed(6); f.lng.value = pos.coords.longitude.toFixed(6); peta();
        info.textContent = 'Akurasi ±' + Math.round(pos.coords.accuracy) + ' m' + (pos.coords.accuracy > 50 ? ' — kurang akurat, coba di luar ruangan.' : '');
      }, function () { info.textContent = 'Izin lokasi ditolak / GPS mati.'; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    };
    f.onsubmit = async function (e) {
      e.preventDefault();
      var btn = f.querySelector('[type=submit]');
      await UI.withBusy(btn, async function () {
        var res = await API.call('presensi.lokasiSave', {
          lat: f.lat.value.trim(), lng: f.lng.value.trim(), radius: f.radius.value,
          gpsWajib: document.getElementById('lok-wajib').checked, tolakLuarRadius: document.getElementById('lok-tolak').checked, selfie: document.getElementById('lok-selfie').checked
        });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); onSimpan(res.data); }
      });
    };
  }

  /** v1.8: edit satu catatan presensi guru (Superadmin) */
  function bukaFormEditPresensiGuru(r, onSimpan) {
    var INP = 'rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm';
    var STATUS = ['Hadir', 'Di Luar Radius', 'Izin', 'Sakit', 'Dinas Luar', 'Alpa'];
    UI.openModal('Edit Presensi — ' + r.NamaGuru,
      '<form id="f-edit-pg" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        '<label class="flex flex-col gap-1 text-xs font-semibold">Tanggal<input name="Tanggal" type="date" required class="' + INP + '" value="' + UI.esc(r.Tanggal) + '"></label>' +
        '<label class="flex flex-col gap-1 text-xs font-semibold">Jam presensi<input name="JamMasuk" type="time" required class="' + INP + '" value="' + UI.esc(r.JamMasuk || '07:00') + '"></label>' +
        '<label class="flex flex-col gap-1 text-xs font-semibold">Status<select name="Status" class="' + INP + '">' + STATUS.map(function (s) { return '<option ' + (s === r.Status ? 'selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
        '<label class="flex flex-col gap-1 text-xs font-semibold">JP mengajar<input name="JamMengajar" type="number" min="0" max="16" step="0.5" class="' + INP + '" value="' + UI.esc(r.JamMengajar === '' || r.JamMengajar === undefined ? 0 : r.JamMengajar) + '"></label>' +
        '<label class="flex flex-col gap-1 text-xs font-semibold sm:col-span-2">Keterangan<textarea name="Keterangan" rows="2" class="' + INP + '">' + UI.esc(r.Keterangan || '') + '</textarea></label>' +
        '<p class="text-[11px] text-slate-500 sm:col-span-2">Status Izin / Sakit / Alpa otomatis membuat JP = 0. Perubahan tercatat di log audit.</p>' +
        '<div class="flex justify-end gap-2 sm:col-span-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Perubahan</button></div>' +
      '</form>');
    var f = document.getElementById('f-edit-pg');
    f.onsubmit = async function (e) {
      e.preventDefault();
      await UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('presensi.guruEdit', { PresensiGuruID: r.PresensiGuruID, Tanggal: f.Tanggal.value, JamMasuk: f.JamMasuk.value, Status: f.Status.value, JamMengajar: f.JamMengajar.value, Keterangan: f.Keterangan.value });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); onSimpan(); }
      });
    };
  }

  /* ==========================================================================
   * ALUR PRESENSI GURU: JP manual -> selfie / pengenalan wajah -> GPS
   * ========================================================================== */
  var FACE_CDN = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1/dist/face-api.js';
  var FACE_MODEL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1/model/';
  var AMBANG_WAJAH = 0.55; // jarak descriptor; makin kecil makin mirip
  var _face = { siap: null };
  var _selfie = { stream: null };

  function muatScript(src) {
    return new Promise(function (ok, gagal) {
      var sc = document.createElement('script');
      sc.src = src; sc.async = true; sc.crossOrigin = 'anonymous';
      sc.onload = ok; sc.onerror = function () { gagal(new Error('Gagal memuat ' + src)); };
      document.head.appendChild(sc);
    });
  }
  /** Muat face-api + model sekali saja (±7 MB, disimpan cache browser) */
  function siapkanWajah() {
    if (_face.siap) return _face.siap;
    _face.siap = (global.faceapi ? Promise.resolve() : muatScript(FACE_CDN)).then(function () {
      var fa = global.faceapi;
      return Promise.all([
        fa.nets.tinyFaceDetector.loadFromUri(FACE_MODEL),
        fa.nets.faceLandmark68Net.loadFromUri(FACE_MODEL),
        fa.nets.faceRecognitionNet.loadFromUri(FACE_MODEL)
      ]);
    }).catch(function (e) { _face.siap = null; throw e; });
    return _face.siap;
  }
  async function descriptorDari(el) {
    var fa = global.faceapi;
    var det = await fa.detectSingleFace(el, new fa.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 })).withFaceLandmarks().withFaceDescriptor();
    return det ? det.descriptor : null;
  }
  function gambarDariUrl(url) {
    return new Promise(function (ok, gagal) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = gagal; im.src = url; });
  }
  function hentikanSelfie() {
    if (_selfie.stream) { _selfie.stream.getTracks().forEach(function (t) { t.stop(); }); _selfie.stream = null; }
  }

  async function bukaAlurPresensiGuru(onSelesai) {
    UI.openModal('Presensi Guru & Staf', '<p class="text-sm text-slate-500 py-8 text-center">Memuat data presensi hari ini...</p>');
    var res = await API.call('presensi.guruInfo', { denganFoto: true });
    if (!res.success) { UI.closeModal(); UI.toast(res.message, 'error'); return; }
    var info = res.data;
    var p = info.presensi;
    // v1.8: presensi cukup sekali sehari (tanpa presensi pulang)
    if (p) { UI.closeModal(); UI.toast('Anda sudah presensi hari ini pukul ' + p.JamMasuk + ' (' + (p.Status || 'Hadir') + ').', 'warning'); return; }
    var lok = info.lokasi || {};
    var jpAwal = info.jpJadwal;
    var st = { jp: jpAwal, selfie: '', wajahStatus: '', wajahJarak: '' };

    var langkah = function (n, aktif, judul) {
      return '<div class="flex items-center gap-2 ' + (aktif ? 'text-light-primary dark:text-dark-primary' : 'text-slate-400') + '"><span class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ' + (aktif ? 'bg-light-primary text-white' : 'bg-slate-200 dark:bg-white/10') + '">' + n + '</span><span class="text-xs font-semibold">' + judul + '</span></div>';
    };
    var kepala = function (n) {
      return '<div class="flex flex-wrap items-center gap-3 mb-4">' + langkah(1, n === 1, 'Jam Mengajar') + '<span class="text-slate-300">›</span>' + langkah(2, n === 2, 'Selfie / Wajah') + '<span class="text-slate-300">›</span>' + langkah(3, n === 3, 'Lokasi & Kirim') + '</div>';
    };
    var root = function () { return document.querySelector('#modal-root [role=dialog] > div:last-child'); };

    function langkah1() {
      root().innerHTML = kepala(1) +
        '<div class="flex flex-col gap-4">' +
          '<div class="p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2">' +
            '<p class="text-xs font-semibold mb-1">' + UI.esc(info.NamaGuru) + ' • ' + UI.esc(info.hari) + ' • Presensi hari ini</p>' +
            (info.jadwal.length ? '<ul class="text-xs text-slate-600 dark:text-slate-300 flex flex-col gap-0.5">' + info.jadwal.map(function (j) { return '<li class="font-mono">' + UI.esc(j.JamMulai) + '–' + UI.esc(j.JamSelesai) + ' <span class="font-sans">' + UI.esc(j.NamaMapel) + ' • ' + UI.esc(j.NamaKelas) + '</span></li>'; }).join('') + '</ul><p class="text-[11px] text-slate-500 mt-1">Saran dari jadwal: <b>' + info.jpJadwal + ' JP</b></p>' : '<p class="text-xs text-slate-500">Tidak ada jadwal mengajar hari ini. Isi 0 bila tidak mengajar.</p>') +
          '</div>' +
          '<label class="flex flex-col gap-1.5"><span class="text-sm font-semibold">Jumlah jam mengajar hari ini (JP)</span>' +
            '<div class="flex items-center gap-2"><button type="button" id="jp-min" class="w-11 h-11 rounded-full border border-slate-300 dark:border-white/20 text-lg font-bold">−</button>' +
            '<input id="jp-input" type="number" min="0" max="16" step="0.5" value="' + st.jp + '" class="w-24 text-center rounded-xl border-slate-300 dark:bg-dark-surface-2 text-lg font-bold font-mono">' +
            '<button type="button" id="jp-plus" class="w-11 h-11 rounded-full border border-slate-300 dark:border-white/20 text-lg font-bold">+</button><span class="text-sm text-slate-500">JP</span></div>' +
            '<span class="text-[11px] text-slate-500">Diisi manual oleh guru. Nilai ini dipakai untuk menghitung Honorarium.</span></label>' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="button" id="jp-lanjut" class="btn-pill btn-primary text-xs">Lanjut: Foto Selfie</button></div>' +
        '</div>';
      var inp = document.getElementById('jp-input');
      var ubah = function (d) { var v = Math.min(16, Math.max(0, (Number(inp.value) || 0) + d)); inp.value = v; };
      document.getElementById('jp-min').onclick = function () { ubah(-1); };
      document.getElementById('jp-plus').onclick = function () { ubah(1); };
      document.getElementById('jp-lanjut').onclick = function () {
        var v = Number(inp.value);
        if (isNaN(v) || v < 0 || v > 16 || Math.round(v * 2) !== v * 2) { UI.toast('JP harus 0–16 (boleh kelipatan 0,5).', 'error'); return; }
        st.jp = v; langkah2();
      };
    }

    async function langkah2() {
      root().innerHTML = kepala(2) +
        '<div class="flex flex-col gap-3">' +
          '<div class="relative w-full max-w-sm mx-auto aspect-[3/4] rounded-3xl overflow-hidden bg-slate-900">' +
            '<video id="sf-video" playsinline muted class="w-full h-full object-cover -scale-x-100"></video>' +
            '<img id="sf-hasil" alt="Selfie" class="hidden absolute inset-0 w-full h-full object-cover">' +
            '<div class="absolute inset-x-10 top-10 bottom-16 border-2 border-white/70 rounded-[45%] pointer-events-none"></div>' +
          '</div>' +
          '<p id="sf-status" class="text-xs text-center text-slate-500">' + (info.adaFotoProfil ? 'Memuat pengenalan wajah...' : 'Foto profil belum ada, presensi memakai selfie saja.') + '</p>' +
          '<div class="flex flex-wrap justify-between gap-2">' +
            '<button type="button" id="sf-kembali" class="btn-pill btn-outline text-xs">Kembali</button>' +
            '<div class="flex gap-2"><button type="button" id="sf-ulang" class="btn-pill btn-outline text-xs hidden">Ulangi</button>' +
            '<button type="button" id="sf-ambil" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">photo_camera</span>Ambil Foto</button>' +
            '<button type="button" id="sf-lanjut" class="btn-pill btn-primary text-xs hidden">Lanjut: Lokasi</button></div>' +
          '</div>' +
        '</div>';
      var video = document.getElementById('sf-video');
      var stat = document.getElementById('sf-status');
      document.getElementById('sf-kembali').onclick = function () { hentikanSelfie(); langkah1(); };
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { stat.textContent = 'Kamera tidak didukung perangkat ini.'; return; }
      try {
        _selfie.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 } }, audio: false });
      } catch (e) { stat.textContent = 'Izin kamera ditolak. Aktifkan kamera di pengaturan browser.'; return; }
      video.srcObject = _selfie.stream;
      try { await video.play(); } catch (e) {}

      var profilDesc = null;
      if (info.adaFotoProfil && info.fotoProfil) {
        siapkanWajah().then(async function () {
          profilDesc = await descriptorDari(await gambarDariUrl(info.fotoProfil));
          if (document.body.contains(stat) && !st.selfie) stat.textContent = profilDesc ? 'Pengenalan wajah siap. Posisikan wajah di dalam bingkai.' : 'Wajah pada foto profil tidak terdeteksi, presensi memakai selfie saja.';
        }).catch(function () { if (document.body.contains(stat)) stat.textContent = 'Pengenalan wajah tidak tersedia (offline). Presensi memakai selfie saja.'; });
      }

      document.getElementById('sf-ambil').onclick = async function () {
        if (!video.videoWidth) return;
        var cv = document.createElement('canvas');
        var skala = Math.min(1, 640 / video.videoWidth);
        cv.width = Math.round(video.videoWidth * skala); cv.height = Math.round(video.videoHeight * skala);
        var ctx = cv.getContext('2d');
        ctx.translate(cv.width, 0); ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, cv.width, cv.height);
        st.selfie = cv.toDataURL('image/jpeg', 0.8);
        st.wajahStatus = ''; st.wajahJarak = '';
        var img = document.getElementById('sf-hasil');
        img.src = st.selfie; img.classList.remove('hidden');
        document.getElementById('sf-ambil').classList.add('hidden');
        document.getElementById('sf-ulang').classList.remove('hidden');
        var lanjut = document.getElementById('sf-lanjut');
        if (profilDesc && global.faceapi) {
          stat.textContent = 'Mencocokkan wajah...';
          var d = await descriptorDari(cv);
          if (!d) { st.wajahStatus = 'Tidak Terdeteksi'; stat.innerHTML = '<span class="text-danger font-semibold">Wajah tidak terdeteksi.</span> Ulangi dengan cahaya cukup, atau lanjut (ditandai untuk diperiksa).'; }
          else {
            var jarak = global.faceapi.euclideanDistance(d, profilDesc);
            st.wajahJarak = jarak.toFixed(2);
            st.wajahStatus = jarak <= AMBANG_WAJAH ? 'Cocok' : 'Tidak Cocok';
            var persen = Math.max(0, Math.round((1 - jarak) * 100));
            stat.innerHTML = st.wajahStatus === 'Cocok'
              ? '<span class="text-emerald-700 dark:text-emerald-400 font-semibold">✓ Wajah cocok dengan foto profil (' + persen + '%).</span>'
              : '<span class="text-danger font-semibold">Wajah kurang cocok (' + persen + '%).</span> Ulangi, atau lanjut (ditandai untuk diperiksa).';
          }
        } else {
          stat.textContent = 'Selfie siap.';
        }
        lanjut.classList.remove('hidden');
      };
      document.getElementById('sf-ulang').onclick = function () {
        st.selfie = ''; st.wajahStatus = '';
        document.getElementById('sf-hasil').classList.add('hidden');
        document.getElementById('sf-ambil').classList.remove('hidden');
        document.getElementById('sf-ulang').classList.add('hidden');
        document.getElementById('sf-lanjut').classList.add('hidden');
        stat.textContent = 'Posisikan wajah di dalam bingkai.';
      };
      document.getElementById('sf-lanjut').onclick = function () { hentikanSelfie(); langkah3(); };
    }

    function langkah3() {
      root().innerHTML = kepala(3) +
        '<div class="flex flex-col gap-4">' +
          '<div class="flex items-center gap-4">' +
            (st.selfie ? '<img src="' + st.selfie + '" alt="Selfie" class="w-20 h-24 rounded-2xl object-cover">' : '') +
            '<div class="text-sm flex flex-col gap-1"><p><b>' + st.jp + ' JP</b> mengajar • presensi hari ini</p>' +
            '<p class="text-xs text-slate-500">Verifikasi: ' + (st.wajahStatus ? 'Face ID — ' + UI.esc(st.wajahStatus) : 'Selfie') + '</p>' +
            '<p id="gps-status" class="text-xs text-slate-500">Lokasi belum diambil.</p></div>' +
          '</div>' +
          '<div class="flex justify-between gap-2"><button type="button" id="g-kembali" class="btn-pill btn-outline text-xs">Kembali</button>' +
          '<button type="button" id="g-kirim" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">my_location</span>Ambil Lokasi & Kirim</button></div>' +
        '</div>';
      document.getElementById('g-kembali').onclick = function () { langkah2(); };
      var btn = document.getElementById('g-kirim');
      btn.onclick = function () {
        if (!navigator.geolocation) { UI.toast('Perangkat tidak mendukung GPS.', 'error'); return; }
        UI.withBusy(btn, function () {
          return new Promise(function (resolve) {
            navigator.geolocation.getCurrentPosition(async function (pos) {
              var gs = document.getElementById('gps-status');
              var jarakKe = lok.lat && lok.lng ? jarakMeter(pos.coords.latitude, pos.coords.longitude, lok.lat, lok.lng) : null;
              if (gs) gs.innerHTML = 'Lokasi: ' + pos.coords.latitude.toFixed(5) + ', ' + pos.coords.longitude.toFixed(5) + ' (±' + Math.round(pos.coords.accuracy) + ' m)' +
                (jarakKe !== null ? '<br>Jarak ke madrasah: <b class="' + (jarakKe > lok.radius ? 'text-danger' : 'text-emerald-700') + '">' + Math.round(jarakKe) + ' m</b> (batas ' + lok.radius + ' m)' : '');
              var r = await API.call('presensi.catatGuru', {
                lat: pos.coords.latitude, lng: pos.coords.longitude, JamMengajar: st.jp,
                selfieBase64: st.selfie, wajahStatus: st.wajahStatus, wajahJarak: st.wajahJarak
              });
              UI.toast(r.message, r.success ? 'success' : 'error');
              if (r.success) { UI.closeModal(); if (onSelesai) onSelesai(); }
              resolve();
            }, function () { UI.toast('Aktifkan izin lokasi (GPS) di browser untuk presensi.', 'error'); resolve(); },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
          });
        });
      };
    }

    langkah1();
    // Matikan kamera bila jendela ditutup
    var obs = new MutationObserver(function () { if (!document.getElementById('sf-video') && !document.getElementById('jp-input') && !document.getElementById('g-kirim')) { hentikanSelfie(); obs.disconnect(); } });
    obs.observe(document.getElementById('modal-root'), { childList: true, subtree: true });
  }

  function renderBk(body) {
    var canBk = Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN']);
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
    renderEkskulJurnal: renderEkskul,
    mulaiScanKamera: mulaiScanKamera,
    hentikanScan: hentikanScan,
    scanWrapHtml: scanWrapHtml,
    renderPresensiGuruUtama: renderPresensiGuruUtama,
    tabBar: tabBar
  };
})(window);
