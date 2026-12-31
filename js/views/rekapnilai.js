/**
 * rekapnilai.js — v1.24.0 Rekapitulasi Nilai
 * Dasbor nilai dari Kuis, Tugas, CBT, dan Nilai Raport. Hanya menampilkan, tidak mengubah nilai.
 * Guru: kelas & mapel yang diajar. Pimpinan & Waka Kurikulum: semua. Siswa/Ortu: nilai sendiri.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var SUMBER = [['a', 'Nilai Akhir Raport'], ['h', 'Nilai Harian'], ['u', 'Nilai UTS'], ['s', 'Nilai UAS'], ['k', 'Kuis Soal'], ['t', 'Tugas Kelas'], ['c', 'Ujian CBT']];
  var PENDEK = { a: 'Akhir', h: 'Harian', u: 'UTS', s: 'UAS', k: 'Kuis', t: 'Tugas', c: 'CBT' }, NAMA = {}; SUMBER.forEach(function (x) { NAMA[x[0]] = x[1]; });
  var KOLOM = ['k', 't', 'c', 'h', 'u', 's', 'a'];
  var SELECT = 'rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm font-normal w-full';
  var _st = { ta: '', kelas: '', mapel: '', sumber: '', urut: 'nama', cari: '', batas: 50 };
  var ik = function (n, c) { return '<span class="material-symbols-outlined ' + (c || 'text-base') + '">' + n + '</span>'; };
  var fmt = function (n) { return n === null || n === undefined || n === '' ? '–' : String(Math.round(n * 10) / 10).replace('.', ','); };
  var rata = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
  var pred = function (n) { return n >= 90 ? 'A' : n >= 80 ? 'B' : n >= 70 ? 'C' : 'D'; };
  var sah = function (n) { return n !== null && n !== undefined; };
  var tgl = function (w) { return /^\d{4}-\d{2}-\d{2}/.test(w || '') ? Exporter.tglPanjangId(w.slice(0, 10)) : ''; };
  function cari(l, id) { return l.filter(function (x) { return x.id === id; })[0]; }
  function kartu(judul, ket, isi, kanan) { return '<section class="sirfal-card p-5 flex flex-col gap-4 min-w-0"><div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><h3 class="font-title font-bold text-base text-slate-900 dark:text-white">' + judul + '</h3>' + (ket ? '<p class="text-xs text-slate-500 dark:text-slate-400">' + ket + '</p>' : '') + '</div>' + (kanan || '') + '</div>' + isi + '</section>'; }
  function angka(judul, nilai, ket) { return '<div class="sirfal-card p-4 min-w-0"><p class="text-xs font-semibold text-slate-500 dark:text-slate-400">' + judul + '</p><p class="font-headline font-bold text-2xl tabular-nums text-slate-900 dark:text-white mt-1">' + nilai + '</p><p class="text-xs text-slate-500 dark:text-slate-400 break-words">' + (ket || '&nbsp;') + '</p></div>'; }
  var kosong = function (t) { return '<p class="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">' + t + '</p>'; };
  /** Batang 0–100 dengan garis KKM. Di bawah KKM: warna kuning tua + tulisan, tidak hanya warna */
  function batang(n, kkm, redup) {
    var kurang = kkm && sah(n) && n < kkm;
    return '<span class="relative block h-3 rounded-full bg-slate-100 dark:bg-white/10"><span class="block h-full rounded-full ' + (kurang ? 'bg-amber-500' : 'bg-light-primary dark:bg-emerald-accent') + (redup ? ' opacity-30' : '') + '" style="width:' + (n > 0 ? Math.max(1, Math.min(100, n)) : 0) + '%"></span>' + (kkm ? '<span class="absolute -top-0.5 -bottom-0.5 w-0.5 bg-slate-600 dark:bg-slate-100 ring-1 ring-white dark:ring-dark-surface" style="left:' + kkm + '%"></span>' : '') + '</span>';
  }
  function barisGrafik(o) {   // satu baris grafik: label, batang, angka
    var kurang = o.kkm && sah(o.n) && o.n < o.kkm;
    var isi = '<span class="flex items-baseline justify-between gap-3 text-sm"><span class="min-w-0 break-words ' + (o.pilih ? 'font-bold' : 'font-semibold') + ' text-slate-800 dark:text-slate-100">' + esc(o.label) + (o.sub ? ' <span class="font-normal text-xs text-slate-500 dark:text-slate-400">' + esc(o.sub) + '</span>' : '') + '</span><span class="shrink-0 tabular-nums font-bold text-slate-900 dark:text-white">' + (kurang ? '<span class="font-semibold text-xs text-amber-700 dark:text-amber-300 mr-1.5">di bawah KKM</span>' : '') + fmt(o.n) + '</span></span>' + batang(o.n, o.kkm, o.redup);
    var c = 'w-full text-left flex flex-col gap-1.5 py-2';
    return o.data ? '<button type="button" ' + o.data + ' aria-pressed="' + !!o.pilih + '" title="' + esc(o.label + ': ' + fmt(o.n) + (o.kkm ? ', KKM ' + fmt(o.kkm) : '')) + '" class="' + c + ' px-2 -mx-2 rounded-xl !w-[calc(100%+1rem)] hover:bg-light-surface-low dark:hover:bg-white/5">' + isi + '</button>' : '<div class="' + c + '">' + isi + '</div>';
  }
  var ketKkm = '<span class="inline-block align-middle w-0.5 h-3 bg-slate-600 dark:bg-slate-100 mx-1"></span>garis KKM';
  function gagal(body, r) {
    body.innerHTML = '<div class="sirfal-card p-6 flex flex-col gap-3 items-start"><p class="text-sm text-danger">' + esc(/tidak dikenal/i.test((r && r.message) || '') ? 'Rekapitulasi Nilai belum aktif di server. Pastikan Apps Script sudah versi 1.23.0.' : (r && r.message) || 'Data nilai gagal dimuat.') + '</p><button type="button" id="rk-ulang" class="btn-pill btn-outline text-xs">Coba Lagi</button></div>';
    document.getElementById('rk-ulang').onclick = function () { render(body); };
  }
  async function render(body) {
    var luar = Auth.hasRole(['SISWA', 'ORTU']) && !Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU']);
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat rekapitulasi nilai...</div>';
    var tanda = body.firstChild, r = await API.call(luar ? 'rekap.siswa' : 'rekap.nilai', { tahunAkademikId: _st.ta });
    if (!body.contains(tanda)) return;
    if (!r || !r.success) { gagal(body, r); return; }
    if (luar) dasborSiswa(body, r.data); else dasborGuru(body, r.data);
  }

  function pilihSemester(d) { return (d.semester || []).length > 1 ? '<label class="text-xs font-semibold flex flex-col gap-1 text-slate-600 dark:text-slate-300">Semester<select id="rk-sem" class="' + SELECT + '">' + d.semester.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === d.ta ? ' selected' : '') + '>' + esc(x.nama + (x.aktif ? ' (aktif)' : '')) + '</option>'; }).join('') + '</select></label>' : ''; }

  /* ==================== GURU & PIMPINAN ==================== */
  function dasborGuru(body, d) {
    var data = d.baris.map(function (b) { return { s: d.siswa[b[0]], m: d.mapel[b[1]], k: b[2], kn: b[3], t: b[4], tn: b[5], c: b[6], cn: b[7], h: b[8], u: b[9], n_uas: b[10], a: b[11] }; });
    var ambil = function (x, src) { return src === 's' ? x.n_uas : x[src]; };
    var boleh = function (k, m) { var a = d.akses; return !a || a[k] === true || !!(a[k] && a[k][m]); };
    if (!cari(d.kelas, _st.kelas)) _st.kelas = ''; if (!cari(d.mapel, _st.mapel)) _st.mapel = '';
    if (!_st.sumber) _st.sumber = (SUMBER.filter(function (x) { return data.some(function (y) { return sah(ambil(y, x[0])); }); })[0] || ['a'])[0];
    var opsi = function (l, v, semua) { return '<option value="">' + semua + '</option>' + l.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === v ? ' selected' : '') + '>' + esc(x.nama) + '</option>'; }).join(''); };
    var lbl = 'text-xs font-semibold flex flex-col gap-1 text-slate-600 dark:text-slate-300';
    body.innerHTML = '<div class="flex flex-col gap-5"><section class="sirfal-card p-5 flex flex-col gap-4"><div class="flex flex-wrap items-start justify-between gap-3"><div><h2 class="font-title font-bold text-lg">Rekapitulasi Nilai</h2><p class="text-xs text-slate-500 dark:text-slate-400">' + esc((d.semua ? 'Semua kelas dan mata pelajaran' : 'Kelas dan mata pelajaran yang Anda ajar, serta kelas perwalian') + (d.periode ? ' • ' + d.periode : '')) + '</p></div><div class="flex flex-wrap gap-2"><button type="button" id="rk-xlsx" class="btn-pill btn-mint text-xs">' + ik('table_view') + 'Excel</button><button type="button" id="rk-pdf" class="btn-pill btn-outline text-xs">' + ik('picture_as_pdf') + 'PDF</button></div></div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 ' + ((d.semester || []).length > 1 ? 'lg:grid-cols-4' : 'lg:grid-cols-3') + ' gap-3">' + pilihSemester(d) + '<label class="' + lbl + '">Mata Pelajaran<select id="rk-mapel" class="' + SELECT + '">' + opsi(d.mapel, _st.mapel, 'Semua mata pelajaran') + '</select></label><label class="' + lbl + '">Kelas<select id="rk-kelas" class="' + SELECT + '">' + opsi(d.kelas, _st.kelas, 'Semua kelas') + '</select></label><label class="' + lbl + '">Sumber Nilai<select id="rk-sumber" class="' + SELECT + '">' + SUMBER.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === _st.sumber ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label></div><p id="rk-ket" class="text-xs text-slate-500 dark:text-slate-400"></p></section><div id="rk-isi" class="flex flex-col gap-5"></div></div>';
    var isi = document.getElementById('rk-isi'), $ = function (i) { return document.getElementById(i); };
    if ($('rk-sem')) $('rk-sem').onchange = function () { _st.ta = this.value; _st.sumber = ''; render(body); };
    if (!d.kelas.length) { isi.innerHTML = '<section class="sirfal-card p-5">' + kosong('Belum ada kelas untuk akun ini. Kelas muncul dari Jadwal Pelajaran, wali kelas, atau nilai yang pernah Anda isi.') + '</section>'; }
    function hitung() {
      var S = _st.sumber, o = { S: S };
      var pas = function (x, abaiMapel, abaiKelas) { return sah(ambil(x, S)) && (abaiMapel || !_st.mapel || x.m.id === _st.mapel) && (abaiKelas || !_st.kelas || x.s.kelas === _st.kelas); };
      o.pilih = data.filter(function (x) { return pas(x); });
      o.siswa = d.siswa.filter(function (s) { return (!_st.kelas || s.kelas === _st.kelas) && (!_st.mapel || boleh(s.kelas, _st.mapel)); });
      var per = {}; data.forEach(function (x) { if ((!_st.mapel || x.m.id === _st.mapel) && (!_st.kelas || x.s.kelas === _st.kelas)) (per[x.s.id] = per[x.s.id] || []).push(x); });
      o.baris = o.siswa.map(function (s) {
        var l = per[s.id] || [], r = { s: s, kelas: (cari(d.kelas, s.kelas) || {}).nama || '', kurang: 0, jml: 0, komp: {} };
        KOLOM.forEach(function (k) { r.komp[k] = rata(l.map(function (x) { return ambil(x, k); }).filter(sah)); });
        l.forEach(function (x) { var n = ambil(x, S); if (sah(n)) { r.jml++; if (n < x.m.kkm) r.kurang++; } }); r.n = r.komp[S]; return r;
      });
      var kelompok = function (list, f) { return list.map(function (g) { var a = data.filter(function (x) { return f(x, g); }).map(function (x) { return ambil(x, S); }); return { g: g, n: rata(a), jml: a.length }; }).filter(function (x) { return x.jml; }); };
      o.mapel = kelompok(d.mapel, function (x, g) { return x.m.id === g.id && pas(x, true); }).sort(function (a, b) { return b.n - a.n; });
      o.kelas = kelompok(d.kelas, function (x, g) { return x.s.kelas === g.id && pas(x, false, true); });
      return o;
    }
    function gambar() {
      if (!d.kelas.length) return;
      var o = hitung(), mp = cari(d.mapel, _st.mapel), nl = o.pilih.map(function (x) { return ambil(x, o.S); }), capai = o.pilih.filter(function (x) { return ambil(x, o.S) >= x.m.kkm; }).length, isiN = o.baris.filter(function (b) { return sah(b.n); }), top = isiN.slice().sort(function (a, b) { return b.n - a.n; })[0];
      var kurangLengkap = o.S === 'a' ? o.pilih.filter(function (x) { return !sah(x.h) || !sah(x.u) || !sah(x.n_uas); }).length : 0;
      $('rk-ket').textContent = kurangLengkap ? kurangLengkap + ' dari ' + o.pilih.length + ' nilai akhir belum lengkap karena Harian, UTS, atau UAS masih kosong, jadi angkanya masih rendah sementara.' : 'Klik mata pelajaran atau kelas di grafik untuk menyaring. Klik nama siswa untuk melihat rinciannya.';
      var P = { A: 0, B: 0, C: 0, D: 0 }; nl.forEach(function (n) { P[pred(n)]++; });
      var ketP = { A: '90–100', B: '80–89', C: '70–79', D: 'di bawah 70' };
      isi.innerHTML = '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' + angka('Rata-rata ' + PENDEK[o.S], fmt(rata(nl)), mp ? 'KKM ' + fmt(mp.kkm) : nl.length + ' nilai dari ' + o.mapel.length + ' mapel') + angka('Siswa bernilai', isiN.length + '<span class="text-base font-semibold text-slate-500"> / ' + o.siswa.length + '</span>', o.siswa.length - isiN.length ? (o.siswa.length - isiN.length) + ' belum punya nilai' : 'semua sudah bernilai') + angka('Mencapai KKM', nl.length ? Math.round(capai / nl.length * 100) + '%' : '–', nl.length ? capai + ' dari ' + nl.length + ' nilai' : '') + angka('Nilai tertinggi', top ? fmt(top.n) : '–', top ? esc(top.s.nama + ' • ' + top.kelas) : '') + '</div>' +
        '<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">' +
        kartu('Rata-rata per mata pelajaran', esc(NAMA[o.S]) + ', skala 0–100 • ' + ketKkm, o.mapel.length ? '<div class="flex flex-col">' + o.mapel.map(function (x) { return barisGrafik({ label: x.g.nama, sub: x.jml + ' siswa', n: x.n, kkm: x.g.kkm, data: 'data-rm="' + esc(x.g.id) + '"', pilih: _st.mapel === x.g.id, redup: _st.mapel && _st.mapel !== x.g.id }); }).join('') + '</div>' : kosong('Belum ada ' + NAMA[o.S] + ' untuk pilihan ini.')) +
        '<div class="flex flex-col gap-5 min-w-0">' + kartu('Rata-rata per kelas', esc(mp ? mp.nama : 'Semua mata pelajaran') + ', skala 0–100', o.kelas.length ? '<div class="flex flex-col">' + o.kelas.map(function (x) { return barisGrafik({ label: x.g.nama, sub: x.jml + ' nilai', n: x.n, kkm: mp ? mp.kkm : 0, data: 'data-rk="' + esc(x.g.id) + '"', pilih: _st.kelas === x.g.id, redup: _st.kelas && _st.kelas !== x.g.id }); }).join('') + '</div>' : kosong('Belum ada nilai.')) +
        kartu('Sebaran predikat', 'Jumlah nilai per predikat', nl.length ? '<div class="flex flex-col gap-3">' + ['A', 'B', 'C', 'D'].map(function (p) { return '<div class="grid grid-cols-[7.5rem_1fr_5.5rem] items-center gap-3 text-sm"><span><b>' + p + '</b> <span class="text-xs text-slate-500 dark:text-slate-400">' + ketP[p] + '</span></span>' + batang(P[p] / nl.length * 100) + '<span class="text-right tabular-nums font-semibold">' + P[p] + ' <span class="text-xs font-normal text-slate-500 dark:text-slate-400">(' + Math.round(P[p] / nl.length * 100) + '%)</span></span></div>'; }).join('') + '</div>' : kosong('Belum ada nilai.')) + '</div></div>' +
        kartu('Nilai semua siswa', esc([mp ? mp.nama : 'Rata-rata semua mata pelajaran', _st.kelas ? 'Kelas ' + cari(d.kelas, _st.kelas).nama : 'Semua kelas'].join(' • ')), '<div id="rk-siswa"></div>', '<div class="flex flex-wrap gap-2"><input id="rk-cari" type="search" placeholder="Cari nama" aria-label="Cari nama siswa" value="' + esc(_st.cari) + '" class="rounded-full border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm w-40"><select id="rk-urut" aria-label="Urutkan" class="rounded-full border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm">' + [['nama', 'Urut nama'], ['tinggi', 'Nilai tertinggi'], ['rendah', 'Nilai terendah']].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === _st.urut ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>');
      isi.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { var v = b.getAttribute('data-rm'); _st.mapel = _st.mapel === v ? '' : v; $('rk-mapel').value = _st.mapel; gambar(); }; });
      isi.querySelectorAll('[data-rk]').forEach(function (b) { b.onclick = function () { var v = b.getAttribute('data-rk'); _st.kelas = _st.kelas === v ? '' : v; $('rk-kelas').value = _st.kelas; gambar(); }; });
      $('rk-cari').oninput = function () { _st.cari = this.value; _st.batas = 50; daftar(o, mp); }; $('rk-urut').onchange = function () { _st.urut = this.value; daftar(o, mp); };
      daftar(o, mp);
    }
    function urutkan(l) { return l.slice().sort(function (a, b) { var t = String(a.s.nama).localeCompare(String(b.s.nama), 'id'); if (_st.urut === 'nama') return UI.bandingKelas(a.kelas, b.kelas) || t; if (sah(a.n) !== sah(b.n)) return sah(a.n) ? -1 : 1; return (_st.urut === 'tinggi' ? b.n - a.n : a.n - b.n) || t; }); }
    function daftar(o, mp) {
      var q = _st.cari.trim().toLowerCase(), l = urutkan(o.baris).filter(function (b) { return !q || (b.s.nama + ' ' + b.s.nis).toLowerCase().indexOf(q) > -1; }), el = $('rk-siswa');
      el.innerHTML = l.length ? l.slice(0, _st.batas).map(function (b, i) {
        var komp = KOLOM.filter(function (k) { return sah(b.komp[k]); }).map(function (k) { return PENDEK[k] + ' ' + fmt(b.komp[k]); }).join(' • ');
        return '<button type="button" data-rs="' + esc(b.s.id) + '" class="w-full text-left grid grid-cols-[1.75rem_1fr_3.25rem] sm:grid-cols-[2rem_minmax(0,1.1fr)_minmax(0,1fr)_3.5rem] items-center gap-x-3 gap-y-1.5 py-3 border-t border-slate-200 dark:border-white/10 hover:bg-light-surface-low dark:hover:bg-white/5"><span class="text-xs text-slate-500 tabular-nums text-right">' + (i + 1) + '</span><span class="min-w-0"><b class="block text-sm text-slate-900 dark:text-white break-words">' + esc(b.s.nama) + '</b><span class="block text-xs text-slate-500 dark:text-slate-400">' + esc(b.kelas + (komp ? ' • ' + komp : ' • belum ada nilai')) + '</span>' + (b.kurang ? '<span class="block text-xs font-semibold text-amber-700 dark:text-amber-300">' + (mp ? 'di bawah KKM' : b.kurang + ' mapel di bawah KKM') + '</span>' : '') + '</span><span class="col-start-2 col-span-2 row-start-2 sm:col-start-auto sm:col-span-1 sm:row-start-auto">' + batang(b.n, mp ? mp.kkm : 0) + '</span><b class="row-start-1 col-start-3 sm:col-start-4 text-right tabular-nums text-base text-slate-900 dark:text-white">' + fmt(b.n) + '</b></button>';
      }).join('') + (l.length > _st.batas ? '<div class="pt-3 text-center"><button type="button" id="rk-lagi" class="btn-pill btn-outline text-xs">Tampilkan semua (' + l.length + ' siswa)</button></div>' : '') : kosong('Tidak ada siswa yang cocok.');
      el.querySelectorAll('[data-rs]').forEach(function (b) { b.onclick = function () { UI.withBusy(b, async function () { var r = await API.call('rekap.siswa', { SiswaID: b.getAttribute('data-rs'), tahunAkademikId: d.ta }); if (!r || !r.success) { UI.toast((r && r.message) || 'Rincian gagal dimuat.', 'error'); return; } UI.openModal(r.data.siswa.nama, '<div id="rk-rinci"></div>'); rincian(document.getElementById('rk-rinci'), r.data, _st.mapel); }); }; });
      var lagi = $('rk-lagi'); if (lagi) lagi.onclick = function () { _st.batas = 9999; daftar(o, mp); };
    }
    [['rk-mapel', 'mapel'], ['rk-kelas', 'kelas'], ['rk-sumber', 'sumber']].forEach(function (x) { $(x[0]).onchange = function () { _st[x[1]] = this.value; _st.batas = 50; gambar(); }; });
    function ekspor() {
      var o = hitung(), mp = cari(d.mapel, _st.mapel), kl = cari(d.kelas, _st.kelas), ket = [mp ? mp.nama : 'semua mata pelajaran', kl ? 'Kelas ' + kl.nama : 'semua kelas'];
      return { rows: urutkan(o.baris).map(function (b, i) { var r = { no: i + 1, nis: b.s.nis, nama: b.s.nama, kelas: b.kelas, pred: sah(b.komp.a) ? pred(b.komp.a) : '' }; KOLOM.forEach(function (k) { r[k] = sah(b.komp[k]) ? Math.round(b.komp[k] * 10) / 10 : ''; }); return r; }), ket: ket, file: 'rekapitulasi-nilai-' + ket.concat(d.periode || []).join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-') };
    }
    var KOL = [{ key: 'no', label: 'No', w: 10, align: 'center' }, { key: 'nis', label: 'NIS', w: 26 }, { key: 'nama', label: 'Nama Siswa' }, { key: 'kelas', label: 'Kelas', w: 20 }].concat(KOLOM.map(function (k) { return { key: k, label: PENDEK[k], w: 18, align: 'center' }; }), [{ key: 'pred', label: 'Predikat', w: 18, align: 'center' }]);
    $('rk-xlsx').onclick = function () { UI.withBusy(this, async function () { var e = ekspor(); await Exporter.exportExcel(e.file, 'Rekap Nilai', e.rows, KOL); }); };
    $('rk-pdf').onclick = function () { UI.withBusy(this, async function () {
      var e = ekspor(), u = API.getStoredUser() || {}, koma = e.rows.map(function (r) { var x = Object.assign({}, r); KOLOM.forEach(function (k) { x[k] = r[k] === '' ? '' : fmt(r[k]); }); return x; });
      await Exporter.pdfResmi({ judul: 'Rekapitulasi Nilai Siswa', sub: e.ket.join(' • ').replace(/^s/, 'S') + (d.periode ? ' • ' + d.periode : ''), landscape: true, kolom: KOL, rows: koma, ttd: { kanan: { jabatan: { GURU: 'Guru Mata Pelajaran', WALI_KELAS: 'Wali Kelas', WAKA_KURIKULUM: 'Waka Kurikulum' }[u.role] || 'Petugas', nama: { GURU: 1, WALI_KELAS: 1, WAKA_KURIKULUM: 1 }[u.role] ? u.nama : '' } }, namaFile: e.file });
    }); };
    gambar();
  }

  /* ==================== SISWA & ORTU ==================== */
  function dasborSiswa(body, d) {
    if (!d.terhubung) { body.innerHTML = '<div class="sirfal-card p-6">' + kosong('Akun ini belum terhubung ke data siswa. Hubungi operator madrasah.') + '</div>'; return; }
    body.innerHTML = '<div class="flex flex-col gap-5"><section class="sirfal-card p-5 flex flex-wrap items-end justify-between gap-3"><div class="min-w-0"><h2 class="font-title font-bold text-lg">Rekapitulasi Nilai</h2><p class="text-sm font-semibold break-words">' + esc(d.siswa.nama) + '</p><p class="text-xs text-slate-500 dark:text-slate-400">' + esc([d.siswa.kelas ? 'Kelas ' + d.siswa.kelas : '', d.periode].filter(Boolean).join(' • ')) + '</p></div>' + '<div class="flex flex-wrap gap-3">' + pilihSemester(d) + (d.anak.length > 1 ? '<label class="text-xs font-semibold flex flex-col gap-1">Pilih anak<select id="rk-anak" class="' + SELECT + '">' + d.anak.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === d.siswa.id ? ' selected' : '') + '>' + esc(a.nama) + '</option>'; }).join('') + '</select></label>' : '') + '</div></section><div id="rk-rinci"></div></div>';
    var sm = document.getElementById('rk-sem'); if (sm) sm.onchange = async function () { var r = await API.call('rekap.siswa', { SiswaID: d.siswa.id, tahunAkademikId: sm.value }); if (r && r.success && body.contains(sm)) { _st.ta = sm.value; dasborSiswa(body, r.data); } else UI.toast((r && r.message) || 'Gagal memuat.', 'error'); };
    var a = document.getElementById('rk-anak'); if (a) a.onchange = async function () { var r = await API.call('rekap.siswa', { SiswaID: a.value, tahunAkademikId: d.ta }); if (r && r.success && body.contains(a)) dasborSiswa(body, r.data); else UI.toast((r && r.message) || 'Gagal memuat.', 'error'); };
    rincian(document.getElementById('rk-rinci'), d, '', true);
  }
  /** Rincian satu siswa (dasbor siswa/ortu, dan jendela rincian di dasbor guru) */
  function rincian(el, d, mapelAwal, besar) {
    var pilih = d.mapel.some(function (m) { return m.id === mapelAwal; }) ? mapelAwal : '', S = (SUMBER.filter(function (x) { return d.mapel.some(function (m) { return sah(m[x[0]]); }); })[0] || ['a'])[0];
    function gambar() {
      if (!d.mapel.length) { el.innerHTML = '<div class="' + (besar ? 'sirfal-card p-5' : '') + '">' + kosong('Belum ada nilai pada semester ini.') + '</div>'; return; }
      var ada = d.mapel.filter(function (m) { return sah(m[S]); }), rt = function (k) { return rata(d.mapel.map(function (m) { return m[k]; }).filter(sah)); }, kurang = ada.filter(function (m) { return m[S] < m.kkm; }).length, rw = d.riwayat.filter(function (r) { return !pilih || r.m === pilih; }), nm = {}; d.mapel.forEach(function (m) { nm[m.id] = m; });
      var kotak = besar ? kartu : function (j, k, i, r) { return '<section class="flex flex-col gap-2 min-w-0"><div class="flex flex-wrap items-start justify-between gap-2"><div><h3 class="font-title font-bold text-sm">' + j + '</h3><p class="text-xs text-slate-500 dark:text-slate-400">' + k + '</p></div>' + (r || '') + '</div>' + i + '</section>'; };
      var belum = S === 'a' ? ada.filter(function (m) { return !sah(m.h) || !sah(m.u) || !sah(m.s); }).length : 0;
      el.innerHTML = '<div class="flex flex-col gap-5">' + (besar ? '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' + angka('Rata-rata ' + PENDEK[S], fmt(rt(S)), ada.length + ' mata pelajaran') + angka('Rata-rata Kuis', fmt(rt('k')), d.riwayat.filter(function (r) { return r.j === 'k'; }).length + ' kuis') + angka('Rata-rata Tugas', fmt(rt('t')), d.riwayat.filter(function (r) { return r.j === 't'; }).length + ' tugas dinilai') + angka('Perlu ditingkatkan', String(kurang), kurang ? 'mapel di bawah KKM' : 'semua mencapai KKM') + '</div>' : '') +
        kotak('Nilai per mata pelajaran', 'Skala 0–100 • ' + ketKkm + (belum ? '<br>' + belum + ' nilai akhir belum lengkap karena Harian, UTS, atau UAS masih kosong.' : ''), ada.length ? '<div class="flex flex-col">' + ada.slice().sort(function (a, b) { return b[S] - a[S]; }).map(function (m) { return barisGrafik({ label: m.nama, sub: 'KKM ' + fmt(m.kkm), n: m[S], kkm: m.kkm, data: 'data-dm="' + esc(m.id) + '"', pilih: pilih === m.id, redup: pilih && pilih !== m.id }); }).join('') + '</div>' : kosong('Belum ada ' + NAMA[S] + '.'), '<select id="rk-ds" aria-label="Sumber nilai" class="rounded-full border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm">' + SUMBER.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === S ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>') +
        kotak('Rincian semua sumber nilai', 'Kuis, Tugas, dan CBT adalah rata-rata. Harian, UTS, UAS, dan Akhir dari Nilai & Raport.', '<div class="overflow-x-auto"><table class="w-full text-sm min-w-[430px]"><thead><tr class="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/10"><th class="text-left py-2 pr-2 font-semibold">Mata Pelajaran</th>' + ['a', 'h', 'u', 's', 'k', 't', 'c'].map(function (k) { return '<th class="text-right py-2 px-1.5 font-semibold">' + PENDEK[k] + '</th>'; }).join('') + '</tr></thead><tbody>' + d.mapel.map(function (m) { return '<tr class="border-b border-slate-100 dark:border-white/5' + (pilih === m.id ? ' bg-mint-surface/50 dark:bg-white/5' : '') + '"><td class="py-2 pr-2 font-semibold">' + esc(m.nama) + '</td>' + ['a', 'h', 'u', 's', 'k', 't', 'c'].map(function (k) { return '<td class="py-2 px-1.5 text-right tabular-nums ' + (k === 'a' ? 'font-bold' : '') + '">' + fmt(m[k]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>') +
        kotak('Riwayat kuis, tugas, dan ujian', esc(pilih ? nm[pilih].nama : 'Semua mata pelajaran') + ', terbaru di atas', rw.length ? '<div class="flex flex-col">' + rw.slice(0, 60).map(function (r) { var m = nm[r.m] || {}; return barisGrafik({ label: r.judul, sub: [PENDEK[r.j], pilih ? '' : m.nama, tgl(r.w)].filter(Boolean).join(' • '), n: r.n, kkm: m.kkm }); }).join('') + '</div>' : kosong('Belum ada kuis, tugas, atau ujian yang dinilai.'), pilih ? '<button type="button" id="rk-semua" class="btn-pill btn-outline text-xs">Semua mapel</button>' : '') + '</div>';
      var q = function (s) { return el.querySelector(s); };
      q('#rk-ds').onchange = function () { S = this.value; gambar(); };
      el.querySelectorAll('[data-dm]').forEach(function (b) { b.onclick = function () { var v = b.getAttribute('data-dm'); pilih = pilih === v ? '' : v; gambar(); }; });
      if (q('#rk-semua')) q('#rk-semua').onclick = function () { pilih = ''; gambar(); };
    }
    gambar();
  }
  global.RekapNilaiView = { render: render };
})(window);
