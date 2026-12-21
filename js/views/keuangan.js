/**
 * keuangan.js — Menu Keuangan (v1.8)
 *  - Pembayaran: tab SPP (centang bulan aktif), Ujian Kelas Akhir, LKS, Ulangan Semester
 *    Ganjil & Genap, PBM, Study Tour, Lain-lain, Iuran Aplikasi, jenis tambahan; tiap tab
 *    bisa bayar/cicil + ekspor Excel/PDF; Cari & Edit; Verifikasi Transfer; Tabungan; Pengaturan
 *  - Riwayat: transaksi pembayaran & transaksi kas
 *  - Kas: transaksi pengeluaran bersumber jenis pembayaran + rekap per sumber (ekspor)
 *  - Laporan & BOS: views/laporan.js • Honorarium: views/honor.js
 */
(function (global) {
  'use strict';

  var INPUT = 'rounded-xl border-slate-300 dark:bg-dark-surface-2 dark:border-white/15 text-sm';
  var METODE = ['Tunai Loket', 'Transfer Bank', 'QRIS', 'Lainnya'];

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
    else if (active === 'konfirmasi') renderKonfirmasiSiswa(body);
    else if (active === 'kartu_bayar') renderKartuBayar(body, isOrtuSiswa);
    else if (active === 'riwayat') renderRiwayat(body);
    else if (active === 'kas') renderKas(body);
    else if (active === 'honor') HonorView.renderHonor(body);
    else if (active === 'honor_kegiatan') HonorView.renderHonorKegiatan(body);
    else if (active === 'bos') LaporanView.renderBos(body);
    else LaporanView.renderLaporan(body);
  }

  /* ==========================================================================
   * v1.8 PEMBAYARAN (ADMIN / BENDAHARA): tab per jenis pembayaran
   *  SPP (centang bulan aktif) • Ujian Kelas Akhir • LKS • Ulangan Semester Ganjil & Genap •
   *  PBM • Study Tour • Lain-lain • Iuran Aplikasi • jenis tambahan bendahara
   *  + Cari & Edit Pembayaran • Verifikasi Transfer • Tabungan • Pengaturan
   * ========================================================================== */
  var _tabBayar = '';
  var _subSemester = 'UL_GANJIL';
  var _jenisCache = null;
  var BLN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function labelBulanPanjang(per) { var n = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], m = Number(String(per).slice(5, 7)); return (n[m - 1] || per) + ' ' + String(per).slice(0, 4); }
  function labelBulan(per) { var m = Number(String(per).slice(5, 7)); return BLN_PENDEK[m - 1] + ' ' + String(per).slice(2, 4); }
  function labelSasaran(j, akhir) {
    if (j.sasaran === 'Akhir') return 'Kelas akhir' + (akhir ? ' (tingkat ' + akhir + ')' : '');
    if (j.sasaran === 'Semua' || !j.sasaran) return 'Semua siswa aktif';
    return 'Kelas ' + j.sasaran;
  }
  function badgeStatus(st) {
    var w = { 'Lunas': 'bg-mint-surface text-on-mint-surface', 'Gratis': 'bg-mint-surface text-on-mint-surface', 'Belum Lunas': 'bg-warning-bg text-amber-900', 'Menunggu Verifikasi': 'bg-info-bg text-info', 'Belum Bayar': 'bg-danger-bg text-danger', 'Terlambat': 'bg-danger-bg text-danger', 'Belum Terbit': 'bg-slate-100 text-slate-500' }[st] || 'bg-slate-100 text-slate-600';
    return '<span class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ' + w + '">' + esc(st) + '</span>';
  }

  var _jumlahKonfirmasi = 0;
  var BULAN_K = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function tglK(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? Number(p[2]) + ' ' + BULAN_K[Number(p[1]) - 1] + ' ' + p[0] : (iso || '-'); }
  function badgeKonf(r) {
    var w = { Menunggu: 'bg-warning-bg text-amber-900', Selesai: 'bg-mint-surface text-on-mint-surface', 'Tidak Datang': 'bg-danger-bg text-danger', Dibatalkan: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300' };
    return '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ' + (w[r.Status] || '') + '">' + esc(r.Status) + '</span>';
  }

  /* ---------- v1.11 Konfirmasi akan membayar di sekolah (akun siswa/ortu) ---------- */
  function renderKonfirmasiSiswa(body) {
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat tagihan...</div>';
    API.call('bayar.konfirmasiData', {}).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</div>'; return; }
      var d = res.data || { tagihan: [], riwayat: [] };
      var ulang = function () { renderKonfirmasiSiswa(body); };
      var besok = (function () { var x = new Date(); x.setDate(x.getDate() + 1); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); })();
      var hariIni = (function () { var x = new Date(); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); })();
      var bisa = d.tagihan.filter(function (t) { return !t.sudahDikonfirmasi; });
      body.innerHTML =
        '<div class="grid grid-cols-1 xl:grid-cols-12 gap-5">' +
          '<form id="kf-form" class="xl:col-span-7 sirfal-card p-5 flex flex-col gap-4">' +
            '<div><h2 class="font-title font-bold text-lg">Konfirmasi Bayar di Sekolah</h2><p class="text-xs text-slate-500">Beri tahu bendahara bahwa kamu akan membayar <b>tunai langsung di sekolah</b>. Centang tagihan (semua jenis pembayaran), pilih tanggal datang, lalu kirim.</p></div>' +
            '<div class="flex flex-col gap-2">' + (d.tagihan.map(function (t) {
              return '<label class="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-white/10 ' + (t.sudahDikonfirmasi ? 'opacity-60' : 'cursor-pointer hover:bg-light-surface-low dark:hover:bg-dark-surface-2') + '">' +
                '<div class="flex items-center gap-3">' + (t.sudahDikonfirmasi ? '<span class="material-symbols-outlined text-amber-600">schedule</span>' : '<input type="checkbox" class="kf-chk rounded text-light-primary" value="' + esc(t.TagihanID) + '" data-sisa="' + t.Sisa + '">') +
                  '<div><p class="font-semibold text-sm">' + esc(t.NamaTagihan) + '</p><p class="text-[11px] text-slate-500">' + esc(t.Kategori || '') + (t.Terbayar ? ' • sudah dicicil ' + Exporter.formatRp(t.Terbayar) : '') + (t.JatuhTempo ? ' • jatuh tempo ' + tglK(t.JatuhTempo) : '') + (t.sudahDikonfirmasi ? ' • <b class="text-amber-700">dikonfirmasi ' + tglK(t.sudahDikonfirmasi) + '</b>' : '') + '</p></div></div>' +
                '<div class="text-right"><p class="font-bold text-sm tabular-nums">' + Exporter.formatRp(t.Sisa) + '</p>' + UI.statusBadge(t.Status) + '</div>' +
              '</label>';
            }).join('') || '<p class="text-sm text-slate-500 py-6 text-center">Tidak ada tagihan yang perlu dibayar. 🎉</p>') + '</div>' +
            (bisa.length ? '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
              '<label class="flex flex-col gap-1"><span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Rencana tanggal datang *</span><input required type="date" name="tgl" min="' + hariIni + '" value="' + besok + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
              '<label class="flex flex-col gap-1"><span class="text-xs font-semibold text-slate-600 dark:text-slate-300">Catatan untuk bendahara</span><input name="catatan" maxlength="300" placeholder="Contoh: dibayar oleh ayah saat jam pulang" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
            '</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-200/70 dark:border-white/10"><p class="text-sm">Total dibawa: <b id="kf-total" class="font-mono">Rp 0</b></p><button type="submit" id="kf-kirim" class="btn-pill btn-primary text-sm" disabled><span class="material-symbols-outlined text-base">send</span>Kirim Konfirmasi</button></div>' : '') +
          '</form>' +
          '<div class="xl:col-span-5 sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Riwayat Konfirmasi</h3>' + (d.riwayat.map(function (r) {
            return '<div class="p-3.5 rounded-2xl bg-light-surface-low/70 dark:bg-dark-surface-2 flex flex-col gap-1 text-xs">' +
              '<div class="flex items-center justify-between gap-2"><b class="text-sm">' + tglK(r.RencanaTanggal) + '</b>' + badgeKonf(r) + '</div>' +
              '<p class="text-slate-600 dark:text-slate-300">' + esc(String(r.Rincian || '').replace(/ \((\d+)\)/g, function (m, n) { return ' (' + Exporter.formatRp(Number(n)) + ')'; })) + '</p>' +
              '<p>Total: <b>' + Exporter.formatRp(r.Total) + '</b>' + (r.Catatan ? ' • ' + esc(r.Catatan) : '') + '</p>' +
              (r.Status === 'Menunggu' ? '<button type="button" data-kf-batal="' + esc(r.KonfirmasiID) + '" class="self-start text-danger font-semibold underline">Batalkan</button>' : (r.DiprosesOleh ? '<p class="text-[11px] text-slate-400">Diproses ' + esc(r.DiprosesOleh) + '</p>' : '')) +
            '</div>';
          }).join('') || '<p class="text-sm text-slate-500">Belum ada konfirmasi.</p>') + '</div>' +
        '</div>';
      var f = document.getElementById('kf-form');
      var hitung = function () {
        var cs = Array.from(f.querySelectorAll('.kf-chk:checked'));
        var tot = cs.reduce(function (a, c) { return a + Number(c.getAttribute('data-sisa')); }, 0);
        var el = document.getElementById('kf-total'); if (el) el.textContent = Exporter.formatRp(tot);
        var b = document.getElementById('kf-kirim'); if (b) { b.disabled = !cs.length; b.innerHTML = '<span class="material-symbols-outlined text-base">send</span>Kirim Konfirmasi' + (cs.length ? ' (' + cs.length + ')' : ''); }
      };
      f.querySelectorAll('.kf-chk').forEach(function (c) { c.onchange = hitung; });
      f.onsubmit = function (e) {
        e.preventDefault();
        var ids = Array.from(f.querySelectorAll('.kf-chk:checked')).map(function (c) { return c.value; });
        UI.withBusy(document.getElementById('kf-kirim'), async function () {
          var r = await API.call('bayar.konfirmasiKirim', { tagihanIds: ids, rencanaTanggal: f.tgl.value, catatan: f.catatan.value });
          UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) ulang();
        });
      };
      body.querySelectorAll('[data-kf-batal]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Batalkan konfirmasi ini?')) return;
          var r = await API.call('bayar.konfirmasiBatal', { KonfirmasiID: b.getAttribute('data-kf-batal') });
          UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) ulang();
        };
      });
    });
  }

  /* ---------- v1.11 Daftar konfirmasi siswa (bendahara) ---------- */
  function renderKonfirmasiAdmin(el, canManage, ulangInduk) {
    el.innerHTML = '<p class="text-sm text-slate-500">Memuat konfirmasi siswa...</p>';
    var filt = 'Menunggu';
    API.call('bayar.konfirmasiList', {}).then(function (res) {
      if (!res || !res.success) { el.innerHTML = '<p class="text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</p>'; return; }
      var d = res.data;
      _jumlahKonfirmasi = d.ringkas.menunggu;
      var gambar = function () {
        var rows = d.rows.filter(function (r) { return filt === 'Semua' || r.Status === filt; });
        el.innerHTML =
          '<div class="flex flex-col gap-4">' +
            '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
              '<div class="sirfal-card p-4"><p class="text-xs text-slate-500">Menunggu kedatangan</p><p class="font-title font-bold text-2xl text-amber-700">' + d.ringkas.menunggu + '</p></div>' +
              '<div class="sirfal-card p-4"><p class="text-xs text-slate-500">Rencana datang hari ini</p><p class="font-title font-bold text-2xl text-light-primary">' + d.ringkas.hariIni + '</p></div>' +
              '<div class="sirfal-card p-4"><p class="text-xs text-slate-500">Perkiraan uang masuk</p><p class="font-title font-bold text-xl">' + Exporter.formatRp(d.ringkas.totalMenunggu) + '</p></div>' +
            '</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-2"><div class="inline-flex rounded-full bg-light-surface-low dark:bg-dark-surface-2 p-1 text-xs font-semibold" id="kfa-f">' + ['Menunggu', 'Selesai', 'Tidak Datang', 'Dibatalkan', 'Semua'].map(function (s) { return '<button type="button" data-f="' + s + '" class="px-3 py-1.5 rounded-full ' + (s === filt ? 'bg-white dark:bg-dark-surface shadow text-slate-900 dark:text-white' : 'text-slate-500') + '">' + s + '</button>'; }).join('') + '</div>' +
              '<p class="text-[11px] text-slate-500">Catat pembayarannya seperti biasa di tab jenis pembayaran; lalu tandai konfirmasi Selesai.</p></div>' +
            UI.responsiveTable(rows, [
              { key: 'RencanaTanggal', label: 'Rencana Datang', mono: true, render: function (r) { return tglK(r.RencanaTanggal); } },
              { key: 'NamaSiswa', label: 'Siswa', bold: true, render: function (r) { return esc(r.NamaSiswa) + '<br><span class="text-[11px] font-normal text-slate-500">' + esc(r.Kelas) + '</span>'; } },
              { key: 'Rincian', label: 'Tagihan', render: function (r) { return '<span class="text-xs">' + esc(String(r.Rincian || '').replace(/ \((\d+)\)/g, '')) + '</span>' + (r.Catatan ? '<br><span class="text-[11px] text-slate-500">' + esc(r.Catatan) + '</span>' : ''); } },
              { key: 'Total', label: 'Total', mono: true, render: function (r) { return Exporter.formatRp(r.Total) + (r.semuaLunas ? '<br><span class="text-[11px] text-emerald-700 font-semibold">sudah lunas</span>' : ''); } },
              { key: 'Status', label: 'Status', render: function (r) { return badgeKonf(r); } },
              { key: 'aksi', label: '', render: function (r) { return canManage && r.Status === 'Menunggu' ? '<div class="flex flex-wrap justify-end gap-1"><button type="button" data-kfp="Selesai" data-id="' + esc(r.KonfirmasiID) + '" class="btn-pill btn-emerald text-[11px]">Selesai</button><button type="button" data-kfp="Tidak Datang" data-id="' + esc(r.KonfirmasiID) + '" class="btn-pill btn-outline text-[11px]">Tidak Datang</button></div>' : ''; } }
            ], { limit: 300 }) +
          '</div>';
        el.querySelectorAll('#kfa-f [data-f]').forEach(function (b) { b.onclick = function () { filt = b.getAttribute('data-f'); gambar(); }; });
        el.querySelectorAll('[data-kfp]').forEach(function (b) {
          b.onclick = function () {
            UI.withBusy(b, async function () {
              var r = await API.call('bayar.konfirmasiProses', { KonfirmasiID: b.getAttribute('data-id'), Status: b.getAttribute('data-kfp') });
              UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) renderKonfirmasiAdmin(el, canManage, ulangInduk);
            });
          };
        });
      };
      gambar();
    });
  }

  function renderPembayaranAdmin(body, canManage) {
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat jenis pembayaran...</div>';
    API.call('bayar.jenisList', {}).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc(res ? res.message : 'Gagal memuat') + '</div>'; return; }
      _jenisCache = res.data;
      gambarPembayaran(body, canManage, res.data);
    });
  }

  function gambarPembayaran(body, canManage, d) {
    var aktif = d.jenis.filter(function (j) { return j.aktif; });
    var tabs = [];
    aktif.forEach(function (j) {
      if (j.grup === 'SEMESTER') { if (!tabs.some(function (t) { return t[0] === 'SEMESTER'; })) tabs.push(['SEMESTER', 'Ulangan Semester']); return; }
      tabs.push([j.kunci, j.kunci === 'UJIAN' ? 'Ujian (Kelas Akhir)' : j.label]);
    });
    tabs.push(['cari', 'Cari & Edit']);
    tabs.push(['verif', 'Verifikasi Transfer']);
    tabs.push(['konfirmasi', 'Konfirmasi Siswa' + (_jumlahKonfirmasi ? ' (' + _jumlahKonfirmasi + ')' : '')]);
    tabs.push(['tabungan', 'Tabungan']);
    if (canManage) tabs.push(['atur', 'Pengaturan']);
    if (!tabs.some(function (t) { return t[0] === _tabBayar; })) _tabBayar = aktif.length ? tabs[0][0] : (canManage ? 'atur' : 'cari');
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="flex flex-wrap items-end justify-between gap-2"><div><h2 class="font-title font-bold text-lg">Pembayaran Siswa</h2>' +
          '<p class="text-xs text-slate-500">Tahun ajaran <b>' + esc(d.tahunAjaran) + '</b>' + (aktif.length ? '' : ' • belum ada jenis pembayaran aktif' + (canManage ? ', aktifkan di tab Pengaturan.' : '.')) + '</p></div></div>' +
        '<div class="overflow-x-auto">' + tabGaris('pb-tabs', tabs, _tabBayar).replace('flex flex-wrap gap-5', 'flex gap-5 min-w-max') + '</div>' +
        '<div id="pb-isi"></div>' +
      '</div>';
    document.querySelectorAll('#pb-tabs [data-tab]').forEach(function (b) {
      b.onclick = function () { _tabBayar = b.getAttribute('data-tab'); gambarPembayaran(body, canManage, d); };
    });
    var isi = document.getElementById('pb-isi');
    var ulang = function () { renderPembayaranAdmin(body, canManage); };
    if (_tabBayar === 'atur') renderPengaturanBayar(isi, d, ulang);
    else if (_tabBayar === 'cari') renderCariPembayaran(isi, canManage, d);
    else if (_tabBayar === 'verif') renderVerifikasi(isi, canManage);
    else if (_tabBayar === 'konfirmasi') renderKonfirmasiAdmin(isi, canManage, ulang);
    else if (_tabBayar === 'tabungan') renderTabungan(isi, canManage);
    else if (_tabBayar === 'SPP') renderTabSpp(isi, canManage, d);
    else if (_tabBayar === 'SEMESTER') {
      var sem = aktif.filter(function (j) { return j.grup === 'SEMESTER'; });
      if (!sem.some(function (j) { return j.kunci === _subSemester; })) _subSemester = sem[0].kunci;
      isi.innerHTML = '<div class="flex flex-col gap-4"><div class="inline-flex p-1 rounded-full bg-slate-100 dark:bg-dark-surface-2 self-start" id="pb-sem">' + sem.map(function (j) {
        return '<button type="button" data-sem="' + j.kunci + '" class="px-4 py-1.5 rounded-full text-xs font-semibold ' + (j.kunci === _subSemester ? 'bg-white dark:bg-dark-surface text-light-primary shadow-sm' : 'text-slate-500') + '">' + esc(j.label.replace('Ulangan Semester ', 'Semester ')) + '</button>';
      }).join('') + '</div><div id="pb-sem-isi"></div></div>';
      isi.querySelectorAll('[data-sem]').forEach(function (b) { b.onclick = function () { _subSemester = b.getAttribute('data-sem'); gambarPembayaran(body, canManage, d); }; });
      renderTabJenis(document.getElementById('pb-sem-isi'), canManage, d, _subSemester);
    } else renderTabJenis(isi, canManage, d, _tabBayar);
  }

  /* ---------- Tab jenis (cicilan boleh) ---------- */
  /* ---------- v1.13 Tombol WhatsApp wali per siswa (status pembayaran) ---------- */
  var _namaMadrasah = 'MAS Sirojul Athfal';
  try { Exporter.ambilKop().then(function (k) { if (k && k.nama) _namaMadrasah = k.nama; }); } catch (e) {}
  var IKON_WA = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="#fff"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91A9.86 9.86 0 0 0 12.04 2zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24a8.2 8.2 0 0 1 5.83 2.42 8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23zm4.52-6.17c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.13-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.07-.1-.23-.16-.48-.28z"/></svg>';
  function nomorWa(no) {
    var d = String(no || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.indexOf('62') === 0) return d;
    if (d.charAt(0) === '0') return '62' + d.slice(1);
    if (d.charAt(0) === '8') return '62' + d;
    return d;
  }
  /** r: baris siswa; jenis: label jenis bayar; rincian: daftar teks tunggakan (mis. ['Juli 2026', ...]) */
  function tombolWa(r, jenis, rincian) {
    var no = nomorWa(r.NoWAWali);
    if (!no) return '<span class="inline-flex w-10 h-10 rounded-full items-center justify-center bg-slate-200 dark:bg-white/10 opacity-60 cursor-not-allowed" title="Nomor WA wali belum diisi di Data Siswa">' + IKON_WA + '</span>';
    var sapaan = !r.NamaWali ? 'Bapak/Ibu Wali' : (/^(bapak|ibu|bpk|bu|pak|ust|ustadz|ustadzah|h\.|hj\.)\b/i.test(String(r.NamaWali).trim()) ? r.NamaWali : 'Bapak/Ibu ' + r.NamaWali);
    var pesan = r.Sisa > 0
      ? "Assalamu'alaikum " + sapaan + ",\n\nKami dari " + _namaMadrasah + " menginformasikan status pembayaran " + jenis + " ananda *" + r.NamaLengkap + "* (kelas " + (r.NamaKelas || '-') + "):\n" +
        (rincian && rincian.length ? '• Belum dibayar: ' + rincian.join(', ') + '\n' : '') + '• Sisa tagihan: *' + rp(r.Sisa) + '*\n\nMohon dapat diselesaikan. Bila sudah membayar, abaikan pesan ini. Terima kasih.'
      : "Assalamu'alaikum " + sapaan + ",\n\nKami dari " + _namaMadrasah + " menginformasikan bahwa pembayaran " + jenis + " ananda *" + r.NamaLengkap + "* (kelas " + (r.NamaKelas || '-') + ") sudah *LUNAS*. Terima kasih atas kerja samanya.";
    return '<a href="https://wa.me/' + no + '?text=' + encodeURIComponent(pesan) + '" target="_blank" rel="noopener" class="inline-flex w-10 h-10 rounded-full items-center justify-center shadow-md hover:scale-105 transition" style="background:#25D366" title="WhatsApp wali ' + esc(r.NamaLengkap) + ' (' + esc(r.NoWAWali) + ')" aria-label="Kirim WhatsApp ke wali ' + esc(r.NamaLengkap) + '">' + IKON_WA + '</a>';
  }


  /* ==========================================================================
   * v1.13 CETAK KARTU PEMBAYARAN — per siswa (kartu) & per kelas (rekap), PDF/Excel
   * ========================================================================== */
  var _kb = { mode: 'siswa', kelas: '', q: '', st: '', tampil: 24 };
  var KODE_ST = { 'Lunas': 'L', 'Gratis': 'G', 'Belum Lunas': 'S', 'Menunggu Verifikasi': 'M', 'Belum Bayar': 'B', 'Terlambat': 'T' };
  function warnaSt(st) {
    return st === 'Lunas' || st === 'Gratis' ? ['#dcfce7', '#15803d'] : st === 'Menunggu Verifikasi' ? ['#e0f2fe', '#0369a1'] : st === 'Belum Lunas' ? ['#fef3c7', '#b45309'] : ['#fee2e2', '#b91c1c'];
  }
  function chipSt(st) { var w = warnaSt(st); return '<span class="inline-block px-2 py-0.5 rounded-full text-[10.5px] font-bold whitespace-nowrap" style="background:' + w[0] + ';color:' + w[1] + '">' + esc(st) + '</span>'; }
  function labelItem(i) { return i.periode ? labelBulanPanjang(i.periode) : ''; }
  function renderKartuBayar(body, sendiri) {
    var kelas = (App.bootData && App.bootData.kelas) || [];
    body.innerHTML = '<div class="flex flex-col gap-4">' +
      '<section class="sirfal-card p-5 flex flex-col gap-3">' +
        '<div class="flex flex-wrap items-center justify-between gap-3"><div class="flex items-center gap-3"><span class="w-11 h-11 rounded-2xl bg-light-primary text-white flex items-center justify-center"><span class="material-symbols-outlined">credit_card</span></span><div><h2 class="font-title font-bold text-lg leading-tight">Kartu Pembayaran Siswa</h2><p id="kb-info" class="text-xs text-slate-500">Memuat...</p></div></div>' +
          (sendiri ? '' : '<div class="inline-flex p-1 rounded-full bg-light-surface-low dark:bg-white/5">' + [['siswa', 'badge', 'Per Siswa'], ['kelas', 'table_chart', 'Per Kelas']].map(function (m) { return '<button type="button" data-kb-mode="' + m[0] + '" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold ' + (_kb.mode === m[0] ? 'bg-white dark:bg-dark-surface shadow text-light-primary' : 'text-slate-500') + '"><span class="material-symbols-outlined text-base">' + m[1] + '</span>' + m[2] + '</button>'; }).join('') + '</div>') +
        '</div>' +
        (sendiri ? '' : '<div class="flex flex-wrap items-center gap-2">' +
          '<select id="kb-kelas" class="' + INPUT + '"><option value="">Semua kelas</option>' + kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '"' + (_kb.kelas === k.KelasID ? ' selected' : '') + '>' + esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' +
          '<input id="kb-q" type="search" value="' + esc(_kb.q) + '" placeholder="Cari nama / NIS..." class="' + INPUT + ' min-w-[170px]">' +
          '<select id="kb-st" class="' + INPUT + '"><option value="">Semua status</option><option value="Lunas"' + (_kb.st === 'Lunas' ? ' selected' : '') + '>Lunas semua</option><option value="nunggak"' + (_kb.st === 'nunggak' ? ' selected' : '') + '>Masih ada tunggakan</option></select>' +
        '</div>') +
        '<div class="flex flex-wrap gap-2"><button type="button" id="kb-pdf" class="btn-pill btn-primary text-xs min-h-[38px] px-4"><span class="material-symbols-outlined text-base">picture_as_pdf</span><span id="kb-pdf-l">PDF Kartu</span></button>' +
          '<button type="button" id="kb-xlsx" class="btn-pill btn-mint text-xs min-h-[38px] px-4"><span class="material-symbols-outlined text-base">table_view</span>Excel</button></div>' +
      '</section>' +
      '<div id="kb-kartu" class="grid grid-cols-2 lg:grid-cols-4 gap-3"></div>' +
      '<div id="kb-isi"><div class="h-40 rounded-3xl bg-light-surface-low dark:bg-white/5 animate-pulse"></div></div></div>';
    if (sendiri) _kb.mode = 'siswa';
    var data = null;
    var saring = function () {
      var q = _kb.q.toLowerCase();
      return data.siswa.filter(function (x) { return (!_kb.kelas || x.KelasID === _kb.kelas) && (!q || (x.NamaLengkap + ' ' + x.NIS).toLowerCase().indexOf(q) > -1) && (!_kb.st || (_kb.st === 'Lunas' ? x.Status === 'Lunas' : x.Status !== 'Lunas')); });
    };
    var kolomRekap = function () {
      // kolom rekap: SPP per bulan + jenis non-bulanan
      var k = [];
      data.jenis.forEach(function (j) {
        if (j.bulanan) {
          var per = {}; data.siswa.forEach(function (x) { x.item.forEach(function (i) { if (i.kunci === j.kunci && i.periode) per[i.periode] = 1; }); });
          Object.keys(per).sort().forEach(function (pp) { k.push({ kunci: j.kunci, periode: pp, label: (j.kunci === 'SPP' ? '' : j.label + ' ') + labelBulan(pp) }); });
        } else k.push({ kunci: j.kunci, periode: '', label: j.label });
      });
      return k;
    };
    var cariItem = function (x, c) { return x.item.filter(function (i) { return i.kunci === c.kunci && (i.periode || '') === c.periode; })[0]; };
    function gambar() {
      var t = data.ringkasan, list = saring();
      document.getElementById('kb-info').textContent = 'Tahun ajaran ' + data.tahunAjaran + ' • ' + data.jenis.map(function (j) { return j.label; }).join(', ');
      var tf = list.reduce(function (a, x) { a.j += x.total.Jumlah; a.b += x.total.Terbayar; a.s += x.total.Sisa; a.l += x.Status === 'Lunas' ? 1 : 0; return a; }, { j: 0, b: 0, s: 0, l: 0 });
      document.getElementById('kb-kartu').innerHTML = kartuAngka('Total tagihan', rp(tf.j), '#0E7490', 'receipt_long') + kartuAngka('Sudah dibayar', rp(tf.b), '#14532D', 'savings') + kartuAngka('Sisa tunggakan', rp(tf.s), '#B91C1C', 'pending_actions') + kartuAngka('Lunas / menunggak', tf.l + ' / ' + (list.length - tf.l) + ' siswa', '#7C3AED', 'groups');
      document.getElementById('kb-pdf-l').textContent = _kb.mode === 'kelas' ? 'PDF Rekap per Kelas' : 'PDF Kartu (' + list.length + ' siswa)';
      void t;
      var isi = document.getElementById('kb-isi');
      if (!list.length) { isi.innerHTML = '<div class="sirfal-card p-10 text-center text-sm text-slate-400">Tidak ada data pembayaran pada filter ini.</div>'; return; }
      if (_kb.mode === 'kelas') {
        var kol = kolomRekap();
        var perKelas = {}; list.forEach(function (x) { (perKelas[x.NamaKelas || '-'] = perKelas[x.NamaKelas || '-'] || []).push(x); });
        isi.innerHTML = '<p class="text-[11px] text-slate-500 mb-2">' + Object.keys(KODE_ST).map(function (s) { var w = warnaSt(s); return '<span class="inline-flex items-center gap-1 mr-3"><b class="inline-flex w-5 h-5 rounded items-center justify-center text-[10px]" style="background:' + w[0] + ';color:' + w[1] + '">' + KODE_ST[s] + '</b>' + s + '</span>'; }).join('') + '</p>' +
          Object.keys(perKelas).sort(function (a, b) { return a.localeCompare(b, 'id', { numeric: true }); }).map(function (nk) {
            var rows = perKelas[nk];
            return '<section class="sirfal-card p-0 overflow-hidden mb-4"><div class="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-light-surface-low dark:bg-white/5"><h3 class="font-title font-bold">Kelas ' + esc(nk) + '</h3><span class="text-xs text-slate-500">' + rows.length + ' siswa • tunggakan ' + rp(rows.reduce(function (a, x) { return a + x.total.Sisa; }, 0)) + '</span></div>' +
              '<div class="overflow-x-auto"><table class="w-full text-xs" style="min-width:' + (360 + kol.length * 58) + 'px"><thead class="text-slate-500"><tr><th class="px-2 py-2 text-left sticky left-0 bg-white dark:bg-dark-surface">Nama</th>' + kol.map(function (c) { return '<th class="px-1 py-2 text-center whitespace-nowrap">' + esc(c.label) + '</th>'; }).join('') + '<th class="px-2 text-right">Sisa</th><th class="px-2">Status</th><th class="px-2">WA</th></tr></thead><tbody>' +
              rows.map(function (x) {
                return '<tr class="border-t border-slate-100 dark:border-white/5"><td class="px-2 py-1.5 sticky left-0 bg-white dark:bg-dark-surface"><b>' + esc(x.NamaLengkap) + '</b><br><span class="text-[10px] text-slate-400">' + esc(x.NIS) + '</span></td>' +
                  kol.map(function (c) { var i = cariItem(x, c); if (!i) return '<td class="text-center text-slate-300">–</td>'; var w = warnaSt(i.Status); return '<td class="text-center px-1"><span title="' + esc(i.jenis + ' ' + labelItem(i) + ': ' + i.Status + (i.Sisa ? ' (sisa ' + rp(i.Sisa) + ')' : '')) + '" class="inline-flex w-6 h-6 rounded-md items-center justify-center font-bold text-[10.5px]" style="background:' + w[0] + ';color:' + w[1] + '">' + (KODE_ST[i.Status] || '?') + '</span></td>'; }).join('') +
                  '<td class="px-2 text-right font-mono ' + (x.total.Sisa ? 'text-danger font-bold' : '') + '">' + rp(x.total.Sisa) + '</td><td class="px-2 text-center">' + chipSt(x.Status) + '</td><td class="px-2 py-1 text-center">' + tombolWa({ NoWAWali: x.NoWAWali, NamaWali: x.NamaWali, NamaLengkap: x.NamaLengkap, NamaKelas: x.NamaKelas, Sisa: x.total.Sisa }, 'sekolah', x.item.filter(function (i) { return i.Sisa > 0; }).map(function (i) { return i.jenis + (i.periode ? ' ' + labelBulanPanjang(i.periode) : ''); })) + '</td></tr>';
              }).join('') + '</tbody></table></div></section>';
          }).join('');
        return;
      }
      var tampil = list.slice(0, _kb.tampil);
      isi.innerHTML = '<div class="grid grid-cols-1 2xl:grid-cols-2 gap-4">' + tampil.map(function (x) {
        var w = warnaSt(x.Status);
        return '<article class="sirfal-card p-0 overflow-hidden flex flex-col">' +
          '<header class="px-4 py-3 flex items-center justify-between gap-3 text-white" style="background:linear-gradient(120deg,#14532D,#166534)"><div class="min-w-0"><p class="text-[10px] uppercase tracking-widest opacity-80">Kartu Pembayaran • ' + esc(data.tahunAjaran) + '</p><p class="font-title font-bold truncate">' + esc(x.NamaLengkap) + '</p><p class="text-[11px] opacity-90">NIS ' + esc(x.NIS || '-') + ' • Kelas ' + esc(x.NamaKelas || '-') + '</p></div>' +
            '<span class="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold" style="background:' + w[0] + ';color:' + w[1] + '">' + esc(x.Status) + '</span></header>' +
          '<div class="overflow-x-auto"><table class="w-full text-xs min-w-[560px]"><thead class="text-slate-500 bg-light-surface-low dark:bg-white/5"><tr><th class="text-left px-3 py-2">Jenis</th><th class="text-left px-2">Bulan</th><th class="text-right px-2">Nominal</th><th class="text-right px-2">Dibayar</th><th class="text-right px-2">Sisa</th><th class="px-2">Status</th></tr></thead><tbody>' +
            x.item.map(function (i) { return '<tr class="border-t border-slate-100 dark:border-white/5"><td class="px-3 py-1.5 font-semibold">' + esc(i.jenis) + '</td><td class="px-2 whitespace-nowrap">' + esc(labelItem(i) || '-') + '</td><td class="px-2 text-right font-mono whitespace-nowrap">' + rp(i.Jumlah) + '</td><td class="px-2 text-right font-mono whitespace-nowrap">' + rp(i.Terbayar) + '</td><td class="px-2 text-right font-mono whitespace-nowrap ' + (i.Sisa ? 'text-danger font-bold' : '') + '">' + rp(i.Sisa) + '</td><td class="px-2 text-center">' + chipSt(i.Status) + '</td></tr>'; }).join('') +
          '</tbody><tfoot class="font-bold bg-mint-surface/40"><tr><td class="px-3 py-2" colspan="2">Total</td><td class="px-2 text-right font-mono whitespace-nowrap">' + rp(x.total.Jumlah) + '</td><td class="px-2 text-right font-mono whitespace-nowrap">' + rp(x.total.Terbayar) + '</td><td class="px-2 text-right font-mono whitespace-nowrap ' + (x.total.Sisa ? 'text-danger' : '') + '">' + rp(x.total.Sisa) + '</td><td></td></tr></tfoot></table></div>' +
          '<footer class="mt-auto px-4 py-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-white/5">' + (sendiri ? '' : tombolWa({ NoWAWali: x.NoWAWali, NamaWali: x.NamaWali, NamaLengkap: x.NamaLengkap, NamaKelas: x.NamaKelas, Sisa: x.total.Sisa }, 'sekolah', x.item.filter(function (i) { return i.Sisa > 0; }).map(function (i) { return i.jenis + (i.periode ? ' ' + labelBulanPanjang(i.periode) : ''); }))) +
            '<button type="button" data-kb-satu="' + esc(x.SiswaID) + '" class="btn-pill btn-outline text-xs min-h-[38px] px-3.5"><span class="material-symbols-outlined text-base">picture_as_pdf</span>Cetak kartu</button></footer>' +
        '</article>';
      }).join('') + '</div>' + (list.length > tampil.length ? '<div class="flex justify-center mt-4"><button type="button" id="kb-lagi" class="btn-pill btn-outline text-sm">Tampilkan ' + Math.min(24, list.length - tampil.length) + ' lagi (' + (list.length - tampil.length) + ' tersisa)</button></div>' : '');
      isi.querySelectorAll('[data-kb-satu]').forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-kb-satu'); UI.withBusy(b, function () { return pdfKartu(data.siswa.filter(function (x) { return x.SiswaID === id; }), data); }); }; });
      var lg = document.getElementById('kb-lagi'); if (lg) lg.onclick = function () { _kb.tampil += 24; gambar(); };
    }
    body.querySelectorAll('[data-kb-mode]').forEach(function (b) { b.onclick = function () { _kb.mode = b.getAttribute('data-kb-mode'); renderKartuBayar(body, sendiri); }; });
    var ikat = function (id, k) { var e = document.getElementById(id); if (e) e.oninput = e.onchange = function () { _kb[k] = e.value; _kb.tampil = 24; if (data) gambar(); }; };
    ikat('kb-kelas', 'kelas'); ikat('kb-q', 'q'); ikat('kb-st', 'st');
    document.getElementById('kb-pdf').onclick = function () {
      if (!data) return; var list = saring(); if (!list.length) { UI.toast('Tidak ada data.', 'warning'); return; }
      var btn = this; UI.withBusy(btn, function () { return _kb.mode === 'kelas' ? pdfRekapKelas(list, data, kolomRekap(), cariItem) : pdfKartu(list, data); });
    };
    document.getElementById('kb-xlsx').onclick = function () {
      if (!data) return; var list = saring(); if (!list.length) { UI.toast('Tidak ada data.', 'warning'); return; }
      if (_kb.mode === 'kelas') {
        var kol = kolomRekap();
        Exporter.exportExcel('rekap-kartu-pembayaran-' + data.tahunAjaran.replace('/', '-'), 'Rekap', list.map(function (x, n) {
          var o = { No: n + 1, NIS: x.NIS, Nama: x.NamaLengkap, Kelas: x.NamaKelas };
          kol.forEach(function (c, ci) { var i = cariItem(x, c); o['k' + ci] = i ? (i.Status === 'Lunas' || i.Status === 'Gratis' ? i.Status : i.Status + (i.Sisa ? ' (' + rp(i.Sisa) + ')' : '')) : '-'; });
          o.Tagihan = x.total.Jumlah; o.Dibayar = x.total.Terbayar; o.Sisa = x.total.Sisa; o.Status = x.Status; return o;
        }), [{ key: 'No', label: 'No' }, { key: 'NIS', label: 'NIS' }, { key: 'Nama', label: 'Nama Siswa' }, { key: 'Kelas', label: 'Kelas' }].concat(kol.map(function (c, ci) { return { key: 'k' + ci, label: c.label }; })).concat([{ key: 'Tagihan', label: 'Total Tagihan' }, { key: 'Dibayar', label: 'Dibayar' }, { key: 'Sisa', label: 'Sisa' }, { key: 'Status', label: 'Status' }]));
      } else {
        var baris = []; list.forEach(function (x) { x.item.forEach(function (i) { baris.push({ NIS: x.NIS, Nama: x.NamaLengkap, Kelas: x.NamaKelas, Jenis: i.jenis, Bulan: labelItem(i), Nominal: i.Jumlah, Dibayar: i.Terbayar, Sisa: i.Sisa, Status: i.Status }); }); });
        Exporter.exportExcel('kartu-pembayaran-' + data.tahunAjaran.replace('/', '-'), 'Rincian', baris.map(function (b, n) { return Object.assign({ No: n + 1 }, b); }), ['No', 'NIS', 'Nama', 'Kelas', 'Jenis', 'Bulan', 'Nominal', 'Dibayar', 'Sisa', 'Status'].map(function (k) { return { key: k, label: k === 'Nama' ? 'Nama Siswa' : k }; }));
      }
    };
    API.call('bayar.kartu', {}, { force: true }).then(function (r) {
      if (!r.success) { document.getElementById('kb-isi').innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc(r.message) + '</div>'; return; }
      data = r.data; gambar();
    });
  }
  function hexRgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  /** PDF kartu: satu halaman per siswa (rincian semua pembayaran + kolom paraf + TTD) */
  async function pdfKartu(list, data) {
    var kop = await Exporter.ambilKop(), doc = null;
    for (var n = 0; n < list.length; n++) {
      var x = list[n];
      doc = await Exporter.pdfResmi({ judul: 'Kartu Pembayaran Siswa', sub: 'Tahun Ajaran ' + data.tahunAjaran, kembalikanDoc: true, lanjutDoc: doc || undefined, kop: kop, tempatTtd: 'kecamatan',
        info: [['Nama Siswa', ': ' + x.NamaLengkap, 'Kelas', ': ' + (x.NamaKelas || '-')], ['NIS', ': ' + (x.NIS || '-'), 'Status', ': ' + x.Status.toUpperCase()]],
        kolom: [{ key: 'no', label: 'No', w: 9, align: 'center' }, { key: 'jenis', label: 'Jenis Pembayaran', w: 36 }, { key: 'bulan', label: 'Bulan', w: 30 }, { key: 'nom', label: 'Nominal', w: 25, align: 'right' }, { key: 'byr', label: 'Dibayar', w: 25, align: 'right' }, { key: 'sisa', label: 'Sisa', w: 23, align: 'right' }, { key: 'st', label: 'Status', align: 'center' }, { key: 'paraf', label: 'Paraf', w: 16 }],
        rows: x.item.map(function (i, k) { return { no: k + 1, jenis: i.jenis, bulan: labelItem(i) || '-', nom: rp(i.Jumlah), byr: rp(i.Terbayar), sisa: rp(i.Sisa), st: i.Status, paraf: '' }; }),
        foot: { jenis: 'TOTAL', nom: rp(x.total.Jumlah), byr: rp(x.total.Terbayar), sisa: rp(x.total.Sisa) },
        tabel: { theme: 'grid', styles: { fontSize: 8.5, cellPadding: 1.5, lineColor: [203, 213, 225], lineWidth: 0.15 }, didParseCell: function (d) { if (d.section === 'body' && d.column.index === 6) { var w = warnaSt(String(d.cell.raw)); d.cell.styles.fillColor = hexRgb(w[0]); d.cell.styles.textColor = hexRgb(w[1]); d.cell.styles.fontStyle = 'bold'; } } },
        ttd: { kiri: { atas: 'Mengetahui,', jabatan: 'Kepala Madrasah' }, kanan: { jabatan: 'Bendahara Madrasah', nama: kop.bendahara, nip: kop.nipBendahara } } });
      if (!doc) return;
    }
    var nm = list.length === 1 ? 'kartu-pembayaran-' + String(list[0].NamaLengkap).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) : 'kartu-pembayaran-' + (list.length) + '-siswa';
    Exporter.simpanPdf(doc, 'Kartu Pembayaran', nm);
  }
  /** PDF rekap per kelas: satu bagian per kelas (landscape), kode status berwarna + TTD */
  async function pdfRekapKelas(list, data, kol, cariItem) {
    var kop = await Exporter.ambilKop(), doc = null, perKelas = {};
    list.forEach(function (x) { (perKelas[x.KelasID || x.NamaKelas] = perKelas[x.KelasID || x.NamaKelas] || []).push(x); });
    var urut = Object.keys(perKelas).sort(function (a, b) { return String(perKelas[a][0].NamaKelas).localeCompare(String(perKelas[b][0].NamaKelas), 'id', { numeric: true }); });
    for (var g = 0; g < urut.length; g++) {
      var rows = perKelas[urut[g]], nk = rows[0].NamaKelas;
      var kolom = [{ key: 'no', label: 'No', w: 8, align: 'center' }, { key: 'nama', label: 'Nama Siswa', w: 42 }].concat(kol.map(function (c, ci) { return { key: 'k' + ci, label: c.label, align: 'center' }; })).concat([{ key: 'sisa', label: 'Sisa', w: 22, align: 'right' }, { key: 'st', label: 'Status', w: 20, align: 'center' }]);
      var tot = rows.reduce(function (a, x) { return a + x.total.Sisa; }, 0);
      doc = await Exporter.pdfResmi({ judul: 'Rekap Status Pembayaran', sub: 'Kelas ' + nk + ' • Tahun Ajaran ' + data.tahunAjaran + ' • L=Lunas, S=Sebagian, B=Belum bayar, T=Terlambat, M=Menunggu verifikasi, G=Gratis', landscape: true, kembalikanDoc: true, lanjutDoc: doc || undefined, kop: kop, tempatTtd: 'kecamatan',
        kolom: kolom,
        rows: rows.map(function (x, n) { var o = { no: n + 1, nama: x.NamaLengkap, sisa: rp(x.total.Sisa), st: x.Status }; kol.forEach(function (c, ci) { var i = cariItem(x, c); o['k' + ci] = i ? (KODE_ST[i.Status] || '?') : '-'; }); return o; }),
        foot: { nama: 'TOTAL TUNGGAKAN', sisa: rp(tot) },
        tabel: { theme: 'grid', styles: { fontSize: kol.length > 14 ? 6.8 : 7.5, cellPadding: 1.2, lineColor: [203, 213, 225], lineWidth: 0.15, halign: 'center' }, headStyles: { fillColor: [20, 83, 45], textColor: 255, fontSize: kol.length > 14 ? 6.3 : 7, halign: 'center', valign: 'middle' },
          didParseCell: function (d) {
            if (d.section !== 'body') return;
            var nmK = d.column.index - 2;
            if (nmK >= 0 && nmK < kol.length) { var kodeKe = {}; Object.keys(KODE_ST).forEach(function (s) { kodeKe[KODE_ST[s]] = s; }); var st = kodeKe[String(d.cell.raw)]; if (st) { var w = warnaSt(st); d.cell.styles.fillColor = hexRgb(w[0]); d.cell.styles.textColor = hexRgb(w[1]); d.cell.styles.fontStyle = 'bold'; } }
            if (d.column.index === 1) d.cell.styles.halign = 'left';
            if (d.column.index === kol.length + 3) { var w2 = warnaSt(String(d.cell.raw)); d.cell.styles.textColor = hexRgb(w2[1]); d.cell.styles.fontStyle = 'bold'; }
          } },
        ttd: { kiri: { atas: 'Mengetahui,', jabatan: 'Kepala Madrasah' }, kanan: { jabatan: 'Bendahara Madrasah', nama: kop.bendahara, nip: kop.nipBendahara } } });
      if (!doc) return;
    }
    Exporter.simpanPdf(doc, 'Rekap Pembayaran', 'rekap-pembayaran-per-kelas-' + data.tahunAjaran.replace('/', '-'));
  }

  function renderTabJenis(el, canManage, d, kunci) {
    var kelas = (App.bootData && App.bootData.kelas) || [];
    el.innerHTML =
      '<div class="flex flex-col gap-4">' +
        '<div id="pj-kartu" class="grid grid-cols-2 lg:grid-cols-4 gap-3"></div>' +
        '<section class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-end justify-between gap-2"><div id="pj-judul"></div>' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<input id="pj-q" type="search" placeholder="Cari nama / NIS..." class="' + INPUT + ' min-w-[160px]">' +
              '<select id="pj-kelas" class="' + INPUT + '"><option value="">Semua kelas</option>' + kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '">' + esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' +
              '<select id="pj-status" class="' + INPUT + '">' + opsi(['Lunas', 'Belum Lunas', 'Belum Bayar', 'Menunggu Verifikasi'], '', 'Semua status') + '</select>' +
              '<button type="button" id="pj-xlsx" class="btn-pill btn-mint text-xs min-h-[38px] px-3">Excel</button><button type="button" id="pj-pdf" class="btn-pill btn-outline text-xs min-h-[38px] px-3">PDF</button>' +
            '</div></div>' +
          '<div id="pj-tbl" class="text-sm text-slate-500">Memuat...</div>' +
        '</section>' +
      '</div>';
    var data = null;
    function tersaring() {
      var q = document.getElementById('pj-q').value.trim().toLowerCase(), kls = document.getElementById('pj-kelas').value, st = document.getElementById('pj-status').value;
      return data.rows.filter(function (r) {
        if (kls && r.KelasID !== kls) return false;
        if (st && r.Status !== st) return false;
        return !q || (r.NamaLengkap + ' ' + r.NIS).toLowerCase().indexOf(q) > -1;
      });
    }
    var kolomExp = [
      { key: 'No', label: 'No', align: 'center', w: 9 }, { key: 'NIS', label: 'NIS' }, { key: 'NamaLengkap', label: 'Nama Siswa' }, { key: 'NamaKelas', label: 'Kelas' },
      { key: 'Nominal', label: 'Nominal', align: 'right' }, { key: 'Dibayar', label: 'Dibayar', align: 'right' }, { key: 'SisaRp', label: 'Sisa', align: 'right' }, { key: 'Status', label: 'Status' }
    ];
    function barisExp(rows) { return rows.map(function (r, i) { return { No: i + 1, NIS: r.NIS, NamaLengkap: r.NamaLengkap, NamaKelas: r.NamaKelas, Nominal: rp(r.Jumlah), Dibayar: rp(r.Terbayar), SisaRp: rp(r.Sisa), Status: r.Status }; }); }
    function gambar() {
      var j = data.jenis, t = data.ringkasan;
      document.getElementById('pj-judul').innerHTML = '<h3 class="font-title font-bold text-base">' + esc(j.label) + ' ' + esc(data.tahunAjaran) + '</h3><p class="text-xs text-slate-500">Nominal <b>' + rp(j.nominal) + '</b> • ' + esc(labelSasaran(j, _jenisCache && _jenisCache.tingkatAkhir)) + ' • boleh dicicil</p>';
      document.getElementById('pj-kartu').innerHTML =
        kartuAngka('Target', rp(t.target), '#0E7490', 'flag') + kartuAngka('Terkumpul', rp(t.terkumpul), '#14532D', 'savings') +
        kartuAngka('Sisa tunggakan', rp(t.sisa), '#B91C1C', 'pending_actions') + kartuAngka('Lunas / Sebagian / Belum', t.lunas + ' / ' + t.sebagian + ' / ' + t.belum, '#7C3AED', 'groups');
      var rows = tersaring();
      var el2 = document.getElementById('pj-tbl');
      el2.innerHTML = UI.responsiveTable(rows, [
        { key: 'NIS', label: 'NIS', mono: true }, { key: 'NamaLengkap', label: 'Nama Siswa', bold: true }, { key: 'NamaKelas', label: 'Kelas' },
        { key: 'Jumlah', label: 'Nominal', mono: true, render: function (r) { return rp(r.Jumlah) + (r.Potongan ? ' <span class="text-[10px] text-slate-400" title="Beasiswa / potongan">(−' + rp(r.Potongan) + ')</span>' : ''); } },
        { key: 'Terbayar', label: 'Dibayar', mono: true, render: function (r) { return rp(r.Terbayar); } },
        { key: 'Sisa', label: 'Sisa', mono: true, render: function (r) { return r.Sisa ? '<b class="text-danger">' + rp(r.Sisa) + '</b>' : rp(0); } },
        { key: 'Status', label: 'Status', render: function (r) { return badgeStatus(r.Status); } },
        { key: '_wa', label: 'WhatsApp', render: function (r) { return tombolWa(r, j.label, []); } },
        { key: '_a', label: 'Aksi', render: function (r) {
          var b = '<span class="inline-flex flex-wrap gap-1">';
          if (canManage && r.TagihanID && r.Sisa > 0 && r.Status !== 'Menunggu Verifikasi') b += '<button type="button" data-bayar="' + esc(r.SiswaID) + '" class="px-2.5 py-1 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-slate-900 text-[11px] font-semibold">Bayar</button>';
          if (r.Terbayar > 0) b += '<button type="button" data-riw="' + esc(r.SiswaID) + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-[11px] font-semibold">Riwayat</button>';
          return b + '</span>';
        } }
      ], { limit: 600 });
      el2.querySelectorAll('[data-bayar]').forEach(function (b) { b.onclick = function () { formBayarCicil(rowOf(b.getAttribute('data-bayar')), j, muat); }; });
      el2.querySelectorAll('[data-riw]').forEach(function (b) { b.onclick = function () { var r = rowOf(b.getAttribute('data-riw')); riwayatSiswa(r, j.label, canManage, muat); }; });
    }
    function rowOf(id) { return data.rows.filter(function (r) { return r.SiswaID === id; })[0]; }
    function muat() {
      API.call('bayar.jenisData', { kunci: kunci }).then(function (res) {
        if (!res.success) { document.getElementById('pj-tbl').innerHTML = '<p class="text-danger">' + esc(res.message) + '</p>'; return; }
        data = res.data; gambar();
      });
    }
    ['pj-q', 'pj-kelas', 'pj-status'].forEach(function (id) { var x = document.getElementById(id); x.oninput = function () { if (data) gambar(); }; x.onchange = x.oninput; });
    document.getElementById('pj-xlsx').onclick = function () { if (data) Exporter.exportExcel('pembayaran-' + data.jenis.label.replace(/\s+/g, '-') + '-' + data.tahunAjaran.replace('/', '-'), data.jenis.label, barisExp(tersaring()), kolomExp); };
    document.getElementById('pj-pdf').onclick = function () {
      if (!data) return;
      var rows = tersaring(), t = rows.reduce(function (a, r) { a.j += r.Jumlah; a.b += r.Terbayar; a.s += r.Sisa; return a; }, { j: 0, b: 0, s: 0 });
      UI.withBusy(this, function () {
        return Exporter.pdfResmi({ judul: 'Rekap Pembayaran ' + data.jenis.label, sub: 'Tahun Ajaran ' + data.tahunAjaran + ' • Nominal ' + rp(data.jenis.nominal) + ' • ' + rows.length + ' siswa',
          kolom: kolomExp, rows: barisExp(rows), foot: { NamaLengkap: 'JUMLAH', Nominal: rp(t.j), Dibayar: rp(t.b), SisaRp: rp(t.s) },
          ringkasan: [['Lunas', String(rows.filter(function (r) { return r.Sisa === 0 && r.Jumlah > 0; }).length) + ' siswa'], ['Belum lunas / belum bayar', String(rows.filter(function (r) { return r.Sisa > 0; }).length) + ' siswa']],
          namaFile: 'Rekap-' + data.jenis.label.replace(/\s+/g, '-') + '-' + data.tahunAjaran.replace('/', '-') });
      });
    };
    muat();
  }

  /** Form bayar / cicil satu tagihan jenis non-SPP */
  function formBayarCicil(r, j, onDone) {
    UI.openModal('Bayar ' + j.label,
      '<form id="f-cicil" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        '<div class="sm:col-span-2 p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 text-sm"><b>' + esc(r.NamaLengkap) + '</b> • ' + esc(r.NamaKelas) + ' • NIS ' + esc(r.NIS) +
          '<div class="grid grid-cols-3 gap-2 mt-2 text-xs"><div>Nominal<br><b>' + rp(r.Jumlah) + '</b></div><div>Sudah dibayar<br><b>' + rp(r.Terbayar) + '</b></div><div>Sisa<br><b class="text-danger">' + rp(r.Sisa) + '</b></div></div></div>' +
        field('Jumlah dibayar (Rp) *', '<div class="flex gap-2"><input name="jumlah" type="number" min="1" max="' + r.Sisa + '" required value="' + r.Sisa + '" class="' + INPUT + ' flex-1"><button type="button" id="cc-lunas" class="btn-pill btn-outline text-[11px] px-3">Lunasi</button></div>') +
        field('Tanggal bayar', '<input name="tanggalBayar" type="date" max="' + hariIni() + '" value="' + hariIni() + '" class="' + INPUT + '">') +
        field('Metode', '<select name="metode" class="' + INPUT + '">' + opsi(METODE, 'Tunai Loket') + '</select>') +
        field('Catatan', '<input name="catatan" placeholder="opsional" class="' + INPUT + '">') +
        '<p id="cc-info" class="sm:col-span-2 text-[11px] text-slate-500">Isi kurang dari sisa untuk mencatat cicilan. Kwitansi & buku kas (sumber: ' + esc(j.label) + ') otomatis.</p>' +
        '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Pembayaran</button></div>' +
      '</form>');
    var f = document.getElementById('f-cicil');
    document.getElementById('cc-lunas').onclick = function () { f.jumlah.value = r.Sisa; };
    f.jumlah.oninput = function () { var v = Number(f.jumlah.value); document.getElementById('cc-info').innerHTML = v > 0 && v < r.Sisa ? 'Cicilan — sisa setelah ini <b>' + rp(r.Sisa - v) + '</b>.' : (v === r.Sisa ? 'Pelunasan.' : 'Jumlah maksimal ' + rp(r.Sisa) + '.'); };
    f.onsubmit = function (e) {
      e.preventDefault();
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('bayar.catat', { SiswaID: r.SiswaID, items: [{ TagihanID: r.TagihanID, jumlah: f.jumlah.value }], tanggalBayar: f.tanggalBayar.value, metode: f.metode.value, catatan: f.catatan.value });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); tawarKwitansi(res.data.noKwitansi); onDone(); }
      });
    };
  }

  function tawarKwitansi(noKw) {
    UI.toast('Kwitansi ' + noKw + ' siap.', 'success');
    var t = document.createElement('div');
    t.className = 'fixed bottom-5 right-5 z-[80] sirfal-card p-3 flex items-center gap-3 text-sm shadow-lg';
    t.innerHTML = '<span>Kwitansi <b class="font-mono">' + esc(noKw) + '</b></span><button type="button" class="btn-pill btn-primary text-xs">Cetak</button><button type="button" class="text-slate-400 text-lg leading-none">×</button>';
    document.body.appendChild(t);
    var tombol = t.querySelectorAll('button');
    tombol[0].onclick = function () { cetakKwitansi(noKw, tombol[0]); };
    tombol[1].onclick = function () { t.remove(); };
    setTimeout(function () { if (t.parentNode) t.remove(); }, 15000);
  }

  /** Riwayat pembayaran satu siswa untuk satu jenis (+ edit / hapus) */
  function riwayatSiswa(r, kategori, canManage, onDone) {
    UI.openModal('Riwayat ' + kategori + ' — ' + r.NamaLengkap, '<div id="rw-siswa" class="text-sm text-slate-500">Memuat...</div>');
    API.call('bayar.list', { siswaId: r.SiswaID, kategori: kategori }).then(function (res) {
      var el = document.getElementById('rw-siswa');
      if (!el) return;
      if (!res.success) { el.innerHTML = '<p class="text-danger">' + esc(res.message) + '</p>'; return; }
      var rows = res.data;
      el.innerHTML = UI.responsiveTable(rows, kolomBayar(canManage)) || '<p>Belum ada pembayaran.</p>';
      pasangAksiBayar(el, rows, canManage, function () { UI.closeModal(); onDone(); });
    });
  }

  /* ---------- Tab SPP ---------- */
  function renderTabSpp(el, canManage, d) {
    var j = d.jenis.filter(function (x) { return x.kunci === 'SPP'; })[0];
    var kelas = (App.bootData && App.bootData.kelas) || [];
    el.innerHTML =
      '<div class="flex flex-col gap-4">' +
        '<div id="sp-kartu" class="grid grid-cols-2 lg:grid-cols-4 gap-3"></div>' +
        '<section class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><div><h3 class="font-title font-bold text-base">Bulan Aktif SPP ' + esc(d.tahunAjaran) + '</h3>' +
            '<p class="text-xs text-slate-500">Centang bulan yang ditagihkan → tagihan SPP bulan itu terbit untuk semua siswa aktif (' + rp(j.nominal) + '/bulan' + (j.pakaiTarifSiswa ? '; siswa bertarif SPP khusus memakai tarifnya' : ' untuk semua siswa, sesuai Pengaturan') + '). Lepas centang → tagihan yang belum dibayar ditarik.</p></div>' +
            (canManage ? '<div class="flex gap-2"><button type="button" id="sp-sinkron" class="btn-pill btn-outline text-xs" title="Terbitkan untuk siswa baru">Sinkronkan siswa baru</button><button type="button" id="sp-simpan" class="btn-pill btn-primary text-xs">Simpan Bulan Aktif</button></div>' : '') + '</div>' +
          '<div class="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2">' + d.periode.map(function (per) {
            var on = j.bulanAktif.indexOf(per) > -1;
            return '<label class="flex flex-col items-center gap-1 p-2 rounded-2xl border ' + (on ? 'border-light-primary bg-mint-surface/40' : 'border-slate-200 dark:border-white/10') + ' cursor-pointer text-xs font-semibold">' +
              '<input type="checkbox" class="sp-bln rounded" value="' + per + '" ' + (on ? 'checked' : '') + (canManage ? '' : ' disabled') + '>' + labelBulan(per) + '</label>';
          }).join('') + '</div>' +
        '</section>' +
        '<section class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-end justify-between gap-2"><h3 class="font-title font-bold text-base">Status SPP per Siswa</h3>' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<input id="sp-q" type="search" placeholder="Cari nama / NIS..." class="' + INPUT + ' min-w-[160px]">' +
              '<select id="sp-kelas" class="' + INPUT + '"><option value="">Semua kelas</option>' + kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '">' + esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' +
              '<select id="sp-st" class="' + INPUT + '"><option value="">Semua</option><option value="nunggak">Masih menunggak</option><option value="lunas">Lunas semua</option></select>' +
              '<button type="button" id="sp-xlsx" class="btn-pill btn-mint text-xs min-h-[38px] px-3">Excel</button><button type="button" id="sp-pdf" class="btn-pill btn-outline text-xs min-h-[38px] px-3">PDF</button>' +
            '</div></div>' +
          '<p class="text-[11px] text-slate-500"><span class="text-emerald-700 font-bold">✓</span> lunas • <span class="text-danger font-bold">●</span> belum dibayar • <span class="text-info font-bold">◐</span> menunggu verifikasi • – tidak ditagih</p>' +
          '<div id="sp-tbl" class="text-sm text-slate-500">Memuat...</div>' +
        '</section>' +
      '</div>';
    var data = null;
    if (canManage) {
      document.getElementById('sp-simpan').onclick = function () {
        var pilih = Array.prototype.map.call(el.querySelectorAll('.sp-bln:checked'), function (c) { return c.value; });
        var lepas = j.bulanAktif.filter(function (x) { return pilih.indexOf(x) < 0; });
        if (lepas.length && !confirm('Lepas centang ' + lepas.map(labelBulan).join(', ') + '?\nTagihan SPP bulan tsb yang BELUM dibayar akan ditarik.')) return;
        var btn = this;
        UI.withBusy(btn, async function () {
          var res = await API.call('bayar.sppBulan', { periodes: pilih });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { j.bulanAktif = pilih; renderTabSpp(el, canManage, d); }
        });
      };
      document.getElementById('sp-sinkron').onclick = function () {
        var btn = this;
        UI.withBusy(btn, async function () { var res = await API.call('bayar.jenisSinkron', { kunci: 'SPP' }); UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) muat(); });
      };
    }
    var bulanTampil = function () { return d.periode.filter(function (p) { return j.bulanAktif.indexOf(p) > -1 || (data && data.rows.some(function (r) { return r.bulan && r.bulan[p]; })); }); };
    function tersaring() {
      var q = document.getElementById('sp-q').value.trim().toLowerCase(), kls = document.getElementById('sp-kelas').value, st = document.getElementById('sp-st').value;
      return data.rows.filter(function (r) {
        if (kls && r.KelasID !== kls) return false;
        if (st === 'nunggak' && !r.Sisa) return false;
        if (st === 'lunas' && (r.Sisa || !r.Jumlah)) return false;
        return !q || (r.NamaLengkap + ' ' + r.NIS).toLowerCase().indexOf(q) > -1;
      });
    }
    function sel(b) {
      if (!b) return '<span class="text-slate-300">–</span>';
      if (b.Status === 'Lunas' || b.Status === 'Gratis') return '<span class="text-emerald-700 dark:text-emerald-400 font-bold" title="Lunas">✓</span>';
      if (b.Status === 'Menunggu Verifikasi') return '<span class="text-info font-bold" title="Menunggu verifikasi">◐</span>';
      return '<span class="' + (b.Status === 'Terlambat' ? 'text-danger' : 'text-amber-600') + ' font-bold" title="' + esc(b.Status) + ' ' + rp(b.Jumlah) + '">●</span>';
    }
    function gambar() {
      var t = data.ringkasan;
      document.getElementById('sp-kartu').innerHTML = kartuAngka('Target ' + j.bulanAktif.length + ' bulan', rp(t.target), '#0E7490', 'flag') + kartuAngka('Terkumpul', rp(t.terkumpul), '#14532D', 'savings') +
        kartuAngka('Tunggakan', rp(t.sisa), '#B91C1C', 'pending_actions') + kartuAngka('Lunas semua / menunggak', t.lunas + ' / ' + (t.belum + t.sebagian), '#7C3AED', 'groups');
      var bln = bulanTampil();
      var cols = [{ key: 'NIS', label: 'NIS', mono: true }, { key: 'NamaLengkap', label: 'Nama Siswa', bold: true }, { key: 'NamaKelas', label: 'Kelas' }]
        .concat(bln.map(function (p) { return { key: 'b' + p, label: labelBulan(p), render: function (r) { return sel(r.bulan[p]); } }; }))
        .concat([{ key: 'Sisa', label: 'Tunggakan', mono: true, render: function (r) { return r.Sisa ? '<b class="text-danger">' + rp(r.Sisa) + '</b>' : rp(0); } },
          { key: '_wa', label: 'WhatsApp', render: function (r) { return tombolWa(r, 'SPP', Object.keys(r.bulan || {}).sort().filter(function (p) { var x = r.bulan[p]; return x && x.Status !== 'Lunas' && x.Status !== 'Gratis'; }).map(labelBulanPanjang)); } },
          { key: '_a', label: 'Aksi', render: function (r) {
            var b = '<span class="inline-flex gap-1">';
            if (canManage && Object.keys(r.bulan).some(function (p) { var x = r.bulan[p]; return x.Status === 'Belum Bayar' || x.Status === 'Terlambat'; })) b += '<button type="button" data-spp="' + esc(r.SiswaID) + '" class="px-2.5 py-1 rounded-full bg-light-primary text-white dark:bg-dark-primary dark:text-slate-900 text-[11px] font-semibold">Bayar</button>';
            if (r.Terbayar > 0) b += '<button type="button" data-riw="' + esc(r.SiswaID) + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-[11px] font-semibold">Riwayat</button>';
            return b + '</span>';
          } }]);
      var el2 = document.getElementById('sp-tbl');
      el2.innerHTML = UI.responsiveTable(tersaring(), cols, { limit: 600 });
      el2.querySelectorAll('[data-spp]').forEach(function (b) { b.onclick = function () { formBayarSpp(rowOf(b.getAttribute('data-spp')), muat); }; });
      el2.querySelectorAll('[data-riw]').forEach(function (b) { b.onclick = function () { riwayatSiswa(rowOf(b.getAttribute('data-riw')), 'SPP', canManage, muat); }; });
    }
    function rowOf(id) { return data.rows.filter(function (r) { return r.SiswaID === id; })[0]; }
    function barisExp(rows) {
      var bln = bulanTampil();
      return rows.map(function (r, i) {
        var o = { No: i + 1, NIS: r.NIS, NamaLengkap: r.NamaLengkap, NamaKelas: r.NamaKelas, Sisa: rp(r.Sisa) };
        bln.forEach(function (p) { var b = r.bulan[p]; o['b' + p] = !b ? '-' : (b.Status === 'Lunas' || b.Status === 'Gratis' ? 'Lunas' : (b.Status === 'Menunggu Verifikasi' ? 'Menunggu' : 'Belum')); });
        return o;
      });
    }
    function kolomExp() { return [{ key: 'No', label: 'No', align: 'center', w: 8 }, { key: 'NIS', label: 'NIS' }, { key: 'NamaLengkap', label: 'Nama Siswa' }, { key: 'NamaKelas', label: 'Kelas' }].concat(bulanTampil().map(function (p) { return { key: 'b' + p, label: labelBulan(p), align: 'center' }; })).concat([{ key: 'Sisa', label: 'Tunggakan', align: 'right' }]); }
    function muat() {
      API.call('bayar.jenisData', { kunci: 'SPP' }).then(function (res) {
        if (!res.success) { document.getElementById('sp-tbl').innerHTML = '<p class="text-danger">' + esc(res.message) + '</p>'; return; }
        data = res.data; gambar();
      });
    }
    ['sp-q', 'sp-kelas', 'sp-st'].forEach(function (id) { var x = document.getElementById(id); x.oninput = function () { if (data) gambar(); }; x.onchange = x.oninput; });
    document.getElementById('sp-xlsx').onclick = function () { if (data) Exporter.exportExcel('pembayaran-SPP-' + d.tahunAjaran.replace('/', '-'), 'SPP', barisExp(tersaring()), kolomExp()); };
    document.getElementById('sp-pdf').onclick = function () {
      if (!data) return;
      var rows = tersaring();
      UI.withBusy(this, function () {
        return Exporter.pdfResmi({ judul: 'Rekap Pembayaran SPP', sub: 'Tahun Ajaran ' + d.tahunAjaran + ' • ' + j.bulanAktif.length + ' bulan aktif • ' + rows.length + ' siswa', kolom: kolomExp(), rows: barisExp(rows),
          ringkasan: [['Target', rp(data.ringkasan.target)], ['Terkumpul', rp(data.ringkasan.terkumpul)], ['Tunggakan', rp(data.ringkasan.sisa)]], landscape: true,
          namaFile: 'Rekap-SPP-' + d.tahunAjaran.replace('/', '-') });
      });
    };
    muat();
  }

  /** Bayar SPP: pilih bulan yang dibayar (penuh per bulan) */
  function formBayarSpp(r, onDone) {
    var belum = Object.keys(r.bulan).sort().filter(function (p) { var b = r.bulan[p]; return b.Status === 'Belum Bayar' || b.Status === 'Terlambat'; });
    UI.openModal('Bayar SPP — ' + r.NamaLengkap,
      '<form id="f-spp" class="flex flex-col gap-3">' +
        '<p class="text-xs text-slate-500">' + esc(r.NamaKelas) + ' • NIS ' + esc(r.NIS) + '. Centang bulan yang dibayar:</p>' +
        '<div class="grid grid-cols-3 sm:grid-cols-4 gap-2">' + belum.map(function (p, i) {
          var b = r.bulan[p];
          return '<label class="flex flex-col gap-0.5 p-2 rounded-2xl border border-slate-200 dark:border-white/10 text-xs cursor-pointer"><span class="flex items-center gap-1.5"><input type="checkbox" class="spp-cek rounded" value="' + esc(b.TagihanID) + '" data-nom="' + b.Jumlah + '" ' + (i === 0 ? 'checked' : '') + '><b>' + labelBulan(p) + '</b></span>' +
            '<span class="font-mono ' + (b.Status === 'Terlambat' ? 'text-danger' : '') + '">' + rp(b.Jumlah) + '</span></label>';
        }).join('') + '</div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
          field('Tanggal bayar', '<input name="tanggalBayar" type="date" max="' + hariIni() + '" value="' + hariIni() + '" class="' + INPUT + '">') +
          field('Metode', '<select name="metode" class="' + INPUT + '">' + opsi(METODE, 'Tunai Loket') + '</select>') +
          field('Catatan', '<input name="catatan" class="' + INPUT + '">') +
        '</div>' +
        '<div class="flex flex-wrap items-center justify-between gap-2"><p class="text-sm">Total: <b id="spp-total" class="font-mono"></b></p>' +
          '<div class="flex gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Proses Pembayaran</button></div></div>' +
      '</form>');
    var f = document.getElementById('f-spp');
    var hitung = function () { var t = 0; f.querySelectorAll('.spp-cek:checked').forEach(function (c) { t += Number(c.getAttribute('data-nom')); }); document.getElementById('spp-total').textContent = rp(t); };
    f.querySelectorAll('.spp-cek').forEach(function (c) { c.onchange = hitung; }); hitung();
    f.onsubmit = function (e) {
      e.preventDefault();
      var items = Array.prototype.map.call(f.querySelectorAll('.spp-cek:checked'), function (c) { return { TagihanID: c.value }; });
      if (!items.length) { UI.toast('Centang minimal satu bulan.', 'warning'); return; }
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('bayar.catat', { SiswaID: r.SiswaID, items: items, tanggalBayar: f.tanggalBayar.value, metode: f.metode.value, catatan: f.catatan.value });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); tawarKwitansi(res.data.noKwitansi); onDone(); }
      });
    };
  }

  /* ---------- Kolom & aksi daftar pembayaran (dipakai Cari & Edit dan Riwayat) ---------- */
  function kolomBayar(canManage) {
    return [
      { key: 'TanggalBayar', label: 'Tanggal', mono: true, render: function (r) { return esc(String(r.TanggalBayar).slice(0, 10)); } },
      { key: 'NoKwitansi', label: 'No. Kwitansi', mono: true },
      { key: 'NIS', label: 'NIS', mono: true },
      { key: 'NamaSiswa', label: 'Siswa', bold: true },
      { key: 'NamaKelas', label: 'Kelas' },
      { key: 'NamaTagihan', label: 'Tagihan' },
      { key: 'Kategori', label: 'Jenis' },
      { key: 'Jumlah', label: 'Jumlah', mono: true, render: function (r) { return rp(r.Jumlah); } },
      { key: 'Metode', label: 'Metode' },
      { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status === 'Terverifikasi' ? 'Lunas' : r.Status) + (/^Cicilan/.test(r.Catatan || '') ? ' <span class="text-[10px] text-amber-700">(cicilan)</span>' : '') + (r.AlasanUbah ? ' <span title="' + esc(r.AlasanUbah) + '" class="text-[10px] text-slate-400">(diubah)</span>' : ''); } },
      { key: '_a', label: 'Aksi', render: function (r) {
        var b = '<span class="inline-flex flex-wrap gap-1">';
        if (r.NoKwitansi && r.Status === 'Terverifikasi') b += '<button type="button" data-kw="' + esc(r.NoKwitansi) + '" class="px-2 py-1 rounded-full bg-info-bg text-info text-[11px] font-semibold">Kwitansi</button>';
        if (canManage && (r.Status === 'Terverifikasi' || r.Status === 'Menunggu')) {
          b += '<button type="button" data-ubah="' + esc(r.PembayaranID) + '" class="px-2 py-1 rounded-full bg-warning-bg text-amber-900 text-[11px] font-semibold">Edit</button>' +
            '<button type="button" data-hapus="' + esc(r.PembayaranID) + '" class="px-2 py-1 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">Hapus</button>';
        }
        return b + '</span>';
      } }
    ];
  }
  function pasangAksiBayar(el, rows, canManage, onDone) {
    var cari = function (id) { return rows.filter(function (x) { return x.PembayaranID === id; })[0]; };
    el.querySelectorAll('[data-kw]').forEach(function (b) { b.onclick = function () { cetakKwitansi(b.getAttribute('data-kw'), b); }; });
    el.querySelectorAll('[data-ubah]').forEach(function (b) { b.onclick = function () { formEditBayar(cari(b.getAttribute('data-ubah')), onDone); }; });
    el.querySelectorAll('[data-hapus]').forEach(function (b) {
      b.onclick = function () {
        var r = cari(b.getAttribute('data-hapus'));
        var alasan = prompt('Hapus (batalkan) pembayaran ' + r.NamaTagihan + ' — ' + r.NamaSiswa + ' sebesar ' + rp(r.Jumlah) + '?\nTagihan dihitung ulang dan buku kas disesuaikan.\n\nAlasan pembatalan:');
        if (alasan === null) return;
        if (!alasan.trim()) { UI.toast('Alasan wajib diisi.', 'warning'); return; }
        UI.withBusy(b, async function () {
          var res = await API.call('bayar.hapus', { PembayaranID: r.PembayaranID, alasan: alasan });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) onDone();
        });
      };
    });
  }
  function formEditBayar(r, onDone) {
    UI.openModal('Edit Pembayaran',
      '<form id="f-edit-bayar" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        '<p class="sm:col-span-2 text-sm"><b>' + esc(r.NamaSiswa) + '</b> • ' + esc(r.NamaTagihan) + (r.NoKwitansi ? ' • <span class="font-mono">' + esc(r.NoKwitansi) + '</span>' : '') + '</p>' +
        field('Tanggal bayar', '<input name="TanggalBayar" type="date" max="' + hariIni() + '" value="' + esc(String(r.TanggalBayar).slice(0, 10)) + '" class="' + INPUT + '">') +
        field('Jumlah (Rp)', '<input name="Jumlah" type="number" min="1" value="' + esc(r.Jumlah) + '" class="' + INPUT + '">') +
        field('Metode', '<select name="Metode" class="' + INPUT + '">' + opsi(METODE.indexOf(r.Metode) > -1 ? METODE : METODE.concat([r.Metode]), r.Metode) + '</select>') +
        field('No. referensi', '<input name="NoReferensi" value="' + esc(r.NoReferensi || '') + '" class="' + INPUT + '">') +
        field('Catatan', '<input name="Catatan" value="' + esc(r.Catatan || '') + '" class="' + INPUT + '">', 'sm:col-span-2') +
        field('Alasan perbaikan *', '<input name="alasan" required placeholder="mis. salah input tanggal" class="' + INPUT + '">', 'sm:col-span-2') +
        '<p class="sm:col-span-2 text-[11px] text-slate-500">Jumlah boleh diubah (cicilan) selama total tidak melebihi tagihan; SPP tetap penuh per bulan. Kwitansi & buku kas ikut disesuaikan.</p>' +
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
        if (res.success) { UI.closeModal(); onDone(); }
      });
    };
  }

  /* ---------- Tab Cari & Edit ---------- */
  function renderCariPembayaran(el, canManage, d) {
    var kelas = (App.bootData && App.bootData.kelas) || [];
    el.innerHTML =
      '<section class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-2"><h3 class="font-title font-bold text-base">Filter Pencarian Pembayaran</h3><span id="fp-ringkas" class="text-xs font-semibold text-slate-500"></span></div>' +
        '<div class="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2">' +
          '<input id="fp-q" type="search" placeholder="Nama / NIS / No. kwitansi..." class="' + INPUT + ' col-span-2">' +
          '<input id="fp-dari" type="date" value="' + awalBulan() + '" title="Dari tanggal" class="' + INPUT + '">' +
          '<input id="fp-sampai" type="date" value="' + hariIni() + '" title="Sampai tanggal" class="' + INPUT + '">' +
          '<select id="fp-kat" class="' + INPUT + '">' + opsi(d.jenis.map(function (j) { return j.label; }), '', 'Semua jenis') + '</select>' +
          '<select id="fp-kelas" class="' + INPUT + '"><option value="">Semua kelas</option>' + kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '">' + esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' +
          '<select id="fp-metode" class="' + INPUT + '">' + opsi(METODE, '', 'Semua metode') + '</select>' +
          '<select id="fp-status" class="' + INPUT + '">' + opsi(['Terverifikasi', 'Menunggu', 'Dibatalkan', 'Ditolak'], 'Terverifikasi', 'Semua status') + '</select>' +
        '</div>' +
        '<div class="flex flex-wrap justify-end gap-2"><button type="button" id="fp-xlsx" class="btn-pill btn-mint text-xs min-h-[36px] px-3">Excel</button><button type="button" id="fp-pdf" class="btn-pill btn-outline text-xs min-h-[36px] px-3">PDF</button></div>' +
        '<div id="fp-tabel" class="text-sm text-slate-500">Memuat...</div>' +
      '</section>';
    var bayar = [];
    var cols = kolomBayar(canManage);
    var colsExp = cols.filter(function (c) { return c.key !== '_a'; }).map(function (c) { return { key: c.key, label: c.label }; });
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
    function gambar() {
      var t = document.getElementById('fp-tabel');
      if (!t) return;
      var rows = tersaring();
      var tot = rows.reduce(function (a, r) { return a + (r.Status === 'Terverifikasi' ? Number(r.Jumlah) : 0); }, 0);
      document.getElementById('fp-ringkas').textContent = rows.length + ' transaksi • total diterima ' + rp(tot);
      t.innerHTML = UI.responsiveTable(rows, cols, { limit: 300 });
      pasangAksiBayar(t, rows, canManage, muat);
    }
    function muat() {
      API.call('bayar.list', { dari: document.getElementById('fp-dari').value, sampai: document.getElementById('fp-sampai').value }).then(function (res) {
        if (res.success) { bayar = res.data; gambar(); }
        else document.getElementById('fp-tabel').innerHTML = '<p class="text-danger">' + esc(res.message) + '</p>';
      });
    }
    ['fp-q', 'fp-kat', 'fp-kelas', 'fp-metode', 'fp-status'].forEach(function (id) { var x = document.getElementById(id); x.oninput = gambar; x.onchange = gambar; });
    document.getElementById('fp-dari').onchange = muat;
    document.getElementById('fp-sampai').onchange = muat;
    document.getElementById('fp-xlsx').onclick = function () { Exporter.exportExcel('pembayaran-siswa', 'Pembayaran', tersaring().map(function (r) { return Object.assign({}, r, { TanggalBayar: String(r.TanggalBayar).slice(0, 10) }); }), colsExp); };
    document.getElementById('fp-pdf').onclick = function () {
      var rows = tersaring();
      var tot = rows.reduce(function (a, r) { return a + (r.Status === 'Terverifikasi' ? Number(r.Jumlah) : 0); }, 0);
      UI.withBusy(this, function () {
        return Exporter.pdfResmi({ judul: 'Daftar Pembayaran Siswa', sub: 'Periode ' + document.getElementById('fp-dari').value + ' s.d. ' + document.getElementById('fp-sampai').value, landscape: true,
          kolom: [{ key: 'TanggalBayar', label: 'Tanggal' }, { key: 'NoKwitansi', label: 'No. Kwitansi' }, { key: 'NamaSiswa', label: 'Siswa' }, { key: 'NamaKelas', label: 'Kelas' }, { key: 'NamaTagihan', label: 'Tagihan' }, { key: 'Kategori', label: 'Jenis' }, { key: 'Metode', label: 'Metode' }, { key: 'JumlahRp', label: 'Jumlah', align: 'right' }, { key: 'Status', label: 'Status' }],
          rows: rows.map(function (r) { return Object.assign({}, r, { TanggalBayar: String(r.TanggalBayar).slice(0, 10), JumlahRp: rp(r.Jumlah) }); }),
          foot: { Metode: 'TOTAL', JumlahRp: rp(tot) }, namaFile: 'Daftar-Pembayaran-Siswa' });
      });
    };
    muat();
  }

  /* ---------- Tab Verifikasi Transfer & Tabungan ---------- */
  function renderVerifikasi(el, canManage) {
    el.innerHTML = '<section class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-1">Antrean Verifikasi Bukti Transfer</h3><p class="text-xs text-slate-500 mb-3">Bukti yang dikirim wali murid lewat akun siswa / wali.</p><div id="verify-queue-list">Memuat...</div></section>';
    API.call('billing.pending', {}).then(function (res) {
      var box = document.getElementById('verify-queue-list');
      if (!box) return;
      var groups = res && res.success ? res.data : [];
      if (!groups.length) { box.innerHTML = '<p class="text-sm text-slate-500">Tidak ada antrean bukti.</p>'; return; }
      box.innerHTML = groups.map(function (g) {
        return '<div class="p-3.5 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 mb-2 flex flex-wrap items-center justify-between gap-2">' +
          '<div><p class="font-bold text-sm">' + esc(g.NamaSiswa) + ' (' + esc(g.NamaKelas) + ')</p><p class="text-xs text-slate-500">' + rp(g.TotalJumlah) + ' • ' + g.Items.map(function (i) { return esc(i.NamaTagihan); }).join(', ') + '</p></div>' +
          '<div class="flex gap-1.5">' + (g.BuktiID ? '<button type="button" data-lihat-bukti="' + g.BuktiID + '" class="px-3 py-1 rounded-full bg-white dark:bg-dark-surface text-xs font-semibold">Bukti</button>' : '') +
          (canManage ? '<button type="button" data-acc="' + g.GrupBayar + '" class="px-3 py-1 rounded-full bg-emerald-accent text-white text-xs font-semibold">Verifikasi</button><button type="button" data-rej="' + g.GrupBayar + '" class="px-3 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Tolak</button>' : '') + '</div></div>';
      }).join('');
      box.querySelectorAll('[data-lihat-bukti]').forEach(function (b) { b.onclick = function () { UI.lihatBerkas(b.getAttribute('data-lihat-bukti'), 'Pratinjau Bukti Transfer'); }; });
      box.querySelectorAll('[data-acc]').forEach(function (b) {
        b.onclick = function () { UI.withBusy(b, async function () { var r = await API.call('billing.verifyPayment', { grupBayar: b.getAttribute('data-acc'), keputusan: 'Terima' }); UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) b.closest('div.p-3\\.5').remove(); }); };
      });
      box.querySelectorAll('[data-rej]').forEach(function (b) {
        b.onclick = async function () {
          var alasan = prompt('Alasan penolakan (dikirim ke wali):', 'Bukti tidak jelas / nominal tidak sesuai');
          if (alasan === null) return;
          var r = await API.call('billing.verifyPayment', { grupBayar: b.getAttribute('data-rej'), keputusan: 'Tolak', catatan: alasan });
          UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) b.closest('div.p-3\\.5').remove();
        };
      });
    });
  }
  function renderTabungan(el, canManage) {
    var siswaBoot = ((App.bootData && App.bootData.siswa) || []).filter(function (s) { return s.Status !== 'Nonaktif'; });
    el.innerHTML = '<section class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Tabungan Siswa</h3>' +
      (canManage ? '<form id="form-tab-save" class="grid grid-cols-2 md:grid-cols-5 gap-2 mb-3">' +
        '<select name="SiswaID" class="col-span-2 ' + INPUT + '">' + siswaBoot.map(function (s) { return '<option value="' + s.SiswaID + '">' + esc(s.NamaLengkap + ' — ' + (s.NamaKelas || '')) + '</option>'; }).join('') + '</select>' +
        '<select name="Jenis" class="' + INPUT + '"><option>Setor</option><option>Tarik</option></select>' +
        '<input required type="number" name="Nominal" placeholder="Nominal Rp" class="' + INPUT + '">' +
        '<button type="submit" class="btn-pill btn-mint text-xs min-h-[38px]">Simpan</button></form>' : '') +
      '<div id="tab-tbl">Memuat...</div></section>';
    function muat() {
      API.call('finance.tabunganList', {}).then(function (res) {
        var t = document.getElementById('tab-tbl');
        if (t) t.innerHTML = UI.responsiveTable((res && res.data) || [], [
          { key: 'Tanggal', label: 'Tanggal', mono: true }, { key: 'NamaSiswa', label: 'Siswa', bold: true }, { key: 'Jenis', label: 'Jenis' },
          { key: 'Nominal', label: 'Nominal', mono: true, render: function (r) { return rp(r.Nominal); } },
          { key: 'SaldoSetelah', label: 'Saldo', mono: true, render: function (r) { return rp(r.SaldoSetelah); } }
        ], { limit: 200 });
      });
    }
    muat();
    var f = document.getElementById('form-tab-save');
    if (f) f.onsubmit = function (e) {
      e.preventDefault();
      var row = {}; new FormData(f).forEach(function (v, k) { row[k] = v; });
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('finance.tabunganSave', row);
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { f.reset(); muat(); }
      });
    };
  }

  /* ---------- Tab Pengaturan (aktif/nonaktif, nominal, sasaran, jenis tambahan, beasiswa, pengingat) ---------- */
  function renderPengaturanBayar(el, d, ulang) {
    var opsiSasaran = function (j) {
      if (j.sasaranTetap) return '<span class="text-xs font-semibold">' + esc(labelSasaran(j, d.tingkatAkhir)) + '</span>';
      return '<select data-f="sasaran" class="' + INPUT + ' text-xs">' + [['Semua', 'Semua siswa'], ['Akhir', 'Kelas akhir'], ['10', 'Kelas 10'], ['11', 'Kelas 11'], ['12', 'Kelas 12']].map(function (s) { return '<option value="' + s[0] + '" ' + (j.sasaran === s[0] ? 'selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select>';
    };
    el.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<section class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div><h3 class="font-title font-bold text-base">Jenis Pembayaran ' + esc(d.tahunAjaran) + '</h3>' +
            '<p class="text-xs text-slate-500">Aktifkan jenis yang dipakai dan isi nominalnya, lalu klik <b>Simpan</b> di barisnya. Jenis aktif tampil sebagai tab dan tagihannya otomatis terbit untuk siswa sasaran. Menonaktifkan / mengubah sasaran menarik tagihan yang <b>belum</b> dibayar; yang sudah ada pembayarannya tetap. Siswa dengan beasiswa otomatis mendapat potongan.</p></div>' +
          '<div class="flex flex-col divide-y divide-slate-100 dark:divide-white/10" id="atur-list">' + d.jenis.map(function (j) {
            return '<div class="py-3 grid grid-cols-2 md:grid-cols-12 items-center gap-2" data-kunci="' + esc(j.kunci) + '">' +
              '<label class="col-span-2 md:col-span-3 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" data-f="aktif" class="rounded" ' + (j.aktif ? 'checked' : '') + '>' + esc(j.label) + (j.custom ? ' <span class="text-[10px] text-slate-400">(tambahan)</span>' : '') + '</label>' +
              '<label class="md:col-span-2 text-[11px] font-semibold flex flex-col gap-0.5">' + (j.bulanan ? 'Nominal / bulan' : 'Nominal') + '<input data-f="nominal" type="number" min="0" value="' + (j.nominal || '') + '" placeholder="Rp" class="' + INPUT + ' text-xs"></label>' +
              '<label class="md:col-span-3 text-[11px] font-semibold flex flex-col gap-0.5">Berlaku untuk' + opsiSasaran(j) + '</label>' +
              '<label class="md:col-span-2 text-[11px] font-semibold flex flex-col gap-0.5">' + (j.bulanan ? 'Jatuh tempo (tgl)' : 'Jatuh tempo') + '<input data-f="jatuhTempo" ' + (j.bulanan ? 'type="number" min="1" max="28"' : 'type="date"') + ' value="' + esc(j.jatuhTempo || '') + '" class="' + INPUT + ' text-xs"></label>' +
              '<div class="col-span-2 md:col-span-2 flex justify-end gap-1.5"><span class="text-[10px] text-slate-400 self-center">' + (j.jumlahTagihan ? j.jumlahTagihan + ' tagihan' : '') + '</span>' +
                (j.custom ? '<button type="button" data-hapus-jenis class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">Hapus</button>' : '') +
                '<button type="button" data-simpan-jenis class="btn-pill btn-primary text-[11px] min-h-[32px] px-3">Simpan</button></div>' +
              (j.bulanan ? '<label class="col-span-2 md:col-span-12 flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300 bg-light-surface-low dark:bg-white/5 rounded-xl px-3 py-2"><input type="checkbox" data-f="pakaiTarifSiswa" class="rounded mt-0.5" ' + (j.pakaiTarifSiswa ? 'checked' : '') + '>' +
                '<span><b>Pakai tarif SPP khusus per siswa</b> (dari kolom Tarif SPP di Data Siswa' + (d.jumlahTarifKhusus ? ', saat ini <b>' + d.jumlahTarifKhusus + ' siswa</b> punya tarif khusus' : '') + '). ' +
                'Jika <b>tidak dicentang</b>, semua tagihan SPP mengikuti nominal di atas. Untuk keringanan sebagian siswa, sebaiknya pakai <b>Beasiswa & Potongan</b>.</span></label>' : '') +
            '</div>';
          }).join('') + '</div>' +
          '<form id="f-jenis-baru" class="mt-2 p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 grid grid-cols-1 md:grid-cols-12 gap-2 items-end">' +
            '<p class="md:col-span-12 text-xs font-bold">Tambah jenis pembayaran lain (input manual bendahara, mis. Wisuda, Seragam, Buku Tahunan)</p>' +
            '<label class="md:col-span-4 text-[11px] font-semibold flex flex-col gap-0.5">Nama jenis<input name="label" required maxlength="60" class="' + INPUT + '"></label>' +
            '<label class="md:col-span-3 text-[11px] font-semibold flex flex-col gap-0.5">Nominal<input name="nominal" type="number" min="1" required class="' + INPUT + '"></label>' +
            '<label class="md:col-span-3 text-[11px] font-semibold flex flex-col gap-0.5">Berlaku untuk<select name="sasaran" class="' + INPUT + '"><option value="Semua">Semua siswa</option><option value="Akhir">Kelas akhir</option><option value="10">Kelas 10</option><option value="11">Kelas 11</option><option value="12">Kelas 12</option></select></label>' +
            '<button type="submit" class="md:col-span-2 btn-pill btn-mint text-xs min-h-[40px]">Tambah & Aktifkan</button>' +
          '</form>' +
        '</section>' +
        '<section class="sirfal-card p-5"><div class="flex items-center justify-between mb-3"><h3 class="font-title font-bold text-base">Beasiswa & Potongan</h3><button type="button" id="btn-pot-add" class="btn-pill btn-mint text-xs">Tambah Beasiswa</button></div><div id="pot-tbl">Memuat...</div></section>' +
        '<section class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-3"><div><h3 class="font-title font-bold text-base">Bersihkan Tagihan Siswa yang Sudah Dihapus</h3><p class="text-xs text-slate-500">Menghapus tagihan milik siswa yang sudah tidak ada di Data Siswa (mis. data contoh SIS-0001 s.d. SIS-0005) dan belum dibayar. Yang sudah ada pembayarannya tetap disimpan untuk riwayat & buku kas.</p></div>' +
          '<button type="button" id="btn-bersih-yatim" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">cleaning_services</span>Bersihkan Sekarang</button></section>' +
        '<section class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-3"><div><h3 class="font-title font-bold text-base">Pengingat Tagihan & Tunggakan WA (H-3 / H-0)</h3><p class="text-xs text-slate-500">Kirim pesan pengingat ke wali murid yang memiliki tagihan jatuh tempo atau menunggak.</p></div>' +
          '<button type="button" id="btn-tg-reminder" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">notifications_active</span>Pratinjau & Kirim</button></section>' +
      '</div>';
    el.querySelectorAll('[data-simpan-jenis]').forEach(function (b) {
      b.onclick = function () {
        var row = b.closest('[data-kunci]');
        var j = d.jenis.filter(function (x) { return x.kunci === row.getAttribute('data-kunci'); })[0];
        var aktif = row.querySelector('[data-f=aktif]').checked;
        var data = { kunci: j.kunci, aktif: aktif, nominal: row.querySelector('[data-f=nominal]').value, jatuhTempo: row.querySelector('[data-f=jatuhTempo]').value };
        var pk = row.querySelector('[data-f=pakaiTarifSiswa]'); if (pk) data.pakaiTarifSiswa = pk.checked;
        var s = row.querySelector('[data-f=sasaran]'); if (s) data.sasaran = s.value;
        if (j.aktif && !aktif && !confirm('Nonaktifkan ' + j.label + '?\nTagihan yang belum dibayar akan ditarik; yang sudah dibayar tetap tersimpan.')) return;
        UI.withBusy(b, async function () {
          var res = await API.call('bayar.jenisSave', data);
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { _tabBayar = 'atur'; ulang(); }
        });
      };
    });
    el.querySelectorAll('[data-hapus-jenis]').forEach(function (b) {
      b.onclick = function () {
        var k = b.closest('[data-kunci]').getAttribute('data-kunci');
        if (!confirm('Hapus jenis pembayaran ini beserta tagihan yang belum dibayar?')) return;
        UI.withBusy(b, async function () { var res = await API.call('bayar.jenisHapus', { kunci: k }); UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang(); });
      };
    });
    var fb = document.getElementById('f-jenis-baru');
    fb.onsubmit = function (e) {
      e.preventDefault();
      UI.withBusy(fb.querySelector('[type=submit]'), async function () {
        var res = await API.call('bayar.jenisSave', { label: fb.label.value, nominal: fb.nominal.value, sasaran: fb.sasaran.value, aktif: true });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { _tabBayar = res.data.kunci; ulang(); }
      });
    };
    API.call('discount.list', {}).then(function (res) {
      var t = document.getElementById('pot-tbl');
      if (t) t.innerHTML = UI.responsiveTable((res && res.data) || [], [
        { key: 'NamaSiswa', label: 'Siswa', bold: true }, { key: 'Tipe', label: 'Tipe' }, { key: 'Nilai', label: 'Nilai', mono: true },
        { key: 'Berlaku', label: 'Berlaku' }, { key: 'Alasan', label: 'Keterangan Beasiswa' }
      ]);
    });
    document.getElementById('btn-bersih-yatim').onclick = function () {
      if (!confirm('Hapus semua tagihan yang belum dibayar milik siswa yang sudah dihapus dari Data Siswa?')) return;
      var b = this;
      UI.withBusy(b, async function () { var r = await API.call('bayar.bersihkanYatim', {}); UI.toast(r.message, r.success ? 'success' : 'error'); });
    };
    document.getElementById('btn-tg-reminder').onclick = async function () {
      var prev = await API.call('reminder.preview', {});
      var items = (prev && prev.data) || [];
      UI.openModal('Pengingat Tunggakan & Jatuh Tempo',
        '<div class="flex flex-col gap-3"><p class="text-sm">Ditemukan <strong>' + items.length + '</strong> tagihan siap diingatkan via WhatsApp.</p>' +
          '<div class="max-h-56 overflow-y-auto flex flex-col gap-1.5">' + items.slice(0, 15).map(function (c) {
            return '<div class="p-2 rounded-xl bg-light-surface-low dark:bg-dark-surface-2 text-xs flex justify-between"><span><strong>' + esc(c.Nama) + '</strong> • ' + esc(c.NamaTagihan) + '</span><span class="font-mono">' + rp(c.Jumlah) + '</span></div>';
          }).join('') + '</div>' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Tutup</button>' + (items.length ? '<button type="button" id="btn-run-rem" class="btn-pill btn-primary text-xs">Kirim Antrean WA</button>' : '') + '</div></div>');
      var runBtn = document.getElementById('btn-run-rem');
      if (runBtn) runBtn.onclick = async function () { var r = await API.call('reminder.run', {}); UI.toast(r.message, r.success ? 'success' : 'error'); UI.closeModal(); };
    };
    document.getElementById('btn-pot-add').onclick = function () {
      var siswa = (App.bootData && App.bootData.siswa) || [];
      UI.openModal('Tambah Beasiswa / Potongan',
        '<form id="form-pot-save" class="flex flex-col gap-3">' +
          '<select name="SubjekID" class="' + INPUT + '">' + siswa.map(function (s) { return '<option value="' + s.SiswaID + '">' + esc(s.NamaLengkap) + '</option>'; }).join('') + '</select>' +
          '<select name="Berlaku" class="' + INPUT + '"><option value="Bulanan">Berlaku untuk SPP</option><option value="Sekali">Berlaku untuk pembayaran lain</option><option value="Semua">Semua pembayaran</option></select>' +
          '<select name="Tipe" class="' + INPUT + '"><option>Nominal</option><option>Persen</option><option>Gratis</option></select>' +
          '<input type="number" name="Nilai" value="50000" class="' + INPUT + '">' +
          '<input required name="Alasan" placeholder="Alasan Beasiswa" class="' + INPUT + '">' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>');
      document.getElementById('form-pot-save').onsubmit = async function (e) {
        e.preventDefault();
        var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
        var res = await API.call('discount.save', { row: row });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); _tabBayar = 'atur'; ulang(); }
      };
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
          '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-title font-bold text-lg">Rekapitulasi per Sumber Penerimaan</h2><p class="text-xs text-slate-500">Penerimaan tercatat otomatis dari menu Pembayaran (per jenis: SPP, LKS, Ujian, dll.); pengeluaran dibukukan dari sumber yang dipilih (seluruh periode).</p></div><div class="flex flex-wrap gap-2"><button type="button" id="kas-rk-xlsx" class="btn-pill btn-mint text-xs min-h-[36px] px-3">Ekspor Excel</button><button type="button" id="kas-rk-pdf" class="btn-pill btn-outline text-xs min-h-[36px] px-3">Ekspor PDF</button><span id="kas-aksi" class="flex flex-wrap gap-2"></span></div></div>' +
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
      // v1.8: form Penerimaan dihapus — penerimaan otomatis dari menu Pembayaran
      aksi.innerHTML = d.bisaKelola ? '<button type="button" id="kas-keluar" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">remove_circle</span>Transaksi Pengeluaran</button>' : '';
      if (d.bisaKelola) document.getElementById('kas-keluar').onclick = function () { formKas('Keluar'); };
      var rkIsi = d.rekapSemua.perSumber.filter(function (r) { return r.penerimaan || r.pengeluaran; });
      var rk = rkIsi.concat([{ sumber: 'TOTAL', penerimaan: t.penerimaan, pengeluaran: t.pengeluaran, saldo: t.saldo }]);
      var kolRk = [{ key: 'No', label: 'No', align: 'center', w: 10 }, { key: 'sumber', label: 'Sumber Penerimaan' }, { key: 'Pen', label: 'Penerimaan', align: 'right' }, { key: 'Pg', label: 'Pengeluaran', align: 'right' }, { key: 'Sal', label: 'Saldo', align: 'right' }];
      var barisRk = rkIsi.map(function (r, i) { return { No: i + 1, sumber: r.sumber, Pen: rp(r.penerimaan), Pg: rp(r.pengeluaran), Sal: rp(r.saldo) }; });
      document.getElementById('kas-rk-xlsx').onclick = function () { Exporter.exportExcel('rekap-kas-per-sumber', 'Rekap per Sumber', barisRk.concat([{ No: '', sumber: 'TOTAL', Pen: rp(t.penerimaan), Pg: rp(t.pengeluaran), Sal: rp(t.saldo) }]), kolRk); };
      document.getElementById('kas-rk-pdf').onclick = function () {
        var b = this;
        UI.withBusy(b, function () {
          return Exporter.pdfResmi({ judul: 'Rekapitulasi Kas per Sumber Penerimaan', sub: 'Keadaan per ' + hariIni() + ' (seluruh periode)', kolom: kolRk, rows: barisRk,
            foot: { sumber: 'TOTAL', Pen: rp(t.penerimaan), Pg: rp(t.pengeluaran), Sal: rp(t.saldo) }, namaFile: 'Rekap-Kas-per-Sumber-' + hariIni() });
        });
      };
      document.getElementById('kas-rekap').innerHTML = UI.responsiveTable(rk, [
        { key: 'sumber', label: 'Sumber Penerimaan', bold: true },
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
          // penerimaan manual lama (sebelum v1.8) hanya bisa dihapus
          return '<span class="inline-flex gap-1">' + b + (r.Jenis === 'Keluar' ? '<button type="button" data-ubah="' + esc(r.KasID) + '" class="px-2 py-1 rounded-full bg-warning-bg text-amber-900 text-[11px] font-semibold">Edit</button>' : '') + '<button type="button" data-hapus="' + esc(r.KasID) + '" class="px-2 py-1 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">Hapus</button></span>';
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
      var keluar = true;
      var daftarKat = d.kategoriKeluar;
      var sumber = d.sumberDana.slice();
      if (r.SumberDana && sumber.indexOf(r.SumberDana) < 0) sumber = [''].concat(sumber);
      if (!sumber.length) { UI.toast('Belum ada jenis pembayaran aktif sebagai sumber penerimaan. Aktifkan di Pembayaran → Pengaturan.', 'warning'); return; }
      var katLain = r.Kategori && daftarKat.indexOf(r.Kategori) < 0;
      UI.openModal((r.KasID ? 'Ubah ' : '') + (keluar ? 'Transaksi Pengeluaran' : 'Penerimaan Kas'),
        '<form id="f-kas" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          field('Tanggal *', '<input name="Tanggal" type="date" required value="' + esc(r.Tanggal || hariIni()) + '" class="' + INPUT + '">') +
          field('No. Bukti / Kuitansi', '<input name="NoBukti" value="' + esc(r.NoBukti || '') + '" placeholder="' + (keluar ? 'BKK-001' : 'BKM-001') + '" class="' + INPUT + '">') +
          field('Sumber penerimaan (dari menu Pembayaran) *', '<select name="SumberDana" required class="' + INPUT + '">' + opsi(sumber, sumber.indexOf(r.SumberDana) > -1 ? r.SumberDana : sumber[0]) + '</select>') +
          '<p id="kas-saldo-info" class="sm:col-span-2 -mt-1 text-[11px] text-slate-500"></p>' +
          field(keluar ? 'Kategori Biaya *' : 'Kategori Penerimaan *', '<select name="KategoriPilih" class="' + INPUT + '">' + opsi(daftarKat.concat(['Lainnya (ketik)']), katLain ? 'Lainnya (ketik)' : r.Kategori) + '</select>') +
          '<div id="kas-kat-lain" class="sm:col-span-2 ' + (katLain ? '' : 'hidden') + '">' + field('Kategori lainnya', '<input name="KategoriLain" value="' + esc(katLain ? r.Kategori : '') + '" class="' + INPUT + '">') + '</div>' +
          field('Uraian *', '<input name="Uraian" required value="' + esc(r.Uraian || '') + '" placeholder="' + (keluar ? 'mis. Pembelian kertas HVS 5 rim' : 'mis. Infaq wali murid') + '" class="' + INPUT + '">', 'sm:col-span-2') +
          field('Nominal (Rp) *', '<input name="Nominal" type="number" min="1" required value="' + esc(r.Nominal || '') + '" class="' + INPUT + '">') +
          field('Foto bukti (opsional)', '<input type="file" name="bukti" accept="image/*,application/pdf" class="text-xs">') +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>');
      var f = document.getElementById('f-kas');
      var infoSaldo = function () {
        var x = d.rekapSemua.perSumber.filter(function (s) { return s.sumber === f.SumberDana.value; })[0];
        var el = document.getElementById('kas-saldo-info');
        if (el) el.innerHTML = x ? 'Saldo ' + esc(x.sumber) + ' saat ini: <b class="' + (x.saldo < 0 ? 'text-danger' : '') + '">' + rp(x.saldo) + '</b>' : '';
      };
      f.SumberDana.onchange = infoSaldo; infoSaldo();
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


  global.KeuanganView = { render: render };
})(window);
