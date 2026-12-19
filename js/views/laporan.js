/**
 * laporan.js — Keuangan:
 *  - Laporan: grafik pemasukan & pengeluaran per bulan, pemasukan per kategori
 *    (SPP, Semesteran, Ujian, LKS, Lain-lain), dan siswa menunggak per kelas.
 *  - Bantuan Operasional (BOS): penerimaan (manual) & pengeluaran
 *    (Tanggal, No Kuitansi, Komponen Biaya, Sumber Dana, Jumlah, Keterangan).
 */
(function (global) {
  'use strict';

  var WARNA_KAT = { 'SPP': '#14532D', 'LKS': '#7C3AED', 'Semester Ganjil': '#0E7490', 'Semester Genap': '#0369A1', 'Ujian Madrasah': '#B45309', 'Lain-lain': '#64748B' };
  var _tahun = String(new Date().getFullYear());
  var _kelasBuka = '';

  function rp(v) { return Exporter.formatRp(v); }
  function pilihTahun(id, nilai) {
    var y = new Date().getFullYear(), opt = '';
    for (var t = y + 1; t >= y - 4; t--) opt += '<option ' + (String(t) === nilai ? 'selected' : '') + '>' + t + '</option>';
    return '<select id="' + id + '" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs">' + opt + '</select>';
  }
  function kartuAngka(label, nilai, warna, ikon) {
    return '<div class="sirfal-card p-4 flex items-center gap-3">' +
      '<span class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style="background:' + warna + '1A;color:' + warna + '"><span class="material-symbols-outlined">' + ikon + '</span></span>' +
      '<div class="min-w-0"><p class="text-xs text-slate-500">' + label + '</p><p class="font-headline font-bold text-lg tabular-nums truncate">' + nilai + '</p></div></div>';
  }

  /* ==========================================================================
   * LAPORAN KEUANGAN
   * ========================================================================== */
  function renderLaporan(body) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div><h2 class="font-title font-bold text-lg">Laporan Keuangan</h2><p class="text-xs text-slate-500">Data diambil langsung dari Buku Kas, pembayaran terverifikasi, tagihan, dan dana BOS.</p></div>' +
          '<div class="flex flex-wrap items-center gap-2">' + pilihTahun('lap-tahun', _tahun) +
            '<button type="button" id="lap-xlsx" class="btn-pill btn-mint text-xs min-h-[36px] px-3">Excel</button>' +
            '<button type="button" id="lap-pdf" class="btn-pill btn-primary text-xs min-h-[36px] px-3">PDF Tunggakan</button></div>' +
        '</div>' +
        '<div id="lap-ringkas" class="grid grid-cols-2 xl:grid-cols-4 gap-3"></div>' +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Grafik Pemasukan & Pengeluaran per Bulan</h3><div id="lap-grafik-arus" class="text-sm text-slate-500">Memuat...</div></div>' +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          '<div class="lg:col-span-5 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-1">Pemasukan per Jenis Pembayaran</h3><p class="text-xs text-slate-500 mb-4">SPP, LKS, Semester Ganjil/Genap, Ujian Madrasah, dan lain-lain (pembayaran terverifikasi).</p><div id="lap-kategori">Memuat...</div></div>' +
          '<div class="lg:col-span-7 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Grafik Pembayaran per Jenis per Bulan</h3><div id="lap-grafik-kat">Memuat...</div></div>' +
        '</div>' +
        '<div class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><div><h3 class="font-title font-bold text-base">Siswa Menunggak per Kelas</h3><p class="text-xs text-slate-500">Tagihan berstatus Belum Bayar / Terlambat. Klik kelas untuk melihat daftar siswa.</p></div><span id="lap-total-tunggak" class="text-sm font-bold text-danger"></span></div>' +
          '<div id="lap-tunggakan">Memuat...</div>' +
        '</div>' +
        '<section id="bku" class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-end justify-between gap-3"><div><h3 class="font-title font-bold text-lg">Buku Kas Umum (BKU)</h3><p class="text-xs text-slate-500">Pembukuan kronologis dengan saldo berjalan dan rekap per kategori. Cetak PDF untuk laporan pimpinan.</p></div>' +
            '<div class="flex flex-wrap items-end gap-2">' +
              '<label class="flex flex-col gap-1 text-xs font-semibold">Dari<input id="bku-dari" type="date" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
              '<label class="flex flex-col gap-1 text-xs font-semibold">Sampai<input id="bku-sampai" type="date" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
              '<label class="flex flex-col gap-1 text-xs font-semibold">Sumber dana<select id="bku-sumber" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="">Semua sumber dana</option></select></label>' +
              '<button type="button" id="bku-xlsx" class="btn-pill btn-mint text-xs min-h-[40px] px-3">Excel</button>' +
              '<button type="button" id="bku-pdf" class="btn-pill btn-primary text-xs min-h-[40px] px-3"><span class="material-symbols-outlined text-base">picture_as_pdf</span>Cetak PDF Pimpinan</button>' +
            '</div></div>' +
          '<div id="bku-ringkas" class="grid grid-cols-2 xl:grid-cols-4 gap-3"></div>' +
          '<div class="grid grid-cols-1 xl:grid-cols-12 gap-5"><div class="xl:col-span-8" id="bku-tabel">Memuat...</div><div class="xl:col-span-4" id="bku-kat"></div></div>' +
        '</section>' +
      '</div>';

    var data = null;
    document.getElementById('lap-tahun').onchange = function (e) { _tahun = e.target.value; load(); };
    document.getElementById('lap-xlsx').onclick = function () {
      if (!data) return;
      var rows = data.bulanan.map(function (b, i) {
        var r = { Bulan: b.label + ' ' + data.tahun, Masuk: b.masuk, Keluar: b.keluar, BOSMasuk: b.bosMasuk, BOSKeluar: b.bosKeluar };
        data.kategori.forEach(function (k) { r[k.nama] = k.bulan[i]; });
        return r;
      });
      Exporter.exportExcel('laporan-keuangan-' + data.tahun, 'Laporan', rows, [
        { key: 'Bulan', label: 'Bulan' }, { key: 'Masuk', label: 'Pemasukan Kas' }, { key: 'Keluar', label: 'Pengeluaran Kas' },
        { key: 'BOSMasuk', label: 'Penerimaan BOS' }, { key: 'BOSKeluar', label: 'Belanja BOS' }
      ].concat(data.kategori.map(function (k) { return { key: k.nama, label: k.nama }; })));
    };
    document.getElementById('lap-pdf').onclick = function () {
      if (!data) return;
      var rows = [];
      data.tunggakanKelas.forEach(function (k) { k.siswa.forEach(function (s) { rows.push({ Kelas: k.NamaKelas, NIS: s.NIS, Nama: s.NamaSiswa, Jumlah: s.jumlahTagihan, Total: rp(s.total), Rincian: s.rincian }); }); });
      Exporter.exportTablePdf('tunggakan-per-kelas', 'Daftar Siswa Menunggak per Kelas', 'Total tunggakan ' + rp(data.totalTunggakan), rows,
        [{ key: 'Kelas', label: 'Kelas' }, { key: 'NIS', label: 'NIS' }, { key: 'Nama', label: 'Nama Siswa' }, { key: 'Jumlah', label: 'Tagihan' }, { key: 'Total', label: 'Total' }, { key: 'Rincian', label: 'Rincian' }]);
    };

    function load() {
      API.swr('finance.laporan', { tahun: _tahun }, function (d) {
        if (!d || !d.bulanan) return;
        data = d;
        var t = d.total, masukBayar = d.kategori.reduce(function (a, k) { return a + k.total; }, 0);
        var ring = document.getElementById('lap-ringkas');
        if (!ring) return;
        ring.innerHTML =
          kartuAngka('Pemasukan Kas ' + d.tahun, rp(t.masuk), '#14532D', 'trending_up') +
          kartuAngka('Pengeluaran Kas ' + d.tahun, rp(t.keluar), '#B91C1C', 'trending_down') +
          kartuAngka('Pembayaran Siswa Masuk', rp(masukBayar), '#0E7490', 'payments') +
          kartuAngka('Total Tunggakan', rp(d.totalTunggakan), '#B45309', 'warning');
        var labels = d.bulanan.map(function (b) { return b.label; });
        document.getElementById('lap-grafik-arus').innerHTML = Charts.groupedBar(labels, [
          { name: 'Pemasukan', color: '#16A34A', values: d.bulanan.map(function (b) { return b.masuk; }) },
          { name: 'Pengeluaran', color: '#DC2626', values: d.bulanan.map(function (b) { return b.keluar; }) },
          { name: 'Penerimaan BOS', color: '#0E7490', values: d.bulanan.map(function (b) { return b.bosMasuk; }) },
          { name: 'Belanja BOS', color: '#F59E0B', values: d.bulanan.map(function (b) { return b.bosKeluar; }) }
        ], { format: rp, label: 'Pemasukan dan pengeluaran per bulan' });
        document.getElementById('lap-kategori').innerHTML = Charts.hBar(d.kategori.map(function (k) {
          return { label: k.nama, sub: k.transaksi + ' transaksi', value: k.total, color: WARNA_KAT[k.nama] };
        }), { format: rp });
        document.getElementById('lap-grafik-kat').innerHTML = Charts.groupedBar(labels, d.kategori.map(function (k) {
          return { name: k.nama, color: WARNA_KAT[k.nama], values: k.bulan };
        }), { format: rp, label: 'Pembayaran per jenis per bulan', height: 300, width: 520 });
        document.getElementById('lap-total-tunggak').textContent = d.totalTunggakan ? 'Total ' + rp(d.totalTunggakan) : '';
        gambarTunggakan(d);
      });
    }

    function gambarTunggakan(d) {
      var el = document.getElementById('lap-tunggakan');
      if (!el) return;
      if (!d.tunggakanKelas.length) { el.innerHTML = '<p class="text-sm text-slate-500 py-6 text-center">Tidak ada siswa yang menunggak. Alhamdulillah.</p>'; return; }
      var maxK = Math.max.apply(null, d.tunggakanKelas.map(function (k) { return k.total; }));
      el.innerHTML = '<div class="flex flex-col gap-2">' + d.tunggakanKelas.map(function (k) {
        var buka = _kelasBuka === k.KelasID;
        return '<div class="rounded-2xl border border-slate-200/70 dark:border-white/10 overflow-hidden">' +
          '<button type="button" data-kls="' + UI.esc(k.KelasID) + '" class="w-full flex items-center gap-3 p-3 text-left hover:bg-light-surface-low dark:hover:bg-dark-surface-2">' +
            '<span class="w-14 font-bold text-sm">' + UI.esc(k.NamaKelas) + '</span>' +
            '<span class="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden"><span class="block h-full rounded-full bg-danger" style="width:' + Math.round(k.total / maxK * 100) + '%"></span></span>' +
            '<span class="text-xs text-slate-500 w-20 text-right">' + k.jumlahSiswa + ' siswa</span>' +
            '<span class="font-mono text-xs tabular-nums w-28 text-right font-semibold">' + rp(k.total) + '</span>' +
            '<span class="material-symbols-outlined text-base text-slate-400">' + (buka ? 'expand_less' : 'expand_more') + '</span>' +
          '</button>' +
          (buka ? '<div class="p-3 pt-0">' + UI.responsiveTable(k.siswa, [
            { key: 'NIS', label: 'NIS', mono: true },
            { key: 'NamaSiswa', label: 'Nama Siswa', bold: true },
            { key: 'jumlahTagihan', label: 'Tagihan', mono: true, render: function (r) { return r.jumlahTagihan + (r.terlambat ? ' <span class="text-danger">(' + r.terlambat + ' terlambat)</span>' : ''); } },
            { key: 'rincian', label: 'Rincian' },
            { key: 'total', label: 'Total', mono: true, render: function (r) { return rp(r.total); } }
          ]) + '</div>' : '') +
        '</div>';
      }).join('') + '</div>';
      el.querySelectorAll('[data-kls]').forEach(function (b) {
        b.onclick = function () { var id = b.getAttribute('data-kls'); _kelasBuka = _kelasBuka === id ? '' : id; gambarTunggakan(d); };
      });
    }
    load();
    renderBku();
  }

  /* ==========================================================================
   * BUKU KAS UMUM (BKU) + PDF LAPORAN PIMPINAN
   * ========================================================================== */
  function tglPanjang(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    var b = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return m ? Number(m[3]) + ' ' + b[Number(m[2]) - 1] + ' ' + m[1] : String(iso || '');
  }
  function renderBku() {
    var t = new Date(), lokal = new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    var dari = document.getElementById('bku-dari'), sampai = document.getElementById('bku-sampai'), sumber = document.getElementById('bku-sumber');
    if (!dari) return;
    dari.value = lokal.slice(0, 8) + '01'; sampai.value = lokal;
    var d = null;
    var cols = [
      { key: 'No', label: 'No', mono: true },
      { key: 'Tanggal', label: 'Tanggal', mono: true },
      { key: 'NoBukti', label: 'No. Bukti', mono: true },
      { key: 'Uraian', label: 'Uraian', bold: true },
      { key: 'Kategori', label: 'Kategori' },
      { key: 'Debet', label: 'Penerimaan', mono: true, render: function (r) { return r.Debet ? rp(r.Debet) : '-'; } },
      { key: 'Kredit', label: 'Pengeluaran', mono: true, render: function (r) { return r.Kredit ? rp(r.Kredit) : '-'; } },
      { key: 'Saldo', label: 'Saldo', mono: true, render: function (r) { return rp(r.Saldo); } }
    ];
    function gambar() {
      document.getElementById('bku-ringkas').innerHTML =
        kartuAngka('Saldo Awal', rp(d.saldoAwal), '#475569', 'account_balance') +
        kartuAngka('Penerimaan', rp(d.totalMasuk), '#14532D', 'trending_up') +
        kartuAngka('Pengeluaran', rp(d.totalKeluar), '#B91C1C', 'trending_down') +
        kartuAngka('Saldo Akhir', rp(d.saldoAkhir), d.saldoAkhir < 0 ? '#B91C1C' : '#0E7490', 'account_balance_wallet');
      var awal = { No: '', Tanggal: d.dari, NoBukti: '', Uraian: 'Saldo awal periode', Kategori: '', Debet: 0, Kredit: 0, Saldo: d.saldoAwal };
      document.getElementById('bku-tabel').innerHTML = UI.responsiveTable([awal].concat(d.rows), cols, { limit: 1000 });
      var masuk = d.perKategori.filter(function (k) { return k.jenis === 'Masuk'; }), keluar = d.perKategori.filter(function (k) { return k.jenis === 'Keluar'; });
      var blok = function (judul, list, warna) {
        return '<div class="flex flex-col gap-1.5"><p class="text-xs font-bold uppercase tracking-wide" style="color:' + warna + '">' + judul + '</p>' + (list.length ? list.map(function (k) {
          return '<div class="flex justify-between gap-2 text-sm py-1 border-b border-slate-100 dark:border-white/5"><span>' + UI.esc(k.kategori) + ' <span class="text-[11px] text-slate-400">(' + k.transaksi + ')</span></span><span class="font-mono tabular-nums">' + rp(k.jumlah) + '</span></div>';
        }).join('') : '<p class="text-xs text-slate-400">Tidak ada.</p>') + '</div>';
      };
      document.getElementById('bku-kat').innerHTML = '<div class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 flex flex-col gap-4"><p class="font-bold text-sm">Rekap per Kategori</p>' + blok('Penerimaan', masuk, '#14532D') + blok('Pengeluaran', keluar, '#B91C1C') + '</div>';
      if (sumber.options.length === 1) sumber.innerHTML += d.sumberDana.map(function (x) { return '<option>' + UI.esc(x) + '</option>'; }).join('');
    }
    function muat() {
      document.getElementById('bku-tabel').innerHTML = '<p class="text-sm text-slate-500">Memuat...</p>';
      API.call('keuangan.bku', { dari: dari.value, sampai: sampai.value, sumber: sumber.value }).then(function (res) {
        if (!res.success) { document.getElementById('bku-tabel').innerHTML = '<p class="text-sm text-danger">' + UI.esc(res.message) + '</p>'; return; }
        d = res.data; gambar();
      });
    }
    [dari, sampai, sumber].forEach(function (x) { x.onchange = muat; });
    document.getElementById('bku-xlsx').onclick = function () {
      if (!d) return;
      Exporter.exportExcel('buku-kas-umum-' + d.dari + '-sd-' + d.sampai, 'BKU', [{ No: '', Tanggal: d.dari, NoBukti: '', Uraian: 'Saldo awal', Kategori: '', Debet: '', Kredit: '', Saldo: d.saldoAwal }].concat(d.rows),
        cols.map(function (c) { return { key: c.key, label: c.label }; }));
    };
    document.getElementById('bku-pdf').onclick = function () { if (d) cetakBkuPdf(d); };
    muat();
  }

  /** PDF resmi Buku Kas Umum untuk pimpinan: kop, tabel BKU, rekap per kategori, tanda tangan */
  function cetakBkuPdf(d) {
    if (!global.jspdf || !global.jspdf.jsPDF) { MuatLib.pdf(); UI.toast('Library PDF belum siap, coba sesaat lagi.', 'warning'); return; }
    var doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var W = doc.internal.pageSize.getWidth(), M = 14;
    var rpPdf = function (n) { return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); };
    // Kop
    var logo = document.querySelector('img[src$="img/logo.png"]');
    try { if (logo && logo.complete && logo.naturalWidth) { var c = document.createElement('canvas'); c.width = logo.naturalWidth; c.height = logo.naturalHeight; c.getContext('2d').drawImage(logo, 0, 0); doc.addImage(c.toDataURL('image/png'), 'PNG', M, 10, 20, 20); } } catch (e) {}
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(String(d.madrasah.nama || '').toUpperCase(), W / 2, 17, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(String(d.madrasah.alamat || ''), W / 2, 23, { align: 'center' });
    doc.setLineWidth(0.8); doc.line(M, 32, W - M, 32); doc.setLineWidth(0.2); doc.line(M, 33.2, W - M, 33.2);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('BUKU KAS UMUM', W / 2, 41, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
    doc.text('Periode ' + tglPanjang(d.dari) + ' s.d. ' + tglPanjang(d.sampai) + '  •  ' + d.sumber, W / 2, 46.5, { align: 'center' });
    var body = [['', tglPanjang(d.dari), '', 'Saldo awal periode', '', '', '', rpPdf(d.saldoAwal)]].concat(d.rows.map(function (r) {
      return [r.No, r.Tanggal, r.NoBukti || '', r.Uraian || '', r.Kategori || '', r.Debet ? rpPdf(r.Debet) : '-', r.Kredit ? rpPdf(r.Kredit) : '-', rpPdf(r.Saldo)];
    }));
    body.push([{ content: 'JUMLAH', colSpan: 5, styles: { fontStyle: 'bold', halign: 'right' } }, { content: rpPdf(d.totalMasuk), styles: { fontStyle: 'bold' } }, { content: rpPdf(d.totalKeluar), styles: { fontStyle: 'bold' } }, { content: rpPdf(d.saldoAkhir), styles: { fontStyle: 'bold' } }]);
    doc.autoTable({
      startY: 51, head: [['No', 'Tanggal', 'No. Bukti', 'Uraian', 'Kategori', 'Penerimaan', 'Pengeluaran', 'Saldo']], body: body,
      styles: { fontSize: 7.5, cellPadding: 1.6, overflow: 'linebreak' }, headStyles: { fillColor: [20, 83, 45], textColor: 255, halign: 'center' },
      columnStyles: { 0: { cellWidth: 8, halign: 'center' }, 1: { cellWidth: 18 }, 2: { cellWidth: 20 }, 5: { halign: 'right', cellWidth: 24 }, 6: { halign: 'right', cellWidth: 24 }, 7: { halign: 'right', cellWidth: 25 } },
      margin: { left: M, right: M }
    });
    var y = doc.lastAutoTable.finalY + 7;
    var rekap = d.perKategori.map(function (k) { return [k.jenis === 'Masuk' ? 'Penerimaan' : 'Pengeluaran', k.kategori, k.transaksi, rpPdf(k.jumlah)]; });
    if (y > 240) { doc.addPage(); y = 20; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('Rekapitulasi per Kategori', M, y);
    doc.autoTable({
      startY: y + 2, head: [['Arus', 'Kategori', 'Transaksi', 'Jumlah']], body: rekap.concat([[{ content: 'Saldo akhir', colSpan: 3, styles: { fontStyle: 'bold', halign: 'right' } }, { content: rpPdf(d.saldoAkhir), styles: { fontStyle: 'bold' } }]]),
      styles: { fontSize: 8, cellPadding: 1.6 }, headStyles: { fillColor: [71, 85, 105], textColor: 255 },
      columnStyles: { 2: { halign: 'center', cellWidth: 20 }, 3: { halign: 'right', cellWidth: 35 } }, margin: { left: M, right: M }, tableWidth: 125
    });
    y = doc.lastAutoTable.finalY + 12;
    if (y > 245) { doc.addPage(); y = 25; }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
    doc.text('Mengetahui,', M + 25, y, { align: 'center' }); doc.text('Kepala Madrasah', M + 25, y + 5, { align: 'center' });
    doc.text(tglPanjang(new Date().toISOString().slice(0, 10)), W - M - 30, y, { align: 'center' }); doc.text('Bendahara', W - M - 30, y + 5, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(d.madrasah.kepala || '(.................................)', M + 25, y + 30, { align: 'center' });
    doc.text(d.madrasah.bendahara || '(.................................)', W - M - 30, y + 30, { align: 'center' });
    var n = doc.internal.getNumberOfPages();
    for (var i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120); doc.text('SIM-SIRFAL • Buku Kas Umum • hal. ' + i + '/' + n, W / 2, 290, { align: 'center' }); doc.setTextColor(0); }
    doc.save('Buku-Kas-Umum-' + d.dari + '-sd-' + d.sampai + '.pdf');
  }

  /* ==========================================================================
   * BANTUAN OPERASIONAL (BOS)
   * ========================================================================== */
  var _bosTahun = String(new Date().getFullYear());
  var _bosTab = 'pengeluaran';
  function renderBos(body) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div><h2 class="font-title font-bold text-lg">Bantuan Operasional (BOS)</h2><p class="text-xs text-slate-500">Penerimaan diisi manual oleh bendahara; pengeluaran dicatat per kuitansi.</p></div>' +
          '<div class="flex flex-wrap items-center gap-2">' + pilihTahun('bos-tahun', _bosTahun) + '<span id="bos-aksi" class="flex flex-wrap gap-2"></span></div>' +
        '</div>' +
        '<div id="bos-ringkas" class="grid grid-cols-1 sm:grid-cols-3 gap-3"></div>' +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          '<div class="lg:col-span-8 sirfal-card p-5 flex flex-col gap-3">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<div class="flex gap-5 border-b border-slate-200 dark:border-white/10" id="bos-tabs"></div>' +
              '<div class="flex gap-2"><button type="button" id="bos-xlsx" class="btn-pill btn-outline text-xs min-h-[36px] px-3">Excel</button><button type="button" id="bos-pdf" class="btn-pill btn-outline text-xs min-h-[36px] px-3">PDF</button></div>' +
            '</div>' +
            '<div id="bos-tabel">Memuat...</div>' +
          '</div>' +
          '<div class="lg:col-span-4 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Belanja per Komponen</h3><div id="bos-komponen">Memuat...</div></div>' +
        '</div>' +
      '</div>';

    var d = null;
    var colsKeluar = [
      { key: 'Tanggal', label: 'Tanggal', mono: true },
      { key: 'NoNota', label: 'No Kuitansi', mono: true },
      { key: 'KomponenBiaya', label: 'Komponen Biaya', bold: true },
      { key: 'SumberDana', label: 'Sumber Dana' },
      { key: 'Nominal', label: 'Jumlah', mono: true, render: function (r) { return rp(r.Nominal); } },
      { key: 'Keterangan', label: 'Keterangan' }
    ];
    var colsMasuk = [
      { key: 'Tanggal', label: 'Tanggal', mono: true },
      { key: 'TahunAnggaran', label: 'Tahun Anggaran', mono: true },
      { key: 'Tahap', label: 'Tahap', bold: true },
      { key: 'Sumber', label: 'Sumber Dana' },
      { key: 'NoBukti', label: 'No Bukti', mono: true },
      { key: 'Nominal', label: 'Jumlah', mono: true, render: function (r) { return rp(r.Nominal); } },
      { key: 'Keterangan', label: 'Keterangan' }
    ];

    document.getElementById('bos-tahun').onchange = function (e) { _bosTahun = e.target.value; load(); };
    document.getElementById('bos-xlsx').onclick = function () {
      if (!d) return;
      if (_bosTab === 'pengeluaran') Exporter.exportExcel('bos-pengeluaran-' + _bosTahun, 'Pengeluaran BOS', d.pengeluaran, colsKeluar.map(polos));
      else Exporter.exportExcel('bos-penerimaan-' + _bosTahun, 'Penerimaan BOS', d.penerimaan, colsMasuk.map(polos));
    };
    document.getElementById('bos-pdf').onclick = function () {
      if (!d) return;
      var keluar = _bosTab === 'pengeluaran';
      var rows = (keluar ? d.pengeluaran : d.penerimaan).map(function (r) { var c = Object.assign({}, r); c.Nominal = rp(r.Nominal); return c; });
      Exporter.exportTablePdf('bos-' + _bosTab + '-' + _bosTahun, (keluar ? 'Pengeluaran' : 'Penerimaan') + ' Dana BOS Tahun ' + _bosTahun,
        'Penerimaan ' + rp(d.totalPenerimaan) + ' • Pengeluaran ' + rp(d.totalPengeluaran) + ' • Saldo ' + rp(d.saldo), rows, (keluar ? colsKeluar : colsMasuk).map(polos));
    };
    function polos(c) { return { key: c.key, label: c.label }; }

    function gambar() {
      if (!d) return;
      document.getElementById('bos-ringkas').innerHTML =
        kartuAngka('Total Penerimaan', rp(d.totalPenerimaan), '#0E7490', 'savings') +
        kartuAngka('Total Pengeluaran', rp(d.totalPengeluaran), '#B91C1C', 'shopping_cart') +
        kartuAngka('Saldo Dana BOS', rp(d.saldo), d.saldo < 0 ? '#B91C1C' : '#14532D', 'account_balance_wallet');
      var aksi = document.getElementById('bos-aksi');
      aksi.innerHTML = d.bisaKelola ?
        '<button type="button" id="bos-add-masuk" class="btn-pill btn-mint text-xs min-h-[36px] px-3"><span class="material-symbols-outlined text-base">add</span>Penerimaan</button>' +
        '<button type="button" id="bos-add-keluar" class="btn-pill btn-primary text-xs min-h-[36px] px-3"><span class="material-symbols-outlined text-base">add</span>Pengeluaran</button>' : '';
      if (d.bisaKelola) {
        document.getElementById('bos-add-masuk').onclick = function () { formMasuk(); };
        document.getElementById('bos-add-keluar').onclick = function () { formKeluar(); };
      }
      document.getElementById('bos-tabs').innerHTML = [['pengeluaran', 'Pengeluaran (' + d.pengeluaran.length + ')'], ['penerimaan', 'Penerimaan (' + d.penerimaan.length + ')']].map(function (t) {
        return '<button type="button" data-bt="' + t[0] + '" class="-mb-px pb-2 border-b-2 text-sm font-semibold ' + (_bosTab === t[0] ? 'border-light-primary text-light-primary dark:text-dark-primary dark:border-dark-primary' : 'border-transparent text-slate-500') + '">' + t[1] + '</button>';
      }).join('');
      document.querySelectorAll('[data-bt]').forEach(function (b) { b.onclick = function () { _bosTab = b.getAttribute('data-bt'); gambar(); }; });

      var keluar = _bosTab === 'pengeluaran';
      var cols = (keluar ? colsKeluar : colsMasuk).slice();
      if (d.bisaKelola) cols.push({ key: '_a', label: 'Aksi', render: function (r) {
        var id = keluar ? r.PengeluaranBOSID : r.PenerimaanBOSID;
        return '<span class="inline-flex gap-1">' +
          (keluar && r.NotaDriveID ? '<button type="button" data-nota="' + UI.esc(r.NotaDriveID) + '" class="px-2 py-1 rounded-full bg-info-bg text-info text-[11px] font-semibold">Kuitansi</button>' : '') +
          '<button type="button" data-edit="' + UI.esc(id) + '" class="px-2 py-1 rounded-full bg-light-surface-low dark:bg-dark-surface-2 text-[11px] font-semibold">Ubah</button>' +
          '<button type="button" data-hapus="' + UI.esc(id) + '" class="px-2 py-1 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">Hapus</button></span>';
      } });
      var el = document.getElementById('bos-tabel');
      el.innerHTML = UI.responsiveTable(keluar ? d.pengeluaran : d.penerimaan, cols);
      el.querySelectorAll('[data-nota]').forEach(function (b) { b.onclick = function () { UI.lihatBerkas(b.getAttribute('data-nota'), 'Kuitansi BOS'); }; });
      el.querySelectorAll('[data-edit]').forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-edit');
          if (keluar) formKeluar(d.pengeluaran.filter(function (r) { return r.PengeluaranBOSID === id; })[0]);
          else formMasuk(d.penerimaan.filter(function (r) { return r.PenerimaanBOSID === id; })[0]);
        };
      });
      el.querySelectorAll('[data-hapus]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Hapus data BOS ini?')) return;
          var res = await API.call('bos.hapus', { tipe: _bosTab, id: b.getAttribute('data-hapus') });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) load();
        };
      });
      document.getElementById('bos-komponen').innerHTML = d.perKomponen.length
        ? Charts.hBar(d.perKomponen.map(function (k, i) { return { label: UI.esc(k.komponen), value: k.total, color: ['#14532D', '#0E7490', '#B45309', '#7C3AED', '#BE185D', '#64748B'][i % 6] }; }), { format: rp })
        : '<p class="text-sm text-slate-500">Belum ada pengeluaran.</p>';
    }

    var kelasInput = 'class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm w-full"';
    function field(label, html) { return '<label class="flex flex-col gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">' + label + html + '</label>'; }
    function opsi(list, pilih) { return list.map(function (x) { return '<option ' + (x === pilih ? 'selected' : '') + '>' + UI.esc(x) + '</option>'; }).join(''); }
    var hariIni = function () { var t = new Date(); return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

    function formMasuk(r) {
      r = r || {};
      UI.openModal(r.PenerimaanBOSID ? 'Ubah Penerimaan BOS' : 'Catat Penerimaan BOS',
        '<form id="f-bos-masuk" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          field('Tanggal', '<input required type="date" name="Tanggal" value="' + UI.esc(r.Tanggal || hariIni()) + '" ' + kelasInput + '>') +
          field('Tahun Anggaran', '<input name="TahunAnggaran" inputmode="numeric" maxlength="4" value="' + UI.esc(r.TahunAnggaran || _bosTahun) + '" ' + kelasInput + '>') +
          field('Tahap', '<select name="Tahap" ' + kelasInput + '>' + opsi(['Tahap 1', 'Tahap 2', 'Tahap 3', 'Sekaligus', 'Lainnya'], r.Tahap) + '</select>') +
          field('Sumber Dana', '<select name="Sumber" ' + kelasInput + '>' + opsi((d && d.sumberDana) || ['BOS Reguler'], r.Sumber) + '</select>') +
          field('Jumlah Diterima (Rp)', '<input required type="number" min="1" name="Nominal" value="' + UI.esc(r.Nominal || '') + '" ' + kelasInput + '>') +
          field('No Bukti / Rekening Koran', '<input name="NoBukti" value="' + UI.esc(r.NoBukti || '') + '" ' + kelasInput + '>') +
          '<div class="sm:col-span-2">' + field('Keterangan', '<input name="Keterangan" value="' + UI.esc(r.Keterangan || '') + '" ' + kelasInput + '>') + '</div>' +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>');
      var f = document.getElementById('f-bos-masuk');
      f.onsubmit = function (e) {
        e.preventDefault();
        var row = { PenerimaanBOSID: r.PenerimaanBOSID || '' };
        new FormData(f).forEach(function (v, k) { row[k] = v; });
        UI.withBusy(f.querySelector('[type=submit]'), async function () {
          var res = await API.call('bos.penerimaanSave', { row: row });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); _bosTab = 'penerimaan'; load(); }
        });
      };
    }

    function formKeluar(r) {
      r = r || {};
      var komp = (d && d.komponen) || [];
      var lain = r.KomponenBiaya && komp.indexOf(r.KomponenBiaya) < 0;
      UI.openModal(r.PengeluaranBOSID ? 'Ubah Pengeluaran BOS' : 'Catat Pengeluaran BOS',
        '<form id="f-bos-keluar" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          field('Tanggal', '<input required type="date" name="Tanggal" value="' + UI.esc(r.Tanggal || hariIni()) + '" ' + kelasInput + '>') +
          field('No Kuitansi', '<input required name="NoNota" value="' + UI.esc(r.NoNota || '') + '" placeholder="mis. KW-001/BOS/2026" ' + kelasInput + '>') +
          '<div class="sm:col-span-2">' + field('Komponen Biaya', '<select name="KomponenPilih" ' + kelasInput + '>' + opsi(komp, lain ? 'Lainnya' : r.KomponenBiaya) + '</select>') + '</div>' +
          '<div id="bos-komp-lain" class="sm:col-span-2 ' + (lain || r.KomponenBiaya === 'Lainnya' ? '' : 'hidden') + '">' + field('Komponen Biaya (lainnya)', '<input name="KomponenLain" value="' + UI.esc(lain ? r.KomponenBiaya : '') + '" ' + kelasInput + '>') + '</div>' +
          field('Sumber Dana Pengeluaran', '<select name="SumberDana" ' + kelasInput + '>' + opsi((d && d.sumberDana) || ['BOS Reguler'], r.SumberDana) + '</select>') +
          field('Jumlah Pengeluaran (Rp)', '<input required type="number" min="1" name="Nominal" value="' + UI.esc(r.Nominal || '') + '" ' + kelasInput + '>') +
          '<div class="sm:col-span-2">' + field('Keterangan', '<input name="Keterangan" value="' + UI.esc(r.Keterangan || '') + '" placeholder="mis. Pembayaran listrik bulan Juli" ' + kelasInput + '>') + '</div>' +
          '<div class="sm:col-span-2">' + field('Foto / PDF Kuitansi (opsional)', '<input type="file" name="nota" accept="image/*,application/pdf" class="text-xs">') + '</div>' +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>');
      var f = document.getElementById('f-bos-keluar');
      f.KomponenPilih.onchange = function () { document.getElementById('bos-komp-lain').classList.toggle('hidden', f.KomponenPilih.value !== 'Lainnya'); };
      f.onsubmit = function (e) {
        e.preventDefault();
        var fd = new FormData(f);
        var komp = fd.get('KomponenPilih') === 'Lainnya' && String(fd.get('KomponenLain') || '').trim() ? String(fd.get('KomponenLain')).trim() : fd.get('KomponenPilih');
        var row = { PengeluaranBOSID: r.PengeluaranBOSID || '', Tanggal: fd.get('Tanggal'), NoNota: fd.get('NoNota'), KomponenBiaya: komp, SumberDana: fd.get('SumberDana'), Nominal: fd.get('Nominal'), Keterangan: fd.get('Keterangan') };
        UI.withBusy(f.querySelector('[type=submit]'), async function () {
          var file = f.nota.files[0], payload = { row: row };
          if (file) {
            try { payload.notaBase64 = await UI.readFileAsDataUrl(file); payload.notaMime = /pdf/.test(file.type) ? 'application/pdf' : 'image/jpeg'; }
            catch (err) { UI.toast(err.message, 'error'); return; }
          }
          var res = await API.call('bos.pengeluaranSave', payload);
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); _bosTab = 'pengeluaran'; load(); }
        });
      };
    }

    function load() {
      API.swr('bos.data', { tahun: _bosTahun }, function (res) { if (res && res.pengeluaran) { d = res; gambar(); } });
    }
    load();
  }

  global.LaporanView = { renderLaporan: renderLaporan, renderBos: renderBos, cetakBkuPdf: cetakBkuPdf };
})(window);
