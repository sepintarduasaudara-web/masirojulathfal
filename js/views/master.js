/**
 * master.js — Manajemen Data Master (Siswa, Guru & Staf, Kelas, Mapel, Jadwal, Tahun Akademik)
 * Mencakup validasi bentrok jadwal, kartu pelajar/ujian PDF, impor Excel, dan ekspor terfilter.
 */
(function (global) {
  'use strict';

  var _tab = 'siswa';
  var _search = '';
  var _rows = [];

  var TABS = [
    { id: 'siswa', label: 'Siswa', cols: [
      { key: 'NIS', label: 'NIS', mono: true },
      { key: 'NISN', label: 'NISN', mono: true },
      { key: 'NamaLengkap', label: 'Nama Lengkap', bold: true },
      { key: 'NamaKelas', label: 'Kelas' },
      { key: 'NoWAWali', label: 'WA Wali', mono: true },
      { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
    ]},
    { id: 'guru', label: 'Guru & Staf', cols: [
      { key: 'NIP', label: 'NIP', mono: true },
      { key: 'NamaLengkap', label: 'Nama Lengkap', bold: true },
      { key: 'Jabatan', label: 'Jabatan' },
      { key: 'MapelAmpu', label: 'Mapel' },
      { key: 'NoWA', label: 'No. WA', mono: true },
      { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
    ]},
    { id: 'kelas', label: 'Kelas', cols: [
      { key: 'KelasID', label: 'ID', mono: true },
      { key: 'NamaKelas', label: 'Nama Kelas', bold: true },
      { key: 'Tingkat', label: 'Tingkat' },
      { key: 'NamaWaliKelas', label: 'Wali Kelas' },
      { key: 'Ruangan', label: 'Ruangan' },
      { key: 'Kapasitas', label: 'Kapasitas' }
    ]},
    { id: 'mapel', label: 'Mapel', cols: [
      { key: 'KodeMapel', label: 'Kode', mono: true },
      { key: 'NamaMapel', label: 'Mata Pelajaran', bold: true },
      { key: 'Kelompok', label: 'Kelompok' },
      { key: 'KKM', label: 'KKM' },
      { key: 'JamPerMinggu', label: 'JP/Minggu' }
    ]},
    { id: 'jadwal', label: 'Jadwal Pelajaran', cols: [
      { key: 'Hari', label: 'Hari', bold: true },
      { key: 'JamMulai', label: 'Mulai', mono: true },
      { key: 'JamSelesai', label: 'Selesai', mono: true },
      { key: 'NamaKelas', label: 'Kelas' },
      { key: 'NamaMapel', label: 'Mapel' },
      { key: 'NamaGuru', label: 'Guru' },
      { key: 'Ruangan', label: 'Ruang' }
    ]},
    { id: 'tahun_akademik', label: 'Tahun Akademik', cols: [
      { key: 'NamaTahun', label: 'Tahun Ajaran', bold: true },
      { key: 'Semester', label: 'Semester' },
      { key: 'TanggalMulai', label: 'Mulai' },
      { key: 'TanggalSelesai', label: 'Selesai' },
      { key: 'Aktif', label: 'Aktif', render: function (r) { return UI.statusBadge(r.Aktif === 'Ya' ? 'Aktif' : 'Nonaktif'); } }
    ]}
  ];

  function render(container) {
    var activeDef = TABS.filter(function (t) { return t.id === _tab; })[0] || TABS[0];

    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div class="flex flex-wrap gap-1.5 p-1 rounded-full bg-white dark:bg-dark-surface border border-slate-200/70 dark:border-white/10">' +
            TABS.map(function (t) {
              return '<button type="button" data-mtab="' + t.id + '" class="m-tab-btn px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors ' + (_tab === t.id ? 'bg-light-primary text-white shadow-sm' : 'text-slate-600 dark:text-slate-300') + '">' + t.label + '</button>';
            }).join('') +
          '</div>' +
          '<div class="flex flex-wrap gap-2">' +
            (_tab === 'siswa' ? '<label class="btn-pill btn-mint text-xs cursor-pointer"><span class="material-symbols-outlined text-base">upload_file</span><span>Impor Excel</span><input id="inp-import-siswa" type="file" accept=".xlsx,.xls,.csv" class="hidden"></label>' : '') +
            '<button type="button" id="btn-master-add" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">add</span><span>Tambah ' + activeDef.label + '</span></button>' +
          '</div>' +
        '</div>' +

        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-3">' +
            '<div class="relative flex-1 min-w-[220px] max-w-md">' +
              '<span class="material-symbols-outlined text-lg text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">search</span>' +
              '<input id="master-search" value="' + UI.esc(_search) + '" type="search" placeholder="Cari data ' + activeDef.label + '..." class="w-full pl-10 pr-4 py-2 rounded-full border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm">' +
            '</div>' +
            '<div class="flex gap-2">' +
              '<button type="button" id="m-exp-xlsx" class="btn-pill btn-mint text-xs min-h-[40px] px-4">Excel</button>' +
              '<button type="button" id="m-exp-pdf" class="btn-pill btn-outline text-xs min-h-[40px] px-4">PDF</button>' +
            '</div>' +
          '</div>' +
          '<div id="master-table-wrap"><p class="text-sm text-slate-500 py-6 text-center">Memuat data...</p></div>' +
        '</div>' +
      '</div>';

    document.querySelectorAll('.m-tab-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        _tab = b.getAttribute('data-mtab');
        _search = '';
        render(container);
      });
    });

    document.getElementById('master-search').addEventListener('input', function (e) {
      _search = e.target.value;
      paintTable(activeDef);
    });

    document.getElementById('btn-master-add').addEventListener('click', function () {
      openFormModal(activeDef, null, function () { render(container); });
    });

    var imp = document.getElementById('inp-import-siswa');
    if (imp) {
      imp.addEventListener('change', function (e) { handleImportExcel(e.target.files[0], function () { render(container); }); });
    }

    API.swr('master.list', { entity: _tab }, function (data) {
      _rows = Array.isArray(data) ? data : [];
      paintTable(activeDef);
    });
  }

  function getFiltered() {
    if (!_search) return _rows;
    var q = _search.toLowerCase();
    return _rows.filter(function (r) {
      return Object.values(r).some(function (v) { return String(v).toLowerCase().indexOf(q) > -1; });
    });
  }

  function paintTable(activeDef) {
    var wrap = document.getElementById('master-table-wrap');
    if (!wrap) return;
    var filtered = getFiltered();
    var cols = activeDef.cols.slice();
    if (_tab === 'siswa') {
      cols.push({
        key: '_aksi', label: 'Kartu',
        render: function (r) {
          return '<div class="flex gap-1">' +
            '<button type="button" data-kartu-pelajar="' + r.SiswaID + '" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Pelajar</button>' +
            '<button type="button" data-kartu-ujian="' + r.SiswaID + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-xs font-semibold">Ujian</button>' +
          '</div>';
        }
      });
    }
    wrap.innerHTML = UI.responsiveTable(filtered, cols);

    if (_tab === 'siswa') {
      wrap.querySelectorAll('[data-kartu-pelajar]').forEach(function (btn) {
        btn.onclick = function () {
          var s = _rows.filter(function (x) { return x.SiswaID === btn.getAttribute('data-kartu-pelajar'); })[0];
          if (s) Exporter.printKartuSiswaPdf(s, 'pelajar');
        };
      });
      wrap.querySelectorAll('[data-kartu-ujian]').forEach(function (btn) {
        btn.onclick = function () {
          var s = _rows.filter(function (x) { return x.SiswaID === btn.getAttribute('data-kartu-ujian'); })[0];
          if (s) Exporter.printKartuSiswaPdf(s, 'ujian');
        };
      });
    }

    document.getElementById('m-exp-xlsx').onclick = function () { Exporter.exportExcel('master-' + _tab, activeDef.label, filtered, activeDef.cols); };
    document.getElementById('m-exp-pdf').onclick = function () { Exporter.exportTablePdf('master-' + _tab, 'Data Master ' + activeDef.label, 'Total: ' + filtered.length + ' data', filtered, activeDef.cols); };
  }

  function openFormModal(activeDef, existing, onSaved) {
    var fieldsHtml = '';
    if (_tab === 'siswa') {
      fieldsHtml =
        '<input required name="NIS" placeholder="NIS *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="NISN" placeholder="NISN *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="NIK" placeholder="NIK *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="NamaLengkap" placeholder="Nama Lengkap Siswa *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<select name="KelasID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          ((App.bootData && App.bootData.kelas) || []).map(function (k) { return '<option value="' + k.KelasID + '">' + UI.esc(k.NamaKelas) + '</option>'; }).join('') +
        '</select>' +
        '<input required name="NoWAWali" placeholder="No. WA Wali (08xxx) *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="NamaWali" placeholder="Nama Wali Murid" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="TarifSPP" type="number" value="350000" placeholder="Tarif SPP" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">';
    } else if (_tab === 'guru') {
      fieldsHtml =
        '<input name="NIP" placeholder="NIP" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="NamaLengkap" placeholder="Nama & Gelar *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="Jabatan" placeholder="Jabatan *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="MapelAmpu" placeholder="Mapel Ampu" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="NoWA" placeholder="No. WA (08xxx)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="Email" type="email" placeholder="Email Google" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">';
    } else if (_tab === 'jadwal') {
      var boot = App.bootData || {};
      fieldsHtml =
        '<select name="Hari" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Senin</option><option>Selasa</option><option>Rabu</option><option>Kamis</option><option>Jumat</option><option>Sabtu</option></select>' +
        '<input required name="Ruangan" placeholder="Ruangan (mis. R.201) *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="JamMulai" type="time" value="07:30" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="JamSelesai" type="time" value="09:00" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<select name="KelasID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + (boot.kelas || []).map(function (k) { return '<option value="' + k.KelasID + '">' + UI.esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' +
        '<select name="MapelID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + (boot.mapel || []).map(function (m) { return '<option value="' + m.MapelID + '">' + UI.esc(m.NamaMapel) + '</option>'; }).join('') + '</select>' +
        '<select name="GuruID" class="sm:col-span-2 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + (boot.guru || []).map(function (g) { return '<option value="' + g.GuruID + '">' + UI.esc(g.NamaLengkap) + '</option>'; }).join('') + '</select>';
    } else {
      activeDef.cols.forEach(function (c) {
        if (!c.render && c.key.indexOf('ID') === -1) {
          fieldsHtml += '<input name="' + c.key + '" placeholder="' + UI.esc(c.label) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">';
        }
      });
    }

    UI.openModal('Tambah ' + activeDef.label,
      '<form id="form-master-save" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        fieldsHtml +
        '<div class="sm:col-span-2 flex justify-end gap-2 pt-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Data</button></div>' +
      '</form>'
    );

    document.getElementById('form-master-save').addEventListener('submit', async function (e) {
      e.preventDefault();
      var row = {};
      new FormData(e.target).forEach(function (v, k) { row[k] = v; });
      var res = await API.call('master.save', { entity: _tab, row: row });
      if (res.success) {
        UI.closeModal();
        UI.toast(res.message, 'success');
        onSaved();
      } else {
        UI.toast(res.message, 'error');
      }
    });
  }

  function handleImportExcel(file, onDone) {
    if (!file || !global.XLSX) return;
    var reader = new FileReader();
    reader.onload = async function (ev) {
      var wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
      var sheet = wb.Sheets[wb.SheetNames[0]];
      var json = XLSX.utils.sheet_to_json(sheet);
      if (!json.length) { UI.toast('Berkas Excel kosong.', 'warning'); return; }
      var res = await API.call('master.importBatch', { entity: 'siswa', rows: json });
      if (res.success) { UI.toast(res.message, 'success'); onDone(); }
      else UI.toast(res.message, 'error');
    };
    reader.readAsArrayBuffer(file);
  }

  global.MasterView = { render: render };
})(window);
