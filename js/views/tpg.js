/**
 * tpg.js — v1.17.0 Menu TPG Guru: Laporan Kinerja harian, SPJ TPG, Rekap Laporan Kinerja, Rekapitulasi Penginputan
 * Bentuk cetak mengikuti format Kemenag Kab. Bogor. Data guru & jurnal hanya dibaca.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm';
  var LABEL = 'text-xs font-semibold block mb-1 text-slate-600 dark:text-slate-300';
  var H3 = 'font-title font-bold text-sm text-light-primary dark:text-dark-primary';
  var HARI = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var GOL = ['III/a', 'III/b', 'III/c', 'III/d', 'IV/a', 'IV/b', 'IV/c', 'IV/d', 'IV/e'], KUNING = '#FFC000', T = { f: 'helvetica' }, MAKS_FOTO = 12;
  var _p = '', _guru = '', _tab = '', _d = null, _kotor = false, _foto = {}, _logo = '', _semua = false;

  function dua(n) { return ('0' + n).slice(-2); }
  function bulanIni() { var d = new Date(); return d.getFullYear() + '-' + dua(d.getMonth() + 1); }
  function nmBulan(p) { return BULAN[Number(p.slice(5, 7)) - 1]; }
  function nmPeriode(p) { return nmBulan(p) + ' ' + p.slice(0, 4); }
  function akhirBulan(p) { return new Date(Number(p.slice(0, 4)), Number(p.slice(5, 7)), 0).getDate(); }
  function hariKe(p, d) { return new Date(Number(p.slice(0, 4)), Number(p.slice(5, 7)) - 1, d).getDay(); }
  function berikut(p) { var y = Number(p.slice(0, 4)), m = Number(p.slice(5, 7)) + 1; return m > 12 ? (y + 1) + '-01' : y + '-' + dua(m); }
  function tglPanjang(v) { return v ? dua(Number(v.slice(8, 10))) + ' ' + BULAN[Number(v.slice(5, 7)) - 1] + ' ' + v.slice(0, 4) : ''; }
  /** Nama huruf besar, gelar tetap: "Drs. H. AHMAD FAUZI, M.Pd.I" */
  function namaBesar(n) { var p = String(n || '').split(','), a = p.shift().split(/\s+/).map(function (w) { return /\.$/.test(w) && w.length > 2 || /^H\.$/i.test(w) ? w : w.toUpperCase(); }).join(' '); return [a].concat(p).join(','); }
  function rp(n) { return Number(n || 0).toLocaleString('id-ID'); }
  function pph(r) { return Math.round(r.kotor * r.persen / 100); }
  function ikon(n) { return '<span class="material-symbols-outlined text-base">' + n + '</span>'; }
  function tombol(id, ik, l, kls) { return '<button type="button" id="' + id + '" class="btn-pill ' + (kls || 'btn-outline') + ' text-xs">' + ikon(ik) + l + '</button>'; }
  /** Hari kerja (Senin-Jumat, atau Senin-Sabtu). sampai: batasi sampai tanggal ini (bulan berjalan) */
  function hariKerja(p, enam, sampai) { var o = []; for (var d = 1; d <= akhirBulan(p); d++) { var h = hariKe(p, d), t = p + '-' + dua(d); if (h === 0 || (h === 6 && !enam) || (sampai && t > sampai)) continue; o.push(dua(d)); } return o; }
  async function kirim(aksi, data) { try { return (await API.call(aksi, data)) || { success: false, message: 'Server tidak menjawab.' }; } catch (e) { return { success: false, message: 'Gagal terhubung ke server. Periksa koneksi internet.' }; } }
  async function siapPdf() { if (!(await Exporter.muatLib('pdf'))) return false; if (!_logo) _logo = await Exporter.logoDataUrl(); return true; }
  function namaBerkas(a, b) { return (a + '-' + b).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '').slice(0, 80); }
  function unduhBlob(blob, nama) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }
  function kertas(datar) {
    var k = UjianAdmView.alat.buatKertas();
    if (datar) { k.doc = new global.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }); k.L = 297; k.T = 210; k.baru = function () { this.doc.addPage('a4', 'landscape'); this.hal.push([]); this.y = 18; }; k.ruang = function (h) { if (this.y + h > 196) this.baru(); }; }
    k.tx = function (s, x, y, o) { return this.tulis(s, x, y, Object.assign({}, T, o)); };
    k.pas = function (s, x, y, w, o) { this.muat(s, x, y, w, Object.assign({}, T, o)); };
    k.pecah = function (s, w, uk) { var saya = this, o = []; this.huruf({ f: 'helvetica', uk: uk }); String(s || '').split('\n').forEach(function (b) { o = o.concat(saya.doc.splitTextToSize(AdministrasiView.mesin.bersih(b) || ' ', w)); }); return o; };
    return k;
  }

  /* ====================================================================
   * 1. DOKUMEN
   * ==================================================================== */
  /** Laporan Kinerja Harian (format lampiran: kop tengah, identitas, baris kuning akhir pekan, tanda tangan, foto) */
  function dokKinerja(d) {
    var k = kertas(), S = d.setelan, p = d.periode, X = 18, W = 174, th = "‘" + p.slice(2, 4);
    k.gambar(_logo, 93, 10, 24, 24, 'logo');
    k.pas(S.madrasah.toUpperCase(), 105, 39.5, 170, { uk: 12, b: true, rata: 'tengah' }); k.pas('KANTOR KEMENTERIAN AGAMA KABUPATEN ' + S.kabupaten.toUpperCase(), 105, 44.5, 170, { uk: 11, b: true, rata: 'tengah' });
    k.garis(18, 47.5, 192, 47.5, 1); k.tx('Laporan Kinerja Harian', 105, 54.5, { uk: 13, b: true, rata: 'tengah' }); k.tx('Bulan ' + nmBulan(p) + ' ' + th, 105, 60.5, { uk: 13, b: true, rata: 'tengah' }); k.y = 65;
    [['Nama', d.guru.nama], ['NIP', d.identitas.NIP], ['Jabatan', d.identitas.Jabatan], ['Pangkat', d.identitas.Pangkat], ['Golongan Ruang', d.identitas.Golongan]].forEach(function (b) {
      k.kotak(X, k.y, 76, 5.8, '', '#BFBFBF', 0.2); k.kotak(X + 76, k.y, 98, 5.8, '', '#BFBFBF', 0.2); k.tx(b[0], X + 3, k.y + 4.1, { uk: 10, b: true }); k.pas(b[1] || '-', X + 79, k.y + 4.1, 92, { uk: 10, b: true }); k.y += 5.8;
    }); k.y += 6;
    var L = [12, 30, 74, 58], kx = function (i) { return X + L.slice(0, i).reduce(function (a, b) { return a + b; }, 0); };
    var garisSel = function (y, h, isi) { L.forEach(function (w, i) { k.kotak(kx(i), y, w, h, isi || '', '#000000', 0.25); }); };
    var kepala = function () { garisSel(k.y, 8); ['No.', 'Tanggal', 'KEGIATAN', 'Output Kegiatan'].forEach(function (s, i) { k.tx(s, kx(i) + L[i] / 2, k.y + 5.4, { uk: 10, b: true, rata: 'tengah' }); }); k.y += 8; };
    var sekat = function () { if (k.y + 4.5 > 280) return; garisSel(k.y, 4.5, KUNING); k.y += 4.5; };
    kepala(); sekat(); var enam = S.hariKerja === '6', kerja = hariKerja(p, enam), no = 0, sblm = 0;
    kerja.forEach(function (dd) {
      var h = Number(dd), x = d.hari[dd] || { k: '', o: '' }, a = k.pecah(x.k, L[2] - 4, 9.5), b = k.pecah(x.o, L[3] - 4, 9.5); if (sblm && h - sblm > 1) sekat(); sblm = h; no++;
      while (a.length || b.length) {   // isian sangat panjang diteruskan ke halaman berikut
        var muat = Math.floor((280 - k.y - 4) / 4.2); if (muat < 2 || (Math.max(a.length, b.length) <= 45 && Math.max(a.length, b.length) > muat)) { k.baru(); kepala(); muat = Math.floor((280 - k.y - 4) / 4.2); }
        var n = Math.min(muat, Math.max(a.length, b.length)), t = Math.max(11.5, n * 4.2 + 4); if (k.y + t > 281) { k.baru(); kepala(); }
        garisSel(k.y, t); k.tx(String(no), kx(0) + L[0] / 2, k.y + 5.4, { uk: 10, rata: 'tengah' }); k.tx(HARI[hariKe(p, h)], kx(1) + L[1] / 2, k.y + 5, { uk: 9.5, rata: 'tengah' }); k.tx(h + ' ' + nmBulan(p) + th.replace('‘', "'"), kx(1) + L[1] / 2, k.y + 9.2, { uk: 9.5, rata: 'tengah' });
        a.splice(0, n).forEach(function (s, i) { k.tx(s, kx(2) + 2, k.y + 5 + i * 4.2, { uk: 9.5 }); }); b.splice(0, n).forEach(function (s, i) { k.tx(s, kx(3) + 2, k.y + 5 + i * 4.2, { uk: 9.5 }); }); k.y += t;
      }
    });
    if (k.y + 84 > 284) k.baru(); else k.y += 5; var y = k.y; k.kotak(X, y, W, 80, '', '#000000', 0.3);
    k.tx(S.tempat + ', ' + akhirBulan(p) + ' ' + nmPeriode(p), 105, y + 9, { uk: 10.5, b: true, rata: 'tengah' }); k.tx('Mengetahui', 28, y + 17, { uk: 10.5, b: true }); k.tx('Kepala Madrasah', 28, y + 22, { uk: 10.5, b: true }); k.pas(/kepala/i.test(d.identitas.Jabatan) ? d.identitas.Jabatan : 'Guru Mapel', 134, y + 22, 54, { uk: 10.5, b: true });
    k.pas(S.kepalaCetak || '......................................', 28, y + 41, 76, { uk: 10.5, b: true }); k.pas(d.guru.nama, 134, y + 41, 55, { uk: 10.5, b: true });
    k.tx('Mengesahkan', 105, y + 49, { uk: 10.5, b: true, rata: 'tengah' }); k.tx('Pengawas Madrasah', 105, y + 54, { uk: 10.5, b: true, rata: 'tengah' }); k.pas(S.pengawas || '......................................', 105, y + 73, 100, { uk: 10.5, b: true, rata: 'tengah' }); k.y = y + 86;
    if (d.foto.length) {
      if (k.y + 76 > 284) k.baru(); k.tx('Lampiran Photo Kegiatan.', X, k.y + 4, { uk: 10.5, b: true }); k.y += 8;
      d.foto.forEach(function (f, i) {
        var kol = i % 2, g = _foto[f.k], w = 84, h = 60; if (!kol && i && k.y + 68 > 286) k.baru(); var x = X + kol * 90, yy = k.y; k.kotak(x, yy, w, h, '#F8FAFC', '#94A3B8', 0.2);
        if (g) { var s = Math.min(w / g.w, h / g.h), gw = g.w * s, gh = g.h * s; k.gambar(g.src, x + (w - gw) / 2, yy + (h - gh) / 2, gw, gh, 'tpg-' + f.k); } else k.tx('Foto belum termuat', x + w / 2, yy + h / 2, { uk: 9, rata: 'tengah', warna: '#64748B' });
        if (f.ket) k.pas(f.ket, x + w / 2, yy + h + 4.2, w, { uk: 9, rata: 'tengah' }); if (kol || i === d.foto.length - 1) k.y += 68;
      });
    }
    return k;
  }
  function tglSpj() { return _d.tglSpj || berikut(_d.periode) + '-01'; }
  /** Tanda terima TPG (landscape, garis luar ganda) */
  function dokSpj(rows) {
    var k = kertas(true), S = _d.setelan, X = 16, L = [12, 62, 42, 17, 36, 30, 32, 34], W = 265, x = function (i) { return X + L.slice(0, i).reduce(function (a, b) { return a + b; }, 0); };
    ['TANDA TERIMA PEMBAYARAN TUNJANGAN PROFESI GURU RA/MADRASAH', 'DI LINGKUNGAN KANTOR KEMENTERIAN AGAMA KABUPATEN ' + S.kabupaten.toUpperCase(), 'PERIODE : ' + nmPeriode(_d.periode).toUpperCase()].forEach(function (s, i) { k.tx(s, 148.5, 18 + i * 5.6, { uk: 11.5, b: true, rata: 'tengah' }); });
    k.pas('NAMA LEMBAGA : ' + S.madrasah.toUpperCase() + ' ( ' + S.npsn + ' )', X, 38, 180, { uk: 10.5, b: true }); k.tx('KECAMATAN : ' + S.kecamatan.toUpperCase(), X + W, 38, { uk: 10.5, b: true, rata: 'kanan' }); k.y = 40.5;
    var atas, kepala = function () {
      atas = k.y; var y = k.y, c = function (i, s, h, yy) { k.kotak(x(i), yy || y, L[i], h, '', '#000000', 0.25); k.pas(s, x(i) + L[i] / 2, (yy || y) + h / 2 + 1.3, L[i] - 2, { uk: 10, b: true, rata: 'tengah' }); };
      c(0, 'No', 16); c(1, 'Nama Lengkap', 16); c(2, 'Peg ID/NUPTK', 16); c(3, 'Gol', 16); k.kotak(x(4), y, L[4] + L[5] + L[6], 7, '', '#000000', 0.25); k.tx('Jumlah Yang Diterima', x(4) + 49, y + 4.8, { uk: 10, b: true, rata: 'tengah' }); c(4, 'Jumlah Kotor', 9, y + 7); c(5, 'PPh 21', 9, y + 7); c(6, 'Jumlah Bersih', 9, y + 7); c(7, 'Tanda Tangan', 16); k.y += 16;
    }, tutup = function () { k.kotak(X - 0.7, atas - 0.7, W + 1.4, k.y - atas + 1.4, '', '#000000', 0.35); };
    kepala(); var list = rows.concat(rows.length < 25 ? [null] : []);
    list.forEach(function (r, i) {
      var h = 10; if (k.y + h > 192) { tutup(); k.baru(); kepala(); } L.forEach(function (w, n) { k.kotak(x(n), k.y, w, h, '', '#000000', 0.25); }); if (r) {
        var y = k.y + 6.3; k.tx(String(i + 1), x(0) + 6, y, { uk: 10, rata: 'tengah' }); k.pas(namaBesar(r.nama), x(1) + 2, y, L[1] - 3, { uk: 10 }); k.pas(r.peg, x(2) + L[2] / 2, y, L[2] - 2, { uk: 10, rata: 'tengah' }); k.tx(r.gol, x(3) + L[3] / 2, y, { uk: 10, rata: 'tengah' });
        [r.kotor, pph(r), r.kotor - pph(r)].forEach(function (v, n) { k.tx(rp(v), x(5 + n) - 2, y, { uk: 10, rata: 'kanan' }); }); k.tx(String(i + 1), i % 2 ? x(7) + L[7] / 2 : x(7) + 2, y, { uk: 9 });
      } k.y += h;
    }); tutup();
    k.ruang(42); var y = k.y + 8, X2 = 196; k.tx(S.tempat + ', ' + tglPanjang(tglSpj()), X2, y, { uk: 10.5 }); k.tx('Kepala Madrasah', X2, y + 5.4, { uk: 10.5 }); var w = Math.min(84, k.lebar(AdministrasiView.mesin.bersih(S.kepalaCetak), { f: 'helvetica', b: true, uk: 10.5 })); k.pas(S.kepalaCetak || '..............................', X2, y + 29, 84, { uk: 10.5, b: true, min: 7 }); if (w) k.garis(X2, y + 29.9, X2 + w, y + 29.9, 0.3);
    k.pas('Catatan : SPJ Dikirimkan ke Seksi Dikmad paling lambat setiap tanggal 4 bulan selanjutnya', X, y + 20, 170, { uk: 10, b: true, i: true }); return k;
  }
  /** Status berkas: otomatis dari isian, kecuali ditetapkan pengelola */
  function statusRekap(g) {
    var s = (_d.rekap.status || {})[g.id]; if (s) return s; return persen(g.id, _d.periode).lengkapBulan ? 'ada' : 'tidak';
  }
  function dokRekap() {
    var k = kertas(), S = _d.setelan, P = _d.penerima, X = 20, L = [12, 50, 34, 16, 28, 30], x = function (i) { return X + L.slice(0, i).reduce(function (a, b) { return a + b; }, 0); }, tt = function (s, y, uk) { k.tulis(s, 105, y, { uk: uk || 13, b: true, rata: 'tengah' }); };
    tt('PERNYATAAN BERKAS LAPORAN BULANAN', 22); tt('GURU SERTIFIKASI', 28); tt('BULAN ' + nmBulan(_d.periode).toUpperCase() + ' TAHUN ' + _d.periode.slice(0, 4), 34); k.y = 42;
    k.para('Yang bertandatangan di bawah ini Kepala Madrasah ' + S.madrasah + ' (' + S.npsn + ') Kecamatan ' + S.kecamatan + ' menerangkan bahwa Laporan Bulanan Guru penerima TPG di madrasah ini dinyatakan sebagai berikut :', { x: X, w: 170, jarak: 4 });
    var kepala = function () { ['No.', 'Nama Lengkap', 'NPK', 'Gol', 'Kategori TPG', ''].forEach(function (s, i) { k.kotak(x(i), k.y, L[i], 12, '', '#666666', 0.3); if (s) k.tulis(s, x(i) + L[i] / 2, k.y + 7.4, { uk: 10.5, rata: 'tengah' }); }); k.tulis('Absensi dan', x(5) + 15, k.y + 5.2, { uk: 10, rata: 'tengah' }); k.tulis('Laporan Bulanan', x(5) + 15, k.y + 9.4, { uk: 10, rata: 'tengah' }); k.y += 12; };
    kepala(); P.forEach(function (g, i) {
      if (k.y + 9 > 278) { k.baru(); kepala(); } L.forEach(function (w, n) { k.kotak(x(n), k.y, w, 9, '', '#666666', 0.3); }); var y = k.y + 5.8; [String(i + 1), namaBesar(g.nama), g.npk, g.gol, g.kat].forEach(function (s, n) { k.muat(s, x(n) + L[n] / 2, y, L[n] - 2, { uk: 10.5, rata: 'tengah' }); });
      var st = statusRekap(g), cx = x(5) + 15, bag = ['Ada', ' / ', 'Tidak', ' (*)'], ws = bag.map(function (b) { return k.lebar(b, { uk: 10.5 }); }), px = cx - ws.reduce(function (a, b) { return a + b; }, 0) / 2;
      bag.forEach(function (b, n) { k.tulis(b.trim(), px + (/^ /.test(b) ? k.lebar(' ', { uk: 10.5 }) : 0), y, { uk: 10.5 }); if ((n === 0 && st === 'tidak') || (n === 2 && st === 'ada')) k.garis(px - 0.6, y - 1.2, px + ws[n] + 0.6, y - 1.2, 0.35); px += ws[n]; }); k.y += 9;
    });
    k.y += 4; k.para('Demikian pernyataan ini kami buat dengan sungguh-sungguh, agar dipergunakan sebagaimana mestinya.', { x: X, w: 170 }); k.ruang(66); var y0 = k.y + 6, X2 = 118;
    if (_d.rekap.tgl) k.tulis(S.tempat + ', ' + tglPanjang(_d.rekap.tgl), X2, y0); else { k.tulis(S.tempat + ',', X2, y0); k.tulis(berikut(_d.periode).slice(0, 4), X2 + 48, y0); } k.tulis('Pengawas Pembina,', 26, y0 + 5.6); k.tulis('Kepala ' + S.madrasah, X2, y0 + 5.6);
    k.muat(S.pengawas || '..............................', 26, y0 + 32, 84, { b: true, uk: 12 }); k.muat(S.kepalaCetak || '..............................', X2, y0 + 32, 74, { b: true, uk: 12 }); k.tulis('NIP. ' + S.pengawasNip, 26, y0 + 37.6); k.tulis('NIP. ' + S.kepalaNip, X2, y0 + 37.6);
    k.tulis('Catatan :', X, y0 + 47, { uk: 10 }); k.tulis('Pernyataan ini diserahkan ke Seksi Dikmad paling lambat tanggal 5 Setiap Bulan berikutnya.', X + 5, y0 + 51.6, { uk: 10 }); k.tulis('(*) Coret Yang Tidak Perlu', X + 5, y0 + 56, { uk: 10 }); return k;
  }
  function dokGrafik(list, rata) {
    var k = kertas(); k.tx('REKAPITULASI PENGINPUTAN LAPORAN KINERJA GURU', 105, 20, { uk: 13, b: true, rata: 'tengah' }); k.pas(_d.setelan.madrasah.toUpperCase() + ' • ' + nmPeriode(_d.periode).toUpperCase(), 105, 26, 174, { uk: 11, b: true, rata: 'tengah' });
    k.tx('Rata-rata terisi: ' + rata + '%   •   Lengkap: ' + list.filter(function (r) { return r.x === 100; }).length + '   •   Sebagian: ' + list.filter(function (r) { return r.x > 0 && r.x < 100; }).length + '   •   Belum mengisi: ' + list.filter(function (r) { return !r.x; }).length, 105, 33, { uk: 10, rata: 'tengah' }); k.y = 39;
    list.forEach(function (r, i) { if (k.y + 8 > 284) k.baru(); var y = k.y; k.tx((i + 1) + '.', 18, y + 5, { uk: 9.5 }); k.pas(r.nama, 25, y + 5, 62, { uk: 9.5 }); k.kotak(90, y + 1.6, 70, 4.6, '#E2E8F0'); if (r.x) k.kotak(90, y + 1.6, 70 * r.x / 100, 4.6, r.x === 100 ? '#15803D' : '#D97706'); k.tx(r.n + '/' + r.dari + ' hari', 163, y + 5, { uk: 9.5 }); k.tx(r.x + '%', 192, y + 5, { uk: 9.5, b: true, rata: 'kanan' }); k.y += 8; }); return k;
  }

  /* ---- Excel & Word: dirakit langsung sebagai berkas Office, bentuk mengikuti lampiran ---- */
  function x5(s) { return String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NSR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006/';
  async function excelSpj(rows) {
    if (!(await Exporter.muatLib('zip'))) throw new Error('Pembuat Excel gagal dimuat. Periksa koneksi internet lalu coba lagi.');
    var S = _d.setelan, z = new global.JSZip(), brs = [], gab = ['A1:H1', 'A2:H2', 'A3:H3', 'A5:E5', 'F5:H5', 'A6:A7', 'B6:B7', 'C6:C7', 'D6:D7', 'E6:G6', 'H6:H7'];
    var t = function (r, v, s) { return '<c r="' + r + '" s="' + s + '"' + (v === '' ? '/>' : ' t="inlineStr"><is><t xml:space="preserve">' + x5(v) + '</t></is></c>'); }, n = function (r, v, s, f) { return '<c r="' + r + '" s="' + s + '">' + (f ? '<f>' + f + '</f>' : '') + '<v>' + v + '</v></c>'; }, b = function (i, h, isi) { brs.push('<row r="' + i + '"' + (h ? ' ht="' + h + '" customHeight="1"' : '') + '>' + isi + '</row>'); };
    b(1, 0, t('A1', 'TANDA TERIMA PEMBAYARAN TUNJANGAN PROFESI GURU RA/MADRASAH', 1)); b(2, 0, t('A2', 'DI LINGKUNGAN KANTOR KEMENTERIAN AGAMA KABUPATEN ' + S.kabupaten.toUpperCase(), 1)); b(3, 0, t('A3', 'PERIODE : ' + nmPeriode(_d.periode).toUpperCase(), 1)); b(4, 7.5, '');
    b(5, 15.75, t('A5', 'NAMA LEMBAGA : ' + S.madrasah.toUpperCase() + ' ( ' + S.npsn + ' )', 2) + t('F5', 'KECAMATAN : ' + S.kecamatan.toUpperCase(), 3));
    b(6, 21, ['No', 'Nama Lengkap', 'Peg ID/NUPTK', 'Gol', 'Jumlah Yang Diterima', '', '', 'Tanda Tangan'].map(function (v, i) { return t('ABCDEFGH'[i] + 6, v, 4); }).join('')); b(7, 26.25, ['', '', '', '', 'Jumlah Kotor', 'PPh 21', 'Jumlah Bersih', ''].map(function (v, i) { return t('ABCDEFGH'[i] + 7, v, 4); }).join(''));
    var r = 8; rows.forEach(function (x, i) { b(r, 27.95, n('A' + r, i + 1, 5) + t('B' + r, namaBesar(x.nama), 6) + t('C' + r, x.peg, 5) + t('D' + r, x.gol, 5) + n('E' + r, x.kotor, 7) + n('F' + r, pph(x), 7, 'ROUND(E' + r + '*' + x.persen + '%,0)') + n('G' + r, x.kotor - pph(x), 7, 'E' + r + '-F' + r) + n('H' + r, i + 1, i % 2 ? 5 : 8)); r++; });
    b(r, 27.95, 'ABCDEFGH'.split('').map(function (c) { return t(c + r, '', 5); }).join('')); var a = r + 1; b(a, 17.45, t('G' + a, S.tempat + ', ' + tglPanjang(tglSpj()), 9)); b(a + 1, 0, t('G' + (a + 1), 'Kepala Madrasah', 9)); b(a + 3, 0, t('A' + (a + 3), 'Catatan : SPJ Dikirimkan ke Seksi Dikmad paling lambat setiap tanggal 4 bulan selanjutnya', 10)); b(a + 5, 0, t('G' + (a + 5), namaBesar(S.kepalaCetak), 11)); gab.push('A' + (a + 3) + ':E' + (a + 5));
    var F = function (e) { return '<font>' + (e || '') + '<sz val="11"/><name val="Calibri"/><family val="2"/></font>'; }, g = '<left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/>', xf = function (fo, bo, num, h, w) { return '<xf numFmtId="' + num + '" fontId="' + fo + '" fillId="0" borderId="' + bo + '" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="' + h + '" vertical="center"' + (w ? ' wrapText="1"' : '') + '/></xf>'; };
    z.file('[Content_Types].xml', XML + '<Types xmlns="' + PKG + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
    z.file('_rels/.rels', XML + '<Relationships xmlns="' + PKG + 'relationships"><Relationship Id="rId1" Type="' + NSR + '/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    z.file('xl/_rels/workbook.xml.rels', XML + '<Relationships xmlns="' + PKG + 'relationships"><Relationship Id="rId1" Type="' + NSR + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + NSR + '/styles" Target="styles.xml"/></Relationships>');
    z.file('xl/workbook.xml', XML + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + NSR + '"><sheets><sheet name="SPJ ' + x5(nmPeriode(_d.periode)) + '" sheetId="1" r:id="rId1"/></sheets><calcPr fullCalcOnLoad="1"/></workbook>');
    z.file('xl/styles.xml', XML + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="4">' + F() + F('<b/>') + F('<b/><i/>') + F('<b/><u/>') + '</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + g + '</border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' + xf(1, 0, 0, 'center') + xf(1, 0, 0, 'left') + xf(1, 0, 0, 'right') + xf(1, 1, 0, 'center', 1) + xf(0, 1, 0, 'center') + xf(0, 1, 0, 'left', 1) + xf(0, 1, 164, 'right') + xf(0, 1, 0, 'left') + xf(0, 0, 0, 'left') + xf(2, 0, 0, 'left', 1) + xf(3, 0, 0, 'left') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    z.file('xl/worksheets/sheet1.xml', XML + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols>' + [5.9, 30, 20, 8, 17.2, 14.3, 16, 21.5].map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + brs.join('') + '</sheetData><mergeCells count="' + gab.length + '">' + gab.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>');
    return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
  }
  async function wordRekap() {
    if (!(await Exporter.muatLib('zip'))) throw new Error('Pembuat Word gagal dimuat. Periksa koneksi internet lalu coba lagi.');
    var S = _d.setelan, z = new global.JSZip();
    var r = function (s, o) { o = o || {}; return '<w:r><w:rPr>' + (o.b ? '<w:b/>' : '') + (o.st ? '<w:strike/>' : '') + '<w:sz w:val="' + (o.sz || 22) + '"/>' + (o.u ? '<w:u w:val="single"/>' : '') + '</w:rPr><w:t xml:space="preserve">' + x5(s) + '</w:t></w:r>'; };
    var p = function (isi, o) { o = o || {}; return '<w:p><w:pPr>' + (o.kn ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.at || 0) + '" w:after="' + (o.bw || 0) + '"/>' + (o.ind ? '<w:ind w:left="' + o.ind + '"/>' : '') + '<w:jc w:val="' + (o.j || 'left') + '"/></w:pPr>' + isi + '</w:p>'; };
    var sel = function (w, isi) { return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + isi + '</w:tc>'; }, L = [620, 2700, 1800, 850, 1500, 2060];
    var baris = function (sl, kep) { return '<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="' + (kep ? 620 : 500) + '" w:hRule="atLeast"/>' + (kep ? '<w:tblHeader/>' : '') + '</w:trPr>' + sl.map(function (s, i) { return sel(L[i], p(s, { j: 'center' })); }).join('') + '</w:tr>'; };
    var bd = function (v) { return ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (n) { return '<w:' + n + ' w:val="' + v + '" w:sz="4" w:space="0" w:color="808080"/>'; }).join(''); }, tb = function (L, v, isi) { return '<w:tbl><w:tblPr><w:tblW w:w="' + L.reduce(function (a, b) { return a + b; }, 0) + '" w:type="dxa"/><w:tblBorders>' + bd(v) + '</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' + L.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' + isi + '</w:tbl>'; };
    var isi = p(r('PERNYATAAN BERKAS LAPORAN BULANAN', { b: 1, sz: 24 }), { j: 'center' }) + p(r('GURU SERTIFIKASI', { b: 1, sz: 24 }), { j: 'center' }) + p(r('BULAN ' + nmBulan(_d.periode).toUpperCase() + ' TAHUN ' + _d.periode.slice(0, 4), { b: 1, sz: 24 }), { j: 'center', bw: 320 }) +
      p(r('Yang bertandatangan di bawah ini Kepala Madrasah ' + S.madrasah + ' (' + S.npsn + ') Kecamatan ' + S.kecamatan + ' menerangkan bahwa Laporan Bulanan Guru penerima TPG di madrasah ini dinyatakan sebagai berikut :'), { j: 'both', bw: 200 }) +
      tb(L, 'single', baris(['No.', 'Nama Lengkap', 'NPK', 'Gol', 'Kategori TPG', 'Absensi dan Laporan Bulanan'].map(function (s) { return r(s, { sz: 20 }); }), 1) + _d.penerima.map(function (g, i) { var st = statusRekap(g), o = { sz: 20 }; return baris([r(i + 1, o), r(namaBesar(g.nama), o), r(g.npk, o), r(g.gol, o), r(g.kat, o), r('Ada', { sz: 20, st: st === 'tidak' }) + r(' / ', o) + r('Tidak', { sz: 20, st: st === 'ada' }) + r(' (*)', o)]); }).join('')) +
      p(r('Demikian pernyataan ini kami buat dengan sungguh-sungguh, agar dipergunakan sebagaimana mestinya.'), { j: 'both', at: 240, bw: 240 });
    var kolom = function (a) { return a.map(function (x) { return p(x, { kn: 1 }); }).join(''); };
    isi += tb([5000, 4530], 'nil', '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + sel(5000, kolom([r(' '), r('Pengawas Pembina,'), r(' '), r(' '), r(' '), r(' '), r(S.pengawas || '.............................', { b: 1, u: 1 }), r('NIP. ' + S.pengawasNip)])) + sel(4530, kolom([r(S.tempat + ', ' + (_d.rekap.tgl ? tglPanjang(_d.rekap.tgl) : '                              ' + berikut(_d.periode).slice(0, 4))), r('Kepala ' + S.madrasah), r(' '), r(' '), r(' '), r(' '), r(S.kepalaCetak || '.............................', { b: 1, u: 1 }), r('NIP. ' + S.kepalaNip)])) + '</w:tr>') +
      p(r('Catatan :', { sz: 18 }), { at: 200 }) + p(r('Pernyataan ini diserahkan ke Seksi Dikmad paling lambat tanggal 5 Setiap Bulan berikutnya.', { sz: 18 }), { ind: 340 }) + p(r('(*) Coret Yang Tidak Perlu', { sz: 18 }), { ind: 340 });
    z.file('[Content_Types].xml', XML + '<Types xmlns="' + PKG + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
    z.file('_rels/.rels', XML + '<Relationships xmlns="' + PKG + 'relationships"><Relationship Id="rId1" Type="' + NSR + '/officeDocument" Target="word/document.xml"/></Relationships>'); z.file('word/_rels/document.xml.rels', XML + '<Relationships xmlns="' + PKG + 'relationships"><Relationship Id="rId1" Type="' + NSR + '/styles" Target="styles.xml"/></Relationships>');
    var W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'; z.file('word/styles.xml', XML + '<w:styles ' + W + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Cambria" w:hAnsi="Cambria" w:cs="Cambria"/><w:sz w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>');
    z.file('word/document.xml', XML + '<w:document ' + W + '><w:body>' + isi + '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="900" w:right="1300" w:bottom="900" w:left="1400" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>');
    return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
  }

  /* ====================================================================
   * 2. HALAMAN
   * ==================================================================== */
  function render(main, sub) {
    var tabs = Auth.subTabs('tpg'); if (!tabs.length) { main.innerHTML = '<p class="text-sm text-slate-500">Menu ini hanya untuk akun guru.</p>'; return; }
    var tab = tabs.some(function (t) { return t.id === sub; }) ? sub : tabs[0].id; if (!_p) _p = bulanIni();
    if (_kotor && _tab && _tab !== tab && !confirm('Isian belum disimpan. Buang perubahan itu?')) { App.navigate('app/tpg/' + _tab); return; }
    if (_kotor && _tab === tab && _d) { pasang(main, tab); return; }
    _kotor = false; _tab = tab; muat(main, tab);
  }
  async function muat(main, tab) {
    main.innerHTML = '<div id="tpg-akar" class="view-enter"><div class="sirfal-card p-6 text-sm text-slate-500">Memuat ' + esc(nmPeriode(_p)) + '...</div></div>'; var akar = document.getElementById('tpg-akar');
    var r = tab === 'kinerja' ? await kirim('tpg.kinerja', { periode: _p, guruId: _guru }) : await kirim('tpg.bulan', { periode: _p }); if (!document.body.contains(akar)) return;
    if (!r.success) {
      if (_guru) { _guru = ''; muat(main, tab); return; }   // mis. ganti peran dari pengelola ke guru
      akar.innerHTML = '<div class="sirfal-card p-6 flex flex-col gap-3 items-start"><p class="text-sm text-danger">' + esc(/aksi|tidak dikenal/i.test(r.message) ? r.message + ' Pastikan Apps Script sudah versi 1.17.0.' : r.message) + '</p>' + tombol('tpg-ulang', 'refresh', 'Coba Lagi') + '</div>'; document.getElementById('tpg-ulang').onclick = function () { muat(main, tab); }; return;
    }
    _d = r.data; if (tab === 'kinerja' && _d.kelola) _guru = _d.guru.id; pasang(main, tab);
  }
  function pasang(main, tab) {
    var y = Number(_p.slice(0, 4)), th = []; for (var i = new Date().getFullYear() + 1; i >= Math.min(y, new Date().getFullYear() - 3); i--) th.push(i);
    main.innerHTML = '<div id="tpg-akar" class="view-enter"><div class="sirfal-card p-4 mb-4 flex flex-wrap items-end gap-3"><div class="w-36"><label class="' + LABEL + '" for="tpg-bln">Bulan</label><select id="tpg-bln" class="' + INPUT + '">' + BULAN.map(function (b, i) { return '<option value="' + dua(i + 1) + '"' + (dua(i + 1) === _p.slice(5) ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select></div><div class="w-28"><label class="' + LABEL + '" for="tpg-thn">Tahun</label><select id="tpg-thn" class="' + INPUT + '">' + th.map(function (t) { return '<option' + (t === y ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
      (tab === 'kinerja' && _d.kelola ? '<div class="flex-1 min-w-[200px]"><label class="' + LABEL + '" for="tpg-guru">Guru</label><select id="tpg-guru" class="' + INPUT + '">' + _d.daftar.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === _d.guru.id ? ' selected' : '') + '>' + esc(g.nama) + '</option>'; }).join('') + '</select></div>' : '') + (_d.kelola ? tombol('tpg-lembaga', 'apartment', 'Data Lembaga') : '') + '</div><div id="tpg-isi"></div></div>';
    var ganti = function () { if (_kotor && !confirm('Isian belum disimpan. Buang dan buka yang lain?')) { pasang(main, tab); return; } _kotor = false; _p = document.getElementById('tpg-thn').value + '-' + document.getElementById('tpg-bln').value; var g = document.getElementById('tpg-guru'); if (g) _guru = g.value; muat(main, tab); };
    ['tpg-bln', 'tpg-thn', 'tpg-guru'].forEach(function (i) { var e = document.getElementById(i); if (e) e.onchange = ganti; }); var l = document.getElementById('tpg-lembaga'); if (l) l.onclick = function () { if (_kotor) { UI.toast('Simpan dulu isian yang sedang dikerjakan.', 'info'); return; } formLembaga(main, tab); };
    HAL[tab](document.getElementById('tpg-isi'), main);
  }
  function formLembaga(main, tab) {
    var S = _d.setelan, i = function (k, l, ph) { return '<div><label class="' + LABEL + '" for="tl-' + k + '">' + l + '</label><input id="tl-' + k + '" name="' + k + '" value="' + esc(S[k]) + '" placeholder="' + esc(ph || '') + '" maxlength="100" class="' + INPUT + '"></div>'; };
    UI.openModal('Data Lembaga untuk TPG', '<form id="tl" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' + i('npsn', 'NPSN') + i('kecamatan', 'Kecamatan') + i('kabupaten', 'Kabupaten') + i('tempat', 'Tempat tanda tangan') + i('kepala', 'Nama Kepala di dokumen', S.kepalaData) + i('kepalaNip', 'NIP Kepala (boleh kosong)') + i('pengawas', 'Pengawas madrasah') + i('pengawasNip', 'NIP pengawas') +
      '<div class="sm:col-span-2"><label class="' + LABEL + '" for="tl-hariKerja">Hari kerja di laporan kinerja</label><select id="tl-hariKerja" name="hariKerja" class="' + INPUT + '"><option value="5">Senin sampai Jumat (sesuai format)</option><option value="6"' + (S.hariKerja === '6' ? ' selected' : '') + '>Senin sampai Sabtu</option></select></div><p class="sm:col-span-2 text-xs text-slate-500">Nama Kepala yang dikosongkan mengikuti Data Guru & Staf.</p><div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div></form>');
    var f = document.getElementById('tl'); f.onsubmit = async function (e) { e.preventDefault(); var v = {}; new FormData(f).forEach(function (x, k) { v[k] = x; }); var b = f.querySelector('[type=submit]'); b.disabled = true; var r = await kirim('tpg.setelanSave', v); b.disabled = false; UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) { UI.closeModal(); muat(main, tab); } };
  }
  /** Kiri isian, kanan pratinjau */
  function duaPanel(el, kiri, l1) {
    el.innerHTML = '<div class="adm-tab xl:hidden mb-4" role="tablist"><button type="button" role="tab" data-panel="isian" aria-selected="true">' + l1 + '</button><button type="button" role="tab" data-panel="desain" aria-selected="false">Hasil Cetak</button></div><div class="adm-dua" data-aktif="isian"><div id="adm-form" class="flex flex-col gap-4 min-w-0">' + kiri + '</div><div id="adm-desain"><div id="tpg-pra"><p class="text-sm text-slate-500 p-6">Menyiapkan pratinjau...</p></div></div></div>';
    el.querySelectorAll('[data-panel]').forEach(function (b) { b.onclick = function () { el.querySelector('.adm-dua').setAttribute('data-aktif', b.getAttribute('data-panel')); el.querySelectorAll('[data-panel]').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); }); }; });
  }
  function pratinjau(buat) {
    var jam = 0; return function () { clearTimeout(jam); jam = setTimeout(async function () { var e = document.getElementById('tpg-pra'); if (!e) return; if (!(await siapPdf())) { e.innerHTML = '<p class="text-sm text-danger p-6">Pratinjau belum bisa dimuat. Periksa koneksi internet lalu buka ulang.</p>'; return; } if (!document.body.contains(e)) return; var k = buat(); e.innerHTML = UjianAdmView.alat.svg(k) + '<p class="text-xs text-slate-500 text-center">' + k.hal.length + ' halaman A4</p>'; }, 150); };
  }
  async function keluarkan(b, buat, nama, cetak) {
    var j = cetak ? global.open('', '_blank') : null; b.disabled = true;
    try { if (!(await siapPdf())) throw new Error('PDF gagal disiapkan. Periksa koneksi internet lalu coba lagi.'); var k = await buat(); if (j) { k.doc.autoPrint(); j.location.href = URL.createObjectURL(k.doc.output('blob')); } else k.doc.save(nama + '.pdf'); } catch (e) { if (j) j.close(); UI.toast(e.message, 'error'); } b.disabled = false;
  }

  /* ---- foto lampiran ---- */
  function ukur(src) { return new Promise(function (ok) { var g = new Image(); g.onload = function () { ok({ src: src, w: g.naturalWidth, h: g.naturalHeight }); }; g.onerror = function () { ok(null); }; g.src = src; }); }
  async function muatFoto() {
    var d = _d, perlu = d.foto.filter(function (f) { return !_foto[f.k]; }).map(function (f) { return f.k; });
    for (var i = 0; i < perlu.length; i += 3) { var r = await kirim('tpg.foto', { periode: d.periode, guruId: d.guru.id, k: perlu.slice(i, i + 3) }); if (r.success) for (var n in r.data) { var u = await ukur(r.data[n]); if (u) _foto[n] = u; } }
    return !d.foto.some(function (f) { return !_foto[f.k]; });
  }

  /** Persentase hari kerja yang sudah lengkap (kegiatan + output). Bulan berjalan dihitung sampai hari ini. */
  function persen(gid, p) {
    var b = _d.isian.filter(function (x) { return x.g === gid && x.p === p; })[0], ada = {}, enam = _d.setelan.hariKerja === '6'; String((b && b.h) || '').split(',').forEach(function (h) { if (h) ada[h] = 1; });
    var h = hariKerja(p, enam, _d.hariIni), semua = hariKerja(p, enam), n = h.filter(function (x) { return ada[x]; }).length; return { n: n, dari: h.length, x: h.length ? (n === h.length ? 100 : Math.min(99, Math.round(n / h.length * 100))) : 0, lengkapBulan: semua.every(function (x) { return ada[x]; }) };
  }

  var HAL = {
    kinerja: function (el, main) {
      var d = _d, edit = d.milikSaya, enam = d.setelan.hariKerja === '6', kerja = hariKerja(d.periode, enam), dis = edit ? '' : ' disabled', I = d.identitas;
      var idt = function (k, l, ph) { return '<div class="min-w-0"><label class="' + LABEL + '" for="tk-' + k + '">' + l + '</label><input id="tk-' + k + '" data-id="' + k + '" value="' + esc(I[k]) + '" placeholder="' + (ph || '') + '" maxlength="80" class="' + INPUT + '"' + dis + '></div>'; }, lalu = 0;
      duaPanel(el, '<div class="sirfal-card p-5"><h2 class="font-title font-bold text-lg">Laporan Kinerja ' + esc(nmPeriode(d.periode)) + '</h2><p class="text-sm text-slate-600 dark:text-slate-300">' + esc(d.guru.nama) + '</p>' + (edit ? '' : '<p class="text-xs rounded-xl bg-info-bg text-info p-3 mt-3">Laporan ini hanya bisa diisi oleh guru yang bersangkutan. Anda bisa melihat dan mencetaknya.</p>') +
        '<div class="mt-3"><div class="flex justify-between text-xs font-semibold mb-1"><span id="tk-teks"></span><span id="tk-persen" class="tabular-nums"></span></div><div class="h-2.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden"><div id="tk-bar" class="h-full rounded-full bg-green-700" style="width:0"></div></div></div>' +
        '<div class="flex flex-wrap gap-2 mt-4">' + (edit ? tombol('tk-simpan', 'save', 'Simpan', 'btn-primary') + tombol('tk-jurnal', 'auto_stories', 'Ambil dari Jurnal Mengajar', 'btn-mint') : '') + tombol('tk-cetak', 'print', 'Cetak') + tombol('tk-pdf', 'picture_as_pdf', 'Unduh PDF') + '</div></div>' +
        '<div class="sirfal-card p-5"><h3 class="' + H3 + ' mb-3">Identitas</h3><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' + idt('NIP', 'NIP / NUPTK / NPK') + idt('Jabatan', 'Jabatan') + idt('Pangkat', 'Pangkat', 'Contoh: Penata Muda') + idt('Golongan', 'Golongan ruang', 'Contoh: III/a') + '</div></div>' +
        '<div class="sirfal-card p-5"><h3 class="' + H3 + ' mb-1">Kegiatan harian</h3><p class="text-xs text-slate-500 mb-2">Satu hari dihitung terisi bila kegiatan dan outputnya sudah ditulis.</p>' + kerja.map(function (dd, i) {
          var n = Number(dd), x = d.hari[dd] || { k: '', o: '' }, depan = d.periode + '-' + dd > d.hariIni, sek = lalu && n - lalu > 1 ? '<div class="h-2 rounded-full my-3" style="background:' + KUNING + '" aria-hidden="true"></div>' : ''; lalu = n;
          var ta = function (k, l, ph) { return '<textarea data-h="' + dd + '" data-f="' + k + '" rows="2" maxlength="1000" placeholder="' + (depan ? 'Belum tiba' : ph) + '" aria-label="' + l + ' ' + n + ' ' + nmBulan(d.periode) + '" class="' + INPUT + '"' + (depan ? ' disabled' : dis) + '>' + esc(x[k]) + '</textarea>'; };
          return sek + '<div class="py-3 border-t border-slate-200 dark:border-white/10' + (depan ? ' opacity-60' : '') + '"><div class="flex items-center justify-between gap-2 mb-1.5"><p class="text-sm font-bold">' + (i + 1) + '. ' + HARI[hariKe(d.periode, n)] + ', ' + n + ' ' + nmBulan(d.periode) + '</p>' + (edit && !depan ? '<button type="button" data-libur="' + dd + '" class="text-xs font-semibold text-light-primary dark:text-dark-primary underline min-h-[32px]">Tandai libur</button>' : '') + '</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' + ta('k', 'Kegiatan', 'Kegiatan') + ta('o', 'Output', 'Output kegiatan') + '</div></div>';
        }).join('') + (edit ? '<div class="pt-3">' + tombol('tk-simpan2', 'save', 'Simpan', 'btn-primary') + '</div>' : '') + '</div>' +
        '<div class="sirfal-card p-5"><h3 class="' + H3 + ' mb-1">Lampiran foto kegiatan</h3><p class="text-xs text-slate-500 mb-3">Maksimal ' + MAKS_FOTO + ' foto per bulan. Foto tersimpan privat dan langsung tersimpan saat dipilih.</p><div id="tk-foto"></div></div>', 'Isi Laporan');
      var gambar = pratinjau(function () { return dokKinerja(d); });
      function hitung() { var b = kerja.filter(function (x) { return d.periode + '-' + x <= d.hariIni; }), n = b.filter(function (x) { var y = d.hari[x]; return y && y.k.trim() && y.o.trim(); }).length, ps = b.length ? (n === b.length ? 100 : Math.min(99, Math.round(n / b.length * 100))) : 0; document.getElementById('tk-teks').textContent = n + ' dari ' + b.length + ' hari kerja terisi' + (b.length < kerja.length ? ' (sampai hari ini)' : ''); document.getElementById('tk-persen').textContent = ps + '%'; document.getElementById('tk-bar').style.width = ps + '%'; }
      function ubah() { _kotor = true; hitung(); gambar(); }
      el.querySelectorAll('[data-id]').forEach(function (b) { b.oninput = function () { I[b.getAttribute('data-id')] = b.value; ubah(); }; });
      el.querySelectorAll('[data-h]').forEach(function (b) { b.oninput = function () { var h = b.getAttribute('data-h'), x = d.hari[h] = d.hari[h] || { k: '', o: '' }; x[b.getAttribute('data-f')] = b.value; ubah(); }; });
      function isiHari(h, x) { d.hari[h] = x; ['k', 'o'].forEach(function (f) { var e = el.querySelector('[data-h="' + h + '"][data-f="' + f + '"]'); if (e) e.value = x[f]; }); }
      el.querySelectorAll('[data-libur]').forEach(function (b) { b.onclick = function () { var h = b.getAttribute('data-libur'), x = d.hari[h]; if (x && (x.k || x.o) && !confirm('Isian tanggal ini akan diganti menjadi "Libur". Lanjutkan?')) return; isiHari(h, { k: 'Libur', o: '-' }); ubah(); }; });
      async function simpan() {
        var bs = ['tk-simpan', 'tk-simpan2'].map(function (i) { return document.getElementById(i); }), saat = JSON.stringify([d.hari, I]); bs.forEach(function (b) { b.disabled = true; }); var r = await kirim('tpg.kinerjaSave', { periode: d.periode, hari: d.hari, identitas: I, versi: d.versi });
        bs.forEach(function (b) { b.disabled = false; }); UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) { d.versi = r.data.versi; if (_d === d) _kotor = JSON.stringify([d.hari, I]) !== saat; }
      }
      if (edit) {
        document.getElementById('tk-simpan').onclick = simpan; document.getElementById('tk-simpan2').onclick = simpan;
        document.getElementById('tk-jurnal').onclick = async function () { this.disabled = true; var r = await kirim('tpg.jurnal', { periode: d.periode }); this.disabled = false; if (!r.success) { UI.toast(r.message, 'error'); return; } var n = 0; kerja.forEach(function (h) { var x = d.hari[h]; if (!r.data[h] || (x && (x.k.trim() || x.o.trim())) || d.periode + '-' + h > d.hariIni) return; isiHari(h, r.data[h]); n++; }); if (n) ubah(); UI.toast(n ? n + ' hari terisi dari jurnal. Periksa, lalu klik Simpan.' : 'Tidak ada jurnal untuk hari yang masih kosong di bulan ini.', 'info'); };
      }
      function galeri() {
        var e = document.getElementById('tk-foto'); if (!e) return; e.innerHTML = '<div class="grid grid-cols-2 sm:grid-cols-3 gap-3">' + d.foto.map(function (f) { var g = _foto[f.k]; return '<div class="min-w-0"><div class="aspect-[4/3] rounded-xl bg-slate-100 dark:bg-white/5 overflow-hidden flex items-center justify-center text-xs text-slate-500">' + (g ? '<img src="' + g.src + '" alt="' + esc(f.ket || 'Foto kegiatan') + '" class="w-full h-full object-cover">' : 'Memuat...') + '</div>' + (edit ? '<input data-fk="' + esc(f.k) + '" value="' + esc(f.ket) + '" maxlength="120" placeholder="Keterangan" aria-label="Keterangan foto" class="' + INPUT + ' mt-1"><button type="button" data-fh="' + esc(f.k) + '" class="text-xs font-semibold text-danger min-h-[32px]">Hapus foto</button>' : '<p class="text-xs mt-1 break-words">' + esc(f.ket) + '</p>') + '</div>'; }).join('') + '</div>' + (d.foto.length ? '' : '<p class="text-sm text-slate-500">Belum ada foto.</p>') +
          (edit && d.foto.length < MAKS_FOTO ? '<label class="btn-pill btn-outline text-xs cursor-pointer mt-3 inline-flex">' + ikon('add_a_photo') + '<span id="tk-f-l">Tambah foto</span><input id="tk-f" type="file" accept="image/*" multiple class="sr-only"></label>' : '');
        var terima = function (r) { if (r.success) { if (d.versi === r.data.versiLama) d.versi = r.data.versi; d.foto = r.data.foto; } else UI.toast(r.message, 'error'); return r.success; };
        e.querySelectorAll('[data-fh]').forEach(function (b) { b.onclick = async function () { if (!confirm('Hapus foto ini dari laporan?')) return; b.disabled = true; terima(await kirim('tpg.fotoSave', { periode: d.periode, k: b.getAttribute('data-fh'), hapus: true })); galeri(); gambar(); }; });
        e.querySelectorAll('[data-fk]').forEach(function (b) { b.onchange = async function () { if (terima(await kirim('tpg.fotoSave', { periode: d.periode, k: b.getAttribute('data-fk'), ket: b.value }))) gambar(); }; });
        var fi = document.getElementById('tk-f'); if (fi) fi.onchange = async function () { var fs = Array.prototype.slice.call(fi.files, 0, MAKS_FOTO - d.foto.length); fi.disabled = true; for (var i = 0; i < fs.length; i++) { document.getElementById('tk-f-l').textContent = 'Mengunggah ' + (i + 1) + ' dari ' + fs.length + '...'; var src = ''; try { src = await UI.readFileAsDataUrl(fs[i], { maxSide: 1100 }); } catch (x) {} if (!/^data:image\/jpeg/.test(src)) { UI.toast(fs[i].name + ' bukan foto yang bisa dibaca.', 'error'); continue; } var r = await kirim('tpg.fotoSave', { periode: d.periode, gambar: src, ket: '' }); if (!terima(r)) break; var u = await ukur(src); if (u) _foto[d.foto[d.foto.length - 1].k] = u; } if (_d === d) { galeri(); gambar(); } };
      }
      galeri(); hitung(); gambar(); if (d.foto.length) muatFoto().then(function () { if (_d === d) { galeri(); gambar(); } });
      var buat = async function () { if (!(await muatFoto())) throw new Error('Sebagian foto gagal dimuat. Coba lagi sebentar lagi.'); return dokKinerja(d); }, nama = namaBerkas('laporan-kinerja-' + d.guru.nama, nmPeriode(d.periode));
      document.getElementById('tk-pdf').onclick = function () { keluarkan(this, buat, nama, false); }; document.getElementById('tk-cetak').onclick = function () { keluarkan(this, buat, nama, true); };
    },

    spj: function (el, main) {
      var d = _d, R = d.spj, no = d.kelola, tot = function (f) { return R.reduce(function (a, r) { return a + f(r); }, 0); };
      if (!no) {
        var r = R[0]; if (!r) { el.innerHTML = '<div class="sirfal-card p-8 text-center text-sm text-slate-600 dark:text-slate-300">Nama Anda belum ada di daftar penerima TPG ' + esc(nmPeriode(d.periode)) + '. Daftarnya diisi oleh Bendahara, Kepala Madrasah, atau Superadmin.</div>'; return; }
        duaPanel(el, '<div class="sirfal-card p-5"><h2 class="font-title font-bold text-lg mb-1">TPG saya, ' + esc(nmPeriode(d.periode)) + '</h2><p class="text-xs text-slate-500 mb-3">' + (d.tersimpan ? 'Hanya data Anda yang ditampilkan di sini.' : 'SPJ bulan ini belum dibuat. Angka di bawah mengikuti ' + esc(nmPeriode(d.dari)) + '.') + '</p><dl class="text-sm">' + [['Peg ID/NUPTK', r.peg || '-'], ['Golongan', r.gol || '-'], ['Kategori', r.kat], ['Jumlah kotor', 'Rp ' + rp(r.kotor)], ['PPh 21 (' + r.persen + '%)', 'Rp ' + rp(pph(r))], ['Jumlah bersih', 'Rp ' + rp(r.kotor - pph(r))]].map(function (b, i) { return '<div class="flex justify-between gap-3 py-2 border-t border-slate-200 dark:border-white/10' + (i === 5 ? ' font-bold' : '') + '"><dt>' + b[0] + '</dt><dd class="tabular-nums text-right">' + esc(b[1]) + '</dd></div>'; }).join('') + '</dl></div>', 'Data Saya'); pratinjau(function () { return dokSpj(R); })(); return;
      }
      duaPanel(el, '<div class="sirfal-card p-5"><h2 class="font-title font-bold text-lg">SPJ TPG ' + esc(nmPeriode(d.periode)) + '</h2><p class="text-xs text-slate-500">' + (d.tersimpan ? 'SPJ bulan ini sudah disimpan.' : d.dari ? 'Belum disimpan. Daftar disalin dari ' + esc(nmPeriode(d.dari)) + ', periksa nominalnya lalu simpan.' : 'Tambahkan guru penerima TPG di bawah.') + '</p><div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3"><div><label class="' + LABEL + '" for="ts-tgl">Tanggal di dokumen</label><input id="ts-tgl" type="date" value="' + esc(tglSpj()) + '" class="' + INPUT + '"></div><p id="ts-tot" class="text-sm self-end"></p></div><div class="flex flex-wrap gap-2 mt-4">' + tombol('ts-simpan', 'save', 'Simpan', 'btn-primary') + tombol('ts-xlsx', 'table_view', 'Unduh Excel', 'btn-mint') + tombol('ts-cetak', 'print', 'Cetak') + tombol('ts-pdf', 'picture_as_pdf', 'Unduh PDF') + '</div></div><div class="sirfal-card p-5"><h3 class="' + H3 + ' mb-1">Penerima TPG</h3><p class="text-xs text-slate-500 mb-2">PPh 21 otomatis: 5% untuk non-inpassing dan golongan III, 15% untuk golongan IV. Guru lain tidak bisa melihat nominal ini.</p><div id="ts-list"></div></div>', 'Isi SPJ');
      var gambar = pratinjau(function () { return dokSpj(R); });
      function total() { document.getElementById('ts-tot').innerHTML = R.length + ' guru, bersih <b class="tabular-nums">Rp ' + rp(tot(function (r) { return r.kotor - pph(r); })) + '</b>'; }
      function ubah() { _kotor = true; total(); gambar(); }
      function daftar() {
        var e = document.getElementById('ts-list'), sisa = d.guru.filter(function (g) { return !R.some(function (r) { return r.id === g.id; }); });
        e.innerHTML = R.map(function (r, i) {
          var f = function (k, l, x) { return '<div class="min-w-0"><label class="' + LABEL + '" for="ts-' + i + k + '">' + l + '</label><input id="ts-' + i + k + '" data-r="' + i + '" data-k="' + k + '" value="' + esc(r[k]) + '" class="' + INPUT + '" ' + (x || '') + '></div>'; };
          return '<div class="py-3 border-t border-slate-200 dark:border-white/10"><div class="flex items-center justify-between gap-2 mb-2"><p class="text-sm font-bold break-words">' + (i + 1) + '. ' + esc(r.nama) + '</p><div class="flex shrink-0">' + (i ? '<button type="button" data-naik="' + i + '" aria-label="Naikkan ' + esc(r.nama) + '" class="w-10 h-10 rounded-full flex items-center justify-center"><span class="material-symbols-outlined">arrow_upward</span></button>' : '') + '<button type="button" data-buang="' + i + '" aria-label="Keluarkan ' + esc(r.nama) + '" class="w-10 h-10 rounded-full text-danger flex items-center justify-center"><span class="material-symbols-outlined">delete</span></button></div></div><div class="grid grid-cols-2 sm:grid-cols-4 gap-2"><div class="min-w-0"><label class="' + LABEL + '" for="ts-' + i + 'kat">Kategori</label><select id="ts-' + i + 'kat" data-r="' + i + '" data-k="kat" class="' + INPUT + '"><option' + (r.kat === 'Sertifikasi' ? ' selected' : '') + '>Sertifikasi</option><option' + (r.kat === 'Inpassing' ? ' selected' : '') + '>Inpassing</option></select></div>' + f('gol', 'Golongan', 'list="ts-gol" maxlength="10" placeholder="III/a"') + '<div class="col-span-2">' + f('npk', 'NPK', 'inputmode="numeric" maxlength="30"') + '</div><div class="col-span-2">' + f('peg', 'Peg ID / NUPTK', 'inputmode="numeric" maxlength="30"') + '</div>' + f('kotor', 'Jumlah kotor', 'type="number" min="0" step="100"') + f('persen', 'PPh 21 (%)', 'type="number" min="0" max="50"') + '</div><p class="text-xs text-slate-600 dark:text-slate-300 mt-1.5 tabular-nums" data-hsl="' + i + '"></p></div>';
        }).join('') + '<datalist id="ts-gol">' + GOL.map(function (g) { return '<option value="' + g + '"></option>'; }).join('') + '</datalist><div class="pt-3 border-t border-slate-200 dark:border-white/10"><label class="' + LABEL + '" for="ts-tambah">Tambah guru penerima TPG</label><select id="ts-tambah" class="' + INPUT + '"><option value="">Pilih guru...</option>' + sisa.map(function (g) { return '<option value="' + esc(g.id) + '">' + esc(g.nama) + '</option>'; }).join('') + '</select></div>';
        var hsl = function (i) { var r = R[i]; e.querySelector('[data-hsl="' + i + '"]').textContent = 'PPh 21 Rp ' + rp(pph(r)) + ', diterima bersih Rp ' + rp(r.kotor - pph(r)); }; R.forEach(function (r, i) { hsl(i); });
        e.querySelectorAll('[data-r]').forEach(function (b) { b.oninput = function () { var i = Number(b.getAttribute('data-r')), k = b.getAttribute('data-k'), r = R[i]; r[k] = k === 'kotor' || k === 'persen' ? Math.max(0, Number(b.value) || 0) : b.value; if (k === 'gol') { r.persen = /^\s*IV/i.test(b.value) ? 15 : 5; document.getElementById('ts-' + i + 'persen').value = r.persen; } hsl(i); ubah(); }; });
        e.querySelectorAll('[data-buang]').forEach(function (b) { b.onclick = function () { var i = Number(b.getAttribute('data-buang')); if (!confirm('Keluarkan ' + R[i].nama + ' dari SPJ bulan ini? Data gurunya tidak dihapus.')) return; R.splice(i, 1); ubah(); daftar(); }; }); e.querySelectorAll('[data-naik]').forEach(function (b) { b.onclick = function () { var i = Number(b.getAttribute('data-naik')); R.splice(i - 1, 0, R.splice(i, 1)[0]); ubah(); daftar(); }; });
        document.getElementById('ts-tambah').onchange = function () { var v = this.value, g = d.guru.filter(function (x) { return x.id === v; })[0]; if (!g) return; R.push({ id: g.id, nama: g.nama, npk: '', peg: g.nuptk, gol: '', kat: 'Sertifikasi', kotor: 2000000, persen: 5 }); ubah(); daftar(); };
      }
      daftar(); total(); gambar(); document.getElementById('ts-tgl').onchange = function () { d.tglSpj = this.value; ubah(); };
      document.getElementById('ts-simpan').onclick = async function () { var b = this, saat = JSON.stringify(R); b.disabled = true; var r = await kirim('tpg.bulanSave', { periode: d.periode, versi: d.versi, spj: { rows: R, tgl: tglSpj() } }); b.disabled = false; UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) { d.versi = r.data.versi; d.tersimpan = true; if (_d === d) _kotor = JSON.stringify(R) !== saat; } };
      var nama = namaBerkas('spj-tpg', nmPeriode(d.periode)), kos = function () { if (R.length) return false; UI.toast('Tambahkan guru penerima TPG dulu.', 'error'); return true; };
      document.getElementById('ts-pdf').onclick = function () { if (!kos()) keluarkan(this, function () { return dokSpj(R); }, nama, false); }; document.getElementById('ts-cetak').onclick = function () { if (!kos()) keluarkan(this, function () { return dokSpj(R); }, nama, true); };
      document.getElementById('ts-xlsx').onclick = async function () { if (kos()) return; this.disabled = true; try { unduhBlob(await excelSpj(R), nama + '.xlsx'); } catch (e) { UI.toast(e.message, 'error'); } this.disabled = false; };
    },

    rekap: function (el, main) {
      var d = _d, P = d.penerima; d.rekap.status = d.rekap.status || {};
      if (!P.length) { el.innerHTML = '<div class="sirfal-card p-8 text-center"><p class="text-sm text-slate-600 dark:text-slate-300 mb-4">Daftar penerima TPG belum diisi.' + (d.kelola ? '' : ' Daftarnya diisi oleh Bendahara, Kepala Madrasah, atau Superadmin.') + '</p>' + (d.kelola ? tombol('tr-ke', 'arrow_forward', 'Isi di SPJ TPG', 'btn-primary') : '') + '</div>'; var b0 = document.getElementById('tr-ke'); if (b0) b0.onclick = function () { App.navigate('app/tpg/spj'); }; return; }
      duaPanel(el, '<div class="sirfal-card p-5"><h2 class="font-title font-bold text-lg">Rekap Laporan Kinerja ' + esc(nmPeriode(d.periode)) + '</h2><p class="text-xs text-slate-500">Otomatis dicoret sesuai isian: "Ada" bila semua hari kerja bulan itu sudah terisi, selain itu "Tidak".</p>' + (d.kelola ? '<div class="mt-3 max-w-[220px]"><label class="' + LABEL + '" for="tr-tgl">Tanggal di dokumen (boleh kosong)</label><input id="tr-tgl" type="date" value="' + esc(d.rekap.tgl) + '" class="' + INPUT + '"></div>' : '') + '<div class="flex flex-wrap gap-2 mt-4">' + (d.kelola ? tombol('tr-simpan', 'save', 'Simpan', 'btn-primary') : '') + tombol('tr-docx', 'description', 'Unduh Word', 'btn-mint') + tombol('tr-cetak', 'print', 'Cetak') + tombol('tr-pdf', 'picture_as_pdf', 'Unduh PDF') + '</div></div><div class="sirfal-card p-5"><h3 class="' + H3 + ' mb-2">Status tiap guru</h3>' + P.map(function (g) { var x = persen(g.id, d.periode), s = d.rekap.status[g.id] || ''; return '<div class="py-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-3"><div class="flex-1 min-w-[180px]"><p class="text-sm font-bold break-words">' + esc(g.nama) + '</p><p class="text-xs text-slate-500">' + esc(['NPK ' + (g.npk || '-'), g.gol, g.kat].filter(Boolean).join(' • ')) + '<br>' + x.n + ' dari ' + x.dari + ' hari terisi (' + x.x + '%)</p></div>' + (d.kelola ? '<select data-st="' + esc(g.id) + '" aria-label="Status ' + esc(g.nama) + '" class="rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm">' + [['', 'Otomatis'], ['ada', 'Ada'], ['tidak', 'Tidak'], ['kosong', 'Belum dicoret']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === s ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' : '<span class="text-sm font-semibold">' + { ada: 'Ada', tidak: 'Tidak', kosong: 'Belum ditentukan' }[statusRekap(g)] + '</span>') + '</div>'; }).join('') + '</div>', 'Status');
      var gambar = pratinjau(dokRekap); gambar();
      el.querySelectorAll('[data-st]').forEach(function (b) { b.onchange = function () { var k = b.getAttribute('data-st'); if (b.value) d.rekap.status[k] = b.value; else delete d.rekap.status[k]; _kotor = true; gambar(); }; });
      if (d.kelola) { document.getElementById('tr-tgl').onchange = function () { d.rekap.tgl = this.value; _kotor = true; gambar(); }; document.getElementById('tr-simpan').onclick = async function () { this.disabled = true; var r = await kirim('tpg.bulanSave', { periode: d.periode, versi: d.versi, rekap: d.rekap }); this.disabled = false; UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) { d.versi = r.data.versi; _kotor = false; } }; }
      var nama = namaBerkas('rekap-laporan-kinerja', nmPeriode(d.periode)); document.getElementById('tr-pdf').onclick = function () { keluarkan(this, dokRekap, nama, false); }; document.getElementById('tr-cetak').onclick = function () { keluarkan(this, dokRekap, nama, true); };
      document.getElementById('tr-docx').onclick = async function () { this.disabled = true; try { unduhBlob(await wordRekap(), nama + '.docx'); } catch (e) { UI.toast(e.message, 'error'); } this.disabled = false; };
    },

    grafik: function (el, main) {
      var d = _d, semua = _semua || !d.penerima.length, G = semua ? d.guru : d.penerima, kini = d.hariIni.slice(0, 7);
      var L = G.map(function (g) { var x = persen(g.id, d.periode); return { id: g.id, nama: g.nama, n: x.n, dari: x.dari, x: x.x }; }).sort(function (a, b) { return b.x - a.x || a.nama.localeCompare(b.nama, 'id'); }), rt = function (l) { return l.length ? Math.round(l.reduce(function (a, r) { return a + r.x; }, 0) / l.length) : 0; }, rata = rt(L), dari = L.length ? L[0].dari : 0;
      var c = [['Lengkap', '#15803D', L.filter(function (r) { return r.x === 100; }).length], ['Sebagian', '#D97706', L.filter(function (r) { return r.x > 0 && r.x < 100; }).length], ['Belum mengisi', '#94A3B8', L.filter(function (r) { return !r.x; }).length]], pc = function (n) { return L.length ? Math.round(n / L.length * 100) : 0; }, putar = 0, K = 2 * Math.PI * 40;
      var donat = '<svg viewBox="0 0 100 100" class="w-44 h-44 -rotate-90 shrink-0" role="img" aria-label="' + c.map(function (x) { return x[0] + ' ' + x[2]; }).join(', ') + '"><circle cx="50" cy="50" r="40" fill="none" stroke="rgba(148,163,184,.25)" stroke-width="13"/>' + c.map(function (x) { var p = L.length ? x[2] / L.length * K : 0, s = p ? '<circle cx="50" cy="50" r="40" fill="none" stroke="' + x[1] + '" stroke-width="13" stroke-dasharray="' + Math.max(0, p - (p < K - 1 ? 1 : 0)) + ' ' + K + '" stroke-dashoffset="' + -putar + '"/>' : ''; putar += p; return s; }).join('') + '</svg>';
      var th = d.periode.slice(0, 4), bl = BULAN.map(function (b, i) { var p = th + '-' + dua(i + 1); return { b: b, p: p, x: p > kini ? null : rt(G.map(function (g) { return persen(g.id, p); })) }; });
      el.innerHTML = '<div class="sirfal-card p-5 mb-4"><div class="flex flex-wrap items-center justify-between gap-3 mb-4"><div><h2 class="font-title font-bold text-lg">Rekapitulasi Penginputan ' + esc(nmPeriode(d.periode)) + '</h2><p class="text-xs text-slate-500">' + (dari ? 'Dihitung dari ' + dari + ' hari kerja' + (d.periode === kini ? ' sampai hari ini' : '') + '.' : 'Bulan ini belum berjalan.') + '</p></div><div class="flex flex-wrap items-center gap-2">' + (d.penerima.length ? '<select id="tg-siapa" aria-label="Guru yang ditampilkan" class="rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm"><option value="">Guru penerima TPG</option><option value="1"' + (semua ? ' selected' : '') + '>Semua guru</option></select>' : '') + tombol('tg-pdf', 'picture_as_pdf', 'Unduh PDF') + '</div></div>' +
        '<div class="flex flex-wrap items-center gap-x-10 gap-y-5"><div class="relative">' + donat + '<div class="absolute inset-0 flex flex-col items-center justify-center"><span class="font-title font-bold text-3xl tabular-nums" id="tg-rata">' + rata + '%</span><span class="text-xs text-slate-500">rata-rata terisi</span></div></div><dl class="flex-1 min-w-[220px] max-w-sm">' + c.map(function (x) { return '<div class="flex items-center justify-between gap-3 py-2 border-t border-slate-200 dark:border-white/10 text-sm"><dt class="flex items-center gap-2"><span class="w-3 h-3 rounded-full" style="background:' + x[1] + '"></span>' + x[0] + '</dt><dd class="font-bold tabular-nums">' + x[2] + ' guru (' + pc(x[2]) + '%)</dd></div>'; }).join('') + '</dl></div></div>' +
        '<div class="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start"><div class="sirfal-card p-5"><h3 class="' + H3 + ' mb-3">Persentase tiap guru</h3>' + L.map(function (r) { return '<div class="py-2"><div class="flex justify-between gap-3 text-sm mb-1"><span class="min-w-0 break-words">' + esc(r.nama) + '</span><span class="shrink-0 tabular-nums"><b>' + r.x + '%</b> <span class="text-xs text-slate-500">' + r.n + '/' + r.dari + ' hari</span></span></div><div class="h-2.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden"><div class="h-full rounded-full" style="width:' + r.x + '%;background:' + (r.x === 100 ? '#15803D' : '#D97706') + '"></div></div></div>'; }).join('') + '</div>' +
        '<div class="sirfal-card p-5"><h3 class="' + H3 + ' mb-1">Rata-rata per bulan, ' + th + '</h3><p class="text-xs text-slate-500 mb-3">Klik bulan untuk membukanya.</p><div class="flex items-end gap-1 sm:gap-2 h-52">' + bl.map(function (b) { var a = b.p === d.periode; return '<button type="button" data-bl="' + b.p + '" title="' + b.b + (b.x === null ? '' : ': ' + b.x + '%') + '" aria-label="' + b.b + (b.x === null ? ' belum berjalan' : ' ' + b.x + ' persen') + '" class="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1"><span class="text-[10px] sm:text-xs tabular-nums ' + (a ? 'font-bold' : 'text-slate-500') + '">' + (b.x === null ? '' : b.x + '%') + '</span><span class="w-full rounded-t-md" style="height:' + Math.max(1.5, (b.x || 0) * 0.78) + '%;background:' + (b.x === null ? 'rgba(148,163,184,.25)' : a ? '#14532D' : '#86B99A') + '"></span><span class="text-[10px] sm:text-xs ' + (a ? 'font-bold' : 'text-slate-500') + '">' + b.b.slice(0, 3) + '</span></button>'; }).join('') + '</div></div></div>';
      var s = document.getElementById('tg-siapa'); if (s) s.onchange = function () { _semua = !!s.value; HAL.grafik(el, main); }; el.querySelectorAll('[data-bl]').forEach(function (b) { b.onclick = function () { _p = b.getAttribute('data-bl'); muat(main, 'grafik'); }; });
      document.getElementById('tg-pdf').onclick = function () { keluarkan(this, function () { return dokGrafik(L, rata); }, namaBerkas('rekapitulasi-laporan-kinerja', nmPeriode(d.periode)), false); };
    }
  };
  global.TpgView = { render: render };
})(window);
