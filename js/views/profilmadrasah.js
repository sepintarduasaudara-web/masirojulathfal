/**
 * profilmadrasah.js — v1.26.0 Menu Profil Madrasah
 * Data dari menu lain tampil otomatis; yang belum ada di aplikasi diisi lewat formulir.
 * Satu susunan dokumen (susun) dipakai untuk tampilan, PDF, PowerPoint, Word, dan Excel, jadi isinya selalu sama.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm', LABEL = 'text-xs font-semibold text-slate-600 dark:text-slate-300';
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var BAGIAN = [['identitas', 'Identitas & Legalitas', 'badge'], ['visi', 'Visi, Misi, dan Tujuan', 'flag'], ['sejarah', 'Sejarah Singkat', 'history_edu'], ['struktur', 'Struktur Organisasi & SDM', 'account_tree'], ['data', 'Data Peserta Didik & Guru', 'groups'], ['sarana', 'Sarana & Prasarana', 'domain'], ['kegiatan', 'Kegiatan Ekstrakurikuler & Prestasi', 'emoji_events']];
  var RUANG = ['Ruang Kelas', 'Ruang Kepala Madrasah', 'Ruang Guru', 'Ruang Tata Usaha', 'Perpustakaan', 'Laboratorium IPA', 'Laboratorium Komputer', 'Masjid / Musala', 'UKS', 'Ruang OSIS', 'Toilet', 'Lapangan Olahraga', 'Kantin', 'Asrama'];
  var ALAT = ['Komputer / Laptop', 'Proyektor', 'Printer', 'Meja Siswa', 'Kursi Siswa', 'Papan Tulis', 'Buku Pelajaran'];

  /* Isian: [kunci, label, tipe, petunjuk] ; tipe: '' | date | area | pilih:a|b */
  var FORM = {
    identitas: { teks: [['nama', 'Nama madrasah'], ['status', 'Status', 'pilih:Swasta|Negeri'], ['nsm', 'NSM'], ['npsn', 'NPSN'], ['akreditasi', 'Akreditasi'], ['skAkreditasi', 'Nomor SK akreditasi'], ['tglAkreditasi', 'Tanggal SK akreditasi', 'date'], ['skPendirian', 'Nomor SK / piagam pendirian'], ['tglPendirian', 'Tanggal pendirian', 'date'], ['skOperasional', 'Nomor izin operasional'], ['tglOperasional', 'Tanggal izin operasional', 'date'],
      ['yayasan', 'Nama yayasan'], ['akta', 'Akta notaris yayasan'], ['kemenkumham', 'SK Kemenkumham'], ['npwp', 'NPWP'], ['alamat', 'Alamat', 'lebar'], ['desa', 'Desa / kelurahan'], ['kecamatan', 'Kecamatan'], ['kabupaten', 'Kabupaten / kota'], ['provinsi', 'Provinsi'], ['kodePos', 'Kode pos'], ['telepon', 'Telepon'], ['email', 'Email'], ['website', 'Website'], ['kepala', 'Kepala madrasah'], ['nipKepala', 'NIP / NPK kepala madrasah'], ['kurikulum', 'Kurikulum'], ['waktuBelajar', 'Waktu belajar']] },
    visi: { teks: [['visi', 'Visi', 'area'], ['misi', 'Misi', 'area', 'Satu misi per baris'], ['tujuan', 'Tujuan', 'area', 'Satu tujuan per baris'], ['motto', 'Motto', 'lebar']] },
    sejarah: { teks: [['tahunBerdiri', 'Tahun berdiri'], ['pendiri', 'Pendiri'], ['isi', 'Sejarah singkat', 'area', 'Tulis cerita berdirinya madrasah sampai sekarang. Pisahkan paragraf dengan baris kosong.', 12]], daftar: [['kepala', 'Kepala madrasah dari masa ke masa', [['nama', 'Nama', 5], ['periode', 'Periode', 3], ['keterangan', 'Keterangan', 3]]]] },
    struktur: { teks: [['ketuaYayasan', 'Ketua yayasan'], ['ketuaKomite', 'Ketua komite madrasah'], ['kepalaTU', 'Kepala tata usaha'], ['catatan', 'Catatan', 'area']], daftar: [['pendidikan', 'Pendidikan terakhir guru & staf (jumlah orang)', [['jenjang', 'Jenjang', 4], ['tetap', 'Guru tetap', 2, 1], ['tidakTetap', 'Guru tidak tetap', 3, 1], ['staf', 'Staf', 2, 1]], ['S3', 'S2', 'S1 / D4', 'D3', 'SMA / sederajat']]] },
    data: { teks: [['catatan', 'Catatan', 'area']], daftar: [['riwayat', 'Perkembangan siswa per tahun pelajaran', [['tahun', 'Tahun pelajaran', 3], ['laki', 'Laki-laki', 2, 1], ['perempuan', 'Perempuan', 2, 1], ['rombel', 'Rombel', 2, 1], ['lulusan', 'Lulusan', 2, 1]]]] },
    sarana: { teks: [['statusTanah', 'Status tanah', '', 'Contoh: wakaf, hak milik yayasan'], ['luasTanah', 'Luas tanah (m²)'], ['luasBangunan', 'Luas bangunan (m²)'], ['listrik', 'Daya listrik'], ['internet', 'Internet'], ['air', 'Sumber air'], ['catatan', 'Catatan', 'area']],
      daftar: [['ruang', 'Ruang & bangunan', [['nama', 'Nama ruang', 3], ['jumlah', 'Jumlah', 1, 1], ['baik', 'Baik', 1, 1], ['ringan', 'Rusak ringan', 2, 1], ['berat', 'Rusak berat', 2, 1], ['keterangan', 'Keterangan', 2]], RUANG], ['alat', 'Peralatan & perlengkapan', [['nama', 'Nama barang', 3], ['jumlah', 'Jumlah', 1, 1], ['baik', 'Baik', 1, 1], ['ringan', 'Rusak ringan', 2, 1], ['berat', 'Rusak berat', 2, 1], ['keterangan', 'Keterangan', 2]], ALAT]] },
    kegiatan: { teks: [['catatan', 'Catatan', 'area']], daftar: [['prestasi', 'Prestasi', [['tahun', 'Tahun', 1], ['nama', 'Nama lomba / prestasi', 3], ['bidang', 'Bidang', 2], ['tingkat', 'Tingkat', 2], ['peringkat', 'Peringkat', 1], ['peraih', 'Peraih', 2]]], ['program', 'Program unggulan & pembiasaan', [['nama', 'Nama program', 4], ['waktu', 'Waktu', 3], ['keterangan', 'Keterangan', 4]]]] }
  };
  var _d = null;

  function tgl(v) { var m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Number(m[3]) + ' ' + BLN[Number(m[2]) - 1] + ' ' + m[1] : String(v || ''); }
  function M(b, k) { return ((_d.manual[b] || {})[k]) || ''; }
  function daftar(b, k) { var a = (_d.manual[b] || {})[k]; return Array.isArray(a) ? a : []; }
  function otomatis(b, k) { return ((_d.otomatis[b] || {})[k]) || ''; }
  function nilai(b, k) { return M(b, k) || otomatis(b, k); }
  function barisTeks(t) { return String(t || '').split('\n').map(function (x) { return x.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim(); }).filter(Boolean); }
  function jumlah(arr, k) { return arr.reduce(function (a, r) { return a + (Number(r[k]) || 0); }, 0); }

  /* ------------------------- SUSUNAN DOKUMEN ------------------------- */
  function susun() {
    var o = _d.otomatis, I = function (k, l, f) { return [l, f ? f(nilai('identitas', k)) : nilai('identitas', k)]; };
    var kv = function (judul, rows, asal) { return { jenis: 'kv', judul: judul, rows: rows, asal: asal }; };
    var tabel = function (judul, kolom, rows, x) { return Object.assign({ jenis: 'tabel', judul: judul, kolom: kolom, rows: rows }, x || {}); };
    var cari = function (kode) { return o.guru.filter(function (g) { return g.kode === kode; }).map(function (g) { return g.nama; }).join(', '); };
    var kon = function (judul, k, asalKosong) { return tabel(judul, [['nama', 'Nama', 'l'], ['jumlah', 'Jumlah'], ['baik', 'Baik'], ['ringan', 'Rusak ringan'], ['berat', 'Rusak berat'], ['keterangan', 'Keterangan', 'l']], daftar('sarana', k), { kosong: asalKosong }); };
    var kls = o.kelas.filter(function (k) { return k.jumlah > 0 || k.wali; }), wali = o.guru.filter(function (g) { return g.wali; }).length;
    var bagan = [
      [['Ketua Yayasan', M('struktur', 'ketuaYayasan')], ['Ketua Komite', M('struktur', 'ketuaKomite')]],
      [['Kepala Madrasah', nilai('identitas', 'kepala') || cari('KEPALA_MADRASAH')]],
      [['Kepala Tata Usaha', M('struktur', 'kepalaTU')], ['Waka Kurikulum', cari('WAKA_KURIKULUM')], ['Waka Kesiswaan', cari('WAKA_KESISWAAN')], ['Bendahara', cari('BENDAHARA')]],
      [['Pembina OSIS', cari('PEMBINA_OSIS')], ['Wali Kelas', wali ? wali + ' orang' : ''], ['Dewan Guru dan Staf', o.guru.length + ' orang']],
      [['Peserta Didik', Number(o.siswa.jumlah).toLocaleString('id-ID') + ' siswa']]
    ].map(function (l, i) { return l.filter(function (x) { return x[1] || i === 1; }); }).filter(function (l) { return l.length; });
    var t = [
      { id: 'identitas', blok: [
        kv('Identitas madrasah', [I('nama', 'Nama madrasah'), I('status', 'Status'), I('nsm', 'NSM'), I('npsn', 'NPSN'), I('akreditasi', 'Akreditasi'), I('kepala', 'Kepala madrasah'), I('nipKepala', 'NIP / NPK'), I('kurikulum', 'Kurikulum'), I('waktuBelajar', 'Waktu belajar')], 'Pengaturan Landing Page dan Data Guru'),
        kv('Legalitas', [I('skAkreditasi', 'SK akreditasi'), I('tglAkreditasi', 'Tanggal SK akreditasi', tgl), I('skPendirian', 'SK / piagam pendirian'), I('tglPendirian', 'Tanggal pendirian', tgl), I('skOperasional', 'Izin operasional'), I('tglOperasional', 'Tanggal izin operasional', tgl), I('yayasan', 'Yayasan penyelenggara'), I('akta', 'Akta notaris'), I('kemenkumham', 'SK Kemenkumham'), I('npwp', 'NPWP')]),
        kv('Alamat dan kontak', [I('alamat', 'Alamat'), I('desa', 'Desa / kelurahan'), I('kecamatan', 'Kecamatan'), I('kabupaten', 'Kabupaten / kota'), I('provinsi', 'Provinsi'), I('kodePos', 'Kode pos'), I('telepon', 'Telepon'), I('email', 'Email'), I('website', 'Website')], 'Pengaturan Landing Page')] },
      { id: 'visi', blok: [{ jenis: 'teks', judul: 'Visi', teks: nilai('visi', 'visi'), asal: M('visi', 'visi') ? '' : 'Pengaturan Landing Page' }, { jenis: 'daftar', judul: 'Misi', items: barisTeks(M('visi', 'misi')) }, { jenis: 'daftar', judul: 'Tujuan', items: barisTeks(M('visi', 'tujuan')) }, { jenis: 'teks', judul: 'Motto', teks: M('visi', 'motto') }] },
      { id: 'sejarah', blok: [kv('Pendirian', [['Tahun berdiri', M('sejarah', 'tahunBerdiri')], ['Pendiri', M('sejarah', 'pendiri')]]), { jenis: 'teks', judul: 'Sejarah singkat', teks: M('sejarah', 'isi') }, tabel('Kepala madrasah dari masa ke masa', [['no', 'No'], ['nama', 'Nama', 'l'], ['periode', 'Periode', 'l'], ['keterangan', 'Keterangan', 'l']], daftar('sejarah', 'kepala').map(function (r, i) { return Object.assign({ no: i + 1 }, r); }))] },
      { id: 'struktur', blok: [{ jenis: 'bagan', judul: 'Struktur organisasi', tingkat: bagan, asal: 'Data Guru dan Data Siswa' },
        kv('Ringkasan SDM', [['Jumlah guru dan staf aktif', String(o.guru.length)], ['Memiliki NUPTK', String(o.nuptk)], ['Wali kelas', String(wali)]], 'Data Guru'),
        tabel('Pendidikan terakhir', [['jenjang', 'Jenjang', 'l'], ['tetap', 'Guru tetap'], ['tidakTetap', 'Guru tidak tetap'], ['staf', 'Staf']], daftar('struktur', 'pendidikan')),
        tabel('Pengurus inti OSIS ' + o.osis.periode, [['jabatan', 'Jabatan', 'l'], ['nama', 'Nama', 'l'], ['kelas', 'Kelas']], o.osis.pengurus, { asal: 'OSIS' }), { jenis: 'teks', judul: 'Catatan', teks: M('struktur', 'catatan'), opsional: true }] },
      { id: 'data', blok: [
        kv('Ringkasan', [['Tahun pelajaran', o.tahunPelajaran], ['Jumlah siswa aktif', Number(o.siswa.jumlah).toLocaleString('id-ID') + ' (laki-laki ' + o.siswa.laki + ', perempuan ' + o.siswa.perempuan + ')'], ['Jumlah rombongan belajar', String(kls.length)], ['Jumlah mata pelajaran', String(o.mapel)], ['Jumlah guru dan staf', String(o.guru.length)]], 'Data Siswa, Kelas, dan Guru'),
        tabel('Siswa per kelas', [['kelas', 'Kelas', 'l'], ['wali', 'Wali kelas', 'l'], ['laki', 'Laki-laki'], ['perempuan', 'Perempuan'], ['jumlah', 'Jumlah']], kls, { asal: 'Data Siswa dan Kelas', grafik: true, foot: { kelas: 'Jumlah', laki: jumlah(kls, 'laki'), perempuan: jumlah(kls, 'perempuan'), jumlah: jumlah(kls, 'jumlah') } }),
        tabel('Perkembangan siswa', [['tahun', 'Tahun pelajaran', 'l'], ['laki', 'Laki-laki'], ['perempuan', 'Perempuan'], ['total', 'Jumlah'], ['rombel', 'Rombel'], ['lulusan', 'Lulusan']], daftar('data', 'riwayat').map(function (r) { return Object.assign({ total: (Number(r.laki) || 0) + (Number(r.perempuan) || 0) }, r); })),
        tabel('Daftar guru dan staf', [['no', 'No'], ['nama', 'Nama', 'l'], ['tugas', 'Jabatan', 'l'], ['mapel', 'Mata pelajaran', 'l'], ['wali', 'Wali kelas']], o.guru.map(function (g, i) { return { no: i + 1, nama: g.nama, tugas: [g.jabatan, g.tambahan].filter(function (x, n, a) { return x && a.indexOf(x) === n; }).join(', '), mapel: g.mapel, wali: g.wali }; }), { asal: 'Data Guru' }), { jenis: 'teks', judul: 'Catatan', teks: M('data', 'catatan'), opsional: true }] },
      { id: 'sarana', blok: [kv('Lahan dan utilitas', [['Status tanah', M('sarana', 'statusTanah')], ['Luas tanah', M('sarana', 'luasTanah') ? M('sarana', 'luasTanah') + ' m²' : ''], ['Luas bangunan', M('sarana', 'luasBangunan') ? M('sarana', 'luasBangunan') + ' m²' : ''], ['Daya listrik', M('sarana', 'listrik')], ['Internet', M('sarana', 'internet')], ['Sumber air', M('sarana', 'air')]]), kon('Ruang dan bangunan', 'ruang'), kon('Peralatan dan perlengkapan', 'alat'), { jenis: 'teks', judul: 'Catatan', teks: M('sarana', 'catatan'), opsional: true }] },
      { id: 'kegiatan', blok: [tabel('Ekstrakurikuler', [['nama', 'Nama', 'l'], ['kategori', 'Kategori', 'l'], ['pembina', 'Pembina', 'l'], ['jadwal', 'Jadwal', 'l'], ['anggota', 'Anggota']], o.ekskul, { asal: 'Ekstrakurikuler' }),
        tabel('Prestasi', [['tahun', 'Tahun'], ['nama', 'Lomba / prestasi', 'l'], ['bidang', 'Bidang', 'l'], ['tingkat', 'Tingkat', 'l'], ['peringkat', 'Peringkat', 'l'], ['peraih', 'Peraih', 'l']], daftar('kegiatan', 'prestasi')),
        tabel('Program unggulan dan pembiasaan', [['nama', 'Program', 'l'], ['waktu', 'Waktu', 'l'], ['keterangan', 'Keterangan', 'l']], daftar('kegiatan', 'program')),
        tabel('Peringkat 1 kelas' + (o.juara ? ', ' + o.juara.periode : ''), [['kelas', 'Kelas'], ['nama', 'Nama siswa', 'l']], o.juara ? o.juara.daftar : [], { asal: 'Juara Kelas', opsional: true }),
        kv('Program kerja OSIS ' + o.osis.periode, [['Jumlah program', String(o.osis.proker)], ['Sudah terlaksana', String(o.osis.terlaksana)]], 'OSIS'),
        tabel('Dokumentasi kegiatan terbaru', [['nama', 'Kegiatan', 'l'], ['waktu', 'Tanggal', 'l'], ['tempat', 'Tempat', 'l']], o.dokumentasi.map(function (x) { return { nama: x.nama, waktu: tgl(x.tanggal), tempat: x.tempat }; }), { asal: 'OSIS', opsional: true }), { jenis: 'teks', judul: 'Catatan', teks: M('kegiatan', 'catatan'), opsional: true }] }
    ];
    t.forEach(function (s, i) { s.judul = BAGIAN[i][1]; s.ikon = BAGIAN[i][2]; });
    return t;
  }
  function kosong(b) { return b.jenis === 'kv' ? !b.rows.some(function (r) { return r[1]; }) : b.jenis === 'teks' ? !b.teks : b.jenis === 'daftar' ? !b.items.length : b.jenis === 'bagan' ? !b.tingkat.length : !b.rows.length; }
  /** Untuk ekspor: hanya isian yang terisi, tanpa baris kosong */
  function siapEkspor() {
    return susun().map(function (s) { return Object.assign({}, s, { blok: s.blok.filter(function (b) { return !kosong(b); }).map(function (b) { return b.jenis === 'kv' ? Object.assign({}, b, { rows: b.rows.filter(function (r) { return r[1]; }) }) : b; }) }); }).filter(function (s) { return s.blok.length; });
  }
  function kelengkapan(s) {
    var n = 0, ada = 0;
    s.blok.forEach(function (b) { if (b.opsional) return; if (b.jenis === 'kv') b.rows.forEach(function (r) { n++; if (r[1]) ada++; }); else { n++; if (!kosong(b)) ada++; } });
    return n ? Math.round(ada / n * 100) : 100;
  }

  /* ------------------------- TAMPILAN ------------------------- */
  function render(main, sub) {
    var tabs = Auth.subTabs('profil_madrasah'), aktif = tabs.some(function (t) { return t.id === sub; }) ? sub : (tabs[0] || {}).id;
    main.innerHTML = '<div id="pm" class="flex flex-col gap-5 view-enter"><div class="sirfal-card p-6 text-sm text-slate-500">Memuat profil madrasah...</div></div>';
    API.call('profilMad.data', {}, { force: true }).then(function (res) {
      var el = document.getElementById('pm'); if (!el) return;
      if (!res || !res.success) { el.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat profil madrasah.') + '</div>'; return; }
      _d = res.data; if (aktif === 'ekspor') halamanEkspor(el); else halaman(el, aktif);
    });
  }
  function halaman(el, id) {
    var s = susun().filter(function (x) { return x.id === id; })[0], p = kelengkapan(s), m = _d.manual[id] || {};
    el.innerHTML = '<section class="g3-panggung"><div class="flex flex-wrap items-center justify-between gap-4"><div class="flex items-center gap-4 min-w-0"><span class="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-3xl">' + s.ikon + '</span></span><div class="min-w-0"><h2 class="font-headline font-bold text-xl sm:text-2xl leading-tight">' + esc(s.judul) + '</h2><p class="text-sm text-emerald-100">' + p + '% terisi' + (m.diubahPada ? '. Diubah ' + tgl(m.diubahPada) + (m.diubahOleh ? ' oleh ' + esc(m.diubahOleh) : '') : '') + '.</p></div></div>' +
        '<div class="flex flex-wrap gap-2"><button type="button" id="pm-ubah" class="btn-pill bg-white text-light-primary text-sm"><span class="material-symbols-outlined text-base">edit</span>Lengkapi Data</button><button type="button" id="pm-ekspor" class="btn-pill bg-white/15 text-white text-sm hover:bg-white/25"><span class="material-symbols-outlined text-base">download</span>Ekspor</button></div></div>' +
        '<div class="h-2 rounded-full bg-white/15 mt-4 overflow-hidden" role="progressbar" aria-valuenow="' + p + '" aria-valuemin="0" aria-valuemax="100" aria-label="Kelengkapan data"><div class="h-full rounded-full bg-[#F5C518]" style="width:' + p + '%"></div></div></section>' +
      s.blok.filter(function (b) { return !(b.opsional && kosong(b)); }).map(blokHtml).join('');
    Grafik3D.hidupkan(el);
    document.getElementById('pm-ubah').onclick = function () { formulir(el, id); };
    document.getElementById('pm-ekspor').onclick = function () { App.navigate('app/profil_madrasah/ekspor'); };
  }
  function blokHtml(b) {
    var isi, belum = '<span class="text-slate-400 dark:text-slate-500 font-normal">Belum diisi</span>';
    if (b.jenis === 'kv') isi = '<dl class="grid grid-cols-1 lg:grid-cols-2 gap-x-10">' + b.rows.map(function (r) { return '<div class="flex gap-3 py-2.5 border-b border-slate-100 dark:border-white/5 text-sm"><dt class="w-40 shrink-0 text-slate-500 dark:text-slate-400">' + esc(r[0]) + '</dt><dd class="font-semibold min-w-0 break-words">' + (r[1] ? esc(r[1]) : belum) + '</dd></div>'; }).join('') + '</dl>';
    else if (b.jenis === 'teks') isi = b.teks ? String(b.teks).split(/\n\s*\n/).map(function (t) { return '<p class="text-[15px] leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line max-w-[75ch]">' + esc(t) + '</p>'; }).join('') : '<p class="text-sm">' + belum + '</p>';
    else if (b.jenis === 'daftar') isi = b.items.length ? '<ol class="list-decimal pl-5 flex flex-col gap-1.5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200 max-w-[75ch]">' + b.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' : '<p class="text-sm">' + belum + '</p>';
    else if (b.jenis === 'bagan') isi = '<div class="overflow-x-auto"><div class="min-w-[620px] flex flex-col items-center py-1">' + b.tingkat.map(function (l, i) { return (i ? '<div class="w-0.5 h-5 bg-emerald-700/40 dark:bg-emerald-300/40"></div>' : '') + '<div class="flex justify-center gap-3">' + l.map(function (x) { return '<div class="min-w-[140px] max-w-[190px] rounded-2xl px-4 py-3 text-center border ' + (x[0] === 'Kepala Madrasah' ? 'bg-light-primary text-white border-light-primary' : 'bg-white dark:bg-dark-surface-2 border-emerald-200 dark:border-white/10') + '" style="box-shadow:0 4px 0 rgba(20,83,45,.18)"><p class="text-[11px] font-semibold ' + (x[0] === 'Kepala Madrasah' ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400') + '">' + esc(x[0]) + '</p><p class="text-sm font-bold leading-snug mt-0.5">' + (x[1] ? esc(x[1]) : 'Belum diisi') + '</p></div>'; }).join('') + '</div>'; }).join('') + '</div></div>';
    else {
      isi = b.rows.length ? (b.grafik ? '<div class="mb-3"><div>' + Grafik3D.batang(b.rows.map(function (r) { return r.kelas; }), [{ nama: 'Laki-laki', warna: '#2563EB', nilai: b.rows.map(function (r) { return r.laki; }) }, { nama: 'Perempuan', warna: '#C2700C', nilai: b.rows.map(function (r) { return r.perempuan; }) }], { lebar: Math.max(620, b.rows.length * 74), tinggi: 230, angka: String, ringkas: String, format: function (v) { return v + ' siswa'; }, label: 'Siswa per kelas' }) + '</div></div>' : '') +
        UI.responsiveTable(b.foot ? b.rows.concat([Object.assign({ _jumlah: 1 }, b.foot)]) : b.rows, b.kolom.map(function (k, i) { return { key: k[0], label: k[1], bold: k[0] === 'nama' || (i === 0 && k[2] === 'l'), render: function (r) { var v = r[k[0]]; v = v === undefined || v === null || v === '' ? (r._jumlah ? '' : '-') : esc(v); return r._jumlah ? '<b>' + v + '</b>' : v; } }; }), { limit: 200 }) : '<p class="text-sm">' + belum + '</p>';
    }
    return '<section class="sirfal-card p-5 sm:p-6 flex flex-col gap-3"><div class="flex flex-wrap items-baseline justify-between gap-2"><h3 class="font-title font-bold text-lg">' + esc(b.judul) + '</h3>' + (b.asal ? '<p class="text-[11px] text-slate-500 dark:text-slate-400">Otomatis dari ' + esc(b.asal) + '</p>' : '') + '</div>' + isi + '</section>';
  }

  /* ------------------------- FORMULIR ------------------------- */
  function formulir(el, id) {
    var def = FORM[id], m = _d.manual[id] || {}, judul = BAGIAN.filter(function (b) { return b[0] === id; })[0][1];
    var isian = function (f) {
      var k = f[0], t = f[2] || '', v = m[k] || '', auto = otomatis(id, k), lebar = t === 'area' || t === 'lebar' ? 'sm:col-span-2' : '', c;
      if (t === 'area') c = '<textarea name="' + k + '" rows="' + (f[4] || 5) + '" class="' + INPUT + ' leading-relaxed" placeholder="' + esc(auto || f[3] || '') + '">' + esc(v) + '</textarea>';
      else if (t.indexOf('pilih:') === 0) c = '<select name="' + k + '" class="' + INPUT + '"><option value="">Pilih</option>' + t.slice(6).split('|').map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>';
      else c = '<input name="' + k + '" ' + (t === 'date' ? 'type="date"' : '') + ' value="' + esc(v) + '" maxlength="300" class="' + INPUT + '" placeholder="' + esc(auto || f[3] || '') + '">';
      return '<label class="flex flex-col gap-1 ' + lebar + '"><span class="' + LABEL + '">' + esc(f[1]) + (auto && !v ? ' <span class="font-normal text-slate-500 dark:text-slate-400">(sudah terisi otomatis, isi bila ingin mengganti)</span>' : t === 'area' && f[3] ? ' <span class="font-normal text-slate-500 dark:text-slate-400">(' + esc(f[3]) + ')</span>' : '') + '</span>' + c + '</label>';
    };
    el.innerHTML = '<form id="pm-f" class="sirfal-card p-5 sm:p-6 flex flex-col gap-6"><div><h2 class="font-headline font-bold text-xl">' + esc(judul) + '</h2><p class="text-sm text-slate-500 dark:text-slate-400">Isi yang tersedia saja. Bagian yang kosong tidak ikut dicetak.</p></div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' + def.teks.map(isian).join('') + '</div>' +
      (def.daftar || []).map(function (t) { return '<fieldset class="flex flex-col gap-2 min-w-0"><div class="flex flex-wrap items-center justify-between gap-2"><legend class="font-title font-bold text-base float-left">' + esc(t[1]) + '</legend><div class="flex gap-3">' + (t[3] ? '<button type="button" data-contoh="' + t[0] + '" class="text-xs font-semibold text-light-primary dark:text-dark-primary underline min-h-[36px]">Isi nama umum</button>' : '') + '<button type="button" data-tambah="' + t[0] + '" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">add</span>Tambah baris</button></div></div>' +
        '<div class="hidden sm:grid grid-cols-12 gap-1.5 px-1">' + t[2].map(function (k) { return '<span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400" style="grid-column:span ' + k[2] + '">' + esc(k[1]) + '</span>'; }).join('') + '</div><div data-daftar="' + t[0] + '" class="flex flex-col gap-2 sm:gap-1.5"></div></fieldset>'; }).join('') +
      '<div class="flex flex-wrap justify-end gap-2 sticky bottom-20 md:bottom-4"><button type="button" id="pm-batal" class="btn-pill btn-outline text-sm bg-white dark:bg-dark-surface">Batal</button><button type="submit" class="btn-pill btn-primary text-sm shadow-lg"><span class="material-symbols-outlined text-base">save</span>Simpan</button></div></form>';
    var f = document.getElementById('pm-f');
    var kolom = {}; (def.daftar || []).forEach(function (t) { kolom[t[0]] = t; });
    var tambah = function (n, r) {
      var b = document.createElement('div'); b.className = 'pm-baris grid grid-cols-2 sm:grid-cols-12 gap-1.5 rounded-xl p-2 sm:p-0 bg-light-surface-low dark:bg-white/5 sm:bg-transparent';
      b.innerHTML = kolom[n][2].map(function (k, i) { return '<label class="flex flex-col gap-0.5 min-w-0 ' + (i === 0 ? 'col-span-2' : '') + '" style="--s:' + k[2] + '"><span class="sm:hidden text-[11px] font-semibold text-slate-500 dark:text-slate-400">' + esc(k[1]) + '</span><input data-k="' + k[0] + '" aria-label="' + esc(k[1]) + '" maxlength="200" ' + (k[3] ? 'inputmode="numeric"' : '') + ' value="' + esc((r || {})[k[0]] || '') + '" class="' + INPUT + ' px-2.5"></label>'; }).join('') + '<button type="button" aria-label="Hapus baris" class="text-danger flex items-center justify-center min-h-[36px]"><span class="material-symbols-outlined text-lg">delete</span></button>';
      b.querySelector('button').onclick = function () { b.remove(); };
      f.querySelector('[data-daftar="' + n + '"]').appendChild(b); return b;
    };
    var bacaDaftar = function (n) { return [].map.call(f.querySelectorAll('[data-daftar="' + n + '"] .pm-baris'), function (b) { var o = {}; b.querySelectorAll('[data-k]').forEach(function (i) { o[i.getAttribute('data-k')] = i.value.trim(); }); return o; }); };
    Object.keys(kolom).forEach(function (n) { var a = Array.isArray(m[n]) ? m[n] : []; a.forEach(function (r) { tambah(n, r); }); if (!a.length && !kolom[n][3]) tambah(n); });
    f.querySelectorAll('[data-tambah]').forEach(function (b) { b.onclick = function () { tambah(b.getAttribute('data-tambah')).querySelector('input').focus(); }; });
    f.querySelectorAll('[data-contoh]').forEach(function (b) { b.onclick = function () { var n = b.getAttribute('data-contoh'), k = kolom[n][2][0][0], ada = bacaDaftar(n).map(function (r) { return r[k].toLowerCase(); }); kolom[n][3].forEach(function (x) { if (ada.indexOf(x.toLowerCase()) < 0) { var o = {}; o[k] = x; tambah(n, o); } }); }; });
    document.getElementById('pm-batal').onclick = function () { halaman(el, id); };
    f.onsubmit = function (e) {
      e.preventDefault(); var isi = {};
      def.teks.forEach(function (t) { isi[t[0]] = f.elements[t[0]].value; });
      // baris yang hanya berisi nama umum (tanpa angka) tidak ikut disimpan
      Object.keys(kolom).forEach(function (n) { var k0 = kolom[n][2][0][0]; isi[n] = bacaDaftar(n).filter(function (r) { return kolom[n][3] ? Object.keys(r).some(function (k) { return k !== k0 && r[k]; }) : true; }); });
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('profilMad.save', { bagian: id, isi: isi }); UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { _d.manual[id] = res.data; halaman(el, id); global.scrollTo(0, 0); }
      });
    };
    global.scrollTo(0, 0);
  }

  /* ------------------------- EKSPOR ------------------------- */
  function halamanEkspor(el) {
    var s = susun(), rata = Math.round(s.reduce(function (a, x) { return a + kelengkapan(x); }, 0) / s.length);
    var pil = [['pdf', 'PDF', 'picture_as_pdf', 'Siap cetak, dengan sampul dan nomor halaman'], ['ppt', 'PowerPoint', 'co_present', 'Slide presentasi yang bisa diedit'], ['doc', 'Word', 'description', 'Dokumen yang bisa diedit'], ['xls', 'Excel', 'table_view', 'Satu lembar untuk setiap bagian']];
    el.innerHTML = '<section class="g3-panggung"><h2 class="font-headline font-bold text-xl sm:text-2xl">Ekspor Profil Madrasah</h2><p class="text-sm text-emerald-100">Kelengkapan data ' + rata + '%. Bagian yang belum diisi tidak ikut dicetak.</p><div class="g3-rak">' + pil.map(function (p) { return '<button type="button" data-eks="' + p[0] + '" class="g3-kartu"><span class="material-symbols-outlined text-4xl text-light-primary dark:text-dark-primary mb-1">' + p[2] + '</span><span class="font-bold text-lg">' + p[1] + '</span><span class="g3-ket">' + p[3] + '</span></button>'; }).join('') + '</div></section>' +
      '<section class="sirfal-card p-5 sm:p-6 flex flex-col gap-1"><h3 class="font-title font-bold text-lg mb-1">Kelengkapan setiap bagian</h3>' + s.map(function (x) { var p = kelengkapan(x); return '<a href="#app/profil_madrasah/' + x.id + '" class="flex items-center gap-3 py-3 border-b border-slate-100 dark:border-white/5 last:border-0 text-sm hover:text-light-primary"><span class="material-symbols-outlined text-xl text-light-primary dark:text-dark-primary">' + x.ikon + '</span><span class="flex-1 min-w-0 font-semibold">' + esc(x.judul) + '</span><span class="w-20 sm:w-40 h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden"><span class="block h-full rounded-full bg-[#16a34a]" style="width:' + p + '%"></span></span><b class="w-11 text-right tabular-nums">' + p + '%</b></a>'; }).join('') + '</section>';
    Grafik3D.hidupkan(el);
    var fn = { pdf: eksporPdf, ppt: eksporPpt, doc: eksporWord, xls: eksporExcel };
    el.querySelectorAll('[data-eks]').forEach(function (b) { b.onclick = function () { UI.withBusy(b, async function () { try { if (await fn[b.getAttribute('data-eks')]()) UI.toast('Profil Madrasah berhasil diunduh.', 'success'); } catch (e) { if (global.console) console.error(e); UI.toast('Ekspor gagal: ' + e.message, 'error'); } }); }; });
  }
  function kepala() { return { nama: String(nilai('identitas', 'nama') || 'Madrasah'), alamat: [nilai('identitas', 'alamat')].filter(Boolean).join(', '), tahun: _d.otomatis.tahunPelajaran, kepala: nilai('identitas', 'kepala'), nip: nilai('identitas', 'nipKepala') }; }
  function gagalLib(n) { UI.toast('Pustaka ' + n + ' gagal dimuat. Periksa koneksi internet lalu coba lagi.', 'error'); return false; }
  function sel(r, k) { var v = r[k[0]]; return v === undefined || v === null || v === '' ? '-' : String(v); }
  function namaBerkas(x) { return 'Profil-' + kepala().nama.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.' + x; }

  async function eksporPdf() {
    if (!(await MuatLib.pdf())) return gagalLib('PDF');
    var k = kepala(), logo = await Exporter.logoDataUrl(), doc = new global.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 210, H = 297, MG = 18, L = W - MG * 2, y;
    var hijau = [20, 83, 45], kuning = [245, 197, 24];
    // Sampul
    doc.setFillColor(20, 83, 45); doc.rect(0, 0, W, 178, 'F'); doc.setFillColor(245, 197, 24); doc.rect(0, 178, W, 3, 'F');
    doc.setFillColor(255, 255, 255); doc.roundedRect(W / 2 - 24, 36, 48, 48, 7, 7, 'F'); if (logo) try { doc.addImage(logo, 'PNG', W / 2 - 20, 40, 40, 40); } catch (e) {}
    doc.setTextColor(245, 197, 24); doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text('PROFIL MADRASAH', W / 2, 108, { align: 'center' });
    doc.setTextColor(255); doc.setFontSize(27); var jn = doc.splitTextToSize(k.nama.toUpperCase(), 170); doc.text(jn, W / 2, 123, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(13); if (k.tahun) doc.text('Tahun Pelajaran ' + k.tahun, W / 2, 126 + jn.length * 11, { align: 'center' });
    doc.setTextColor(60); doc.setFontSize(11); if (k.alamat) doc.text(doc.splitTextToSize(k.alamat, 150), W / 2, 200, { align: 'center' });
    var kontak = [nilai('identitas', 'telepon'), nilai('identitas', 'email'), nilai('identitas', 'website')].filter(Boolean).join('   |   '); if (kontak) doc.text(doc.splitTextToSize(kontak, 165), W / 2, 216, { align: 'center' });
    var muat = function (t) { if (y + t > H - 20) { doc.addPage(); y = 22; } };
    siapEkspor().forEach(function (s, i) {
      doc.addPage(); y = 26;
      doc.setFillColor(20, 83, 45); doc.roundedRect(MG, 15, L, 14, 3, 3, 'F'); doc.setFillColor(245, 197, 24); doc.rect(MG + 5, 19, 1.4, 6, 'F'); doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(13.5); doc.text((i + 1) + '. ' + s.judul, MG + 10, 23.8); y = 40;
      s.blok.forEach(function (b) {
        muat(b.jenis === 'bagan' ? 34 * b.tingkat.length * .8 : 26);
        doc.setTextColor(20, 83, 45); doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.text(b.judul, MG, y); y += 5;
        doc.setTextColor(30);
        if (b.jenis === 'teks' || b.jenis === 'daftar') {
          doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
          (b.jenis === 'teks' ? String(b.teks).split(/\n/) : b.items).forEach(function (t, n) {
            var d = b.jenis === 'daftar' ? 7 : 0, br = doc.splitTextToSize(t, L - d);
            if (!t.trim()) { y += 2.5; return; }
            br.forEach(function (x, q) { muat(6); if (d && !q) doc.text((n + 1) + '.', MG, y); doc.text(x, MG + d, y); y += 5.4; }); y += 1.2;
          }); y += 5;
        } else if (b.jenis === 'bagan') {
          b.tingkat.forEach(function (l, t) {
            var lb = Math.min(46, (L - (l.length - 1) * 4) / l.length), x0 = W / 2 - (lb * l.length + 4 * (l.length - 1)) / 2;
            if (t) { doc.setDrawColor(120, 150, 130); doc.setLineWidth(.4); doc.line(W / 2, y, W / 2, y + 5); if (l.length > 1) { doc.line(x0 + lb / 2, y + 5, x0 + lb / 2 + (lb + 4) * (l.length - 1), y + 5); l.forEach(function (_, q) { doc.line(x0 + lb / 2 + q * (lb + 4), y + 5, x0 + lb / 2 + q * (lb + 4), y + 8); }); y += 8; } else y += 5; }
            l.forEach(function (x, q) {
              var bx = x0 + q * (lb + 4), inti = x[0] === 'Kepala Madrasah'; doc.setDrawColor(20, 83, 45); doc.setLineWidth(.3); if (inti) doc.setFillColor(20, 83, 45); else doc.setFillColor(236, 247, 240); doc.roundedRect(bx, y, lb, 17, 2, 2, 'FD');
              doc.setTextColor(inti ? 220 : 90); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.text(x[0], bx + lb / 2, y + 5, { align: 'center' });
              doc.setTextColor(inti ? 255 : 20); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.text(doc.splitTextToSize(x[1] || '-', lb - 4).slice(0, 2), bx + lb / 2, y + 9.8, { align: 'center' });
            }); y += 17;
          }); y += 9;
        } else {
          var kvv = b.jenis === 'kv', st = {}; if (!kvv) b.kolom.forEach(function (c, n) { st[n] = { halign: c[2] === 'l' ? 'left' : 'center' }; });
          doc.autoTable(Object.assign({ startY: y - 1.5, margin: { left: MG, right: MG, top: 20, bottom: 20 }, styles: { fontSize: kvv ? 10 : 9, cellPadding: kvv ? 1.8 : 1.9, overflow: 'linebreak', textColor: 30, lineColor: [205, 220, 211], lineWidth: .15 }, theme: 'grid' },
            kvv ? { body: b.rows, columnStyles: { 0: { cellWidth: 52, fillColor: [240, 247, 243], textColor: [60, 80, 68] }, 1: { fontStyle: 'bold' } } }
              : { head: [b.kolom.map(function (c) { return c[1]; })], body: b.rows.map(function (r) { return b.kolom.map(function (c) { return sel(r, c); }); }), foot: b.foot ? [b.kolom.map(function (c) { return b.foot[c[0]] === undefined ? '' : String(b.foot[c[0]]); })] : undefined, showFoot: 'lastPage', columnStyles: st, headStyles: { fillColor: hijau, textColor: 255, halign: 'center' }, footStyles: { fillColor: [220, 252, 231], textColor: hijau, halign: 'center' }, alternateRowStyles: { fillColor: [248, 251, 249] } }));
          y = doc.lastAutoTable.finalY + 9;
        }
      });
    });
    // Pengesahan
    if (y === undefined) y = 40;
    if (y > H - 70) { doc.addPage(); y = 30; }
    var now = new Date(), tempat = nilai('identitas', 'kecamatan'); doc.setTextColor(30); doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); y += 6;
    doc.text((tempat ? tempat + ', ' : '') + now.getDate() + ' ' + BLN[now.getMonth()] + ' ' + now.getFullYear(), W - MG - 35, y, { align: 'center' }); doc.text('Kepala Madrasah', W - MG - 35, y + 5.5, { align: 'center' }); doc.setFont('helvetica', 'bold'); doc.text(k.kepala || '(................................)', W - MG - 35, y + 31, { align: 'center' }); doc.setFont('helvetica', 'normal'); if (k.nip) { doc.setFontSize(9); doc.text('NIP/NPK. ' + k.nip, W - MG - 35, y + 36, { align: 'center' }); }
    var n = doc.internal.getNumberOfPages(); for (var p = 2; p <= n; p++) { doc.setPage(p); doc.setFontSize(8); doc.setTextColor(120); doc.text('Profil ' + k.nama, MG, H - 10); doc.text((p - 1) + ' / ' + (n - 1), W - MG, H - 10, { align: 'right' }); }
    doc.save(namaBerkas('pdf')); return true;
  }

  async function eksporPpt() {
    if (!(await MuatLib.muat('ppt'))) return gagalLib('PowerPoint');
    var k = kepala(), logo = await Exporter.logoDataUrl(), P = new global.PptxGenJS(), HJ = '14532D', KN = 'F5C518', TX = '1E293B', FN = 'Calibri';
    P.layout = 'LAYOUT_WIDE'; P.title = 'Profil ' + k.nama;   // 13.33 x 7.5 inci
    // Kepala slide & logo cukup disimpan sekali di master, jadi berkas tetap kecil
    P.defineSlideMaster({ title: 'ISI', background: { color: 'FFFFFF' }, slideNumber: { x: 12.3, y: 7.02, w: .6, h: .32, color: '64748B', fontSize: 11, fontFace: FN }, objects: [{ rect: { x: 0, y: 0, w: 13.33, h: 1.15, fill: { color: HJ } } }, { rect: { x: 0, y: 1.15, w: 13.33, h: .06, fill: { color: KN } } }].concat(logo ? [{ rect: { x: 12.05, y: .17, w: .82, h: .82, fill: { color: 'FFFFFF' } } }, { image: { data: logo, x: 12.12, y: .24, w: .68, h: .68 } }] : []) });
    var c = P.addSlide(); c.background = { color: HJ };
    c.addShape('rect', { x: 0, y: 6.9, w: 13.33, h: .12, fill: { color: KN } });
    if (logo) { c.addShape('roundRect', { x: 5.77, y: .75, w: 1.8, h: 1.8, fill: { color: 'FFFFFF' }, rectRadius: .2 }); c.addImage({ data: logo, x: 5.92, y: .9, w: 1.5, h: 1.5 }); }
    c.addText('PROFIL MADRASAH', { x: .7, y: 2.75, w: 11.93, h: .6, align: 'center', color: KN, fontSize: 22, bold: true, fontFace: FN });
    c.addText(k.nama.toUpperCase(), { x: .7, y: 3.35, w: 11.93, h: 1.2, align: 'center', valign: 'middle', color: 'FFFFFF', fontSize: 44, bold: true, fontFace: FN, fit: 'shrink' });
    c.addText([k.tahun ? 'Tahun Pelajaran ' + k.tahun : '', k.alamat].filter(Boolean).join('\n'), { x: 1.5, y: 4.65, w: 10.33, h: 1.1, align: 'center', valign: 'top', color: 'DCFCE7', fontSize: 18, fontFace: FN });
    var slide = function (bagian, judul) {
      var s = P.addSlide({ masterName: 'ISI' });
      s.addText(judul, { x: .6, y: .15, w: 10.6, h: .85, valign: 'middle', color: 'FFFFFF', fontSize: 28, bold: true, fontFace: FN, margin: 0, fit: 'shrink' });
      s.addText(bagian + ', ' + k.nama, { x: .6, y: 7.02, w: 10, h: .32, color: '64748B', fontSize: 11, fontFace: FN, margin: 0 });
      return s;
    };
    var potong = function (a, n) { var o = []; for (var i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
    var kemas = function (items, batas, per) { var o = [], c = [], t = 0; items.forEach(function (x) { var b = Math.max(1, Math.ceil(x.length / per)); if (t + b > batas && c.length) { o.push(c); c = []; t = 0; } c.push(x); t += b; }); if (c.length) o.push(c); return o; };
    var H1 = function (t) { return { text: t, options: { bold: true, color: 'FFFFFF', fill: { color: HJ }, align: 'center' } }; };
    // Tabel kecil yang berurutan disatukan dalam satu slide; huruf dan tinggi baris mengikuti banyaknya isi
    var antre = [], bagianAntre = '', MAKS = 11;
    var barisan = function (rows, lb, fs) { return rows.map(function (r) { return Math.max.apply(null, r.map(function (c, i) { return Math.ceil(String(c.text || '').length * .0068 * fs / Math.max(.3, lb[i] - .2)); }).concat([1])); }); };
    var kosongkan = function () {
      if (!antre.length) return;
      var ganda = antre.length > 1, sl = slide(bagianAntre, ganda ? bagianAntre : antre[0].judul), n = antre.reduce(function (a, u) { return a + u.rows.length; }, 0);
      var fs = n <= 5 ? 20 : n <= 8 ? 17 : 14, y = 1.5, kepalaT = ganda ? .42 * antre.length + .18 * (antre.length - 1) : 0;
      var total = antre.reduce(function (a, u) { return a + barisan(u.rows, u.lb, fs).reduce(function (x, v) { return x + v; }, 0); }, 0), tb = Math.min(fs * .034, (5.35 - kepalaT) / total);
      while (tb < fs * .0195 && fs > 11) { fs--; total = antre.reduce(function (a, u) { return a + barisan(u.rows, u.lb, fs).reduce(function (x, v) { return x + v; }, 0); }, 0); tb = Math.min(fs * .034, (5.35 - kepalaT) / total); }
      antre.forEach(function (u) {
        var br = barisan(u.rows, u.lb, fs);
        if (ganda) { sl.addText(u.judul, { x: .6, y: y, w: 12.13, h: .38, color: HJ, bold: true, fontSize: 18, fontFace: FN, margin: 0 }); y += .42; }
        sl.addTable(u.rows, { x: .6, y: y, w: 12.13, colW: u.lb, rowH: br.map(function (v) { return v * tb; }), fontFace: FN, fontSize: fs, color: TX, border: { type: 'solid', pt: .75, color: 'CBDCD1' }, valign: 'middle', margin: [.02, .1, .02, .1] });
        y += br.reduce(function (a, v) { return a + v; }, 0) * tb + .18;
      });
      antre = [];
    };
    var masukkan = function (bagian, judul, rows, lb) {
      var isi = antre.reduce(function (a, u) { return a + u.rows.length + 1; }, 0);
      if (antre.length && (bagianAntre !== bagian || isi + rows.length + 1 > MAKS)) kosongkan();
      bagianAntre = bagian; antre.push({ judul: judul, rows: rows, lb: lb });
    };
    var lebarKolom = function (b) { var w = b.kolom.map(function (c) { var p = Math.max.apply(null, b.rows.slice(0, 60).map(function (r) { return sel(r, c).length; }).concat([c[1].length])); return Math.max(c[0] === 'no' ? 3 : 7, Math.min(34, p)); }), t = w.reduce(function (a, x) { return a + x; }, 0); return w.map(function (x) { return x / t * 12.13; }); };
    siapEkspor().forEach(function (s) {
      s.blok.forEach(function (b) {
        if (b.jenis !== 'kv' && b.jenis !== 'tabel') kosongkan();
        if (b.jenis === 'kv') potong(b.rows, 11).forEach(function (r, i) { masukkan(s.judul, b.judul + (i ? ' (lanjutan)' : ''), r.map(function (x) { return [{ text: x[0], options: { color: '475569', fill: { color: 'F0F7F3' } } }, { text: String(x[1]), options: { bold: true } }]; }), [3.8, 8.33]); });
        else if (b.jenis === 'teks') {
          var par = []; String(b.teks).split(/\n+/).forEach(function (t) { t = t.trim(); while (t.length > 700) { var q = t.lastIndexOf('. ', 700); q = q > 200 ? q + 1 : 700; par.push(t.slice(0, q).trim()); t = t.slice(q).trim(); } if (t) par.push(t); });
          var pendek = String(b.teks).length < 260;
          kemas(par, 13, 95).forEach(function (x, i) { slide(s.judul, b.judul + (i ? ' (lanjutan)' : '')).addText(x.map(function (t) { return { text: t, options: { breakLine: true, paraSpaceAfter: 10 } }; }), { x: .8, y: 1.55, w: 11.73, h: 5.2, valign: pendek ? 'middle' : 'top', align: pendek ? 'center' : 'left', color: TX, fontSize: pendek ? 28 : 18, bold: pendek, fontFace: FN }); });
        } else if (b.jenis === 'daftar') kemas(b.items, 11, 85).forEach(function (x, i, semua) { var mulai = 1; for (var z = 0; z < i; z++) mulai += semua[z].length; slide(s.judul, b.judul + (i ? ' (lanjutan)' : '')).addText(x.map(function (t) { return { text: t, options: { bullet: { type: 'number', startAt: mulai }, breakLine: true, paraSpaceAfter: x.length <= 5 ? 16 : 10 } }; }), { x: .8, y: 1.6, w: 11.73, h: 5.2, valign: 'top', color: TX, fontSize: x.length <= 5 && x.join('').length < 450 ? 26 : 20, fontFace: FN }); });
        else if (b.jenis === 'bagan') {
          var sl = slide(s.judul, b.judul), n = b.tingkat.length, th = .78, jr = (5.25 - n * th) / Math.max(1, n - 1), yy = 1.5;
          b.tingkat.forEach(function (l, t) {
            var lb = Math.min(3.2, (12.1 - (l.length - 1) * .25) / l.length), x0 = 6.665 - (lb * l.length + .25 * (l.length - 1)) / 2, garis = { color: '7C9A87', width: 1.5 };
            if (t) { sl.addShape('line', { x: 6.665, y: yy - jr, w: 0, h: l.length > 1 ? jr / 2 : jr, line: garis }); if (l.length > 1) { sl.addShape('line', { x: x0 + lb / 2, y: yy - jr / 2, w: (lb + .25) * (l.length - 1), h: 0, line: garis }); l.forEach(function (_, q) { sl.addShape('line', { x: x0 + lb / 2 + q * (lb + .25), y: yy - jr / 2, w: 0, h: jr / 2, line: garis }); }); } }
            l.forEach(function (x, q) { var inti = x[0] === 'Kepala Madrasah'; sl.addText([{ text: x[0], options: { fontSize: 11, color: inti ? 'DCFCE7' : '475569', breakLine: true } }, { text: x[1] || '-', options: { fontSize: 13, bold: true, color: inti ? 'FFFFFF' : TX } }], { shape: 'roundRect', rectRadius: .08, x: x0 + q * (lb + .25), y: yy, w: lb, h: th, align: 'center', valign: 'middle', fontFace: FN, fill: { color: inti ? HJ : 'ECF7F0' }, line: { color: HJ, width: 1 }, margin: .04, fit: 'shrink' }); });
            yy += th + jr;
          });
        } else {
          if (b.grafik) kosongkan();
          if (b.grafik) slide(s.judul, b.judul).addChart(P.charts.BAR, [{ name: 'Laki-laki', labels: b.rows.map(function (r) { return String(r.kelas); }), values: b.rows.map(function (r) { return Number(r.laki) || 0; }) }, { name: 'Perempuan', labels: b.rows.map(function (r) { return String(r.kelas); }), values: b.rows.map(function (r) { return Number(r.perempuan) || 0; }) }], { x: .6, y: 1.45, w: 12.13, h: 5.4, barGrouping: 'clustered', chartColors: ['2563EB', 'C2700C'], showLegend: true, legendPos: 't', legendFontSize: 14, showValue: true, dataLabelFontSize: 12, catAxisLabelFontSize: 14, valAxisLabelFontSize: 12, valGridLine: { color: 'E2E8F0', size: .75 }, barGapWidthPct: 60 });
          var isi = b.rows.slice(); potong(isi, 11).forEach(function (r, i, a) {
            var rows = [b.kolom.map(function (x) { return H1(x[1]); })].concat(r.map(function (x) { return b.kolom.map(function (q) { return { text: sel(x, q), options: { align: q[2] === 'l' ? 'left' : 'center' } }; }); }));
            if (b.foot && i === a.length - 1) rows.push(b.kolom.map(function (q) { return { text: b.foot[q[0]] === undefined ? '' : String(b.foot[q[0]]), options: { bold: true, fill: { color: 'DCFCE7' }, align: q[2] === 'l' ? 'left' : 'center' } }; }));
            masukkan(s.judul, b.judul + (i ? ' (lanjutan)' : ''), rows, lebarKolom(b));
          });
        }
      });
      kosongkan();
    });
    var t = P.addSlide(); t.background = { color: HJ }; t.addText('Terima kasih', { x: .7, y: 2.6, w: 11.93, h: 1.1, align: 'center', color: 'FFFFFF', fontSize: 44, bold: true, fontFace: FN }); t.addText([k.nama, [nilai('identitas', 'telepon'), nilai('identitas', 'email'), nilai('identitas', 'website')].filter(Boolean).join('  |  ')].filter(Boolean).join('\n'), { x: .7, y: 3.8, w: 11.93, h: 1, align: 'center', color: 'DCFCE7', fontSize: 18, fontFace: FN });
    await P.writeFile({ fileName: namaBerkas('pptx') }); return true;
  }

  async function eksporWord() {
    var k = kepala(), logo = await Exporter.logoDataUrl();
    var isi = siapEkspor().map(function (s, i) {
      return '<h1' + (i ? ' style="page-break-before:always"' : '') + '>' + (i + 1) + '. ' + esc(s.judul) + '</h1>' + s.blok.map(function (b) {
        var h = '<h2>' + esc(b.judul) + '</h2>';
        if (b.jenis === 'kv') return h + '<table border="1" bordercolor="#CBDCD1" cellspacing="0" cellpadding="5" width="100%">' + b.rows.map(function (r) { return '<tr><td width="34%" class="l" bgcolor="#F0F7F3">' + esc(r[0]) + '</td><td><b>' + esc(r[1]) + '</b></td></tr>'; }).join('') + '</table>';
        if (b.jenis === 'teks') return h + String(b.teks).split(/\n+/).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('');
        if (b.jenis === 'daftar') return h + '<ol>' + b.items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>';
        if (b.jenis === 'bagan') return h + b.tingkat.map(function (l) { return '<table align="center" border="1" bordercolor="#14532D" cellspacing="0" cellpadding="5" style="width:auto;margin:0 auto 8pt"><tr>' + l.map(function (x) { return '<td align="center" width="150" ' + (x[0] === 'Kepala Madrasah' ? 'bgcolor="#14532D" style="color:#fff"' : 'bgcolor="#ECF7F0"') + '><font size="1">' + esc(x[0]) + '</font><br><b>' + esc(x[1] || '-') + '</b></td>'; }).join('') + '</tr></table>'; }).join('');
        return h + '<table border="1" bordercolor="#CBDCD1" cellspacing="0" cellpadding="5" width="100%"><tr>' + b.kolom.map(function (c) { return '<th bgcolor="#14532D">' + esc(c[1]) + '</th>'; }).join('') + '</tr>' + b.rows.map(function (r) { return '<tr>' + b.kolom.map(function (c) { return '<td' + (c[2] === 'l' ? '' : ' align="center"') + '>' + esc(sel(r, c)) + '</td>'; }).join('') + '</tr>'; }).join('') + (b.foot ? '<tr>' + b.kolom.map(function (c) { return '<td class="l" bgcolor="#DCFCE7"' + (c[2] === 'l' ? '' : ' align="center"') + '><b>' + esc(b.foot[c[0]] === undefined ? '' : b.foot[c[0]]) + '</b></td>'; }).join('') + '</tr>' : '') + '</table>';
      }).join('');
    }).join('');
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>Profil Madrasah</title><style>@page{size:A4;margin:2.2cm}body{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#1E293B}h1{font-size:17pt;color:#14532D;border-bottom:2pt solid #F5C518;padding-bottom:4pt}h1,h2{font-family:Calibri,Arial,sans-serif}h2{font-size:13pt;color:#14532D;margin:14pt 0 5pt;page-break-after:avoid}table{border-collapse:collapse;margin-bottom:8pt}tr{page-break-inside:avoid}td,th{font-size:10.5pt;vertical-align:top}td p{margin:0}th{background:#14532D;color:#fff}.l{background:#F0F7F3}p,li{line-height:1.5}</style></head><body>' +
      '<div style="text-align:center"><p>&nbsp;</p><p>&nbsp;</p><p>&nbsp;</p>' + (logo ? '<p><img src="' + logo + '" width="130" height="130"></p>' : '') + '<p style="font-size:16pt;color:#14532D"><b>PROFIL MADRASAH</b></p><p style="font-size:26pt;color:#14532D"><b>' + esc(k.nama.toUpperCase()) + '</b></p>' + (k.tahun ? '<p style="font-size:13pt">Tahun Pelajaran ' + esc(k.tahun) + '</p>' : '') + '<p>' + esc(k.alamat) + '</p></div><br style="page-break-before:always">' + isi +
      '<p>&nbsp;</p><table width="100%" border="0" style="margin-top:24pt"><tr><td style="border:0" width="55%"></td><td style="border:0" align="center">Kepala Madrasah<br><br><br><br><br><b>' + esc(k.kepala || '(................................)') + '</b>' + (k.nip ? '<br>NIP/NPK. ' + esc(k.nip) : '') + '</td></tr></table></body></html>';
    var u = URL.createObjectURL(new Blob(['\ufeff', html], { type: 'application/msword' })), a = document.createElement('a'); a.href = u; a.download = namaBerkas('doc'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000); return true;
  }

  async function eksporExcel() {
    if (!(await MuatLib.xlsx())) return gagalLib('Excel');
    var X = global.XLSX, wb = X.utils.book_new(), k = kepala(), angka = function (v) { return typeof v === 'number' ? v : /^\d{1,9}$/.test(String(v)) && !/^0\d/.test(String(v)) ? Number(v) : v; };
    siapEkspor().forEach(function (s, i) {
      var a = [[s.judul], [k.nama + (k.tahun ? ', Tahun Pelajaran ' + k.tahun : '')], []], lebar = [];
      s.blok.forEach(function (b) {
        a.push([b.judul]);
        if (b.jenis === 'kv') b.rows.forEach(function (r) { a.push([r[0], r[1]]); });
        else if (b.jenis === 'teks') String(b.teks).split(/\n+/).forEach(function (t) { if (t.trim()) a.push([t]); });
        else if (b.jenis === 'daftar') b.items.forEach(function (t, n) { a.push([(n + 1) + '. ' + t]); });
        else if (b.jenis === 'bagan') b.tingkat.forEach(function (l) { l.forEach(function (x) { a.push([x[0], x[1] || '-']); }); });
        else { a.push(b.kolom.map(function (c) { return c[1]; })); b.rows.forEach(function (r) { a.push(b.kolom.map(function (c) { return angka(r[c[0]] === undefined ? '' : r[c[0]]); })); }); if (b.foot) a.push(b.kolom.map(function (c) { return b.foot[c[0]] === undefined ? '' : b.foot[c[0]]; })); }
        a.push([]);
      });
      a.forEach(function (r) { if (r.length > 1) r.forEach(function (v, n) { lebar[n] = Math.min(48, Math.max(lebar[n] || 12, String(v === undefined ? '' : v).length + 2)); }); });
      var ws = X.utils.aoa_to_sheet(a); ws['!cols'] = lebar.map(function (w) { return { wch: w }; });
      X.utils.book_append_sheet(wb, ws, ((i + 1) + ' ' + s.judul.replace(/[\\\/?*\[\]:]/g, '')).slice(0, 31));
    });
    X.writeFile(wb, namaBerkas('xlsx')); return true;
  }

  global.ProfilMadrasahView = { render: render };
})(window);
