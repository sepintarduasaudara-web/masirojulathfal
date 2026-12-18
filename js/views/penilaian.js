/**
 * penilaian.js — v1.11 Penilaian Kepribadian (bintang 1–5)
 *  - Penilaian Siswa  : guru menilai siswa per kelas; siswa/ortu melihat hasilnya
 *  - Penilaian Guru   : siswa menilai guru (anonim); guru melihat hasil untuk dirinya
 *  - Penilaian Sekolah: guru & siswa menilai madrasah
 *  - Grafik & Rekapitulasi: pimpinan
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var _st = { kelasId: '', rekapJenis: 'SISWA', rekapPeriode: '', rekapKelas: '' };
  var LABEL_BINTANG = ['', 'Kurang', 'Cukup', 'Baik', 'Sangat Baik', 'Istimewa'];
  var JUDUL = { siswa: 'Penilaian Kepribadian Siswa', guru: 'Penilaian Guru oleh Siswa', sekolah: 'Penilaian Sekolah' };

  function bintangStatis(n, ukuran) {
    var s = '';
    for (var i = 1; i <= 5; i++) {
      var penuh = n >= i - 0.25, setengah = !penuh && n >= i - 0.75;
      s += '<span class="material-symbols-outlined ' + (ukuran || 'text-base') + ' ' + (penuh || setengah ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600') + '" style="font-variation-settings:\'FILL\' ' + (penuh ? 1 : 0) + '">' + (setengah ? 'star_half' : 'star') + '</span>';
    }
    return '<span class="inline-flex items-center">' + s + '</span>';
  }
  /** Baris input bintang 1–5 untuk satu aspek */
  function inputBintang(target, aspek, nilai) {
    var s = '<span class="inline-flex items-center" data-bintang data-t="' + esc(target) + '" data-a="' + esc(aspek) + '" data-v="' + (nilai || 0) + '">';
    for (var i = 1; i <= 5; i++) s += '<button type="button" data-n="' + i + '" class="p-0.5 leading-none" aria-label="' + i + ' bintang" title="' + LABEL_BINTANG[i] + '"><span class="material-symbols-outlined text-[26px] ' + (i <= nilai ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600') + '" style="font-variation-settings:\'FILL\' ' + (i <= nilai ? 1 : 0) + '">star</span></button>';
    return s + '</span>';
  }
  function warnaiBintang(el, v) {
    el.setAttribute('data-v', v);
    el.querySelectorAll('[data-n]').forEach(function (b) {
      var on = Number(b.getAttribute('data-n')) <= v, ic = b.firstChild;
      ic.classList.toggle('text-amber-400', on); ic.classList.toggle('text-slate-300', !on); ic.classList.toggle('dark:text-slate-600', !on);
      ic.style.fontVariationSettings = "'FILL' " + (on ? 1 : 0);
    });
  }

  function render(main, sub) {
    var tabs = Auth.subTabs('penilaian');
    var aktif = tabs.some(function (t) { return t.id === sub; }) ? sub : (tabs[0] || {}).id;
    main.innerHTML = '<div class="flex flex-col gap-5 view-enter"><div id="pn-body"><div class="sirfal-card p-6 text-sm text-slate-500">Memuat penilaian...</div></div></div>';
    var body = document.getElementById('pn-body');
    if (aktif === 'rekap') return rekap(body);
    var jenis = aktif === 'guru' ? 'GURU' : aktif === 'sekolah' ? 'SEKOLAH' : 'SISWA';
    API.call('penilaian.data', { jenis: jenis, kelasId: jenis === 'SISWA' ? (_st.kelasId || undefined) : undefined }).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</div>'; return; }
      var d = res.data;
      var ulang = function () { render(main, aktif); };
      if (d.mode === 'hasil') hasil(body, d, aktif); else formNilai(body, d, aktif, ulang);
    });
  }

  /* ---------------- Form menilai (guru→siswa, siswa→guru, guru/siswa→sekolah) ---------------- */
  function formNilai(body, d, aktif, ulang) {
    var target = d.target || [];
    var sudah = target.filter(function (t) { var m = (d.milikSaya || {})[t.id]; return m && d.aspek.every(function (a) { return m.skor[a]; }); }).length;
    var pengantar = d.jenis === 'SISWA' ? 'Beri bintang 1–5 untuk setiap aspek kepribadian siswa. Siswa yang belum lengkap aspeknya tidak ikut disimpan.'
      : d.jenis === 'GURU' ? 'Penilaianmu bersifat <b>anonim</b> — guru hanya melihat rata-rata dan komentar tanpa nama. Nilailah dengan jujur dan sopan.'
      : 'Bantu madrasah menjadi lebih baik. Penilaian bersifat anonim.';
    body.innerHTML =
      '<div class="flex flex-col gap-4">' +
        '<div class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-end justify-between gap-3"><div><h2 class="font-title font-bold text-lg">' + JUDUL[aktif] + '</h2><p class="text-xs text-slate-500">Periode <b>' + esc(d.periode) + '</b> • ' + pengantar + '</p></div>' +
            (d.jenis === 'SISWA' ? '<select id="pn-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm px-4">' + (d.kelas || []).map(function (k) { return '<option value="' + esc(k.KelasID) + '"' + (k.KelasID === d.kelasId ? ' selected' : '') + '>' + esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' : '') +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-3 text-xs text-slate-500"><span>' + sudah + ' dari ' + target.length + ' sudah dinilai</span>' +
            '<div class="flex-1 min-w-[120px] h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden"><div class="h-full bg-amber-400" style="width:' + (target.length ? Math.round(sudah / target.length * 100) : 0) + '%"></div></div>' +
            '<span class="hidden sm:inline">★1 Kurang • ★2 Cukup • ★3 Baik • ★4 Sangat Baik • ★5 Istimewa</span></div>' +
        '</div>' +
        '<div id="pn-list" class="grid grid-cols-1 ' + (target.length > 1 ? 'lg:grid-cols-2' : '') + ' gap-4"></div>' +
        (target.length ? '<div class="sticky bottom-20 lg:bottom-4 z-10 flex justify-end"><button type="button" id="pn-simpan" class="btn-pill btn-primary text-sm shadow-lg"><span class="material-symbols-outlined text-base">save</span>Simpan Penilaian</button></div>' : '') +
      '</div>';
    var ks = document.getElementById('pn-kelas');
    if (ks) ks.onchange = function () { _st.kelasId = ks.value; ulang(); };
    var list = document.getElementById('pn-list');
    list.innerHTML = target.map(function (t) {
      var m = (d.milikSaya || {})[t.id] || { skor: {}, komentar: '' };
      var lengkap = d.aspek.every(function (a) { return m.skor[a]; });
      return '<article class="sirfal-card p-4 flex flex-col gap-2" data-kartu="' + esc(t.id) + '">' +
        '<div class="flex items-start justify-between gap-2"><div><p class="font-title font-bold text-sm text-slate-900 dark:text-white">' + esc(t.nama) + '</p><p class="text-[11px] text-slate-500">' + esc(t.sub || '') + '</p></div>' +
          '<div class="flex items-center gap-1.5">' + (lengkap ? '<span class="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-0.5" data-status><span class="material-symbols-outlined text-base">check_circle</span>Sudah</span>' : '<span class="text-[11px] text-slate-400" data-status>Belum</span>') +
          '<select data-semua="' + esc(t.id) + '" class="rounded-full border-slate-200 dark:bg-dark-surface-2 text-[11px] py-1 pl-2 pr-6" title="Isi semua aspek sekaligus"><option value="">Isi semua…</option><option value="5">★★★★★</option><option value="4">★★★★</option><option value="3">★★★</option><option value="2">★★</option><option value="1">★</option></select></div></div>' +
        '<div class="flex flex-col divide-y divide-slate-100 dark:divide-white/5">' + d.aspek.map(function (a) {
          return '<div class="flex flex-wrap items-center justify-between gap-x-3 py-1"><span class="text-xs text-slate-700 dark:text-slate-200">' + esc(a) + '</span>' + inputBintang(t.id, a, m.skor[a] || 0) + '</div>';
        }).join('') + '</div>' +
        '<input data-komentar="' + esc(t.id) + '" value="' + esc(m.komentar || '') + '" maxlength="300" placeholder="' + (d.jenis === 'SISWA' ? 'Catatan untuk siswa (opsional)' : 'Saran / komentar (opsional, anonim)') + '" class="w-full rounded-xl border-slate-200 dark:border-white/10 dark:bg-dark-surface-2 text-xs">' +
      '</article>';
    }).join('') || '<div class="sirfal-card p-8 text-center text-sm text-slate-500">Tidak ada yang perlu dinilai.</div>';
    var ubah = {};
    list.querySelectorAll('[data-bintang]').forEach(function (el) {
      el.querySelectorAll('[data-n]').forEach(function (b) {
        b.onclick = function () { warnaiBintang(el, Number(b.getAttribute('data-n'))); ubah[el.getAttribute('data-t')] = true; };
      });
    });
    list.querySelectorAll('[data-semua]').forEach(function (s) {
      s.onchange = function () {
        var v = Number(s.value); if (!v) return;
        var id = s.getAttribute('data-semua');
        list.querySelectorAll('[data-bintang][data-t="' + CSS.escape(id) + '"]').forEach(function (el) { warnaiBintang(el, v); });
        ubah[id] = true; s.value = '';
      };
    });
    list.querySelectorAll('[data-komentar]').forEach(function (i) { i.oninput = function () { ubah[i.getAttribute('data-komentar')] = true; }; });
    var tombol = document.getElementById('pn-simpan');
    if (!tombol) return;
    tombol.onclick = function () {
      var items = [], belum = [];
      Object.keys(ubah).forEach(function (id) {
        var skor = {}, kurang = false;
        list.querySelectorAll('[data-bintang][data-t="' + CSS.escape(id) + '"]').forEach(function (el) { var v = Number(el.getAttribute('data-v')); if (v) skor[el.getAttribute('data-a')] = v; else kurang = true; });
        var t = target.filter(function (x) { return x.id === id; })[0];
        if (kurang) { belum.push(t ? t.nama : id); return; }
        var km = list.querySelector('[data-komentar="' + CSS.escape(id) + '"]');
        items.push({ TargetID: id, skor: skor, komentar: km ? km.value : '' });
      });
      if (!items.length) { UI.toast(belum.length ? 'Lengkapi semua aspek untuk: ' + belum.slice(0, 3).join(', ') + (belum.length > 3 ? ' …' : '') : 'Belum ada penilaian yang diubah.', 'warning'); return; }
      UI.withBusy(tombol, async function () {
        var res = await API.call('penilaian.simpan', { jenis: d.jenis, items: items });
        UI.toast(res.message + (belum.length ? ' (' + belum.length + ' belum lengkap, tidak disimpan)' : ''), res.success ? 'success' : 'error');
        if (res.success) ulang();
      });
    };
  }

  /* ---------------- Hasil (siswa/ortu: kepribadian saya; guru: hasil dari siswa) ---------------- */
  function hasil(body, d, aktif) {
    var h = d.hasilSaya || { perAspek: [], rata: 0, penilai: 0, catatan: [] };
    var judul = d.jenis === 'SISWA' ? 'Hasil Penilaian Kepribadian' + (h.nama ? ' — ' + h.nama : '') : 'Penilaian Siswa untuk Saya';
    body.innerHTML =
      '<div class="grid grid-cols-1 xl:grid-cols-12 gap-5">' +
        '<div class="xl:col-span-4 sirfal-card p-6 flex flex-col items-center text-center gap-2">' +
          '<p class="text-xs text-slate-500">' + esc(judul) + '</p><p class="text-xs text-slate-400">Periode ' + esc(d.periode) + '</p>' +
          '<p class="font-display font-bold text-5xl text-slate-900 dark:text-white mt-2">' + (h.rata ? h.rata.toFixed(2).replace('.', ',') : '–') + '</p>' + bintangStatis(h.rata, 'text-3xl') +
          '<p class="font-semibold text-sm text-light-primary">' + esc(h.predikat || '-') + '</p>' +
          '<p class="text-xs text-slate-500">dari ' + h.penilai + ' ' + (d.jenis === 'SISWA' ? 'guru' : 'siswa') + (d.jenis === 'GURU' ? ' (anonim)' : '') + '</p>' +
        '</div>' +
        '<div class="xl:col-span-8 sirfal-card p-6 flex flex-col gap-4"><h3 class="font-title font-bold text-base">Nilai per Aspek</h3>' +
          (h.penilai ? '<div class="flex flex-col gap-3">' + h.perAspek.map(function (x) {
            return '<div class="flex flex-col gap-1"><div class="flex items-center justify-between text-sm"><span class="font-semibold text-slate-700 dark:text-slate-200">' + esc(x.aspek) + '</span><span class="flex items-center gap-2">' + bintangStatis(x.rata) + '<b class="font-mono text-xs w-8 text-right">' + (x.rata ? x.rata.toFixed(1) : '-') + '</b></span></div>' +
              '<div class="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden"><div class="h-full rounded-full bg-amber-400" style="width:' + (x.rata / 5 * 100) + '%"></div></div></div>';
          }).join('') + '</div>' : '<p class="text-sm text-slate-500">Belum ada penilaian pada periode ini.</p>') +
          (h.catatan && h.catatan.length ? '<h4 class="font-semibold text-sm mt-2">Catatan & Saran' + (d.jenis === 'GURU' ? ' (anonim)' : '') + '</h4><div class="flex flex-col gap-2">' + h.catatan.map(function (c) { return '<p class="text-xs rounded-xl bg-light-surface-low dark:bg-dark-surface-2 p-3">“' + esc(c) + '”</p>'; }).join('') + '</div>' : '') +
        '</div>' +
      '</div>';
  }

  /* ---------------- Grafik & Rekapitulasi (pimpinan) ---------------- */
  function rekap(body) {
    API.call('penilaian.rekap', { jenis: _st.rekapJenis, periode: _st.rekapPeriode || undefined, kelasId: _st.rekapKelas || undefined }).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</div>'; return; }
      var d = res.data, u = d.umum;
      var ulang = function () { rekap(body); };
      var jenisTab = [['SISWA', 'Kepribadian Siswa', 'face'], ['GURU', 'Guru (oleh Siswa)', 'co_present'], ['SEKOLAH', 'Sekolah (oleh Guru & Siswa)', 'apartment']];
      var labelTarget = d.jenis === 'SISWA' ? 'Siswa' : d.jenis === 'GURU' ? 'Guru' : 'Sekolah';
      body.innerHTML =
        '<div class="flex flex-col gap-5">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div class="flex gap-1.5 overflow-x-auto">' + jenisTab.map(function (t) { return '<button type="button" data-rj="' + t[0] + '" class="btn-pill text-xs whitespace-nowrap ' + (t[0] === d.jenis ? 'btn-primary' : 'btn-outline') + '"><span class="material-symbols-outlined text-base">' + t[2] + '</span>' + t[1] + '</button>'; }).join('') + '</div>' +
            '<div class="flex gap-2"><select id="rp-periode" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4">' + d.daftarPeriode.map(function (p) { return '<option' + (p === d.periode ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select>' +
              (d.jenis === 'SISWA' ? '<select id="rp-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"><option value="">Semua kelas</option>' + d.kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '"' + (k.KelasID === _st.rekapKelas ? ' selected' : '') + '>' + esc(k.NamaKelas) + '</option>'; }).join('') + '</select>' : '') + '</div>' +
          '</div>' +
          '<div class="grid grid-cols-2 md:grid-cols-4 gap-3">' +
            '<div class="sirfal-card p-4"><p class="text-xs text-slate-500">Rata-rata</p><p class="font-title font-bold text-2xl">' + (u.rata ? u.rata.toFixed(2).replace('.', ',') : '–') + '</p>' + bintangStatis(u.rata) + '</div>' +
            '<div class="sirfal-card p-4"><p class="text-xs text-slate-500">Predikat</p><p class="font-title font-bold text-lg text-light-primary mt-1">' + esc(u.predikat) + '</p></div>' +
            '<div class="sirfal-card p-4"><p class="text-xs text-slate-500">Jumlah penilaian</p><p class="font-title font-bold text-2xl">' + u.jumlahPenilaian + '</p></div>' +
            '<div class="sirfal-card p-4"><p class="text-xs text-slate-500">Penilai</p><p class="font-title font-bold text-lg mt-1">' + (u.penilaiGuru ? u.penilaiGuru + ' guru' : '') + (u.penilaiGuru && u.penilaiSiswa ? ' • ' : '') + (u.penilaiSiswa ? u.penilaiSiswa + ' siswa' : '') + (!u.penilaiGuru && !u.penilaiSiswa ? '0' : '') + '</p></div>' +
          '</div>' +
          '<div class="grid grid-cols-1 xl:grid-cols-12 gap-5">' +
            '<div class="xl:col-span-7 sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Rata-rata per Aspek</h3>' +
              Charts.hBar(u.perAspek.map(function (x) { return { label: x.aspek, value: x.rata, color: x.rata >= 4 ? '#15803d' : x.rata >= 3 ? '#f59e0b' : '#dc2626' }; }), { format: function (v) { return (v || 0).toFixed(2).replace('.', ',') + ' ★'; } }) + '</div>' +
            '<div class="xl:col-span-5 sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Sebaran Bintang</h3>' +
              Charts.barChart([1, 2, 3, 4, 5].map(function (n) { return { label: n + '★', value: d.sebaran[n - 1], highlight: n === 5 }; })) + '</div>' +
          '</div>' +
          (d.perKelas.length ? '<div class="sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Rata-rata per Kelas</h3>' +
            Charts.groupedBar(d.perKelas.map(function (k) { return k.kelas; }), [{ name: 'Rata-rata bintang', color: '#14532D', values: d.perKelas.map(function (k) { return k.rata; }) }], { height: 220, format: function (v) { return v.toFixed(2); } }) + '</div>' : '') +
          '<div class="sirfal-card p-5 flex flex-col gap-3"><div class="flex flex-wrap items-center justify-between gap-2"><h3 class="font-title font-bold text-base">Rekapitulasi per ' + labelTarget + '</h3>' +
            '<div class="flex gap-2"><button type="button" id="rp-xlsx" class="btn-pill btn-mint text-xs">Excel</button><button type="button" id="rp-pdf" class="btn-pill btn-outline text-xs">PDF</button></div></div>' +
            UI.responsiveTable(d.perTarget, [
              { key: 'nama', label: labelTarget, bold: true, render: function (r) { return esc(r.nama) + (r.kelas ? '<br><span class="text-[11px] font-normal text-slate-500">' + esc(r.kelas) + '</span>' : ''); } },
              { key: 'rata', label: 'Rata-rata', render: function (r) { return '<span class="inline-flex items-center gap-1.5">' + bintangStatis(r.rata) + '<b class="font-mono text-xs">' + r.rata.toFixed(2) + '</b></span>'; } },
              { key: 'predikat', label: 'Predikat' },
              { key: 'penilai', label: 'Penilai', mono: true }
            ], { limit: 600 }) + '</div>' +
          (d.catatan.length ? '<div class="sirfal-card p-5 flex flex-col gap-2"><h3 class="font-title font-bold text-base">Komentar Terbaru</h3>' + d.catatan.map(function (c) {
            return '<div class="text-xs rounded-xl bg-light-surface-low dark:bg-dark-surface-2 p-3"><p>“' + esc(c.komentar) + '”</p><p class="text-[11px] text-slate-400 mt-1">untuk ' + esc(c.untuk) + ' • dari ' + esc(c.dari) + '</p></div>';
          }).join('') + '</div>' : '') +
        '</div>';
      body.querySelectorAll('[data-rj]').forEach(function (b) { b.onclick = function () { _st.rekapJenis = b.getAttribute('data-rj'); _st.rekapKelas = ''; ulang(); }; });
      document.getElementById('rp-periode').onchange = function (e) { _st.rekapPeriode = e.target.value; ulang(); };
      var rk = document.getElementById('rp-kelas'); if (rk) rk.onchange = function () { _st.rekapKelas = rk.value; ulang(); };
      var kol = [{ key: 'nama', label: labelTarget }].concat(d.jenis === 'SISWA' ? [{ key: 'kelas', label: 'Kelas' }] : []).concat(d.aspek.map(function (a) { return { key: a, label: a, align: 'center' }; })).concat([{ key: 'rataTeks', label: 'Rata-rata', align: 'center' }, { key: 'predikat', label: 'Predikat', align: 'center' }, { key: 'penilai', label: 'Penilai', align: 'center' }]);
      var baris = d.perTarget.map(function (r, i) { var o = Object.assign({ no: i + 1, rataTeks: r.rata.toFixed(2) }, r); d.aspek.forEach(function (a) { o[a] = (r[a] || 0).toFixed(2); }); return o; });
      var judul = 'Rekapitulasi Penilaian ' + (d.jenis === 'SISWA' ? 'Kepribadian Siswa' : d.jenis === 'GURU' ? 'Guru oleh Siswa' : 'Sekolah');
      document.getElementById('rp-xlsx').onclick = function () { Exporter.exportExcel('rekap-penilaian-' + d.jenis.toLowerCase(), 'Penilaian', baris, kol); };
      document.getElementById('rp-pdf').onclick = function () { Exporter.pdfResmi({ judul: judul, sub: 'Periode ' + d.periode + ' • skala bintang 1–5', kolom: [{ key: 'no', label: 'No', align: 'center', w: 8 }].concat(kol), rows: baris, namaFile: 'rekap-penilaian-' + d.jenis.toLowerCase(), landscape: true, ttdKanan: 'Waka Kesiswaan' }); };
    });
  }

  global.PenilaianView = { render: render };
})(window);
