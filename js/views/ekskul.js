/**
 * ekskul.js — Menu Ekstrakurikuler:
 *  1. Daftar Ekstrakurikuler (siswa mendaftar; admin mengelola ekskul & pembina)
 *  2. Anggota Disetujui Pembina (pembina menyetujui / menolak pendaftaran)
 *  3. Presensi Latihan (QR): pembina membuka sesi -> QR berganti tiap 30 detik ->
 *     siswa memindai dari akunnya; pembina juga bisa scan kartu pelajar / centang manual
 *  4. Rekap Absensi Latihan (akun pembina)
 *  5. Jurnal Ekskul (pertemuan & supervisi)
 */
(function (global) {
  'use strict';

  var _eksPilih = '';
  var _rekapBulan = '';
  var _timer = null;

  function hentikanTimer() { if (_timer) { clearInterval(_timer); _timer = null; } }
  function kartu(isi) { return '<div class="sirfal-card p-5 flex flex-col gap-4">' + isi + '</div>'; }
  function judul(t, s) { return '<div><h2 class="font-title font-bold text-lg">' + t + '</h2>' + (s ? '<p class="text-xs text-slate-500">' + s + '</p>' : '') + '</div>'; }
  var kelasInput = 'class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm w-full"';
  function hariIni() { var t = new Date(); return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }

  function render(container, subTab) {
    hentikanTimer();
    if (AkademikViews.hentikanScan) AkademikViews.hentikanScan();
    var tabs = Auth.subTabs('ekskul');
    if (!tabs.length) { container.innerHTML = '<p class="text-sm text-slate-500">Menu tidak tersedia untuk peran ini.</p>'; return; }
    var active = tabs.some(function (t) { return t.id === subTab; }) ? subTab : tabs[0].id;
    container.innerHTML = '<div class="flex flex-col gap-5 view-enter">' + AkademikViews.tabBar('ekskul', tabs, active) + '<div id="ekskul-body"></div></div>';
    var body = document.getElementById('ekskul-body');
    if (active === 'persetujuan') renderPersetujuan(body);
    else if (active === 'presensi') renderPresensi(body);
    else if (active === 'rekap') renderRekap(body);
    else if (active === 'jurnal') AkademikViews.renderEkskulJurnal(body);
    else renderDaftar(body);
  }

  function pilihEkskulHtml(list) {
    if (!_eksPilih || !list.some(function (e) { return e.EkskulID === _eksPilih; })) _eksPilih = list.length ? list[0].EkskulID : '';
    return '<select id="eks-pilih" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs">' + list.map(function (e) {
      return '<option value="' + UI.esc(e.EkskulID) + '" ' + (e.EkskulID === _eksPilih ? 'selected' : '') + '>' + UI.esc(e.NamaEkskul) + '</option>';
    }).join('') + '</select>';
  }

  /* ==========================================================================
   * 1. DAFTAR EKSTRAKURIKULER
   * ========================================================================== */
  function renderDaftar(body) {
    body.innerHTML = kartu('<div class="flex flex-wrap items-center justify-between gap-3">' + judul('Daftar Ekstrakurikuler', 'Pendaftaran siswa berlaku setelah disetujui pembina ekstrakurikuler.') + '<span id="eks-aksi"></span></div><div id="eks-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-sm text-slate-500">Memuat...</div>') +
      '<div id="eks-saya"></div>';
    function load() {
      API.swr('ekskul.data', {}, function (d) {
        if (!d || !d.ekskul) return;
        var grid = document.getElementById('eks-grid');
        if (!grid) return;
        var statusSaya = {};
        if (d.isSiswa) d.anggota.forEach(function (a) { if (!statusSaya[a.EkskulID] || a.Status !== 'Ditolak') statusSaya[a.EkskulID] = a.Status; });
        grid.innerHTML = d.ekskul.length ? d.ekskul.map(function (e) {
          var st = statusSaya[e.EkskulID];
          var penuh = Number(e.Kuota) > 0 && e.JumlahAnggota >= Number(e.Kuota);
          var aksi = '';
          if (d.isSiswa) {
            aksi = st && st !== 'Ditolak' && st !== 'Keluar' ? UI.statusBadge(st === 'Disetujui' ? 'Disetujui' : 'Menunggu')
              : (penuh ? '<span class="text-xs text-danger font-semibold">Kuota penuh</span>' : '<button type="button" data-daftar="' + UI.esc(e.EkskulID) + '" class="btn-pill btn-primary text-xs min-h-[34px] px-3">Daftar</button>');
          } else if (d.bolehTambahEkskul) {
            aksi = '<button type="button" data-ubah="' + UI.esc(e.EkskulID) + '" class="px-3 py-1 rounded-full bg-light-surface-low dark:bg-dark-surface-2 text-xs font-semibold">Ubah</button>';
          }
          var pct = Number(e.Kuota) > 0 ? Math.min(100, Math.round(e.JumlahAnggota / Number(e.Kuota) * 100)) : 0;
          return '<article class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 flex flex-col gap-3">' +
            '<div class="flex items-start justify-between gap-2"><div class="min-w-0"><p class="font-bold text-slate-900 dark:text-white">' + UI.esc(e.NamaEkskul) + '</p>' +
            '<p class="text-xs text-slate-500">' + UI.esc(e.Kategori || 'Umum') + '</p></div>' + aksi + '</div>' +
            '<div class="text-xs text-slate-600 dark:text-slate-300 flex flex-col gap-1">' +
              '<span class="flex items-center gap-1.5"><span class="material-symbols-outlined text-sm">person</span>Pembina: ' + UI.esc(e.NamaPembina || '-') + '</span>' +
              '<span class="flex items-center gap-1.5"><span class="material-symbols-outlined text-sm">schedule</span>' + UI.esc(e.JadwalHari || '-') + ' ' + UI.esc(e.Jam || '') + '</span>' +
            '</div>' +
            '<div><div class="flex justify-between text-[11px] text-slate-500 mb-1"><span>Anggota</span><span class="font-mono">' + e.JumlahAnggota + (Number(e.Kuota) ? ' / ' + e.Kuota : '') + '</span></div>' +
            '<div class="h-1.5 rounded-full bg-slate-200 dark:bg-white/10"><div class="h-full rounded-full bg-light-primary" style="width:' + pct + '%"></div></div></div>' +
          '</article>';
        }).join('') : '<p>Belum ada ekstrakurikuler.</p>';
        var aksiAtas = document.getElementById('eks-aksi');
        if (aksiAtas) aksiAtas.innerHTML = d.bolehTambahEkskul ? '<button type="button" id="eks-tambah" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">add</span>Tambah Ekskul</button>' : '';
        var bt = document.getElementById('eks-tambah');
        if (bt) bt.onclick = function () { formEkskul({}, load); };
        grid.querySelectorAll('[data-ubah]').forEach(function (b) {
          b.onclick = function () { formEkskul(d.ekskul.filter(function (e) { return e.EkskulID === b.getAttribute('data-ubah'); })[0], load); };
        });
        grid.querySelectorAll('[data-daftar]').forEach(function (b) {
          b.onclick = function () { formDaftar(d, b.getAttribute('data-daftar'), load); };
        });
        var saya = document.getElementById('eks-saya');
        if (saya) saya.innerHTML = d.isSiswa ? kartu(judul('Pendaftaran Saya') + UI.responsiveTable(d.anggota, [
          { key: 'NamaEkskul', label: 'Ekstrakurikuler', bold: true },
          { key: 'NamaSiswa', label: 'Siswa' },
          { key: 'TanggalDaftar', label: 'Tanggal Daftar', mono: true },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } },
          { key: 'DiprosesOleh', label: 'Diproses Oleh' }
        ])) : '';
      });
    }
    load();
  }

  function formDaftar(d, ekskulId, onDone) {
    var e = d.ekskul.filter(function (x) { return x.EkskulID === ekskulId; })[0];
    UI.openModal('Daftar ' + e.NamaEkskul,
      '<form id="f-eks-daftar" class="flex flex-col gap-3">' +
        (d.anakSaya.length > 1 ? '<label class="text-xs font-semibold flex flex-col gap-1">Siswa<select name="SiswaID" ' + kelasInput + '>' + d.anakSaya.map(function (s) { return '<option value="' + UI.esc(s.SiswaID) + '">' + UI.esc(s.NamaLengkap) + '</option>'; }).join('') + '</select></label>' : '') +
        '<label class="text-xs font-semibold flex flex-col gap-1">Alasan / motivasi (opsional)<textarea name="Alasan" rows="2" maxlength="200" ' + kelasInput + '></textarea></label>' +
        '<p class="text-xs text-slate-500">Pendaftaran akan diperiksa oleh pembina: ' + UI.esc(e.NamaPembina || '-') + '.</p>' +
        '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Kirim Pendaftaran</button></div>' +
      '</form>');
    var f = document.getElementById('f-eks-daftar');
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var fd = new FormData(f);
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('ekskul.daftar', { EkskulID: ekskulId, SiswaID: fd.get('SiswaID') || '', Alasan: fd.get('Alasan') });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); onDone(); }
      });
    };
  }

  function formEkskul(e, onDone) {
    e = e || {};
    var guru = ((App.bootData && App.bootData.guru) || []).filter(function (g) { return g.Status !== 'Nonaktif'; });
    UI.openModal(e.EkskulID ? 'Ubah Ekstrakurikuler' : 'Tambah Ekstrakurikuler',
      '<form id="f-eks" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        '<label class="sm:col-span-2 text-xs font-semibold flex flex-col gap-1">Nama Ekstrakurikuler<input required name="NamaEkskul" value="' + UI.esc(e.NamaEkskul || '') + '" ' + kelasInput + '></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Kategori<input name="Kategori" value="' + UI.esc(e.Kategori || '') + '" placeholder="Keagamaan / Olahraga / Seni" ' + kelasInput + '></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Pembina<select name="PembinaID" ' + kelasInput + '><option value="">— pilih guru —</option>' + guru.map(function (g) { return '<option value="' + UI.esc(g.GuruID) + '" ' + (g.GuruID === e.PembinaID ? 'selected' : '') + '>' + UI.esc(g.NamaLengkap) + '</option>'; }).join('') + '</select></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Hari Latihan<input name="JadwalHari" value="' + UI.esc(e.JadwalHari || '') + '" placeholder="Sabtu" ' + kelasInput + '></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Jam<input name="Jam" value="' + UI.esc(e.Jam || '') + '" placeholder="08:00 - 10:00" ' + kelasInput + '></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Kuota Anggota (0 = tanpa batas)<input type="number" min="0" name="Kuota" value="' + UI.esc(e.Kuota || 0) + '" ' + kelasInput + '></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Status<select name="Aktif" ' + kelasInput + '><option value="Ya">Aktif</option><option value="Tidak" ' + (e.Aktif === 'Tidak' ? 'selected' : '') + '>Nonaktif</option></select></label>' +
        '<p class="sm:col-span-2 text-[11px] text-slate-500">Guru yang dipilih sebagai pembina otomatis mendapat jabatan Pembina Ekstrakurikuler bila belum punya jabatan tambahan.</p>' +
        '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
      '</form>');
    var f = document.getElementById('f-eks');
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var row = { EkskulID: e.EkskulID || '' };
      new FormData(f).forEach(function (v, k) { row[k] = v; });
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('ekskul.simpan', { row: row });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); onDone(); }
      });
    };
  }

  /* ==========================================================================
   * 2. ANGGOTA DISETUJUI PEMBINA
   * ========================================================================== */
  var _filterStatus = 'Menunggu';
  function renderPersetujuan(body) {
    body.innerHTML = kartu(
      '<div class="flex flex-wrap items-center justify-between gap-3">' + judul('Persetujuan Anggota Ekstrakurikuler', 'Hanya pembina ekskul (atau pimpinan/Waka Kesiswaan) yang dapat menyetujui pendaftaran.') +
      '<div class="flex flex-wrap gap-2" id="ps-alat"></div></div>' +
      '<div id="ps-filter" class="flex flex-wrap gap-1.5"></div><div id="ps-tabel">Memuat...</div>');
    function load() {
      API.swr('ekskul.data', {}, function (d) {
        if (!d || !d.ekskul) return;
        var kelola = d.ekskul.filter(function (e) { return e.bolehKelola; });
        var alat = document.getElementById('ps-alat');
        if (!alat) return;
        if (!kelola.length) { document.getElementById('ps-tabel').innerHTML = '<p class="text-sm text-slate-500 py-6 text-center">Anda belum ditetapkan sebagai pembina ekstrakurikuler mana pun.</p>'; alat.innerHTML = ''; return; }
        alat.innerHTML = pilihEkskulHtml(kelola) + '<button type="button" id="ps-tambah" class="btn-pill btn-mint text-xs min-h-[36px] px-3"><span class="material-symbols-outlined text-base">person_add</span>Tambah Anggota</button>';
        document.getElementById('eks-pilih').onchange = function (ev) { _eksPilih = ev.target.value; load(); };
        document.getElementById('ps-tambah').onclick = function () { formTambahAnggota(load); };
        var rows = d.anggota.filter(function (a) { return a.EkskulID === _eksPilih; });
        var hitung = { Menunggu: 0, Disetujui: 0, Ditolak: 0, Keluar: 0 };
        rows.forEach(function (r) { if (hitung[r.Status] !== undefined) hitung[r.Status]++; });
        document.getElementById('ps-filter').innerHTML = ['Menunggu', 'Disetujui', 'Ditolak', 'Keluar', ''].map(function (s) {
          return '<button type="button" data-fs="' + s + '" class="px-3 py-1.5 rounded-full text-xs font-semibold ' + (_filterStatus === s ? 'bg-light-primary text-white' : 'bg-light-surface-low dark:bg-dark-surface-2') + '">' + (s || 'Semua') + (s ? ' (' + hitung[s] + ')' : '') + '</button>';
        }).join('');
        document.querySelectorAll('[data-fs]').forEach(function (b) { b.onclick = function () { _filterStatus = b.getAttribute('data-fs'); load(); }; });
        var tampil = rows.filter(function (r) { return !_filterStatus || r.Status === _filterStatus; });
        var el = document.getElementById('ps-tabel');
        el.innerHTML = UI.responsiveTable(tampil, [
          { key: 'NamaSiswa', label: 'Nama Siswa', bold: true },
          { key: 'NamaKelas', label: 'Kelas' },
          { key: 'TanggalDaftar', label: 'Tgl Daftar', mono: true },
          { key: 'Alasan', label: 'Alasan' },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } },
          { key: '_a', label: 'Aksi', render: function (r) {
            if (!r.AnggotaID) return '<span class="text-[11px] text-slate-400">Data lama</span>';
            if (r.Status === 'Menunggu') return '<span class="inline-flex gap-1"><button type="button" data-pr="' + r.AnggotaID + '" data-k="Disetujui" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Setujui</button><button type="button" data-pr="' + r.AnggotaID + '" data-k="Ditolak" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Tolak</button></span>';
            if (r.Status === 'Disetujui') return '<button type="button" data-pr="' + r.AnggotaID + '" data-k="Keluar" class="px-2.5 py-1 rounded-full bg-light-surface-low dark:bg-dark-surface-2 text-xs font-semibold">Keluarkan</button>';
            return '<span class="text-[11px] text-slate-400">' + UI.esc(r.DiprosesOleh || '') + '</span>';
          } }
        ]);
        el.querySelectorAll('[data-pr]').forEach(function (b) {
          b.onclick = function () {
            var k = b.getAttribute('data-k');
            if (k !== 'Disetujui' && !confirm(k === 'Ditolak' ? 'Tolak pendaftaran ini?' : 'Keluarkan anggota ini dari ekskul?')) return;
            UI.withBusy(b, async function () {
              var res = await API.call('ekskul.proses', { AnggotaID: b.getAttribute('data-pr'), keputusan: k });
              UI.toast(res.message, res.success ? 'success' : 'error');
              if (res.success) load();
            });
          };
        });
      });
    }
    load();
  }

  function formTambahAnggota(onDone) {
    var siswa = ((App.bootData && App.bootData.siswa) || []).filter(function (s) { return s.Status !== 'Nonaktif'; })
      .sort(function (a, b) { return String(a.NamaLengkap).localeCompare(String(b.NamaLengkap)); });
    UI.openModal('Tambah Anggota Langsung',
      '<form id="f-eks-tambah" class="flex flex-col gap-3">' +
        '<input id="cari-sis" type="search" placeholder="Cari nama / NIS..." ' + kelasInput + '>' +
        '<select name="SiswaID" size="8" required ' + kelasInput + '>' + siswa.map(function (s) { return '<option value="' + UI.esc(s.SiswaID) + '">' + UI.esc(s.NamaLengkap) + ' — ' + UI.esc(s.NamaKelas || '') + ' (' + UI.esc(s.NIS || '') + ')</option>'; }).join('') + '</select>' +
        '<p class="text-xs text-slate-500">Siswa yang ditambahkan pembina langsung berstatus Disetujui.</p>' +
        '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Tambahkan</button></div>' +
      '</form>');
    var f = document.getElementById('f-eks-tambah');
    document.getElementById('cari-sis').oninput = function (ev) {
      var q = ev.target.value.toLowerCase();
      Array.prototype.forEach.call(f.SiswaID.options, function (o) { o.hidden = q && o.text.toLowerCase().indexOf(q) < 0; });
    };
    f.onsubmit = function (ev) {
      ev.preventDefault();
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('ekskul.tambahAnggota', { EkskulID: _eksPilih, SiswaID: f.SiswaID.value });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); onDone(); }
      });
    };
  }

  /* ==========================================================================
   * 3. PRESENSI LATIHAN (QR)
   * ========================================================================== */
  function renderPresensi(body) {
    var u = API.getStoredUser() || {};
    if (u.role === 'SISWA') { renderPresensiSiswa(body); return; }
    body.innerHTML = '<div class="flex flex-col gap-5">' +
      kartu('<div class="flex flex-wrap items-center justify-between gap-3">' + judul('Presensi Latihan Ekstrakurikuler', 'Buka sesi latihan, tampilkan QR di layar/proyektor, lalu siswa memindai dari akun masing-masing.') + '<div id="pl-alat" class="flex flex-wrap gap-2"></div></div><div id="pl-sesi-aktif"></div>') +
      kartu(judul('Riwayat Sesi Latihan') + '<div id="pl-riwayat">Memuat...</div>') +
    '</div>';

    var ekskulKelola = [];
    API.swr('ekskul.data', {}, function (d) {
      if (!d || !d.ekskul) return;
      ekskulKelola = d.ekskul.filter(function (e) { return e.bolehKelola; });
      var alat = document.getElementById('pl-alat');
      if (!alat) return;
      if (!ekskulKelola.length) { document.getElementById('pl-riwayat').innerHTML = '<p class="text-sm text-slate-500 py-6 text-center">Anda belum ditetapkan sebagai pembina ekstrakurikuler.</p>'; return; }
      alat.innerHTML = pilihEkskulHtml(ekskulKelola) + '<button type="button" id="pl-buka" class="btn-pill btn-primary text-xs min-h-[36px] px-3"><span class="material-symbols-outlined text-base">qr_code_2</span>Buka Sesi Latihan</button>';
      document.getElementById('eks-pilih').onchange = function (ev) { _eksPilih = ev.target.value; hentikanTimer(); muatSesi(); };
      document.getElementById('pl-buka').onclick = formBukaSesi;
      muatSesi();
    });

    function formBukaSesi() {
      UI.openModal('Buka Sesi Latihan',
        '<form id="f-sesi" class="flex flex-col gap-3">' +
          '<label class="text-xs font-semibold flex flex-col gap-1">Tanggal<input type="date" name="Tanggal" value="' + hariIni() + '" ' + kelasInput + '></label>' +
          '<label class="text-xs font-semibold flex flex-col gap-1">Materi Latihan<input name="Materi" placeholder="mis. Tali temali & semaphore" ' + kelasInput + '></label>' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Buka Sesi</button></div>' +
        '</form>');
      var f = document.getElementById('f-sesi');
      f.onsubmit = function (ev) {
        ev.preventDefault();
        UI.withBusy(f.querySelector('[type=submit]'), async function () {
          var res = await API.call('ekskul.sesiBuka', { EkskulID: _eksPilih, Tanggal: f.Tanggal.value, Materi: f.Materi.value });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); muatSesi(res.data.SesiID); }
        });
      };
    }

    function muatSesi(bukaId) {
      API.call('ekskul.sesiList', { EkskulID: _eksPilih }).then(function (res) {
        var el = document.getElementById('pl-riwayat');
        if (!el) return;
        if (!res.success) { el.innerHTML = '<p class="text-sm text-danger">' + UI.esc(res.message) + '</p>'; return; }
        var sesi = res.data.sesi;
        el.innerHTML = UI.responsiveTable(sesi, [
          { key: 'Tanggal', label: 'Tanggal', mono: true },
          { key: 'Materi', label: 'Materi', bold: true },
          { key: 'JumlahHadir', label: 'Hadir', mono: true, render: function (r) { return r.JumlahHadir + ' / ' + res.data.jumlahAnggota; } },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status === 'Buka' ? 'Berjalan' : 'Selesai'); } },
          { key: '_a', label: 'Aksi', render: function (r) { return '<button type="button" data-sesi="' + UI.esc(r.SesiID) + '" class="px-2.5 py-1 rounded-full bg-light-surface-low dark:bg-dark-surface-2 text-xs font-semibold">' + (r.Status === 'Buka' ? 'Tampilkan QR' : 'Lihat / Koreksi') + '</button>'; } }
        ]);
        el.querySelectorAll('[data-sesi]').forEach(function (b) { b.onclick = function () { tampilkanSesi(b.getAttribute('data-sesi')); }; });
        var aktif = bukaId || (sesi.filter(function (s) { return s.Status === 'Buka'; })[0] || {}).SesiID;
        if (aktif) tampilkanSesi(aktif); else document.getElementById('pl-sesi-aktif').innerHTML = '';
      });
    }

    async function tampilkanSesi(sesiId) {
      hentikanTimer();
      AkademikViews.hentikanScan();
      var wadah = document.getElementById('pl-sesi-aktif');
      wadah.innerHTML = '<p class="text-sm text-slate-500">Memuat sesi...</p>';
      var res = await API.call('ekskul.presensiSesi', { SesiID: sesiId });
      if (!res.success) { wadah.innerHTML = '<p class="text-sm text-danger">' + UI.esc(res.message) + '</p>'; return; }
      var s = res.data.sesi, buka = s.Status === 'Buka';
      wadah.innerHTML =
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-slate-200/70 dark:border-white/10">' +
          (buka ?
          '<div class="lg:col-span-5 flex flex-col items-center gap-3">' +
            '<div id="qr-sesi-box" class="relative bg-white rounded-3xl p-4 shadow-sm border border-slate-200"><img id="qr-sesi" alt="QR presensi latihan" class="w-64 h-64 sm:w-72 sm:h-72"><div id="qr-sesi-tunggu" class="absolute inset-0 flex items-center justify-center text-xs text-slate-500">Membuat QR...</div></div>' +
            '<p class="text-xs text-slate-500 text-center">QR berganti otomatis tiap 30 detik (anti titip absen). <span id="qr-hitung" class="font-mono font-semibold"></span></p>' +
            '<div class="flex flex-wrap justify-center gap-2"><button type="button" id="qr-full" class="btn-pill btn-outline text-xs">Layar Penuh</button>' +
            '<button type="button" id="qr-scan-kartu" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">qr_code_scanner</span>Scan Kartu Pelajar</button>' +
            '<button type="button" id="qr-tutup" class="btn-pill btn-primary text-xs">Tutup Sesi</button></div>' +
          '</div>' : '') +
          '<div class="' + (buka ? 'lg:col-span-7' : 'lg:col-span-12') + ' flex flex-col gap-3">' +
            '<div class="flex flex-wrap items-center justify-between gap-2"><div><p class="font-bold">' + UI.esc(s.NamaEkskul) + ' • ' + UI.esc(s.Tanggal) + '</p><p class="text-xs text-slate-500">' + UI.esc(s.Materi || '-') + '</p></div><span id="pl-hitung-hadir" class="text-xs font-semibold"></span></div>' +
            (buka ? AkademikViews.scanWrapHtml('Arahkan QR kartu pelajar anggota ke kamera.') : '') +
            '<div id="pl-anggota"></div>' +
          '</div>' +
        '</div>';
      gambarAnggota(res.data.anggota, buka, sesiId);
      if (!buka) return;

      var qrImg = document.getElementById('qr-sesi');
      var sisa = 0;
      async function perbaruiQr() {
        var t = await API.call('ekskul.sesiToken', { SesiID: sesiId });
        if (!document.body.contains(qrImg)) { hentikanTimer(); return; }
        if (!t.success) { UI.toast(t.message, 'error'); hentikanTimer(); return; }
        sisa = t.data.berlakuDetik;
        if (await MuatLib.qr()) {
          qrImg.src = await global.QRCode.toDataURL(t.data.qr, { width: 480, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0B3B24' } });
          var w = document.getElementById('qr-sesi-tunggu'); if (w) w.remove();
        }
      }
      await perbaruiQr();
      var detik = 0;
      _timer = setInterval(function () {
        if (!document.body.contains(qrImg)) { hentikanTimer(); return; }
        sisa--; detik++;
        var h = document.getElementById('qr-hitung'); if (h) h.textContent = '(' + Math.max(0, sisa) + ' dtk)';
        if (sisa <= 0) perbaruiQr();
        if (detik % 8 === 0) API.call('ekskul.presensiSesi', { SesiID: sesiId }).then(function (r) { if (r.success) gambarAnggota(r.data.anggota, true, sesiId); });
      }, 1000);

      document.getElementById('qr-full').onclick = function () {
        var box = document.getElementById('qr-sesi-box');
        if (box.requestFullscreen) box.requestFullscreen().catch(function () {});
      };
      document.getElementById('qr-tutup').onclick = function () {
        if (!confirm('Tutup sesi latihan? Siswa tidak bisa memindai lagi.')) return;
        UI.withBusy(this, async function () {
          var r = await API.call('ekskul.sesiTutup', { SesiID: sesiId });
          UI.toast(r.message, r.success ? 'success' : 'error');
          if (r.success) { hentikanTimer(); AkademikViews.hentikanScan(); muatSesi(); }
        });
      };
      document.getElementById('qr-scan-kartu').onclick = function () {
        AkademikViews.mulaiScanKamera(null, async function (kode) {
          var r = await API.call('ekskul.presensiCatat', { SesiID: sesiId, entries: [{ kode: kode, Status: 'Hadir' }] });
          if (r.success) API.call('ekskul.presensiSesi', { SesiID: sesiId }).then(function (x) { if (x.success) gambarAnggota(x.data.anggota, true, sesiId); });
          return r;
        });
      };
    }

    function gambarAnggota(rows, buka, sesiId) {
      var el = document.getElementById('pl-anggota');
      if (!el) return;
      var hadir = rows.filter(function (r) { return r.Status === 'Hadir'; }).length;
      var hh = document.getElementById('pl-hitung-hadir'); if (hh) hh.innerHTML = '<span class="text-emerald-700 dark:text-emerald-400">' + hadir + '</span> / ' + rows.length + ' hadir';
      el.innerHTML = UI.responsiveTable(rows, [
        { key: 'NamaSiswa', label: 'Anggota', bold: true },
        { key: 'NamaKelas', label: 'Kelas' },
        { key: 'Waktu', label: 'Jam', mono: true },
        { key: 'Metode', label: 'Metode' },
        { key: 'Status', label: 'Status', render: function (r) {
          return '<span class="inline-flex flex-wrap gap-1">' + ['Hadir', 'Izin', 'Sakit', 'Alfa'].map(function (st) {
            var on = r.Status === st;
            return '<button type="button" data-ps="' + UI.esc(r.SiswaID) + '" data-st="' + st + '" class="px-2 py-0.5 rounded-full text-[11px] font-semibold ' + (on ? (st === 'Hadir' ? 'bg-light-primary text-white' : st === 'Alfa' ? 'bg-danger text-white' : 'bg-warning text-white') : 'bg-light-surface-low dark:bg-dark-surface-2 text-slate-500') + '">' + st + '</button>';
          }).join('') + '</span>';
        } }
      ], { limit: 200 });
      el.querySelectorAll('[data-ps]').forEach(function (b) {
        b.onclick = function () {
          UI.withBusy(b, async function () {
            var r = await API.call('ekskul.presensiCatat', { SesiID: sesiId, entries: [{ SiswaID: b.getAttribute('data-ps'), Status: b.getAttribute('data-st') }] });
            if (!r.success) { UI.toast(r.message, 'error'); return; }
            var x = await API.call('ekskul.presensiSesi', { SesiID: sesiId });
            if (x.success) gambarAnggota(x.data.anggota, buka, sesiId);
          });
        };
      });
    }
  }

  /** Akun siswa: pindai QR sesi latihan di layar pembina */
  function renderPresensiSiswa(body) {
    body.innerHTML = '<div class="flex flex-col gap-5">' + kartu(
      '<div class="flex flex-wrap items-center justify-between gap-3">' + judul('Absen Latihan Ekstrakurikuler', 'Pindai QR yang ditampilkan pembina saat latihan. QR berganti tiap 30 detik.') +
      '<button type="button" id="ps-scan" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">qr_code_scanner</span>Pindai QR Latihan</button></div>' +
      AkademikViews.scanWrapHtml('Arahkan kamera ke QR di layar pembina.') +
      '<form id="ps-manual" class="flex flex-wrap gap-2"><input name="kode" autocomplete="off" placeholder="atau tempel kode QR (EKS1....)" class="flex-1 min-w-[200px] rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm font-mono px-4"><button type="submit" class="btn-pill btn-outline text-xs">Kirim</button></form>') +
      kartu(judul('Ekstrakurikuler Saya') + '<div id="ps-saya">Memuat...</div>') + '</div>';
    async function kirim(kode) {
      var r = await API.call('ekskul.presensiQR', { kode: String(kode || '').trim() });
      UI.toast(r.message, r.success ? 'success' : 'error');
      if (r.success) r.berhenti = true;
      return r;
    }
    document.getElementById('ps-scan').onclick = function () { AkademikViews.mulaiScanKamera(null, kirim); };
    document.getElementById('ps-manual').onsubmit = function (ev) {
      ev.preventDefault();
      var f = ev.target;
      UI.withBusy(f.querySelector('[type=submit]'), function () { return kirim(f.kode.value).then(function (r) { if (r.success) f.reset(); }); });
    };
    API.swr('ekskul.data', {}, function (d) {
      var el = document.getElementById('ps-saya');
      if (el && d) el.innerHTML = UI.responsiveTable(d.anggota || [], [
        { key: 'NamaEkskul', label: 'Ekstrakurikuler', bold: true },
        { key: 'Status', label: 'Status Keanggotaan', render: function (r) { return UI.statusBadge(r.Status); } }
      ]);
    });
  }

  /* ==========================================================================
   * 4. REKAP ABSENSI LATIHAN
   * ========================================================================== */
  function renderRekap(body) {
    body.innerHTML = kartu(
      '<div class="flex flex-wrap items-center justify-between gap-3">' + judul('Rekapitulasi Absensi Latihan', 'Persentase kehadiran anggota yang disetujui. Anggota tanpa catatan pada suatu sesi dihitung Alfa.') +
      '<div class="flex flex-wrap items-center gap-2"><span id="rk-pilih"></span><input id="rk-bulan" type="month" value="' + _rekapBulan + '" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><button type="button" id="rk-semua" class="px-3 py-1.5 rounded-full text-xs font-semibold bg-light-surface-low dark:bg-dark-surface-2">Semua bulan</button>' +
      '<button type="button" id="rk-xlsx" class="btn-pill btn-mint text-xs min-h-[36px] px-3">Excel</button><button type="button" id="rk-pdf" class="btn-pill btn-primary text-xs min-h-[36px] px-3">PDF</button></div></div>' +
      '<div id="rk-ringkas" class="grid grid-cols-2 md:grid-cols-4 gap-3"></div><div id="rk-tabel">Memuat...</div>');
    var data = null;
    var cols = [
      { key: 'NIS', label: 'NIS', mono: true },
      { key: 'NamaSiswa', label: 'Nama', bold: true },
      { key: 'NamaKelas', label: 'Kelas' },
      { key: 'Hadir', label: 'Hadir', mono: true },
      { key: 'Izin', label: 'Izin', mono: true },
      { key: 'Sakit', label: 'Sakit', mono: true },
      { key: 'Alfa', label: 'Alfa', mono: true },
      { key: 'Persen', label: '% Hadir', mono: true }
    ];
    document.getElementById('rk-bulan').onchange = function (e) { _rekapBulan = e.target.value; load(); };
    document.getElementById('rk-semua').onclick = function () { _rekapBulan = ''; document.getElementById('rk-bulan').value = ''; load(); };
    var sub = function () { return data ? data.ekskul.NamaEkskul + ' • ' + (data.bulan || 'Semua bulan') + ' • ' + data.jumlahSesi + ' sesi' : ''; };
    document.getElementById('rk-xlsx').onclick = function () { if (data) Exporter.exportExcel('rekap-ekskul-' + data.ekskul.NamaEkskul, 'Rekap', data.rows, cols); };
    document.getElementById('rk-pdf').onclick = function () { if (data) Exporter.exportTablePdf('rekap-ekskul', 'Rekap Absensi Latihan Ekstrakurikuler', sub(), data.rows, cols); };
    function load() {
      API.call('ekskul.rekap', { EkskulID: _eksPilih, bulan: _rekapBulan }).then(function (res) {
        var el = document.getElementById('rk-tabel');
        if (!el) return;
        if (!res.success) { el.innerHTML = '<p class="text-sm text-slate-500 py-6 text-center">' + UI.esc(res.message) + '</p>'; return; }
        data = res.data;
        _eksPilih = data.ekskul.EkskulID;
        document.getElementById('rk-pilih').innerHTML = pilihEkskulHtml(data.pilihan);
        document.getElementById('eks-pilih').onchange = function (e) { _eksPilih = e.target.value; load(); };
        var rata = data.rows.length ? Math.round(data.rows.reduce(function (a, r) { return a + r.Persen; }, 0) / data.rows.length) : 0;
        var rendah = data.rows.filter(function (r) { return r.Persen < 75; }).length;
        var kotak = function (l, v) { return '<div class="p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2"><p class="text-[11px] text-slate-500">' + l + '</p><p class="font-headline font-bold text-xl tabular-nums">' + v + '</p></div>'; };
        document.getElementById('rk-ringkas').innerHTML = kotak('Sesi latihan', data.jumlahSesi) + kotak('Anggota', data.rows.length) + kotak('Rata-rata hadir', rata + '%') + kotak('Kehadiran < 75%', rendah);
        el.innerHTML = UI.responsiveTable(data.rows, cols.slice(0, 7).concat([{ key: 'Persen', label: '% Hadir', render: function (r) {
          return '<span class="inline-flex items-center gap-2"><span class="w-16 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden"><span class="block h-full ' + (r.Persen < 75 ? 'bg-danger' : 'bg-light-primary') + '" style="width:' + r.Persen + '%"></span></span><span class="font-mono text-xs">' + r.Persen + '%</span></span>';
        } }]), { limit: 300 });
      });
    }
    load();
  }

  global.EkskulView = { render: render };
})(window);
