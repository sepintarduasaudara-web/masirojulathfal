/**
 * honor.js — Keuangan → Honorarium & Honorarium Kegiatan (hanya akun guru & staf).
 * - Guru melihat honornya sendiri: Kode Pegawai, Nama, Jabatan, Jumlah Jam Mengajar
 *   (dari presensi guru), Satuan per JP, Potongan, rekap per bulan & per tahun.
 * - Bendahara/Superadmin mengatur satuan, potongan, dan mengisi honor kegiatan.
 */
(function (global) {
  'use strict';

  var _tahun = String(new Date().getFullYear());
  var _bulan = new Date().toISOString().slice(0, 7);
  var _modeRekap = 'bulan';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  function rp(n) { return Exporter.formatRp(Number(n) || 0); }
  function opsiTahun() {
    var now = new Date().getFullYear();
    var out = '';
    for (var y = now; y >= now - 4; y--) out += '<option ' + (String(y) === _tahun ? 'selected' : '') + '>' + y + '</option>';
    return out;
  }
  function kartuAngka(label, nilai, ikon) {
    return '<div class="sirfal-card p-4 flex items-center gap-3"><span class="w-10 h-10 rounded-xl bg-mint-surface text-on-mint-surface flex items-center justify-center shrink-0"><span class="material-symbols-outlined">' + ikon + '</span></span>' +
      '<div class="min-w-0"><p class="text-[11px] text-slate-500">' + UI.esc(label) + '</p><p class="font-headline font-bold text-lg tabular-nums truncate">' + UI.esc(nilai) + '</p></div></div>';
  }

  /* ---------- v1.13.3 Rekening & status pembayaran honor ---------- */
  function teksRekening(r) { return r && r.NoRekening ? (r.Bank || '-') + ' • ' + r.NoRekening + ' • a.n. ' + (r.NamaRekening || '-') : ''; }
  function selRekening(r) {
    return r && r.NoRekening ? '<span class="text-xs leading-tight block"><b>' + UI.esc(r.Bank || '-') + '</b><br><span class="font-mono">' + UI.esc(r.NoRekening) + '</span><br><span class="text-slate-500">a.n. ' + UI.esc(r.NamaRekening || '-') + '</span></span>'
      : '<span class="text-[11px] text-warning font-semibold">Rekening belum diisi</span>';
  }
  function teksStatus(b) { return !b ? 'Belum dibayar' : 'Sukses ' + (b.Metode === 'Manual' ? 'manual (tunai)' : 'transfer') + (b.TanggalBayar ? ' ' + b.TanggalBayar : ''); }
  function chipStatus(b) {
    if (!b) return '<span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300 whitespace-nowrap">Belum dibayar</span>';
    var tf = b.Metode !== 'Manual';
    return '<span class="inline-flex flex-col leading-tight"><span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ' + (tf ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800') + '">✓ Sukses ' + (tf ? 'transfer' : 'manual') + '</span>' +
      '<span class="text-[10px] text-slate-500 mt-0.5">' + UI.esc(b.TanggalBayar || '') + (b.NoReferensi ? ' • ' + UI.esc(b.NoReferensi) : '') + '</span></span>';
  }
  function tglLokal() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  /**
   * Form status pembayaran untuk satu/lebih honor.
   * items: [{ jenis, periode, refId, guruId, nominal, nama, rekening:{Bank,NoRekening,NamaRekening}, bayar }]
   */
  function formStatusBayar(items, onDone) {
    var satu = items.length === 1 ? items[0] : null, b0 = satu && satu.bayar;
    var tanpaRek = items.filter(function (i) { return !(i.rekening && i.rekening.NoRekening); });
    UI.openModal(satu ? 'Status Honor — ' + satu.nama : 'Status ' + items.length + ' Honor Terpilih',
      '<form id="hb-form" class="flex flex-col gap-3 text-sm">' +
        (satu ? '<div class="p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 text-xs flex flex-col gap-0.5"><b class="text-sm">' + UI.esc(satu.nama) + '</b><span>Nominal: <b>' + rp(satu.nominal) + '</b></span><span>Rekening: ' + (teksRekening(satu.rekening) ? UI.esc(teksRekening(satu.rekening)) : '<span class="text-warning font-semibold">belum diisi</span>') + '</span></div>'
              : '<p class="text-xs text-slate-500">' + items.length + ' honor, total <b>' + rp(items.reduce(function (a, i) { return a + (Number(i.nominal) || 0); }, 0)) + '</b>.' + (tanpaRek.length ? ' <span class="text-warning font-semibold">' + tanpaRek.length + ' orang belum punya rekening</span> — pilih Manual untuk mereka atau isi rekening dulu.' : '') + '</p>') +
        '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">' +
          [['Sukses|Transfer', 'Sukses di-transfer', 'account_balance'], ['Sukses|Manual', 'Sukses manual / tunai', 'payments'], ['Belum|', 'Belum dibayar', 'schedule']].map(function (o, i) {
            var pilih = b0 ? (o[0] === 'Sukses|' + (b0.Metode === 'Manual' ? 'Manual' : 'Transfer')) : i === 0;
            return '<label class="flex items-center gap-2 p-3 rounded-2xl border cursor-pointer ' + (pilih ? 'border-light-primary bg-mint-surface/40' : 'border-slate-200 dark:border-white/10') + '"><input type="radio" name="hb-st" value="' + o[0] + '"' + (pilih ? ' checked' : '') + '><span class="material-symbols-outlined text-lg">' + o[2] + '</span><span class="text-xs font-semibold">' + o[1] + '</span></label>';
          }).join('') +
        '</div>' +
        '<div id="hb-detail" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<label class="text-xs font-semibold flex flex-col gap-1">Tanggal bayar<input name="tanggal" type="date" value="' + UI.esc((b0 && b0.TanggalBayar) || tglLokal()) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
          '<label class="text-xs font-semibold flex flex-col gap-1">No. referensi transfer (opsional)<input name="noReferensi" maxlength="60" value="' + UI.esc((b0 && b0.NoReferensi) || '') + '" placeholder="mis. kode transaksi" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
          '<label class="sm:col-span-2 text-xs font-semibold flex flex-col gap-1">Catatan (opsional)<input name="catatan" maxlength="200" value="' + UI.esc((b0 && b0.Catatan) || '') + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
        '</div>' +
        '<div class="flex justify-end"><button type="submit" class="btn-pill btn-primary text-sm">Simpan Status</button></div>' +
      '</form>');
    var f = document.getElementById('hb-form');
    var segar = function () {
      var v = (f.querySelector('input[name="hb-st"]:checked') || {}).value || '';
      document.getElementById('hb-detail').style.display = v.indexOf('Belum') === 0 ? 'none' : '';
      f.querySelectorAll('input[name="hb-st"]').forEach(function (r) { r.closest('label').className = r.closest('label').className.replace(/border-light-primary bg-mint-surface\/40|border-slate-200 dark:border-white\/10/g, '') + (r.checked ? ' border-light-primary bg-mint-surface/40' : ' border-slate-200 dark:border-white/10'); });
    };
    f.querySelectorAll('input[name="hb-st"]').forEach(function (r) { r.onchange = segar; }); segar();
    f.onsubmit = function (e) {
      e.preventDefault();
      var st = ((f.querySelector('input[name="hb-st"]:checked') || {}).value || 'Belum|').split('|');
      var fd = new FormData(f);
      UI.withBusy(f.querySelector('button[type="submit"]'), async function () {
        var res = await API.call('honor.bayarSimpan', { items: items.map(function (i) {
          return { jenis: i.jenis, periode: i.periode, refId: i.refId, guruId: i.guruId, nominal: i.nominal, status: st[0], metode: st[1], tanggal: fd.get('tanggal'), noReferensi: fd.get('noReferensi'), catatan: fd.get('catatan') };
        }) });
        UI.toast(res.message, res.success ? (res.data && res.data.dilewati && res.data.dilewati.length ? 'warning' : 'success') : 'error');
        if (res.success) { UI.closeModal(); if (onDone) onDone(); }
      });
    };
  }
  /** Pasang centang pilih + tombol "Ubah status terpilih" pada tabel */
  function pasangPilihan(wadah, tombol, ambilItem) {
    var dipilih = {};
    var segar = function () { var n = Object.keys(dipilih).length; tombol.style.display = n ? '' : 'none'; tombol.querySelector('[data-n]').textContent = n; };
    wadah.querySelectorAll('[data-hb-cek]').forEach(function (c) {
      c.onchange = function () { var k = c.getAttribute('data-hb-cek'); if (c.checked) dipilih[k] = 1; else delete dipilih[k]; wadah.querySelectorAll('[data-hb-cek="' + k + '"]').forEach(function (x) { x.checked = c.checked; }); segar(); };
    });
    wadah.querySelectorAll('[data-hb-semua]').forEach(function (s) {
      s.onchange = function () { wadah.querySelectorAll('[data-hb-cek]').forEach(function (x) { x.checked = s.checked; var k = x.getAttribute('data-hb-cek'); if (s.checked) dipilih[k] = 1; else delete dipilih[k]; }); segar(); };
    });
    tombol.onclick = function () { var it = Object.keys(dipilih).map(ambilItem).filter(Boolean); if (it.length) formStatusBayar(it, tombol._selesai); };
    segar();
  }

  /* ==========================================================================
   * HONORARIUM MENGAJAR
   * ========================================================================== */
  function renderHonor(body) {
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat honorarium...</div>';
    API.swr('honor.rekap', { tahun: _tahun }, function (d) {
      if (!d) return;
      if (d.lihatSemua) paintAdmin(body, d);
      else paintGuru(body, d);
    }, { onError: function (msg) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + UI.esc(msg) + '</div>'; } });
  }

  function barisBulan(g) {
    return g.bulan.map(function (b) {
      return { Bulan: b.label + ' ' + b.periode.slice(0, 4), JP: b.jam, Satuan: b.satuan, Honor: b.honor, Potongan: b.potongan, HJabatan: b.jabatan || 0, HEkskul: b.ekskul || 0, HPiket: b.piket || 0, Diterima: b.diterima, bayar: b.bayar, StatusBayar: b.diterima > 0 ? teksStatus(b.bayar) : '-' };
    });
  }
  var KOLOM_BULAN = [
    { key: 'Bulan', label: 'Bulan', bold: true },
    { key: 'JP', label: 'Jam Mengajar (JP)', mono: true },
    { key: 'Satuan', label: 'Satuan / JP', mono: true, render: function (r) { return rp(r.Satuan); } },
    { key: 'Honor', label: 'Honor Kotor', mono: true, render: function (r) { return rp(r.Honor); } },
    { key: 'Potongan', label: 'Potongan', mono: true, render: function (r) { return rp(r.Potongan); } },
    { key: 'HJabatan', label: 'Honor Jabatan', mono: true, render: function (r) { return rp(r.HJabatan); } },
    { key: 'HEkskul', label: 'Honor Ekskul', mono: true, render: function (r) { return rp(r.HEkskul); } },
    { key: 'HPiket', label: 'Guru Piket', mono: true, render: function (r) { return rp(r.HPiket); } },
    { key: 'Diterima', label: 'Diterima', mono: true, bold: true, render: function (r) { return rp(r.Diterima); } },
    { key: 'StatusBayar', label: 'Status Pembayaran', render: function (r) { return r.Diterima > 0 ? chipStatus(r.bayar) : '<span class="text-slate-300">–</span>'; } }
  ];

  /** Tampilan akun guru: hanya honor miliknya */
  function paintGuru(body, d) {
    var g = d.guru[0];
    if (!g) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Akun Anda belum terhubung ke Data Guru & Staf.</div>'; return; }
    var rows = barisBulan(g);
    var blnIni = g.bulan.filter(function (b) { return b.periode === new Date().toISOString().slice(0, 7); })[0] || { jam: 0, diterima: 0 };
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-3">' +
          '<div class="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-1 text-sm">' +
            '<div><p class="text-[11px] text-slate-500">Kode Pegawai</p><p class="font-mono font-semibold">' + UI.esc(g.GuruID) + '</p></div>' +
            '<div><p class="text-[11px] text-slate-500">Nama</p><p class="font-semibold">' + UI.esc(g.NamaGuru) + '</p></div>' +
            '<div><p class="text-[11px] text-slate-500">Jabatan</p><p class="font-semibold">' + UI.esc(g.Jabatan) + '</p></div>' +
            '<div><p class="text-[11px] text-slate-500">Satuan per JP</p><p class="font-semibold">' + rp(g.SatuanPerJam) + '</p></div>' +
            '<div class="col-span-2 sm:col-span-4"><p class="text-[11px] text-slate-500">Rekening penerima honor</p><p class="font-semibold">' + (g.NoRekening ? UI.esc(teksRekening(g)) : '<span class="text-warning">Belum diisi — isi di menu Setting Data & Foto</span>') + '</p></div>' +
          '</div>' +
          '<div class="flex gap-2"><select id="hn-tahun" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs">' + opsiTahun() + '</select>' +
            '<button type="button" id="hn-xlsx" class="btn-pill btn-mint text-xs min-h-[38px] px-3">Excel</button><button type="button" id="hn-pdf" class="btn-pill btn-outline text-xs min-h-[38px] px-3">PDF</button></div>' +
        '</div>' +
        '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' +
          kartuAngka('JP bulan ini', blnIni.jam + ' JP', 'schedule') +
          kartuAngka('Diterima bulan ini', rp(blnIni.diterima), 'payments') +
          kartuAngka('Total JP ' + d.tahun, g.total.jam + ' JP', 'calendar_month') +
          kartuAngka('Total diterima ' + d.tahun, rp(g.total.diterima), 'savings') +
        '</div>' +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-1">Rekapitulasi Honorarium per Bulan — ' + d.tahun + '</h3>' +
          '<p class="text-xs text-slate-500 mb-3">Jam mengajar diambil dari presensi Guru & Staf. Potongan = potongan tetap + potongan bulanan dari bendahara. Honor Jabatan, Honor Ekskul, dan Guru Piket diisi bendahara.</p>' +
          UI.responsiveTable(rows, KOLOM_BULAN) +
          '<div class="mt-3 p-3 rounded-xl bg-mint-surface text-on-mint-surface text-sm font-semibold flex flex-wrap gap-x-6 gap-y-1">' +
            '<span>Rekap tahun ' + d.tahun + ':</span><span>' + g.total.jam + ' JP</span><span>Honor ' + rp(g.total.honor) + '</span><span>Potongan ' + rp(g.total.potongan) + '</span><span>Diterima ' + rp(g.total.diterima) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.getElementById('hn-tahun').onchange = function (e) { _tahun = e.target.value; renderHonor(body); };
    var colsExp = KOLOM_BULAN.map(function (c) { return { key: c.key, label: c.label }; });
    document.getElementById('hn-xlsx').onclick = function () { Exporter.exportExcel('honorarium-' + g.GuruID + '-' + d.tahun, 'Honorarium', rows, colsExp); };
    document.getElementById('hn-pdf').onclick = function () { Exporter.exportTablePdf('honorarium-' + g.GuruID + '-' + d.tahun, 'Honorarium ' + g.NamaGuru, g.GuruID + ' • ' + g.Jabatan + ' • Tahun ' + d.tahun, rows, colsExp); };
  }

  /** Tampilan Bendahara / Kepala Madrasah: rekap semua guru per bulan atau per tahun */
  function paintAdmin(body, d) {
    var periode = _bulan.slice(0, 4) === d.tahun ? _bulan : d.tahun + '-' + _bulan.slice(5, 7);
    var rows = d.guru.map(function (g) {
      var src = _modeRekap === 'tahun' ? g.total : (g.bulan.filter(function (b) { return b.periode === periode; })[0] || { jam: 0, honor: 0, potongan: 0, jabatan: 0, ekskul: 0, piket: 0, diterima: 0 });
      var dibayar = _modeRekap === 'tahun' ? g.bulan.filter(function (b) { return b.diterima > 0 && b.bayar; }).length : 0;
      var adaHonor = _modeRekap === 'tahun' ? g.bulan.filter(function (b) { return b.diterima > 0; }).length : 0;
      return { GuruID: g.GuruID, NamaGuru: g.NamaGuru, Jabatan: g.Jabatan, JP: src.jam, Satuan: g.SatuanPerJam, Honor: src.honor, Potongan: src.potongan, HJabatan: src.jabatan || 0, HEkskul: src.ekskul || 0, HPiket: src.piket || 0, Diterima: src.diterima, PotonganTetap: g.PotonganTetap,
        Bank: g.Bank, NoRekening: g.NoRekening, NamaRekening: g.NamaRekening, Rekening: teksRekening(g), bayar: src.bayar || null,
        StatusBayar: _modeRekap === 'tahun' ? dibayar + '/' + adaHonor + ' bulan dibayar' : (src.diterima > 0 ? teksStatus(src.bayar) : '-') };
    });
    var total = rows.reduce(function (a, r) { a.JP += r.JP; a.Honor += r.Honor; a.Potongan += r.Potongan; a.HJabatan += r.HJabatan; a.HEkskul += r.HEkskul; a.HPiket += r.HPiket; a.Diterima += r.Diterima; return a; }, { JP: 0, Honor: 0, Potongan: 0, HJabatan: 0, HEkskul: 0, HPiket: 0, Diterima: 0 });
    var judulPeriode = _modeRekap === 'tahun' ? 'Tahun ' + d.tahun : BULAN[parseInt(periode.slice(5, 7), 10) - 1] + ' ' + d.tahun;

    var bisaStatus = d.bisaKelola && _modeRekap === 'bulan';
    var cols = [];
    if (bisaStatus) cols.push({ key: '_pilih', label: 'Pilih', labelHtml: '<input type="checkbox" data-hb-semua aria-label="Pilih semua">', render: function (r) { return r.Diterima > 0 ? '<input type="checkbox" data-hb-cek="' + UI.esc(r.GuruID) + '" aria-label="Pilih ' + UI.esc(r.NamaGuru) + '">' : ''; } });
    cols = cols.concat([
      { key: 'GuruID', label: 'Kode Pegawai', mono: true },
      { key: 'NamaGuru', label: 'Nama', bold: true },
      { key: 'Jabatan', label: 'Jabatan' },
      { key: 'JP', label: 'Jam Mengajar (JP)', mono: true },
      { key: 'Satuan', label: 'Satuan / JP', mono: true, render: function (r) { return rp(r.Satuan); } },
      { key: 'Honor', label: 'Honor Kotor', mono: true, render: function (r) { return rp(r.Honor); } },
      { key: 'Potongan', label: 'Potongan Honor', mono: true, render: function (r) { return rp(r.Potongan); } },
      { key: 'HJabatan', label: 'Honor Jabatan', mono: true, render: function (r) { return rp(r.HJabatan); } },
      { key: 'HEkskul', label: 'Honor Ekskul', mono: true, render: function (r) { return rp(r.HEkskul); } },
      { key: 'HPiket', label: 'Guru Piket', mono: true, render: function (r) { return rp(r.HPiket); } },
      { key: 'Diterima', label: 'Diterima', mono: true, bold: true, render: function (r) { return rp(r.Diterima); } },
      { key: 'Rekening', label: 'Bank / No. Rekening / Atas Nama', render: function (r) { return selRekening(r); } },
      { key: 'StatusBayar', label: 'Status Pembayaran', render: function (r) {
        if (_modeRekap === 'tahun') return '<span class="text-xs font-semibold">' + UI.esc(r.StatusBayar) + '</span>';
        if (!(r.Diterima > 0)) return '<span class="text-slate-300">–</span>';
        return chipStatus(r.bayar) + (bisaStatus ? '<button type="button" data-hb-ubah="' + UI.esc(r.GuruID) + '" class="block mt-1 text-[11px] font-semibold text-light-primary underline">Ubah status</button>' : '');
      } },
      { key: '_aksi', label: 'Aksi', render: function (r) {
        return '<div class="flex flex-wrap gap-1"><button type="button" data-hn-detail="' + UI.esc(r.GuruID) + '" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Rincian</button>' +
          (d.bisaKelola ? '<button type="button" data-hn-tarif="' + UI.esc(r.GuruID) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-xs font-semibold">Satuan</button>' : '') + '</div>';
      } }
    ]);

    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-3">' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<select id="hn-mode" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><option value="bulan" ' + (_modeRekap === 'bulan' ? 'selected' : '') + '>Rekap per Bulan</option><option value="tahun" ' + (_modeRekap === 'tahun' ? 'selected' : '') + '>Rekap per Tahun</option></select>' +
            '<select id="hn-tahun" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs">' + opsiTahun() + '</select>' +
            (_modeRekap === 'bulan' ? '<select id="hn-bulan" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs">' + BULAN.map(function (b, i) { var v = (i < 9 ? '0' : '') + (i + 1); return '<option value="' + v + '" ' + (periode.slice(5, 7) === v ? 'selected' : '') + '>' + b + '</option>'; }).join('') + '</select>' : '') +
          '</div>' +
          '<div class="flex gap-2"><button type="button" id="hn-xlsx" class="btn-pill btn-mint text-xs min-h-[38px] px-3">Ekspor Excel</button><button type="button" id="hn-pdf" class="btn-pill btn-primary text-xs min-h-[38px] px-3"><span class="material-symbols-outlined text-base">print</span>Ekspor PDF (Kop & TTD)</button></div>' +
        '</div>' +
        '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' +
          kartuAngka('Guru & staf', rows.length + ' orang', 'groups') +
          kartuAngka('Total JP ' + judulPeriode, total.JP + ' JP', 'schedule') +
          kartuAngka('Honor Jabatan + Ekskul + Piket', rp(total.HJabatan + total.HEkskul + total.HPiket), 'workspace_premium') +
          kartuAngka('Total diterima', rp(total.Diterima), 'payments') +
        '</div>' +
        '<div class="sirfal-card p-5"><div class="flex flex-wrap items-center justify-between gap-2 mb-3"><h3 class="font-title font-bold text-base">Rekapitulasi Honorarium — ' + UI.esc(judulPeriode) + '</h3>' +
          (bisaStatus ? '<div class="flex items-center gap-2"><span class="text-xs text-slate-500">' + rows.filter(function (r) { return r.Diterima > 0 && r.bayar; }).length + '/' + rows.filter(function (r) { return r.Diterima > 0; }).length + ' sudah dibayar</span><button type="button" id="hb-massal" class="btn-pill btn-primary text-xs min-h-[34px] px-3" style="display:none"><span class="material-symbols-outlined text-base">task_alt</span>Ubah status terpilih (<span data-n>0</span>)</button></div>' : '') +
        '</div><div id="hn-tbl"></div></div>' +
        (d.bisaKelola ? '<div class="sirfal-card p-5 flex flex-col gap-3" id="hn-tambahan">' +
          '<div class="flex flex-wrap items-end justify-between gap-2"><div><h3 class="font-title font-bold text-base">Honor Jabatan, Honor Ekskul & Guru Piket</h3>' +
            '<p class="text-xs text-slate-500">Diisi manual per bulan. Kosongkan / isi 0 untuk menghapus. Nilainya otomatis masuk ke rekap & total diterima.</p></div>' +
            '<div class="flex gap-2 items-end"><label class="text-[11px] font-semibold flex flex-col gap-0.5">Bulan<input id="ht-bulan" type="month" value="' + periode + '" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"></label>' +
            '<button type="button" id="ht-simpan" class="btn-pill btn-primary text-xs min-h-[38px]">Simpan Semua</button></div></div>' +
          '<div id="ht-grid" class="text-sm text-slate-500">Memuat...</div></div>' : '') +
        (d.bisaKelola ?
          '<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">' +
            '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Pengaturan Umum Honorarium</h3>' +
              '<form id="hn-setting" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
                '<label class="text-xs font-semibold flex flex-col gap-1">Satuan default per JP (Rp)<input name="satuanDefault" type="number" min="0" value="' + UI.esc(d.setting.satuanDefault) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
                '<label class="text-xs font-semibold flex flex-col gap-1">Menit per 1 JP<input name="menitPerJP" type="number" min="20" max="120" value="' + UI.esc(d.setting.menitPerJP) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
                '<p class="sm:col-span-2 text-[11px] text-slate-500">Satuan default dipakai bila guru belum punya satuan khusus. Menit per JP dipakai untuk menghitung JP dari jadwal (mis. 07:00–08:30 = 2 JP bila 45 menit).</p>' +
                '<button type="submit" class="sm:col-span-2 btn-pill btn-primary text-xs">Simpan Pengaturan</button>' +
              '</form></div>' +
            '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Potongan Honor Bulanan</h3>' +
              '<form id="hn-pot" class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">' +
                '<select name="GuruID" class="sm:col-span-2 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + d.guru.map(function (g) { return '<option value="' + UI.esc(g.GuruID) + '">' + UI.esc(g.NamaGuru) + ' (' + UI.esc(g.GuruID) + ')</option>'; }).join('') + '</select>' +
                '<input name="Periode" type="month" required value="' + periode + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                '<input name="Nominal" type="number" min="1" required placeholder="Nominal potongan (Rp)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                '<input name="Keterangan" placeholder="Keterangan (mis. kasbon, iuran)" class="sm:col-span-2 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                '<button type="submit" class="sm:col-span-2 btn-pill btn-emerald text-xs">Tambah Potongan</button>' +
              '</form><div id="hn-pot-list" class="text-xs">Memuat...</div></div>' +
          '</div>' : '') +
      '</div>';

    document.getElementById('hn-tbl').innerHTML = UI.responsiveTable(rows, cols);
    if (bisaStatus) {
      var itemOf = function (id) { var r = rows.filter(function (x) { return x.GuruID === id; })[0]; return r ? { jenis: 'BULANAN', periode: periode, guruId: r.GuruID, nominal: r.Diterima, nama: r.NamaGuru, rekening: r, bayar: r.bayar } : null; };
      var selesai = function () { renderHonor(body); };
      var tm = document.getElementById('hb-massal'); tm._selesai = selesai;
      pasangPilihan(document.getElementById('hn-tbl'), tm, itemOf);
      body.querySelectorAll('[data-hb-ubah]').forEach(function (b) { b.onclick = function () { formStatusBayar([itemOf(b.getAttribute('data-hb-ubah'))], selesai); }; });
    }
    document.getElementById('hn-mode').onchange = function (e) { _modeRekap = e.target.value; paintAdmin(body, d); };
    document.getElementById('hn-tahun').onchange = function (e) { _tahun = e.target.value; _bulan = _tahun + '-' + _bulan.slice(5, 7); renderHonor(body); };
    var selB = document.getElementById('hn-bulan');
    if (selB) selB.onchange = function (e) { _bulan = d.tahun + '-' + e.target.value; paintAdmin(body, d); };
    var colsExp = cols.filter(function (c) { return c.key !== '_aksi' && c.key !== '_pilih' && c.key !== 'Rekening'; }).map(function (c) { return { key: c.key, label: c.label }; });
    colsExp.splice(colsExp.length - 1, 0, { key: 'Bank', label: 'Bank' }, { key: 'NoRekening', label: 'Nomor Rekening' }, { key: 'NamaRekening', label: 'Nama Pemilik Rekening' });
    document.getElementById('hn-xlsx').onclick = function () { Exporter.exportExcel('rekap-honorarium-' + judulPeriode.replace(/\s+/g, '-'), 'Honorarium', rows, colsExp); };
    // v1.8: ekspor PDF resmi — kop surat madrasah + tanda tangan Kepala Madrasah & Bendahara Madrasah
    document.getElementById('hn-pdf').onclick = function () {
      var b = this;
      var kolom = [{ key: 'No', label: 'No', align: 'center', w: 7 }, { key: 'NamaGuru', label: 'Nama', w: 34 }, { key: 'Jabatan', label: 'Jabatan', w: 22 },
        { key: 'JP', label: 'JP', align: 'center', w: 9 }, { key: 'Honor', label: 'Honor Mengajar', align: 'right' }, { key: 'Potongan', label: 'Potongan', align: 'right' },
        { key: 'HJabatan', label: 'Honor Jabatan', align: 'right' }, { key: 'HEkskul', label: 'Honor Ekskul', align: 'right' }, { key: 'HPiket', label: 'Guru Piket', align: 'right' }, { key: 'Diterima', label: 'Diterima', align: 'right' },
        { key: 'Rek', label: 'Bank / No. Rekening / Atas Nama', w: 44 }, { key: 'St', label: 'Status', w: 24, align: 'center' }];
      var r2 = rows.map(function (r, i) { return { No: i + 1, NamaGuru: r.NamaGuru, Jabatan: r.Jabatan, JP: r.JP, Honor: rp(r.Honor), Potongan: rp(r.Potongan), HJabatan: rp(r.HJabatan), HEkskul: rp(r.HEkskul), HPiket: rp(r.HPiket), Diterima: rp(r.Diterima),
        Rek: r.NoRekening ? (r.Bank || '-') + '\n' + r.NoRekening + '\na.n. ' + (r.NamaRekening || '-') : '-', St: r.StatusBayar }; });
      UI.withBusy(b, function () {
        return Exporter.pdfResmi({ judul: 'Daftar Penerimaan Honorarium Guru & Staf', sub: 'Periode ' + judulPeriode, landscape: true, kop: d.kop || null, kolom: kolom, rows: r2, tempatTtd: 'kecamatan',
          foot: { NamaGuru: 'JUMLAH', JP: total.JP, Honor: rp(total.Honor), Potongan: rp(total.Potongan), HJabatan: rp(total.HJabatan), HEkskul: rp(total.HEkskul), HPiket: rp(total.HPiket), Diterima: rp(total.Diterima) },
          tabel: { styles: { fontSize: 7.3, cellPadding: 1.4, overflow: 'linebreak', valign: 'middle' } },
          namaFile: 'Honorarium-' + judulPeriode.replace(/\s+/g, '-') });
      });
    };
    if (d.bisaKelola) muatHonorTambahan(body);

    body.querySelectorAll('[data-hn-detail]').forEach(function (b) {
      b.onclick = function () {
        var g = d.guru.filter(function (x) { return x.GuruID === b.getAttribute('data-hn-detail'); })[0];
        UI.openModal('Rincian Honor ' + g.NamaGuru + ' — ' + d.tahun, UI.responsiveTable(barisBulan(g), KOLOM_BULAN) +
          '<p class="text-sm font-semibold mt-3">Total setahun: ' + g.total.jam + ' JP • Diterima ' + rp(g.total.diterima) + '</p>');
      };
    });
    body.querySelectorAll('[data-hn-tarif]').forEach(function (b) {
      b.onclick = function () {
        var g = d.guru.filter(function (x) { return x.GuruID === b.getAttribute('data-hn-tarif'); })[0];
        UI.openModal('Satuan Honor — ' + g.NamaGuru,
          '<form id="hn-tarif-form" class="flex flex-col gap-3">' +
            '<label class="text-xs font-semibold flex flex-col gap-1">Satuan per JP (Rp)<input name="SatuanPerJam" type="number" min="0" value="' + UI.esc(g.SatuanPerJam) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
            '<label class="text-xs font-semibold flex flex-col gap-1">Potongan tetap per bulan (Rp)<input name="PotonganTetap" type="number" min="0" value="' + UI.esc(g.PotonganTetap) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
            '<input name="Keterangan" placeholder="Keterangan (opsional)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
          '</form>');
        document.getElementById('hn-tarif-form').onsubmit = async function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var res = await API.call('honor.tarifSave', { GuruID: g.GuruID, SatuanPerJam: fd.get('SatuanPerJam'), PotonganTetap: fd.get('PotonganTetap'), Keterangan: fd.get('Keterangan') });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); renderHonor(body); }
        };
      };
    });

    if (d.bisaKelola) {
      document.getElementById('hn-setting').onsubmit = async function (e) {
        e.preventDefault();
        var fd = new FormData(e.target);
        var res = await API.call('honor.settingSave', { satuanDefault: fd.get('satuanDefault'), menitPerJP: fd.get('menitPerJP') });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) renderHonor(body);
      };
      document.getElementById('hn-pot').onsubmit = async function (e) {
        e.preventDefault();
        var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
        var res = await API.call('honor.potonganSave', row);
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) renderHonor(body);
      };
      API.swr('honor.potonganList', { tahun: d.tahun }, function (list) {
        var el = document.getElementById('hn-pot-list');
        if (!el) return;
        el.innerHTML = UI.responsiveTable(list || [], [
          { key: 'Periode', label: 'Periode', mono: true },
          { key: 'NamaGuru', label: 'Nama', bold: true },
          { key: 'Nominal', label: 'Nominal', mono: true, render: function (r) { return rp(r.Nominal); } },
          { key: 'Keterangan', label: 'Keterangan' },
          { key: '_h', label: '', render: function (r) { return '<button type="button" data-hn-pot-del="' + UI.esc(r.HonorPotonganID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button>'; } }
        ]);
        el.querySelectorAll('[data-hn-pot-del]').forEach(function (b) {
          b.onclick = async function () {
            if (!confirm('Hapus potongan ini?')) return;
            var res = await API.call('honor.potonganDelete', { HonorPotonganID: b.getAttribute('data-hn-pot-del') });
            UI.toast(res.message, res.success ? 'success' : 'error');
            if (res.success) renderHonor(body);
          };
        });
      });
    }
  }

  /** v1.8: grid isian Honor Jabatan, Honor Ekskul, Guru Piket per bulan */
  function muatHonorTambahan(body) {
    var inpBulan = document.getElementById('ht-bulan');
    var grid = document.getElementById('ht-grid');
    var data = null;
    var KUNCI = [['jabatan', 'Honor Jabatan'], ['ekskul', 'Honor Ekskul'], ['piket', 'Guru Piket']];
    function gambar() {
      grid.innerHTML = '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-[11px] text-slate-500 border-b border-slate-200 dark:border-white/10">' +
        '<th class="py-2 pr-2">Kode</th><th class="py-2 pr-2">Nama</th><th class="py-2 pr-2">Jabatan</th>' + KUNCI.map(function (k) { return '<th class="py-2 pr-2">' + k[1] + ' (Rp)</th>'; }).join('') + '<th class="py-2 text-right">Total</th></tr></thead><tbody>' +
        data.rows.map(function (r) {
          return '<tr class="border-b border-slate-100 dark:border-white/5" data-guru="' + UI.esc(r.GuruID) + '"><td class="py-1.5 pr-2 font-mono text-xs">' + UI.esc(r.GuruID) + '</td><td class="py-1.5 pr-2 font-semibold">' + UI.esc(r.NamaGuru) + '</td><td class="py-1.5 pr-2 text-xs">' + UI.esc(r.Jabatan) + '</td>' +
            KUNCI.map(function (k) { return '<td class="py-1.5 pr-2"><input type="number" min="0" step="1000" data-k="' + k[1] + '" value="' + (r[k[0]] || '') + '" placeholder="0" class="w-32 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs font-mono"></td>'; }).join('') +
            '<td class="py-1.5 text-right font-mono text-xs ht-total">' + rp(r.Total) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      grid.querySelectorAll('tr[data-guru]').forEach(function (tr) {
        tr.querySelectorAll('input').forEach(function (i) { i.oninput = function () { var t = 0; tr.querySelectorAll('input').forEach(function (x) { t += Number(x.value) || 0; }); tr.querySelector('.ht-total').textContent = rp(t); }; });
      });
    }
    function muat() {
      grid.innerHTML = 'Memuat...';
      API.call('honor.tambahanList', { periode: inpBulan.value }).then(function (res) {
        if (!res.success) { grid.innerHTML = '<p class="text-danger">' + UI.esc(res.message) + '</p>'; return; }
        data = res.data; gambar();
      });
    }
    inpBulan.onchange = muat;
    document.getElementById('ht-simpan').onclick = function () {
      if (!data) return;
      var items = [];
      grid.querySelectorAll('tr[data-guru]').forEach(function (tr) {
        tr.querySelectorAll('input[data-k]').forEach(function (i) { items.push({ GuruID: tr.getAttribute('data-guru'), Jenis: i.getAttribute('data-k'), Nominal: Number(i.value) || 0 }); });
      });
      var b = this;
      UI.withBusy(b, async function () {
        var res = await API.call('honor.tambahanSimpan', { periode: inpBulan.value, items: items });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { _bulan = inpBulan.value; _tahun = _bulan.slice(0, 4); renderHonor(body); }
      });
    };
    muat();
  }

  /* ==========================================================================
   * HONORARIUM KEGIATAN
   * ========================================================================== */
  function renderHonorKegiatan(body) {
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat honorarium kegiatan...</div>';
    API.swr('honor.kegiatanList', { tahun: _tahun }, function (d) {
      if (!d) return;
      var rows = d.rows || [];
      var total = rows.reduce(function (a, r) { return a + (Number(r.Total) || 0); }, 0);
      var guru = ((App.bootData && App.bootData.guru) || []).filter(function (g) { return g.Status !== 'Nonaktif'; });
      rows.forEach(function (r) { r.Rekening = teksRekening(r); r.StatusBayar = teksStatus(r.bayar); });
      var cols = [];
      if (d.bisaKelola) cols.push({ key: '_pilih', label: 'Pilih', labelHtml: '<input type="checkbox" data-hb-semua aria-label="Pilih semua">', render: function (r) { return '<input type="checkbox" data-hb-cek="' + UI.esc(r.HonorKegiatanID) + '" aria-label="Pilih">'; } });
      cols = cols.concat([
        { key: 'Tanggal', label: 'Tanggal', mono: true },
        { key: 'GuruID', label: 'Kode Pegawai', mono: true },
        { key: 'NamaGuru', label: 'Nama', bold: true },
        { key: 'Jabatan', label: 'Jabatan' },
        { key: 'NamaKegiatan', label: 'Nama Kegiatan', bold: true },
        { key: 'Satuan', label: 'Satuan', render: function (r) { return UI.esc(r.Satuan) + ' ' + UI.esc(r.NamaSatuan || ''); } },
        { key: 'Nominal', label: 'Nominal / Satuan', mono: true, render: function (r) { return rp(r.Nominal); } },
        { key: 'Total', label: 'Total Diterima', mono: true, bold: true, render: function (r) { return rp(r.Total); } },
        { key: 'Rekening', label: 'Bank / No. Rekening / Atas Nama', render: function (r) { return selRekening(r); } },
        { key: 'StatusBayar', label: 'Status Pembayaran', render: function (r) {
          return chipStatus(r.bayar) + (d.bisaKelola ? '<button type="button" data-hb-ubah="' + UI.esc(r.HonorKegiatanID) + '" class="block mt-1 text-[11px] font-semibold text-light-primary underline">Ubah status</button>' : '');
        } }
      ]);
      if (d.bisaKelola) cols.push({ key: '_h', label: 'Aksi', render: function (r) { return '<button type="button" data-hk-del="' + UI.esc(r.HonorKegiatanID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button>'; } });
      var sudah = rows.filter(function (r) { return r.bayar; }).length;

      body.innerHTML =
        '<div class="flex flex-col gap-5">' +
          '<div class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-3">' +
            '<div><h2 class="font-title font-bold text-lg">Honorarium Kegiatan</h2><p class="text-xs text-slate-500">' + (d.bisaKelola ? 'Catat honor panitia/kegiatan untuk guru & staf.' : 'Honor kegiatan yang Anda terima.') + '</p></div>' +
            '<div class="flex gap-2"><select id="hk-tahun" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs">' + opsiTahun() + '</select>' +
              '<button type="button" id="hk-xlsx" class="btn-pill btn-mint text-xs min-h-[38px] px-3">Excel</button><button type="button" id="hk-pdf" class="btn-pill btn-outline text-xs min-h-[38px] px-3">PDF</button></div>' +
          '</div>' +
          '<div class="grid grid-cols-2 lg:grid-cols-3 gap-3">' + kartuAngka('Jumlah kegiatan ' + _tahun, rows.length + ' kegiatan', 'event') + kartuAngka('Total diterima ' + _tahun, rp(total), 'payments') +
            kartuAngka('Sudah dibayar', sudah + '/' + rows.length + ' honor', 'task_alt') + '</div>' +
          '<div class="grid grid-cols-1 ' + (d.bisaKelola ? 'lg:grid-cols-12' : '') + ' gap-5">' +
            (d.bisaKelola ?
              '<div class="lg:col-span-4 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Tambah Honor Kegiatan</h3>' +
                '<form id="hk-form" class="flex flex-col gap-3">' +
                  '<select name="GuruID" required class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + guru.map(function (g) { return '<option value="' + UI.esc(g.GuruID) + '">' + UI.esc(g.NamaLengkap) + ' (' + UI.esc(g.GuruID) + ')</option>'; }).join('') + '</select>' +
                  '<input name="Tanggal" type="date" required value="' + new Date().toISOString().slice(0, 10) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                  '<input name="NamaKegiatan" required placeholder="Nama kegiatan (mis. Panitia PAS)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                  '<div class="grid grid-cols-2 gap-2"><input id="hk-satuan" name="Satuan" type="number" min="1" step="0.5" required value="1" placeholder="Jumlah satuan" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                  '<input name="NamaSatuan" value="Hari" placeholder="Nama satuan (Hari/OJ/Kegiatan)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></div>' +
                  '<input id="hk-nominal" name="Nominal" type="number" min="1" required placeholder="Nominal per satuan (Rp)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                  '<p class="text-sm">Total diterima: <b id="hk-total">Rp 0</b></p>' +
                  '<input name="Keterangan" placeholder="Keterangan (opsional)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                  '<button type="submit" class="btn-pill btn-primary text-xs">Simpan</button>' +
                '</form></div>' : '') +
            '<div class="' + (d.bisaKelola ? 'lg:col-span-8' : '') + ' sirfal-card p-5 min-w-0">' +
              (d.bisaKelola ? '<div class="flex justify-end mb-2"><button type="button" id="hb-massal-k" class="btn-pill btn-primary text-xs min-h-[34px] px-3" style="display:none"><span class="material-symbols-outlined text-base">task_alt</span>Ubah status terpilih (<span data-n>0</span>)</button></div>' : '') +
              '<div id="hk-tbl"></div></div>' +
          '</div>' +
        '</div>';

      document.getElementById('hk-tbl').innerHTML = UI.responsiveTable(rows, cols);
      document.getElementById('hk-tahun').onchange = function (e) { _tahun = e.target.value; renderHonorKegiatan(body); };
      if (d.bisaKelola) {
        var itemOf = function (id) { var r = rows.filter(function (x) { return x.HonorKegiatanID === id; })[0]; return r ? { jenis: 'KEGIATAN', refId: r.HonorKegiatanID, guruId: r.GuruID, nominal: r.Total, nama: r.NamaGuru + ' — ' + r.NamaKegiatan, rekening: r, bayar: r.bayar } : null; };
        var selesai = function () { renderHonorKegiatan(body); };
        var tm = document.getElementById('hb-massal-k'); tm._selesai = selesai;
        pasangPilihan(document.getElementById('hk-tbl'), tm, itemOf);
        body.querySelectorAll('[data-hb-ubah]').forEach(function (b) { b.onclick = function () { formStatusBayar([itemOf(b.getAttribute('data-hb-ubah'))], selesai); }; });
      }
      var colsExp = cols.filter(function (c) { return ['_h', '_pilih', 'Rekening'].indexOf(c.key) === -1; }).map(function (c) { return { key: c.key, label: c.label }; });
      colsExp.splice(colsExp.length - 1, 0, { key: 'Bank', label: 'Bank' }, { key: 'NoRekening', label: 'Nomor Rekening' }, { key: 'NamaRekening', label: 'Nama Pemilik Rekening' });
      document.getElementById('hk-xlsx').onclick = function () { Exporter.exportExcel('honor-kegiatan-' + _tahun, 'Honor Kegiatan', rows, colsExp); };
      // v1.13.3: PDF resmi — kop madrasah + TTD Kepala Madrasah & Bendahara, tempat = kecamatan + tanggal cetak
      document.getElementById('hk-pdf').onclick = function () {
        var b = this;
        var kolom = [{ key: 'No', label: 'No', align: 'center', w: 7 }, { key: 'Tanggal', label: 'Tanggal', w: 18 }, { key: 'NamaGuru', label: 'Nama', w: 34 }, { key: 'Jabatan', label: 'Jabatan', w: 22 },
          { key: 'NamaKegiatan', label: 'Nama Kegiatan', w: 40 }, { key: 'Sat', label: 'Satuan', align: 'center', w: 16 }, { key: 'Nominal', label: 'Nominal / Satuan', align: 'right' }, { key: 'Total', label: 'Total Diterima', align: 'right' },
          { key: 'Rek', label: 'Bank / No. Rekening / Atas Nama', w: 46 }, { key: 'St', label: 'Status', align: 'center', w: 26 }];
        var r2 = rows.map(function (r, i) { return { No: i + 1, Tanggal: Exporter.tglPanjangId ? Exporter.tglPanjangId(r.Tanggal) : r.Tanggal, NamaGuru: r.NamaGuru, Jabatan: r.Jabatan || '', NamaKegiatan: r.NamaKegiatan + (r.Keterangan ? '\n(' + r.Keterangan + ')' : ''),
          Sat: r.Satuan + ' ' + (r.NamaSatuan || ''), Nominal: rp(r.Nominal), Total: rp(r.Total), Rek: r.NoRekening ? (r.Bank || '-') + '\n' + r.NoRekening + '\na.n. ' + (r.NamaRekening || '-') : '-', St: r.StatusBayar }; });
        UI.withBusy(b, function () {
          return Exporter.pdfResmi({ judul: 'Daftar Penerimaan Honorarium Kegiatan', sub: 'Tahun ' + _tahun, landscape: true, kop: d.kop || null, kolom: kolom, rows: r2, tempatTtd: 'kecamatan',
            foot: { NamaKegiatan: 'JUMLAH (' + rows.length + ' honor)', Total: rp(total) },
            ringkasan: [['Total diterima', rp(total)], ['Sudah dibayar', sudah + ' dari ' + rows.length + ' honor']],
            tabel: { styles: { fontSize: 7.5, cellPadding: 1.4, overflow: 'linebreak', valign: 'middle' } },
            namaFile: 'Honorarium-Kegiatan-' + _tahun });
        });
      };

      var f = document.getElementById('hk-form');
      if (f) {
        var hitung = function () {
          var t = (Number(document.getElementById('hk-satuan').value) || 0) * (Number(document.getElementById('hk-nominal').value) || 0);
          document.getElementById('hk-total').textContent = rp(t);
        };
        document.getElementById('hk-satuan').oninput = hitung;
        document.getElementById('hk-nominal').oninput = hitung;
        f.onsubmit = async function (e) {
          e.preventDefault();
          var row = {}; new FormData(f).forEach(function (v, k) { row[k] = v; });
          await UI.withBusy(f.querySelector('button[type="submit"]'), async function () {
            var res = await API.call('honor.kegiatanSave', { row: row });
            UI.toast(res.message, res.success ? 'success' : 'error');
            if (res.success) renderHonorKegiatan(body);
          });
        };
      }
      body.querySelectorAll('[data-hk-del]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Hapus honor kegiatan ini?')) return;
          var res = await API.call('honor.kegiatanDelete', { HonorKegiatanID: b.getAttribute('data-hk-del') });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) renderHonorKegiatan(body);
        };
      });
    }, { onError: function (msg) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + UI.esc(msg) + '</div>'; } });
  }

  global.HonorView = { renderHonor: renderHonor, renderHonorKegiatan: renderHonorKegiatan };
})(window);
