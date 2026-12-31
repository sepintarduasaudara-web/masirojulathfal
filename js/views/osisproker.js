/**
 * osisproker.js — v1.26.0 OSIS: Program Kerja lengkap (biaya, status terlaksana, dasbor) & Dokumentasi Kegiatan
 * Program kerja memakai data yang sama dengan Kalender Program Kerja, jadi cukup diisi sekali.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); }, rp = function (n) { return Exporter.formatRp(n || 0).replace(' ', '\u00a0'); };
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm', LABEL = 'text-xs font-semibold text-slate-600 dark:text-slate-300';
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var LAKSANA = [['Terlaksana', '#15803D', 'check_circle', 'bg-mint-surface text-on-mint-surface'], ['Tidak Terlaksana', '#C2410C', 'cancel', 'bg-danger-bg text-danger'], ['Belum Dilaksanakan', '#64748B', 'schedule', 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200']];
  var _f = { status: '', bidang: '' };
  function tgl(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Number(m[3]) + ' ' + BLN[Number(m[2]) - 1] + ' ' + m[1] : '-'; }
  function rentang(r) { return tgl(r.TanggalMulai) + (r.TanggalSelesai && r.TanggalSelesai !== r.TanggalMulai ? ' – ' + tgl(r.TanggalSelesai) : ''); }
  function laksana(r) { return r.Status === 'Selesai' ? 'Terlaksana' : r.Status === 'Batal' ? 'Tidak Terlaksana' : 'Belum Dilaksanakan'; }
  function lencana(s) { var x = LAKSANA.filter(function (l) { return l[0] === s; })[0]; return '<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ' + x[3] + '"><span class="material-symbols-outlined text-[15px]">' + x[2] + '</span>' + s + '</span>'; }
  function rincian(r) { try { var a = JSON.parse(r.RincianBiaya || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function namaBidang(r) { return String(r.Bidang || '').trim() || 'Pengurus Inti'; }
  function angka(v) { return Number(String(v || '').replace(/[^\d]/g, '')) || 0; }

  /* ------------------------- PROGRAM KERJA ------------------------- */
  function proker(isi, d, ulang) {
    var semua = d.kegiatan, n = function (s) { return semua.filter(function (r) { return laksana(r) === s; }).length; };
    var jml = function (arr, k) { return arr.reduce(function (a, r) { return a + (Number(r[k]) || 0); }, 0); };
    var ang = jml(semua, 'Anggaran'), real = jml(semua, 'Realisasi'), total = semua.length, ya = n('Terlaksana'), tdk = n('Tidak Terlaksana'), blm = n('Belum Dilaksanakan');
    var bidang = {}; semua.forEach(function (r) { (bidang[namaBidang(r)] = bidang[namaBidang(r)] || []).push(r); });
    var urut = Object.keys(bidang).sort(function (a, b) { return (a === 'Pengurus Inti' ? 0 : 1) - (b === 'Pengurus Inti' ? 0 : 1) || a.localeCompare(b, 'id', { numeric: true }); });
    if (_f.bidang && !bidang[_f.bidang]) _f.bidang = '';
    var P = function (a, b) { return b ? Math.round(a / b * 1000) / 10 : null; }, pct = function (v) { return v === null ? '–' : String(v).replace('.', ',') + '%'; };
    var kartu = function (j, w, p, besar, ket) { return '<div class="g3-kartu"><h3>' + j + '</h3>' + Grafik3D.tabung({ label: j, warna: w, persen: p }) + '<p class="g3-besar">' + besar + '</p><p class="g3-ket">' + ket + '</p></div>'; };
    var panel = function (j, ket, x, l) { return '<article class="sirfal-card p-5 flex flex-col gap-2 min-w-0 ' + (l || '') + '"><div><h3 class="font-title font-bold text-base">' + j + '</h3><p class="text-xs text-slate-500 dark:text-slate-400">' + ket + '</p></div>' + x + '</article>'; };
    var seriB = function (s) { return urut.map(function (b) { return bidang[b].filter(function (r) { return laksana(r) === s; }).length; }); };
    var bulan = {}; semua.forEach(function (r) { var k = String(r.TanggalMulai || '').slice(0, 7); if (k.length === 7) (bulan[k] = bulan[k] || []).push(r); });
    var kb = Object.keys(bulan).sort().slice(-12), lebar = Math.max(560, urut.length * 104 + 70), geser = function (x) { return x; };
    var bulat = function (v) { return String(v); };

    isi.innerHTML = '<div class="flex flex-col gap-5">' +
      '<section id="pk-dasbor" class="flex flex-col gap-5"><div class="g3-panggung">' +
        '<div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-headline font-bold text-xl sm:text-2xl">Program Kerja OSIS</h2><p class="text-sm text-emerald-100">Kepengurusan ' + esc(d.periode) + ', ' + total + ' program, ' + d.pengurus.length + ' pengurus.</p></div>' +
          (d.hak.kelola ? '<button type="button" id="pk-tambah" class="btn-pill bg-white text-light-primary text-sm"><span class="material-symbols-outlined text-base">add</span>Tambah Program Kerja</button>' : '') + '</div>' +
        '<div class="g3-rak">' +
          kartu('Terlaksana', LAKSANA[0][1], P(ya, total), pct(P(ya, total)), ya + ' dari ' + total + ' program') +
          kartu('Tidak Terlaksana', LAKSANA[1][1], P(tdk, total), pct(P(tdk, total)), tdk + ' dari ' + total + ' program') +
          kartu('Belum Dilaksanakan', LAKSANA[2][1], P(blm, total), pct(P(blm, total)), blm + ' dari ' + total + ' program') +
          kartu('Biaya Terpakai', real > ang && ang ? '#DC2626' : '#C2700C', ang ? Math.min(100, P(real, ang)) : null, pct(P(real, ang)), rp(real) + ' dari anggaran ' + rp(ang)) +
        '</div></div>' +
        '<div class="grid grid-cols-1 xl:grid-cols-2 gap-5">' +
          panel('Pelaksanaan per bidang', 'Jumlah program menurut seksi bidang', geser(Grafik3D.batang(urut, LAKSANA.map(function (l) { return { nama: l[0], warna: l[1], nilai: seriB(l[0]) }; }), { lebar: lebar, tinggi: 270, kaki: 58, lipat: true, angka: bulat, ringkas: bulat, format: bulat, kosong: 'Belum ada program kerja.', label: 'Pelaksanaan program kerja per bidang' }))) +
          panel('Anggaran dan biaya terpakai', 'Dalam rupiah, per seksi bidang', geser(Grafik3D.batang(urut, [{ nama: 'Anggaran', warna: '#2563EB', nilai: urut.map(function (b) { return jml(bidang[b], 'Anggaran'); }) }, { nama: 'Terpakai', warna: '#C2700C', nilai: urut.map(function (b) { return jml(bidang[b], 'Realisasi'); }) }], { lebar: lebar, tinggi: 270, kaki: 58, lipat: true, format: rp, kosong: 'Belum ada anggaran yang diisi.', label: 'Anggaran dan biaya terpakai per bidang' }))) +
          (kb.length > 1 ? panel('Jadwal program per bulan', 'Jumlah program menurut bulan mulai', Grafik3D.batang(kb.map(function (k) { return BLN[Number(k.slice(5)) - 1] + ' ' + k.slice(2, 4); }), [{ nama: 'Program', warna: '#15803D', nilai: kb.map(function (k) { return bulan[k].length; }) }], { lebar: 1100, tinggi: 220, lebarBatang: 46, angka: bulat, ringkas: bulat, format: bulat, label: 'Jumlah program per bulan' }), 'xl:col-span-2') : '') +
        '</div></section>' +
      '<section class="sirfal-card p-5 flex flex-col gap-4"><div class="flex flex-wrap items-end justify-between gap-3"><div class="flex flex-wrap gap-2">' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Status</span><select id="pk-f-status" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs min-h-[40px]"><option value="">Semua status</option>' + LAKSANA.map(function (l) { return '<option' + (_f.status === l[0] ? ' selected' : '') + '>' + l[0] + '</option>'; }).join('') + '</select></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Bidang</span><select id="pk-f-bidang" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs min-h-[40px] max-w-[240px]"><option value="">Semua bidang</option>' + urut.map(function (b) { return '<option' + (_f.bidang === b ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') + '</select></label></div>' +
          '<div class="flex flex-wrap gap-2"><button type="button" id="pk-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="pk-doc" class="btn-pill btn-outline text-xs">Word</button><button type="button" id="pk-pdf" class="btn-pill btn-primary text-xs">PDF</button></div></div>' +
        '<div id="pk-list" class="flex flex-col gap-5"></div></section></div>';

    var pilih = function () { return semua.filter(function (r) { return (!_f.status || laksana(r) === _f.status) && (!_f.bidang || namaBidang(r) === _f.bidang); }); };
    var daftar = function () {
      var rows = pilih(), el = document.getElementById('pk-list'), grup = urut.filter(function (b) { return rows.some(function (r) { return namaBidang(r) === b; }); });
      el.innerHTML = grup.map(function (b) {
        var rr = rows.filter(function (r) { return namaBidang(r) === b; }), ket = d.pengurus.filter(function (p) { return b === 'Pengurus Inti' ? p.Jabatan === 'Ketua OSIS' : p.Bidang === b && p.Jabatan === 'Koordinator Sekbid'; })[0];
        return '<div><div class="flex flex-wrap items-baseline justify-between gap-2 mb-2"><h3 class="font-title font-bold text-sm text-light-primary dark:text-dark-primary">' + esc(b) + '</h3><p class="text-xs text-slate-500 dark:text-slate-400">' + (ket ? (b === 'Pengurus Inti' ? 'Ketua: ' : 'Koordinator: ') + esc(ket.NamaSiswa) + ', ' : '') + 'anggaran ' + rp(jml(rr, 'Anggaran')) + '</p></div>' +
          UI.responsiveTable(rr, [
            { key: 'NamaKegiatan', label: 'Program Kerja', bold: true, render: function (r) { return '<button type="button" data-pk-lihat="' + esc(r.KegiatanID) + '" class="text-left font-semibold hover:underline">' + esc(r.NamaKegiatan) + '</button>' + (r.Tujuan ? '<br><span class="text-[11px] font-normal text-slate-500 dark:text-slate-400">' + esc(String(r.Tujuan).slice(0, 90)) + (r.Tujuan.length > 90 ? '…' : '') + '</span>' : ''); } },
            { key: 'TanggalMulai', label: 'Waktu', render: function (r) { return esc(rentang(r)); } },
            { key: 'PenanggungJawab', label: 'Penanggung Jawab', render: function (r) { return esc(r.PenanggungJawab || '-'); } },
            { key: 'Anggaran', label: 'Anggaran', mono: true, render: function (r) { return Number(r.Anggaran) ? rp(r.Anggaran) : '-'; } },
            { key: 'Realisasi', label: 'Terpakai', mono: true, render: function (r) { return Number(r.Realisasi) ? rp(r.Realisasi) : '-'; } },
            { key: 'Status', label: 'Status', render: function (r) { return lencana(laksana(r)); } },
            { key: 'aksi', label: '', render: function (r) { return d.hak.kelola ? '<div class="flex justify-end gap-1"><button type="button" data-pk-edit="' + esc(r.KegiatanID) + '" aria-label="Ubah" class="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"><span class="material-symbols-outlined text-base">edit</span></button><button type="button" data-pk-hapus="' + esc(r.KegiatanID) + '" aria-label="Hapus" class="p-2 rounded-lg hover:bg-danger-bg text-danger"><span class="material-symbols-outlined text-base">delete</span></button></div>' : ''; } }
          ], { limit: 200 }) + '</div>';
      }).join('') || '<p class="text-sm text-slate-500 py-6 text-center">' + (total ? 'Tidak ada program yang cocok dengan saringan.' : 'Belum ada program kerja untuk kepengurusan ini.' + (d.hak.kelola ? ' Klik Tambah Program Kerja untuk mulai mengisi.' : '')) + '</p>';
      var byId = function (id) { return semua.filter(function (x) { return x.KegiatanID === id; })[0]; };
      el.querySelectorAll('[data-pk-lihat]').forEach(function (b) { b.onclick = function () { detail(d, byId(b.getAttribute('data-pk-lihat')), ulang); }; });
      el.querySelectorAll('[data-pk-edit]').forEach(function (b) { b.onclick = function () { form(d, byId(b.getAttribute('data-pk-edit')), ulang); }; });
      el.querySelectorAll('[data-pk-hapus]').forEach(function (b) {
        b.onclick = async function () {
          var r = byId(b.getAttribute('data-pk-hapus'));
          if (!confirm('Hapus program "' + r.NamaKegiatan + '"? Program ini juga hilang dari Kalender Program Kerja.')) return;
          var res = await API.call('osis.kegiatanHapus', { KegiatanID: r.KegiatanID }); UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang();
        };
      });
    };
    daftar(); Grafik3D.hidupkan(document.getElementById('pk-dasbor'));
    document.getElementById('pk-f-status').onchange = function () { _f.status = this.value; daftar(); };
    document.getElementById('pk-f-bidang').onchange = function () { _f.bidang = this.value; daftar(); };
    var t = document.getElementById('pk-tambah'); if (t) t.onclick = function () { form(d, null, ulang); };
    var kol = [{ key: 'no', label: 'No', align: 'center', w: 9 }, { key: 'bidang', label: 'Bidang' }, { key: 'nama', label: 'Program Kerja' }, { key: 'tujuan', label: 'Tujuan' }, { key: 'waktu', label: 'Waktu' }, { key: 'tempat', label: 'Tempat' }, { key: 'pj', label: 'Penanggung Jawab' }, { key: 'dana', label: 'Sumber Dana' }, { key: 'ang', label: 'Anggaran', align: 'right' }, { key: 'real', label: 'Terpakai', align: 'right' }, { key: 'status', label: 'Status', align: 'center' }];
    var baris = function (mentah) { return pilih().slice().sort(function (a, b) { return urut.indexOf(namaBidang(a)) - urut.indexOf(namaBidang(b)) || String(a.TanggalMulai).localeCompare(String(b.TanggalMulai)); }).map(function (r, i) { return { no: i + 1, bidang: namaBidang(r), nama: r.NamaKegiatan, tujuan: r.Tujuan || '-', waktu: rentang(r), tempat: r.Tempat || '-', pj: r.PenanggungJawab || '-', dana: r.SumberDana || '-', ang: mentah ? Number(r.Anggaran) || 0 : rp(r.Anggaran), real: mentah ? Number(r.Realisasi) || 0 : rp(r.Realisasi), status: laksana(r), evaluasi: r.Evaluasi || '' }; }); };
    var nama = 'program-kerja-osis-' + d.periode.replace(/\W+/g, '-');
    document.getElementById('pk-xlsx').onclick = function () { Exporter.exportExcel(nama, 'Program Kerja', baris(true), kol.concat([{ key: 'evaluasi', label: 'Evaluasi / Alasan' }])); };
    document.getElementById('pk-doc').onclick = function () { Exporter.exportWord(nama, 'Program Kerja OSIS', 'Kepengurusan ' + esc(d.periode), baris().map(function (r) { Object.keys(r).forEach(function (k) { r[k] = esc(r[k]); }); return r; }), kol); };
    document.getElementById('pk-pdf').onclick = function () { var x = pilih(); Exporter.pdfResmi({ judul: 'Program Kerja OSIS', sub: 'Kepengurusan ' + d.periode, landscape: true, kolom: kol, rows: baris(), foot: { nama: 'JUMLAH', ang: rp(jml(x, 'Anggaran')), real: rp(jml(x, 'Realisasi')) }, ringkasan: LAKSANA.map(function (l) { var c = x.filter(function (r) { return laksana(r) === l[0]; }).length; return [l[0], ': ' + c + ' program (' + pct(P(c, x.length)) + ')']; }), namaFile: nama, ttdKanan: 'Pembina OSIS' }); };
  }

  function detail(d, r, ulang) {
    var rb = rincian(r), b = function (l, v) { return v ? '<div><p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">' + l + '</p><p class="text-sm whitespace-pre-line">' + esc(v) + '</p></div>' : ''; };
    UI.openModal(r.NamaKegiatan, '<div class="flex flex-col gap-3">' + '<div>' + lencana(laksana(r)) + ' <span class="text-xs text-slate-500 ml-1">' + esc(namaBidang(r)) + '</span></div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' + b('Waktu', rentang(r) + (r.Waktu ? ', ' + r.Waktu : '')) + b('Tempat', r.Tempat) + b('Penanggung jawab', r.PenanggungJawab) + b('Sasaran', r.Sasaran) + b('Sumber dana', r.SumberDana) + b('Anggaran dan terpakai', rp(r.Anggaran) + ' / ' + rp(r.Realisasi)) + '</div>' + b('Tujuan', r.Tujuan) +
      (rb.length ? '<div><p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Rincian biaya</p>' + UI.responsiveTable(rb.map(function (x) { return { u: x.uraian, j: x.jumlah + ' ' + (x.satuan || ''), h: rp(x.harga), t: rp(x.jumlah * x.harga) }; }), [{ key: 'u', label: 'Uraian', bold: true }, { key: 'j', label: 'Jumlah' }, { key: 'h', label: 'Harga', mono: true }, { key: 't', label: 'Total', mono: true }]) + '</div>' : '') +
      b(laksana(r) === 'Tidak Terlaksana' ? 'Alasan tidak terlaksana' : 'Evaluasi', r.Evaluasi) + b('Keterangan', r.Keterangan) +
      (d.hak.kelola ? '<div class="flex justify-end"><button type="button" id="pk-d-ubah" class="btn-pill btn-primary text-sm">Ubah</button></div>' : '') + '</div>');
    var u = document.getElementById('pk-d-ubah'); if (u) u.onclick = function () { form(d, r, ulang); };
  }

  function form(d, r, ulang) {
    r = r || {};
    var lak = r.KegiatanID ? laksana(r) : 'Belum Dilaksanakan', bid = {}; d.pengurus.forEach(function (p) { if (p.Bidang) bid[p.Bidang] = 1; }); d.kegiatan.forEach(function (k) { if (k.Bidang) bid[k.Bidang] = 1; });
    var inp = function (n, l, v, x, lebar) { return '<label class="flex flex-col gap-1 ' + (lebar || '') + '"><span class="' + LABEL + '">' + l + '</span><input name="' + n + '" value="' + esc(v === undefined || v === null ? '' : v) + '" ' + (x || '') + ' class="' + INPUT + '"></label>'; };
    var area = function (n, l, v, p) { return '<label class="flex flex-col gap-1 sm:col-span-2"><span class="' + LABEL + '">' + l + '</span><textarea name="' + n + '" rows="2" placeholder="' + p + '" class="' + INPUT + '">' + esc(v || '') + '</textarea></label>'; };
    UI.openModal(r.KegiatanID ? 'Ubah Program Kerja' : 'Tambah Program Kerja', '<form id="pk-f" class="flex flex-col gap-4">' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' + inp('NamaKegiatan', 'Nama program kerja *', r.NamaKegiatan, 'required maxlength="160"', 'sm:col-span-2') +
        inp('Bidang', 'Seksi bidang', r.Bidang, 'list="pk-dl-b" placeholder="Kosongkan untuk Pengurus Inti"') + '<datalist id="pk-dl-b">' + Object.keys(bid).sort().map(function (b) { return '<option value="' + esc(b) + '"></option>'; }).join('') + '</datalist>' +
        inp('PenanggungJawab', 'Penanggung jawab', r.PenanggungJawab, 'list="pk-dl-p" placeholder="Pilih dari pengurus"') + '<datalist id="pk-dl-p">' + d.pengurus.map(function (p) { return '<option value="' + esc(p.NamaSiswa) + '">' + esc(p.Jabatan + (p.Bidang ? ', ' + p.Bidang : '')) + '</option>'; }).join('') + '</datalist>' +
        inp('TanggalMulai', 'Tanggal mulai *', r.TanggalMulai, 'type="date" required') + inp('TanggalSelesai', 'Tanggal selesai', r.TanggalSelesai, 'type="date"') + inp('Waktu', 'Jam', r.Waktu, 'placeholder="08.00–12.00"') + inp('Tempat', 'Tempat', r.Tempat) + inp('Sasaran', 'Sasaran', r.Sasaran, 'placeholder="Contoh: seluruh siswa"') +
        inp('SumberDana', 'Sumber dana', r.SumberDana, 'list="pk-dl-s"') + '<datalist id="pk-dl-s">' + (d.sumberDana || []).map(function (s) { return '<option value="' + esc(s) + '"></option>'; }).join('') + '</datalist>' + area('Tujuan', 'Tujuan', r.Tujuan, 'Apa yang ingin dicapai') + '</div>' +
      '<fieldset class="rounded-2xl bg-light-surface-low dark:bg-white/5 p-3 flex flex-col gap-2"><legend class="sr-only">Rincian biaya</legend><div class="flex items-center justify-between"><p class="text-sm font-bold">Rincian biaya</p><button type="button" id="pk-rb-tambah" class="text-xs font-semibold text-light-primary dark:text-dark-primary underline">Tambah baris</button></div><div id="pk-rb" class="flex flex-col gap-2"></div>' +
        '<div class="grid grid-cols-2 gap-3">' + inp('Anggaran', 'Total anggaran (Rp)', Number(r.Anggaran) || '', 'inputmode="numeric"') + inp('Realisasi', 'Biaya terpakai (Rp)', Number(r.Realisasi) || '', 'inputmode="numeric"') + '</div><p class="text-[11px] text-slate-500 dark:text-slate-400">Bila rincian diisi, total anggaran dihitung otomatis.</p></fieldset>' +
      '<fieldset class="flex flex-col gap-2"><legend class="' + LABEL + ' mb-1">Status pelaksanaan</legend><div class="grid grid-cols-1 sm:grid-cols-3 gap-2">' + LAKSANA.map(function (l) { return '<label class="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 px-3 min-h-[44px] text-sm font-semibold cursor-pointer has-[:checked]:border-light-primary has-[:checked]:bg-mint-surface dark:has-[:checked]:bg-emerald-950"><input type="radio" name="Pelaksanaan" value="' + l[0] + '"' + (l[0] === lak ? ' checked' : '') + '>' + l[0] + '</label>'; }).join('') + '</div></fieldset>' +
      '<label class="flex flex-col gap-1"><span id="pk-ev-l" class="' + LABEL + '"></span><textarea name="Evaluasi" rows="2" class="' + INPUT + '">' + esc(r.Evaluasi || '') + '</textarea></label>' +
      '<div class="flex justify-end gap-2"><button type="button" id="pk-batal" class="btn-pill btn-outline text-sm">Batal</button><button type="submit" class="btn-pill btn-primary text-sm">Simpan</button></div></form>');
    var f = document.getElementById('pk-f'), rb = document.getElementById('pk-rb');
    var ambil = function () { return [].map.call(rb.children, function (b) { var v = function (k) { return b.querySelector('[data-r=' + k + ']').value; }; return { uraian: v('uraian').trim(), jumlah: Number(String(v('jumlah')).replace(',', '.')) || 0, satuan: v('satuan').trim(), harga: angka(v('harga')) }; }); };
    var hitung = function () { var a = ambil().filter(function (x) { return x.uraian; }); f.Anggaran.readOnly = !!a.length; f.Anggaran.classList.toggle('opacity-70', !!a.length); if (a.length) f.Anggaran.value = Math.round(a.reduce(function (t, x) { return t + x.jumlah * x.harga; }, 0)); };
    var tambah = function (x) {
      x = x || {}; var b = document.createElement('div'); b.className = 'grid grid-cols-12 gap-1.5';
      b.innerHTML = [['uraian', 'Uraian', 'col-span-12 sm:col-span-5'], ['jumlah', 'Jumlah', 'col-span-3 sm:col-span-2', 'inputmode="decimal"'], ['satuan', 'Satuan', 'col-span-3 sm:col-span-2'], ['harga', 'Harga (Rp)', 'col-span-5 sm:col-span-2', 'inputmode="numeric"']].map(function (k) { return '<input data-r="' + k[0] + '" aria-label="' + k[1] + '" placeholder="' + k[1] + '" value="' + esc(x[k[0]] || '') + '" ' + (k[3] || '') + ' class="' + k[2] + ' ' + INPUT + ' px-2">'; }).join('') + '<button type="button" aria-label="Hapus baris" class="col-span-1 text-danger flex items-center justify-center"><span class="material-symbols-outlined text-base">close</span></button>';
      b.querySelector('button').onclick = function () { b.remove(); hitung(); }; b.addEventListener('input', hitung); rb.appendChild(b);
    };
    rincian(r).forEach(tambah); hitung();
    document.getElementById('pk-rb-tambah').onclick = function () { tambah(); rb.lastChild.querySelector('input').focus(); };
    var labelEv = function () { var t = f.Pelaksanaan.value === 'Tidak Terlaksana'; document.getElementById('pk-ev-l').textContent = t ? 'Alasan tidak terlaksana *' : 'Evaluasi / hasil kegiatan'; f.Evaluasi.required = t; };
    f.querySelectorAll('[name=Pelaksanaan]').forEach(function (x) { x.onchange = labelEv; }); labelEv();
    document.getElementById('pk-batal').onclick = UI.closeModal;
    f.onsubmit = function (e) {
      e.preventDefault();
      var data = { KegiatanID: r.KegiatanID, Periode: d.periode, Status: r.Status, Keterangan: r.Keterangan || '', Rincian: ambil(), Pelaksanaan: f.Pelaksanaan.value, Anggaran: angka(f.Anggaran.value), Realisasi: angka(f.Realisasi.value) };
      ['NamaKegiatan', 'Bidang', 'PenanggungJawab', 'TanggalMulai', 'TanggalSelesai', 'Waktu', 'Tempat', 'Sasaran', 'SumberDana', 'Tujuan', 'Evaluasi'].forEach(function (k) { data[k] = f[k].value; });
      UI.withBusy(f.querySelector('[type=submit]'), async function () { var res = await API.call('osis.prokerSave', data); UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) { UI.closeModal(); ulang(); } });
    };
  }

  /* ------------------------- DOKUMENTASI KEGIATAN ------------------------- */
  function dokumentasi(isi, d, ulang) {
    var a = d.dokumentasi || [];
    isi.innerHTML = '<div class="flex flex-col gap-5"><div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-title font-bold text-lg">Dokumentasi Kegiatan</h2><p class="text-xs text-slate-500 dark:text-slate-400">Kepengurusan ' + esc(d.periode) + ', ' + a.length + ' kegiatan. Yang ditandai tampil akan muncul di halaman depan, di samping berita.</p></div>' +
      (d.hak.kelola ? '<button type="button" id="dk-tambah" class="btn-pill btn-primary text-sm"><span class="material-symbols-outlined text-base">add_a_photo</span>Tambah Dokumentasi</button>' : '') + '</div>' +
      (a.length ? '<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">' + a.map(function (r, i) {
        return '<article class="sirfal-card overflow-hidden flex flex-col"><button type="button" data-dk-lihat="' + i + '" class="relative block aspect-[16/10] bg-mint-surface dark:bg-emerald-950 w-full">' + (r.FotoURL[0] ? '<img src="' + esc(r.FotoURL[0]) + '" alt="' + esc(r.NamaKegiatan) + '" loading="lazy" class="absolute inset-0 w-full h-full object-cover">' : '') + '<span class="absolute right-3 bottom-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[11px] font-semibold">' + r.FotoURL.length + ' foto</span></button>' +
          '<div class="p-4 flex flex-col gap-1.5 flex-1"><h3 class="font-title font-bold text-base leading-snug">' + esc(r.NamaKegiatan) + '</h3><p class="text-xs text-slate-500 dark:text-slate-400">' + tgl(r.Tanggal) + (r.Tempat ? ', ' + esc(r.Tempat) : '') + '</p><p class="text-sm text-slate-600 dark:text-slate-300 line-clamp-3">' + esc(r.Deskripsi) + '</p>' +
          '<div class="mt-auto pt-3 flex items-center justify-between gap-2"><span class="text-[11px] font-semibold ' + (r.Dipublikasikan === 'Tidak' ? 'text-slate-500' : 'text-emerald-700 dark:text-emerald-300') + '">' + (r.Dipublikasikan === 'Tidak' ? 'Tidak tampil di halaman depan' : 'Tampil di halaman depan') + '</span>' +
          (d.hak.kelola ? '<span class="flex"><button type="button" data-dk-edit="' + i + '" aria-label="Ubah" class="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"><span class="material-symbols-outlined text-base">edit</span></button><button type="button" data-dk-hapus="' + i + '" aria-label="Hapus" class="p-2 rounded-lg hover:bg-danger-bg text-danger"><span class="material-symbols-outlined text-base">delete</span></button></span>' : '') + '</div></div></article>';
      }).join('') + '</div>' : '<div class="sirfal-card p-10 text-center text-sm text-slate-500"><span class="material-symbols-outlined text-4xl block mb-2">photo_camera</span>Belum ada dokumentasi kegiatan.' + (d.hak.kelola ? ' Klik Tambah Dokumentasi untuk mengunggah foto dan deskripsi.' : '') + '</div>') + '</div>';
    var tiap = function (k, fn) { isi.querySelectorAll('[' + k + ']').forEach(function (b) { b.onclick = function () { fn(a[Number(b.getAttribute(k))]); }; }); };
    tiap('data-dk-lihat', function (r) { bukaAlbum({ Judul: r.NamaKegiatan, Tanggal: r.Tanggal, Tempat: r.Tempat, Deskripsi: r.Deskripsi, Foto: r.FotoURL }); });
    tiap('data-dk-edit', function (r) { formDok(d, r, ulang); });
    tiap('data-dk-hapus', async function (r) { if (!confirm('Hapus dokumentasi "' + r.NamaKegiatan + '" beserta fotonya?')) return; var res = await API.call('osis.dokumentasiHapus', { DokumentasiID: r.DokumentasiID }); UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang(); });
    var t = document.getElementById('dk-tambah'); if (t) t.onclick = function () { formDok(d, null, ulang); };
  }

  /** Album foto + deskripsi (dipakai juga halaman depan) */
  function bukaAlbum(r) {
    var i = 0;
    UI.openModal(r.Judul, '<div class="flex flex-col gap-3"><div class="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3]"><img id="al-foto" alt="Foto ' + esc(r.Judul) + '" class="absolute inset-0 w-full h-full object-contain">' +
      (r.Foto.length > 1 ? '<button type="button" id="al-kiri" aria-label="Foto sebelumnya" class="absolute left-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 text-white flex items-center justify-center"><span class="material-symbols-outlined">chevron_left</span></button><button type="button" id="al-kanan" aria-label="Foto berikutnya" class="absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 text-white flex items-center justify-center"><span class="material-symbols-outlined">chevron_right</span></button><span id="al-no" class="absolute left-1/2 -translate-x-1/2 bottom-2 px-2.5 py-0.5 rounded-full bg-black/60 text-white text-xs"></span>' : '') + '</div>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400">' + tgl(r.Tanggal) + (r.Tempat ? ', ' + esc(r.Tempat) : '') + '</p><p class="text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-slate-200">' + esc(r.Deskripsi) + '</p></div>');
    var ganti = function (n) { i = (n + r.Foto.length) % r.Foto.length; document.getElementById('al-foto').src = r.Foto[i] || ''; var no = document.getElementById('al-no'); if (no) no.textContent = (i + 1) + ' / ' + r.Foto.length; };
    ganti(0);
    var k = document.getElementById('al-kiri'); if (k) { k.onclick = function () { ganti(i - 1); }; document.getElementById('al-kanan').onclick = function () { ganti(i + 1); }; }
  }

  function formDok(d, r, ulang) {
    r = r || { Foto: [], FotoURL: [] };
    var lama = r.Foto.map(function (id, i) { return { id: id, url: r.FotoURL[i] }; }), baru = [], buang = [], MAKS = 8;
    UI.openModal(r.DokumentasiID ? 'Ubah Dokumentasi' : 'Tambah Dokumentasi Kegiatan', '<form id="dk-f" class="flex flex-col gap-3">' +
      '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Ambil dari program kerja (opsional)</span><select name="KegiatanID" class="' + INPUT + '"><option value="">Kegiatan lain, isi sendiri</option>' + d.kegiatan.map(function (k) { return '<option value="' + esc(k.KegiatanID) + '"' + (k.KegiatanID === r.KegiatanID ? ' selected' : '') + '>' + esc(k.NamaKegiatan) + ' (' + tgl(k.TanggalMulai) + ')</option>'; }).join('') + '</select></label>' +
      '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Nama kegiatan *</span><input name="NamaKegiatan" required maxlength="160" value="' + esc(r.NamaKegiatan || '') + '" class="' + INPUT + '"></label>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="flex flex-col gap-1"><span class="' + LABEL + '">Tanggal *</span><input type="date" name="Tanggal" required value="' + esc(r.Tanggal || '') + '" class="' + INPUT + '"></label><label class="flex flex-col gap-1"><span class="' + LABEL + '">Tempat</span><input name="Tempat" value="' + esc(r.Tempat || '') + '" class="' + INPUT + '"></label></div>' +
      '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Deskripsi kegiatan *</span><textarea name="Deskripsi" rows="5" required minlength="10" maxlength="3000" class="' + INPUT + '" placeholder="Ceritakan jalannya kegiatan, peserta, dan hasilnya">' + esc(r.Deskripsi || '') + '</textarea></label>' +
      '<div class="flex flex-col gap-2"><span class="' + LABEL + '">Foto kegiatan * (maksimal ' + MAKS + ', foto pertama menjadi sampul)</span><div id="dk-foto" class="grid grid-cols-4 gap-2"></div><input type="file" id="dk-up" accept="image/*" multiple class="text-xs"></div>' +
      '<label class="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="Tampil" class="rounded"' + (r.Dipublikasikan === 'Tidak' ? '' : ' checked') + '> Tampilkan di halaman depan (bisa dilihat siapa saja)</label>' +
      '<div class="flex justify-end gap-2"><button type="button" id="dk-batal" class="btn-pill btn-outline text-sm">Batal</button><button type="submit" class="btn-pill btn-primary text-sm">Simpan</button></div></form>');
    var f = document.getElementById('dk-f'), kotak = document.getElementById('dk-foto');
    var gambar = function () {
      var x = lama.map(function (l) { return { u: l.url, k: 'l' + l.id }; }).concat(baru.map(function (b, i) { return { u: b, k: 'b' + i }; }));
      kotak.innerHTML = x.map(function (y) { return '<div class="relative aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-white/10"><img src="' + esc(y.u) + '" alt="" class="w-full h-full object-cover"><button type="button" data-x="' + esc(y.k) + '" aria-label="Hapus foto" class="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center"><span class="material-symbols-outlined text-base">close</span></button></div>'; }).join('') || '<p class="col-span-4 text-xs text-slate-500">Belum ada foto.</p>';
      kotak.querySelectorAll('[data-x]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-x'); if (k[0] === 'l') { buang.push(k.slice(1)); lama = lama.filter(function (l) { return l.id !== k.slice(1); }); } else baru.splice(Number(k.slice(1)), 1); gambar(); }; });
    };
    gambar();
    f.KegiatanID.onchange = function () { var k = d.kegiatan.filter(function (x) { return x.KegiatanID === f.KegiatanID.value; })[0]; if (k) { f.NamaKegiatan.value = k.NamaKegiatan; f.Tanggal.value = k.TanggalMulai; if (k.Tempat) f.Tempat.value = k.Tempat; } };
    document.getElementById('dk-up').onchange = async function () {
      var files = [].slice.call(this.files), el = this;
      for (var i = 0; i < files.length; i++) {
        if (lama.length + baru.length >= MAKS) { UI.toast('Maksimal ' + MAKS + ' foto per kegiatan.', 'warning'); break; }
        if (!/^image\//.test(files[i].type)) continue;
        try { baru.push(await UI.readFileAsDataUrl(files[i], { maxSide: 1400 })); } catch (e) { UI.toast(e.message, 'error'); }
      }
      el.value = ''; gambar();
    };
    document.getElementById('dk-batal').onclick = UI.closeModal;
    f.onsubmit = function (e) {
      e.preventDefault();
      if (!lama.length && !baru.length) { UI.toast('Unggah minimal satu foto kegiatan.', 'error'); return; }
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('osis.dokumentasiSave', { DokumentasiID: r.DokumentasiID, Periode: d.periode, KegiatanID: f.KegiatanID.value, NamaKegiatan: f.NamaKegiatan.value, Tanggal: f.Tanggal.value, Tempat: f.Tempat.value, Deskripsi: f.Deskripsi.value, Dipublikasikan: f.Tampil.checked ? 'Ya' : 'Tidak', fotoBaru: baru, hapusFoto: buang });
        UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) { UI.closeModal(); ulang(); }
      });
    };
  }

  global.OsisProker = { proker: proker, dokumentasi: dokumentasi, bukaAlbum: bukaAlbum };
})(window);
