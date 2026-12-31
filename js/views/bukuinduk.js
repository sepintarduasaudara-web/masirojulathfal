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
    if (aktif === 'cetak_data') return CetakSiswaView.render(body);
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
    bagianHtml.splice(idxAkhir, 0, hak.isiSendiri ? isiSiswaHtml(p) : perkembanganHtml(p, hak.editBagian.indexOf('perkembangan') > -1));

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
        if (id === 'lima') {
          data = ambilIsianSiswa(body);
          if (!data) { UI.toast('Belum ada isian yang diubah.', 'warning'); return; }
        } else if (id === 'nilai') {
          data = ambilNilaiForm(body);
        } else if (id === 'perkembangan') {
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
    body.querySelectorAll('[data-nv]').forEach(function (el) {
      el.addEventListener('input', function () {
        var pe = body.querySelector('[data-np="' + el.getAttribute('data-nv').replace(/"/g, '\\"') + '"]'), v = angka(el.value);
        if (pe) pe.placeholder = v === '' ? 'pred' : predikat(v);
      });
    });
    pasangIsianSiswa(body);
    var tpl = document.getElementById('bi-tpl-siswa'); if (tpl) tpl.onclick = function () { templateSiswa(p); };
    var imp = document.getElementById('bi-imp-siswa');
    if (imp) imp.onchange = async function () {
      var f = imp.files[0]; imp.value = ''; if (!f) return;
      try {
        var hasil = parseTemplateSiswa(await bacaExcel(f), p);
        var jml = Object.keys(hasil.nilai).length;
        if (!jml && !Object.keys(hasil.semester).length) { UI.toast('Tidak ada nilai yang dikenali. Pakai template dari tombol Unduh Template Excel.', 'warning'); return; }
        if (!confirm('Impor nilai ' + jml + ' mata pelajaran untuk ' + s.NamaLengkap + '?' + (hasil.tak.length ? '\n\nDilewati (mapel tidak dikenal): ' + hasil.tak.slice(0, 5).join(', ') : '') + '\n\nNilai semester yang kolomnya ada di berkas akan diganti.')) return;
        var res = await API.call('bukuInduk.simpan', { siswaId: s.SiswaID, data: { nilai: hasil.nilai, semester: hasil.semester } });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { _st.buka.perkembangan = true; ulang(); }
      } catch (e) { UI.toast(e.message, 'error'); }
    };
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

  /** Predikat otomatis (sama dengan server): A ≥ 90, B ≥ 80, C ≥ 70, D < 70 */
  function predikat(n) { n = Number(n); return String(n) === 'NaN' || n < 0 ? '' : n >= 90 ? 'A' : n >= 80 ? 'B' : n >= 70 ? 'C' : 'D'; }
  function angka(v) { v = String(v === undefined || v === null ? '' : v).trim().replace(',', '.'); return v; }

  /**
   * Bagian 5 (v1.12.1): nilai rapor DIISI MANUAL semester 1–6, mata pelajaran dari submenu
   * Mata Pelajaran. Tahun pelajaran & ketidakhadiran per semester juga manual (kosong = otomatis presensi).
   */
  function perkembanganHtml(p, boleh) {
    var per = p.perkembangan || { semester: [], mapel: [] };
    var sem = [1, 2, 3, 4, 5, 6], info = {};
    per.semester.forEach(function (x) { info[x.ke] = x; });
    var buka = _st.buka.perkembangan;
    var IN = 'w-full rounded-lg border-slate-300 dark:bg-dark-surface-2 text-xs px-1.5 py-1 text-center';
    var ro = boleh ? '' : ' disabled';
    var tanda = (p.data || {}).olehSiswa || {}, jmlSiswa = Object.keys(tanda).length;   // v1.27.0: isian dari siswa ditandai
    var dariSiswa = function (k) { return tanda[k] ? ' bi-siswa" title="Diisi siswa' : ''; }, bintang = function (k) { return tanda[k] ? ' <span class="text-sky-700 dark:text-sky-300 font-semibold">(diisi siswa)</span>' : ''; };
    var kelLalu = '';
    var baris = per.mapel.map(function (m) {
      var h = '';
      if (m.kelompok !== kelLalu) { kelLalu = m.kelompok; h += '<tr><td colspan="' + (boleh ? 14 : 8) + '" class="px-2 py-1.5 bg-light-surface-low dark:bg-white/5 text-[11px] font-bold text-light-primary">' + esc(m.kelompok) + '</td></tr>'; }
      return h + '<tr class="border-t border-slate-100 dark:border-white/5"><td class="px-2 py-1.5 text-xs font-semibold min-w-[150px]">' + esc(m.nama) + '</td><td class="px-1 text-center text-xs text-slate-500">' + esc(m.kkm || '-') + '</td>' +
        sem.map(function (k) {
          var n = m.nilai[k];
          if (boleh) return '<td class="px-0.5 py-1"><input data-nv="' + esc(m.MapelID) + '.' + k + '" value="' + (n ? n.akhir : '') + '" inputmode="decimal" maxlength="6" placeholder="–" class="' + IN + ' min-w-[46px]' + (n && m.kkm && n.akhir < m.kkm ? ' text-danger font-bold' : '') + dariSiswa('n|' + m.MapelID + '|' + k) + '"></td>' +
            '<td class="px-0.5 py-1"><input data-np="' + esc(m.MapelID) + '.' + k + '" value="' + esc(n ? n.manual || '' : '') + '" maxlength="2" placeholder="' + esc(n ? predikat(n.akhir) : 'pred') + '" class="' + IN + ' min-w-[36px] uppercase text-slate-500"></td>';
          return '<td class="px-2 text-center font-mono text-xs ' + (n && m.kkm && n.akhir < m.kkm ? 'text-danger font-bold' : '') + '">' + (n ? (Math.round(n.akhir * 10) / 10) + (n.predikat ? ' <span class="text-[10px] text-slate-400">' + esc(n.predikat) + '</span>' : '') : '<span class="text-slate-300">–</span>') + '</td>';
        }).join('') + '</tr>';
    }).join('');
    var th = sem.map(function (k) { return '<th class="px-2 py-2 text-center"' + (boleh ? ' colspan="2"' : '') + '>Smt ' + k + (info[k] && info[k].tahun ? '<br><span class="font-normal text-[10px] text-slate-400">' + esc(info[k].tahun) + '</span>' : '') + '</th>'; }).join('');
    var th2 = boleh ? '<tr class="text-[10px] text-slate-400"><th></th><th></th>' + sem.map(function () { return '<th class="font-normal">Nilai</th><th class="font-normal">Pred</th>'; }).join('') + '</tr>' : '';

    // ketidakhadiran per semester: input manual (kosong = otomatis dari presensi)
    var sel = function (x, k) {
      var man = x.absenManual ? x.absenManual[k] : '', oto = x.absenOtomatis ? x.absenOtomatis[k] : '';
      if (!boleh) return '<td class="text-center ' + (k === 'alfa' && Number(x.absen[k]) ? 'text-danger font-bold' : '') + '">' + (x.absen[k] === '' ? '<span class="text-slate-300">–</span>' : x.absen[k]) + '</td>';
      return '<td class="px-1 py-1"><input data-st="' + x.ke + '.' + k + '" value="' + esc(man) + '" inputmode="numeric" maxlength="3" placeholder="' + (oto === '' || oto === undefined ? '–' : oto) + '" title="' + (oto === '' || oto === undefined ? 'Belum ada presensi' : 'Kosongkan untuk memakai hitungan presensi: ' + oto) + '" class="' + IN + ' min-w-[52px]' + (tanda['s|' + x.ke + '|' + k] ? ' bi-siswa' : '') + '"></td>';
    };
    var tabelSem = '<div class="overflow-x-auto"><table class="w-full text-xs min-w-[760px]"><thead class="text-slate-500"><tr><th class="text-left px-2 py-2">Semester</th><th class="text-left px-2">Tahun pelajaran</th><th class="px-2">Sakit</th><th class="px-2">Izin</th><th class="px-2">Alpa</th><th class="px-2">Poin pelanggaran</th><th class="text-left px-2">Ekstrakurikuler</th></tr></thead><tbody>' +
      per.semester.map(function (x) {
        return '<tr class="border-t border-slate-100 dark:border-white/5"><td class="px-2 py-1.5 font-semibold whitespace-nowrap">' + esc(x.label) + '</td>' +
          '<td class="px-1 py-1">' + (boleh ? '<input data-st="' + x.ke + '.tahun" value="' + esc(x.tahun) + '" maxlength="40" placeholder="' + esc(x.tahunOtomatis || 'mis. 2026/2027 Ganjil') + '" class="w-full min-w-[140px] rounded-lg border-slate-300 dark:bg-dark-surface-2 text-xs px-2 py-1' + dariSiswa('s|' + x.ke + '|tahun') + '">' : esc(x.tahun || '-')) + '</td>' +
          sel(x, 'sakit') + sel(x, 'izin') + sel(x, 'alfa') + '<td class="text-center">' + (x.poinPelanggaran === '' ? '–' : x.poinPelanggaran || 0) + '</td>' +
          '<td class="px-2 py-1.5">' + (x.ekskul.length ? x.ekskul.map(function (e) { return esc(e.nama) + (e.predikat ? ' <b>(' + esc(e.predikat) + ')</b>' : '') + (e.kehadiran !== '-' ? ' <span class="text-slate-400">hadir ' + esc(e.kehadiran) + '</span>' : ''); }).join('<br>') : '<span class="text-slate-400">-</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    var catatan = per.semester.map(function (x) {
      return '<div class="rounded-2xl border border-slate-200 dark:border-white/10 p-3 flex flex-col gap-2"><p class="text-xs font-bold">' + esc(x.label) + ' <span class="font-normal text-slate-400">' + esc(x.tahun) + '</span></p>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Sikap / perilaku' + bintang('p|' + x.ke + '|sikap') + '</span><textarea rows="2" data-pk="' + x.ke + '.sikap" class="' + INPUT + '"' + ro + '>' + esc(x.sikap) + '</textarea></label>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Prestasi' + bintang('p|' + x.ke + '|prestasi') + '</span><textarea rows="2" data-pk="' + x.ke + '.prestasi" class="' + INPUT + '"' + ro + '>' + esc(x.prestasi) + '</textarea></label>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Catatan wali kelas' + bintang('p|' + x.ke + '|catatan') + '</span><input data-pk="' + x.ke + '.catatan" value="' + esc(x.catatanWali) + '" class="' + INPUT + '"' + ro + '></label>' +
        (x.ekskul.length ? '<div class="flex flex-wrap gap-2">' + x.ekskul.map(function (e) { return '<label class="flex items-center gap-1 text-xs">' + esc(e.nama) + ' <select data-pk="' + x.ke + '.ekskul" data-ek="' + esc(e.nama) + '" class="rounded-lg border-slate-300 dark:bg-dark-surface-2 text-xs py-1"' + ro + '><option value="">nilai</option>' + ['A', 'B', 'C', 'D'].map(function (v) { return '<option' + (v === e.predikat ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></label>'; }).join('') + '</div>' : '') +
      '</div>';
    }).join('');
    var aksiNilai = boleh ? '<div class="flex flex-wrap gap-2"><button type="button" id="bi-tpl-siswa" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">download</span>Unduh Template Excel</button>' +
      '<label class="btn-pill btn-mint text-xs cursor-pointer"><span class="material-symbols-outlined text-base">upload_file</span>Impor dari Excel<input type="file" id="bi-imp-siswa" accept=".xlsx,.xls" class="hidden"></label></div>' : '';
    return '<section class="sirfal-card overflow-hidden" data-bag="perkembangan">' +
      '<button type="button" data-toggle="perkembangan" class="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-light-surface-low/60 dark:hover:bg-white/5"><span class="font-title font-bold text-base text-slate-900 dark:text-white">5. Perkembangan Siswa & Rekap Nilai</span><span class="flex items-center gap-2">' + (jmlSiswa ? '<span class="text-[11px] font-semibold text-sky-700 dark:text-sky-300">' + jmlSiswa + ' isian dari siswa</span>' : '<span class="text-[11px] text-slate-500">diisi siswa atau Waka Kurikulum</span>') + '<span class="material-symbols-outlined text-slate-500">' + (buka ? 'expand_less' : 'expand_more') + '</span></span></button>' +
      '<div class="px-5 pb-5 flex flex-col gap-4 ' + (buka ? '' : 'hidden') + '" data-isi="perkembangan">' +
        (boleh && jmlSiswa ? '<p class="text-xs rounded-2xl bg-info-bg text-info px-4 py-3">' + jmlSiswa + ' isian di bagian ini berasal dari siswa (kotak bergaris biru). Cocokkan dengan raport sebelum <b>Verifikasi & Kunci</b>. Isian yang Anda ubah tidak dapat diubah lagi oleh siswa.</p>' : '') +
        '<div><div class="flex flex-wrap items-center justify-between gap-2 mb-2"><h4 class="font-semibold text-sm">Rekap Nilai Rapor Semester 1–6 (Nilai Akhir & Predikat)</h4>' + aksiNilai + '</div>' +
          (boleh ? '<p class="text-[11px] text-slate-500 mb-2">Isi nilai 0–100 per semester. Predikat boleh dikosongkan — otomatis A (≥90), B (≥80), C (≥70), D (&lt;70). Daftar mata pelajaran diambil dari submenu <b>Mata Pelajaran</b>.</p>' : '') +
          (per.mapel.length ? '<div class="overflow-x-auto"><table class="w-full text-xs ' + (boleh ? 'min-w-[980px]' : 'min-w-[720px]') + '"><thead class="text-slate-500"><tr><th class="text-left px-2 py-2">Mata pelajaran</th><th class="px-1">KKM</th>' + th + '</tr>' + th2 + '</thead><tbody>' + baris + '</tbody></table></div>' : '<p class="text-xs text-slate-500">Belum ada mata pelajaran. Tambahkan dulu di submenu Mata Pelajaran.</p>') + '</div>' +
        '<div><h4 class="font-semibold text-sm mb-2">Tahun Pelajaran, Ketidakhadiran, Pelanggaran & Ekstrakurikuler</h4>' + (boleh ? '<p class="text-[11px] text-slate-500 mb-2">Kolom sakit/izin/alpa yang dikosongkan memakai hitungan presensi (angka samar).</p>' : '') + tabelSem + '</div>' +
        (boleh ? '<div class="flex justify-end"><button type="button" data-simpan="nilai" class="btn-pill btn-primary text-sm"><span class="material-symbols-outlined text-base">save</span>Simpan Nilai & Data Semester</button></div>' : '') +
        '<div><h4 class="font-semibold text-sm mb-2">Catatan Sikap, Prestasi & Nilai Ekstrakurikuler' + (boleh ? '' : ' <span class="text-[11px] font-normal text-slate-400">(diisi siswa atau Waka Kurikulum)</span>') + '</h4><div class="grid grid-cols-1 lg:grid-cols-2 gap-3">' + catatan + '</div>' +
          (boleh ? '<div class="flex justify-end mt-3"><button type="button" data-simpan="perkembangan" class="btn-pill btn-primary text-sm"><span class="material-symbols-outlined text-base">save</span>Simpan Catatan Perkembangan</button></div>' : '') + '</div>' +
      '</div>' +
    '</section>';
  }

  /* ==========================================================================
   * v1.27.0 Bagian 5 diisi langsung oleh siswa: satu semester satu halaman (nyaman di HP).
   * Isian Waka Kurikulum dan hitungan presensi tampil terkunci.
   * ========================================================================== */
  function isiSiswaHtml(p) {
    var per = p.perkembangan || { semester: [], mapel: [] }, tanda = (p.data || {}).olehSiswa || {}, buka = _st.buka.perkembangan;
    var isiNilai = function (ke) { return per.mapel.filter(function (m) { return m.nilai[ke]; }).length; };
    var total = [1, 2, 3, 4, 5, 6].reduce(function (a, k) { return a + isiNilai(k); }, 0);
    if (!_st.smt) { _st.smt = 1; for (var q = 1; q <= 6; q++) if (isiNilai(q) < per.mapel.length) { _st.smt = q; break; } }
    var gembok = function (t, ket) { return '<span class="bi5-kunci" title="' + esc(ket) + '"><span class="material-symbols-outlined">lock</span>' + esc(t) + '</span>'; };
    var WK = 'Sudah diisi Waka Kurikulum';
    var panel = per.semester.map(function (x) {
      var ke = x.ke, kel = '';
      var milikWaka = function (k, v) { return v !== '' && v !== undefined && v !== null && !tanda[k]; };
      var baris = per.mapel.map(function (m) {
        var n = m.nilai[ke], k = 'n|' + m.MapelID + '|' + ke, h = '', kode = esc(m.MapelID) + '.' + ke, kunci = n && !tanda[k];
        if (m.kelompok !== kel) { kel = m.kelompok; h = '<p class="bi5-kel">' + esc(kel) + '</p>'; }
        return h + '<div class="bi5-mapel"><label' + (kunci ? '' : ' for="bi5-' + kode + '"') + '>' + esc(m.nama) + (m.kkm ? '<small>KKM ' + esc(m.kkm) + '</small>' : '') + '</label>' +
          (kunci ? gembok(String(n.akhir).replace('.', ','), WK) + '<b>' + esc(n.predikat) + '</b>'
            : '<input id="bi5-' + kode + '" data-5n="' + kode + '" value="' + (n ? String(n.akhir).replace('.', ',') : '') + '" inputmode="decimal" maxlength="6" placeholder="0–100"><b data-5p>' + (n ? esc(predikat(n.akhir)) : '–') + '</b>') + '</div>';
      }).join('');
      var kotak = function (l, isi) { return '<label class="flex flex-col gap-1"><span class="' + LABEL + '">' + l + '</span>' + isi + '</label>'; };
      var tahunKunci = milikWaka('s|' + ke + '|tahun', ((p.data.semester || {})[ke] || {}).tahun);
      var absen = ['sakit', 'izin', 'alfa'].map(function (k) {
        var man = x.absenManual ? x.absenManual[k] : '', nm = { sakit: 'Sakit', izin: 'Izin', alfa: 'Alpa' }[k] + ' (hari)';
        if (milikWaka('s|' + ke + '|' + k, man)) return kotak(nm, gembok(man, WK));
        if (x.absenOtomatis) return kotak(nm, gembok(x.absen[k], 'Dihitung dari presensi madrasah'));
        return kotak(nm, '<input data-5s="' + ke + '.' + k + '" value="' + esc(man) + '" inputmode="numeric" maxlength="3" placeholder="0" class="' + INPUT + '">');
      }).join('');
      var catat = [['sikap', 'Sikap / perilaku', x.sikap, 'Salin dari raport'], ['prestasi', 'Prestasi', x.prestasi, 'Contoh: Juara 2 lomba pidato tingkat kecamatan'], ['catatan', 'Catatan wali kelas', x.catatanWali, 'Salin dari raport']].map(function (c) {
        return milikWaka('p|' + ke + '|' + c[0], c[2]) ? kotak(c[1], '<span class="bi5-kunci teks" title="' + WK + '"><span class="material-symbols-outlined">lock</span>' + esc(c[2]) + '</span>')
          : kotak(c[1], '<textarea rows="2" maxlength="500" data-5k="' + ke + '.' + c[0] + '" placeholder="' + c[3] + '" class="' + INPUT + '">' + esc(c[2]) + '</textarea>');
      }).join('');
      var ekskul = x.ekskul.length ? '<div><p class="' + LABEL + ' mb-1">Nilai ekstrakurikuler</p><div class="flex flex-wrap gap-2">' + x.ekskul.map(function (e) {
        return '<label class="flex items-center gap-2 text-sm">' + esc(e.nama) + ' ' + (milikWaka('e|' + ke + '|' + e.nama, e.predikat) ? gembok(e.predikat, WK) : '<select data-5e="' + ke + '" data-ek="' + esc(e.nama) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"><option value="">Pilih</option>' + ['A', 'B', 'C', 'D'].map(function (v) { return '<option' + (v === e.predikat ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>') + '</label>';
      }).join('') + '</div></div>' : '';
      return '<div data-5panel="' + ke + '" class="flex flex-col gap-4' + (ke === _st.smt ? '' : ' hidden') + '">' +
        '<div class="grid grid-cols-3 sm:grid-cols-6 gap-3"><div class="col-span-3">' + kotak('Tahun pelajaran', tahunKunci ? gembok(x.tahun, WK) : '<input data-5s="' + ke + '.tahun" value="' + esc(((p.data.semester || {})[ke] || {}).tahun || '') + '" maxlength="40" placeholder="' + esc(x.tahunOtomatis || 'Contoh: 2026/2027 Ganjil') + '" class="' + INPUT + '">') + '</div>' + absen + '</div>' +
        '<div><h4 class="font-semibold text-sm">Nilai rapor semester ' + ke + '</h4><p class="text-xs text-slate-500 mb-2">Isi nilai akhir sesuai raport. Predikat muncul otomatis.</p>' + (per.mapel.length ? '<div class="bi5-daftar">' + baris + '</div>' : '<p class="text-sm text-slate-500">Daftar mata pelajaran belum tersedia. Hubungi Waka Kurikulum.</p>') + '</div>' +
        '<div class="grid grid-cols-1 lg:grid-cols-3 gap-3">' + catat + '</div>' + ekskul + '</div>';
    }).join('');
    return '<section class="sirfal-card overflow-hidden" data-bag="perkembangan">' +
      '<button type="button" data-toggle="perkembangan" class="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-light-surface-low/60 dark:hover:bg-white/5"><span class="font-title font-bold text-base text-slate-900 dark:text-white">5. Perkembangan Siswa & Rekap Nilai</span><span class="flex items-center gap-2"><span class="text-[11px] font-semibold ' + (total ? 'text-emerald-700' : 'text-amber-700') + '">' + (total ? total + ' nilai terisi' : 'belum diisi') + '</span><span class="material-symbols-outlined text-slate-500">' + (buka ? 'expand_less' : 'expand_more') + '</span></span></button>' +
      '<div class="px-5 pb-5 flex flex-col gap-4 ' + (buka ? '' : 'hidden') + '" data-isi="perkembangan">' +
        '<p class="text-sm text-slate-600 dark:text-slate-300">Pilih semester, lalu salin nilai dari raport. Semester yang belum dijalani dikosongkan saja. Isian bergembok sudah diisi madrasah.</p>' +
        '<div class="bi5-tab" role="group" aria-label="Pilih semester">' + per.semester.map(function (x) { return '<button type="button" data-5tab="' + x.ke + '" aria-pressed="' + (x.ke === _st.smt) + '">Semester ' + x.ke + '<small>' + isiNilai(x.ke) + '/' + per.mapel.length + ' nilai</small></button>'; }).join('') + '</div>' +
        panel + '<div class="flex justify-end"><button type="button" data-simpan="lima" class="btn-pill btn-primary text-sm"><span class="material-symbols-outlined text-base">save</span>Simpan Perkembangan & Nilai</button></div>' +
      '</div></section>';
  }
  function pasangIsianSiswa(body) {
    var tab = body.querySelectorAll('[data-5tab]'); if (!tab.length) return;
    tab.forEach(function (b) {
      b.onclick = function () {
        _st.smt = Number(b.getAttribute('data-5tab'));
        tab.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        body.querySelectorAll('[data-5panel]').forEach(function (x) { x.classList.toggle('hidden', Number(x.getAttribute('data-5panel')) !== _st.smt); });
      };
    });
    body.querySelectorAll('[data-5n],[data-5s],[data-5k],[data-5e]').forEach(function (el) {
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () {
        el.setAttribute('data-ubah', '1');
        if (!el.hasAttribute('data-5n')) return;
        var v = angka(el.value), salah = v !== '' && !(Number(v) >= 0 && Number(v) <= 100);
        el.classList.toggle('salah', salah); el.parentNode.querySelector('[data-5p]').textContent = v === '' ? '–' : salah ? '!' : predikat(v);
      });
    });
  }
  /** Hanya isian yang diubah yang dikirim */
  function ambilIsianSiswa(body) {
    var o = { nilai: {}, semester: {}, perkembangan: {} }, n = 0;
    body.querySelectorAll('[data-ubah]').forEach(function (el) {
      var k = el.getAttribute('data-5n') || el.getAttribute('data-5s') || el.getAttribute('data-5k') || el.getAttribute('data-5e'), i = k.lastIndexOf('.'), a = k.slice(0, i), b = k.slice(i + 1); n++;
      if (el.hasAttribute('data-5n')) { o.nilai[a] = o.nilai[a] || {}; o.nilai[a][b] = { n: angka(el.value), p: '' }; }
      else if (el.hasAttribute('data-5s')) { o.semester[a] = o.semester[a] || {}; o.semester[a][b] = el.value.trim(); }
      else if (el.hasAttribute('data-5k')) { o.perkembangan[a] = o.perkembangan[a] || {}; o.perkembangan[a][b] = el.value; }
      else { o.perkembangan[k] = o.perkembangan[k] || {}; (o.perkembangan[k].ekskul = o.perkembangan[k].ekskul || {})[el.getAttribute('data-ek')] = el.value; }
    });
    if (!n) return null;
    Object.keys(o).forEach(function (k) { if (!Object.keys(o[k]).length) delete o[k]; });
    return o;
  }

  /** Kumpulkan isian grid nilai & semester dari form */
  function ambilNilaiForm(body) {
    var nilai = {}, semester = {};
    body.querySelectorAll('[data-nv]').forEach(function (el) {
      var k = el.getAttribute('data-nv'), i = k.lastIndexOf('.'), id = k.slice(0, i), ke = k.slice(i + 1);
      var pe = body.querySelector('[data-np="' + k.replace(/"/g, '\\"') + '"]');
      nilai[id] = nilai[id] || {}; nilai[id][ke] = { n: angka(el.value), p: pe ? pe.value.trim().toUpperCase() : '' };
    });
    body.querySelectorAll('[data-st]').forEach(function (el) {
      var b = el.getAttribute('data-st').split('.'); semester[b[0]] = semester[b[0]] || {}; semester[b[0]][b[1]] = el.value.trim();
    });
    return { nilai: nilai, semester: semester };
  }

  function bacaExcel(file) {
    return new Promise(function (ok, gagal) {
      if (!global.XLSX) { MuatLib.xlsx(); gagal(new Error('Library Excel sedang dimuat, coba sesaat lagi.')); return; }
      var fr = new FileReader();
      fr.onload = function (ev) { try { ok(XLSX.read(new Uint8Array(ev.target.result), { type: 'array' })); } catch (e) { gagal(new Error('Berkas Excel tidak dapat dibaca.')); } };
      fr.onerror = function () { gagal(new Error('Berkas gagal dibaca.')); };
      fr.readAsArrayBuffer(file);
    });
  }
  function simpanWb(sheets, nama) {
    var wb = XLSX.utils.book_new();
    sheets.forEach(function (sh) { var ws = XLSX.utils.aoa_to_sheet(sh.aoa); if (sh.cols) ws['!cols'] = sh.cols; XLSX.utils.book_append_sheet(wb, ws, sh.nama); });
    XLSX.writeFile(wb, nama + '.xlsx');
  }
  function petunjuk(baris) { return { nama: 'PETUNJUK', aoa: baris.map(function (b) { return [b]; }), cols: [{ wch: 110 }] }; }
  var namaFile = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };

  /** Template nilai PER SISWA: baris = mapel, kolom = Smt1..6 Nilai & Predikat */
  function templateSiswa(p) {
    if (!global.XLSX) { MuatLib.xlsx(); UI.toast('Library Excel sedang dimuat, coba sesaat lagi.', 'warning'); return; }
    var per = p.perkembangan, s = p.siswa, sem = [1, 2, 3, 4, 5, 6];
    var head = ['Kode (jangan diubah)', 'Mata Pelajaran', 'Kelompok', 'KKM'];
    sem.forEach(function (k) { head.push('Smt ' + k + ' Nilai', 'Smt ' + k + ' Predikat'); });
    var aoa = [head].concat(per.mapel.map(function (m) {
      var r = [m.MapelID, m.nama, m.kelompok, m.kkm || ''];
      sem.forEach(function (k) { var n = m.nilai[k]; r.push(n ? n.akhir : '', n ? n.manual || '' : ''); });
      return r;
    }));
    var aoa2 = [['Semester', 'Tahun Pelajaran', 'Sakit', 'Izin', 'Alpa']].concat(per.semester.map(function (x) { return [x.ke, x.tahun || '', x.absenManual ? x.absenManual.sakit : '', x.absenManual ? x.absenManual.izin : '', x.absenManual ? x.absenManual.alfa : '']; }));
    simpanWb([
      { nama: 'NILAI', aoa: aoa, cols: [{ wch: 16 }, { wch: 30 }, { wch: 22 }, { wch: 6 }].concat(sem.map(function () { return [{ wch: 11 }, { wch: 13 }]; }).reduce(function (a, b) { return a.concat(b); }, [])) },
      { nama: 'SEMESTER', aoa: aoa2, cols: [{ wch: 10 }, { wch: 24 }, { wch: 8 }, { wch: 8 }, { wch: 8 }] },
      petunjuk(['TEMPLATE NILAI BUKU INDUK — ' + s.NamaLengkap + ' (NIS ' + (s.NIS || '-') + ')', '',
        '1. Sheet NILAI: isi nilai akhir 0–100 per semester (boleh desimal, mis. 85.5). Kolom predikat boleh dikosongkan — otomatis A (≥90), B (≥80), C (≥70), D (<70).',
        '2. Jangan mengubah kolom "Kode" — dipakai untuk mencocokkan mata pelajaran. Mata pelajaran berasal dari submenu Mata Pelajaran.',
        '3. Sheet SEMESTER: tahun pelajaran (mis. 2026/2027 Ganjil) dan jumlah hari sakit/izin/alpa. Kosongkan sakit/izin/alpa untuk memakai hitungan presensi.',
        '4. Sel kosong pada sheet NILAI akan MENGHAPUS nilai semester itu saat diimpor. Hapus kolom semester yang tidak ingin diubah bila perlu.',
        '5. Simpan, lalu buka Buku Induk siswa → bagian 5 → Impor dari Excel.'])
    ], 'template-nilai-buku-induk-' + (s.NIS || s.SiswaID) + '-' + namaFile(s.NamaLengkap));
  }

  /** Baca template per siswa → { nilai, semester } untuk bukuInduk.simpan */
  function parseTemplateSiswa(wb, p) {
    var ws = wb.Sheets.NILAI || wb.Sheets[wb.SheetNames[0]];
    var rows = XLSX.utils.sheet_to_json(ws, { raw: false, defval: null });
    var byNama = {}; p.perkembangan.mapel.forEach(function (m) { byNama[String(m.nama).toLowerCase().trim()] = m.MapelID; });
    var ids = {}; p.perkembangan.mapel.forEach(function (m) { ids[m.MapelID] = 1; });
    var nilai = {}, tak = [];
    rows.forEach(function (r) {
      var kode = String(r['Kode (jangan diubah)'] || r.Kode || '').trim(), nama = String(r['Mata Pelajaran'] || '').trim();
      var id = ids[kode] ? kode : byNama[nama.toLowerCase()];
      if (!id) { if (kode || nama) tak.push(nama || kode); return; }
      for (var k = 1; k <= 6; k++) {
        if (!(('Smt ' + k + ' Nilai') in r)) continue;   // kolom dihapus → semester itu tidak diubah
        nilai[id] = nilai[id] || {};
        nilai[id][k] = { n: angka(r['Smt ' + k + ' Nilai']), p: String(r['Smt ' + k + ' Predikat'] || '').trim().toUpperCase() };
      }
    });
    var semester = {};
    if (wb.Sheets.SEMESTER) XLSX.utils.sheet_to_json(wb.Sheets.SEMESTER, { raw: false, defval: '' }).forEach(function (r) {
      var ke = String(r.Semester).trim(); if (!/^[1-6]$/.test(ke)) return;
      semester[ke] = { tahun: String(r['Tahun Pelajaran'] || '').trim(), sakit: String(r.Sakit).trim(), izin: String(r.Izin).trim(), alfa: String(r.Alpa).trim() };
    });
    return { nilai: nilai, semester: semester, tak: tak };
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
              '<div class="flex flex-wrap gap-2">' + (d.hak.kelola ? '<button type="button" id="bi-nilai-kelas" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">table_view</span>Nilai Kelas (Template / Impor Excel)</button>' : '') + '<button type="button" id="bi-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="bi-pdf-kelas" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">picture_as_pdf</span>Cetak PDF (tersaring)</button></div>' +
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
      var bnk = document.getElementById('bi-nilai-kelas');
      if (bnk) bnk.onclick = function () { modalNilaiKelas(d.kelas, function () { daftar(body, main, aktif); }); };
      document.getElementById('bi-xlsx').onclick = function () {
        Exporter.exportExcel('daftar-buku-induk', 'Buku Induk', tersaring().map(function (r) { return Object.assign({ persen: r.Kelengkapan + '%' }, r); }), [
          { key: 'NIS', label: 'NIS' }, { key: 'NISN', label: 'NISN' }, { key: 'NamaLengkap', label: 'Nama' }, { key: 'NamaKelas', label: 'Kelas' },
          { key: 'persen', label: 'Kelengkapan' }, { key: 'JumlahKurang', label: 'Isian Kosong' }, { key: 'Status', label: 'Status' }, { key: 'Keadaan', label: 'Keadaan' }, { key: 'DiperbaruiPada', label: 'Diperbarui' }
        ]);
      };
      tabel();
    });
  }

  /* ------------------- Nilai per kelas per semester (Template & Impor Excel) ------------------- */
  function modalNilaiKelas(kelas, selesai) {
    var opsiKelas = kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '"' + (k.KelasID === _st.kelas ? ' selected' : '') + '>' + esc(k.NamaKelas) + '</option>'; }).join('');
    UI.openModal('Nilai Buku Induk per Kelas',
      '<div class="flex flex-col gap-3" id="nk-box">' +
        '<p class="text-xs text-slate-500">Unduh template berisi daftar siswa (baris) dan mata pelajaran dari submenu Mata Pelajaran (kolom) untuk satu semester, isi nilainya di Excel, lalu impor kembali. Nilai semester lain tidak berubah.</p>' +
        '<div class="grid grid-cols-2 gap-3">' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Kelas</span><select id="nk-kelas" class="' + INPUT + '"><option value="">— pilih —</option>' + opsiKelas + '</select></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Semester buku induk</span><select id="nk-ke" class="' + INPUT + '">' + [1, 2, 3, 4, 5, 6].map(function (k) { return '<option value="' + k + '">Semester ' + k + ' (kelas ' + ['X', 'X', 'XI', 'XI', 'XII', 'XII'][k - 1] + ' ' + (k % 2 ? 'ganjil' : 'genap') + ')</option>'; }).join('') + '</select></label>' +
        '</div>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Tahun pelajaran (opsional)</span><input id="nk-tahun" maxlength="40" placeholder="mis. 2026/2027 Ganjil" class="' + INPUT + '"></label>' +
        '<div class="flex flex-wrap gap-2"><button type="button" id="nk-tpl" class="btn-pill btn-outline text-sm"><span class="material-symbols-outlined text-base">download</span>Unduh Template Excel</button>' +
          '<label class="btn-pill btn-primary text-sm cursor-pointer"><span class="material-symbols-outlined text-base">upload_file</span>Impor Excel<input type="file" id="nk-file" accept=".xlsx,.xls" class="hidden"></label></div>' +
        '<div id="nk-hasil"></div>' +
      '</div>');
    var pilih = function () {
      var kelasId = document.getElementById('nk-kelas').value, ke = document.getElementById('nk-ke').value;
      if (!kelasId) { UI.toast('Pilih kelas terlebih dahulu.', 'warning'); return null; }
      return { kelasId: kelasId, ke: ke, tahun: document.getElementById('nk-tahun').value.trim() };
    };
    document.getElementById('nk-tpl').onclick = function () {
      var q = pilih(); if (!q) return;
      if (!global.XLSX) { MuatLib.xlsx(); UI.toast('Library Excel sedang dimuat, coba sesaat lagi.', 'warning'); return; }
      UI.withBusy(this, async function () {
        var res = await API.call('bukuInduk.nilaiKelas', { kelasId: q.kelasId, ke: q.ke }, { force: true });
        if (!res.success) { UI.toast(res.message, 'error'); return; }
        var d = res.data, head = ['NIS', 'NISN', 'Nama Siswa'];
        d.mapel.forEach(function (m) { head.push(m.nama + ' [' + m.MapelID + ']'); });
        head.push('Sakit', 'Izin', 'Alpa');
        var tahun = q.tahun || (d.siswa.filter(function (x) { return x.tahun; })[0] || {}).tahun || '';
        var aoa = [head].concat(d.siswa.map(function (x) {
          return [x.NIS, x.NISN, x.NamaLengkap].concat(d.mapel.map(function (m) { return x.nilai[m.MapelID] ? Number(x.nilai[m.MapelID].n) || x.nilai[m.MapelID].n : ''; })).concat([x.sakit, x.izin, x.alfa]);
        }));
        simpanWb([
          { nama: 'NILAI', aoa: aoa, cols: [{ wch: 10 }, { wch: 12 }, { wch: 28 }].concat(d.mapel.map(function (m) { return { wch: Math.max(10, Math.min(24, m.nama.length + 4)) }; })).concat([{ wch: 7 }, { wch: 7 }, { wch: 7 }]) },
          { nama: 'INFO', aoa: [['Kelas', d.kelas.NamaKelas], ['KelasID', d.kelas.KelasID], ['Semester', d.ke], ['Tahun Pelajaran', tahun]], cols: [{ wch: 18 }, { wch: 28 }] },
          petunjuk(['TEMPLATE NILAI BUKU INDUK — Kelas ' + d.kelas.NamaKelas + ' — Semester ' + d.ke, '',
            '1. Sheet NILAI: satu baris per siswa, satu kolom per mata pelajaran (dari submenu Mata Pelajaran). Isi nilai akhir 0–100 (boleh desimal).',
            '2. Predikat dihitung otomatis: A (≥90), B (≥80), C (≥70), D (<70). Predikat lain dapat diubah per siswa di menu Buku Induk.',
            '3. Jangan mengubah kolom NIS dan judul kolom mata pelajaran (kode di dalam [ ] dipakai untuk mencocokkan).',
            '4. Sel nilai yang kosong DIABAIKAN (nilai lama tidak terhapus). Kolom Sakit/Izin/Alpa = jumlah hari pada semester ini.',
            '5. Sheet INFO: semester & tahun pelajaran yang akan diisikan. Bila berbeda dengan pilihan di aplikasi, yang dipakai adalah pilihan di aplikasi.',
            '6. Simpan, lalu buka Buku Induk → Daftar → Nilai Kelas → Impor Excel.'])
        ], 'template-nilai-buku-induk-' + namaFile(d.kelas.NamaKelas) + '-semester-' + d.ke);
      });
    };
    var inp = document.getElementById('nk-file');
    inp.onchange = async function () {
      var f = inp.files[0]; inp.value = ''; if (!f) return;
      var hasilEl = document.getElementById('nk-hasil');
      try {
        var wb = await bacaExcel(f);
        var info = {};
        if (wb.Sheets.INFO) XLSX.utils.sheet_to_json(wb.Sheets.INFO, { header: 1, raw: false, defval: '' }).forEach(function (r) { info[String(r[0]).trim()] = String(r[1] || '').trim(); });
        if (!document.getElementById('nk-kelas').value && info.KelasID) document.getElementById('nk-kelas').value = info.KelasID;
        if (!document.getElementById('nk-tahun').value && info['Tahun Pelajaran']) document.getElementById('nk-tahun').value = info['Tahun Pelajaran'];
        var q = pilih(); if (!q) return;
        if (info.Semester && String(info.Semester) !== String(q.ke) && !confirm('Template ini untuk Semester ' + info.Semester + ', tetapi pilihan di aplikasi Semester ' + q.ke + '.\n\nLanjut mengisi Semester ' + q.ke + '?')) return;
        var cek = await API.call('bukuInduk.nilaiKelas', { kelasId: q.kelasId, ke: q.ke }, { force: true });
        if (!cek.success) { UI.toast(cek.message, 'error'); return; }
        var byNama = {}, ids = {};
        cek.data.mapel.forEach(function (m) { byNama[String(m.nama).toLowerCase().trim()] = m.MapelID; ids[m.MapelID] = 1; });
        var rows = XLSX.utils.sheet_to_json(wb.Sheets.NILAI || wb.Sheets[wb.SheetNames[0]], { raw: false, defval: '' });
        if (!rows.length) { UI.toast('Sheet NILAI kosong.', 'warning'); return; }
        var kolMapel = {}, tak = [];
        Object.keys(rows[0]).forEach(function (h) {
          if (/^(NIS|NISN|Nama Siswa|Sakit|Izin|Alpa|No)$/i.test(h.trim())) return;
          var m = /\[([^\]]+)\]\s*$/.exec(h), id = m && ids[m[1].trim()] ? m[1].trim() : byNama[h.replace(/\[[^\]]*\]\s*$/, '').trim().toLowerCase()];
          if (id) kolMapel[h] = id; else tak.push(h);
        });
        var baris = rows.filter(function (r) { return String(r.NIS || r.NISN || '').trim(); }).map(function (r) {
          var nilai = {}; Object.keys(kolMapel).forEach(function (h) { var v = angka(r[h]); if (v !== '') nilai[kolMapel[h]] = v; });
          return { NIS: String(r.NIS || '').trim(), NISN: String(r.NISN || '').trim(), nilai: nilai, sakit: String(r.Sakit || '').trim(), izin: String(r.Izin || '').trim(), alfa: String(r.Alpa || '').trim() };
        });
        if (!baris.length) { UI.toast('Tidak ada baris siswa (kolom NIS kosong).', 'warning'); return; }
        var jmlNilai = baris.reduce(function (a, b) { return a + Object.keys(b.nilai).length; }, 0);
        if (!confirm('Impor Semester ' + q.ke + (q.tahun ? ' (' + q.tahun + ')' : '') + ': ' + baris.length + ' siswa, ' + jmlNilai + ' nilai, ' + Object.keys(kolMapel).length + ' mata pelajaran?' + (tak.length ? '\n\nKolom tidak dikenal (dilewati): ' + tak.slice(0, 5).join(', ') : ''))) return;
        hasilEl.innerHTML = '<p class="text-xs text-slate-500">Mengimpor...</p>';
        var res = await API.call('bukuInduk.imporNilai', { ke: q.ke, tahun: q.tahun, baris: baris });
        UI.toast(res.message, res.success ? 'success' : 'error');
        hasilEl.innerHTML = res.success ? '<div class="rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 p-3 text-xs"><b class="text-emerald-700">' + esc(res.message) + '</b>' +
          (res.data.gagal.length ? '<ul class="list-disc pl-5 mt-1 text-amber-700">' + res.data.gagal.slice(0, 15).map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul>' : '') + '</div>' : '<p class="text-xs text-danger">' + esc(res.message) + '</p>';
        if (res.success && selesai) selesai();
      } catch (e) { UI.toast(e.message, 'error'); hasilEl.innerHTML = ''; }
    };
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
        Exporter.pdfResmi({ tempatTtd: 'kecamatan', judul: 'Rekapitulasi Kelengkapan Buku Induk Siswa', sub: t.jumlah + ' siswa • ' + t.sudahLengkap + ' lengkap • ' + t.terverifikasi + ' terverifikasi • rata-rata ' + t.rataKelengkapan + '%', kolom: [{ key: 'no', label: 'No', align: 'center', w: 10 }].concat(kol), rows: baris, namaFile: 'rekap-buku-induk',
          foot: { NamaKelas: 'Jumlah', jumlah: t.jumlah, belum: t.belum, draf: t.draf, lengkap: t.lengkap, terverifikasi: t.terverifikasi, persen: t.rataKelengkapan + '%' } });
      };
    });
  }

  global.BukuIndukView = { render: render };
})(window);
