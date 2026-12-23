/**
 * koreksi.js — v1.13.8 Akademik → Koreksi LJK (Lembar Jawaban Komputer) otomatis
 * Sesi koreksi → unduh template Excel ber-kop (1 halaman per siswa) → pindai foto/scan → nilai terinput otomatis.
 * Mesin baca & template ada di js/ljk.js (global LJK).
 */
(function (global) {
  'use strict';

  var _opsi = null;          // kelas, mapel, kategori, kolom nilai
  var _sesiId = '';          // sesi yang sedang dibuka
  var _detail = null;

  function cls(x) { return 'rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm' + (x ? ' ' + x : ''); }
  function namaFile(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'ljk'; }

  async function muatOpsi() {
    if (_opsi) return _opsi;
    var r = await API.call('ljk.opsi', {});
    if (r.success) _opsi = r.data;
    return _opsi;
  }

  function render(body) {
    if (_sesiId) return renderDetail(body, _sesiId);
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-start justify-between gap-3">' +
            '<div><h2 class="font-title font-bold text-lg">Koreksi Lembar Jawaban Komputer (LJK)</h2>' +
            '<p class="text-xs text-slate-500 mt-1 max-w-2xl">Nilai langsung masuk ke <b>Nilai &amp; Raport</b> setelah lembar dipindai. Bisa memakai foto HP atau hasil scanner.</p></div>' +
            '<button type="button" id="ljk-baru" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">add</span>Buat Sesi Koreksi</button>' +
          '</div>' +
          '<ol class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">' +
            langkah(1, 'edit_square', 'Buat sesi', 'Pilih kelas, mapel, jumlah soal, lalu isi kunci jawaban.') +
            langkah(2, 'table_view', 'Unduh template Excel', 'Ber-kop madrasah, 1 halaman per siswa dengan kode otomatis. Cetak lalu bagikan.') +
            langkah(3, 'document_scanner', 'Pindai LJK', 'Foto lembar yang sudah diisi (boleh banyak sekaligus) atau unggah hasil scanner.') +
            langkah(4, 'grade', 'Nilai terinput', 'Skor dihitung otomatis lalu tersimpan ke Nilai & Raport siswa.') +
          '</ol>' +
        '</div>' +
        '<div id="ljk-daftar" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"><p class="text-sm text-slate-500">Memuat sesi…</p></div>' +
      '</div>';
    document.getElementById('ljk-baru').onclick = function () { formSesi(null, body); };
    API.swr('ljk.list', {}, function (rows) {
      var el = document.getElementById('ljk-daftar'); if (!el) return;
      rows = rows || [];
      if (!rows.length) { el.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500 md:col-span-2 xl:col-span-3 text-center">Belum ada sesi koreksi. Klik <b>Buat Sesi Koreksi</b> untuk memulai.</div>'; return; }
      el.innerHTML = rows.map(function (s) {
        var persen = s.jumlahSiswa ? Math.round(s.jumlahHasil / s.jumlahSiswa * 100) : 0;
        return '<button type="button" data-ljk="' + UI.esc(s.SesiLJKID) + '" class="sirfal-card p-5 text-left flex flex-col gap-3 hover:ring-2 hover:ring-light-primary/40 transition">' +
          '<div class="flex items-start justify-between gap-2"><div class="min-w-0"><p class="font-title font-bold text-base truncate">' + UI.esc(s.Judul) + '</p>' +
          '<p class="text-xs text-slate-500">' + UI.esc(s.NamaKelas) + ' • ' + UI.esc(s.NamaMapel) + ' • ' + UI.esc(s.Kategori) + '</p></div>' +
          '<span class="shrink-0 px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-[11px] font-bold">' + s.JumlahSoal + ' soal</span></div>' +
          '<div class="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden"><div class="h-full bg-light-primary" style="width:' + persen + '%"></div></div>' +
          '<div class="flex justify-between text-xs text-slate-500"><span>' + s.jumlahHasil + '/' + s.jumlahSiswa + ' lembar dikoreksi</span><span>Rata-rata <b class="text-slate-800 dark:text-white">' + (s.jumlahHasil ? s.rataRata : '-') + '</b></span></div>' +
          '<p class="text-[11px] text-slate-400">' + UI.esc(s.Tanggal || '') + (s.NamaGuru ? ' • ' + UI.esc(s.NamaGuru) : '') + '</p>' +
        '</button>';
      }).join('');
      el.querySelectorAll('[data-ljk]').forEach(function (b) { b.onclick = function () { _sesiId = b.getAttribute('data-ljk'); renderDetail(body, _sesiId); }; });
    });
  }
  function langkah(n, ikon, judul, teks) {
    return '<li class="rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 p-3 flex gap-3"><span class="w-8 h-8 shrink-0 rounded-full bg-light-primary text-white font-bold flex items-center justify-center">' + n + '</span>' +
      '<div><p class="font-bold flex items-center gap-1"><span class="material-symbols-outlined text-base text-light-primary">' + ikon + '</span>' + judul + '</p><p class="text-slate-500 mt-0.5">' + teks + '</p></div></li>';
  }

  /* ---------------- Form sesi + kunci jawaban ---------------- */
  async function formSesi(sesi, body) {
    var o = await muatOpsi();
    if (!o) { UI.toast('Data kelas & mapel gagal dimuat.', 'error'); return; }
    sesi = sesi || {};
    var sudahPindai = (sesi.jumlahHasil || 0) > 0;
    var kodeKat = o.kategoriKode || ['UH', 'UTS', 'UAS'];
    var labelKat = function (k) { return (o.kategori || {})[k] ? k + ' — ' + o.kategori[k] : k; };
    var bawaanKolom = function (k) { return k === 'UTS' ? 'NilaiUTS' : (k === 'UAS' || k === 'UKK' || k === 'UAM') ? 'NilaiUAS' : k === 'Latihan' ? 'Tidak' : 'NilaiTugas'; };
    var kelasSaya = {}, mapelSaya = {};
    (o.jadwal || []).forEach(function (j) { kelasSaya[j.KelasID] = 1; mapelSaya[j.MapelID] = 1; });
    var pilihan = function (list, id, nama, saya, pilih) {
      var a = list.filter(function (x) { return saya[x[id]]; }), b = list.filter(function (x) { return !saya[x[id]]; });
      var op = function (x) { return '<option value="' + UI.esc(x[id]) + '"' + (x[id] === pilih ? ' selected' : '') + '>' + UI.esc(x[nama]) + '</option>'; };
      return '<option value="">— Pilih —</option>' + (a.length ? '<optgroup label="Yang Anda ajar">' + a.map(op).join('') + '</optgroup><optgroup label="Semua">' + b.map(op).join('') + '</optgroup>' : b.map(op).join(''));
    };
    UI.openModal(sesi.SesiLJKID ? 'Ubah Sesi & Kunci Jawaban' : 'Buat Sesi Koreksi LJK',
      '<form id="form-ljk" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        '<label class="sm:col-span-2 text-xs font-semibold flex flex-col gap-1">Judul Ujian<input name="Judul" maxlength="120" value="' + UI.esc(sesi.Judul || '') + '" placeholder="Contoh: Ulangan Harian 1 Bab Thaharah" class="' + cls() + '"></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Kategori<select name="Kategori" class="' + cls() + '">' + kodeKat.map(function (k) { return '<option value="' + k + '"' + (k === (sesi.Kategori || 'UH') ? ' selected' : '') + '>' + UI.esc(labelKat(k)) + '</option>'; }).join('') + '</select></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Tanggal Ujian<input type="date" name="Tanggal" value="' + UI.esc(sesi.Tanggal || o.tanggal || '') + '" class="' + cls() + '"></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Kelas<select required name="KelasID" ' + (sudahPindai ? 'disabled ' : '') + 'class="' + cls() + '">' + pilihan(o.kelas || [], 'KelasID', 'NamaKelas', kelasSaya, sesi.KelasID) + '</select></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Mata Pelajaran<select required name="MapelID" class="' + cls() + '">' + pilihan(o.mapel || [], 'MapelID', 'NamaMapel', mapelSaya, sesi.MapelID) + '</select></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Jumlah Soal (5–60)<input required type="number" min="5" max="60" name="JumlahSoal" value="' + (sesi.JumlahSoal || 20) + '" ' + (sudahPindai ? 'disabled ' : '') + 'class="' + cls() + '"></label>' +
        '<label class="text-xs font-semibold flex flex-col gap-1">Pilihan Jawaban<select name="JumlahOpsi" ' + (sudahPindai ? 'disabled ' : '') + 'class="' + cls() + '"><option value="5"' + (Number(sesi.JumlahOpsi) !== 4 ? ' selected' : '') + '>5 pilihan (A–E)</option><option value="4"' + (Number(sesi.JumlahOpsi) === 4 ? ' selected' : '') + '>4 pilihan (A–D)</option></select></label>' +
        '<label class="sm:col-span-2 text-xs font-semibold flex flex-col gap-1">Nilai otomatis diinput ke<select name="KolomNilai" class="' + cls() + '">' +
          Object.keys(o.kolomNilai || {}).map(function (k) { return '<option value="' + k + '"' + (k === (sesi.KolomNilai || bawaanKolom(sesi.Kategori || 'UH')) ? ' selected' : '') + '>' + UI.esc(o.kolomNilai[k]) + '</option>'; }).join('') +
        '</select><span class="font-normal text-[11px] text-slate-500">Nilai = jumlah benar ÷ jumlah soal × 100, menimpa kolom terpilih di Nilai &amp; Raport (nilai rapor berstatus Final tidak diubah).</span></label>' +
        (sudahPindai ? '<p class="sm:col-span-2 text-[11px] text-amber-700 bg-amber-50 dark:bg-amber-500/10 rounded-xl p-2">Kelas & jumlah soal terkunci karena lembar sudah dipindai. Mengubah kunci akan menilai ulang semua hasil secara otomatis.</p>' : '') +
        '<div class="sm:col-span-2 flex flex-col gap-2">' +
          '<div class="flex flex-wrap items-end justify-between gap-2"><span class="text-xs font-semibold">Kunci Jawaban <span id="ljk-kunci-hitung" class="font-normal text-slate-500"></span></span>' +
          '<span class="text-[11px] text-slate-500">Klik huruf, atau ketik berurutan, mis. <code>ABCDA BCDEA</code>. <code>*</code> = soal bonus.</span></div>' +
          '<input name="Kunci" id="ljk-kunci-teks" autocomplete="off" value="' + UI.esc(sesi.Kunci || '') + '" placeholder="ABCDA…" class="' + cls('font-mono tracking-widest uppercase') + '">' +
          '<div id="ljk-kunci-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1 max-h-[42vh] overflow-y-auto p-1"></div>' +
        '</div>' +
        '<div class="sm:col-span-2 flex justify-end gap-2 pt-1"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">' + (sesi.SesiLJKID ? 'Simpan Perubahan' : 'Buat Sesi') + '</button></div>' +
      '</form>');
    var f = document.getElementById('form-ljk');
    var teks = document.getElementById('ljk-kunci-teks'), grid = document.getElementById('ljk-kunci-grid');
    var kolomDiubah = !!sesi.KolomNilai;
    f.KolomNilai.onchange = function () { kolomDiubah = true; };
    f.Kategori.onchange = function () { if (!kolomDiubah) f.KolomNilai.value = bawaanKolom(f.Kategori.value); };
    var bersih = function () { return String(teks.value || '').toUpperCase().replace(/[^A-E*]/g, ''); };
    function gambarGrid() {
      var n = Math.max(5, Math.min(60, Number(f.JumlahSoal.value) || 0)), op = Number(f.JumlahOpsi.value) === 4 ? 4 : 5, k = bersih();
      var hit = document.getElementById('ljk-kunci-hitung');
      if (hit) hit.innerHTML = '(' + Math.min(k.length, n) + '/' + n + (k.length > n ? ' — <b class="text-danger">kelebihan ' + (k.length - n) + '</b>' : '') + ')';
      var h = '';
      for (var i = 0; i < n; i++) {
        h += '<div class="flex items-center gap-1"><span class="w-7 text-right text-xs font-bold text-slate-500">' + (i + 1) + '</span>';
        for (var j = 0; j < op; j++) {
          var hr = 'ABCDE'[j], aktif = k[i] === hr;
          h += '<button type="button" data-k="' + i + '" data-h="' + hr + '" class="w-8 h-8 rounded-lg text-xs font-bold border ' + (aktif ? 'bg-light-primary text-white border-light-primary' : 'border-slate-300 dark:border-white/15 text-slate-500 hover:bg-mint-surface') + '">' + hr + '</button>';
        }
        h += '</div>';
      }
      grid.innerHTML = h;
      grid.querySelectorAll('[data-k]').forEach(function (b) {
        b.onclick = function () {
          var i2 = Number(b.getAttribute('data-k')), arr = bersih().split('');
          while (arr.length < i2) arr.push('*');
          arr[i2] = b.getAttribute('data-h');
          teks.value = arr.join(''); gambarGrid();
        };
      });
    }
    teks.oninput = gambarGrid; f.JumlahSoal.oninput = gambarGrid; f.JumlahOpsi.onchange = gambarGrid;
    gambarGrid();
    f.onsubmit = async function (e) {
      e.preventDefault();
      var n = Number(f.JumlahSoal.value), k = bersih();
      if (k && k.length !== n) { UI.toast('Kunci jawaban harus ' + n + ' huruf (sekarang ' + k.length + ').', 'error'); return; }
      var row = { SesiLJKID: sesi.SesiLJKID || '', Judul: f.Judul.value, Kategori: f.Kategori.value, Tanggal: f.Tanggal.value, KelasID: f.KelasID.value, MapelID: f.MapelID.value,
        JumlahSoal: n, JumlahOpsi: Number(f.JumlahOpsi.value), KolomNilai: f.KolomNilai.value, Kunci: k };
      var res = await API.call('ljk.simpan', { row: row });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (!res.success) return;
      UI.closeModal();
      _sesiId = res.data.SesiLJKID;
      renderDetail(body, _sesiId);
    };
  }

  /* ---------------- Detail sesi ---------------- */
  async function renderDetail(body, id) {
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat sesi…</div>';
    var r = await API.call('ljk.detail', { SesiLJKID: id });
    if (!document.body.contains(body)) return;
    if (!r.success) { _sesiId = ''; UI.toast(r.message, 'error'); render(body); return; }
    _detail = r.data;
    var s = r.data.sesi, siswa = r.data.siswa, hasil = r.data.hasil;
    var peta = {}; hasil.forEach(function (h) { peta[h.SiswaID] = h; });
    var kolomLabel = ((_opsi && _opsi.kolomNilai) || { NilaiTugas: 'Nilai Harian', NilaiUTS: 'Nilai UTS', NilaiUAS: 'Nilai UAS', Tidak: 'Tidak diinput' })[s.KolomNilai] || s.KolomNilai;
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-start justify-between gap-3">' +
            '<div class="flex items-start gap-3"><button type="button" id="ljk-kembali" aria-label="Kembali" class="w-10 h-10 rounded-full bg-light-surface-low dark:bg-dark-surface-2 flex items-center justify-center shrink-0"><span class="material-symbols-outlined">arrow_back</span></button>' +
            '<div><h2 class="font-title font-bold text-lg">' + UI.esc(s.Judul) + '</h2><p class="text-xs text-slate-500">' + UI.esc(s.NamaKelas) + ' • ' + UI.esc(s.NamaMapel) + ' • ' + UI.esc(s.Kategori) + ' • ' + s.JumlahSoal + ' soal (A–' + 'ABCDE'[s.JumlahOpsi - 1] + ') • ' + UI.esc(s.Tanggal || '') + '</p>' +
            '<p class="text-xs mt-1">Nilai masuk ke: <b>' + UI.esc(kolomLabel) + '</b> • Kunci: ' + (s.Kunci ? '<b class="text-emerald-700 dark:text-emerald-300">sudah diisi</b>' : '<b class="text-danger">belum diisi</b>') + '</p></div></div>' +
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" id="ljk-ubah" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">key</span>Ubah Sesi & Kunci</button>' +
              '<button type="button" id="ljk-hapus" class="btn-pill text-xs bg-danger-bg text-danger"><span class="material-symbols-outlined text-base">delete</span>Hapus</button>' +
            '</div>' +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
            '<button type="button" id="ljk-template" class="rounded-2xl p-4 text-left bg-mint-surface text-on-mint-surface flex gap-3 items-start hover:brightness-95"><span class="material-symbols-outlined text-3xl">table_view</span><span><b class="block text-sm">1. Unduh Template LJK (Excel)</b><span class="text-xs">Ber-kop madrasah, ' + siswa.length + ' halaman (1 per siswa). Cetak A4.</span></span></button>' +
            '<label class="rounded-2xl p-4 text-left bg-light-primary text-white flex gap-3 items-start cursor-pointer hover:brightness-110' + (s.Kunci ? '' : ' opacity-50 pointer-events-none') + '"><span class="material-symbols-outlined text-3xl">document_scanner</span><span><b class="block text-sm">2. Pindai LJK</b><span class="text-xs">Foto/unggah lembar yang sudah diisi. Boleh pilih banyak foto sekaligus.</span></span>' +
              '<input type="file" id="ljk-file" accept="image/*" multiple class="hidden"></label>' +
            '<button type="button" id="ljk-rekap" class="rounded-2xl p-4 text-left bg-light-surface-low dark:bg-dark-surface-2 flex gap-3 items-start hover:brightness-95"><span class="material-symbols-outlined text-3xl text-light-primary">download</span><span><b class="block text-sm">3. Rekap Nilai (Excel)</b><span class="text-xs text-slate-500">Daftar nilai, jumlah benar & jawaban setiap siswa.</span></span></button>' +
          '</div>' +
          '<label class="flex items-center gap-2 text-xs text-slate-500 sm:hidden"><input type="checkbox" id="ljk-kamera" checked class="rounded"> Buka kamera langsung saat Pindai (HP)</label>' +
          '<div id="ljk-hasil-pindai" class="flex flex-col gap-3"></div>' +
        '</div>' +
        '<div class="grid grid-cols-1 xl:grid-cols-12 gap-5">' +
          '<div class="xl:col-span-8 sirfal-card p-5"><div class="flex flex-wrap items-center justify-between gap-2 mb-3"><h3 class="font-title font-bold text-base">Hasil per Siswa</h3>' +
            '<p class="text-xs text-slate-500">' + hasil.length + '/' + siswa.length + ' dikoreksi' + (hasil.length ? ' • rata-rata <b>' + s.rataRata + '</b>' : '') + '</p></div><div id="ljk-tabel"></div></div>' +
          '<div class="xl:col-span-4 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-1">Analisis Butir Soal</h3><p class="text-xs text-slate-500 mb-3">Persentase siswa yang menjawab benar.</p><div id="ljk-analisis"></div></div>' +
        '</div>' +
      '</div>';

    document.getElementById('ljk-kembali').onclick = function () { _sesiId = ''; render(body); };
    document.getElementById('ljk-ubah').onclick = function () { formSesi(Object.assign({}, s), body); };
    document.getElementById('ljk-hapus').onclick = async function () {
      if (!confirm('Hapus sesi "' + s.Judul + '" beserta ' + hasil.length + ' hasil koreksi? Nilai yang sudah masuk ke Nilai & Raport tetap tersimpan.')) return;
      var res = await API.call('ljk.hapus', { SesiLJKID: s.SesiLJKID });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { _sesiId = ''; render(body); }
    };
    document.getElementById('ljk-template').onclick = function () { var b = this; UI.withBusy(b, function () { return unduhTemplate(r.data); }); };
    document.getElementById('ljk-rekap').onclick = function () { unduhRekap(r.data); };
    var inp = document.getElementById('ljk-file'), cek = document.getElementById('ljk-kamera');
    var aturCapture = function () { if (cek && cek.checked && global.innerWidth < 640) inp.setAttribute('capture', 'environment'); else inp.removeAttribute('capture'); };
    if (cek) cek.onchange = aturCapture; aturCapture();
    inp.onclick = function () { if (global.Suara) global.Suara.siapkan(); };
    inp.onchange = async function () {
      var files = Array.prototype.slice.call(inp.files || []);
      inp.value = '';
      for (var i = 0; i < files.length; i++) await pindaiBerkas(files[i], i + 1, files.length);
      if (files.length) muatUlangTabel();
    };

    // Tabel hasil
    var kolom = [
      { key: 'no', label: 'No', mono: true },
      { key: 'NamaLengkap', label: 'Nama Siswa', bold: true },
      { key: 'NIS', label: 'NIS', mono: true },
      { key: '_st', label: 'Status', render: function (x) { var h = peta[x.SiswaID]; return h ? '<span class="px-2 py-0.5 rounded-full bg-mint-surface text-on-mint-surface text-[11px] font-bold">' + (h.Metode === 'Manual' ? 'Manual' : 'Terpindai') + '</span>' : '<span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 text-[11px] font-bold">Belum</span>'; } },
      { key: '_b', label: 'Benar', render: function (x) { var h = peta[x.SiswaID]; return h ? h.Benar + '/' + s.JumlahSoal : '-'; } },
      { key: '_n', label: 'Nilai', render: function (x) { var h = peta[x.SiswaID]; return h ? '<b class="text-base">' + h.Nilai + '</b>' + (h.Catatan ? '<span class="block text-[10px] text-amber-600">' + UI.esc(h.Catatan) + '</span>' : '') : '-'; } },
      { key: '_a', label: 'Aksi', render: function (x) {
        var h = peta[x.SiswaID];
        return '<div class="flex gap-1"><button type="button" data-ljk-manual="' + UI.esc(x.SiswaID) + '" class="px-2.5 py-1 rounded-full bg-light-surface-low dark:bg-dark-surface-2 text-xs font-semibold">' + (h ? 'Ubah' : 'Isi manual') + '</button>' +
          (h ? '<button type="button" data-ljk-hapus="' + UI.esc(h.HasilLJKID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button>' : '') + '</div>';
      } }
    ];
    var tbl = document.getElementById('ljk-tabel');
    tbl.innerHTML = UI.responsiveTable(siswa, kolom);
    tbl.querySelectorAll('[data-ljk-manual]').forEach(function (b) { b.onclick = function () { formManual(b.getAttribute('data-ljk-manual'), body); }; });
    tbl.querySelectorAll('[data-ljk-hapus]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirm('Hapus hasil koreksi ini? Lembar bisa dipindai ulang.')) return;
        var res = await API.call('ljk.hasilHapus', { HasilLJKID: b.getAttribute('data-ljk-hapus') });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) renderDetail(body, id);
      };
    });
    // Analisis butir
    var an = document.getElementById('ljk-analisis');
    if (!hasil.length || !s.Kunci) an.innerHTML = '<p class="text-xs text-slate-500">Muncul setelah ada lembar yang dikoreksi.</p>';
    else {
      var h2 = '';
      for (var q = 0; q < s.JumlahSoal; q++) {
        var benar = 0; hasil.forEach(function (x) { var j = String(x.Jawaban || '')[q]; if (s.Kunci[q] === '*' || j === s.Kunci[q]) benar++; });
        var p = Math.round(benar / hasil.length * 100);
        var warna = p >= 70 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : p >= 40 ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300';
        h2 += '<div class="rounded-lg px-1.5 py-1 text-center ' + warna + '" title="Soal ' + (q + 1) + ': ' + benar + ' dari ' + hasil.length + ' benar (kunci ' + s.Kunci[q] + ')"><p class="text-[10px] font-semibold opacity-80">' + (q + 1) + '</p><p class="text-xs font-bold">' + p + '%</p></div>';
      }
      an.innerHTML = '<div class="grid grid-cols-5 gap-1.5">' + h2 + '</div><p class="text-[11px] text-slate-500 mt-3">Hijau ≥70% (mudah) • Kuning 40–69% • Merah &lt;40% (sulit / perlu dibahas ulang).</p>';
    }

    function muatUlangTabel() {
      if (_sesiId !== id || !document.body.contains(body)) return;
      // kartu hasil pindai (berisi kanvas pratinjau) dipindahkan utuh, bukan disalin sebagai HTML
      var lama = document.getElementById('ljk-hasil-pindai');
      if (lama) lama.parentNode.removeChild(lama);
      renderDetail(body, id).then(function () {
        var w = document.getElementById('ljk-hasil-pindai');
        if (w && lama) w.parentNode.replaceChild(lama, w);
        ikatTombolHasil(body);
      });
    }
  }

  /* ---------------- Pindai ---------------- */
  async function pindaiBerkas(file, ke, total) {
    var wadah = document.getElementById('ljk-hasil-pindai'); if (!wadah || !_detail) return;
    var s = _detail.sesi;
    var kartu = document.createElement('div');
    kartu.className = 'rounded-2xl border border-slate-200 dark:border-white/10 p-3 flex flex-col sm:flex-row gap-3';
    kartu.innerHTML = '<p class="text-xs text-slate-500">Membaca lembar ' + ke + '/' + total + '…</p>';
    wadah.insertBefore(kartu, wadah.firstChild);
    await new Promise(function (res) { setTimeout(res, 30); });
    var gambar, h;
    try {
      gambar = await LJK.bacaBerkasGambar(file);
      h = LJK.pindai(gambar.data, { jumlahSoal: s.JumlahSoal, jumlahOpsi: s.JumlahOpsi, kodeSesi: _detail.kodeSesi });
    } catch (e) { h = { ok: false, pesan: e.message }; }
    var pesan = '', ok = false, data = null;
    if (h.ok && !h.sesiCocok) { h.ok = false; h.pesan = 'Lembar ini dari sesi lain (kode sesi ' + h.kodeSesi + ', sesi ini ' + _detail.kodeSesi + '). Buka sesi yang benar lalu pindai lagi.'; }
    if (h.ok && h.noUrut > _detail.siswa.length) { h.ok = false; h.pesan = 'Nomor urut ' + h.noUrut + ' tidak ada di sesi ini.'; }
    if (h.ok) {
      var res = await API.call('ljk.hasilSimpan', { SesiLJKID: s.SesiLJKID, NoUrut: h.noUrut, KodeSesi: h.kodeSesi, Jawaban: h.jawaban, Metode: 'Scan' });
      ok = res.success; pesan = res.message; data = res.data;
    } else pesan = h.pesan;
    if (global.Suara) { if (ok) global.Suara.berhasil('Berhasil'); else global.Suara.ditolak('Ditolak'); }
    var sw = h.ok ? _detail.siswa[h.noUrut - 1] : null;
    kartu.className = 'rounded-2xl border p-3 flex flex-col sm:flex-row gap-3 ' + (ok ? 'border-emerald-300 bg-emerald-50/60 dark:bg-emerald-500/5' : 'border-red-300 bg-red-50/60 dark:bg-red-500/5');
    kartu.innerHTML = '<div class="sm:w-44 shrink-0"><div class="ljk-pratinjau rounded-xl overflow-hidden bg-slate-100 cursor-zoom-in"></div><p class="text-[10px] text-slate-400 mt-1 truncate">' + UI.esc(file.name || 'foto') + '</p></div>' +
      '<div class="flex-1 min-w-0 flex flex-col gap-1.5">' +
        '<p class="font-bold text-sm flex items-center gap-1 ' + (ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-danger') + '"><span class="material-symbols-outlined text-lg">' + (ok ? 'check_circle' : 'error') + '</span>' + (ok ? 'BERHASIL' : 'DITOLAK') + (sw ? ' — ' + UI.esc(sw.NamaLengkap) : '') + '</p>' +
        '<p class="text-xs">' + UI.esc(pesan) + '</p>' +
        (ok && (h.ragu || (data && data.ganda)) ? '<p class="text-[11px] text-amber-700">Periksa ulang: ' + [data && data.ganda ? data.ganda + ' soal dijawab ganda' : '', h.ragu ? h.ragu + ' kotak samar' : ''].filter(Boolean).join(', ') + '. Klik <b>Ubah jawaban</b> bila perlu.</p>' : '') +
        (ok ? '<p class="text-[11px] font-mono break-all text-slate-500">' + barisJawaban(h.jawaban, data && data.kunci) + '</p>' : '') +
        (h.ok || (sw && ok) ? '<div><button type="button" data-ljk-koreksi="' + UI.esc(sw ? sw.SiswaID : '') + '" data-jaw="' + UI.esc(h.jawaban || '') + '" class="mt-1 px-3 py-1 rounded-full bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/10 text-xs font-semibold">Ubah jawaban</button></div>'
          : '<div><button type="button" data-ljk-koreksi="" class="mt-1 px-3 py-1 rounded-full bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/10 text-xs font-semibold">Isi manual (pilih siswa)</button></div>') +
      '</div>';
    if (gambar) {
      var cv = gambar.canvas;
      try { LJK.gambarPratinjau(cv, h.ok ? h : { ok: false, titik: h.titik }, data && data.kunci); } catch (e) {}
      cv.className = 'w-full h-auto block';
      kartu.querySelector('.ljk-pratinjau').appendChild(cv);
      cv.onclick = function () { UI.openModal('Pratinjau Hasil Baca', '<div class="text-xs text-slate-500 mb-2">Lingkaran hijau = jawaban benar, oranye = salah, putus-putus biru = kunci, merah = ganda.</div><img src="' + cv.toDataURL('image/jpeg', 0.85) + '" class="w-full rounded-xl">'); };
    }
    ikatTombolHasil();
  }
  function barisJawaban(j, kunci) {
    j = String(j || '');
    var out = '';
    for (var i = 0; i < j.length; i++) {
      var benar = kunci && (kunci[i] === '*' || kunci[i] === j[i]);
      out += (i && i % 10 === 0 ? ' ' : '') + '<span class="' + (!kunci ? '' : benar ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600') + '">' + UI.esc(j[i] === '.' ? '·' : j[i]) + '</span>';
    }
    return out;
  }
  function ikatTombolHasil(body) {
    document.querySelectorAll('[data-ljk-koreksi]').forEach(function (b) {
      b.onclick = function () { formManual(b.getAttribute('data-ljk-koreksi'), body || document.getElementById('akademik-body'), b.getAttribute('data-jaw') || ''); };
    });
  }

  /* ---------------- Isi / ubah jawaban manual ---------------- */
  function formManual(siswaId, body, jawabanAwal) {
    if (!_detail) return;
    var s = _detail.sesi, siswa = _detail.siswa;
    var lama = _detail.hasil.filter(function (h) { return h.SiswaID === siswaId; })[0];
    var jaw = String(jawabanAwal || (lama && lama.Jawaban) || '').split('');
    while (jaw.length < s.JumlahSoal) jaw.push('.');
    var sel = '<select name="SiswaID" required class="' + cls() + '"><option value="">— Pilih siswa —</option>' + siswa.map(function (x) { return '<option value="' + UI.esc(x.SiswaID) + '"' + (x.SiswaID === siswaId ? ' selected' : '') + '>' + x.no + '. ' + UI.esc(x.NamaLengkap) + '</option>'; }).join('') + '</select>';
    UI.openModal('Jawaban Siswa — ' + UI.esc(s.Judul),
      '<form id="form-ljk-manual" class="flex flex-col gap-3">' + sel +
        '<p class="text-[11px] text-slate-500">Klik huruf untuk mengganti; klik lagi untuk mengosongkan. Kunci ditandai garis bawah.</p>' +
        '<div id="ljk-man-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1 max-h-[50vh] overflow-y-auto p-1"></div>' +
        '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan & Input Nilai</button></div>' +
      '</form>');
    var grid = document.getElementById('ljk-man-grid');
    function gambar() {
      var h = '';
      for (var i = 0; i < s.JumlahSoal; i++) {
        h += '<div class="flex items-center gap-1"><span class="w-7 text-right text-xs font-bold text-slate-500">' + (i + 1) + '</span>';
        for (var o = 0; o < s.JumlahOpsi; o++) {
          var hr = 'ABCDE'[o], aktif = jaw[i] === hr, kunci = s.Kunci && s.Kunci[i] === hr;
          h += '<button type="button" data-q="' + i + '" data-h="' + hr + '" class="w-8 h-8 rounded-lg text-xs font-bold border ' + (aktif ? (kunci || (s.Kunci && s.Kunci[i] === '*') ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-orange-500 text-white border-orange-500') : 'border-slate-300 dark:border-white/15 text-slate-500') + (kunci ? ' underline decoration-2 underline-offset-2' : '') + '">' + hr + '</button>';
        }
        if (jaw[i] === '*') h += '<span class="text-[10px] text-red-600 font-bold">ganda</span>';
        h += '</div>';
      }
      grid.innerHTML = h;
      grid.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { var q = Number(b.getAttribute('data-q')), hr2 = b.getAttribute('data-h'); jaw[q] = jaw[q] === hr2 ? '.' : hr2; gambar(); }; });
    }
    gambar();
    document.getElementById('form-ljk-manual').onsubmit = async function (e) {
      e.preventDefault();
      var sid = e.target.SiswaID.value;
      if (!sid) { UI.toast('Pilih siswa.', 'error'); return; }
      var res = await API.call('ljk.hasilSimpan', { SesiLJKID: s.SesiLJKID, SiswaID: sid, Jawaban: jaw.join(''), Metode: 'Manual' });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { if (global.Suara) global.Suara.berhasil('Berhasil'); UI.closeModal(); renderDetail(body, s.SesiLJKID); }
    };
  }

  /* ---------------- Unduhan ---------------- */
  async function unduhTemplate(d) {
    if (!d.siswa.length) { UI.toast('Kelas belum memiliki siswa.', 'warning'); return; }
    var kop = await Exporter.ambilKop(), logo = null;
    try { var resp = await fetch('img/logo.png'); if (resp.ok) logo = new Uint8Array(await resp.arrayBuffer()); } catch (e) {}
    var blob = await LJK.buatTemplateXlsx({ kop: kop, logoPng: logo, sesi: d.sesi, kodeSesi: d.kodeSesi, siswa: d.siswa, tglTeks: d.sesi.Tanggal ? Exporter.tglPanjangId(d.sesi.Tanggal) : '' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'LJK-' + namaFile(d.sesi.Judul) + '-' + namaFile(d.sesi.NamaKelas) + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    UI.toast('Template LJK diunduh (' + d.siswa.length + ' halaman). Cetak di kertas A4, skala 100% / "Sesuaikan ke lebar halaman".', 'success');
  }
  function unduhRekap(d) {
    var peta = {}; d.hasil.forEach(function (h) { peta[h.SiswaID] = h; });
    var rows = d.siswa.map(function (x) {
      var h = peta[x.SiswaID] || {};
      return { No: x.no, Nama: x.NamaLengkap, NIS: x.NIS, Kelas: d.sesi.NamaKelas, Benar: h.Benar === undefined ? '' : h.Benar, Salah: h.Salah === undefined ? '' : h.Salah, Kosong: h.Kosong === undefined ? '' : h.Kosong, Nilai: h.Nilai === undefined ? '' : h.Nilai, Jawaban: h.Jawaban || '', Metode: h.Metode || 'Belum dikoreksi', Catatan: h.Catatan || '' };
    });
    Exporter.exportExcel('rekap-ljk-' + namaFile(d.sesi.Judul) + '-' + namaFile(d.sesi.NamaKelas), 'Rekap LJK', rows,
      ['No', 'Nama', 'NIS', 'Kelas', 'Benar', 'Salah', 'Kosong', 'Nilai', 'Jawaban', 'Metode', 'Catatan'].map(function (k) { return { key: k, label: k }; }));
  }

  global.KoreksiView = { render: function (body) { _sesiId = ''; render(body); } };
})(window);
