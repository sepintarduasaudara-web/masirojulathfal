/**
 * keuangan.js — Modul Keuangan (4 Submenu Utama):
 * 1. Pembayaran (Tagihan SPP, Verifikasi 1-Klik, Kwitansi QR PDF, Tabungan Siswa)
 * 2. Kas (Buku Kas Madrasah, Penggajian Guru & Staf, Realisasi Dana BOS)
 * 3. Settingan Keuangan (Master Tarif, Beasiswa/Potongan, Pengingat WA H-3/H-0)
 * 4. Laporan (Grafik Keuangan, Laporan Tunggakan, Laporan Dana BOS + Excel/Word/PDF)
 */
(function (global) {
  'use strict';

  var _filterStatus = '';
  var _search = '';

  function render(container, subTab) {
    var u = API.getStoredUser() || {};
    var isOrtuSiswa = u.role === 'SISWA' || u.role === 'ORTU';
    var canManage = Auth.hasRole(['SUPERADMIN', 'BENDAHARA']);

    var tabs = isOrtuSiswa
      ? [{ id: 'pembayaran', label: 'Pembayaran & Tagihan' }]
      : [
          { id: 'pembayaran', label: 'Pembayaran' },
          { id: 'kas', label: 'Kas' },
          { id: 'setting', label: 'Settingan Keuangan' },
          { id: 'laporan', label: 'Laporan' }
        ];

    var active = tabs.some(function (t) { return t.id === subTab; }) ? subTab : 'pembayaran';

    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div class="flex flex-wrap gap-1.5 p-1 rounded-2xl sm:rounded-full bg-white dark:bg-dark-surface border border-slate-200/70 dark:border-white/10">' +
            tabs.map(function (t) {
              return '<a href="#app/keuangan/' + t.id + '" class="px-4 py-2 rounded-full text-xs font-semibold ' + (active === t.id ? 'bg-light-primary text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-light-surface-low') + '">' + t.label + '</a>';
            }).join('') +
          '</div>' +
          (canManage && active === 'pembayaran' ?
            '<button type="button" id="btn-tg-terbit" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">add_card</span><span>Terbitkan Tagihan</span></button>' : '') +
        '</div>' +
        '<div id="keuangan-body"></div>' +
      '</div>';

    var body = document.getElementById('keuangan-body');
    if (active === 'pembayaran') {
      if (isOrtuSiswa) renderTagihanOrtu(body);
      else renderPembayaranAdmin(body, canManage);
    } else if (active === 'kas') {
      renderKasDanGaji(body, canManage);
    } else if (active === 'setting') {
      renderSettingKeuangan(body, canManage);
    } else {
      renderLaporanKeuangan(body, canManage);
    }
  }

  function renderPembayaranAdmin(body, canManage) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-3">' +
            '<div class="flex flex-wrap items-center gap-2 flex-1">' +
              '<input id="tg-search" value="' + UI.esc(_search) + '" type="search" placeholder="Cari siswa, NIS, atau tagihan..." class="min-w-[200px] flex-1 max-w-xs rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm px-4">' +
              '<select id="tg-status-filter" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm px-4">' +
                '<option value="">Semua Status</option>' +
                '<option value="Belum Bayar" ' + (_filterStatus === 'Belum Bayar' ? 'selected' : '') + '>Belum Bayar</option>' +
                '<option value="Terlambat" ' + (_filterStatus === 'Terlambat' ? 'selected' : '') + '>Terlambat (Tunggakan)</option>' +
                '<option value="Menunggu Verifikasi" ' + (_filterStatus === 'Menunggu Verifikasi' ? 'selected' : '') + '>Menunggu Verifikasi</option>' +
                '<option value="Lunas" ' + (_filterStatus === 'Lunas' ? 'selected' : '') + '>Lunas</option>' +
              '</select>' +
            '</div>' +
            '<div class="flex gap-2"><button type="button" id="tg-exp-xlsx" class="btn-pill btn-mint text-xs min-h-[40px] px-4">Excel</button><button type="button" id="tg-exp-pdf" class="btn-pill btn-outline text-xs min-h-[40px] px-4">PDF</button></div>' +
          '</div>' +
          '<div id="tg-admin-tbl">Memuat tagihan...</div>' +
        '</div>' +

        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          '<div class="lg:col-span-7 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Antrean Verifikasi Bukti Transfer (1-Klik)</h3><div id="verify-queue-list">Memuat...</div></div>' +
          '<div class="lg:col-span-5 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Tabungan Siswa</h3>' +
            (canManage ?
              '<form id="form-tab-save" class="grid grid-cols-2 gap-2 mb-3">' +
                '<select name="SiswaID" class="col-span-2 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs">' + ((App.bootData && App.bootData.siswa) || []).map(function (s) { return '<option value="' + s.SiswaID + '">' + UI.esc(s.NamaLengkap) + '</option>'; }).join('') + '</select>' +
                '<select name="Jenis" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs"><option>Setor</option><option>Tarik</option></select>' +
                '<input required type="number" name="Nominal" placeholder="Nominal Rp" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs">' +
                '<button type="submit" class="col-span-2 btn-pill btn-mint text-xs min-h-[38px]">Simpan Tabungan</button>' +
              '</form>' : '') +
            '<div id="tab-tbl">Memuat...</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var allRows = [];
    var cols = [
      { key: 'NIS', label: 'NIS', mono: true },
      { key: 'NamaSiswa', label: 'Peserta Didik', bold: true },
      { key: 'NamaKelas', label: 'Kelas' },
      { key: 'NamaTagihan', label: 'Tagihan' },
      { key: 'JatuhTempo', label: 'Jatuh Tempo', mono: true },
      { key: 'Jumlah', label: 'Nominal', mono: true, render: function (r) { return Exporter.formatRp(r.Jumlah); } },
      { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
    ];
    if (canManage) {
      cols.push({
        key: '_act', label: 'Aksi',
        render: function (r) {
          if (r.Status === 'Lunas') return '<span class="text-xs text-emerald-accent font-semibold">Lunas</span>';
          if (r.Status === 'Menunggu Verifikasi') return '<span class="text-xs text-warning font-semibold">Di Antrean</span>';
          return '<div class="flex gap-1"><button type="button" data-bayar-loket="' + r.TagihanID + '" class="px-2.5 py-1 rounded-full bg-light-primary text-white text-xs font-semibold">Bayar Tunai</button><button type="button" data-batal-tg="' + r.TagihanID + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Batal</button></div>';
        }
      });
    }

    function paintTagihan() {
      var filtered = allRows.filter(function (r) {
        if (_filterStatus && r.Status !== _filterStatus) return false;
        if (_search) {
          var q = _search.toLowerCase();
          return (String(r.NamaSiswa) + ' ' + String(r.NIS) + ' ' + String(r.NamaTagihan)).toLowerCase().indexOf(q) > -1;
        }
        return true;
      });
      var el = document.getElementById('tg-admin-tbl');
      if (!el) return;
      el.innerHTML = UI.responsiveTable(filtered, cols);
      el.querySelectorAll('[data-bayar-loket]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Catat pembayaran TUNAI dan tandai tagihan ini LUNAS?')) return;
          await UI.withBusy(b, async function () {
            var res = await API.call('billing.submitProof', { tagihanIds: [b.getAttribute('data-bayar-loket')], metode: 'Tunai Loket', langsungLunas: true });
            UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) loadAll();
          });
        };
      });
      el.querySelectorAll('[data-batal-tg]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Batalkan (hapus) tagihan ini?')) return;
          var res = await API.call('billing.cancel', { TagihanID: b.getAttribute('data-batal-tg') });
          UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) loadAll();
        };
      });
      document.getElementById('tg-exp-xlsx').onclick = function () { Exporter.exportExcel('rekap-tagihan-spp', 'Tagihan', filtered, cols); };
      document.getElementById('tg-exp-pdf').onclick = function () { Exporter.exportTablePdf('rekap-tagihan-spp', 'Rekap Tagihan & Tunggakan Siswa', 'Filter: ' + (_filterStatus || 'Semua'), filtered, cols); };
    }

    function loadAll() {
      API.swr('billing.list', {}, function (rows) { allRows = rows || []; paintTagihan(); });
      API.swr('billing.pending', {}, function (groups) {
        var el = document.getElementById('verify-queue-list');
        if (!el) return;
        if (!groups || !groups.length) { el.innerHTML = '<p class="text-sm text-slate-500">Tidak ada antrean bukti.</p>'; return; }
        el.innerHTML = groups.map(function (g) {
          return '<div class="p-3.5 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 mb-2 flex flex-wrap items-center justify-between gap-2">' +
            '<div><p class="font-bold text-sm">' + UI.esc(g.NamaSiswa) + ' (' + UI.esc(g.NamaKelas) + ')</p><p class="text-xs text-slate-500">' + Exporter.formatRp(g.TotalJumlah) + ' • ' + g.Items.length + ' tagihan</p></div>' +
            '<div class="flex gap-1.5">' +
              (g.BuktiID ? '<button type="button" data-lihat-bukti="' + g.BuktiID + '" class="px-3 py-1 rounded-full bg-white dark:bg-dark-surface text-xs font-semibold">Bukti</button>' : '') +
              (canManage ? '<button type="button" data-acc="' + g.GrupBayar + '" class="px-3 py-1 rounded-full bg-emerald-accent text-white text-xs font-semibold">Verifikasi</button><button type="button" data-rej="' + g.GrupBayar + '" class="px-3 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Tolak</button>' : '') +
            '</div>' +
          '</div>';
        }).join('');
        el.querySelectorAll('[data-lihat-bukti]').forEach(function (b) {
          b.onclick = function () {
            UI.lihatBerkas(b.getAttribute('data-lihat-bukti'), 'Pratinjau Bukti Transfer');
          };
        });
        el.querySelectorAll('[data-acc]').forEach(function (b) {
          b.onclick = async function () {
            await UI.withBusy(b, async function () {
              var res = await API.call('billing.verifyPayment', { grupBayar: b.getAttribute('data-acc'), keputusan: 'Terima' });
              UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) loadAll();
            });
          };
        });
        el.querySelectorAll('[data-rej]').forEach(function (b) {
          b.onclick = async function () {
            var alasan = prompt('Alasan penolakan (dikirim ke wali):', 'Bukti tidak jelas / nominal tidak sesuai');
            if (alasan === null) return;
            var res = await API.call('billing.verifyPayment', { grupBayar: b.getAttribute('data-rej'), keputusan: 'Tolak', catatan: alasan });
            UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) loadAll();
          };
        });
      });
      API.swr('finance.tabunganList', {}, function (rows) {
        var el = document.getElementById('tab-tbl');
        if (el) el.innerHTML = UI.responsiveTable((rows || []).slice(0, 8), [
          { key: 'NamaSiswa', label: 'Siswa', bold: true },
          { key: 'Jenis', label: 'Jenis' },
          { key: 'SaldoSetelah', label: 'Saldo', mono: true, render: function (r) { return Exporter.formatRp(r.SaldoSetelah); } }
        ]);
      });
    }
    loadAll();

    document.getElementById('tg-search').oninput = function (e) { _search = e.target.value; paintTagihan(); };
    document.getElementById('tg-status-filter').onchange = function (e) { _filterStatus = e.target.value; paintTagihan(); };

    var fTab = document.getElementById('form-tab-save');
    if (fTab) {
      fTab.onsubmit = async function (e) {
        e.preventDefault();
        var row = {}; new FormData(fTab).forEach(function (v, k) { row[k] = v; });
        var res = await API.call('finance.tabunganSave', row);
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { fTab.reset(); loadAll(); }
      };
    }

    var btnTerbit = document.getElementById('btn-tg-terbit');
    if (btnTerbit) btnTerbit.onclick = function () { openTerbitModal(loadAll); };
  }

  function openTerbitModal(onDone) {
    var tahun = new Date().getFullYear();
    var bulanOpts = ['01','02','03','04','05','06','07','08','09','10','11','12'].map(function (b) { return tahun + '-' + b; });
    UI.openModal('Terbitkan Tagihan Peserta Didik',
      '<form id="form-terbit-tg" class="flex flex-col gap-3">' +
        '<div class="grid grid-cols-2 gap-2">' +
          '<select id="terbit-jenis" name="jenis" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="Bulanan">Tagihan Bulanan (SPP)</option><option value="Sekali">Sekali Bayar</option></select>' +
          '<input type="date" name="jatuhTempo" value="' + new Date().toISOString().slice(0, 7) + '-10" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '</div>' +
        '<div id="wrap-bulan-multi"><label class="text-xs font-semibold block mb-1.5">Centang Bulan Penerbitan:</label>' +
          '<div class="grid grid-cols-3 sm:grid-cols-4 gap-1.5">' +
            bulanOpts.map(function (per) {
              var cur = new Date().toISOString().slice(0, 7);
              return '<label class="flex items-center gap-1.5 p-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs cursor-pointer"><input type="checkbox" name="periodes" value="' + per + '" ' + (per === cur ? 'checked' : '') + '> <span>' + per + '</span></label>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div id="wrap-sekali" class="hidden grid grid-cols-1 sm:grid-cols-3 gap-2">' +
          '<input name="kodeTagihan" placeholder="Kode (UP-2026)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<input name="namaTagihan" placeholder="Nama Tagihan" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<input type="number" name="nominal" placeholder="Nominal (Rp)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        '</div>' +
        '<div class="flex justify-end gap-2 pt-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Terbitkan</button></div>' +
      '</form>'
    );
    document.getElementById('terbit-jenis').onchange = function (e) {
      var isSekali = e.target.value === 'Sekali';
      document.getElementById('wrap-bulan-multi').classList.toggle('hidden', isSekali);
      document.getElementById('wrap-sekali').classList.toggle('hidden', !isSekali);
    };
    document.getElementById('form-terbit-tg').onsubmit = async function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var periodes = [];
      e.target.querySelectorAll('input[name="periodes"]:checked').forEach(function (c) { periodes.push(c.value); });
      var res = await API.call('billing.genBatch', {
        jenis: fd.get('jenis'), periodes: periodes, jatuhTempo: fd.get('jatuhTempo'),
        kodeTagihan: fd.get('kodeTagihan'), namaTagihan: fd.get('namaTagihan'), nominal: fd.get('nominal')
      });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { UI.closeModal(); onDone(); }
    };
  }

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
  function renderKasDanGaji(body, canManage) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5"><div class="flex items-center justify-between mb-3"><h3 class="font-title font-bold text-base">Buku Kas Madrasah</h3>' +
        (canManage ? '<button type="button" id="btn-kas-add" class="btn-pill btn-mint text-xs">Catat Kas</button>' : '') + '</div><div id="kas-tbl">Memuat...</div></div>' +
        '<div class="sirfal-card p-5"><div class="flex items-center justify-between mb-3"><h3 class="font-title font-bold text-base">Penggajian Guru & Staf</h3>' +
        (canManage ? '<button type="button" id="btn-gaji-gen" class="btn-pill btn-primary text-xs">Terbitkan Gaji Bulan Ini</button>' : '') + '</div><div id="gaji-tbl">Memuat...</div></div>' +
      '</div>';

    function loadKG() {
      API.swr('finance.kasList', {}, function (rows) {
        var el = document.getElementById('kas-tbl');
        if (el) el.innerHTML = UI.responsiveTable(rows || [], [
          { key: 'Tanggal', label: 'Tanggal', mono: true },
          { key: 'Jenis', label: 'Arus', render: function (r) { return UI.statusBadge(r.Jenis === 'Masuk' ? 'Lunas' : 'Terlambat'); } },
          { key: 'Kategori', label: 'Kategori' },
          { key: 'Uraian', label: 'Uraian', bold: true },
          { key: 'Nominal', label: 'Nominal', mono: true, render: function (r) { return Exporter.formatRp(r.Nominal); } }
        ]);
      });
      API.swr('finance.gajiList', {}, function (d) {
        var el = document.getElementById('gaji-tbl');
        if (el) el.innerHTML = UI.responsiveTable((d && d.gaji) || [], [
          { key: 'Periode', label: 'Periode', mono: true },
          { key: 'NamaGuru', label: 'Nama Guru / Staf', bold: true },
          { key: 'Jabatan', label: 'Jabatan' },
          { key: 'TotalDiterima', label: 'Take Home Pay', bold: true, mono: true, render: function (r) { return Exporter.formatRp(r.TotalDiterima); } },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
        ]);
      });
    }
    loadKG();

    var btnKas = document.getElementById('btn-kas-add');
    if (btnKas) {
      btnKas.onclick = function () {
        UI.openModal('Catat Transaksi Kas',
          '<form id="form-kas-save" class="flex flex-col gap-3">' +
            '<select name="Jenis" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Masuk</option><option>Keluar</option></select>' +
            '<input required name="Kategori" placeholder="Kategori" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="Uraian" placeholder="Uraian transaksi" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required type="number" name="Nominal" placeholder="Nominal (Rp)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
          '</form>'
        );
        document.getElementById('form-kas-save').onsubmit = async function (e) {
          e.preventDefault();
          var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
          var res = await API.call('finance.kasSave', { row: row });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); loadKG(); }
        };
      };
    }

    var btnGaji = document.getElementById('btn-gaji-gen');
    if (btnGaji) btnGaji.onclick = async function () {
      var res = await API.call('finance.gajiGenerate', { periode: new Date().toISOString().slice(0, 7) });
      UI.toast(res.message, res.success ? 'success' : 'error'); loadKG();
    };
  }

  /* ==========================================================================
   * 3. SETTINGAN KEUANGAN (TARIF, BEASISWA/POTONGAN, PENGINGAT WA H-3/H-0)
   * ========================================================================== */
  function renderSettingKeuangan(body, canManage) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-3">' +
          '<div><h2 class="font-title font-bold text-lg">Pengingat Tagihan & Tunggakan WA (H-3 / H-0)</h2><p class="text-xs text-slate-500">Kirim pesan pengingat otomatis ke wali murid yang memiliki tagihan jatuh tempo atau menunggak.</p></div>' +
          '<button type="button" id="btn-tg-reminder" class="btn-pill btn-emerald text-xs"><span class="material-symbols-outlined text-base">notifications_active</span><span>Pratinjau & Kirim Reminder WA</span></button>' +
        '</div>' +
        '<div class="sirfal-card p-5"><div class="flex items-center justify-between mb-3"><h3 class="font-title font-bold text-base">Master Pos Pembayaran & Tarif</h3>' +
        (canManage ? '<button type="button" id="btn-tarif-add" class="btn-pill btn-mint text-xs">Tambah Pos Tarif</button>' : '') + '</div><div id="tarif-tbl">Memuat...</div></div>' +
        '<div class="sirfal-card p-5"><div class="flex items-center justify-between mb-3"><h3 class="font-title font-bold text-base">Aturan Beasiswa & Potongan</h3>' +
        (canManage ? '<button type="button" id="btn-pot-add" class="btn-pill btn-primary text-xs">Tambah Beasiswa</button>' : '') + '</div><div id="pot-tbl">Memuat...</div></div>' +
      '</div>';

    function loadS() {
      API.swr('master.list', { entity: 'tarif' }, function (rows) {
        var el = document.getElementById('tarif-tbl');
        if (el) el.innerHTML = UI.responsiveTable(rows || [], [
          { key: 'KodeTarif', label: 'Kode', mono: true },
          { key: 'NamaPos', label: 'Nama Pos Pembayaran', bold: true },
          { key: 'Jenis', label: 'Jenis' },
          { key: 'Nominal', label: 'Nominal', mono: true, render: function (r) { return Exporter.formatRp(r.Nominal); } },
          { key: 'Aktif', label: 'Aktif', render: function (r) { return UI.statusBadge(r.Aktif === 'Ya' ? 'Aktif' : 'Nonaktif'); } }
        ]);
      });
      API.swr('discount.list', {}, function (rows) {
        var el = document.getElementById('pot-tbl');
        if (el) el.innerHTML = UI.responsiveTable(rows || [], [
          { key: 'NamaSiswa', label: 'Siswa', bold: true },
          { key: 'Tipe', label: 'Tipe' },
          { key: 'Nilai', label: 'Nilai', mono: true },
          { key: 'Berlaku', label: 'Berlaku' },
          { key: 'Alasan', label: 'Keterangan Beasiswa' }
        ]);
      });
    }
    loadS();

    document.getElementById('btn-tg-reminder').onclick = async function () {
      var prev = await API.call('reminder.preview', {});
      var items = (prev && prev.data) || [];
      UI.openModal('Pengingat Tunggakan & Jatuh Tempo',
        '<div class="flex flex-col gap-3">' +
          '<p class="text-sm">Ditemukan <strong>' + items.length + '</strong> tagihan siap diingatkan via WhatsApp.</p>' +
          '<div class="max-h-56 overflow-y-auto flex flex-col gap-1.5">' + items.slice(0, 15).map(function (c) {
            return '<div class="p-2 rounded-xl bg-light-surface-low dark:bg-dark-surface-2 text-xs flex justify-between"><span><strong>' + UI.esc(c.Nama) + '</strong> • ' + UI.esc(c.NamaTagihan) + '</span><span class="font-mono">' + Exporter.formatRp(c.Jumlah) + '</span></div>';
          }).join('') + '</div>' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Tutup</button>' +
          (items.length ? '<button type="button" id="btn-run-rem" class="btn-pill btn-emerald text-xs">Kirim Antrean WA</button>' : '') + '</div>' +
        '</div>'
      );
      var runBtn = document.getElementById('btn-run-rem');
      if (runBtn) runBtn.onclick = async function () {
        var r = await API.call('reminder.run', {});
        UI.toast(r.message, r.success ? 'success' : 'error'); UI.closeModal();
      };
    };

    var btnT = document.getElementById('btn-tarif-add');
    if (btnT) btnT.onclick = function () {
      UI.openModal('Tambah Pos Pembayaran / Tarif',
        '<form id="form-tarif-save" class="flex flex-col gap-3">' +
          '<input required name="KodeTarif" placeholder="Kode (mis. EKS-2026)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<input required name="NamaPos" placeholder="Nama Pos Pembayaran" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<select name="Jenis" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Bulanan</option><option>Sekali</option></select>' +
          '<input required type="number" name="Nominal" placeholder="Nominal (Rp)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>'
      );
      document.getElementById('form-tarif-save').onsubmit = async function (e) {
        e.preventDefault();
        var row = { Aktif: 'Ya', Tingkat: 'Semua' }; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
        var res = await API.call('master.save', { entity: 'tarif', row: row });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); loadS(); }
      };
    };

    var btnP = document.getElementById('btn-pot-add');
    if (btnP) btnP.onclick = function () {
      var siswa = (App.bootData && App.bootData.siswa) || [];
      UI.openModal('Tambah Beasiswa / Potongan',
        '<form id="form-pot-save" class="flex flex-col gap-3">' +
          '<select name="SubjekID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + siswa.map(function (s) { return '<option value="' + s.SiswaID + '">' + UI.esc(s.NamaLengkap) + '</option>'; }).join('') + '</select>' +
          '<select name="Tipe" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Nominal</option><option>Persen</option><option>Gratis</option></select>' +
          '<input type="number" name="Nilai" value="50000" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<input required name="Alasan" placeholder="Alasan Beasiswa" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>'
      );
      document.getElementById('form-pot-save').onsubmit = async function (e) {
        e.preventDefault();
        var row = { Berlaku: 'Bulanan' }; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
        var res = await API.call('discount.save', { row: row });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); loadS(); }
      };
    };
  }

  /* ==========================================================================
   * 4. LAPORAN KEUANGAN & DANA BOS (GRAFIK + TABEL + EKSPOR EXCEL/WORD/PDF)
   * ========================================================================== */
  function renderLaporanKeuangan(body, canManage) {
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          '<div class="lg:col-span-7 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-2">Grafik Realisasi Pemasukan & BOS</h3>' +
            Charts.barChart([{ label: 'Jul', value: 78 }, { label: 'Agu', value: 92 }, { label: 'Sep', value: 84 }, { label: 'Okt', value: 98 }, { label: 'Nov', value: 89 }, { label: 'Des', value: 114, highlight: true }]) +
          '</div>' +
          '<div class="lg:col-span-5 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-2">Komposisi Status Tagihan</h3>' +
            Charts.donutChart([{ label: 'Lunas', value: 792, color: '#14532D' }, { label: 'Menunggu', value: 24, color: '#D97706' }, { label: 'Tunggakan', value: 48, color: '#DC2626' }], '864', 'Tagihan') +
          '</div>' +
        '</div>' +
        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-title font-bold text-lg">Laporan Dana BOS & Keuangan</h2><p class="text-xs text-slate-500">Siap diaudit dengan ekspor ke Excel, Word, atau PDF resmi.</p></div>' +
          '<div class="flex flex-wrap gap-2">' +
            (canManage ? '<button type="button" id="btn-bos-add" class="btn-pill btn-mint text-xs">Catat Belanja BOS</button>' : '') +
            '<button type="button" id="btn-bos-xlsx" class="btn-pill btn-outline text-xs">Excel</button>' +
            '<button type="button" id="btn-bos-doc" class="btn-pill btn-outline text-xs">Word</button>' +
            '<button type="button" id="btn-bos-pdf" class="btn-pill btn-primary text-xs">PDF BOS</button>' +
          '</div></div>' +
          '<div id="bos-tbl">Memuat...</div>' +
        '</div>' +
      '</div>';

    var outRows = [];
    var cols = [
      { key: 'Tanggal', label: 'Tanggal', mono: true },
      { key: 'NamaKegiatan', label: 'Kegiatan RKAS', bold: true },
      { key: 'Uraian', label: 'Uraian Belanja' },
      { key: 'Kategori', label: 'Kategori' },
      { key: 'NoNota', label: 'No. Nota', mono: true },
      { key: 'Nominal', label: 'Nominal', mono: true, render: function (r) { return Exporter.formatRp(r.Nominal); } },
      { key: 'StatusVerifikasi', label: 'Status', render: function (r) { return UI.statusBadge(r.StatusVerifikasi); } }
    ];

    function loadB() {
      API.swr('finance.bosList', {}, function (d) {
        outRows = (d && d.pengeluaran) || [];
        var el = document.getElementById('bos-tbl');
        if (el) el.innerHTML = UI.responsiveTable(outRows, cols);
      });
    }
    loadB();

    document.getElementById('btn-bos-xlsx').onclick = function () { Exporter.exportExcel('laporan-bos-sim-sirfal', 'BOS', outRows, cols); };
    document.getElementById('btn-bos-doc').onclick = function () { Exporter.exportWord('laporan-bos-sim-sirfal', 'Laporan Realisasi Dana BOS', 'Tahun Anggaran 2026', outRows, cols); };
    document.getElementById('btn-bos-pdf').onclick = function () { Exporter.exportTablePdf('laporan-bos-sim-sirfal', 'Laporan Realisasi Dana BOS', 'Tahun Anggaran 2026', outRows, cols); };

    var addBtn = document.getElementById('btn-bos-add');
    if (addBtn) {
      addBtn.onclick = function () {
        UI.openModal('Catat Pengeluaran Dana BOS',
          '<form id="form-bos-save" class="flex flex-col gap-3">' +
            '<input required name="NamaKegiatan" placeholder="Nama Kegiatan RKAS" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="Uraian" placeholder="Uraian Belanja" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<select name="Kategori" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Belanja Barang</option><option>Belanja Modal</option><option>Honorarium</option></select>' +
            '<input required type="number" name="Nominal" placeholder="Nominal (Rp)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input name="NoNota" placeholder="Nomor Nota / Kwitansi" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
          '</form>'
        );
        document.getElementById('form-bos-save').onsubmit = async function (e) {
          e.preventDefault();
          var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
          var res = await API.call('finance.bosSave', { tipe: 'pengeluaran', row: row });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); loadB(); }
        };
      };
    }
  }

  global.KeuanganView = { render: render };
})(window);
