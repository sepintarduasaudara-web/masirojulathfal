/**
 * bukuinduk.js — v1.12 Buku Induk Siswa
 *  - Siswa/Ortu : "Buku Induk Saya" (isi bagian 1–4, lihat 5–6, cetak PDF)
 *  - Waka Kurikulum: Daftar & Edit per siswa, verifikasi/kunci, cetak PDF per siswa & per kelas
 *  - Rekapitulasi kelengkapan per kelas
 * Data identitas inti (NIS, NISN, nama, JK, TTL, foto) diambil dari Data Siswa dan dikunci.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm disabled:bg-slate-50 disabled:text-slate-500 dark:disabled:bg-white/5';
  var LABEL = 'text-xs font-semibold text-slate-600 dark:text-slate-300';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var _st = { edit: null, kelas: '', status: '', q: '', buka: { identitas: true } };
  var WARNA = { 'Belum Diisi': 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300', Draf: 'bg-warning-bg text-amber-900', Lengkap: 'bg-info-bg text-info', Terverifikasi: 'bg-mint-surface text-on-mint-surface' };
  function badge(st) { return '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ' + (WARNA[st] || '') + '">' + (st === 'Terverifikasi' ? '✓ ' : '') + esc(st) + '</span>'; }
  function tgl(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 && p[1] ? Number(p[2]) + ' ' + BULAN[Number(p[1]) - 1] + ' ' + p[0] : (iso || '-'); }
  function bar(p) { return '<div class="flex items-center gap-2 min-w-[120px]"><div class="flex-1 h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden"><div class="h-full rounded-full ' + (p >= 100 ? 'bg-emerald-500' : p >= 60 ? 'bg-amber-400' : 'bg-red-400') + '" style="width:' + p + '%"></div></div><b class="font-mono text-xs w-9 text-right">' + p + '%</b></div>'; }

  function render(main, sub) {
    var tabs = Auth.subTabs('bukuinduk');
    var aktif = tabs.some(function (t) { return t.id === sub; }) ? sub : (tabs[0] || {}).id;
    main.innerHTML = '<div class="flex flex-col gap-5 view-enter"><div id="bi-body"><div class="sirfal-card p-6 text-sm text-slate-500">Memuat buku induk...</div></div></div>';
    var body = document.getElementById('bi-body');
    var u = API.getStoredUser() || {};
    if (aktif === 'saya') {
      if (u.role !== 'SISWA' && u.role !== 'ORTU') { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Menu ini untuk akun siswa / orang tua. Buka <a class="underline text-light-primary font-semibold" href="#app/bukuinduk/daftar">Daftar & Edit Siswa</a>.</div>'; return; }
      return muatForm(body, null, function () { render(main, aktif); });
    }
    if (aktif === 'rekap') return rekap(body, main);
    if (_st.edit) return muatForm(body, _st.edit, function () { render(main, aktif); }, function () { _st.edit = null; render(main, aktif); });
    daftar(body, main, aktif);
  }

  /* ----------------------------- Formulir ----------------------------- */
  function muatForm(body, siswaId, ulang, kembali) {
    API.call('bukuInduk.get', siswaId ? { siswaId: siswaId } : {}).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</div>'; return; }
      form(body, res.data, ulang, kembali);
    });
  }

  function inputField(bag, f, isi, opsi, boleh) {
    var val = isi[f.k] === undefined || isi[f.k] === null ? '' : String(isi[f.k]);
    var nama = bag.id + '.' + f.k;
    var lebar = f.t === 'textarea' || /alamat|penyakit|alasan/i.test(f.k) ? ' sm:col-span-2' : '';
    var wajib = f.w ? ' <span class="text-danger">*</span>' : '';
    var el;
    if (f.t === 'select') el = '<select name="' + nama + '" class="' + INPUT + '"' + (boleh ? '' : ' disabled') + '><option value="">— pilih —</option>' + (opsi[f.o] || []).map(function (o) { return '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    else if (f.t === 'textarea') el = '<textarea name="' + nama + '" rows="2" class="' + INPUT + '" placeholder="' + esc(f.ph || '') + '"' + (boleh ? '' : ' disabled') + '>' + esc(val) + '</textarea>';
    else {
      var tipe = f.t === 'date' ? 'date' : 'text', extra = '';
      if (f.t === 'nik') extra = ' inputmode="numeric" maxlength="16" pattern="\\d{16}" placeholder="16 digit"';
      else if (f.t === 'kodepos') extra = ' inputmode="numeric" maxlength="5" placeholder="5 digit"';
      else if (f.t === 'hp') extra = ' inputmode="tel" placeholder="08xxxxxxxxxx"';
      else if (f.t === 'angka') extra = ' inputmode="numeric" maxlength="2"';
      else if (f.t === 'desimal') extra = ' inputmode="decimal"';
      else if (f.t === 'tahun') extra = ' inputmode="numeric" maxlength="4" placeholder="YYYY"';
      else if (f.ph) extra = ' placeholder="' + esc(f.ph) + '"';
      el = '<input type="' + tipe + '" name="' + nama + '" value="' + esc(val) + '" class="' + INPUT + '"' + extra + (boleh ? '' : ' disabled') + '>';
    }
    return '<label class="flex flex-col gap-1' + lebar + '" data-f="' + esc(nama) + '"' + (f.jika ? ' data-jika="' + esc(bag.id + '.' + f.jika.k) + '" data-jika-v="' + esc([].concat(f.jika.v).join('|')) + '"' : '') + '><span class="' + LABEL + '">' + esc(f.l) + wajib + '</span>' + el + '</label>';
  }

  function form(body, p, ulang, kembali) {
    var s = p.siswa, hak = p.hak || { editBagian: [] };
    var kunci = function (l, v) { return '<div class="flex flex-col gap-0.5"><span class="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">' + esc(l) + '<span class="material-symbols-outlined text-[13px]" title="Dari Data Siswa — dikunci">lock</span></span><span class="text-sm font-semibold text-slate-900 dark:text-white">' + esc(v || '-') + '</span></div>'; };
    var jk = s.JenisKelamin === 'L' ? 'Laki-laki' : s.JenisKelamin === 'P' ? 'Perempuan' : s.JenisKelamin;
    var bisaEditApa = hak.editBagian.length > 0;
    var bagianHtml = p.skema.map(function (bag) {
      var boleh = hak.editBagian.indexOf(bag.id) > -1;
      var isi = p.data[bag.id] || {};
      var wajib = bag.field.filter(function (f) { return f.w; });
      var kosong = p.kurang.filter(function (k) { return k.indexOf(bag.judul.replace(/^\d+[ab]?\. /, '') + ' — ') === 0; }).length;
      var buka = _st.buka[bag.id];
      return '<section class="sirfal-card overflow-hidden" data-bag="' + bag.id + '">' +
        '<button type="button" data-toggle="' + bag.id + '" class="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-light-surface-low/60 dark:hover:bg-white/5">' +
          '<span class="font-title font-bold text-base text-slate-900 dark:text-white">' + esc(bag.judul) + '</span>' +
          '<span class="flex items-center gap-2">' + (bag.id === 'akhir' ? '' : (kosong ? '<span class="text-[11px] font-semibold text-amber-700">' + kosong + ' wajib kosong</span>' : (wajib.length ? '<span class="text-[11px] font-semibold text-emerald-700">✓ lengkap</span>' : ''))) +
            (!boleh ? '<span class="material-symbols-outlined text-base text-slate-400" title="Hanya dapat dilihat">lock</span>' : '') +
            '<span class="material-symbols-outlined text-slate-500">' + (buka ? 'expand_less' : 'expand_more') + '</span></span>' +
        '</button>' +
        '<div class="px-5 pb-5 ' + (buka ? '' : 'hidden') + '" data-isi="' + bag.id + '">' +
          (bag.id === 'akhir' && !boleh ? '<p class="text-xs text-slate-500 mb-3">Bagian ini diisi oleh Waka Kurikulum.</p>' : '') +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' + bag.field.map(function (f) { return inputField(bag, f, isi, p.opsi, boleh); }).join('') + '</div>' +
          (boleh ? '<div class="flex justify-end mt-4"><button type="button" data-simpan="' + bag.id + '" class="btn-pill btn-primary text-sm"><span class="material-symbols-outlined text-base">save</span>Simpan Bagian Ini</button></div>' : '') +
        '</div>' +
      '</section>';
    });
    // bagian 5 disisipkan sebelum bagian 6 (akhir)
    var idxAkhir = p.skema.map(function (b) { return b.id; }).indexOf('akhir');
    bagianHtml.splice(idxAkhir, 0, perkembanganHtml(p, hak.editBagian.indexOf('perkembangan') > -1));

    body.innerHTML =
      '<div class="flex flex-col gap-4">' +
        (kembali ? '<button type="button" id="bi-kembali" class="self-start btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">arrow_back</span>Kembali ke daftar</button>' : '') +
        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-start justify-between gap-3">' +
            '<div><p class="text-xs text-slate-500">Buku Induk Siswa</p><h2 class="font-title font-bold text-xl">' + esc(s.NamaLengkap) + '</h2><p class="text-xs text-slate-500">' + esc(s.NamaKelas || '-') + ' • ' + esc(s.Status || '') + '</p></div>' +
            '<div class="flex flex-wrap items-center gap-2">' + badge(p.status) +
              (hak.kelola && p.status !== 'Belum Diisi' ? (p.status === 'Terverifikasi' ? '<button type="button" id="bi-buka" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">lock_open</span>Buka Kunci</button>' : '<button type="button" id="bi-verif" class="btn-pill btn-emerald text-xs"><span class="material-symbols-outlined text-base">verified</span>Verifikasi & Kunci</button>') : '') +
              '<button type="button" id="bi-pdf" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">picture_as_pdf</span>Cetak PDF</button>' +
            '</div>' +
          '</div>' +
          '<div class="grid grid-cols-2 md:grid-cols-6 gap-4 p-4 rounded-2xl bg-light-surface-low/70 dark:bg-dark-surface-2">' +
            kunci('NIS', s.NIS) + kunci('NISN', s.NISN) + '<div class="col-span-2">' + kunci('Nama lengkap', s.NamaLengkap) + '</div>' + kunci('Jenis kelamin', jk) +
            kunci('Tempat, tgl lahir', (s.TempatLahir || '-') + ', ' + tgl(s.TanggalLahir)) +
            '<div class="col-span-2 md:col-span-6 flex items-center gap-2 text-[11px] ' + (s.adaFoto ? 'text-emerald-700' : 'text-amber-700') + '"><span class="material-symbols-outlined text-base">' + (s.adaFoto ? 'check_circle' : 'no_photography') + '</span>' + (s.adaFoto ? 'Pas foto diambil dari Data Siswa & Kartu Pelajar.' : 'Pas foto belum ada — unggah di Setting Data & Foto.') + ' Data bergembok diubah oleh admin di Data Siswa.</div>' +
          '</div>' +
          '<div class="flex flex-col gap-1.5"><div class="flex items-center justify-between text-xs"><span class="font-semibold">Kelengkapan data</span>' + (p.diperbarui ? '<span class="text-slate-400">Diperbarui ' + esc(String(p.diperbarui.pada || '').slice(0, 16).replace('T', ' ')) + ' oleh ' + esc(p.diperbarui.oleh || '-') + '</span>' : '') + '</div>' + bar(p.kelengkapan) +
            (p.kurang.length ? '<details class="text-xs"><summary class="cursor-pointer text-amber-700 font-semibold">' + p.kurang.length + ' isian wajib belum diisi</summary><ul class="list-disc pl-5 mt-1 text-slate-600 dark:text-slate-300">' + p.kurang.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ul></details>' : '<p class="text-xs text-emerald-700 font-semibold">Semua isian wajib sudah lengkap.' + (p.status === 'Terverifikasi' ? ' Sudah diverifikasi ' + esc(p.verifikasi ? p.verifikasi.oleh : '') + '.' : (hak.kelola ? '' : ' Menunggu verifikasi Waka Kurikulum.')) + '</p>') +
            (!bisaEditApa && p.status === 'Terverifikasi' && !hak.kelola ? '<p class="text-xs text-slate-500">Buku induk sudah dikunci. Hubungi Waka Kurikulum bila ada data yang perlu diperbaiki.</p>' : '') +
          '</div>' +
        '</div>' +
        bagianHtml.join('') +
      '</div>';

    // tampil/sembunyi isian bersyarat
    var terapkanJika = function () {
      body.querySelectorAll('[data-jika]').forEach(function (el) {
        var src = body.querySelector('[name="' + el.getAttribute('data-jika') + '"]');
        var ok = src && el.getAttribute('data-jika-v').split('|').indexOf(src.value) > -1;
        el.style.display = ok ? '' : 'none';
      });
    };
    body.querySelectorAll('select').forEach(function (sel) { sel.addEventListener('change', terapkanJika); });
    terapkanJika();
    body.querySelectorAll('[data-toggle]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-toggle'), isi = body.querySelector('[data-isi="' + id + '"]');
        var buka = isi.classList.toggle('hidden') === false; _st.buka[id] = buka;
        var ik = b.lastElementChild.lastElementChild; if (ik) ik.textContent = buka ? 'expand_less' : 'expand_more';
      };
    });
    body.querySelectorAll('[data-simpan]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-simpan'), data = {};
        if (id === 'perkembangan') {
          data.perkembangan = {};
          body.querySelectorAll('[data-pk]').forEach(function (el) {
            var bag = el.getAttribute('data-pk').split('.'), ke = bag[0], k = bag[1];
            data.perkembangan[ke] = data.perkembangan[ke] || { ekskul: {} };
            if (k === 'ekskul') data.perkembangan[ke].ekskul[el.getAttribute('data-ek')] = el.value; else data.perkembangan[ke][k] = el.value;
          });
        } else {
          data[id] = {};
          body.querySelectorAll('[name^="' + id + '."]').forEach(function (el) { data[id][el.name.slice(id.length + 1)] = el.value; });
        }
        UI.withBusy(btn, async function () {
          var res = await API.call('bukuInduk.simpan', { siswaId: s.SiswaID, data: data });
          UI.toast(res.message, res.success ? 'success' : 'error');
          if (res.success) ulang();
        });
      };
    });
    var bk = document.getElementById('bi-kembali'); if (bk) bk.onclick = kembali;
    var vf = document.getElementById('bi-verif');
    if (vf) vf.onclick = function () {
      UI.withBusy(vf, async function () {
        var res = await API.call('bukuInduk.verifikasi', { siswaId: s.SiswaID });
        if (!res.success && /belum lengkap/.test(res.message) && confirm(res.message + '\n\nTetap verifikasi & kunci?')) res = await API.call('bukuInduk.verifikasi', { siswaId: s.SiswaID, paksa: true });
        UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang();
      });
    };
    var bb = document.getElementById('bi-buka');
    if (bb) bb.onclick = function () { UI.withBusy(bb, async function () { var res = await API.call('bukuInduk.verifikasi', { siswaId: s.SiswaID, buka: true }); UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang(); }); };
    document.getElementById('bi-pdf').onclick = function () {
      var b = this;
      UI.withBusy(b, async function () {
        var res = await API.call('bukuInduk.get', { siswaId: s.SiswaID, foto: true }, { force: true });
        if (!res.success) { UI.toast(res.message, 'error'); return; }
        await Exporter.bukuInduk([res.data], p.skema, 'buku-induk-' + (s.NIS || s.SiswaID) + '-' + String(s.NamaLengkap).toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      });
    };
  }

  /** Bagian 5: rekap nilai semester 1–6 + absensi + ekskul + sikap (catatan diisi Waka Kurikulum) */
  function perkembanganHtml(p, boleh) {
    var per = p.perkembangan || { semester: [], mapel: [] };
    var sem = [1, 2, 3, 4, 5, 6], info = {};
    per.semester.forEach(function (x) { info[x.ke] = x; });
    var buka = _st.buka.perkembangan;
    var kelLalu = '';
    var baris = per.mapel.map(function (m) {
      var h = '';
      if (m.kelompok !== kelLalu) { kelLalu = m.kelompok; h += '<tr><td colspan="8" class="px-2 py-1.5 bg-light-surface-low dark:bg-white/5 text-[11px] font-bold text-light-primary">' + esc(m.kelompok) + '</td></tr>'; }
      return h + '<tr class="border-t border-slate-100 dark:border-white/5"><td class="px-2 py-1.5 text-xs font-semibold">' + esc(m.nama) + '</td><td class="px-2 text-center text-xs text-slate-500">' + esc(m.kkm || '-') + '</td>' +
        sem.map(function (k) { var n = m.nilai[k]; return '<td class="px-2 text-center font-mono text-xs ' + (n && m.kkm && n.akhir < m.kkm ? 'text-danger font-bold' : '') + '">' + (n ? (Math.round(n.akhir * 10) / 10) + (n.predikat ? ' <span class="text-[10px] text-slate-400">' + esc(n.predikat) + '</span>' : '') : '<span class="text-slate-300">–</span>') + '</td>'; }).join('') + '</tr>';
    }).join('');
    var th = sem.map(function (k) { return '<th class="px-2 py-2 text-center">Smt ' + k + (info[k] ? '<br><span class="font-normal text-[10px] text-slate-400">' + esc(info[k].tahun) + '</span>' : '') + '</th>'; }).join('');
    var semAda = per.semester;
    var tabelSem = semAda.length ? '<div class="overflow-x-auto"><table class="w-full text-xs min-w-[640px]"><thead class="text-slate-500"><tr><th class="text-left px-2 py-2">Semester</th><th class="px-2">Sakit</th><th class="px-2">Izin</th><th class="px-2">Alpa</th><th class="px-2">Poin pelanggaran</th><th class="text-left px-2">Ekstrakurikuler</th></tr></thead><tbody>' +
      semAda.map(function (x) {
        return '<tr class="border-t border-slate-100 dark:border-white/5"><td class="px-2 py-1.5 font-semibold">' + esc(x.label) + '<br><span class="font-normal text-[10px] text-slate-400">' + esc(x.tahun) + '</span></td><td class="text-center">' + x.absen.sakit + '</td><td class="text-center">' + x.absen.izin + '</td><td class="text-center ' + (x.absen.alfa ? 'text-danger font-bold' : '') + '">' + x.absen.alfa + '</td><td class="text-center">' + (x.poinPelanggaran || 0) + '</td>' +
          '<td class="px-2 py-1.5">' + (x.ekskul.length ? x.ekskul.map(function (e) { return esc(e.nama) + (e.predikat ? ' <b>(' + esc(e.predikat) + ')</b>' : '') + (e.kehadiran !== '-' ? ' <span class="text-slate-400">hadir ' + esc(e.kehadiran) + '</span>' : ''); }).join('<br>') : '<span class="text-slate-400">-</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="text-xs text-slate-500">Belum ada data semester.</p>';
    var catatan = semAda.map(function (x) {
      var ro = boleh ? '' : ' disabled';
      return '<div class="rounded-2xl border border-slate-200 dark:border-white/10 p-3 flex flex-col gap-2"><p class="text-xs font-bold">' + esc(x.label) + ' <span class="font-normal text-slate-400">' + esc(x.tahun) + '</span></p>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Sikap / perilaku</span><textarea rows="2" data-pk="' + x.ke + '.sikap" class="' + INPUT + '"' + ro + '>' + esc(x.sikap) + '</textarea></label>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Prestasi</span><textarea rows="2" data-pk="' + x.ke + '.prestasi" class="' + INPUT + '"' + ro + '>' + esc(x.prestasi) + '</textarea></label>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Catatan wali kelas</span><input data-pk="' + x.ke + '.catatan" value="' + esc(x.catatanWali) + '" class="' + INPUT + '"' + ro + '></label>' +
        (x.ekskul.length ? '<div class="flex flex-wrap gap-2">' + x.ekskul.map(function (e) { return '<label class="flex items-center gap-1 text-xs">' + esc(e.nama) + ' <select data-pk="' + x.ke + '.ekskul" data-ek="' + esc(e.nama) + '" class="rounded-lg border-slate-300 dark:bg-dark-surface-2 text-xs py-1"' + ro + '><option value="">nilai</option>' + ['A', 'B', 'C', 'D'].map(function (v) { return '<option' + (v === e.predikat ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></label>'; }).join('') + '</div>' : '') +
      '</div>';
    }).join('');
    return '<section class="sirfal-card overflow-hidden" data-bag="perkembangan">' +
      '<button type="button" data-toggle="perkembangan" class="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-light-surface-low/60 dark:hover:bg-white/5"><span class="font-title font-bold text-base text-slate-900 dark:text-white">5. Perkembangan Siswa & Rekap Nilai</span><span class="flex items-center gap-2"><span class="text-[11px] text-slate-500">otomatis dari nilai, presensi & ekskul</span><span class="material-symbols-outlined text-slate-500">' + (buka ? 'expand_less' : 'expand_more') + '</span></span></button>' +
      '<div class="px-5 pb-5 flex flex-col gap-4 ' + (buka ? '' : 'hidden') + '" data-isi="perkembangan">' +
        '<div><h4 class="font-semibold text-sm mb-2">Rekap Nilai Rapor (Nilai Akhir & Predikat)</h4>' +
          (per.mapel.length ? '<div class="overflow-x-auto"><table class="w-full text-xs min-w-[720px]"><thead class="text-slate-500"><tr><th class="text-left px-2 py-2">Mata pelajaran</th><th class="px-2">KKM</th>' + th + '</tr></thead><tbody>' + baris + '</tbody></table></div>' : '<p class="text-xs text-slate-500">Belum ada nilai rapor yang tercatat.</p>') + '</div>' +
        '<div><h4 class="font-semibold text-sm mb-2">Ketidakhadiran, Pelanggaran & Ekstrakurikuler</h4>' + tabelSem + '</div>' +
        (semAda.length ? '<div><h4 class="font-semibold text-sm mb-2">Catatan Sikap, Prestasi & Nilai Ekstrakurikuler' + (boleh ? '' : ' <span class="text-[11px] font-normal text-slate-400">(diisi Waka Kurikulum)</span>') + '</h4><div class="grid grid-cols-1 lg:grid-cols-2 gap-3">' + catatan + '</div>' +
          (boleh ? '<div class="flex justify-end mt-3"><button type="button" data-simpan="perkembangan" class="btn-pill btn-primary text-sm"><span class="material-symbols-outlined text-base">save</span>Simpan Catatan Perkembangan</button></div>' : '') + '</div>' : '') +
      '</div>' +
    '</section>';
  }

  /* ----------------------------- Daftar (Waka Kurikulum) ----------------------------- */
  function daftar(body, main, aktif) {
    API.call('bukuInduk.list', {}).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</div>'; return; }
      var d = res.data, t = d.total;
      var kartu = function (l, n, w, st) { return '<button type="button" data-fst="' + st + '" class="sirfal-card p-4 text-left hover:ring-2 hover:ring-light-primary/30 ' + (_st.status === st ? 'ring-2 ring-light-primary' : '') + '"><p class="text-xs text-slate-500">' + l + '</p><p class="font-title font-bold text-2xl ' + (w || '') + '">' + n + '</p></button>'; };
      body.innerHTML =
        '<div class="flex flex-col gap-4">' +
          '<div class="grid grid-cols-2 md:grid-cols-5 gap-3">' + kartu('Semua siswa', t.jumlah, '', '') + kartu('Belum diisi', t.belum, 'text-slate-500', 'Belum Diisi') + kartu('Draf (belum lengkap)', t.draf, 'text-amber-700', 'Draf') + kartu('Lengkap', t.lengkap, 'text-info', 'Lengkap') + kartu('Terverifikasi', t.terverifikasi, 'text-emerald-700', 'Terverifikasi') + '</div>' +
          '<div class="sirfal-card p-5 flex flex-col gap-3">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<div class="flex flex-wrap items-center gap-2"><h2 class="font-title font-bold text-base">Daftar Buku Induk</h2>' +
                '<select id="bi-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"><option value="">Semua kelas</option>' + d.kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '"' + (k.KelasID === _st.kelas ? ' selected' : '') + '>' + esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' +
                '<input id="bi-cari" value="' + esc(_st.q) + '" placeholder="Cari nama / NIS..." class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"></div>' +
              '<div class="flex gap-2"><button type="button" id="bi-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="bi-pdf-kelas" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">picture_as_pdf</span>Cetak PDF (tersaring)</button></div>' +
            '</div>' +
            '<div id="bi-tbl"></div>' +
          '</div>' +
        '</div>';
      var tersaring = function () {
        var q = _st.q.toLowerCase();
        return d.rows.filter(function (r) { return (!_st.kelas || r.KelasID === _st.kelas) && (!_st.status || r.Status === _st.status) && (!q || (r.NamaLengkap + ' ' + r.NIS + ' ' + r.NISN).toLowerCase().indexOf(q) > -1); });
      };
      var tabel = function () {
        document.getElementById('bi-tbl').innerHTML = UI.responsiveTable(tersaring(), [
          { key: 'NamaLengkap', label: 'Siswa', bold: true, render: function (r) { return esc(r.NamaLengkap) + '<br><span class="text-[11px] font-normal text-slate-500">NIS ' + esc(r.NIS || '-') + ' • NISN ' + esc(r.NISN || '-') + '</span>'; } },
          { key: 'NamaKelas', label: 'Kelas' },
          { key: 'Kelengkapan', label: 'Kelengkapan', render: function (r) { return bar(r.Kelengkapan) + (r.JumlahKurang ? '<span class="text-[10px] text-slate-400">' + r.JumlahKurang + ' isian kosong</span>' : ''); } },
          { key: 'Status', label: 'Status', render: function (r) { return badge(r.Status); } },
          { key: 'Keadaan', label: 'Keadaan', render: function (r) { return '<span class="text-xs">' + esc(r.Keadaan) + '</span>'; } },
          { key: 'DiperbaruiPada', label: 'Diperbarui', render: function (r) { return r.DiperbaruiPada ? '<span class="text-[11px] text-slate-500">' + esc(String(r.DiperbaruiPada).slice(0, 10)) + '<br>' + esc(r.DiperbaruiOleh || '') + '</span>' : '<span class="text-slate-300">-</span>'; } },
          { key: 'aksi', label: '', render: function (r) { return '<div class="flex justify-end gap-1"><button type="button" data-edit="' + esc(r.SiswaID) + '" class="btn-pill btn-outline text-[11px]"><span class="material-symbols-outlined text-base">' + (d.hak.kelola ? 'edit' : 'visibility') + '</span>' + (d.hak.kelola ? 'Edit' : 'Lihat') + '</button><button type="button" data-pdf="' + esc(r.SiswaID) + '" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10" title="Cetak PDF"><span class="material-symbols-outlined text-base">picture_as_pdf</span></button></div>'; } }
        ], { limit: 600 });
        body.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { _st.edit = b.getAttribute('data-edit'); render(main, aktif); global.scrollTo(0, 0); }; });
        body.querySelectorAll('[data-pdf]').forEach(function (b) { b.onclick = function () { cetak([b.getAttribute('data-pdf')], b); }; });
      };
      var cetak = function (ids, btn) {
        if (!ids.length) { UI.toast('Tidak ada siswa pada daftar.', 'warning'); return; }
        if (ids.length > 40) { UI.toast('Maksimal 40 siswa sekali cetak. Saring per kelas terlebih dahulu.', 'warning'); return; }
        UI.withBusy(btn, async function () {
          var res = await API.call('bukuInduk.cetak', { siswaIds: ids }, { force: true });
          if (!res.success) { UI.toast(res.message, 'error'); return; }
          var r0 = d.rows.filter(function (r) { return r.SiswaID === ids[0]; })[0] || {};
          await Exporter.bukuInduk(res.data.list, res.data.skema, ids.length === 1 ? 'buku-induk-' + (r0.NIS || r0.SiswaID) : 'buku-induk-' + (_st.kelas ? String(r0.NamaKelas).replace(/\W+/g, '-') : 'siswa') + '-' + ids.length + '-siswa');
        });
      };
      body.querySelectorAll('[data-fst]').forEach(function (b) { b.onclick = function () { _st.status = b.getAttribute('data-fst'); daftar(body, main, aktif); }; });
      document.getElementById('bi-kelas').onchange = function (e) { _st.kelas = e.target.value; tabel(); };
      document.getElementById('bi-cari').oninput = function (e) { _st.q = e.target.value; tabel(); };
      document.getElementById('bi-pdf-kelas').onclick = function () { cetak(tersaring().map(function (r) { return r.SiswaID; }), this); };
      document.getElementById('bi-xlsx').onclick = function () {
        Exporter.exportExcel('daftar-buku-induk', 'Buku Induk', tersaring().map(function (r) { return Object.assign({ persen: r.Kelengkapan + '%' }, r); }), [
          { key: 'NIS', label: 'NIS' }, { key: 'NISN', label: 'NISN' }, { key: 'NamaLengkap', label: 'Nama' }, { key: 'NamaKelas', label: 'Kelas' },
          { key: 'persen', label: 'Kelengkapan' }, { key: 'JumlahKurang', label: 'Isian Kosong' }, { key: 'Status', label: 'Status' }, { key: 'Keadaan', label: 'Keadaan' }, { key: 'DiperbaruiPada', label: 'Diperbarui' }
        ]);
      };
      tabel();
    });
  }

  /* ----------------------------- Rekapitulasi ----------------------------- */
  function rekap(body, main) {
    API.call('bukuInduk.list', {}).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</div>'; return; }
      var d = res.data, t = d.total;
      body.innerHTML =
        '<div class="flex flex-col gap-5">' +
          '<div class="grid grid-cols-1 xl:grid-cols-12 gap-5">' +
            '<div class="xl:col-span-4 sirfal-card p-5 flex flex-col items-center gap-3"><h3 class="font-title font-bold text-base self-start">Status Buku Induk</h3>' +
              Charts.donutChart([{ value: t.terverifikasi, color: '#15803d', label: 'Terverifikasi' }, { value: t.lengkap, color: '#0ea5e9', label: 'Lengkap (belum verifikasi)' }, { value: t.draf, color: '#f59e0b', label: 'Draf' }, { value: t.belum, color: '#cbd5e1', label: 'Belum diisi' }], t.rataKelengkapan + '%', 'rata-rata') +
              '<p class="text-xs text-slate-500">' + t.sudahLengkap + ' dari ' + t.jumlah + ' siswa sudah lengkap</p></div>' +
            '<div class="xl:col-span-8 sirfal-card p-5 flex flex-col gap-3"><div class="flex items-center justify-between gap-2"><h3 class="font-title font-bold text-base">Rata-rata Kelengkapan per Kelas</h3><div class="flex gap-2"><button type="button" id="rb-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="rb-pdf" class="btn-pill btn-outline text-xs">PDF</button></div></div>' +
              Charts.hBar(d.perKelas.map(function (k) { return { label: k.NamaKelas, sub: k.sudahLengkap + '/' + k.jumlah + ' lengkap', value: k.rataKelengkapan, color: k.rataKelengkapan >= 100 ? '#15803d' : k.rataKelengkapan >= 60 ? '#f59e0b' : '#ef4444' }; }), { format: function (v) { return v + '%'; } }) + '</div>' +
          '</div>' +
          '<div class="sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Rekapitulasi per Kelas</h3>' +
            UI.responsiveTable(d.perKelas, [
              { key: 'NamaKelas', label: 'Kelas', bold: true }, { key: 'jumlah', label: 'Siswa', mono: true },
              { key: 'belum', label: 'Belum diisi', mono: true }, { key: 'draf', label: 'Draf', mono: true }, { key: 'lengkap', label: 'Lengkap', mono: true }, { key: 'terverifikasi', label: 'Terverifikasi', mono: true },
              { key: 'rataKelengkapan', label: 'Rata-rata', render: function (r) { return bar(r.rataKelengkapan); } },
              { key: 'aksi', label: '', render: function (r) { return '<button type="button" data-lihat="' + esc(r.KelasID) + '" class="btn-pill btn-outline text-[11px]">Lihat siswa</button>'; } }
            ]) + '</div>' +
        '</div>';
      body.querySelectorAll('[data-lihat]').forEach(function (b) { b.onclick = function () { _st.kelas = b.getAttribute('data-lihat'); _st.status = ''; App.navigate('app/bukuinduk/daftar'); }; });
      var kol = [{ key: 'NamaKelas', label: 'Kelas' }, { key: 'jumlah', label: 'Siswa', align: 'center' }, { key: 'belum', label: 'Belum Diisi', align: 'center' }, { key: 'draf', label: 'Draf', align: 'center' }, { key: 'lengkap', label: 'Lengkap', align: 'center' }, { key: 'terverifikasi', label: 'Terverifikasi', align: 'center' }, { key: 'persen', label: 'Rata-rata', align: 'center' }];
      var baris = d.perKelas.map(function (r, i) { return Object.assign({ no: i + 1, persen: r.rataKelengkapan + '%' }, r); });
      document.getElementById('rb-xlsx').onclick = function () { Exporter.exportExcel('rekap-buku-induk', 'Rekap Buku Induk', baris, kol); };
      document.getElementById('rb-pdf').onclick = function () {
        Exporter.pdfResmi({ judul: 'Rekapitulasi Kelengkapan Buku Induk Siswa', sub: t.jumlah + ' siswa • ' + t.sudahLengkap + ' lengkap • ' + t.terverifikasi + ' terverifikasi • rata-rata ' + t.rataKelengkapan + '%', kolom: [{ key: 'no', label: 'No', align: 'center', w: 10 }].concat(kol), rows: baris, namaFile: 'rekap-buku-induk',
          foot: { NamaKelas: 'Jumlah', jumlah: t.jumlah, belum: t.belum, draf: t.draf, lengkap: t.lengkap, terverifikasi: t.terverifikasi, persen: t.rataKelengkapan + '%' } });
      };
    });
  }

  global.BukuIndukView = { render: render };
})(window);
