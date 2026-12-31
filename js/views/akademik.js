/**
 * akademik.js — Modul Akademik (Jurnal Mengajar, LMS Materi & Tugas, CBT & Ujian Online,
 * Nilai & Raport, Daftar Ekstrakurikuler, Bank Soal, Perpustakaan)
 * + Modul Kesiswaan (Presensi Siswa, Presensi Guru & Staf, BK, PPDB, Rekapitulasi Absensi).
 */
(function (global) {
  'use strict';

  /* ==========================================================================
   * 1. AKADEMIK (7 SUBMENU SESUAI STRUKTUR MENU BARU)
   * ========================================================================== */
  /** Bar submenu sesuai peran aktif (diambil dari struktur menu di auth.js) */
  /**
   * v1.4: navigasi pill submenu dihapus — submenu dipilih dari menu samping
   * (atau laci menu di ponsel). Fungsi tetap ada agar pemanggil lama aman.
   */
  function tabBar() { return ''; }

  function renderAkademik(container, subTab) {
    var tabs = Auth.subTabs('akademik');
    if (!tabs.length) { container.innerHTML = '<p class="text-sm text-slate-500">Menu tidak tersedia untuk peran ini.</p>'; return; }
    if (subTab === 'lms') subTab = 'materi';   // v1.13.10: tautan lama LMS → Sumber Materi Pembelajaran
    var active = tabs.some(function (t) { return t.id === subTab; }) ? subTab : tabs[0].id;

    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        tabBar('akademik', tabs, active) +
        '<div id="akademik-body"></div>' +
      '</div>';

    var body = document.getElementById('akademik-body');
    if (active === 'jadwal') renderJadwalSaya(body);
    else if (active === 'jurnal') renderJurnal(body);
    else if (active === 'lms') renderLms(body);
    else if (active === 'cbt') BankSoalView.renderCbt(body);
    else if (active === 'nilai') renderNilai(body);
    else if (active === 'rekap_nilai') RekapNilaiView.render(body);
    else if (active === 'bank_soal') BankSoalView.renderBankSoal(body);
    else if (active === 'ljk') KoreksiView.render(body);
    else LmsView.render(body);
  }

  /* ==========================================================================
   * JADWAL PELAJARAN PER AKUN (siswa: kelasnya; guru: jadwal mengajarnya)
   * ========================================================================== */
  var _jadwalMode = '';
  var _jadwalKelas = '';
  var _jadwalTampil = '';     // 'minggu' | 'hari' | 'kelas'
  var _jadwalHari = '';
  var HARI_JDW = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  // Palet pastel konsisten per mata pelajaran
  var PALET_JDW = [
    ['#ecfdf5', '#047857', '#a7f3d0'], ['#eff6ff', '#1d4ed8', '#bfdbfe'], ['#fef3c7', '#b45309', '#fde68a'], ['#fdf2f8', '#be185d', '#fbcfe8'],
    ['#f5f3ff', '#6d28d9', '#ddd6fe'], ['#ecfeff', '#0e7490', '#a5f3fc'], ['#fff7ed', '#c2410c', '#fed7aa'], ['#f0fdf4', '#15803d', '#bbf7d0'],
    ['#eef2ff', '#4338ca', '#c7d2fe'], ['#fef2f2', '#b91c1c', '#fecaca'], ['#f7fee7', '#4d7c0f', '#d9f99d'], ['#f0f9ff', '#0369a1', '#bae6fd']
  ];
  function warnaMapel(nama) { var h = 0; String(nama || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return PALET_JDW[h % PALET_JDW.length]; }
  function menit(j) { var m = /^(\d{1,2})[:.](\d{2})/.exec(String(j || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; }
  function ruangFmt(r) { r = String(r || '').trim(); return !r ? '' : /^(r\.|r |ruang|lab|masjid|aula|mushola|perpus|lapangan)/i.test(r) ? r : 'R. ' + r; }
  function jamFmt(j) { var m = /^(\d{1,2})[:.](\d{2})/.exec(String(j || '')); return m ? ('0' + m[1]).slice(-2) + '.' + m[2] : String(j || ''); }

  /** Slot jam unik (urut), dipakai sebagai baris tabel mingguan */
  function slotJadwal(rows) {
    var map = {};
    rows.forEach(function (r) { var k = jamFmt(r.JamMulai) + '–' + jamFmt(r.JamSelesai); map[k] = map[k] || { k: k, mulai: menit(r.JamMulai), selesai: menit(r.JamSelesai) }; });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.mulai - b.mulai || a.selesai - b.selesai; });
  }

  /**
   * Komponen jadwal profesional (dipakai di Akademik & Master Data).
   * opts: { rows, info, judul, bisaPilihKelas, onPilih, kelas }
   */
  function tampilJadwal(el, rows, info, opsi) {
    opsi = opsi || {};
    var now = new Date(), hariIni = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][now.getDay()], mNow = now.getHours() * 60 + now.getMinutes();
    var banyakKelas = {}; rows.forEach(function (r) { banyakKelas[r.KelasID || r.NamaKelas] = 1; });
    var multiKelas = Object.keys(banyakKelas).length > 1;
    var tampil = _jadwalTampil || (multiKelas ? 'kelas' : 'minggu');
    var hariAda = HARI_JDW.filter(function (h) { return h !== 'Sabtu' || rows.some(function (r) { return r.Hari === 'Sabtu'; }); });
    var hariPilih = _jadwalHari || (hariAda.indexOf(hariIni) > -1 ? hariIni : hariAda[0]);
    var hitung = function (k) { var o = {}; rows.forEach(function (r) { if (r[k]) o[r[k]] = 1; }); return Object.keys(o).length; };
    var hariIniRows = rows.filter(function (r) { return r.Hari === hariIni; }).sort(function (a, b) { return menit(a.JamMulai) - menit(b.JamMulai); });
    var sedang = hariIniRows.filter(function (r) { return menit(r.JamMulai) <= mNow && mNow < menit(r.JamSelesai); });
    var berikut = hariIniRows.filter(function (r) { return menit(r.JamMulai) > mNow; })[0];
    var sorot = sedang.length && !multiKelas ? sedang[0] : null;

    var kartuStat = function (ikon, nilai, label, warna) {
      return '<div class="flex items-center gap-3 p-3 rounded-2xl bg-white dark:bg-dark-surface-2 border border-slate-200/70 dark:border-white/10"><span class="w-10 h-10 rounded-xl flex items-center justify-center ' + warna + '"><span class="material-symbols-outlined text-xl">' + ikon + '</span></span><div><p class="font-title font-bold text-lg leading-none">' + nilai + '</p><p class="text-[11px] text-slate-500 mt-1">' + label + '</p></div></div>';
    };
    var blokMapel = function (r, kecil, tampilKelas) {
      var w = warnaMapel(r.NamaMapel), aktif = r.Hari === hariIni && menit(r.JamMulai) <= mNow && mNow < menit(r.JamSelesai);
      return '<div class="jdw-blok rounded-xl px-2.5 py-2 text-left h-full' + (aktif ? ' ring-2 ring-offset-1 ring-emerald-500' : '') + '" style="background:' + w[0] + ';border-left:4px solid ' + w[1] + '">' +
        '<p class="font-semibold leading-tight ' + (kecil ? 'text-[11px]' : 'text-xs') + '" style="color:' + w[1] + '">' + UI.esc(r.NamaMapel || '-') + '</p>' +
        '<p class="text-[10.5px] text-slate-600 leading-tight mt-0.5 truncate">' + UI.esc(r.NamaGuru || '-') + '</p>' +
        ((tampilKelas || r.Ruangan) ? '<p class="text-[10px] text-slate-500 leading-tight mt-0.5">' + (tampilKelas ? UI.esc(r.NamaKelas || '') : '') + (tampilKelas && r.Ruangan ? ' · ' : '') + (r.Ruangan ? UI.esc(ruangFmt(r.Ruangan)) : '') + '</p>' : '') +
        (aktif ? '<span class="inline-block mt-1 text-[9.5px] font-bold uppercase tracking-wide text-emerald-700">● Berlangsung</span>' : '') +
      '</div>';
    };

    // ---- Tampilan 1: tabel mingguan (baris jam × kolom hari)
    var mingguan = function () {
      var slot = slotJadwal(rows);
      if (!slot.length) return '';
      return '<div class="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-white/10"><table class="jdw-tabel w-full border-collapse text-sm min-w-[760px]">' +
        '<thead><tr><th class="sticky left-0 z-10 bg-light-primary text-white text-[11px] font-semibold px-3 py-2.5 w-[92px]">Jam</th>' +
        hariAda.map(function (h) { return '<th class="text-[12px] font-semibold px-2 py-2.5 ' + (h === hariIni ? 'bg-emerald-600 text-white' : 'bg-light-primary text-white') + '">' + h + (h === hariIni ? ' <span class="text-[9px] font-normal opacity-90">(hari ini)</span>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
        slot.map(function (sl, i) {
          var kini = mNow >= sl.mulai && mNow < sl.selesai;
          return '<tr class="' + (i % 2 ? 'bg-slate-50/60 dark:bg-white/[0.02]' : 'bg-white dark:bg-transparent') + '">' +
            '<td class="sticky left-0 z-10 px-2 py-2 border-t border-slate-200/70 dark:border-white/10 text-center whitespace-nowrap ' + (kini ? 'bg-emerald-50 dark:bg-emerald-900/40' : 'bg-inherit bg-white dark:bg-dark-surface') + '"><span class="block font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">' + sl.k.split('–')[0] + '</span><span class="block font-mono text-[10px] text-slate-400">' + sl.k.split('–')[1] + '</span><span class="block text-[9.5px] text-slate-400">Jam ke-' + (i + 1) + '</span></td>' +
            hariAda.map(function (h) {
              var isi = rows.filter(function (r) { return r.Hari === h && jamFmt(r.JamMulai) + '–' + jamFmt(r.JamSelesai) === sl.k; });
              return '<td class="p-1.5 align-top border-t border-l border-slate-200/70 dark:border-white/10 ' + (h === hariIni ? 'bg-emerald-50/40 dark:bg-emerald-900/10' : '') + '">' +
                (isi.length ? '<div class="flex flex-col gap-1">' + isi.map(function (r) { return blokMapel(r, isi.length > 1, multiKelas); }).join('') + '</div>' : '<div class="h-full min-h-[46px] rounded-lg border border-dashed border-slate-200 dark:border-white/10"></div>') + '</td>';
            }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';
    };
    // ---- Tampilan 2: per hari (garis waktu)
    var perHari = function () {
      var list = rows.filter(function (r) { return r.Hari === hariPilih; }).sort(function (a, b) { return menit(a.JamMulai) - menit(b.JamMulai) || UI.bandingKelas(a.NamaKelas, b.NamaKelas); });
      return chipHari() + (list.length ? '<ol class="relative flex flex-col gap-2.5 pl-1">' + list.map(function (r, i) {
        var w = warnaMapel(r.NamaMapel), aktif = hariPilih === hariIni && menit(r.JamMulai) <= mNow && mNow < menit(r.JamSelesai), lewat = hariPilih === hariIni && menit(r.JamSelesai) <= mNow;
        return '<li class="flex gap-3 items-stretch ' + (lewat ? 'opacity-60' : '') + '">' +
          '<div class="w-[64px] shrink-0 text-right pt-2"><p class="font-mono text-sm font-bold text-slate-700 dark:text-slate-100">' + jamFmt(r.JamMulai) + '</p><p class="font-mono text-[11px] text-slate-400">' + jamFmt(r.JamSelesai) + '</p></div>' +
          '<div class="flex flex-col items-center"><span class="w-3 h-3 rounded-full mt-3 ' + (aktif ? 'bg-emerald-500 ring-4 ring-emerald-200' : '') + '" style="' + (aktif ? '' : 'background:' + w[1]) + '"></span><span class="flex-1 w-px bg-slate-200 dark:bg-white/10 ' + (i === list.length - 1 ? 'opacity-0' : '') + '"></span></div>' +
          '<div class="flex-1 rounded-2xl p-3.5 border" style="background:' + w[0] + ';border-color:' + w[2] + '">' +
            '<div class="flex flex-wrap items-start justify-between gap-2"><p class="font-semibold text-sm" style="color:' + w[1] + '">' + UI.esc(r.NamaMapel || '-') + '</p>' + (aktif ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">Sedang berlangsung</span>' : '') + '</div>' +
            '<div class="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-xs text-slate-600">' +
              '<span class="inline-flex items-center gap-1"><span class="material-symbols-outlined text-[15px]">person</span>' + UI.esc(r.NamaGuru || '-') + '</span>' +
              '<span class="inline-flex items-center gap-1"><span class="material-symbols-outlined text-[15px]">groups</span>Kelas ' + UI.esc(r.NamaKelas || '-') + '</span>' +
              (r.Ruangan ? '<span class="inline-flex items-center gap-1"><span class="material-symbols-outlined text-[15px]">meeting_room</span>' + UI.esc(r.Ruangan) + '</span>' : '') +
            '</div></div></li>';
      }).join('') + '</ol>' : '<div class="text-center py-10 text-sm text-slate-400"><span class="material-symbols-outlined text-4xl block mb-1">event_available</span>Tidak ada jadwal hari ' + hariPilih + '.</div>');
    };
    // ---- Tampilan 3: per hari, kolom = kelas (untuk semua kelas)
    var perKelas = function () {
      var list = rows.filter(function (r) { return r.Hari === hariPilih; });
      var kls = {}; list.forEach(function (r) { kls[r.KelasID || r.NamaKelas] = r.NamaKelas || r.KelasID; });
      var kolom = Object.keys(kls).sort(function (a, b) { return String(kls[a]).localeCompare(String(kls[b]), 'id', { numeric: true }); });
      var slot = slotJadwal(list);
      return chipHari() + (slot.length ? '<div class="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-white/10"><table class="w-full border-collapse text-sm" style="min-width:' + (110 + kolom.length * 150) + 'px">' +
        '<thead><tr><th class="sticky left-0 z-10 bg-light-primary text-white text-[11px] font-semibold px-3 py-2.5 w-[92px]">Jam</th>' + kolom.map(function (k) { return '<th class="bg-light-primary text-white text-[12px] font-semibold px-2 py-2.5">' + UI.esc(kls[k]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        slot.map(function (sl, i) {
          return '<tr class="' + (i % 2 ? 'bg-slate-50/60 dark:bg-white/[0.02]' : '') + '"><td class="sticky left-0 z-10 bg-white dark:bg-dark-surface px-2 py-2 border-t border-slate-200/70 dark:border-white/10 text-center"><span class="block font-mono text-[11px] font-semibold">' + sl.k.split('–')[0] + '</span><span class="block font-mono text-[10px] text-slate-400">' + sl.k.split('–')[1] + '</span></td>' +
            kolom.map(function (k) {
              var isi = list.filter(function (r) { return (r.KelasID || r.NamaKelas) === k && jamFmt(r.JamMulai) + '–' + jamFmt(r.JamSelesai) === sl.k; });
              return '<td class="p-1.5 align-top border-t border-l border-slate-200/70 dark:border-white/10">' + (isi.length ? '<div class="flex flex-col gap-1">' + isi.map(function (r) { return blokMapel(r, isi.length > 1, false); }).join('') + '</div>' : '<div class="min-h-[46px] rounded-lg border border-dashed border-slate-200 dark:border-white/10"></div>') + '</td>';
            }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>' : '<div class="text-center py-10 text-sm text-slate-400">Tidak ada jadwal hari ' + hariPilih + '.</div>');
    };
    function chipHari() {
      return '<div class="flex flex-wrap gap-1.5 mb-3">' + hariAda.map(function (h) {
        var n = rows.filter(function (r) { return r.Hari === h; }).length;
        return '<button type="button" data-jdw-hari="' + h + '" class="px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ' + (h === hariPilih ? 'bg-light-primary text-white border-light-primary' : 'bg-white dark:bg-dark-surface-2 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-light-primary') + '">' + h + ' <span class="opacity-70">' + n + '</span>' + (h === hariIni ? ' •' : '') + '</button>';
      }).join('') + '</div>';
    }
    var tombolTampil = function (id, ikon, label) {
      return '<button type="button" data-jdw-tampil="' + id + '" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold ' + (tampil === id ? 'bg-white dark:bg-dark-surface shadow text-light-primary' : 'text-slate-500') + '"><span class="material-symbols-outlined text-base">' + ikon + '</span>' + label + '</button>';
    };
    var legenda = (function () {
      var m = {}; rows.forEach(function (r) { if (r.NamaMapel) m[r.NamaMapel] = (m[r.NamaMapel] || 0) + 1; });
      var k = Object.keys(m).sort();
      return k.length ? '<div class="flex flex-wrap gap-1.5 pt-1">' + k.map(function (n) { var w = warnaMapel(n); return '<span class="inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-full" style="background:' + w[0] + ';color:' + w[1] + '"><span class="w-2 h-2 rounded-full" style="background:' + w[1] + '"></span>' + UI.esc(n) + ' <b>' + m[n] + ' JP</b></span>'; }).join('') + '</div>' : '';
    })();

    el.innerHTML =
      '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' +
        kartuStat('schedule', rows.length, 'Jam pelajaran / minggu', 'bg-emerald-50 text-emerald-700') +
        kartuStat('menu_book', hitung('NamaMapel'), 'Mata pelajaran', 'bg-blue-50 text-blue-700') +
        kartuStat(multiKelas ? 'groups' : 'person', multiKelas ? Object.keys(banyakKelas).length : hitung('NamaGuru'), multiKelas ? 'Kelas' : 'Guru pengajar', 'bg-amber-50 text-amber-700') +
        kartuStat('today', hariIniRows.length, 'Jam pelajaran hari ini', 'bg-pink-50 text-pink-700') +
      '</div>' +
      (sorot || (!multiKelas && berikut) ? '<div class="flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-emerald-700 to-emerald-600 text-white">' +
        '<span class="material-symbols-outlined text-2xl">' + (sorot ? 'play_circle' : 'upcoming') + '</span><div class="text-sm"><p class="text-[11px] uppercase tracking-wide opacity-80">' + (sorot ? 'Sedang berlangsung' : 'Berikutnya hari ini') + '</p>' +
        '<p class="font-semibold">' + UI.esc((sorot || berikut).NamaMapel) + ' • ' + jamFmt((sorot || berikut).JamMulai) + '–' + jamFmt((sorot || berikut).JamSelesai) + ' • Kelas ' + UI.esc((sorot || berikut).NamaKelas || '-') + ' • ' + UI.esc((sorot || berikut).NamaGuru || '') + '</p></div></div>' : '') +
      '<div class="flex flex-wrap items-center justify-between gap-2">' +
        '<div class="inline-flex p-1 rounded-full bg-light-surface-low dark:bg-white/5">' + tombolTampil('minggu', 'calendar_view_week', 'Mingguan') + tombolTampil('hari', 'view_agenda', 'Per Hari') + (multiKelas ? tombolTampil('kelas', 'table_chart', 'Per Kelas') : '') + '</div>' +
        '<div class="flex gap-2"><button type="button" data-jdw-unduh="pdf" class="btn-pill btn-outline text-xs min-h-[36px] px-3.5"><span class="material-symbols-outlined text-base">picture_as_pdf</span>PDF</button><button type="button" data-jdw-unduh="xlsx" class="btn-pill btn-mint text-xs min-h-[36px] px-3.5"><span class="material-symbols-outlined text-base">table_view</span>Excel</button></div>' +
      '</div>' +
      (rows.length ? '<div id="jdw-isi">' + (tampil === 'hari' ? perHari() : tampil === 'kelas' && multiKelas ? perKelas() : mingguan()) + '</div>' + legenda
        : '<div class="text-center py-12 text-sm text-slate-400"><span class="material-symbols-outlined text-5xl block mb-2">calendar_month</span>Belum ada jadwal pelajaran.</div>');

    var ulang = function () { tampilJadwal(el, rows, info, opsi); };
    el.querySelectorAll('[data-jdw-tampil]').forEach(function (b) { b.onclick = function () { _jadwalTampil = b.getAttribute('data-jdw-tampil'); ulang(); }; });
    el.querySelectorAll('[data-jdw-hari]').forEach(function (b) { b.onclick = function () { _jadwalHari = b.getAttribute('data-jdw-hari'); ulang(); }; });
    el.querySelectorAll('[data-jdw-unduh]').forEach(function (b) { b.onclick = function () { unduhJadwal(b.getAttribute('data-jdw-unduh'), rows, info, opsi); }; });
  }

  /** PDF (tabel mingguan resmi + TTD) & Excel jadwal */
  function unduhJadwal(jenis, rows, info, opsi) {
    if (!rows.length) { UI.toast('Belum ada jadwal.', 'warning'); return; }
    var kelasMap = {}; rows.forEach(function (r) { kelasMap[r.KelasID || r.NamaKelas] = r.NamaKelas || r.KelasID; });
    var kelasIds = Object.keys(kelasMap).sort(function (a, b) { return UI.bandingKelas(kelasMap[a], kelasMap[b]); });
    var multi = kelasIds.length > 1;
    var hariAda = HARI_JDW.filter(function (h) { return h !== 'Sabtu' || rows.some(function (r) { return r.Hari === 'Sabtu'; }); });
    var namaFile = 'jadwal-pelajaran' + (!multi ? '-' + String(kelasMap[kelasIds[0]] || '').toLowerCase().replace(/[^a-z0-9]+/g, '-') : '');
    var sel = function (list, denganKelas) { return list.map(function (r) { return r.NamaMapel + '\n' + (r.NamaGuru || '') + (denganKelas ? '\n' + (r.NamaKelas || '') : '') + (r.Ruangan ? (denganKelas ? ' · ' : '\n') + ruangFmt(r.Ruangan) : ''); }).join('\n\n'); };
    var tabelMingguan = function (list, denganKelas) {
      var slot = slotJadwal(list);
      return slot.map(function (sl, i) {
        var o = { jam: 'Jam ke-' + (i + 1) + '\n' + sl.k };
        hariAda.forEach(function (h) { o[h] = sel(list.filter(function (r) { return r.Hari === h && jamFmt(r.JamMulai) + '–' + jamFmt(r.JamSelesai) === sl.k; }), denganKelas); });
        return o;
      });
    };
    if (jenis === 'xlsx') {
      var data = rows.map(function (r, i) { return { No: i + 1, Hari: r.Hari, 'Jam Mulai': jamFmt(r.JamMulai), 'Jam Selesai': jamFmt(r.JamSelesai), Kelas: r.NamaKelas, 'Mata Pelajaran': r.NamaMapel, Guru: r.NamaGuru, Ruangan: r.Ruangan || '' }; });
      Exporter.exportExcel(namaFile, 'Jadwal', data, ['No', 'Hari', 'Jam Mulai', 'Jam Selesai', 'Kelas', 'Mata Pelajaran', 'Guru', 'Ruangan'].map(function (k) { return { key: k, label: k }; }));
      return;
    }
    // PDF: satu halaman tabel mingguan resmi per kelas, semua dalam satu berkas
    var kelompok = multi ? kelasIds.map(function (k) { return { judul: 'Kelas ' + kelasMap[k], list: rows.filter(function (r) { return (r.KelasID || r.NamaKelas) === k; }), kelasId: k }; })
      : [{ judul: (opsi.kelasDipilih || /kelas/i.test(info || '')) ? 'Kelas ' + kelasMap[kelasIds[0]] : (info || 'Jadwal mengajar') + (rows[0] && rows[0].NamaGuru ? ' — ' + rows[0].NamaGuru : ''), list: rows, kelasId: kelasIds[0], guru: !(opsi.kelasDipilih || /kelas/i.test(info || '')) }];
    var hex = function (h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; };
    (async function () {
      var kop = await Exporter.ambilKop(), doc = null;
      for (var g = 0; g < kelompok.length; g++) {
        var kel = kelompok[g];
        var wali = kel.kelasId && kop.wali ? kop.wali[kel.kelasId] : null;
        var kanan = kel.guru ? { jabatan: 'Guru Mata Pelajaran', nama: rows[0] && rows[0].NamaGuru, nip: kop.nipGuru && rows[0] ? kop.nipGuru[rows[0].GuruID] : '' }
          : wali && wali.nama ? { jabatan: 'Wali Kelas', nama: wali.nama, nip: wali.nip } : { jabatan: 'Waka Kurikulum', nama: kop.wakaKurikulum, nip: kop.nipWakaKurikulum };
        doc = await Exporter.pdfResmi({
          judul: 'Jadwal Pelajaran', sub: kel.judul, landscape: true, kembalikanDoc: true, lanjutDoc: doc || undefined, kop: kop,
          kolom: [{ key: 'jam', label: 'Jam', w: 26, align: 'center' }].concat(hariAda.map(function (h) { return { key: h, label: h, align: 'center' }; })),
          rows: tabelMingguan(kel.list, kel.guru),
          tabel: { theme: 'grid', styles: { fontSize: 7.5, cellPadding: 1.6, valign: 'middle', halign: 'center', lineColor: [203, 213, 225], lineWidth: 0.15 },
            didParseCell: function (d) {
              if (d.section !== 'body') return;
              if (d.column.index === 0) { d.cell.styles.fillColor = [240, 253, 244]; d.cell.styles.fontStyle = 'bold'; d.cell.styles.textColor = [20, 83, 45]; return; }
              var t = String(d.cell.raw || ''); if (!t) return;
              var w = warnaMapel(t.split('\n')[0]); d.cell.styles.fillColor = hex(w[0]); d.cell.styles.textColor = hex(w[1]);
            } },
          ttd: { kiri: { atas: 'Mengetahui,', jabatan: 'Kepala Madrasah' }, kanan: kanan }
        });
        if (!doc) return;
      }
      Exporter.simpanPdf(doc, 'Jadwal Pelajaran', namaFile);
    })();
  }

  function renderJadwalSaya(body) {
    var u = API.getStoredUser() || {};
    var bisaPilihKelas = ['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN'].indexOf(u.role) > -1;
    var kelas = (App.bootData && App.bootData.kelas) || [];
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div class="flex items-center gap-3"><span class="w-11 h-11 rounded-2xl bg-light-primary text-white flex items-center justify-center"><span class="material-symbols-outlined">calendar_month</span></span><div><h2 class="font-title font-bold text-lg leading-tight">Jadwal Pelajaran</h2><p id="jdw-info" class="text-xs text-slate-500">Memuat...</p></div></div>' +
          '<div class="flex flex-wrap gap-2">' +
            (u.role === 'WALI_KELAS' ? '<select id="jdw-mode" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><option value="">Jadwal mengajar saya</option><option value="kelas" ' + (_jadwalMode === 'kelas' ? 'selected' : '') + '>Jadwal kelas perwalian</option></select>' : '') +
            (bisaPilihKelas ? '<select id="jdw-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs"><option value="">Jadwal mengajar saya</option><option value="__semua" ' + (_jadwalMode === 'semua' ? 'selected' : '') + '>Semua kelas</option>' +
              kelas.map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '" ' + (_jadwalKelas === k.KelasID ? 'selected' : '') + '>Kelas ' + UI.esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' : '') +
          '</div>' +
        '</div>' +
        '<div id="jdw-grid" class="flex flex-col gap-4"><div class="h-40 rounded-2xl bg-light-surface-low dark:bg-white/5 animate-pulse"></div></div>' +
      '</div>';
    function load() {
      var q = { mode: _jadwalMode };
      if (_jadwalKelas) q.kelasId = _jadwalKelas;
      API.swr('jadwal.saya', q, function (d) {
        var rows = (d && d.rows) || [];
        var info = document.getElementById('jdw-info');
        if (info) info.textContent = (d && d.info ? d.info : '') + ' • ' + rows.length + ' jam pelajaran per minggu';
        var grid = document.getElementById('jdw-grid');
        if (grid) tampilJadwal(grid, rows, d && d.info, { kelasDipilih: _jadwalKelas });
      });
    }
    var sm = document.getElementById('jdw-mode');
    if (sm) sm.onchange = function () { _jadwalMode = sm.value; _jadwalTampil = ''; load(); };
    var sk = document.getElementById('jdw-kelas');
    if (sk) sk.onchange = function () {
      if (sk.value === '__semua') { _jadwalMode = 'semua'; _jadwalKelas = ''; }
      else { _jadwalMode = ''; _jadwalKelas = sk.value; }
      _jadwalTampil = ''; load();
    };
    load();
  }
  global.JadwalTampil = { render: tampilJadwal, unduh: unduhJadwal };

  /* Menu utama: Ekstrakurikuler & Presensi Guru & Staf */
  function renderEkskulUtama(container) {
    container.innerHTML = '<div class="flex flex-col gap-5 view-enter"><div id="ekskul-utama-body"></div></div>';
    renderEkskul(document.getElementById('ekskul-utama-body'));
  }

  function renderPresensiGuruUtama(container) {
    container.innerHTML = '<div class="flex flex-col gap-5 view-enter"><div id="presguru-utama-body"></div></div>';
    renderPresensiGuru(document.getElementById('presguru-utama-body'));
  }

  function renderJurnal(body) {
    var canSupervisi = Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM']);
    body.innerHTML =
      '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
        '<div class="lg:col-span-4 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Isi Jurnal Mengajar</h3>' +
          '<form id="form-jurnal-save" class="flex flex-col gap-3">' +
            // v1.13.8: kelas & mapel dari submenu Kelas / Mata Pelajaran; kehadiran dari Rekap Kehadiran Harian
            '<label class="text-xs font-semibold flex flex-col gap-1">Tanggal Mengajar<input required type="date" name="Tanggal" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
            '<label class="text-xs font-semibold flex flex-col gap-1">Kelas<select required name="KelasID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="">Memuat kelas…</option></select></label>' +
            '<label class="text-xs font-semibold flex flex-col gap-1">Mata Pelajaran<select required name="MapelID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="">Memuat mata pelajaran…</option></select></label>' +
            '<textarea required name="Materi" rows="3" placeholder="Materi pokok & capaian..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
            '<div id="jrn-hadir" class="rounded-xl bg-light-surface-low dark:bg-dark-surface-2 p-3 text-xs text-slate-500">Pilih kelas & tanggal untuk mengambil kehadiran dari Rekap Kehadiran Harian.</div>' +
            '<textarea name="Catatan" rows="2" placeholder="Catatan (opsional). Kosongkan → otomatis berisi rincian sakit/izin/alfa." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
            '<button type="submit" class="btn-pill btn-primary text-xs">Simpan Jurnal</button>' +
          '</form></div>' +
        '<div class="lg:col-span-8 sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><h3 class="font-title font-bold text-base">Daftar Jurnal Mengajar & Supervisi</h3>' +
            '<div class="flex gap-2"><button type="button" id="jrn-pdf" class="btn-pill btn-outline text-xs min-h-[36px] px-3.5"><span class="material-symbols-outlined text-base">picture_as_pdf</span>PDF</button><button type="button" id="jrn-xlsx" class="btn-pill btn-mint text-xs min-h-[36px] px-3.5"><span class="material-symbols-outlined text-base">table_view</span>Excel</button></div></div>' +
          '<div class="flex flex-wrap gap-2 text-xs">' +
            '<label class="flex items-center gap-1">Dari <input type="date" id="jrn-dari" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1"></label>' +
            '<label class="flex items-center gap-1">s.d. <input type="date" id="jrn-sampai" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1"></label>' +
            '<select id="jrn-guru" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1"><option value="">Semua guru</option></select>' +
            '<select id="jrn-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1"><option value="">Semua kelas</option></select>' +
          '</div><div id="jurnal-tbl">Memuat...</div></div>' +
      '</div>';

    var fJ = document.getElementById('form-jurnal-save');
    var tglIso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
    fJ.Tanggal.value = tglIso(new Date()); fJ.Tanggal.max = tglIso(new Date());
    var refJ = null, nomorHadir = 0;
    function muatHadirJ() {
      var el = document.getElementById('jrn-hadir'), k = fJ.KelasID.value, t = fJ.Tanggal.value;
      if (!el) return;
      if (!k) { el.innerHTML = 'Pilih kelas & tanggal untuk mengambil kehadiran dari Rekap Kehadiran Harian.'; return; }
      var ke = ++nomorHadir;
      el.innerHTML = 'Mengambil rekap kehadiran harian…';
      API.call('jurnal.kehadiran', { KelasID: k, Tanggal: t }).then(function (r) {
        if (ke !== nomorHadir || !document.getElementById('jrn-hadir')) return;
        if (!r.success) { el.innerHTML = '<span class="text-danger">' + UI.esc(r.message) + '</span>'; return; }
        var d = r.data;
        el.innerHTML = '<div class="grid grid-cols-2 gap-2 text-center">' +
            '<div class="rounded-lg bg-white dark:bg-dark-surface p-2"><p class="text-[11px] text-slate-500">Hadir</p><p class="font-headline font-extrabold text-xl text-emerald-700 dark:text-emerald-300">' + d.hadir + '</p></div>' +
            '<div class="rounded-lg bg-white dark:bg-dark-surface p-2"><p class="text-[11px] text-slate-500">Tidak Hadir</p><p class="font-headline font-extrabold text-xl text-danger">' + d.tidakHadir + '</p></div>' +
          '</div>' +
          '<p class="mt-2">Sakit ' + d.sakit + ' • Izin ' + d.izin + ' • Alfa ' + d.alfa + ' • dari ' + d.jumlahSiswa + ' siswa' + (d.belumTercatat ? ' • <b class="text-amber-600">' + d.belumTercatat + ' belum tercatat</b>' : '') + '</p>' +
          '<p class="mt-1 text-[11px]">Sumber: Rekapitulasi Kehadiran Harian (otomatis, tidak bisa diketik manual).</p>';
      });
    }
    API.call('jurnal.referensi', {}).then(function (r) {
      if (!r.success || !document.getElementById('form-jurnal-save')) return;
      refJ = r.data;
      var jdwHari = (refJ.jadwal || []).filter(function (j) { return j.Hari === refJ.hariIni; });
      var kelasSaya = {}, mapelSaya = {};
      (refJ.jadwal || []).forEach(function (j) { kelasSaya[j.KelasID] = 1; mapelSaya[j.MapelID] = 1; });
      var opsiGrup = function (list, idKey, namaKey, saya, labelSaya) {
        var a = list.filter(function (x) { return saya[x[idKey]]; }), b = list.filter(function (x) { return !saya[x[idKey]]; });
        var o = function (x) { return '<option value="' + UI.esc(x[idKey]) + '">' + UI.esc(x[namaKey]) + '</option>'; };
        return '<option value="">— Pilih —</option>' + (a.length ? '<optgroup label="' + labelSaya + '">' + a.map(o).join('') + '</optgroup><optgroup label="Semua">' + b.map(o).join('') + '</optgroup>' : b.map(o).join(''));
      };
      fJ.KelasID.innerHTML = opsiGrup(refJ.kelas || [], 'KelasID', 'NamaKelas', kelasSaya, 'Kelas yang Anda ajar');
      fJ.MapelID.innerHTML = opsiGrup(refJ.mapel || [], 'MapelID', 'NamaMapel', mapelSaya, 'Mapel yang Anda ampu');
      if (jdwHari.length) { fJ.KelasID.value = jdwHari[0].KelasID; fJ.MapelID.value = jdwHari[0].MapelID; muatHadirJ(); }
    });
    fJ.KelasID.onchange = function () {
      // mapel otomatis mengikuti jadwal guru untuk kelas tersebut (bila ada)
      var cocok = refJ && (refJ.jadwal || []).filter(function (j) { return j.KelasID === fJ.KelasID.value; });
      if (cocok && cocok.length && !fJ.MapelID.value) fJ.MapelID.value = cocok[0].MapelID;
      muatHadirJ();
    };
    fJ.Tanggal.onchange = muatHadirJ;
    fJ.onsubmit = async function (e) {
      e.preventDefault();
      var row = { Tanggal: fJ.Tanggal.value, KelasID: fJ.KelasID.value, MapelID: fJ.MapelID.value, Materi: fJ.Materi.value, Catatan: fJ.Catatan.value };
      var res = await API.call('jurnal.save', { row: row });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { fJ.Materi.value = ''; fJ.Catatan.value = ''; loadJ(); muatHadirJ(); }
    };

    var semuaJurnal = [];
    var hariIni = new Date(), awalBulan = new Date(hariIni.getFullYear(), hariIni.getMonth(), 1);
    var iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
    void awalBulan; void iso; // filter tanggal kosong = semua jurnal (tidak ada data yang tersembunyi)
    var tersaring = function () {
      var dari = document.getElementById('jrn-dari').value, sampai = document.getElementById('jrn-sampai').value, g = document.getElementById('jrn-guru').value, k = document.getElementById('jrn-kelas').value;
      return semuaJurnal.filter(function (r) { var t = String(r.Tanggal || '').slice(0, 10); return (!dari || t >= dari) && (!sampai || t <= sampai) && (!g || (r.GuruID || r.NamaGuru) === g) && (!k || r.NamaKelas === k); })
        .sort(function (a, b) { return String(a.Tanggal).localeCompare(String(b.Tanggal)); });
    };
    var isiPilihan = function () {
      var gs = {}, ks = {}; semuaJurnal.forEach(function (r) { gs[r.GuruID || r.NamaGuru] = r.NamaGuru || r.GuruID; if (r.NamaKelas) ks[r.NamaKelas] = 1; });
      var sg = document.getElementById('jrn-guru'), sk = document.getElementById('jrn-kelas'), vg = sg.value, vk = sk.value;
      sg.innerHTML = '<option value="">Semua guru</option>' + Object.keys(gs).sort(function (a, b) { return String(gs[a]).localeCompare(String(gs[b])); }).map(function (x) { return '<option value="' + UI.esc(x) + '"' + (x === vg ? ' selected' : '') + '>' + UI.esc(gs[x]) + '</option>'; }).join('');
      sk.innerHTML = '<option value="">Semua kelas</option>' + Object.keys(ks).sort(UI.bandingKelas).map(function (x) { return '<option' + (x === vk ? ' selected' : '') + '>' + UI.esc(x) + '</option>'; }).join('');
      sg.parentNode && (sg.style.display = Object.keys(gs).length > 1 ? '' : 'none');
    };
    ['jrn-dari', 'jrn-sampai', 'jrn-guru', 'jrn-kelas'].forEach(function (id) { document.getElementById(id).onchange = function () { gambarJ(); }; });
    var kolomJ = [{ key: 'no', label: 'No', w: 9, align: 'center' }, { key: 'Tanggal', label: 'Tanggal', w: 22, align: 'center' }, { key: 'NamaKelas', label: 'Kelas', w: 18, align: 'center' }, { key: 'NamaMapel', label: 'Mata Pelajaran', w: 34 }, { key: 'Materi', label: 'Materi Pokok / Capaian' }, { key: 'JumlahHadir', label: 'Hadir', w: 14, align: 'center' }, { key: 'JumlahTidakHadir', label: 'Tdk Hadir', w: 16, align: 'center' }, { key: 'Catatan', label: 'Catatan', w: 40 }, { key: 'StatusPengesahan', label: 'Supervisi', w: 22, align: 'center' }];
    var periodeTeks = function () { var d = document.getElementById('jrn-dari').value, s = document.getElementById('jrn-sampai').value; return 'Periode ' + (d ? Exporter.tglPanjangId(d) : 'awal') + ' s.d. ' + (s ? Exporter.tglPanjangId(s) : 'sekarang'); };
    document.getElementById('jrn-xlsx').onclick = function () {
      var list = tersaring(); if (!list.length) { UI.toast('Tidak ada jurnal pada filter ini.', 'warning'); return; }
      Exporter.exportExcel('jurnal-mengajar', 'Jurnal Mengajar', list.map(function (r, i) { return Object.assign({ no: i + 1 }, r, { StatusPengesahan: r.StatusPengesahan || 'Menunggu' }); }), [{ key: 'no', label: 'No' }, { key: 'Tanggal', label: 'Tanggal' }, { key: 'NamaGuru', label: 'Guru' }].concat(kolomJ.slice(2)));
    };
    document.getElementById('jrn-pdf').onclick = function () {
      var list = tersaring(); if (!list.length) { UI.toast('Tidak ada jurnal pada filter ini.', 'warning'); return; }
      UI.withBusy(this, async function () {
        var kop = await Exporter.ambilKop(), doc = null, perGuru = {};
        list.forEach(function (r) { var k = r.GuruID || r.NamaGuru || '-'; (perGuru[k] = perGuru[k] || []).push(r); });
        var guruIds = Object.keys(perGuru).sort(function (a, b) { return String(perGuru[a][0].NamaGuru).localeCompare(String(perGuru[b][0].NamaGuru)); });
        for (var i = 0; i < guruIds.length; i++) {
          var rg = perGuru[guruIds[i]], g0 = rg[0];
          var mapel = {}; rg.forEach(function (r) { if (r.NamaMapel) mapel[r.NamaMapel] = 1; });
          doc = await Exporter.pdfResmi({ judul: 'Jurnal Mengajar Guru', sub: periodeTeks(), landscape: true, kembalikanDoc: true, lanjutDoc: doc || undefined, kop: kop,
            info: [['Nama Guru', ': ' + (g0.NamaGuru || '-'), 'Mata Pelajaran', ': ' + Object.keys(mapel).join(', ')], ['NUPTK/NIP', ': ' + ((kop.nipGuru || {})[g0.GuruID] || '-'), 'Jumlah Pertemuan', ': ' + rg.length + ' kali' + (kop.tahunAjaran ? '  •  ' + kop.tahunAjaran : '')]],
            kolom: kolomJ, rows: rg.map(function (r, n) { return Object.assign({}, r, { no: n + 1, Tanggal: String(r.Tanggal || '').slice(0, 10), StatusPengesahan: r.StatusPengesahan || 'Menunggu' }); }),
            tabel: { styles: { fontSize: 8, cellPadding: 1.6, overflow: 'linebreak', valign: 'top' } },
            tempatTtd: 'kecamatan', // v1.13.8: pengesahan = kecamatan + tanggal cetak
            ttd: { kiri: { atas: 'Mengetahui,', jabatan: 'Kepala Madrasah' }, kanan: { jabatan: 'Guru Mata Pelajaran', nama: g0.NamaGuru, nip: (kop.nipGuru || {})[g0.GuruID] || '' } } });
          if (!doc) return;
        }
        var g = document.getElementById('jrn-guru').value;
        Exporter.simpanPdf(doc, 'Jurnal Mengajar', 'jurnal-mengajar' + (guruIds.length === 1 ? '-' + String(perGuru[guruIds[0]][0].NamaGuru || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) : g ? '' : '-semua-guru'));
      });
    };
    function gambarJ() {
      var el = document.getElementById('jurnal-tbl'); if (!el) return;
      var rows = tersaring().slice().reverse();
      el.innerHTML = UI.responsiveTable(rows, kolomTampilJ);
      el.querySelectorAll('[data-sah-jrn]').forEach(function (b) {
        b.onclick = async function () {
          var res = await API.call('jurnal.approve', { JurnalID: b.getAttribute('data-sah-jrn') });
          UI.toast(res.message, res.success ? 'success' : 'error'); loadJ();
        };
      });
    }
    var kolomTampilJ = [];
    function loadJ() {
      API.swr('jurnal.list', {}, function (rows) {
        var cols = [
          { key: 'Tanggal', label: 'Tanggal', mono: true },
          { key: 'NamaGuru', label: 'Guru', bold: true },
          { key: 'NamaKelas', label: 'Kelas' },
          { key: 'NamaMapel', label: 'Mapel' },
          { key: 'Materi', label: 'Materi' },
          { key: 'StatusPengesahan', label: 'Supervisi', render: function (r) { return UI.statusBadge(r.StatusPengesahan); } }
        ];
        if (canSupervisi) {
          cols.push({ key: '_sah', label: 'Aksi', render: function (r) {
            return r.StatusPengesahan === 'Disahkan' ? '<span class="text-xs text-slate-400">Sah</span>' : '<button type="button" data-sah-jrn="' + r.JurnalID + '" class="px-3 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Sahkan</button>';
          }});
        }
        semuaJurnal = rows || []; kolomTampilJ = cols;
        if (!document.getElementById('jurnal-tbl')) return;
        isiPilihan(); gambarJ();
      });
    }
    loadJ();
  }

  function renderLms(body) {
    var canPost = Auth.hasRole(['SUPERADMIN', 'WAKA_KURIKULUM', 'GURU', 'WALI_KELAS']);
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex items-center justify-between"><h2 class="font-title font-bold text-lg">LMS Materi, Tugas & Live Class</h2>' +
        (canPost ? '<button type="button" id="btn-lms-add" class="btn-pill btn-primary text-xs">Buat Materi/Tugas</button>' : '') + '</div>' +
        '<div id="lms-list" class="grid grid-cols-1 md:grid-cols-2 gap-4">Memuat...</div>' +
      '</div>';

    function loadL() {
      API.swr('lms.list', {}, function (rows) {
        var el = document.getElementById('lms-list');
        if (!el) return;
        el.innerHTML = (rows || []).map(function (t) {
          return '<article class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 border border-slate-200/60 dark:border-white/10 flex flex-col gap-2">' +
            '<div class="flex items-center justify-between"><span class="px-2.5 py-0.5 rounded-full bg-info-bg text-info text-xs font-semibold">' + UI.esc(t.Tipe || 'Tugas') + ' • ' + UI.esc(t.NamaKelas || '') + '</span><span class="text-xs text-slate-400">Tenggat: ' + UI.esc(t.Tenggat || '-') + '</span></div>' +
            '<h3 class="font-bold text-base">' + UI.esc(t.Judul) + '</h3>' +
            '<p class="text-xs text-slate-600 dark:text-slate-300">' + UI.esc(t.Deskripsi || '') + '</p>' +
            '<p class="text-[11px] text-slate-400">' + UI.esc(t.NamaMapel || '') + ' • ' + UI.esc(t.NamaGuru || '') + '</p>' +
          '</article>';
        }).join('') || '<p class="text-sm text-slate-500">Belum ada materi atau tugas.</p>';
      });
    }
    loadL();

    var btn = document.getElementById('btn-lms-add');
    if (btn) {
      btn.onclick = function () {
        UI.openModal('Buat Materi / Tugas LMS',
          '<form id="form-lms-save" class="flex flex-col gap-3">' +
            '<select name="Tipe" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option>Tugas</option><option>Materi</option><option>Live Class</option></select>' +
            '<input required name="Judul" placeholder="Judul Materi / Tugas *" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="NamaKelas" placeholder="Kelas (mis. VIII-A)" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input required name="NamaMapel" placeholder="Mata Pelajaran" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<input type="date" name="Tenggat" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            '<textarea name="Deskripsi" rows="3" placeholder="Instruksi atau tautan video..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
            '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Publikasikan</button></div>' +
          '</form>'
        );
        document.getElementById('form-lms-save').onsubmit = async function (e) {
          e.preventDefault();
          var row = {}; new FormData(e.target).forEach(function (v, k) { row[k] = v; });
          var res = await API.call('lms.save', { row: row });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) { UI.closeModal(); loadL(); }
        };
      };
    }
  }



  /* v1.13 Cetak E-Raport: per siswa (1 halaman/siswa) atau rekap per kelas — TTD Kepala Madrasah & Wali Kelas */
  /* v1.21.0 Pengaturan raport: judul, tempat & tanggal cetak, catatan wali kelas */
  function catatanRaport(st, rata) {
    if (st.sumber === 'tetap' || rata === '') return st.catatan;
    return st['catatan' + (rata >= st.batasA ? 'A' : rata >= st.batasB ? 'B' : rata >= st.batasC ? 'C' : 'D')] || st.catatan;
  }
  async function setelanRaport() {
    var r = await API.call('raport.setelan', {});
    if (r && r.success) return r.data;
    UI.toast(/tidak dikenal/i.test((r && r.message) || '') ? 'Pengaturan raport belum aktif di server. Pastikan Apps Script sudah versi 1.21.0.' : (r && r.message) || 'Pengaturan raport gagal dimuat.', 'error'); return null;
  }
  async function pengaturanRaport(body) {
    var d = await setelanRaport(); if (!d || !document.body.contains(body)) return;
    var s = d.setelan, I = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm font-normal mt-1', L = 'text-xs font-semibold text-slate-700 dark:text-slate-200 block', e = UI.esc;
    var kop = await Exporter.ambilKop(); if (!document.body.contains(body)) return;
    var kartu = function (ikon, judul, isi) { return '<section class="sirfal-card p-5 flex flex-col gap-4"><h3 class="font-title font-bold text-base flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-white/10"><span class="material-symbols-outlined text-light-primary dark:text-dark-primary">' + ikon + '</span>' + judul + '</h3>' + isi + '</section>'; };
    var angka = function (k) { return '<input name="batas' + k + '" type="number" required min="1" max="100" step="0.1" value="' + e(s['batas' + k]) + '" aria-label="Batas terendah predikat ' + k + '" class="w-20 rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm py-1">'; };
    var pred = function (k, nama, warna) { return '<div><div class="flex flex-wrap items-center gap-2 text-xs font-semibold ' + warna + '"><label for="rs-' + k + '">Catatan Predikat ' + k + ' (' + nama + ')</label><span class="inline-flex items-center gap-2">' + (k === 'D' ? 'rata-rata di bawah batas C' : 'rata-rata mulai ' + angka(k)) + '</span></div><textarea id="rs-' + k + '" name="catatan' + k + '" rows="2" maxlength="400" class="' + I + '">' + e(s['catatan' + k]) + '</textarea></div>'; };
    body.innerHTML = '<form id="rs-form" class="flex flex-col gap-5">' +
      kartu('description', 'Format & Tanggal Cetak Raport', '<label class="' + L + '">Judul Sub-Header Raport<input name="judul" required maxlength="100" value="' + e(s.judul) + '" class="' + I + '"></label><div class="grid grid-cols-1 sm:grid-cols-2 gap-4"><label class="' + L + '">Kota / Tempat Cetak<input name="kota" maxlength="60" value="' + e(s.kota) + '" placeholder="' + e(kop.kota ? 'Otomatis: ' + kop.kota : 'Contoh: Bogor') + '" class="' + I + '"></label><label class="' + L + '">Tanggal Cetak Raport<input name="tanggal" type="date" value="' + e(s.tanggal) + '" class="' + I + '"><span class="block font-normal text-slate-500 mt-1">Kosong = tanggal hari ini.</span></label></div><label class="' + L + '">Isi catatan wali kelas<select name="sumber" class="' + I + '"><option value="predikat"' + (s.sumber !== 'tetap' ? ' selected' : '') + '>Otomatis menurut rata-rata nilai siswa</option><option value="tetap"' + (s.sumber === 'tetap' ? ' selected' : '') + '>Selalu memakai Catatan Default</option></select></label><label class="' + L + '">Catatan Default Wali Kelas<textarea name="catatan" rows="2" maxlength="400" class="' + I + '">' + e(s.catatan) + '</textarea></label>') +
      kartu('edit_note', 'Template Catatan Otomatis Per-Predikat Nilai', pred('A', 'Sangat Baik', 'text-emerald-700 dark:text-emerald-300') + pred('B', 'Baik', 'text-indigo-700 dark:text-indigo-300') + pred('C', 'Cukup', 'text-amber-700 dark:text-amber-300') + pred('D', 'Perlu Bimbingan', 'text-red-700 dark:text-red-300') + '<p class="text-xs text-slate-500">Batas ini hanya untuk memilih catatan wali kelas. Nilai dan predikat tiap mata pelajaran tidak berubah.</p>') +
      '<div class="flex justify-end gap-2"><button type="button" id="rs-batal" class="btn-pill btn-outline text-sm">Batal</button><button type="submit" class="btn-pill btn-primary text-sm"><span class="material-symbols-outlined text-base">check</span>Simpan Pengaturan Raport</button></div></form>';
    global.scrollTo(0, 0); var f = document.getElementById('rs-form'); document.getElementById('rs-batal').onclick = function () { renderNilai(body); };
    f.onsubmit = function (ev) { ev.preventDefault(); UI.withBusy(f.querySelector('[type=submit]'), async function () { var o = {}; Array.prototype.forEach.call(f.elements, function (x) { if (x.name) o[x.name] = x.value; }); var r = await API.call('raport.setelanSave', o); UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) renderNilai(body); }); };
  }

  /* v1.24.0 — nilai per semester */
  var _semNilai = '';
  function daftarSemester() {
    return ((App.bootData || {}).tahunAkademik || []).map(function (t) { return { id: t.TahunAkademikID, tahun: String(t.NamaTahun || ''), sem: t.Semester || '', nama: [t.NamaTahun, t.Semester].filter(Boolean).join(' '), aktif: t.Aktif === 'Ya', selesai: String(t.TanggalSelesai || '').slice(0, 10) }; })
      .sort(function (a, b) { return a.tahun !== b.tahun ? (a.tahun < b.tahun ? 1 : -1) : (b.sem === 'Genap' ? 1 : 0) - (a.sem === 'Genap' ? 1 : 0); });
  }
  function semesterPilih() { var l = daftarSemester(); return l.filter(function (x) { return x.id === _semNilai; })[0] || l.filter(function (x) { return x.aktif; })[0] || { id: '', nama: '', aktif: true, selesai: '' }; }
  async function modalCetakRaport(rows) {
    var semR = semesterPilih();
    if (!rows.length) { UI.toast('Belum ada nilai untuk dicetak.', 'warning'); return; }
    var sr = await setelanRaport(); if (!sr) return; sr = sr.setelan;
    var boot = App.bootData || {}, sisMap = {}, kelasNama = {};
    (boot.siswa || []).forEach(function (s) { sisMap[s.SiswaID] = s; });
    (boot.kelas || []).forEach(function (k) { kelasNama[k.KelasID] = k.NamaKelas; });
    var kelasAda = {}; rows.forEach(function (r) { var k = r.KelasID || (sisMap[r.SiswaID] || {}).KelasID || ''; kelasAda[k] = kelasNama[k] || (sisMap[r.SiswaID] || {}).NamaKelas || k || 'Tanpa kelas'; });
    var kelasIds = Object.keys(kelasAda).sort(function (a, b) { return UI.bandingKelas(kelasAda[a], kelasAda[b]); });
    UI.openModal('Cetak E-Raport',
      '<div class="flex flex-col gap-3 text-sm">' +
        '<label class="flex items-start gap-2 cursor-pointer p-3 rounded-2xl border border-slate-200 dark:border-white/10"><input type="radio" name="rp-jenis" value="siswa" checked class="mt-1"><span><b>Raport per siswa</b><br><span class="text-xs text-slate-500">Satu halaman per siswa: identitas, nilai semua mapel, rata-rata, TTD Kepala Madrasah & Wali Kelas.</span></span></label>' +
        '<label class="flex items-start gap-2 cursor-pointer p-3 rounded-2xl border border-slate-200 dark:border-white/10"><input type="radio" name="rp-jenis" value="rekap" class="mt-1"><span><b>Rekap nilai per kelas</b><br><span class="text-xs text-slate-500">Tabel nilai seluruh siswa per kelas dengan TTD Kepala Madrasah & Wali Kelas.</span></span></label>' +
        '<label class="flex flex-col gap-1"><span class="text-xs font-semibold">Kelas</span><select id="rp-kelas" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + (kelasIds.length > 1 ? '<option value="">Semua kelas (' + kelasIds.length + ')</option>' : '') + kelasIds.map(function (k) { return '<option value="' + UI.esc(k) + '">' + UI.esc(kelasAda[k]) + '</option>'; }).join('') + '</select></label>' +
        '<label class="flex flex-col gap-1"><span class="text-xs font-semibold">Tanggal raport</span><input id="rp-tgl" type="date" value="' + (sr.tanggal || (function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })(new Date())) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
        '<div class="flex justify-end gap-2"><button type="button" id="rp-xlsx" class="btn-pill btn-mint text-sm">Excel</button><button type="button" id="rp-cetak" class="btn-pill btn-primary text-sm"><span class="material-symbols-outlined text-base">picture_as_pdf</span>Cetak PDF</button></div>' +
      '</div>');
    var ambil = function () {
      var k = document.getElementById('rp-kelas').value;
      return rows.filter(function (r) { var kid = r.KelasID || (sisMap[r.SiswaID] || {}).KelasID || ''; return !k || kid === k; });
    };
    document.getElementById('rp-xlsx').onclick = function () {
      var list = ambil();
      Exporter.exportExcel('nilai-raport' + (semR.nama ? '-' + semR.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-') : ''), 'Nilai', list.map(function (r) { var s = sisMap[r.SiswaID] || {}; return Object.assign({ NIS: s.NIS || '', Kelas: kelasAda[r.KelasID || s.KelasID || ''] || s.NamaKelas || '' }, r); }),
        [{ key: 'NIS', label: 'NIS' }, { key: 'NamaSiswa', label: 'Nama Siswa' }, { key: 'Kelas', label: 'Kelas' }, { key: 'NamaMapel', label: 'Mata Pelajaran' }, { key: 'NilaiTugas', label: 'Harian' }, { key: 'NilaiUTS', label: 'UTS' }, { key: 'NilaiUAS', label: 'UAS' }, { key: 'NilaiAkhir', label: 'Nilai Akhir' }, { key: 'Predikat', label: 'Predikat' }, { key: 'Catatan', label: 'Catatan' }]);
    };
    document.getElementById('rp-cetak').onclick = function () {
      var jenis = (document.querySelector('input[name="rp-jenis"]:checked') || {}).value, tgl = document.getElementById('rp-tgl').value, list = ambil();
      UI.withBusy(this, async function () {
        var kop = await Exporter.ambilKop(), doc = null; if (semR.tahun) kop = Object.assign({}, kop, { tahunAjaran: semR.tahun + (semR.sem ? ' — Semester ' + semR.sem : '') });
        var perKelas = {}; list.forEach(function (r) { var k = r.KelasID || (sisMap[r.SiswaID] || {}).KelasID || ''; (perKelas[k] = perKelas[k] || []).push(r); });
        var ttdKelas = function (k) { var w = (kop.wali || {})[k] || {}; return Object.assign({ tanggal: tgl, kiri: { atas: 'Mengetahui,', jabatan: 'Kepala Madrasah' }, kanan: { jabatan: 'Wali Kelas', nama: w.nama, nip: w.nip } }, sr.kota ? { tempat: sr.kota } : {}); };
        var angka = function (v) { var n = Number(v); return v === '' || v === null || v === undefined || isNaN(n) ? '' : String(Math.round(n * 100) / 100); };
        var urutKelas = Object.keys(perKelas).sort(function (a, b) { return UI.bandingKelas(kelasAda[a], kelasAda[b]); });
        for (var i = 0; i < urutKelas.length; i++) {
          var k = urutKelas[i], rk = perKelas[k];
          if (jenis === 'rekap') {
            doc = await Exporter.pdfResmi({ judul: 'Rekap Nilai Hasil Belajar', sub: 'Kelas ' + kelasAda[k] + (kop.tahunAjaran ? ' • ' + kop.tahunAjaran : ''), landscape: true, kembalikanDoc: true, lanjutDoc: doc || undefined, kop: kop,
              kolom: [{ key: 'no', label: 'No', w: 9, align: 'center' }, { key: 'NIS', label: 'NIS', w: 22 }, { key: 'NamaSiswa', label: 'Nama Siswa' }, { key: 'NamaMapel', label: 'Mata Pelajaran' }, { key: 'NilaiTugas', label: 'Harian', w: 16, align: 'center' }, { key: 'NilaiUTS', label: 'UTS', w: 14, align: 'center' }, { key: 'NilaiUAS', label: 'UAS', w: 14, align: 'center' }, { key: 'NilaiAkhir', label: 'Akhir', w: 15, align: 'center' }, { key: 'Predikat', label: 'Pred.', w: 13, align: 'center' }, { key: 'Catatan', label: 'Catatan' }],
              rows: rk.slice().sort(function (a, b) { return String(a.NamaSiswa).localeCompare(String(b.NamaSiswa)) || String(a.NamaMapel).localeCompare(String(b.NamaMapel)); }).map(function (r, n) { return Object.assign({}, r, { no: n + 1, NIS: (sisMap[r.SiswaID] || {}).NIS || '', NilaiTugas: angka(r.NilaiTugas), NilaiUTS: angka(r.NilaiUTS), NilaiUAS: angka(r.NilaiUAS), NilaiAkhir: angka(r.NilaiAkhir) }); }),
              ttd: ttdKelas(k) });
          } else {
            var perSiswa = {}; rk.forEach(function (r) { (perSiswa[r.SiswaID] = perSiswa[r.SiswaID] || []).push(r); });
            var ids = Object.keys(perSiswa).sort(function (a, b) { return String(perSiswa[a][0].NamaSiswa).localeCompare(String(perSiswa[b][0].NamaSiswa)); });
            for (var j = 0; j < ids.length; j++) {
              var s = sisMap[ids[j]] || {}, nl = perSiswa[ids[j]].slice().sort(function (a, b) { return String(a.NamaMapel).localeCompare(String(b.NamaMapel)); });
              var akhir = nl.map(function (r) { return Number(r.NilaiAkhir); }).filter(function (n) { return !isNaN(n); });
              var rata = akhir.length ? Math.round(akhir.reduce(function (a, b) { return a + b; }, 0) / akhir.length * 100) / 100 : '';
              doc = await Exporter.pdfResmi({ catatan: ['Catatan Wali Kelas', catatanRaport(sr, rata)], judul: sr.judul, sub: kop.tahunAjaran ? 'Tahun Pelajaran ' + kop.tahunAjaran : '', kembalikanDoc: true, lanjutDoc: doc || undefined, kop: kop,
                info: [['Nama Siswa', ': ' + (nl[0].NamaSiswa || s.NamaLengkap || ''), 'Kelas', ': ' + (kelasAda[k] || s.NamaKelas || '')], ['NIS / NISN', ': ' + (s.NIS || '-') + ' / ' + (s.NISN || '-'), 'Wali Kelas', ': ' + (((kop.wali || {})[k] || {}).nama || '-')]],
                kolom: [{ key: 'no', label: 'No', w: 9, align: 'center' }, { key: 'NamaMapel', label: 'Mata Pelajaran' }, { key: 'NilaiTugas', label: 'Harian', w: 17, align: 'center' }, { key: 'NilaiUTS', label: 'UTS', w: 14, align: 'center' }, { key: 'NilaiUAS', label: 'UAS', w: 14, align: 'center' }, { key: 'NilaiAkhir', label: 'Nilai Akhir', w: 20, align: 'center' }, { key: 'Predikat', label: 'Predikat', w: 18, align: 'center' }, { key: 'Catatan', label: 'Catatan / Deskripsi' }],
                rows: nl.map(function (r, n) { return Object.assign({}, r, { no: n + 1, NilaiTugas: angka(r.NilaiTugas), NilaiUTS: angka(r.NilaiUTS), NilaiUAS: angka(r.NilaiUAS), NilaiAkhir: angka(r.NilaiAkhir) }); }),
                foot: { NamaMapel: 'Rata-rata', NilaiAkhir: rata === '' ? '' : String(rata) },
                ttd: ttdKelas(k) });
            }
          }
          if (!doc) return;
        }
        if (doc) { Exporter.simpanPdf(doc, jenis === 'rekap' ? 'Rekap Nilai' : 'E-Raport', (jenis === 'rekap' ? 'rekap-nilai' : 'e-raport') + (document.getElementById('rp-kelas').value ? '-' + String(kelasAda[document.getElementById('rp-kelas').value]).toLowerCase().replace(/[^a-z0-9]+/g, '-') : '')); UI.closeModal(); }
      });
    };
  }

  function renderNilai(body) {
    var semua = daftarSemester(), sem = semesterPilih(), bolehAtur = Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM']);
    var canEdit = Auth.hasRole(sem.aktif ? ['SUPERADMIN', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU'] : ['SUPERADMIN', 'WAKA_KURIKULUM']);
    var hariIni = (function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })(new Date());
    var lewat = canEdit && sem.aktif && /^\d{4}-\d{2}-\d{2}$/.test(sem.selesai) && sem.selesai < hariIni;
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div><h2 class="font-title font-bold text-lg">Nilai & E-Raport Siswa</h2><p class="text-xs text-slate-500">Rekap nilai tugas, UTS, UAS, predikat, dan cetak rapor PDF.</p></div>' +
          '<div class="flex flex-wrap gap-2">' +
            (canEdit ? '<button type="button" id="btn-nilai-add" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">add</span><span>Input Nilai</span></button><button type="button" id="btn-nilai-lms" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">quiz</span><span>Ambil dari Kuis & Tugas</span></button>' : '') +
            (bolehAtur ? '<button type="button" id="btn-raport-atur" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">settings</span><span>Pengaturan Raport</span></button>' : '') +
            '<button type="button" id="btn-raport-pdf" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">picture_as_pdf</span><span>Cetak E-Raport PDF</span></button>' +
          '</div>' +
        '</div>' +
        (semua.length ? '<div class="flex flex-wrap items-center gap-3"><label class="text-xs font-semibold flex items-center gap-2">Semester<select id="nilai-sem" class="rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm font-normal">' + semua.map(function (x) { return '<option value="' + UI.esc(x.id) + '"' + (x.id === sem.id ? ' selected' : '') + '>' + UI.esc(x.nama + (x.aktif ? ' (aktif)' : '')) + '</option>'; }).join('') + '</select></label>' + (sem.aktif ? '' : '<span class="text-xs text-slate-500">Arsip nilai semester lama.' + (canEdit ? '' : ' Hanya bisa dilihat dan dicetak.') + '</span>') + '</div>' : '') +
        (lewat ? '<div id="nilai-lewat" class="rounded-2xl bg-danger-bg text-danger p-3 text-sm">Semester <b>' + UI.esc(sem.nama) + '</b> menurut data sudah selesai pada ' + UI.esc(Exporter.tglPanjangId(sem.selesai)) + '. Nilai yang diisi sekarang masih masuk ke semester ini. Untuk mulai semester berikutnya, Superadmin perlu <b>menambah</b> Tahun Akademik baru di Master Data, lalu mengaktifkannya.</div>' : '') +
        '<div id="nilai-lms"></div><div id="nilai-tbl">Memuat...</div>' +
      '</div>';

    var currentRows = [];
    var cols = [
      { key: 'NamaSiswa', label: 'Nama Siswa', bold: true },
      { key: 'NamaMapel', label: 'Mata Pelajaran' },
      { key: 'NilaiTugas', label: 'Rata-rata Nilai Harian', mono: true },
      { key: 'NilaiUTS', label: 'UTS', mono: true },
      { key: 'NilaiUAS', label: 'UAS', mono: true },
      { key: 'NilaiAkhir', label: 'Akhir', bold: true, mono: true },
      { key: 'Predikat', label: 'Predikat', render: function (r) { return '<span class="px-2.5 py-0.5 rounded-full bg-mint-surface text-on-mint-surface font-bold text-xs">' + UI.esc(r.Predikat) + '</span>'; } },
      { key: 'Catatan', label: 'Catatan' }
    ];

    function loadN() {
      API.swr('nilai.list', { tahunAkademikId: sem.id }, function (rows) {
        if (semesterPilih().id !== sem.id) return;
        currentRows = rows || [];
        var el = document.getElementById('nilai-tbl');
        if (el) el.innerHTML = currentRows.length || semua.length < 2 ? UI.responsiveTable(currentRows, cols) : '<p class="text-sm text-slate-500 py-8 text-center">Belum ada nilai untuk semester ' + UI.esc(sem.nama) + '. Nilai semester lain bisa dibuka lewat pilihan Semester.</p>';
      });
    }
    loadN();
    var selSem = document.getElementById('nilai-sem'); if (selSem) selSem.onchange = function () { _semNilai = selSem.value; renderNilai(body); };

    document.getElementById('btn-raport-pdf').onclick = function () { UI.withBusy(this, function () { return modalCetakRaport(currentRows); }); };
    var aturBtn = document.getElementById('btn-raport-atur'); if (aturBtn) aturBtn.onclick = function () { UI.withBusy(aturBtn, function () { return pengaturanRaport(body); }); };

    var addBtn = document.getElementById('btn-nilai-add');
    if (addBtn) addBtn.onclick = function () { inputNilaiKelas(body, currentRows); };
    // v1.23.0: nilai Kuis & Tugas yang belum masuk ke Nilai Harian
    var lmsBtn = document.getElementById('btn-nilai-lms');
    if (lmsBtn) {
      var bukaLms = function (g) { UI.closeModal(); Object.assign(_inNilai, { kelas: g.KelasID, mapel: g.MapelID, jenis: 'NilaiTugas' }); inputNilaiKelas(body, currentRows); };
      lmsBtn.onclick = function () { UI.withBusy(lmsBtn, async function () {
        var r = await API.call('nilai.harianLms', { tahunAkademikId: sem.id }); if (!r || !r.success) { UI.toast(/tidak dikenal/i.test((r && r.message) || '') ? 'Fitur ini belum aktif di server. Pastikan Apps Script sudah versi 1.23.0.' : (r && r.message) || 'Gagal memuat.', 'error'); return; }
        var gr = r.data.grup;
        UI.openModal('Nilai Harian dari Kuis & Tugas', '<div class="flex flex-col gap-2 text-sm">' + (gr.length ? '<p class="text-slate-600 dark:text-slate-300">Pilih kelas dan mata pelajaran. Rata-rata kuis dan tugas mengisi Nilai Harian yang masih kosong, lalu Anda periksa dan simpan.</p>' + gr.map(function (g, i) { return '<button type="button" data-gl="' + i + '" class="w-full text-left flex items-center gap-3 py-3 border-t border-slate-200 dark:border-white/10"><span class="flex-1 min-w-0"><b class="block">' + UI.esc(g.kelas + ' • ' + g.mapel) + '</b><span class="text-xs text-slate-500">' + UI.esc(g.siswa + ' siswa punya nilai' + (g.kosong ? ' • ' + g.kosong + ' belum masuk Nilai Harian' : '') + (g.beda ? ' • ' + g.beda + ' berbeda dari Nilai Harian' : '') + (!g.kosong && !g.beda ? ' • sudah masuk semua' : '')) + '</span></span><span class="material-symbols-outlined text-slate-400">chevron_right</span></button>'; }).join('') : '<p class="text-slate-500">Belum ada kuis atau tugas yang bernilai di kelas dan mata pelajaran Anda.</p>') + '</div>');
        document.querySelectorAll('[data-gl]').forEach(function (b) { b.onclick = function () { bukaLms(gr[Number(b.getAttribute('data-gl'))]); }; });
      }); };
      API.call('nilai.harianLms', { tahunAkademikId: sem.id }).then(function (r) {
        var el = document.getElementById('nilai-lms'); if (!el || !r || !r.success || !el.isConnected) return;
        var n = r.data.grup.reduce(function (a, g) { return a + g.kosong; }, 0); if (!n) return;
        el.innerHTML = '<div class="rounded-2xl bg-mint-surface text-on-mint-surface p-3 text-sm flex flex-wrap items-center justify-between gap-2"><span><b>' + n + ' rata-rata Kuis & Tugas</b> belum masuk ke Nilai Harian.</span><button type="button" class="btn-pill btn-primary text-xs">Periksa</button></div>';
        el.querySelector('button').onclick = function () { lmsBtn.click(); };
      }).catch(function () {});
    }
  }

  /* ==========================================================================
   * v1.13.10 — INPUT NILAI PER KELAS (tabel sederhana ala e-Rapor)
   * No | NISN | Nama | L/P | Nilai (kotak "00" di judul = isi semua) | Ketercapaian
   * ========================================================================== */
  var JENIS_NILAI = { NilaiTugas: 'Nilai Harian', NilaiUTS: 'Nilai UTS', NilaiUAS: 'Nilai UAS' };
  var _inNilai = { kelas: '', mapel: '', jenis: 'NilaiTugas', kkm: 75 };
  try { Object.assign(_inNilai, JSON.parse(localStorage.getItem('sirfal_input_nilai') || '{}')); } catch (e) {}

  function inputNilaiKelas(body, semuaNilai) {
    var st = _inNilai, sem = semesterPilih();
    var boot = App.bootData || {};
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div class="flex items-center gap-3"><button type="button" id="in-kembali" aria-label="Kembali" class="w-10 h-10 rounded-full bg-light-surface-low dark:bg-dark-surface-2 flex items-center justify-center"><span class="material-symbols-outlined">arrow_back</span></button>' +
          '<div><h2 class="font-title font-bold text-lg">Input Nilai per Kelas' + (sem.nama ? ' <span id="in-sem" class="inline-block align-middle text-xs font-semibold px-2.5 py-1 rounded-full ' + (sem.aktif ? 'bg-mint-surface text-on-mint-surface' : 'bg-danger-bg text-danger') + '">Semester ' + UI.esc(sem.nama) + (sem.aktif ? '' : ' (arsip)') + '</span>' : '') + '</h2><p class="text-xs text-slate-500">Pilih kelas, mapel & jenis nilai, isi kolom Nilai, lalu Simpan. Tekan Enter untuk pindah ke siswa berikutnya.</p></div></div>' +
        '</div>' +
        '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' +
          '<label class="text-xs font-semibold flex flex-col gap-1">Kelas<select id="in-kelas" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="">Memuat…</option></select></label>' +
          '<label class="text-xs font-semibold flex flex-col gap-1">Mata Pelajaran<select id="in-mapel" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="">Memuat…</option></select></label>' +
          '<label class="text-xs font-semibold flex flex-col gap-1">Jenis Nilai<select id="in-jenis" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            Object.keys(JENIS_NILAI).map(function (k) { return '<option value="' + k + '"' + (k === st.jenis ? ' selected' : '') + '>' + JENIS_NILAI[k] + '</option>'; }).join('') + '</select></label>' +
          '<label class="text-xs font-semibold flex flex-col gap-1">KKM / KKTP<input id="in-kkm" type="number" min="0" max="100" value="' + Number(st.kkm || 75) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
        '</div>' +
        '<div id="in-lms-info" style="display:none"></div>' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<p id="in-info" class="text-xs text-slate-500"></p>' +
          '<label class="text-xs flex items-center gap-2">Cari:<input id="in-cari" type="search" class="rounded-lg border-slate-300 dark:bg-dark-surface-2 text-sm py-1 w-44"></label>' +
        '</div>' +
        '<div class="overflow-x-auto -mx-1"><table class="w-full text-sm border-collapse min-w-[640px]" id="in-tabel">' +
          '<thead><tr class="border-b-2 border-slate-300 dark:border-white/20 text-left">' +
            '<th class="py-2 px-2 w-10 text-center text-xs text-slate-500">No</th>' +
            '<th class="py-2 px-2 w-32">NISN</th>' +
            '<th class="py-2 px-2">Nama</th>' +
            '<th class="py-2 px-2 w-14 text-center">L/P</th>' +
            '<th class="py-2 px-2 w-44"><div class="flex items-center gap-2">Nilai <input id="in-semua" type="number" min="0" max="100" step="any" placeholder="00" title="Ketik nilai lalu tekan Enter untuk mengisi semua siswa yang masih kosong" class="w-20 rounded-lg border-slate-300 dark:bg-dark-surface-2 text-sm py-1 px-2 font-normal"></div></th>' +
            '<th class="py-2 px-2 w-44 in-lms" style="display:none">Kuis & Tugas</th>' +
            '<th class="py-2 px-2 w-52">Ketercapaian</th>' +
          '</tr></thead><tbody id="in-isi"><tr><td colspan="6" class="py-6 text-center text-slate-500">Pilih kelas & mata pelajaran.</td></tr></tbody></table></div>' +
        '<div class="flex flex-wrap items-center justify-between gap-2 sticky bottom-0 bg-white/95 dark:bg-dark-surface/95 py-3 -mx-5 px-5 border-t border-slate-100 dark:border-white/10">' +
          '<p id="in-ubah" class="text-xs text-slate-500">Belum ada perubahan.</p>' +
          '<div class="flex gap-2"><button type="button" id="in-batal" class="btn-pill btn-outline text-xs">Batal</button><button type="button" id="in-simpan" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">save</span>Simpan Nilai</button></div>' +
        '</div>' +
      '</div>';

    var selK = document.getElementById('in-kelas'), selM = document.getElementById('in-mapel'), selJ = document.getElementById('in-jenis'), inKkm = document.getElementById('in-kkm');
    var siswaKelas = [], lamaPer = {}, ubah = {};
    /* v1.23.0 — Nilai Harian dari rata-rata Kuis & Tugas. Hanya mengisi yang kosong; tersimpan setelah guru menekan Simpan Nilai */
    var lms = null, otomatis = {}, permintaan = 0, angkaId = function (n) { return String(n).replace('.', ','); };
    function ubahanManual() { return Object.keys(ubah).filter(function (k) { return otomatis[k] === undefined || otomatis[k] !== ubah[k]; }).length; }
    function selLms(sid, v) {
      var o = lms && lms.nilai[sid]; if (!o) return '<span class="text-xs text-slate-400">belum ada nilai</span>';
      return '<b class="tabular-nums">' + angkaId(o.r) + '</b> <span class="text-[11px] text-slate-500">' + o.n + ' dari ' + lms.items.length + ' nilai</span>' + (lms.kunci[sid] ? ' <span class="block text-[11px] text-amber-700">' + UI.esc(lms.kunci[sid]) + '</span>' : v !== '' && Number(v) === o.r ? '' : ' <button type="button" data-pakai="' + UI.esc(sid) + '" class="text-xs font-semibold underline text-light-primary dark:text-dark-primary px-1 min-h-[32px]">Pakai</button>');
    }
    function isiDariLms(sid) { var x = document.querySelector('#in-isi .in-nilai[data-sid="' + sid + '"]'); if (!x || !lms.nilai[sid] || lms.kunci[sid]) return false; otomatis[sid] = String(lms.nilai[sid].r); x.value = otomatis[sid]; x.dispatchEvent(new Event('input')); return true; }
    async function muatLms() {
      var ini = ++permintaan, info = document.getElementById('in-lms-info'); lms = null; otomatis = {};
      info.style.display = 'none'; document.querySelectorAll('.in-lms').forEach(function (x) { x.style.display = 'none'; });
      if (st.jenis !== 'NilaiTugas' || !st.kelas || !st.mapel) return;
      var r = await API.call('nilai.harianLms', { KelasID: st.kelas, MapelID: st.mapel, tahunAkademikId: sem.id }); if (ini !== permintaan || !info.isConnected || !r || !r.success || !r.data.items.length) return;
      lms = r.data; var diisi = 0;
      siswaKelas.forEach(function (s2) { var sid = s2.SiswaID, o = lms.nilai[sid], l = nilaiLama(sid); if (o && !lms.kunci[sid] && ubah[sid] === undefined && (l === '' || Number(l) === 0) && o.r !== 0) { ubah[sid] = otomatis[sid] = String(o.r); diisi++; } });
      var nk = lms.items.filter(function (x) { return x.j === 'k'; }).length, nt = lms.items.length - nk;
      info.innerHTML = '<div class="rounded-2xl bg-mint-surface text-on-mint-surface p-3 text-sm flex flex-wrap items-center justify-between gap-3"><div class="flex-1 min-w-[220px]"><b>' + [nk ? nk + ' kuis' : '', nt ? nt + ' tugas' : ''].filter(Boolean).join(' dan ') + '</b> di Sumber Materi untuk kelas ini. ' + (diisi ? diisi + ' nilai kosong sudah diisi rata-ratanya. Periksa, lalu tekan Simpan Nilai.' : 'Nilai yang sudah ada tidak diubah.') + '<span class="block text-xs mt-0.5">Kuis atau tugas yang belum dikerjakan tidak dihitung nol.</span></div><div class="flex flex-wrap gap-2"><button type="button" id="in-lms-rinci" class="btn-pill btn-outline text-xs">Rincian</button><button type="button" id="in-lms-semua" class="btn-pill btn-primary text-xs">Pakai untuk semua</button></div></div>';
      info.style.display = ''; gambar();
      document.getElementById('in-lms-semua').onclick = function () {
        var beda = siswaKelas.filter(function (s2) { var o = lms.nilai[s2.SiswaID], l = ubah[s2.SiswaID] !== undefined ? ubah[s2.SiswaID] : nilaiLama(s2.SiswaID); return o && !lms.kunci[s2.SiswaID] && Number(l || 0) !== o.r; });
        if (!beda.length) { UI.toast('Semua Nilai Harian sudah sama dengan rata-rata Kuis & Tugas.', 'info'); return; }
        if (!confirm('Ganti Nilai Harian ' + beda.length + ' siswa dengan rata-rata Kuis & Tugas? Nilai yang diketik manual atau dari ujian lain ikut diganti. Baru tersimpan setelah Anda menekan Simpan Nilai.')) return;
        beda.forEach(function (s2) { isiDariLms(s2.SiswaID); });
      };
      document.getElementById('in-lms-rinci').onclick = function () {
        UI.openModal('Rincian Kuis & Tugas', '<div class="overflow-x-auto"><table class="w-full text-xs"><thead><tr class="border-b border-slate-300 dark:border-white/20"><th class="text-left py-2 pr-2">Nama</th>' + lms.items.map(function (x) { return '<th class="text-right py-2 px-2 align-bottom min-w-[72px]">' + (x.j === 'k' ? 'Kuis' : 'Tugas') + '<span class="block font-normal text-slate-500">' + UI.esc(x.judul) + '</span></th>'; }).join('') + '<th class="text-right py-2 pl-2">Rata-rata</th></tr></thead><tbody>' + siswaKelas.map(function (s2) { var o = lms.nilai[s2.SiswaID] || { d: {} }; return '<tr class="border-b border-slate-100 dark:border-white/5"><td class="py-1.5 pr-2 font-semibold">' + UI.esc(s2.NamaLengkap) + '</td>' + lms.items.map(function (x) { return '<td class="text-right px-2 tabular-nums">' + (o.d[x.id] === undefined ? '–' : angkaId(o.d[x.id])) + '</td>'; }).join('') + '<td class="text-right pl-2 font-bold tabular-nums">' + (o.r === undefined ? '–' : angkaId(o.r)) + '</td></tr>'; }).join('') + '</tbody></table></div>');
      };
    }
    var simpanState = function () { try { localStorage.setItem('sirfal_input_nilai', JSON.stringify(st)); } catch (e) {} };
    var kembali = function () { if (ubahanManual() && !confirm('Ada nilai yang belum disimpan. Tinggalkan halaman ini?')) return; renderNilai(body); };
    document.getElementById('in-kembali').onclick = kembali;
    document.getElementById('in-batal').onclick = kembali;

    function capai(v) {
      if (v === '' || v === null || v === undefined || isNaN(Number(v))) return '<span class="text-slate-400">—</span>';
      var n = Number(v), kkm = Number(inKkm.value || 0);
      var pred = n >= 90 ? 'A' : n >= 80 ? 'B' : n >= 70 ? 'C' : 'D';
      var ket = n >= 90 ? 'Sangat baik' : n >= 80 ? 'Baik' : n >= 70 ? 'Cukup' : 'Perlu bimbingan';
      return n >= kkm
        ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Tercapai • ' + pred + '</span> <span class="text-[11px] text-slate-500">' + ket + '</span>'
        : '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-danger-bg text-danger text-xs font-semibold">Belum tercapai • ' + pred + '</span> <span class="text-[11px] text-slate-500">' + ket + '</span>';
    }
    function nilaiLama(sid) { var r = lamaPer[sid]; if (!r) return ''; var v = r[st.jenis]; return v === '' || v === null || v === undefined ? '' : (Number(v) === 0 && !r._ada ? '' : v); }
    function infoUbah() {
      var n = Object.keys(ubah).length;
      document.getElementById('in-ubah').innerHTML = n ? '<b class="text-amber-700">' + n + ' nilai berubah</b> — belum disimpan.' : 'Belum ada perubahan.';
      var terisi = siswaKelas.filter(function (s2) { var v = ubah[s2.SiswaID] !== undefined ? ubah[s2.SiswaID] : nilaiLama(s2.SiswaID); return v !== ''; }).length;
      document.getElementById('in-info').textContent = siswaKelas.length ? siswaKelas.length + ' siswa • ' + terisi + ' sudah bernilai • ' + JENIS_NILAI[st.jenis] : '';
    }
    function gambar() {
      var isi = document.getElementById('in-isi');
      if (!st.kelas || !st.mapel) { isi.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-500">Pilih kelas & mata pelajaran.</td></tr>'; infoUbah(); return; }
      siswaKelas = (boot.siswa || []).filter(function (s2) { return s2.KelasID === st.kelas && s2.Status !== 'Nonaktif' && s2.Status !== 'Lulus' && s2.Status !== 'Keluar'; })
        .sort(function (a, b) { return String(a.NamaLengkap).localeCompare(String(b.NamaLengkap), 'id'); });
      lamaPer = {};
      (semuaNilai || []).forEach(function (r) { if (r.MapelID === st.mapel && siswaKelas.some(function (s2) { return s2.SiswaID === r.SiswaID; })) lamaPer[r.SiswaID] = Object.assign({ _ada: true }, r); });
      if (!siswaKelas.length) { isi.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-500">Belum ada siswa aktif di kelas ini.</td></tr>'; infoUbah(); return; }
      isi.innerHTML = siswaKelas.map(function (s2, i) {
        var v = ubah[s2.SiswaID] !== undefined ? ubah[s2.SiswaID] : nilaiLama(s2.SiswaID);
        var jk = /^p/i.test(String(s2.JenisKelamin || '')) ? 'P' : (/^l/i.test(String(s2.JenisKelamin || '')) ? 'L' : '-');
        return '<tr data-cari="' + UI.esc((s2.NamaLengkap + ' ' + (s2.NISN || '') + ' ' + (s2.NIS || '')).toLowerCase()) + '" class="border-b border-slate-100 dark:border-white/5 hover:bg-light-surface-low/60 dark:hover:bg-white/5">' +
          '<td class="py-1.5 px-2 text-center text-xs text-slate-500">' + (i + 1) + '</td>' +
          '<td class="py-1.5 px-2 font-mono text-xs">' + UI.esc(s2.NISN || s2.NIS || '-') + '</td>' +
          '<td class="py-1.5 px-2 font-semibold">' + UI.esc(s2.NamaLengkap) + '</td>' +
          '<td class="py-1.5 px-2 text-center">' + jk + '</td>' +
          '<td class="py-1.5 px-2"><input type="number" min="0" max="100" step="any" inputmode="decimal" data-sid="' + UI.esc(s2.SiswaID) + '" value="' + UI.esc(v) + '" placeholder="00" class="in-nilai w-24 rounded-lg border-slate-300 dark:bg-dark-surface-2 text-sm py-1 px-2 tabular-nums' + (ubah[s2.SiswaID] !== undefined ? ' ring-2 ring-amber-400' : '') + '"></td>' +
          (lms ? '<td class="py-1.5 px-2" data-lms="' + UI.esc(s2.SiswaID) + '">' + selLms(s2.SiswaID, v) + '</td>' : '') +
          '<td class="py-1.5 px-2" data-capai="' + UI.esc(s2.SiswaID) + '">' + capai(v) + '</td>' +
        '</tr>';
      }).join('');
      document.querySelectorAll('.in-lms').forEach(function (x) { x.style.display = lms ? '' : 'none'; });
      isi.onclick = function (e) { var b = e.target.closest('[data-pakai]'); if (b) isiDariLms(b.getAttribute('data-pakai')); };
      var inputs = Array.prototype.slice.call(isi.querySelectorAll('.in-nilai'));
      inputs.forEach(function (inp, idx) {
        inp.addEventListener('input', function () {
          var sid = inp.getAttribute('data-sid'), v = inp.value.trim(), lama = String(nilaiLama(sid));
          if (v !== '' && (Number(v) < 0 || Number(v) > 100)) inp.classList.add('ring-2', 'ring-red-500'); else inp.classList.remove('ring-red-500');
          if (v === lama) { delete ubah[sid]; inp.classList.remove('ring-2', 'ring-amber-400'); } else { ubah[sid] = v; inp.classList.add('ring-2', 'ring-amber-400'); }
          isi.querySelector('[data-capai="' + sid + '"]').innerHTML = capai(v);
          if (lms) isi.querySelector('[data-lms="' + sid + '"]').innerHTML = selLms(sid, v);
          infoUbah();
        });
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); var n2 = inputs.slice(idx + 1).filter(function (x) { return x.closest('tr').style.display !== 'none'; })[0]; if (n2) { n2.focus(); n2.select(); } }
          if (e.key === 'ArrowUp') { e.preventDefault(); var p2 = inputs.slice(0, idx).reverse().filter(function (x) { return x.closest('tr').style.display !== 'none'; })[0]; if (p2) { p2.focus(); p2.select(); } }
        });
      });
      saring();
      infoUbah();
    }
    function saring() {
      var q = String(document.getElementById('in-cari').value || '').toLowerCase().trim();
      document.querySelectorAll('#in-isi tr[data-cari]').forEach(function (tr) { tr.style.display = !q || tr.getAttribute('data-cari').indexOf(q) > -1 ? '' : 'none'; });
    }
    document.getElementById('in-cari').oninput = saring;
    document.getElementById('in-semua').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      var v = this.value.trim();
      if (v === '' || isNaN(Number(v)) || Number(v) < 0 || Number(v) > 100) { UI.toast('Isi angka 0–100.', 'warning'); return; }
      var kosong = Array.prototype.slice.call(document.querySelectorAll('#in-isi .in-nilai')).filter(function (x) { return x.value.trim() === '' && x.closest('tr').style.display !== 'none'; });
      var target = kosong.length ? kosong : (confirm('Semua siswa sudah bernilai. Timpa semua nilai yang tampil dengan ' + v + '?') ? Array.prototype.slice.call(document.querySelectorAll('#in-isi .in-nilai')).filter(function (x) { return x.closest('tr').style.display !== 'none'; }) : []);
      target.forEach(function (x) { x.value = v; x.dispatchEvent(new Event('input')); });
      if (target.length) UI.toast(target.length + ' siswa diisi nilai ' + v + '. Klik Simpan Nilai.', 'info');
    });
    var gantiFilter = function () {
      if (ubahanManual() && !confirm('Ada ' + Object.keys(ubah).length + ' nilai belum disimpan. Ganti pilihan dan buang perubahan?')) { selK.value = st.kelas; selM.value = st.mapel; selJ.value = st.jenis; return; }
      ubah = {}; st.kelas = selK.value; st.mapel = selM.value; st.jenis = selJ.value; simpanState(); lms = null; gambar(); muatLms();
    };
    selK.onchange = gantiFilter; selM.onchange = gantiFilter; selJ.onchange = gantiFilter;
    inKkm.oninput = function () { st.kkm = Number(inKkm.value || 0); simpanState(); document.querySelectorAll('#in-isi .in-nilai').forEach(function (x) { document.querySelector('[data-capai="' + x.getAttribute('data-sid') + '"]').innerHTML = capai(x.value.trim()); }); };

    document.getElementById('in-simpan').onclick = function () {
      var ids = Object.keys(ubah);
      if (!ids.length) { UI.toast('Belum ada nilai yang diubah.', 'info'); return; }
      var salah = ids.filter(function (sid) { var v = ubah[sid]; return v !== '' && (isNaN(Number(v)) || Number(v) < 0 || Number(v) > 100); });
      if (salah.length) { UI.toast(salah.length + ' nilai di luar 0–100. Perbaiki yang bertanda merah.', 'error'); return; }
      var m = (boot.mapel || []).filter(function (x) { return x.MapelID === st.mapel; })[0] || {};
      var items = ids.filter(function (sid) { return ubah[sid] !== ''; }).map(function (sid) {
        var s2 = siswaKelas.filter(function (x) { return x.SiswaID === sid; })[0] || {}, lama = lamaPer[sid] || {};
        // Hanya kolom yang diisi yang dikirim; server memasangkannya ke baris semester ini
        var it = { SiswaID: sid, NamaSiswa: s2.NamaLengkap, KelasID: s2.KelasID, MapelID: st.mapel, NamaMapel: m.NamaMapel || lama.NamaMapel || '', Kolom: st.jenis };
        if (lama.NilaiID) it.NilaiID = lama.NilaiID;
        it[st.jenis] = Number(ubah[sid]);
        return it;
      });
      if (!items.length) { UI.toast('Nilai yang dikosongkan tidak disimpan. Isi angka 0–100.', 'info'); return; }
      var tombol = this;
      UI.withBusy(tombol, async function () {
        var res = await API.call('nilai.saveBatch', { items: items, tahunAkademikId: sem.id });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (!res.success) return;
        ubah = {};
        var r2 = await API.call('nilai.list', { tahunAkademikId: sem.id });
        if (r2.success) semuaNilai = r2.data || [];
        gambar();
      });
    };

    // Pilihan kelas & mapel: dari submenu Kelas / Mata Pelajaran (yang diajar guru di atas)
    API.call('jurnal.referensi', {}).then(function (r) {
      if (!document.getElementById('in-kelas')) return;
      var ref = r.success ? r.data : { kelas: (boot.kelas || []).slice().sort(UI.bandingKelas), mapel: boot.mapel || [], jadwal: [] };
      var kSaya = {}, mSaya = {};
      (ref.jadwal || []).forEach(function (j) { kSaya[j.KelasID] = 1; mSaya[j.MapelID] = 1; });
      var opsi = function (list, id, nama, saya, label, pilih) {
        var a = list.filter(function (x) { return saya[x[id]]; }), b = list.filter(function (x) { return !saya[x[id]]; });
        var o = function (x) { return '<option value="' + UI.esc(x[id]) + '"' + (x[id] === pilih ? ' selected' : '') + '>' + UI.esc(x[nama]) + '</option>'; };
        return '<option value="">— Pilih —</option>' + (a.length ? '<optgroup label="' + label + '">' + a.map(o).join('') + '</optgroup><optgroup label="Semua">' + b.map(o).join('') + '</optgroup>' : b.map(o).join(''));
      };
      var kelasUrut = (ref.kelas || []).slice().sort(UI.bandingKelas);
      if (!kelasUrut.some(function (k) { return k.KelasID === st.kelas; })) st.kelas = '';
      if (!(ref.mapel || []).some(function (x) { return x.MapelID === st.mapel; })) st.mapel = '';
      selK.innerHTML = opsi(kelasUrut, 'KelasID', 'NamaKelas', kSaya, 'Kelas yang Anda ajar', st.kelas);
      selM.innerHTML = opsi(ref.mapel || [], 'MapelID', 'NamaMapel', mSaya, 'Mapel yang Anda ampu', st.mapel);
      gambar(); muatLms();
    });
  }

  function renderEkskul(body) {
    var canWrite = Auth.hasRole(['SUPERADMIN', 'WAKA_KESISWAAN', 'PEMBINA_EKSKUL', 'PEMBINA_OSIS']);
    var canApprove = Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN']);
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Daftar Ekstrakurikuler Madrasah</h3><div id="eks-master-list" class="grid grid-cols-1 md:grid-cols-2 gap-3">Memuat...</div></div>' +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          (canWrite ?
            '<div class="lg:col-span-4 sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Isi Jurnal Pertemuan Ekskul</h3>' +
              '<form id="form-ekskul-jurnal" class="flex flex-col gap-3">' +
                '<select id="sel-ekskul-id" name="EkskulID" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></select>' +
                '<input required type="date" name="Tanggal" value="' + new Date().toISOString().slice(0, 10) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                '<textarea required name="MateriKegiatan" rows="2" placeholder="Materi kegiatan..." class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></textarea>' +
                '<input required type="number" name="JumlahHadir" value="25" placeholder="Jumlah Peserta Hadir" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                '<input name="CatatanPerkembangan" placeholder="Catatan perkembangan" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                '<button type="submit" class="btn-pill btn-primary text-xs">Simpan Jurnal Ekskul</button>' +
              '</form></div>' : '') +
          '<div class="' + (canWrite ? 'lg:col-span-8' : 'lg:col-span-12') + ' sirfal-card p-5">' +
            '<h3 class="font-title font-bold text-base mb-3">Jurnal Ekskul & Supervisi Waka Kesiswaan</h3>' +
            '<div id="ekskul-jurnal-tbl">Memuat...</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var f = document.getElementById('form-ekskul-jurnal');
    if (f) {
      f.onsubmit = async function (e) {
        e.preventDefault();
        var row = {}; new FormData(f).forEach(function (v, k) { row[k] = v; });
        var res = await API.call('ekskul.jurnalSave', { row: row });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { f.reset(); loadE(); }
      };
    }

    function loadE() {
      API.swr('ekskul.list', {}, function (data) {
        var listEl = document.getElementById('eks-master-list');
        if (listEl && data.ekskul) {
          listEl.innerHTML = data.ekskul.map(function (e) {
            return '<div class="p-4 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 flex items-center justify-between gap-3">' +
              '<div><p class="font-bold text-sm">' + UI.esc(e.NamaEkskul) + '</p><p class="text-xs text-slate-500">Pembina: ' + UI.esc(e.NamaPembina) + ' • ' + UI.esc(e.JadwalHari) + ' ' + UI.esc(e.Jam) + '</p></div>' +
              '<span class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Kuota ' + (e.Kuota || 40) + '</span>' +
            '</div>';
          }).join('');
        }
        var sel = document.getElementById('sel-ekskul-id');
        if (sel && data.ekskul) sel.innerHTML = data.ekskul.map(function (e) { return '<option value="' + e.EkskulID + '">' + UI.esc(e.NamaEkskul) + '</option>'; }).join('');

        var cols = [
          { key: 'Tanggal', label: 'Tanggal', mono: true },
          { key: 'NamaEkskul', label: 'Ekstrakurikuler', bold: true },
          { key: 'MateriKegiatan', label: 'Kegiatan' },
          { key: 'JumlahHadir', label: 'Hadir', mono: true },
          { key: 'StatusPengesahan', label: 'Supervisi', render: function (r) { return UI.statusBadge(r.StatusPengesahan); } }
        ];
        if (canApprove) {
          cols.push({ key: '_s', label: 'Aksi', render: function (r) {
            return r.StatusPengesahan === 'Disahkan' ? '<span class="text-xs text-slate-400">Sah</span>' : '<button type="button" data-sah-eks="' + r.JurnalEkskulID + '" class="px-3 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Sahkan</button>';
          }});
        }
        var el = document.getElementById('ekskul-jurnal-tbl');
        if (!el) return;
        el.innerHTML = UI.responsiveTable(data.jurnal || [], cols);
        el.querySelectorAll('[data-sah-eks]').forEach(function (b) {
          b.onclick = async function () {
            var res = await API.call('ekskul.jurnalApprove', { JurnalEkskulID: b.getAttribute('data-sah-eks') });
            UI.toast(res.message, res.success ? 'success' : 'error'); loadE();
          };
        });
      });
    }
    loadE();
  }



  /* ==========================================================================
   * 2. KESISWAAN (5 SUBMENU: PRESENSI SISWA, PRESENSI GURU, BK, PPDB, REKAP)
   * ========================================================================== */
  function renderKesiswaan(container, subTab) {
    var u = API.getStoredUser() || {};
    var isOrtuSiswa = u.role === 'SISWA' || u.role === 'ORTU';
    var tabs = Auth.subTabs('kesiswaan');
    if (!tabs.length) { container.innerHTML = '<p class="text-sm text-slate-500">Menu tidak tersedia untuk peran ini.</p>'; return; }
    if (subTab === 'lms') subTab = 'materi';   // v1.13.10: tautan lama LMS → Sumber Materi Pembelajaran
    var active = tabs.some(function (t) { return t.id === subTab; }) ? subTab : tabs[0].id;

    container.innerHTML =
      '<div class="flex flex-col gap-5 view-enter">' +
        tabBar('kesiswaan', tabs, active) +
        '<div id="kesiswaan-body"></div>' +
      '</div>';

    var body = document.getElementById('kesiswaan-body');
    if (active === 'presensi_siswa') renderPresensiSiswa(body, isOrtuSiswa);
    else if (active === 'bk') KesiswaanViews.renderBk(body);
    else if (active === 'izin_ajukan') KesiswaanViews.renderIzinAjukan(body);
    else if (active === 'izin_approval') KesiswaanViews.renderIzinApproval(body);
    else KesiswaanViews.renderRekapHadir(body);
  }

  function renderPresensiSiswa(body, isOrtuSiswa) {
    var canApprove = Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WALI_KELAS']);
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        (!isOrtuSiswa ?
          '<div class="sirfal-card p-5 flex flex-col gap-3">' +
            '<div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-title font-bold text-base">Terminal Scan Presensi Siswa (QR Kartu Pelajar / NIS)</h2>' +
              '<button type="button" id="btn-scan-kamera" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">qr_code_scanner</span><span>Scan QR dengan Kamera</span></button></div>' +
            '<div id="scan-kamera-wrap" class="hidden flex-col sm:flex-row gap-3 items-start">' +
              '<div class="relative w-full sm:w-80 aspect-square rounded-2xl overflow-hidden bg-slate-900"><video id="scan-video" playsinline muted class="w-full h-full object-cover"></video><div class="absolute inset-8 border-2 border-white/80 rounded-2xl pointer-events-none"></div></div>' +
              '<div class="flex-1 flex flex-col gap-2"><p class="text-xs text-slate-500">Arahkan QR pada kartu pelajar ke kamera. Presensi tercatat otomatis.</p><div id="scan-log" class="flex flex-col gap-1.5 text-xs"></div><button type="button" id="btn-scan-stop" class="btn-pill btn-outline text-xs self-start">Tutup Kamera</button></div>' +
            '</div>' +
            '<form id="form-scan-presensi" class="flex flex-wrap gap-2.5">' +
              '<input required name="NIS" autocomplete="off" class="flex-1 min-w-[200px] rounded-full border-slate-300 dark:bg-dark-surface-2 px-4 text-sm font-mono" placeholder="Scan QR (alat scanner USB) atau ketik NIS / NISN">' +
              '<select name="Status" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm px-4"><option>Hadir</option><option>Terlambat</option><option>Izin</option><option>Sakit</option><option>Alfa</option></select>' +
              '<select name="Metode" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm px-4"><option>Scan QR</option><option>Scan RFID</option><option>Fingerprint</option><option>Face ID</option><option>Manual</option></select>' +
              '<button type="submit" class="btn-pill btn-emerald text-xs">Catat & Kirim WA Wali</button>' +
            '</form>' +
          '</div>' : '') +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          '<div class="lg:col-span-7 sirfal-card p-5">' +
            '<div class="flex flex-wrap items-center justify-between gap-2 mb-3"><h3 class="font-title font-bold text-base">Riwayat Scan Presensi Siswa</h3>' +
              '<div class="flex flex-wrap gap-2 text-xs"><input type="date" id="pres-tgl" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1">' +
              '<select id="pres-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs py-1"><option value="">Semua kelas</option></select></div></div>' +
            '<p id="pres-ringkas" class="text-xs text-slate-500 mb-2"></p>' +
            '<div id="pres-siswa-tbl">Memuat...</div></div>' +
          '<div class="lg:col-span-5 sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Pengajuan & Approval Izin</h3>' +
            '<form id="form-izin-submit" class="flex flex-col gap-2 pb-3 border-b border-slate-200 dark:border-white/10">' +
              '<div class="grid grid-cols-2 gap-2"><select name="JenisIzin" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs"><option>Sakit</option><option>Izin</option><option>Dispensasi</option></select><input required type="date" name="TanggalMulai" value="' + new Date().toISOString().slice(0, 10) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs"></div>' +
              '<div class="flex gap-2"><input required name="Alasan" placeholder="Alasan izin..." class="flex-1 rounded-xl border-slate-300 dark:bg-dark-surface-2 text-xs"><button type="submit" class="btn-pill btn-primary text-xs min-h-[38px] px-3">Ajukan</button></div>' +
            '</form>' +
            '<div id="izin-mini-list">Memuat...</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var f = document.getElementById('form-scan-presensi');
    if (f) {
      f.onsubmit = async function (e) {
        e.preventDefault();
        if (global.Suara) global.Suara.siapkan();
        var fd = new FormData(f);
        var kode = String(fd.get('NIS') || '').trim();
        var res = await API.call('presensi.catatSiswa', { NIS: kode, Status: fd.get('Status'), Metode: /SRF[12]\./.test(kode) ? 'Scan QR' : fd.get('Metode') });
        bunyiPresensi(res);
        UI.toast(res.message, res.success ? 'success' : 'error');
        f.querySelector('[name="NIS"]').value = '';
        f.querySelector('[name="NIS"]').focus();
        if (res.success) loadP();
      };
      var btnCam = document.getElementById('btn-scan-kamera');
      if (btnCam) btnCam.onclick = function () { if (global.Suara) global.Suara.siapkan(); mulaiScanKamera(function () { loadP(); }); };
    }

    document.getElementById('form-izin-submit').onsubmit = async function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var res = await API.call('izin.submit', { JenisIzin: fd.get('JenisIzin'), TanggalMulai: fd.get('TanggalMulai'), Alasan: fd.get('Alasan') });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (res.success) { e.target.reset(); loadI(); }
    };

    /* v1.13.8: riwayat scan per tanggal + edit / hapus */
    var tglP = document.getElementById('pres-tgl'), klsP = document.getElementById('pres-kelas');
    var hariIniP = (function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })();
    tglP.value = hariIniP; tglP.max = hariIniP;
    var user = API.getStoredUser() || {};
    var kelolaSemua = Auth.hasRole(['SUPERADMIN', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WAKA_KURIKULUM', 'GURU_PIKET']);
    var bolehUbah = function (r) {
      if (isOrtuSiswa) return false;
      if (kelolaSemua) return true;
      if (Auth.hasRole(['WALI_KELAS'])) return true;      // server memeriksa kelas perwalian
      return String(r.DicatatOleh || '').toLowerCase() === String(user.email || '').toLowerCase();
    };
    var barisP = [];
    function gambarP() {
      var el = document.getElementById('pres-siswa-tbl'); if (!el) return;
      var k = klsP.value;
      var rows = barisP.filter(function (r) { return !k || r.NamaKelas === k; })
        .sort(function (a, b) { return String(b.JamMasuk || '').localeCompare(String(a.JamMasuk || '')); });
      var rk = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Alfa: 0 };
      rows.forEach(function (r) { if (rk[r.Status] !== undefined) rk[r.Status]++; });
      var ring = document.getElementById('pres-ringkas');
      if (ring) ring.textContent = rows.length + ' siswa tercatat • Hadir ' + rk.Hadir + ' • Terlambat ' + rk.Terlambat + ' • Izin ' + rk.Izin + ' • Sakit ' + rk.Sakit + ' • Alfa ' + rk.Alfa;
      var kolom = [
        { key: 'JamMasuk', label: 'Jam', mono: true },
        { key: 'NamaSiswa', label: 'Nama Siswa', bold: true },
        { key: 'NamaKelas', label: 'Kelas' },
        { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } },
        { key: 'Metode', label: 'Metode' }
      ];
      if (!isOrtuSiswa) kolom.push({ key: '_aksi', label: 'Aksi', render: function (r) {
        return bolehUbah(r) ? '<div class="flex gap-1"><button type="button" data-ps-ubah="' + UI.esc(r.PresensiID) + '" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-xs font-semibold">Edit</button>' +
          '<button type="button" data-ps-hapus="' + UI.esc(r.PresensiID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold">Hapus</button></div>' : '<span class="text-xs text-slate-400">—</span>';
      } });
      el.innerHTML = UI.responsiveTable(rows, kolom);
      el.querySelectorAll('[data-ps-ubah]').forEach(function (b) { b.onclick = function () { ubahP(b.getAttribute('data-ps-ubah')); }; });
      el.querySelectorAll('[data-ps-hapus]').forEach(function (b) {
        b.onclick = async function () {
          var r = barisP.filter(function (x) { return x.PresensiID === b.getAttribute('data-ps-hapus'); })[0];
          if (!r || !confirm('Hapus presensi ' + r.NamaSiswa + ' (' + r.Tanggal + ', ' + r.Status + ')? Siswa bisa scan ulang setelah dihapus.')) return;
          var res = await API.call('presensi.siswaHapus', { PresensiID: r.PresensiID });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) loadP();
        };
      });
    }
    function ubahP(id) {
      var r = barisP.filter(function (x) { return x.PresensiID === id; })[0]; if (!r) return;
      UI.openModal('Edit Presensi — ' + UI.esc(r.NamaSiswa),
        '<form id="form-ps-ubah" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<p class="sm:col-span-2 text-xs text-slate-500">' + UI.esc(r.NamaKelas || '') + ' • ' + UI.esc(r.Tanggal) + ' • dicatat ' + UI.esc(r.DicatatOleh || '-') + '</p>' +
          '<label class="text-xs font-semibold flex flex-col gap-1">Status<select name="Status" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
            ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alfa'].map(function (st) { return '<option' + (st === r.Status ? ' selected' : '') + '>' + st + '</option>'; }).join('') + '</select></label>' +
          '<label class="text-xs font-semibold flex flex-col gap-1">Jam<input type="time" name="JamMasuk" value="' + UI.esc(String(r.JamMasuk || '').replace('.', ':').slice(0, 5)) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
          '<label class="sm:col-span-2 text-xs font-semibold flex flex-col gap-1">Keterangan<input name="Keterangan" maxlength="200" value="' + UI.esc(r.Keterangan || '') + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
          '<div class="sm:col-span-2 flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
        '</form>');
      document.getElementById('form-ps-ubah').onsubmit = async function (e) {
        e.preventDefault();
        var fd = new FormData(e.target);
        var res = await API.call('presensi.siswaEdit', { PresensiID: id, Status: fd.get('Status'), JamMasuk: fd.get('JamMasuk'), Keterangan: fd.get('Keterangan') });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); loadP(); }
      };
    }
    function loadP() {
      API.swr('presensi.list', { tipe: 'siswa', tanggal: tglP.value || hariIniP }, function (rows) {
        if (!document.getElementById('pres-siswa-tbl')) return;
        barisP = rows || [];
        var ks = {}; barisP.forEach(function (r) { if (r.NamaKelas) ks[r.NamaKelas] = 1; });
        var v = klsP.value;
        klsP.innerHTML = '<option value="">Semua kelas</option>' + Object.keys(ks).sort(UI.bandingKelas).map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + UI.esc(x) + '</option>'; }).join('');
        gambarP();
      });
    }
    tglP.onchange = loadP; klsP.onchange = gambarP;
    function loadI() {
      API.swr('izin.list', {}, function (rows) {
        var el = document.getElementById('izin-mini-list');
        if (!el) return;
        el.innerHTML = (rows || []).slice(0, 6).map(function (r) {
          return '<div class="p-3 rounded-xl bg-light-surface-low dark:bg-dark-surface-2 mb-2 flex items-center justify-between gap-2 text-xs">' +
            '<div><p class="font-bold">' + UI.esc(r.NamaPemohon) + ' (' + UI.esc(r.JenisIzin) + ')</p><p class="text-slate-500">' + UI.esc(r.Alasan) + '</p></div>' +
            '<div class="flex items-center gap-1">' +
              (canApprove && r.Status === 'Menunggu'
                ? '<button type="button" data-iz-ok="' + r.IzinID + '" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface font-semibold">Setujui</button>'
                : UI.statusBadge(r.Status)) +
            '</div>' +
          '</div>';
        }).join('') || '<p class="text-xs text-slate-500">Belum ada pengajuan izin.</p>';
        el.querySelectorAll('[data-iz-ok]').forEach(function (b) {
          b.onclick = async function () {
            var res = await API.call('izin.verify', { IzinID: b.getAttribute('data-iz-ok'), Status: 'Disetujui' });
            UI.toast(res.message, res.success ? 'success' : 'error'); loadI(); loadP();
          };
        });
      });
    }
    loadP(); loadI();
  }

  /* ==========================================================================
   * SCAN QR KARTU PELAJAR DENGAN KAMERA (BarcodeDetector / jsQR)
   * ========================================================================== */
  var _scan = { stream: null, timer: null, terakhir: {} };
  function hentikanScan() {
    if (_scan.timer) { clearInterval(_scan.timer); _scan.timer = null; }
    if (_scan.stream) { _scan.stream.getTracks().forEach(function (t) { t.stop(); }); _scan.stream = null; }
    var w = document.getElementById('scan-kamera-wrap');
    if (w) { w.classList.add('hidden'); w.classList.remove('flex'); }
  }
  /** Markup kamera pemindai (dipakai Presensi Siswa & Presensi Latihan Ekskul) */
  function scanWrapHtml(petunjuk) {
    return '<div id="scan-kamera-wrap" class="hidden flex-col sm:flex-row gap-3 items-start">' +
      '<div class="relative w-full sm:w-80 aspect-square rounded-2xl overflow-hidden bg-slate-900"><video id="scan-video" playsinline muted class="w-full h-full object-cover"></video><div class="absolute inset-8 border-2 border-white/80 rounded-2xl pointer-events-none"></div></div>' +
      '<div class="flex-1 flex flex-col gap-2"><p class="text-xs text-slate-500">' + UI.esc(petunjuk || 'Arahkan QR ke kamera.') + '</p><div id="scan-log" class="flex flex-col gap-1.5 text-xs"></div><button type="button" id="btn-scan-stop" class="btn-pill btn-outline text-xs self-start">Tutup Kamera</button></div>' +
    '</div>';
  }

  /**
   * Kamera pemindai QR. handler(kode) -> Promise<{success,message}>; bila kosong,
   * kode dikirim sebagai presensi siswa (QR kartu pelajar).
   */
  async function mulaiScanKamera(onTercatat, handler) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { UI.toast('Kamera tidak didukung di perangkat ini.', 'error'); return; }
    hentikanScan();
    var wrap = document.getElementById('scan-kamera-wrap');
    var video = document.getElementById('scan-video');
    var log = document.getElementById('scan-log');
    try {
      _scan.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch (e) { UI.toast('Izin kamera ditolak.', 'error'); return; }
    wrap.classList.remove('hidden'); wrap.classList.add('flex');
    video.srcObject = _scan.stream;
    try { await video.play(); } catch (e) {}
    document.getElementById('btn-scan-stop').onclick = hentikanScan;
    var detector = null;
    try { if ('BarcodeDetector' in global) detector = new global.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; }
    // v1.7.1: browser tanpa BarcodeDetector (iPhone, Firefox) memakai jsQR — pastikan termuat
    if (!detector && !(await MuatLib.jsqr())) UI.toast('Pemindai QR gagal dimuat. Periksa koneksi internet, atau gunakan Chrome Android.', 'error');
    var canvas = document.createElement('canvas');
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    var sibuk = false;
    _scan.timer = setInterval(async function () {
      if (!document.body.contains(video)) { hentikanScan(); return; }
      if (sibuk || !video.videoWidth) return;
      sibuk = true;
      try {
        var kode = '';
        if (detector) {
          var hasil = await detector.detect(video);
          if (hasil && hasil[0]) kode = hasil[0].rawValue;
        } else if (global.jsQR) {
          var skala = Math.min(1, 640 / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * skala); canvas.height = Math.round(video.videoHeight * skala);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          var q = global.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          if (q) kode = q.data;
        }
        if (kode && (!_scan.terakhir[kode] || Date.now() - _scan.terakhir[kode] > 8000)) {
          _scan.terakhir[kode] = Date.now();
          if (navigator.vibrate) navigator.vibrate(80);
          var res = handler ? await handler(kode) : await API.call('presensi.catatSiswa', { NIS: kode, Status: 'Hadir', Metode: 'Scan QR' });
          if (!handler) { bunyiPresensi(res); kilatScan(video, res); }   // v1.13.8: suara BERHASIL / DITOLAK
          if (res && res.berhenti) hentikanScan();
          var item = document.createElement('div');
          item.className = 'px-3 py-2 rounded-xl ' + (res.success ? 'bg-mint-surface text-on-mint-surface' : 'bg-danger-bg text-danger');
          item.textContent = new Date().toTimeString().slice(0, 8) + ' — ' + res.message;
          log.insertBefore(item, log.firstChild);
          while (log.children.length > 8) log.removeChild(log.lastChild);
          if (res.success && onTercatat) onTercatat();
        }
      } catch (e) {}
      sibuk = false;
    }, 300);
  }

  /** v1.13.8: suara setelah scan presensi siswa */
  function bunyiPresensi(res) {
    if (!global.Suara) return;
    if (res && res.success) global.Suara.berhasil('Berhasil');
    else if (res && res.data && res.data.duplikat) global.Suara.ditolak('Ditolak. Sudah presensi');
    else global.Suara.ditolak('Ditolak');
  }
  /** v1.13.8: kilatan BERHASIL (hijau) / DITOLAK (merah) di atas kamera */
  function kilatScan(video, res) {
    var wadah = video && video.parentNode; if (!wadah) return;
    var el = document.createElement('div');
    var ok = res && res.success;
    el.className = 'absolute inset-0 flex flex-col items-center justify-center text-white font-headline font-extrabold text-2xl pointer-events-none transition-opacity duration-500';
    el.style.background = ok ? 'rgba(22,163,74,.78)' : 'rgba(220,38,38,.8)';
    el.innerHTML = '<span class="material-symbols-outlined text-6xl">' + (ok ? 'check_circle' : 'block') + '</span>' + (ok ? 'BERHASIL' : 'DITOLAK') +
      '<span class="text-xs font-semibold px-4 text-center mt-1">' + UI.esc(String((res && res.message) || '').replace(/^(BERHASIL|DITOLAK)\s*—\s*/, '').slice(0, 90)) + '</span>';
    wadah.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; }, 1300);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1900);
  }

  var _presGuruBulan = new Date().toISOString().slice(0, 7);
  function renderPresensiGuru(body) {
    var bisaKoreksi = Auth.hasRole(['BENDAHARA', 'KEPALA_MADRASAH']);
    var lihatSemua = Auth.hasRole(['KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WAKA_KURIKULUM', 'BENDAHARA']);
    // v1.8: titik koordinat, edit & hapus riwayat khusus akun admin (Superadmin)
    var adminPresensi = (API.getStoredUser() || {}).role === 'SUPERADMIN';
    body.innerHTML =
      '<div class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-4">' +
        '<div><h2 class="font-title font-bold text-base">Presensi Guru & Staf</h2>' +
          '<p class="text-xs text-slate-500 max-w-2xl">Langkah: <b>1.</b> isi jam mengajar (JP) hari ini → <b>2.</b> foto selfie / verifikasi wajah → <b>3.</b> lokasi GPS. Presensi cukup <b>sekali sehari</b> (tanpa presensi pulang). JP yang tersimpan otomatis dihitung di Honorarium.</p>' +
          '<p id="pg-lokasi" class="text-[11px] text-slate-500 mt-1.5"></p><div id="pg-status-hari" class="mt-2"></div></div>' +
        '<div class="flex flex-wrap gap-2">' +
          (adminPresensi ? '<button type="button" id="btn-pg-lokasi" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">pin_drop</span><span>Titik Koordinat & Radius</span></button>' : '') +
          '<button type="button" id="btn-guru-checkin" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">my_location</span><span>Presensi Sekarang</span></button>' +
        '</div>' +
      '</div>' +
      (adminPresensi ? '<div class="sirfal-card p-5 flex flex-col gap-4" id="pg-aturan"></div>' : '') +
      '<div class="sirfal-card p-5 flex flex-col gap-3">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<h3 class="font-title font-bold text-base">' + (lihatSemua ? 'Riwayat Presensi Guru & Staf' : 'Riwayat Presensi Saya') + '</h3>' +
          '<div class="flex flex-wrap items-center gap-2"><input id="pg-bulan" type="month" value="' + _presGuruBulan + '" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs">' +
          '<button type="button" id="pg-xlsx" class="btn-pill btn-mint text-xs min-h-[36px] px-3">Excel</button></div>' +
        '</div>' +
        '<div id="pg-ringkas" class="text-xs text-slate-600 dark:text-slate-300"></div>' +
        '<div id="pres-guru-tbl">Memuat...</div>' +
      '</div>';

    document.getElementById('btn-guru-checkin').onclick = function () { bukaAlurPresensiGuru(function () { loadG(); muatStatusHari(); }); };
    // v1.13.6: status hari ini (saklar admin & hari mengajar) — tombol diredupkan bila belum bisa presensi
    function muatStatusHari() {
      API.call('presensi.guruInfo', {}, { force: true }).then(function (r) {
        var el = document.getElementById('pg-status-hari'), btn = document.getElementById('btn-guru-checkin');
        if (!el || !r || !r.success) return;
        var d = r.data;
        if (d.presensi) {
          el.innerHTML = '<span class="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"><span class="material-symbols-outlined text-base">task_alt</span>Sudah presensi hari ini pukul ' + UI.esc(d.presensi.JamMasuk) + '</span>';
        } else if (d.bolehPresensi === false) {
          el.innerHTML = '<div class="flex items-start gap-2 text-xs px-3 py-2 rounded-2xl ' + (d.kodeTidak === 'nonaktif' ? 'bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-200' : 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200') + '"><span class="material-symbols-outlined text-base">' + (d.kodeTidak === 'nonaktif' ? 'block' : 'event_busy') + '</span><span>' + UI.esc(d.alasanTidak) + '</span></div>';
          if (btn) { btn.classList.add('opacity-50'); btn.setAttribute('aria-disabled', 'true'); btn.title = d.alasanTidak; }
        } else {
          el.innerHTML = '<span class="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-mint-surface text-on-mint-surface"><span class="material-symbols-outlined text-base">schedule</span>Hari ini ' + UI.esc(d.hari) + (d.hariMengajar && d.hariMengajar.length ? ' — hari mengajar Anda (' + d.jpJadwal + ' JP terjadwal)' : '') + '. Silakan presensi.</span>';
          if (btn) { btn.classList.remove('opacity-50'); btn.removeAttribute('aria-disabled'); btn.title = ''; }
        }
      });
    }
    muatStatusHari();
    if (adminPresensi) renderAturanPresensi(document.getElementById('pg-aturan'), muatStatusHari);
    var _lokasi = null;
    function tulisLokasi() {
      var el = document.getElementById('pg-lokasi');
      if (!el || !_lokasi) return;
      el.innerHTML = _lokasi.lat && _lokasi.lng
        ? '<span class="material-symbols-outlined text-sm align-middle">location_on</span> Titik madrasah <span class="font-mono">' + _lokasi.lat.toFixed(6) + ', ' + _lokasi.lng.toFixed(6) + '</span> • radius <b>' + _lokasi.radius + ' m</b>' +
          (_lokasi.gpsWajib ? (_lokasi.tolakLuarRadius ? ' • di luar radius ditolak' : ' • di luar radius tetap dicatat (ditandai)') : ' • GPS tidak wajib') +
          ' • <a target="_blank" rel="noopener" class="underline" href="https://www.google.com/maps?q=' + _lokasi.lat + ',' + _lokasi.lng + '">lihat peta</a>'
        : '<span class="text-warning font-semibold">Titik koordinat madrasah belum diatur.</span>';
    }
    API.call('presensi.lokasi', {}).then(function (r) { if (r && r.success) { _lokasi = r.data; tulisLokasi(); } });
    var btnLok = document.getElementById('btn-pg-lokasi');
    if (btnLok) btnLok.onclick = function () { bukaFormLokasi(_lokasi || {}, function (baru) { _lokasi = baru; tulisLokasi(); }); };

    var rowsNow = [];
    document.getElementById('pg-bulan').onchange = function (e) { _presGuruBulan = e.target.value; loadG(); };
    document.getElementById('pg-xlsx').onclick = function () {
      Exporter.exportExcel('presensi-guru-' + _presGuruBulan, 'Presensi Guru', rowsNow, [
        { key: 'Tanggal', label: 'Tanggal' }, { key: 'GuruID', label: 'Kode Pegawai' }, { key: 'NamaGuru', label: 'Nama' },
        { key: 'JamMasuk', label: 'Jam Presensi' }, { key: 'JamMengajar', label: 'JP Mengajar' },
        { key: 'JarakMeter', label: 'Jarak (m)' }, { key: 'Status', label: 'Status' }]);
    };

    function loadG() {
      API.swr('presensi.list', { tipe: 'guru', bulan: _presGuruBulan }, function (rows) {
        rowsNow = rows || [];
        var totalJP = rowsNow.reduce(function (a, r) { return a + (Number(r.JamMengajar) || 0); }, 0);
        var ring = document.getElementById('pg-ringkas');
        if (ring) ring.innerHTML = '<span class="font-semibold">' + rowsNow.length + '</span> kehadiran • <span class="font-semibold">' + totalJP + ' JP</span> mengajar pada bulan ini';
        var el = document.getElementById('pres-guru-tbl');
        if (!el) return;
        var cols = [
          { key: 'Tanggal', label: 'Tanggal', mono: true },
          { key: 'NamaGuru', label: 'Nama Guru / Staf', bold: true },
          { key: 'JamMasuk', label: 'Jam', mono: true },
          { key: 'JamMengajar', label: 'JP Mengajar', mono: true, render: function (r) {
            var v = UI.esc(r.JamMengajar === '' || r.JamMengajar === undefined ? 0 : r.JamMengajar);
            return bisaKoreksi ? '<button type="button" data-jp="' + UI.esc(r.PresensiGuruID) + '" data-jpv="' + v + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-xs font-semibold">' + v + ' JP ✎</button>' : v + ' JP';
          } },
          { key: 'JarakMeter', label: 'Jarak (m)', mono: true },
          { key: 'Metode', label: 'Verifikasi', render: function (r) {
            var w = /Wajah: ([^•(]+)/.exec(String(r.Keterangan || ''));
            return '<span class="inline-flex items-center gap-1">' + UI.esc(r.Metode || '-') + (w ? ' ' + UI.statusBadge(w[1].trim() === 'Cocok' ? 'Disetujui' : 'Perlu Perbaikan') : '') +
              (r.SelfieDriveID ? ' <button type="button" data-selfie="' + UI.esc(r.SelfieDriveID) + '" class="px-2 py-0.5 rounded-full bg-info-bg text-info text-[11px] font-semibold">Foto</button>' : '') + '</span>';
          } },
          { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
        ];
        if (adminPresensi) cols.push({ key: '_aksi', label: 'Aksi', render: function (r) {
          return '<div class="flex gap-1"><button type="button" data-pg-edit="' + UI.esc(r.PresensiGuruID) + '" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-[11px] font-semibold">Edit</button>' +
            '<button type="button" data-pg-hapus="' + UI.esc(r.PresensiGuruID) + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-[11px] font-semibold">Hapus</button></div>';
        } });
        el.innerHTML = UI.responsiveTable(rowsNow, cols);
        el.querySelectorAll('[data-pg-edit]').forEach(function (b) {
          b.onclick = function () {
            var r = rowsNow.filter(function (x) { return x.PresensiGuruID === b.getAttribute('data-pg-edit'); })[0];
            if (r) bukaFormEditPresensiGuru(r, loadG);
          };
        });
        el.querySelectorAll('[data-pg-hapus]').forEach(function (b) {
          b.onclick = async function () {
            var r = rowsNow.filter(function (x) { return x.PresensiGuruID === b.getAttribute('data-pg-hapus'); })[0];
            if (!r) return;
            var alasan = prompt('Hapus presensi ' + r.NamaGuru + ' tanggal ' + r.Tanggal + '?\nTulis alasan penghapusan:');
            if (alasan === null) return;
            var res = await API.call('presensi.guruHapus', { PresensiGuruID: r.PresensiGuruID, alasan: alasan });
            UI.toast(res.message, res.success ? 'success' : 'error');
            if (res.success) loadG();
          };
        });
        el.querySelectorAll('[data-selfie]').forEach(function (b) { b.onclick = function () { UI.lihatBerkas(b.getAttribute('data-selfie'), 'Foto Presensi'); }; });
        el.querySelectorAll('[data-jp]').forEach(function (b) {
          b.onclick = async function () {
            var baru = prompt('Koreksi jam mengajar (JP) untuk presensi ini:', b.getAttribute('data-jpv'));
            if (baru === null) return;
            var res = await API.call('presensi.ubahJam', { PresensiGuruID: b.getAttribute('data-jp'), JamMengajar: baru });
            UI.toast(res.message, res.success ? 'success' : 'error');
            if (res.success) loadG();
          };
        });
      });
    }
    loadG();
  }

  /** Jarak dua titik GPS (meter, rumus haversine) — sama dengan perhitungan server */
  function jarakMeter(lat1, lng1, lat2, lng2) {
    var R = 6371000, rad = Math.PI / 180;
    var dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  /* ==========================================================================
   * v1.13.6 PENGATURAN PRESENSI SEKARANG (Superadmin): aktif/nonaktif, hari mengajar, hapus selfie harian
   * ========================================================================== */
  function renderAturanPresensi(el, onBerubah) {
    if (!el) return;
    el.innerHTML = '<div class="h-24 rounded-2xl bg-light-surface-low dark:bg-white/5 animate-pulse"></div>';
    API.call('presensi.aturan', {}, { force: true }).then(function (res) {
      if (!res || !res.success) { el.innerHTML = '<p class="text-xs text-danger">' + UI.esc(res ? res.message : 'Gagal memuat pengaturan presensi.') + '</p>'; return; }
      var a = res.data;
      var saklar = function (id, label, ket, nyala, nonaktif) {
        return '<label class="flex items-start gap-3 p-3 rounded-2xl border border-slate-200 dark:border-white/10 ' + (nonaktif ? 'opacity-50' : 'cursor-pointer') + '">' +
          '<input type="checkbox" id="' + id + '" class="rounded mt-0.5" ' + (nyala ? 'checked' : '') + (nonaktif ? ' disabled' : '') + '>' +
          '<span class="min-w-0"><span class="block text-sm font-bold">' + label + '</span><span class="block text-[11px] text-slate-500">' + ket + '</span></span></label>';
      };
      el.innerHTML =
        '<div class="flex flex-wrap items-start justify-between gap-3"><div><h3 class="font-title font-bold text-base flex items-center gap-2"><span class="material-symbols-outlined">tune</span>Pengaturan Presensi Sekarang</h3>' +
          '<p class="text-xs text-slate-500">Khusus Superadmin. Berlaku untuk semua guru & staf.</p></div>' +
          '<span class="text-[11px] font-bold px-3 py-1.5 rounded-full ' + (a.aktif ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800') + '">Presensi Sekarang: ' + (a.aktif ? 'AKTIF' : 'NONAKTIF') + '</span></div>' +
        '<form id="f-aturan-pg" class="flex flex-col gap-3">' +
          '<div class="grid grid-cols-2 gap-2 max-w-md" role="radiogroup" aria-label="Status tombol Presensi Sekarang">' +
            [['Ya', 'Aktifkan', 'toggle_on', a.aktif], ['Tidak', 'Nonaktifkan', 'toggle_off', !a.aktif]].map(function (o) {
              return '<label class="flex items-center gap-2 p-3 rounded-2xl border cursor-pointer ' + (o[3] ? (o[0] === 'Ya' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10' : 'border-red-500 bg-red-50 dark:bg-red-500/10') : 'border-slate-200 dark:border-white/10') + '">' +
                '<input type="radio" name="aktif" value="' + o[0] + '" class="sr-only" ' + (o[3] ? 'checked' : '') + '><span class="material-symbols-outlined">' + o[2] + '</span><span class="text-sm font-semibold">' + o[1] + '</span></label>';
            }).join('') + '</div>' +
          '<label id="pg-pesan-wrap" class="flex flex-col gap-1 text-xs font-semibold ' + (a.aktif ? 'hidden' : '') + '" style="' + (a.aktif ? 'display:none' : '') + '">Pesan untuk guru saat nonaktif (opsional)' +
            '<input name="pesan" maxlength="160" value="' + UI.esc(a.pesan) + '" placeholder="mis. Libur semester ganjil — presensi dibuka kembali 5 Januari" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>' +
          '<div class="grid grid-cols-1 lg:grid-cols-2 gap-2">' +
            saklar('pg-hari', 'Presensi hanya di hari mengajar', 'Sinkron dengan <b>Jadwal Pelajaran</b>: guru hanya bisa presensi pada hari yang ada jadwal mengajarnya. Hari lain tombol ditolak.', a.hariMengajar) +
            saklar('pg-staf', 'Staf / guru tanpa jadwal boleh presensi setiap hari', 'Untuk staf TU, bendahara, dll. yang tidak punya jadwal mengajar' + (a.guruTanpaJadwal ? ' (saat ini <b>' + a.guruTanpaJadwal + ' orang</b>)' : '') + '.', a.stafTanpaJadwal, !a.hariMengajar) +
          '</div>' +
          saklar('pg-selfie-hapus', 'Hapus foto selfie otomatis setiap hari', 'Selfie <b>hari ini</b> tetap disimpan untuk diperiksa; mulai besok dibuang ke <b>Sampah Google Drive</b> (masih bisa dipulihkan ±30 hari). Data presensi (jam, status, JP, lokasi) tetap utuh.' +
            (a.selfieTerakhir ? ' Terakhir dibersihkan ' + UI.esc(a.selfieTerakhir) + (a.selfieTerakhirJumlah ? ' (' + a.selfieTerakhirJumlah + ' foto)' : '') + '.' : '') + ' Selfie tersimpan saat ini: <b>' + a.selfieTersimpan + '</b>.', a.hapusSelfie) +
          '<div class="flex flex-wrap justify-between gap-2">' +
            '<button type="button" id="pg-selfie-sekarang" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">delete_sweep</span>Hapus selfie lama sekarang</button>' +
            '<button type="submit" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">save</span>Simpan Pengaturan</button>' +
          '</div>' +
        '</form>';
      var f = document.getElementById('f-aturan-pg');
      f.querySelectorAll('input[name=aktif]').forEach(function (r) {
        r.onchange = function () {
          var on = f.querySelector('input[name=aktif]:checked').value === 'Ya';
          f.querySelectorAll('input[name=aktif]').forEach(function (x) {
            var lb = x.closest('label'); var pilih = x.checked;
            lb.className = 'flex items-center gap-2 p-3 rounded-2xl border cursor-pointer ' + (pilih ? (x.value === 'Ya' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10' : 'border-red-500 bg-red-50 dark:bg-red-500/10') : 'border-slate-200 dark:border-white/10');
          });
          var w = document.getElementById('pg-pesan-wrap'); w.style.display = on ? 'none' : ''; w.classList.toggle('hidden', on);
        };
      });
      document.getElementById('pg-hari').onchange = function (e) { var s = document.getElementById('pg-staf'); s.disabled = !e.target.checked; s.closest('label').classList.toggle('opacity-50', !e.target.checked); };
      f.onsubmit = function (e) {
        e.preventDefault();
        var btn = f.querySelector('[type=submit]');
        UI.withBusy(btn, async function () {
          var r = await API.call('presensi.aturanSave', { aktif: f.querySelector('input[name=aktif]:checked').value, pesan: f.pesan.value,
            hariMengajar: document.getElementById('pg-hari').checked, stafTanpaJadwal: document.getElementById('pg-staf').checked, hapusSelfie: document.getElementById('pg-selfie-hapus').checked });
          UI.toast(r.message, r.success ? 'success' : 'error');
          if (r.success) { renderAturanPresensi(el, onBerubah); if (onBerubah) onBerubah(); }
        });
      };
      document.getElementById('pg-selfie-sekarang').onclick = function () {
        var b = this;
        if (!confirm('Hapus semua foto selfie presensi sebelum hari ini?\n\nFile dibuang ke Sampah Google Drive. Data presensi tetap utuh.')) return;
        UI.withBusy(b, async function () { var r = await API.call('presensi.selfieBersihkan', {}); UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) renderAturanPresensi(el, onBerubah); });
      };
    });
  }

  /** v1.8: pengaturan titik koordinat & radius presensi guru (Superadmin) */
  function bukaFormLokasi(lok, onSimpan) {
    var cek = function (id, label, nyala, ket) {
      return '<label class="flex items-start gap-2 text-xs"><input type="checkbox" id="' + id + '" class="rounded mt-0.5" ' + (nyala ? 'checked' : '') + '><span><b>' + label + '</b><br><span class="text-slate-500">' + ket + '</span></span></label>';
    };
    var INP = 'rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm font-mono';
    UI.openModal('Titik Koordinat & Radius Presensi',
      '<form id="f-lokasi" class="flex flex-col gap-4">' +
        '<p class="text-xs text-slate-500">Guru & staf hanya bisa presensi bila berada di dalam radius dari titik ini. Paling mudah: buka menu ini <b>di halaman madrasah</b> lalu klik <b>Pakai Lokasi Saya Sekarang</b>. Bisa juga salin koordinat dari Google Maps (klik kanan titik → angka koordinat).</p>' +
        '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
          '<label class="flex flex-col gap-1 text-xs font-semibold">Latitude<input name="lat" required class="' + INP + '" value="' + UI.esc(lok.lat || '') + '" placeholder="-6.651234"></label>' +
          '<label class="flex flex-col gap-1 text-xs font-semibold">Longitude<input name="lng" required class="' + INP + '" value="' + UI.esc(lok.lng || '') + '" placeholder="106.829876"></label>' +
          '<label class="flex flex-col gap-1 text-xs font-semibold">Radius (meter)<input name="radius" type="number" min="10" max="5000" required class="' + INP + '" value="' + UI.esc(lok.radius || 100) + '"></label>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-2"><button type="button" id="lok-gps" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">my_location</span>Pakai Lokasi Saya Sekarang</button>' +
          '<a id="lok-peta" target="_blank" rel="noopener" class="text-xs underline text-info">Cek di Google Maps</a><span id="lok-info" class="text-[11px] text-slate-500"></span></div>' +
        '<div class="flex flex-col gap-2.5 p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2">' +
          cek('lok-wajib', 'Wajib GPS', lok.gpsWajib !== false, 'Presensi harus mengirim lokasi GPS.') +
          cek('lok-tolak', 'Tolak presensi di luar radius', lok.tolakLuarRadius !== false, 'Bila dimatikan, presensi di luar radius tetap dicatat dengan status "Di Luar Radius". Status Izin/Sakit/Dinas Luar selalu boleh.') +
          cek('lok-selfie', 'Wajib foto selfie', lok.selfie !== false, 'Selfie / verifikasi wajah sebelum presensi.') +
        '</div>' +
        '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div>' +
      '</form>');
    var f = document.getElementById('f-lokasi');
    var peta = function () { document.getElementById('lok-peta').href = 'https://www.google.com/maps?q=' + encodeURIComponent(f.lat.value + ',' + f.lng.value); };
    f.lat.oninput = f.lng.oninput = peta; peta();
    document.getElementById('lok-gps').onclick = function () {
      var info = document.getElementById('lok-info');
      if (!navigator.geolocation) { UI.toast('Perangkat tidak mendukung GPS.', 'error'); return; }
      info.textContent = 'Mengambil lokasi...';
      navigator.geolocation.getCurrentPosition(function (pos) {
        f.lat.value = pos.coords.latitude.toFixed(6); f.lng.value = pos.coords.longitude.toFixed(6); peta();
        info.textContent = 'Akurasi ±' + Math.round(pos.coords.accuracy) + ' m' + (pos.coords.accuracy > 50 ? ' — kurang akurat, coba di luar ruangan.' : '');
      }, function () { info.textContent = 'Izin lokasi ditolak / GPS mati.'; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    };
    f.onsubmit = async function (e) {
      e.preventDefault();
      var btn = f.querySelector('[type=submit]');
      await UI.withBusy(btn, async function () {
        var res = await API.call('presensi.lokasiSave', {
          lat: f.lat.value.trim(), lng: f.lng.value.trim(), radius: f.radius.value,
          gpsWajib: document.getElementById('lok-wajib').checked, tolakLuarRadius: document.getElementById('lok-tolak').checked, selfie: document.getElementById('lok-selfie').checked
        });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); onSimpan(res.data); }
      });
    };
  }

  /** v1.8: edit satu catatan presensi guru (Superadmin) */
  function bukaFormEditPresensiGuru(r, onSimpan) {
    var INP = 'rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm';
    var STATUS = ['Hadir', 'Di Luar Radius', 'Izin', 'Sakit', 'Dinas Luar', 'Alpa'];
    UI.openModal('Edit Presensi — ' + r.NamaGuru,
      '<form id="f-edit-pg" class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        '<label class="flex flex-col gap-1 text-xs font-semibold">Tanggal<input name="Tanggal" type="date" required class="' + INP + '" value="' + UI.esc(r.Tanggal) + '"></label>' +
        '<label class="flex flex-col gap-1 text-xs font-semibold">Jam presensi<input name="JamMasuk" type="time" required class="' + INP + '" value="' + UI.esc(r.JamMasuk || '07:00') + '"></label>' +
        '<label class="flex flex-col gap-1 text-xs font-semibold">Status<select name="Status" class="' + INP + '">' + STATUS.map(function (s) { return '<option ' + (s === r.Status ? 'selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
        '<label class="flex flex-col gap-1 text-xs font-semibold">JP mengajar<input name="JamMengajar" type="number" min="0" max="16" step="0.5" class="' + INP + '" value="' + UI.esc(r.JamMengajar === '' || r.JamMengajar === undefined ? 0 : r.JamMengajar) + '"></label>' +
        '<label class="flex flex-col gap-1 text-xs font-semibold sm:col-span-2">Keterangan<textarea name="Keterangan" rows="2" class="' + INP + '">' + UI.esc(r.Keterangan || '') + '</textarea></label>' +
        '<p class="text-[11px] text-slate-500 sm:col-span-2">Status Izin / Sakit / Alpa otomatis membuat JP = 0. Perubahan tercatat di log audit.</p>' +
        '<div class="flex justify-end gap-2 sm:col-span-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan Perubahan</button></div>' +
      '</form>');
    var f = document.getElementById('f-edit-pg');
    f.onsubmit = async function (e) {
      e.preventDefault();
      await UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('presensi.guruEdit', { PresensiGuruID: r.PresensiGuruID, Tanggal: f.Tanggal.value, JamMasuk: f.JamMasuk.value, Status: f.Status.value, JamMengajar: f.JamMengajar.value, Keterangan: f.Keterangan.value });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); onSimpan(); }
      });
    };
  }

  /* ==========================================================================
   * ALUR PRESENSI GURU: JP manual -> selfie / pengenalan wajah -> GPS
   * ========================================================================== */
  var FACE_CDN = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1/dist/face-api.js';
  var FACE_MODEL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1/model/';
  var AMBANG_WAJAH = 0.55; // jarak descriptor; makin kecil makin mirip
  var _face = { siap: null };
  var _selfie = { stream: null };

  function muatScript(src) {
    return new Promise(function (ok, gagal) {
      var sc = document.createElement('script');
      sc.src = src; sc.async = true; sc.crossOrigin = 'anonymous';
      sc.onload = ok; sc.onerror = function () { gagal(new Error('Gagal memuat ' + src)); };
      document.head.appendChild(sc);
    });
  }
  /** Muat face-api + model sekali saja (±7 MB, disimpan cache browser) */
  function siapkanWajah() {
    if (_face.siap) return _face.siap;
    _face.siap = (global.faceapi ? Promise.resolve() : muatScript(FACE_CDN)).then(function () {
      var fa = global.faceapi;
      return Promise.all([
        fa.nets.tinyFaceDetector.loadFromUri(FACE_MODEL),
        fa.nets.faceLandmark68Net.loadFromUri(FACE_MODEL),
        fa.nets.faceRecognitionNet.loadFromUri(FACE_MODEL)
      ]);
    }).catch(function (e) { _face.siap = null; throw e; });
    return _face.siap;
  }
  async function descriptorDari(el) {
    var fa = global.faceapi;
    var det = await fa.detectSingleFace(el, new fa.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 })).withFaceLandmarks().withFaceDescriptor();
    return det ? det.descriptor : null;
  }
  function gambarDariUrl(url) {
    return new Promise(function (ok, gagal) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = gagal; im.src = url; });
  }
  function hentikanSelfie() {
    if (_selfie.stream) { _selfie.stream.getTracks().forEach(function (t) { t.stop(); }); _selfie.stream = null; }
  }

  async function bukaAlurPresensiGuru(onSelesai) {
    UI.openModal('Presensi Guru & Staf', '<p class="text-sm text-slate-500 py-8 text-center">Memuat data presensi hari ini...</p>');
    var res = await API.call('presensi.guruInfo', { denganFoto: true });
    if (!res.success) { UI.closeModal(); UI.toast(res.message, 'error'); return; }
    var info = res.data;
    var p = info.presensi;
    // v1.8: presensi cukup sekali sehari (tanpa presensi pulang)
    if (p) { UI.closeModal(); UI.toast('Anda sudah presensi hari ini pukul ' + p.JamMasuk + ' (' + (p.Status || 'Hadir') + ').', 'warning'); return; }
    // v1.13.6: saklar admin & hari mengajar — ditolak sebelum kamera / GPS dibuka
    if (info.bolehPresensi === false) { UI.closeModal(); UI.toast(info.alasanTidak, 'warning'); return; }
    var lok = info.lokasi || {};
    var jpAwal = info.jpJadwal;
    var st = { jp: jpAwal, selfie: '', wajahStatus: '', wajahJarak: '' };

    var langkah = function (n, aktif, judul) {
      return '<div class="flex items-center gap-2 ' + (aktif ? 'text-light-primary dark:text-dark-primary' : 'text-slate-400') + '"><span class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ' + (aktif ? 'bg-light-primary text-white' : 'bg-slate-200 dark:bg-white/10') + '">' + n + '</span><span class="text-xs font-semibold">' + judul + '</span></div>';
    };
    var kepala = function (n) {
      return '<div class="flex flex-wrap items-center gap-3 mb-4">' + langkah(1, n === 1, 'Jam Mengajar') + '<span class="text-slate-300">›</span>' + langkah(2, n === 2, 'Selfie / Wajah') + '<span class="text-slate-300">›</span>' + langkah(3, n === 3, 'Lokasi & Kirim') + '</div>';
    };
    var root = function () { return document.querySelector('#modal-root [role=dialog] > div:last-child'); };

    function langkah1() {
      root().innerHTML = kepala(1) +
        '<div class="flex flex-col gap-4">' +
          '<div class="p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2">' +
            '<p class="text-xs font-semibold mb-1">' + UI.esc(info.NamaGuru) + ' • ' + UI.esc(info.hari) + ' • Presensi hari ini</p>' +
            (info.jadwal.length ? '<ul class="text-xs text-slate-600 dark:text-slate-300 flex flex-col gap-0.5">' + info.jadwal.map(function (j) { return '<li class="font-mono">' + UI.esc(j.JamMulai) + '–' + UI.esc(j.JamSelesai) + ' <span class="font-sans">' + UI.esc(j.NamaMapel) + ' • ' + UI.esc(j.NamaKelas) + '</span></li>'; }).join('') + '</ul><p class="text-[11px] text-slate-500 mt-1">Saran dari jadwal: <b>' + info.jpJadwal + ' JP</b></p>' : '<p class="text-xs text-slate-500">Tidak ada jadwal mengajar hari ini. Isi 0 bila tidak mengajar.</p>') +
          '</div>' +
          '<label class="flex flex-col gap-1.5"><span class="text-sm font-semibold">Jumlah jam mengajar hari ini (JP)</span>' +
            '<div class="flex items-center gap-2"><button type="button" id="jp-min" class="w-11 h-11 rounded-full border border-slate-300 dark:border-white/20 text-lg font-bold">−</button>' +
            '<input id="jp-input" type="number" min="0" max="16" step="0.5" value="' + st.jp + '" class="w-24 text-center rounded-xl border-slate-300 dark:bg-dark-surface-2 text-lg font-bold font-mono">' +
            '<button type="button" id="jp-plus" class="w-11 h-11 rounded-full border border-slate-300 dark:border-white/20 text-lg font-bold">+</button><span class="text-sm text-slate-500">JP</span></div>' +
            '<span class="text-[11px] text-slate-500">Diisi manual oleh guru. Nilai ini dipakai untuk menghitung Honorarium.</span></label>' +
          '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="button" id="jp-lanjut" class="btn-pill btn-primary text-xs">Lanjut: Foto Selfie</button></div>' +
        '</div>';
      var inp = document.getElementById('jp-input');
      var ubah = function (d) { var v = Math.min(16, Math.max(0, (Number(inp.value) || 0) + d)); inp.value = v; };
      document.getElementById('jp-min').onclick = function () { ubah(-1); };
      document.getElementById('jp-plus').onclick = function () { ubah(1); };
      document.getElementById('jp-lanjut').onclick = function () {
        var v = Number(inp.value);
        if (isNaN(v) || v < 0 || v > 16 || Math.round(v * 2) !== v * 2) { UI.toast('JP harus 0–16 (boleh kelipatan 0,5).', 'error'); return; }
        st.jp = v; langkah2();
      };
    }

    async function langkah2() {
      root().innerHTML = kepala(2) +
        '<div class="flex flex-col gap-3">' +
          '<div class="relative w-full max-w-sm mx-auto aspect-[3/4] rounded-3xl overflow-hidden bg-slate-900">' +
            '<video id="sf-video" playsinline muted class="w-full h-full object-cover -scale-x-100"></video>' +
            '<img id="sf-hasil" alt="Selfie" class="hidden absolute inset-0 w-full h-full object-cover">' +
            '<div class="absolute inset-x-10 top-10 bottom-16 border-2 border-white/70 rounded-[45%] pointer-events-none"></div>' +
          '</div>' +
          '<p id="sf-status" class="text-xs text-center text-slate-500">' + (info.adaFotoProfil ? 'Memuat pengenalan wajah...' : 'Foto profil belum ada, presensi memakai selfie saja.') + '</p>' +
          '<div class="flex flex-wrap justify-between gap-2">' +
            '<button type="button" id="sf-kembali" class="btn-pill btn-outline text-xs">Kembali</button>' +
            '<div class="flex gap-2"><button type="button" id="sf-ulang" class="btn-pill btn-outline text-xs hidden">Ulangi</button>' +
            '<button type="button" id="sf-ambil" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">photo_camera</span>Ambil Foto</button>' +
            '<button type="button" id="sf-lanjut" class="btn-pill btn-primary text-xs hidden">Lanjut: Lokasi</button></div>' +
          '</div>' +
        '</div>';
      var video = document.getElementById('sf-video');
      var stat = document.getElementById('sf-status');
      document.getElementById('sf-kembali').onclick = function () { hentikanSelfie(); langkah1(); };
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { stat.textContent = 'Kamera tidak didukung perangkat ini.'; return; }
      try {
        _selfie.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 } }, audio: false });
      } catch (e) { stat.textContent = 'Izin kamera ditolak. Aktifkan kamera di pengaturan browser.'; return; }
      video.srcObject = _selfie.stream;
      try { await video.play(); } catch (e) {}

      var profilDesc = null;
      if (info.adaFotoProfil && info.fotoProfil) {
        siapkanWajah().then(async function () {
          profilDesc = await descriptorDari(await gambarDariUrl(info.fotoProfil));
          if (document.body.contains(stat) && !st.selfie) stat.textContent = profilDesc ? 'Pengenalan wajah siap. Posisikan wajah di dalam bingkai.' : 'Wajah pada foto profil tidak terdeteksi, presensi memakai selfie saja.';
        }).catch(function () { if (document.body.contains(stat)) stat.textContent = 'Pengenalan wajah tidak tersedia (offline). Presensi memakai selfie saja.'; });
      }

      document.getElementById('sf-ambil').onclick = async function () {
        if (!video.videoWidth) return;
        var cv = document.createElement('canvas');
        var skala = Math.min(1, 640 / video.videoWidth);
        cv.width = Math.round(video.videoWidth * skala); cv.height = Math.round(video.videoHeight * skala);
        var ctx = cv.getContext('2d');
        ctx.translate(cv.width, 0); ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, cv.width, cv.height);
        st.selfie = cv.toDataURL('image/jpeg', 0.8);
        st.wajahStatus = ''; st.wajahJarak = '';
        var img = document.getElementById('sf-hasil');
        img.src = st.selfie; img.classList.remove('hidden');
        document.getElementById('sf-ambil').classList.add('hidden');
        document.getElementById('sf-ulang').classList.remove('hidden');
        var lanjut = document.getElementById('sf-lanjut');
        if (profilDesc && global.faceapi) {
          stat.textContent = 'Mencocokkan wajah...';
          var d = await descriptorDari(cv);
          if (!d) { st.wajahStatus = 'Tidak Terdeteksi'; stat.innerHTML = '<span class="text-danger font-semibold">Wajah tidak terdeteksi.</span> Ulangi dengan cahaya cukup, atau lanjut (ditandai untuk diperiksa).'; }
          else {
            var jarak = global.faceapi.euclideanDistance(d, profilDesc);
            st.wajahJarak = jarak.toFixed(2);
            st.wajahStatus = jarak <= AMBANG_WAJAH ? 'Cocok' : 'Tidak Cocok';
            var persen = Math.max(0, Math.round((1 - jarak) * 100));
            stat.innerHTML = st.wajahStatus === 'Cocok'
              ? '<span class="text-emerald-700 dark:text-emerald-400 font-semibold">✓ Wajah cocok dengan foto profil (' + persen + '%).</span>'
              : '<span class="text-danger font-semibold">Wajah kurang cocok (' + persen + '%).</span> Ulangi, atau lanjut (ditandai untuk diperiksa).';
          }
        } else {
          stat.textContent = 'Selfie siap.';
        }
        lanjut.classList.remove('hidden');
      };
      document.getElementById('sf-ulang').onclick = function () {
        st.selfie = ''; st.wajahStatus = '';
        document.getElementById('sf-hasil').classList.add('hidden');
        document.getElementById('sf-ambil').classList.remove('hidden');
        document.getElementById('sf-ulang').classList.add('hidden');
        document.getElementById('sf-lanjut').classList.add('hidden');
        stat.textContent = 'Posisikan wajah di dalam bingkai.';
      };
      document.getElementById('sf-lanjut').onclick = function () { hentikanSelfie(); langkah3(); };
    }

    function langkah3() {
      root().innerHTML = kepala(3) +
        '<div class="flex flex-col gap-4">' +
          '<div class="flex items-center gap-4">' +
            (st.selfie ? '<img src="' + st.selfie + '" alt="Selfie" class="w-20 h-24 rounded-2xl object-cover">' : '') +
            '<div class="text-sm flex flex-col gap-1"><p><b>' + st.jp + ' JP</b> mengajar • presensi hari ini</p>' +
            '<p class="text-xs text-slate-500">Verifikasi: ' + (st.wajahStatus ? 'Face ID — ' + UI.esc(st.wajahStatus) : 'Selfie') + '</p>' +
            '<p id="gps-status" class="text-xs text-slate-500">Lokasi belum diambil.</p></div>' +
          '</div>' +
          '<div class="flex justify-between gap-2"><button type="button" id="g-kembali" class="btn-pill btn-outline text-xs">Kembali</button>' +
          '<button type="button" id="g-kirim" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">my_location</span>Ambil Lokasi & Kirim</button></div>' +
        '</div>';
      document.getElementById('g-kembali').onclick = function () { langkah2(); };
      var btn = document.getElementById('g-kirim');
      btn.onclick = function () {
        if (!navigator.geolocation) { UI.toast('Perangkat tidak mendukung GPS.', 'error'); return; }
        UI.withBusy(btn, function () {
          return new Promise(function (resolve) {
            navigator.geolocation.getCurrentPosition(async function (pos) {
              var gs = document.getElementById('gps-status');
              var jarakKe = lok.lat && lok.lng ? jarakMeter(pos.coords.latitude, pos.coords.longitude, lok.lat, lok.lng) : null;
              if (gs) gs.innerHTML = 'Lokasi: ' + pos.coords.latitude.toFixed(5) + ', ' + pos.coords.longitude.toFixed(5) + ' (±' + Math.round(pos.coords.accuracy) + ' m)' +
                (jarakKe !== null ? '<br>Jarak ke madrasah: <b class="' + (jarakKe > lok.radius ? 'text-danger' : 'text-emerald-700') + '">' + Math.round(jarakKe) + ' m</b> (batas ' + lok.radius + ' m)' : '');
              var r = await API.call('presensi.catatGuru', {
                lat: pos.coords.latitude, lng: pos.coords.longitude, JamMengajar: st.jp,
                selfieBase64: st.selfie, wajahStatus: st.wajahStatus, wajahJarak: st.wajahJarak
              });
              UI.toast(r.message, r.success ? 'success' : 'error');
              if (r.success) { UI.closeModal(); if (onSelesai) onSelesai(); }
              resolve();
            }, function () { UI.toast('Aktifkan izin lokasi (GPS) di browser untuk presensi.', 'error'); resolve(); },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
          });
        });
      };
    }

    langkah1();
    // Matikan kamera bila jendela ditutup
    var obs = new MutationObserver(function () { if (!document.getElementById('sf-video') && !document.getElementById('jp-input') && !document.getElementById('g-kirim')) { hentikanSelfie(); obs.disconnect(); } });
    obs.observe(document.getElementById('modal-root'), { childList: true, subtree: true });
  }

  // v1.10: renderBk pindah ke views/kesiswaan.js (KesiswaanViews.renderBk)

  global.AkademikViews = {
    renderAkademik: renderAkademik,
    renderKesiswaan: renderKesiswaan,
    renderEkskulUtama: renderEkskulUtama,
    renderEkskulJurnal: renderEkskul,
    mulaiScanKamera: mulaiScanKamera,
    hentikanScan: hentikanScan,
    scanWrapHtml: scanWrapHtml,
    renderPresensiGuruUtama: renderPresensiGuruUtama,
    tabBar: tabBar
  };
})(window);
