/**
 * laporan.js — Keuangan:
 *  - Laporan: grafik pemasukan & pengeluaran per bulan, pemasukan per kategori
 *    (SPP, Semesteran, Ujian, LKS, Lain-lain), dan siswa menunggak per kelas.
 *  - Bantuan Operasional (BOS): penerimaan (manual) & pengeluaran
 *    (Tanggal, No Kuitansi, Komponen Biaya, Sumber Dana, Jumlah, Keterangan).
 */
(function (global) {
  'use strict';

  var WARNA_KAT = { 'SPP': '#14532D', 'Semesteran': '#0E7490', 'Ujian': '#B45309', 'LKS': '#7C3AED', 'Lain-lain': '#64748B' };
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
          '<div class="lg:col-span-5 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-1">Pemasukan per Jenis Pembayaran</h3><p class="text-xs text-slate-500 mb-4">SPP, Semesteran, Ujian, LKS, dan lain-lain (pembayaran terverifikasi).</p><div id="lap-kategori">Memuat...</div></div>' +
          '<div class="lg:col-span-7 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Grafik Pembayaran per Jenis per Bulan</h3><div id="lap-grafik-kat">Memuat...</div></div>' +
        '</div>' +
        '<div class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><div><h3 class="font-title font-bold text-base">Siswa Menunggak per Kelas</h3><p class="text-xs text-slate-500">Tagihan berstatus Belum Bayar / Terlambat. Klik kelas untuk melihat daftar siswa.</p></div><span id="lap-total-tunggak" class="text-sm font-bold text-danger"></span></div>' +
          '<div id="lap-tunggakan">Memuat...</div>' +
        '</div>' +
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

  global.LaporanView = { renderLaporan: renderLaporan, renderBos: renderBos };
})(window);
