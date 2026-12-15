/**
 * keuangan.js — Menu Keuangan (v1.5)
 *  - Pembayaran: Loket (cari siswa → centang SPP 12 bulan / LKS / Semester / Ujian → bayar),
 *    Filter Pencarian Pembayaran + Edit / Hapus, Daftar Tagihan, Antrean Verifikasi, Tabungan
 *  - Riwayat: transaksi pembayaran & transaksi kas
 *  - Kas: transaksi pengeluaran & penerimaan per sumber dana + rekap saldo
 *  - Settingan Keuangan: pos pembayaran (jenis, nominal, tingkat) + terbitkan tagihan,
 *    beasiswa/potongan, pengingat WA
 *  - Laporan & BOS: views/laporan.js • Honorarium: views/honor.js
 */
(function (global) {
  'use strict';

  var INPUT = 'rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm';
  var METODE = ['Tunai Loket', 'Transfer Bank', 'QRIS', 'Lainnya'];
  var WARNA_KAT = { 'SPP': '#14532D', 'LKS': '#7C3AED', 'Semester Ganjil': '#0E7490', 'Semester Genap': '#0369A1', 'Ujian Madrasah': '#B45309', 'Lain-lain': '#64748B' };
  var _search = '', _filterStatus = '';

  function rp(n) { return Exporter.formatRp(n); }
  function esc(x) { return UI.esc(x); }
  function hariIni() { var t = new Date(); return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function awalBulan() { return hariIni().slice(0, 8) + '01'; }
  function field(label, html, cls) { return '<label class="flex flex-col gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 ' + (cls || '') + '">' + label + html + '</label>'; }
  function opsi(list, pilih, kosong) { return (kosong !== undefined ? '<option value="">' + kosong + '</option>' : '') + list.map(function (x) { return '<option ' + (String(x) === String(pilih) ? 'selected' : '') + '>' + esc(x) + '</option>'; }).join(''); }
  function kartuAngka(label, nilai, warna, ikon) {
    return '<div class="sirfal-card p-4 flex items-center gap-3"><span class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style="background:' + warna + '1A;color:' + warna + '"><span class="material-symbols-outlined">' + ikon + '</span></span>' +
      '<div class="min-w-0"><p class="text-xs text-slate-500">' + label + '</p><p class="font-headline font-bold text-lg tabular-nums truncate">' + nilai + '</p></div></div>';
  }
  function tabGaris(id, list, aktif) {
    return '<div class="flex flex-wrap gap-5 border-b border-slate-200 dark:border-white/10" id="' + id + '">' + list.map(function (t) {
      return '<button type="button" data-tab="' + t[0] + '" class="-mb-px pb-2.5 border-b-2 text-sm font-semibold ' + (aktif === t[0] ? 'border-light-primary text-light-primary dark:text-dark-primary dark:border-dark-primary' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white') + '">' + t[1] + '</button>';
    }).join('') + '</div>';
  }
  async function cetakKwitansi(noKw, btn) {
    var go = async function () {
      var res = await API.call('billing.receipt', { noKwitansi: noKw });
      if (res.success) await Exporter.printKwitansiPdf(res.data); else UI.toast(res.message, 'error');
    };
    if (btn) await UI.withBusy(btn, go); else await go();
  }

  function render(container, subTab) {
    var u = API.getStoredUser() || {};
    var isOrtuSiswa = u.role === 'SISWA' || u.role === 'ORTU';
    var canManage = Auth.hasRole(['SUPERADMIN', 'BENDAHARA']);
    var tabs = Auth.subTabs('keuangan');
    if (!tabs.length) { container.innerHTML = '<p class="text-sm text-slate-500">Menu tidak tersedia untuk peran ini.</p>'; return; }
    var active = tabs.some(function (t) { return t.id === subTab; }) ? subTab : tabs[0].id;
    container.innerHTML = '<div class="flex flex-col gap-5 view-enter"><div id="keuangan-body"></div></div>';
    var body = document.getElementById('keuangan-body');
    if (active === 'pembayaran') { if (isOrtuSiswa) renderTagihanOrtu(body); else renderPembayaranAdmin(body, canManage); }
    else if (active === 'riwayat') renderRiwayat(body);
    else if (active === 'kas') renderKas(body);
    else if (active === 'setting') renderSettingKeuangan(body, canManage);
    else if (active === 'honor') HonorView.renderHonor(body);
    else if (active === 'honor_kegiatan') HonorView.renderHonorKegiatan(body);
    else if (active === 'bos') LaporanView.renderBos(body);
    else LaporanView.renderLaporan(body);
  }

  /* ==========================================================================
   * PEMBAYARAN (ADMIN / BENDAHARA)
   * ========================================================================== */
  function renderPembayaranAdmin(body, canManage) {
    var siswaBoot = ((App.bootData && App.bootData.siswa) || []).filter(function (s) { return s.Status !== 'Nonaktif'; });
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        (canManage ?
        '<section class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-title font-bold text-lg">Loket Pembayaran</h2>' +
            '<p class="text-xs text-slate-500">Cari siswa, centang tagihan (SPP 12 bulan, LKS, Semester Ganjil/Genap, Ujian Madrasah, dll.), lalu proses. Kwitansi & buku kas otomatis.</p></div>' +
            '<a href="#app/keuangan/setting" class="text-xs font-semibold text-light-primary dark:text-dark-primary underline">Atur pos & terbitkan tagihan di Settingan Keuangan</a></div>' +
          '<div class="flex flex-wrap gap-2"><input id="lk-cari" list="lk-siswa" autocomplete="off" placeholder="Ketik nama siswa atau NIS..." class="' + INPUT + ' flex-1 min-w-[240px] max-w-md">' +
            '<datalist id="lk-siswa">' + siswaBoot.map(function (s) { return '<option value="' + esc(s.NIS + ' — ' + s.NamaLengkap + ' (' + (s.NamaKelas || '-') + ')') + '">'; }).join('') + '</datalist>' +
            '<button type="button" id="lk-buka" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">search</span>Tampilkan Tagihan</button></div>' +
          '<div id="lk-isi"></div>' +
        '</section>' : '') +
        '<section class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-title font-bold text-lg">Filter Pencarian Pembayaran</h2><span id="fp-ringkas" class="text-xs font-semibold text-slate-500"></span></div>' +
          '<div class="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2">' +
            '<input id="fp-q" type="search" placeholder="Nama / NIS / No. kwitansi..." class="' + INPUT + ' col-span-2">' +
            '<input id="fp-dari" type="date" value="' + awalBulan() + '" title="Dari tanggal" class="' + INPUT + '">' +
            '<input id="fp-sampai" type="date" value="' + hariIni() + '" title="Sampai tanggal" class="' + INPUT + '">' +
            '<select id="fp-kat" class="' + INPUT + '">' + opsi(Object.keys(WARNA_KAT), '', 'Semua jenis') + '</select>' +
            '<select id="fp-kelas" class="' + INPUT + '"><option value="">Semua kelas</option>' + ((App.bootData && App.bootData.kelas) || []).map(function (k) { return '<option value="' + esc(k.KelasID) + '">' + esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' +
            '<select id="fp-metode" class="' + INPUT + '">' + opsi(METODE, '', 'Semua metode') + '</select>' +
            '<select id="fp-status" class="' + INPUT + '">' + opsi(['Terverifikasi', 'Menunggu', 'Dibatalkan', 'Ditolak'], 'Terverifikasi', 'Semua status') + '</select>' +
          '</div>' +
          '<div class="flex flex-wrap justify-end gap-2"><button type="button" id="fp-xlsx" class="btn-pill btn-mint text-xs min-h-[36px] px-3">Excel</button><button type="button" id="fp-pdf" class="btn-pill btn-outline text-xs min-h-[36px] px-3">PDF</button></div>' +
          '<div id="fp-tabel" class="text-sm text-slate-500">Memuat...</div>' +
        '</section>' +
        '<section class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-3"><h2 class="font-title font-bold text-lg">Daftar Tagihan</h2>' +
            '<div class="flex flex-wrap gap-2"><input id="tg-search" value="' + esc(_search) + '" type="search" placeholder="Cari siswa / tagihan..." class="' + INPUT + ' min-w-[180px]">' +
            '<select id="tg-kat" class="' + INPUT + '">' + opsi(Object.keys(WARNA_KAT), '', 'Semua jenis') + '</select>' +
            '<select id="tg-status-filter" class="' + INPUT + '">' + opsi(['Belum Bayar', 'Terlambat', 'Menunggu Verifikasi', 'Lunas', 'Gratis'], _filterStatus, 'Semua status') + '</select>' +
            '<button type="button" id="tg-exp-xlsx" class="btn-pill btn-mint text-xs min-h-[36px] px-3">Excel</button><button type="button" id="tg-exp-pdf" class="btn-pill btn-outline text-xs min-h-[36px] px-3">PDF</button></div></div>' +
          '<div id="tg-admin-tbl" class="text-sm text-slate-500">Memuat tagihan...</div>' +
        '</section>' +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          '<div class="lg:col-span-7 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Antrean Verifikasi Bukti Transfer</h3><div id="verify-queue-list">Memuat...</div></div>' +
          '<div class="lg:col-span-5 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Tabungan Siswa</h3>' +
            (canManage ? '<form id="form-tab-save" class="grid grid-cols-2 gap-2 mb-3">' +
              '<select name="SiswaID" class="col-span-2 ' + INPUT + '">' + siswaBoot.map(function (s) { return '<option value="' + s.SiswaID + '">' + esc(s.NamaLengkap) + '</option>'; }).join('') + '</select>' +
              '<select name="Jenis" class="' + INPUT + '"><option>Setor</option><option>Tarik</option></select>' +
              '<input required type="number" name="Nominal" placeholder="Nominal Rp" class="' + INPUT + '">' +
              '<button type="submit" class="col-span-2 btn-pill btn-mint text-xs min-h-[38px]">Simpan Tabungan</button></form>' : '') +
            '<div id="tab-tbl">Memuat...</div></div>' +
        '</div>' +
      '</div>';

    /* ---------- Loket ---------- */
    var lkData = null;
    function cariSiswaId(teks) {
      teks = String(teks || '').trim().toLowerCase();
      if (!teks) return null;
      var nis = teks.split(' — ')[0];
      var hit = siswaBoot.filter(function (s) { return String(s.NIS).toLowerCase() === nis; })[0];
      if (hit) return hit.SiswaID;
      var cocok = siswaBoot.filter(function (s) { return (s.NIS + ' ' + s.NamaLengkap).toLowerCase().indexOf(teks) > -1; });
      return cocok.length === 1 ? cocok[0].SiswaID : null;
    }
    async function bukaLoket(siswaId) {
      var el = document.getElementById('lk-isi');
      el.innerHTML = '<p class="text-sm text-slate-500 py-4">Memuat tagihan siswa...</p>';
      var res = await API.call('loket.siswa', { SiswaID: siswaId });
      if (!res.success) { el.innerHTML = '<p class="text-sm text-danger">' + esc(res.message) + '</p>'; return; }
      lkData = res.data;
      gambarLoket();
    }
    function gambarLoket(hasil) {
      var el = document.getElementById('lk-isi');
      if (!el || !lkData) return;
      var d = lkData, s = d.siswa;
      var dapatDibayar = function (t) { return t.Status === 'Belum Bayar' || t.Status === 'Terlambat'; };
      var spp = {}; d.tagihan.filter(function (t) { return t.Kategori === 'SPP'; }).forEach(function (t) { spp[t.Periode] = t; });
      var bulanNama = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      var kotakSpp = d.periode.map(function (per) {
        var t = spp[per];
        var label = bulanNama[Number(per.slice(5, 7)) - 1] + ' ' + per.slice(2, 4);
        if (!t) return '<div class="p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-white/15 text-center"><p class="text-xs font-bold text-slate-400">' + label + '</p><p class="text-[10px] text-slate-400">Belum terbit</p></div>';
        var lunas = t.Status === 'Lunas' || t.Status === 'Gratis';
        var tunggu = t.Status === 'Menunggu Verifikasi';
        var warna = lunas ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-700' : tunggu ? 'bg-amber-50 border-amber-300 dark:bg-amber-950/30' : t.Status === 'Terlambat' ? 'bg-red-50 border-red-300 dark:bg-red-950/30 dark:border-red-800' : 'bg-white border-slate-200 dark:bg-dark-surface-2 dark:border-white/10';
        return '<label class="p-2.5 rounded-xl border-2 ' + warna + ' text-center ' + (dapatDibayar(t) ? 'cursor-pointer' : '') + ' flex flex-col items-center gap-0.5">' +
          '<span class="text-xs font-bold">' + label + '</span>' +
          (dapatDibayar(t) ? '<input type="checkbox" class="lk-cek rounded text-light-primary" data-id="' + esc(t.TagihanID) + '" data-nom="' + Number(t.Jumlah) + '">' : '<span class="material-symbols-outlined text-base ' + (lunas ? 'text-emerald-600' : 'text-amber-600') + '">' + (lunas ? 'check_circle' : 'hourglass_top') + '</span>') +
          '<span class="text-[10px] font-mono">' + (lunas ? 'Lunas' : tunggu ? 'Verifikasi' : rp(t.Jumlah).replace('Rp', '').trim()) + '</span></label>';
      }).join('');
      var lain = d.tagihan.filter(function (t) { return t.Kategori !== 'SPP' || !t.Periode || d.periode.indexOf(t.Periode) < 0; });
      var perKat = {};
      lain.forEach(function (t) { (perKat[t.Kategori] = perKat[t.Kategori] || []).push(t); });
      el.innerHTML =
        '<div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2">' +
          '<div><p class="font-bold">' + esc(s.NamaLengkap) + '</p><p class="text-xs text-slate-500 font-mono">NIS ' + esc(s.NIS) + ' • NISN ' + esc(s.NISN) + ' • Kelas ' + esc(s.NamaKelas || '-') + '</p></div>' +
          '<div class="text-right"><p class="text-xs text-slate-500">Total tunggakan</p><p class="font-headline font-bold text-lg text-danger tabular-nums">' + rp(d.totalTunggakan) + '</p></div>' +
        '</div>' +
        (hasil ? '<div class="p-3 rounded-2xl bg-mint-surface text-on-mint-surface text-sm flex flex-wrap items-center justify-between gap-2"><span>✓ Pembayaran tercatat. Kwitansi <b class="font-mono">' + esc(hasil) + '</b></span><button type="button" id="lk-cetak" class="btn-pill btn-primary text-xs">Cetak Kwitansi PDF</button></div>' : '') +
        '<div><div class="flex items-center justify-between mb-2"><p class="text-sm font-bold">SPP Tahun Ajaran ' + esc(d.tahunAjaran) + ' (12 bulan)</p><button type="button" id="lk-semua-spp" class="text-xs font-semibold text-light-primary dark:text-dark-primary underline">Centang semua yang belum dibayar</button></div>' +
          '<div class="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2">' + kotakSpp + '</div></div>' +
        (Object.keys(perKat).length ? '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + Object.keys(perKat).map(function (k) {
          return '<div class="p-3 rounded-2xl border border-slate-200 dark:border-white/10"><p class="text-xs font-bold uppercase tracking-wide mb-2" style="color:' + (WARNA_KAT[k] || '#64748B') + '">' + esc(k) + '</p>' +
            perKat[k].map(function (t) {
              var bisa = dapatDibayar(t);
              return '<label class="flex items-center justify-between gap-2 py-1.5 text-sm ' + (bisa ? 'cursor-pointer' : '') + '"><span class="flex items-center gap-2">' +
                (bisa ? '<input type="checkbox" class="lk-cek rounded text-light-primary" data-id="' + esc(t.TagihanID) + '" data-nom="' + Number(t.Jumlah) + '">' : '<span class="material-symbols-outlined text-base text-emerald-600">check_circle</span>') +
                esc(t.NamaTagihan) + '</span><span class="flex items-center gap-2"><span class="font-mono text-xs">' + rp(t.Jumlah) + '</span>' + UI.statusBadge(t.Status) + '</span></label>';
            }).join('') + '</div>';
        }).join('') + '</div>' : '') +
        '<form id="lk-form" class="grid grid-cols-2 md:grid-cols-5 gap-2 items-end p-3 rounded-2xl border-2 border-light-primary/30">' +
          '<div class="col-span-2 md:col-span-1"><p class="text-xs text-slate-500">Dipilih</p><p id="lk-total" class="font-headline font-bold text-xl tabular-nums">Rp 0</p><p id="lk-n" class="text-[11px] text-slate-500">0 tagihan</p></div>' +
          field('Tanggal bayar', '<input name="tanggalBayar" type="date" max="' + hariIni() + '" value="' + hariIni() + '" class="' + INPUT + '">') +
          field('Metode', '<select name="metode" class="' + INPUT + '">' + opsi(METODE, 'Tunai Loket') + '</select>') +
          field('Catatan / No. ref', '<input name="catatan" placeholder="opsional" class="' + INPUT + '">') +
          '<button type="submit" id="lk-proses" disabled class="btn-pill btn-primary text-xs min-h-[42px]">Proses Pembayaran</button>' +
        '</form>';
      var hitung = function () {
        var cek = el.querySelectorAll('.lk-cek:checked'), tot = 0;
        cek.forEach(function (c) { tot += Number(c.getAttribute('data-nom')); });
        document.getElementById('lk-total').textContent = rp(tot);
        document.getElementById('lk-n').textContent = cek.length + ' tagihan';
        document.getElementById('lk-proses').disabled = !cek.length;
      };
      el.querySelectorAll('.lk-cek').forEach(function (c) { c.onchange = hitung; });
      document.getElementById('lk-semua-spp').onclick = function () {
        el.querySelectorAll('.grid .lk-cek').forEach(function (c) { if (spp[Object.keys(spp).filter(function (p) { return spp[p].TagihanID === c.getAttribute('data-id'); })[0]]) c.checked = true; });
        hitung();
      };
      var bc = document.getElementById('lk-cetak');
      if (bc) bc.onclick = function () { cetakKwitansi(hasil, bc); };
      document.getElementById('lk-form').onsubmit = function (e) {
        e.preventDefault();
        var ids = Array.prototype.map.call(el.querySelectorAll('.lk-cek:checked'), function (c) { return c.getAttribute('data-id'); });
        if (!ids.length) return;
        var f = e.target;
        if (!confirm('Proses pembayaran ' + ids.length + ' tagihan sebesar ' + document.getElementById('lk-total').textContent + ' untuk ' + s.NamaLengkap + '?')) return;
        UI.withBusy(document.getElementById('lk-proses'), async function () {
          var res = await API.call('billing.submitProof', { tagihanIds: ids, metode: f.metode.value, catatan: f.catatan.value, langsungLunas: true, tanggalBayar: f.tanggalBayar.value });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (!res.success) return;
          var r2 = await API.call('loket.siswa', { SiswaID: s.SiswaID });
          if (r2.success) lkData = r2.data;
          gambarLoket(res.data.noKwitansi);
          muatPembayaran(); muatTagihan();
        });
      };
    }
    var btnBuka = document.getElementById('lk-buka');
    if (btnBuka) {
      var bukaDariInput = function () {
        var id = cariSiswaId(document.getElementById('lk-cari').value);
        if (!id) { UI.toast('Pilih siswa dari daftar (ketik nama atau NIS).', 'warning'); return; }
        bukaLoket(id);
      };
      btnBuka.onclick = bukaDariInput;
      document.getElementById('lk-cari').onchange = function () { if (cariSiswaId(this.value)) bukaDariInput(); };
      document.getElementById('lk-cari').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); bukaDariInput(); } };
    }

    /* ---------- Filter pencarian pembayaran ---------- */
    var bayar = [];
    var colsBayar = [
      { key: 'TanggalBayar', label: 'Tanggal', mono: true, render: function (r) { return esc(String(r.TanggalBayar).slice(0, 10)); } },
      { key: 'NoKwitansi', label: 'No. Kwitansi', mono: true },
      { key: 'NIS', label: 'NIS', mono: true },
      { key: 'NamaSiswa', label: 'Siswa', bold: true },
      { key: 'NamaKelas', label: 'Kelas' },
      { key: 'NamaTagihan', label: 'Tagihan' },
      { key: 'Kategori', label: 'Jenis' },
      { key: 'Jumlah', label: 'Jumlah', mono: true, render: function (r) { return rp(r.Jumlah); } },
      { key: 'Metode', label: 'Metode' },
      { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status === 'Terverifikasi' ? 'Lunas' : r.Status) + (r.AlasanUbah ? ' <span title="' + esc(r.AlasanUbah) + '" class="text-[10px] text-slate-400">(diubah)</span>' : ''); } }
    ];
    var colsAksi = colsBayar.concat([{ key: '_a', label: 'Aksi', render: function (r) {
      var b = '<span class="inline-flex flex-wrap gap-1">';
      if (r.NoKwitansi && r.Status === 'Terverifikasi') b += '<button type="button" data-kw="' + esc(r.NoKwitansi) + '" class="px-2 py-1 rounded-full bg-info-bg text-info text-[11px] font-semibold">Kwitansi</button>';
      if (canManage && (r.Status === 'Terverifikasi' || r.Status === 'Menunggu')) {
        b += '<button type="button" data-ubah="' + esc(r.PembayaranID) + '" class="px-2 py-1 rounded-full bg-warning-bg text-amber-900 text-[11px] font-semibold">Edit</button>' +
          '<button type="button" data-hapus="' + esc(r.PembayaranID) + '" class="px-2 py-1 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">Hapus</button>';
      }
      return b + '</span>';
    } }]);
    function tersaring() {
      var q = document.getElementById('fp-q').value.trim().toLowerCase();
      var kat = document.getElementById('fp-kat').value, kls = document.getElementById('fp-kelas').value;
      var met = document.getElementById('fp-metode').value, st = document.getElementById('fp-status').value;
      return bayar.filter(function (r) {
        if (kat && r.Kategori !== kat) return false;
        if (kls && r.KelasID !== kls) return false;
        if (met && r.Metode !== met) return false;
        if (st && r.Status !== st) return false;
        return !q || (r.NamaSiswa + ' ' + r.NIS + ' ' + r.NoKwitansi + ' ' + r.NamaTagihan).toLowerCase().indexOf(q) > -1;
      });
    }
    function gambarBayar() {
      var el = document.getElementById('fp-tabel');
      if (!el) return;
      var rows = tersaring();
      var tot = rows.reduce(function (a, r) { return a + (r.Status === 'Terverifikasi' ? Number(r.Jumlah) : 0); }, 0);
      document.getElementById('fp-ringkas').textContent = rows.length + ' transaksi • total diterima ' + rp(tot);
      el.innerHTML = UI.responsiveTable(rows, colsAksi, { limit: 300 });
      el.querySelectorAll('[data-kw]').forEach(function (b) { b.onclick = function () { cetakKwitansi(b.getAttribute('data-kw'), b); }; });
      el.querySelectorAll('[data-ubah]').forEach(function (b) { b.onclick = function () { formEditBayar(bayar.filter(function (x) { return x.PembayaranID === b.getAttribute('data-ubah'); })[0]); }; });
      el.querySelectorAll('[data-hapus]').forEach(function (b) {
        b.onclick = function () {
          var r = bayar.filter(function (x) { return x.PembayaranID === b.getAttribute('data-hapus'); })[0];
          var alasan = prompt('Hapus (batalkan) pembayaran ' + r.NamaTagihan + ' — ' + r.NamaSiswa + ' sebesar ' + rp(r.Jumlah) + '?\nTagihan kembali "Belum Bayar" dan buku kas disesuaikan.\n\nAlasan pembatalan:');
          if (alasan === null) return;
          if (!alasan.trim()) { UI.toast('Alasan wajib diisi.', 'warning'); return; }
          UI.withBusy(b, async function () {
            var res = await API.call('bayar.hapus', { PembayaranID: r.PembayaranID, alasan: alasan });
            UI.toast(res.message, res.success ? 'success' : 'error');
            if (res.success) { muatPembayaran(); muatTagihan(); if (lkData && lkData.siswa.SiswaID === r.SubjekID) bukaLoket(r.SubjekID); }
          });
        };
      });
    }
    function formEditBayar(r) {
      UI.openModal('Edit Pembayaran',
        '<form id="f-edit-bayar" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<p class="sm:col-span-2 text-sm"><b>' + esc(r.NamaSiswa) + '</b> • ' + esc(r.NamaTagihan) + (r.NoKwitansi ? ' • <span class="font-mono">' + esc(r.NoKwitansi) + '</span>' : '') + '</p>' +
          field('Tanggal bayar', '<input name="TanggalBayar" type="date" max="' + hariIni() + '" value="' + esc(String(r.TanggalBayar).slice(0, 10)) + '" class="' + INPUT + '">') +
          field('Jumlah (Rp)', '<input name="Jumlah" type="number" min="1" value="' + esc(r.Jumlah) + '" class="' + INPUT + '">') +
          field('Metode', '<select name="Metode" class="' + INPUT + '">' + opsi(METODE.indexOf(r.Metode) > -1 ? METODE : METODE.concat([r.Metode]), r.Metode) + '</select>') +
          field('No. referensi', '<input name="NoReferensi" value="' + esc(r.NoReferensi || '') + '" class="' + INPUT + '">') +
          field('Catatan', '<input name="Catatan" value="' + esc(r.Catatan || '') + '" class="' + INPUT + '">', 'sm:col-span-2') +
          field('Alasan perbaikan *', '<input name="alasan" required placeholder="mis. salah input tanggal" class="' + INPUT + '">', 'sm:col-span-2') +
          '<p class="sm:col-span-2 text-[11px] text-slate-500">Kwitansi & buku kas ikut disesuaikan. Perubahan tercatat di log audit.</p>' +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Perbaikan</button></div>' +
        '</form>');
      var f = document.getElementById('f-edit-bayar');
      f.onsubmit = function (e) {
        e.preventDefault();
        var data = { PembayaranID: r.PembayaranID };
        new FormData(f).forEach(function (v, k) { data[k] = v; });
        UI.withBusy(f.querySelector('[type=submit]'), async function () {
          var res = await API.call('bayar.edit', data);
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); muatPembayaran(); }
        });
      };
    }
    function muatPembayaran() {
      API.call('bayar.list', { dari: document.getElementById('fp-dari').value, sampai: document.getElementById('fp-sampai').value }).then(function (res) {
        if (res.success) { bayar = res.data; gambarBayar(); }
        else document.getElementById('fp-tabel').innerHTML = '<p class="text-danger">' + esc(res.message) + '</p>';
      });
    }
    ['fp-q', 'fp-kat', 'fp-kelas', 'fp-metode', 'fp-status'].forEach(function (id) { var x = document.getElementById(id); x.oninput = gambarBayar; x.onchange = gambarBayar; });
    document.getElementById('fp-dari').onchange = muatPembayaran;
    document.getElementById('fp-sampai').onchange = muatPembayaran;
    var subFp = function () { return 'Periode ' + document.getElementById('fp-dari').value + ' s.d. ' + document.getElementById('fp-sampai').value; };
    document.getElementById('fp-xlsx').onclick = function () { Exporter.exportExcel('pembayaran-siswa', 'Pembayaran', tersaring(), colsBayar); };
    document.getElementById('fp-pdf').onclick = function () { Exporter.exportTablePdf('pembayaran-siswa', 'Daftar Pembayaran Siswa', subFp(), tersaring().map(function (r) { return Object.assign({}, r, { Jumlah: rp(r.Jumlah), TanggalBayar: String(r.TanggalBayar).slice(0, 10) }); }), colsBayar); };
    muatPembayaran();

    /* ---------- Daftar tagihan ---------- */
    var tagihan = [];
    var colsTg = [
      { key: 'NIS', label: 'NIS', mono: true },
      { key: 'NamaSiswa', label: 'Peserta Didik', bold: true },
      { key: 'NamaKelas', label: 'Kelas' },
      { key: 'NamaTagihan', label: 'Tagihan' },
      { key: 'Kategori', label: 'Jenis' },
      { key: 'JatuhTempo', label: 'Jatuh Tempo', mono: true },
      { key: 'Jumlah', label: 'Nominal', mono: true, render: function (r) { return rp(r.Jumlah); } },
      { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
    ];
    if (canManage) colsTg.push({ key: '_act', label: 'Aksi', render: function (r) {
      if (r.Status === 'Lunas' || r.Status === 'Menunggu Verifikasi' || r.Status === 'Gratis') return '<span class="text-xs text-slate-400">—</span>';
      return '<button type="button" data-batal-tg="' + r.TagihanID + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Batalkan Tagihan</button>';
    } });
    function gambarTagihan() {
      var kat = document.getElementById('tg-kat').value;
      var rows = tagihan.filter(function (r) {
        if (_filterStatus && r.Status !== _filterStatus) return false;
        if (kat && r.Kategori !== kat) return false;
        return !_search || (r.NamaSiswa + ' ' + r.NIS + ' ' + r.NamaTagihan).toLowerCase().indexOf(_search.toLowerCase()) > -1;
      });
      var el = document.getElementById('tg-admin-tbl');
      if (!el) return;
      el.innerHTML = UI.responsiveTable(rows, colsTg);
      el.querySelectorAll('[data-batal-tg]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Batalkan (hapus) tagihan ini?')) return;
          var res = await API.call('billing.cancel', { TagihanID: b.getAttribute('data-batal-tg') });
          UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) muatTagihan();
        };
      });
      document.getElementById('tg-exp-xlsx').onclick = function () { Exporter.exportExcel('rekap-tagihan', 'Tagihan', rows, colsTg.slice(0, 8)); };
      document.getElementById('tg-exp-pdf').onclick = function () { Exporter.exportTablePdf('rekap-tagihan', 'Rekap Tagihan Siswa', 'Filter: ' + (_filterStatus || 'Semua status') + ' • ' + (kat || 'Semua jenis'), rows.map(function (r) { return Object.assign({}, r, { Jumlah: rp(r.Jumlah) }); }), colsTg.slice(0, 8)); };
    }
    function muatTagihan() { API.call('billing.list', {}).then(function (res) { if (res.success) { tagihan = res.data || []; gambarTagihan(); } }); }
    document.getElementById('tg-search').oninput = function (e) { _search = e.target.value; gambarTagihan(); };
    document.getElementById('tg-status-filter').onchange = function (e) { _filterStatus = e.target.value; gambarTagihan(); };
    document.getElementById('tg-kat').onchange = gambarTagihan;
    API.swr('billing.list', {}, function (rows) { tagihan = rows || []; gambarTagihan(); });

    /* ---------- Antrean verifikasi & tabungan ---------- */
    API.swr('billing.pending', {}, function (groups) {
      var el = document.getElementById('verify-queue-list');
      if (!el) return;
      if (!groups || !groups.length) { el.innerHTML = '<p class="text-sm text-slate-500">Tidak ada antrean bukti.</p>'; return; }
      el.innerHTML = groups.map(function (g) {
        return '<div class="p-3.5 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 mb-2 flex flex-wrap items-center justify-between gap-2">' +
          '<div><p class="font-bold text-sm">' + esc(g.NamaSiswa) + ' (' + esc(g.NamaKelas) + ')</p><p class="text-xs text-slate-500">' + rp(g.TotalJumlah) + ' • ' + g.Items.length + ' tagihan</p></div>' +
          '<div class="flex gap-1.5">' + (g.BuktiID ? '<button type="button" data-lihat-bukti="' + g.BuktiID + '" class="px-3 py-1 rounded-full bg-white dark:bg-dark-surface text-xs font-semibold">Bukti</button>' : '') +
          (canManage ? '<button type="button" data-acc="' + g.GrupBayar + '" class="px-3 py-1 rounded-full bg-emerald-accent text-white text-xs font-semibold">Verifikasi</button><button type="button" data-rej="' + g.GrupBayar + '" class="px-3 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Tolak</button>' : '') + '</div></div>';
      }).join('');
      el.querySelectorAll('[data-lihat-bukti]').forEach(function (b) { b.onclick = function () { UI.lihatBerkas(b.getAttribute('data-lihat-bukti'), 'Pratinjau Bukti Transfer'); }; });
      el.querySelectorAll('[data-acc]').forEach(function (b) {
        b.onclick = function () { UI.withBusy(b, async function () { var res = await API.call('billing.verifyPayment', { grupBayar: b.getAttribute('data-acc'), keputusan: 'Terima' }); UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) { b.closest('div.p-3\\.5').remove(); muatPembayaran(); muatTagihan(); } }); };
      });
      el.querySelectorAll('[data-rej]').forEach(function (b) {
        b.onclick = async function () {
          var alasan = prompt('Alasan penolakan (dikirim ke wali):', 'Bukti tidak jelas / nominal tidak sesuai');
          if (alasan === null) return;
          var res = await API.call('billing.verifyPayment', { grupBayar: b.getAttribute('data-rej'), keputusan: 'Tolak', catatan: alasan });
          UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) { b.closest('div.p-3\\.5').remove(); muatTagihan(); }
        };
      });
    });
    function muatTabungan() {
      API.swr('finance.tabunganList', {}, function (rows) {
        var el = document.getElementById('tab-tbl');
        if (el) el.innerHTML = UI.responsiveTable((rows || []).slice(0, 8), [
          { key: 'NamaSiswa', label: 'Siswa', bold: true }, { key: 'Jenis', label: 'Jenis' },
          { key: 'SaldoSetelah', label: 'Saldo', mono: true, render: function (r) { return rp(r.SaldoSetelah); } }
        ]);
      });
    }
    muatTabungan();
    var fTab = document.getElementById('form-tab-save');
    if (fTab) fTab.onsubmit = function (e) {
      e.preventDefault();
      var row = {}; new FormData(fTab).forEach(function (v, k) { row[k] = v; });
      UI.withBusy(fTab.querySelector('[type=submit]'), async function () {
        var res = await API.call('finance.tabunganSave', row);
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { fTab.reset(); muatTabungan(); }
      });
    };
  }

  /* ==========================================================================
   * RIWAYAT (TRANSAKSI PEMBAYARAN & KAS)
   * ========================================================================== */
  var _riwTab = 'pembayaran';
  function renderRiwayat(body) {
    body.innerHTML =
      '<section class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-end justify-between gap-3"><div><h2 class="font-title font-bold text-lg">Riwayat Transaksi</h2><p class="text-xs text-slate-500">Semua transaksi pembayaran siswa dan transaksi kas (penerimaan & pengeluaran).</p></div>' +
          '<div class="flex flex-wrap items-end gap-2">' + field('Dari', '<input id="rw-dari" type="date" value="' + awalBulan() + '" class="' + INPUT + '">') + field('Sampai', '<input id="rw-sampai" type="date" value="' + hariIni() + '" class="' + INPUT + '">') +
          '<input id="rw-q" type="search" placeholder="Cari..." class="' + INPUT + '"><button type="button" id="rw-xlsx" class="btn-pill btn-mint text-xs min-h-[38px] px-3">Excel</button><button type="button" id="rw-pdf" class="btn-pill btn-outline text-xs min-h-[38px] px-3">PDF</button></div></div>' +
        '<div id="rw-tabs"></div><div id="rw-ringkas" class="grid grid-cols-1 sm:grid-cols-3 gap-3"></div><div id="rw-tabel" class="text-sm text-slate-500">Memuat...</div>' +
      '</section>';
    var data = { pembayaran: [], kas: [] };
    var colsP = [
      { key: 'TanggalBayar', label: 'Tanggal', mono: true, render: function (r) { return esc(String(r.TanggalBayar).slice(0, 10)); } },
      { key: 'NoKwitansi', label: 'No. Kwitansi', mono: true }, { key: 'NamaSiswa', label: 'Siswa', bold: true }, { key: 'NamaKelas', label: 'Kelas' },
      { key: 'NamaTagihan', label: 'Tagihan' }, { key: 'Kategori', label: 'Jenis' }, { key: 'Metode', label: 'Metode' },
      { key: 'Jumlah', label: 'Jumlah', mono: true, render: function (r) { return rp(r.Jumlah); } },
      { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status === 'Terverifikasi' ? 'Lunas' : r.Status); } }
    ];
    var colsK = [
      { key: 'Tanggal', label: 'Tanggal', mono: true }, { key: 'NoBukti', label: 'No. Bukti', mono: true, render: function (r) { return esc(r.NoBukti || r.ReferensiID || '-'); } },
      { key: 'Jenis', label: 'Arus', render: function (r) { return r.Jenis === 'Masuk' ? '<span class="text-emerald-700 dark:text-emerald-400 font-semibold text-xs">Penerimaan</span>' : '<span class="text-danger font-semibold text-xs">Pengeluaran</span>'; } },
      { key: 'Kategori', label: 'Kategori' }, { key: 'Sumber', label: 'Sumber Dana' }, { key: 'Uraian', label: 'Uraian', bold: true },
      { key: 'Nominal', label: 'Nominal', mono: true, render: function (r) { return rp(r.Nominal); } }
    ];
    function saring() {
      var q = document.getElementById('rw-q').value.trim().toLowerCase();
      var rows = _riwTab === 'pembayaran' ? data.pembayaran : data.kas;
      return rows.filter(function (r) { return !q || JSON.stringify(r).toLowerCase().indexOf(q) > -1; });
    }
    function gambar() {
      document.getElementById('rw-tabs').innerHTML = tabGaris('rw-t', [['pembayaran', 'Transaksi Pembayaran (' + data.pembayaran.length + ')'], ['kas', 'Transaksi Kas (' + data.kas.length + ')']], _riwTab);
      document.querySelectorAll('#rw-t [data-tab]').forEach(function (b) { b.onclick = function () { _riwTab = b.getAttribute('data-tab'); gambar(); }; });
      var rows = saring();
      var ring = document.getElementById('rw-ringkas');
      if (_riwTab === 'pembayaran') {
        var sah = rows.filter(function (r) { return r.Status === 'Terverifikasi'; });
        ring.innerHTML = kartuAngka('Transaksi', rows.length, '#0E7490', 'receipt_long') + kartuAngka('Diterima (terverifikasi)', rp(sah.reduce(function (a, r) { return a + Number(r.Jumlah); }, 0)), '#14532D', 'payments') + kartuAngka('Dibatalkan / ditolak', rows.filter(function (r) { return r.Status === 'Dibatalkan' || r.Status === 'Ditolak'; }).length, '#B91C1C', 'block');
      } else {
        var m = rows.filter(function (r) { return r.Jenis === 'Masuk'; }).reduce(function (a, r) { return a + Number(r.Nominal); }, 0);
        var k = rows.filter(function (r) { return r.Jenis === 'Keluar'; }).reduce(function (a, r) { return a + Number(r.Nominal); }, 0);
        ring.innerHTML = kartuAngka('Penerimaan', rp(m), '#14532D', 'trending_up') + kartuAngka('Pengeluaran', rp(k), '#B91C1C', 'trending_down') + kartuAngka('Selisih', rp(m - k), m - k < 0 ? '#B91C1C' : '#0E7490', 'account_balance_wallet');
      }
      document.getElementById('rw-tabel').innerHTML = UI.responsiveTable(rows, _riwTab === 'pembayaran' ? colsP : colsK, { limit: 500 });
    }
    function muat() {
      API.call('keuangan.riwayat', { dari: document.getElementById('rw-dari').value, sampai: document.getElementById('rw-sampai').value }).then(function (res) {
        if (!res.success) { document.getElementById('rw-tabel').innerHTML = '<p class="text-danger">' + esc(res.message) + '</p>'; return; }
        data = res.data; gambar();
      });
    }
    document.getElementById('rw-dari').onchange = muat;
    document.getElementById('rw-sampai').onchange = muat;
    document.getElementById('rw-q').oninput = gambar;
    var sub = function () { return 'Periode ' + document.getElementById('rw-dari').value + ' s.d. ' + document.getElementById('rw-sampai').value; };
    document.getElementById('rw-xlsx').onclick = function () { Exporter.exportExcel('riwayat-' + _riwTab, _riwTab === 'pembayaran' ? 'Pembayaran' : 'Kas', saring(), _riwTab === 'pembayaran' ? colsP : colsK); };
    document.getElementById('rw-pdf').onclick = function () {
      var rows = saring().map(function (r) { return Object.assign({}, r, { Jumlah: rp(r.Jumlah), Nominal: rp(r.Nominal), TanggalBayar: String(r.TanggalBayar || '').slice(0, 10), NoBukti: r.NoBukti || r.ReferensiID || '', Jenis: r.Jenis === 'Masuk' ? 'Penerimaan' : r.Jenis === 'Keluar' ? 'Pengeluaran' : r.Jenis }); });
      Exporter.exportTablePdf('riwayat-' + _riwTab, 'Riwayat ' + (_riwTab === 'pembayaran' ? 'Transaksi Pembayaran' : 'Transaksi Kas'), sub(), rows, (_riwTab === 'pembayaran' ? colsP : colsK).map(function (c) { return { key: c.key, label: c.label }; }));
    };
    muat();
  }

  /* ==========================================================================
   * KAS: TRANSAKSI PENGELUARAN & PENERIMAAN PER SUMBER DANA
   * ========================================================================== */
  function renderKas(body) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div id="kas-kartu" class="grid grid-cols-1 sm:grid-cols-3 gap-3"></div>' +
        '<section class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-title font-bold text-lg">Rekapitulasi Saldo per Sumber Dana</h2><p class="text-xs text-slate-500">Penerimaan dan biaya pengeluaran dibukukan terpisah menurut sumber dananya (seluruh periode).</p></div><div id="kas-aksi" class="flex flex-wrap gap-2"></div></div>' +
          '<div id="kas-rekap">Memuat...</div>' +
        '</section>' +
        '<section class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-end justify-between gap-2"><h2 class="font-title font-bold text-lg">Transaksi Kas</h2>' +
            '<div class="flex flex-wrap items-end gap-2">' + field('Dari', '<input id="kas-dari" type="date" value="' + awalBulan() + '" class="' + INPUT + '">') + field('Sampai', '<input id="kas-sampai" type="date" value="' + hariIni() + '" class="' + INPUT + '">') +
            '<select id="kas-jenis" class="' + INPUT + '"><option value="">Penerimaan & pengeluaran</option><option value="Keluar">Pengeluaran saja</option><option value="Masuk">Penerimaan saja</option></select>' +
            '<select id="kas-sumber" class="' + INPUT + '"><option value="">Semua sumber dana</option></select></div></div>' +
          '<div id="kas-periode" class="text-xs text-slate-500"></div>' +
          '<div id="kas-tbl" class="text-sm text-slate-500">Memuat...</div>' +
        '</section>' +
      '</div>';
    var d = null;
    function gambar() {
      if (!d) return;
      var t = d.rekapSemua.total;
      document.getElementById('kas-kartu').innerHTML = kartuAngka('Total Saldo Penerimaan', rp(t.penerimaan), '#14532D', 'savings') + kartuAngka('Total Biaya Pengeluaran', rp(t.pengeluaran), '#B91C1C', 'shopping_cart') + kartuAngka('Saldo Kas', rp(t.saldo), t.saldo < 0 ? '#B91C1C' : '#0E7490', 'account_balance_wallet');
      var aksi = document.getElementById('kas-aksi');
      aksi.innerHTML = d.bisaKelola ? '<button type="button" id="kas-keluar" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">remove_circle</span>Transaksi Pengeluaran</button><button type="button" id="kas-masuk" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">add_circle</span>Penerimaan</button>' : '';
      if (d.bisaKelola) { document.getElementById('kas-keluar').onclick = function () { formKas('Keluar'); }; document.getElementById('kas-masuk').onclick = function () { formKas('Masuk'); }; }
      var rk = d.rekapSemua.perSumber.filter(function (r) { return r.penerimaan || r.pengeluaran; }).concat([{ sumber: 'TOTAL', penerimaan: t.penerimaan, pengeluaran: t.pengeluaran, saldo: t.saldo }]);
      document.getElementById('kas-rekap').innerHTML = UI.responsiveTable(rk, [
        { key: 'sumber', label: 'Sumber Dana', bold: true },
        { key: 'penerimaan', label: 'Saldo Penerimaan', mono: true, render: function (r) { return rp(r.penerimaan); } },
        { key: 'pengeluaran', label: 'Biaya Pengeluaran', mono: true, render: function (r) { return rp(r.pengeluaran); } },
        { key: 'saldo', label: 'Saldo', mono: true, render: function (r) { return '<b class="' + (r.saldo < 0 ? 'text-danger' : '') + '">' + rp(r.saldo) + '</b>'; } }
      ]);
      var selS = document.getElementById('kas-sumber');
      if (selS.options.length === 1) selS.innerHTML += d.sumberDana.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('');
      var jenis = document.getElementById('kas-jenis').value, sumber = selS.value;
      var rows = d.rows.filter(function (r) { return (!jenis || r.Jenis === jenis) && (!sumber || r.Sumber === sumber); });
      var p = d.rekap.total;
      document.getElementById('kas-periode').innerHTML = 'Periode ini: penerimaan <b>' + rp(p.penerimaan) + '</b> • pengeluaran <b>' + rp(p.pengeluaran) + '</b> • selisih <b>' + rp(p.saldo) + '</b>';
      var el = document.getElementById('kas-tbl');
      el.innerHTML = UI.responsiveTable(rows, [
        { key: 'Tanggal', label: 'Tanggal', mono: true },
        { key: 'NoBukti', label: 'No. Bukti', mono: true, render: function (r) { return esc(r.NoBukti || r.ReferensiID || '-'); } },
        { key: 'Jenis', label: 'Arus', render: function (r) { return r.Jenis === 'Masuk' ? '<span class="text-emerald-700 dark:text-emerald-400 font-semibold text-xs">Penerimaan</span>' : '<span class="text-danger font-semibold text-xs">Pengeluaran</span>'; } },
        { key: 'Kategori', label: 'Kategori / Akun' },
        { key: 'Sumber', label: 'Sumber Dana' },
        { key: 'Uraian', label: 'Uraian', bold: true },
        { key: 'Nominal', label: 'Nominal', mono: true, render: function (r) { return rp(r.Nominal); } },
        { key: '_a', label: 'Aksi', render: function (r) {
          var b = r.BuktiDriveID ? '<button type="button" data-bukti="' + esc(r.BuktiDriveID) + '" class="px-2 py-1 rounded-full bg-info-bg text-info text-[11px] font-semibold">Bukti</button>' : '';
          if (r.Otomatis) return '<span class="inline-flex gap-1">' + b + '<span class="text-[11px] text-slate-400" title="Dari pembayaran siswa; perbaiki di menu Pembayaran">Otomatis</span></span>';
          if (!d.bisaKelola) return b;
          return '<span class="inline-flex gap-1">' + b + '<button type="button" data-ubah="' + esc(r.KasID) + '" class="px-2 py-1 rounded-full bg-warning-bg text-amber-900 text-[11px] font-semibold">Ubah</button><button type="button" data-hapus="' + esc(r.KasID) + '" class="px-2 py-1 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">Hapus</button></span>';
        } }
      ], { limit: 300 });
      el.querySelectorAll('[data-bukti]').forEach(function (b) { b.onclick = function () { UI.lihatBerkas(b.getAttribute('data-bukti'), 'Bukti Transaksi'); }; });
      el.querySelectorAll('[data-ubah]').forEach(function (b) { b.onclick = function () { var r = d.rows.filter(function (x) { return x.KasID === b.getAttribute('data-ubah'); })[0]; formKas(r.Jenis, r); }; });
      el.querySelectorAll('[data-hapus]').forEach(function (b) {
        b.onclick = function () {
          if (!confirm('Hapus transaksi kas ini?')) return;
          UI.withBusy(b, async function () { var res = await API.call('kas.hapus', { KasID: b.getAttribute('data-hapus') }); UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) muat(); });
        };
      });
    }
    function formKas(jenis, r) {
      r = r || {};
      var keluar = jenis === 'Keluar';
      var daftarKat = keluar ? d.kategoriKeluar : d.kategoriMasuk;
      var sumber = d.sumberDana.filter(function (s) { return keluar || s !== 'Pembayaran Siswa'; });
      var katLain = r.Kategori && daftarKat.indexOf(r.Kategori) < 0;
      UI.openModal((r.KasID ? 'Ubah ' : '') + (keluar ? 'Transaksi Pengeluaran' : 'Penerimaan Kas'),
        '<form id="f-kas" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          field('Tanggal *', '<input name="Tanggal" type="date" required value="' + esc(r.Tanggal || hariIni()) + '" class="' + INPUT + '">') +
          field('No. Bukti / Kuitansi', '<input name="NoBukti" value="' + esc(r.NoBukti || '') + '" placeholder="' + (keluar ? 'BKK-001' : 'BKM-001') + '" class="' + INPUT + '">') +
          field((keluar ? 'Sumber Dana Pengeluaran' : 'Sumber Dana Penerimaan') + ' *', '<select name="SumberDana" required class="' + INPUT + '">' + opsi(sumber, r.SumberDana || 'Kas Umum') + '</select>') +
          field(keluar ? 'Kategori Biaya *' : 'Kategori Penerimaan *', '<select name="KategoriPilih" class="' + INPUT + '">' + opsi(daftarKat.concat(['Lainnya (ketik)']), katLain ? 'Lainnya (ketik)' : r.Kategori) + '</select>') +
          '<div id="kas-kat-lain" class="sm:col-span-2 ' + (katLain ? '' : 'hidden') + '">' + field('Kategori lainnya', '<input name="KategoriLain" value="' + esc(katLain ? r.Kategori : '') + '" class="' + INPUT + '">') + '</div>' +
          field('Uraian *', '<input name="Uraian" required value="' + esc(r.Uraian || '') + '" placeholder="' + (keluar ? 'mis. Pembelian kertas HVS 5 rim' : 'mis. Infaq wali murid') + '" class="' + INPUT + '">', 'sm:col-span-2') +
          field('Nominal (Rp) *', '<input name="Nominal" type="number" min="1" required value="' + esc(r.Nominal || '') + '" class="' + INPUT + '">') +
          field('Foto bukti (opsional)', '<input type="file" name="bukti" accept="image/*,application/pdf" class="text-xs">') +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>');
      var f = document.getElementById('f-kas');
      f.KategoriPilih.onchange = function () { document.getElementById('kas-kat-lain').classList.toggle('hidden', f.KategoriPilih.value !== 'Lainnya (ketik)'); };
      f.onsubmit = function (e) {
        e.preventDefault();
        var kat = f.KategoriPilih.value === 'Lainnya (ketik)' ? f.KategoriLain.value.trim() : f.KategoriPilih.value;
        if (!kat) { UI.toast('Isi kategori.', 'warning'); return; }
        var row = { KasID: r.KasID || '', Jenis: jenis, Tanggal: f.Tanggal.value, NoBukti: f.NoBukti.value, SumberDana: f.SumberDana.value, Kategori: kat, Uraian: f.Uraian.value, Nominal: f.Nominal.value };
        UI.withBusy(f.querySelector('[type=submit]'), async function () {
          var payload = { row: row };
          var file = f.bukti.files[0];
          if (file) { try { payload.buktiBase64 = await UI.readFileAsDataUrl(file); payload.buktiMime = /pdf/.test(file.type) ? 'application/pdf' : 'image/jpeg'; } catch (err) { UI.toast(err.message, 'error'); return; } }
          var res = await API.call('kas.save', payload);
          UI.toast(res.message, res.success ? (/minus/.test(res.message) ? 'warning' : 'success') : 'error');
          if (res.success) { UI.closeModal(); muat(); }
        });
      };
    }
    function muat() {
      API.call('kas.data', { dari: document.getElementById('kas-dari').value, sampai: document.getElementById('kas-sampai').value }).then(function (res) {
        if (!res.success) { document.getElementById('kas-tbl').innerHTML = '<p class="text-danger">' + esc(res.message) + '</p>'; return; }
        d = res.data; gambar();
      });
    }
    ['kas-dari', 'kas-sampai'].forEach(function (id) { document.getElementById(id).onchange = muat; });
    ['kas-jenis', 'kas-sumber'].forEach(function (id) { document.getElementById(id).onchange = gambar; });
    muat();
  }

  /* ==========================================================================
   * PEMBAYARAN & TAGIHAN (AKUN SISWA / WALI) — tidak berubah
   * ========================================================================== */
  function renderTagihanOrtu(body) {
    body.innerHTML =
      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
        '<div class="lg:col-span-7 sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex items-center justify-between"><div><h2 class="font-title font-bold text-lg">Tagihan Pendidikan Anak</h2><p class="text-xs text-slate-500">Centang satu atau banyak tagihan untuk dibayar dengan 1 bukti transfer.</p></div>' +
          '<button type="button" id="btn-bayar-multi" class="btn-pill btn-emerald text-xs" disabled>Bayar Terpilih (0)</button></div>' +
          '<div id="ortu-tg-list">Memuat...</div>' +
        '</div>' +
        '<div class="lg:col-span-5 sirfal-card p-5 flex flex-col gap-3">' +
          '<h3 class="font-title font-bold text-base">Riwayat Pembayaran & Kwitansi PDF</h3>' +
          '<div id="ortu-pay-list">Memuat...</div>' +
        '</div>' +
      '</div>';

    var selectedIds = {};
    function loadMine() {
      API.swr('billing.mine', {}, function (data) {
        var tgList = (data && data.tagihan) || [];
        var payList = (data && data.pembayaran) || [];
        var listEl = document.getElementById('ortu-tg-list');
        var payEl = document.getElementById('ortu-pay-list');
        if (!listEl || !payEl) return;

        listEl.innerHTML = tgList.map(function (t) {
          var canPay = t.Status === 'Belum Bayar' || t.Status === 'Terlambat';
          return '<label class="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-white/10 mb-2 cursor-pointer hover:bg-light-surface-low dark:hover:bg-dark-surface-2">' +
            '<div class="flex items-center gap-3">' +
              (canPay ? '<input type="checkbox" class="chk-tg-ortu rounded text-light-primary" data-id="' + t.TagihanID + '" data-nom="' + t.Jumlah + '">' : '<span class="material-symbols-outlined text-emerald-accent">check_circle</span>') +
              '<div><p class="font-semibold text-sm">' + UI.esc(t.NamaTagihan) + '</p><p class="text-xs text-slate-500">Jatuh tempo: ' + UI.esc(t.JatuhTempo) + '</p></div>' +
            '</div>' +
            '<div class="text-right"><p class="font-bold text-sm tabular-nums">' + Exporter.formatRp(t.Jumlah) + '</p>' + UI.statusBadge(t.Status) + '</div>' +
          '</label>';
        }).join('') || '<p class="text-sm text-slate-500">Tidak ada tagihan.</p>';

        listEl.querySelectorAll('.chk-tg-ortu').forEach(function (chk) {
          chk.onchange = function () {
            var id = chk.getAttribute('data-id');
            if (chk.checked) selectedIds[id] = Number(chk.getAttribute('data-nom'));
            else delete selectedIds[id];
            var keys = Object.keys(selectedIds);
            var total = keys.reduce(function (a, k) { return a + selectedIds[k]; }, 0);
            var btn = document.getElementById('btn-bayar-multi');
            btn.disabled = keys.length === 0;
            btn.textContent = keys.length ? ('Bayar ' + keys.length + ' Tagihan (' + Exporter.formatRp(total) + ')') : 'Bayar Terpilih (0)';
          };
        });

        document.getElementById('btn-bayar-multi').onclick = function () {
          var ids = Object.keys(selectedIds);
          var total = ids.reduce(function (a, k) { return a + selectedIds[k]; }, 0);
          openSubmitProofModal(ids, total, loadMine);
        };

        payEl.innerHTML = payList.map(function (pb) {
          return '<div class="p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 flex items-center justify-between gap-2 mb-2">' +
            '<div><p class="font-semibold text-xs">' + UI.esc(pb.Metode) + ' • ' + UI.esc(pb.TanggalBayar) + '</p><p class="font-mono text-xs text-slate-500">' + UI.esc(pb.NoKwitansi || pb.PembayaranID) + '</p></div>' +
            '<div class="flex items-center gap-2"><span class="font-bold text-xs tabular-nums">' + Exporter.formatRp(pb.Jumlah) + '</span>' +
            (pb.NoKwitansi ? '<button type="button" data-kw="' + pb.NoKwitansi + '" class="px-3 py-1.5 rounded-full bg-light-primary text-white text-xs font-semibold">Kwitansi PDF</button>' : UI.statusBadge(pb.Status)) + '</div>' +
          '</div>';
        }).join('') || '<p class="text-sm text-slate-500">Belum ada riwayat pembayaran.</p>';

        payEl.querySelectorAll('[data-kw]').forEach(function (b) {
          b.onclick = async function () {
            var res = await API.call('billing.receipt', { noKwitansi: b.getAttribute('data-kw') });
            if (res.success && res.data) Exporter.printKwitansiPdf(res.data);
          };
        });
      });
    }
    loadMine();
  }

  function openSubmitProofModal(tagihanIds, total, onDone) {
    UI.openModal('Unggah Bukti Pembayaran (' + tagihanIds.length + ' Tagihan)',
      '<form id="form-submit-proof" class="flex flex-col gap-3">' +
        '<div class="p-3 rounded-xl bg-mint-surface text-on-mint-surface text-sm font-semibold">Total: <span class="font-mono">' + Exporter.formatRp(total) + '</span></div>' +
        '<select name="metode" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Transfer Bank (BSI)</option><option>QRIS Madrasah</option><option>Virtual Account</option></select>' +
        '<input required type="number" name="jumlahTransfer" value="' + total + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<input name="noReferensi" placeholder="No. Referensi / Berita Transfer" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '<label class="text-xs font-semibold text-slate-600 dark:text-slate-300">Foto / PDF bukti transfer (wajib)</label>' +
        '<input id="inp-bukti-file" required type="file" accept="image/*,application/pdf" class="text-xs w-full">' +
        '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Kirim Bukti</button></div>' +
      '</form>'
    );
    document.getElementById('form-submit-proof').onsubmit = async function (e) {
      e.preventDefault();
      var form = e.target;
      var fd = new FormData(form);
      var file = document.getElementById('inp-bukti-file').files[0];
      await UI.withBusy(form.querySelector('button[type="submit"]'), async function () {
        var base64Data = '';
        try { base64Data = await UI.readFileAsDataUrl(file); }
        catch (err) { UI.toast(err.message, 'error'); return; }
        if (!base64Data) { UI.toast('Pilih foto/berkas bukti transfer terlebih dahulu.', 'error'); return; }
        var res = await API.call('billing.submitProof', {
          tagihanIds: tagihanIds, metode: fd.get('metode'), jumlahTransfer: fd.get('jumlahTransfer'),
          noReferensi: fd.get('noReferensi'), buktiBase64: base64Data, buktiMime: file && file.type === 'application/pdf' ? 'application/pdf' : 'image/jpeg'
        });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); onDone(); }
      });
    };
  }

  /* ==========================================================================
   * 2. KAS (KAS MADRASAH, PENGGAJIAN, & REALISASI BOS)
   * ========================================================================== */


  /* ==========================================================================
   * SETTINGAN KEUANGAN: POS PEMBAYARAN, TERBIT TAGIHAN, BEASISWA, PENGINGAT WA
   * ========================================================================== */
  function renderSettingKeuangan(body, canManage) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<section class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-title font-bold text-lg">Pos Pembayaran & Transaksi Tagihan</h2>' +
            '<p class="text-xs text-slate-500">Buat pos (SPP 12 bulan, LKS, Semester Ganjil, Semester Genap, Ujian Madrasah, dll.), lalu klik <b>Terbitkan</b> agar tagihannya masuk ke Loket Pembayaran.</p></div>' +
            (canManage ? '<button type="button" id="pos-tambah" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">add</span>Tambah Pos Pembayaran</button>' : '') + '</div>' +
          '<div id="pos-tbl" class="text-sm text-slate-500">Memuat...</div>' +
        '</section>' +
        '<section class="sirfal-card p-5"><div class="flex items-center justify-between mb-3"><h3 class="font-title font-bold text-base">Aturan Beasiswa & Potongan</h3>' +
          (canManage ? '<button type="button" id="btn-pot-add" class="btn-pill btn-mint text-xs">Tambah Beasiswa</button>' : '') + '</div><div id="pot-tbl">Memuat...</div></section>' +
        '<section class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-3">' +
          '<div><h3 class="font-title font-bold text-base">Pengingat Tagihan & Tunggakan WA (H-3 / H-0)</h3><p class="text-xs text-slate-500">Kirim pesan pengingat ke wali murid yang memiliki tagihan jatuh tempo atau menunggak.</p></div>' +
          '<button type="button" id="btn-tg-reminder" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">notifications_active</span>Pratinjau & Kirim</button>' +
        '</section>' +
      '</div>';
    var d = null;
    function muatPos() {
      API.call('pos.list', {}).then(function (res) {
        var el = document.getElementById('pos-tbl');
        if (!el) return;
        if (!res.success) { el.innerHTML = '<p class="text-danger">' + esc(res.message) + '</p>'; return; }
        d = res.data;
        el.innerHTML = UI.responsiveTable(d.pos, [
          { key: 'Kategori', label: 'Jenis Pembayaran', render: function (r) { return '<span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:' + (WARNA_KAT[r.Kategori] || '#64748B') + '"></span><b>' + esc(r.Kategori) + '</b></span>'; } },
          { key: 'KodeTarif', label: 'Kode', mono: true },
          { key: 'NamaPos', label: 'Nama Pos', bold: true },
          { key: 'Jenis', label: 'Periode', render: function (r) { return r.Jenis === 'Bulanan' ? '12 bulan' : 'Sekali bayar'; } },
          { key: 'Nominal', label: 'Nominal', mono: true, render: function (r) { return rp(r.Nominal) + (r.Jenis === 'Bulanan' ? '/bln' : ''); } },
          { key: 'Tingkat', label: 'Tingkat', render: function (r) { return r.Tingkat === 'Semua' || !r.Tingkat ? 'Semua' : 'Kelas ' + esc(r.Tingkat); } },
          { key: 'TahunAjaran', label: 'Tahun Ajaran', mono: true },
          { key: 'JumlahTagihan', label: 'Tagihan Terbit', mono: true },
          { key: 'Aktif', label: 'Status', render: function (r) { return UI.statusBadge(r.Aktif === 'Tidak' ? 'Nonaktif' : 'Aktif'); } },
          { key: '_a', label: 'Aksi', render: function (r) {
            if (!d.bisaKelola) return '';
            return '<span class="inline-flex flex-wrap gap-1">' + (r.Aktif !== 'Tidak' ? '<button type="button" data-terbit="' + esc(r.TarifID) + '" class="px-2.5 py-1 rounded-full bg-light-primary text-white text-[11px] font-semibold">Terbitkan</button>' : '') +
              '<button type="button" data-ubah="' + esc(r.TarifID) + '" class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 text-[11px] font-semibold">Ubah</button>' +
              '<button type="button" data-hapus="' + esc(r.TarifID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">Hapus</button></span>';
          } }
        ]);
        var cari = function (id) { return d.pos.filter(function (p) { return p.TarifID === id; })[0]; };
        el.querySelectorAll('[data-terbit]').forEach(function (b) { b.onclick = function () { formTerbit(cari(b.getAttribute('data-terbit'))); }; });
        el.querySelectorAll('[data-ubah]').forEach(function (b) { b.onclick = function () { formPos(cari(b.getAttribute('data-ubah'))); }; });
        el.querySelectorAll('[data-hapus]').forEach(function (b) {
          b.onclick = function () {
            if (!confirm('Hapus pos pembayaran ini?')) return;
            UI.withBusy(b, async function () { var res = await API.call('pos.delete', { TarifID: b.getAttribute('data-hapus') }); UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) muatPos(); });
          };
        });
      });
    }
    function formPos(r) {
      r = r || { Kategori: 'SPP', Tingkat: 'Semua', Aktif: 'Ya', TahunAjaran: d.tahunAjaran };
      UI.openModal(r.TarifID ? 'Ubah Pos Pembayaran' : 'Tambah Pos Pembayaran',
        '<form id="f-pos" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          field('Jenis Pembayaran *', '<select name="Kategori" class="' + INPUT + '">' + opsi(d.kategori, r.Kategori) + '</select>') +
          field('Nama Pos *', '<input name="NamaPos" required value="' + esc(r.NamaPos || '') + '" placeholder="mis. SPP Bulanan 2026/2027" class="' + INPUT + '">') +
          field('Nominal (Rp) *', '<input name="Nominal" type="number" min="1" required value="' + esc(r.Nominal || '') + '" class="' + INPUT + '">') +
          field('Periode Tagihan', '<select name="Jenis" class="' + INPUT + '"><option value="Sekali">Sekali bayar</option><option value="Bulanan" ' + (r.Jenis === 'Bulanan' ? 'selected' : '') + '>Bulanan (12 bulan)</option></select><span class="text-[11px] font-normal text-slate-500">SPP selalu bulanan.</span>') +
          field('Berlaku untuk', '<select name="Tingkat" class="' + INPUT + '">' + [['Semua', 'Semua tingkat'], ['10', 'Kelas 10'], ['11', 'Kelas 11'], ['12', 'Kelas 12']].map(function (t) { return '<option value="' + t[0] + '" ' + (String(r.Tingkat) === t[0] ? 'selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select>') +
          field('Tahun Ajaran', '<input name="TahunAjaran" pattern="\\d{4}/\\d{4}" value="' + esc(r.TahunAjaran || d.tahunAjaran) + '" class="' + INPUT + ' font-mono">') +
          field('Jatuh Tempo', '<input name="JatuhTempoTgl" value="' + esc(r.JatuhTempoTgl || '') + '" placeholder="Bulanan: tanggal (10) • Sekali: yyyy-mm-dd" class="' + INPUT + '">') +
          field('Kode (opsional)', '<input name="KodeTarif" value="' + esc(r.KodeTarif || '') + '" placeholder="otomatis" class="' + INPUT + ' font-mono">') +
          field('Status', '<select name="Aktif" class="' + INPUT + '"><option value="Ya">Aktif</option><option value="Tidak" ' + (r.Aktif === 'Tidak' ? 'selected' : '') + '>Nonaktif</option></select>') +
          field('Keterangan', '<input name="Keterangan" value="' + esc(r.Keterangan || '') + '" class="' + INPUT + '">') +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>');
      var f = document.getElementById('f-pos');
      var sinkronJenis = function () { if (f.Kategori.value === 'SPP') { f.Jenis.value = 'Bulanan'; f.Jenis.disabled = true; } else f.Jenis.disabled = false; };
      f.Kategori.onchange = sinkronJenis; sinkronJenis();
      f.onsubmit = function (e) {
        e.preventDefault();
        var row = { TarifID: r.TarifID || '', Jenis: f.Jenis.value };
        new FormData(f).forEach(function (v, k) { row[k] = v; });
        UI.withBusy(f.querySelector('[type=submit]'), async function () {
          var res = await API.call('pos.save', { row: row });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); muatPos(); }
        });
      };
    }
    function formTerbit(pos) {
      var kelas = (App.bootData && App.bootData.kelas) || [];
      var siswa = ((App.bootData && App.bootData.siswa) || []).filter(function (s) { return s.Status !== 'Nonaktif'; });
      var bulanan = pos.Jenis === 'Bulanan';
      var bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      UI.openModal('Terbitkan Tagihan — ' + pos.NamaPos,
        '<form id="f-terbit" class="flex flex-col gap-3">' +
          '<p class="text-sm p-3 rounded-xl bg-light-surface-low dark:bg-dark-surface-2"><b>' + esc(pos.Kategori) + '</b> • ' + rp(pos.Nominal) + (bulanan ? '/bulan' : '') + ' • ' + (pos.Tingkat === 'Semua' ? 'semua tingkat' : 'kelas ' + esc(pos.Tingkat)) + ' • TA ' + esc(pos.TahunAjaran || d.tahunAjaran) + '</p>' +
          field('Sasaran', '<select name="sasaran" class="' + INPUT + '"><option value="semua">Semua siswa aktif</option><option value="tingkat">Per tingkat</option><option value="kelas">Per kelas</option><option value="siswa">Siswa tertentu</option></select>') +
          '<div id="tb-tingkat" class="hidden">' + field('Tingkat', '<select name="tingkat" class="' + INPUT + '"><option value="10">Kelas 10</option><option value="11">Kelas 11</option><option value="12">Kelas 12</option></select>') + '</div>' +
          '<div id="tb-kelas" class="hidden">' + field('Kelas', '<select name="kelasId" class="' + INPUT + '">' + kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '">' + esc(k.NamaKelas) + '</option>'; }).join('') + '</select>') + '</div>' +
          '<div id="tb-siswa" class="hidden">' + field('Siswa (tahan Ctrl untuk memilih banyak)', '<select name="siswaIds" multiple size="7" class="' + INPUT + '">' + siswa.map(function (s) { return '<option value="' + esc(s.SiswaID) + '">' + esc(s.NamaLengkap + ' — ' + (s.NamaKelas || '')) + '</option>'; }).join('') + '</select>') + '</div>' +
          (bulanan ? '<div><div class="flex items-center justify-between mb-1.5"><span class="text-xs font-semibold">Bulan yang diterbitkan</span><span class="flex gap-3 text-xs"><button type="button" id="tb-semua" class="underline font-semibold">12 bulan</button><button type="button" id="tb-kosong" class="underline">Kosongkan</button></span></div>' +
            '<div class="grid grid-cols-4 sm:grid-cols-6 gap-1.5">' + d.periode.map(function (per) {
              return '<label class="flex items-center gap-1.5 p-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs cursor-pointer"><input type="checkbox" name="periodes" value="' + per + '" checked> ' + bln[Number(per.slice(5, 7)) - 1] + ' ' + per.slice(0, 4) + '</label>';
            }).join('') + '</div></div>'
            : field('Jatuh tempo', '<input name="jatuhTempo" type="date" value="' + esc(/^\d{4}-\d{2}-\d{2}$/.test(pos.JatuhTempoTgl || '') ? pos.JatuhTempoTgl : hariIni()) + '" class="' + INPUT + '">')) +
          '<p class="text-[11px] text-slate-500">Tagihan yang sudah pernah terbit untuk siswa yang sama otomatis dilewati. Potongan beasiswa diterapkan otomatis.</p>' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Terbitkan Tagihan</button></div>' +
        '</form>');
      var f = document.getElementById('f-terbit');
      f.sasaran.onchange = function () { ['tingkat', 'kelas', 'siswa'].forEach(function (k) { document.getElementById('tb-' + k).classList.toggle('hidden', f.sasaran.value !== k); }); };
      if (bulanan) {
        document.getElementById('tb-semua').onclick = function () { f.querySelectorAll('[name=periodes]').forEach(function (c) { c.checked = true; }); };
        document.getElementById('tb-kosong').onclick = function () { f.querySelectorAll('[name=periodes]').forEach(function (c) { c.checked = false; }); };
      }
      f.onsubmit = function (e) {
        e.preventDefault();
        var data = { TarifID: pos.TarifID, target: f.sasaran.value, tingkat: f.tingkat.value, kelasId: f.kelasId.value,
          siswaIds: Array.prototype.map.call(f.siswaIds.selectedOptions, function (o) { return o.value; }),
          periodes: bulanan ? Array.prototype.map.call(f.querySelectorAll('[name=periodes]:checked'), function (c) { return c.value; }) : [],
          jatuhTempo: f.jatuhTempo ? f.jatuhTempo.value : '' };
        if (bulanan && !data.periodes.length) { UI.toast('Pilih minimal satu bulan.', 'warning'); return; }
        if (data.target === 'siswa' && !data.siswaIds.length) { UI.toast('Pilih siswa.', 'warning'); return; }
        UI.withBusy(f.querySelector('[type=submit]'), async function () {
          var res = await API.call('pos.terbit', data);
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); muatPos(); }
        });
      };
    }
    var bt = document.getElementById('pos-tambah');
    if (bt) bt.onclick = function () { if (d) formPos(null); };
    muatPos();

    API.swr('discount.list', {}, function (rows) {
      var el = document.getElementById('pot-tbl');
      if (el) el.innerHTML = UI.responsiveTable(rows || [], [
        { key: 'NamaSiswa', label: 'Siswa', bold: true }, { key: 'Tipe', label: 'Tipe' }, { key: 'Nilai', label: 'Nilai', mono: true },
        { key: 'Berlaku', label: 'Berlaku' }, { key: 'Alasan', label: 'Keterangan Beasiswa' }
      ]);
    });
    document.getElementById('btn-tg-reminder').onclick = async function () {
      var prev = await API.call('reminder.preview', {});
      var items = (prev && prev.data) || [];
      UI.openModal('Pengingat Tunggakan & Jatuh Tempo',
        '<div class="flex flex-col gap-3"><p class="text-sm">Ditemukan <strong>' + items.length + '</strong> tagihan siap diingatkan via WhatsApp.</p>' +
          '<div class="max-h-56 overflow-y-auto flex flex-col gap-1.5">' + items.slice(0, 15).map(function (c) {
            return '<div class="p-2 rounded-xl bg-light-surface-low dark:bg-dark-surface-2 text-xs flex justify-between"><span><strong>' + esc(c.Nama) + '</strong> • ' + esc(c.NamaTagihan) + '</span><span class="font-mono">' + rp(c.Jumlah) + '</span></div>';
          }).join('') + '</div>' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Tutup</button>' + (items.length && canManage ? '<button type="button" id="btn-run-rem" class="btn-pill btn-primary text-xs">Kirim Antrean WA</button>' : '') + '</div></div>');
      var runBtn = document.getElementById('btn-run-rem');
      if (runBtn) runBtn.onclick = async function () { var r = await API.call('reminder.run', {}); UI.toast(r.message, r.success ? 'success' : 'error'); UI.closeModal(); };
    };
    var btnP = document.getElementById('btn-pot-add');
    if (btnP) btnP.onclick = function () {
      var siswa = (App.bootData && App.bootData.siswa) || [];
      UI.openModal('Tambah Beasiswa / Potongan',
        '<form id="form-pot-save" class="flex flex-col gap-3">' +
          '<select name="SubjekID" class="' + INPUT + '">' + siswa.map(function (s) { return '<option value="' + s.SiswaID + '">' + esc(s.NamaLengkap) + '</option>'; }).join('') + '</select>' +
          '<select name="Tipe" class="' + INPUT + '"><option>Nominal</option><option>Persen</option><option>Gratis</option></select>' +
          '<input type="number" name="Nilai" value="50000" class="' + INPUT + '">' +
          '<input required name="Alasan" placeholder="Alasan Beasiswa" class="' + INPUT + '">' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>');
      document.getElementById('form-pot-save').onsubmit = async function (e) {
        e.preventDefault();
        var row = { Berlaku: 'Bulanan' }; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
        var res = await API.call('discount.save', { row: row });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); renderSettingKeuangan(body, canManage); }
      };
    };
  }

  global.KeuanganView = { render: render };
})(window);
