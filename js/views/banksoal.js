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
          '</article>';
        }).join('') + '</div>' : '<p class="py-6 text-center">Belum ada jadwal ujian.</p>';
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
            '<button type="button" data-edit="' + esc(r.UjianID) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-xs font-semibold">Edit</button>' +
            '<button type="button" data-hapus="' + esc(r.UjianID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button></span>';
        } }
      ], { limit: 200 });
      var cari = function (id) { return data.filter(function (c) { return c.UjianID === id; })[0]; };
      el.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { formCbt(cari(b.getAttribute('data-edit'))); }; });
      el.querySelectorAll('[data-lihat]').forEach(function (b) { b.onclick = function () { lihatSoalCbt(b.getAttribute('data-lihat')); }; });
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
        new FormData(f).forEach(function (v, k) { row[k] = v; });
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

  global.BankSoalView = { renderBankSoal: renderBankSoal, renderCbt: renderCbt };
})(window);
