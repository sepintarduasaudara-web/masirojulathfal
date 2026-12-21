/**
 * master.js — Master Data MAS Sirojul Athfal (Superadmin & Kepala Madrasah)
 * - Data Siswa & Kartu Pelajar: Tempat, Tanggal Lahir (satu kolom), Aktif/Nonaktif, foto profil,
 *   desain kartu depan & belakang, cetak kartu JPG ber-QR presensi
 * - Data Guru & Staf: Tempat, Tanggal Lahir, mapel dari submenu Mata Pelajaran, Akun Guru + Jabatan Tambahan,
 *   Aktif/Nonaktif, foto profil
 * - Kelas: wali kelas dari Data Guru & Staf, jumlah siswa otomatis dari Data Siswa
 * - Mata Pelajaran (KKM/KKTP), Jadwal Pelajaran, Tahun Akademik
 * - Reset Akun (Superadmin): akun guru/siswa, akun superadmin & akun darurat
 * - QR siswa (NIS, NISN, Nama, TTL) = QR yang sama di kartu pelajar
 * Semua submenu (kecuali Reset Akun) mendukung Template & Impor Excel serta ekspor Excel/PDF.
 */
(function (global) {
  'use strict';

  var _search = '';
  var _rows = [];
  var _entitasAktif = '';
  var _guruTerbaru = null, _kelasTerbaru = null;

  /** Muat ulang data boot (guru, kelas, mapel) di latar agar semua form memakai data terbaru */
  function segarkanBoot() {
    API.call('app.boot', {}, { force: true }).then(function (r) {
      if (r && r.success && r.data) { global.App.bootData = r.data; }
    }).catch(function () {});
  }

  /** Perbarui tabel dari server di latar (setelah simpan/hapus) tanpa layar "Memuat" */
  function segarkanDaftar(activeDef, canEdit, container) {
    var id = activeDef.id;
    API.call('master.list', { entity: id }, { force: true }).then(function (r) {
      if (r && r.success && Array.isArray(r.data) && _entitasAktif === id) {
        _rows = r.data;
        if (document.getElementById('master-table-wrap')) paintTable(activeDef, canEdit, container);
      }
    }).catch(function () {});
  }

  /** Form kelas memakai daftar guru & kelas paling baru (wali kelas tersinkron Data Guru & Staf) */
  function bukaForm(activeDef, existing, onSaved) {
    if (activeDef.id !== 'kelas') { openFormModal(activeDef, existing, onSaved); return; }
    UI.openModal('Kelas', '<p class="text-sm text-slate-500 py-8 text-center">Memuat daftar guru & staf terbaru...</p>');
    Promise.all([
      API.call('master.list', { entity: 'guru' }, { force: true }),
      API.call('master.list', { entity: 'kelas' }, { force: true })
    ]).then(function (hasil) {
      _guruTerbaru = hasil[0] && hasil[0].success ? hasil[0].data : null;
      _kelasTerbaru = hasil[1] && hasil[1].success ? hasil[1].data : null;
      if (_guruTerbaru && global.App.bootData) global.App.bootData.guru = _guruTerbaru;
      UI.closeModal();
      openFormModal(activeDef, existing, onSaved);
    }, function () { UI.closeModal(); openFormModal(activeDef, existing, onSaved); });
  }
  var _modeSiswa = 'data';   // data | desain | qr | cetak
  var _modeJadwal = 'tampil'; // v1.13: tampil (jadwal profesional) | data (kelola)
  var _jadwalKelasMaster = '';
  var _filterKelas = '';
  var _filterStatus = '';

  var JABATAN = [
    { kode: '', nama: '— Tidak ada (hanya Akun Guru) —' },
    { kode: 'KEPALA_MADRASAH', nama: 'Kepala Madrasah' },
    { kode: 'GURU_PIKET', nama: 'Guru Piket' },
    { kode: 'WAKA_KURIKULUM', nama: 'Waka Kurikulum' },
    { kode: 'WAKA_KESISWAAN', nama: 'Waka Kesiswaan' },
    { kode: 'BENDAHARA', nama: 'Bendahara' },
    { kode: 'WALI_KELAS', nama: 'Wali Kelas' },
    { kode: 'PEMBINA_OSIS', nama: 'Pembina OSIS' },
    { kode: 'PEMBINA_EKSKUL', nama: 'Pembina Ekstrakurikuler' },
    { kode: 'SUPERADMIN', nama: 'Superadmin (pengelola aplikasi)' }
  ];

  /* ---------- v1.13.4 Kata sandi aktif (khusus Superadmin) ---------- */
  var _sandiTerbuka = {};   // RefID -> { status, sandi } — hanya di memori, hilang saat halaman dimuat ulang
  function selSandi(id, statusAkun) {
    if (statusAkun !== 'Aktif') return '<span class="text-[11px] text-slate-400 whitespace-nowrap">Belum aktivasi</span>';
    var x = _sandiTerbuka[id];
    if (!x) return '<span class="inline-flex items-center gap-1.5 whitespace-nowrap"><span class="font-mono tracking-widest text-slate-400">••••••••</span>' +
      '<button type="button" data-sandi-lihat="' + UI.esc(id) + '" title="Lihat kata sandi" class="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 inline-flex items-center justify-center"><span class="material-symbols-outlined text-base">visibility</span></button></span>';
    if (x.status === 'ada') return '<span class="inline-flex items-center gap-1.5 whitespace-nowrap"><span class="font-mono font-bold text-sm select-all" data-sandi-nilai>' + UI.esc(x.sandi) + '</span>' +
      '<button type="button" data-sandi-salin="' + UI.esc(id) + '" title="Salin" class="w-7 h-7 rounded-full bg-mint-surface text-on-mint-surface inline-flex items-center justify-center"><span class="material-symbols-outlined text-base">content_copy</span></button>' +
      '<button type="button" data-sandi-tutup="' + UI.esc(id) + '" title="Sembunyikan" class="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 inline-flex items-center justify-center"><span class="material-symbols-outlined text-base">visibility_off</span></button></span>';
    if (x.status === 'belum-aktivasi') return '<span class="text-[11px] text-slate-400">Belum aktivasi</span>';
    return '<span class="text-[11px] text-amber-700 dark:text-amber-300 leading-tight block max-w-[190px]">Belum tercatat (sandi dibuat sebelum v1.13.4). Buat sandi baru di <b>Reset Akun Login</b> agar bisa ditampilkan.</span>';
  }
  function pasangSandi(wrap, idsHalaman, gambarUlang) {
    var buka = function (ids, btn) {
      ids = ids.filter(function (id) { return !_sandiTerbuka[id]; });
      if (!ids.length) { gambarUlang(); return; }
      UI.withBusy(btn, async function () {
        var res = await API.call('akun.sandiLihat', { refIds: ids.slice(0, 200) }, { force: true });
        if (!res || !res.success) { UI.toast(res ? res.message : 'Gagal memuat kata sandi', 'error'); return; }
        res.data.rows.forEach(function (x) { _sandiTerbuka[x.RefID] = x; });
        gambarUlang();
      });
    };
    wrap.querySelectorAll('[data-sandi-lihat]').forEach(function (b) { b.onclick = function () { buka([b.getAttribute('data-sandi-lihat')], b); }; });
    wrap.querySelectorAll('[data-sandi-semua]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); buka(idsHalaman, b); }; });
    wrap.querySelectorAll('[data-sandi-tutup]').forEach(function (b) { b.onclick = function () { delete _sandiTerbuka[b.getAttribute('data-sandi-tutup')]; gambarUlang(); }; });
    wrap.querySelectorAll('[data-sandi-salin]').forEach(function (b) {
      b.onclick = function () {
        var x = _sandiTerbuka[b.getAttribute('data-sandi-salin')]; if (!x) return;
        var ok = function () { UI.toast('Kata sandi disalin.', 'success'); };
        try { navigator.clipboard.writeText(x.sandi).then(ok, function () { UI.toast('Salin manual: ' + x.sandi, 'info'); }); } catch (e) { UI.toast('Salin manual: ' + x.sandi, 'info'); }
      };
    });
  }

  function badgeStatus(r) { return UI.statusBadge(r.Status === 'Nonaktif' ? 'Nonaktif' : 'Aktif'); }
  function tglIndo(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    var b = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return m ? parseInt(m[3], 10) + ' ' + b[parseInt(m[2], 10) - 1] + ' ' + m[1] : (iso || '-');
  }
  function kolomFoto(r) {
    return r.FotoDriveID
      ? '<button type="button" data-foto="' + UI.esc(r.FotoDriveID) + '" title="Lihat foto" class="w-9 h-9 rounded-full bg-mint-surface text-on-mint-surface flex items-center justify-center"><span class="material-symbols-outlined text-base">photo_camera</span></button>'
      : '<span class="w-9 h-9 rounded-full bg-slate-100 dark:bg-dark-surface-3 text-slate-400 flex items-center justify-center" title="Belum ada foto"><span class="material-symbols-outlined text-base">person</span></span>';
  }

  /** Tempat & tanggal lahir digabung satu kolom: "Bogor, 17 Januari 2010" */
  function ttl(r) {
    var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    var m = String(r.TanggalLahir || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    var t = String(r.TempatLahir || '').trim(), d = m ? parseInt(m[3], 10) + ' ' + BLN[parseInt(m[2], 10) - 1] + ' ' + m[1] : String(r.TanggalLahir || '');
    return t && d ? t + ', ' + d : (t || d || '-');
  }

  var TABS = [
    {
      id: 'siswa',
      label: 'Data Siswa & Kartu Pelajar',
      pk: 'SiswaID',
      templateSample: { NIS: '20260101', NISN: '0130001112', NamaLengkap: 'Contoh Siswa Baru', JenisKelamin: 'L', TempatLahir: 'Bogor', TanggalLahir: '2010-01-17', KelasID: 'KLS-0001', NoWAWali: '081234567890', NamaWali: 'Nama Orang Tua', EmailWali: '', Alamat: 'Cinagara, Caringin', TarifSPP: '', Status: 'Aktif' },
      cols: [
        { key: 'FotoDriveID', label: 'Foto', render: kolomFoto, noExport: true },
        { key: 'NIS', label: 'NIS', mono: true },
        { key: 'NISN', label: 'NISN', mono: true },
        { key: 'NamaLengkap', label: 'Nama Lengkap', bold: true },
        { key: 'JenisKelamin', label: 'L/P' },
        { key: 'TTL', label: 'Tempat, Tanggal Lahir', exportValue: ttl, render: function (r) { return '<span class="whitespace-nowrap">' + UI.esc(ttl(r)) + '</span>'; } },
        { key: 'NamaKelas', label: 'Kelas' },
        { key: 'NoWAWali', label: 'WA Wali', mono: true },
        { key: 'Status', label: 'Status', render: badgeStatus }
      ]
    },
    {
      id: 'guru',
      label: 'Data Guru & Staf',
      pk: 'GuruID',
      templateSample: { GuruID: '', NUPTK: '', NamaLengkap: 'Ustadz Contoh, S.Pd.', TempatLahir: 'Bogor', TanggalLahir: '1990-05-12', JabatanTambahan: 'WALI_KELAS', MapelAmpu: 'Matematika', NoWA: '081234567891', Email: 'guru@sirojulathfal.sch.id', Status: 'Aktif' },
      cols: [
        { key: 'FotoDriveID', label: 'Foto', render: kolomFoto, noExport: true },
        { key: 'GuruID', label: 'Kode Pegawai', mono: true },
        { key: 'NamaLengkap', label: 'Nama Lengkap', bold: true },
        { key: 'TTL', label: 'Tempat, Tanggal Lahir', exportValue: ttl, render: function (r) { return '<span class="whitespace-nowrap">' + UI.esc(ttl(r)) + '</span>'; } },
        { key: 'AkunLogin', label: 'Akun Guru', render: function (r) {
          return '<span class="text-xs font-semibold">Guru</span> ' + UI.statusBadge(r.StatusAkun === 'Aktif' ? 'Aktif' : 'Menunggu');
        } },
        { key: 'JabatanLabel', label: 'Jabatan' },
        { key: 'MapelAmpu', label: 'Mata Pelajaran' },
        { key: 'NoWA', label: 'No. WA', mono: true },
        { key: 'Rekening', label: 'Rekening Bank', exportValue: function (r) { return r.NoRekening ? (r.Bank || '') + ' ' + r.NoRekening + ' a.n. ' + (r.NamaRekening || '') : ''; }, render: function (r) {
          if (r.NoRekening === undefined && r.Bank === undefined) return '<span class="text-xs text-slate-400">—</span>';
          return r.NoRekening ? '<span class="text-xs leading-tight block"><b>' + UI.esc(r.Bank || '-') + '</b><br><span class="font-mono">' + UI.esc(r.NoRekening) + '</span><br><span class="text-slate-500">a.n. ' + UI.esc(r.NamaRekening || '-') + '</span></span>' : '<span class="text-xs text-warning font-semibold">Belum diisi</span>';
        } },
        { key: 'Status', label: 'Status', render: badgeStatus }
      ]
    },
    {
      id: 'kelas',
      label: 'Kelas',
      pk: 'KelasID',
      templateSample: { NamaKelas: 'X-B', Tingkat: '10', WaliKelasID: 'GRU-0003', Ruangan: 'R.102' },
      cols: [
        { key: 'KelasID', label: 'ID', mono: true },
        { key: 'NamaKelas', label: 'Nama Kelas', bold: true },
        { key: 'Tingkat', label: 'Tingkat' },
        { key: 'NamaWaliKelas', label: 'Wali Kelas', render: function (r) { return r.NamaWaliKelas ? UI.esc(r.NamaWaliKelas) : '<span class="text-xs text-warning font-semibold">Belum ada</span>'; } },
        { key: 'Ruangan', label: 'Ruangan' },
        { key: 'Kapasitas', label: 'Jumlah Siswa', mono: true, render: function (r) { return '<span class="font-bold">' + UI.esc(r.Kapasitas || 0) + '</span> siswa'; } }
      ]
    },
    {
      id: 'mapel',
      label: 'Mata Pelajaran',
      pk: 'MapelID',
      templateSample: { KodeMapel: 'AQD', NamaMapel: 'Aqidah Akhlak', Kelompok: 'PAI', KKM: 78, JamPerMinggu: 2 },
      cols: [
        { key: 'KodeMapel', label: 'Kode', mono: true },
        { key: 'NamaMapel', label: 'Mata Pelajaran', bold: true },
        { key: 'Kelompok', label: 'Kelompok' },
        { key: 'KKM', label: 'KKM/KKTP', mono: true },
        { key: 'JamPerMinggu', label: 'JP/Minggu', mono: true }
      ]
    },
    {
      id: 'jadwal',
      label: 'Jadwal Pelajaran',
      pk: 'JadwalID',
      templateSample: { Hari: 'Rabu', JamMulai: '07:30', JamSelesai: '09:00', KelasID: 'KLS-0001', MapelID: 'MPL-0002', GuruID: 'GRU-0001', Ruangan: 'R.101' },
      cols: [
        { key: 'Hari', label: 'Hari', bold: true },
        { key: 'JamMulai', label: 'Mulai', mono: true },
        { key: 'JamSelesai', label: 'Selesai', mono: true },
        { key: 'NamaKelas', label: 'Kelas' },
        { key: 'NamaMapel', label: 'Mapel' },
        { key: 'NamaGuru', label: 'Guru' },
        { key: 'Ruangan', label: 'Ruang' }
      ]
    },
    {
      id: 'tahun_akademik',
      label: 'Tahun Akademik',
      pk: 'TahunAkademikID',
      templateSample: { NamaTahun: '2027/2028', Semester: 'Ganjil', TanggalMulai: '2027-07-12', TanggalSelesai: '2027-12-18', Aktif: 'Tidak' },
      cols: [
        { key: 'NamaTahun', label: 'Tahun Akademik', bold: true, mono: true },
        { key: 'Semester', label: 'Semester' },
        { key: 'TanggalMulai', label: 'Mulai', render: function (r) { return UI.esc(tglIndo(r.TanggalMulai)); } },
        { key: 'TanggalSelesai', label: 'Selesai', render: function (r) { return UI.esc(tglIndo(r.TanggalSelesai)); } },
        { key: 'Aktif', label: 'Status', render: function (r) { return r.Aktif === 'Ya' ? UI.statusBadge('Aktif') : '<span class="text-xs text-slate-400">Tidak aktif</span>'; } }
      ]
    },
    { id: 'reset', label: 'Reset Akun', pk: 'RefID', cols: [] }
  ];

  function render(container, subTab) {
    var bolehTab = Auth.subTabs('master').map(function (t) { return t.id; });
    if (subTab === 'kenaikan' && bolehTab.indexOf('kenaikan') > -1) {
      container.innerHTML = '<div class="flex flex-col gap-5 view-enter"><div id="kenaikan-body"></div></div>';
      renderKenaikan(document.getElementById('kenaikan-body'));
      return;
    }
    var tabs = TABS.filter(function (t) { return bolehTab.indexOf(t.id) > -1; });
    if (!tabs.length) { container.innerHTML = '<p class="text-sm text-slate-500">Master Data tidak tersedia untuk peran ini.</p>'; return; }
    var activeId = tabs.some(function (t) { return t.id === subTab; }) ? subTab : tabs[0].id;
    var activeDef = tabs.filter(function (t) { return t.id === activeId; })[0];
    var canEdit = Auth.hasRole(['KEPALA_MADRASAH']);

    // v1.4: tanpa pill submenu — cukup judul halaman (submenu dipilih dari menu samping)
    var tabBar = '<span></span>'; // judul halaman sudah tampil di kepala aplikasi

    if (activeId === 'reset') {
      container.innerHTML = '<div class="flex flex-col gap-5 view-enter">' + tabBar + '<div id="reset-body"></div></div>';
      renderReset(document.getElementById('reset-body'));
      return;
    }

    if (activeId === 'jadwal') {
      var segJadwal = '<div class="flex flex-wrap gap-5 border-b border-slate-200 dark:border-white/10">' +
        [['tampil', 'Tampilan Jadwal', 'calendar_view_week'], ['data', 'Kelola Data Jadwal', 'table_rows']].map(function (m) {
          return '<button type="button" data-mode-jadwal="' + m[0] + '" class="-mb-px pb-2.5 pt-1 border-b-2 text-sm font-semibold flex items-center gap-1.5 ' + (_modeJadwal === m[0] ? 'border-light-primary text-light-primary' : 'border-transparent text-slate-500 hover:text-slate-800') + '"><span class="material-symbols-outlined text-lg">' + m[2] + '</span>' + m[1] + '</button>';
        }).join('') + '</div>';
      if (_modeJadwal === 'tampil') {
        var kls = (App.bootData && App.bootData.kelas) || [];
        container.innerHTML = '<div class="flex flex-col gap-5 view-enter">' + segJadwal +
          '<div class="sirfal-card p-5 flex flex-col gap-4"><div class="flex flex-wrap items-center justify-between gap-3">' +
            '<div class="flex items-center gap-3"><span class="w-11 h-11 rounded-2xl bg-light-primary text-white flex items-center justify-center"><span class="material-symbols-outlined">calendar_month</span></span><div><h2 class="font-title font-bold text-lg leading-tight">Jadwal Pelajaran</h2><p id="mjdw-info" class="text-xs text-slate-500">Memuat...</p></div></div>' +
            '<select id="mjdw-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><option value="">Semua kelas</option>' + kls.map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '"' + (_jadwalKelasMaster === k.KelasID ? ' selected' : '') + '>Kelas ' + UI.esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' +
          '</div><div id="mjdw-isi" class="flex flex-col gap-4"><div class="h-40 rounded-2xl bg-light-surface-low dark:bg-white/5 animate-pulse"></div></div></div></div>';
        container.querySelectorAll('[data-mode-jadwal]').forEach(function (b) { b.onclick = function () { _modeJadwal = b.getAttribute('data-mode-jadwal'); render(container, 'jadwal'); }; });
        var muatJ = function () {
          API.swr('jadwal.saya', _jadwalKelasMaster ? { kelasId: _jadwalKelasMaster } : { mode: 'semua' }, function (d) {
            var isi = document.getElementById('mjdw-isi'); if (!isi) return;
            var rows = (d && d.rows) || [];
            var inf = document.getElementById('mjdw-info'); if (inf) inf.textContent = (_jadwalKelasMaster ? 'Kelas ' + ((kls.filter(function (k) { return k.KelasID === _jadwalKelasMaster; })[0] || {}).NamaKelas || '') : 'Semua kelas') + ' • ' + rows.length + ' jam pelajaran per minggu';
            if (global.JadwalTampil) JadwalTampil.render(isi, rows, _jadwalKelasMaster ? 'Jadwal kelas terpilih' : 'Semua jadwal', { kelasDipilih: _jadwalKelasMaster });
          });
        };
        document.getElementById('mjdw-kelas').onchange = function () { _jadwalKelasMaster = this.value; muatJ(); };
        muatJ();
        return;
      }
    }
    var modeSiswa = activeId === 'siswa' ? _modeSiswa : 'data';
    var segSiswa = activeId === 'siswa'
      ? '<div class="flex flex-wrap gap-5 border-b border-slate-200 dark:border-white/10">' +
          [['data', 'Data Siswa', 'table_rows'], ['desain', 'Desain Kartu Pelajar', 'palette'], ['qr', 'QR Siswa', 'qr_code_2'], ['cetak', 'Cetak Kartu (JPG)', 'print']].map(function (m) {
            return '<button type="button" data-mode-siswa="' + m[0] + '" class="-mb-px pb-2.5 pt-1 border-b-2 text-sm font-semibold flex items-center gap-1.5 ' + (modeSiswa === m[0] ? 'border-light-primary text-light-primary dark:text-dark-primary dark:border-dark-primary' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white') + '"><span class="material-symbols-outlined text-base">' + m[2] + '</span>' + m[1] + '</button>';
          }).join('') +
        '</div>'
      : '';

    if (activeId === 'siswa' && modeSiswa !== 'data') {
      container.innerHTML = '<div class="flex flex-col gap-5 view-enter">' + tabBar + segSiswa + '<div id="kartu-body"></div></div>';
      bindModeSiswa(container);
      if (modeSiswa === 'desain') KartuView.renderDesain(document.getElementById('kartu-body'));
      else if (modeSiswa === 'qr') KartuView.renderQr(document.getElementById('kartu-body'));
      else KartuView.renderCetak(document.getElementById('kartu-body'), _pilihanCetak);
      _pilihanCetak = null;
      return;
    }

    var kelas = (App.bootData && App.bootData.kelas) || [];
    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' + (activeId === 'jadwal' ? segJadwal : '') +
        '<div class="flex flex-wrap items-center justify-between gap-3">' + tabBar +
          (canEdit ?
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" id="btn-master-tpl" class="btn-pill btn-outline text-xs min-h-[40px] px-3.5"><span class="material-symbols-outlined text-base">download</span><span>Template Excel</span></button>' +
              '<label class="btn-pill btn-mint text-xs min-h-[40px] px-3.5 cursor-pointer"><span class="material-symbols-outlined text-base">upload_file</span><span>Impor Excel</span><input id="inp-import-master" type="file" accept=".xlsx,.xls,.csv" class="hidden"></label>' +
              '<button type="button" id="btn-master-add" class="btn-pill btn-primary text-xs min-h-[40px] px-4"><span class="material-symbols-outlined text-base">add</span><span>Tambah</span></button>' +
            '</div>' : '') +
        '</div>' +
        segSiswa +
        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-3">' +
            '<div class="flex flex-wrap items-center gap-2 flex-1">' +
              '<div class="relative flex-1 min-w-[200px] max-w-md">' +
                '<span class="material-symbols-outlined text-lg text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">search</span>' +
                '<input id="master-search" value="' + UI.esc(_search) + '" type="search" placeholder="Cari di ' + UI.esc(activeDef.label) + '..." class="w-full pl-10 pr-4 py-2 rounded-full border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm">' +
              '</div>' +
              (activeId === 'siswa' ? '<select id="m-f-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><option value="">Semua kelas</option>' + kelas.map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '" ' + (_filterKelas === k.KelasID ? 'selected' : '') + '>' + UI.esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' : '') +
              (activeId === 'siswa' || activeId === 'guru' ? '<select id="m-f-status" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><option value="">Aktif & Nonaktif</option><option value="Aktif" ' + (_filterStatus === 'Aktif' ? 'selected' : '') + '>Aktif</option><option value="Nonaktif" ' + (_filterStatus === 'Nonaktif' ? 'selected' : '') + '>Nonaktif</option></select>' : '') +
            '</div>' +
            '<div class="flex gap-2">' +
              (activeId === 'siswa' && ['SUPERADMIN', 'KEPALA_MADRASAH'].indexOf((API.getStoredUser() || {}).role) > -1 ? '<button type="button" id="m-pindah-kelas" class="btn-pill btn-outline text-xs min-h-[40px] px-4"><span class="material-symbols-outlined text-base">move_up</span><span>Pindah / Koreksi Kelas</span></button>' : '') +
              (activeId === 'siswa' ? '<button type="button" id="m-qr-semua" class="btn-pill btn-outline text-xs min-h-[40px] px-4"><span class="material-symbols-outlined text-base">qr_code_2</span><span>QR Semua Siswa</span></button>' : '') +
              '<button type="button" id="m-exp-xlsx" class="btn-pill btn-mint text-xs min-h-[40px] px-4">Ekspor Excel</button>' +
              '<button type="button" id="m-exp-pdf" class="btn-pill btn-outline text-xs min-h-[40px] px-4">PDF</button>' +
            '</div>' +
          '</div>' +
          (activeId === 'kelas' ? '<p class="text-xs text-slate-500">Wali kelas dipilih dari Data Guru & Staf. Jumlah siswa terisi otomatis dari Data Siswa yang berstatus Aktif.</p>' : '') +
          (activeId === 'guru' ? '<p class="text-xs text-slate-500">Setiap guru/staf memiliki <b>Akun Guru</b> (login dengan Kode Pegawai) dan bisa diberi satu <b>Jabatan Tambahan</b>. Jabatan otomatis tersedia di menu "Masuk Sebagai" setelah login.</p>' : '') +
          '<div id="master-table-wrap"><p class="text-sm text-slate-500 py-6 text-center">Memuat data...</p></div>' +
        '</div>' +
      '</div>';

    if (activeId === 'siswa') bindModeSiswa(container);
    if (activeId === 'jadwal') container.querySelectorAll('[data-mode-jadwal]').forEach(function (b) { b.onclick = function () { _modeJadwal = b.getAttribute('data-mode-jadwal'); render(container, 'jadwal'); }; });
    var bq = document.getElementById('m-qr-semua');
    if (bq) bq.onclick = function () { _modeSiswa = 'qr'; render(container, 'siswa'); };
    var bpk = document.getElementById('m-pindah-kelas');
    if (bpk) bpk.onclick = function () { modalPindahKelas(kelas, function () { render(container, 'siswa'); }); };
    // v1.6: pencarian ditunda sejenak agar tetap ringan pada ratusan data
    var tundaCari = null;
    document.getElementById('master-search').oninput = function (e) {
      var nilai = e.target.value;
      clearTimeout(tundaCari);
      tundaCari = setTimeout(function () { _search = nilai; _hal = 1; paintTable(activeDef, canEdit, container); }, 220);
    };
    var fk = document.getElementById('m-f-kelas');
    if (fk) fk.onchange = function (e) { _filterKelas = e.target.value; _hal = 1; paintTable(activeDef, canEdit, container); };
    var fs = document.getElementById('m-f-status');
    if (fs) fs.onchange = function (e) { _filterStatus = e.target.value; _hal = 1; paintTable(activeDef, canEdit, container); };

    var btnAdd = document.getElementById('btn-master-add');
    if (btnAdd) btnAdd.onclick = function () { bukaForm(activeDef, null, function () { paintTable(activeDef, canEdit, container); segarkanDaftar(activeDef, canEdit, container); }); };
    var btnTpl = document.getElementById('btn-master-tpl');
    if (btnTpl) btnTpl.onclick = function () { downloadTemplateExcel(activeDef); };
    var imp = document.getElementById('inp-import-master');
    if (imp) imp.onchange = function (e) {
      var berkas = e.target.files[0]; e.target.value = '';
      handleImportExcel(activeDef, berkas, function () { segarkanDaftar(activeDef, canEdit, container); segarkanBoot(); });
    };

    if (_entitasAktif !== activeId) _hal = 1;
    _entitasAktif = activeId;
    API.swr('master.list', { entity: activeId }, function (data) {
      _rows = Array.isArray(data) ? data : [];
      paintTable(activeDef, canEdit, container);
    });
  }

  var _pilihanCetak = null;
  var _hal = 1;
  var _perHal = 50;
  try { _perHal = Number(localStorage.getItem('sirfal_master_perhal')) || 50; } catch (e) {}
  function bindModeSiswa(container) {
    container.querySelectorAll('[data-mode-siswa]').forEach(function (b) {
      b.onclick = function () { _modeSiswa = b.getAttribute('data-mode-siswa'); render(container, 'siswa'); };
    });
  }

  function getFiltered(activeDef) {
    var rows = _rows;
    if (activeDef.id === 'siswa' && _filterKelas) rows = rows.filter(function (r) { return r.KelasID === _filterKelas; });
    if ((activeDef.id === 'siswa' || activeDef.id === 'guru') && _filterStatus) rows = rows.filter(function (r) { return (r.Status === 'Nonaktif' ? 'Nonaktif' : 'Aktif') === _filterStatus; });
    if (!_search) return rows;
    var q = _search.toLowerCase();
    return rows.filter(function (r) {
      return Object.keys(r).some(function (k) { return String(r[k]).toLowerCase().indexOf(q) > -1; });
    });
  }

  function paintTable(activeDef, canEdit, container) {
    var wrap = document.getElementById('master-table-wrap');
    if (!wrap) return;
    var filtered = getFiltered(activeDef);
    var cols = activeDef.cols.slice();

    if (activeDef.id === 'siswa') {
      cols.push({
        key: '_kartu', label: 'Kartu',
        render: function (r) {
          return '<div class="flex gap-1">' +
            '<button type="button" data-qr-siswa="' + UI.esc(r.SiswaID) + '" title="QR siswa (NIS, NISN, Nama, TTL)" class="px-2.5 py-1 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1"><span class="material-symbols-outlined text-sm">qr_code_2</span>QR</button>' +
            '<button type="button" data-kartu-pelajar="' + UI.esc(r.SiswaID) + '" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Pelajar</button>' +
            '<button type="button" data-kartu-ujian="' + UI.esc(r.SiswaID) + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-xs font-semibold">Ujian</button>' +
          '</div>';
        }
      });
    }

    if (canEdit) {
      cols.push({
        key: '_aksi', label: 'Aksi',
        render: function (r) {
          var id = r[activeDef.pk];
          if (activeDef.id === 'tahun_akademik' && r.Aktif !== 'Ya') {
            return '<div class="flex flex-wrap gap-1"><button type="button" data-aktifkan-ta="' + UI.esc(id) + '" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Jadikan Aktif</button>' +
              '<button type="button" data-edit-id="' + UI.esc(id) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-xs font-semibold">Edit</button>' +
              '<button type="button" data-del-id="' + UI.esc(id) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button></div>';
          }
          var status = (activeDef.id === 'siswa' || activeDef.id === 'guru')
            ? '<button type="button" data-status-id="' + UI.esc(id) + '" class="px-2.5 py-1 rounded-full ' + (r.Status === 'Nonaktif' ? 'bg-mint-surface text-on-mint-surface' : 'bg-slate-100 text-slate-700 dark:bg-dark-surface-3 dark:text-slate-200') + ' text-xs font-semibold">' + (r.Status === 'Nonaktif' ? 'Aktifkan' : 'Nonaktifkan') + '</button>'
            : '';
          return '<div class="flex flex-wrap gap-1">' + status +
            '<button type="button" data-edit-id="' + UI.esc(id) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-xs font-semibold">Edit</button>' +
            '<button type="button" data-del-id="' + UI.esc(id) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button>' +
          '</div>';
        }
      });
    }

    // v1.13.4: kolom Kata Sandi aktif — HANYA untuk akun Superadmin (dibuka per akun, tercatat di Audit Log)
    var superadmin = (API.getStoredUser() || {}).role === 'SUPERADMIN';
    if (superadmin && (activeDef.id === 'siswa' || activeDef.id === 'guru')) {
      // diletakkan di samping status akun (guru) / nama (siswa) agar langsung terlihat tanpa menggeser tabel
      var acuan = activeDef.id === 'guru' ? 'AkunLogin' : 'NamaLengkap';
      var posSandi = cols.map(function (c) { return c.key; }).indexOf(acuan);
      posSandi = posSandi > -1 ? posSandi + 1 : cols.length;
      cols.splice(posSandi, 0, { key: '_sandi', label: 'Kata Sandi', noExport: true,
        labelHtml: '<span class="inline-flex items-center gap-1">Kata Sandi <button type="button" data-sandi-semua title="Tampilkan kata sandi semua akun di halaman ini" class="w-6 h-6 rounded-full bg-mint-surface text-on-mint-surface inline-flex items-center justify-center"><span class="material-symbols-outlined text-sm">visibility</span></button></span>',
        render: function (r) { return selSandi(r[activeDef.pk], r.StatusAkun); } });
    }

    // v1.6: tabel berhalaman — ratusan siswa/guru tetap ringan, semua data dapat dibuka
    var total = filtered.length;
    var nHal = Math.max(1, Math.ceil(total / _perHal));
    if (_hal > nHal) _hal = nHal;
    var mulai = (_hal - 1) * _perHal;
    var tampil = filtered.slice(mulai, mulai + _perHal);
    cols.unshift({ key: '_no', label: 'No', mono: true, noExport: true, render: function (r) { return String(mulai + tampil.indexOf(r) + 1); } });
    var tombolHal = function (h, isi, aktif, mati) {
      return '<button type="button" ' + (mati ? 'disabled' : 'data-hal="' + h + '"') + ' class="min-w-[34px] h-[34px] px-2 rounded-full text-xs font-semibold ' +
        (aktif ? 'bg-light-primary text-white dark:bg-dark-primary dark:text-slate-900' : 'bg-slate-100 text-slate-700 dark:bg-dark-surface-3 dark:text-slate-200') + (mati ? ' opacity-40' : '') + '">' + isi + '</button>';
    };
    var daftarHal = [];
    for (var h = 1; h <= nHal; h++) {
      if (h === 1 || h === nHal || Math.abs(h - _hal) <= 1) daftarHal.push(h);
      else if (daftarHal[daftarHal.length - 1] !== '…') daftarHal.push('…');
    }
    var pager = nHal > 1
      ? '<div class="flex flex-wrap items-center justify-center gap-1.5 pt-3">' +
          tombolHal(_hal - 1, '‹', false, _hal === 1) +
          daftarHal.map(function (x) { return x === '…' ? '<span class="px-1 text-xs text-slate-400">…</span>' : tombolHal(x, x, x === _hal, false); }).join('') +
          tombolHal(_hal + 1, '›', false, _hal === nHal) +
        '</div>'
      : '';
    wrap.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-slate-500">' +
        '<span id="m-info-hal">' + (total ? 'Menampilkan <b>' + (mulai + 1) + '–' + (mulai + tampil.length) + '</b> dari <b>' + total + '</b> data' + (total !== _rows.length ? ' (total ' + _rows.length + ')' : '') : '0 data') + '</span>' +
        '<label class="flex items-center gap-1.5">Baris per halaman <select id="m-perhal" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1">' +
          [25, 50, 100, 200].map(function (n) { return '<option ' + (n === _perHal ? 'selected' : '') + '>' + n + '</option>'; }).join('') +
        '</select></label>' +
      '</div>' +
      UI.responsiveTable(tampil, cols, { limit: _perHal }) + pager;
    wrap.querySelectorAll('[data-hal]').forEach(function (b) {
      b.onclick = function () {
        _hal = Number(b.getAttribute('data-hal'));
        paintTable(activeDef, canEdit, container);
        var w = document.getElementById('master-table-wrap');
        if (w && w.scrollIntoView) w.scrollIntoView({ block: 'start', behavior: 'smooth' });
      };
    });
    document.getElementById('m-perhal').onchange = function (e) {
      _perHal = Number(e.target.value) || 50; _hal = 1;
      try { localStorage.setItem('sirfal_master_perhal', String(_perHal)); } catch (er) {}
      paintTable(activeDef, canEdit, container);
    };

    wrap.querySelectorAll('[data-foto]').forEach(function (b) {
      b.onclick = function () { UI.lihatBerkas(b.getAttribute('data-foto'), 'Foto Profil'); };
    });
    if (superadmin) pasangSandi(wrap, tampil.filter(function (r) { return r.StatusAkun === 'Aktif'; }).map(function (r) { return r[activeDef.pk]; }), function () { paintTable(activeDef, canEdit, container); });
    wrap.querySelectorAll('[data-kartu-pelajar]').forEach(function (btn) {
      btn.onclick = function () {
        _modeSiswa = 'cetak';
        _pilihanCetak = [btn.getAttribute('data-kartu-pelajar')];
        render(container, 'siswa');
      };
    });
    wrap.querySelectorAll('[data-qr-siswa]').forEach(function (btn) {
      btn.onclick = function () { tampilkanQrSiswa(btn.getAttribute('data-qr-siswa')); };
    });
    wrap.querySelectorAll('[data-aktifkan-ta]').forEach(function (btn) {
      btn.onclick = async function () {
        var item = _rows.filter(function (x) { return x.TahunAkademikID === btn.getAttribute('data-aktifkan-ta'); })[0];
        if (!item || !global.confirm('Jadikan ' + item.NamaTahun + ' semester ' + item.Semester + ' sebagai tahun akademik aktif?')) return;
        await UI.withBusy(btn, async function () {
          var res = await API.call('master.save', { entity: 'tahun_akademik', row: Object.assign({}, item, { Aktif: 'Ya' }) });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { API.invalidate(); render(container, 'tahun_akademik'); }
        });
      };
    });
    wrap.querySelectorAll('[data-kartu-ujian]').forEach(function (btn) {
      btn.onclick = function () {
        var s = _rows.filter(function (x) { return x.SiswaID === btn.getAttribute('data-kartu-ujian'); })[0];
        if (s) Exporter.printKartuSiswaPdf(s, 'ujian');
      };
    });
    wrap.querySelectorAll('[data-status-id]').forEach(function (btn) {
      btn.onclick = async function () {
        var id = btn.getAttribute('data-status-id');
        var item = _rows.filter(function (x) { return String(x[activeDef.pk]) === id; })[0];
        if (!item) return;
        var baru = item.Status === 'Nonaktif' ? 'Aktif' : 'Nonaktif';
        if (!global.confirm('Ubah status ' + (item.NamaLengkap || id) + ' menjadi ' + baru + '?' + (baru === 'Nonaktif' ? '\nAkun ini tidak akan bisa login.' : ''))) return;
        var row = Object.assign({}, item, { Status: baru });
        var res = await API.call('master.save', { entity: activeDef.id, row: row });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) render(container, activeDef.id);
      };
    });
    wrap.querySelectorAll('[data-edit-id]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-edit-id');
        var item = _rows.filter(function (x) { return String(x[activeDef.pk]) === id; })[0];
        if (item) bukaForm(activeDef, item, function () { paintTable(activeDef, canEdit, container); segarkanDaftar(activeDef, canEdit, container); });
      };
    });
    wrap.querySelectorAll('[data-del-id]').forEach(function (btn) {
      btn.onclick = async function () {
        var id = btn.getAttribute('data-del-id');
        if (!global.confirm('Yakin menghapus data ' + id + '? Data yang sudah dihapus tidak bisa dikembalikan.')) return;
        var res = await API.call('master.delete', { entity: activeDef.id, id: id });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) {
          _rows = _rows.filter(function (x) { return String(x[activeDef.pk]) !== String(id); });
          paintTable(activeDef, canEdit, container);
          segarkanDaftar(activeDef, canEdit, container);
          if (['kelas', 'guru', 'mapel', 'tahun_akademik'].indexOf(activeDef.id) > -1) segarkanBoot();
        }
      };
    });

    var colsExp = activeDef.cols.filter(function (c) { return !c.noExport; }).map(function (c) { return { key: c.key, label: c.label }; });
    filtered = filtered.map(function (r) { return r.TempatLahir !== undefined || r.TanggalLahir !== undefined ? Object.assign({}, r, { TTL: ttl(r) }) : r; });
    if (activeDef.id === 'guru') colsExp = colsExp.map(function (c) { return c.key === 'AkunLogin' ? { key: 'StatusAkun', label: 'Akun Guru' } : c; });
    document.getElementById('m-exp-xlsx').onclick = function () { Exporter.exportExcel('master-' + activeDef.id, activeDef.label, filtered, colsExp); };
    document.getElementById('m-exp-pdf').onclick = function () { Exporter.exportTablePdf('master-' + activeDef.id, activeDef.label, 'Total: ' + filtered.length + ' data', filtered, colsExp); };
  }

  /* ==========================================================================
   * v1.6 TEMPLATE EXCEL: judul kolom mudah dibaca + petunjuk + daftar kelas/jabatan/mapel.
   * Judul boleh ditulis bebas; server mengenali sinonimnya (Nama Siswa, L/P, TTL, dll.).
   * ========================================================================== */
  var TEMPLATE_KOLOM = {
    siswa: {
      judul: ['NIS', 'NISN', 'Nama Lengkap', 'Jenis Kelamin (L/P)', 'Tempat Lahir', 'Tanggal Lahir (DD-MM-YYYY)', 'Kelas', 'No WA Wali', 'Nama Wali', 'Email Wali', 'Alamat', 'Tarif SPP', 'Status (Aktif/Nonaktif)'],
      contoh: function (kls) {
        return [
          ['20260101', '0130001112', 'Contoh Siswa Satu', 'L', 'Bogor', '17-01-2010', kls[0] || 'X-A', '081234567890', 'Nama Orang Tua', '', 'Cinagara, Caringin', '350000', 'Aktif'],
          ['20260102', '0130001113', 'Contoh Siswa Dua', 'P', 'Sukabumi', '05-03-2010', kls[1] || kls[0] || 'X-A', '081234567891', 'Nama Orang Tua', '', 'Caringin', '', 'Aktif']
        ];
      }
    },
    guru: {
      judul: ['Kode Pegawai (kosongkan untuk data baru)', 'NUPTK', 'Nama Lengkap', 'Tempat Lahir', 'Tanggal Lahir (DD-MM-YYYY)', 'Jabatan Tambahan', 'Mata Pelajaran', 'No WA', 'Email', 'Status (Aktif/Nonaktif)', 'Bank', 'Nomor Rekening', 'Nama Pemilik Rekening'],
      contoh: function () {
        return [
          ['', '', 'Ustadz Contoh, S.Pd.', 'Bogor', '12-05-1990', 'Wali Kelas', 'Matematika', '081234567891', 'guru@sirojulathfal.sch.id', 'Aktif', 'BSI', '7123456789', 'Ustadz Contoh'],
          ['', '', 'Staf Tata Usaha', 'Bogor', '01-08-1995', '', '', '081234567892', '', 'Aktif', '', '', '']
        ];
      }
    }
  };

  function downloadTemplateExcel(activeDef) {
    if (!global.XLSX) { MuatLib.xlsx(); UI.toast('Library Excel sedang dimuat...', 'warning'); return; }
    var boot = App.bootData || {};
    var wb = XLSX.utils.book_new();
    var tk = TEMPLATE_KOLOM[activeDef.id];
    var ws;
    if (tk) {
      var kls = (boot.kelas || []).map(function (k) { return k.NamaKelas; });
      var aoa = [tk.judul].concat(tk.contoh(kls));
      ws = XLSX.utils.aoa_to_sheet(aoa);
      // Semua isian disimpan sebagai teks agar nol di depan NISN / No WA tidak hilang
      Object.keys(ws).forEach(function (ref) { if (ref.charAt(0) !== '!') { ws[ref].t = 's'; ws[ref].v = String(ws[ref].v); ws[ref].z = '@'; } });
      ws['!cols'] = tk.judul.map(function (j) { return { wch: Math.max(12, Math.min(34, j.length + 2)) }; });
    } else {
      ws = XLSX.utils.json_to_sheet([activeDef.templateSample]);
    }
    XLSX.utils.book_append_sheet(wb, ws, activeDef.id.toUpperCase());
    var petunjuk = [
      ['PETUNJUK IMPOR — ' + activeDef.label],
      [''],
      ['1. Isi data mulai baris ke-2 lembar ' + activeDef.id.toUpperCase() + '. Hapus baris contoh bila tidak dipakai.'],
      ['2. Judul kolom boleh diganti/diurutkan bebas, mis. "Nama Siswa", "L/P", "Tempat, Tanggal Lahir", "No. HP Orang Tua". Kolom yang tidak dikenali diabaikan.'],
      ['3. Boleh ada judul/kop di atas tabel; baris judul kolom dicari otomatis.'],
      ['4. Tanggal boleh 17-01-2010, 17/01/2010, 2010-01-17, atau 17 Januari 2010.'],
      ['5. Data yang sudah ada TIDAK dobel: dicocokkan dengan ' + (activeDef.id === 'siswa' ? 'NIS / NISN' : (activeDef.id === 'guru' ? 'Kode Pegawai / NUPTK / Nama' : 'nama/kode')) + ', lalu diperbarui. Sel kosong tidak menghapus data lama.'],
      ['6. ' + (activeDef.id === 'siswa' ? 'Kelas cukup ditulis namanya (lihat lembar DAFTAR_KELAS). NISN 10 digit; NISN tanpa nol depan dilengkapi otomatis.' : 'Jabatan & mata pelajaran ditulis sesuai lembar DAFTAR_JABATAN / DAFTAR_MAPEL.')],
      ['7. NIS, NISN, dan Nama data lama hanya dapat diubah oleh Superadmin.'],
      ['8. Maksimal 1.000 baris per berkas. Setelah impor, aplikasi menampilkan laporan baris yang dilewati beserta alasannya.']
    ];
    var wsP = XLSX.utils.aoa_to_sheet(petunjuk); wsP['!cols'] = [{ wch: 120 }];
    XLSX.utils.book_append_sheet(wb, wsP, 'PETUNJUK');
    if (activeDef.id === 'guru') {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(JABATAN.filter(function (j) { return j.kode && j.kode !== 'SUPERADMIN'; }).map(function (j) { return { 'Jabatan Tambahan': j.nama, Kode: j.kode }; })), 'DAFTAR_JABATAN');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet((boot.mapel || []).map(function (m) { return { 'Mata Pelajaran': m.NamaMapel, Kode: m.KodeMapel || '' }; })), 'DAFTAR_MAPEL');
    }
    if (activeDef.id === 'siswa' || activeDef.id === 'jadwal') {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet((boot.kelas || []).map(function (k) { return { Kelas: k.NamaKelas, KelasID: k.KelasID, Tingkat: k.Tingkat || '' }; })), 'DAFTAR_KELAS');
    }
    XLSX.writeFile(wb, 'Template-Impor-' + activeDef.id + '-SIM-SIRFAL.xlsx');
    UI.toast('Template Excel ' + activeDef.label + ' diunduh.', 'success');
  }

  var INPUT = 'rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm';
  function field(label, html, span2) {
    return '<label class="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex flex-col gap-1 ' + (span2 ? 'sm:col-span-2' : '') + '">' + label + html + '</label>';
  }
  function fotoField(existing) {
    return '<div class="sm:col-span-2 flex items-center gap-3 p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2">' +
      '<img id="foto-preview" alt="" class="w-16 h-20 rounded-xl object-cover bg-slate-200 ' + (existing && existing.FotoDriveID ? '' : 'hidden') + '">' +
      '<div class="flex-1 text-[11px] font-semibold flex flex-col gap-1">Foto profil (3×4, dipakai juga di kartu pelajar)' +
        '<input id="inp-foto" type="file" accept="image/*" class="text-xs">' +
        (existing && existing.FotoDriveID ? '<span class="text-slate-500 font-normal">Sudah ada foto. Pilih berkas baru untuk mengganti.</span>' : '') +
      '</div></div>';
  }

  function openFormModal(activeDef, existing, onSaved) {
    var v = function (k, def) { return existing && existing[k] !== undefined && existing[k] !== '' ? existing[k] : (def === undefined ? '' : def); };
    var boot = App.bootData || {};
    var fieldsHtml = '';

    if (activeDef.id === 'siswa') {
      fieldsHtml =
        field('NIS *', '<input required name="NIS" value="' + UI.esc(v('NIS')) + '" class="' + INPUT + ' font-mono">') +
        field('NISN (10 digit, untuk login) *', '<input required name="NISN" inputmode="numeric" pattern="\\d{10}" value="' + UI.esc(v('NISN')) + '" class="' + INPUT + ' font-mono">') +
        field('Nama Lengkap *', '<input required name="NamaLengkap" value="' + UI.esc(v('NamaLengkap')) + '" class="' + INPUT + '">') +
        field('Jenis Kelamin', '<select name="JenisKelamin" class="' + INPUT + '"><option value="L" ' + (v('JenisKelamin', 'L') === 'L' ? 'selected' : '') + '>Laki-laki</option><option value="P" ' + (v('JenisKelamin') === 'P' ? 'selected' : '') + '>Perempuan</option></select>') +
        field('Kelas', '<select name="KelasID" class="' + INPUT + '">' + (boot.kelas || []).map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '" ' + (v('KelasID') === k.KelasID ? 'selected' : '') + '>' + UI.esc(k.NamaKelas) + '</option>'; }).join('') + '</select>') +
        '<div class="sm:col-span-2 flex flex-col gap-1"><span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Tempat, Tanggal Lahir</span>' +
          '<div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2"><input name="TempatLahir" placeholder="Tempat lahir (mis. Bogor)" value="' + UI.esc(v('TempatLahir')) + '" class="' + INPUT + '"><span class="text-slate-400">,</span>' +
          '<input name="TanggalLahir" type="date" value="' + UI.esc(v('TanggalLahir')) + '" class="' + INPUT + '"></div></div>' +
        field('No. WA Wali (08xxx) *', '<input required name="NoWAWali" value="' + UI.esc(v('NoWAWali')) + '" class="' + INPUT + '">') +
        field('Nama Wali Murid', '<input name="NamaWali" value="' + UI.esc(v('NamaWali')) + '" class="' + INPUT + '">') +
        field('Email Wali', '<input name="EmailWali" type="email" value="' + UI.esc(v('EmailWali')) + '" class="' + INPUT + '">') +
        field('Tarif SPP khusus (Rp) — kosongkan agar ikut Pengaturan', '<input name="TarifSPP" type="number" min="0" value="' + UI.esc(v('TarifSPP', '')) + '" placeholder="ikut Pengaturan Jenis Pembayaran" class="' + INPUT + '">') +
        field('Alamat', '<input name="Alamat" value="' + UI.esc(v('Alamat')) + '" class="' + INPUT + '">', true) +
        field('Status', '<select name="Status" class="' + INPUT + '"><option ' + (v('Status', 'Aktif') !== 'Nonaktif' ? 'selected' : '') + '>Aktif</option><option ' + (v('Status') === 'Nonaktif' ? 'selected' : '') + '>Nonaktif</option></select>') +
        field('Kata Sandi Login (opsional, min. 8)', '<input name="PasswordBaru" type="password" minlength="8" autocomplete="new-password" class="' + INPUT + '">') +
        fotoField(existing);
    } else if (activeDef.id === 'guru') {
      var mapelDipilih = String(v('MapelAmpu')).split(/\s*,\s*/);
      var jabNow = v('JabatanTambahan');
      var me = API.getStoredUser() || {};
      fieldsHtml =
        field('Kode Pegawai', '<input name="GuruID" value="' + UI.esc(v('GuruID')) + '" ' + (existing ? 'readonly' : '') + ' placeholder="Otomatis bila kosong" class="' + INPUT + ' font-mono">') +
        field('Nama & Gelar *', '<input required name="NamaLengkap" value="' + UI.esc(v('NamaLengkap')) + '" class="' + INPUT + '">') +
        '<div class="sm:col-span-2 flex flex-col gap-1"><span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Tempat, Tanggal Lahir</span>' +
          '<div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2"><input name="TempatLahir" placeholder="Tempat lahir (mis. Bogor)" value="' + UI.esc(v('TempatLahir')) + '" class="' + INPUT + '"><span class="text-slate-400">,</span>' +
          '<input name="TanggalLahir" type="date" value="' + UI.esc(v('TanggalLahir')) + '" class="' + INPUT + '"></div></div>' +
        '<div class="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl border border-slate-200 dark:border-white/10">' +
          '<p class="sm:col-span-2 text-xs font-bold">Akun Login</p>' +
          field('Akun Guru', '<input value="Guru — login dengan Kode Pegawai" readonly class="' + INPUT + ' bg-slate-50 dark:bg-dark-surface-3">') +
          field('Jabatan Tambahan', '<select name="JabatanTambahan" class="' + INPUT + '">' + JABATAN.filter(function (j) { return j.kode !== 'SUPERADMIN' || me.role === 'SUPERADMIN' || jabNow === 'SUPERADMIN'; }).map(function (j) { return '<option value="' + j.kode + '" ' + (jabNow === j.kode ? 'selected' : '') + '>' + UI.esc(j.nama) + '</option>'; }).join('') + '</select>') +
          '<p class="sm:col-span-2 text-[11px] text-slate-500">Jabatan tambahan otomatis muncul di pilihan "Masuk Sebagai" pada akun login guru ini.</p>' +
        '</div>' +
        '<div class="sm:col-span-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex flex-col gap-1">Mata Pelajaran yang Diampu (dari submenu Mata Pelajaran)' +
          '<div class="flex flex-wrap gap-2 p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2">' +
            ((boot.mapel || []).length ? (boot.mapel || []).map(function (m) {
              return '<label class="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/10"><input type="checkbox" data-mapel value="' + UI.esc(m.NamaMapel) + '" ' + (mapelDipilih.indexOf(m.NamaMapel) > -1 ? 'checked' : '') + ' class="rounded"> ' + UI.esc(m.NamaMapel) + '</label>';
            }).join('') : '<span class="text-slate-500 font-normal">Belum ada mata pelajaran. Tambahkan dulu di submenu Mata Pelajaran.</span>') +
          '</div></div>' +
        field('No. WA (08xxx)', '<input name="NoWA" value="' + UI.esc(v('NoWA')) + '" class="' + INPUT + '">') +
        field('Email', '<input name="Email" type="email" value="' + UI.esc(v('Email')) + '" class="' + INPUT + '">') +
        // v1.13.3: rekening bank untuk transfer honorarium (sinkron dengan Setting Data & Foto milik guru)
        (Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'BENDAHARA']) ?
        '<div class="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-2xl border border-slate-200 dark:border-white/10">' +
          '<p class="sm:col-span-3 text-xs font-bold flex items-center gap-1"><span class="material-symbols-outlined text-base">account_balance</span>Rekening Bank (transfer honorarium)</p>' +
          field('Bank', '<input name="Bank" list="daftar-bank" value="' + UI.esc(v('Bank')) + '" placeholder="mis. BSI" class="' + INPUT + '"><datalist id="daftar-bank">' + ['BSI (Bank Syariah Indonesia)', 'BRI', 'BNI', 'Bank Mandiri', 'BCA', 'BTN', 'Bank Muamalat', 'Bank BJB', 'BJB Syariah', 'CIMB Niaga', 'Bank Danamon', 'BPR / BPRS', 'Lainnya'].map(function (b) { return '<option value="' + b + '">'; }).join('') + '</datalist>') +
          field('Nomor Rekening', '<input name="NoRekening" inputmode="numeric" value="' + UI.esc(v('NoRekening')) + '" placeholder="hanya angka" class="' + INPUT + ' font-mono">') +
          field('Nama Pemilik Rekening', '<input name="NamaRekening" value="' + UI.esc(v('NamaRekening')) + '" placeholder="sesuai buku tabungan" class="' + INPUT + '">') +
          '<p class="sm:col-span-3 text-[11px] text-slate-500">Guru juga dapat mengisi/mengubah rekeningnya sendiri di menu <b>Setting Data & Foto</b>. Data ini tampil di Honorarium & Honorarium Kegiatan.</p>' +
        '</div>' : '') +
        field('NUPTK', '<input name="NUPTK" value="' + UI.esc(v('NUPTK')) + '" class="' + INPUT + ' font-mono">') +
        field('Status', '<select name="Status" class="' + INPUT + '"><option ' + (v('Status', 'Aktif') !== 'Nonaktif' ? 'selected' : '') + '>Aktif</option><option ' + (v('Status') === 'Nonaktif' ? 'selected' : '') + '>Nonaktif</option></select>') +
        field('Kata Sandi Login (opsional, min. 8)', '<input name="PasswordBaru" type="password" minlength="8" autocomplete="new-password" class="' + INPUT + '">', true) +
        fotoField(existing);
    } else if (activeDef.id === 'kelas') {
      var guruAktif = (_guruTerbaru || boot.guru || []).filter(function (g) { return g.Status !== 'Nonaktif'; })
        .sort(function (a, b) { return String(a.NamaLengkap).localeCompare(String(b.NamaLengkap)); });
      var kelasLain = (_kelasTerbaru || boot.kelas || []).filter(function (k) { return !existing || k.KelasID !== existing.KelasID; });
      fieldsHtml =
        field('Nama Kelas *', '<input required name="NamaKelas" value="' + UI.esc(v('NamaKelas')) + '" placeholder="mis. X-A" class="' + INPUT + '">') +
        field('Tingkat', '<select name="Tingkat" class="' + INPUT + '">' + ['10', '11', '12'].map(function (t) { return '<option value="' + t + '" ' + (String(v('Tingkat', '10')) === t ? 'selected' : '') + '>Kelas ' + t + '</option>'; }).join('') + '</select>') +
        field('Wali Kelas (dari Data Guru & Staf)', '<select name="WaliKelasID" class="' + INPUT + '"><option value="">— Belum ditentukan —</option>' + guruAktif.map(function (g) {
          var dipakai = kelasLain.filter(function (k) { return k.WaliKelasID === g.GuruID; })[0];
          return '<option value="' + UI.esc(g.GuruID) + '" ' + (v('WaliKelasID') === g.GuruID ? 'selected' : '') + (dipakai ? ' disabled' : '') + '>' + UI.esc(g.NamaLengkap) + ' — ' + UI.esc(g.GuruID) + (g.MapelAmpu ? ' • ' + UI.esc(g.MapelAmpu) : '') + (dipakai ? ' (wali ' + UI.esc(dipakai.NamaKelas) + ')' : '') + '</option>';
        }).join('') + '</select><span class="text-[11px] text-slate-500 font-normal">' + guruAktif.length + ' guru & staf aktif dari submenu Data Guru & Staf. Guru baru langsung muncul di sini setelah disimpan.</span>', true) +
        field('Ruangan', '<input name="Ruangan" value="' + UI.esc(v('Ruangan')) + '" class="' + INPUT + '">') +
        field('Tahun Akademik', '<select name="TahunAkademikID" class="' + INPUT + '">' + (boot.tahunAkademik || []).map(function (t) { return '<option value="' + UI.esc(t.TahunAkademikID) + '" ' + (v('TahunAkademikID') === t.TahunAkademikID ? 'selected' : '') + '>' + UI.esc(t.NamaTahun + ' ' + t.Semester) + '</option>'; }).join('') + '</select>') +
        '<p class="sm:col-span-2 text-xs p-3 rounded-xl bg-mint-surface text-on-mint-surface">Jumlah siswa: <b>' + UI.esc(v('Kapasitas', 0)) + '</b> (otomatis dari Data Siswa berstatus Aktif). Wali kelas yang dipilih otomatis mendapat jabatan Wali Kelas pada akun loginnya.</p>';
    } else if (activeDef.id === 'jadwal') {
      fieldsHtml =
        field('Hari', '<select name="Hari" class="' + INPUT + '">' + ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map(function (h) { return '<option ' + (v('Hari') === h ? 'selected' : '') + '>' + h + '</option>'; }).join('') + '</select>') +
        field('Ruangan *', '<input required name="Ruangan" value="' + UI.esc(v('Ruangan')) + '" placeholder="mis. R.201" class="' + INPUT + '">') +
        field('Jam Mulai', '<input required name="JamMulai" type="time" value="' + UI.esc(v('JamMulai', '07:30')) + '" class="' + INPUT + '">') +
        field('Jam Selesai', '<input required name="JamSelesai" type="time" value="' + UI.esc(v('JamSelesai', '09:00')) + '" class="' + INPUT + '">') +
        field('Kelas', '<select name="KelasID" class="' + INPUT + '">' + (boot.kelas || []).map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '" ' + (v('KelasID') === k.KelasID ? 'selected' : '') + '>' + UI.esc(k.NamaKelas) + '</option>'; }).join('') + '</select>') +
        field('Mata Pelajaran', '<select name="MapelID" class="' + INPUT + '">' + (boot.mapel || []).map(function (m) { return '<option value="' + UI.esc(m.MapelID) + '" ' + (v('MapelID') === m.MapelID ? 'selected' : '') + '>' + UI.esc(m.NamaMapel) + '</option>'; }).join('') + '</select>') +
        field('Guru Pengampu', '<select name="GuruID" class="' + INPUT + '">' + (boot.guru || []).filter(function (g) { return g.Status !== 'Nonaktif'; }).map(function (g) { return '<option value="' + UI.esc(g.GuruID) + '" ' + (v('GuruID') === g.GuruID ? 'selected' : '') + '>' + UI.esc(g.NamaLengkap) + (g.MapelAmpu ? ' — ' + UI.esc(g.MapelAmpu) : '') + '</option>'; }).join('') + '</select>', true);
    } else if (activeDef.id === 'tahun_akademik') {
      var y = new Date().getFullYear();
      fieldsHtml =
        field('Tahun Akademik * (format 2026/2027)', '<input required name="NamaTahun" pattern="\\d{4}/\\d{4}" placeholder="' + y + '/' + (y + 1) + '" value="' + UI.esc(v('NamaTahun')) + '" class="' + INPUT + ' font-mono">') +
        field('Semester', '<select name="Semester" class="' + INPUT + '">' + ['Ganjil', 'Genap'].map(function (x) { return '<option ' + (v('Semester', 'Ganjil') === x ? 'selected' : '') + '>' + x + '</option>'; }).join('') + '</select>') +
        field('Tanggal Mulai', '<input name="TanggalMulai" type="date" value="' + UI.esc(v('TanggalMulai')) + '" class="' + INPUT + '">') +
        field('Tanggal Selesai', '<input name="TanggalSelesai" type="date" value="' + UI.esc(v('TanggalSelesai')) + '" class="' + INPUT + '">') +
        field('Status', '<select name="Aktif" class="' + INPUT + '"><option value="Tidak">Tidak aktif</option><option value="Ya" ' + (v('Aktif') === 'Ya' ? 'selected' : '') + '>Aktif (tahun berjalan)</option></select>', true) +
        '<p class="sm:col-span-2 text-xs p-3 rounded-xl bg-mint-surface text-on-mint-surface">Hanya satu tahun akademik yang aktif. Saat diaktifkan, tahun & semester aktif di portal, kartu pelajar, dan raport ikut berganti otomatis.</p>';
    } else if (activeDef.id === 'mapel') {
      fieldsHtml =
        field('Kode Mapel *', '<input required name="KodeMapel" value="' + UI.esc(v('KodeMapel')) + '" class="' + INPUT + ' font-mono">') +
        field('Nama Mata Pelajaran *', '<input required name="NamaMapel" value="' + UI.esc(v('NamaMapel')) + '" class="' + INPUT + '">') +
        field('Kelompok', '<input name="Kelompok" value="' + UI.esc(v('Kelompok')) + '" placeholder="Umum / PAI / Muatan Lokal" class="' + INPUT + '">') +
        field('KKM/KKTP', '<input name="KKM" type="number" min="0" max="100" value="' + UI.esc(v('KKM', 75)) + '" class="' + INPUT + ' font-mono">') +
        field('JP per Minggu', '<input name="JamPerMinggu" type="number" min="0" max="20" value="' + UI.esc(v('JamPerMinggu', 2)) + '" class="' + INPUT + ' font-mono">') +
        '<p class="sm:col-span-2 text-[11px] text-slate-500">KKTP = Kriteria Ketercapaian Tujuan Pembelajaran (Kurikulum Merdeka); KKM untuk Kurikulum 2013.</p>';
    } else {
      activeDef.cols.forEach(function (c) {
        if (!c.render && c.key !== activeDef.pk) {
          fieldsHtml += field(c.label, '<input name="' + c.key + '" value="' + UI.esc(v(c.key)) + '" class="' + INPUT + '">');
        }
      });
    }

    UI.openModal((existing ? 'Edit ' : 'Tambah ') + activeDef.label,
      '<form id="form-master-save" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        fieldsHtml +
        '<div class="sm:col-span-2 flex justify-end gap-2 pt-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Data</button></div>' +
      '</form>'
    );

    var fotoB64 = '';
    var inpFoto = document.getElementById('inp-foto');
    if (inpFoto) {
      if (existing && existing.FotoDriveID) {
        API.call('berkas.lihat', { fileId: existing.FotoDriveID }).then(function (r) {
          var img = document.getElementById('foto-preview');
          if (r && r.success && img) { img.src = r.data.dataUrl; img.classList.remove('hidden'); }
        });
      }
      inpFoto.onchange = async function (e) {
        var f = e.target.files[0]; if (!f) return;
        try {
          fotoB64 = await UI.readFileAsDataUrl(f, { maxSide: 600 });
          var img = document.getElementById('foto-preview');
          img.src = fotoB64; img.classList.remove('hidden');
        } catch (err) { UI.toast(err.message, 'error'); }
      };
    }

    // v1.5: NIS, NISN & Nama yang sudah tersimpan dikunci — hanya Superadmin yang dapat mengubah
    if (existing && (activeDef.id === 'siswa' || activeDef.id === 'guru') && (API.getStoredUser() || {}).role !== 'SUPERADMIN') {
      (activeDef.id === 'siswa' ? ['NIS', 'NISN', 'NamaLengkap'] : ['NamaLengkap']).forEach(function (n) {
        var inp = document.querySelector('#form-master-save [name="' + n + '"]');
        if (!inp) return;
        inp.readOnly = true;
        inp.classList.add('bg-slate-100', 'dark:bg-dark-surface-3', 'cursor-not-allowed');
        inp.title = 'Terkunci — hanya Superadmin yang dapat mengubah';
        var lbl = inp.closest('label');
        if (lbl && !lbl.querySelector('.ikon-kunci')) lbl.insertAdjacentHTML('afterbegin', '<span class="ikon-kunci material-symbols-outlined text-sm text-slate-400 float-right" title="Hanya Superadmin">lock</span>');
      });
    }
    document.getElementById('form-master-save').onsubmit = async function (e) {
      e.preventDefault();
      var form = e.target;
      var row = existing ? Object.assign({}, existing) : {};
      ['FotoDriveID', 'AkunLogin', 'StatusAkun', 'JabatanLabel', 'JumlahSiswa'].forEach(function (k) { if (k !== 'FotoDriveID') delete row[k]; });
      new FormData(form).forEach(function (val, key) { row[key] = val; });
      if (activeDef.id === 'guru') {
        row.MapelAmpu = Array.prototype.slice.call(form.querySelectorAll('[data-mapel]:checked')).map(function (c) { return c.value; }).join(', ');
      }
      if (existing && !row[activeDef.pk]) row[activeDef.pk] = existing[activeDef.pk];
      await UI.withBusy(form.querySelector('button[type="submit"]'), async function () {
        var res = await API.call('master.save', { entity: activeDef.id, row: row, fotoBase64: fotoB64 });
        if (res.success) {
          UI.closeModal();
          UI.toast(res.message, 'success');
          // v1.4: baris tersimpan langsung dimasukkan ke tabel (tanpa menunggu memuat ulang)
          if (res.data && _entitasAktif === activeDef.id) {
            var pkv = res.data[activeDef.pk];
            var ada = false;
            _rows = _rows.map(function (x) { if (x[activeDef.pk] === pkv) { ada = true; return res.data; } return x; });
            if (!ada) _rows = _rows.concat([res.data]);
          }
          if (['kelas', 'guru', 'mapel', 'tahun_akademik'].indexOf(activeDef.id) > -1) segarkanBoot();
          onSaved(res.data);
        } else {
          UI.toast(res.message, 'error');
        }
      });
    };
  }

  /**
   * v1.6: baca berkas apa adanya (semua kolom & baris, termasuk kop di atas tabel) lalu
   * kirim ke server yang mengenali judul kolom, tanggal, kelas, dll. Angka berformat
   * "000123" tetap teks; sel tanggal dikirim sebagai nomor seri Excel.
   */
  function bacaMatriksExcel(wb) {
    var nama = wb.SheetNames.filter(function (n) { return !/^(PETUNJUK|DAFTAR)/i.test(n); })[0] || wb.SheetNames[0];
    var sh = wb.Sheets[nama];
    if (!sh || !sh['!ref']) return { nama: nama, matriks: [], awal: 1 };
    var rg = XLSX.utils.decode_range(sh['!ref']);
    var pad = function (n) { return ('0' + n).slice(-2); };
    var matriks = [];
    for (var r = rg.s.r; r <= rg.e.r; r++) {
      var baris = [];
      for (var c = rg.s.c; c <= rg.e.c; c++) {
        var cell = sh[XLSX.utils.encode_cell({ r: r, c: c })];
        var v = '';
        if (cell) {
          if (cell.t === 'n') {
            if (cell.z && XLSX.SSF && XLSX.SSF.is_date(cell.z)) v = cell.v;
            else if (cell.w && /^0\d+$/.test(String(cell.w).trim())) v = String(cell.w).trim();
            else v = cell.v;
          } else if (cell.t === 'd' && cell.v instanceof Date) {
            v = cell.v.getFullYear() + '-' + pad(cell.v.getMonth() + 1) + '-' + pad(cell.v.getDate());
          } else if (cell.t === 'b') v = cell.v ? 'Ya' : 'Tidak';
          else if (cell.t !== 'e' && cell.t !== 'z') v = cell.v === undefined ? (cell.w || '') : cell.v;
        }
        baris.push(v);
      }
      matriks.push(baris);
    }
    while (matriks.length && matriks[matriks.length - 1].every(function (x) { return x === '' || x === null; })) matriks.pop();
  

  return { nama: nama, matriks: matriks, awal: rg.s.r + 1 };
  }

  function handleImportExcel(activeDef, file, onDone) {
    if (!file) return;
    if (!global.XLSX) { MuatLib.xlsx(); UI.toast('Library Excel sedang dimuat, coba lagi sebentar.', 'warning'); return; }
    var reader = new FileReader();
    reader.onload = async function (ev) {
      var hasil;
      try {
        // raw:true → teks CSV tidak ditafsirkan (05/03/2010 tidak berubah jadi 3 Mei)
        var wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array', raw: true, cellDates: false, cellNF: true });
        hasil = bacaMatriksExcel(wb);
      } catch (e) { UI.toast('Berkas tidak dapat dibaca: ' + e.message, 'error'); return; }
      if (hasil.matriks.length < 2) { UI.toast('Berkas Excel kosong (lembar "' + hasil.nama + '").', 'warning'); return; }
      if (hasil.matriks.length > 1021) { UI.toast('Maksimal 1.000 baris per impor. Bagi berkas menjadi beberapa bagian.', 'error'); return; }
      UI.toast('Mengimpor ' + (hasil.matriks.length - 1) + ' baris dari lembar "' + hasil.nama + '"...', 'info');
      var res = await API.call('master.importBatch', { entity: activeDef.id, matrix: hasil.matriks, barisAwal: hasil.awal });
      if (!res || !res.success) { UI.toast((res && res.message) || 'Impor gagal.', 'error'); return; }
      tampilkanLaporanImpor(activeDef, res, file.name, hasil.nama);
      onDone();
    };
    reader.readAsArrayBuffer(file);
  }

  function tampilkanLaporanImpor(activeDef, res, namaBerkas, namaLembar) {
    var d = res.data || {};
    var kartu = function (label, n, cls) { return '<div class="rounded-2xl p-3 text-center ' + cls + '"><p class="text-2xl font-bold">' + n + '</p><p class="text-[11px] font-semibold">' + label + '</p></div>'; };
    var daftar = function (judul, items, cls) {
      if (!items || !items.length) return '';
      return '<div class="flex flex-col gap-1.5"><p class="text-xs font-bold ' + cls + '">' + judul + ' (' + items.length + ')</p>' +
        '<div class="max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/5">' +
        items.map(function (x) { return '<div class="px-3 py-1.5 text-xs flex gap-2"><span class="font-mono text-slate-400 shrink-0">Baris ' + UI.esc(x.baris) + '</span><span class="font-semibold shrink-0">' + UI.esc(x.nama || '-') + '</span><span class="text-slate-500">' + UI.esc(x.alasan) + '</span></div>'; }).join('') +
        '</div></div>';
    };
    UI.openModal('Hasil Impor ' + activeDef.label,
      '<div class="flex flex-col gap-4" id="laporan-impor">' +
        '<p class="text-xs text-slate-500">Berkas <b>' + UI.esc(namaBerkas) + '</b>, lembar <b>' + UI.esc(namaLembar) + '</b>, judul kolom di baris ' + UI.esc(d.barisJudul || 1) + ', ' + UI.esc(d.totalBaris || 0) + ' baris data.</p>' +
        '<div class="grid grid-cols-3 gap-2">' +
          kartu('Data baru', d.inserted || 0, 'bg-mint-surface text-on-mint-surface') +
          kartu('Diperbarui', d.updated || 0, 'bg-info-bg text-info') +
          kartu('Dilewati', d.skipped || 0, (d.skipped ? 'bg-danger-bg text-danger' : 'bg-slate-100 text-slate-600 dark:bg-dark-surface-3 dark:text-slate-300')) +
        '</div>' +
        '<div class="text-xs"><p class="font-bold mb-1">Kolom terbaca</p><div class="flex flex-wrap gap-1">' + (d.kolom || []).map(function (k) { return '<span class="px-2 py-0.5 rounded-full bg-mint-surface text-on-mint-surface font-semibold">' + UI.esc(k) + '</span>'; }).join('') + '</div>' +
          ((d.kolomTidakDikenal || []).length ? '<p class="mt-2 text-slate-500">Diabaikan (tidak dikenali): ' + d.kolomTidakDikenal.map(function (k) { return '<b>' + UI.esc(k) + '</b>'; }).join(', ') + '</p>' : '') +
        '</div>' +
        daftar('Baris dilewati', d.dilewati, 'text-danger') +
        daftar('Catatan (data tetap disimpan)', d.peringatan, 'text-amber-700 dark:text-amber-300') +
        '<div class="flex justify-end gap-2">' +
          (((d.dilewati || []).length + (d.peringatan || []).length) ? '<button type="button" id="imp-unduh" class="btn-pill btn-outline text-xs">Unduh Laporan (Excel)</button>' : '') +
          '<button type="button" id="imp-tutup" class="btn-pill btn-primary text-xs">Selesai</button>' +
        '</div>' +
      '</div>');
    document.getElementById('imp-tutup').onclick = UI.closeModal;
    var un = document.getElementById('imp-unduh');
    if (un) un.onclick = function () {
      var rows = (d.dilewati || []).map(function (x) { return { Baris: x.baris, Nama: x.nama, Jenis: 'Dilewati', Keterangan: x.alasan }; })
        .concat((d.peringatan || []).map(function (x) { return { Baris: x.baris, Nama: x.nama, Jenis: 'Catatan', Keterangan: x.alasan }; }));
      Exporter.exportExcel('laporan-impor-' + activeDef.id, 'Laporan Impor ' + activeDef.label, rows, [{ key: 'Baris', label: 'Baris' }, { key: 'Nama', label: 'Nama' }, { key: 'Jenis', label: 'Jenis' }, { key: 'Keterangan', label: 'Keterangan' }]);
    };
  }

  /* ==========================================================================
   * RESET AKUN (Superadmin): sandi baru acak, wajib aktivasi ulang, buka kunci
   * ========================================================================== */
  var _resetJenis = '';
  var _resetCari = '';
  function renderReset(el) {
    el.innerHTML =
      '<div id="rs-super" class="sirfal-card p-5 flex flex-col gap-4 border-l-4 border-l-light-primary"><p class="text-sm text-slate-500">Memuat akun superadmin...</p></div>' +
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div><h2 class="font-title font-bold text-lg">Reset Akun Login</h2>' +
          '<p class="text-xs text-slate-500">Pilih akun guru/staf atau siswa, lalu pilih tindakan. Sandi baru hanya ditampilkan sekali — unduh atau cetak daftarnya untuk dibagikan.</p></div>' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="flex flex-wrap gap-2 flex-1">' +
            '<input id="rs-cari" type="search" value="' + UI.esc(_resetCari) + '" placeholder="Cari nama / kode / NISN / kelas..." class="flex-1 min-w-[200px] max-w-sm rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm px-4">' +
            '<select id="rs-jenis" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><option value="">Semua akun</option><option ' + (_resetJenis === 'Guru & Staf' ? 'selected' : '') + '>Guru & Staf</option><option ' + (_resetJenis === 'Siswa / Wali' ? 'selected' : '') + '>Siswa / Wali</option></select>' +
          '</div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" data-rs="acak" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">key</span><span>Buat Sandi Baru</span></button>' +
            '<button type="button" data-rs="hapus" class="btn-pill btn-outline text-xs">Wajib Aktivasi Ulang</button>' +
            '<button type="button" data-rs="buka" class="btn-pill btn-mint text-xs">Buka Kunci Login</button>' +
          '</div>' +
        '</div>' +
        '<div id="rs-info" class="text-xs text-slate-500"></div>' +
        '<div id="rs-tbl">Memuat akun...</div>' +
      '</div>';

    var semua = [];
    var dipilih = {};
    function terfilter() {
      var q = _resetCari.toLowerCase();
      return semua.filter(function (r) {
        if (_resetJenis && r.Jenis !== _resetJenis) return false;
        return !q || [r.Nama, r.LoginID, r.RefID, r.Keterangan].join(' ').toLowerCase().indexOf(q) > -1;
      });
    }
    function paint() {
      var rows = terfilter();
      var semuaTerpilih = rows.length && rows.every(function (r) { return dipilih[r.RefID]; });
      document.getElementById('rs-info').textContent = Object.keys(dipilih).length + ' akun dipilih • ' + rows.length + ' ditampilkan';
      document.getElementById('rs-tbl').innerHTML = UI.responsiveTable(rows, [
        { key: '_c', label: 'Pilih', labelHtml: '<input type="checkbox" id="rs-all" title="Pilih semua yang ditampilkan" ' + (semuaTerpilih ? 'checked' : '') + '>', render: function (r) { return '<input type="checkbox" data-rs-id="' + UI.esc(r.RefID) + '" ' + (dipilih[r.RefID] ? 'checked' : '') + '>'; } },
        { key: 'Jenis', label: 'Jenis' },
        { key: 'LoginID', label: 'ID Login', mono: true },
        { key: 'Nama', label: 'Nama', bold: true },
        { key: 'Keterangan', label: 'Jabatan / Kelas' },
        { key: 'StatusAkun', label: 'Akun', render: function (r) { return UI.statusBadge(r.StatusAkun === 'Aktif' ? 'Aktif' : 'Menunggu'); } },
        { key: 'Terkunci', label: 'Terkunci', render: function (r) { return r.Terkunci === 'Ya' ? '<span class="text-danger text-xs font-bold">Ya</span>' : '<span class="text-xs text-slate-400">Tidak</span>'; } },
        { key: 'TerakhirLogin', label: 'Login Terakhir', mono: true }
      ], { limit: 1000 });
      var all = document.getElementById('rs-all');
      if (all) all.onchange = function () { rows.forEach(function (r) { if (all.checked) dipilih[r.RefID] = true; else delete dipilih[r.RefID]; }); paint(); };
      document.querySelectorAll('[data-rs-id]').forEach(function (c) {
        c.onchange = function () { var id = c.getAttribute('data-rs-id'); if (c.checked) dipilih[id] = true; else delete dipilih[id]; document.getElementById('rs-info').textContent = Object.keys(dipilih).length + ' akun dipilih • ' + rows.length + ' ditampilkan'; };
      });
    }
    function load() {
      API.call('akun.list', {}, { force: true }).then(function (res) {
        if (!res || !res.success) { document.getElementById('rs-tbl').innerHTML = '<p class="text-sm text-danger">' + UI.esc((res && res.message) || 'Gagal memuat') + '</p>'; return; }
        semua = res.data || [];
        paint();
      });
    }
    document.getElementById('rs-cari').oninput = function (e) { _resetCari = e.target.value; paint(); };
    document.getElementById('rs-jenis').onchange = function (e) { _resetJenis = e.target.value; paint(); };
    el.querySelectorAll('[data-rs]').forEach(function (b) {
      b.onclick = async function () {
        var ids = Object.keys(dipilih);
        if (!ids.length) { UI.toast('Centang minimal satu akun.', 'warning'); return; }
        var mode = b.getAttribute('data-rs');
        var teks = { acak: 'membuat SANDI BARU (sandi lama tidak berlaku)', hapus: 'menghapus sandi (pengguna wajib aktivasi ulang)', buka: 'membuka kunci login' }[mode];
        if (!global.confirm('Yakin ' + teks + ' untuk ' + ids.length + ' akun?')) return;
        await UI.withBusy(b, async function () {
          var res = await API.call('akun.reset', { refIds: ids, mode: mode });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (!res.success) return;
          dipilih = {};
          if (mode === 'acak') tampilkanSandi(res.data || []);
          load();
        });
      };
    });
    load();
    renderSuperadmin(document.getElementById('rs-super'));
  }

  /* Akun Superadmin & akun darurat (break-glass) */
  function renderSuperadmin(box) {
    API.call('akun.superList', {}, { force: true }).then(function (res) {
      if (!res || !res.success) { box.innerHTML = '<p class="text-sm text-danger">' + UI.esc((res && res.message) || 'Gagal memuat') + '</p>'; return; }
      var d = res.data, me = API.getStoredUser() || {};
      box.innerHTML =
        '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-title font-bold text-lg">Akun Superadmin</h2>' +
          '<p class="text-xs text-slate-500">Ubah email/nama, reset atau ganti sandi superadmin, dan reset akun darurat. Sesi lama otomatis keluar setelah sandi diganti.</p></div>' +
          '<button type="button" id="sa-tambah" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">person_add</span>Tambah Superadmin</button></div>' +
        UI.responsiveTable(d.akun, [
          { key: 'Email', label: 'Email Login', mono: true },
          { key: 'Nama', label: 'Nama', bold: true },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status === 'Nonaktif' ? 'Nonaktif' : 'Aktif'); } },
          { key: 'TerakhirLogin', label: 'Login Terakhir', mono: true },
          { key: '_a', label: 'Aksi', render: function (r) {
            return '<span class="inline-flex flex-wrap gap-1"><button type="button" data-sa-edit="' + UI.esc(r.UserID) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-xs font-semibold">Ubah / Ganti Sandi</button>' +
              '<button type="button" data-sa-acak="' + UI.esc(r.UserID) + '" class="px-2.5 py-1 rounded-full bg-light-primary text-white text-xs font-semibold">Reset Sandi</button></span>';
          } }
        ]) +
        '<div class="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2">' +
          '<div class="text-xs"><p class="font-bold text-sm">Akun Darurat (break-glass)</p><p class="text-slate-500">Username: <span class="font-mono font-semibold">' + UI.esc(d.darurat.username) + '</span>' + (d.darurat.terkunci ? ' • <span class="text-danger font-semibold">sedang terkunci</span>' : '') + '. Dipakai bila semua akun superadmin tidak bisa login.</p></div>' +
          '<button type="button" id="sa-darurat" class="btn-pill btn-outline text-xs">Reset Akun Darurat</button>' +
        '</div>';
      document.getElementById('sa-tambah').onclick = function () { formSuper(null); };
      box.querySelectorAll('[data-sa-edit]').forEach(function (b) {
        b.onclick = function () { formSuper(d.akun.filter(function (x) { return x.UserID === b.getAttribute('data-sa-edit'); })[0]); };
      });
      box.querySelectorAll('[data-sa-acak]').forEach(function (b) {
        b.onclick = function () {
          var a = d.akun.filter(function (x) { return x.UserID === b.getAttribute('data-sa-acak'); })[0];
          if (!global.confirm('Buat sandi baru acak untuk ' + a.Email + '? Sandi lama langsung tidak berlaku' + (String(a.Email).toLowerCase() === String(me.email || '').toLowerCase() ? ' dan Anda harus login ulang.' : '.'))) return;
          simpanSuper({ UserID: a.UserID, Email: a.Email, Nama: a.Nama, Status: a.Status }, 'acak', '');
        };
      });
      document.getElementById('sa-darurat').onclick = function () {
        UI.openModal('Reset Akun Darurat',
          '<form id="f-darurat" class="flex flex-col gap-3">' +
            '<label class="text-xs font-semibold flex flex-col gap-1">Username darurat (boleh diganti)<input name="username" value="' + UI.esc(d.darurat.username) + '" pattern="[a-z0-9._\\-]{4,32}" class="' + INPUT + ' font-mono"></label>' +
            '<p class="text-xs text-slate-500">Sistem membuat sandi acak 16 karakter yang hanya tampil sekali. Simpan di tempat aman (mis. amplop tertutup di brankas madrasah).</p>' +
            '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Reset Sekarang</button></div>' +
          '</form>');
        var f = document.getElementById('f-darurat');
        f.onsubmit = function (ev) {
          ev.preventDefault();
          UI.withBusy(f.querySelector('[type=submit]'), async function () {
            var r = await API.call('akun.daruratReset', { username: f.username.value.trim().toLowerCase() });
            if (!r.success) { UI.toast(r.message, 'error'); return; }
            UI.openModal('Akun Darurat Baru — simpan sekarang',
              '<div class="flex flex-col gap-3"><div class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 font-mono text-sm">Username: <b>' + UI.esc(r.data.username) + '</b><br>Sandi: <b>' + UI.esc(r.data.sandi) + '</b></div>' +
              '<p class="text-xs text-danger font-semibold">Sandi ini hanya tampil sekali. Sesi akun darurat lama sudah dikeluarkan.</p>' +
              '<div class="flex justify-end"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-primary text-xs">Sudah Saya Simpan</button></div></div>');
            renderSuperadmin(box);
          });
        };
      };
    });

    function formSuper(a) {
      a = a || {};
      UI.openModal(a.UserID ? 'Ubah Akun Superadmin' : 'Tambah Akun Superadmin',
        '<form id="f-super" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          field('Email Login *', '<input required type="email" name="Email" value="' + UI.esc(a.Email || '') + '" class="' + INPUT + '">') +
          field('Nama *', '<input required name="Nama" value="' + UI.esc(a.Nama || '') + '" class="' + INPUT + '">') +
          field('Status', '<select name="Status" class="' + INPUT + '"><option>Aktif</option><option ' + (a.Status === 'Nonaktif' ? 'selected' : '') + '>Nonaktif</option></select>') +
          field('Kata Sandi', '<select name="sandiMode" class="' + INPUT + '">' + (a.UserID ? '<option value="">Tidak diubah</option>' : '') + '<option value="acak">Buat sandi acak</option><option value="manual">Ketik sandi sendiri</option></select>') +
          '<div id="sa-manual" class="sm:col-span-2 hidden">' + field('Sandi baru (min. 8, huruf + angka)', '<input name="sandi" type="password" minlength="8" autocomplete="new-password" class="' + INPUT + '">') + '</div>' +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>');
      var f = document.getElementById('f-super');
      f.sandiMode.onchange = function () { document.getElementById('sa-manual').classList.toggle('hidden', f.sandiMode.value !== 'manual'); };
      f.onsubmit = function (ev) {
        ev.preventDefault();
        UI.withBusy(f.querySelector('[type=submit]'), function () {
          return simpanSuper({ UserID: a.UserID || '', Email: f.Email.value, Nama: f.Nama.value, Status: f.Status.value }, f.sandiMode.value, f.sandi.value);
        });
      };
    }
    async function simpanSuper(row, mode, sandi) {
      var r = await API.call('akun.superSave', { row: row, sandiMode: mode, sandi: sandi });
      UI.toast(r.message, r.success ? 'success' : 'error');
      if (!r.success) return;
      if (r.data.Sandi) tampilkanSandi([{ LoginID: r.data.Email, Nama: r.data.Nama, Sandi: r.data.Sandi, Hasil: 'Sandi superadmin baru' }]);
      else UI.closeModal();
      renderSuperadmin(box);
    }
  }

  /* QR siswa: NIS, NISN, Nama, TTL + kode presensi — sama persis dengan QR di kartu pelajar */
  async function tampilkanQrSiswa(siswaId) {
    UI.openModal('QR Siswa', '<p class="text-sm text-slate-500 py-8 text-center">Membuat QR...</p>');
    var res = await API.call('kartu.qr', { siswaIds: [siswaId] });
    if (!res || !res.success || !res.data[0]) { UI.closeModal(); UI.toast((res && res.message) || 'Data tidak ditemukan', 'error'); return; }
    var s = res.data[0];
    if (!(await MuatLib.qr())) { UI.closeModal(); UI.toast('Library QR gagal dimuat dari semua server (CDN). Periksa koneksi internet / blokir jaringan, lalu coba lagi.', 'error'); return; }
    // v1.7: QR & label memakai desain kartu pelajar (warna QR, tulisan, logo, huruf)
    var q = await KartuView.qrSiswa(s);
    var ttlTeks = (s.qr.split('\n').filter(function (x) { return /^TTL:/.test(x); })[0] || 'TTL: -').slice(5);
    var dasar = UI.esc(s.NIS) + '-' + UI.esc(String(s.NamaLengkap).replace(/[^A-Za-z0-9]+/g, '-'));
    UI.closeModal();
    UI.openModal('QR Siswa — ' + s.NamaLengkap,
      '<div class="flex flex-col sm:flex-row items-center gap-5">' +
        (q.label ? '<img src="' + q.label + '" alt="Label QR ' + UI.esc(s.NamaLengkap) + '" class="w-56 rounded-2xl border border-slate-200 shadow-sm">'
                 : '<img src="' + q.qr + '" alt="QR ' + UI.esc(s.NamaLengkap) + '" class="w-56 h-56 rounded-2xl border border-slate-200 bg-white p-2">') +
        '<div class="flex flex-col gap-1.5 text-sm">' +
          '<p><span class="text-slate-500 w-14 inline-block">NIS</span>: <b class="font-mono">' + UI.esc(s.NIS) + '</b></p>' +
          '<p><span class="text-slate-500 w-14 inline-block">NISN</span>: <b class="font-mono">' + UI.esc(s.NISN) + '</b></p>' +
          '<p><span class="text-slate-500 w-14 inline-block">Nama</span>: <b>' + UI.esc(s.NamaLengkap) + '</b></p>' +
          '<p><span class="text-slate-500 w-14 inline-block">TTL</span>: <b>' + UI.esc(ttlTeks) + '</b></p>' +
          '<p><span class="text-slate-500 w-14 inline-block">Kelas</span>: <b>' + UI.esc(s.NamaKelas || '-') + '</b></p>' +
          '<p class="text-[11px] text-slate-500 mt-2 max-w-xs">QR ini sama dengan QR di kartu pelajar (warna & tulisan mengikuti Desain Kartu Pelajar) dan dipakai untuk presensi siswa & latihan ekstrakurikuler.</p>' +
          '<div class="flex flex-wrap gap-2 mt-2">' +
            (q.label ? '<a id="qr-unduh-label" download="Label-QR-' + dasar + '.png" href="' + q.label + '" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">download</span>Label PNG</a>' : '') +
            '<a id="qr-unduh-polos" download="QR-' + dasar + '.png" href="' + q.qr + '" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">qr_code_2</span>QR PNG</a>' +
          '</div>' +
        '</div>' +
      '</div>');
  }

  function tampilkanSandi(list) {
    var kolom = [{ key: 'LoginID', label: 'ID Login' }, { key: 'Nama', label: 'Nama' }, { key: 'Sandi', label: 'Sandi Baru' }, { key: 'Hasil', label: 'Keterangan' }];
    UI.openModal('Sandi Baru (simpan sekarang — hanya tampil sekali)',
      '<div class="flex flex-col gap-3">' +
        '<div class="max-h-[50vh] overflow-auto">' + UI.responsiveTable(list, kolom.map(function (c) { return c.key === 'Sandi' ? { key: 'Sandi', label: 'Sandi Baru', mono: true, bold: true } : c; })) + '</div>' +
        '<div class="flex flex-wrap justify-end gap-2">' +
          '<button type="button" id="sd-xlsx" class="btn-pill btn-mint text-xs">Unduh Excel</button>' +
          '<button type="button" id="sd-pdf" class="btn-pill btn-primary text-xs">Cetak PDF</button>' +
        '</div>' +
        '<p class="text-[11px] text-slate-500">Bagikan sandi secara pribadi kepada masing-masing pengguna, lalu minta mereka menggantinya.</p>' +
      '</div>');
    document.getElementById('sd-xlsx').onclick = function () { Exporter.exportExcel('sandi-akun-baru', 'Sandi Baru', list, kolom); };
    document.getElementById('sd-pdf').onclick = function () { Exporter.exportTablePdf('sandi-akun-baru', 'Daftar Sandi Akun Baru', 'RAHASIA — bagikan secara pribadi', list, kolom); };
  }

  /* v1.12.4 Pindah / Koreksi Kelas siswa — semua data terkait ikut disamakan */
  function modalPindahKelas(kelas, selesai) {
    var opsi = function (pilih) { return kelas.map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '"' + (k.KelasID === pilih ? ' selected' : '') + '>' + UI.esc(k.NamaKelas) + '</option>'; }).join(''); };
    UI.openModal('Pindah / Koreksi Kelas Siswa',
      '<div class="flex flex-col gap-3 text-sm">' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<label class="flex flex-col gap-1"><span class="text-xs font-semibold">Kelas asal</span><select id="pk-asal" class="' + INPUT + '"><option value="">— pilih —</option>' + opsi(_filterKelas) + '</select></label>' +
          '<label class="flex flex-col gap-1"><span class="text-xs font-semibold">Kelas tujuan (yang benar)</span><select id="pk-tuju" class="' + INPUT + '"><option value="">— pilih —</option>' + opsi('') + '</select></label>' +
        '</div>' +
        '<input id="pk-cari" placeholder="Cari nama / NIS..." class="' + INPUT + '">' +
        '<div id="pk-daftar" class="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/10 p-2 text-xs text-slate-500">Pilih kelas asal untuk menampilkan siswa.</div>' +
        '<div class="flex flex-col gap-1.5 text-xs">' +
          '<label class="flex items-start gap-2 cursor-pointer"><input type="radio" name="pk-mode" value="koreksi" checked class="mt-0.5"><span><b>Koreksi salah kelas</b> — siswa salah dimasukkan kelas. Semua presensi, nilai, izin, penilaian & presensi ekskul <b>tahun ajaran aktif</b> ikut dipindah ke kelas tujuan. Bila proses sebelumnya berhenti di tengah, pilih kelas asal = kelas siswa sekarang lalu ulangi — aman diulang.</span></label>' +
          '<label class="flex items-start gap-2 cursor-pointer"><input type="radio" name="pk-mode" value="mutasi" class="mt-0.5"><span><b>Mutasi / pindah rombel</b> — siswa memang pindah kelas mulai sekarang. Riwayat lama tetap tercatat di kelas lama.</span></label>' +
        '</div>' +
        '<div id="pk-hasil"></div>' +
        '<div class="flex flex-wrap justify-end gap-2"><button type="button" id="pk-pratinjau" class="btn-pill btn-outline text-sm">Pratinjau</button><button type="button" id="pk-simpan" class="btn-pill btn-primary text-sm" disabled>Pindahkan</button></div>' +
      '</div>');
    var siswa = [], dipilih = {};
    var daftarEl = document.getElementById('pk-daftar'), hasilEl = document.getElementById('pk-hasil'), btnSimpan = document.getElementById('pk-simpan');
    var tampil = function () {
      var asal = document.getElementById('pk-asal').value, q = document.getElementById('pk-cari').value.toLowerCase().trim();
      if (!asal) { daftarEl.innerHTML = 'Pilih kelas asal untuk menampilkan siswa.'; return; }
      var list = siswa.filter(function (s) { return s.KelasID === asal && (!q || String(s.NamaLengkap).toLowerCase().indexOf(q) > -1 || String(s.NIS).indexOf(q) > -1); });
      daftarEl.innerHTML = list.length ? '<label class="flex items-center gap-2 py-1 font-semibold text-slate-700 dark:text-slate-200"><input type="checkbox" id="pk-semua"> Pilih semua (' + list.length + ')</label>' +
        list.map(function (s) { return '<label class="flex items-center gap-2 py-1 text-slate-700 dark:text-slate-200"><input type="checkbox" data-pk-sis="' + UI.esc(s.SiswaID) + '"' + (dipilih[s.SiswaID] ? ' checked' : '') + '> ' + UI.esc(s.NamaLengkap) + ' <span class="text-slate-400">' + UI.esc(s.NIS || '') + '</span></label>'; }).join('') : 'Tidak ada siswa di kelas ini.';
      daftarEl.querySelectorAll('[data-pk-sis]').forEach(function (c) { c.onchange = function () { if (c.checked) dipilih[c.getAttribute('data-pk-sis')] = 1; else delete dipilih[c.getAttribute('data-pk-sis')]; btnSimpan.disabled = true; }; });
      var semua = document.getElementById('pk-semua');
      if (semua) semua.onchange = function () { daftarEl.querySelectorAll('[data-pk-sis]').forEach(function (c) { c.checked = semua.checked; c.onchange(); }); };
    };
    var muat = function () {
      return API.call('master.list', { entity: 'siswa' }, { force: true }).then(function (r) {
        siswa = (r.data && (r.data.rows || r.data)) || [];
        if (!Array.isArray(siswa)) siswa = [];
        tampil();
      });
    };
    muat();
    document.getElementById('pk-asal').onchange = function () { dipilih = {}; btnSimpan.disabled = true; tampil(); };
    document.getElementById('pk-cari').oninput = tampil;
    document.getElementById('pk-tuju').onchange = function () { btnSimpan.disabled = true; };
    document.querySelectorAll('input[name="pk-mode"]').forEach(function (x) { x.onchange = function () { btnSimpan.disabled = true; }; });
    var kirim = function (pratinjau) {
      var ids = Object.keys(dipilih), tuju = document.getElementById('pk-tuju').value;
      var mode = (document.querySelector('input[name="pk-mode"]:checked') || {}).value || 'koreksi';
      if (!ids.length) { UI.toast('Centang siswa yang akan dipindah.', 'warning'); return null; }
      if (!tuju) { UI.toast('Pilih kelas tujuan.', 'warning'); return null; }
      if (tuju === document.getElementById('pk-asal').value && mode === 'mutasi') { UI.toast('Kelas tujuan sama dengan kelas asal.', 'warning'); return null; }
      return API.call('siswa.pindahKelas', { siswaIds: ids, kelasId: tuju, mode: mode, pratinjau: pratinjau });
    };
    var ringkas = function (d, mode) {
      var bar = [['Data siswa', d.siswa], ['Buku induk', d.bukuInduk], ['Anggota ekskul', d.ekskul]];
      if (mode === 'koreksi') bar = bar.concat([['Presensi', d.presensi], ['Nilai', d.nilai], ['Izin', d.izin], ['Penilaian', d.penilaian], ['Presensi ekskul', d.presensiEkskul]]);
      return '<div class="rounded-xl bg-light-surface-low dark:bg-white/5 p-3 text-xs flex flex-col gap-1">' +
        '<p class="font-semibold">' + d.daftar.length + ' siswa: ' + UI.esc(d.daftar.slice(0, 4).map(function (x) { return x.NamaLengkap + ' (' + x.dari + ' → ' + x.ke + ')'; }).join(', ')) + (d.daftar.length > 4 ? ', …' : '') + '</p>' +
        '<p class="text-slate-500">' + bar.map(function (b) { return b[0] + ': <b>' + b[1] + '</b>'; }).join(' · ') + (mode === 'koreksi' && d.tahunAjaran ? ' — riwayat tahun ajaran ' + UI.esc(d.tahunAjaran) : '') + '</p></div>';
    };
    document.getElementById('pk-pratinjau').onclick = function () {
      UI.withBusy(this, async function () {
        var pr = kirim(true); if (!pr) return; var r = await pr;
        if (!r.success) { UI.toast(r.message, 'error'); return; }
        hasilEl.innerHTML = ringkas(r.data, (document.querySelector('input[name="pk-mode"]:checked') || {}).value);
        btnSimpan.disabled = !r.data.daftar.length;
      });
    };
    btnSimpan.onclick = function () {
      UI.withBusy(this, async function () {
        var pr = kirim(false); if (!pr) return; var r = await pr;
        var adaPeringatan = r.success && r.data && r.data.peringatan && r.data.peringatan.length;
        UI.toast(adaPeringatan ? 'Sebagian data gagal — lihat keterangan di bawah.' : r.message, r.success && !adaPeringatan ? 'success' : adaPeringatan ? 'warning' : 'error');
        btnSimpan.disabled = true;
        if (r.success && !adaPeringatan) { UI.closeModal(); if (selesai) selesai(); return; }
        hasilEl.innerHTML = '<div class="rounded-xl p-3 text-xs ' + (r.success ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200' : 'bg-red-50 text-red-700 dark:bg-red-500/10') + '">' + UI.esc(r.message) + '</div>';
        // muat ulang agar daftar mengikuti kelas siswa yang sebenarnya sekarang
        dipilih = {}; await muat(); if (selesai) selesai();
      });
    };
  }


  /* ==========================================================================
   * v1.13 LULUS & NAIK KELAS
   * ========================================================================== */
  var _kn = { tab: 'proses', aturan: null, kecuali: {}, cari: '', tahun: '' };
  function renderKenaikan(el) {
    el.innerHTML = '<div class="h-40 rounded-3xl bg-light-surface-low dark:bg-white/5 animate-pulse"></div>';
    API.call('kenaikan.data', {}, { force: true }).then(function (r) {
      if (!r.success) { el.innerHTML = '<p class="text-sm text-danger">' + UI.esc(r.message) + '</p>'; return; }
      var d = r.data;
      if (!_kn.aturan) { _kn.aturan = {}; d.kelas.forEach(function (k) { _kn.aturan[k.KelasID] = k.saran; }); }
      if (!_kn.tahun) _kn.tahun = d.tahunAjaran || '';
      gambarKenaikan(el, d);
    });
  }
  function gambarKenaikan(el, d) {
    var tab = function (id, ikon, label) { return '<button type="button" data-kn-tab="' + id + '" class="-mb-px pb-2.5 pt-1 border-b-2 text-sm font-semibold flex items-center gap-1.5 ' + (_kn.tab === id ? 'border-light-primary text-light-primary' : 'border-transparent text-slate-500 hover:text-slate-800') + '"><span class="material-symbols-outlined text-lg">' + ikon + '</span>' + label + '</button>'; };
    el.innerHTML = '<div class="flex flex-col gap-5">' +
      '<div class="flex flex-wrap gap-5 border-b border-slate-200 dark:border-white/10">' + tab('proses', 'upgrade', 'Proses Naik Kelas & Kelulusan') + tab('alumni', 'school', 'Data Lulusan (' + d.alumni.length + ')') + '</div>' +
      '<div id="kn-isi"></div></div>';
    el.querySelectorAll('[data-kn-tab]').forEach(function (b) { b.onclick = function () { _kn.tab = b.getAttribute('data-kn-tab'); gambarKenaikan(el, d); }; });
    var isi = document.getElementById('kn-isi');
    if (_kn.tab === 'alumni') return gambarAlumni(isi, el, d);
    gambarProses(isi, el, d);
  }
  function opsiTujuan(d, pilih, kecuali) {
    return '<option value=""' + (!pilih ? ' selected' : '') + '>— Tidak diproses —</option>' +
      '<option value="LULUS"' + (pilih === 'LULUS' ? ' selected' : '') + '>🎓 Lulus</option>' +
      '<optgroup label="Naik / pindah ke kelas">' + d.kelas.slice().sort(function (a, b) { return a.Tingkat - b.Tingkat || String(a.NamaKelas).localeCompare(String(b.NamaKelas), 'id', { numeric: true }); })
        .map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '"' + (pilih === k.KelasID ? ' selected' : '') + '>' + (k.KelasID === kecuali ? 'Tinggal di ' : 'Naik ke ') + UI.esc(k.NamaKelas) + '</option>'; }).join('') + '</optgroup>';
  }
  function itemKenaikan(d) {
    var items = [];
    d.kelas.forEach(function (k) {
      var tujuan = _kn.aturan[k.KelasID];
      k.siswa.forEach(function (s) {
        var x = _kn.kecuali[s.SiswaID], t = x !== undefined ? x : tujuan;
        if (!t) return;
        if (t === 'LULUS') items.push({ SiswaID: s.SiswaID, aksi: 'lulus' });
        else if (t === k.KelasID || t === 'TINGGAL') items.push({ SiswaID: s.SiswaID, aksi: 'tinggal' });
        else items.push({ SiswaID: s.SiswaID, aksi: 'naik', kelasTujuan: t });
      });
    });
    return items;
  }
  function gambarProses(isi, el, d) {
    var namaKelas = {}; d.kelas.forEach(function (k) { namaKelas[k.KelasID] = k.NamaKelas; });
    var jmlSiswa = d.kelas.reduce(function (a, k) { return a + k.siswa.length; }, 0);
    isi.innerHTML =
      '<div class="flex flex-col gap-4">' +
        '<div class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-start justify-between gap-3"><div class="flex items-center gap-3"><span class="w-11 h-11 rounded-2xl bg-light-primary text-white flex items-center justify-center"><span class="material-symbols-outlined">upgrade</span></span><div><h2 class="font-title font-bold text-lg leading-tight">Kenaikan Kelas & Kelulusan</h2><p class="text-xs text-slate-500">Tahun ajaran aktif: <b>' + UI.esc(d.tahunAjaran || '-') + '</b> • ' + jmlSiswa + ' siswa aktif di ' + d.kelas.length + ' kelas</p></div></div>' +
            '<label class="flex flex-col gap-1 text-xs"><span class="font-semibold">Tahun pelajaran kelulusan</span><input id="kn-tahun" value="' + UI.esc(_kn.tahun) + '" placeholder="mis. 2026/2027" class="' + INPUT + ' w-48"></label></div>' +
          '<ol class="text-xs text-slate-600 dark:text-slate-300 list-decimal pl-5 flex flex-col gap-0.5">' +
            '<li>Tujuan setiap kelas sudah disarankan otomatis (tingkat berikutnya dengan huruf rombel yang sama; tingkat tertinggi = <b>Lulus</b>). Ubah bila perlu.</li>' +
            '<li>Siswa yang <b>tinggal kelas</b> atau berbeda tujuan: klik <b>Atur per siswa</b>.</li>' +
            '<li>Klik <b>Pratinjau</b>, lalu <b>Proses</b>. Semua kelas diproses sekaligus berdasarkan data sebelum diproses, jadi urutan kelas tidak berpengaruh.</li>' +
            '<li>Riwayat presensi, nilai & jurnal tahun lalu tetap tercatat di kelas lama. Siswa lulus menjadi alumni (status Lulus) dan Buku Induk bagian 6 terisi otomatis.</li>' +
          '</ol>' +
        '</div>' +
        '<div class="sirfal-card p-0 overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-sm min-w-[680px]"><thead class="bg-light-surface-low dark:bg-white/5 text-xs text-slate-500"><tr><th class="text-left px-4 py-3">Kelas sekarang</th><th class="text-left px-3">Wali kelas</th><th class="px-3">Siswa aktif</th><th class="text-left px-3">Tujuan</th><th class="px-3">Per siswa</th></tr></thead><tbody>' +
          d.kelas.map(function (k) {
            var exc = k.siswa.filter(function (s) { return _kn.kecuali[s.SiswaID] !== undefined; }).length;
            return '<tr class="border-t border-slate-100 dark:border-white/5"><td class="px-4 py-2.5"><span class="font-semibold">' + UI.esc(k.NamaKelas) + '</span> <span class="text-[11px] text-slate-400">tingkat ' + (k.Tingkat || '?') + '</span></td>' +
              '<td class="px-3 text-xs text-slate-600">' + UI.esc(k.NamaWaliKelas || '-') + '</td><td class="px-3 text-center font-mono">' + k.siswa.length + '</td>' +
              '<td class="px-3 py-2"><select data-kn-aturan="' + UI.esc(k.KelasID) + '" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1.5 min-w-[170px] ' + (_kn.aturan[k.KelasID] === 'LULUS' ? 'text-emerald-700 font-semibold' : '') + '">' + opsiTujuan(d, _kn.aturan[k.KelasID], k.KelasID) + '</select></td>' +
              '<td class="px-3 text-center"><button type="button" data-kn-atur="' + UI.esc(k.KelasID) + '" class="btn-pill btn-outline text-xs min-h-[32px] px-3"' + (k.siswa.length ? '' : ' disabled') + '>Atur per siswa' + (exc ? ' <span class="ml-1 px-1.5 rounded-full bg-amber-100 text-amber-800">' + exc + '</span>' : '') + '</button></td></tr>';
          }).join('') +
        '</tbody></table></div></div>' +
        '<div id="kn-ringkas"></div>' +
        '<div class="flex flex-wrap justify-end gap-2"><button type="button" id="kn-pratinjau" class="btn-pill btn-outline text-sm">Pratinjau</button><button type="button" id="kn-proses" class="btn-pill btn-primary text-sm" disabled><span class="material-symbols-outlined text-base">task_alt</span>Proses Kenaikan & Kelulusan</button></div>' +
      '</div>';
    var tombolProses = document.getElementById('kn-proses');
    var kunci = function () { tombolProses.disabled = true; document.getElementById('kn-ringkas').innerHTML = ''; };
    document.getElementById('kn-tahun').oninput = function () { _kn.tahun = this.value; };
    isi.querySelectorAll('[data-kn-aturan]').forEach(function (sel) { sel.onchange = function () { _kn.aturan[sel.getAttribute('data-kn-aturan')] = sel.value; gambarProses(isi, el, d); }; });
    isi.querySelectorAll('[data-kn-atur]').forEach(function (b) { b.onclick = function () { aturPerSiswa(d, b.getAttribute('data-kn-atur'), function () { gambarProses(isi, el, d); }); }; });
    document.getElementById('kn-pratinjau').onclick = function () {
      UI.withBusy(this, async function () {
        var items = itemKenaikan(d);
        if (!items.length) { UI.toast('Belum ada kelas yang diberi tujuan.', 'warning'); return; }
        var r = await API.call('kenaikan.proses', { items: items, pratinjau: true, tahunLulus: _kn.tahun });
        if (!r.success) { UI.toast(r.message, 'error'); return; }
        var x = r.data;
        document.getElementById('kn-ringkas').innerHTML = '<div class="grid grid-cols-2 sm:grid-cols-4 gap-3">' +
          [['upgrade', x.naik, 'Naik kelas', 'bg-emerald-50 text-emerald-700'], ['school', x.lulus, 'Lulus', 'bg-blue-50 text-blue-700'], ['replay', x.tinggal, 'Tinggal kelas', 'bg-amber-50 text-amber-700'], ['groups', x.naik + x.lulus + x.tinggal, 'Total diproses', 'bg-slate-100 text-slate-700']].map(function (c) {
            return '<div class="flex items-center gap-3 p-3 rounded-2xl bg-white dark:bg-dark-surface-2 border border-slate-200/70 dark:border-white/10"><span class="w-10 h-10 rounded-xl flex items-center justify-center ' + c[3] + '"><span class="material-symbols-outlined">' + c[0] + '</span></span><div><p class="font-title font-bold text-lg leading-none">' + c[1] + '</p><p class="text-[11px] text-slate-500 mt-1">' + c[2] + '</p></div></div>';
          }).join('') + '</div>' +
          (x.perTujuan.length ? '<p class="text-xs text-slate-500 mt-2">Kelas tujuan: ' + x.perTujuan.map(function (t) { return UI.esc(t.kelas) + ' (' + t.jumlah + ')'; }).join(', ') + '</p>' : '');
        tombolProses.disabled = false;
      });
    };
    tombolProses.onclick = function () {
      var btn = this;
      var items = itemKenaikan(d), lulus = items.filter(function (i) { return i.aksi === 'lulus'; }).length, naik = items.filter(function (i) { return i.aksi === 'naik'; }).length;
      var ketik = prompt('Proses ' + naik + ' siswa naik kelas dan ' + lulus + ' siswa lulus' + (lulus ? ' (tahun ' + (_kn.tahun || '-') + ')' : '') + '?\n\nKetik PROSES untuk melanjutkan:');
      if (String(ketik || '').trim().toUpperCase() !== 'PROSES') { UI.toast('Dibatalkan.', 'info'); return; }
      UI.withBusy(btn, async function () {
        var r = await API.call('kenaikan.proses', { items: items, tahunLulus: _kn.tahun });
        UI.toast(r.message, r.success ? (r.data && r.data.peringatan && r.data.peringatan.length ? 'warning' : 'success') : 'error');
        if (r.success) { _kn.aturan = null; _kn.kecuali = {}; renderKenaikan(el); }
      });
    };
    void kunci;
  }
  function aturPerSiswa(d, kelasId, selesai) {
    var k = d.kelas.filter(function (x) { return x.KelasID === kelasId; })[0];
    var bawaan = _kn.aturan[kelasId];
    var label = function (t) { return !t ? 'tidak diproses' : t === 'LULUS' ? 'Lulus' : t === kelasId ? 'Tinggal kelas' : 'naik ke ' + ((d.kelas.filter(function (x) { return x.KelasID === t; })[0] || {}).NamaKelas || '?'); };
    UI.openModal('Atur per siswa — Kelas ' + k.NamaKelas,
      '<div class="flex flex-col gap-3 text-sm"><p class="text-xs text-slate-500">Bawaan kelas ini: <b>' + UI.esc(label(bawaan)) + '</b>. Ubah hanya siswa yang berbeda (mis. tinggal kelas).</p>' +
      '<div class="max-h-[55vh] overflow-y-auto flex flex-col divide-y divide-slate-100 dark:divide-white/5">' +
        k.siswa.map(function (s, i) {
          var nilai = _kn.kecuali[s.SiswaID] !== undefined ? _kn.kecuali[s.SiswaID] : '__ikut';
          return '<div class="flex flex-wrap items-center justify-between gap-2 py-2"><span class="text-sm">' + (i + 1) + '. <b>' + UI.esc(s.NamaLengkap) + '</b> <span class="text-xs text-slate-400">' + UI.esc(s.NIS || '') + '</span></span>' +
            '<select data-kn-sis="' + UI.esc(s.SiswaID) + '" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1 min-w-[170px]"><option value="__ikut"' + (nilai === '__ikut' ? ' selected' : '') + '>Ikuti kelas (' + UI.esc(label(bawaan)) + ')</option>' +
            '<option value="TINGGAL"' + (nilai === 'TINGGAL' ? ' selected' : '') + '>Tinggal kelas</option>' +
            opsiTujuan(d, nilai === '__ikut' || nilai === 'TINGGAL' ? '__x' : nilai, kelasId).replace('<option value="" selected>', '<option value="">').replace('— Tidak diproses —', 'Tidak diproses') + '</select></div>';
        }).join('') +
      '</div><div class="flex justify-end gap-2"><button type="button" id="kn-sis-simpan" class="btn-pill btn-primary text-sm">Simpan</button></div></div>');
    document.getElementById('kn-sis-simpan').onclick = function () {
      document.querySelectorAll('[data-kn-sis]').forEach(function (sel) {
        var id = sel.getAttribute('data-kn-sis');
        if (sel.value === '__ikut') delete _kn.kecuali[id]; else _kn.kecuali[id] = sel.value;
      });
      UI.closeModal(); selesai();
    };
  }
  function gambarAlumni(isi, el, d) {
    var tahunList = {}; d.alumni.forEach(function (a) { tahunList[a.TahunLulus || '-'] = 1; });
    var tahunPilih = _kn.tahunAlumni || '', dipilih = {};
    var filter = function () { var q = (_kn.cari || '').toLowerCase(); return d.alumni.filter(function (a) { return (!tahunPilih || (a.TahunLulus || '-') === tahunPilih) && (!q || (a.NamaLengkap + ' ' + a.NIS + ' ' + a.NISN).toLowerCase().indexOf(q) > -1); }); };
    isi.innerHTML = '<div class="sirfal-card p-5 flex flex-col gap-3">' +
      '<div class="flex flex-wrap items-center justify-between gap-2"><div class="flex flex-wrap gap-2">' +
        '<input id="kn-cari" value="' + UI.esc(_kn.cari || '') + '" placeholder="Cari nama / NIS / NISN..." class="' + INPUT + ' w-60">' +
        '<select id="kn-thn" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><option value="">Semua tahun lulus</option>' + Object.keys(tahunList).sort().reverse().map(function (t) { return '<option' + (t === tahunPilih ? ' selected' : '') + '>' + UI.esc(t) + '</option>'; }).join('') + '</select></div>' +
        '<div class="flex flex-wrap gap-2"><button type="button" id="kn-aktifkan" class="btn-pill btn-outline text-xs" style="display:none">Batalkan lulus (aktifkan)</button><button type="button" id="kn-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="kn-pdf" class="btn-pill btn-outline text-xs">PDF</button></div></div>' +
      '<div id="kn-tbl"></div></div>';
    var tbl = function () {
      var rows = filter();
      document.getElementById('kn-tbl').innerHTML = rows.length ? UI.responsiveTable(rows, [
        { key: '_c', label: 'Pilih', render: function (r) { return '<input type="checkbox" data-kn-al="' + UI.esc(r.SiswaID) + '"' + (dipilih[r.SiswaID] ? ' checked' : '') + '>'; } },
        { key: 'NIS', label: 'NIS', mono: true }, { key: 'NISN', label: 'NISN', mono: true }, { key: 'NamaLengkap', label: 'Nama', bold: true }, { key: 'JenisKelamin', label: 'L/P' },
        { key: 'NamaKelas', label: 'Kelas terakhir' }, { key: 'TahunLulus', label: 'Tahun lulus' }, { key: 'Melanjutkan', label: 'Melanjutkan ke' }
      ], { limit: 50 }) : '<p class="text-sm text-slate-500 py-6 text-center">Belum ada data lulusan.</p>';
      document.querySelectorAll('[data-kn-al]').forEach(function (c) { c.onchange = function () { var id = c.getAttribute('data-kn-al'); if (c.checked) dipilih[id] = 1; else delete dipilih[id]; document.querySelectorAll('[data-kn-al="' + id + '"]').forEach(function (x) { x.checked = c.checked; }); document.getElementById('kn-aktifkan').style.display = Object.keys(dipilih).length ? '' : 'none'; }; });
    };
    tbl();
    document.getElementById('kn-cari').oninput = function () { _kn.cari = this.value; tbl(); };
    document.getElementById('kn-thn').onchange = function () { tahunPilih = _kn.tahunAlumni = this.value; tbl(); };
    var kolom = [{ key: 'NIS', label: 'NIS' }, { key: 'NISN', label: 'NISN' }, { key: 'NamaLengkap', label: 'Nama Lengkap' }, { key: 'JenisKelamin', label: 'L/P' }, { key: 'NamaKelas', label: 'Kelas Terakhir' }, { key: 'TahunLulus', label: 'Tahun Lulus' }, { key: 'Melanjutkan', label: 'Melanjutkan ke' }];
    document.getElementById('kn-xlsx').onclick = function () { Exporter.exportExcel('data-lulusan' + (tahunPilih ? '-' + tahunPilih.replace(/\W+/g, '-') : ''), 'Lulusan', filter(), kolom); };
    document.getElementById('kn-pdf').onclick = function () { Exporter.pdfResmi({ judul: 'Data Lulusan', sub: tahunPilih ? 'Tahun pelajaran ' + tahunPilih : 'Semua tahun', kolom: [{ key: 'no', label: 'No', w: 9, align: 'center' }].concat(kolom), rows: filter().map(function (r, i) { return Object.assign({ no: i + 1 }, r); }), namaFile: 'data-lulusan', ttd: { kanan: { jabatan: 'Waka Kurikulum' } } }); };
    document.getElementById('kn-aktifkan').onclick = function () {
      var ids = Object.keys(dipilih);
      if (!ids.length || !confirm('Batalkan status lulus ' + ids.length + ' siswa? Siswa kembali Aktif di kelas terakhirnya.')) return;
      UI.withBusy(this, async function () {
        var r = await API.call('kenaikan.proses', { items: ids.map(function (id) { return { SiswaID: id, aksi: 'aktifkan' }; }) });
        UI.toast(r.message, r.success ? 'success' : 'error');
        if (r.success) renderKenaikan(el);
      });
    };
  }

  global.MasterView = { render: render };
})(window);
