/**
 * app.js — Router SPA Instan, Komponen UI Global, Shell Responsif (Sidebar Desktop + Bottom Tab Mobile),
 * Theme Toggle, dan Registrasi PWA Service Worker.
 */
(function (global) {
  'use strict';

  var _currentRoute = 'landing';
  var _bootData = null;

  /* ==========================================================================
   * 1. KOMPONEN UI GLOBAL (Toast, Modal, Tabel Responsif -> Kartu Mobile)
   * ========================================================================== */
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
        '<div role="dialog" aria-modal="true" class="w-full max-w-xl rounded-3xl bg-white dark:bg-dark-surface p-6 shadow-2xl border border-slate-200/60 dark:border-white/10 max-h-[90vh] overflow-y-auto">' +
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
    if (/^(Lunas|Hadir|Aktif|Disetujui|Disahkan|Terverifikasi|Selesai|Lulus|OK)$/i.test(s)) {
      cls = 'bg-mint-surface text-on-mint-surface dark:bg-emerald-950 dark:text-emerald-300';
    } else if (/^(Menunggu|Menunggu Verifikasi|Menunggu Supervisi|Izin|Sakit|Pembinaan|SP 1|Perlu Perbaikan|Berjalan)$/i.test(s)) {
      cls = 'bg-warning-bg text-amber-900 dark:bg-amber-950 dark:text-amber-300';
    } else if (/^(Terlambat|Alfa|Ditolak|Tidak Lulus|SP 2|SP 3|Di Luar Radius)$/i.test(s)) {
      cls = 'bg-danger-bg text-danger dark:bg-red-950 dark:text-red-300';
    } else if (/^(Daftar Ulang|Terdaftar)$/i.test(s)) {
      cls = 'bg-info-bg text-info';
    }
    return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ' + cls + '">' + esc(s) + '</span>';
  }

  /**
   * Tabel Desktop + Daftar Kartu Mobile Otomatis (PRD Bagian 7)
   */
  function responsiveTable(rows, cols) {
    if (!rows || !rows.length) {
      return '<p class="text-sm text-slate-500 py-6 text-center">Belum ada data untuk ditampilkan.</p>';
    }
    var desktopHtml =
      '<div class="hidden md:block overflow-x-auto">' +
        '<table class="w-full text-left border-collapse">' +
          '<thead><tr class="border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 text-xs font-semibold">' +
            cols.map(function (c) { return '<th class="py-3 px-3 whitespace-nowrap">' + esc(c.label) + '</th>'; }).join('') +
          '</tr></thead>' +
          '<tbody class="divide-y divide-slate-100 dark:divide-white/5 text-sm">' +
            rows.slice(0, 100).map(function (r) {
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
        rows.slice(0, 60).map(function (r) {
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

    return desktopHtml + mobileHtml;
  }

  global.UI = {
    esc: esc,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    statusBadge: statusBadge,
    responsiveTable: responsiveTable
  };

  /* ==========================================================================
   * 2. SHELL APLIKASI TERINTEGRASI & ROUTER SPA INSTAN (0ms CLICK)
   * ========================================================================== */
  function navigate(route) {
    global.location.hash = '#' + route;
  }

  function parseHash() {
    var h = (global.location.hash || '#landing').replace(/^#/, '');
    if (h.indexOf('kwitansi=') === 0) return { route: 'kwitansi', param: decodeURIComponent(h.slice(9)) };
    if (h === 'kwitansi') return { route: 'kwitansi', param: '' };
    if (h === 'ppdb') return { route: 'ppdb', param: 'daftar' };
    if (h === 'ppdb-cek') return { route: 'ppdb', param: 'cek' };
    if (h === 'login' || h === 'darurat') return { route: 'login', param: '' };
    if (h.indexOf('app/') === 0) return { route: 'app', param: h.slice(4) || 'dashboard' };
    if (h === 'app') return { route: 'app', param: 'dashboard' };
    return { route: 'landing', param: '' };
  }

  function renderAppShell(moduleId) {
    var user = API.getStoredUser();
    if (!user || !API.getToken()) {
      navigate('login');
      return;
    }

    var menus = Auth.getMenusForRole(user.role);
    if (!menus.some(function (m) { return m.id === moduleId; })) {
      moduleId = menus[0].id;
    }

    var root = document.getElementById('app');
    var shellAlreadyMounted = !!document.getElementById('app-main-content') && root.getAttribute('data-role') === user.role;

    if (!shellAlreadyMounted) {
      root.setAttribute('data-role', user.role);
      var mobilePrimary = menus.slice(0, 4);
      var mobileExtra = menus.slice(4);
      var canSwitchRole = user.baseRole === 'SUPERADMIN' || user.darurat || API.isDemoMode();

      root.innerHTML =
        '<div class="min-h-screen flex flex-col md:flex-row">' +
          /* Desktop Persistent Left Sidebar */
          '<aside class="hidden md:flex w-64 shrink-0 bg-white dark:bg-dark-surface border-r border-slate-200/70 dark:border-white/10 flex-col justify-between p-5 sticky top-0 h-screen overflow-y-auto">' +
            '<div class="flex flex-col gap-5">' +
              '<a href="#landing" class="flex items-center gap-3 px-1">' +
                '<div class="w-10 h-10 rounded-xl bg-light-primary text-white flex items-center justify-center shadow-sm"><span class="material-symbols-outlined">mosque</span></div>' +
                '<div><p class="font-title font-bold text-base leading-tight">SIM-SIRFAL</p><p class="text-[11px] text-slate-500">Manajemen Madrasah</p></div>' +
              '</a>' +

              (canSwitchRole ?
                '<div class="p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 border border-slate-200/60 dark:border-white/10">' +
                  '<label for="desk-role-switch" class="text-[11px] font-semibold text-slate-500 block mb-1">Sudut Pandang Peran</label>' +
                  '<select id="desk-role-switch" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface text-xs font-semibold py-1.5">' +
                    Auth.ALL_ROLES.map(function (r) { return '<option value="' + r.kode + '" ' + (r.kode === user.role ? 'selected' : '') + '>' + esc(r.nama) + '</option>'; }).join('') +
                  '</select>' +
                '</div>' : '') +

              '<nav aria-label="Menu utama aplikasi" class="flex flex-col gap-1">' +
                menus.map(function (m) {
                  return '<a href="#app/' + m.id + '" data-nav="' + m.id + '" class="desk-nav-link flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm font-semibold transition-colors min-h-[44px]">' +
                    '<span class="material-symbols-outlined text-lg">' + m.icon + '</span><span>' + esc(m.label) + '</span>' +
                  '</a>';
                }).join('') +
              '</nav>' +
            '</div>' +

            '<div class="flex flex-col gap-2 pt-4 border-t border-slate-200/70 dark:border-white/10">' +
              '<div class="p-3 rounded-2xl bg-mint-surface text-on-mint-surface dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-2.5 text-xs">' +
                '<span class="material-symbols-outlined text-lg">cloud_done</span>' +
                '<div><p class="font-bold">' + (API.isDemoMode() ? 'Mode Pratinjau' : 'Google Workspace') + '</p><p class="opacity-80">Cache Turbo Aktif</p></div>' +
              '</div>' +
              '<button type="button" id="btn-logout-desk" class="btn-pill btn-outline text-xs w-full justify-start"><span class="material-symbols-outlined text-base">logout</span><span>Keluar</span></button>' +
            '</div>' +
          '</aside>' +

          /* Main Workspace */
          '<div class="flex-1 min-w-0 flex flex-col pb-24 md:pb-8">' +
            '<header class="px-4 sm:px-8 py-4 flex items-center justify-between gap-3 sticky top-0 z-20 bg-light-background/90 dark:bg-dark-bg/90 backdrop-blur">' +
              '<div class="min-w-0">' +
                '<p class="text-xs text-slate-500 truncate">Tahun Akademik 2026/2027 • ' + esc(user.roleNama || user.role) + '</p>' +
                '<h1 id="page-title" class="font-headline font-bold text-lg sm:text-2xl truncate">Dashboard Utama</h1>' +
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

            '<main id="app-main-content" class="px-4 sm:px-8 max-w-[1360px] w-full mx-auto"></main>' +
          '</div>' +

          /* Mobile Bottom Navigation (Maks 5 Item Sesuai PRD 7) */
          '<nav aria-label="Navigasi ponsel" class="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-dark-surface/95 backdrop-blur border-t border-slate-200/70 dark:border-white/10 mobile-bottom-nav grid grid-cols-5 px-1 pt-1">' +
            mobilePrimary.map(function (m) {
              return '<a href="#app/' + m.id + '" data-mnav="' + m.id + '" class="mob-nav-link flex flex-col items-center justify-center py-1.5 text-[11px] font-semibold min-h-[48px]">' +
                '<span class="material-symbols-outlined text-xl">' + m.icon + '</span><span class="truncate max-w-[64px]">' + esc(m.label.split(' ')[0]) + '</span>' +
              '</a>';
            }).join('') +
            '<button type="button" id="btn-mob-more" class="flex flex-col items-center justify-center py-1.5 text-[11px] font-semibold text-slate-500 min-h-[48px]">' +
              '<span class="material-symbols-outlined text-xl">apps</span><span>Lainnya</span>' +
            '</button>' +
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
            renderAppShell(moduleId);
          }
        };
      }
      document.getElementById('btn-logout-desk').onclick = function () { Auth.logout(); root.removeAttribute('data-role'); navigate('landing'); };
      document.getElementById('btn-refresh-data').onclick = function () {
        API.invalidate();
        toast('Menyegarkan data terbaru...', 'info');
        loadBootAndRender(moduleId, true);
      };
      document.getElementById('btn-mob-more').onclick = function () {
        openModal('Menu Lainnya & Akun',
          '<div class="flex flex-col gap-2">' +
            mobileExtra.map(function (m) {
              return '<a href="#app/' + m.id + '" onclick="UI.closeModal()" class="flex items-center gap-3 p-3 rounded-2xl bg-light-surface-low dark:bg-dark-surface-2 font-semibold text-sm"><span class="material-symbols-outlined">' + m.icon + '</span><span>' + esc(m.label) + '</span></a>';
            }).join('') +
            (canSwitchRole ?
              '<div class="pt-2 border-t border-slate-200 dark:border-white/10"><label class="text-xs font-semibold block mb-1">Ganti Peran</label><select id="mob-role-sw" class="w-full rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
                Auth.ALL_ROLES.map(function (r) { return '<option value="' + r.kode + '" ' + (r.kode === user.role ? 'selected' : '') + '>' + esc(r.nama) + '</option>'; }).join('') +
              '</select></div>' : '') +
            '<button type="button" onclick="Auth.logout();UI.closeModal();document.getElementById(\'app\').removeAttribute(\'data-role\');App.navigate(\'landing\')" class="btn-pill bg-danger-bg text-danger text-sm mt-2">Keluar dari Akun</button>' +
          '</div>'
        );
        var mSel = document.getElementById('mob-role-sw');
        if (mSel) {
          mSel.onchange = async function () {
            await Auth.switchRole(mSel.value);
            closeModal();
            root.removeAttribute('data-role');
            _bootData = null;
            renderAppShell(moduleId);
          };
        }
      };
    }

    // Highlight navigasi aktif dalam 0ms
    document.querySelectorAll('.desk-nav-link').forEach(function (a) {
      var active = a.getAttribute('data-nav') === moduleId;
      a.className = 'desk-nav-link flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm font-semibold transition-colors min-h-[44px] ' +
        (active ? 'bg-light-primary text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-light-surface-low dark:hover:bg-dark-surface-2');
    });
    document.querySelectorAll('.mob-nav-link').forEach(function (a) {
      var active = a.getAttribute('data-mnav') === moduleId;
      a.className = 'mob-nav-link flex flex-col items-center justify-center py-1.5 text-[11px] font-semibold min-h-[48px] ' +
        (active ? 'text-light-primary dark:text-dark-primary' : 'text-slate-500 dark:text-slate-400');
    });

    var activeMenu = menus.filter(function (m) { return m.id === moduleId; })[0] || menus[0];
    var titleEl = document.getElementById('page-title');
    if (titleEl) titleEl.textContent = activeMenu.label;

    loadBootAndRender(moduleId, false);
  }

  function loadBootAndRender(moduleId, force) {
    var main = document.getElementById('app-main-content');
    if (!main) return;

    var paintModule = function (boot) {
      _bootData = boot;
      global.App.bootData = boot;
      switch (moduleId) {
        case 'dashboard':  DashboardView.render(main, boot); break;
        case 'master':     MasterView.render(main); break;
        case 'presensi':   AkademikViews.renderPresensi(main); break;
        case 'akademik':   AkademikViews.renderAkademik(main); break;
        case 'kesiswaan':  AkademikViews.renderKesiswaan(main); break;
        case 'keuangan':   KeuanganView.render(main); break;
        case 'ppdb':       AdminViews.renderPpdbCms(main); break;
        case 'pengaturan': AdminViews.renderSystem(main); break;
        default:           DashboardView.render(main, boot);
      }
    };

    if (_bootData && !force) {
      paintModule(_bootData);
      if (moduleId === 'dashboard') {
        API.swr('app.boot', {}, function (fresh, fromCache) {
          if (!fromCache && parseHash().param === 'dashboard') paintModule(fresh);
        });
      }
      return;
    }

    API.swr('app.boot', {}, function (boot) {
      if (parseHash().route === 'app') paintModule(boot);
    }, { force: force });
  }

  function routeNow() {
    var parsed = parseHash();
    _currentRoute = parsed.route;
    var root = document.getElementById('app');
    if (!root) return;

    if (parsed.route !== 'app') root.removeAttribute('data-role');

    if (parsed.route === 'landing') PublicViews.renderLanding(root);
    else if (parsed.route === 'ppdb') PublicViews.renderPpdb(root, parsed.param);
    else if (parsed.route === 'kwitansi') PublicViews.renderKwitansiVerify(root, parsed.param);
    else if (parsed.route === 'login') PublicViews.renderLogin(root);
    else renderAppShell(parsed.param);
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

  global.App = {
    navigate: navigate,
    toggleTheme: toggleTheme,
    currentRoute: function () { return _currentRoute; },
    bootData: null
  };

  initTheme();
  global.addEventListener('hashchange', routeNow);
  global.addEventListener('DOMContentLoaded', function () {
    routeNow();
    if ('serviceWorker' in navigator && global.location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  });
})(window);
