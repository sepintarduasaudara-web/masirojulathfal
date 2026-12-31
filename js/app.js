/**
 * app.js — Router SPA Instan, Struktur Menu Hierarki (Induk + Submenu di bawahnya),
 * Shell Responsif Chrome Android & Desktop, serta PWA Service Worker.
 */
(function (global) {
  'use strict';

  var _currentRoute = 'landing';
  var _bootData = null;
  var _adaDataAkun = false; // v1.13.15: halaman ini pernah memuat data sebuah akun
  var _expandedGroup = 'master';

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toast(msg, type) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    var colors = type === 'error'
      ? 'bg-danger text-white'
      : (type === 'warning' ? 'bg-warning text-white' : 'bg-slate-900 dark:bg-emerald-600 text-white');
    el.className = 'pointer-events-auto px-5 py-3 rounded-full shadow-lg text-xs sm:text-sm font-semibold flex items-center gap-2 ' + colors;
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () { el.remove(); }, 3200);
  }

  function openModal(title, bodyHtml) {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML =
      '<div id="sirfal-modal-backdrop" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">' +
        '<div role="dialog" aria-modal="true" class="w-full max-w-xl rounded-3xl bg-white dark:bg-dark-surface p-5 sm:p-6 shadow-2xl border border-slate-200/60 dark:border-white/10 max-h-[88dvh] overflow-y-auto">' +
          '<div class="flex items-center justify-between gap-3 mb-4">' +
            '<h3 class="font-headline font-bold text-lg text-slate-900 dark:text-white">' + esc(title) + '</h3>' +
            '<button type="button" onclick="UI.closeModal()" aria-label="Tutup jendela" class="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-dark-surface-2 flex items-center justify-center"><span class="material-symbols-outlined">close</span></button>' +
          '</div>' +
          '<div>' + bodyHtml + '</div>' +
        '</div>' +
      '</div>';
    document.getElementById('sirfal-modal-backdrop').addEventListener('click', function (e) {
      if (e.target.id === 'sirfal-modal-backdrop') closeModal();
    });
  }

  function closeModal() {
    var root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
  }

  function statusBadge(status) {
    var s = String(status || '-');
    var cls = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200';
    if (/^(Lunas|Hadir|Aktif|Disetujui|Disahkan|Terverifikasi|Selesai|Lulus|OK|Dikembalikan)$/i.test(s)) {
      cls = 'bg-mint-surface text-on-mint-surface dark:bg-emerald-950 dark:text-emerald-300';
    } else if (/^(Menunggu|Menunggu Verifikasi|Menunggu Supervisi|Izin|Sakit|Pembinaan|SP 1|Perlu Perbaikan|Berjalan|Dipinjam)$/i.test(s)) {
      cls = 'bg-warning-bg text-amber-900 dark:bg-amber-950 dark:text-amber-300';
    } else if (/^(Terlambat|Alfa|Ditolak|Tidak Lulus|SP 2|SP 3|Di Luar Radius)$/i.test(s)) {
      cls = 'bg-danger-bg text-danger dark:bg-red-950 dark:text-red-300';
    } else if (/^(Daftar Ulang|Terdaftar)$/i.test(s)) {
      cls = 'bg-info-bg text-info';
    }
    return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ' + cls + '">' + esc(s) + '</span>';
  }

  function responsiveTable(rows, cols, opts) {
    if (!rows || !rows.length) {
      return '<p class="text-sm text-slate-500 py-6 text-center">Belum ada data untuk ditampilkan.</p>';
    }
    opts = opts || {};
    var batas = opts.limit || 100;
    var catatan = rows.length > batas
      ? '<p class="text-xs text-warning font-semibold py-2">Menampilkan ' + batas + ' dari ' + rows.length + ' data. Gunakan pencarian/filter, atau ekspor Excel untuk melihat semuanya.</p>'
      : '';
    var desktopHtml =
      '<div class="hidden md:block overflow-x-auto">' +
        '<table class="w-full text-left border-collapse">' +
          '<thead><tr class="border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 text-xs font-semibold">' +
            cols.map(function (c) { return '<th class="py-3 px-3 whitespace-nowrap">' + (c.labelHtml || esc(c.label)) + '</th>'; }).join('') +
          '</tr></thead>' +
          '<tbody class="divide-y divide-slate-100 dark:divide-white/5 text-sm">' +
            rows.slice(0, batas).map(function (r) {
              return '<tr class="hover:bg-light-surface-low/60 dark:hover:bg-dark-surface-2/60 transition-colors">' +
                cols.map(function (c) {
                  var val = c.render ? c.render(r) : esc(r[c.key] !== undefined ? r[c.key] : '-');
                  var cls = (c.mono ? 'font-mono text-xs tabular-nums ' : '') + (c.bold ? 'font-semibold text-slate-900 dark:text-white ' : 'text-slate-600 dark:text-slate-300 ');
                  return '<td class="py-3 px-3 ' + cls + '">' + val + '</td>';
                }).join('') +
              '</tr>';
            }).join('') +
          '</tbody>' +
        '</table>' +
      '</div>';

    var mobileHtml =
      '<div class="md:hidden flex flex-col gap-2.5">' +
        rows.slice(0, batas).map(function (r) {
          return '<article class="p-3.5 rounded-2xl bg-light-surface-low/70 dark:bg-dark-surface-2 border border-slate-200/60 dark:border-white/10 flex flex-col gap-1.5">' +
            cols.map(function (c) {
              var val = c.render ? c.render(r) : esc(r[c.key] !== undefined ? r[c.key] : '-');
              return '<div class="flex items-center justify-between gap-3 text-xs">' +
                '<span class="text-slate-500 dark:text-slate-400">' + esc(c.label) + '</span>' +
                '<span class="text-right ' + (c.bold ? 'font-bold text-slate-900 dark:text-white ' : '') + (c.mono ? 'font-mono tabular-nums ' : '') + '">' + val + '</span>' +
              '</div>';
            }).join('') +
          '</article>';
        }).join('') +
      '</div>';

    return desktopHtml + mobileHtml + catatan;
  }

  /**
   * Baca berkas jadi data URL. Foto diperkecil (sisi terpanjang maks 1600px, JPEG 80%)
   * agar unggah cepat di HP dan hemat kuota Drive. PDF dikirim apa adanya (maks 8 MB).
   */
  function readFileAsDataUrl(file, opts) {
    opts = opts || {};
    var maxSide = opts.maxSide || 1600;
    var maxBytes = 8 * 1024 * 1024;
    return new Promise(function (resolve, reject) {
      if (!file) { resolve(''); return; }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Berkas gagal dibaca.')); };
      reader.onload = function (ev) {
        var dataUrl = ev.target.result;
        if (!/^image\//.test(file.type) || file.type === 'image/gif') {
          if (file.size > maxBytes) { reject(new Error('Ukuran berkas maksimal 8 MB.')); return; }
          resolve(dataUrl);
          return;
        }
        var img = new Image();
        img.onload = function () {
          var w = img.naturalWidth, h = img.naturalHeight;
          var scale = Math.min(1, maxSide / Math.max(w, h));
          var cv = document.createElement('canvas');
          cv.width = Math.round(w * scale);
          cv.height = Math.round(h * scale);
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          resolve(cv.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = function () { resolve(dataUrl); };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  /** Cegah klik ganda: kunci tombol submit selama request berjalan */
  async function withBusy(btn, fn) {
    if (!btn) return fn();
    if (btn.disabled) return;
    var label = btn.innerHTML;
    btn.disabled = true;
    btn.classList.add('opacity-60');
    btn.innerHTML = 'Memproses...';
    try { return await fn(); }
    finally { btn.disabled = false; btn.classList.remove('opacity-60'); btn.innerHTML = label; }
  }

  /**
   * Tampilkan berkas pribadi (bukti bayar, berkas PPDB, surat izin, nota) lewat backend
   * yang memeriksa hak akses — berkas tidak lagi dibagikan publik di Drive.
   */
  async function lihatBerkas(fileId, judul) {
    if (!fileId) return;
    openModal(judul || 'Pratinjau Berkas', '<p class="text-sm text-slate-500 py-8 text-center">Memuat berkas...</p>');
    var res = await API.call('berkas.lihat', { fileId: fileId });
    if (!res || !res.success) { closeModal(); toast((res && res.message) || 'Berkas tidak dapat dibuka', 'error'); return; }
    var d = res.data;
    var blob = await (await fetch(d.dataUrl)).blob();
    var url = URL.createObjectURL(blob);
    var html = /^image\//.test(d.mime)
      ? '<img src="' + url + '" class="w-full rounded-xl max-h-[70vh] object-contain" alt="' + esc(d.nama) + '">'
      : '<iframe src="' + url + '" class="w-full h-[70vh] rounded-xl border-0" title="' + esc(d.nama) + '"></iframe>';
    closeModal();
    openModal(judul || d.nama, html + '<a download="' + esc(d.nama) + '" href="' + url + '" class="btn-pill btn-outline text-xs mt-3 inline-flex">Unduh</a>');
  }

  /** v1.13.10: urutan kelas seragam — tingkat (VII–XII / 7–12) lalu nama rombel alami. Terima objek kelas atau nama. */
  var ROMAWI_K = { VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 };
  function tingkatK(k) {
    var t = String((k && k.Tingkat) || '').trim().toUpperCase();
    if (/^\d+$/.test(t)) return Number(t);
    if (ROMAWI_K[t]) return ROMAWI_K[t];
    var n = String((k && k.NamaKelas) || '').trim().replace(/^kelas\s*/i, ''), m = /^([IVX]+)\b/i.exec(n);
    if (m && ROMAWI_K[m[1].toUpperCase()]) return ROMAWI_K[m[1].toUpperCase()];
    m = /^(\d{1,2})/.exec(n);
    return m ? Number(m[1]) : 99;
  }
  function akhiranK(k) { return String((k && k.NamaKelas) || '').trim().replace(/^kelas\s*/i, '').replace(/^([IVX]+|\d{1,2})\s*[-.\s]?\s*/i, '').toUpperCase(); }
  function bandingKelas(a, b) {
    var ka = (a && typeof a === 'object') ? a : { NamaKelas: a }, kb = (b && typeof b === 'object') ? b : { NamaKelas: b };
    var d = tingkatK(ka) - tingkatK(kb);
    if (d) return d;
    return akhiranK(ka).localeCompare(akhiranK(kb), 'id', { numeric: true, sensitivity: 'base' }) || String(ka.NamaKelas || '').localeCompare(String(kb.NamaKelas || ''), 'id', { numeric: true });
  }

  global.UI = {
    esc: esc,
    bandingKelas: bandingKelas,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    statusBadge: statusBadge,
    responsiveTable: responsiveTable,
    readFileAsDataUrl: readFileAsDataUrl,
    withBusy: withBusy,
    lihatBerkas: lihatBerkas
  };

  /* ==========================================================================
   * 2. ROUTER HASH (#app/group/submenu) & SHELL HIERARKI MENU
   * ========================================================================== */
  function navigate(route) {
    global.location.hash = '#' + route;
  }

  function parseHash() {
    var h = (global.location.hash || '#landing').replace(/^#/, '');
    if (h.indexOf('kwitansi=') === 0) return { route: 'kwitansi', param: decodeURIComponent(h.slice(9)) };
    if (h.indexOf('surat=') === 0) return { route: 'surat', param: h.slice(6) };
    if (h === 'kwitansi') return { route: 'kwitansi', param: '' };
    if (h === 'ppdb') return { route: 'ppdb', param: 'daftar' };
    if (h === 'ppdb-cek') return { route: 'ppdb', param: 'cek' };
    if (h === 'login' || h === 'darurat') return { route: 'login', param: '' };
    if (h === 'app' || h.indexOf('app/') === 0) {
      var parts = h.slice(4).split('/').filter(Boolean);
      var grp = parts[0] || 'dashboard';
      var sub = parts[1] || '';
      // Kompatibilitas link singkat lama (mis. #app/presensi -> #app/kesiswaan/presensi_siswa)
      if (grp === 'presensi') { grp = 'kesiswaan'; sub = 'presensi_siswa'; }
      if (grp === 'pengaturan') { grp = 'sistem'; sub = 'database'; }
      // Link lama v1.1: submenu yang kini menjadi menu utama
      if (grp === 'kesiswaan' && sub === 'ppdb') { grp = 'ppdb'; sub = ''; }
      if (grp === 'kesiswaan' && sub === 'presensi_guru') { grp = 'presensi_guru'; sub = ''; }
      if (grp === 'akademik' && sub === 'ekskul') { grp = 'ekskul'; sub = ''; }
      if (grp === 'akademik' && sub === 'lms') sub = 'materi';   // v1.13.10: LMS digantikan Sumber Materi
      return { route: 'app', group: grp, sub: sub };
    }
    return { route: 'landing', param: '' };
  }

  /* v1.25.0 tampilan menu: label bagian hanya pemisah visual, susunan menu tetap dari js/auth.js */
  var BAGIAN_MENU = { akademik: 'Akademik & Kesiswaan', ekskul: 'Akademik & Kesiswaan', presensi_guru: 'Akademik & Kesiswaan', ppdb: 'Akademik & Kesiswaan', kesiswaan: 'Akademik & Kesiswaan', bukuinduk: 'Akademik & Kesiswaan', osis: 'Akademik & Kesiswaan',
    administrasi: 'Administrasi & Penilaian', ujian_adm: 'Administrasi & Penilaian', tpg: 'Administrasi & Penilaian', penilaian: 'Administrasi & Penilaian', keuangan: 'Keuangan & Informasi', informasi: 'Keuangan & Informasi', profil: 'Pengaturan', sistem: 'Pengaturan' };
  var _navGrup = '';
  function renderSidebarTreeHtml(tree, activeGroup, activeSub) {
    var bagian = '', baru = _navGrup !== activeGroup;
    _navGrup = activeGroup;
    var ikon = function (n) { return '<span class="nv-ikon"><span class="material-symbols-outlined" aria-hidden="true">' + n + '</span></span>'; };
    return tree.map(function (g) {
      var b = BAGIAN_MENU[g.id] || bagian, judul = b !== bagian ? '<p class="nv-bagian">' + esc(b) + '</p>' : '';
      bagian = b;
      // Menu utama tanpa submenu (Dashboard, Ekstrakurikuler, Presensi Guru & Staf, PPDB)
      if (g.single && g.submenus.length === 1) {
        var isSingleActive = activeGroup === g.id;
        return judul + '<a href="#app/' + g.id + '" class="nv-item' + (isSingleActive ? ' nv-aktif" aria-current="page' : '') + '">' + ikon(g.icon) + '<span class="nv-label">' + esc(g.id === 'dashboard' ? 'Dashboard' : g.label) + '</span></a>';
      }
      var isGroupActive = activeGroup === g.id;
      var isOpen = isGroupActive || _expandedGroup === g.id;
      var firstSub = g.submenus[0] ? g.submenus[0].id : '';
      return judul + '<div class="nv-grup">' +
        '<button type="button" data-toggle-grp="' + g.id + '" data-first-sub="' + firstSub + '" aria-expanded="' + isOpen + '" class="nv-item' + (isGroupActive ? ' nv-induk' : '') + '">' +
          ikon(g.icon) + '<span class="nv-label">' + esc(g.label) + '</span><span class="material-symbols-outlined nv-panah" aria-hidden="true">expand_more</span></button>' +
        '<div data-sublist="' + g.id + '" class="nv-anak ' + (isOpen ? 'flex' : 'hidden') + (baru ? ' nv-buka' : '') + '">' +
          g.submenus.map(function (sub) {
            var isSubAct = isGroupActive && (activeSub === sub.id || (!activeSub && sub.id === firstSub));
            return '<a href="#app/' + g.id + '/' + sub.id + '"' + (isSubAct ? ' class="nv-aktif" aria-current="page"' : '') + '><span class="material-symbols-outlined" aria-hidden="true">' + sub.icon + '</span><span class="nv-label">' + esc(sub.label) + '</span></a>';
          }).join('') +
        '</div></div>';
    }).join('');
  }

  function renderAppShell(groupId, subId) {
    var user = API.getStoredUser();
    if (!user || !API.getToken()) {
      navigate('login');
      return;
    }

    var tree = Auth.getMenuTreeForRole(user.role);
    var activeGroupObj = tree.filter(function (g) { return g.id === groupId; })[0] || tree[0];
    groupId = activeGroupObj.id;
    var activeSubObj = activeGroupObj.submenus.filter(function (s) { return s.id === subId; })[0] || activeGroupObj.submenus[0];
    subId = activeSubObj ? activeSubObj.id : '';
    _expandedGroup = groupId;

    var root = document.getElementById('app');
    var shellMounted = !!document.getElementById('app-main-content') && root.getAttribute('data-role') === user.role;

    if (!shellMounted) {
      root.setAttribute('data-role', user.role);
      var pilihanPeran = Auth.switchableRoles();
      var canSwitchRole = pilihanPeran.length > 1;
      var opsiPeran = function () {
        return pilihanPeran.map(function (r) { return '<option value="' + r.kode + '" ' + (r.kode === user.role ? 'selected' : '') + '>' + esc(r.kode === 'GURU' ? 'Akun Guru' : r.nama) + '</option>'; }).join('');
      };
      var navGroups = tree.filter(function (g) { return g.id !== 'dashboard' && g.id !== 'profil_madrasah'; }).slice(0, 3);

      root.innerHTML =
        '<div class="min-h-dvh flex flex-col md:flex-row">' +
          /* Desktop Persistent Sidebar dengan Submenu di Bawah Setiap Menu Induk */
          '<aside class="nv-panel hidden md:flex w-72 shrink-0 flex-col sticky top-0 h-screen">' +
            '<a href="#landing" class="nv-kepala"><span class="nv-logo"><img src="img/logo.png" alt="Logo MAS Sirojul Athfal"></span><span><span class="nv-nama block font-title">SIM-SIRFAL</span><span class="nv-sub block">MAS Sirojul Athfal</span></span></a>' +
            (canSwitchRole ? '<div class="nv-peran"><label for="desk-role-switch">Masuk Sebagai (Akun / Jabatan)</label><select id="desk-role-switch">' + opsiPeran() + '</select></div>' : '') +
            '<nav id="desk-sidebar-nav" aria-label="Menu utama aplikasi" class="nv-gulir"></nav>' +
            '<div class="nv-kaki"><div class="nv-status"><i></i><span class="min-w-0"><b class="truncate">' + (API.isDemoMode() ? 'Mode Pratinjau' : 'MAS Sirojul Athfal') + '</b>Tersambung ke server</span></div>' +
              '<button type="button" id="btn-logout-desk" class="nv-keluar"><span class="material-symbols-outlined text-base">logout</span><span>Keluar</span></button></div>' +
          '</aside>' +

          /* Main Workspace */
          '<div class="flex-1 min-w-0 flex flex-col pb-24 md:pb-8">' +
            '<header class="px-4 sm:px-8 py-4 flex items-center justify-between gap-3 sticky top-0 z-20 bg-light-background/95 dark:bg-dark-bg/95 backdrop-blur border-b border-slate-200/40 dark:border-white/5">' +
              '<div class="flex items-center gap-2.5 min-w-0">' +
                '<button type="button" id="btn-mob-drawer" aria-label="Buka menu navigasi" class="md:hidden w-11 h-11 rounded-full bg-white dark:bg-dark-surface shadow-sm flex items-center justify-center shrink-0"><span class="material-symbols-outlined">menu</span></button>' +
                '<div class="min-w-0">' +
                  '<p id="page-breadcrumb" class="text-[11px] text-slate-500 truncate">Menu Utama • ' + esc(user.roleNama || user.role) + '</p>' +
                  '<h1 id="page-title" class="font-headline font-bold text-lg sm:text-2xl truncate">Dashboard</h1>' +
                '</div>' +
              '</div>' +
              '<div class="flex items-center gap-2 shrink-0">' +
                '<button type="button" onclick="App.toggleTheme()" aria-label="Mode Gelap/Terang" class="w-11 h-11 rounded-full bg-white dark:bg-dark-surface shadow-sm flex items-center justify-center"><span class="material-symbols-outlined text-lg">dark_mode</span></button>' +
                '<button type="button" id="btn-refresh-data" aria-label="Segarkan Data" class="w-11 h-11 rounded-full bg-white dark:bg-dark-surface shadow-sm flex items-center justify-center"><span class="material-symbols-outlined text-lg">sync</span></button>' +
                '<div class="hidden sm:flex items-center gap-2 pl-2">' +
                  '<div class="w-9 h-9 rounded-full bg-light-primary text-white flex items-center justify-center font-bold text-xs">' + esc((user.nama || 'U')[0]) + '</div>' +
                  '<div class="text-left"><p class="text-xs font-bold leading-tight">' + esc(user.nama) + '</p><p class="text-[11px] text-slate-500">' + esc(user.roleNama || user.role) + '</p></div>' +
                '</div>' +
              '</div>' +
            '</header>' +

            '<main id="app-main-content" class="px-4 sm:px-8 pt-4 max-w-[1360px] w-full mx-auto"></main>' +
          '</div>' +

          /* Mobile Bottom Navigation (Ramah Chrome Android) */
          '<nav aria-label="Navigasi cepat ponsel" class="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-dark-surface/95 backdrop-blur border-t border-slate-200/70 dark:border-white/10 mobile-bottom-nav grid grid-cols-5 px-1 pt-1">' +
            '<a href="#app/dashboard" data-mnav="dashboard" class="mob-nav-link flex flex-col items-center justify-center py-1.5 text-[11px] font-semibold min-h-[48px]"><span class="material-symbols-outlined text-xl">home</span><span>Beranda</span></a>' +
            // 3 menu pertama sesuai peran (bukan menu yang sama untuk semua akun)
            navGroups.map(function (g) {
              var pendek = g.label.split(' ')[0].replace(/&/g, '');
              return '<a href="#app/' + g.id + '" data-mnav="' + g.id + '" class="mob-nav-link flex flex-col items-center justify-center py-1.5 text-[11px] font-semibold min-h-[48px]"><span class="material-symbols-outlined text-xl">' + g.icon + '</span><span class="truncate max-w-[72px]">' + esc(pendek) + '</span></a>';
            }).join('') +
            (navGroups.length < 3 ? new Array(3 - navGroups.length + 1).join('<span></span>') : '') +
            '<button type="button" id="btn-mob-more" class="flex flex-col items-center justify-center py-1.5 text-[11px] font-semibold text-slate-500 min-h-[48px]"><span class="material-symbols-outlined text-xl">apps</span><span>Menu</span></button>' +
          '</nav>' +
        '</div>';

      var roleSel = document.getElementById('desk-role-switch');
      if (roleSel) {
        roleSel.onchange = async function () {
          var res = await Auth.switchRole(roleSel.value);
          if (res && res.success) {
            toast(res.message, 'success');
            root.removeAttribute('data-role');
            _bootData = null;
            renderAppShell(groupId, subId);
          }
        };
      }
      document.getElementById('btn-logout-desk').onclick = function () { Auth.logout(); root.removeAttribute('data-role'); navigate('landing'); };
      document.getElementById('btn-refresh-data').onclick = function () {
        API.invalidate();
        toast('Menyegarkan data terbaru...', 'info');
        loadBootAndRender(groupId, subId, true);
      };

      var openMobileDrawer = function () {
        var cur = parseHash();
        var akar = document.getElementById('modal-root');
        if (!akar) return;
        akar.innerHTML = '<div id="nv-tirai" class="nv-tirai no-print"><div role="dialog" aria-modal="true" aria-label="Menu Navigasi SIM-SIRFAL" class="nv-panel nv-laci">' +
          '<div class="nv-kepala"><span class="nv-logo"><img src="img/logo.png" alt=""></span><span class="min-w-0"><span class="nv-nama block font-title truncate">' + esc(user.nama || 'SIM-SIRFAL') + '</span><span class="nv-sub block">' + esc(user.roleNama || user.role) + '</span></span>' +
            '<button type="button" onclick="UI.closeModal()" aria-label="Tutup menu" class="nv-tutup"><span class="material-symbols-outlined">close</span></button></div>' +
          (canSwitchRole ? '<div class="nv-peran"><label for="mob-role-sw">Masuk Sebagai (Akun / Jabatan)</label><select id="mob-role-sw">' + opsiPeran() + '</select></div>' : '') +
          '<nav aria-label="Menu utama aplikasi" class="nv-gulir">' + renderSidebarTreeHtml(tree, cur.group || groupId, cur.sub || subId) + '</nav>' +
          '<div class="nv-kaki"><div class="nv-status"><i></i><span><b>MAS Sirojul Athfal</b>Tersambung ke server</span></div>' +
            '<button type="button" onclick="Auth.logout();UI.closeModal();document.getElementById(\'app\').removeAttribute(\'data-role\');App.navigate(\'landing\')" class="nv-keluar"><span class="material-symbols-outlined text-base">logout</span><span>Keluar</span></button></div>' +
        '</div></div>';
        document.getElementById('nv-tirai').addEventListener('click', function (e) { if (e.target.id === 'nv-tirai') closeModal(); });
        var aktifM = akar.querySelector('[aria-current="page"]'); if (aktifM) aktifM.scrollIntoView({ block: 'center' });
        bindDrawerEvents();
        var mSel = document.getElementById('mob-role-sw');
        if (mSel) {
          mSel.onchange = async function () {
            await Auth.switchRole(mSel.value);
            closeModal();
            root.removeAttribute('data-role');
            _bootData = null;
            renderAppShell(groupId, subId);
          };
        }
      };

      function bindDrawerEvents() {
        var rootM = document.getElementById('modal-root');
        if (!rootM) return;
        rootM.querySelectorAll('[data-toggle-grp]').forEach(function (btn) {
          btn.onclick = function () {
            var gid = btn.getAttribute('data-toggle-grp');
            var subList = rootM.querySelector('[data-sublist="' + gid + '"]');
            if (subList) { subList.classList.add('nv-buka'); btn.setAttribute('aria-expanded', String(!subList.classList.toggle('hidden'))); subList.classList.toggle('flex', !subList.classList.contains('hidden')); }
          };
        });
        rootM.querySelectorAll('a[href^="#app/"]').forEach(function (a) {
          a.addEventListener('click', function () { closeModal(); });
        });
      }

      document.getElementById('btn-mob-more').onclick = openMobileDrawer;
      document.getElementById('btn-mob-drawer').onclick = openMobileDrawer;
    }

    // Update pohon menu sidebar desktop + highlight submenu aktif
    var navEl = document.getElementById('desk-sidebar-nav');
    if (navEl) {
      var gulir = navEl.scrollTop, pertama = !navEl.firstChild;
      navEl.innerHTML = renderSidebarTreeHtml(tree, groupId, subId);
      navEl.scrollTop = gulir;
      // Menu aktif selalu terlihat tanpa menggeser halaman
      var aktifNav = navEl.querySelector('.nv-anak [aria-current="page"]') || navEl.querySelector('[aria-current="page"]');
      if (aktifNav) { var ka = aktifNav.getBoundingClientRect(), kn = navEl.getBoundingClientRect(); if (ka.bottom > kn.bottom - 8 || ka.top < kn.top + 8) navEl.scrollTop += ka.top - kn.top - (pertama ? kn.height / 2 : kn.height / 3); }
      navEl.querySelectorAll('[data-toggle-grp]').forEach(function (btn) {
        btn.onclick = function () {
          var gid = btn.getAttribute('data-toggle-grp');
          var first = btn.getAttribute('data-first-sub');
          _expandedGroup = gid;
          navigate('app/' + gid + (first ? '/' + first : ''));
        };
      });
    }

    document.querySelectorAll('.mob-nav-link').forEach(function (a) {
      var active = a.getAttribute('data-mnav') === groupId;
      if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      a.className = 'mob-nav-link flex flex-col items-center justify-center py-1.5 text-[11px] font-semibold min-h-[48px] ' +
        (active ? 'text-light-primary dark:text-dark-primary' : 'text-slate-500 dark:text-slate-400');
    });

    var bc = document.getElementById('page-breadcrumb');
    if (bc) bc.textContent = activeGroupObj.label + ' • ' + (user.roleNama || user.role);
    var titleEl = document.getElementById('page-title');
    if (titleEl) titleEl.textContent = activeSubObj ? activeSubObj.label : activeGroupObj.label;

    loadBootAndRender(groupId, subId, false);
  }

  /* v1.11 MENU INSTAN: gambar ulang diam-diam bila data di latar berubah (tidak saat pengguna mengetik) */
  var _ketik = false, _gambarUlang = 0, _rerenderTimer = null;
  function pasangPercepatan() {
    if (global.__sirfalCepat) return;
    global.__sirfalCepat = true;
    var pre = function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href^="#app/"]') : null;
      if (a) API.prefetchRoute(a.getAttribute('href'));
    };
    document.addEventListener('mouseover', pre, { passive: true });
    document.addEventListener('touchstart', pre, { passive: true });
    document.addEventListener('input', function (e) { if (e.target && e.target.closest && e.target.closest('#app-main-content')) _ketik = true; }, true);
    global.addEventListener('sirfal:data-baru', function (e) {
      if (!e.detail || e.detail.route !== global.location.hash) return;
      if (_ketik || _gambarUlang >= 2 || document.getElementById('sirfal-modal-backdrop')) return;
      var ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.closest('#app-main-content')) return;
      clearTimeout(_rerenderTimer);
      _rerenderTimer = setTimeout(function () {
        var p = parseHash();
        if (p.route !== 'app' || _ketik) return;
        _gambarUlang++;
        var y = global.scrollY;
        loadBootAndRender(p.group, p.sub, false, true);
        setTimeout(function () { global.scrollTo(0, y); }, 60);
      }, 350);
    });
    setTimeout(function () { API.prefetchSemua(12); }, 2500);
  }

  function loadBootAndRender(groupId, subId, force, diamDiam) {
    var main = document.getElementById('app-main-content');
    if (!main) return;
    pasangPercepatan();
    _ketik = false;
    if (!diamDiam) _gambarUlang = 0;

    var sudahDigambar = false;
    var paintModule = function (boot) {
      sudahDigambar = true;
      _bootData = boot;
      _adaDataAkun = true;
      global.App.bootData = boot;
      cekVersiServer();
      setTimeout(muatPustakaNanti, 700);
      if (boot && boot.berkasUsang && boot.berkasUsang.length) setTimeout(function () { bannerBerkasUsang(main, boot.berkasUsang); }, 0);
      // v1.13.1: file tampilan yang belum termuat → pesan jelas, bukan layar kosong
      var butuh = { dashboard: 'DashboardView', master: 'MasterView', akademik: 'AkademikViews', ekskul: 'EkskulView', presensi_guru: 'AkademikViews', ppdb: 'AdminViews', kesiswaan: 'AkademikViews', keuangan: 'KeuanganView', osis: 'OsisView', profil_madrasah: 'ProfilMadrasahView', administrasi: 'AdministrasiView', ujian_adm: 'UjianAdmView', tpg: 'TpgView', bukuinduk: 'BukuIndukView', penilaian: 'PenilaianView', informasi: 'AdminViews', sistem: 'AdminViews', profil: 'ProfilView' }[groupId] || 'DashboardView';
      if (typeof global[butuh] === 'undefined') {
        tampilGagal(main, 'Berkas tampilan untuk menu ini belum termuat (' + butuh + ').', 'Kemungkinan berkas di folder frontend/js/views/ belum terunggah, salah folder, atau browser masih memakai cache lama. Klik "Bersihkan cache & muat ulang". Bila tetap, unggah ulang seluruh folder frontend dari paket terbaru.', groupId, subId);
        return;
      }
      try { gambarModul(boot); }
      catch (err) {
        if (global.console) console.error(err);
        tampilGagal(main, 'Halaman gagal ditampilkan: ' + (err && err.message ? err.message : String(err)), 'Biasanya terjadi karena berkas frontend tercampur versi lama & baru (cache). Klik "Bersihkan cache & muat ulang". Bila tetap, unggah ulang seluruh folder frontend dari paket yang sama.', groupId, subId);
      }
    };
    var gambarModul = function (boot) {
      switch (groupId) {
        case 'dashboard':  DashboardView.render(main, boot); break;
        case 'master':     MasterView.render(main, subId); break;
        case 'akademik':   AkademikViews.renderAkademik(main, subId); break;
        case 'ekskul':     EkskulView.render(main, subId); break;
        case 'presensi_guru': AkademikViews.renderPresensiGuruUtama(main); break;
        case 'ppdb':       AdminViews.renderPpdbUtama(main); break;
        case 'kesiswaan':  AkademikViews.renderKesiswaan(main, subId); break;
        case 'keuangan':   KeuanganView.render(main, subId); break;
        case 'osis':       OsisView.render(main, subId); break;
        case 'profil_madrasah': ProfilMadrasahView.render(main, subId); break;
        case 'administrasi': AdministrasiView.render(main, subId); break;
        case 'tpg':        TpgView.render(main, subId); break;
        case 'ujian_adm':  UjianAdmView.render(main, subId); break;
        case 'bukuinduk':  BukuIndukView.render(main, subId); break;
        case 'penilaian':  PenilaianView.render(main, subId); break;
        case 'informasi':  AdminViews.renderInformasi(main, subId); break;
        case 'sistem':     AdminViews.renderSistem(main, subId); break;
        case 'profil':     ProfilView.render(main); break;
        default:           DashboardView.render(main, boot);
      }
    };

    if (_bootData && !force) {
      paintModule(_bootData);
      if (groupId === 'dashboard') {
        API.swr('app.boot', {}, function (fresh, fromCache) {
          if (!fromCache && parseHash().group === 'dashboard') { paintModule(fresh); cekPengumuman(fresh); }
        });
      }
      return;
    }

    API.swr('app.boot', {}, function (boot, fromCache) {
      // Perbarui daftar peran (akun guru + jabatan) yang tersimpan di perangkat
      if (!fromCache && boot && boot.user && Array.isArray(boot.user.roles)) {
        var su = API.getStoredUser();
        if (su && JSON.stringify(su.roles || []) !== JSON.stringify(boot.user.roles)) {
          su.roles = boot.user.roles;
          API.setSession(API.getToken(), su);
          document.getElementById('app').removeAttribute('data-role');
          renderAppShell(groupId, subId);
          return;
        }
      }
      if (parseHash().route === 'app') { paintModule(boot); if (!fromCache) cekPengumuman(boot); }
    }, { force: force, onError: function (pesan) {
      if (!sudahDigambar && parseHash().route === 'app') tampilGagal(main, pesan || 'Gagal memuat data dari server.', 'Periksa koneksi internet. Bila koneksi baik: buka Apps Script → pastikan tidak ada berkas .gs yang error (tanda merah) → Terapkan → Kelola deployment → Versi baru.', groupId, subId);
    } });
    // pengaman: server tidak menjawab sama sekali
    setTimeout(function () {
      if (!sudahDigambar && parseHash().route === 'app' && document.getElementById('app-main-content') === main && !main.querySelector('[data-galat-muat]')) {
        tampilGagal(main, 'Server belum menjawab setelah 25 detik.', 'Apps Script mungkin sedang lambat atau URL di config.js salah. Coba lagi; bila terus terjadi, buka URL /exec?ping=1 di browser untuk memastikan server aktif.', groupId, subId);
      }
    }, 25000);
  }

  /** v1.13.14: jendela pengumuman, hanya di dashboard & dari data server terbaru. Bila gagal, portal tetap jalan. */
  function cekPengumuman(boot) {
    if (parseHash().group !== 'dashboard') return;
    try { if (global.PengumumanPortal) PengumumanPortal.cek(boot); } catch (e) { if (global.console) console.error(e); }
  }

  var _pustakaDipicu = false;
  function muatPustakaNanti() {
    if (_pustakaDipicu) return; _pustakaDipicu = true;
    var jalan = function () { try { if (global.MuatLib) MuatLib.semua(); } catch (e) {} };
    if (global.requestIdleCallback) requestIdleCallback(jalan, { timeout: 3000 }); else setTimeout(jalan, 300);
  }
  /* ---------- v1.13.1 Pengaman tampilan: tidak pernah blank ---------- */
  var VERSI_TAMPILAN = '1.27.0';
  function tampilGagal(main, pesan, saran, groupId, subId) {
    if (!main) return;
    main.innerHTML = '<div class="max-w-xl mx-auto my-10 sirfal-card p-6 flex flex-col gap-4 view-enter" data-galat-muat role="alert">' +
      '<div class="flex items-start gap-3"><span class="w-11 h-11 shrink-0 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center"><span class="material-symbols-outlined">error</span></span>' +
      '<div><h2 class="font-title font-bold text-lg">Halaman belum bisa ditampilkan</h2><p class="text-sm text-slate-700 dark:text-slate-200 mt-1 break-words">' + esc(pesan) + '</p></div></div>' +
      '<p class="text-xs text-slate-500 leading-relaxed">' + esc(saran) + '</p>' +
      '<p class="text-[11px] text-slate-400">Versi tampilan ' + VERSI_TAMPILAN + (global.API_VERSI_SERVER ? ' • versi server ' + esc(global.API_VERSI_SERVER) : '') + '</p>' +
      '<div class="flex flex-wrap gap-2"><button type="button" data-galat-ulang class="btn-pill btn-primary text-sm">Coba lagi</button><button type="button" data-galat-reset class="btn-pill btn-outline text-sm">Bersihkan cache & muat ulang</button></div></div>';
    main.querySelector('[data-galat-ulang]').onclick = function () { _bootData = null; loadBootAndRender(groupId, subId, true); };
    // diagnosis otomatis: berkas .gs mana yang hilang/usang (tanpa perlu login)
    try {
      API.call('ping', {}, { force: true, noBatch: true }).then(function (r) {
        var kartu = main.querySelector('[data-galat-muat]'); if (!kartu || !r || !r.success || !r.data) return;
        var list = r.data.berkasUsang || [];
        var info = document.createElement('div');
        info.className = 'text-xs p-3 rounded-xl ' + (list.length ? 'bg-amber-50 text-amber-900 border border-amber-200' : 'bg-emerald-50 text-emerald-800');
        info.innerHTML = list.length ? '<b>Penyebab ditemukan:</b> berkas Apps Script berikut hilang/usang. Ganti seluruh isinya dengan versi terbaru, lalu Terapkan → Versi baru:' + daftarBerkasHtml(list) : 'Server aktif (versi ' + esc(r.data.version || '?') + ') dan semua berkas .gs lengkap.';
        kartu.insertBefore(info, kartu.querySelector('[data-galat-ulang]').parentNode);
      }).catch(function () {});
    } catch (e) {}
    main.querySelector('[data-galat-reset]').onclick = bersihkanCache;
  }
  /** Hapus service worker, cache PWA & cache data (sesi login TETAP), lalu muat ulang */
  function bersihkanCache() {
    var tugas = [];
    try { if (navigator.serviceWorker) tugas.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); })); } catch (e) {}
    try { if (global.caches) tugas.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })); } catch (e) {}
    try { API.clearCache && API.clearCache(); } catch (e) {}
    try { Object.keys(localStorage).forEach(function (k) { if (/^sirfal_(swr|cache|prefetch)/i.test(k)) localStorage.removeItem(k); }); } catch (e) {}
    Promise.all(tugas).catch(function () {}).then(function () { global.location.replace(global.location.pathname + '?segar=' + Date.now() + global.location.hash); });
  }
  var _versiDiperingatkan = false;
  function cekVersiServer() {
    var v = global.API_VERSI_SERVER;
    if (!v || _versiDiperingatkan || v === VERSI_TAMPILAN) return;
    var bagi = function (x) { return String(x).split('.').map(Number); }, s = bagi(v), f = bagi(VERSI_TAMPILAN);
    if (s[0] === f[0] && s[1] === f[1]) return; // beda patch saja: aman
    _versiDiperingatkan = true;
    UI.toast('Versi server (' + v + ') berbeda dengan versi tampilan (' + VERSI_TAMPILAN + '). Perbarui ' + (s[1] < f[1] || s[0] < f[0] ? 'Apps Script: tempel berkas .gs terbaru lalu Terapkan → Versi baru.' : 'berkas frontend di GitHub/Vercel.'), 'warning');
  }
  /** v1.13.2: peringatan Superadmin — berkas .gs di Apps Script ada yang hilang/usang */
  function daftarBerkasHtml(list) {
    return '<ul class="mt-1 flex flex-wrap gap-1.5">' + list.map(function (b) { return '<li class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-semibold" title="' + esc(b.status) + '">' + esc(b.berkas) + '</li>'; }).join('') + '</ul>';
  }
  function bannerBerkasUsang(main, list) {
    if (!main || main.querySelector('[data-berkas-usang]')) return;
    var d = document.createElement('div');
    d.setAttribute('data-berkas-usang', '1');
    d.className = 'mb-4 p-4 rounded-2xl border border-amber-300 bg-amber-50 text-amber-900 text-sm flex flex-col gap-1';
    d.innerHTML = '<b>⚠ ' + list.length + ' berkas Apps Script (.gs) belum diperbarui</b><span class="text-xs">Sebagian fitur bisa error atau kosong. Buka Apps Script → ganti seluruh isi berkas berikut dengan versi terbaru (panduan-instalasi.html → tombol Salin) → Simpan → Terapkan → Kelola deployment → Versi baru:</span>' + daftarBerkasHtml(list);
    main.insertBefore(d, main.firstChild);
  }
  global.SirfalPerbaikan = { bersihkanCache: bersihkanCache };

  function routeNow() {
    var parsed = parseHash();
    _currentRoute = parsed.route;
    var root = document.getElementById('app');
    if (!root) return;

    if (parsed.route !== 'app') root.removeAttribute('data-role');

    if (parsed.route === 'landing') PublicViews.renderLanding(root);
    else if (parsed.route === 'ppdb') PublicViews.renderPpdb(root, parsed.param);
    else if (parsed.route === 'kwitansi') PublicViews.renderKwitansiVerify(root, parsed.param);
    else if (parsed.route === 'surat') AdministrasiView.renderTautan(root, parsed.param);
    else if (parsed.route === 'login') PublicViews.renderLogin(root);
    else renderAppShell(parsed.group, parsed.sub);
  }

  function toggleTheme() {
    var html = document.documentElement;
    var isDark = html.classList.toggle('dark');
    try { localStorage.setItem('sirfal_theme', isDark ? 'dark' : 'light'); } catch (e) {}
  }

  function initTheme() {
    try {
      if (localStorage.getItem('sirfal_theme') === 'dark') {
        document.documentElement.classList.add('dark');
      }
    } catch (e) {}
  }

  /** v1.13.15: saat logout, data akun langsung dibuang dari memori */
  function lupakanDataAkun() { _bootData = null; global.App.bootData = null; }
  /**
   * v1.13.15: masuk portal setelah login. Bila halaman ini pernah memuat data akun lain, halaman dimuat ulang
   * agar seluruh data akun sebelumnya (termasuk yang disimpan tiap menu) benar-benar bersih.
   */
  function masukPortal() {
    if (!_adaDataAkun) { navigate('app/dashboard'); return; }
    lupakanDataAkun();
    global.history.replaceState(null, '', '#app/dashboard');
    global.location.reload();
  }

  global.App = {
    navigate: navigate,
    masukPortal: masukPortal,
    lupakanDataAkun: lupakanDataAkun,
    toggleTheme: toggleTheme,
    currentRoute: function () { return _currentRoute; },
    bootData: null
  };

  /* v1.11: tombol mata (tampil/sembunyikan) otomatis untuk setiap kolom kata sandi */
  function pasangMataSandi(akar) {
    (akar || document).querySelectorAll('input[type="password"]:not([data-mata])').forEach(function (inp) {
      inp.setAttribute('data-mata', '1');
      var bungkus = document.createElement('div');
      bungkus.className = 'relative ' + (inp.classList.contains('w-full') || inp.closest('label,.flex-col') ? 'w-full' : '');
      inp.parentNode.insertBefore(bungkus, inp);
      bungkus.appendChild(inp);
      inp.classList.add('w-full'); inp.style.paddingRight = '2.75rem';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-mata-sandi absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-light-primary dark:text-slate-400';
      btn.setAttribute('aria-label', 'Tampilkan kata sandi'); btn.title = 'Tampilkan kata sandi';
      btn.innerHTML = '<span class="material-symbols-outlined text-[20px]">visibility</span>';
      btn.onclick = function () {
        var lihat = inp.type === 'password';
        inp.type = lihat ? 'text' : 'password';
        btn.firstChild.textContent = lihat ? 'visibility_off' : 'visibility';
        btn.title = lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi';
        btn.setAttribute('aria-label', btn.title);
        inp.focus();
      };
      bungkus.appendChild(btn);
    });
  }
  global.UI.pasangMataSandi = pasangMataSandi;
  try {
    new MutationObserver(function (m) {
      for (var i = 0; i < m.length; i++) if (m[i].addedNodes.length) { pasangMataSandi(document); break; }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}

  /* ---------- v1.12.6 PWA: tombol "Pasang Aplikasi" (Android/Chrome/Edge) & petunjuk iPhone ---------- */
  var Pwa = (function () {
    var tunda = null, KUNCI = 'sirfal_pwa_tutup';
    var terpasang = function () {
      return (global.matchMedia && (global.matchMedia('(display-mode: fullscreen)').matches || global.matchMedia('(display-mode: standalone)').matches)) || global.navigator.standalone === true;
    };
    var ios = function () { return /iphone|ipad|ipod/i.test(global.navigator.userAgent) && !global.MSStream; };
    var ditutup = function () { try { return Number(localStorage.getItem(KUNCI) || 0) > Date.now(); } catch (e) { return false; } };
    var hapus = function () { var el = document.getElementById('pwa-pasang'); if (el) el.remove(); };
    var tampil = function () {
      if (terpasang() || ditutup() || document.getElementById('pwa-pasang') || (!tunda && !ios())) return;
      var el = document.createElement('div');
      el.id = 'pwa-pasang'; el.className = 'pwa-pasang no-print'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Pasang aplikasi');
      el.innerHTML = '<img src="img/icon-192.png" alt=""><span>Pasang SIM-SIRFAL di HP</span><button type="button" class="pwa-ya">Pasang</button><button type="button" class="pwa-tutup" aria-label="Tutup">✕</button>';
      document.body.appendChild(el);
      el.querySelector('.pwa-tutup').onclick = function () { try { localStorage.setItem(KUNCI, String(Date.now() + 7 * 864e5)); } catch (e) {} hapus(); };
      el.querySelector('.pwa-ya').onclick = pasang;
    };
    var pasang = function () {
      if (tunda) {
        tunda.prompt();
        tunda.userChoice.then(function (c) { if (c && c.outcome === 'accepted') hapus(); tunda = null; }).catch(function () {});
        return;
      }
      if (ios() && global.UI && UI.openModal) {
        UI.openModal('Pasang di iPhone / iPad',
          '<ol class="list-decimal pl-5 flex flex-col gap-2 text-sm">' +
            '<li>Buka halaman ini di <b>Safari</b>.</li>' +
            '<li>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas).</li>' +
            '<li>Pilih <b>Tambahkan ke Layar Utama</b>, lalu <b>Tambah</b>.</li>' +
            '<li>Buka SIM-SIRFAL dari ikon di layar utama — tampil layar penuh tanpa bilah browser.</li>' +
          '</ol>');
      }
    };
    global.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); tunda = e; tampil(); });
    global.addEventListener('appinstalled', function () { tunda = null; hapus(); });
    return { tampil: tampil, pasang: pasang, terpasang: terpasang };
  })();
  global.Pwa = Pwa;

  try { if (/[?&]reset=1\b/.test(global.location.search)) { bersihkanCache(); return; } } catch (e) {}
  initTheme();
  global.addEventListener('hashchange', routeNow);
  global.addEventListener('DOMContentLoaded', function () {
    routeNow();
    if ('serviceWorker' in navigator && global.location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
    if (Pwa.terpasang()) document.documentElement.classList.add('pwa-terpasang');
    // v1.13.2: pustaka PDF/Excel/QR dimuat di latar belakang SETELAH halaman tampil
    // (dipicu setelah halaman pertama selesai digambar — lihat muatPustakaNanti di paintModule; cadangan 8 detik)
    setTimeout(muatPustakaNanti, 8000);
    // v1.13.2: versi baru terpasang (service worker baru aktif) → muat ulang sekali agar tidak tercampur versi
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (document.getElementById('layar-kuis')) return;   // jangan memuat ulang saat siswa mengerjakan kuis
        try { if (sessionStorage.getItem('sirfal_sw_reload')) return; sessionStorage.setItem('sirfal_sw_reload', '1'); } catch (e) {}
        global.location.reload();
      });
    }
    setTimeout(Pwa.tampil, 2500); // iPhone tidak punya beforeinstallprompt → tampilkan petunjuk
  });
})(window);
