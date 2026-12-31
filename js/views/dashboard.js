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

  function blokAlfaSaya(a) {
    if (!a || a.status === 'Aman') return '';
    var lebih = a.status === 'Melebihi';
    return '<section class="rounded-3xl p-5 flex flex-wrap items-center gap-4 ' + (lebih ? 'bg-danger-bg text-danger' : 'bg-warning-bg text-amber-900') + '">' +
      '<span class="material-symbols-outlined text-4xl">' + (lebih ? 'report' : 'warning') + '</span>' +
      '<div class="flex-1 min-w-[200px]"><p class="font-title font-bold">' + (lebih ? 'Alfa sudah melebihi batas!' : 'Pengingat: alfa mendekati batas') + '</p>' +
      '<p class="text-sm">Tercatat <b>' + a.alfa + ' hari alfa</b> dari batas <b>' + a.batas + ' hari</b> semester ini' + (lebih ? '. Segera temui wali kelas.' : ' — tersisa ' + a.sisa + ' hari.') + '</p></div>' +
      '<button type="button" onclick="App.navigate(\'app/kesiswaan/rekap_absensi\')" class="btn-pill bg-white text-slate-900 text-xs">Lihat Rekap Kehadiran</button>' +
    '</section>';
  }

  function blokRekapGuru(r) {
    if (!r) return '';
    var h = r.hariIni || {};
    var kartu = function (l, n, w, ik) { return '<div class="rounded-2xl p-3.5 ' + w + ' flex items-center gap-3"><span class="material-symbols-outlined text-2xl">' + ik + '</span><div><p class="font-title font-bold text-xl leading-none">' + n + '</p><p class="text-[11px] mt-1 opacity-80">' + l + '</p></div></div>'; };
    var bawah = (r.perGuru || []).slice(0, 8);
    return '<section class="sirfal-card p-5 flex flex-col gap-4">' +
      '<div class="flex flex-wrap items-center justify-between gap-2"><div><h3 class="font-title font-bold text-base">Rekapitulasi Kehadiran Guru & Staf</h3><p class="text-xs text-slate-500">Hari ini • ' + (h.total || 0) + ' guru & staf aktif • bulan berjalan ' + (r.hariKerja || 0) + ' hari tercatat</p></div>' +
        '<button type="button" onclick="App.navigate(\'app/presensi_guru\')" class="btn-pill btn-outline text-xs">Buka Presensi Guru</button></div>' +
      '<div class="grid grid-cols-2 md:grid-cols-5 gap-3">' +
        kartu('Hadir', h.hadir || 0, 'bg-mint-surface text-on-mint-surface', 'how_to_reg') + kartu('Izin', h.izin || 0, 'bg-info-bg text-info', 'event_busy') +
        kartu('Sakit', h.sakit || 0, 'bg-warning-bg text-amber-900', 'sick') + kartu('Dinas Luar', h.dinas || 0, 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200', 'directions_car') +
        kartu('Belum Presensi', h.belum || 0, 'bg-danger-bg text-danger', 'pending') +
      '</div>' +
      (bawah.length ? '<div><p class="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">Kehadiran bulan ini (terendah lebih dulu)</p>' +
        UI.responsiveTable(bawah, [
          { key: 'nama', label: 'Guru / Staf', bold: true },
          { key: 'hadir', label: 'Hadir', mono: true }, { key: 'terlambat', label: 'Terlambat', mono: true }, { key: 'izin', label: 'Izin', mono: true }, { key: 'sakit', label: 'Sakit', mono: true }, { key: 'tanpaKet', label: 'Tanpa Ket.', mono: true },
          { key: 'persen', label: '% Hadir', render: function (x) { return '<div class="flex items-center gap-2 min-w-[110px]"><div class="flex-1 h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden"><div class="h-full rounded-full ' + (x.persen >= 90 ? 'bg-emerald-500' : x.persen >= 75 ? 'bg-amber-500' : 'bg-red-500') + '" style="width:' + x.persen + '%"></div></div><b class="font-mono text-xs">' + x.persen + '%</b></div>'; } },
          { key: 'hariIni', label: 'Hari Ini', render: function (x) { return x.hariIni === 'Sudah' ? '<span class="text-emerald-700 text-xs font-semibold">✓ Sudah</span>' : '<span class="text-danger text-xs font-semibold">Belum</span>'; } }
        ]) + '</div>' : '') +
    '</section>';
  }

  /* ==========================================================================
   * v1.26.0 DASBOR SUPERADMIN 3 DIMENSI: kehadiran guru, siswa, pembayaran, pengeluaran
   * ========================================================================== */
  var _mode3d = 'bulan';
  function pct(v) { return v === null || v === undefined ? '–' : String(v).replace('.', ',') + '%'; }
  function blokSuper(sum) {
    var g = sum.grafik3d, W = Grafik3D.WARNA, rp = function (n) { return Exporter.formatRp(n).replace(' ', '\u00a0'); }, seri = g[_mode3d], kini = seri[seri.length - 1], sebut = { hari: 'hari ini', bulan: 'bulan ini', tahun: 'tahun ini' }[_mode3d];
    var kol = function (k) { return seri.map(function (s) { return s[k]; }); }, label = seri.map(function (s) { return s.label; });
    var kartu = function (j, w, p, besar, ket, ke) {
      return '<button type="button" class="g3-kartu" onclick="App.navigate(\'app/' + ke + '\')"><h3>' + j + '</h3>' + Grafik3D.tabung({ label: j, warna: w, persen: p }) + '<p class="g3-besar">' + besar + '</p><p class="g3-ket">' + ket + '</p></button>';
    };
    var pKeluar = kini.masuk ? Math.round(kini.keluar / kini.masuk * 1000) / 10 : null, h = (sum.rekapGuru || {}).hariIni || {}, sh = g.siswaHariIni || {};
    var panel = function (j, ket, isi, lebar) { return '<article class="sirfal-card p-5 flex flex-col gap-2 min-w-0 ' + (lebar || '') + '"><div><h3 class="font-title font-bold text-base">' + j + '</h3><p class="text-xs text-slate-500 dark:text-slate-400">' + ket + '</p></div>' + isi + '</article>'; };
    var status = function (w, daftar, kosong) { return Grafik3D.batang(daftar.map(function (x) { return x[0]; }), [{ nama: 'Jumlah', warna: w, nilai: daftar.map(function (x) { return x[1] || 0; }) }], { tanpaSumbu: true, lebar: 480, minLebar: 300, tinggi: 200, lebarBatang: 44, lipat: true, kaki: 40, angka: function (v) { return Number(v).toLocaleString('id-ID'); }, kosong: kosong, label: 'Status kehadiran hari ini' }); };
    return '<section id="dasbor3d" class="flex flex-col gap-5"><div class="g3-panggung">' +
        '<div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-headline font-bold text-xl sm:text-2xl">Ringkasan Madrasah</h2><p class="text-sm text-emerald-100">' + Number(g.siswaAktif).toLocaleString('id-ID') + ' siswa aktif, ' + g.guruAktif + ' guru dan staf. Kas dan BOS ' + rp(sum.saldoKasDanBos || 0) + '.</p></div>' +
          '<div class="g3-segmen" role="group" aria-label="Rentang waktu">' + [['hari', 'Hari Ini'], ['bulan', 'Bulan'], ['tahun', 'Tahun']].map(function (m) { return '<button type="button" data-mode3d="' + m[0] + '" aria-pressed="' + (m[0] === _mode3d) + '">' + m[1] + '</button>'; }).join('') + '</div></div>' +
        '<div class="g3-rak">' +
          kartu('Kehadiran Guru', W.guru, kini.guru, pct(kini.guru), kini.guru === null ? 'Belum ada presensi ' + sebut + '.' : 'Hadir dan dinas luar ' + sebut + '.', 'presensi_guru') +
          kartu('Kehadiran Siswa', W.siswa, kini.siswa, pct(kini.siswa), kini.siswa === null ? 'Belum ada presensi ' + sebut + '.' : 'Dari presensi yang tercatat ' + sebut + '.', 'kesiswaan/rekap_absensi') +
          kartu('Pembayaran', W.bayar, g.persenLunas, pct(g.persenLunas), 'Tagihan sudah lunas. Masuk ' + sebut + ' ' + rp(kini.bayar) + ', tunggakan ' + rp(sum.totalTunggakan || 0) + '.', 'keuangan/pembayaran') +
          kartu('Pengeluaran', pKeluar !== null && pKeluar > 100 ? W.buruk : W.keluar, pKeluar === null ? null : Math.min(100, pKeluar), pKeluar === null ? (kini.keluar ? rp(kini.keluar) : '–') : pct(pKeluar), pKeluar === null ? (kini.keluar ? 'Keluar ' + sebut + ', belum ada penerimaan.' : 'Belum ada transaksi ' + sebut + '.') : 'Dari penerimaan ' + sebut + '. Keluar ' + rp(kini.keluar) + ' dari ' + rp(kini.masuk) + '.', 'keuangan/kas') +
        '</div></div>' +
      '<div data-akhir class="grid grid-cols-1 xl:grid-cols-2 gap-5">' +
        panel('Persentase kehadiran', { hari: '7 hari terakhir', bulan: '6 bulan terakhir', tahun: '4 tahun terakhir' }[_mode3d], Grafik3D.batang(label, [{ nama: 'Guru', warna: W.guru, nilai: kol('guru') }, { nama: 'Siswa', warna: W.siswa, nilai: kol('siswa') }], { maks: 100, format: pct, kosong: 'Belum ada presensi pada rentang ini.', label: 'Persentase kehadiran guru dan siswa' })) +
        panel('Pembayaran dan pengeluaran', 'Dalam rupiah, ' + { hari: '7 hari terakhir', bulan: '6 bulan terakhir', tahun: '4 tahun terakhir' }[_mode3d], Grafik3D.batang(label, [{ nama: 'Pembayaran', warna: W.bayar, nilai: kol('bayar') }, { nama: 'Pengeluaran', warna: W.keluar, nilai: kol('keluar') }], { format: rp, kosong: 'Belum ada pembayaran atau pengeluaran pada rentang ini.', label: 'Pembayaran dan pengeluaran' })) +
        panel('Guru dan staf hari ini', (h.total || 0) + ' orang aktif', status(W.guru, [['Hadir', h.hadir], ['Izin', h.izin], ['Sakit', h.sakit], ['Dinas Luar', h.dinas], ['Belum Presensi', h.belum]], 'Belum ada data guru.')) +
        panel('Siswa hari ini', Number(g.siswaAktif).toLocaleString('id-ID') + ' siswa aktif', status(W.siswa, [['Hadir', sh.Hadir], ['Terlambat', sh.Terlambat], ['Izin', sh.Izin], ['Sakit', sh.Sakit], ['Alfa', sh.Alfa], ['Belum Presensi', sh.Belum]], 'Belum ada data siswa.')) +
      '</div></section>';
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
    var super3d = u.role === 'SUPERADMIN' && !!sum.grafik3d && !!global.Grafik3D;

    container.innerHTML =
      '<div class="flex flex-col gap-6 view-enter">' +
        /* Row 1: Hero Card + 3 Stat Cards (Superadmin: grafik 3 dimensi) */
        (super3d ? blokSuper(sum) : '<section class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">' +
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
        '</section>') +

        /* v1.11: pengingat batas alfa (siswa/ortu) */
        blokAlfaSaya(sum.alfaSaya) +
        /* v1.11: rekap kehadiran guru & staf (Waka Kesiswaan & pimpinan) */
        (super3d ? '' : blokRekapGuru(sum.rekapGuru)) +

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

    if (super3d) {
      Grafik3D.hidupkan(document.getElementById('dasbor3d'));
      container.querySelectorAll('[data-mode3d]').forEach(function (b) { b.onclick = function () { _mode3d = b.getAttribute('data-mode3d'); render(container, boot); }; });
    }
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
