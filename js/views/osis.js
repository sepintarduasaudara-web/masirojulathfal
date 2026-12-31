/**
 * osis.js — v1.11 OSIS: Susunan Pengurus & Kalender Program Kerja
 * Dikelola Pembina OSIS; Kepala Madrasah & Waka Kesiswaan dapat melihat.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm';
  var LABEL = 'text-xs font-semibold text-slate-600 dark:text-slate-300';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var _st = { periode: '', bulan: null };
  var WARNA_STATUS = { Rencana: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200', Persiapan: 'bg-info-bg text-info', Berjalan: 'bg-warning-bg text-amber-900', Selesai: 'bg-mint-surface text-on-mint-surface', Batal: 'bg-danger-bg text-danger' };
  var WARNA_BAR = { Rencana: '#64748b', Persiapan: '#2563eb', Berjalan: '#d97706', Selesai: '#15803d', Batal: '#dc2626' };
  function tgl(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? Number(p[2]) + ' ' + BULAN[Number(p[1]) - 1].slice(0, 3) + ' ' + p[0] : '-'; }
  function rp(n) { return n ? 'Rp ' + Number(n).toLocaleString('id-ID') : '-'; }

  function render(main, sub) {
    var u = API.getStoredUser() || {};
    var tabs = Auth.subTabs('osis');
    var aktif = tabs.some(function (t) { return t.id === sub; }) ? sub : (tabs[0] || {}).id;
    main.innerHTML = '<div class="flex flex-col gap-5 view-enter">' + AkademikViews.tabBar('osis', tabs, aktif) + '<div id="osis-body"><div class="sirfal-card p-6 text-sm text-slate-500">Memuat data OSIS...</div></div></div>';
    var body = document.getElementById('osis-body');
    API.call('osis.data', { periode: _st.periode || undefined }).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</div>'; return; }
      var d = res.data; _st.periode = d.periode;
      var ulang = function () { render(main, aktif); };
      var kepala =
        '<div class="flex flex-wrap items-center gap-2 mb-4"><span class="text-xs font-semibold text-slate-500">Periode</span>' +
          '<select id="os-periode" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs pl-4 pr-9">' + d.daftarPeriode.map(function (pp) { return '<option' + (pp === d.periode ? ' selected' : '') + '>' + esc(pp) + '</option>'; }).join('') + '</select>' +
          (d.hak.kelola ? '<button type="button" id="os-periode-baru" class="text-xs font-semibold text-light-primary underline">+ Periode baru</button>' : '') +
          (!d.hak.kelola ? '<span class="text-[11px] text-slate-400 ml-2">Mode lihat — data dikelola Pembina OSIS</span>' : '') +
        '</div>';
      body.innerHTML = kepala + '<div id="os-isi"></div>';
      document.getElementById('os-periode').onchange = function (e) { _st.periode = e.target.value; ulang(); };
      var pb = document.getElementById('os-periode-baru');
      if (pb) pb.onclick = function () {
        var v = prompt('Nama periode kepengurusan (contoh: 2027/2028):', '');
        if (v && /^\S.{2,30}$/.test(v.trim())) { _st.periode = v.trim(); d.daftarPeriode.unshift(_st.periode); d.periode = _st.periode; d.pengurus = []; d.kegiatan = []; d.dokumentasi = []; gambarIsi(); }
      };
      function gambarIsi() {
        var isi = document.getElementById('os-isi');
        if (aktif === 'kalender') kalender(isi, d, ulang);
        else if (aktif === 'proker') OsisProker.proker(isi, d, ulang);   // v1.26.0
        else if (aktif === 'dokumentasi') OsisProker.dokumentasi(isi, d, ulang);
        else pengurus(isi, d, ulang);
        var sel = document.getElementById('os-periode');
        if (sel && sel.value !== d.periode) sel.innerHTML = d.daftarPeriode.map(function (pp) { return '<option' + (pp === d.periode ? ' selected' : '') + '>' + esc(pp) + '</option>'; }).join('');
      }
      gambarIsi();
    });
  }

  /* ------------------------- Susunan Pengurus ------------------------- */
  function pengurus(isi, d, ulang) {
    var inti = ['Ketua OSIS', 'Wakil Ketua OSIS', 'Sekretaris 1', 'Sekretaris 2', 'Bendahara 1', 'Bendahara 2'];
    var cari = function (j) { return d.pengurus.filter(function (p) { return p.Jabatan === j; })[0]; };
    var kotak = function (j, p, besar) {
      return '<div class="relative rounded-2xl border ' + (p ? 'border-emerald-200 bg-white dark:bg-dark-surface' : 'border-dashed border-slate-300 bg-light-surface-low/60 dark:bg-dark-surface-2') + ' px-4 py-3 text-center ' + (besar ? 'min-w-[200px]' : 'min-w-[160px]') + ' shadow-sm">' +
        '<p class="text-[11px] font-bold uppercase tracking-wide text-light-primary">' + esc(j) + '</p>' +
        (p ? '<p class="font-title font-bold text-sm text-slate-900 dark:text-white mt-0.5">' + esc(p.NamaSiswa) + '</p><p class="text-[11px] text-slate-500">' + esc(p.Kelas) + '</p>' : '<p class="text-xs text-slate-400 mt-1">Belum diisi</p>') +
        (d.hak.kelola && p ? '<div class="flex justify-center gap-3 mt-1.5 pt-1.5 border-t border-slate-100 dark:border-white/10"><button type="button" data-p-edit="' + esc(p.PengurusID) + '" class="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 hover:text-light-primary"><span class="material-symbols-outlined text-[14px]">edit</span>Ubah</button><button type="button" data-p-hapus="' + esc(p.PengurusID) + '" class="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 hover:text-danger"><span class="material-symbols-outlined text-[14px]">close</span>Hapus</button></div>' : '') +
        (d.hak.kelola && !p ? '<button type="button" data-p-isi="' + esc(j) + '" class="mt-1 text-[11px] font-semibold text-light-primary underline">Isi</button>' : '') +
      '</div>';
    };
    var garis = '<div class="w-px h-5 bg-slate-300 dark:bg-white/20 mx-auto"></div>';
    var bidang = {};
    d.pengurus.filter(function (p) { return /Sekbid/.test(p.Jabatan); }).forEach(function (p) { (bidang[p.Bidang || 'Sekbid'] = bidang[p.Bidang || 'Sekbid'] || []).push(p); });
    isi.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="font-title font-bold text-lg">Susunan Pengurus OSIS</h2><p class="text-xs text-slate-500">Periode ' + esc(d.periode) + ' • ' + d.pengurus.length + ' pengurus</p></div>' +
            '<div class="flex gap-2">' + (d.hak.kelola ? '<button type="button" id="os-tambah" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">person_add</span>Tambah Pengurus</button>' : '') +
            '<button type="button" id="os-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="os-pdf" class="btn-pill btn-outline text-xs">PDF</button></div></div>' +
          '<div class="overflow-x-auto pb-2"><div class="min-w-[640px] flex flex-col items-center py-2">' +
            '<div class="rounded-2xl bg-light-primary text-white px-5 py-2 text-xs font-semibold">Pembina OSIS</div>' + garis +
            kotak('Ketua OSIS', cari('Ketua OSIS'), true) + garis + kotak('Wakil Ketua OSIS', cari('Wakil Ketua OSIS'), true) + garis +
            '<div class="flex gap-6 items-start">' +
              '<div class="flex flex-col gap-2">' + kotak('Sekretaris 1', cari('Sekretaris 1')) + kotak('Sekretaris 2', cari('Sekretaris 2')) + '</div>' +
              '<div class="flex flex-col gap-2">' + kotak('Bendahara 1', cari('Bendahara 1')) + kotak('Bendahara 2', cari('Bendahara 2')) + '</div>' +
            '</div>' +
          '</div></div>' +
        '</div>' +
        '<div class="sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Seksi Bidang (Sekbid)</h3>' +
          '<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">' + (Object.keys(bidang).sort().map(function (b) {
            var anggota = bidang[b].sort(function (x, y) { return (x.Jabatan === 'Koordinator Sekbid' ? 0 : 1) - (y.Jabatan === 'Koordinator Sekbid' ? 0 : 1); });
            return '<div class="rounded-2xl border border-slate-200 dark:border-white/10 p-4"><p class="font-semibold text-sm text-light-primary mb-2">' + esc(b) + '</p>' + anggota.map(function (p) {
              return '<div class="flex items-center justify-between gap-2 py-1.5 border-t border-slate-100 dark:border-white/5 text-sm"><div><b class="text-slate-800 dark:text-white">' + esc(p.NamaSiswa) + '</b> <span class="text-[11px] text-slate-500">' + esc(p.Kelas) + '</span><p class="text-[11px] ' + (p.Jabatan === 'Koordinator Sekbid' ? 'text-amber-700 font-semibold' : 'text-slate-500') + '">' + (p.Jabatan === 'Koordinator Sekbid' ? 'Koordinator' : 'Anggota') + '</p></div>' +
                (d.hak.kelola ? '<span class="flex"><button type="button" data-p-edit="' + esc(p.PengurusID) + '" class="p-1 text-slate-400 hover:text-light-primary"><span class="material-symbols-outlined text-[16px]">edit</span></button><button type="button" data-p-hapus="' + esc(p.PengurusID) + '" class="p-1 text-slate-400 hover:text-danger"><span class="material-symbols-outlined text-[16px]">close</span></button></span>' : '') + '</div>';
            }).join('') + '</div>';
          }).join('') || '<p class="text-sm text-slate-500">Belum ada seksi bidang.' + (d.hak.kelola ? ' Tambahkan pengurus dengan jabatan Koordinator/Anggota Sekbid.' : '') + '</p>') + '</div>' +
        '</div>' +
      '</div>';
    var byId = function (id) { return d.pengurus.filter(function (p) { return p.PengurusID === id; })[0]; };
    isi.querySelectorAll('[data-p-edit]').forEach(function (b) { b.onclick = function () { formPengurus(d, byId(b.getAttribute('data-p-edit')), ulang); }; });
    isi.querySelectorAll('[data-p-isi]').forEach(function (b) { b.onclick = function () { formPengurus(d, { Jabatan: b.getAttribute('data-p-isi') }, ulang); }; });
    isi.querySelectorAll('[data-p-hapus]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirm('Hapus pengurus ini dari susunan?')) return;
        var res = await API.call('osis.pengurusHapus', { PengurusID: b.getAttribute('data-p-hapus') });
        UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang();
      };
    });
    var t = document.getElementById('os-tambah'); if (t) t.onclick = function () { formPengurus(d, null, ulang); };
    var kol = [{ key: 'no', label: 'No', align: 'center', w: 10 }, { key: 'Jabatan', label: 'Jabatan' }, { key: 'Bidang', label: 'Seksi Bidang' }, { key: 'NamaSiswa', label: 'Nama' }, { key: 'Kelas', label: 'Kelas', align: 'center' }];
    var baris = function () { return d.pengurus.map(function (p, i) { return Object.assign({ no: i + 1 }, p); }); };
    document.getElementById('os-xlsx').onclick = function () { Exporter.exportExcel('pengurus-osis-' + d.periode.replace(/\W+/g, '-'), 'Pengurus OSIS', baris(), kol); };
    document.getElementById('os-pdf').onclick = function () { Exporter.pdfResmi({ judul: 'Susunan Pengurus OSIS', sub: 'Periode ' + d.periode, kolom: kol, rows: baris(), namaFile: 'pengurus-osis', ttdKanan: 'Pembina OSIS' }); };
  }

  function opsiSiswa(list) { return list.map(function (s) { return '<option value="' + esc(s.NamaLengkap + ' — ' + (s.NamaKelas || '-') + ' (' + (s.NIS || s.SiswaID) + ')') + '"></option>'; }).join(''); }
  function cariSiswa(list, v) { return list.filter(function (s) { return s.NamaLengkap + ' — ' + (s.NamaKelas || '-') + ' (' + (s.NIS || s.SiswaID) + ')' === String(v || '').trim(); })[0]; }

  function formPengurus(d, p, ulang) {
    p = p || {};
    var s0 = p.SiswaID ? d.siswa.filter(function (s) { return s.SiswaID === p.SiswaID; })[0] : null;
    UI.openModal(p.PengurusID ? 'Ubah Pengurus OSIS' : 'Tambah Pengurus OSIS',
      '<form id="os-f" class="flex flex-col gap-3">' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Jabatan *</span><select name="Jabatan" class="' + INPUT + '">' + d.jabatan.map(function (j) { return '<option' + (j === p.Jabatan ? ' selected' : '') + '>' + esc(j) + '</option>'; }).join('') + '</select></label>' +
        '<label id="os-bidang" class="flex flex-col gap-1"><span class="' + LABEL + '">Seksi Bidang *</span><input name="Bidang" list="os-dl-bidang" value="' + esc(p.Bidang || '') + '" class="' + INPUT + '" placeholder="Contoh: Sekbid 1 Keimanan & Ketakwaan"><datalist id="os-dl-bidang">' +
          ['Sekbid 1 Keimanan & Ketakwaan', 'Sekbid 2 Budi Pekerti Luhur', 'Sekbid 3 Kepribadian Unggul & Bela Negara', 'Sekbid 4 Prestasi Akademik & Seni', 'Sekbid 5 Demokrasi & HAM', 'Sekbid 6 Kreativitas & Kewirausahaan', 'Sekbid 7 Olahraga & Kesehatan', 'Sekbid 8 Sastra & Budaya', 'Sekbid 9 Teknologi Informasi', 'Sekbid 10 Bahasa Inggris'].map(function (b) { return '<option value="' + esc(b) + '"></option>'; }).join('') + '</datalist></label>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Siswa *</span><input required name="siswa" list="os-dl-siswa" autocomplete="off" value="' + (s0 ? esc(s0.NamaLengkap + ' — ' + (s0.NamaKelas || '-') + ' (' + (s0.NIS || s0.SiswaID) + ')') : '') + '" class="' + INPUT + '" placeholder="Ketik nama / NIS..."><datalist id="os-dl-siswa">' + opsiSiswa(d.siswa) + '</datalist></label>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Keterangan</span><input name="Keterangan" value="' + esc(p.Keterangan || '') + '" class="' + INPUT + '"></label>' +
        '<div class="flex justify-end gap-2"><button type="button" id="os-batal" class="btn-pill btn-outline text-sm">Batal</button><button type="submit" class="btn-pill btn-primary text-sm">Simpan</button></div>' +
      '</form>');
    var f = document.getElementById('os-f');
    var cekBidang = function () { document.getElementById('os-bidang').style.display = /Sekbid/.test(f.Jabatan.value) ? '' : 'none'; };
    f.Jabatan.onchange = cekBidang; cekBidang();
    document.getElementById('os-batal').onclick = UI.closeModal;
    f.onsubmit = function (e) {
      e.preventDefault();
      var s = cariSiswa(d.siswa, f.siswa.value);
      if (!s) { UI.toast('Pilih siswa dari daftar yang muncul saat mengetik.', 'error'); return; }
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('osis.pengurusSave', { PengurusID: p.PengurusID, Periode: d.periode, Jabatan: f.Jabatan.value, Bidang: f.Bidang.value, SiswaID: s.SiswaID, Keterangan: f.Keterangan.value });
        UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) { UI.closeModal(); ulang(); }
      });
    };
  }

  /* ------------------------- Kalender Program Kerja ------------------------- */
  function kalender(isi, d, ulang) {
    if (!_st.bulan) { var n = new Date(); _st.bulan = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2); }
    var th = Number(_st.bulan.slice(0, 4)), bl = Number(_st.bulan.slice(5, 7));
    var awal = new Date(th, bl - 1, 1), jmlHari = new Date(th, bl, 0).getDate();
    var geser = (awal.getDay() + 6) % 7; // Senin = kolom pertama
    var iso = function (hr) { return th + '-' + ('0' + bl).slice(-2) + '-' + ('0' + hr).slice(-2); };
    var hariIni = (function () { var x = new Date(); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); })();
    var sel = '';
    for (var k = 0; k < geser; k++) sel += '<div class="min-h-[92px] rounded-xl bg-slate-50/60 dark:bg-white/[0.02]"></div>';
    for (var h = 1; h <= jmlHari; h++) {
      var t = iso(h);
      var keg = d.kegiatan.filter(function (x) { return x.TanggalMulai <= t && (x.TanggalSelesai || x.TanggalMulai) >= t; });
      sel += '<div class="min-h-[92px] rounded-xl border ' + (t === hariIni ? 'border-light-primary bg-mint-surface/40' : 'border-slate-200/70 dark:border-white/10') + ' p-1.5 flex flex-col gap-1">' +
        '<span class="text-[11px] font-bold ' + (t === hariIni ? 'text-light-primary' : 'text-slate-500') + '">' + h + '</span>' +
        keg.slice(0, 3).map(function (x) { return '<button type="button" data-k-lihat="' + esc(x.KegiatanID) + '" class="text-left text-[10px] leading-tight font-semibold text-white rounded-md px-1.5 py-1 truncate" style="background:' + (WARNA_BAR[x.Status] || '#64748b') + '" title="' + esc(x.NamaKegiatan) + '">' + esc(x.NamaKegiatan) + '</button>'; }).join('') +
        (keg.length > 3 ? '<span class="text-[10px] text-slate-500">+' + (keg.length - 3) + ' lagi</span>' : '') +
      '</div>';
    }
    var ringkas = ['Rencana', 'Persiapan', 'Berjalan', 'Selesai', 'Batal'].map(function (s) { return [s, d.kegiatan.filter(function (x) { return x.Status === s; }).length]; });
    var anggaran = d.kegiatan.filter(function (x) { return x.Status !== 'Batal'; }).reduce(function (a, x) { return a + (Number(x.Anggaran) || 0); }, 0);
    isi.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="grid grid-cols-2 md:grid-cols-6 gap-3">' + ringkas.map(function (r) { return '<div class="sirfal-card p-3"><p class="text-[11px] text-slate-500">' + r[0] + '</p><p class="font-title font-bold text-xl">' + r[1] + '</p></div>'; }).join('') +
          '<div class="sirfal-card p-3 col-span-2 md:col-span-1"><p class="text-[11px] text-slate-500">Total anggaran</p><p class="font-title font-bold text-sm mt-1.5">' + rp(anggaran) + '</p></div></div>' +
        '<div class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div class="flex items-center gap-2"><button type="button" id="kl-prev" class="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10"><span class="material-symbols-outlined">chevron_left</span></button>' +
              '<h2 class="font-title font-bold text-lg min-w-[170px] text-center">' + BULAN[bl - 1] + ' ' + th + '</h2>' +
              '<button type="button" id="kl-next" class="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10"><span class="material-symbols-outlined">chevron_right</span></button></div>' +
            '<div class="flex gap-2">' + (d.hak.kelola ? '<button type="button" id="kl-tambah" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">add</span>Tambah Kegiatan</button>' : '') +
              '<button type="button" id="kl-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="kl-pdf" class="btn-pill btn-outline text-xs">PDF</button></div>' +
          '</div>' +
          '<div class="overflow-x-auto"><div class="min-w-[640px] grid grid-cols-7 gap-1.5">' + ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (x) { return '<div class="text-center text-[11px] font-bold text-slate-500 py-1">' + x + '</div>'; }).join('') + sel + '</div></div>' +
          '<div class="flex flex-wrap gap-3 text-[11px]">' + Object.keys(WARNA_BAR).map(function (s) { return '<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm" style="background:' + WARNA_BAR[s] + '"></span>' + s + '</span>'; }).join('') + '</div>' +
        '</div>' +
        '<div class="sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Daftar Program Kerja — Periode ' + esc(d.periode) + '</h3><div id="kl-list"></div></div>' +
      '</div>';
    document.getElementById('kl-list').innerHTML = UI.responsiveTable(d.kegiatan, [
      { key: 'TanggalMulai', label: 'Tanggal', mono: true, render: function (r) { return tgl(r.TanggalMulai) + (r.TanggalSelesai && r.TanggalSelesai !== r.TanggalMulai ? ' – ' + tgl(r.TanggalSelesai) : ''); } },
      { key: 'NamaKegiatan', label: 'Kegiatan', bold: true, render: function (r) { return esc(r.NamaKegiatan) + (r.Bidang ? '<br><span class="text-[11px] font-normal text-slate-500">' + esc(r.Bidang) + '</span>' : ''); } },
      { key: 'Tempat', label: 'Tempat', render: function (r) { return esc(r.Tempat || '-') + (r.Waktu ? '<br><span class="text-[11px] text-slate-500">' + esc(r.Waktu) + '</span>' : ''); } },
      { key: 'PenanggungJawab', label: 'Penanggung Jawab', render: function (r) { return esc(r.PenanggungJawab || '-'); } },
      { key: 'Anggaran', label: 'Anggaran', mono: true, render: function (r) { return rp(r.Anggaran); } },
      { key: 'Status', label: 'Status', render: function (r) { return '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ' + (WARNA_STATUS[r.Status] || '') + '">' + esc(r.Status) + '</span>'; } },
      { key: 'aksi', label: '', render: function (r) { return d.hak.kelola ? '<div class="flex justify-end gap-1"><button type="button" data-k-edit="' + esc(r.KegiatanID) + '" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"><span class="material-symbols-outlined text-base">edit</span></button><button type="button" data-k-hapus="' + esc(r.KegiatanID) + '" class="p-1.5 rounded-lg hover:bg-danger-bg text-danger"><span class="material-symbols-outlined text-base">delete</span></button></div>' : ''; } }
    ], { limit: 300 });
    var geserBulan = function (n) { var x = new Date(th, bl - 1 + n, 1); _st.bulan = x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2); kalender(isi, d, ulang); };
    document.getElementById('kl-prev').onclick = function () { geserBulan(-1); };
    document.getElementById('kl-next').onclick = function () { geserBulan(1); };
    var byId = function (id) { return d.kegiatan.filter(function (x) { return x.KegiatanID === id; })[0]; };
    isi.querySelectorAll('[data-k-lihat]').forEach(function (b) { b.onclick = function () { detailKegiatan(d, byId(b.getAttribute('data-k-lihat')), ulang); }; });
    isi.querySelectorAll('[data-k-edit]').forEach(function (b) { b.onclick = function () { formKegiatan(d, byId(b.getAttribute('data-k-edit')), ulang); }; });
    isi.querySelectorAll('[data-k-hapus]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirm('Hapus kegiatan ini?')) return;
        var res = await API.call('osis.kegiatanHapus', { KegiatanID: b.getAttribute('data-k-hapus') });
        UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang();
      };
    });
    var tb = document.getElementById('kl-tambah'); if (tb) tb.onclick = function () { formKegiatan(d, null, ulang); };
    var kol = [{ key: 'no', label: 'No', align: 'center', w: 9 }, { key: 'tgl', label: 'Tanggal' }, { key: 'NamaKegiatan', label: 'Kegiatan' }, { key: 'Bidang', label: 'Bidang' }, { key: 'Tempat', label: 'Tempat' }, { key: 'PenanggungJawab', label: 'Penanggung Jawab' }, { key: 'AnggaranRp', label: 'Anggaran', align: 'right' }, { key: 'Status', label: 'Status', align: 'center' }];
    var baris = function () { return d.kegiatan.map(function (r, i) { return Object.assign({ no: i + 1, tgl: tgl(r.TanggalMulai) + (r.TanggalSelesai && r.TanggalSelesai !== r.TanggalMulai ? ' – ' + tgl(r.TanggalSelesai) : ''), AnggaranRp: rp(r.Anggaran) }, r); }); };
    document.getElementById('kl-xlsx').onclick = function () { Exporter.exportExcel('program-kerja-osis', 'Program Kerja OSIS', baris(), kol); };
    document.getElementById('kl-pdf').onclick = function () { Exporter.pdfResmi({ judul: 'Kalender Program Kerja OSIS', sub: 'Periode ' + d.periode, kolom: kol, rows: baris(), namaFile: 'program-kerja-osis', landscape: true, ttdKanan: 'Pembina OSIS' }); };
  }

  function detailKegiatan(d, r, ulang) {
    if (!r) return;
    UI.openModal(r.NamaKegiatan,
      '<div class="flex flex-col gap-2 text-sm">' +
        '<p><span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ' + (WARNA_STATUS[r.Status] || '') + '">' + esc(r.Status) + '</span> ' + (r.Bidang ? '<span class="text-xs text-slate-500">' + esc(r.Bidang) + '</span>' : '') + '</p>' +
        '<p><b>Tanggal:</b> ' + tgl(r.TanggalMulai) + (r.TanggalSelesai && r.TanggalSelesai !== r.TanggalMulai ? ' – ' + tgl(r.TanggalSelesai) : '') + (r.Waktu ? ', ' + esc(r.Waktu) : '') + '</p>' +
        '<p><b>Tempat:</b> ' + esc(r.Tempat || '-') + '</p><p><b>Penanggung jawab:</b> ' + esc(r.PenanggungJawab || '-') + '</p>' +
        '<p><b>Sasaran:</b> ' + esc(r.Sasaran || '-') + '</p><p><b>Anggaran:</b> ' + rp(r.Anggaran) + '</p>' +
        (r.Keterangan ? '<p class="text-slate-600 dark:text-slate-300 whitespace-pre-line">' + esc(r.Keterangan) + '</p>' : '') +
        (d.hak.kelola ? '<div class="flex justify-end pt-2"><button type="button" id="kl-d-edit" class="btn-pill btn-primary text-sm">Ubah</button></div>' : '') +
      '</div>');
    var b = document.getElementById('kl-d-edit'); if (b) b.onclick = function () { formKegiatan(d, r, ulang); };
  }

  function formKegiatan(d, r, ulang) {
    r = r || {};
    UI.openModal(r.KegiatanID ? 'Ubah Kegiatan OSIS' : 'Tambah Kegiatan Program Kerja',
      '<form id="kl-f" class="flex flex-col gap-3">' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Nama kegiatan *</span><input required name="NamaKegiatan" value="' + esc(r.NamaKegiatan || '') + '" class="' + INPUT + '" placeholder="Contoh: Peringatan Maulid Nabi"></label>' +
        '<div class="grid grid-cols-2 gap-3">' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Tanggal mulai *</span><input required type="date" name="TanggalMulai" value="' + esc(r.TanggalMulai || '') + '" class="' + INPUT + '"></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Tanggal selesai</span><input type="date" name="TanggalSelesai" value="' + esc(r.TanggalSelesai || '') + '" class="' + INPUT + '"></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Waktu</span><input name="Waktu" value="' + esc(r.Waktu || '') + '" class="' + INPUT + '" placeholder="07.30 – selesai"></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Tempat</span><input name="Tempat" value="' + esc(r.Tempat || '') + '" class="' + INPUT + '"></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Seksi bidang</span><input name="Bidang" value="' + esc(r.Bidang || '') + '" class="' + INPUT + '"></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Penanggung jawab</span><input name="PenanggungJawab" value="' + esc(r.PenanggungJawab || '') + '" class="' + INPUT + '"></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Sasaran / peserta</span><input name="Sasaran" value="' + esc(r.Sasaran || '') + '" class="' + INPUT + '"></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Anggaran (Rp)</span><input type="number" min="0" name="Anggaran" value="' + esc(r.Anggaran || '') + '" class="' + INPUT + '"></label>' +
        '</div>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Status</span><select name="Status" class="' + INPUT + '">' + ['Rencana', 'Persiapan', 'Berjalan', 'Selesai', 'Batal'].map(function (s) { return '<option' + (s === (r.Status || 'Rencana') ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Keterangan / laporan singkat</span><textarea name="Keterangan" rows="2" class="' + INPUT + '">' + esc(r.Keterangan || '') + '</textarea></label>' +
        '<div class="flex justify-end gap-2"><button type="button" id="kl-batal" class="btn-pill btn-outline text-sm">Batal</button><button type="submit" class="btn-pill btn-primary text-sm">Simpan Kegiatan</button></div>' +
      '</form>');
    document.getElementById('kl-batal').onclick = UI.closeModal;
    var f = document.getElementById('kl-f');
    f.onsubmit = function (e) {
      e.preventDefault();
      var data = { KegiatanID: r.KegiatanID, Periode: d.periode };
      ['NamaKegiatan', 'TanggalMulai', 'TanggalSelesai', 'Waktu', 'Tempat', 'Bidang', 'PenanggungJawab', 'Sasaran', 'Anggaran', 'Status', 'Keterangan'].forEach(function (k) { data[k] = f[k].value; });
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('osis.kegiatanSave', data);
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { _st.bulan = data.TanggalMulai.slice(0, 7); UI.closeModal(); ulang(); }
      });
    };
  }

  global.OsisView = { render: render };
})(window);
