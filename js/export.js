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
  // v1.13.2: pustaka TIDAK lagi dimuat di index.html (agar aplikasi tampil lebih cepat). Dimuat di latar
  // belakang setelah halaman tampil (MuatLib.semua) dan ditunggu otomatis saat dibutuhkan.
  var CDN = ['https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/', 'https://fastly.jsdelivr.net/npm/'];
  var jalur = function (p) { return CDN.map(function (c) { return c + p; }); };
  var SUMBER_LIB = {
    qr: { langkah: [{ ada: function () { return !!(global.QRCode && global.QRCode.toDataURL); }, url: jalur('qrcode@1.4.4/build/qrcode.min.js') }] },
    jsqr: { langkah: [{ ada: function () { return typeof global.jsQR === 'function'; }, url: jalur('jsqr@1.4.0/dist/jsQR.js') }] },
    xlsx: { langkah: [{ ada: function () { return !!(global.XLSX && global.XLSX.utils); }, url: jalur('xlsx@0.18.5/dist/xlsx.full.min.js') }] },
    pdf: { langkah: [
      { ada: function () { return !!(global.jspdf && global.jspdf.jsPDF); }, url: jalur('jspdf@2.5.1/dist/jspdf.umd.min.js') },
      { ada: function () { var J = global.jspdf && global.jspdf.jsPDF; return !!J && (!J.API || typeof J.API.autoTable === 'function'); }, url: jalur('jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js') }
    ] },
    zip: { langkah: [{ ada: function () { return !!global.JSZip; }, url: jalur('jszip@3.10.1/dist/jszip.min.js') }] },
    ppt: { langkah: [{ ada: function () { return typeof global.PptxGenJS === 'function'; }, url: jalur('pptxgenjs@3.12.0/dist/pptxgen.bundle.js') }] }   // v1.26.0, dimuat hanya saat ekspor PowerPoint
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
  function libAda(lib) { return lib.langkah.every(function (l) { return l.ada(); }); }
  function muatLib(nama) {
    var lib = SUMBER_LIB[nama];
    if (!lib) return Promise.resolve(false);
    if (libAda(lib)) return Promise.resolve(true);
    if (_janjiLib[nama]) return _janjiLib[nama];
    _janjiLib[nama] = (async function () {
      for (var k = 0; k < lib.langkah.length; k++) {
        var l = lib.langkah[k];
        for (var j = 0; j < l.url.length && !l.ada(); j++) await sisipSkrip(l.url[j], 15000);
        if (!l.ada()) break;
      }
      var ok = libAda(lib);
      if (!ok) delete _janjiLib[nama]; // boleh dicoba lagi nanti
      return ok;
    })();
    return _janjiLib[nama];
  }
  function muatSemua() { return Promise.all(['pdf', 'xlsx', 'qr', 'zip', 'jsqr'].map(muatLib)); }
  global.MuatLib = { qr: function () { return muatLib('qr'); }, jsqr: function () { return muatLib('jsqr'); }, xlsx: function () { return muatLib('xlsx'); }, pdf: function () { return muatLib('pdf'); }, zip: function () { return muatLib('zip'); }, semua: muatSemua, muat: muatLib };

  function formatRp(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

  async function exportExcel(filename, sheetName, rows, columns) {
    if (!global.XLSX && !(await muatLib('xlsx'))) {
      UI.toast('Library Excel gagal dimuat. Periksa koneksi internet lalu coba lagi.', 'error');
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

  async function exportTablePdf(filename, title, subtitle, rows, columns) {
    if (!(await muatLib('pdf'))) {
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
    if (!(await muatLib('pdf'))) {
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
  async function printKartuSiswaPdf(siswa, tipe) {
    if (!(await muatLib('pdf'))) {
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
    if (!(await muatLib('pdf'))) { UI.toast('Library PDF gagal dimuat. Periksa koneksi internet lalu coba lagi.', 'error'); return false; }
    var kop = opts.kop || await ambilKop();
    var logo = await logoDataUrl();
    var doc = opts.lanjutDoc || new global.jspdf.jsPDF({ orientation: opts.landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
    if (opts.lanjutDoc) doc.addPage('a4', opts.landscape ? 'landscape' : 'portrait');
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
    if (opts.info && opts.info.length) {
      // baris identitas di atas tabel (mis. Kelas, Guru, Periode)
      doc.autoTable({ startY: y + 3, body: opts.info, theme: 'plain', styles: { fontSize: 9, cellPadding: 0.6 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 34 }, 2: { fontStyle: 'bold', cellWidth: 34 } }, margin: { left: M, right: M } });
      y = doc.lastAutoTable.finalY - 3;
    }
    doc.autoTable(Object.assign({
      startY: y + 5, head: opts.head || [kol.map(function (k) { return k.label; })],
      body: (opts.rows || []).map(function (r) { return kol.map(function (k) { var v = r[k.key]; return v === undefined || v === null ? '' : String(v); }); }),
      foot: foot, showFoot: 'lastPage',
      styles: { fontSize: opts.landscape ? 8 : 8.5, cellPadding: 1.7, overflow: 'linebreak' },
      headStyles: { fillColor: [20, 83, 45], textColor: 255, halign: 'center' },
      footStyles: { fillColor: [220, 252, 231], textColor: [20, 83, 45], fontStyle: 'bold' },
      columnStyles: colStyles, margin: { left: M, right: M, bottom: 18 }
    }, opts.tabel || {}));
    y = doc.lastAutoTable.finalY + 6;
    if (opts.ringkasan && opts.ringkasan.length) {
      if (y > H - 60) { doc.addPage(); y = 20; }
      doc.autoTable({ startY: y, body: opts.ringkasan, theme: 'plain', styles: { fontSize: 9, cellPadding: 1 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 60 } }, margin: { left: M } });
      y = doc.lastAutoTable.finalY + 6;
    }
    if (opts.catatan) {   // kotak catatan (raport)
      if (y > H - 80) { doc.addPage(); y = 20; }
      doc.autoTable({ startY: y, head: [[opts.catatan[0]]], body: [[opts.catatan[1]]], theme: 'grid', styles: { fontSize: 9, cellPadding: 2.2, overflow: 'linebreak', lineColor: [148, 163, 184], lineWidth: 0.15, textColor: 20 }, headStyles: { fillColor: [220, 252, 231], textColor: [20, 83, 45], halign: 'left' }, margin: { left: M, right: M, bottom: 18 } });
      y = doc.lastAutoTable.finalY + 9;
    }
    if (opts.penutup) { opts.penutup(doc, y, W, H, M); return selesaiPdf(doc, opts, W, H); }   // rekap & tanda tangan khusus
    // Tanda tangan
    if (y > H - 50) { doc.addPage(); y = 25; }
    var kiri = M + 32, kanan = W - M - 38, hari = new Date(); var iso = hari.getFullYear() + '-' + ('0' + (hari.getMonth() + 1)).slice(-2) + '-' + ('0' + hari.getDate()).slice(-2);
    // v1.13.3: tempat tanda tangan dapat memakai kecamatan (opts.tempatTtd = 'kecamatan') + tanggal cetak
    var tempat = opts.tempatTtd === 'kecamatan' ? (kop.kecamatan || kop.kota || '') : (kop.kota || '');
    if (opts.ttd) { blokTtd(doc, Object.assign({ tempat: tempat }, opts.ttd), kop, y, kiri, kanan, iso); return selesaiPdf(doc, opts, W, H); }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    doc.text('Mengetahui,', kiri, y, { align: 'center' }); doc.text('Kepala Madrasah', kiri, y + 5, { align: 'center' });
    var waka = opts.ttdKanan === 'Waka Kesiswaan', osis = opts.ttdKanan === 'Pembina OSIS';
    doc.text((tempat ? tempat + ', ' : '') + tglPanjangId(iso), kanan, y, { align: 'center' }); doc.text(waka ? 'Waka Kesiswaan' : osis ? 'Pembina OSIS' : 'Bendahara Madrasah', kanan, y + 5, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(kop.kepala || '(.................................)', kiri, y + 30, { align: 'center' });
    doc.text((waka ? kop.wakaKesiswaan : osis ? kop.pembinaOsis : kop.bendahara) || '(.................................)', kanan, y + 30, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
    if (kop.nipKepala) doc.text('NUPTK/NIP. ' + kop.nipKepala, kiri, y + 35, { align: 'center' });
    var nipKanan = waka ? kop.nipWakaKesiswaan : osis ? kop.nipPembinaOsis : kop.nipBendahara;
    if (nipKanan) doc.text('NUPTK/NIP. ' + nipKanan, kanan, y + 35, { align: 'center' });
    return selesaiPdf(doc, opts, W, H);
  }
  function selesaiPdf(doc, opts, W, H) {
    if (opts.kembalikanDoc) return doc;   // dokumen masih dilanjutkan → nomor halaman & simpan oleh simpanPdf()
    return simpanPdf(doc, opts.judul, opts.namaFile);
  }
  /** Beri nomor halaman lalu simpan (untuk dokumen gabungan beberapa bagian) */
  function simpanPdf(doc, judul, namaFile) {
    var W, H, n = doc.internal.getNumberOfPages();
    for (var i = 1; i <= n; i++) { doc.setPage(i); W = doc.internal.pageSize.getWidth(); H = doc.internal.pageSize.getHeight(); doc.setFontSize(7.5); doc.setTextColor(120); doc.text('SIM-SIRFAL • ' + String(judul || '') + ' • hal. ' + i + '/' + n, W / 2, H - 7, { align: 'center' }); doc.setTextColor(0); }
    doc.save((namaFile || 'laporan') + '.pdf');
    return true;
  }
  /**
   * v1.13 Blok tanda tangan fleksibel.
   * ttd = { kiri: { atas:'Mengetahui,', jabatan:'Kepala Madrasah', nama, nip }, kanan: { jabatan:'Wali Kelas', nama, nip } }
   * Nama kosong → garis titik-titik. Kota & tanggal otomatis di atas kolom kanan.
   */
  function blokTtd(doc, ttd, kop, y, kiri, kanan, iso) {
    var L = Object.assign({ atas: 'Mengetahui,', jabatan: 'Kepala Madrasah', nama: kop.kepala, nip: kop.nipKepala }, ttd.kiri || {});
    var tempat = ttd.tempat !== undefined ? ttd.tempat : (kop.kota || '');
    var R = Object.assign({ atas: (tempat ? tempat + ', ' : '') + tglPanjangId(ttd.tanggal || iso), jabatan: '', nama: '', nip: '' }, ttd.kanan || {});
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    [[L, kiri], [R, kanan]].forEach(function (x) {
      var t = x[0], cx = x[1];
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
      if (t.atas) doc.text(String(t.atas), cx, y, { align: 'center' });
      doc.text(String(t.jabatan || ''), cx, y + 5, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      var nama = t.nama || '(.................................)';
      doc.text(String(nama), cx, y + 30, { align: 'center' });
      var lebar = Math.min(doc.getTextWidth(String(nama)) + 4, 70); doc.setLineWidth(0.2); doc.line(cx - lebar / 2, y + 31, cx + lebar / 2, y + 31);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
      if (t.nip) doc.text('NUPTK/NIP. ' + t.nip, cx, y + 35, { align: 'center' });
    });
    doc.setFontSize(10);
  }

  /** v1.10: Surat Panggilan Orang Tua/Wali (A4, ber-kop, TTD Kepala Madrasah & Waka Kesiswaan) */
  var HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'];
  async function suratPanggilan(r) {
    if (!r) return false;
    if (!(await muatLib('pdf'))) { UI.toast('Library PDF gagal dimuat. Periksa koneksi internet lalu coba lagi.', 'error'); return false; }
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

  /* ======================================================================
   * v1.12 BUKU INDUK SISWA — PDF A4 (identitas & keterangan: tegak,
   * rekap nilai semester 1–6: mendatar). Satu atau banyak siswa per berkas.
   * ====================================================================== */
  async function bukuInduk(list, skema, namaFile) {
    if (!(await muatLib('pdf'))) { UI.toast('Library PDF gagal dimuat. Periksa koneksi internet lalu coba lagi.', 'error'); return false; }
    var kop = await ambilKop(), logo = await logoDataUrl();
    var doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var M = 14, pertama = true;
    var hijau = [20, 83, 45];
    var v = function (x) { var s = x === undefined || x === null ? '' : String(x).trim(); return s || '-'; };
    var tgl = function (x) { return x ? tglPanjangId(String(x).slice(0, 10)) : '-'; };
    var kopHal = function (judul, sub) {
      var W = doc.internal.pageSize.getWidth();
      if (logo) { try { doc.addImage(logo, 'PNG', M, 8, 18, 18); } catch (e) {} }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13.5); doc.text(String(kop.nama || '').toUpperCase(), W / 2, 14, { align: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(String(kop.alamat || ''), W / 2, 19, { align: 'center' });
      var kontak = [kop.telepon ? 'Telp. ' + kop.telepon : '', kop.email || ''].filter(Boolean).join('  •  ');
      if (kontak) doc.text(kontak, W / 2, 23, { align: 'center' });
      doc.setLineWidth(0.7); doc.line(M, 27, W - M, 27); doc.setLineWidth(0.2); doc.line(M, 28, W - M, 28);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(judul, W / 2, 35, { align: 'center' });
      if (sub) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(sub, W / 2, 40, { align: 'center' }); }
      return sub ? 44 : 39;
    };
    var judulBagian = function (teks, y) {
      var W = doc.internal.pageSize.getWidth();
      if (y > doc.internal.pageSize.getHeight() - 30) { doc.addPage('a4', W > doc.internal.pageSize.getHeight() ? 'landscape' : 'portrait'); W = doc.internal.pageSize.getWidth(); y = 16; }
      doc.setFillColor(hijau[0], hijau[1], hijau[2]); doc.rect(M, y, W - 2 * M, 6.5, 'F');
      doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.text(teks, M + 2, y + 4.5);
      doc.setTextColor(0, 0, 0);
      return y + 7.5;
    };
    var tabelKV = function (rows, y, opt) {
      doc.autoTable({ startY: y, body: rows, theme: 'grid', margin: { left: M, right: (opt && opt.kanan) || M },
        styles: { fontSize: 8, cellPadding: 1, lineColor: [210, 214, 220], lineWidth: 0.15, valign: 'top' },
        columnStyles: { 0: { cellWidth: 7, halign: 'center', textColor: [100, 116, 139] }, 1: { cellWidth: 58, fontStyle: 'bold' } } });
      return doc.lastAutoTable.finalY + 2.5;
    };
    var opsiAktif = function (f, isi) { if (!f.jika) return true; var x = String(isi[f.jika.k] || ''); return Array.isArray(f.jika.v) ? f.jika.v.indexOf(x) > -1 : x === f.jika.v; };
    var cari = function (id) { return skema.filter(function (b) { return b.id === id; })[0]; };

    list.forEach(function (p) {
      var s = p.siswa, d = p.data || {}, id = d.identitas || {}, per = p.perkembangan || { semester: [], mapel: [] };
      if (!pertama) doc.addPage('a4', 'portrait');
      pertama = false;
      var W = doc.internal.pageSize.getWidth();
      var y = kopHal('BUKU INDUK SISWA', 'Nomor Induk: ' + v(s.NIS) + '   •   NISN: ' + v(s.NISN) + '   •   Kelas: ' + v(s.NamaKelas));
      // Pas foto 3×4
      var fx = W - M - 30, fy = y + 9;
      doc.setDrawColor(150); doc.setLineWidth(0.3); doc.rect(fx, fy, 30, 40);
      if (p.foto) { try { doc.addImage(p.foto, p.foto.indexOf('image/png') > -1 ? 'PNG' : 'JPEG', fx + 0.5, fy + 0.5, 29, 39); } catch (e) {} }
      else { doc.setFontSize(8); doc.setTextColor(150); doc.text('Pas Foto', fx + 15, fy + 19, { align: 'center' }); doc.text('3 × 4', fx + 15, fy + 23, { align: 'center' }); doc.setTextColor(0); }

      y = judulBagian('1. IDENTITAS SISWA', y);
      var alamat = [id.alamatJalan, (id.rt || id.rw) ? 'RT ' + v(id.rt) + ' / RW ' + v(id.rw) : '', id.desa ? 'Desa/Kel. ' + id.desa : '', id.kecamatan ? 'Kec. ' + id.kecamatan : '', id.kabupaten, id.kodePos].filter(Boolean).join(', ');
      var saudara = [id.saudaraKandung ? id.saudaraKandung + ' kandung' : '', id.saudaraTiri ? id.saudaraTiri + ' tiri' : '', id.saudaraAngkat ? id.saudaraAngkat + ' angkat' : ''].filter(Boolean).join(', ');
      var a = [
        ['1', 'Nama lengkap', v(s.NamaLengkap)], ['2', 'NIS / NISN', v(s.NIS) + ' / ' + v(s.NISN)], ['3', 'NIK', v(id.nik)],
        ['4', 'Jenis kelamin', s.JenisKelamin === 'L' ? 'Laki-laki' : s.JenisKelamin === 'P' ? 'Perempuan' : v(s.JenisKelamin)],
        ['5', 'Tempat, tanggal lahir', v(s.TempatLahir) + ', ' + tgl(s.TanggalLahir)], ['6', 'Agama / kewarganegaraan', v(id.agama) + ' / ' + v(id.kewarganegaraan)],
        ['7', 'Status dalam keluarga', v(id.statusKeluarga)], ['8', 'Anak ke- / jumlah saudara', v(id.anakKe) + (saudara ? ' / ' + saudara : '')],
        ['9', 'Bahasa sehari-hari', v(id.bahasa)], ['10', 'Alamat tempat tinggal', v(alamat)], ['11', 'Nomor telepon / HP', v(id.telepon)],
        ['12', 'Tinggal dengan', v(id.tinggalDengan)], ['13', 'Jarak ke madrasah', id.jarak ? id.jarak + ' km' : '-']
      ];
      y = tabelKV(a, y, { kanan: M + 34 });
      y = Math.max(y, fy + 44);

      // Orang tua: Ayah | Ibu
      y = judulBagian('2. KETERANGAN ORANG TUA (AYAH & IBU)', y);
      var ay = d.ayah || {}, ib = d.ibu || {};
      var fOrtu = (cari('ayah') || { field: [] }).field;
      var bodyOrtu = fOrtu.filter(function (f) { return f.k !== 'tahunMeninggal' && f.k !== 'tanggalLahir'; }).map(function (f, i) {
        var label = f.k === 'tempatLahir' ? 'Tempat, tanggal lahir' : f.l;
        var nilai = function (o) {
          if (f.k === 'tempatLahir') return v(o.tempatLahir) + ', ' + tgl(o.tanggalLahir);
          if (f.k === 'status') return v(o.status) + (o.status === 'Meninggal Dunia' && o.tahunMeninggal ? ' (tahun ' + o.tahunMeninggal + ')' : '');
          return v(o[f.k]);
        };
        return [String(i + 1), label, nilai(ay), nilai(ib)];
      });
      doc.autoTable({ startY: y, head: [['No', 'Keterangan', 'Ayah', 'Ibu']], body: bodyOrtu, theme: 'grid', margin: { left: M, right: M },
        headStyles: { fillColor: [236, 253, 245], textColor: [20, 83, 45], fontStyle: 'bold', fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 1, lineColor: [210, 214, 220], lineWidth: 0.15, valign: 'top' },
        columnStyles: { 0: { cellWidth: 7, halign: 'center', textColor: [100, 116, 139] }, 1: { cellWidth: 44, fontStyle: 'bold' } } });
      y = doc.lastAutoTable.finalY + 2.5;

      var kes = d.kesehatan || {};
      y = judulBagian('3. KESEHATAN & JASMANI', y);
      y = tabelKV([['1', 'Golongan darah', v(kes.golDarah)], ['2', 'Penyakit yang pernah diderita', v(kes.penyakit)], ['3', 'Kelainan jasmani', v(kes.kelainan)],
        ['4', 'Tinggi / berat badan', (kes.tinggi ? kes.tinggi + ' cm' : '-') + ' / ' + (kes.berat ? kes.berat + ' kg' : '-') + (kes.tanggalUkur ? ' (diukur ' + tgl(kes.tanggalUkur) + ')' : '')]], y);

      var pd = d.pendidikan || {};
      y = judulBagian('4. PENDIDIKAN SEBELUMNYA', y);
      var bPd = [['1', 'Diterima di madrasah ini', 'Kelas ' + v(pd.diterimaKelas) + (pd.program ? ' — ' + pd.program : '') + ', tanggal ' + tgl(pd.tanggalDiterima)],
        ['2', 'Sekolah / madrasah asal', v(pd.asalSekolah)], ['3', 'Tanggal & nomor ijazah / STTB', tgl(pd.tanggalIjazah) + ' — No. ' + v(pd.noIjazah)], ['4', 'Lama belajar', v(pd.lamaBelajar)]];
      if (pd.pindahan === 'Ya') { bPd.push(['5', 'Pindahan dari', v(pd.pindahDari)]); bPd.push(['6', 'Alasan pindah', v(pd.alasanPindah)]); }
      else bPd.push(['5', 'Siswa pindahan', 'Tidak']);
      y = tabelKV(bPd, y);

      // ===== Halaman perkembangan (mendatar) =====
      doc.addPage('a4', 'landscape');
      W = doc.internal.pageSize.getWidth();
      y = kopHal('5. PERKEMBANGAN SISWA & REKAP NILAI RAPOR', v(s.NamaLengkap) + '   •   NIS ' + v(s.NIS) + '   •   NISN ' + v(s.NISN));
      var sem = [1, 2, 3, 4, 5, 6];
      var infoSem = {}; per.semester.forEach(function (x) { infoSem[x.ke] = x; });
      var head1 = [{ content: 'No', rowSpan: 2 }, { content: 'Mata Pelajaran', rowSpan: 2 }, { content: 'KKM', rowSpan: 2 }].concat(sem.map(function (k) { return { content: 'Smt ' + k + (infoSem[k] && infoSem[k].tahun ? '\n' + infoSem[k].tahun : ''), colSpan: 2 }; }));
      var head2 = []; sem.forEach(function () { head2.push('Nilai'); head2.push('Pred'); });
      var bodyN = [], no = 0, kelLalu = '';
      per.mapel.forEach(function (m) {
        if (m.kelompok !== kelLalu) { kelLalu = m.kelompok; bodyN.push([{ content: m.kelompok, colSpan: 15, styles: { fontStyle: 'bold', fillColor: [241, 245, 249] } }]); }
        no++;
        var r = [String(no), m.nama, m.kkm ? String(m.kkm) : '-'];
        sem.forEach(function (k) { var n = m.nilai[k]; r.push(n ? String(Math.round(n.akhir * 10) / 10) : ''); r.push(n ? v(n.predikat) : ''); });
        bodyN.push(r);
      });
      if (!per.mapel.length) bodyN.push([{ content: 'Belum ada mata pelajaran (isi di submenu Mata Pelajaran).', colSpan: 15, styles: { halign: 'center', textColor: [120, 120, 120] } }]);
      var cs = { 0: { cellWidth: 8, halign: 'center' }, 1: { cellWidth: 62 }, 2: { cellWidth: 11, halign: 'center' } };
      for (var c = 3; c < 15; c++) cs[c] = { halign: 'center', cellWidth: c % 2 ? 16 : 13 };
      doc.autoTable({ startY: y, head: [head1, head2], body: bodyN, theme: 'grid', margin: { left: M, right: M },
        headStyles: { fillColor: hijau, textColor: 255, fontSize: 7.5, halign: 'center', valign: 'middle' },
        styles: { fontSize: 8, cellPadding: 1.2, lineColor: [210, 214, 220], lineWidth: 0.15 }, columnStyles: cs });
      y = doc.lastAutoTable.finalY + 4;

      // Ketidakhadiran, ekstrakurikuler, sikap & prestasi per semester
      var semAda = per.semester;
      var bodyAbs = [['Sakit'].concat(sem.map(function (k) { return infoSem[k] ? String(infoSem[k].absen.sakit === undefined ? '' : infoSem[k].absen.sakit) : ''; })),
        ['Izin'].concat(sem.map(function (k) { return infoSem[k] ? String(infoSem[k].absen.izin === undefined ? '' : infoSem[k].absen.izin) : ''; })),
        ['Tanpa keterangan (alpa)'].concat(sem.map(function (k) { return infoSem[k] ? String(infoSem[k].absen.alfa === undefined ? '' : infoSem[k].absen.alfa) : ''; }))];
      var ekNama = {}; semAda.forEach(function (x) { x.ekskul.forEach(function (e) { ekNama[e.nama] = 1; }); });
      var bodyEk = Object.keys(ekNama).map(function (n) { return [n].concat(sem.map(function (k) { var e = infoSem[k] && infoSem[k].ekskul.filter(function (z) { return z.nama === n; })[0]; return e ? (e.predikat || '') + (e.kehadiran && e.kehadiran !== '-' ? (e.predikat ? ' • ' : '') + 'hadir ' + e.kehadiran : '') : ''; })); });
      if (!bodyEk.length) bodyEk = [['Tidak mengikuti ekstrakurikuler', '', '', '', '', '', '']];
      var headSem = [['Uraian'].concat(sem.map(function (k) { return 'Smt ' + k; }))];
      var csSem = { 0: { cellWidth: 62, fontStyle: 'bold' } }; for (var j = 1; j <= 6; j++) csSem[j] = { halign: 'center' };
      var tabelSem = function (judul, body) {
        if (y > doc.internal.pageSize.getHeight() - 30) { doc.addPage('a4', 'landscape'); y = 16; }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.text(judul, M, y); y += 1.5;
        doc.autoTable({ startY: y, head: headSem, body: body, theme: 'grid', margin: { left: M, right: M },
          headStyles: { fillColor: [236, 253, 245], textColor: [20, 83, 45], fontSize: 8, halign: 'center' },
          styles: { fontSize: 8, cellPadding: 1.2, lineColor: [210, 214, 220], lineWidth: 0.15, valign: 'top' }, columnStyles: csSem });
        y = doc.lastAutoTable.finalY + 4;
      };
      tabelSem('Catatan Ketidakhadiran (hari)', bodyAbs);
      tabelSem('Kegiatan Ekstrakurikuler', bodyEk);
      tabelSem('Catatan Sikap, Perilaku & Prestasi', [
        ['Sikap / perilaku'].concat(sem.map(function (k) { return infoSem[k] ? infoSem[k].sikap || '' : ''; })),
        ['Prestasi'].concat(sem.map(function (k) { return infoSem[k] ? infoSem[k].prestasi || '' : ''; })),
        ['Poin pelanggaran'].concat(sem.map(function (k) { return infoSem[k] ? (infoSem[k].poinPelanggaran === '' ? '' : String(infoSem[k].poinPelanggaran || 0)) : ''; })),
        ['Catatan wali kelas'].concat(sem.map(function (k) { return infoSem[k] ? infoSem[k].catatanWali || '' : ''; }))
      ]);

      var ak = d.akhir || {};
      y = judulBagian('6. KETERANGAN AKHIR (KELULUSAN / MUTASI)', y);
      var bAk = [['1', 'Keadaan', v(ak.jenis || 'Masih Bersekolah')]];
      if (ak.jenis === 'Lulus') bAk = bAk.concat([['2', 'Tahun pelajaran kelulusan', v(ak.tahunLulus)], ['3', 'Tanggal & nomor seri ijazah', tgl(ak.tanggalIjazahLulus) + ' — No. ' + v(ak.noSeriIjazah)],
        ['4', 'Tanggal & nomor SKL / transkrip', tgl(ak.tanggalSKL) + ' — No. ' + v(ak.noSKL)], ['5', 'Melanjutkan ke', v(ak.melanjutkan)]]);
      else if (ak.jenis && ak.jenis !== 'Masih Bersekolah') bAk = bAk.concat([['2', 'Tanggal meninggalkan madrasah', tgl(ak.tanggalKeluar)], ['3', 'Alasan', v(ak.alasanKeluar)]].concat(ak.pindahKe ? [['4', 'Pindah ke', v(ak.pindahKe)]] : []));
      y = tabelKV(bAk, y);

      // Tanda tangan
      var H = doc.internal.pageSize.getHeight();
      W = doc.internal.pageSize.getWidth();
      y += 4;
      if (y > H - 42) { doc.addPage('a4', 'landscape'); W = doc.internal.pageSize.getWidth(); y = 20; }
      var kanan = W - M - 45;
      var now = new Date(), iso = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
      // v1.13.4: tempat pengesahan = kecamatan + tanggal cetak
      var tmp = kop.kecamatan || kop.kota || '';
      doc.text((tmp ? tmp + ', ' : '') + tglPanjangId(iso), kanan, y + 2, { align: 'center' });
      doc.text('Kepala Madrasah', kanan, y + 7, { align: 'center' });
      doc.setFont('helvetica', 'bold'); doc.text(kop.kepala || '(.................................)', kanan, y + 30, { align: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
      if (kop.nipKepala) doc.text('NUPTK/NIP. ' + kop.nipKepala, kanan, y + 35, { align: 'center' });
      if (p.verifikasi) { doc.setFontSize(8); doc.setTextColor(20, 83, 45); doc.text('Terverifikasi oleh ' + p.verifikasi.oleh + ' — ' + String(p.verifikasi.pada || '').slice(0, 10), M, y + 35); doc.setTextColor(0); }
    });
    // Nomor halaman
    var n = doc.internal.getNumberOfPages();
    for (var i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120);
      doc.text('Buku Induk Siswa — ' + String(kop.nama || '') + ' • Hal. ' + i + ' / ' + n, doc.internal.pageSize.getWidth() / 2, doc.internal.pageSize.getHeight() - 6, { align: 'center' });
      doc.setTextColor(0);
    }
    doc.save((namaFile || 'buku-induk') + '.pdf');
    return true;
  }

  global.Exporter = {
    muatLib: muatLib,
    bukuInduk: bukuInduk,
    suratPanggilan: suratPanggilan,
    formatRp: formatRp,
    exportExcel: exportExcel,
    exportWord: exportWord,
    exportTablePdf: exportTablePdf,
    printKwitansiPdf: printKwitansiPdf,
    printKartuSiswaPdf: printKartuSiswaPdf,
    pdfResmi: pdfResmi,
    simpanPdf: simpanPdf,
    blokTtd: blokTtd,
    logoDataUrl: logoDataUrl,
    tglPanjangId: tglPanjangId,
    ambilKop: ambilKop
  };
})(window);
