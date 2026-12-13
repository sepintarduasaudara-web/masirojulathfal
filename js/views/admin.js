/**
 * admin.js — Modul PPDB Admin & CMS Publikasi + Sistem, Keamanan (Script Properties R5/R6),
 * RBAC, Migrasi Database Antar-Spreadsheet (Dry-Run & Delta-Sync), & Migrasi ke Supabase.
 */
(function (global) {
  'use strict';

  var _ppdbTab = 'verifikasi';
  var _sysTab = 'rahasia';

  /* ==========================================================================
   * 1. PPDB & CMS PUBLIKASI (BERITA, PENGUMUMAN, PENGATURAN LANDING PAGE)
   * ========================================================================== */
  function renderPpdbCms(container) {
    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        '<div class="flex flex-wrap gap-1.5 p-1 rounded-full bg-white dark:bg-dark-surface border border-slate-200/70 dark:border-white/10 self-start">' +
          '<button type="button" data-ptab="verifikasi" class="c-tab-btn px-4 py-2 rounded-full text-xs sm:text-sm font-semibold ' + (_ppdbTab === 'verifikasi' ? 'bg-light-primary text-white' : 'text-slate-600 dark:text-slate-300') + '">Verifikasi PPDB (SPMB)</button>' +
          '<button type="button" data-ptab="cms" class="c-tab-btn px-4 py-2 rounded-full text-xs sm:text-sm font-semibold ' + (_ppdbTab === 'cms' ? 'bg-light-primary text-white' : 'text-slate-600 dark:text-slate-300') + '">Berita & Pengumuman</button>' +
          '<button type="button" data-ptab="landing" class="c-tab-btn px-4 py-2 rounded-full text-xs sm:text-sm font-semibold ' + (_ppdbTab === 'landing' ? 'bg-light-primary text-white' : 'text-slate-600 dark:text-slate-300') + '">Pengaturan Landing Page</button>' +
        '</div>' +
        '<div id="ppdb-cms-body"></div>' +
      '</div>';

    document.querySelectorAll('.c-tab-btn').forEach(function (b) {
      b.onclick = function () { _ppdbTab = b.getAttribute('data-ptab'); renderPpdbCms(container); };
    });

    var body = document.getElementById('ppdb-cms-body');
    if (_ppdbTab === 'verifikasi') renderPpdbAdmin(body);
    else if (_ppdbTab === 'cms') renderCms(body);
    else renderLandingEditor(body);
  }

  function renderPpdbAdmin(body) {
    body.innerHTML = '<div class="sirfal-card p-5"><h2 class="font-title font-bold text-lg mb-3">Daftar Pendaftar PPDB (SPMB)</h2><div id="ppdb-admin-tbl">Memuat...</div></div>';
    function load() {
      API.swr('ppdb.list', {}, function (rows) {
        var el = document.getElementById('ppdb-admin-tbl');
        if (!el) return;
        el.innerHTML = UI.responsiveTable(rows || [], [
          { key: 'NoPendaftaran', label: 'No. Daftar', mono: true },
          { key: 'NamaLengkap', label: 'Calon Siswa', bold: true },
          { key: 'Gelombang', label: 'Gelombang' },
          { key: 'Jalur', label: 'Jalur' },
          { key: 'AsalSekolah', label: 'Asal Sekolah' },
          { key: 'NoWAOrtu', label: 'WA Ortu', mono: true },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } },
          { key: '_act', label: 'Ubah Status', render: function (r) {
            return '<select data-ppdb-sel="' + r.PendaftaranID + '" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1 px-2.5">' +
              ['Draft','Terdaftar','Menunggu Verifikasi','Perlu Perbaikan','Terverifikasi','Lulus','Tidak Lulus','Daftar Ulang'].map(function (st) {
                return '<option ' + (r.Status === st ? 'selected' : '') + '>' + st + '</option>';
              }).join('') +
            '</select>';
          }}
        ]);
        el.querySelectorAll('[data-ppdb-sel]').forEach(function (sel) {
          sel.onchange = async function () {
            var res = await API.call('ppdb.updateStatus', { PendaftaranID: sel.getAttribute('data-ppdb-sel'), Status: sel.value });
            UI.toast(res.message, res.success ? 'success' : 'error');
            load();
          };
        });
      });
    }
    load();
  }

  function renderCms(body) {
    body.innerHTML =
      '<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">' +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Terbitkan Berita / Artikel</h3>' +
          '<form id="form-cms-art" class="flex flex-col gap-3">' +
            '<input required name="Judul" placeholder="Judul Berita *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input name="Kategori" value="Madrasah" placeholder="Kategori" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="Ringkasan" placeholder="Ringkasan singkat..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<textarea required name="Konten" rows="3" placeholder="Isi lengkap berita..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
            '<button type="submit" class="btn-pill btn-primary text-xs">Publikasikan Artikel</button>' +
          '</form></div>' +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Buat Pengumuman Baru</h3>' +
          '<form id="form-cms-png" class="flex flex-col gap-3">' +
            '<input required name="Judul" placeholder="Judul Pengumuman *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<select name="Kategori" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Akademik</option><option>PPDB</option><option>Keuangan</option><option>Kesiswaan</option></select>' +
            '<textarea required name="Isi" rows="4" placeholder="Isi pengumuman..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
            '<button type="submit" class="btn-pill btn-emerald text-xs">Terbitkan Pengumuman</button>' +
          '</form></div>' +
      '</div>';

    document.getElementById('form-cms-art').onsubmit = async function (e) {
      e.preventDefault();
      var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
      var res = await API.call('cms.saveArtikel', { row: row });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) e.target.reset();
    };
    document.getElementById('form-cms-png').onsubmit = async function (e) {
      e.preventDefault();
      var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
      var res = await API.call('cms.savePengumuman', { row: row });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) e.target.reset();
    };
  }

  function renderLandingEditor(body) {
    var s = (App.bootData && App.bootData.settings) || {};
    body.innerHTML =
      '<div class="sirfal-card p-6">' +
        '<h2 class="font-title font-bold text-lg mb-1">Pengaturan Landing Page Publik (Tanpa Ubah Kode)</h2>' +
        '<p class="text-xs text-slate-500 mb-4">Ubah judul hero, status buka/tutup PPDB, dan identitas madrasah.</p>' +
        '<form id="form-landing-edit" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<div><label class="text-xs font-semibold block mb-1">Nama Madrasah</label><input name="nama_madrasah" value="' + UI.esc(s.nama_madrasah || 'MTs Siraj Al-Falah') + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></div>' +
          '<div><label class="text-xs font-semibold block mb-1">Badge Hero</label><input name="hero_badge" value="' + UI.esc(s.hero_badge || '') + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></div>' +
          '<div class="sm:col-span-2"><label class="text-xs font-semibold block mb-1">Judul Utama Hero</label><input name="hero_judul" value="' + UI.esc(s.hero_judul || '') + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></div>' +
          '<div class="sm:col-span-2"><label class="text-xs font-semibold block mb-1">Subjudul / Sambutan</label><textarea name="hero_subjudul" rows="2" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + UI.esc(s.hero_subjudul || '') + '</textarea></div>' +
          '<div><label class="text-xs font-semibold block mb-1">Status Pendaftaran PPDB</label><select name="ppdb_aktif" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="Ya" ' + (s.ppdb_aktif !== 'Tidak' ? 'selected' : '') + '>Dibuka (Aktif)</option><option value="Tidak" ' + (s.ppdb_aktif === 'Tidak' ? 'selected' : '') + '>Ditutup</option></select></div>' +
          '<div><label class="text-xs font-semibold block mb-1">Kuota PPDB</label><input type="number" name="ppdb_kuota" value="' + UI.esc(s.ppdb_kuota || '250') + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></div>' +
          '<div class="sm:col-span-2 flex justify-end pt-2"><button type="submit" class="btn-pill btn-primary text-xs">Simpan Pengaturan Landing</button></div>' +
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
   * 2. SISTEM, KEAMANAN (SCRIPT PROPERTIES), RBAC, MIGRASI & SUPABASE
   * ========================================================================== */
  function renderSystem(container) {
    var tabs = [
      { id: 'rahasia', label: 'Keamanan & Script Properties' },
      { id: 'rbac', label: 'Peran & Hak Akses (RBAC)' },
      { id: 'migrasi', label: 'Migrasi Spreadsheet (Dry-Run)' },
      { id: 'supabase', label: 'Migrasi ke Supabase' },
      { id: 'audit', label: 'Audit Log & Backup' }
    ];
    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        '<div class="flex flex-wrap gap-1.5 p-1 rounded-full bg-white dark:bg-dark-surface border border-slate-200/70 dark:border-white/10 self-start">' +
          tabs.map(function (t) {
            return '<button type="button" data-stab="' + t.id + '" class="s-tab-btn px-4 py-2 rounded-full text-xs sm:text-sm font-semibold ' + (_sysTab === t.id ? 'bg-light-primary text-white' : 'text-slate-600 dark:text-slate-300') + '">' + t.label + '</button>';
          }).join('') +
        '</div>' +
        '<div id="sys-body"></div>' +
      '</div>';

    document.querySelectorAll('.s-tab-btn').forEach(function (b) {
      b.onclick = function () { _sysTab = b.getAttribute('data-stab'); renderSystem(container); };
    });

    var body = document.getElementById('sys-body');
    if (_sysTab === 'rahasia') renderSecrets(body);
    else if (_sysTab === 'rbac') renderRbac(body);
    else if (_sysTab === 'migrasi') renderMigrasiSheets(body);
    else if (_sysTab === 'supabase') renderMigrasiSupabase(body);
    else renderAuditBackup(body);
  }

  function renderSecrets(body) {
    body.innerHTML =
      '<div class="sirfal-card p-6 flex flex-col gap-4">' +
        '<div><h2 class="font-title font-bold text-lg">Manajemen Kunci Rahasia (Script Properties R1–R13)</h2>' +
        '<p class="text-xs text-slate-500">Token pihak ketiga hanya disimpan di Google Script Properties dan ditampilkan tersamar (<code>ABCD••••••xyz</code>). Kosongkan kolom bila tidak ingin mengubah nilai yang sudah tersimpan.</p></div>' +
        '<div id="secrets-form-wrap">Memuat status keamanan...</div>' +
      '</div>';

    API.swr('system.secretsList', {}, function (d) {
      var wrap = document.getElementById('secrets-form-wrap');
      if (!wrap || !d) return;
      wrap.innerHTML =
        '<form id="form-secrets-save" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<div class="sm:col-span-2 p-3 rounded-xl bg-light-surface-low dark:bg-dark-surface-2 flex flex-wrap items-center justify-between gap-2 text-xs">' +
            '<span>Engine Database Aktif: <strong class="uppercase">' + UI.esc(d.dbMode || 'sheets') + '</strong></span>' +
            '<select name="dbMode" class="rounded-full border-slate-300 dark:bg-dark-surface text-xs py-1 px-3"><option value="sheets" ' + (d.dbMode !== 'supabase' ? 'selected' : '') + '>Google Sheets + CacheX</option><option value="supabase" ' + (d.dbMode === 'supabase' ? 'selected' : '') + '>Supabase PostgreSQL</option></select>' +
          '</div>' +
          (d.secrets || []).map(function (s) {
            return '<div><label class="text-xs font-semibold flex items-center justify-between mb-1"><span>' + UI.esc(s.key) + '</span><span class="' + (s.ada ? 'text-emerald-accent' : 'text-slate-400') + '">' + (s.ada ? 'Tersimpan: ' + UI.esc(s.masked) : 'Belum diisi') + '</span></label>' +
              '<input type="password" name="sec_' + s.key + '" placeholder="' + (s.ada ? 'Biarkan kosong atau ketik nilai baru' : 'Tempel nilai ' + s.key) + '" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm font-mono"></div>';
          }).join('') +
          '<div class="sm:col-span-2 flex justify-end pt-2"><button type="submit" class="btn-pill btn-primary text-xs">Simpan ke Script Properties</button></div>' +
        '</form>';

      document.getElementById('form-secrets-save').onsubmit = async function (e) {
        e.preventDefault();
        var fd = new FormData(e.target);
        var secrets = {};
        (d.secrets || []).forEach(function (s) {
          var v = fd.get('sec_' + s.key);
          if (v) secrets[s.key] = v;
        });
        var res = await API.call('system.secretsSave', { secrets: secrets, dbMode: fd.get('dbMode') });
        UI.toast(res.message, res.success ? 'success' : 'error');
      };
    });
  }

  function renderRbac(body) {
    body.innerHTML = '<div class="sirfal-card p-5"><h2 class="font-title font-bold text-lg mb-3">Matriks 16 Peran Stakeholder (RBAC)</h2>' +
      UI.responsiveTable(Auth.ALL_ROLES, [
        { key: 'kode', label: 'Kode Peran', mono: true },
        { key: 'nama', label: 'Nama Peran', bold: true },
        { key: 'desc', label: 'Cakupan Hak Akses' }
      ]) +
    '</div>';
  }

  function renderMigrasiSheets(body) {
    body.innerHTML =
      '<div class="sirfal-card p-6 flex flex-col gap-4">' +
        '<div><h2 class="font-title font-bold text-lg">Migrasi & Delta-Sync Antar-Spreadsheet (gas-migrasi-database)</h2>' +
        '<p class="text-xs text-slate-500">Spreadsheet lama hanya dibaca (tidak disentuh). Gunakan mode <strong>Pindai (Dry-Run)</strong> terlebih dahulu untuk melihat simulasi baris masuk/diperbarui.</p></div>' +
        '<div class="flex flex-col sm:flex-row gap-2">' +
          '<input id="inp-mig-ss" class="flex-1 rounded-full border-slate-300 dark:bg-dark-surface-2 px-4 text-sm font-mono" placeholder="Tempel URL atau ID Spreadsheet LAMA...">' +
          '<button type="button" id="btn-mig-scan" class="btn-pill btn-mint text-xs">1. Pindai (Dry-Run)</button>' +
          '<button type="button" id="btn-mig-run" class="btn-pill btn-primary text-xs">2. Jalankan Impor / Delta-Sync</button>' +
        '</div>' +
        '<div id="mig-result"></div>' +
      '</div>';

    async function runMig(action) {
      var idOrUrl = document.getElementById('inp-mig-ss').value.trim();
      if (!idOrUrl) { UI.toast('Masukkan ID atau URL Spreadsheet lama.', 'warning'); return; }
      var res = await API.call(action, { sourceIdOrUrl: idOrUrl });
      var box = document.getElementById('mig-result');
      if (res.success && res.data) {
        UI.toast(res.message, 'success');
        box.innerHTML = UI.responsiveTable(res.data.laporan || [], [
          { key: 'sheet', label: 'Nama Sheet', bold: true },
          { key: 'sourceRows', label: 'Sumber', mono: true },
          { key: 'inserted', label: 'Ditambah', mono: true },
          { key: 'updated', label: 'Diperbarui', mono: true },
          { key: 'skipped', label: 'Dilewati', mono: true }
        ]);
      } else {
        UI.toast(res.message, 'error');
      }
    }
    document.getElementById('btn-mig-scan').onclick = function () { runMig('migrasi.scan'); };
    document.getElementById('btn-mig-run').onclick = function () { runMig('migrasi.execute'); };
  }

  function renderMigrasiSupabase(body) {
    body.innerHTML =
      '<div class="sirfal-card p-6 flex flex-col gap-4">' +
        '<div><h2 class="font-title font-bold text-lg">Migrasi Database ke Supabase PostgreSQL (migrasi-to-supabase)</h2>' +
        '<p class="text-xs text-slate-500">Pastikan <code>supabase/SETUP_SUPABASE.sql</code> sudah dijalankan di Supabase SQL Editor, lalu isi <code>SUPABASE_URL</code> dan <code>SUPABASE_SERVICE_KEY</code> di tab Keamanan & Script Properties.</p></div>' +
        '<div class="flex flex-wrap gap-3">' +
          '<button type="button" id="btn-supa-migrate" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">cloud_upload</span><span>Jalankan Migrasi Sheets → Supabase</span></button>' +
        '</div>' +
        '<div id="supa-mig-out"></div>' +
      '</div>';

    document.getElementById('btn-supa-migrate').onclick = async function () {
      var res = await API.call('supabase.migrate', {});
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success && Array.isArray(res.data)) {
        document.getElementById('supa-mig-out').innerHTML = UI.responsiveTable(res.data, [
          { key: 'table', label: 'Tabel Supabase', bold: true },
          { key: 'migrated', label: 'Baris Dimigrasi', mono: true }
        ]);
      }
    };
  }

  function renderAuditBackup(body) {
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-title font-bold text-lg">Audit Log Aktivitas & Backup JSON</h2><p class="text-xs text-slate-500">Seluruh kata sandi & token otomatis disamarkan (R6).</p></div>' +
        '<button type="button" id="btn-backup-json" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">download</span><span>Unduh Backup JSON</span></button></div>' +
        '<div id="audit-tbl">Memuat...</div>' +
      '</div>';

    API.swr('system.auditList', {}, function (rows) {
      var el = document.getElementById('audit-tbl');
      if (el) el.innerHTML = UI.responsiveTable(rows || [], [
        { key: 'Waktu', label: 'Waktu', mono: true },
        { key: 'ActorEmail', label: 'Aktor', bold: true },
        { key: 'ActorRole', label: 'Peran' },
        { key: 'Aksi', label: 'Aksi', mono: true },
        { key: 'Target', label: 'Target' },
        { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
      ]);
    });

    document.getElementById('btn-backup-json').onclick = async function () {
      var res = await API.call('system.backupJson', {});
      if (res.success && res.data) {
        var blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'backup-sim-sirfal-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        UI.toast('Backup JSON berhasil diunduh.', 'success');
      }
    };
  }

  global.AdminViews = {
    renderPpdbCms: renderPpdbCms,
    renderSystem: renderSystem
  };
})(window);
