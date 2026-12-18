/**
 * kesiswaan.js — v1.10
 *  1. Pengajuan Izin & Sakit (akun siswa) + Approval Izin & Sakit (akun guru)
 *  2. BK & Pelanggaran: jenis + skor poin, rekap skor siswa, panggilan orang tua (surat PDF)
 */
(function (global) {
  'use strict';

  var esc = function (s) { return UI.esc(s); };
  var hariIni = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function tgl(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? Number(p[2]) + ' ' + BULAN[Number(p[1]) - 1] + ' ' + p[0] : (iso || '-'); }
  function rentang(a, b) { return !b || a === b ? tgl(a) : tgl(a) + ' – ' + tgl(b); }
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm';
  var LABEL = 'text-xs font-semibold text-slate-600 dark:text-slate-300';

  function kartuRingkas(label, nilai, warna) {
    return '<div class="sirfal-card p-4 flex flex-col gap-0.5"><span class="text-xs text-slate-500">' + label + '</span><span class="font-title font-bold text-2xl ' + (warna || '') + '">' + nilai + '</span></div>';
  }
  function badgeJenis(j) {
    var sakit = j === 'Sakit';
    return '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ' + (sakit ? 'bg-danger-bg text-danger' : 'bg-info-bg text-info') + '"><span class="material-symbols-outlined text-[14px]">' + (sakit ? 'sick' : 'event_busy') + '</span>' + esc(j) + '</span>';
  }

  /* ==========================================================================
   * 1A. PENGAJUAN IZIN & SAKIT — AKUN SISWA
   * ========================================================================== */
  function renderIzinAjukan(body) {
    var u = API.getStoredUser() || {};
    if (u.role !== 'SISWA') {
      body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Menu pengajuan khusus akun siswa. Untuk memproses pengajuan, buka <a href="#app/kesiswaan/izin_approval" class="font-semibold text-light-primary underline">Approval Izin & Sakit</a>.</div>';
      return;
    }
    var jenis = 'Sakit', lampiran = null;
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div id="iz-ringkas" class="grid grid-cols-3 gap-3"></div>' +
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-5">' +
          '<form id="iz-form" class="lg:col-span-5 sirfal-card p-5 flex flex-col gap-3.5 self-start">' +
            '<div><h2 class="font-title font-bold text-base">Ajukan Izin / Sakit</h2><p class="text-xs text-slate-500">Pengajuan akan diperiksa guru. Setelah disetujui, presensi otomatis tercatat Izin/Sakit.</p></div>' +
            '<div class="grid grid-cols-2 gap-2" id="iz-jenis">' +
              '<button type="button" data-jenis="Sakit" class="iz-j rounded-2xl border-2 p-3 flex flex-col items-center gap-1 text-sm font-semibold"><span class="material-symbols-outlined text-2xl">sick</span>Sakit</button>' +
              '<button type="button" data-jenis="Izin" class="iz-j rounded-2xl border-2 p-3 flex flex-col items-center gap-1 text-sm font-semibold"><span class="material-symbols-outlined text-2xl">event_busy</span>Izin</button>' +
            '</div>' +
            '<div class="grid grid-cols-2 gap-2">' +
              '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Dari tanggal</span><input required type="date" name="TanggalMulai" value="' + hariIni() + '" class="' + INPUT + '"></label>' +
              '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Sampai tanggal</span><input required type="date" name="TanggalSelesai" value="' + hariIni() + '" class="' + INPUT + '"></label>' +
            '</div>' +
            '<p id="iz-hari" class="text-xs text-slate-500 -mt-1">1 hari</p>' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '" id="iz-alasan-lbl">Keterangan sakit</span><textarea required name="Alasan" rows="3" maxlength="500" class="' + INPUT + '" placeholder="Contoh: demam sejak semalam, sudah periksa ke puskesmas."></textarea></label>' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Lampiran (opsional) — surat dokter / surat orang tua</span>' +
              '<input type="file" id="iz-file" accept="image/*,application/pdf" class="text-xs file:mr-3 file:rounded-full file:border-0 file:bg-mint-surface file:px-3 file:py-1.5 file:text-xs file:font-semibold"></label>' +
            '<button type="submit" class="btn-pill btn-primary text-sm"><span class="material-symbols-outlined text-base">send</span>Kirim Pengajuan</button>' +
          '</form>' +
          '<div class="lg:col-span-7 sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Riwayat Pengajuan</h3><div id="iz-riwayat" class="flex flex-col gap-2.5 text-sm text-slate-500">Memuat...</div></div>' +
        '</div>' +
      '</div>';

    var form = document.getElementById('iz-form');
    function gambarJenis() {
      form.querySelectorAll('.iz-j').forEach(function (b) {
        var on = b.getAttribute('data-jenis') === jenis;
        b.className = 'iz-j rounded-2xl border-2 p-3 flex flex-col items-center gap-1 text-sm font-semibold transition ' +
          (on ? (jenis === 'Sakit' ? 'border-danger bg-danger-bg text-danger' : 'border-info bg-info-bg text-info') : 'border-slate-200 dark:border-white/10 text-slate-500');
      });
      document.getElementById('iz-alasan-lbl').textContent = jenis === 'Sakit' ? 'Keterangan sakit' : 'Alasan izin';
      form.Alasan.placeholder = jenis === 'Sakit' ? 'Contoh: demam sejak semalam, sudah periksa ke puskesmas.' : 'Contoh: menghadiri acara keluarga di luar kota.';
    }
    form.querySelectorAll('.iz-j').forEach(function (b) { b.onclick = function () { jenis = b.getAttribute('data-jenis'); gambarJenis(); }; });
    gambarJenis();
    function hitungHari() {
      var a = form.TanggalMulai.value, b = form.TanggalSelesai.value;
      if (a && b && b < a) { form.TanggalSelesai.value = a; b = a; }
      var n = a && b ? Math.round((new Date(b) - new Date(a)) / 864e5) + 1 : 0;
      document.getElementById('iz-hari').textContent = n > 0 ? n + ' hari' + (n > 14 ? ' — maksimal 14 hari' : '') : '';
    }
    form.TanggalMulai.onchange = function () { if (form.TanggalSelesai.value < form.TanggalMulai.value) form.TanggalSelesai.value = form.TanggalMulai.value; hitungHari(); };
    form.TanggalSelesai.onchange = hitungHari;
    document.getElementById('iz-file').onchange = async function (e) {
      var f = e.target.files && e.target.files[0];
      lampiran = null;
      if (!f) return;
      try { lampiran = { data: await UI.readFileAsDataUrl(f), mime: f.type || 'image/jpeg' }; }
      catch (err) { UI.toast(err.message || 'Berkas tidak dapat dibaca.', 'error'); e.target.value = ''; }
    };
    form.onsubmit = function (e) {
      e.preventDefault();
      var btn = form.querySelector('[type=submit]');
      UI.withBusy(btn, async function () {
        var res = await API.call('izin.submit', {
          JenisIzin: jenis, TanggalMulai: form.TanggalMulai.value, TanggalSelesai: form.TanggalSelesai.value,
          Alasan: form.Alasan.value, lampiranBase64: lampiran ? lampiran.data : undefined, lampiranMime: lampiran ? lampiran.mime : undefined
        });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { form.Alasan.value = ''; document.getElementById('iz-file').value = ''; lampiran = null; muat(); }
      });
    };

    async function muat() {
      var res = await API.call('izin.siswaList', {});
      var d = (res && res.data) || { rows: [], ringkas: {} };
      var r = d.ringkas || {};
      document.getElementById('iz-ringkas').innerHTML =
        kartuRingkas('Menunggu', r.Menunggu || 0, 'text-amber-700') + kartuRingkas('Disetujui', r.Disetujui || 0, 'text-emerald-700') + kartuRingkas('Ditolak', r.Ditolak || 0, 'text-danger');
      var el = document.getElementById('iz-riwayat');
      el.innerHTML = (d.rows || []).map(function (x) {
        return '<article class="p-3.5 rounded-2xl bg-light-surface-low/70 dark:bg-dark-surface-2 border border-slate-200/60 dark:border-white/10 flex flex-col gap-1.5">' +
          '<div class="flex items-center justify-between gap-2 flex-wrap"><div class="flex items-center gap-2">' + badgeJenis(x.JenisIzin) + '<span class="font-semibold text-slate-800 dark:text-white text-sm">' + rentang(x.TanggalMulai, x.TanggalSelesai) + '</span><span class="text-xs text-slate-500">(' + x.JumlahHari + ' hari)</span></div>' + UI.statusBadge(x.Status) + '</div>' +
          '<p class="text-xs text-slate-600 dark:text-slate-300">' + esc(x.Alasan) + '</p>' +
          (x.CatatanPersetujuan ? '<p class="text-xs ' + (x.Status === 'Ditolak' ? 'text-danger' : 'text-emerald-700') + '"><b>Catatan guru:</b> ' + esc(x.CatatanPersetujuan) + '</p>' : '') +
          (x.DisetujuiOleh && x.Status !== 'Menunggu' ? '<p class="text-[11px] text-slate-400">Diproses oleh ' + esc(x.DisetujuiOleh) + '</p>' : '') +
          '<div class="flex gap-2">' +
            (x.LampiranDriveID ? '<button type="button" data-lamp="' + esc(x.LampiranDriveID) + '" class="text-xs font-semibold text-light-primary underline">Lihat lampiran</button>' : '') +
            (x.Status === 'Menunggu' ? '<button type="button" data-batal="' + esc(x.IzinID) + '" class="text-xs font-semibold text-danger underline">Batalkan</button>' : '') +
          '</div>' +
        '</article>';
      }).join('') || '<p class="text-sm text-slate-500 py-6 text-center">Belum ada pengajuan.</p>';
      el.querySelectorAll('[data-lamp]').forEach(function (b) { b.onclick = function () { UI.lihatBerkas(b.getAttribute('data-lamp'), 'Lampiran Izin'); }; });
      el.querySelectorAll('[data-batal]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Batalkan pengajuan ini?')) return;
          var res = await API.call('izin.batal', { IzinID: b.getAttribute('data-batal') });
          UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) muat();
        };
      });
    }
    muat();
  }

  /* ==========================================================================
   * 1B. APPROVAL IZIN & SAKIT — AKUN GURU
   * ========================================================================== */
  function renderIzinApproval(body) {
    var semua = [], data = {}, filt = { status: 'Menunggu', kelas: null, q: '' };
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div id="ia-ringkas" class="grid grid-cols-3 gap-3"></div>' +
        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-end justify-between gap-3">' +
            '<div><h2 class="font-title font-bold text-base">Pengajuan Izin & Sakit Siswa</h2><p class="text-xs text-slate-500">Setujui atau tolak pengajuan. Yang disetujui otomatis tercatat di presensi siswa (Izin/Sakit) dan wali murid dikabari lewat WhatsApp.</p></div>' +
            '<button type="button" id="ia-xlsx" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">download</span>Excel</button>' +
          '</div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<div id="ia-status" class="inline-flex rounded-full bg-light-surface-low dark:bg-dark-surface-2 p-1 text-xs font-semibold"></div>' +
            '<select id="ia-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"></select>' +
            '<input id="ia-cari" placeholder="Cari nama siswa..." class="flex-1 min-w-[160px] rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4">' +
          '</div>' +
          '<div id="ia-list" class="flex flex-col gap-2.5 text-sm text-slate-500">Memuat...</div>' +
        '</div>' +
      '</div>';

    function tampil() {
      var st = filt.status, q = filt.q.toLowerCase();
      var rows = semua.filter(function (r) {
        return (st === 'Semua' || r.Status === st) && (!filt.kelas || r.KelasID === filt.kelas) && (!q || String(r.NamaPemohon).toLowerCase().indexOf(q) > -1);
      });
      document.getElementById('ia-status').innerHTML = ['Menunggu', 'Disetujui', 'Ditolak', 'Semua'].map(function (s) {
        var n = s === 'Semua' ? semua.length : semua.filter(function (r) { return r.Status === s; }).length;
        return '<button type="button" data-st="' + s + '" class="px-3 py-1.5 rounded-full ' + (s === st ? 'bg-white dark:bg-dark-surface shadow text-slate-900 dark:text-white' : 'text-slate-500') + '">' + s + ' <span class="opacity-60">' + n + '</span></button>';
      }).join('');
      document.querySelectorAll('#ia-status [data-st]').forEach(function (b) { b.onclick = function () { filt.status = b.getAttribute('data-st'); tampil(); }; });
      var el = document.getElementById('ia-list');
      el.innerHTML = rows.map(function (x) {
        return '<article class="p-4 rounded-2xl bg-light-surface-low/70 dark:bg-dark-surface-2 border border-slate-200/60 dark:border-white/10 flex flex-col sm:flex-row sm:items-center gap-3">' +
          '<div class="flex-1 flex flex-col gap-1">' +
            '<div class="flex flex-wrap items-center gap-2"><b class="text-slate-900 dark:text-white">' + esc(x.NamaPemohon) + '</b><span class="text-xs text-slate-500">' + esc(x.NamaKelas || '-') + '</span>' + badgeJenis(x.JenisIzin) + '</div>' +
            '<p class="text-xs text-slate-600 dark:text-slate-300"><b>' + rentang(x.TanggalMulai, x.TanggalSelesai) + '</b> (' + x.JumlahHari + ' hari) — ' + esc(x.Alasan) + '</p>' +
            (x.CatatanPersetujuan ? '<p class="text-xs text-slate-500">Catatan: ' + esc(x.CatatanPersetujuan) + '</p>' : '') +
            '<p class="text-[11px] text-slate-400">Diajukan ' + esc(String(x.DibuatPada || '').slice(0, 16).replace('T', ' ')) + (x.DisetujuiOleh ? ' • diproses ' + esc(x.DisetujuiOleh) : '') + '</p>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            (x.LampiranDriveID ? '<button type="button" data-lamp="' + esc(x.LampiranDriveID) + '" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">attach_file</span>Lampiran</button>' : '') +
            (x.Status === 'Menunggu'
              ? '<button type="button" data-tolak="' + esc(x.IzinID) + '" class="btn-pill text-xs bg-danger-bg text-danger font-semibold">Tolak</button>' +
                '<button type="button" data-setuju="' + esc(x.IzinID) + '" class="btn-pill btn-emerald text-xs">Setujui</button>'
              : UI.statusBadge(x.Status)) +
          '</div>' +
        '</article>';
      }).join('') || '<p class="text-sm text-slate-500 py-8 text-center">' + (st === 'Menunggu' ? 'Tidak ada pengajuan yang menunggu persetujuan. 👍' : 'Tidak ada data.') + '</p>';
      el.querySelectorAll('[data-lamp]').forEach(function (b) { b.onclick = function () { UI.lihatBerkas(b.getAttribute('data-lamp'), 'Lampiran Izin'); }; });
      el.querySelectorAll('[data-setuju]').forEach(function (b) {
        b.onclick = function () {
          UI.withBusy(b, async function () {
            var res = await API.call('izin.verify', { IzinID: b.getAttribute('data-setuju'), Status: 'Disetujui' });
            UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) muat();
          });
        };
      });
      el.querySelectorAll('[data-tolak]').forEach(function (b) {
        b.onclick = function () {
          var x = semua.filter(function (r) { return r.IzinID === b.getAttribute('data-tolak'); })[0];
          UI.openModal('Tolak Pengajuan — ' + x.NamaPemohon,
            '<form id="ia-f-tolak" class="flex flex-col gap-3"><p class="text-xs text-slate-500">' + esc(x.JenisIzin) + ' ' + rentang(x.TanggalMulai, x.TanggalSelesai) + ': ' + esc(x.Alasan) + '</p>' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Alasan penolakan (dibaca siswa)</span><textarea required name="c" rows="3" class="' + INPUT + '" placeholder="Contoh: mohon lampirkan surat keterangan dokter."></textarea></label>' +
            '<button type="submit" class="btn-pill text-sm bg-danger text-white font-semibold">Tolak Pengajuan</button></form>');
          document.getElementById('ia-f-tolak').onsubmit = function (e) {
            e.preventDefault();
            UI.withBusy(e.target.querySelector('button'), async function () {
              var res = await API.call('izin.verify', { IzinID: x.IzinID, Status: 'Ditolak', CatatanPersetujuan: e.target.c.value });
              UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) { UI.closeModal(); muat(); }
            });
          };
        };
      });
      var rs = data.ringkas || {};
      document.getElementById('ia-ringkas').innerHTML =
        kartuRingkas('Menunggu persetujuan', rs.Menunggu || 0, 'text-amber-700') + kartuRingkas('Disetujui', rs.Disetujui || 0, 'text-emerald-700') + kartuRingkas('Ditolak', rs.Ditolak || 0, 'text-danger');
    }

    async function muat() {
      var res = await API.call('izin.siswaList', {});
      if (!res || !res.success) { document.getElementById('ia-list').innerHTML = '<p class="text-danger text-sm">' + esc((res && res.message) || 'Gagal memuat.') + '</p>'; return; }
      data = res.data || {}; semua = data.rows || [];
      if (filt.kelas === null) filt.kelas = data.kelasWali || '';
      var sel = document.getElementById('ia-kelas');
      sel.innerHTML = '<option value="">Semua kelas</option>' + (data.kelas || []).map(function (k) { return '<option value="' + esc(k.KelasID) + '"' + (k.KelasID === filt.kelas ? ' selected' : '') + '>' + esc(k.NamaKelas) + (k.KelasID === data.kelasWali ? ' (kelas saya)' : '') + '</option>'; }).join('');
      sel.onchange = function () { filt.kelas = sel.value; tampil(); };
      tampil();
    }
    document.getElementById('ia-cari').oninput = function (e) { filt.q = e.target.value; tampil(); };
    document.getElementById('ia-xlsx').onclick = function () {
      Exporter.exportExcel('izin-sakit-siswa', 'Izin & Sakit', semua, [
        { key: 'NamaPemohon', label: 'Nama Siswa' }, { key: 'NamaKelas', label: 'Kelas' }, { key: 'JenisIzin', label: 'Jenis' },
        { key: 'TanggalMulai', label: 'Mulai' }, { key: 'TanggalSelesai', label: 'Selesai' }, { key: 'JumlahHari', label: 'Hari' },
        { key: 'Alasan', label: 'Alasan' }, { key: 'Status', label: 'Status' }, { key: 'DisetujuiOleh', label: 'Diproses Oleh' }, { key: 'CatatanPersetujuan', label: 'Catatan' }
      ]);
    };
    muat();
  }

  /* ==========================================================================
   * 2. BK & PELANGGARAN — SKOR POIN & PANGGILAN ORANG TUA
   * ========================================================================== */
  var _bk = { tab: null };
  function warnaSP(level) { return level === 'SP 3' || level === 'SP 2' ? 'text-danger' : level === 'SP 1' || level === 'Pembinaan' ? 'text-amber-700' : 'text-emerald-700'; }
  function opsiSiswa(list) {
    return (list || []).map(function (s) { return '<option value="' + esc(s.NamaLengkap + ' — ' + (s.NamaKelas || '-') + ' (' + (s.NIS || s.SiswaID) + ')') + '"></option>'; }).join('');
  }
  function cariSiswa(list, teks) {
    teks = String(teks || '').trim();
    return (list || []).filter(function (s) { return s.NamaLengkap + ' — ' + (s.NamaKelas || '-') + ' (' + (s.NIS || s.SiswaID) + ')' === teks; })[0] || null;
  }

  function renderBk(body) {
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat data BK & pelanggaran...</div>';
    API.call('bk.list', {}).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</div>'; return; }
      var d = res.data || {};
      d.jenis = d.jenis || []; d.skor = d.skor || []; d.pelanggaran = d.pelanggaran || []; d.panggilan = d.panggilan || []; d.hak = d.hak || {};
      var u = API.getStoredUser() || {};
      if (u.role === 'SISWA' || u.role === 'ORTU') return bkSiswa(body, d);
      var tabs = [['pel', 'Pelanggaran', 'gavel'], ['skor', 'Skor Poin Siswa', 'leaderboard']];
      if (d.hak.panggilan) tabs.push(['pgl', 'Panggilan Orang Tua', 'contact_mail']);
      tabs.push(['jenis', 'Jenis & Poin', 'rule']);
      if (d.konseling && (u.role === 'SUPERADMIN' || u.role === 'KEPALA_MADRASAH' || u.role === 'WAKA_KESISWAAN')) tabs.push(['kon', 'Konseling', 'psychology']);
      if (!_bk.tab || !tabs.some(function (t) { return t[0] === _bk.tab; })) _bk.tab = 'pel';
      body.innerHTML =
        '<div class="flex flex-col gap-4">' +
          '<div class="flex gap-1.5 overflow-x-auto pb-1" id="bk-tabs">' + tabs.map(function (t) {
            return '<button type="button" data-bk="' + t[0] + '" class="btn-pill text-xs whitespace-nowrap ' + (t[0] === _bk.tab ? 'btn-primary' : 'btn-outline') + '"><span class="material-symbols-outlined text-base">' + t[2] + '</span>' + t[1] + '</button>';
          }).join('') + '</div>' +
          '<div id="bk-isi"></div>' +
        '</div>';
      body.querySelectorAll('[data-bk]').forEach(function (b) { b.onclick = function () { _bk.tab = b.getAttribute('data-bk'); renderBk(body); }; });
      var isi = document.getElementById('bk-isi');
      var ulang = function () { renderBk(body); };
      if (_bk.tab === 'pel') bkPelanggaran(isi, d, ulang);
      else if (_bk.tab === 'skor') bkSkor(isi, d, ulang, body);
      else if (_bk.tab === 'pgl') bkPanggilan(isi, d, ulang);
      else if (_bk.tab === 'jenis') bkJenis(isi, d, ulang);
      else bkKonseling(isi, d);
    });
  }

  function legendaSP(d) {
    var a = (d.ambangSP || []).slice().reverse();
    return '<div class="flex flex-wrap gap-2 text-[11px]">' +
      '<span class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface font-semibold">0 poin: Baik</span>' +
      '<span class="px-2.5 py-1 rounded-full bg-warning-bg text-amber-900 font-semibold">1–' + ((a[0] || {}).min - 1) + ': Pembinaan</span>' +
      a.map(function (x, i) { var next = a[i + 1]; return '<span class="px-2.5 py-1 rounded-full ' + (i === 0 ? 'bg-warning-bg text-amber-900' : 'bg-danger-bg text-danger') + ' font-semibold">' + x.min + (next ? '–' + (next.min - 1) : '+') + ': ' + x.level + '</span>'; }).join('') +
    '</div>';
  }

  /* ---------- Tab Pelanggaran ---------- */
  function bkPelanggaran(isi, d, ulang) {
    var skorMap = {}; d.skor.forEach(function (s) { skorMap[s.SiswaID] = s.TotalPoin; });
    var jenisAktif = d.jenis.filter(function (j) { return j.Aktif !== 'Tidak'; });
    var grup = {}; jenisAktif.forEach(function (j) { (grup[j.Kategori] = grup[j.Kategori] || []).push(j); });
    var opsiJenis = Object.keys(grup).map(function (k) {
      return '<optgroup label="' + esc(k) + '">' + grup[k].map(function (j) { return '<option value="' + esc(j.JenisPelanggaranID) + '" data-poin="' + j.Poin + '">' + esc(j.NamaPelanggaran) + ' (' + j.Poin + ' poin)</option>'; }).join('') + '</optgroup>';
    }).join('') + '<option value="" data-poin="">Lainnya (tulis manual)</option>';
    isi.innerHTML =
      '<div class="grid grid-cols-1 2xl:grid-cols-12 gap-5">' +
        (d.hak.catat ?
        '<form id="pl-form" class="2xl:col-span-4 sirfal-card p-5 flex flex-col gap-3 self-start">' +
          '<h3 class="font-title font-bold text-base" id="pl-judul">Catat Pelanggaran</h3>' +
          '<input type="hidden" name="PelanggaranID">' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Siswa</span><input required name="siswa" list="pl-dl-siswa" autocomplete="off" class="' + INPUT + '" placeholder="Ketik nama / NIS..."><datalist id="pl-dl-siswa">' + opsiSiswa(d.siswa) + '</datalist></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Jenis pelanggaran</span><select name="JenisPelanggaranID" class="' + INPUT + '">' + opsiJenis + '</select></label>' +
          '<div id="pl-manual" style="display:none" class="grid-cols-3 gap-2"><input name="Deskripsi" placeholder="Uraian pelanggaran" class="col-span-2 ' + INPUT + '"><input name="Poin" type="number" min="0" max="1000" placeholder="Poin" class="' + INPUT + '"></div>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Keterangan / kronologi (opsional)</span><input name="Keterangan" class="' + INPUT + '" placeholder="Contoh: di kantin saat jam istirahat"></label>' +
          '<div class="grid grid-cols-2 gap-2"><label class="flex flex-col gap-1"><span class="' + LABEL + '">Tanggal</span><input type="date" name="Tanggal" value="' + hariIni() + '" class="' + INPUT + '"></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Tindak lanjut</span><select name="TindakLanjut" class="' + INPUT + '"><option>Teguran lisan</option><option>Teguran tertulis</option><option>Pembinaan wali kelas</option><option>Pembinaan BK</option><option>Panggilan orang tua</option><option>Skorsing</option></select></label></div>' +
          '<div id="pl-pratinjau" class="text-xs rounded-xl p-3 bg-light-surface-low dark:bg-dark-surface-2 text-slate-600 dark:text-slate-300">Pilih siswa untuk melihat skor poinnya.</div>' +
          '<div class="flex gap-2"><button type="submit" class="flex-1 btn-pill btn-primary text-sm">Simpan Pelanggaran</button><button type="button" id="pl-batal" style="display:none" class="btn-pill btn-outline text-sm">Batal</button></div>' +
        '</form>' : '') +
        '<div class="' + (d.hak.catat ? '2xl:col-span-8' : '2xl:col-span-12') + ' sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><h3 class="font-title font-bold text-base">Riwayat Pelanggaran</h3>' +
            '<div class="flex gap-2"><input id="pl-cari" placeholder="Cari nama / kelas..." class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"><button type="button" id="pl-xlsx" class="btn-pill btn-mint text-xs">Excel</button></div></div>' +
          '<div id="pl-tbl"></div>' +
        '</div>' +
      '</div>';

    function tabel() {
      var q = (document.getElementById('pl-cari').value || '').toLowerCase();
      var rows = d.pelanggaran.filter(function (x) { return !q || (x.NamaSiswa + ' ' + x.Kelas + ' ' + x.Deskripsi).toLowerCase().indexOf(q) > -1; });
      document.getElementById('pl-tbl').innerHTML = UI.responsiveTable(rows, [
        { key: 'Tanggal', label: 'Tanggal', mono: true, render: function (r) { return tgl(r.Tanggal); } },
        { key: 'NamaSiswa', label: 'Siswa', bold: true, render: function (r) { return esc(r.NamaSiswa) + '<br><span class="text-[11px] font-normal text-slate-500">' + esc(r.Kelas) + '</span>'; } },
        { key: 'Deskripsi', label: 'Pelanggaran', render: function (r) { return '<span class="text-[11px] font-semibold ' + (r.Kategori === 'Berat' ? 'text-danger' : r.Kategori === 'Sedang' ? 'text-amber-700' : 'text-slate-500') + '">' + esc(r.Kategori || '') + '</span><br>' + esc(r.Deskripsi); } },
        { key: 'Poin', label: 'Poin', mono: true, render: function (r) { return '<b>+' + esc(r.Poin) + '</b>'; } },
        { key: 'TindakLanjut', label: 'Tindak Lanjut', render: function (r) { return esc(r.TindakLanjut || '-'); } },
        { key: 'LevelSP', label: 'Status', render: function (r) { return UI.statusBadge(r.LevelSP); } },
        { key: 'aksi', label: '', render: function (r) {
          var boleh = d.hak.kelola || r.DicatatOleh === d.hak.email;
          return boleh ? '<div class="flex gap-1 justify-end"><button type="button" data-pl-edit="' + esc(r.PelanggaranID) + '" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10" title="Ubah"><span class="material-symbols-outlined text-base">edit</span></button><button type="button" data-pl-hapus="' + esc(r.PelanggaranID) + '" class="p-1.5 rounded-lg hover:bg-danger-bg text-danger" title="Hapus"><span class="material-symbols-outlined text-base">delete</span></button></div>' : '';
        } }
      ], { limit: 200 });
      isi.querySelectorAll('[data-pl-hapus]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Hapus catatan pelanggaran ini? Skor poin siswa ikut berkurang.')) return;
          var res = await API.call('bk.hapusPelanggaran', { PelanggaranID: b.getAttribute('data-pl-hapus') });
          UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang();
        };
      });
      isi.querySelectorAll('[data-pl-edit]').forEach(function (b) {
        b.onclick = function () {
          var r = d.pelanggaran.filter(function (x) { return x.PelanggaranID === b.getAttribute('data-pl-edit'); })[0];
          var f = document.getElementById('pl-form'); if (!f || !r) return;
          var s = (d.siswa || []).filter(function (x) { return x.SiswaID === r.SiswaID; })[0];
          f.PelanggaranID.value = r.PelanggaranID;
          f.siswa.value = s ? s.NamaLengkap + ' — ' + (s.NamaKelas || '-') + ' (' + (s.NIS || s.SiswaID) + ')' : '';
          f.JenisPelanggaranID.value = r.JenisPelanggaranID || '';
          var bagian = String(r.Deskripsi || '').split(' — ');
          f.Keterangan.value = r.JenisPelanggaranID ? bagian.slice(1).join(' — ') : '';
          f.Deskripsi.value = r.JenisPelanggaranID ? '' : r.Deskripsi; f.Poin.value = r.JenisPelanggaranID ? '' : r.Poin;
          f.Tanggal.value = r.Tanggal; f.TindakLanjut.value = r.TindakLanjut || 'Teguran lisan';
          document.getElementById('pl-judul').textContent = 'Ubah Pelanggaran';
          document.getElementById('pl-batal').style.display = '';
          f.JenisPelanggaranID.onchange(); pratinjau(); f.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
      });
    }
    document.getElementById('pl-cari').oninput = tabel;
    document.getElementById('pl-xlsx').onclick = function () {
      Exporter.exportExcel('pelanggaran-siswa', 'Pelanggaran', d.pelanggaran, [
        { key: 'Tanggal', label: 'Tanggal' }, { key: 'NamaSiswa', label: 'Nama Siswa' }, { key: 'Kelas', label: 'Kelas' }, { key: 'Kategori', label: 'Kategori' },
        { key: 'Deskripsi', label: 'Pelanggaran' }, { key: 'Poin', label: 'Poin' }, { key: 'TindakLanjut', label: 'Tindak Lanjut' }, { key: 'LevelSP', label: 'Status SP' }, { key: 'DicatatOleh', label: 'Dicatat Oleh' }
      ]);
    };
    tabel();

    var f = document.getElementById('pl-form');
    if (!f) return;
    function poinDipilih() {
      var o = f.JenisPelanggaranID.selectedOptions[0];
      return o && o.value ? Number(o.getAttribute('data-poin')) || 0 : Number(f.Poin.value) || 0;
    }
    function pratinjau() {
      var s = cariSiswa(d.siswa, f.siswa.value), el = document.getElementById('pl-pratinjau');
      if (!s) { el.innerHTML = 'Pilih siswa untuk melihat skor poinnya.'; return; }
      var lama = skorMap[s.SiswaID] || 0;
      if (f.PelanggaranID.value) { var r0 = d.pelanggaran.filter(function (x) { return x.PelanggaranID === f.PelanggaranID.value; })[0]; if (r0) lama -= Number(r0.Poin) || 0; }
      var baru = lama + poinDipilih(), lv = levelLokal(d, baru);
      el.innerHTML = 'Skor <b>' + esc(s.NamaLengkap) + '</b>: ' + lama + ' → <b class="' + warnaSP(lv) + '">' + baru + ' poin (' + lv + ')</b>' + (baru >= 25 ? '<br><span class="text-danger">Disarankan membuat panggilan orang tua.</span>' : '');
    }
    f.JenisPelanggaranID.onchange = function () { document.getElementById('pl-manual').style.display = f.JenisPelanggaranID.value ? 'none' : 'grid'; pratinjau(); };
    f.siswa.oninput = pratinjau; f.Poin.oninput = pratinjau;
    f.JenisPelanggaranID.onchange();
    document.getElementById('pl-batal').onclick = function () { ulang(); };
    f.onsubmit = function (e) {
      e.preventDefault();
      var s = cariSiswa(d.siswa, f.siswa.value);
      if (!s) { UI.toast('Pilih siswa dari daftar yang muncul saat mengetik.', 'error'); return; }
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('bk.savePelanggaran', {
          PelanggaranID: f.PelanggaranID.value || undefined, SiswaID: s.SiswaID, JenisPelanggaranID: f.JenisPelanggaranID.value,
          Deskripsi: f.Deskripsi.value, Poin: f.Poin.value, Keterangan: f.Keterangan.value, Tanggal: f.Tanggal.value, TindakLanjut: f.TindakLanjut.value
        });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) ulang();
      });
    };
  }

  function levelLokal(d, total) {
    var a = d.ambangSP || [];
    for (var i = 0; i < a.length; i++) if (total >= a[i].min) return a[i].level;
    return total > 0 ? 'Pembinaan' : 'Baik';
  }

  /* ---------- Tab Skor Poin ---------- */
  function bkSkor(isi, d, ulang, bodyBk) {
    var maks = Math.max.apply(null, [100].concat(d.skor.map(function (s) { return s.TotalPoin; })));
    var hitung = function (lv) { return d.skor.filter(function (s) { return s.LevelSP === lv; }).length; };
    isi.innerHTML =
      '<div class="flex flex-col gap-4">' +
        '<div class="grid grid-cols-2 md:grid-cols-4 gap-3">' + kartuRingkas('Siswa punya poin', d.skor.length) + kartuRingkas('SP 1', hitung('SP 1'), 'text-amber-700') + kartuRingkas('SP 2', hitung('SP 2'), 'text-danger') + kartuRingkas('SP 3', hitung('SP 3'), 'text-danger') + '</div>' +
        '<div class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><div><h3 class="font-title font-bold text-base">Peringkat Skor Poin Pelanggaran</h3><p class="text-xs text-slate-500 mb-1">Akumulasi poin seluruh pelanggaran siswa aktif.</p>' + legendaSP(d) + '</div>' +
          '<div class="flex gap-2"><select id="sk-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"><option value="">Semua kelas</option>' +
            Array.from(new Set(d.skor.map(function (s) { return s.Kelas; }))).filter(Boolean).sort().map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</select>' +
          '<button type="button" id="sk-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="sk-pdf" class="btn-pill btn-primary text-xs">PDF</button></div></div>' +
          '<div id="sk-tbl"></div>' +
        '</div>' +
      '</div>';
    var rowsAktif = d.skor;
    function tabel() {
      var k = document.getElementById('sk-kelas').value;
      rowsAktif = d.skor.filter(function (s) { return !k || s.Kelas === k; });
      document.getElementById('sk-tbl').innerHTML = UI.responsiveTable(rowsAktif, [
        { key: 'no', label: '#', mono: true, render: function (r) { return String(rowsAktif.indexOf(r) + 1); } },
        { key: 'NamaSiswa', label: 'Siswa', bold: true, render: function (r) { return esc(r.NamaSiswa) + '<br><span class="text-[11px] font-normal text-slate-500">' + esc(r.Kelas) + ' • NIS ' + esc(r.NIS || '-') + '</span>'; } },
        { key: 'JumlahPelanggaran', label: 'Jml', mono: true },
        { key: 'TotalPoin', label: 'Skor Poin', render: function (r) {
          var w = Math.max(4, Math.round(r.TotalPoin / maks * 100));
          return '<div class="flex items-center gap-2 min-w-[140px]"><div class="flex-1 h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden"><div class="h-full rounded-full ' + (r.TotalPoin >= 50 ? 'bg-danger' : r.TotalPoin >= 25 ? 'bg-amber-500' : 'bg-emerald-500') + '" style="width:' + w + '%"></div></div><b class="font-mono text-xs ' + warnaSP(r.LevelSP) + '">' + r.TotalPoin + '</b></div>';
        } },
        { key: 'LevelSP', label: 'Status', render: function (r) { return UI.statusBadge(r.LevelSP); } },
        { key: 'Terakhir', label: 'Terakhir', mono: true, render: function (r) { return tgl(r.Terakhir); } },
        { key: 'aksi', label: '', render: function (r) { return d.hak.panggilan && r.TotalPoin >= 25 ? '<button type="button" data-sk-pgl="' + esc(r.SiswaID) + '" class="btn-pill btn-outline text-[11px] whitespace-nowrap">Panggil Ortu</button>' : ''; } }
      ], { limit: 300 });
      isi.querySelectorAll('[data-sk-pgl]').forEach(function (b) {
        b.onclick = function () { _bk.tab = 'pgl'; _bk.prefill = b.getAttribute('data-sk-pgl'); renderBk(bodyBk); };
      });
    }
    document.getElementById('sk-kelas').onchange = tabel;
    var kolomExp = [{ key: 'NamaSiswa', label: 'Nama Siswa' }, { key: 'NIS', label: 'NIS' }, { key: 'Kelas', label: 'Kelas' }, { key: 'JumlahPelanggaran', label: 'Jumlah Pelanggaran', align: 'center' }, { key: 'TotalPoin', label: 'Skor Poin', align: 'center' }, { key: 'LevelSP', label: 'Status', align: 'center' }];
    document.getElementById('sk-xlsx').onclick = function () { Exporter.exportExcel('skor-poin-pelanggaran', 'Skor Poin', rowsAktif, kolomExp); };
    document.getElementById('sk-pdf').onclick = function () {
      var k = document.getElementById('sk-kelas').value;
      Exporter.pdfResmi({ judul: 'Rekap Skor Poin Pelanggaran Siswa', sub: (k ? 'Kelas ' + k + ' • ' : '') + rowsAktif.length + ' siswa', kolom: [{ key: 'no', label: 'No', align: 'center', w: 10 }].concat(kolomExp),
        rows: rowsAktif.map(function (r, i) { return Object.assign({ no: i + 1 }, r); }), namaFile: 'rekap-skor-poin', ttdKanan: 'Waka Kesiswaan' });
    };
    tabel();
  }

  /* ---------- Tab Panggilan Orang Tua ---------- */
  function bkPanggilan(isi, d, ulang) {
    isi.innerHTML =
      '<div class="grid grid-cols-1 2xl:grid-cols-12 gap-5">' +
        '<form id="pg-form" class="2xl:col-span-5 sirfal-card p-5 flex flex-col gap-3 self-start">' +
          '<div><h3 class="font-title font-bold text-base" id="pg-judul">Buat Panggilan Orang Tua</h3><p class="text-xs text-slate-500">Isi manual, lalu cetak surat panggilan resmi ber-kop.</p></div>' +
          '<input type="hidden" name="PanggilanID">' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Siswa</span><input required name="siswa" list="pg-dl-siswa" autocomplete="off" class="' + INPUT + '" placeholder="Ketik nama / NIS..."><datalist id="pg-dl-siswa">' + opsiSiswa(d.siswa) + '</datalist></label>' +
          '<div id="pg-info" class="hidden text-xs rounded-xl p-3 bg-light-surface-low dark:bg-dark-surface-2"></div>' +
          '<div class="grid grid-cols-2 gap-2">' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Nama orang tua / wali</span><input name="NamaOrtu" class="' + INPUT + '"></label>' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">No. WhatsApp</span><input name="NoWAOrtu" inputmode="tel" class="' + INPUT + '"></label>' +
          '</div>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Isi masalah panggilan</span><textarea required name="Masalah" rows="4" maxlength="1500" class="' + INPUT + '" placeholder="Uraikan permasalahan siswa yang perlu dibicarakan dengan orang tua..."></textarea>' +
            '<button type="button" id="pg-isi-pel" class="self-start text-[11px] font-semibold text-light-primary underline">Isi otomatis dari riwayat pelanggaran</button></label>' +
          '<div class="grid grid-cols-2 gap-2">' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Hari/tanggal datang</span><input required type="date" name="JadwalTanggal" class="' + INPUT + '"></label>' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Pukul</span><input type="time" name="JadwalJam" value="08:00" class="' + INPUT + '"></label>' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Tempat</span><input name="Tempat" value="Ruang BK / Kesiswaan" class="' + INPUT + '"></label>' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Menghadap</span><input name="Menghadap" value="Waka Kesiswaan" class="' + INPUT + '"></label>' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Tanggal surat</span><input type="date" name="TanggalSurat" value="' + hariIni() + '" class="' + INPUT + '"></label>' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Nomor surat</span><input name="NoSurat" placeholder="otomatis" class="' + INPUT + ' font-mono"></label>' +
          '</div>' +
          '<div id="pg-hasil-wrap" style="display:none" class="grid-cols-1 gap-2">' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Status</span><select name="Status" class="' + INPUT + '"><option>Dijadwalkan</option><option>Hadir</option><option>Tidak Hadir</option><option>Selesai</option></select></label>' +
            '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Hasil pertemuan / kesepakatan</span><textarea name="HasilPertemuan" rows="3" class="' + INPUT + '"></textarea></label>' +
          '</div>' +
          '<label class="flex items-center gap-2 text-xs"><input type="checkbox" name="kirimWA" class="rounded" checked> Kirim undangan lewat WhatsApp ke orang tua</label>' +
          '<div class="flex gap-2"><button type="submit" class="flex-1 btn-pill btn-primary text-sm">Simpan Panggilan</button><button type="button" id="pg-batal" style="display:none" class="btn-pill btn-outline text-sm">Batal</button></div>' +
        '</form>' +
        '<div class="2xl:col-span-7 sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><h3 class="font-title font-bold text-base">Daftar Panggilan Orang Tua</h3><button type="button" id="pg-xlsx" class="btn-pill btn-mint text-xs">Excel</button></div>' +
          '<div id="pg-list" class="flex flex-col gap-2.5"></div>' +
        '</div>' +
      '</div>';
    var f = document.getElementById('pg-form');
    function infoSiswa() {
      var s = cariSiswa(d.siswa, f.siswa.value), el = document.getElementById('pg-info');
      if (!s) { el.classList.add('hidden'); return null; }
      var sk = d.skor.filter(function (x) { return x.SiswaID === s.SiswaID; })[0];
      el.classList.remove('hidden');
      el.innerHTML = '<b>' + esc(s.NamaLengkap) + '</b> • ' + esc(s.NamaKelas || '-') + ' • Skor poin: <b class="' + warnaSP(sk ? sk.LevelSP : 'Baik') + '">' + (sk ? sk.TotalPoin + ' (' + sk.LevelSP + ')' : '0 (Baik)') + '</b>';
      if (!f.PanggilanID.value) { if (!f.NamaOrtu.value) f.NamaOrtu.value = s.NamaWali || ''; if (!f.NoWAOrtu.value) f.NoWAOrtu.value = s.NoWAWali || ''; }
      return s;
    }
    f.siswa.oninput = function () { f.NamaOrtu.value = ''; f.NoWAOrtu.value = ''; infoSiswa(); };
    document.getElementById('pg-isi-pel').onclick = function () {
      var s = infoSiswa(); if (!s) { UI.toast('Pilih siswa terlebih dahulu.', 'error'); return; }
      var pel = d.pelanggaran.filter(function (x) { return x.SiswaID === s.SiswaID; });
      if (!pel.length) { UI.toast('Siswa ini belum punya catatan pelanggaran.', 'warning'); return; }
      var tot = pel.reduce(function (a, x) { return a + (Number(x.Poin) || 0); }, 0);
      f.Masalah.value = 'Ananda telah melakukan ' + pel.length + ' pelanggaran tata tertib madrasah dengan akumulasi ' + tot + ' poin (' + levelLokal(d, tot) + '), antara lain:\n' +
        pel.slice(0, 8).map(function (x, i) { return (i + 1) + '. ' + x.Deskripsi + ' (' + tgl(x.Tanggal) + ', ' + x.Poin + ' poin)'; }).join('\n') +
        '\n\nKami memohon kehadiran Bapak/Ibu untuk membicarakan pembinaan Ananda bersama pihak madrasah.';
    };
    function isiForm(r) {
      var s = (d.siswa || []).filter(function (x) { return x.SiswaID === r.SiswaID; })[0];
      f.PanggilanID.value = r.PanggilanID || '';
      f.siswa.value = s ? s.NamaLengkap + ' — ' + (s.NamaKelas || '-') + ' (' + (s.NIS || s.SiswaID) + ')' : '';
      ['NamaOrtu', 'NoWAOrtu', 'Masalah', 'JadwalTanggal', 'JadwalJam', 'Tempat', 'Menghadap', 'TanggalSurat', 'NoSurat', 'Status', 'HasilPertemuan'].forEach(function (k) { if (r[k] !== undefined && f[k]) f[k].value = r[k]; });
      f.kirimWA.checked = false;
      document.getElementById('pg-hasil-wrap').style.display = 'grid';
      document.getElementById('pg-judul').textContent = 'Ubah Panggilan / Catat Hasil';
      document.getElementById('pg-batal').style.display = '';
      infoSiswa(); f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    document.getElementById('pg-batal').onclick = ulang;
    if (_bk.prefill) {
      var sp = (d.siswa || []).filter(function (x) { return x.SiswaID === _bk.prefill; })[0];
      _bk.prefill = null;
      if (sp) { f.siswa.value = sp.NamaLengkap + ' — ' + (sp.NamaKelas || '-') + ' (' + (sp.NIS || sp.SiswaID) + ')'; infoSiswa(); document.getElementById('pg-isi-pel').onclick(); }
    }
    f.onsubmit = function (e) {
      e.preventDefault();
      var s = cariSiswa(d.siswa, f.siswa.value);
      if (!s) { UI.toast('Pilih siswa dari daftar yang muncul saat mengetik.', 'error'); return; }
      var data = { SiswaID: s.SiswaID, kirimWA: f.kirimWA.checked };
      ['PanggilanID', 'NamaOrtu', 'NoWAOrtu', 'Masalah', 'JadwalTanggal', 'JadwalJam', 'Tempat', 'Menghadap', 'TanggalSurat', 'NoSurat', 'Status', 'HasilPertemuan'].forEach(function (k) { data[k] = f[k].value; });
      if (!data.PanggilanID) { delete data.PanggilanID; delete data.Status; delete data.HasilPertemuan; }
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('bk.panggilanSave', data);
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) {
          if (!data.PanggilanID && confirm('Panggilan tersimpan. Cetak surat panggilan sekarang?')) await Exporter.suratPanggilan(res.data);
          ulang();
        }
      });
    };
    var el = document.getElementById('pg-list');
    el.innerHTML = d.panggilan.map(function (r) {
      return '<article class="p-4 rounded-2xl bg-light-surface-low/70 dark:bg-dark-surface-2 border border-slate-200/60 dark:border-white/10 flex flex-col gap-1.5">' +
        '<div class="flex flex-wrap items-center justify-between gap-2"><div><b class="text-slate-900 dark:text-white">' + esc(r.NamaSiswa) + '</b> <span class="text-xs text-slate-500">' + esc(r.Kelas) + '</span></div>' + statusPanggilan(r.Status) + '</div>' +
        '<p class="text-xs text-slate-500">No. <span class="font-mono">' + esc(r.NoSurat) + '</span> • Ortu: ' + esc(r.NamaOrtu || '-') + '</p>' +
        '<p class="text-xs"><span class="material-symbols-outlined text-[14px] align-middle">event</span> <b>' + tgl(r.JadwalTanggal) + ' ' + esc(r.JadwalJam || '') + '</b> — ' + esc(r.Tempat) + ' (menghadap ' + esc(r.Menghadap) + ')</p>' +
        '<p class="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-3">' + esc(r.Masalah) + '</p>' +
        (r.HasilPertemuan ? '<p class="text-xs text-emerald-700 whitespace-pre-line"><b>Hasil:</b> ' + esc(r.HasilPertemuan) + '</p>' : '') +
        '<div class="flex flex-wrap gap-2 pt-1">' +
          '<button type="button" data-pg-cetak="' + esc(r.PanggilanID) + '" class="btn-pill btn-primary text-[11px]"><span class="material-symbols-outlined text-base">print</span>Cetak Surat</button>' +
          '<button type="button" data-pg-edit="' + esc(r.PanggilanID) + '" class="btn-pill btn-outline text-[11px]">Ubah / Catat Hasil</button>' +
          '<button type="button" data-pg-hapus="' + esc(r.PanggilanID) + '" class="btn-pill text-[11px] text-danger">Hapus</button>' +
        '</div>' +
      '</article>';
    }).join('') || '<p class="text-sm text-slate-500 py-8 text-center">Belum ada panggilan orang tua.</p>';
    var cari = function (id) { return d.panggilan.filter(function (x) { return x.PanggilanID === id; })[0]; };
    el.querySelectorAll('[data-pg-cetak]').forEach(function (b) { b.onclick = function () { UI.withBusy(b, function () { return Exporter.suratPanggilan(cari(b.getAttribute('data-pg-cetak'))); }); }; });
    el.querySelectorAll('[data-pg-edit]').forEach(function (b) { b.onclick = function () { isiForm(cari(b.getAttribute('data-pg-edit'))); }; });
    el.querySelectorAll('[data-pg-hapus]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirm('Hapus data panggilan ini?')) return;
        var res = await API.call('bk.panggilanHapus', { PanggilanID: b.getAttribute('data-pg-hapus') });
        UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang();
      };
    });
    document.getElementById('pg-xlsx').onclick = function () {
      Exporter.exportExcel('panggilan-orang-tua', 'Panggilan Ortu', d.panggilan, [
        { key: 'NoSurat', label: 'No. Surat' }, { key: 'TanggalSurat', label: 'Tgl Surat' }, { key: 'NamaSiswa', label: 'Siswa' }, { key: 'Kelas', label: 'Kelas' },
        { key: 'NamaOrtu', label: 'Orang Tua' }, { key: 'Masalah', label: 'Masalah' }, { key: 'JadwalTanggal', label: 'Tgl Datang' }, { key: 'JadwalJam', label: 'Jam' },
        { key: 'Tempat', label: 'Tempat' }, { key: 'Status', label: 'Status' }, { key: 'HasilPertemuan', label: 'Hasil' }
      ]);
    };
  }
  function statusPanggilan(s) {
    var c = s === 'Selesai' || s === 'Hadir' ? 'bg-mint-surface text-on-mint-surface' : s === 'Tidak Hadir' ? 'bg-danger-bg text-danger' : 'bg-info-bg text-info';
    return '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ' + c + '">' + esc(s || 'Dijadwalkan') + '</span>';
  }

  /* ---------- Tab Jenis & Poin ---------- */
  function bkJenis(isi, d, ulang) {
    var kelola = d.hak.kelola;
    isi.innerHTML =
      '<div class="grid grid-cols-1 2xl:grid-cols-12 gap-5">' +
        (kelola ? '<form id="jn-form" class="2xl:col-span-4 sirfal-card p-5 flex flex-col gap-3 self-start">' +
          '<h3 class="font-title font-bold text-base" id="jn-judul">Tambah Jenis Pelanggaran</h3><input type="hidden" name="JenisPelanggaranID">' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Nama pelanggaran</span><input required name="NamaPelanggaran" class="' + INPUT + '"></label>' +
          '<div class="grid grid-cols-3 gap-2"><label class="col-span-2 flex flex-col gap-1"><span class="' + LABEL + '">Kategori</span><select name="Kategori" class="' + INPUT + '"><option>Ringan</option><option>Sedang</option><option>Berat</option></select></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Poin</span><input required type="number" min="1" max="1000" name="Poin" class="' + INPUT + '"></label></div>' +
          '<label class="flex items-center gap-2 text-xs"><input type="checkbox" name="Aktif" class="rounded" checked> Aktif (muncul di pilihan pencatatan)</label>' +
          '<div class="flex gap-2"><button type="submit" class="flex-1 btn-pill btn-primary text-sm">Simpan</button><button type="button" id="jn-batal" style="display:none" class="btn-pill btn-outline text-sm">Batal</button></div>' +
        '</form>' : '') +
        '<div class="' + (kelola ? '2xl:col-span-8' : '2xl:col-span-12') + ' sirfal-card p-5 flex flex-col gap-3">' +
          '<div><h3 class="font-title font-bold text-base">Daftar Jenis Pelanggaran & Poin</h3><p class="text-xs text-slate-500 mb-1">' + (kelola ? 'Ubah poin sesuai tata tertib madrasah.' : 'Acuan poin tata tertib madrasah.') + '</p>' + legendaSP(d) + '</div>' +
          '<div id="jn-tbl"></div>' +
        '</div>' +
      '</div>';
    document.getElementById('jn-tbl').innerHTML = UI.responsiveTable(d.jenis, [
      { key: 'Kategori', label: 'Kategori', render: function (r) { return '<span class="text-xs font-semibold ' + (r.Kategori === 'Berat' ? 'text-danger' : r.Kategori === 'Sedang' ? 'text-amber-700' : 'text-slate-500') + '">' + esc(r.Kategori) + '</span>'; } },
      { key: 'NamaPelanggaran', label: 'Pelanggaran', bold: true, render: function (r) { return esc(r.NamaPelanggaran) + (r.Aktif === 'Tidak' ? ' <span class="text-[10px] text-slate-400">(nonaktif)</span>' : ''); } },
      { key: 'Poin', label: 'Poin', mono: true, render: function (r) { return '<b>' + r.Poin + '</b>'; } },
      { key: 'aksi', label: '', render: function (r) { return kelola ? '<div class="flex gap-1 justify-end"><button type="button" data-jn-edit="' + esc(r.JenisPelanggaranID) + '" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"><span class="material-symbols-outlined text-base">edit</span></button><button type="button" data-jn-hapus="' + esc(r.JenisPelanggaranID) + '" class="p-1.5 rounded-lg hover:bg-danger-bg text-danger"><span class="material-symbols-outlined text-base">delete</span></button></div>' : ''; } }
    ], { limit: 300 });
    if (!kelola) return;
    var f = document.getElementById('jn-form');
    isi.querySelectorAll('[data-jn-edit]').forEach(function (b) {
      b.onclick = function () {
        var r = d.jenis.filter(function (x) { return x.JenisPelanggaranID === b.getAttribute('data-jn-edit'); })[0];
        f.JenisPelanggaranID.value = r.JenisPelanggaranID; f.NamaPelanggaran.value = r.NamaPelanggaran; f.Kategori.value = r.Kategori; f.Poin.value = r.Poin; f.Aktif.checked = r.Aktif !== 'Tidak';
        document.getElementById('jn-judul').textContent = 'Ubah Jenis Pelanggaran'; document.getElementById('jn-batal').style.display = '';
      };
    });
    isi.querySelectorAll('[data-jn-hapus]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirm('Hapus jenis pelanggaran ini?')) return;
        var res = await API.call('bk.jenisHapus', { JenisPelanggaranID: b.getAttribute('data-jn-hapus') });
        UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang();
      };
    });
    document.getElementById('jn-batal').onclick = ulang;
    f.onsubmit = function (e) {
      e.preventDefault();
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('bk.jenisSave', { JenisPelanggaranID: f.JenisPelanggaranID.value || undefined, NamaPelanggaran: f.NamaPelanggaran.value, Kategori: f.Kategori.value, Poin: f.Poin.value, Aktif: f.Aktif.checked ? 'Ya' : 'Tidak' });
        UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang();
      });
    };
  }

  /* ---------- Tab Konseling (akses terbatas) ---------- */
  function bkKonseling(isi, d) {
    isi.innerHTML = '<div class="sirfal-card p-5 border-l-4 border-l-light-primary"><h3 class="font-title font-bold text-base mb-1">Catatan Konseling Rahasia (Akses Terbatas)</h3><p class="text-xs text-slate-500 mb-3">Hanya terlihat oleh Kepala Madrasah dan Waka Kesiswaan.</p><div id="bk-kon-tbl"></div></div>';
    document.getElementById('bk-kon-tbl').innerHTML = UI.responsiveTable(d.konseling || [], [
      { key: 'Tanggal', label: 'Tanggal', mono: true },
      { key: 'NamaSiswa', label: 'Nama Siswa', bold: true },
      { key: 'Topik', label: 'Topik Konseling' },
      { key: 'TindakLanjut', label: 'Tindak Lanjut' },
      { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }
    ]);
  }

  /* ---------- Tampilan siswa / orang tua ---------- */
  function bkSiswa(body, d) {
    var s = d.skor[0] || { TotalPoin: 0, LevelSP: 'Baik', JumlahPelanggaran: 0, NamaSiswa: '' };
    var a = (d.ambangSP || []).slice().sort(function (x, y) { return x.min - y.min; });
    var next = a.filter(function (x) { return s.TotalPoin < x.min; })[0];
    var persen = Math.min(100, Math.round(s.TotalPoin / ((a[a.length - 1] || { min: 100 }).min) * 100));
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-end justify-between gap-3"><div><p class="text-xs text-slate-500">Skor poin pelanggaran' + (s.NamaSiswa ? ' — ' + esc(s.NamaSiswa) : '') + '</p>' +
            '<p class="font-title font-bold text-4xl ' + warnaSP(s.LevelSP) + '">' + s.TotalPoin + ' <span class="text-base">poin</span></p></div>' +
            '<div class="text-right">' + UI.statusBadge(s.LevelSP) + '<p class="text-xs text-slate-500 mt-1">' + s.JumlahPelanggaran + ' catatan pelanggaran</p></div></div>' +
          '<div class="h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden"><div class="h-full rounded-full ' + (s.TotalPoin >= 50 ? 'bg-danger' : s.TotalPoin >= 25 ? 'bg-amber-500' : 'bg-emerald-500') + '" style="width:' + Math.max(2, persen) + '%"></div></div>' +
          '<p class="text-xs text-slate-500">' + (s.TotalPoin === 0 ? 'Pertahankan! Belum ada catatan pelanggaran. 🌟' : next ? 'Batas ' + next.level + ': ' + next.min + ' poin (tersisa ' + (next.min - s.TotalPoin) + ' poin).' : 'Sudah mencapai batas tertinggi.') + '</p>' +
          legendaSP(d) +
        '</div>' +
        (d.panggilan.length ? '<div class="sirfal-card p-5 flex flex-col gap-2.5"><h3 class="font-title font-bold text-base">Panggilan Orang Tua</h3>' + d.panggilan.map(function (r) {
          return '<div class="p-3 rounded-xl bg-light-surface-low dark:bg-dark-surface-2 text-xs flex flex-col gap-1"><div class="flex justify-between gap-2"><b>' + tgl(r.JadwalTanggal) + ' pukul ' + esc(r.JadwalJam) + ' — ' + esc(r.Tempat) + '</b>' + statusPanggilan(r.Status) + '</div><p class="whitespace-pre-line text-slate-600 dark:text-slate-300">' + esc(r.Masalah) + '</p></div>';
        }).join('') + '</div>' : '') +
        '<div class="sirfal-card p-5"><h3 class="font-title font-bold text-base mb-3">Riwayat Pelanggaran</h3><div id="bk-sw-tbl"></div></div>' +
      '</div>';
    document.getElementById('bk-sw-tbl').innerHTML = UI.responsiveTable(d.pelanggaran, [
      { key: 'Tanggal', label: 'Tanggal', mono: true, render: function (r) { return tgl(r.Tanggal); } },
      { key: 'Deskripsi', label: 'Pelanggaran' },
      { key: 'Poin', label: 'Poin', mono: true, render: function (r) { return '+' + esc(r.Poin); } },
      { key: 'TindakLanjut', label: 'Tindak Lanjut', render: function (r) { return esc(r.TindakLanjut || '-'); } }
    ]);
  }

  /* ==========================================================================
   * 3. v1.11 REKAPITULASI KEHADIRAN (siswa: milik sendiri + per kelas + semua kelas;
   *    staf: per siswa, per kelas, semua kelas, pengingat batas alfa)
   * ========================================================================== */
  var _rk = { tab: null, dari: '', sampai: '', kelas: null };
  var WARNA_ALFA = { Aman: 'bg-mint-surface text-on-mint-surface', Mendekati: 'bg-warning-bg text-amber-900', Melebihi: 'bg-danger-bg text-danger' };
  function badgeAlfa(s) { return '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ' + (WARNA_ALFA[s] || '') + '">' + esc(s) + '</span>'; }
  function barHadir(r) {
    var t = r.total || 0, w = function (n) { return t ? (n / t * 100).toFixed(1) : 0; };
    return '<div class="flex h-2.5 rounded-full overflow-hidden bg-slate-100 dark:bg-white/10 min-w-[120px]" title="Hadir ' + r.hadir + ', Izin ' + r.izin + ', Sakit ' + r.sakit + ', Alfa ' + r.alfa + '">' +
      '<div style="width:' + w(r.hadir) + '%" class="bg-emerald-500"></div><div style="width:' + w(r.izin) + '%" class="bg-sky-500"></div><div style="width:' + w(r.sakit) + '%" class="bg-amber-400"></div><div style="width:' + w(r.alfa) + '%" class="bg-red-500"></div></div>';
  }
  var LEGENDA = '<div class="flex flex-wrap gap-3 text-[11px] text-slate-500"><span class="inline-flex items-center gap-1"><i class="w-2.5 h-2.5 rounded-sm bg-emerald-500"></i>Hadir</span><span class="inline-flex items-center gap-1"><i class="w-2.5 h-2.5 rounded-sm bg-sky-500"></i>Izin</span><span class="inline-flex items-center gap-1"><i class="w-2.5 h-2.5 rounded-sm bg-amber-400"></i>Sakit</span><span class="inline-flex items-center gap-1"><i class="w-2.5 h-2.5 rounded-sm bg-red-500"></i>Alfa</span></div>';
  var KOL_KELAS = [
    { key: 'NamaKelas', label: 'Kelas', bold: true }, { key: 'jumlahSiswa', label: 'Siswa', mono: true },
    { key: 'hadir', label: 'H', mono: true }, { key: 'izin', label: 'I', mono: true }, { key: 'sakit', label: 'S', mono: true }, { key: 'alfa', label: 'A', mono: true },
    { key: 'bar', label: 'Komposisi', render: function (r) { return barHadir(r); } },
    { key: 'persen', label: '% Hadir', render: function (r) { return '<b class="font-mono ' + (r.persen >= 90 ? 'text-emerald-700' : r.persen >= 75 ? 'text-amber-700' : 'text-danger') + '">' + r.persen + '%</b>'; } }
  ];

  function renderRekapHadir(body) {
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat rekap kehadiran...</div>';
    var u = API.getStoredUser() || {};
    API.call('presensi.rekapHadir', { dari: _rk.dari || undefined, sampai: _rk.sampai || undefined, kelasId: undefined }).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</div>'; return; }
      var d = res.data || {};
      var filter = '<div class="sirfal-card p-4 flex flex-wrap items-end gap-3">' +
        '<div><p class="text-xs text-slate-500">Periode</p><p class="font-semibold text-sm">' + esc(d.label) + '</p></div>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Dari</span><input type="date" id="rk-dari" value="' + esc(d.dari) + '" class="' + INPUT + '"></label>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Sampai</span><input type="date" id="rk-sampai" value="' + esc(d.sampai) + '" class="' + INPUT + '"></label>' +
        '<button type="button" id="rk-terap" class="btn-pill btn-primary text-xs">Terapkan</button>' +
        ((_rk.dari || _rk.sampai) ? '<button type="button" id="rk-reset" class="btn-pill btn-outline text-xs">Semester ini</button>' : '') +
        '<p class="text-[11px] text-slate-500 ml-auto">Batas alfa: <b>' + d.batasAlfa + ' hari</b> per semester • peringatan mulai ' + d.ambangPeringatan + ' hari</p>' +
      '</div>';
      if (d.mode === 'siswa') rekapSiswa(body, d, filter); else rekapStaf(body, d, filter);
      document.getElementById('rk-terap').onclick = function () { _rk.dari = document.getElementById('rk-dari').value; _rk.sampai = document.getElementById('rk-sampai').value; renderRekapHadir(body); };
      var rr = document.getElementById('rk-reset'); if (rr) rr.onclick = function () { _rk.dari = ''; _rk.sampai = ''; renderRekapHadir(body); };
    });
  }

  function peringatanAlfaHtml(s, batas) {
    if (s.status === 'Aman') return '';
    var melebihi = s.status === 'Melebihi';
    return '<div class="rounded-2xl p-4 flex gap-3 items-start ' + (melebihi ? 'bg-danger-bg text-danger' : 'bg-warning-bg text-amber-900') + '">' +
      '<span class="material-symbols-outlined text-2xl">' + (melebihi ? 'report' : 'warning') + '</span><div class="text-sm">' +
      '<p class="font-bold">' + (melebihi ? 'Alfa sudah melebihi batas!' : 'Peringatan: alfa mendekati batas') + '</p>' +
      '<p class="text-xs mt-0.5">Kamu tercatat <b>' + s.alfa + ' hari alfa</b> dari batas <b>' + batas + ' hari</b> semester ini' + (melebihi ? '. Segera temui wali kelas bersama orang tua.' : ' (tersisa ' + s.sisaAlfa + ' hari). Usahakan hadir setiap hari; bila sakit/izin, ajukan lewat menu Pengajuan Izin & Sakit.') + '</p></div></div>';
  }

  function rekapSiswa(body, d, filter) {
    var s = d.saya;
    var kartuAngka = function (l, n, w) { return '<div class="sirfal-card p-4"><p class="text-xs text-slate-500">' + l + '</p><p class="font-title font-bold text-2xl ' + (w || '') + '">' + n + '</p></div>'; };
    body.innerHTML =
      '<div class="flex flex-col gap-5">' + filter +
        peringatanAlfaHtml(s, d.batasAlfa) +
        '<div class="grid grid-cols-2 md:grid-cols-5 gap-3">' + kartuAngka('Kehadiran', s.persen + '%', 'text-light-primary') + kartuAngka('Hadir', s.hadir, 'text-emerald-700') + kartuAngka('Izin', s.izin, 'text-sky-700') + kartuAngka('Sakit', s.sakit, 'text-amber-700') +
          '<div class="sirfal-card p-4"><p class="text-xs text-slate-500">Alfa</p><p class="font-title font-bold text-2xl text-danger">' + s.alfa + ' <span class="text-sm text-slate-400">/ ' + d.batasAlfa + '</span></p>' + badgeAlfa(s.status) + '</div></div>' +
        '<div class="grid grid-cols-1 xl:grid-cols-2 gap-5">' +
          '<div class="sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Rekap Kehadiran Saya</h3>' + LEGENDA + barHadir(s) +
            '<p class="text-xs text-slate-500">' + esc(s.NamaLengkap) + ' • ' + esc(s.NamaKelas) + ' • ' + s.total + ' hari tercatat</p>' +
            '<h4 class="font-semibold text-sm mt-2">Catatan tidak hadir</h4>' +
            UI.responsiveTable(d.riwayat || [], [{ key: 'Tanggal', label: 'Tanggal', mono: true }, { key: 'Status', label: 'Status', render: function (r) { return UI.statusBadge(r.Status); } }, { key: 'Keterangan', label: 'Keterangan' }]) +
          '</div>' +
          '<div class="sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Rekap Kelas Saya' + (d.kelasSaya ? ' — ' + esc(d.kelasSaya.NamaKelas) : '') + '</h3>' +
            (d.kelasSaya ? '<div class="flex items-end gap-4"><p class="font-title font-bold text-4xl text-light-primary">' + d.kelasSaya.persen + '%</p><p class="text-xs text-slate-500 pb-1.5">rata-rata kehadiran ' + d.kelasSaya.jumlahSiswa + ' siswa</p></div>' + barHadir(d.kelasSaya) + LEGENDA : '<p class="text-sm text-slate-500">Belum ada data.</p>') +
            '<h4 class="font-semibold text-sm mt-2">Perbandingan Semua Kelas</h4>' +
            Charts.hBar(d.semuaKelas.slice().sort(function (a, b) { return b.persen - a.persen; }).map(function (k) { return { label: k.NamaKelas + (k.kelasSaya ? ' ★' : ''), value: k.persen, color: k.kelasSaya ? '#14532D' : '#86efac' }; }), { format: function (v) { return v + '%'; } }) +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function rekapStaf(body, d, filter) {
    if (_rk.kelas === null) _rk.kelas = d.kelasWali || '';
    var tabs = [['siswa', 'Per Siswa', 'person'], ['kelas', 'Per Kelas', 'meeting_room'], ['semua', 'Semua Kelas', 'school'], ['ingat', 'Pengingat Alfa (' + d.pengingat.length + ')', 'notification_important']];
    if (!_rk.tab) _rk.tab = d.pengingat.length && !d.kelasWali ? 'ingat' : 'siswa';
    body.innerHTML =
      '<div class="flex flex-col gap-4">' + filter +
        '<div class="flex gap-1.5 overflow-x-auto pb-1">' + tabs.map(function (t) { return '<button type="button" data-rk="' + t[0] + '" class="btn-pill text-xs whitespace-nowrap ' + (t[0] === _rk.tab ? 'btn-primary' : 'btn-outline') + (t[0] === 'ingat' && d.pengingat.length ? ' !border-danger' : '') + '"><span class="material-symbols-outlined text-base">' + t[2] + '</span>' + t[1] + '</button>'; }).join('') + '</div>' +
        '<div id="rk-isi"></div>' +
      '</div>';
    body.querySelectorAll('[data-rk]').forEach(function (b) { b.onclick = function () { _rk.tab = b.getAttribute('data-rk'); rekapStaf(body, d, filter); pasangFilter(); }; });
    var isi = document.getElementById('rk-isi');
    var pilihKelas = '<select id="rk-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"><option value="">Semua kelas</option>' + d.kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '"' + (k.KelasID === _rk.kelas ? ' selected' : '') + '>' + esc(k.NamaKelas) + (k.KelasID === d.kelasWali ? ' (kelas saya)' : '') + '</option>'; }).join('') + '</select>';
    var expBtn = '<button type="button" id="rk-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="rk-pdf" class="btn-pill btn-outline text-xs">PDF</button>';
    var kolSiswa = [
      { key: 'NamaLengkap', label: 'Siswa', bold: true, render: function (r) { return esc(r.NamaLengkap) + '<br><span class="text-[11px] font-normal text-slate-500">' + esc(r.NamaKelas) + ' • NIS ' + esc(r.NIS || '-') + '</span>'; } },
      { key: 'hadir', label: 'H', mono: true }, { key: 'izin', label: 'I', mono: true }, { key: 'sakit', label: 'S', mono: true }, { key: 'alfa', label: 'A', mono: true },
      { key: 'bar', label: 'Komposisi', render: function (r) { return barHadir(r); } },
      { key: 'persen', label: '% Hadir', render: function (r) { return '<b class="font-mono">' + r.persen + '%</b>'; } },
      { key: 'status', label: 'Alfa', render: function (r) { return badgeAlfa(r.status); } }
    ];
    var kolExp = [{ key: 'NamaLengkap', label: 'Nama Siswa' }, { key: 'NamaKelas', label: 'Kelas' }, { key: 'hadir', label: 'Hadir', align: 'center' }, { key: 'izin', label: 'Izin', align: 'center' }, { key: 'sakit', label: 'Sakit', align: 'center' }, { key: 'alfa', label: 'Alfa', align: 'center' }, { key: 'persenTeks', label: '% Hadir', align: 'center' }, { key: 'status', label: 'Status Alfa', align: 'center' }];
    var periodeTeks = d.label + ' (' + d.dari + ' s.d. ' + d.sampai + ')';
    var ekspor = function (judul, rows, kol, nama) {
      document.getElementById('rk-xlsx').onclick = function () { Exporter.exportExcel(nama, judul, rows, kol); };
      document.getElementById('rk-pdf').onclick = function () { Exporter.pdfResmi({ judul: judul, sub: periodeTeks, kolom: [{ key: 'no', label: 'No', align: 'center', w: 9 }].concat(kol), rows: rows.map(function (r, i) { return Object.assign({ no: i + 1 }, r); }), namaFile: nama, landscape: kol.length > 7, ttdKanan: 'Waka Kesiswaan' }); };
    };
    if (_rk.tab === 'siswa') {
      var rows = d.perSiswa.filter(function (r) { return !_rk.kelas || r.KelasID === _rk.kelas; });
      isi.innerHTML = '<div class="sirfal-card p-5 flex flex-col gap-3"><div class="flex flex-wrap items-center justify-between gap-2"><div class="flex flex-wrap items-center gap-2"><h3 class="font-title font-bold text-base">Rekap per Siswa</h3>' + pilihKelas + '<input id="rk-cari" placeholder="Cari nama..." class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"></div><div class="flex gap-2">' + expBtn + '</div></div>' + LEGENDA + '<div id="rk-tbl"></div></div>';
      var tabel = function () { var q = (document.getElementById('rk-cari').value || '').toLowerCase(); document.getElementById('rk-tbl').innerHTML = UI.responsiveTable(rows.filter(function (r) { return !q || r.NamaLengkap.toLowerCase().indexOf(q) > -1; }), kolSiswa, { limit: 600 }); };
      document.getElementById('rk-cari').oninput = tabel; tabel();
      ekspor('Rekap Kehadiran per Siswa', rows.map(function (r) { return Object.assign({ persenTeks: r.persen + '%' }, r); }), kolExp, 'rekap-kehadiran-siswa');
    } else if (_rk.tab === 'kelas') {
      var k = d.perKelas.filter(function (x) { return !_rk.kelas || x.KelasID === _rk.kelas; });
      isi.innerHTML = '<div class="sirfal-card p-5 flex flex-col gap-3"><div class="flex flex-wrap items-center justify-between gap-2"><div class="flex flex-wrap items-center gap-2"><h3 class="font-title font-bold text-base">Rekap per Kelas</h3>' + pilihKelas + '</div><div class="flex gap-2">' + expBtn + '</div></div>' + LEGENDA +
        UI.responsiveTable(k, KOL_KELAS.concat([{ key: 'perluPerhatian', label: 'Perlu Perhatian', render: function (r) { return r.perluPerhatian ? '<b class="text-danger">' + r.perluPerhatian + ' siswa</b>' : '<span class="text-slate-400">-</span>'; } }])) + '</div>';
      ekspor('Rekap Kehadiran per Kelas', k.map(function (r) { return Object.assign({ persenTeks: r.persen + '%' }, r); }), [{ key: 'NamaKelas', label: 'Kelas' }, { key: 'jumlahSiswa', label: 'Siswa', align: 'center' }, { key: 'hadir', label: 'Hadir', align: 'center' }, { key: 'izin', label: 'Izin', align: 'center' }, { key: 'sakit', label: 'Sakit', align: 'center' }, { key: 'alfa', label: 'Alfa', align: 'center' }, { key: 'persenTeks', label: '% Hadir', align: 'center' }, { key: 'perluPerhatian', label: 'Perlu Perhatian', align: 'center' }], 'rekap-kehadiran-kelas');
    } else if (_rk.tab === 'semua') {
      var t = d.totalSemua;
      isi.innerHTML = '<div class="grid grid-cols-1 xl:grid-cols-12 gap-5">' +
        '<div class="xl:col-span-4 sirfal-card p-5 flex flex-col gap-3 items-center"><h3 class="font-title font-bold text-base self-start">Semua Kelas</h3>' +
          Charts.donutChart([{ value: t.hadir, color: '#10b981', label: 'Hadir' }, { value: t.izin, color: '#0ea5e9', label: 'Izin' }, { value: t.sakit, color: '#fbbf24', label: 'Sakit' }, { value: t.alfa, color: '#ef4444', label: 'Alfa' }], t.persen + '%', 'hadir') +
          '<p class="text-xs text-slate-500">' + t.total + ' catatan presensi • ' + d.perKelas.reduce(function (a, k) { return a + k.jumlahSiswa; }, 0) + ' siswa</p></div>' +
        '<div class="xl:col-span-8 sirfal-card p-5 flex flex-col gap-3"><div class="flex items-center justify-between gap-2"><h3 class="font-title font-bold text-base">Peringkat Kehadiran Kelas</h3><div class="flex gap-2">' + expBtn + '</div></div>' +
          Charts.hBar(d.perKelas.slice().sort(function (a, b) { return b.persen - a.persen; }).map(function (k) { return { label: k.NamaKelas, sub: k.jumlahSiswa + ' siswa', value: k.persen, color: k.persen >= 90 ? '#15803d' : k.persen >= 75 ? '#d97706' : '#dc2626' }; }), { format: function (v) { return v + '%'; } }) + '</div>' +
      '</div>';
      ekspor('Rekap Kehadiran Semua Kelas', d.perKelas.map(function (r) { return Object.assign({ persenTeks: r.persen + '%' }, r); }), [{ key: 'NamaKelas', label: 'Kelas' }, { key: 'jumlahSiswa', label: 'Siswa', align: 'center' }, { key: 'hadir', label: 'Hadir', align: 'center' }, { key: 'izin', label: 'Izin', align: 'center' }, { key: 'sakit', label: 'Sakit', align: 'center' }, { key: 'alfa', label: 'Alfa', align: 'center' }, { key: 'persenTeks', label: '% Hadir', align: 'center' }], 'rekap-kehadiran-semua-kelas');
    } else {
      var ingat = d.pengingat.filter(function (r) { return !_rk.kelas || d.perSiswa.some(function (p) { return p.SiswaID === r.SiswaID && p.KelasID === _rk.kelas; }) || !d.perSiswa.some(function (p) { return p.SiswaID === r.SiswaID; }); });
      isi.innerHTML = '<div class="sirfal-card p-5 flex flex-col gap-3">' +
        '<div class="flex flex-wrap items-center justify-between gap-2"><div><h3 class="font-title font-bold text-base">Pengingat Batas Alfa</h3><p class="text-xs text-slate-500">Siswa dengan alfa ≥ ' + d.ambangPeringatan + ' hari (mendekati) atau ≥ ' + d.batasAlfa + ' hari (melebihi) pada periode ini.</p></div>' +
          '<div class="flex flex-wrap gap-2">' + (d.bolehAtur ? '<button type="button" id="rk-batas" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">tune</span>Atur Batas Alfa</button>' : '') +
          (d.bolehKirimWA ? '<button type="button" id="rk-wa" class="btn-pill btn-emerald text-xs"' + (ingat.length ? '' : ' disabled') + '><span class="material-symbols-outlined text-base">chat</span>Kirim Pengingat WA ke Wali (' + ingat.length + ')</button>' : '') + '</div></div>' +
        UI.responsiveTable(ingat, [
          { key: 'NamaLengkap', label: 'Siswa', bold: true, render: function (r) { return esc(r.NamaLengkap) + '<br><span class="text-[11px] font-normal text-slate-500">' + esc(r.NamaKelas) + '</span>'; } },
          { key: 'alfa', label: 'Alfa', render: function (r) { return '<b class="font-mono ' + (r.status === 'Melebihi' ? 'text-danger' : 'text-amber-700') + '">' + r.alfa + '</b> <span class="text-xs text-slate-400">/ ' + d.batasAlfa + '</span>'; } },
          { key: 'status', label: 'Status', render: function (r) { return badgeAlfa(r.status); } },
          { key: 'NoWAWali', label: 'WA Wali', render: function (r) { return r.NoWAWali ? '<span class="text-emerald-700 text-xs">tersedia</span>' : '<span class="text-slate-400 text-xs">kosong</span>'; } }
        ]) + '</div>';
      var bb = document.getElementById('rk-batas');
      if (bb) bb.onclick = function () {
        var v = prompt('Batas maksimal alfa per semester (hari):', d.batasAlfa);
        if (v === null) return;
        API.call('presensi.batasAlfaSave', { batas: v }).then(function (res) { UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) renderRekapHadir(body); });
      };
      var bw = document.getElementById('rk-wa');
      if (bw) bw.onclick = function () {
        if (!confirm('Kirim pengingat WhatsApp ke wali murid ' + ingat.length + ' siswa?')) return;
        UI.withBusy(bw, async function () { var res = await API.call('presensi.pengingatAlfa', { siswaIds: ingat.map(function (r) { return r.SiswaID; }) }); UI.toast(res.message, res.success ? 'success' : 'error'); });
      };
    }
    pasangFilter();
    function pasangFilter() { var s = document.getElementById('rk-kelas'); if (s) s.onchange = function () { _rk.kelas = s.value; rekapStaf(body, d, filter); }; }
    var t1 = document.getElementById('rk-terap'); if (t1) t1.onclick = function () { _rk.dari = document.getElementById('rk-dari').value; _rk.sampai = document.getElementById('rk-sampai').value; renderRekapHadir(body); };
  }

  global.KesiswaanViews = { renderIzinAjukan: renderIzinAjukan, renderIzinApproval: renderIzinApproval, renderBk: renderBk, renderRekapHadir: renderRekapHadir };
})(window);
