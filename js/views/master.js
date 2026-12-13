/**
 * master.js — Manajemen Data Master (Data Siswa & Kartu Pelajar, Guru & Staf,
 * Kelas, Mata Pelajaran, Jadwal Pelajaran) dengan Edit, Hapus, Reset Sandi,
 * Unduh Template Excel (.xlsx), dan Impor Excel di SEMUA submenu.
 */
(function (global) {
  'use strict';

  var _search = '';
  var _rows = [];

  var TABS = [
    {
      id: 'siswa',
      label: 'Data Siswa & Kartu Pelajar',
      pk: 'SiswaID',
      templateSample: { NIS: '20260101', NISN: '0130001112', NIK: '3201010101140099', NamaLengkap: 'Contoh Siswa Baru', JenisKelamin: 'L', KelasID: 'KLS-0001', NamaKelas: 'VII-A', NoWAWali: '081234567890', NamaWali: 'Nama Orang Tua', TarifSPP: 350000 },
      cols: [
        { key: 'NIS', label: 'NIS', mono: true },
        { key: 'NISN', label: 'NISN', mono: true },
        { key: 'NamaLengkap', label: 'Nama Lengkap', bold: true },
        { key: 'NamaKelas', label: 'Kelas' },
        { key: 'NoWAWali', label: 'WA Wali', mono: true },
        { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
      ]
    },
    {
      id: 'guru',
      label: 'Guru & Staf',
      pk: 'GuruID',
      templateSample: { GuruID: 'GRU-0099', NIP: '199001012020011001', NamaLengkap: 'Ustadz Contoh, S.Pd.', Jabatan: 'Guru Mapel', RoleKode: 'GURU', MapelAmpu: 'Matematika', NoWA: '081234567891', Email: 'guru@sirajalfalah.sch.id', GajiPokok: 3500000, Tunjangan: 500000 },
      cols: [
        { key: 'GuruID', label: 'Kode Pegawai', mono: true },
        { key: 'NIP', label: 'NIP', mono: true },
        { key: 'NamaLengkap', label: 'Nama Lengkap', bold: true },
        { key: 'Jabatan', label: 'Jabatan' },
        { key: 'MapelAmpu', label: 'Mapel' },
        { key: 'NoWA', label: 'No. WA', mono: true },
        { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
      ]
    },
    {
      id: 'kelas',
      label: 'Kelas',
      pk: 'KelasID',
      templateSample: { NamaKelas: 'VII-B', Tingkat: '7', WaliKelasID: 'GRU-0003', NamaWaliKelas: 'Ustadzah Siti Aminah, S.Pd.', Kapasitas: 36, Ruangan: 'R.102' },
      cols: [
        { key: 'KelasID', label: 'ID', mono: true },
        { key: 'NamaKelas', label: 'Nama Kelas', bold: true },
        { key: 'Tingkat', label: 'Tingkat' },
        { key: 'NamaWaliKelas', label: 'Wali Kelas' },
        { key: 'Ruangan', label: 'Ruangan' },
        { key: 'Kapasitas', label: 'Kapasitas', mono: true }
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
        { key: 'KKM', label: 'KKM', mono: true },
        { key: 'JamPerMinggu', label: 'JP/Minggu', mono: true }
      ]
    },
    {
      id: 'jadwal',
      label: 'Jadwal Pelajaran',
      pk: 'JadwalID',
      templateSample: { Hari: 'Rabu', JamMulai: '07:30', JamSelesai: '09:00', KelasID: 'KLS-0001', NamaKelas: 'VII-A', MapelID: 'MPL-0002', NamaMapel: 'Fiqih', GuruID: 'GRU-0001', NamaGuru: 'Ustadz Ahmad Fauzi, M.Pd.I', Ruangan: 'R.101' },
      cols: [
        { key: 'Hari', label: 'Hari', bold: true },
        { key: 'JamMulai', label: 'Mulai', mono: true },
        { key: 'JamSelesai', label: 'Selesai', mono: true },
        { key: 'NamaKelas', label: 'Kelas' },
        { key: 'NamaMapel', label: 'Mapel' },
        { key: 'NamaGuru', label: 'Guru' },
        { key: 'Ruangan', label: 'Ruang' }
      ]
    }
  ];

  function render(container, subTab) {
    var activeId = TABS.some(function (t) { return t.id === subTab; }) ? subTab : 'siswa';
    var activeDef = TABS.filter(function (t) { return t.id === activeId; })[0];
    var canEdit = Auth.hasRole(['SUPERADMIN', 'OPERATOR', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'TATA_USAHA']);

    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        /* Submenu horizontal untuk layar kecil & navigasi cepat */
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div class="flex flex-wrap gap-1.5 p-1 rounded-2xl sm:rounded-full bg-white dark:bg-dark-surface border border-slate-200/70 dark:border-white/10">' +
            TABS.map(function (t) {
              return '<a href="#app/master/' + t.id + '" class="px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ' + (activeId === t.id ? 'bg-light-primary text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-light-surface-low') + '">' + UI.esc(t.label) + '</a>';
            }).join('') +
          '</div>' +
          (canEdit ?
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" id="btn-master-tpl" class="btn-pill btn-outline text-xs min-h-[40px] px-3.5"><span class="material-symbols-outlined text-base">download</span><span>Template Excel</span></button>' +
              '<label class="btn-pill btn-mint text-xs min-h-[40px] px-3.5 cursor-pointer"><span class="material-symbols-outlined text-base">upload_file</span><span>Impor Excel</span><input id="inp-import-master" type="file" accept=".xlsx,.xls,.csv" class="hidden"></label>' +
              '<button type="button" id="btn-master-add" class="btn-pill btn-primary text-xs min-h-[40px] px-4"><span class="material-symbols-outlined text-base">add</span><span>Tambah</span></button>' +
            '</div>' : '') +
        '</div>' +

        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-3">' +
            '<div class="relative flex-1 min-w-[200px] max-w-md">' +
              '<span class="material-symbols-outlined text-lg text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">search</span>' +
              '<input id="master-search" value="' + UI.esc(_search) + '" type="search" placeholder="Cari di ' + UI.esc(activeDef.label) + '..." class="w-full pl-10 pr-4 py-2 rounded-full border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm">' +
            '</div>' +
            '<div class="flex gap-2">' +
              '<button type="button" id="m-exp-xlsx" class="btn-pill btn-mint text-xs min-h-[40px] px-4">Ekspor Excel</button>' +
              '<button type="button" id="m-exp-pdf" class="btn-pill btn-outline text-xs min-h-[40px] px-4">PDF</button>' +
            '</div>' +
          '</div>' +
          '<div id="master-table-wrap"><p class="text-sm text-slate-500 py-6 text-center">Memuat data...</p></div>' +
        '</div>' +
      '</div>';

    document.getElementById('master-search').oninput = function (e) {
      _search = e.target.value;
      paintTable(activeDef, canEdit, container);
    };

    var btnAdd = document.getElementById('btn-master-add');
    if (btnAdd) btnAdd.onclick = function () { openFormModal(activeDef, null, function () { render(container, activeId); }); };

    var btnTpl = document.getElementById('btn-master-tpl');
    if (btnTpl) btnTpl.onclick = function () { downloadTemplateExcel(activeDef); };

    var imp = document.getElementById('inp-import-master');
    if (imp) imp.onchange = function (e) { handleImportExcel(activeDef, e.target.files[0], function () { render(container, activeId); }); };

    API.swr('master.list', { entity: activeId }, function (data) {
      _rows = Array.isArray(data) ? data : [];
      paintTable(activeDef, canEdit, container);
    });
  }

  function getFiltered() {
    if (!_search) return _rows;
    var q = _search.toLowerCase();
    return _rows.filter(function (r) {
      return Object.values(r).some(function (v) { return String(v).toLowerCase().indexOf(q) > -1; });
    });
  }

  function paintTable(activeDef, canEdit, container) {
    var wrap = document.getElementById('master-table-wrap');
    if (!wrap) return;
    var filtered = getFiltered();
    var cols = activeDef.cols.slice();

    if (activeDef.id === 'siswa') {
      cols.push({
        key: '_kartu', label: 'Kartu PDF',
        render: function (r) {
          return '<div class="flex gap-1">' +
            '<button type="button" data-kartu-pelajar="' + r.SiswaID + '" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Pelajar</button>' +
            '<button type="button" data-kartu-ujian="' + r.SiswaID + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-xs font-semibold">Ujian</button>' +
          '</div>';
        }
      });
    }

    if (canEdit) {
      cols.push({
        key: '_aksi', label: 'Aksi',
        render: function (r) {
          var id = r[activeDef.pk];
          var extra = (activeDef.id === 'siswa' || activeDef.id === 'guru')
            ? '<button type="button" data-pass-id="' + UI.esc(id) + '" title="Atur Kata Sandi" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-xs font-semibold">Sandi</button>'
            : '';
          return '<div class="flex flex-wrap gap-1">' +
            extra +
            '<button type="button" data-edit-id="' + UI.esc(id) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-xs font-semibold">Edit</button>' +
            '<button type="button" data-del-id="' + UI.esc(id) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button>' +
          '</div>';
        }
      });
    }

    wrap.innerHTML = UI.responsiveTable(filtered, cols);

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
    wrap.querySelectorAll('[data-edit-id]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-edit-id');
        var item = _rows.filter(function (x) { return String(x[activeDef.pk]) === id; })[0];
        if (item) openFormModal(activeDef, item, function () { render(container, activeDef.id); });
      };
    });
    wrap.querySelectorAll('[data-del-id]').forEach(function (btn) {
      btn.onclick = async function () {
        var id = btn.getAttribute('data-del-id');
        if (!global.confirm('Yakin menghapus data ' + id + '?')) return;
        var res = await API.call('master.delete', { entity: activeDef.id, id: id });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) render(container, activeDef.id);
      };
    });
    wrap.querySelectorAll('[data-pass-id]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-pass-id');
        UI.openModal('Atur Kata Sandi Login (' + id + ')',
          '<form id="form-reset-pass" class="flex flex-col gap-3">' +
            '<input required type="password" minlength="6" name="newPassword" placeholder="Kata sandi baru (min. 6 karakter)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Sandi</button></div>' +
          '</form>'
        );
        document.getElementById('form-reset-pass').onsubmit = async function (e) {
          e.preventDefault();
          var res = await Auth.resetUserPass(id, new FormData(e.target).get('newPassword'));
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) UI.closeModal();
        };
      };
    });

    document.getElementById('m-exp-xlsx').onclick = function () { Exporter.exportExcel('master-' + activeDef.id, activeDef.label, filtered, activeDef.cols); };
    document.getElementById('m-exp-pdf').onclick = function () { Exporter.exportTablePdf('master-' + activeDef.id, activeDef.label, 'Total: ' + filtered.length + ' data', filtered, activeDef.cols); };
  }

  function downloadTemplateExcel(activeDef) {
    if (!global.XLSX) { UI.toast('Library Excel sedang dimuat...', 'warning'); return; }
    var ws = XLSX.utils.json_to_sheet([activeDef.templateSample]);
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, activeDef.id.toUpperCase());
    XLSX.writeFile(wb, 'Template-Impor-' + activeDef.id + '-SIM-SIRFAL.xlsx');
    UI.toast('Template Excel ' + activeDef.label + ' diunduh.', 'success');
  }

  function openFormModal(activeDef, existing, onSaved) {
    var v = function (k, def) { return existing && existing[k] !== undefined ? existing[k] : (def || ''); };
    var boot = App.bootData || {};
    var fieldsHtml = '';

    if (activeDef.id === 'siswa') {
      fieldsHtml =
        '<input required name="NIS" value="' + UI.esc(v('NIS')) + '" placeholder="NIS *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="NISN" value="' + UI.esc(v('NISN')) + '" placeholder="NISN (untuk Login Siswa) *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="NIK" value="' + UI.esc(v('NIK')) + '" placeholder="NIK *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="NamaLengkap" value="' + UI.esc(v('NamaLengkap')) + '" placeholder="Nama Lengkap Siswa *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<select name="KelasID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          (boot.kelas || []).map(function (k) { return '<option value="' + k.KelasID + '" ' + (v('KelasID') === k.KelasID ? 'selected' : '') + '>' + UI.esc(k.NamaKelas) + '</option>'; }).join('') +
        '</select>' +
        '<input required name="NoWAWali" value="' + UI.esc(v('NoWAWali')) + '" placeholder="No. WA Wali (08xxx) *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="NamaWali" value="' + UI.esc(v('NamaWali')) + '" placeholder="Nama Wali Murid" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="TarifSPP" type="number" value="' + UI.esc(v('TarifSPP', 350000)) + '" placeholder="Tarif SPP" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="PasswordBaru" type="password" placeholder="Kata Sandi Login (opsional)" class="sm:col-span-2 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">';
    } else if (activeDef.id === 'guru') {
      fieldsHtml =
        '<input name="GuruID" value="' + UI.esc(v('GuruID')) + '" placeholder="Kode Pegawai (kosong=otomatis)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm font-mono">' +
        '<input name="NIP" value="' + UI.esc(v('NIP')) + '" placeholder="NIP" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm font-mono">' +
        '<input required name="NamaLengkap" value="' + UI.esc(v('NamaLengkap')) + '" placeholder="Nama & Gelar *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="Jabatan" value="' + UI.esc(v('Jabatan')) + '" placeholder="Jabatan *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<select name="RoleKode" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          Auth.ALL_ROLES.map(function (r) { return '<option value="' + r.kode + '" ' + (v('RoleKode', 'GURU') === r.kode ? 'selected' : '') + '>' + UI.esc(r.nama) + '</option>'; }).join('') +
        '</select>' +
        '<input name="MapelAmpu" value="' + UI.esc(v('MapelAmpu')) + '" placeholder="Mapel Ampu" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="NoWA" value="' + UI.esc(v('NoWA')) + '" placeholder="No. WA (08xxx)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="Email" type="email" value="' + UI.esc(v('Email')) + '" placeholder="Email" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="PasswordBaru" type="password" placeholder="Kata Sandi Login (opsional)" class="sm:col-span-2 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">';
    } else if (activeDef.id === 'jadwal') {
      fieldsHtml =
        '<select name="Hari" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + ['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'].map(function (h) { return '<option ' + (v('Hari') === h ? 'selected' : '') + '>' + h + '</option>'; }).join('') + '</select>' +
        '<input required name="Ruangan" value="' + UI.esc(v('Ruangan')) + '" placeholder="Ruangan (mis. R.201) *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="JamMulai" type="time" value="' + UI.esc(v('JamMulai', '07:30')) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input required name="JamSelesai" type="time" value="' + UI.esc(v('JamSelesai', '09:00')) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<select name="KelasID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + (boot.kelas || []).map(function (k) { return '<option value="' + k.KelasID + '" ' + (v('KelasID') === k.KelasID ? 'selected' : '') + '>' + UI.esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' +
        '<select name="MapelID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + (boot.mapel || []).map(function (m) { return '<option value="' + m.MapelID + '" ' + (v('MapelID') === m.MapelID ? 'selected' : '') + '>' + UI.esc(m.NamaMapel) + '</option>'; }).join('') + '</select>' +
        '<select name="GuruID" class="sm:col-span-2 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + (boot.guru || []).map(function (g) { return '<option value="' + g.GuruID + '" ' + (v('GuruID') === g.GuruID ? 'selected' : '') + '>' + UI.esc(g.NamaLengkap) + '</option>'; }).join('') + '</select>';
    } else {
      activeDef.cols.forEach(function (c) {
        if (!c.render && c.key !== activeDef.pk) {
          fieldsHtml += '<input name="' + c.key + '" value="' + UI.esc(v(c.key)) + '" placeholder="' + UI.esc(c.label) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">';
        }
      });
    }

    UI.openModal((existing ? 'Edit ' : 'Tambah ') + activeDef.label,
      '<form id="form-master-save" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        fieldsHtml +
        '<div class="sm:col-span-2 flex justify-end gap-2 pt-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Data</button></div>' +
      '</form>'
    );

    document.getElementById('form-master-save').onsubmit = async function (e) {
      e.preventDefault();
      var row = existing ? Object.assign({}, existing) : {};
      new FormData(e.target).forEach(function (val, key) { row[key] = val; });
      if (existing && !row[activeDef.pk]) row[activeDef.pk] = existing[activeDef.pk];
      var res = await API.call('master.save', { entity: activeDef.id, row: row });
      if (res.success) {
        UI.closeModal();
        UI.toast(res.message, 'success');
        onSaved();
      } else {
        UI.toast(res.message, 'error');
      }
    };
  }

  function handleImportExcel(activeDef, file, onDone) {
    if (!file || !global.XLSX) return;
    var reader = new FileReader();
    reader.onload = async function (ev) {
      var wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
      var sheet = wb.Sheets[wb.SheetNames[0]];
      var json = XLSX.utils.sheet_to_json(sheet);
      if (!json.length) { UI.toast('Berkas Excel kosong.', 'warning'); return; }
      var res = await API.call('master.importBatch', { entity: activeDef.id, rows: json });
      if (res.success) { UI.toast(res.message, 'success'); onDone(); }
      else UI.toast(res.message, 'error');
    };
    reader.readAsArrayBuffer(file);
  }

  global.MasterView = { render: render };
})(window);
