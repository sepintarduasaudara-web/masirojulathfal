/**
 * banksoal.js — Akademik → Bank Soal & CBT (v1.4)
 *
 * Bank Soal:
 *  Form 1  Paket / Master Soal: Mata Pelajaran & Kelas (otomatis dari jadwal guru),
 *          Kategori ulangan (UTS, UAS, UKK, UAM), unggah berkas Master Soal (PDF/Word/Excel).
 *  Form 2  Butir soal pilihan ganda A–E dari paket Form 1 + template, impor & ekspor Excel.
 * CBT & Ujian Online: jadwal ujian memakai paket dari Bank Soal; bisa diubah & dihapus.
 */
(function (global) {
  'use strict';

  var OPSI = ['A', 'B', 'C', 'D', 'E'];
  var KOLOM_EXCEL = ['No', 'Pertanyaan', 'A', 'B', 'C', 'D', 'E', 'Kunci', 'Bobot'];
  var INPUT = 'w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm';
  var MIME_OK = {
    pdf: 'application/pdf', doc: 'application/msword', xls: 'application/vnd.ms-excel',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  };
  var _opsi = null;        // pilihan mapel/kelas/kategori/tahun
  var _paket = [];         // daftar paket
  var _paketAktif = null;  // paket yang sedang diisi soalnya (Form 2)
  var _soal = [];

  function esc(x) { return UI.esc(x); }
  function field(label, html, full) {
    return '<label class="flex flex-col gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300' + (full ? ' sm:col-span-2' : '') + '">' + label + html + '</label>';
  }
  function judulKartu(no, judul, sub) {
    return '<div class="flex items-start gap-3"><span class="w-8 h-8 rounded-full bg-light-primary text-white flex items-center justify-center text-sm font-bold shrink-0">' + no + '</span>' +
      '<div><h2 class="font-title font-bold text-lg leading-tight">' + judul + '</h2><p class="text-xs text-slate-500 mt-0.5">' + sub + '</p></div></div>';
  }
  function bacaBerkasMentah(file) {
    return new Promise(function (ok, gagal) {
      var r = new FileReader();
      r.onload = function () { ok(r.result); };
      r.onerror = function () { gagal(new Error('Berkas tidak bisa dibaca.')); };
      r.readAsDataURL(file);
    });
  }

  /* ==========================================================================
   * BANK SOAL
   * ========================================================================== */
  function renderBankSoal(body) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<section class="sirfal-card p-5 flex flex-col gap-4">' +
          judulKartu(1, 'Paket / Master Soal', 'Mata pelajaran & kelas terisi otomatis dari jadwal mengajar Anda. Pilih kategori ulangan, lalu unggah berkas master soal bila ada.') +
          '<form id="f-paket" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"><p class="text-sm text-slate-500">Memuat pilihan...</p></form>' +
        '</section>' +
        '<section class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><h3 class="font-title font-bold text-base">Daftar Paket Soal</h3><span id="paket-info" class="text-xs text-slate-500"></span></div>' +
          '<div id="paket-tabel" class="text-sm text-slate-500">Memuat...</div>' +
        '</section>' +
        '<section id="form2" class="sirfal-card p-5 flex flex-col gap-4"></section>' +
      '</div>';
    gambarForm2Kosong();

    Promise.all([API.call('soal.opsi', {}), API.call('soal.paketList', {})]).then(function (h) {
      if (!h[0].success) { document.getElementById('f-paket').innerHTML = '<p class="text-sm text-danger">' + esc(h[0].message) + '</p>'; return; }
      _opsi = h[0].data;
      _paket = h[1].success ? h[1].data : [];
      gambarForm1(null);
      gambarDaftarPaket();
      if (_paketAktif) {
        var masih = _paket.filter(function (p) { return p.PaketID === _paketAktif.PaketID; })[0];
        if (masih) bukaForm2(masih); else { _paketAktif = null; gambarForm2Kosong(); }
      }
    });
  }

  function gambarForm1(edit) {
    var f = document.getElementById('f-paket');
    if (!f || !_opsi) return;
    edit = edit || {};
    var t = _opsi.tahun || {};
    var mapelSel = edit.MapelID || (_opsi.mapel[0] || {}).MapelID || '';
    f.innerHTML =
      field('Tahun Akademik', '<input readonly value="' + esc((t.NamaTahun || '-') + (t.Semester ? ' • ' + t.Semester : '')) + '" class="' + INPUT + ' bg-slate-50 dark:bg-dark-surface-3">') +
      field('Kategori Ulangan *', '<select name="Kategori" required class="' + INPUT + '">' + _opsi.kategori.map(function (k) {
        return '<option value="' + k.kode + '" ' + (edit.Kategori === k.kode ? 'selected' : '') + '>' + k.kode + ' — ' + esc(k.nama) + '</option>';
      }).join('') + '</select>') +
      field('Mata Pelajaran *', '<select name="MapelID" required class="' + INPUT + '">' + _opsi.mapel.map(function (m) {
        return '<option value="' + esc(m.MapelID) + '" ' + (m.MapelID === mapelSel ? 'selected' : '') + '>' + esc(m.NamaMapel) + '</option>';
      }).join('') + '</select>') +
      field('Kelas *', '<select name="KelasID" required class="' + INPUT + '"></select>') +
      field('Judul Paket', '<input name="Judul" maxlength="150" value="' + esc(edit.Judul || '') + '" placeholder="Otomatis: kategori + mapel + kelas" class="' + INPUT + '">', true) +
      field('Berkas Master Soal (PDF / Word / Excel, maks. 8 MB)', '<input type="file" name="berkas" accept=".pdf,.doc,.docx,.xls,.xlsx" class="text-xs">' +
        (edit.NamaFile ? '<span class="text-[11px] font-normal text-slate-500">Berkas saat ini: ' + esc(edit.NamaFile) + ' (unggah lagi untuk mengganti)</span>' : ''), false) +
      field('Status', '<select name="Status" class="' + INPUT + '"><option value="Draf">Draf</option><option value="Final" ' + (edit.Status === 'Final' ? 'selected' : '') + '>Final (siap diujikan)</option></select>') +
      '<div class="sm:col-span-2 lg:col-span-4 flex flex-wrap justify-end gap-2">' +
        (edit.PaketID ? '<button type="button" id="f-paket-batal" class="btn-pill btn-outline text-xs">Batal Ubah</button>' : '') +
        '<button type="submit" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">save</span>' + (edit.PaketID ? 'Simpan Perubahan' : 'Simpan Paket & Lanjut ke Form 2') + '</button>' +
      '</div>';

    var selMapel = f.MapelID, selKelas = f.KelasID;
    function isiKelas() {
      var pas = (_opsi.pasangan || []).filter(function (p) { return p.MapelID === selMapel.value; }).map(function (p) { return p.KelasID; });
      var daftar = pas.length ? _opsi.kelas.filter(function (k) { return pas.indexOf(k.KelasID) > -1; }) : _opsi.kelas;
      var pilih = edit.KelasID && daftar.some(function (k) { return k.KelasID === edit.KelasID; }) ? edit.KelasID : (daftar[0] || {}).KelasID;
      selKelas.innerHTML = daftar.map(function (k) { return '<option value="' + esc(k.KelasID) + '" ' + (k.KelasID === pilih ? 'selected' : '') + '>' + esc(k.NamaKelas) + '</option>'; }).join('');
    }
    selMapel.onchange = isiKelas;
    isiKelas();
    var batal = document.getElementById('f-paket-batal');
    if (batal) batal.onclick = function () { gambarForm1(null); };

    f.onsubmit = function (e) {
      e.preventDefault();
      var fd = new FormData(f);
      var row = { PaketID: edit.PaketID || '', Kategori: fd.get('Kategori'), MapelID: fd.get('MapelID'), KelasID: fd.get('KelasID'), Judul: String(fd.get('Judul') || '').trim(), Status: fd.get('Status') };
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var payload = { row: row };
        var berkas = f.berkas.files[0];
        if (berkas) {
          var ext = String(berkas.name.split('.').pop() || '').toLowerCase();
          if (!MIME_OK[ext]) { UI.toast('Berkas harus PDF, Word, atau Excel.', 'error'); return; }
          if (berkas.size > 8 * 1024 * 1024) { UI.toast('Ukuran berkas maksimal 8 MB.', 'error'); return; }
          payload.fileBase64 = await bacaBerkasMentah(berkas);
          payload.fileMime = MIME_OK[ext];
          payload.fileNama = berkas.name;
        }
        var res = await API.call('soal.paketSave', payload);
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (!res.success) return;
        var d = res.data, ada = false;
        _paket = _paket.map(function (p) { if (p.PaketID === d.PaketID) { ada = true; return Object.assign({}, p, d); } return p; });
        if (!ada) _paket.unshift(Object.assign({ JumlahSoal: 0, DipakaiCBT: 0 }, d));
        gambarForm1(null);
        gambarDaftarPaket();
        bukaForm2(_paket.filter(function (p) { return p.PaketID === d.PaketID; })[0]);
      });
    };
  }

  function gambarDaftarPaket() {
    var el = document.getElementById('paket-tabel');
    if (!el) return;
    var info = document.getElementById('paket-info');
    if (info) info.textContent = _paket.length + ' paket • ' + _paket.reduce(function (a, p) { return a + Number(p.JumlahSoal || 0); }, 0) + ' butir soal';
    if (!_paket.length) { el.innerHTML = '<p class="py-6 text-center text-sm text-slate-500">Belum ada paket soal. Isi Form 1 di atas untuk memulai.</p>'; return; }
    el.innerHTML = UI.responsiveTable(_paket, [
      { key: 'Kategori', label: 'Kategori', render: function (r) { return '<span class="font-mono font-bold text-xs">' + esc(r.Kategori) + '</span> <span class="text-xs text-slate-500">' + esc(r.KategoriNama || '') + '</span>'; } },
      { key: 'NamaMapel', label: 'Mata Pelajaran', bold: true },
      { key: 'NamaKelas', label: 'Kelas' },
      { key: 'JumlahSoal', label: 'Soal', mono: true },
      { key: 'NamaFile', label: 'Master Soal', render: function (r) { return r.FileDriveID ? '<button type="button" data-berkas="' + esc(r.FileDriveID) + '" class="text-xs font-semibold text-info underline">' + esc(r.NamaFile || 'Lihat berkas') + '</button>' : '<span class="text-xs text-slate-400">—</span>'; } },
      { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status === 'Final' ? 'Disetujui' : 'Menunggu') + ' <span class="text-[11px] text-slate-500">' + esc(r.Status) + '</span>'; } },
      { key: 'NamaGuru', label: 'Guru' },
      { key: '_a', label: 'Aksi', render: function (r) {
        if (!r.bolehKelola) return '<span class="text-xs text-slate-400">Lihat saja</span>';
        return '<span class="inline-flex flex-wrap gap-1">' +
          '<button type="button" data-isi="' + esc(r.PaketID) + '" class="px-2.5 py-1 rounded-full bg-light-primary text-white text-xs font-semibold">Isi Soal</button>' +
          '<button type="button" data-ubah="' + esc(r.PaketID) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-xs font-semibold">Ubah</button>' +
          '<button type="button" data-hapus="' + esc(r.PaketID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button></span>';
      } }
    ], { limit: 200 });
    var cari = function (id) { return _paket.filter(function (p) { return p.PaketID === id; })[0]; };
    el.querySelectorAll('[data-berkas]').forEach(function (b) { b.onclick = function () { UI.lihatBerkas(b.getAttribute('data-berkas'), 'Master Soal'); }; });
    el.querySelectorAll('[data-isi]').forEach(function (b) { b.onclick = function () { bukaForm2(cari(b.getAttribute('data-isi'))); document.getElementById('form2').scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
    el.querySelectorAll('[data-ubah]').forEach(function (b) { b.onclick = function () { gambarForm1(cari(b.getAttribute('data-ubah'))); document.getElementById('f-paket').scrollIntoView({ behavior: 'smooth', block: 'center' }); }; });
    el.querySelectorAll('[data-hapus]').forEach(function (b) {
      b.onclick = function () {
        var p = cari(b.getAttribute('data-hapus'));
        if (!confirm('Hapus paket "' + p.Judul + '" beserta ' + (p.JumlahSoal || 0) + ' butir soalnya?')) return;
        UI.withBusy(b, async function () {
          var res = await API.call('soal.paketDelete', { PaketID: p.PaketID });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (!res.success) return;
          _paket = _paket.filter(function (x) { return x.PaketID !== p.PaketID; });
          if (_paketAktif && _paketAktif.PaketID === p.PaketID) { _paketAktif = null; gambarForm2Kosong(); }
          gambarDaftarPaket();
        });
      };
    });
  }

  /* ---------- FORM 2 ---------- */
  function gambarForm2Kosong() {
    var el = document.getElementById('form2');
    if (!el) return;
    el.innerHTML = judulKartu(2, 'Butir Soal Pilihan Ganda (A–E)', 'Pilih paket di Form 1 / Daftar Paket (tombol "Isi Soal") untuk mulai membuat soal, atau impor dari template Excel.') +
      '<div class="flex flex-wrap gap-2"><button type="button" id="tpl-kosong" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">download</span>Unduh Template Excel</button></div>';
    document.getElementById('tpl-kosong').onclick = function () { unduhTemplate(null); };
  }

  async function bukaForm2(paket) {
    if (!paket) return;
    _paketAktif = paket;
    var el = document.getElementById('form2');
    el.innerHTML = judulKartu(2, 'Butir Soal — ' + esc(paket.Judul), esc(paket.KategoriNama || paket.Kategori) + ' • ' + esc(paket.NamaMapel) + ' • Kelas ' + esc(paket.NamaKelas) + ' • ' + esc(paket.NamaTahun || '')) +
      '<div class="flex flex-wrap items-center gap-2">' +
        '<button type="button" id="s-tambah" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">add</span>Tambah Soal</button>' +
        '<button type="button" id="s-tpl" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">download</span>Template Excel</button>' +
        '<label class="btn-pill btn-mint text-xs cursor-pointer"><span class="material-symbols-outlined text-base">upload_file</span>Impor Excel<input id="s-impor" type="file" accept=".xlsx,.xls" class="hidden"></label>' +
        '<button type="button" id="s-ekspor" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">table_view</span>Ekspor Excel</button>' +
        '<span id="s-jumlah" class="ml-auto text-xs font-semibold text-slate-500"></span>' +
      '</div>' +
      '<div id="s-editor"></div>' +
      '<div id="s-daftar" class="flex flex-col gap-3 text-sm text-slate-500">Memuat soal...</div>';
    document.getElementById('s-tambah').onclick = function () { editorSoal(null); };
    document.getElementById('s-tpl').onclick = function () { unduhTemplate(paket); };
    document.getElementById('s-ekspor').onclick = function () { eksporSoal(paket); };
    document.getElementById('s-impor').onchange = function (e) { imporSoal(paket, e.target.files[0]); e.target.value = ''; };
    var res = await API.call('soal.list', { PaketID: paket.PaketID });
    if (_paketAktif !== paket) return;
    if (!res.success) { document.getElementById('s-daftar').innerHTML = '<p class="text-danger">' + esc(res.message) + '</p>'; return; }
    _soal = res.data.soal;
    gambarSoal();
    if (!_soal.length) editorSoal(null);
  }

  function gambarSoal() {
    var el = document.getElementById('s-daftar');
    if (!el) return;
    var j = document.getElementById('s-jumlah');
    if (j) j.textContent = _soal.length + ' soal • total bobot ' + _soal.reduce(function (a, s) { return a + Number(s.Bobot || 0); }, 0);
    // perbarui hitungan di daftar paket
    _paket = _paket.map(function (p) { return p.PaketID === _paketAktif.PaketID ? Object.assign({}, p, { JumlahSoal: _soal.length }) : p; });
    gambarDaftarPaket();
    if (!_soal.length) { el.innerHTML = '<p class="py-4 text-center">Belum ada soal di paket ini.</p>'; return; }
    el.innerHTML = _soal.map(function (s) {
      return '<article class="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-light-surface-low/60 dark:bg-dark-surface-2 flex flex-col gap-2">' +
        '<div class="flex items-start gap-3"><span class="font-mono font-bold text-sm text-light-primary dark:text-dark-primary w-7 shrink-0">' + esc(s.NoUrut) + '.</span>' +
          '<p class="flex-1 text-sm text-slate-900 dark:text-white whitespace-pre-line">' + esc(s.Pertanyaan) + '</p>' +
          '<span class="inline-flex gap-1 shrink-0"><button type="button" data-edit-soal="' + esc(s.SoalID) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-xs font-semibold">Ubah</button>' +
          '<button type="button" data-hapus-soal="' + esc(s.SoalID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button></span></div>' +
        '<ol class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 pl-10 text-sm">' + OPSI.filter(function (o) { return s['Opsi' + o]; }).map(function (o) {
          var kunci = s.KunciJawaban === o;
          return '<li class="flex gap-2 ' + (kunci ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300') + '"><span class="font-mono">' + o + '.</span><span>' + esc(s['Opsi' + o]) + (kunci ? ' ✓' : '') + '</span></li>';
        }).join('') + '</ol>' +
        '<p class="pl-10 text-[11px] text-slate-500">Kunci: <b>' + esc(s.KunciJawaban) + '</b> • Bobot: ' + esc(s.Bobot) + '</p>' +
      '</article>';
    }).join('');
    el.querySelectorAll('[data-edit-soal]').forEach(function (b) {
      b.onclick = function () { editorSoal(_soal.filter(function (s) { return s.SoalID === b.getAttribute('data-edit-soal'); })[0]); };
    });
    el.querySelectorAll('[data-hapus-soal]').forEach(function (b) {
      b.onclick = function () {
        if (!confirm('Hapus soal ini? Nomor soal sesudahnya akan dirapikan.')) return;
        UI.withBusy(b, async function () {
          var res = await API.call('soal.delete', { SoalID: b.getAttribute('data-hapus-soal') });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (!res.success) return;
          _soal = _soal.filter(function (s) { return s.SoalID !== b.getAttribute('data-hapus-soal'); })
            .map(function (s, i) { return Object.assign({}, s, { NoUrut: i + 1 }); });
          gambarSoal();
        });
      };
    });
  }

  function editorSoal(s) {
    var box = document.getElementById('s-editor');
    s = s || {};
    box.innerHTML =
      '<form id="f-soal" class="p-4 rounded-2xl border-2 border-light-primary/30 bg-white dark:bg-dark-surface flex flex-col gap-3">' +
        '<p class="text-sm font-bold">' + (s.SoalID ? 'Ubah Soal No. ' + esc(s.NoUrut) : 'Soal Baru (No. ' + (_soal.length + 1) + ')') + '</p>' +
        field('Pertanyaan *', '<textarea name="Pertanyaan" required rows="3" maxlength="3000" class="' + INPUT + '">' + esc(s.Pertanyaan || '') + '</textarea>') +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' + OPSI.map(function (o) {
          return '<label class="flex items-center gap-2"><input type="radio" name="KunciJawaban" value="' + o + '" ' + ((s.KunciJawaban || 'A') === o ? 'checked' : '') + ' title="Tandai sebagai kunci" class="text-light-primary">' +
            '<span class="font-mono font-bold text-sm w-4">' + o + '</span><input name="Opsi' + o + '" ' + (o !== 'E' ? 'required' : '') + ' value="' + esc(s['Opsi' + o] || '') + '" placeholder="Pilihan ' + o + (o === 'E' ? ' (opsional)' : '') + '" class="' + INPUT + '"></label>';
        }).join('') + '</div>' +
        '<div class="flex flex-wrap items-center justify-between gap-3"><p class="text-[11px] text-slate-500">Klik bulatan di kiri pilihan untuk menandai <b>kunci jawaban</b>.</p>' +
          '<label class="flex items-center gap-2 text-xs font-semibold">Bobot<input name="Bobot" type="number" min="1" max="100" value="' + esc(s.Bobot || 1) + '" class="w-20 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label></div>' +
        '<div class="flex justify-end gap-2"><button type="button" id="f-soal-tutup" class="btn-pill btn-outline text-xs">Tutup</button>' +
          (s.SoalID ? '' : '<button type="submit" data-lanjut="1" class="btn-pill btn-mint text-xs">Simpan & Soal Berikutnya</button>') +
          '<button type="submit" class="btn-pill btn-primary text-xs">Simpan Soal</button></div>' +
      '</form>';
    var f = document.getElementById('f-soal');
    document.getElementById('f-soal-tutup').onclick = function () { box.innerHTML = ''; };
    f.Pertanyaan.focus();
    f.onsubmit = function (e) {
      e.preventDefault();
      var lanjut = e.submitter && e.submitter.getAttribute('data-lanjut') === '1';
      var fd = new FormData(f);
      var row = { SoalID: s.SoalID || '', PaketID: _paketAktif.PaketID, Pertanyaan: fd.get('Pertanyaan'), KunciJawaban: fd.get('KunciJawaban'), Bobot: fd.get('Bobot') };
      OPSI.forEach(function (o) { row['Opsi' + o] = fd.get('Opsi' + o); });
      if (!row['Opsi' + row.KunciJawaban]) { UI.toast('Kunci ' + row.KunciJawaban + ' menunjuk pilihan yang masih kosong.', 'error'); return; }
      UI.withBusy(e.submitter || f.querySelector('[type=submit]'), async function () {
        var res = await API.call('soal.save', { row: row });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (!res.success) return;
        var ada = false;
        _soal = _soal.map(function (x) { if (x.SoalID === res.data.SoalID) { ada = true; return res.data; } return x; });
        if (!ada) _soal.push(res.data);
        gambarSoal();
        if (lanjut) editorSoal(null); else box.innerHTML = '';
      });
    };
  }

  /* ---------- Excel: template, impor, ekspor ---------- */
  function lebarKolom(ws) { ws['!cols'] = [{ wch: 5 }, { wch: 60 }, { wch: 24 }, { wch: 24 }, { wch: 24 }, { wch: 24 }, { wch: 24 }, { wch: 7 }, { wch: 7 }]; }

  function unduhTemplate(paket) {
    if (!global.XLSX) { MuatLib.xlsx(); UI.toast('Pustaka Excel belum termuat, coba sebentar lagi.', 'warning'); return; }
    var contoh = [
      { No: 1, Pertanyaan: 'Hasil dari 12 × 8 adalah ...', A: '86', B: '96', C: '98', D: '106', E: '108', Kunci: 'B', Bobot: 2 },
      { No: 2, Pertanyaan: 'Ibu kota provinsi Jawa Barat adalah ...', A: 'Bogor', B: 'Bekasi', C: 'Bandung', D: 'Depok', E: '', Kunci: 'C', Bobot: 2 }
    ];
    var wb = XLSX.utils.book_new();
    var ws = XLSX.utils.json_to_sheet(contoh, { header: KOLOM_EXCEL });
    lebarKolom(ws);
    XLSX.utils.book_append_sheet(wb, ws, 'Soal');
    var petunjuk = XLSX.utils.aoa_to_sheet([
      ['PETUNJUK PENGISIAN TEMPLATE SOAL — SIM-SIRFAL'],
      [paket ? 'Paket: ' + paket.Judul + ' (' + paket.Kategori + ' • ' + paket.NamaMapel + ' • ' + paket.NamaKelas + ')' : 'Pilih paket di Bank Soal sebelum mengimpor.'],
      [''],
      ['1. Isi satu soal per baris di sheet "Soal". Jangan ubah judul kolom.'],
      ['2. Kolom A, B, C, D wajib diisi. Kolom E boleh dikosongkan bila hanya 4 pilihan.'],
      ['3. Kolom Kunci diisi satu huruf: A, B, C, D, atau E (harus menunjuk pilihan yang terisi).'],
      ['4. Bobot = nilai soal (1–100). Kosong = 1.'],
      ['5. Kolom No hanya untuk memudahkan; nomor soal disusun otomatis.'],
      ['6. Maksimal 300 soal per impor. Bila ada baris yang salah, tidak ada soal yang disimpan dan barisnya disebutkan.']
    ]);
    petunjuk['!cols'] = [{ wch: 110 }];
    XLSX.utils.book_append_sheet(wb, petunjuk, 'Petunjuk');
    XLSX.writeFile(wb, 'Template-Soal' + (paket ? '-' + paket.Kategori + '-' + String(paket.NamaMapel).replace(/[^\w]+/g, '-') + '-' + String(paket.NamaKelas).replace(/[^\w]+/g, '-') : '') + '.xlsx');
  }

  function eksporSoal(paket) {
    if (!global.XLSX) return;
    var rows = _soal.map(function (s) { return { No: Number(s.NoUrut), Pertanyaan: s.Pertanyaan, A: s.OpsiA, B: s.OpsiB, C: s.OpsiC, D: s.OpsiD, E: s.OpsiE || '', Kunci: s.KunciJawaban, Bobot: Number(s.Bobot) }; });
    var wb = XLSX.utils.book_new();
    var ws = XLSX.utils.json_to_sheet(rows, { header: KOLOM_EXCEL });
    lebarKolom(ws);
    XLSX.utils.book_append_sheet(wb, ws, 'Soal');
    XLSX.writeFile(wb, 'Soal-' + paket.Kategori + '-' + String(paket.NamaMapel).replace(/[^\w]+/g, '-') + '-' + String(paket.NamaKelas).replace(/[^\w]+/g, '-') + '.xlsx');
  }

  function normalKunci(k) { return String(k || '').toLowerCase().replace(/[^a-z]/g, ''); }

  function imporSoal(paket, file) {
    if (!file || !global.XLSX) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      var rows;
      try {
        var wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
        var ws = wb.Sheets.Soal || wb.Sheets[wb.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json(ws, { raw: false, defval: '' });
      } catch (err) { UI.toast('Berkas Excel tidak bisa dibaca.', 'error'); return; }
      // Samakan nama kolom (Opsi A / Pilihan A / Kunci Jawaban / Soal ...)
      var peta = { no: 'No', pertanyaan: 'Pertanyaan', soal: 'Pertanyaan', a: 'A', opsia: 'A', pilihana: 'A', b: 'B', opsib: 'B', pilihanb: 'B', c: 'C', opsic: 'C', pilihanc: 'C', d: 'D', opsid: 'D', pilihand: 'D', e: 'E', opsie: 'E', pilihane: 'E', kunci: 'Kunci', kuncijawaban: 'Kunci', jawaban: 'Kunci', bobot: 'Bobot', skor: 'Bobot' };
      rows = rows.map(function (r) {
        var o = {};
        Object.keys(r).forEach(function (k) { var t = peta[normalKunci(k)]; if (t) o[t] = typeof r[k] === 'string' ? r[k].trim() : r[k]; });
        return o;
      }).filter(function (o) { return String(o.Pertanyaan || '').trim() || String(o.A || '').trim(); });
      if (!rows.length) { UI.toast('Tidak ada soal di berkas. Gunakan template dari tombol "Template Excel".', 'error'); return; }
      UI.openModal('Impor ' + rows.length + ' Soal',
        '<div class="flex flex-col gap-4 text-sm">' +
          '<p>Berkas <b>' + esc(file.name) + '</b> berisi <b>' + rows.length + ' soal</b> untuk paket <b>' + esc(paket.Judul) + '</b>.</p>' +
          (_soal.length ? '<p class="text-xs text-slate-500">Paket ini sudah berisi ' + _soal.length + ' soal. Pilih cara impor:</p>' : '') +
          '<div class="flex flex-wrap justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button>' +
            (_soal.length ? '<button type="button" data-mode="ganti" class="btn-pill btn-outline text-xs text-danger">Ganti Semua Soal Lama</button>' : '') +
            '<button type="button" data-mode="tambah" class="btn-pill btn-primary text-xs">' + (_soal.length ? 'Tambahkan di Akhir' : 'Impor Sekarang') + '</button></div>' +
        '</div>');
      document.querySelectorAll('#modal-root [data-mode]').forEach(function (b) {
        b.onclick = function () {
          var mode = b.getAttribute('data-mode');
          if (mode === 'ganti' && !confirm('Semua ' + _soal.length + ' soal lama di paket ini akan dihapus. Lanjutkan?')) return;
          UI.withBusy(b, async function () {
            var res = await API.call('soal.import', { PaketID: paket.PaketID, rows: rows, mode: mode });
            UI.closeModal();
            UI.toast(res.message, res.success ? 'success' : 'error');
            if (res.success) bukaForm2(_paketAktif);
          });
        };
      });
    };
    reader.readAsArrayBuffer(file);
  }

  /* ==========================================================================
   * CBT & UJIAN ONLINE
   * ========================================================================== */
  function renderCbt(body) {
    var u = API.getStoredUser() || {};
    var staf = u.role !== 'SISWA' && u.role !== 'ORTU';
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-title font-bold text-lg">CBT & Ujian Online</h2>' +
          '<p class="text-xs text-slate-500">' + (staf ? 'Soal ujian diambil langsung dari Bank Soal: perubahan soal di Bank Soal otomatis ikut ke jadwal ujian.' : 'Jadwal ujian kelas Anda. Kartu ujian aktif bila administrasi terpenuhi.') + '</p></div>' +
          (staf ? '<button type="button" id="cbt-tambah" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">add</span>Jadwalkan Ujian</button>' : '') + '</div>' +
        '<div id="cbt-isi" class="text-sm text-slate-500">Memuat...</div>' +
      '</div>';
    var data = [];
    function gambar() {
      var el = document.getElementById('cbt-isi');
      if (!el) return;
      if (!staf) {
        el.innerHTML = data.length ? '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + data.map(function (c) {
          return '<article class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 border border-slate-200/60 dark:border-white/10 flex flex-col gap-1.5">' +
            '<p class="text-[11px] font-bold text-light-primary dark:text-dark-primary uppercase">' + esc(c.KategoriNama || c.Kategori || 'Ujian') + '</p>' +
            '<h3 class="font-bold">' + esc(c.Judul) + '</h3>' +
            '<p class="text-xs text-slate-500">' + esc(c.NamaMapel || '') + ' • ' + esc(c.TanggalMulai || '-') + ' ' + esc(c.JamMulai || '') + ' • ' + (c.DurasiMenit || 90) + ' menit • ' + (c.JumlahSoal || 0) + ' soal</p>' +
            (c.eligibleKartuUjian === false ? '<p class="text-xs font-semibold text-danger">Kartu ujian tertahan: masih ada tagihan jatuh tempo.</p>' : '<p class="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Syarat administrasi terpenuhi.</p>') +
            tombolUjianSiswa(c, u) +
          '</article>';
        }).join('') + '</div>' : '<p class="py-6 text-center">Belum ada jadwal ujian.</p>';
        el.querySelectorAll('[data-mulai-cbt]').forEach(function (b) {
          b.onclick = function () {
            var c = data.filter(function (x) { return x.UjianID === b.getAttribute('data-mulai-cbt'); })[0];
            if (c) mulaiUjianSiswa(c, c.statusSaya === 'Mengerjakan', function () { API.swr('cbt.list', {}, function (rows) { data = rows || []; gambar(); }); });
          };
        });
        return;
      }
      el.innerHTML = UI.responsiveTable(data, [
        { key: 'Judul', label: 'Ujian', bold: true },
        { key: 'Kategori', label: 'Kategori', render: function (r) { return '<span class="font-mono text-xs font-bold">' + esc(r.Kategori || '-') + '</span>'; } },
        { key: 'NamaMapel', label: 'Mapel' },
        { key: 'NamaKelas', label: 'Kelas' },
        { key: 'TanggalMulai', label: 'Jadwal', mono: true, render: function (r) { return esc(r.TanggalMulai || '-') + ' ' + esc(r.JamMulai || ''); } },
        { key: 'DurasiMenit', label: 'Durasi', mono: true, render: function (r) { return (r.DurasiMenit || 90) + ' mnt'; } },
        { key: 'JumlahSoal', label: 'Soal', mono: true, render: function (r) { return r.PaketID ? String(r.JumlahSoal) : '<span class="text-warning text-xs font-semibold">Belum terhubung</span>'; } },
        { key: 'TokenUjian', label: 'Token', mono: true },
        { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status || 'Terjadwal'); } },
        { key: '_a', label: 'Aksi', render: function (r) {
          if (!r.bolehKelola) return '<span class="text-xs text-slate-400">—</span>';
          return '<span class="inline-flex flex-wrap gap-1">' +
            (r.PaketID ? '<button type="button" data-lihat="' + esc(r.UjianID) + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-xs font-semibold">Lihat Soal</button>' : '') +
            '<button type="button" data-hasil="' + esc(r.UjianID) + '" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Hasil</button>' +
            '<button type="button" data-edit="' + esc(r.UjianID) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-xs font-semibold">Edit</button>' +
            '<button type="button" data-hapus="' + esc(r.UjianID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button></span>';
        } }
      ], { limit: 200 });
      var cari = function (id) { return data.filter(function (c) { return c.UjianID === id; })[0]; };
      el.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { formCbt(cari(b.getAttribute('data-edit'))); }; });
      el.querySelectorAll('[data-lihat]').forEach(function (b) { b.onclick = function () { lihatSoalCbt(b.getAttribute('data-lihat')); }; });
      el.querySelectorAll('[data-hasil]').forEach(function (b) { b.onclick = function () { hasilCbt(b.getAttribute('data-hasil')); }; });
      el.querySelectorAll('[data-hapus]').forEach(function (b) {
        b.onclick = function () {
          var c = cari(b.getAttribute('data-hapus'));
          if (!confirm('Hapus jadwal ujian "' + c.Judul + '"? Paket soal di Bank Soal tetap aman.')) return;
          UI.withBusy(b, async function () {
            var res = await API.call('cbt.delete', { UjianID: c.UjianID });
            UI.toast(res.message, res.success ? 'success' : 'error');
            if (res.success) { data = data.filter(function (x) { return x.UjianID !== c.UjianID; }); gambar(); }
          });
        };
      });
    }
    API.swr('cbt.list', {}, function (rows) { data = rows || []; gambar(); });
    var bt = document.getElementById('cbt-tambah');
    if (bt) bt.onclick = function () { formCbt(null); };

    async function formCbt(c) {
      c = c || {};
      UI.openModal(c.UjianID ? 'Edit Jadwal Ujian' : 'Jadwalkan Ujian CBT', '<p class="text-sm text-slate-500 py-6 text-center">Memuat paket dari Bank Soal...</p>');
      var r = await API.call('soal.paketList', {});
      var paket = (r.success ? r.data : []).filter(function (p) { return p.bolehKelola && (Number(p.JumlahSoal) > 0 || p.PaketID === c.PaketID); });
      if (!paket.length) {
        UI.closeModal();
        UI.toast('Belum ada paket soal berisi soal. Buat paket & isi soal di Akademik → Bank Soal dulu.', 'warning');
        return;
      }
      var hariIni = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      UI.closeModal();
      UI.openModal(c.UjianID ? 'Edit Jadwal Ujian' : 'Jadwalkan Ujian CBT',
        '<form id="f-cbt" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          field('Paket Soal (dari Bank Soal) *', '<select name="PaketID" required class="' + INPUT + '">' + paket.map(function (p) {
            return '<option value="' + esc(p.PaketID) + '" ' + (p.PaketID === c.PaketID ? 'selected' : '') + '>' + esc(p.Kategori + ' • ' + p.NamaMapel + ' • ' + p.NamaKelas + ' (' + p.JumlahSoal + ' soal)') + '</option>';
          }).join('') + '</select><span id="cbt-paket-info" class="text-[11px] font-normal text-slate-500"></span>', true) +
          field('Judul Ujian', '<input name="Judul" maxlength="150" value="' + esc(c.Judul || '') + '" placeholder="Otomatis dari judul paket" class="' + INPUT + '">', true) +
          field('Tanggal *', '<input name="TanggalMulai" type="date" required value="' + esc(c.TanggalMulai || hariIni) + '" class="' + INPUT + '">') +
          field('Jam Mulai', '<input name="JamMulai" type="time" value="' + esc(c.JamMulai || '07:30') + '" class="' + INPUT + '">') +
          field('Durasi (menit)', '<input name="DurasiMenit" type="number" min="5" max="300" value="' + esc(c.DurasiMenit || 90) + '" class="' + INPUT + '">') +
          field('Status', '<select name="Status" class="' + INPUT + '">' + ['Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan'].map(function (s) { return '<option ' + ((c.Status || 'Terjadwal') === s ? 'selected' : '') + '>' + s + '</option>'; }).join('') + '</select>') +
          field('Syarat Administrasi', '<select name="SyaratBebasTunggakan" class="' + INPUT + '"><option value="Ya">Wajib bebas tunggakan SPP</option><option value="Tidak" ' + (c.SyaratBebasTunggakan === 'Tidak' ? 'selected' : '') + '>Tanpa syarat</option></select>') +
          field('Urutan Soal', '<select name="AcakSoal" class="' + INPUT + '"><option value="Ya">Diacak per siswa</option><option value="Tidak" ' + (c.AcakSoal === 'Tidak' ? 'selected' : '') + '>Sesuai nomor</option></select>') +
          // v1.13.11 anti curang real time
          (function () {
            var det = c.DeteksiCurang === undefined || c.DeteksiCurang === null ? ['tab', 'blur', 'split'] : String(c.DeteksiCurang).split(',');
            var batas = c.BatasPelanggaran === undefined || c.BatasPelanggaran === '' || c.BatasPelanggaran === null ? 3 : c.BatasPelanggaran;
            var cek = function (k, t, sub) { return '<label class="flex items-start gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-white/10 cursor-pointer"><input type="checkbox" name="DeteksiCurang" value="' + k + '"' + (det.indexOf(k) > -1 ? ' checked' : '') + ' class="mt-0.5 rounded text-light-primary"><span><b class="text-xs">' + t + '</b><span class="block text-[11px] text-slate-500 font-normal">' + sub + '</span></span></label>'; };
            return '<div class="sm:col-span-2 rounded-2xl bg-red-50/70 dark:bg-red-500/5 border border-red-200 dark:border-red-500/20 p-3 flex flex-col gap-3">' +
              '<p class="text-xs font-bold text-danger flex items-center gap-1"><span class="material-symbols-outlined text-base">shield</span>Anti Curang Real Time</p>' +
              '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">' +
                cek('tab', 'Pindah tab / aplikasi', 'Membuka tab lain, aplikasi lain, atau kembali ke beranda HP') +
                cek('blur', 'Keluar jendela (blur)', 'Mengeklik jendela lain, notifikasi, atau panel di luar ujian') +
                cek('split', 'Split screen', 'Layar dibagi dua / jendela ujian diperkecil') +
              '</div>' +
              '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
                '<label class="flex flex-col gap-1 text-xs font-semibold">Batas pelanggaran<input name="BatasPelanggaran" type="number" min="0" max="50" value="' + esc(batas) + '" class="' + INPUT + '"><span class="text-[11px] font-normal text-slate-500">0 = tanpa batas (hanya dicatat)</span></label>' +
                '<label class="flex flex-col gap-1 text-xs font-semibold">Jika batas tercapai<select name="AksiPelanggaran" class="' + INPUT + '"><option value="Kunci">Kumpulkan otomatis & kunci ujian</option><option value="Catat"' + (c.AksiPelanggaran === 'Catat' ? ' selected' : '') + '>Hanya catat & peringatkan</option></select></label>' +
              '</div></div>';
          })() +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">' + (c.UjianID ? 'Simpan Perubahan' : 'Jadwalkan') + '</button></div>' +
        '</form>');
      var f = document.getElementById('f-cbt');
      var info = function () {
        var p = paket.filter(function (x) { return x.PaketID === f.PaketID.value; })[0] || {};
        document.getElementById('cbt-paket-info').textContent = (p.Judul || '') + ' — ' + (p.JumlahSoal || 0) + ' soal, guru: ' + (p.NamaGuru || '-');
        if (!c.UjianID) f.Judul.placeholder = p.Judul || '';
      };
      f.PaketID.onchange = info; info();
      f.onsubmit = function (e) {
        e.preventDefault();
        var row = { UjianID: c.UjianID || '' };
        var fdc = new FormData(f);
        fdc.forEach(function (v, k) { row[k] = v; });
        row.DeteksiCurang = fdc.getAll('DeteksiCurang').join(',');
        UI.withBusy(f.querySelector('[type=submit]'), async function () {
          var res = await API.call('cbt.save', { row: row });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (!res.success) return;
          UI.closeModal();
          var ada = false;
          data = data.map(function (x) { if (x.UjianID === res.data.UjianID) { ada = true; return res.data; } return x; });
          if (!ada) data.unshift(res.data);
          gambar();
        });
      };
    }

    async function lihatSoalCbt(id) {
      UI.openModal('Soal Ujian', '<p class="text-sm text-slate-500 py-6 text-center">Memuat soal dari Bank Soal...</p>');
      var res = await API.call('cbt.soal', { UjianID: id });
      if (!res.success) { UI.closeModal(); UI.toast(res.message, 'error'); return; }
      UI.closeModal();
      UI.openModal(res.data.ujian.Judul + ' — ' + res.data.soal.length + ' soal',
        '<div class="flex flex-col gap-3 max-h-[65vh] overflow-y-auto pr-1">' + res.data.soal.map(function (s) {
          return '<div class="text-sm"><p class="font-semibold">' + esc(s.NoUrut) + '. ' + esc(s.Pertanyaan) + '</p>' +
            '<p class="text-xs text-slate-600 dark:text-slate-300 pl-4">' + OPSI.filter(function (o) { return s['Opsi' + o]; }).map(function (o) {
              return (s.KunciJawaban === o ? '<b class="text-emerald-700">' : '') + o + '. ' + esc(s['Opsi' + o]) + (s.KunciJawaban === o ? ' ✓</b>' : '');
            }).join(' &nbsp; ') + '</p></div>';
        }).join('') + '</div>');
    }
  }


  /* ==========================================================================
   * v1.13.9 — SISWA MENGERJAKAN CBT
   * ========================================================================== */
  function jamTeks(iso) { var m = /T(\d{2}:\d{2})/.exec(String(iso || '')); return m ? m[1] : ''; }
  function tglTeks(iso) { var m = /^(\d{4}-\d{2}-\d{2})/.exec(String(iso || '')); return m ? (global.Exporter && Exporter.tglPanjangId ? Exporter.tglPanjangId(m[1]) : m[1]) : ''; }
  function tombolUjianSiswa(c, u) {
    if (u.role !== 'SISWA') return c.statusSaya === 'Selesai' ? '<p class="text-xs font-semibold">Sudah dikerjakan • Nilai ' + esc(c.nilaiSaya) + '</p>' : '';
    if (c.statusSaya === 'Selesai' && c.dikunciSaya) return '<div class="mt-2 p-3 rounded-xl bg-danger-bg text-danger text-sm font-bold flex items-center gap-2"><span class="material-symbols-outlined">lock</span>Dikunci karena pelanggaran • Nilai ' + esc(c.nilaiSaya) + '</div>';
    if (c.statusSaya === 'Selesai') return '<div class="mt-2 p-3 rounded-xl bg-mint-surface text-on-mint-surface text-sm font-bold flex items-center gap-2"><span class="material-symbols-outlined">task_alt</span>Selesai dikerjakan • Nilai ' + esc(c.nilaiSaya) + '</div>';
    if (c.eligibleKartuUjian === false) return '';
    if (c.statusSaya === 'Mengerjakan') return '<button type="button" data-mulai-cbt="' + esc(c.UjianID) + '" class="mt-2 btn-pill btn-primary text-sm justify-center"><span class="material-symbols-outlined text-base">play_arrow</span>Lanjutkan Ujian</button>';
    if (c.jendela === 'dibuka') return '<button type="button" data-mulai-cbt="' + esc(c.UjianID) + '" class="mt-2 btn-pill btn-primary text-sm justify-center"><span class="material-symbols-outlined text-base">edit_note</span>Mulai Ujian</button><p class="text-[11px] text-slate-500">Bisa dimulai sampai pukul ' + esc(jamTeks(c.tutupPada)) + ' WIB. Siapkan token dari guru/pengawas.</p>' +
      (String(c.DeteksiCurang === undefined ? 'tab' : c.DeteksiCurang) ? '<p class="text-[11px] text-danger flex items-center gap-1"><span class="material-symbols-outlined text-sm">shield</span>Anti curang aktif' + (Number(c.BatasPelanggaran) > 0 && c.AksiPelanggaran !== 'Catat' ? ': ' + Number(c.BatasPelanggaran) + ' kali pelanggaran = ujian dikunci.' : '.') + '</p>' : '');
    if (c.jendela === 'belum') return '<p class="mt-2 text-xs font-semibold text-amber-700">Belum dibuka • mulai ' + esc(tglTeks(c.bukaPada)) + ' pukul ' + esc(jamTeks(c.bukaPada)) + ' WIB</p>';
    if (c.jendela === 'ditutup') return '<p class="mt-2 text-xs font-semibold text-slate-500">Waktu ujian sudah ditutup' + (c.statusSaya === 'Belum' ? ' (tidak dikerjakan)' : '') + '.</p>';
    if (c.jendela === 'dibatalkan') return '<p class="mt-2 text-xs font-semibold text-danger">Ujian dibatalkan.</p>';
    return '';
  }

  var _ujian = null;
  function mulaiUjianSiswa(c, lanjut, onTutup) {
    var kirim = async function (token) {
      var res = await API.call('cbt.mulai', { UjianID: c.UjianID, Token: token || '' });
      if (!res.success) { UI.toast(res.message, 'error'); if ((res.code === 'SELESAI' || res.code === 'DIKUNCI') && onTutup) onTutup(); return false; }
      UI.closeModal();
      bukaLayarUjian(res.data, onTutup);
      return true;
    };
    if (lanjut) { kirim(''); return; }
    UI.openModal('Mulai Ujian — ' + esc(c.Judul),
      '<form id="form-token-cbt" class="flex flex-col gap-3">' +
        '<div class="text-sm rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 p-4 flex flex-col gap-1">' +
          '<p><b>' + esc(c.NamaMapel || '') + '</b> • ' + (c.JumlahSoal || 0) + ' soal • ' + (c.DurasiMenit || 90) + ' menit</p>' +
          '<p class="text-xs text-slate-500">Waktu berjalan sejak Anda menekan <b>Mulai</b>. Jawaban tersimpan otomatis; bila waktu habis, ujian selesai sendiri.</p></div>' +
        (String(c.DeteksiCurang === undefined ? 'tab' : c.DeteksiCurang) ? '<div class="text-xs rounded-2xl bg-danger-bg text-danger p-3"><b>Anti curang aktif.</b> Jangan pindah tab/aplikasi, membuka notifikasi, atau membagi layar selama ujian — semua tercatat otomatis dan terlihat oleh guru.' + (Number(c.BatasPelanggaran) > 0 && c.AksiPelanggaran !== 'Catat' ? ' Setelah <b>' + Number(c.BatasPelanggaran) + ' kali</b> pelanggaran, ujian <b>dikunci & dikumpulkan otomatis</b>.' : '') + '</div>' : '') +
        '<label class="text-xs font-semibold flex flex-col gap-1">Token Ujian<input name="Token" required autocomplete="off" autocapitalize="characters" maxlength="12" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-lg font-mono tracking-[.3em] uppercase text-center" placeholder="••••••"></label>' +
        '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Mulai Ujian</button></div>' +
      '</form>');
    var f = document.getElementById('form-token-cbt');
    f.Token.focus();
    f.onsubmit = function (e) { e.preventDefault(); var b = f.querySelector('button[type="submit"]'); UI.withBusy(b, function () { return kirim(f.Token.value.trim()); }); };
  }

  function bukaLayarUjian(d, onTutup) {
    var lama = document.getElementById('layar-ujian'); if (lama) lama.remove();
    var kunciLokal = 'sirfal_cbt_' + d.ujian.UjianID;
    var jaw = Object.assign({}, d.jawaban || {});
    try { var cad = JSON.parse(localStorage.getItem(kunciLokal) || '{}'); Object.keys(cad.jaw || {}).forEach(function (k) { if (!jaw[k]) jaw[k] = cad.jaw[k]; }); } catch (e) {}
    var ragu = {}; try { ragu = JSON.parse(localStorage.getItem(kunciLokal + '_ragu') || '{}'); } catch (e) {}
    var selisih = new Date(d.sekarang).getTime() - Date.now();   // jam server − jam HP
    var batas = new Date(d.batasWaktu).getTime();
    var idx = 0, kotor = {}, kosongkan = {}, timerSimpan = null, selesai = false, pelanggaran = d.pelanggaran || 0;
    var soal = d.soal;
    var el = document.createElement('div');
    el.id = 'layar-ujian';
    el.className = 'fixed inset-0 z-[90] bg-[#F4FAF7] dark:bg-dark-bg flex flex-col';
    // gaya langsung agar layar ujian selalu menutup penuh halaman (tidak tergantung kelas Tailwind)
    el.style.cssText = 'position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;background:' + (document.documentElement.classList.contains('dark') ? '#0B120E' : '#F4FAF7');
    el.innerHTML =
      '<header class="bg-light-primary text-white px-4 py-3 flex items-center gap-3 shadow">' +
        '<div class="flex-1 min-w-0"><p class="text-[11px] opacity-80 truncate">' + esc(d.ujian.KategoriNama || '') + ' • ' + esc(d.ujian.NamaMapel || '') + '</p><p class="font-bold truncate">' + esc(d.ujian.Judul) + '</p></div>' +
        '<span id="uj-curang" class="hidden items-center gap-1 px-2.5 py-1 rounded-full bg-red-600 text-white text-xs font-bold"><span class="material-symbols-outlined text-sm">warning</span><span></span></span>' +
        '<div class="text-right"><p class="text-[10px] opacity-80">Sisa waktu</p><p id="uj-waktu" class="font-mono font-extrabold text-xl tabular-nums">--:--</p></div>' +
      '</header>' +
      '<div class="px-4 pt-2"><div class="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden"><div id="uj-progres" class="h-full bg-emerald-500 transition-all"></div></div>' +
        '<p id="uj-status" class="text-[11px] text-slate-500 mt-1"></p></div>' +
      '<div class="flex-1 overflow-y-auto"><div class="max-w-3xl mx-auto w-full p-4 flex flex-col gap-4">' +
        '<div id="uj-soal" class="sirfal-card p-5"></div>' +
        '<div class="flex items-center justify-between gap-2">' +
          '<button type="button" id="uj-prev" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">chevron_left</span>Sebelumnya</button>' +
          '<label class="flex items-center gap-1.5 text-xs font-semibold text-amber-700 cursor-pointer select-none"><input type="checkbox" id="uj-ragu" class="rounded text-amber-500"> Ragu-ragu</label>' +
          '<button type="button" id="uj-next" class="btn-pill btn-primary text-xs">Berikutnya<span class="material-symbols-outlined text-base">chevron_right</span></button>' +
        '</div>' +
        '<div class="sirfal-card p-4"><p class="text-xs font-semibold mb-2">Nomor Soal <span class="font-normal text-slate-500">(hijau = dijawab, kuning = ragu-ragu)</span></p><div id="uj-nav" class="grid grid-cols-6 sm:grid-cols-10 gap-1.5"></div></div>' +
        '<button type="button" id="uj-selesai" class="btn-pill bg-danger text-white text-sm justify-center py-3"><span class="material-symbols-outlined text-base">flag</span>Selesai & Kumpulkan</button>' +
      '</div></div>';
    document.body.appendChild(el);
    document.body.style.overflow = 'hidden';

    var cadangan = function () { try { localStorage.setItem(kunciLokal, JSON.stringify({ jaw: jaw })); localStorage.setItem(kunciLokal + '_ragu', JSON.stringify(ragu)); } catch (e) {} };
    var statusEl = el.querySelector('#uj-status');
    var setStatus = function (t, warna) { statusEl.textContent = t; statusEl.className = 'text-[11px] mt-1 ' + (warna || 'text-slate-500'); };
    async function simpan() {
      timerSimpan = null;
      var ids = Object.keys(kotor), kos = Object.keys(kosongkan);
      if (!ids.length && !kos.length) return;
      var kirim = {}; ids.forEach(function (k) { kirim[k] = jaw[k]; });
      kotor = {}; kosongkan = {};
      setStatus('Menyimpan jawaban…');
      var res = await API.call('cbt.jawab', { UjianID: d.ujian.UjianID, jawaban: kirim, kosongkan: kos });
      if (res.success) setStatus('Semua jawaban tersimpan ✓ (' + res.data.tersimpan + '/' + soal.length + ')', 'text-emerald-700');
      else if (res.code === 'WAKTU_HABIS' || res.code === 'SELESAI') { tutup(res.message); }
      else { ids.forEach(function (k) { kotor[k] = 1; }); kos.forEach(function (k) { kosongkan[k] = 1; }); setStatus('Belum tersimpan (koneksi?). Dicoba lagi otomatis…', 'text-danger'); jadwalSimpan(4000); }
    }
    function jadwalSimpan(ms) { if (timerSimpan) clearTimeout(timerSimpan); timerSimpan = setTimeout(simpan, ms || 1200); }

    function gambar() {
      var q = soal[idx];
      var box = el.querySelector('#uj-soal');
      box.innerHTML = '<p class="text-xs font-bold text-light-primary mb-2">Soal ' + q.No + ' dari ' + soal.length + '</p>' +
        '<p class="text-[15px] leading-relaxed whitespace-pre-line mb-4">' + esc(q.Pertanyaan) + '</p>' +
        '<div class="flex flex-col gap-2">' + Object.keys(q.Opsi).map(function (k) {
          var aktif = jaw[q.SoalID] === k;
          return '<button type="button" data-opsi="' + k + '" class="text-left flex items-start gap-3 p-3 rounded-2xl border-2 transition ' + (aktif ? 'border-light-primary bg-mint-surface' : 'border-slate-200 dark:border-white/10 hover:border-light-primary/50') + '">' +
            '<span class="w-8 h-8 shrink-0 rounded-full flex items-center justify-center font-bold text-sm ' + (aktif ? 'bg-light-primary text-white' : 'bg-slate-100 dark:bg-white/10') + '">' + k + '</span>' +
            '<span class="text-sm pt-1.5">' + esc(q.Opsi[k]) + '</span></button>';
        }).join('') + '</div>';
      box.querySelectorAll('[data-opsi]').forEach(function (b) {
        b.onclick = function () {
          var k = b.getAttribute('data-opsi');
          if (jaw[q.SoalID] === k) { delete jaw[q.SoalID]; kosongkan[q.SoalID] = 1; delete kotor[q.SoalID]; }
          else { jaw[q.SoalID] = k; kotor[q.SoalID] = 1; delete kosongkan[q.SoalID]; }
          cadangan(); gambar(); jadwalSimpan();
        };
      });
      el.querySelector('#uj-ragu').checked = !!ragu[q.SoalID];
      el.querySelector('#uj-prev').disabled = idx === 0;
      el.querySelector('#uj-prev').style.opacity = idx === 0 ? '.4' : '';
      el.querySelector('#uj-next').style.visibility = idx === soal.length - 1 ? 'hidden' : '';
      var n = Object.keys(jaw).filter(function (k) { return soal.some(function (s2) { return s2.SoalID === k; }); }).length;
      el.querySelector('#uj-progres').style.width = Math.round(n / soal.length * 100) + '%';
      el.querySelector('#uj-nav').innerHTML = soal.map(function (s2, i) {
        var w = ragu[s2.SoalID] ? 'bg-amber-400 text-white border-amber-400' : jaw[s2.SoalID] ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300 dark:border-white/15';
        return '<button type="button" data-ke="' + i + '" class="h-9 rounded-lg border text-xs font-bold ' + w + (i === idx ? ' ring-2 ring-offset-1 ring-light-primary' : '') + '">' + (i + 1) + '</button>';
      }).join('');
      el.querySelectorAll('#uj-nav [data-ke]').forEach(function (b) { b.onclick = function () { idx = Number(b.getAttribute('data-ke')); gambar(); }; });
    }
    el.querySelector('#uj-prev').onclick = function () { if (idx > 0) { idx--; gambar(); } };
    el.querySelector('#uj-next').onclick = function () { if (idx < soal.length - 1) { idx++; gambar(); } };
    el.querySelector('#uj-ragu').onchange = function () { var id = soal[idx].SoalID; if (this.checked) ragu[id] = 1; else delete ragu[id]; cadangan(); gambar(); };

    async function kumpulkan(otomatis) {
      if (selesai) return;
      selesai = true;
      if (timerSimpan) clearTimeout(timerSimpan);
      setStatus('Mengumpulkan jawaban…');
      var kirimSemua = {}; Object.keys(jaw).forEach(function (k) { kirimSemua[k] = jaw[k]; });
      var res = await API.call('cbt.selesai', { UjianID: d.ujian.UjianID, jawaban: kirimSemua });
      if (!res.success) { selesai = false; UI.toast(res.message + ' Coba lagi.', 'error'); setStatus('Gagal mengumpulkan. Periksa koneksi lalu tekan Selesai lagi.', 'text-danger'); return; }
      try { localStorage.removeItem(kunciLokal); localStorage.removeItem(kunciLokal + '_ragu'); } catch (e) {}
      tutup((otomatis ? 'Waktu habis. ' : '') + 'Ujian selesai! Benar ' + res.data.Benar + ' dari ' + soal.length + ' soal • Nilai ' + res.data.Nilai + '.');
    }
    function tutup(pesan, terkunci) {
      selesai = true;
      clearInterval(jam);
      lepasCurang();
      el.innerHTML = '<div class="flex-1 flex items-center justify-center p-6"><div class="sirfal-card p-8 max-w-md text-center flex flex-col items-center gap-3">' +
        '<span class="material-symbols-outlined text-6xl ' + (terkunci ? 'text-red-600">lock' : 'text-emerald-600">task_alt') + '</span><h2 class="font-title font-bold text-lg">' + esc(d.ujian.Judul) + '</h2><p class="text-sm">' + esc(pesan || 'Ujian selesai.') + '</p>' +
        '<button type="button" id="uj-tutup" class="btn-pill btn-primary text-xs mt-2">Kembali</button></div></div>';
      var bersihkan = function () { global.removeEventListener('hashchange', bersihkan); if (el.parentNode) el.remove(); document.body.style.overflow = ''; };
      global.addEventListener('hashchange', bersihkan);   // pindah halaman / logout → layar selesai ikut tertutup
      el.querySelector('#uj-tutup').onclick = function () { bersihkan(); if (onTutup) onTutup(); };
    }
    el.querySelector('#uj-selesai').onclick = function () {
      var belum = soal.filter(function (s2) { return !jaw[s2.SoalID]; }).length, rg = Object.keys(ragu).length;
      if (!confirm('Kumpulkan jawaban sekarang?' + (belum ? '\n• ' + belum + ' soal belum dijawab.' : '') + (rg ? '\n• ' + rg + ' soal ditandai ragu-ragu.' : '') + '\nSetelah dikumpulkan, jawaban tidak bisa diubah.')) return;
      kumpulkan(false);
    };
    var waktuEl = el.querySelector('#uj-waktu');
    var jam = setInterval(function () {
      if (!document.body.contains(el)) { clearInterval(jam); return; }
      var sisa = Math.max(0, Math.round((batas - (Date.now() + selisih)) / 1000));
      var mm = Math.floor(sisa / 60), dd = sisa % 60;
      waktuEl.textContent = (mm >= 60 ? Math.floor(mm / 60) + ':' + ('0' + (mm % 60)).slice(-2) : ('0' + mm).slice(-2)) + ':' + ('0' + dd).slice(-2);
      waktuEl.parentNode.className = 'text-right' + (sisa <= 300 ? ' text-amber-200 animate-pulse' : '');
      if (sisa <= 0 && !selesai) kumpulkan(true);
    }, 1000);
    /* ---------- v1.13.11 ANTI CURANG REAL TIME ---------- */
    var atur = d.ujian.antiCurang || { batas: 0, aksi: 'Catat', deteksi: ['tab'] };
    var aktif = function (k) { return (atur.deteksi || []).indexOf(k) > -1; };
    var badge = el.querySelector('#uj-curang');
    var NAMA_C = { tab: 'Pindah tab / aplikasi', blur: 'Keluar dari jendela ujian', split: 'Layar terbagi / jendela diperkecil' };
    function tampilBadge() {
      if (!pelanggaran) { badge.classList.add('hidden'); badge.classList.remove('inline-flex'); return; }
      badge.classList.remove('hidden'); badge.classList.add('inline-flex');
      badge.lastChild.textContent = pelanggaran + (atur.batas ? '/' + atur.batas : '') + ' pelanggaran';
    }
    var antrean = [], kirimC = false, terakhirLapor = 0;
    async function lapor(jenis) {
      if (selesai || !aktif(jenis)) return;
      var t = Date.now();
      if (t - terakhirLapor < 2500) return;          // blur + pindah tab bersamaan dihitung 1
      terakhirLapor = t;
      antrean.push(jenis);
      if (kirimC) return;
      kirimC = true;
      while (antrean.length && !selesai) {
        var j = antrean[0];
        var kirim = {}; Object.keys(jaw).forEach(function (k) { kirim[k] = jaw[k]; });
        var res = await API.call('cbt.pelanggaran', { UjianID: d.ujian.UjianID, jenis: j, jawaban: kirim });
        if (!res.success) { if (res.code === 'SELESAI' || res.code === 'WAKTU_HABIS') { tutup(res.message); break; } setTimeout(function () { if (antrean.length && !selesai) { kirimC = false; lapor(antrean.shift()); } }, 5000); kirimC = false; return; }
        antrean.shift();
        var dd = res.data || {};
        if (dd.dikunci) {
          try { localStorage.removeItem(kunciLokal); localStorage.removeItem(kunciLokal + '_ragu'); } catch (e) {}
          tutup('Ujian DIKUNCI karena mencapai batas ' + dd.batas + ' pelanggaran. Jawaban sudah dikumpulkan otomatis (benar ' + dd.benar + ', nilai ' + dd.nilai + '). Hubungi guru/pengawas.', true);
          break;
        }
        if (dd.selesai) { tutup('Ujian sudah selesai.'); break; }
        if (dd.diabaikan || dd.digabung) continue;
        pelanggaran = dd.pelanggaran; tampilBadge();
        peringatan(j, dd);
      }
      kirimC = false;
    }
    function peringatan(j, dd) {
      if (global.Suara) global.Suara.ditolak('Peringatan');
      var lama = el.querySelector('#uj-peringatan'); if (lama) lama.remove();
      var w = document.createElement('div');
      w.id = 'uj-peringatan';
      w.style.cssText = 'position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(127,29,29,.88)';
      var sisa = dd.batas ? Math.max(0, dd.batas - dd.pelanggaran) : null;
      w.innerHTML = '<div class="bg-white dark:bg-dark-surface rounded-3xl p-6 max-w-sm w-full text-center flex flex-col items-center gap-2 shadow-2xl">' +
        '<span class="material-symbols-outlined text-6xl text-red-600">gpp_maybe</span>' +
        '<p class="font-title font-extrabold text-lg text-red-700">PELANGGARAN ' + dd.pelanggaran + (dd.batas ? ' / ' + dd.batas : '') + '</p>' +
        '<p class="text-sm">Terdeteksi: <b>' + esc(NAMA_C[j] || j) + '</b>. Kejadian ini tercatat dan terlihat oleh guru.</p>' +
        (sisa !== null && dd.aksi === 'Kunci' ? '<p class="text-sm font-bold text-red-700">' + (sisa === 1 ? 'Satu kali lagi ujian Anda DIKUNCI dan dikumpulkan otomatis!' : 'Sisa ' + sisa + ' kali sebelum ujian dikunci otomatis.') + '</p>' : '') +
        '<button type="button" class="btn-pill btn-primary text-sm mt-2">Saya mengerti, lanjutkan ujian</button></div>';
      el.appendChild(w);
      w.querySelector('button').onclick = function () { w.remove(); };
    }
    // Deteksi 1: pindah tab / aplikasi / layar HP mati
    function onVis() { if (document.hidden) lapor('tab'); }
    // Deteksi 2: jendela kehilangan fokus (klik jendela lain, tarik notifikasi, panel samping)
    function onBlur() { setTimeout(function () { if (!document.hidden && !document.hasFocus()) lapor('blur'); else if (document.hidden) lapor('tab'); }, 250); }
    // Deteksi 3: split screen / jendela diperkecil
    var w0 = global.innerWidth, h0 = global.innerHeight, sw0 = (global.screen && screen.availWidth) || w0;
    var timerUkur = null, terbagi = false;
    function cekUkuran(awal) {
      var w = global.innerWidth, h = global.innerHeight;
      var hp = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent);
      // HP: aplikasi dibagi → lebar/tinggi turun drastis. Komputer: jendela diperkecil < 75% lebar layar.
      var kecil = hp ? (w < w0 * 0.8 || h < h0 * 0.62) : (w < Math.max(w0, sw0) * 0.75 && w < w0 * 0.92) || h < h0 * 0.62;
      if (kecil && !terbagi) { terbagi = true; lapor('split'); }
      else if (!kecil) terbagi = false;
      void awal;
    }
    function onResize() { if (timerUkur) clearTimeout(timerUkur); timerUkur = setTimeout(cekUkuran, 700); }
    // Larangan ringan (tidak dihitung pelanggaran): klik kanan, salin, tempel
    function cegah(e) { e.preventDefault(); }
    function onUnload(e) { if (!selesai) { e.preventDefault(); e.returnValue = 'Ujian sedang berlangsung.'; return e.returnValue; } }
    document.addEventListener('visibilitychange', onVis);
    global.addEventListener('blur', onBlur);
    global.addEventListener('resize', onResize);
    global.addEventListener('beforeunload', onUnload);
    ['contextmenu', 'copy', 'cut', 'paste'].forEach(function (ev) { el.addEventListener(ev, cegah); });
    el.style.userSelect = 'none'; el.style.webkitUserSelect = 'none';
    function lepasCurang() {
      document.removeEventListener('visibilitychange', onVis);
      global.removeEventListener('blur', onBlur);
      global.removeEventListener('resize', onResize);
      global.removeEventListener('beforeunload', onUnload);
    }
    tampilBadge();
    // Sudah dalam mode layar terbagi saat mulai (HP)
    if (/Android|iPhone|iPad|Mobi/i.test(navigator.userAgent) && global.screen && global.innerHeight < screen.height * 0.55 && global.innerWidth <= screen.width) setTimeout(function () { lapor('split'); }, 1500);
    _ujian = el;
    gambar();
    if (Object.keys(jaw).some(function (k) { return !(d.jawaban || {})[k]; })) { Object.keys(jaw).forEach(function (k) { if (!(d.jawaban || {})[k]) kotor[k] = 1; }); jadwalSimpan(300); }
    setStatus(Object.keys(jaw).length ? 'Melanjutkan: ' + Object.keys(jaw).length + ' jawaban sebelumnya dimuat.' : 'Pilih jawaban — tersimpan otomatis.');
  }

  /* ---------- Guru: hasil ujian + pantau anti curang real time ---------- */
  var NAMA_CURANG = { tab: 'Pindah tab/aplikasi', blur: 'Keluar jendela (blur)', split: 'Split screen', buka: 'Kunci dibuka guru' };
  var _pantau = null;
  async function hasilCbt(id) {
    if (_pantau) { clearInterval(_pantau); _pantau = null; }
    UI.openModal('Hasil Ujian', '<p class="text-sm text-slate-500 py-6 text-center">Memuat hasil…</p>');
    var res = await API.call('cbt.hasil', { UjianID: id });
    if (!res.success) { UI.closeModal(); UI.toast(res.message, 'error'); return; }
    var d = res.data, uj = d.ujian, ac = uj.antiCurang || {};
    var label = { dibuka: 'Sedang dibuka', belum: 'Belum dibuka', ditutup: 'Sudah ditutup', dibatalkan: 'Dibatalkan' }[uj.jendela] || uj.jendela;
    UI.closeModal();
    UI.openModal('Hasil & Pantau — ' + esc(uj.Judul),
      '<div class="flex flex-col gap-3">' +
        '<div class="flex flex-wrap gap-2 text-xs">' +
          '<span class="px-3 py-1 rounded-full bg-light-surface-low dark:bg-dark-surface-2">' + esc(uj.NamaKelas) + ' • ' + esc(uj.NamaMapel) + ' • ' + uj.JumlahSoal + ' soal</span>' +
          '<span class="px-3 py-1 rounded-full bg-info-bg text-info font-semibold">' + esc(label) + ' (' + esc(jamTeks(uj.buka)) + '–' + esc(jamTeks(uj.tutup)) + ')</span>' +
          '<span class="px-3 py-1 rounded-full bg-warning-bg text-amber-900 font-mono font-bold">Token: ' + esc(uj.TokenUjian) + '</span>' +
          '<span class="px-3 py-1 rounded-full bg-danger-bg text-danger font-semibold">Anti curang: ' + ((ac.deteksi || []).length ? (ac.deteksi || []).map(function (k) { return NAMA_CURANG[k] || k; }).join(', ') + ' • ' + (ac.batas ? 'batas ' + ac.batas + 'x → ' + (ac.aksi === 'Kunci' ? 'dikunci' : 'dicatat') : 'tanpa batas') : 'nonaktif') + '</span>' +
        '</div>' +
        '<div id="cbt-ringkas" class="grid grid-cols-2 sm:grid-cols-5 gap-2"></div>' +
        '<div class="flex flex-wrap items-center justify-between gap-2"><label class="text-xs flex items-center gap-2 font-semibold"><input type="checkbox" id="cbt-pantau" checked class="rounded text-light-primary"> Pantau langsung (diperbarui tiap 10 detik)</label><span id="cbt-jam" class="text-[11px] text-slate-500"></span></div>' +
        '<div class="max-h-[50vh] overflow-y-auto" id="cbt-hasil-tbl"></div>' +
        '<div class="flex justify-end gap-2"><button type="button" id="cbt-hasil-xls" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">table_view</span>Excel</button><button type="button" id="cbt-hasil-muat" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">refresh</span>Muat ulang</button></div>' +
      '</div>');

    function ringkas() {
      var n = function (f) { return d.siswa.filter(f).length; };
      var kotak = function (judul, v, warna) { return '<div class="rounded-xl p-2.5 ' + warna + '"><p class="text-[10px] font-semibold opacity-80">' + judul + '</p><p class="font-headline font-extrabold text-xl">' + v + '</p></div>'; };
      var sel = d.siswa.filter(function (x) { return x.Status === 'Selesai'; });
      var rata = sel.length ? Math.round(sel.reduce(function (a, x) { return a + Number(x.Nilai); }, 0) / sel.length * 10) / 10 : '-';
      document.getElementById('cbt-ringkas').innerHTML =
        kotak('Mengerjakan', n(function (x) { return x.Status === 'Mengerjakan'; }), 'bg-info-bg text-info') +
        kotak('Selesai', sel.length + '/' + d.siswa.length, 'bg-mint-surface text-on-mint-surface') +
        kotak('Belum mulai', n(function (x) { return x.Status === 'Belum'; }), 'bg-light-surface-low dark:bg-dark-surface-2') +
        kotak('Ada pelanggaran', n(function (x) { return x.Pelanggaran > 0; }), 'bg-warning-bg text-amber-900') +
        kotak('Dikunci', n(function (x) { return x.Dikunci; }), 'bg-danger-bg text-danger');
      var jam = document.getElementById('cbt-jam'); if (jam) jam.textContent = 'Diperbarui ' + jamTeks(d.sekarang) + ' • rata-rata nilai ' + rata;
    }
    function tabel() {
      var el = document.getElementById('cbt-hasil-tbl'); if (!el) return;
      el.innerHTML = UI.responsiveTable(d.siswa, [
        { key: 'no', label: 'No', mono: true },
        { key: 'NamaSiswa', label: 'Nama', bold: true },
        { key: 'Status', label: 'Status', render: function (x) { return x.Dikunci ? '<span class="px-2 py-0.5 rounded-full bg-danger-bg text-danger text-[11px] font-bold">Dikunci</span>' : UI.statusBadge(x.Status === 'Belum' ? 'Belum Mengerjakan' : x.Status); } },
        { key: 'Terjawab', label: 'Terjawab', mono: true, render: function (x) { return x.Status === 'Belum' ? '-' : x.Terjawab + '/' + uj.JumlahSoal; } },
        { key: 'Nilai', label: 'Nilai', render: function (x) { return x.Nilai === '' ? '-' : '<b>' + x.Nilai + '</b> <span class="text-[11px] text-slate-500">(' + x.Benar + ' benar)</span>'; } },
        { key: 'Pelanggaran', label: 'Pelanggaran', render: function (x) {
          if (!x.Log || !x.Log.filter(function (l) { return l.j !== 'buka'; }).length) return '<span class="text-slate-400">0</span>';
          return '<button type="button" data-log="' + esc(x.SiswaID) + '" class="px-2 py-0.5 rounded-full text-[11px] font-bold ' + (x.Pelanggaran ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-600') + '">' + x.Pelanggaran + (ac.batas ? '/' + ac.batas : '') + ' • lihat</button>';
        } },
        { key: '_r', label: 'Aksi', render: function (x) {
          return (x.Dikunci ? '<button type="button" data-buka-cbt="' + esc(x.HasilCBTID) + '" class="px-2.5 py-1 rounded-full bg-light-primary text-white text-xs font-semibold mr-1">Buka kunci</button>' : '') +
            (x.HasilCBTID ? '<button type="button" data-reset-cbt="' + esc(x.HasilCBTID) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-xs font-semibold">Ulang</button>' : '');
        } }
      ], { limit: 300 });
      el.querySelectorAll('[data-log]').forEach(function (b) {
        b.onclick = function () {
          var x = d.siswa.filter(function (y) { return y.SiswaID === b.getAttribute('data-log'); })[0];
          var daftar = (x.Log || []).slice().reverse().map(function (l) {
            return '<li class="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 dark:border-white/5 text-xs"><span class="font-mono">' + esc(jamDetik(l.w)) + '</span><span class="flex-1">' + esc(NAMA_CURANG[l.j] || l.j) + (l.oleh ? ' oleh ' + esc(l.oleh) : '') + '</span>' + (l.n ? '<b class="text-red-600">#' + l.n + '</b>' : '') + '</li>';
          }).join('');
          var kotak = document.getElementById('cbt-log-detail');
          if (kotak) kotak.remove();
          var div = document.createElement('div');
          div.id = 'cbt-log-detail';
          div.className = 'rounded-2xl border border-red-200 dark:border-red-500/20 bg-red-50/60 dark:bg-red-500/5 p-3';
          div.innerHTML = '<div class="flex items-center justify-between mb-1"><p class="text-xs font-bold text-danger">Riwayat pelanggaran — ' + esc(x.NamaSiswa) + '</p><button type="button" class="text-xs text-slate-500" id="cbt-log-tutup">Tutup ✕</button></div><ul>' + (daftar || '<li class="text-xs text-slate-500">Tidak ada.</li>') + '</ul>';
          el.parentNode.insertBefore(div, el);
          document.getElementById('cbt-log-tutup').onclick = function () { div.remove(); };
        };
      });
      el.querySelectorAll('[data-buka-cbt]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Buka kunci ujian siswa ini? Siswa dapat melanjutkan (jawaban tetap, hitungan pelanggaran mulai dari 0).')) return;
          var r = await API.call('cbt.bukaKunci', { HasilCBTID: b.getAttribute('data-buka-cbt') });
          UI.toast(r.message, r.success ? 'success' : 'error');
          if (r.success) muat();
        };
      });
      el.querySelectorAll('[data-reset-cbt]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Izinkan siswa ini mengerjakan ulang dari awal? Jawaban & riwayat pelanggaran sebelumnya dihapus (nilai yang sudah masuk tetap sampai ia selesai lagi).')) return;
          var r = await API.call('cbt.reset', { HasilCBTID: b.getAttribute('data-reset-cbt') });
          UI.toast(r.message, r.success ? 'success' : 'error');
          if (r.success) muat();
        };
      });
    }
    async function muat() {
      var r = await API.call('cbt.hasil', { UjianID: id });
      if (!r.success || !document.getElementById('cbt-hasil-tbl')) return;
      var bukaLog = document.getElementById('cbt-log-detail');
      d = r.data; uj = d.ujian;
      ringkas(); tabel();
      if (bukaLog) bukaLog.remove();
    }
    ringkas(); tabel();
    _pantau = setInterval(function () {
      var cek = document.getElementById('cbt-pantau');
      if (!cek) { clearInterval(_pantau); _pantau = null; return; }
      if (cek.checked && !document.hidden) muat();
    }, 10000);
    document.getElementById('cbt-hasil-muat').onclick = muat;
    document.getElementById('cbt-hasil-xls').onclick = function () {
      Exporter.exportExcel('hasil-cbt-' + String(uj.Judul).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40), 'Hasil CBT',
        d.siswa.map(function (x) { return { No: x.no, Nama: x.NamaSiswa, NIS: x.NIS, Status: x.Dikunci ? 'Dikunci' : x.Status, Terjawab: x.Terjawab, Benar: x.Benar, Nilai: x.Nilai, Pelanggaran: x.Pelanggaran,
          Rincian: (x.Log || []).filter(function (l) { return l.j !== 'buka'; }).map(function (l) { return jamDetik(l.w) + ' ' + (NAMA_CURANG[l.j] || l.j); }).join('; '), Mulai: x.Mulai, Selesai: x.Selesai }; }),
        ['No', 'Nama', 'NIS', 'Status', 'Terjawab', 'Benar', 'Nilai', 'Pelanggaran', 'Rincian', 'Mulai', 'Selesai'].map(function (k) { return { key: k, label: k }; }));
    };
  }
  function jamDetik(iso) { var m = /T(\d{2}:\d{2}:\d{2})/.exec(String(iso || '')); return m ? m[1] : String(iso || ''); }

  global.BankSoalView = { renderBankSoal: renderBankSoal, renderCbt: renderCbt };
})(window);
