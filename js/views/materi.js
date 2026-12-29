/**
 * materi.js — v1.11 Sumber Materi Pembelajaran (pengganti Perpustakaan)
 * Tautan PDF / Word / Excel / PowerPoint / Google Drive dan video YouTube,
 * difilter per mata pelajaran & kelas. Tampil di semua akun.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm';
  var LABEL = 'text-xs font-semibold text-slate-600 dark:text-slate-300';
  var _f = { mapel: '', kelas: null, jenis: '', q: '' };
  var IKON = {
    PDF: ['picture_as_pdf', 'bg-danger-bg text-danger'], Word: ['description', 'bg-info-bg text-info'],
    Excel: ['table_view', 'bg-mint-surface text-on-mint-surface'], PowerPoint: ['slideshow', 'bg-warning-bg text-amber-800'],
    'Google Drive': ['add_to_drive', 'bg-info-bg text-info'], Tautan: ['link', 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300']
  };

  /** opts (dari Bab Pembelajaran): { mapel, nama, kembali } → materi umum satu mata pelajaran */
  function render(body, opts) {
    if (opts) { _f = { mapel: opts.mapel, kelas: null, jenis: '', q: '' }; }
    body.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat sumber materi...</div>';
    API.call('materi.list', {}).then(function (res) {
      if (!res || !res.success) { body.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + esc((res && res.message) || 'Gagal memuat.') + '</div>'; return; }
      gambar(body, res.data || {}, opts);
    });
  }

  function gambar(body, d, opts) {
    d.rows = d.rows || []; d.mapel = d.mapel || []; d.kelas = d.kelas || []; d.hak = d.hak || {};
    if (_f.kelas === null) _f.kelas = d.kelasSaya || '';
    var ulang = function () { render(body, opts); };
    body.innerHTML =
      '<div class="flex flex-col gap-5">' +
        (opts ? '<div><button type="button" id="mt-kembali" class="inline-flex items-center gap-1 text-sm font-semibold text-light-primary dark:text-dark-primary min-h-[40px]"><span class="material-symbols-outlined text-base">arrow_back</span>' + esc(opts.nama) + '</button></div>' : '') +
        '<div class="sirfal-card p-5 flex flex-col gap-4">' +
          '<div class="flex flex-wrap items-end justify-between gap-3">' +
            '<div><h2 class="font-title font-bold text-lg">Materi Umum</h2><p class="text-xs text-slate-500">Materi dalam bentuk PDF, Word, Excel, PowerPoint, Google Drive, dan video YouTube.</p></div>' +
            (d.hak.tambah ? '<button type="button" id="mt-tambah" class="btn-pill btn-primary text-sm"><span class="material-symbols-outlined text-base">add</span>Tambah Materi</button>' : '') +
          '</div>' +
          '<div class="grid grid-cols-2 md:grid-cols-4 gap-2">' +
            '<select id="mt-f-mapel" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"><option value="">Semua mata pelajaran</option>' + d.mapel.map(function (m) { return '<option value="' + esc(m.MapelID) + '"' + (m.MapelID === _f.mapel ? ' selected' : '') + '>' + esc(m.NamaMapel) + '</option>'; }).join('') + '</select>' +
            '<select id="mt-f-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"><option value="">Semua kelas</option>' + d.kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '"' + (k.KelasID === _f.kelas ? ' selected' : '') + '>' + esc(k.NamaKelas) + (k.KelasID === d.kelasSaya ? ' (kelas saya)' : '') + '</option>'; }).join('') + '</select>' +
            '<select id="mt-f-jenis" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4"><option value="">Semua bentuk</option>' + ['Video YouTube', 'PDF', 'Word', 'Excel', 'PowerPoint', 'Google Drive', 'Tautan'].map(function (j) { return '<option' + (j === _f.jenis ? ' selected' : '') + '>' + j + '</option>'; }).join('') + '</select>' +
            '<input id="mt-f-q" value="' + esc(_f.q) + '" placeholder="Cari judul materi..." class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs px-4">' +
          '</div>' +
        '</div>' +
        '<div id="mt-grid" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"></div>' +
      '</div>';

    function tampil() {
      var q = _f.q.toLowerCase();
      var rows = d.rows.filter(function (r) {
        if (_f.mapel && r.MapelID !== _f.mapel) return false;
        if (_f.kelas && r.KelasID && r.KelasID !== _f.kelas) return false;
        if (_f.jenis === 'Video YouTube' && !r.YoutubeID) return false;
        if (_f.jenis && _f.jenis !== 'Video YouTube' && r.JenisDokumen !== _f.jenis) return false;
        return !q || (r.Judul + ' ' + r.NamaMapel + ' ' + (r.Keterangan || '')).toLowerCase().indexOf(q) > -1;
      });
      var el = document.getElementById('mt-grid');
      el.innerHTML = rows.map(kartu).join('') ||
        '<div class="sm:col-span-2 xl:col-span-3 sirfal-card p-10 text-center text-sm text-slate-500"><span class="material-symbols-outlined text-4xl text-slate-300 block mb-2">video_library</span>Belum ada materi' + (_f.mapel || _f.kelas || _f.jenis || q ? ' yang cocok dengan filter.' : '.') + '</div>';
      el.querySelectorAll('[data-yt]').forEach(function (b) { b.onclick = function () { putarYoutube(b.getAttribute('data-yt'), b.getAttribute('data-judul')); }; });
      el.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { formMateri(d, d.rows.filter(function (r) { return r.MateriID === b.getAttribute('data-edit'); })[0], ulang); }; });
      el.querySelectorAll('[data-hapus]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('Hapus materi ini?')) return;
          var res = await API.call('materi.hapus', { MateriID: b.getAttribute('data-hapus') });
          UI.toast(res.message, res.success ? 'success' : 'error'); if (res.success) ulang();
        };
      });
    }
    function kartu(r) {
      var ik = IKON[r.JenisDokumen] || IKON.Tautan;
      var bolehUbah = d.hak.kelola || r.milikSaya;
      return '<article class="sirfal-card overflow-hidden flex flex-col">' +
        (r.YoutubeID
          ? '<button type="button" data-yt="' + esc(r.YoutubeID) + '" data-judul="' + esc(r.Judul) + '" class="relative block w-full aspect-video bg-slate-900 group" title="Putar video">' +
              '<img src="https://i.ytimg.com/vi/' + esc(r.YoutubeID) + '/hqdefault.jpg" alt="" loading="lazy" class="w-full h-full object-cover opacity-90 group-hover:opacity-100">' +
              '<span class="absolute inset-0 flex items-center justify-center"><span class="w-14 h-14 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg"><span class="material-symbols-outlined text-3xl">play_arrow</span></span></span></button>'
          : '<div class="h-24 flex items-center justify-center ' + ik[1] + '"><span class="material-symbols-outlined text-5xl">' + ik[0] + '</span></div>') +
        '<div class="p-4 flex flex-col gap-2 flex-1">' +
          '<div class="flex flex-wrap gap-1.5 text-[11px] font-semibold"><span class="px-2 py-0.5 rounded-full bg-mint-surface text-on-mint-surface">' + esc(r.NamaMapel) + '</span><span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">' + esc(r.NamaKelas || 'Semua Kelas') + '</span></div>' +
          '<h3 class="font-title font-bold text-base text-slate-900 dark:text-white leading-snug">' + esc(r.Judul) + '</h3>' +
          (r.Keterangan ? '<p class="text-xs text-slate-500 line-clamp-3">' + esc(r.Keterangan) + '</p>' : '') +
          '<p class="text-[11px] text-slate-400 mt-auto">Oleh ' + esc(r.NamaPembuat || '-') + ' • ' + esc(String(r.DibuatPada || '').slice(0, 10)) + '</p>' +
          '<div class="flex flex-wrap items-center gap-2 pt-1">' +
            (r.LinkDokumen ? '<a href="' + esc(r.LinkDokumen) + '" target="_blank" rel="noopener" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">' + ik[0] + '</span>Buka ' + esc(r.JenisDokumen || 'Dokumen') + '</a>' : '') +
            (r.YoutubeID ? '<a href="' + esc(r.LinkYoutube) + '" target="_blank" rel="noopener" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">smart_display</span>YouTube</a>' : '') +
            (bolehUbah ? '<span class="ml-auto flex gap-1"><button type="button" data-edit="' + esc(r.MateriID) + '" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10" title="Ubah"><span class="material-symbols-outlined text-base">edit</span></button><button type="button" data-hapus="' + esc(r.MateriID) + '" class="p-1.5 rounded-lg hover:bg-danger-bg text-danger" title="Hapus"><span class="material-symbols-outlined text-base">delete</span></button></span>' : '') +
          '</div>' +
        '</div>' +
      '</article>';
    }
    document.getElementById('mt-f-mapel').onchange = function (e) { _f.mapel = e.target.value; tampil(); };
    document.getElementById('mt-f-kelas').onchange = function (e) { _f.kelas = e.target.value; tampil(); };
    document.getElementById('mt-f-jenis').onchange = function (e) { _f.jenis = e.target.value; tampil(); };
    document.getElementById('mt-f-q').oninput = function (e) { _f.q = e.target.value; tampil(); };
    var bt = document.getElementById('mt-tambah'); if (bt) bt.onclick = function () { formMateri(d, null, ulang); };
    var bk = document.getElementById('mt-kembali'); if (bk) bk.onclick = opts.kembali;
    tampil();
  }

  function putarYoutube(id, judul) {
    UI.openModal(judul || 'Video Materi',
      '<div class="aspect-video w-full rounded-2xl overflow-hidden bg-black"><iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0" title="' + esc(judul) + '" class="w-full h-full" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>' +
      '<a href="https://youtu.be/' + encodeURIComponent(id) + '" target="_blank" rel="noopener" class="inline-flex items-center gap-1 mt-3 text-xs font-semibold text-light-primary underline">Buka di aplikasi YouTube</a>');
  }

  function formMateri(d, r, ulang) {
    r = r || {};
    UI.openModal(r.MateriID ? 'Ubah Materi' : 'Tambah Sumber Materi',
      '<form id="mt-form" class="flex flex-col gap-3">' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Judul materi *</span><input required name="Judul" value="' + esc(r.Judul || '') + '" class="' + INPUT + '" placeholder="Contoh: Bab 3 — Persamaan Linear"></label>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Mata Pelajaran *</span><select required name="MapelID" class="' + INPUT + '"><option value="">Pilih mata pelajaran</option>' + d.mapel.map(function (m) { return '<option value="' + esc(m.MapelID) + '"' + (m.MapelID === r.MapelID ? ' selected' : '') + '>' + esc(m.NamaMapel) + '</option>'; }).join('') + '</select></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Kelas</span><select name="KelasID" class="' + INPUT + '"><option value="">Semua kelas</option>' + d.kelas.map(function (k) { return '<option value="' + esc(k.KelasID) + '"' + (k.KelasID === r.KelasID ? ' selected' : '') + '>' + esc(k.NamaKelas) + '</option>'; }).join('') + '</select></label>' +
        '</div>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Link Dokumen (PDF / Word / Excel / PowerPoint / Google Drive)</span><input name="LinkDokumen" type="url" inputmode="url" value="' + esc(r.LinkDokumen || '') + '" class="' + INPUT + '" placeholder="https://drive.google.com/..."></label>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Bentuk dokumen</span><select name="JenisDokumen" class="' + INPUT + '"><option value="">Otomatis dari link</option>' + ['PDF', 'Word', 'Excel', 'PowerPoint', 'Google Drive', 'Tautan'].map(function (j) { return '<option' + (j === r.JenisDokumen ? ' selected' : '') + '>' + j + '</option>'; }).join('') + '</select></label>' +
          '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Link YouTube</span><input name="LinkYoutube" type="url" inputmode="url" value="' + esc(r.LinkYoutube || '') + '" class="' + INPUT + '" placeholder="https://youtu.be/..."></label>' +
        '</div>' +
        '<label class="flex flex-col gap-1"><span class="' + LABEL + '">Keterangan (opsional)</span><textarea name="Keterangan" rows="2" maxlength="500" class="' + INPUT + '" placeholder="Petunjuk belajar, halaman yang dibaca, dsb.">' + esc(r.Keterangan || '') + '</textarea></label>' +
        '<p class="text-[11px] text-slate-500">Isi minimal satu: link dokumen atau link YouTube. Untuk berkas di Google Drive, pastikan akses berbagi "Siapa saja yang memiliki link".</p>' +
        '<div class="flex justify-end gap-2"><button type="button" id="mt-batal" class="btn-pill btn-outline text-sm">Batal</button><button type="submit" class="btn-pill btn-primary text-sm">Simpan Materi</button></div>' +
      '</form>');
    document.getElementById('mt-batal').onclick = UI.closeModal;
    var f = document.getElementById('mt-form');
    f.onsubmit = function (e) {
      e.preventDefault();
      UI.withBusy(f.querySelector('[type=submit]'), async function () {
        var res = await API.call('materi.save', { MateriID: r.MateriID, Judul: f.Judul.value, MapelID: f.MapelID.value, KelasID: f.KelasID.value,
          LinkDokumen: f.LinkDokumen.value, JenisDokumen: f.JenisDokumen.value, LinkYoutube: f.LinkYoutube.value, Keterangan: f.Keterangan.value });
        UI.toast(res.message, res.success ? 'success' : 'error');
        if (res.success) { UI.closeModal(); ulang(); }
      });
    };
  }

  global.MateriView = { render: render, putarYoutube: putarYoutube };
})(window);
