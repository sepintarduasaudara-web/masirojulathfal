/**
 * export.js — Mesin Ekspor Client-Side (PRD 5.4 & Prinsip 9 gas-tagihan-pembayaran)
 * Mendukung:
 * 1. Excel (.xlsx) via SheetJS (mempertahankan filter tabel aktif)
 * 2. Word (.doc) dengan kop resmi madrasah
 * 3. PDF (.pdf) via jsPDF + AutoTable + Kwitansi Resmi ber-QR Verifikasi HMAC (0 kuota Drive)
 */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
   * v1.7.1 PEMUAT LIBRARY CDN: tunggu skrip "defer" selesai; bila gagal (CDN diblokir
   * jaringan sekolah/operator), coba alamat cadangan. Dipakai QR & pemindai QR.
   * -------------------------------------------------------------------------- */
  var SUMBER_LIB = {
    qr: { ada: function () { return !!(global.QRCode && global.QRCode.toDataURL); }, url: [
      'https://cdn.jsdelivr.net/npm/qrcode@1.4.4/build/qrcode.min.js',
      'https://unpkg.com/qrcode@1.4.4/build/qrcode.min.js',
      'https://fastly.jsdelivr.net/npm/qrcode@1.4.4/build/qrcode.min.js'
    ] },
    jsqr: { ada: function () { return typeof global.jsQR === 'function'; }, url: [
      'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js',
      'https://unpkg.com/jsqr@1.4.0/dist/jsQR.js',
      'https://fastly.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'
    ] }
  };
  var _janjiLib = {};
  function sisipSkrip(url, batasMs) {
    return new Promise(function (resolve) {
      var el = document.createElement('script');
      var selesai = function (ok) { clearTimeout(t); el.onload = el.onerror = null; resolve(ok); };
      var t = setTimeout(function () { selesai(false); }, batasMs);
      el.src = url; el.async = true;
      el.onload = function () { selesai(true); };
      el.onerror = function () { el.remove(); selesai(false); };
      document.head.appendChild(el);
    });
  }
  function muatLib(nama) {
    var lib = SUMBER_LIB[nama];
    if (!lib) return Promise.resolve(false);
    if (lib.ada()) return Promise.resolve(true);
    if (_janjiLib[nama]) return _janjiLib[nama];
    _janjiLib[nama] = (async function () {
      // 1) beri waktu skrip bawaan index.html (defer) selesai dimuat
      for (var i = 0; i < 15 && !lib.ada(); i++) await new Promise(function (r) { setTimeout(r, 200); });
      // 2) alamat cadangan satu per satu
      for (var j = 0; j < lib.url.length && !lib.ada(); j++) await sisipSkrip(lib.url[j], 12000);
      var ok = lib.ada();
      if (!ok) delete _janjiLib[nama]; // boleh dicoba lagi nanti
      return ok;
    })();
    return _janjiLib[nama];
  }
  global.MuatLib = { qr: function () { return muatLib('qr'); }, jsqr: function () { return muatLib('jsqr'); } };

  function formatRp(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

  function exportExcel(filename, sheetName, rows, columns) {
    if (!global.XLSX) {
      UI.toast('Library Excel sedang dimuat, coba sesaat lagi.', 'warning');
      return;
    }
    var mapped = rows.map(function (r) {
      var obj = {};
      columns.forEach(function (c) { obj[c.label] = r[c.key] !== undefined ? r[c.key] : ''; });
      return obj;
    });
    var ws = XLSX.utils.json_to_sheet(mapped);
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, (sheetName || 'Data').slice(0, 31));
    XLSX.writeFile(wb, (filename || 'sim-sirfal-export') + '.xlsx');
    UI.toast('Berkas Excel (.xlsx) berhasil diunduh.', 'success');
  }

  function exportWord(filename, title, subtitle, rows, columns) {
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
      '<head><meta charset="utf-8"><title>' + title + '</title><style>' +
      'body{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#0F172A}' +
      '.kop{border-bottom:3px double #14532D;padding-bottom:8px;margin-bottom:14px;text-align:center}' +
      '.kop h2{margin:0;color:#14532D;font-size:16pt} .kop p{margin:2px 0;font-size:10pt;color:#475569}' +
      'table{width:100%;border-collapse:collapse;margin-top:10px}' +
      'th,td{border:1px solid #CBD5E1;padding:6px 8px;text-align:left;font-size:10pt}' +
      'th{background:#DCFCE7;color:#14532D}' +
      '</style></head><body>' +
      '<div class="kop"><h2>MAS SIROJUL ATHFAL (SIM-SIRFAL)</h2><p>Laporan Resmi Sistem Informasi Manajemen Madrasah</p></div>' +
      '<h3>' + title + '</h3><p>' + (subtitle || '') + ' • Dicetak: ' + new Date().toLocaleDateString('id-ID') + '</p>' +
      '<table><thead><tr>' + columns.map(function (c) { return '<th>' + c.label + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + columns.map(function (c) { return '<td>' + (r[c.key] !== undefined ? r[c.key] : '') + '</td>'; }).join('') + '</tr>';
      }).join('') +
      '</tbody></table></body></html>';

    var blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = (filename || 'laporan-sim-sirfal') + '.doc';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    UI.toast('Dokumen Word (.doc) berhasil diunduh.', 'success');
  }

  function exportTablePdf(filename, title, subtitle, rows, columns) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      UI.toast('Library PDF sedang dimuat, coba sesaat lagi.', 'warning');
      return;
    }
    var doc = new global.jspdf.jsPDF({ orientation: columns.length > 5 ? 'landscape' : 'portrait' });
    doc.setFillColor(20, 83, 45);
    doc.rect(0, 0, doc.internal.pageSize.getWidth(), 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.text('MAS SIROJUL ATHFAL — SIM-SIRFAL', 14, 10);
    doc.setFontSize(10);
    doc.text(title + (subtitle ? ' | ' + subtitle : ''), 14, 17);

    doc.autoTable({
      startY: 28,
      head: [columns.map(function (c) { return c.label; })],
      body: rows.map(function (r) { return columns.map(function (c) { return String(r[c.key] !== undefined ? r[c.key] : ''); }); }),
      headStyles: { fillColor: [20, 83, 45], textColor: 255 },
      alternateRowStyles: { fillColor: [240, 247, 243] },
      styles: { fontSize: 9, cellPadding: 3 }
    });
    doc.save((filename || 'laporan-sim-sirfal') + '.pdf');
    UI.toast('Dokumen PDF berhasil diunduh.', 'success');
  }

  /**
   * Cetak Kwitansi Pembayaran PDF Resmi dengan QR Code Verifikasi HMAC (Prinsip 9)
   */
  async function printKwitansiPdf(receipt) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      UI.toast('Library PDF belum siap, coba sesaat lagi.', 'warning');
      return;
    }
    var doc = new global.jspdf.jsPDF();
    var verifyUrl = global.location.origin + global.location.pathname + '#kwitansi=' + encodeURIComponent(receipt.qrToken);

    doc.setFillColor(20, 83, 45);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text(receipt.madrasah.nama || 'MAS Sirojul Athfal', 14, 12);
    doc.setFontSize(9);
    doc.text((receipt.madrasah.alamat || '') + ' • Telp: ' + (receipt.madrasah.telepon || ''), 14, 19);
    doc.setFontSize(12);
    doc.text('KWITANSI PEMBAYARAN RESMI', 196, 13, { align: 'right' });
    doc.setFontSize(10);
    doc.text(receipt.noKwitansi, 196, 20, { align: 'right' });

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.text('Telah terima dari:', 14, 38);
    doc.setFont(undefined, 'bold');
    doc.text((receipt.siswa.nama || '-') + ' (NIS: ' + (receipt.siswa.nis || '-') + ')', 50, 38);
    doc.setFont(undefined, 'normal');
    doc.text('Kelas:', 14, 45);
    doc.text(receipt.siswa.kelas || '-', 50, 45);
    doc.text('Tanggal / Metode:', 14, 52);
    doc.text((receipt.tanggalBayar || '-') + ' • ' + (receipt.metode || 'Transfer'), 50, 52);

    doc.autoTable({
      startY: 60,
      head: [['No', 'Uraian Tagihan', 'Kode', 'Nominal']],
      body: (receipt.rincian || []).map(function (it, idx) {
        return [idx + 1, it.NamaTagihan, it.KodeTagihan, formatRp(it.Jumlah)];
      }),
      foot: [['', '', 'TOTAL DIBAYAR', formatRp(receipt.total)]],
      headStyles: { fillColor: [20, 83, 45], textColor: 255 },
      footStyles: { fillColor: [220, 252, 231], textColor: [20, 83, 45], fontStyle: 'bold' },
      styles: { fontSize: 10 }
    });

    var y = doc.lastAutoTable.finalY + 12;
    if (await muatLib('qr')) {
      try {
        var qrDataUrl = await global.QRCode.toDataURL(verifyUrl, { width: 120, margin: 1 });
        doc.addImage(qrDataUrl, 'PNG', 14, y, 28, 28);
      } catch (e) {}
    }
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('Pindai QR untuk memverifikasi keaslian kwitansi secara daring.', 46, y + 8);
    doc.text('Token Verifikasi: ' + receipt.qrToken, 46, y + 14);
    doc.text('Status: LUNAS & TERVERIFIKASI SISTEM SIM-SIRFAL', 46, y + 20);

    doc.save('Kwitansi-' + receipt.noKwitansi + '.pdf');
    UI.toast('Kwitansi PDF ' + receipt.noKwitansi + ' berhasil diunduh.', 'success');
  }

  /**
   * Cetak Kartu Pelajar / Kartu Ujian CBT PDF
   */
  function printKartuSiswaPdf(siswa, tipe) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      UI.toast('Library PDF belum siap.', 'warning');
      return;
    }
    var doc = new global.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: [90, 58] });
    doc.setFillColor(20, 83, 45);
    doc.rect(0, 0, 90, 14, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.text('MAS SIROJUL ATHFAL', 5, 6);
    doc.setFontSize(7);
    doc.text(tipe === 'ujian' ? 'KARTU PESERTA UJIAN CBT' : 'KARTU PELAJAR DIGITAL', 5, 11);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9);
    doc.setFont(undefined, 'bold');
    doc.text(siswa.NamaLengkap || '-', 5, 23);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(8);
    doc.text('NIS / NISN : ' + (siswa.NIS || '-') + ' / ' + (siswa.NISN || '-'), 5, 29);
    doc.text('Kelas      : ' + (siswa.NamaKelas || '-'), 5, 34);
    doc.text('Status     : ' + (siswa.Status || 'Aktif'), 5, 39);
    doc.setTextColor(22, 163, 74);
    doc.text('Terverifikasi SIM-SIRFAL', 5, 49);

    doc.save((tipe === 'ujian' ? 'Kartu-Ujian-' : 'Kartu-Pelajar-') + (siswa.NIS || siswa.SiswaID) + '.pdf');
    UI.toast('Kartu PDF berhasil diunduh.', 'success');
  }

  /* --------------------------------------------------------------------------
   * v1.8 PDF RESMI: kop surat madrasah (logo, nama, alamat), judul, tabel, ringkasan,
   * tanda tangan Kepala Madrasah & Bendahara Madrasah, nomor halaman.
   * opts: { judul, sub, kolom: [{ key, label, align, w }], rows: [obj], foot: [obj]|null,
   *         ringkasan: [[label, nilai]], kop: {nama, alamat, telepon, kepala, nipKepala,
   *         bendahara, nipBendahara, kota}, namaFile, landscape }
   * -------------------------------------------------------------------------- */
  var _kopCache = null;
  async function ambilKop() {
    if (_kopCache) return _kopCache;
    try { var r = await API.call('keuangan.kop', {}); if (r && r.success) _kopCache = r.data; } catch (e) {}
    return _kopCache || { nama: 'MAS Sirojul Athfal', alamat: '', kepala: '', bendahara: '' };
  }
  function logoDataUrl() {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        try { var c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); resolve(c.toDataURL('image/png')); }
        catch (e) { resolve(''); }
      };
      img.onerror = function () { resolve(''); };
      img.src = 'img/logo.png';
    });
  }
  var BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function tglPanjangId(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? Number(p[2]) + ' ' + BULAN_PANJANG[Number(p[1]) - 1] + ' ' + p[0] : iso; }

  async function pdfResmi(opts) {
    if (!global.jspdf || !global.jspdf.jsPDF) { UI.toast('Library PDF sedang dimuat, coba sesaat lagi.', 'warning'); return false; }
    var kop = opts.kop || await ambilKop();
    var logo = await logoDataUrl();
    var doc = new global.jspdf.jsPDF({ orientation: opts.landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 14;
    // Kop surat
    if (logo) { try { doc.addImage(logo, 'PNG', M, 9, 21, 21); } catch (e) {} }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(String(kop.nama || '').toUpperCase(), W / 2, 16, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text(String(kop.alamat || ''), W / 2, 22, { align: 'center' });
    var kontak = [kop.telepon ? 'Telp. ' + kop.telepon : '', kop.email || ''].filter(Boolean).join('  •  ');
    if (kontak) doc.text(kontak, W / 2, 26.5, { align: 'center' });
    doc.setLineWidth(0.8); doc.line(M, 31, W - M, 31); doc.setLineWidth(0.2); doc.line(M, 32.2, W - M, 32.2);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(String(opts.judul || '').toUpperCase(), W / 2, 40, { align: 'center' });
    var y = 40;
    if (opts.sub) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.text(String(opts.sub), W / 2, 45.5, { align: 'center' }); y = 45.5; }
    var kol = opts.kolom;
    var colStyles = {};
    kol.forEach(function (k, i) { colStyles[i] = {}; if (k.align) colStyles[i].halign = k.align; if (k.w) colStyles[i].cellWidth = k.w; });
    var foot = opts.foot ? [kol.map(function (k, i) { var v = opts.foot[k.key]; return v === undefined ? (i === 0 ? '' : '') : String(v); })] : undefined;
    doc.autoTable({
      startY: y + 5, head: [kol.map(function (k) { return k.label; })],
      body: (opts.rows || []).map(function (r) { return kol.map(function (k) { var v = r[k.key]; return v === undefined || v === null ? '' : String(v); }); }),
      foot: foot, showFoot: 'lastPage',
      styles: { fontSize: opts.landscape ? 8 : 8.5, cellPadding: 1.7, overflow: 'linebreak' },
      headStyles: { fillColor: [20, 83, 45], textColor: 255, halign: 'center' },
      footStyles: { fillColor: [220, 252, 231], textColor: [20, 83, 45], fontStyle: 'bold' },
      columnStyles: colStyles, margin: { left: M, right: M, bottom: 18 }
    });
    y = doc.lastAutoTable.finalY + 6;
    if (opts.ringkasan && opts.ringkasan.length) {
      if (y > H - 60) { doc.addPage(); y = 20; }
      doc.autoTable({ startY: y, body: opts.ringkasan, theme: 'plain', styles: { fontSize: 9, cellPadding: 1 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 60 } }, margin: { left: M } });
      y = doc.lastAutoTable.finalY + 6;
    }
    // Tanda tangan
    if (y > H - 50) { doc.addPage(); y = 25; }
    var kiri = M + 32, kanan = W - M - 38, hari = new Date(); var iso = hari.getFullYear() + '-' + ('0' + (hari.getMonth() + 1)).slice(-2) + '-' + ('0' + hari.getDate()).slice(-2);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    doc.text('Mengetahui,', kiri, y, { align: 'center' }); doc.text('Kepala Madrasah', kiri, y + 5, { align: 'center' });
    var waka = opts.ttdKanan === 'Waka Kesiswaan', osis = opts.ttdKanan === 'Pembina OSIS';
    doc.text((kop.kota ? kop.kota + ', ' : '') + tglPanjangId(iso), kanan, y, { align: 'center' }); doc.text(waka ? 'Waka Kesiswaan' : osis ? 'Pembina OSIS' : 'Bendahara Madrasah', kanan, y + 5, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(kop.kepala || '(.................................)', kiri, y + 30, { align: 'center' });
    doc.text((waka ? kop.wakaKesiswaan : osis ? kop.pembinaOsis : kop.bendahara) || '(.................................)', kanan, y + 30, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
    if (kop.nipKepala) doc.text('NUPTK/NIP. ' + kop.nipKepala, kiri, y + 35, { align: 'center' });
    var nipKanan = waka ? kop.nipWakaKesiswaan : osis ? kop.nipPembinaOsis : kop.nipBendahara;
    if (nipKanan) doc.text('NUPTK/NIP. ' + nipKanan, kanan, y + 35, { align: 'center' });
    var n = doc.internal.getNumberOfPages();
    for (var i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(120); doc.text('SIM-SIRFAL • ' + String(opts.judul || '') + ' • hal. ' + i + '/' + n, W / 2, H - 7, { align: 'center' }); doc.setTextColor(0); }
    doc.save((opts.namaFile || 'laporan') + '.pdf');
    return true;
  }

  /** v1.10: Surat Panggilan Orang Tua/Wali (A4, ber-kop, TTD Kepala Madrasah & Waka Kesiswaan) */
  var HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'];
  async function suratPanggilan(r) {
    if (!r) return false;
    if (!global.jspdf || !global.jspdf.jsPDF) { UI.toast('Library PDF sedang dimuat, coba sesaat lagi.', 'warning'); return false; }
    var kop = await ambilKop();
    var logo = await logoDataUrl();
    var doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var W = doc.internal.pageSize.getWidth(), M = 20, X = M + 2;
    if (logo) { try { doc.addImage(logo, 'PNG', M - 4, 9, 21, 21); } catch (e) {} }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(String(kop.nama || '').toUpperCase(), W / 2 + 6, 16, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text(String(kop.alamat || ''), W / 2 + 6, 22, { align: 'center' });
    var kontak = [kop.telepon ? 'Telp. ' + kop.telepon : '', kop.email || ''].filter(Boolean).join('  •  ');
    if (kontak) doc.text(kontak, W / 2 + 6, 26.5, { align: 'center' });
    doc.setLineWidth(0.8); doc.line(M - 4, 31, W - M + 4, 31); doc.setLineWidth(0.2); doc.line(M - 4, 32.2, W - M + 4, 32.2);

    doc.setFontSize(11);
    var y = 42;
    var baris = function (label, isi, yy, x2) { doc.text(label, X, yy); doc.text(':', X + 26, yy); doc.text(String(isi || '-'), X + 29, yy); };
    baris('Nomor', r.NoSurat, y); doc.text((kop.kota ? kop.kota + ', ' : '') + tglPanjangId(r.TanggalSurat), W - M, y, { align: 'right' });
    baris('Lampiran', '-', y + 6);
    doc.setFont('helvetica', 'bold'); baris('Perihal', 'Panggilan Orang Tua/Wali Siswa', y + 12); doc.setFont('helvetica', 'normal');
    y += 24;
    doc.text('Kepada Yth.', X, y);
    var ortu = String(r.NamaOrtu || '').trim();
    doc.setFont('helvetica', 'bold'); doc.text(/^(bapak|ibu|bpk\.?|pak|bu|sdr\.?)\b/i.test(ortu) ? ortu : 'Bapak/Ibu ' + (ortu || '................................'), X, y + 6); doc.setFont('helvetica', 'normal');
    doc.text('Orang Tua/Wali dari ' + r.NamaSiswa, X, y + 12);
    doc.text('di Tempat', X, y + 18);
    y += 30;
    doc.setFont('helvetica', 'italic'); doc.text("Assalamu'alaikum Wr. Wb.", X, y); doc.setFont('helvetica', 'normal');
    y += 8;
    var lebar = W - M - X;
    var para = function (teks) { var l = doc.splitTextToSize(teks, lebar); doc.text(l, X, y, { lineHeightFactor: 1.45 }); y += l.length * 5.6 + 2; };
    para('Dengan hormat, sehubungan dengan adanya permasalahan yang perlu dibicarakan mengenai putra/putri Bapak/Ibu:');
    var X2 = X + 8;
    var info = function (label, isi) { doc.text(label, X2, y); doc.text(':', X2 + 30, y); var l = doc.splitTextToSize(String(isi || '-'), lebar - 40); doc.text(l, X2 + 33, y, { lineHeightFactor: 1.45 }); y += Math.max(1, l.length) * 5.6 + 0.8; };
    info('Nama Siswa', r.NamaSiswa); info('Kelas', r.Kelas);
    y += 1; para('Permasalahan:');
    doc.setFillColor(245, 247, 246);
    var lm = doc.splitTextToSize(String(r.Masalah || '-'), lebar - 8);
    if (lm.length > 22) lm = lm.slice(0, 22).concat(['(selengkapnya akan disampaikan saat pertemuan)']);
    var tinggi = lm.length * 5.4 + 5;
    doc.roundedRect(X, y - 4.5, lebar, tinggi, 2, 2, 'F');
    doc.text(lm, X + 4, y + 0.5, { lineHeightFactor: 1.4 }); y += tinggi + 3;
    para('maka dengan ini kami mengharapkan kehadiran Bapak/Ibu di madrasah pada:');
    var d = new Date(String(r.JadwalTanggal) + 'T00:00:00');
    info('Hari/Tanggal', (isNaN(d) ? '' : HARI_ID[d.getDay()] + ', ') + tglPanjangId(r.JadwalTanggal));
    info('Pukul', (r.JadwalJam || '08:00') + ' WIB - selesai'); info('Tempat', r.Tempat); info('Menghadap', r.Menghadap);
    y += 2;
    para('Mengingat pentingnya hal tersebut, kami mohon Bapak/Ibu dapat hadir tepat waktu. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.');
    doc.setFont('helvetica', 'italic'); doc.text("Wassalamu'alaikum Wr. Wb.", X, y + 2); doc.setFont('helvetica', 'normal');
    y += 12;
    var H = doc.internal.pageSize.getHeight();
    if (y > H - 45) { doc.addPage(); y = 25; }
    var kiri = X + 30, kanan = W - M - 32;
    doc.text('Mengetahui,', kiri, y, { align: 'center' }); doc.text('Kepala Madrasah', kiri, y + 5, { align: 'center' });
    doc.text('Waka Kesiswaan', kanan, y + 5, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(kop.kepala || '(.................................)', kiri, y + 30, { align: 'center' });
    doc.text(kop.wakaKesiswaan || '(.................................)', kanan, y + 30, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
    if (kop.nipKepala) doc.text('NUPTK/NIP. ' + kop.nipKepala, kiri, y + 35, { align: 'center' });
    if (kop.nipWakaKesiswaan) doc.text('NUPTK/NIP. ' + kop.nipWakaKesiswaan, kanan, y + 35, { align: 'center' });
    doc.save('surat-panggilan-' + String(r.NamaSiswa || 'siswa').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.pdf');
    return true;
  }

  global.Exporter = {
    suratPanggilan: suratPanggilan,
    formatRp: formatRp,
    exportExcel: exportExcel,
    exportWord: exportWord,
    exportTablePdf: exportTablePdf,
    printKwitansiPdf: printKwitansiPdf,
    printKartuSiswaPdf: printKartuSiswaPdf,
    pdfResmi: pdfResmi,
    ambilKop: ambilKop
  };
})(window);
