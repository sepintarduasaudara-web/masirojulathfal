/**
 * auth.js — Autentikasi, RBAC 16 Peran Stakeholder (PRD Bagian 3),
 * serta Navigasi Peran Responsif (Maks 5 Tab Bawah di Ponsel + Sidebar di Desktop).
 */
(function (global) {
  'use strict';

  var ALL_ROLES = [
    { kode: 'SUPERADMIN', nama: 'Superadmin', desc: 'Akses penuh seluruh modul, role, keamanan, backup & CMS' },
    { kode: 'KEPSEK', nama: 'Kepala Sekolah', desc: 'Dashboard madrasah, supervisi, izin, keuangan (lihat)' },
    { kode: 'BENDAHARA', nama: 'Bendahara', desc: 'Tagihan, pembayaran, kwitansi, tabungan, kas, gaji, BOS' },
    { kode: 'WAKA_KURIKULUM', nama: 'Waka Kurikulum', desc: 'Jadwal, mapel, kelas, LMS, CBT, E-Raport, jurnal' },
    { kode: 'WAKA_KESISWAAN', nama: 'Waka Kesiswaan', desc: 'Presensi siswa, izin, pelanggaran, BK, supervisi ekskul' },
    { kode: 'PEMBINA_OSIS', nama: 'Pembina OSIS', desc: 'Kegiatan & pengumuman kesiswaan, publikasi berita' },
    { kode: 'PEMBINA_EKSKUL', nama: 'Pembina Ekstrakurikuler', desc: 'Jurnal pertemuan, kehadiran & nilai ekskul' },
    { kode: 'WALI_KELAS', nama: 'Wali Kelas', desc: 'Siswa binaan, rekap presensi, verifikasi izin, rapor' },
    { kode: 'GURU', nama: 'Guru', desc: 'Jurnal mengajar, input nilai, tugas LMS, presensi GPS' },
    { kode: 'SISWA', nama: 'Siswa', desc: 'Jadwal, materi/tugas LMS, CBT, rapor, presensi, tagihan' },
    { kode: 'ORTU', nama: 'Orang Tua / Wali Murid', desc: 'Pantau presensi, nilai, rapor, tagihan SPP & izin anak' },
    { kode: 'OPERATOR', nama: 'Operator Madrasah', desc: 'Data master, PPDB, CMS landing, integrasi & migrasi' },
    { kode: 'TATA_USAHA', nama: 'Tata Usaha', desc: 'Administrasi siswa, PPDB, surat & buku tamu' },
    { kode: 'GURU_BK', nama: 'Guru BK', desc: 'Konseling rahasia, pelanggaran & SP 1-3' },
    { kode: 'PENGAWAS_UJIAN', nama: 'Pengawas Ujian', desc: 'Monitoring ujian CBT & token ujian' },
    { kode: 'PERPUSTAKAAN', nama: 'Petugas Perpustakaan', desc: 'Katalog & peminjaman buku perpustakaan' }
  ];

  // Definisi semua menu aplikasi beserta peran yang diizinkan
  var NAV_ITEMS = [
    { id: 'dashboard', label: 'Beranda', icon: 'home', roles: '*' },
    { id: 'master', label: 'Data Master', icon: 'groups', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'OPERATOR', 'TATA_USAHA', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WALI_KELAS'] },
    { id: 'presensi', label: 'Presensi & Izin', icon: 'fact_check', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WALI_KELAS', 'GURU', 'SISWA', 'ORTU', 'OPERATOR', 'TATA_USAHA'] },
    { id: 'akademik', label: 'Akademik & E-Raport', icon: 'school', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU', 'SISWA', 'ORTU', 'PENGAWAS_UJIAN', 'PERPUSTAKAAN'] },
    { id: 'kesiswaan', label: 'BK & Ekskul', icon: 'diversity_3', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'PEMBINA_OSIS', 'PEMBINA_EKSKUL', 'WALI_KELAS', 'GURU_BK', 'SISWA', 'ORTU'] },
    { id: 'keuangan', label: 'Keuangan & Tagihan', icon: 'account_balance_wallet', roles: ['SUPERADMIN', 'BENDAHARA', 'KEPSEK', 'KEPALA_MADRASAH', 'TATA_USAHA', 'SISWA', 'ORTU'] },
    { id: 'ppdb', label: 'PPDB & Publikasi', icon: 'how_to_reg', roles: ['SUPERADMIN', 'KEPSEK', 'KEPALA_MADRASAH', 'OPERATOR', 'TATA_USAHA', 'PEMBINA_OSIS'] },
    { id: 'pengaturan', label: 'Sistem & Migrasi', icon: 'settings', roles: ['SUPERADMIN', 'OPERATOR', 'KEPSEK', 'KEPALA_MADRASAH'] }
  ];

  function getMenusForRole(roleKode) {
    return NAV_ITEMS.filter(function (m) {
      return m.roles === '*' || roleKode === 'SUPERADMIN' || m.roles.indexOf(roleKode) > -1;
    });
  }

  function hasRole(allowed) {
    var u = API.getStoredUser();
    if (!u) return false;
    if (u.role === 'SUPERADMIN') return true;
    return allowed.indexOf(u.role) > -1;
  }

  async function loginEmergency(username, password, roleKode) {
    var res = await API.call('auth.emergency', { username: username, password: password, roleKode: roleKode });
    if (res && res.success && res.data) {
      API.setSession(res.data.token, res.data.user);
      API.invalidate();
    }
    return res;
  }

  async function loginGoogle(idToken, roleKode) {
    var res = await API.call('auth.google', { idToken: idToken, roleKode: roleKode });
    if (res && res.success && res.data) {
      API.setSession(res.data.token, res.data.user);
      API.invalidate();
    }
    return res;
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
    getMenusForRole: getMenusForRole,
    hasRole: hasRole,
    loginEmergency: loginEmergency,
    loginGoogle: loginGoogle,
    switchRole: switchRole,
    logout: logout
  };
})(window);
