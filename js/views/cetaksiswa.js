/**
 * cetaksiswa.js — v1.20.0 Buku Induk > Cetak Data Siswa
 * Dasbor siswa aktif (jenis kelamin & kelas), daftar dari Buku Induk, ekspor PDF & Excel
 * ber-kop dengan tanda tangan Kepala Madrasah. Hanya membaca data, tidak mengubah apa pun.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm';
  var LABEL = 'text-xs font-semibold block mb-1 text-slate-600 dark:text-slate-300';
  var WARNA = { L: '#15803D', P: '#C98500', '': '#94A3B8' }, NAMA_JK = { L: 'Laki-laki', P: 'Perempuan', '': 'Belum diisi' };
  // lebar: karakter untuk Excel; mm: lebar kolom PDF
  var KOLOM = [
    { key: 'no', label: 'No', lebar: 5, mm: 8, align: 'center' }, { key: 'NISN', label: 'NISN', lebar: 13, mm: 19, align: 'center' }, { key: 'NIS', label: 'NIS', lebar: 19, mm: 28, align: 'center' }, { key: 'NIK', label: 'NIK', lebar: 19, mm: 27, align: 'center' },
    { key: 'Nama', label: 'Nama Siswa', lebar: 30, mm: 42 }, { key: 'JK', label: 'L/P', lebar: 5, mm: 8, align: 'center' }, { key: 'Kelas', label: 'Kelas', lebar: 10, mm: 15, align: 'center' },
    { key: 'Ayah', label: 'Nama Ayah', lebar: 23, mm: 30 }, { key: 'Ibu', label: 'Nama Ibu', lebar: 23, mm: 30 }, { key: 'Alamat', label: 'Alamat', lebar: 46, mm: 62 }
  ];
  var CEK = [['NISN', 'NISN'], ['NIS', 'NIS'], ['NIK', 'NIK'], ['JK', 'L/P'], ['Ayah', 'Nama Ayah'], ['Ibu', 'Nama Ibu'], ['Alamat', 'Alamat']];
  var _d = null, _f = { kelas: '', jk: '', q: '', kurang: false, ttd: 'gambar' };
  var angka = function (n) { return Number(n || 0).toLocaleString('id-ID'); };
  function kurang(r) { return CEK.some(function (c) { return !r[c[0]]; }); }
  function hitung(rows) { var o = { L: 0, P: 0, '': 0, n: rows.length }; rows.forEach(function (r) { o[r.JK]++; }); return o; }
  function saring(tanpaKelas) {
    var q = _f.q.trim().toLowerCase();
    return _d.rows.filter(function (r) { return (tanpaKelas || !_f.kelas || r.Kelas === _f.kelas) && (!_f.jk || r.JK === _f.jk) && (!_f.kurang || kurang(r)) && (!q || [r.Nama, r.NISN, r.NIS, r.NIK, r.Ayah, r.Ibu, r.Alamat].join(' ').toLowerCase().indexOf(q) > -1); });
  }
  function daftarKelas(rows) { var o = []; rows.forEach(function (r) { if (o.indexOf(r.Kelas) < 0) o.push(r.Kelas); }); return o; }   // urutan dari server: X, XI, XII
  function rekapKelas(rows) { return daftarKelas(rows).map(function (k) { return Object.assign({ kelas: k }, hitung(rows.filter(function (r) { return r.Kelas === k; }))); }); }
  function namaKelas(k) { return /^kelas\s/i.test(k) ? k : 'Kelas ' + k; }

  function render(body) {
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat data siswa...</div>';
    API.call('bukuInduk.dataCetak', {}).then(function (res) {
      if (!document.body.contains(body)) return;
      if (!res || !res.success) {
        var m = (res && res.message) || 'Gagal memuat data.';
        body.innerHTML = '<div class="sirfal-card p-6 flex flex-col gap-3 items-start"><p class="text-sm text-danger">' + esc(/tidak dikenal/i.test(m) ? 'Cetak Data Siswa belum aktif di server. Pastikan Apps Script sudah versi 1.20.0.' : m) + '</p><button type="button" id="cs-ulang" class="btn-pill btn-outline text-xs">Coba Lagi</button></div>';
        document.getElementById('cs-ulang').onclick = function () { render(body); }; return;
      }
      _d = res.data; if (_f.kelas && !_d.rows.some(function (r) { return r.Kelas === _f.kelas; })) _f.kelas = '';
      halaman(body);
    });
  }

  function halaman(body) {
    var adaTtd = !!_d.gambar.ttd_kepala || !!_d.gambar.stempel_madrasah; if (!adaTtd) _f.ttd = 'kosong';
    var opsi = function (list, v) { return list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === v ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); };
    body.innerHTML = '<div class="flex flex-col gap-5">' +
      '<section class="sirfal-card p-5 flex flex-col gap-4"><div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><h2 class="font-title font-bold text-lg">Cetak Data Siswa</h2><p class="text-xs text-slate-500">Siswa aktif, data dari Buku Induk' + (_d.tahunPelajaran ? ' • Tahun Pelajaran ' + esc(_d.tahunPelajaran) : '') + '</p></div>' +
          '<div class="flex flex-wrap gap-2"><button type="button" id="cs-xlsx" class="btn-pill btn-mint text-xs"></button><button type="button" id="cs-pdf" class="btn-pill btn-primary text-xs"></button></div></div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">' +
          '<div><label class="' + LABEL + '" for="cs-kelas">Kelas</label><select id="cs-kelas" class="' + INPUT + '">' + opsi([['', 'Semua kelas']].concat(daftarKelas(_d.rows).map(function (k) { return [k, k]; })), _f.kelas) + '</select></div>' +
          '<div><label class="' + LABEL + '" for="cs-jk">Jenis kelamin</label><select id="cs-jk" class="' + INPUT + '">' + opsi([['', 'Semua'], ['L', 'Laki-laki'], ['P', 'Perempuan']], _f.jk) + '</select></div>' +
          '<div><label class="' + LABEL + '" for="cs-q">Cari</label><input id="cs-q" type="search" value="' + esc(_f.q) + '" placeholder="Nama, NISN, NIK, orang tua..." class="' + INPUT + '"></div>' +
          '<div><label class="' + LABEL + '" for="cs-ttd">Tanda tangan Kepala Madrasah</label><select id="cs-ttd" class="' + INPUT + '"' + (adaTtd ? '' : ' disabled') + '>' + opsi(adaTtd ? [['gambar', 'Pasang tanda tangan & stempel'], ['kosong', 'Kosong (tanda tangan basah)']] : [['kosong', 'Kosong (gambar belum tersedia)']], _f.ttd) + '</select></div>' +
        '</div></section><div id="cs-isi" class="flex flex-col gap-5"></div></div>';
    var g = function (id) { return document.getElementById(id); };
    g('cs-kelas').onchange = function () { _f.kelas = this.value; gambar(); };
    g('cs-jk').onchange = function () { _f.jk = this.value; gambar(); };
    g('cs-q').oninput = function () { _f.q = this.value; gambar(); };
    g('cs-ttd').onchange = function () { _f.ttd = this.value; };
    var ekspor = function (id, fn) { g(id).onclick = function () { var b = this; UI.withBusy(b, async function () { try { await fn(saring()); } catch (e) { UI.toast(e.message || 'Berkas gagal dibuat.', 'error'); } }); }; };
    ekspor('cs-pdf', pdf); ekspor('cs-xlsx', excel); gambar();
  }

  function donat(h) {
    var K = 2 * Math.PI * 40, mulai = 0, ada = ['L', 'P', ''].filter(function (k) { return h[k]; }), sela = ada.length > 1 ? 2.2 : 0;
    var busur = ada.map(function (k) { var p = h[k] / h.n * K, s = '<circle cx="50" cy="50" r="40" fill="none" stroke="' + WARNA[k] + '" stroke-width="13" stroke-dasharray="' + Math.max(0.6, p - sela).toFixed(2) + ' ' + K.toFixed(2) + '" stroke-dashoffset="' + (-mulai).toFixed(2) + '"><title>' + NAMA_JK[k] + ': ' + angka(h[k]) + ' siswa</title></circle>'; mulai += p; return s; }).join('');
    return '<div class="flex flex-col sm:flex-row xl:flex-col items-center gap-6"><div class="relative w-48 h-48 shrink-0"><svg viewBox="0 0 100 100" class="w-full h-full -rotate-90" role="img" aria-label="Laki-laki ' + h.L + ', perempuan ' + h.P + '">' + (h.n ? busur : '<circle cx="50" cy="50" r="40" fill="none" stroke="#CBD5E1" stroke-width="13"/>') + '</svg><div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"><b class="font-headline text-3xl text-slate-900 dark:text-white">' + angka(h.n) + '</b><span class="text-xs text-slate-500">siswa</span></div></div>' +
      '<ul class="w-full flex flex-col gap-3">' + ['L', 'P'].concat(h[''] ? [''] : []).map(function (k) { return '<li class="flex items-center gap-3"><span class="w-3 h-3 rounded-sm shrink-0" style="background:' + WARNA[k] + '"></span><span class="flex-1 text-sm">' + NAMA_JK[k] + '</span><b class="text-sm tabular-nums text-slate-900 dark:text-white">' + angka(h[k]) + '</b><span class="text-xs text-slate-500 tabular-nums w-12 text-right">' + (h.n ? (h[k] / h.n * 100).toFixed(1).replace('.', ',') : 0) + '%</span></li>'; }).join('') + '</ul></div>';
  }
  function grafikKelas(rk) {
    var maks = Math.max.apply(null, rk.map(function (x) { return x.n; }).concat([1])), adaKosong = rk.some(function (x) { return x['']; });
    return '<div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 px-2 pb-3">' + ['L', 'P'].concat(adaKosong ? [''] : []).map(function (k) { return '<span class="inline-flex items-center gap-1.5"><i class="w-2.5 h-2.5 rounded-sm" style="background:' + WARNA[k] + '"></i>' + NAMA_JK[k] + '</span>'; }).join('') + '</div><div class="flex items-center justify-between text-xs text-slate-500 pb-1 px-2"><span>Kelas</span><span class="grid grid-cols-3 gap-2 text-right w-24"><span>L</span><span>P</span><span>Total</span></span></div>' +
      rk.map(function (x) {
        var on = _f.kelas === x.kelas;
        return '<button type="button" data-k="' + esc(x.kelas) + '" aria-pressed="' + on + '" title="' + esc(namaKelas(x.kelas) + ': ' + x.L + ' laki-laki, ' + x.P + ' perempuan') + '" class="w-full grid grid-cols-[minmax(56px,auto)_1fr_auto] gap-x-3 items-center min-h-[40px] px-2 rounded-xl text-left hover:bg-light-surface-low dark:hover:bg-dark-surface-2 ' + (on ? 'bg-mint-surface dark:bg-dark-surface-3' : '') + (_f.kelas && !on ? ' opacity-50' : '') + '"><span class="text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap">' + esc(x.kelas) + '</span>' +
          '<span class="flex gap-[2px] h-4">' + ['L', 'P', ''].filter(function (k) { return x[k]; }).map(function (k, i, a) { return '<span style="width:' + (x[k] / maks * 100).toFixed(2) + '%;background:' + WARNA[k] + (i === a.length - 1 ? ';border-radius:0 4px 4px 0' : '') + '"></span>'; }).join('') + '</span>' +
          '<span class="grid grid-cols-3 gap-2 text-right w-24 text-xs tabular-nums text-slate-600 dark:text-slate-300"><span>' + x.L + '</span><span>' + x.P + '</span><b class="text-slate-900 dark:text-white">' + x.n + '</b></span></button>';
      }).join('');
  }
  function gambar() {
    var isi = document.getElementById('cs-isi'), rows = saring(), rkSemua = rekapKelas(saring(true)), h = hitung(rows), jmlKelas = daftarKelas(rows).length;
    var cakupan = _f.kelas ? _d.rows.filter(function (r) { return r.Kelas === _f.kelas; }) : _d.rows, belum = cakupan.filter(kurang);
    var kartu = function (l, n, ket, ikon, warna) { return '<div class="sirfal-card p-4 flex flex-col sm:flex-row sm:items-center gap-3 min-w-0"><span class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white" style="background:' + warna + '"><span class="material-symbols-outlined">' + ikon + '</span></span><div class="min-w-0"><p class="text-xs text-slate-500">' + l + '</p><p class="font-title font-bold text-2xl leading-tight text-slate-900 dark:text-white">' + angka(n) + '</p><p class="text-xs text-slate-500">' + ket + '</p></div></div>'; };
    var persen = function (n) { return h.n ? (n / h.n * 100).toFixed(1).replace('.', ',') + '% dari total' : '-'; };
    [['cs-pdf', 'picture_as_pdf', 'Unduh PDF'], ['cs-xlsx', 'table_view', 'Unduh Excel']].forEach(function (b) { var e = document.getElementById(b[0]); e.disabled = !rows.length; e.innerHTML = '<span class="material-symbols-outlined text-base">' + b[1] + '</span>' + b[2] + ' (' + angka(rows.length) + ')'; });
    isi.innerHTML =
      '<div class="grid grid-cols-2 xl:grid-cols-4 gap-3">' + kartu('Jumlah siswa', h.n, _f.kelas ? esc(namaKelas(_f.kelas)) : 'siswa aktif', 'groups', '#14532D') + kartu('Laki-laki', h.L, persen(h.L), 'male', WARNA.L) + kartu('Perempuan', h.P, persen(h.P), 'female', WARNA.P) + kartu('Kelas', jmlKelas, jmlKelas ? 'rata-rata ' + angka(Math.round(h.n / jmlKelas)) + ' siswa' : '-', 'meeting_room', '#475569') + '</div>' +
      '<div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start"><section class="xl:col-span-4 sirfal-card p-5 flex flex-col gap-4"><h3 class="font-title font-bold text-base">Jenis Kelamin' + (_f.kelas ? ' ' + esc(namaKelas(_f.kelas)) : '') + '</h3>' + donat(h) + '</section>' +
        '<section class="xl:col-span-8 sirfal-card p-5"><div class="flex flex-wrap items-baseline justify-between gap-2 mb-3"><h3 class="font-title font-bold text-base">Siswa per Kelas</h3><p class="text-xs text-slate-500">' + (_f.kelas ? '<button type="button" id="cs-semua" class="underline font-semibold text-light-primary dark:text-dark-primary min-h-[32px]">Tampilkan semua kelas</button>' : 'Klik kelas untuk menyaring') + '</p></div>' + (rkSemua.length ? grafikKelas(rkSemua) : '<p class="text-sm text-slate-500 py-6 text-center">Tidak ada data.</p>') + '</section></div>' +
      (belum.length || _f.kurang ? '<div class="rounded-2xl bg-warning-bg text-amber-900 p-4 flex flex-wrap items-center gap-3"><span class="material-symbols-outlined">info</span><p class="flex-1 min-w-[220px] text-sm"><b>' + angka(belum.length) + ' siswa datanya belum lengkap.</b> Kosong: ' + CEK.map(function (c) { var n = belum.filter(function (r) { return !r[c[0]]; }).length; return n ? c[1] + ' ' + n : ''; }).filter(Boolean).join(', ') + '. Lengkapi di <a href="#app/bukuinduk/daftar" class="underline font-semibold">Daftar &amp; Edit Siswa</a>; NIS, NISN, dan L/P di Data Siswa.</p><button type="button" id="cs-kurang" class="btn-pill text-xs bg-white text-amber-900">' + (_f.kurang ? 'Tampilkan semua' : 'Tampilkan yang belum lengkap') + '</button></div>' : '') +
      '<section class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-2">Daftar Siswa' + (_f.kurang ? ' (belum lengkap)' : '') + '</h3>' + tabel(rows) + '</section>';
    isi.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-k'); _f.kelas = _f.kelas === k ? '' : k; document.getElementById('cs-kelas').value = _f.kelas; gambar(); }; });
    var s = document.getElementById('cs-semua'); if (s) s.onclick = function () { _f.kelas = ''; document.getElementById('cs-kelas').value = ''; gambar(); };
    var k = document.getElementById('cs-kurang'); if (k) k.onclick = function () { _f.kurang = !_f.kurang; gambar(); };
  }
  function tabel(rows) {
    var kos = '<span class="text-slate-400">-</span>', sel = function (k) { return function (r) { return r[k] ? esc(r[k]) : kos; }; };
    var jk = function (r) { return r.JK ? '<span class="inline-flex items-center gap-1.5"><i class="w-2 h-2 rounded-full" style="background:' + WARNA[r.JK] + '"></i>' + r.JK + '</span>' : kos; };
    return UI.responsiveTable(rows.map(function (r, i) { return Object.assign({ no: i + 1 }, r); }), KOLOM.map(function (c) {
      return { key: c.key, label: c.label, bold: c.key === 'Nama', mono: /^(no|NISN|NIS|NIK)$/.test(c.key), render: c.key === 'JK' ? jk : c.key === 'Alamat' ? function (r) { return '<span class="block md:min-w-[220px]">' + (r.Alamat ? esc(r.Alamat) : kos) + '</span>'; } : c.key === 'no' ? undefined : sel(c.key) };
    }), { limit: 100 });
  }

  /* ---------- Ekspor ---------- */
  function keterangan() { return [_f.kelas ? namaKelas(_f.kelas) : 'Semua Kelas', _f.jk ? NAMA_JK[_f.jk] : '', _d.tahunPelajaran ? 'Tahun Pelajaran ' + _d.tahunPelajaran : ''].filter(Boolean).join(' • '); }
  function namaFile() { return ['data-siswa', _f.kelas || 'semua-kelas', _f.jk ? NAMA_JK[_f.jk] : ''].filter(Boolean).join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
  function ukuran(src) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok({ w: i.naturalWidth, h: i.naturalHeight }); }; i.onerror = function () { ok(null); }; i.src = src; }); }
  /** Gambar tanda tangan & stempel, ukuran mm mengikuti pengaturan di menu Administrasi */
  async function gambarTtd() {
    if (_f.ttd !== 'gambar') return [];
    var out = [], daftar = [['ttd_kepala', 22], ['stempel_madrasah', 1]];
    for (var i = 0; i < 2; i++) {
      var s = _d.slot[daftar[i][0]], src = _d.gambar[daftar[i][0]]; if (!s) continue; var u = src && await ukuran(src);
      if (!u) { UI.toast('Gambar tanda tangan/stempel gagal dimuat. Periksa hasilnya sebelum dipakai.', 'error'); continue; }
      var w = s.lebar, h = w * u.h / u.w; if (h > 45) { w *= 45 / h; h = 45; }
      out.push({ src: src, w: w, h: h, x: daftar[i][1] + s.dx - w / 2, y: s.dy - h / 2, nama: daftar[i][0] });   // x dari kiri nama, y dari 12,5 mm di atas nama
    }
    return out;
  }
  function tempatTanggal() { return (_d.kop.tempat ? _d.kop.tempat + ', ' : '') + Exporter.tglPanjangId(_d.hariIni); }

  async function pdf(rows) {
    var gbr = await gambarTtd(), K = _d.kop, rk = rekapKelas(rows), h = hitung(rows);
    await Exporter.pdfResmi({
      kop: K, landscape: true, judul: 'Data Siswa', sub: keterangan(), namaFile: namaFile(),
      kolom: KOLOM.map(function (c) { return { key: c.key, label: c.label, align: c.align, w: c.mm }; }), rows: rows.map(function (r, i) { return Object.assign({ no: i + 1 }, r); }),
      tabel: { theme: 'grid', styles: { fontSize: 7.2, cellPadding: 1, overflow: 'linebreak', lineColor: [148, 163, 184], lineWidth: 0.15, textColor: 20, valign: 'middle' }, rowPageBreak: 'avoid' },
      penutup: function (doc, y, W, H, M) {
        var tinggi = Math.max((rk.length + 2) * 5.6 + 8, 56); if (y + tinggi > H - 14 && y > 40) { doc.addPage(); y = 20; }
        var hal = doc.internal.getNumberOfPages();
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.text('Rekapitulasi per Kelas', M, y + 2);
        doc.autoTable({ startY: y + 4.5, head: [['Kelas', 'Laki-laki', 'Perempuan'].concat(h[''] ? ['Belum diisi'] : [], ['Jumlah'])], body: rk.map(function (x) { return [x.kelas, x.L, x.P].concat(h[''] ? [x['']] : [], [x.n]); }), foot: [['Jumlah', h.L, h.P].concat(h[''] ? [h['']] : [], [h.n])], theme: 'grid', tableWidth: 105, styles: { fontSize: 8, cellPadding: 1.1, halign: 'center', lineColor: [148, 163, 184], lineWidth: 0.15, textColor: 20 }, columnStyles: { 0: { halign: 'left' } }, headStyles: { fillColor: [20, 83, 45], textColor: 255 }, footStyles: { fillColor: [220, 252, 231], textColor: [20, 83, 45], fontStyle: 'bold' }, margin: { left: M, bottom: 18 } });
        doc.setPage(hal); var X = W - M - 72, yn = y + 39;
        doc.setTextColor(0); doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text(tempatTanggal(), X, y + 2); doc.text('Kepala Madrasah,', X, y + 7.5);
        gbr.forEach(function (g) { doc.addImage(g.src, 'PNG', X + g.x, yn - 12.5 + g.y, g.w, g.h, g.nama, 'FAST'); });
        doc.setFont('helvetica', 'bold'); var nm = K.kepala || '......................................'; doc.text(nm, X, yn); if (K.kepala) { doc.setLineWidth(0.3); doc.line(X, yn + 0.9, X + doc.getTextWidth(nm), yn + 0.9); }
        doc.setFont('helvetica', 'normal'); if (K.nipKepala) { doc.setFontSize(9); doc.text('NUPTK/NIP. ' + K.nipKepala, X, yn + 5.2); }
        doc.setPage(doc.internal.getNumberOfPages());
      }
    });
  }

  /** Excel dirakit langsung supaya kop, garis tabel, dan gambar tanda tangan ikut */
  async function excel(rows) {
    if (!(await Exporter.muatLib('zip'))) throw new Error('Pembuat Excel gagal dimuat. Periksa koneksi internet lalu coba lagi.');
    var gbr = await gambarTtd(), logo = await Exporter.logoDataUrl(), ul = logo && await ukuran(logo), K = _d.kop, z = new global.JSZip(), H = 'ABCDEFGHIJ', brs = [], gab = [], h = hitung(rows), rk = rekapKelas(rows);
    var x = function (s) { return String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    var XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', SS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', NSR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006/', DR = 'http://schemas.openxmlformats.org/drawingml/2006/';
    var t = function (r, v, s) { return '<c r="' + r + '" s="' + s + '"' + (v === '' || v === undefined ? '/>' : ' t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>'); }, n = function (r, v, s, f) { return '<c r="' + r + '" s="' + s + '">' + (f ? '<f>' + x(f) + '</f>' : '') + '<v>' + v + '</v></c>'; };
    var b = function (i, tg, isi) { brs.push('<row r="' + i + '"' + (tg ? ' ht="' + tg + '" customHeight="1"' : '') + '>' + isi + '</row>'); }, penuh = function (i, tg, v, s) { b(i, tg, H.split('').map(function (c, j) { return t(c + i, j ? '' : v, s); }).join('')); gab.push('A' + i + ':J' + i); };
    // gaya: 1 nama madrasah, 2 teks kop, 3 garis kop, 4 judul, 5 subjudul, 6 kepala tabel, 7 tengah, 8 kiri, 9 jumlah, 10 teks biasa, 11 nama kepala
    penuh(1, 24, String(K.nama || '').toUpperCase(), 1); penuh(2, 15, K.alamat, 2); penuh(3, 17, [K.telepon ? 'Telp. ' + K.telepon : '', K.email ? 'Email: ' + K.email : ''].filter(Boolean).join('   '), 3); b(4, 8, '');
    penuh(5, 20, 'DATA SISWA', 4); penuh(6, 16, keterangan(), 5); b(7, 6, ''); b(8, 22, KOLOM.map(function (c, j) { return t(H[j] + 8, c.label, 6); }).join(''));
    var r = 9; rows.forEach(function (o, i) {
      var brsMaks = Math.max.apply(null, ['Nama', 'Ayah', 'Ibu', 'Alamat'].map(function (k) { return Math.ceil(String(o[k] || '').length * 1.02 / KOLOM.filter(function (c) { return c.key === k; })[0].lebar); }).concat([1]));
      b(r, 4 + brsMaks * 14, KOLOM.map(function (c, j) { return j ? t(H[j] + r, o[c.key], c.align ? 7 : 8) : n('A' + r, i + 1, 7); }).join('')); r++;
    });
    var akhir = r - 1; penuh(r, 19, 'Jumlah: ' + h.n + ' siswa (laki-laki ' + h.L + ', perempuan ' + h.P + (h[''] ? ', L/P belum diisi ' + h[''] : '') + ')', 9);
    var T = 8, a = r + 2; b(a, 16, t('I' + a, tempatTanggal(), 10)); b(a + 1, 16, t('I' + (a + 1), 'Kepala Madrasah,', 10)); b(a + 2, 80, ''); b(a + 3, 16, t('I' + (a + 3), K.kepala || '......................................', 11)); b(a + 4, 15, K.nipKepala ? t('I' + (a + 4), 'NUPTK/NIP. ' + K.nipKepala, 10) : '');
    var mm = function (v) { return Math.round(v * 36000); }, lebarMm = KOLOM.map(function (c) { return (c.lebar * 7 + 5) * 0.26458; }), media = [], jangkar = '';
    var pasang = function (src, xmm, baris, ymm, w, tg, nama) {   // xmm dari tepi kiri lembar
      var c = 0; xmm = Math.max(0, xmm); while (c < 9 && xmm >= lebarMm[c]) { xmm -= lebarMm[c]; c++; }
      media.push(src.split(',')[1]); var id = media.length;
      jangkar += '<xdr:oneCellAnchor><xdr:from><xdr:col>' + c + '</xdr:col><xdr:colOff>' + mm(xmm) + '</xdr:colOff><xdr:row>' + baris + '</xdr:row><xdr:rowOff>' + mm(Math.max(0, ymm)) + '</xdr:rowOff></xdr:from><xdr:ext cx="' + mm(w) + '" cy="' + mm(tg) + '"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + (id + 1) + '" name="' + nama + '" descr="' + nama + '"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId' + id + '"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + mm(w) + '" cy="' + mm(tg) + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>';
    };
    var kiriT = lebarMm.slice(0, T).reduce(function (p, q) { return p + q; }, 0);
    if (ul) pasang(logo, 4, 0, 0.5, 18 * Math.min(1, ul.w / ul.h), 18 * Math.min(1, ul.h / ul.w), 'Logo madrasah');
    gbr.forEach(function (g) { pasang(g.src, kiriT + g.x, a + 1, 17.5 + g.y, g.w, g.h, g.nama === 'ttd_kepala' ? 'Tanda tangan Kepala Madrasah' : 'Stempel madrasah'); });
    // lembar rekap: rumus menghitung dari lembar data
    var S1 = "'Data Siswa'!", rg = function (c) { return S1 + '$' + c + '$9:$' + c + '$' + akhir; }, rr = 4, KR = [['Kelas', ''], ['Laki-laki', 'L'], ['Perempuan', 'P']].concat(h[''] ? [['Belum diisi', '']] : [], [['Jumlah', 'n']]), HR = 'ABCDE'.slice(0, KR.length), uj = HR[HR.length - 1], isiR = function (i, v, s) { return HR.split('').map(function (c, j) { return t(c + i, j ? '' : v, s); }).join(''); }, R = ['<row r="1" ht="20" customHeight="1">' + isiR(1, 'REKAPITULASI SISWA PER KELAS', 4) + '</row>', '<row r="2">' + isiR(2, keterangan(), 5) + '</row>', '<row r="3" ht="20" customHeight="1">' + KR.map(function (v, i) { return t(HR[i] + 3, v[0], 6); }).join('') + '</row>'];
    rk.forEach(function (k) { R.push('<row r="' + rr + '">' + t('A' + rr, k.kelas, 7) + n('B' + rr, k.L, 7, 'COUNTIFS(' + rg('G') + ',A' + rr + ',' + rg('F') + ',"L")') + n('C' + rr, k.P, 7, 'COUNTIFS(' + rg('G') + ',A' + rr + ',' + rg('F') + ',"P")') + (h[''] ? n('D' + rr, k[''], 7, 'E' + rr + '-B' + rr + '-C' + rr) : '') + n(uj + rr, k.n, 7, 'COUNTIFS(' + rg('G') + ',A' + rr + ')') + '</row>'); rr++; });
    R.push('<row r="' + rr + '">' + t('A' + rr, 'Jumlah', 6) + [['B', h.L], ['C', h.P]].concat(h[''] ? [['D', h['']]] : [], [[uj, h.n]]).map(function (q) { return n(q[0] + rr, q[1], 6, 'SUM(' + q[0] + '4:' + q[0] + (rr - 1) + ')'); }).join('') + '</row>');

    var F = function (uk, e, w) { return '<font>' + (e || '') + '<sz val="' + uk + '"/><color rgb="FF' + (w || '000000') + '"/><name val="Calibri"/><family val="2"/></font>'; }, gr = function (s, w) { return ['left', 'right', 'top', 'bottom'].map(function (q) { return '<' + q + ' style="' + s + '"><color rgb="FF' + w + '"/></' + q + '>'; }).join('') + '<diagonal/>'; };
    var xf = function (fo, fi, bo, hz, wr) { return '<xf numFmtId="0" fontId="' + fo + '" fillId="' + fi + '" borderId="' + bo + '" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="' + hz + '" vertical="center"' + (hz === 'left' && bo ? ' indent="1"' : '') + (wr ? ' wrapText="1"' : '') + '/></xf>'; };
    z.file('xl/styles.xml', XML + '<styleSheet xmlns="' + SS + '"><fonts count="7">' + F(11) + F(16, '<b/>', '0B5A2A') + F(10) + F(14, '<b/>') + F(11, '<b/>', 'FFFFFF') + F(11, '<b/>') + F(11, '<b/><u/>') + '</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF14532D"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill></fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + gr('thin', '94A3B8') + '</border><border><left/><right/><top/><bottom style="double"><color rgb="FF0B5A2A"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      xf(1, 0, 0, 'center') + xf(2, 0, 0, 'center') + xf(2, 0, 2, 'center') + xf(3, 0, 0, 'center') + xf(0, 0, 0, 'center') + xf(4, 2, 1, 'center', 1) + xf(0, 0, 1, 'center') + xf(0, 0, 1, 'left', 1) + xf(5, 3, 1, 'left') + xf(0, 0, 0, 'left') + xf(6, 0, 0, 'left') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    var lembar = function (lb, isi, gb, land, extra, atas) { return XML + '<worksheet xmlns="' + SS + '" xmlns:r="' + NSR + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"' + (atas ? ' tabSelected="1"' : '') + '><pane ySplit="' + (atas || 3) + '" topLeftCell="A' + ((atas || 3) + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + lb.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (w + 0.71) + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + isi.join('') + '</sheetData><mergeCells count="' + gb.length + '">' + gb.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="' + (land ? 'landscape' : 'portrait') + '" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;CHalaman &amp;P dari &amp;N</oddFooter></headerFooter>' + (extra || '') + '</worksheet>'; };
    z.file('xl/worksheets/sheet1.xml', lembar(KOLOM.map(function (c) { return c.lebar; }), brs, gab, true, media.length ? '<drawing r:id="rId1"/>' : '', 8));
    z.file('xl/worksheets/sheet2.xml', lembar([18, 14, 14, 14, 14].slice(0, HR.length), R, ['A1:' + uj + '1', 'A2:' + uj + '2'], false));
    var OV = function (p, c) { return '<Override PartName="' + p + '" ContentType="application/vnd.openxmlformats-officedocument.' + c + '+xml"/>'; }, rel = function (id, tp, tg) { return '<Relationship Id="' + id + '" Type="' + NSR + '/' + tp + '" Target="' + tg + '"/>'; }, RL = function (s) { return XML + '<Relationships xmlns="' + PKG + 'relationships">' + s + '</Relationships>'; };
    z.file('[Content_Types].xml', XML + '<Types xmlns="' + PKG + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' + OV('/xl/workbook.xml', 'spreadsheetml.sheet.main') + OV('/xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet') + OV('/xl/worksheets/sheet2.xml', 'spreadsheetml.worksheet') + OV('/xl/styles.xml', 'spreadsheetml.styles') + (media.length ? OV('/xl/drawings/drawing1.xml', 'drawing') : '') + '</Types>');
    z.file('_rels/.rels', RL(rel('rId1', 'officeDocument', 'xl/workbook.xml')));
    z.file('xl/_rels/workbook.xml.rels', RL(rel('rId1', 'worksheet', 'worksheets/sheet1.xml') + rel('rId2', 'worksheet', 'worksheets/sheet2.xml') + rel('rId3', 'styles', 'styles.xml')));
    z.file('xl/workbook.xml', XML + '<workbook xmlns="' + SS + '" xmlns:r="' + NSR + '"><sheets><sheet name="Data Siswa" sheetId="1" r:id="rId1"/><sheet name="Rekap Kelas" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">' + S1 + '$8:$8</definedName></definedNames><calcPr fullCalcOnLoad="1"/></workbook>');
    if (media.length) {
      z.file('xl/worksheets/_rels/sheet1.xml.rels', RL(rel('rId1', 'drawing', '../drawings/drawing1.xml')));
      z.file('xl/drawings/drawing1.xml', XML + '<xdr:wsDr xmlns:xdr="' + DR + 'spreadsheetDrawing" xmlns:a="' + DR + 'main" xmlns:r="' + NSR + '">' + jangkar + '</xdr:wsDr>');
      z.file('xl/drawings/_rels/drawing1.xml.rels', RL(media.map(function (m, i) { return rel('rId' + (i + 1), 'image', '../media/gambar' + (i + 1) + '.png'); }).join('')));
      media.forEach(function (m, i) { z.file('xl/media/gambar' + (i + 1) + '.png', m, { base64: true }); });
    }
    var url = URL.createObjectURL(await z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' })), el = document.createElement('a');
    el.href = url; el.download = namaFile() + '.xlsx'; document.body.appendChild(el); el.click(); el.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  global.CetakSiswaView = { render: render };
})(window);
