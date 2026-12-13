/**
 * auth.js — Autentikasi Kode Pegawai (Guru/Staf), NISN (Siswa/Wali), & Admin Darurat
 * Tanpa Google OAuth. Dilengkapi Struktur Menu Hierarki 7 Grup + Submenu Lengkap.
 */
(function (global) {
  'use strict';

  var ALL_ROLES = [
    { kode: 'SUPERADMIN', nama: 'Superadmin', desc: 'Akses penuh seluruh modul, role, keamanan, backup & CMS' },
    { kode: 'KEPSEK', nama: 'Kepala Sekolah', desc: 'Dashboard madrasah, supervisi, izin, keuangan (lihat)' },
    { kode: 'BENDAHARA', nama: 'Bendahara', desc: 'Pembayaran, kas, settingan keuangan, laporan & BOS' },
    { kode: 'WAKA_KURIKULUM', nama: 'Waka Kurikulum', desc: 'Jadwal, mapel, kelas, LMS, CBT, E-Raport, jurnal, bank soal' },
    { kode: 'WAKA_KESISWAAN', nama: 'Waka Kesiswaan', desc: 'Presensi siswa/guru, izin, pelanggaran, BK, PPDB, ekskul' },
    { kode: 'PEMBINA_OSIS', nama: 'Pembina OSIS', desc: 'Publikasi, kalender kegiatan, pengumuman, galeri foto' },
    { kode: 'PEMBINA_EKSKUL', nama: 'Pembina Ekstrakurikuler', desc: 'Daftar ekskul, jurnal pertemuan, presensi & nilai ekskul' },
    { kode: 'WALI_KELAS', nama: 'Wali Kelas', desc: 'Siswa binaan, rekap presensi, izin, nilai & rapor kelas' },
    { kode: 'GURU', nama: 'Guru', desc: 'Jurnal mengajar, input nilai, LMS, CBT, bank soal, presensi' },
    { kode: 'SISWA', nama: 'Siswa', desc: 'Jadwal, LMS, CBT, nilai/rapor, presensi, perpustakaan, tagihan' },
    { kode: 'ORTU', nama: 'Orang Tua / Wali Murid', desc: 'Pantau presensi, nilai/rapor, tagihan & riwayat bayar anak' },
    { kode: 'OPERATOR', nama: 'Operator Madrasah', desc: 'Data master, PPDB, informasi landing, sistem & database' },
    { kode: 'TATA_USAHA', nama: 'Tata Usaha', desc: 'Data siswa/guru, PPDB, administrasi surat & keuangan' },
    { kode: 'GURU_BK', nama: 'Guru BK', desc: 'Konseling rahasia, poin pelanggaran & SP 1-3' },
    { kode: 'PENGAWAS_UJIAN', nama: 'Pengawas Ujian', desc: 'CBT & ujian online, bank soal & token ujian' },
    { kode: 'PERPUSTAKAAN', nama: 'Petugas Perpustakaan', desc: 'Katalog buku & peminjaman perpustakaan' }
  ];

  // Struktur Menu Utama persis sesuai instruksi user (7 Menu Induk + Submenu di bawahnya)
  var MENU_TREE = [
    {
      id: 'dashboard',
      label: 'Menu Utama',
      icon: 'home',
      roles: '*',
      submenus: [
        { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', roles: '*' }
      ]
    },
    {
      id: 'master',
      label: 'Master Data',
      icon: 'groups',
      roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'OPERATOR', 'TATA_USAHA', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WALI_KELAS'],
      submenus: [
        { id: 'siswa', label: 'Data Siswa & Kartu Pelajar', icon: 'badge', roles: '*' },
        { id: 'guru', label: 'Guru & Staf', icon: 'person_apron', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'OPERATOR', 'TATA_USAHA', 'WAKA_KURIKULUM'] },
        { id: 'kelas', label: 'Kelas', icon: 'meeting_room', roles: '*' },
        { id: 'mapel', label: 'Mata Pelajaran', icon: 'menu_book', roles: '*' },
        { id: 'jadwal', label: 'Jadwal Pelajaran', icon: 'calendar_clock', roles: '*' }
      ]
    },
    {
      id: 'akademik',
      label: 'Akademik',
      icon: 'school',
      roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU', 'SISWA', 'ORTU', 'PENGAWAS_UJIAN', 'PERPUSTAKAAN', 'PEMBINA_EKSKUL', 'WAKA_KESISWAAN'],
      submenus: [
        { id: 'jurnal', label: 'Jurnal Mengajar', icon: 'edit_note', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU'] },
        { id: 'lms', label: 'LMS Materi & Tugas', icon: 'laptop_chromebook', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU', 'SISWA', 'ORTU'] },
        { id: 'cbt', label: 'CBT & Ujian Online', icon: 'quiz', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'GURU', 'SISWA', 'PENGAWAS_UJIAN'] },
        { id: 'nilai', label: 'Nilai & Raport', icon: 'grade', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU', 'SISWA', 'ORTU'] },
        { id: 'ekskul', label: 'Daftar Ekstrakurikuler', icon: 'sports_soccer', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'PEMBINA_EKSKUL', 'PEMBINA_OSIS', 'WALI_KELAS', 'SISWA', 'ORTU'] },
        { id: 'bank_soal', label: 'Bank Soal', icon: 'library_books', roles: ['SUPERADMIN', 'WAKA_KURIKULUM', 'GURU', 'PENGAWAS_UJIAN'] },
        { id: 'perpustakaan', label: 'Perpustakaan', icon: 'local_library', roles: ['SUPERADMIN', 'PERPUSTAKAAN', 'TATA_USAHA', 'GURU', 'SISWA'] }
      ]
    },
    {
      id: 'kesiswaan',
      label: 'Kesiswaan',
      icon: 'fact_check',
      roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WALI_KELAS', 'GURU', 'GURU_BK', 'OPERATOR', 'TATA_USAHA', 'SISWA', 'ORTU'],
      submenus: [
        { id: 'presensi_siswa', label: 'Presensi Siswa', icon: 'qr_code_scanner', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WALI_KELAS', 'GURU', 'OPERATOR', 'TATA_USAHA', 'SISWA', 'ORTU'] },
        { id: 'presensi_guru', label: 'Presensi Guru & Staf', icon: 'my_location', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WALI_KELAS', 'GURU', 'OPERATOR', 'TATA_USAHA'] },
        { id: 'bk', label: 'BK & Pelanggaran', icon: 'psychology', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'GURU_BK', 'WALI_KELAS', 'SISWA', 'ORTU'] },
        { id: 'ppdb', label: 'PPDB', icon: 'how_to_reg', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'OPERATOR', 'TATA_USAHA', 'WAKA_KESISWAAN'] },
        { id: 'rekap_absensi', label: 'Rekapitulasi Absensi Siswa & Guru', icon: 'summarize', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WALI_KELAS', 'OPERATOR', 'TATA_USAHA'] }
      ]
    },
    {
      id: 'keuangan',
      label: 'Keuangan',
      icon: 'account_balance_wallet',
      roles: ['SUPERADMIN', 'BENDAHARA', 'KEPSEK', 'KEPALA_MADRASAH', 'TATA_USAHA', 'SISWA', 'ORTU'],
      submenus: [
        { id: 'pembayaran', label: 'Pembayaran', icon: 'payments', roles: '*' },
        { id: 'kas', label: 'Kas', icon: 'account_balance', roles: ['SUPERADMIN', 'BENDAHARA', 'KEPSEK', 'KEPALA_MADRASAH', 'TATA_USAHA'] },
        { id: 'setting', label: 'Settingan Keuangan', icon: 'tune', roles: ['SUPERADMIN', 'BENDAHARA'] },
        { id: 'laporan', label: 'Laporan', icon: 'bar_chart', roles: ['SUPERADMIN', 'BENDAHARA', 'KEPSEK', 'KEPALA_MADRASAH', 'TATA_USAHA'] }
      ]
    },
    {
      id: 'informasi',
      label: 'Informasi',
      icon: 'campaign',
      roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'OPERATOR', 'TATA_USAHA', 'PEMBINA_OSIS', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN'],
      submenus: [
        { id: 'publikasi', label: 'Publikasi', icon: 'newspaper', roles: '*' },
        { id: 'kalender', label: 'Kalender Kegiatan', icon: 'event', roles: '*' },
        { id: 'pengumuman', label: 'Pengumuman Sekolah', icon: 'campaign', roles: '*' },
        { id: 'galeri', label: 'Galeri Foto', icon: 'photo_library', roles: '*' },
        { id: 'landing', label: 'Pengaturan Landing Page', icon: 'web', roles: ['SUPERADMIN', 'OPERATOR'] }
      ]
    },
    {
      id: 'sistem',
      label: 'Sistem & Keamanan',
      icon: 'security',
      roles: ['SUPERADMIN', 'OPERATOR', 'KEPSEK', 'KEPALA_MADRASAH'],
      submenus: [
        { id: 'rbac', label: 'Peran & Hak Akses', icon: 'admin_panel_settings', roles: ['SUPERADMIN', 'OPERATOR', 'KEPSEK', 'KEPALA_MADRASAH'] },
        { id: 'whatsapp', label: 'WhatsApp Gateway', icon: 'chat', roles: ['SUPERADMIN', 'OPERATOR'] },
        { id: 'modul', label: 'Manajemen Modul Fitur', icon: 'extension', roles: ['SUPERADMIN', 'OPERATOR'] },
        { id: 'database', label: 'Database & Backup', icon: 'storage', roles: ['SUPERADMIN', 'OPERATOR', 'KEPSEK', 'KEPALA_MADRASAH'] }
      ]
    }
  ];

  function canAccess(roleList, roleKode) {
    return roleList === '*' || roleKode === 'SUPERADMIN' || (Array.isArray(roleList) && roleList.indexOf(roleKode) > -1);
  }

  function getMenuTreeForRole(roleKode) {
    return MENU_TREE.filter(function (g) {
      return canAccess(g.roles, roleKode);
    }).map(function (g) {
      var subs = g.submenus.filter(function (s) { return canAccess(s.roles, roleKode); });
      return Object.assign({}, g, { submenus: subs });
    }).filter(function (g) { return g.submenus.length > 0; });
  }

  function hasRole(allowed) {
    var u = API.getStoredUser();
    if (!u) return false;
    if (u.role === 'SUPERADMIN') return true;
    return allowed.indexOf(u.role) > -1;
  }

  async function loginByCredential(payload) {
    var res = await API.call('auth.login', payload);
    if (res && res.success && res.data) {
      API.setSession(res.data.token, res.data.user);
      API.invalidate();
    }
    return res;
  }

  async function activateAccount(payload) {
    return await API.call('auth.activate', payload);
  }

  async function resetUserPass(refId, newPassword, email) {
    return await API.call('auth.resetUserPass', { refId: refId, newPassword: newPassword, email: email });
  }

  async function switchRole(roleKode) {
    var res = await API.call('auth.switchRole', { roleKode: roleKode });
    if (res && res.success && res.data) {
      API.setSession(res.data.token, res.data.user);
      API.invalidate();
    }
    return res;
  }

  function logout() {
    API.call('auth.logout', {}).catch(function () {});
    API.setSession('', null);
    API.invalidate();
  }

  global.Auth = {
    ALL_ROLES: ALL_ROLES,
    MENU_TREE: MENU_TREE,
    getMenuTreeForRole: getMenuTreeForRole,
    hasRole: hasRole,
    loginByCredential: loginByCredential,
    activateAccount: activateAccount,
    resetUserPass: resetUserPass,
    switchRole: switchRole,
    logout: logout
  };
})(window);
