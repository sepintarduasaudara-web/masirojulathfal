/**
 * lms.js — v1.22.0 Sumber Materi Pembelajaran
 * Mata Pelajaran > Bab > Sub Bab > Bahan Ajar (YouTube/PDF/PPT), Kuis (Bank Soal), Tugas Kelas.
 * Guru mengelola bab buatannya; siswa belajar, mengerjakan kuis, dan mengumpulkan tugas.
 * Materi lama (tanpa bab) tetap dibuka lewat MateriView.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm font-normal';
  var LABEL = 'text-xs font-semibold text-slate-600 dark:text-slate-300';
  var JENIS = {
    KUIS: { nama: 'Kuis Soal', ikon: 'help', chip: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-200 dark:border-indigo-400/30' },
    TUGAS: { nama: 'Tugas Kelas', ikon: 'assignment', chip: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-200 dark:border-emerald-400/30' },
    BAHAN: { nama: 'Bahan Ajar', ikon: 'file_download', chip: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-200 dark:border-purple-400/30' }
  };
  var IKON = { YouTube: 'smart_display', PDF: 'picture_as_pdf', PowerPoint: 'slideshow', Word: 'description', Excel: 'table_view', 'Google Drive': 'add_to_drive', Tautan: 'link' };
  var _d = null, _m = null, _n = { mapel: '', bab: '', jenis: '', semua: false }, _akar = null, _jam = null;
  var ik = function (n, c) { return '<span class="material-symbols-outlined ' + (c || 'text-base') + '">' + n + '</span>'; };
  function tgl(v) { var m = /^(\d{4}-\d{2}-\d{2})T?(\d{2}:\d{2})?/.exec(String(v || '')); return m ? Exporter.tglPanjangId(m[1]) + (m[2] ? ' ' + m[2] : '') : ''; }
  function lewat(t) { return !!t && Date.now() > new Date(t + ':59+07:00').getTime(); }
  function cari(list, k, v) { return list.filter(function (x) { return x[k] === v; })[0]; }
  function hidup() { return !!_akar && document.body.contains(_akar); }
  function hentikanJam() { if (_jam) { clearInterval(_jam); _jam = null; } }

  function render(body) {
    _akar = body; hentikanJam();
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat materi pembelajaran...</div>';
    muat();
  }
  async function muat() {
    var ini = _akar, r = await Promise.all([API.call('lms.data', {}), API.call('materi.list', {})]);
    if (_akar !== ini || !hidup()) return;
    if (!r[1] || !r[1].success || !r[0] || !r[0].success) {
      var p = (r[0] && !r[0].success && r[0].message) || (r[1] && r[1].message) || 'Gagal memuat.';
      _akar.innerHTML = '<div class="sirfal-card p-6 flex flex-col gap-3 items-start"><p class="text-sm text-danger">' + esc(/tidak dikenal/i.test(p) ? 'Bab Pembelajaran belum aktif di server. Pastikan Apps Script sudah versi 1.21.0.' : p) + '</p><div class="flex gap-2"><button type="button" id="lm-ulang" class="btn-pill btn-outline text-xs">Coba Lagi</button>' + (r[1] && r[1].success ? '<button type="button" id="lm-lama" class="btn-pill btn-outline text-xs">Buka materi umum</button>' : '') + '</div></div>';
      document.getElementById('lm-ulang').onclick = function () { render(_akar); };
      var l = document.getElementById('lm-lama'); if (l) l.onclick = function () { MateriView.render(_akar); }; return;
    }
    _d = r[0].data; _m = r[1].data; gambar();
  }
  function gambar() {
    hentikanJam();
    if (_n.bab && !cari(_d.bab, 'BabID', _n.bab)) _n.bab = '';
    if (_n.bab) halamanBab(); else if (_n.mapel) halamanMapel(); else beranda();
  }
  function ke(o) { _n = Object.assign({ mapel: '', bab: '', jenis: '', semua: _n.semua }, o); gambar(); global.scrollTo(0, 0); }
  async function simpan(aksi, data, form, sesudah) {
    var r = await API.call(aksi, data); UI.toast((r && r.message) || 'Gagal menyimpan.', r && r.success ? 'success' : 'error');
    if (r && r.success) { if (form) UI.closeModal(); if (sesudah) sesudah(r.data || {}); await muat(); } return r;
  }
  function jumlah(isi) { var o = { KUIS: 0, TUGAS: 0, BAHAN: 0 }; isi.forEach(function (x) { o[x.Jenis]++; }); return o; }
  function chips(isi, pilih) {
    var n = jumlah(isi);
    return '<div class="flex flex-wrap gap-2">' + ['KUIS', 'TUGAS', 'BAHAN'].map(function (j) {
      var isiChip = ik(JENIS[j].ikon) + JENIS[j].nama + ' (' + n[j] + ')', c = 'inline-flex items-center gap-1.5 rounded-full border text-xs font-semibold ' + JENIS[j].chip;
      return pilih ? '<button type="button" data-chip="' + j + '" aria-pressed="' + (_n.jenis === j) + '" class="' + c + ' px-4 min-h-[40px] ' + (_n.jenis === j ? 'ring-2 ring-offset-1 ring-current' : _n.jenis ? 'opacity-60' : '') + '">' + isiChip + '</button>' : '<span class="' + c + ' px-3 py-1.5">' + isiChip + '</span>';
    }).join('') + '</div>';
  }
  function kembali(teks) { return '<button type="button" id="lm-kembali" class="inline-flex items-center gap-1 text-sm font-semibold text-light-primary dark:text-dark-primary min-h-[40px]">' + ik('arrow_back') + esc(teks) + '</button>'; }
  function kosong(ikon, teks) { return '<div class="sirfal-card p-10 text-center text-sm text-slate-500">' + ik(ikon, 'text-4xl text-slate-300 block mb-2') + '<p>' + teks + '</p></div>'; }

  /* ---------- 1. Mata pelajaran ---------- */
  function beranda() {
    var lama = {}; (_m.rows || []).forEach(function (r) { if (!_d.luar || !r.KelasID || r.KelasID === _m.kelasSaya) lama[r.MapelID] = (lama[r.MapelID] || 0) + 1; });
    var ada = {}; _d.bab.forEach(function (b) { ada[b.MapelID] = (ada[b.MapelID] || 0) + 1; });
    var list = _m.mapel.filter(function (m) { return ada[m.MapelID] || (_d.luar ? lama[m.MapelID] : _n.semua || _d.mapelSaya.indexOf(m.MapelID) > -1 || (!_d.mapelSaya.length)); });
    list.sort(function (a, b) { return (ada[b.MapelID] ? 1 : 0) - (ada[a.MapelID] ? 1 : 0); });
    var perlu = !_d.luar ? [] : _d.isi.filter(function (x) { var j = _d.jawaban[x.IsiID]; return x.Jenis === 'TUGAS' ? !j : x.Jenis === 'KUIS' && x.soal && (!j || !j.coba) && !lewat(x.tenggat); }).sort(function (a, b) { return String(a.tenggat || '9').localeCompare(String(b.tenggat || '9')); });
    _akar.innerHTML = '<div class="flex flex-col gap-5"><section class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-title font-bold text-lg">Sumber Materi Pembelajaran</h2><p class="text-xs text-slate-500">' + (_d.luar ? 'Pilih mata pelajaran untuk membuka bab, kuis, dan tugas' + (_d.siswa ? '.' : ' ' + esc(_d.nama) + '.') : 'Susun Bab dan Sub Bab berisi bahan ajar, kuis dari Bank Soal, dan tugas kelas.') + '</p></div>' +
        (_d.tambah ? '<div class="flex flex-wrap gap-2">' + (_d.mapelSaya.length ? '<button type="button" id="lm-semua" class="btn-pill btn-outline text-xs">' + (_n.semua ? 'Mapel saya saja' : 'Semua mapel') + '</button>' : '') + '<button type="button" id="lm-bab" class="btn-pill btn-primary text-xs">' + ik('add') + 'Tambah Bab</button></div>' : '') + '</section>' +
      (perlu.length ? '<section class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-2">Belum dikerjakan (' + perlu.length + ')</h3>' + perlu.slice(0, 5).map(function (x) { var b = cari(_d.bab, 'BabID', x.BabID); return '<button type="button" data-buka="' + esc(x.BabID) + '" class="w-full text-left flex items-center gap-3 py-3 border-t border-slate-200 dark:border-white/10"><span class="w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center ' + JENIS[x.Jenis].chip + '">' + ik(JENIS[x.Jenis].ikon) + '</span><span class="flex-1 min-w-0"><b class="block text-sm text-slate-900 dark:text-white break-words">' + esc(x.Judul) + '</b><span class="text-xs text-slate-500">' + esc(b.NamaMapel + (x.tenggat ? ' • sampai ' + tgl(x.tenggat) : '')) + '</span></span>' + (lewat(x.tenggat) ? '<span class="text-xs font-semibold text-danger">Terlambat</span>' : '') + ik('chevron_right', 'text-slate-400') + '</button>'; }).join('') + '</section>' : '') +
      (list.length ? '<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">' + list.map(function (m) {
        var babs = _d.bab.filter(function (b) { return b.MapelID === m.MapelID; }), id = {}; babs.forEach(function (b) { id[b.BabID] = 1; });
        return '<button type="button" data-mapel="' + esc(m.MapelID) + '" class="sirfal-card p-5 text-left flex flex-col gap-3 hover:shadow-lg transition-shadow"><span class="flex items-center gap-3"><span class="w-11 h-11 shrink-0 rounded-2xl bg-mint-surface text-on-mint-surface flex items-center justify-center">' + ik('menu_book') + '</span><span class="min-w-0"><b class="block font-title text-base text-slate-900 dark:text-white break-words">' + esc(m.NamaMapel) + '</b><span class="text-xs text-slate-500">' + babs.length + ' bab' + (lama[m.MapelID] ? ' • ' + lama[m.MapelID] + ' materi umum' : '') + '</span></span></span>' + chips(_d.isi.filter(function (x) { return id[x.BabID]; })) + '</button>';
      }).join('') + '</div>' : kosong('menu_book', _d.luar ? (_d.terhubung ? 'Belum ada materi untuk kelas Anda.' : 'Akun ini belum terhubung ke data siswa.') : 'Belum ada mata pelajaran.')) + '</div>';
    _akar.querySelectorAll('[data-mapel]').forEach(function (b) { b.onclick = function () { ke({ mapel: b.getAttribute('data-mapel') }); }; });
    _akar.querySelectorAll('[data-buka]').forEach(function (b) { b.onclick = function () { var x = cari(_d.bab, 'BabID', b.getAttribute('data-buka')); ke({ mapel: x.MapelID, bab: x.BabID }); }; });
    var s = document.getElementById('lm-semua'); if (s) s.onclick = function () { _n.semua = !_n.semua; beranda(); };
    var t = document.getElementById('lm-bab'); if (t) t.onclick = function () { formBab(null); };
  }

  /* ---------- 2. Bab dalam satu mata pelajaran ---------- */
  function halamanMapel() {
    var m = cari(_m.mapel, 'MapelID', _n.mapel) || { NamaMapel: 'Mata Pelajaran' }, babs = _d.bab.filter(function (b) { return b.MapelID === _n.mapel; });
    var lama = (_m.rows || []).filter(function (r) { return r.MapelID === _n.mapel && (!_d.luar || !r.KelasID || r.KelasID === _m.kelasSaya); });
    _akar.innerHTML = '<div class="flex flex-col gap-5"><div>' + kembali('Semua mata pelajaran') + '<div class="flex flex-wrap items-center justify-between gap-3 mt-1"><h2 class="font-headline font-bold text-xl text-slate-900 dark:text-white">' + esc(m.NamaMapel) + '</h2><div class="flex flex-wrap gap-2">' + (lama.length ? '<button type="button" id="lm-lama" class="btn-pill btn-outline text-xs">' + ik('folder_open') + 'Materi umum (' + lama.length + ')</button>' : '') + (_d.tambah ? '<button type="button" id="lm-bab" class="btn-pill btn-primary text-xs">' + ik('add') + 'Tambah Bab</button>' : '') + '</div></div></div>' +
      (babs.length ? '<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">' + babs.map(function (b) {
        return '<article class="sirfal-card overflow-hidden flex flex-col"><button type="button" data-bab="' + esc(b.BabID) + '" class="text-left flex flex-col flex-1"><span class="block w-full aspect-[16/7] bg-light-primary flex items-center justify-center text-white/80">' + (b.sampul ? '<img src="' + esc(b.sampul) + '" alt="" loading="lazy" onerror="this.remove()" class="w-full h-full object-cover">' : ik('auto_stories', 'text-5xl')) + '</span><span class="p-4 flex flex-col gap-2 flex-1"><b class="font-title text-base text-slate-900 dark:text-white break-words">' + esc(b.Judul) + '</b>' + (b.Deskripsi ? '<span class="text-xs text-slate-500 line-clamp-3">' + esc(b.Deskripsi) + '</span>' : '') + '<span class="text-xs text-slate-500">' + esc(b.NamaKelas === 'Semua Kelas' ? b.NamaKelas : 'Kelas ' + b.NamaKelas) + ' • ' + esc(b.NamaPembuat) + '</span><span class="mt-auto pt-1">' + chips(_d.isi.filter(function (x) { return x.BabID === b.BabID; })) + '</span></span></button>' +
          (_d.tambah ? '<div class="flex justify-end gap-1 px-3 pb-3">' + aksi('bab', b.BabID, b.Judul) + '</div>' : '') + '</article>';
      }).join('') + '</div>' : kosong('auto_stories', _d.tambah ? 'Belum ada bab. Klik "Tambah Bab" untuk mulai menyusun materi.' : 'Belum ada bab untuk mata pelajaran ini.' + (lama.length ? ' Buka "Materi umum" untuk materi yang sudah ada.' : ''))) + '</div>';
    document.getElementById('lm-kembali').onclick = function () { ke({}); };
    var l = document.getElementById('lm-lama'); if (l) l.onclick = function () { MateriView.render(_akar, { mapel: _n.mapel, nama: m.NamaMapel, kembali: function () { render(_akar); } }); };
    var t = document.getElementById('lm-bab'); if (t) t.onclick = function () { formBab(null); };
    _akar.querySelectorAll('[data-bab]').forEach(function (b) { b.onclick = function () { ke({ mapel: _n.mapel, bab: b.getAttribute('data-bab') }); }; });
    pasangAksi();
  }
  function aksi(j, id, nama) { var b = function (a, i, c, t) { return '<button type="button" data-' + a + '="' + j + '" data-id="' + esc(id) + '" title="' + t + '" aria-label="' + t + ' ' + esc(nama) + '" class="w-10 h-10 rounded-full flex items-center justify-center hover:bg-light-surface-low dark:hover:bg-dark-surface-2 ' + c + '">' + ik(i) + '</button>'; }; return b('ubah', 'edit', 'text-slate-600 dark:text-slate-300', 'Ubah') + b('hapus', 'delete', 'text-danger', 'Hapus'); }
  function pasangAksi() {
    _akar.querySelectorAll('[data-ubah]').forEach(function (b) { b.onclick = function () { var j = b.getAttribute('data-ubah'), id = b.getAttribute('data-id'); if (j === 'bab') formBab(cari(_d.bab, 'BabID', id)); else if (j === 'sub') formSub(cari(_d.sub, 'SubBabID', id)); else { var x = cari(_d.isi, 'IsiID', id); formIsi(x.Jenis, x.SubBabID, x); } }; });
    _akar.querySelectorAll('[data-hapus]').forEach(function (b) { b.onclick = async function () {
      var j = b.getAttribute('data-hapus'), id = b.getAttribute('data-id'), nm = j === 'bab' ? cari(_d.bab, 'BabID', id).Judul : j === 'sub' ? cari(_d.sub, 'SubBabID', id).Judul : cari(_d.isi, 'IsiID', id).Judul;
      var n = j === 'isi' ? 0 : _d.isi.filter(function (x) { return x[j === 'bab' ? 'BabID' : 'SubBabID'] === id; }).length;
      if (!confirm('Hapus "' + nm + '"' + (n ? ' beserta ' + n + ' isi di dalamnya' : '') + '?')) return;
      var r = await API.call('lms.hapus', { jenis: j, id: id });
      if (r && r.kode === 'ADA_JAWABAN') { if (!confirm(r.message + '\n\nSemua pekerjaan, foto, dan nilai siswa itu akan ikut terhapus dan TIDAK BISA dikembalikan. Tetap hapus?')) return; r = await API.call('lms.hapus', { jenis: j, id: id, paksa: true }); }
      UI.toast((r && r.message) || 'Gagal menghapus.', r && r.success ? 'success' : 'error'); if (r && r.success) muat();
    }; });
  }

  /* ---------- 3. Isi satu bab ---------- */
  function halamanBab() {
    var b = cari(_d.bab, 'BabID', _n.bab), subs = _d.sub.filter(function (s) { return s.BabID === b.BabID; }), semua = _d.isi.filter(function (x) { return x.BabID === b.BabID; });
    var tampil = semua.filter(function (x) { return !_n.jenis || x.Jenis === _n.jenis; });
    _akar.innerHTML = '<div class="flex flex-col gap-5"><div>' + kembali(b.NamaMapel) + '</div><section class="sirfal-card overflow-hidden">' + (b.sampul ? '<img src="' + esc(b.sampul) + '" alt="" onerror="this.remove()" class="w-full h-40 sm:h-52 object-cover">' : '') + '<div class="p-5 flex flex-col gap-4"><div class="flex items-start justify-between gap-3"><div class="min-w-0"><h2 class="font-headline font-bold text-xl text-slate-900 dark:text-white break-words">' + esc(b.Judul) + '</h2><p class="text-xs text-slate-500 mt-1">' + esc(b.NamaKelas === 'Semua Kelas' ? b.NamaKelas : 'Kelas ' + b.NamaKelas) + ' • ' + esc(b.NamaPembuat) + '</p></div>' + (_d.tambah ? '<div class="flex shrink-0">' + aksi('bab', b.BabID, b.Judul) + '</div>' : '') + '</div>' + (b.Deskripsi ? '<p class="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">' + esc(b.Deskripsi) + '</p>' : '') + '<div class="flex flex-wrap items-center justify-between gap-3">' + chips(semua, true) + (_d.tambah ? '<button type="button" id="lm-sub" class="btn-pill btn-primary text-xs">' + ik('add') + 'Tambah Sub Bab</button>' : '') + '</div></div></section>' +
      (subs.length ? subs.map(function (s) {
        var isi = tampil.filter(function (x) { return x.SubBabID === s.SubBabID; }); if (_n.jenis && !isi.length) return '';
        return '<section class="sirfal-card p-5"><div class="flex items-start justify-between gap-3"><div class="min-w-0"><h3 class="font-title font-bold text-base text-slate-900 dark:text-white break-words">' + esc(s.Judul) + '</h3>' + (s.Deskripsi ? '<p class="text-sm text-slate-500 mt-1 whitespace-pre-line">' + esc(s.Deskripsi) + '</p>' : '') + '</div>' + (_d.tambah ? '<div class="flex shrink-0">' + aksi('sub', s.SubBabID, s.Judul) + '</div>' : '') + '</div><div class="mt-3">' + (isi.map(baris).join('') || '<p class="text-sm text-slate-500 py-3 border-t border-slate-200 dark:border-white/10">Belum ada isi.</p>') + '</div>' +
          (_d.tambah ? '<div class="flex flex-wrap gap-2 pt-3 border-t border-slate-200 dark:border-white/10">' + ['BAHAN', 'KUIS', 'TUGAS'].map(function (j) { return '<button type="button" data-tambah="' + j + '" data-sub="' + esc(s.SubBabID) + '" class="btn-pill btn-outline text-xs">' + ik('add') + JENIS[j].nama + '</button>'; }).join('') + '</div>' : '') + '</section>';
      }).join('') || kosong('filter_alt', 'Tidak ada ' + (JENIS[_n.jenis] || {}).nama + ' di bab ini.') : kosong('list_alt', _d.tambah ? 'Tambahkan Sub Bab dulu, lalu isi dengan bahan ajar, kuis, dan tugas.' : 'Bab ini belum berisi materi.')) + '</div>';
    document.getElementById('lm-kembali').onclick = function () { ke({ mapel: b.MapelID }); };
    var t = document.getElementById('lm-sub'); if (t) t.onclick = function () { formSub(null); };
    _akar.querySelectorAll('[data-chip]').forEach(function (c) { c.onclick = function () { var j = c.getAttribute('data-chip'); _n.jenis = _n.jenis === j ? '' : j; halamanBab(); }; });
    _akar.querySelectorAll('[data-tambah]').forEach(function (c) { c.onclick = function () { formIsi(c.getAttribute('data-tambah'), c.getAttribute('data-sub'), null); }; });
    _akar.querySelectorAll('[data-yt]').forEach(function (c) { c.onclick = function () { var x = cari(_d.isi, 'IsiID', c.getAttribute('data-yt')); MateriView.putarYoutube(x.yt, x.Judul); }; });
    _akar.querySelectorAll('[data-kuis]').forEach(function (c) { c.onclick = function () { UI.withBusy(c, function () { return kuis(cari(_d.isi, 'IsiID', c.getAttribute('data-kuis'))); }); }; });
    _akar.querySelectorAll('[data-tugas]').forEach(function (c) { c.onclick = function () { formTugas(cari(_d.isi, 'IsiID', c.getAttribute('data-tugas'))); }; });
    _akar.querySelectorAll('[data-hasil]').forEach(function (c) { c.onclick = function () { UI.withBusy(c, function () { return hasil(cari(_d.isi, 'IsiID', c.getAttribute('data-hasil'))); }); }; });
    pasangAksi();
  }
  function baris(x) {
    var j = _d.jawaban[x.IsiID], ket = [], tb = '', aman = /^https?:\/\//i.test(x.link || ''), P = 'btn-pill btn-primary text-xs', O = 'btn-pill btn-outline text-xs';
    if (x.Jenis === 'BAHAN') { ket.push(x.bentuk); tb = x.yt ? '<button type="button" data-yt="' + esc(x.IsiID) + '" class="' + P + '">' + ik('play_arrow') + 'Putar</button>' : aman ? '<a href="' + esc(x.link) + '" target="_blank" rel="noopener" class="' + P + '">' + ik('open_in_new') + 'Buka</a>' : ''; }
    if (x.Jenis === 'KUIS') {
      ket.push(x.soal + ' soal', x.durasi ? x.durasi + ' menit' : 'tanpa batas waktu', x.percobaan ? x.percobaan + ' kali kesempatan' : 'boleh diulang');
      var sisa = !x.percobaan || !j || j.coba < x.percobaan;
      if (_d.siswa) tb = !x.soal ? '' : j && j.jalan ? '<button type="button" data-kuis="' + esc(x.IsiID) + '" class="' + P + '">Lanjutkan</button>' : sisa && !lewat(x.tenggat) ? '<button type="button" data-kuis="' + esc(x.IsiID) + '" class="' + (j ? O : P) + '">' + (j ? 'Ulangi' : 'Kerjakan') + '</button>' : '';
      if (!x.soal) ket.push('soal belum tersedia');
    }
    if (x.Jenis === 'TUGAS') tb = (aman ? '<a href="' + esc(x.link) + '" target="_blank" rel="noopener" class="' + O + '">' + ik('attach_file') + 'Lampiran</a>' : '') + (_d.luar ? '<button type="button" data-tugas="' + esc(x.IsiID) + '" class="' + (j || !_d.siswa ? O : P) + '">' + (j ? 'Lihat' : _d.siswa ? 'Kumpulkan' : 'Lihat') + '</button>' : '');
    if (x.tenggat) ket.push('sampai ' + tgl(x.tenggat));
    var st = !_d.luar || x.Jenis === 'BAHAN' ? '' : j && j.nilai !== '' ? ['Nilai ' + String(j.nilai).replace('.', ','), 'text-emerald-700 dark:text-emerald-300'] : j && j.status === 'Dikumpulkan' ? ['Menunggu dinilai' + (j.telat ? ' (terlambat)' : ''), 'text-amber-700 dark:text-amber-300'] : j && j.jalan ? ['Sedang dikerjakan', 'text-amber-700 dark:text-amber-300'] : lewat(x.tenggat) ? [x.Jenis === 'KUIS' ? 'Ditutup' : 'Lewat batas waktu', 'text-danger'] : ['Belum dikerjakan', 'text-slate-500'];
    if (_d.tambah && x.Jenis !== 'BAHAN') tb += '<button type="button" data-hasil="' + esc(x.IsiID) + '" class="' + O + '">' + ik(x.Jenis === 'TUGAS' ? 'grading' : 'leaderboard') + (x.Jenis === 'TUGAS' ? 'Periksa' : 'Hasil') + '</button>';
    return '<div class="py-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-3"><span class="w-10 h-10 shrink-0 rounded-xl border flex items-center justify-center ' + JENIS[x.Jenis].chip + '">' + ik(x.Jenis === 'BAHAN' ? IKON[x.bentuk] || 'link' : JENIS[x.Jenis].ikon) + '</span><div class="flex-1 min-w-[180px]"><p class="text-sm font-bold text-slate-900 dark:text-white break-words">' + esc(x.Judul) + '</p>' + (x.Keterangan && x.Jenis !== 'TUGAS' ? '<p class="text-xs text-slate-500 whitespace-pre-line">' + esc(x.Keterangan) + '</p>' : '') + '<p class="text-xs text-slate-500">' + esc([JENIS[x.Jenis].nama].concat(ket).filter(Boolean).join(' • ')) + '</p>' + (st ? '<p class="text-xs font-semibold ' + st[1] + '">' + esc(st[0]) + '</p>' : '') + '</div><div class="flex flex-wrap items-center gap-1.5">' + tb + (_d.tambah ? aksi('isi', x.IsiID, x.Judul) : '') + '</div></div>';
  }

  /* ---------- 4. Formulir guru ---------- */
  var kolom = function (label, isi, ket) { return '<div class="flex flex-col gap-1"><label class="' + LABEL + '">' + label + isi + '</label>' + (ket ? '<p class="text-xs text-slate-500">' + ket + '</p>' : '') + '</div>'; };
  function opsi(list, v) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function formulir(judul, isi, tombol, kirim) {
    UI.openModal(judul, '<form id="lm-form" class="flex flex-col gap-4">' + isi + '<div class="flex justify-end gap-2"><button type="button" id="lm-batal" class="btn-pill btn-outline text-sm">Batal</button><button type="submit" class="btn-pill btn-primary text-sm">' + tombol + '</button></div></form>');
    var f = document.getElementById('lm-form'); document.getElementById('lm-batal').onclick = UI.closeModal;
    f.onsubmit = function (e) { e.preventDefault(); UI.withBusy(f.querySelector('[type=submit]'), async function () { try { await kirim(f); } catch (x) { UI.toast(x.message || 'Gagal menyimpan.', 'error'); } }); }; return f;
  }
  var urut = function (r) { return r ? kolom('Nomor urut', '<input name="Urutan" type="number" min="1" max="9999" value="' + (r.Urutan || '') + '" class="' + INPUT + ' mt-1">') : ''; };
  function formBab(r) {
    var v = r || { MapelID: _n.mapel, KelasID: [] }, saya = _m.mapel.filter(function (m) { return _d.mapelSaya.indexOf(m.MapelID) > -1; }), lain = _m.mapel.filter(function (m) { return _d.mapelSaya.indexOf(m.MapelID) < 0; }), o = function (l) { return opsi(l.map(function (m) { return [m.MapelID, m.NamaMapel]; }), v.MapelID); };
    var f = formulir(r ? 'Ubah Bab Pembelajaran' : 'Tambah Bab Pembelajaran Baru',
      kolom('Mata Pelajaran *', '<select name="MapelID" required class="' + INPUT + ' mt-1"><option value="">Pilih mata pelajaran</option>' + (saya.length ? '<optgroup label="Mapel yang Anda ampu">' + o(saya) + '</optgroup><optgroup label="Mapel lain">' + o(lain) + '</optgroup>' : o(lain)) + '</select>') +
      kolom('Judul Bab *', '<input name="Judul" required minlength="3" maxlength="200" value="' + esc(v.Judul || '') + '" placeholder="Contoh: Bab 1: Biologi Sel" class="' + INPUT + ' mt-1">') +
      kolom('Deskripsi Bab (Ringkasan Materi)', '<textarea name="Deskripsi" rows="3" maxlength="1000" placeholder="Penjelasan singkat mengenai materi dalam bab ini..." class="' + INPUT + ' mt-1">' + esc(v.Deskripsi || '') + '</textarea>') +
      kolom('Upload Sampul Bab (gambar)', '<input name="sampul" type="file" accept="image/*" class="block w-full text-sm mt-1">', v.sampul ? '<label class="inline-flex items-center gap-2 text-sm"><input type="checkbox" name="hapusSampul" class="rounded">Hapus sampul yang sekarang</label>' : 'Opsional. Gambar melebar tampil paling baik.') +
      '<fieldset class="flex flex-col gap-1"><legend class="' + LABEL + ' mb-1">Peruntukan Kelas (opsional)</legend><div class="flex flex-wrap gap-2">' + _m.kelas.map(function (k) { return '<label class="inline-flex items-center gap-2 px-3 min-h-[40px] rounded-full border border-slate-300 dark:border-white/10 text-sm cursor-pointer"><input type="checkbox" name="kls" value="' + esc(k.KelasID) + '"' + (v.KelasID.indexOf(k.KelasID) > -1 ? ' checked' : '') + ' class="rounded text-green-700">' + esc(k.NamaKelas) + '</label>'; }).join('') + '</div><p class="text-xs text-slate-500">Boleh lebih dari satu. Jika dikosongkan, bab ini tampil untuk seluruh kelas.</p></fieldset>' + urut(r),
      'Simpan Bab', async function (f) {
        var s = f.sampul.files[0], g = ''; if (s) { if (!/^image\//.test(s.type)) throw new Error('Sampul harus berupa gambar.'); g = await UI.readFileAsDataUrl(s, { maxSide: 1200 }); }
        await simpan('lms.babSave', { BabID: r ? r.BabID : '', MapelID: f.MapelID.value, Judul: f.Judul.value, Deskripsi: f.Deskripsi.value, KelasID: Array.prototype.filter.call(f.querySelectorAll('[name=kls]'), function (c) { return c.checked; }).map(function (c) { return c.value; }), sampul: g, hapusSampul: !!(f.hapusSampul && f.hapusSampul.checked), Urutan: f.Urutan ? f.Urutan.value : '' }, true, function (d) { if (!r) _n = { mapel: f.MapelID.value, bab: d.BabID, jenis: '', semua: _n.semua }; });
      });
    return f;
  }
  function formSub(r) {
    formulir(r ? 'Ubah Sub Bab' : 'Tambah Sub Bab', kolom('Judul Sub Bab *', '<input name="Judul" required minlength="3" maxlength="200" value="' + esc(r ? r.Judul : '') + '" placeholder="Contoh: 1.1 Struktur Sel" class="' + INPUT + ' mt-1">') + kolom('Penjelasan singkat', '<textarea name="Deskripsi" rows="3" maxlength="1000" class="' + INPUT + ' mt-1">' + esc(r ? r.Deskripsi : '') + '</textarea>') + urut(r), 'Simpan Sub Bab',
      function (f) { return simpan('lms.subSave', { SubBabID: r ? r.SubBabID : '', BabID: _n.bab, Judul: f.Judul.value, Deskripsi: f.Deskripsi.value, Urutan: f.Urutan ? f.Urutan.value : '' }, true); });
  }
  function formIsi(jenis, subId, r) {
    var v = r || {}, b = cari(_d.bab, 'BabID', _n.bab), isi = kolom('Judul *', '<input name="Judul" required minlength="3" maxlength="200" value="' + esc(v.Judul || '') + '" placeholder="' + { BAHAN: 'Contoh: Modul Ajar Struktur Sel', KUIS: 'Contoh: Kuis Struktur Sel', TUGAS: 'Contoh: Menggambar sel hewan' }[jenis] + '" class="' + INPUT + ' mt-1">');
    var batas = function (l) { return kolom(l, '<input name="tenggat" type="datetime-local" value="' + esc(v.tenggat || '') + '" class="' + INPUT + ' mt-1">'); };
    if (jenis === 'BAHAN') isi += kolom('Tautan YouTube, PDF, atau PPT *', '<input name="link" type="url" required value="' + esc(v.link || '') + '" placeholder="https://..." class="' + INPUT + ' mt-1">', 'Untuk berkas di Google Drive, atur berbagi menjadi "Siapa saja yang memiliki link".') + kolom('Bentuk', '<select name="bentuk" class="' + INPUT + ' mt-1">' + opsi([['', 'Otomatis dari tautan']].concat(['PDF', 'PowerPoint', 'Word', 'Excel', 'Google Drive', 'Tautan'].map(function (x) { return [x, x]; })), v.bentuk || '') + '</select>') + kolom('Keterangan', '<textarea name="Keterangan" rows="2" maxlength="3000" class="' + INPUT + ' mt-1">' + esc(v.Keterangan || '') + '</textarea>');
    if (jenis === 'KUIS') {
      var pk = _d.paket.filter(function (p) { return p.mapel === b.MapelID; });
      if (!pk.length && !r) { UI.openModal('Tambah Kuis Soal', '<p class="text-sm text-slate-600 dark:text-slate-300">Belum ada paket soal ' + esc(b.NamaMapel) + ' milik Anda di Bank Soal. Buat paket dan isi soalnya dulu, lalu kembali ke sini.</p><div class="flex justify-end mt-4"><a href="#app/akademik/bank_soal" onclick="UI.closeModal()" class="btn-pill btn-primary text-sm">Buka Bank Soal</a></div>'); return; }
      isi += kolom('Paket soal dari Bank Soal *', '<select name="paket" required class="' + INPUT + ' mt-1"><option value="">Pilih paket soal</option>' + opsi((r && !cari(pk, 'id', v.paket) ? [[v.paket, 'Paket yang sekarang dipakai']] : []).concat(pk.map(function (p) { return [p.id, p.judul + ' (' + [p.kelas, p.namaKategori, p.soal + ' soal'].filter(Boolean).join(', ') + ')']; })), v.paket) + '</select>', 'Soal mengikuti Bank Soal: perubahan soal di sana langsung berlaku di kuis ini.') + '<p id="lm-awas" class="hidden text-xs rounded-xl bg-warning-bg text-amber-900 p-3"></p>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' + kolom('Durasi (menit, 0 = tanpa batas)', '<input name="durasi" type="number" min="0" max="300" value="' + (r ? v.durasi : 30) + '" class="' + INPUT + ' mt-1">') + kolom('Kesempatan mengerjakan', '<select name="percobaan" class="' + INPUT + ' mt-1">' + opsi([[1, '1 kali'], [2, '2 kali'], [3, '3 kali'], [5, '5 kali'], [0, 'Tanpa batas']], r ? v.percobaan : 1) + '</select>') + kolom('Urutan soal', '<select name="acak" class="' + INPUT + ' mt-1">' + opsi([['Ya', 'Diacak'], ['Tidak', 'Sesuai Bank Soal']], v.acak || 'Ya') + '</select>') + kolom('Kunci jawaban', '<select name="kunci" class="' + INPUT + ' mt-1">' + opsi([['Tidak', 'Tidak ditampilkan'], ['Ya', 'Tampil setelah kesempatan habis']], v.kunci || 'Tidak') + '</select>') + '</div>' + batas('Batas waktu (opsional)') + kolom('Petunjuk', '<textarea name="Keterangan" rows="2" maxlength="3000" class="' + INPUT + ' mt-1">' + esc(v.Keterangan || '') + '</textarea>');
    }
    if (jenis === 'TUGAS') isi += kolom('Petunjuk tugas', '<textarea name="Keterangan" rows="5" maxlength="3000" placeholder="Jelaskan yang harus dikerjakan siswa..." class="' + INPUT + ' mt-1">' + esc(v.Keterangan || '') + '</textarea>') + batas('Batas pengumpulan (opsional)') + kolom('Tautan lampiran (opsional)', '<input name="link" type="url" value="' + esc(v.link || '') + '" placeholder="https://..." class="' + INPUT + ' mt-1">');
    var f = formulir((r ? 'Ubah ' : 'Tambah ') + JENIS[jenis].nama, isi + urut(r), 'Simpan', function (f) {
      var o = { IsiID: r ? r.IsiID : '', SubBabID: subId, Jenis: jenis }; Array.prototype.forEach.call(f.elements, function (e) { if (e.name) o[e.name] = e.value; }); return simpan('lms.isiSave', o, true);
    });
    if (jenis === 'KUIS') { var cek = function () { var p = cari(_d.paket, 'id', f.paket.value), a = document.getElementById('lm-awas'), bahaya = p && ['UTS', 'UAS', 'UKK', 'UAM', 'UP'].indexOf(p.kategori) > -1; a.classList.toggle('hidden', !bahaya); if (bahaya) a.innerHTML = 'Paket ini untuk <b>' + esc(p.namaKategori) + '</b>. Kalau dipakai di kuis, siswa bisa melihat soalnya sebelum ujian. Sebaiknya buat paket terpisah untuk kuis.'; }; f.paket.onchange = cek; cek(); }
  }

  /* ---------- 5. Siswa mengerjakan kuis (v1.22.0: layar terkunci + 3 pelanggaran = dikumpulkan otomatis) ---------- */
  var NAMA_LANGGAR = { tab: 'Pindah tab atau aplikasi', blur: 'Keluar dari jendela kuis', split: 'Layar terbagi atau diperkecil', foto: 'Tangkapan layar atau cetak', keluar: 'Meninggalkan halaman kuis' };
  function rincianLanggar(s) { return (s.langgar || []).map(function (l) { return (NAMA_LANGGAR[l.j] || l.j) + (l.w ? ' ' + String(l.w).slice(11, 16) : ''); }).join(', '); }
  function layarPenuh() { var e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; if (!f) return Promise.resolve(false); try { return Promise.resolve(f.call(e)).then(function () { return true; }, function () { return false; }); } catch (x) { return Promise.resolve(false); } }
  function sedangPenuh() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function keluarPenuh() { if (!sedangPenuh()) return; try { var p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.catch) p.catch(function () {}); } catch (x) {} }
  function kuis(x) {
    var j = _d.jawaban[x.IsiID], lanjut = j && j.jalan;
    UI.openModal(x.Judul, '<div class="flex flex-col gap-3 text-sm"><p>Kuis dibuka satu layar penuh. Selama mengerjakan, jangan:</p><ul class="list-disc pl-5 flex flex-col gap-1"><li>membuka tab, aplikasi, atau jendela lain</li><li>membagi atau memperkecil layar</li><li>mengambil tangkapan layar atau mencetak soal</li><li>menutup atau memuat ulang halaman kuis, atau mematikan layar</li></ul><p class="rounded-2xl bg-danger-bg text-danger p-3 font-semibold">Setiap pelanggaran dicatat dan terlihat oleh guru. Pada pelanggaran ke-3, kuis langsung dikumpulkan otomatis.</p><p class="text-xs text-slate-500">Matikan dulu notifikasi dan pastikan baterai cukup.' + (x.durasi ? ' Waktu ' + x.durasi + ' menit ' + (lanjut ? 'sudah berjalan sejak kuis pertama dibuka.' : 'mulai berjalan setelah tombol ditekan.') : '') + '</p><button type="button" id="kz-mulai" class="btn-pill btn-primary text-sm self-end">' + (lanjut ? 'Lanjutkan Kuis' : 'Saya mengerti, mulai kuis') + '</button></div>');
    document.getElementById('kz-mulai').onclick = function () { var penuh = layarPenuh(); UI.withBusy(this, function () { return kerjakan(x, penuh); }); };
  }
  async function kerjakan(x, janjiPenuh) {
    var r = await API.call('lms.kuisMulai', { IsiID: x.IsiID }); if (!r || !r.success) { keluarPenuh(); UI.closeModal(); UI.toast((r && r.message) || 'Kuis gagal dibuka.', 'error'); return; }
    var penuh = await janjiPenuh; UI.closeModal();
    var k = r.data, KUNCI = 'lms_kuis_' + x.IsiID + '_' + k.mulai, BATAS = k.batasLanggar || 3, jw = {}, langgar = [], selesai = false, terkunci = false, ditutup = false, mulaiPada = Date.now();
    var baca = function (n, a) { try { return JSON.parse(localStorage.getItem(n) || '') || a; } catch (e) { return a; } }, tulis = function (n, v) { try { localStorage.setItem(n, JSON.stringify(v)); } catch (e) {} };
    jw = baca(KUNCI, {}); langgar = baca(KUNCI + '_p', []);
    (k.langgar || []).forEach(function (l) { if (!cari(langgar, 'id', l.id)) langgar.push(l); });
    var iso = function (s) { return new Date(/[+Z]/.test(s.slice(10)) ? s : s + '+07:00').getTime(); }, akhir = k.durasi ? Date.now() + iso(k.mulai) + k.durasi * 60000 - iso(k.sekarang) : 0;

    var el = document.createElement('div'); el.id = 'layar-kuis';
    el.className = 'text-slate-900 dark:text-white';
    el.style.cssText = 'position:fixed;inset:0;z-index:69;overflow-y:auto;overscroll-behavior:contain;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;background:' + (document.documentElement.classList.contains('dark') ? '#0B120E' : '#F4FAF7');
    el.innerHTML = '<div class="max-w-3xl mx-auto flex flex-col gap-4 p-4 pb-24"><header class="sirfal-card p-4 sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3"><div class="min-w-0"><h2 class="font-title font-bold text-base break-words">' + esc(k.judul) + '</h2><p class="text-xs text-slate-500">Percobaan ke-' + k.ke + (k.percobaan ? ' dari ' + k.percobaan : '') + ' • <span id="kz-isi"></span></p><p id="kz-langgar" class="text-xs font-semibold text-danger"></p></div>' + (akhir ? '<p class="font-title font-bold text-lg tabular-nums" id="kz-jam" role="timer"></p>' : '') + '</header><div id="kz-soal" class="flex flex-col gap-4">' + (k.keterangan ? '<p class="sirfal-card p-4 text-sm whitespace-pre-line">' + esc(k.keterangan) + '</p>' : '') +
      k.soal.map(function (s, i) { return '<fieldset class="sirfal-card p-5"><legend class="sr-only">Soal ' + (i + 1) + '</legend><p class="text-sm font-semibold whitespace-pre-line mb-3">' + (i + 1) + '. ' + esc(s.tanya) + '</p><div class="flex flex-col gap-2">' + Object.keys(s.opsi).map(function (o) { return '<label class="flex items-start gap-3 p-3 rounded-2xl border border-slate-200 dark:border-white/10 cursor-pointer text-sm has-[:checked]:border-green-600 has-[:checked]:bg-mint-surface/60"><input type="radio" name="q-' + esc(s.id) + '" data-q="' + esc(s.id) + '" value="' + o + '"' + (jw[s.id] === o ? ' checked' : '') + ' class="mt-0.5 text-green-700"><span><b>' + o + '.</b> ' + esc(s.opsi[o]) + '</span></label>'; }).join('') + '</div></fieldset>'; }).join('') +
      '<button type="button" id="kz-kirim" class="btn-pill btn-primary text-sm self-end">Kumpulkan Kuis</button></div></div><div id="kz-cap" aria-hidden="true" style="position:fixed;inset:0;z-index:30;pointer-events:none;opacity:.13"></div>';
    // Nama siswa di atas soal: kalau layar difoto, ketahuan dari akun siapa
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="190"><text x="150" y="100" text-anchor="middle" transform="rotate(-24 150 95)" font-family="sans-serif" font-size="15" font-weight="700" fill="#64748B">' + esc(String(_d.nama || '').slice(0, 30)) + '</text></svg>';
    el.querySelector('#kz-cap').style.backgroundImage = 'url("data:image/svg+xml,' + encodeURIComponent(svg).replace(/'/g, '%27') + '")';
    document.body.appendChild(el); document.body.style.overflow = 'hidden';
    var q = function (s) { return el.querySelector(s); }, soalEl = q('#kz-soal');
    var isi = function () { q('#kz-isi').textContent = Object.keys(jw).length + ' dari ' + k.soal.length + ' terjawab'; q('#kz-langgar').textContent = langgar.length ? 'Pelanggaran ' + Math.min(langgar.length, BATAS) + ' dari ' + BATAS : ''; }; isi();
    el.querySelectorAll('[data-q]').forEach(function (i) { i.onchange = function () { if (selesai || terkunci) return; jw[i.getAttribute('data-q')] = i.value; tulis(KUNCI, jw); isi(); }; });

    function panel(id, html, latar) {
      var lama = q('#' + id); if (lama) lama.remove();
      var w = document.createElement('div'); w.id = id; w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true');
      w.style.cssText = 'position:fixed;inset:0;z-index:' + ({ 'kz-gerbang': 40, 'kz-tanya': 45, 'kz-awas': 50, 'kz-kunci': 60 })[id] + ';display:flex;align-items:center;justify-content:center;padding:20px;background:' + latar;
      w.innerHTML = '<div class="bg-white dark:bg-dark-surface rounded-3xl p-6 max-w-sm w-full text-center flex flex-col items-center gap-3 shadow-2xl">' + html + '</div>'; el.appendChild(w); var b = w.querySelector('button'); if (b) b.focus(); return w;
    }
    function gerbang() {   // keluar dari layar penuh: soal ditutup sampai kembali (belum dihitung pelanggaran)
      var g = q('#kz-gerbang'); if (!penuh || selesai || terkunci || sedangPenuh()) { if (g) g.remove(); return; } if (g) return;
      panel('kz-gerbang', ik('fullscreen', 'text-5xl text-light-primary') + '<p class="text-sm">Kuis harus dikerjakan dalam layar penuh. Soal tampil lagi setelah tombol ini ditekan.</p><button type="button" class="btn-pill btn-primary text-sm">Kembali ke layar penuh</button>', document.documentElement.classList.contains('dark') ? '#0B120E' : '#F4FAF7').querySelector('button').onclick = masukLagi;
    }
    function masukLagi() { layarPenuh().then(function (ya) { if (!ya) penuh = false; gerbang(); }); }

    /* Pelanggaran: disimpan di perangkat dulu (tahan putus internet), lalu dilaporkan ke server satu per satu */
    var pergi = false, terakhir = 0, rantai = Promise.resolve();
    function langgarKuis(jenis) {
      if (selesai || terkunci || ditutup) return;
      var t = Date.now(); if (t - terakhir < 2500) return; terakhir = t;   // blur + pindah tab bersamaan = 1
      langgar.push({ id: t + '-' + Math.random().toString(36).slice(2, 7), j: jenis }); tulis(KUNCI + '_p', langgar); isi();
      try { if (global.Suara) global.Suara.ditolak('Peringatan'); } catch (e) {}
      if (langgar.length >= BATAS) { kunciKuis(); return; }
      var sisa = BATAS - langgar.length;
      panel('kz-awas', ik('gpp_maybe', 'text-6xl text-red-600') + '<p class="font-title font-extrabold text-lg text-red-700 dark:text-red-300">PERINGATAN ' + langgar.length + ' DARI ' + BATAS + '</p><p class="text-sm">Terdeteksi: <b>' + esc(NAMA_LANGGAR[jenis]) + '</b>. Kejadian ini dicatat dan terlihat oleh guru.</p><p class="text-sm font-bold text-red-700 dark:text-red-300">' + (sisa === 1 ? 'Satu pelanggaran lagi, kuis langsung dikumpulkan otomatis.' : 'Tinggal ' + sisa + ' pelanggaran lagi sebelum kuis dikumpulkan otomatis.') + '</p><button type="button" class="btn-pill btn-primary text-sm">Saya mengerti, lanjutkan</button>', 'rgba(127,29,29,.96)').querySelector('button').onclick = function () { q('#kz-awas').remove(); if (penuh && !sedangPenuh()) masukLagi(); };
      rantai = rantai.then(function () { return selesai || terkunci ? null : API.call('lms.kuisLanggar', { IsiID: x.IsiID, langgar: langgar, jawaban: jw }); }).then(function (h) { if (h && h.success && h.data && h.data.nilai !== undefined) tampilHasil(h.data); }).catch(function () {});
    }
    function kunciKuis() {
      if (terkunci || selesai) return; terkunci = true; var coba = 0;
      if (!ditutup) panel('kz-kunci', ik('lock', 'text-6xl text-red-600') + '<p class="font-title font-extrabold text-lg text-red-700 dark:text-red-300">KUIS DIHENTIKAN</p><p class="text-sm">Sudah ' + BATAS + ' pelanggaran. Jawaban Anda sedang dikumpulkan otomatis...</p><p id="kz-kunci-ket" class="text-xs text-slate-500"></p>', 'rgba(127,29,29,.98)');
      (async function ulang() {
        if (selesai || (coba && !document.body.contains(el))) return; coba++;
        if (!(await kirim(true)) && !selesai) { var e = q('#kz-kunci-ket'); if (e) e.textContent = 'Belum terkirim. Periksa koneksi internet, jangan tutup halaman ini. Dicoba lagi otomatis.'; setTimeout(ulang, 5000); }
      })();
    }
    var mengirim = false;
    async function kirim(oto) {
      if (selesai || mengirim) return false; mengirim = true; var h;
      try { await rantai; if (selesai) return true; h = await API.call('lms.kuisKirim', { IsiID: x.IsiID, jawaban: jw, langgar: langgar }); } catch (e) { h = null; } finally { mengirim = false; }
      if (h && h.success) { tampilHasil(h.data); return true; }
      if (h && /sudah dikumpulkan/.test(h.message || '')) { buang(); bersih(); UI.toast('Kuis ini sudah dikumpulkan.', 'info'); if (hidup() && !ditutup) muat(); return true; }
      if (!oto) UI.toast((h && h.message) || 'Gagal mengumpulkan. Jawaban masih tersimpan di perangkat ini, coba lagi.', 'error');
      return false;
    }
    function buang() { try { localStorage.removeItem(KUNCI); localStorage.removeItem(KUNCI + '_p'); } catch (e) {} }
    function bersih() { selesai = true; lepas(); hentikanJam(); keluarPenuh(); el.remove(); document.body.style.overflow = ''; }
    function tampilHasil(d) {
      if (selesai) return; buang(); bersih();
      if (ditutup || !hidup()) { UI.toast(d.oto ? 'Kuis dikumpulkan otomatis karena ' + BATAS + ' pelanggaran. Nilai ' + d.nilai + '.' : 'Kuis dikumpulkan.', d.oto ? 'warning' : 'success'); if (hidup()) muat(); return; }
      _akar.innerHTML = '<div class="max-w-3xl mx-auto flex flex-col gap-4"><section class="sirfal-card p-6 text-center flex flex-col items-center gap-2">' + (d.oto ? '<p id="kz-oto" class="rounded-2xl bg-danger-bg text-danger text-sm font-semibold p-3">Kuis dikumpulkan otomatis karena ' + BATAS + ' pelanggaran: ' + esc(langgar.slice(0, BATAS).map(function (l) { return NAMA_LANGGAR[l.j] || l.j; }).join(', ')) + '.</p>' : '') + '<p class="text-sm text-slate-500">Nilai Anda</p><p class="font-headline font-bold text-5xl text-slate-900 dark:text-white" id="kz-nilai">' + d.nilai + '</p><p class="text-sm">Benar ' + d.benar + ', salah ' + d.salah + ', kosong ' + d.kosong + '</p><p class="text-xs text-slate-500">' + (d.terbaik > d.nilai ? 'Nilai terbaik Anda ' + d.terbaik + '. ' : '') + (d.sisa < 0 ? 'Kuis boleh diulang.' : d.sisa ? 'Sisa kesempatan ' + d.sisa + ' kali.' : 'Kesempatan sudah habis.') + (d.telat ? ' Dikumpulkan melewati batas durasi.' : '') + '</p><button type="button" id="kz-tutup" class="btn-pill btn-primary text-sm mt-2">Kembali ke Bab</button></section>' +
        (d.kunci ? k.soal.map(function (s, i) { var b = d.kunci[s.id], j = jw[s.id]; return '<section class="sirfal-card p-5 text-sm"><p class="font-semibold whitespace-pre-line">' + (i + 1) + '. ' + esc(s.tanya) + '</p><p class="mt-2 ' + (j === b ? 'text-emerald-700 dark:text-emerald-300' : 'text-danger') + '">Jawaban Anda: ' + (j ? j + '. ' + esc(s.opsi[j]) : 'kosong') + (j === b ? ' (benar)' : '') + '</p>' + (j === b ? '' : '<p class="text-slate-600 dark:text-slate-300">Kunci: ' + b + '. ' + esc(s.opsi[b]) + '</p>') + '</section>'; }).join('') : '') + '</div>';
      global.scrollTo(0, 0); document.getElementById('kz-tutup').onclick = function () { render(_akar); };
    }
    q('#kz-kirim').onclick = function () {
      var n = k.soal.length - Object.keys(jw).length, w = panel('kz-tanya', '<p class="font-title font-bold text-lg">Kumpulkan kuis sekarang?</p>' + (n ? '<p class="text-sm text-danger font-semibold">' + n + ' soal belum dijawab.</p>' : '') + '<div class="flex flex-wrap justify-center gap-2"><button type="button" id="kz-tidak" class="btn-pill btn-outline text-sm">Periksa lagi</button><button type="button" id="kz-ya" class="btn-pill btn-primary text-sm">Kumpulkan</button></div>', 'rgba(15,23,42,.6)');
      q('#kz-tidak').onclick = function () { w.remove(); }; q('#kz-ya').onclick = function () { UI.withBusy(this, async function () { if (!(await kirim()) && !selesai) w.remove(); }); };
    };

    /* Detektor */
    var HP = /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)), luas0 = global.innerWidth * global.innerHeight, terbagi = false, tUkur = null, kunciLayar = null;
    function tutupi(ya) { soalEl.style.filter = ya ? 'blur(18px)' : ''; }
    function jagaLayar() { try { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(function (w) { kunciLayar = w; if (selesai || ditutup) w.release(); }, function () {}); } catch (e) {} }   // layar HP tidak mati sendiri
    function onVis() { if (document.hidden) { tutupi(true); if (!pergi) { pergi = true; langgarKuis('tab'); } } else { kembaliSini(); jagaLayar(); } }
    function kembaliSini() { pergi = false; tutupi(false); setTimeout(gerbang, 300); }
    function onBlur() { tutupi(true); setTimeout(function () { if (selesai || document.hidden) return; if (document.hasFocus()) { tutupi(false); return; } if (!pergi && Date.now() - mulaiPada > 2000) { pergi = true; langgarKuis('blur'); } }, 400); }
    function ukur() {
      if (selesai || q('#kz-gerbang')) return;
      // HP: luas halaman turun jauh (diputar tidak mengubah luas). Komputer: jendela browser jauh lebih kecil dari layar.
      var kecil = HP ? global.innerWidth * global.innerHeight < Math.max(luas0, screen.width * screen.height * 0.8) * 0.65 : global.outerWidth * global.outerHeight < screen.availWidth * screen.availHeight * 0.6;
      if (kecil && !terbagi) langgarKuis('split'); terbagi = kecil;
    }
    function onUkur() { clearTimeout(tUkur); tUkur = setTimeout(ukur, 900); }
    function onPenuh() { setTimeout(gerbang, 300); }
    function onTombol(e) {
      var t = String(e.key || '').toLowerCase(), c = e.ctrlKey || e.metaKey;
      if (t === 'printscreen' || (e.metaKey && e.shiftKey && ['s', '3', '4', '5', '#', '$', '%'].indexOf(t) > -1) || (c && t === 'p')) { e.preventDefault(); if (t === 'printscreen') { try { navigator.clipboard.writeText('Tangkapan layar tidak diizinkan saat kuis.').catch(function () {}); } catch (x) {} } langgarKuis('foto'); }
      else if (t === 'f12' || (c && ['c', 'x', 'a', 's', 'u', 'f'].indexOf(t) > -1) || (c && e.shiftKey && ['i', 'j', 'c', 'k'].indexOf(t) > -1)) e.preventDefault();
    }
    function onCetak() { soalEl.style.display = 'none'; langgarKuis('foto'); }
    function usaiCetak() { soalEl.style.display = ''; }
    function cegah(e) { e.preventDefault(); }
    function onTutup(e) { e.preventDefault(); e.returnValue = 'Kuis sedang berlangsung.'; return e.returnValue; }
    function onPindah() {   // tombol kembali / pindah menu: dihitung, layar kuis ditutup, bisa dilanjutkan bila belum 3
      if (selesai) return; langgarKuis('keluar'); ditutup = true; lepas(); hentikanJam(); el.remove(); document.body.style.overflow = ''; keluarPenuh();
      if (!terkunci) UI.toast('Kuis ditinggalkan. Pelanggaran ' + langgar.length + ' dari ' + BATAS + '. Buka lagi kuisnya untuk melanjutkan.', 'warning');
    }
    var pasang = [[document, 'visibilitychange', onVis], [global, 'blur', onBlur], [global, 'focus', kembaliSini], [global, 'resize', onUkur], [document, 'fullscreenchange', onPenuh], [document, 'webkitfullscreenchange', onPenuh], [document, 'keydown', onTombol], [document, 'keyup', function (e) { if (e.key === 'PrintScreen') onTombol(e); }], [global, 'beforeprint', onCetak], [global, 'afterprint', usaiCetak], [global, 'beforeunload', onTutup], [global, 'hashchange', onPindah]];
    pasang.forEach(function (p) { p[0].addEventListener(p[1], p[2]); });
    ['contextmenu', 'copy', 'cut', 'paste', 'dragstart', 'selectstart'].forEach(function (ev) { el.addEventListener(ev, cegah); });
    function lepas() { pasang.forEach(function (p) { p[0].removeEventListener(p[1], p[2]); }); clearTimeout(tUkur); try { if (kunciLayar) kunciLayar.release(); } catch (e) {} }
    jagaLayar(); gerbang(); onUkur(); if (document.hidden) onVis();

    if (akhir) { var gagal = 0, detak = function () {
      if (selesai || !document.body.contains(el)) { hentikanJam(); return; }
      var s = Math.max(0, Math.round((akhir - Date.now()) / 1000)), e = q('#kz-jam'); e.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); e.classList.toggle('text-danger', s < 60);
      if (!s && !terkunci && gagal++ % 15 === 0) { if (gagal === 1) UI.toast('Waktu habis. Jawaban dikumpulkan otomatis.', 'info'); kirim(); }
    }; hentikanJam(); _jam = setInterval(detak, 1000); detak(); }
    if (langgar.length >= BATAS) kunciKuis();   // pelanggaran ke-3 terjadi saat halaman ditutup / internet putus
  }

  /* ---------- 6. Siswa mengumpulkan tugas ---------- */
  function lihatFoto(isiId, siswaId, ids, el) {
    ids.forEach(function (id) { API.call('lms.berkas', { IsiID: isiId, SiswaID: siswaId, fileId: id }).then(function (r) { var k = el.querySelector('[data-f="' + id + '"]'); if (k) k.innerHTML = r && r.success ? '<img src="' + r.data.dataUrl + '" alt="Foto tugas" class="w-full rounded-xl">' : '<p class="text-xs text-danger p-3">Foto gagal dimuat.</p>'; }); });
  }
  var kotakFoto = function (id, x) { return '<div class="relative rounded-xl border border-slate-200 dark:border-white/10 min-h-[80px]"><div data-f="' + esc(id) + '"><p class="text-xs text-slate-500 p-3">Memuat foto...</p></div>' + (x || '') + '</div>'; };
  function formTugas(x) {
    var j = _d.jawaban[x.IsiID], boleh = _d.siswa && !(j && j.status === 'Dinilai'), tetap = j ? j.foto.slice() : [], baru = [];
    UI.openModal(x.Judul, '<div class="flex flex-col gap-4 text-sm">' + (x.Keterangan ? '<p class="whitespace-pre-line">' + esc(x.Keterangan) + '</p>' : '') + (x.tenggat ? '<p class="text-xs font-semibold ' + (lewat(x.tenggat) ? 'text-danger' : 'text-slate-500') + '">Batas pengumpulan ' + esc(tgl(x.tenggat)) + (lewat(x.tenggat) && boleh ? '. Masih bisa dikirim, tetapi ditandai terlambat.' : '') + '</p>' : '') +
      (j && j.nilai !== '' ? '<div class="rounded-2xl bg-mint-surface text-on-mint-surface p-4"><p class="font-title font-bold text-2xl">' + String(j.nilai).replace('.', ',') + '</p>' + (j.catatan ? '<p class="whitespace-pre-line">' + esc(j.catatan) + '</p>' : '') + '</div>' : '') +
      (boleh ? '<form id="tg-form" class="flex flex-col gap-4">' + kolom('Jawaban', '<textarea name="teks" rows="5" maxlength="5000" class="' + INPUT + ' mt-1">' + esc(j ? j.teks : '') + '</textarea>') + kolom('Tautan (opsional)', '<input name="link" type="url" value="' + esc(j ? j.link : '') + '" placeholder="https://..." class="' + INPUT + ' mt-1">') + '<div><p class="' + LABEL + ' mb-1">Foto pekerjaan (maks. 4)</p><div id="tg-foto" class="grid grid-cols-2 gap-2"></div><input id="tg-file" type="file" accept="image/*" multiple aria-label="Pilih foto pekerjaan" class="block w-full text-sm mt-2"></div><button type="submit" class="btn-pill btn-primary text-sm self-end">' + (j ? 'Perbarui Tugas' : 'Kirim Tugas') + '</button></form>'
        : j && (j.teks || j.link || j.foto.length) ? '<div class="flex flex-col gap-2" id="tg-foto-l">' + (j.teks ? '<p class="whitespace-pre-line rounded-xl bg-light-surface-low dark:bg-dark-surface-2 p-3">' + esc(j.teks) + '</p>' : '') + (/^https:\/\//.test(j.link) ? '<a href="' + esc(j.link) + '" target="_blank" rel="noopener" class="underline text-light-primary dark:text-dark-primary break-all">' + esc(j.link) + '</a>' : '') + j.foto.map(function (f) { return kotakFoto(f); }).join('') + '</div>' : !j ? '<p class="text-slate-500">Belum dikumpulkan.</p>' : '') + '</div>');
    if (!boleh) { var l = document.getElementById('tg-foto-l'); if (l) lihatFoto(x.IsiID, '', j.foto, l); return; }
    var g = document.getElementById('tg-foto'), f = document.getElementById('tg-form');
    var gb = function () {
      var hp = function (a, i) { return '<button type="button" data-buang="' + a + '" data-i="' + i + '" aria-label="Hapus foto" class="absolute top-1 right-1 w-9 h-9 rounded-full bg-slate-900/70 text-white flex items-center justify-center">' + ik('close') + '</button>'; };
      g.innerHTML = tetap.map(function (id, i) { return kotakFoto(id, hp('t', i)); }).join('') + baru.map(function (s, i) { return '<div class="relative"><img src="' + s + '" alt="Foto baru" class="w-full rounded-xl">' + hp('b', i) + '</div>'; }).join('');
      g.querySelectorAll('[data-buang]').forEach(function (b) { b.onclick = function () { (b.getAttribute('data-buang') === 't' ? tetap : baru).splice(Number(b.getAttribute('data-i')), 1); gb(); }; }); lihatFoto(x.IsiID, '', tetap, g);
    }; gb();
    document.getElementById('tg-file').onchange = async function () {
      var fs = Array.prototype.slice.call(this.files); this.value = '';
      for (var i = 0; i < fs.length; i++) { if (tetap.length + baru.length >= 4) { UI.toast('Maksimal 4 foto.', 'warning'); break; } if (!/^image\//.test(fs[i].type)) { UI.toast('Pilih berkas gambar.', 'error'); continue; } baru.push(await UI.readFileAsDataUrl(fs[i], { maxSide: 1400 })); } gb();
    };
    f.onsubmit = function (e) { e.preventDefault(); UI.withBusy(f.querySelector('[type=submit]'), function () { return simpan('lms.tugasKirim', { IsiID: x.IsiID, teks: f.teks.value, link: f.link.value, tetap: tetap, foto: baru }, true); }); };
  }

  /* ---------- 7. Guru: hasil kuis & penilaian tugas ---------- */
  async function hasil(x) {
    var r = await API.call('lms.hasil', { IsiID: x.IsiID }); if (!r || !r.success) { UI.toast((r && r.message) || 'Gagal memuat hasil.', 'error'); return; }
    var h = r.data, tugas = h.jenis === 'TUGAS', kls = ''; if (!hidup()) return;
    var STATUS = { Belum: 'Belum', Mengerjakan: 'Sedang dikerjakan', Selesai: 'Selesai', Dikumpulkan: 'Perlu dinilai', Dinilai: 'Sudah dinilai' };
    function lukis() {
      var kelas = []; h.rows.forEach(function (s) { if (kelas.indexOf(s.kelas) < 0) kelas.push(s.kelas); });
      var rows = h.rows.filter(function (s) { return !kls || s.kelas === kls; }), sudah = rows.filter(function (s) { return s.status !== 'Belum'; }), nl = rows.filter(function (s) { return s.nilai !== ''; });
      _akar.innerHTML = '<div class="flex flex-col gap-5"><div>' + kembali('Kembali ke bab') + '</div><section class="sirfal-card p-5"><div class="flex flex-wrap items-start justify-between gap-3 mb-3"><div class="min-w-0"><h2 class="font-title font-bold text-lg break-words">' + esc(h.judul) + '</h2><p class="text-xs text-slate-500">' + (tugas ? 'Mengumpulkan ' : 'Mengerjakan ') + sudah.length + ' dari ' + rows.length + ' siswa' + (nl.length ? ' • rata-rata nilai ' + (nl.reduce(function (a, s) { return a + s.nilai; }, 0) / nl.length).toFixed(1).replace('.', ',') : '') + '</p></div><div class="flex flex-wrap gap-2"><select id="hs-kelas" aria-label="Kelas" class="rounded-full border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm">' + opsi([['', 'Semua kelas']].concat(kelas.map(function (k) { return [k, k]; })), kls) + '</select><button type="button" id="hs-xlsx" class="btn-pill btn-mint text-xs">' + ik('table_view') + 'Excel</button></div></div>' +
        (rows.map(function (s) {
          return '<div class="py-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-3"><div class="flex-1 min-w-[180px]"><p class="text-sm font-bold text-slate-900 dark:text-white break-words">' + esc(s.nama) + '</p><p class="text-xs text-slate-500">' + esc([s.kelas, STATUS[s.status] || s.status, s.waktu ? tgl(s.waktu) : '', !tugas && s.coba ? 'percobaan ' + s.coba + ', benar terakhir ' + s.benar : ''].filter(Boolean).join(' • ')) + (s.telat ? ' • <span class="text-danger font-semibold">terlambat</span>' : '') + '</p>' + (!tugas && s.langgar && s.langgar.length ? '<p class="text-xs font-semibold text-danger">' + s.langgar.length + ' pelanggaran' + (s.oto ? ', dikumpulkan otomatis' : '') + ': ' + esc(rincianLanggar(s)) + '</p>' : '') + '</div>' +
            '<b class="font-title text-lg tabular-nums w-14 text-right">' + (s.nilai === '' ? '-' : String(s.nilai).replace('.', ',')) + '</b>' + (tugas ? '<button type="button" data-nilai="' + esc(s.id) + '" class="btn-pill ' + (s.status === 'Dikumpulkan' ? 'btn-primary' : 'btn-outline') + ' text-xs">' + (s.status === 'Belum' ? 'Beri nilai' : 'Periksa') + '</button>' : s.status !== 'Belum' ? '<button type="button" data-reset="' + esc(s.id) + '" class="btn-pill btn-outline text-xs">Ulangi dari awal</button>' : '') + '</div>';
        }).join('') || '<p class="text-sm text-slate-500 py-4">Belum ada siswa di kelas ini.</p>') + '</section></div>';
      document.getElementById('lm-kembali').onclick = function () { gambar(); };
      document.getElementById('hs-kelas').onchange = function () { kls = this.value; lukis(); };
      document.getElementById('hs-xlsx').onclick = function () { Exporter.exportExcel((tugas ? 'nilai-tugas-' : 'nilai-kuis-') + h.judul.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50), 'Nilai', rows.map(function (s, i) { return Object.assign({}, s, { no: i + 1, status: STATUS[s.status] || s.status, telat: s.telat ? 'Ya' : '', nLanggar: (s.langgar || []).length || '', rLanggar: rincianLanggar(s), oto: s.oto ? 'Ya' : '' }); }), [{ key: 'no', label: 'No' }, { key: 'nis', label: 'NIS' }, { key: 'nama', label: 'Nama Siswa' }, { key: 'kelas', label: 'Kelas' }, { key: 'status', label: 'Status' }, { key: 'nilai', label: 'Nilai' }, { key: 'telat', label: 'Terlambat' }].concat(tugas ? [{ key: 'catatan', label: 'Catatan' }] : [{ key: 'coba', label: 'Percobaan' }, { key: 'nLanggar', label: 'Pelanggaran' }, { key: 'rLanggar', label: 'Rincian Pelanggaran' }, { key: 'oto', label: 'Dikumpulkan Otomatis' }])); };
      _akar.querySelectorAll('[data-reset]').forEach(function (b) { b.onclick = async function () { var s = cari(h.rows, 'id', b.getAttribute('data-reset')); if (!confirm('Hapus hasil kuis ' + s.nama + ' (nilai ' + (s.nilai === '' ? '-' : s.nilai) + ') supaya bisa mengerjakan dari awal?')) return; var q = await API.call('lms.kuisReset', { IsiID: x.IsiID, SiswaID: s.id }); UI.toast(q.message, q.success ? 'success' : 'error'); if (q.success) segar(); }; });
      _akar.querySelectorAll('[data-nilai]').forEach(function (b) { b.onclick = function () { periksa(cari(h.rows, 'id', b.getAttribute('data-nilai'))); }; });
    }
    async function segar() { var q = await API.call('lms.hasil', { IsiID: x.IsiID }); if (q && q.success && hidup()) { h = q.data; lukis(); } }
    function periksa(s) {
      formulir(s.nama + ' (' + s.kelas + ')', '<div id="hs-kerja" class="flex flex-col gap-2 text-sm">' + (s.teks ? '<p class="whitespace-pre-line rounded-xl bg-light-surface-low dark:bg-dark-surface-2 p-3 break-words">' + esc(s.teks) + '</p>' : '') + (/^https:\/\//.test(s.link) ? '<a href="' + esc(s.link) + '" target="_blank" rel="noopener" class="underline text-light-primary dark:text-dark-primary break-all">' + esc(s.link) + '</a>' : '') + s.foto.map(function (f) { return kotakFoto(f); }).join('') + (!s.teks && !s.link && !s.foto.length ? '<p class="text-slate-500">Siswa belum mengumpulkan lewat aplikasi. Nilai tetap bisa diisi, misalnya untuk tugas di kertas.</p>' : '') + '</div>' +
        kolom('Nilai (0–100)', '<input name="Nilai" type="number" min="0" max="100" step="0.1" inputmode="decimal" value="' + s.nilai + '" class="' + INPUT + ' mt-1">', 'Kosongkan nilai supaya siswa bisa memperbaiki tugasnya.') + kolom('Catatan untuk siswa', '<textarea name="Catatan" rows="2" maxlength="500" class="' + INPUT + ' mt-1">' + esc(s.catatan) + '</textarea>'), 'Simpan Nilai', async function (f) {
          var q = await API.call('lms.nilai', { IsiID: x.IsiID, SiswaID: s.id, Nilai: f.Nilai.value, Catatan: f.Catatan.value }); UI.toast(q.message, q.success ? 'success' : 'error'); if (q.success) { UI.closeModal(); await segar(); }
        });
      lihatFoto(x.IsiID, s.id, s.foto, document.getElementById('hs-kerja'));
    }
    lukis(); global.scrollTo(0, 0);
  }

  global.LmsView = { render: render };
})(window);
