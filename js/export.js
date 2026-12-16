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

  global.Exporter = {
    formatRp: formatRp,
    exportExcel: exportExcel,
    exportWord: exportWord,
    exportTablePdf: exportTablePdf,
    printKwitansiPdf: printKwitansiPdf,
    printKartuSiswaPdf: printKartuSiswaPdf
  };
})(window);
