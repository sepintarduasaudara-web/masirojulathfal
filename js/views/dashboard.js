/**
 * dashboard.js — Dashboard Utama Responsif Per Peran (Stitch Finora Design)
 * Menampilkan Hero Card Emerald, 3 Stat Cards, Grafik Bar & Donut dengan Segmented Control,
 * Quick Actions, dan Tabel Aktivitas dengan filter & ekspor Excel/Word/PDF.
 */
(function (global) {
  'use strict';

  var _period = 'Bulan';

  function teksHadir(sum) {
    return sum.presensiTercatat ? (sum.kehadiranPersen + '%') : 'Belum ada';
  }

  function getHeroByRole(u, sum) {
    var r = u.role;
    if (r === 'BENDAHARA') {
      return {
        eyebrow: 'Penerimaan SPP Lunas & Kas',
        value: Exporter.formatRp(sum.totalPenerimaanLunas || 0),
        badge: (sum.antreanVerifikasiBayar || 0) + ' Antrean Bukti',
        trend: 'Tunggakan aktif saat ini: ' + Exporter.formatRp(sum.totalTunggakan || 0),
        ctaText: 'Verifikasi Bayar',
        ctaTarget: 'app/keuangan'
      };
    }
    if (r === 'ORTU' || r === 'SISWA') {
      return {
        eyebrow: r === 'ORTU' ? 'Tagihan Pendidikan Anak Belum Lunas' : 'Tagihan Pendidikan Saya',
        value: Exporter.formatRp(sum.tagihanSayaTotal || 0),
        badge: sum.tagihanSayaTotal > 0 ? 'Ada Tagihan' : 'Lunas',
        trend: 'Pantau presensi, nilai rapor, dan unggah bukti bayar di satu tempat.',
        ctaText: 'Lihat Tagihan',
        ctaTarget: 'app/keuangan'
      };
    }
    if (r === 'GURU' || r === 'WALI_KELAS' || r === 'WAKA_KURIKULUM') {
      return {
        eyebrow: 'Kehadiran Peserta Didik Hari Ini',
        value: teksHadir(sum),
        badge: 'Hari Ini',
        trend: sum.izinMenunggu === null || sum.izinMenunggu === undefined
          ? 'Catat presensi dan jurnal mengajar hari ini.'
          : (sum.izinMenunggu + ' pengajuan izin menunggu verifikasi.'),
        ctaText: 'Presensi & Jurnal',
        ctaTarget: 'app/presensi'
      };
    }
    if (sum.saldoKasDanBos === null || sum.saldoKasDanBos === undefined) {
      return {
        eyebrow: 'Kehadiran Peserta Didik Hari Ini',
        value: teksHadir(sum),
        badge: 'Hari Ini',
        trend: 'Ringkasan kegiatan madrasah sesuai peran Anda.',
        ctaText: 'Lihat Presensi',
        ctaTarget: 'app/presensi'
      };
    }
    return {
      eyebrow: 'Saldo Kas & Dana BOS Madrasah',
      value: Exporter.formatRp(sum.saldoKasDanBos || 0),
      badge: (sum.antreanVerifikasiBayar || 0) + ' Antrean Bukti',
      trend: 'Pengelolaan akademik, presensi, dan keuangan madrasah tersinkron.',
      ctaText: 'Detail Keuangan',
      ctaTarget: 'app/keuangan'
    };
  }

  function render(container, boot) {
    var u = API.getStoredUser() || {};
    var sum = (boot && boot.summary) || {
      totalSiswa: 0, totalGuru: 0, kehadiranPersen: 0, presensiTercatat: 0,
      komposisiHadir: { hadir: 0, izinSakit: 0, alfa: 0 },
      saldoKasDanBos: 0, totalTunggakan: 0, ppdbJumlah: 0, ppdbKuota: 250, aktivitasTerbaru: []
    };

    var hero = getHeroByRole(u, sum);
    var komp = sum.komposisiHadir || { hadir: 0, izinSakit: 0, alfa: 0 };
    var grafik = sum.grafik || { judul: 'Tren', subjudul: '', minggu: [], bulan: [], tahun: [] };
    var barData = (_period === 'Minggu' ? grafik.minggu : (_period === 'Tahun' ? grafik.tahun : grafik.bulan)) || [];
    var adaKeuangan = sum.totalTunggakan !== null && sum.totalTunggakan !== undefined;

    var aktivitas = sum.aktivitasTerbaru || [];

    container.innerHTML =
      '<div class="flex flex-col gap-6 view-enter">' +
        /* Row 1: Hero Card + 3 Stat Cards */
        '<section class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">' +
          '<article class="lg:col-span-5 sirfal-hero-card p-6 flex flex-col justify-between gap-4">' +
            '<div class="flex items-start justify-between gap-3">' +
              '<div>' +
                '<p class="text-xs font-semibold text-emerald-100 uppercase tracking-wider">' + UI.esc(hero.eyebrow) + '</p>' +
                '<p class="font-display font-bold text-3xl sm:text-4xl tabular-nums mt-1">' + UI.esc(hero.value) + '</p>' +
              '</div>' +
              '<span class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold shrink-0">' +
                '<span class="material-symbols-outlined text-sm">trending_up</span><span>' + UI.esc(hero.badge) + '</span>' +
              '</span>' +
            '</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/15">' +
              '<p class="text-sm text-emerald-100 max-w-xs">' + UI.esc(hero.trend) + '</p>' +
              '<button type="button" onclick="App.navigate(\'' + hero.ctaTarget + '\')" class="btn-pill bg-white text-light-primary hover:bg-mint-surface text-xs min-h-[40px] px-4">' + UI.esc(hero.ctaText) + '</button>' +
            '</div>' +
          '</article>' +

          '<article class="lg:col-span-2 sirfal-card p-5 flex flex-col justify-between gap-3">' +
            '<div class="flex items-center justify-between">' +
              '<span class="w-10 h-10 rounded-xl bg-mint-surface text-on-mint-surface flex items-center justify-center"><span class="material-symbols-outlined">groups</span></span>' +
              '<span class="px-2 py-0.5 rounded-full bg-mint-surface text-on-mint-surface text-[11px] font-semibold">Aktif</span>' +
            '</div>' +
            '<div><p class="font-headline font-bold text-2xl tabular-nums">' + Number(sum.totalSiswa || 0).toLocaleString('id-ID') + '</p><p class="text-xs text-slate-500">Siswa • ' + (sum.totalGuru || 0) + ' Guru</p></div>' +
          '</article>' +

          '<article class="lg:col-span-2 sirfal-card p-5 flex flex-col justify-between gap-3">' +
            '<div class="flex items-center justify-between">' +
              '<span class="w-10 h-10 rounded-xl bg-mint-surface text-on-mint-surface flex items-center justify-center"><span class="material-symbols-outlined">fact_check</span></span>' +
              '<span class="px-2 py-0.5 rounded-full bg-mint-surface text-on-mint-surface text-[11px] font-semibold">Hari Ini</span>' +
            '</div>' +
            '<div><p class="font-headline font-bold text-2xl tabular-nums">' + UI.esc(teksHadir(sum)) + '</p><p class="text-xs text-slate-500">Kehadiran Siswa</p></div>' +
          '</article>' +

          (adaKeuangan
            ? '<article class="lg:col-span-3 sirfal-card p-5 flex flex-col justify-between gap-3">' +
                '<div class="flex items-center justify-between">' +
                  '<span class="w-10 h-10 rounded-xl bg-danger-bg text-danger flex items-center justify-center"><span class="material-symbols-outlined">receipt_long</span></span>' +
                  '<span class="px-2.5 py-0.5 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">' + (sum.jumlahTagihanTunggak || 0) + ' Tagihan</span>' +
                '</div>' +
                '<div><p class="font-headline font-bold text-2xl tabular-nums">' + Exporter.formatRp(sum.totalTunggakan || 0) + '</p><p class="text-xs text-slate-500">Total Tunggakan Aktif</p></div>' +
              '</article>'
            : '<article class="lg:col-span-3 sirfal-card p-5 flex flex-col justify-between gap-3">' +
                '<div class="flex items-center justify-between">' +
                  '<span class="w-10 h-10 rounded-xl bg-mint-surface text-on-mint-surface flex items-center justify-center"><span class="material-symbols-outlined">how_to_reg</span></span>' +
                  '<span class="px-2.5 py-0.5 rounded-full bg-mint-surface text-on-mint-surface text-[11px] font-semibold">PPDB</span>' +
                '</div>' +
                '<div><p class="font-headline font-bold text-2xl tabular-nums">' + Number(sum.ppdbJumlah || 0).toLocaleString('id-ID') + ' / ' + Number(sum.ppdbKuota || 0).toLocaleString('id-ID') + '</p><p class="text-xs text-slate-500">Pendaftar / Kuota PPDB</p></div>' +
              '</article>') +
        '</section>' +

        /* Quick Actions Grid (Mobile & Desktop) */
        '<section class="grid grid-cols-4 sm:grid-cols-6 gap-2 sm:gap-4">' +
          [
            ['qr_code_scanner', 'Presensi Siswa', 'kesiswaan', 'presensi_siswa'],
            ['my_location', 'Presensi Guru', 'presensi_guru', ''],
            ['calendar_month', 'Jadwal', 'akademik', 'jadwal'],
            ['payments', 'Tagihan SPP', 'keuangan', 'pembayaran'],
            ['request_quote', 'Honorarium', 'keuangan', 'honor'],
            ['school', 'E-Raport', 'akademik', 'nilai'],
            ['diversity_3', 'Ekstrakurikuler', 'ekskul', ''],
            ['how_to_reg', 'PPDB', 'ppdb', '']
          ].filter(function (q) {
            // Pintasan hanya untuk menu yang memang terlihat oleh peran aktif
            var subs = Auth.subTabs(q[2]);
            return subs.length && (!q[3] || subs.some(function (t) { return t.id === q[3]; }));
          }).slice(0, 6).map(function (q) { return quickAction(q[0], q[1], 'app/' + q[2] + (q[3] ? '/' + q[3] : '')); }).join('') +
        '</section>' +

        /* Row 2: Grafik Batang + Donut Chart */
        '<section class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          '<article class="lg:col-span-8 sirfal-card p-6 flex flex-col justify-between gap-4">' +
            '<div class="flex flex-wrap items-center justify-between gap-3">' +
              '<div><h2 class="font-title font-bold text-lg">' + UI.esc(grafik.judul) + '</h2><p class="text-xs text-slate-500">' + UI.esc(grafik.subjudul) + '</p></div>' +
              '<div class="inline-flex p-1 rounded-full bg-light-surface-container dark:bg-dark-surface-2 gap-1">' +
                ['Minggu', 'Bulan', 'Tahun'].map(function (p) {
                  return '<button type="button" data-period="' + p + '" class="dash-period-btn px-3.5 py-1.5 rounded-full text-xs font-semibold ' + (_period === p ? 'bg-light-primary text-white shadow-sm' : 'text-slate-600 dark:text-slate-300') + '">' + p + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            (barData.length ? Charts.barChart(barData) : '<p class="text-sm text-slate-500 py-10 text-center">Belum ada data untuk periode ini.</p>') +
          '</article>' +

          '<article class="lg:col-span-4 sirfal-card p-6 flex flex-col justify-between gap-4">' +
            '<div><h2 class="font-title font-bold text-lg">Komposisi Kehadiran</h2><p class="text-xs text-slate-500">Status kehadiran siswa hari ini</p></div>' +
            Charts.donutChart([
              { label: 'Hadir', value: komp.hadir || 0, color: '#14532D' },
              { label: 'Izin / Sakit', value: komp.izinSakit || 0, color: '#D97706' },
              { label: 'Alfa', value: komp.alfa || 0, color: '#DC2626' }
            ], String(sum.presensiTercatat || 0), 'Tercatat') +
          '</article>' +
        '</section>' +

        /* Row 3: Aktivitas Terbaru + Ekspor Excel/Word/PDF */
        '<section class="sirfal-card p-6 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-3">' +
            '<div><h2 class="font-title font-bold text-lg">Aktivitas & Persetujuan Terbaru</h2><p class="text-xs text-slate-500">Pembaruan lintas modul keuangan, presensi, dan PPDB</p></div>' +
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" id="dash-exp-xlsx" class="btn-pill btn-mint text-xs min-h-[40px] px-4"><span class="material-symbols-outlined text-base">table_view</span><span>Excel</span></button>' +
              '<button type="button" id="dash-exp-doc" class="btn-pill btn-outline text-xs min-h-[40px] px-4"><span class="material-symbols-outlined text-base">description</span><span>Word</span></button>' +
              '<button type="button" id="dash-exp-pdf" class="btn-pill btn-primary text-xs min-h-[40px] px-4"><span class="material-symbols-outlined text-base">picture_as_pdf</span><span>PDF</span></button>' +
            '</div>' +
          '</div>' +
          UI.responsiveTable(aktivitas, [
            { key: 'entitas', label: 'Siswa / Entitas', bold: true },
            { key: 'kode', label: 'NIS / Kode', mono: true },
            { key: 'modul', label: 'Modul' },
            { key: 'waktu', label: 'Waktu' },
            { key: 'keterangan', label: 'Nominal / Keterangan' },
            { key: 'status', label: 'Status', render: function (r) { return UI.statusBadge(r.status); } }
          ]) +
        '</section>' +
      '</div>';

    document.querySelectorAll('.dash-period-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        _period = b.getAttribute('data-period');
        render(container, boot);
      });
    });

    var cols = [
      { key: 'entitas', label: 'Siswa / Entitas' },
      { key: 'kode', label: 'NIS / Kode' },
      { key: 'modul', label: 'Modul' },
      { key: 'waktu', label: 'Waktu' },
      { key: 'keterangan', label: 'Keterangan' },
      { key: 'status', label: 'Status' }
    ];
    document.getElementById('dash-exp-xlsx').onclick = function () { Exporter.exportExcel('ringkasan-sim-sirfal', 'Aktivitas', aktivitas, cols); };
    document.getElementById('dash-exp-doc').onclick = function () { Exporter.exportWord('ringkasan-sim-sirfal', 'Ringkasan Aktivitas Madrasah', 'Periode ' + _period, aktivitas, cols); };
    document.getElementById('dash-exp-pdf').onclick = function () { Exporter.exportTablePdf('ringkasan-sim-sirfal', 'Ringkasan Aktivitas Madrasah', 'Periode ' + _period, aktivitas, cols); };
  }

  function quickAction(icon, label, target) {
    return '<button type="button" onclick="App.navigate(\'' + target + '\')" class="sirfal-card p-3 flex flex-col items-center justify-center gap-1.5 hover:border-emerald-accent/50 min-h-[82px]">' +
      '<span class="w-10 h-10 rounded-xl bg-mint-surface text-on-mint-surface dark:bg-emerald-950 dark:text-emerald-300 flex items-center justify-center"><span class="material-symbols-outlined text-xl">' + icon + '</span></span>' +
      '<span class="text-xs font-semibold text-slate-700 dark:text-slate-200 text-center">' + label + '</span>' +
    '</button>';
  }

  global.DashboardView = { render: render };
})(window);
