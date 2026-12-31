/**
 * auth.js — Autentikasi Kode Pegawai (Guru/Staf), NISN (Siswa/Wali), & Admin Darurat
 * Tanpa Google OAuth. Struktur menu v1.2: akun guru + jabatan tambahan, menu per peran.
 */
(function (global) {
  'use strict';

  var ALL_ROLES = [
    { kode: 'SUPERADMIN', nama: 'Superadmin', desc: 'Akses penuh seluruh modul, akun, keamanan, backup & CMS' },
    { kode: 'KEPALA_MADRASAH', nama: 'Kepala Madrasah', desc: 'Dashboard madrasah, supervisi, master data, keuangan (lihat)' },
    { kode: 'BENDAHARA', nama: 'Bendahara', desc: 'Pembayaran, kas, honorarium, laporan & BOS' },
    { kode: 'WAKA_KURIKULUM', nama: 'Waka Kurikulum', desc: 'Jadwal, materi, CBT, E-Raport, jurnal, bank soal, perpustakaan' },
    { kode: 'WAKA_KESISWAAN', nama: 'Waka Kesiswaan', desc: 'Presensi, izin, pelanggaran, BK, PPDB, ekskul' },
    { kode: 'PEMBINA_OSIS', nama: 'Pembina OSIS', desc: 'Publikasi, kalender kegiatan, pengumuman, galeri foto' },
    { kode: 'PEMBINA_EKSKUL', nama: 'Pembina Ekstrakurikuler', desc: 'Daftar ekskul, jurnal pertemuan, presensi & nilai ekskul' },
    { kode: 'WALI_KELAS', nama: 'Wali Kelas', desc: 'Siswa binaan, rekap presensi, izin, nilai & rapor kelas' },
    { kode: 'GURU_PIKET', nama: 'Guru Piket', desc: 'Presensi siswa harian (scan QR kartu / input manual)' },
    { kode: 'GURU', nama: 'Guru', desc: 'Jadwal, jurnal mengajar, nilai, materi, CBT, presensi, honorarium' },
    { kode: 'SISWA', nama: 'Siswa', desc: 'Jadwal, materi, CBT, nilai/rapor, presensi, tagihan' },
    { kode: 'ORTU', nama: 'Orang Tua / Wali Murid', desc: 'Pantau presensi, nilai/rapor, tagihan & riwayat bayar anak' }
  ];

  // Semua akun guru & staf (akun GURU + jabatan tambahannya)
  var GURU = ['SUPERADMIN', 'KEPALA_MADRASAH', 'BENDAHARA', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'PEMBINA_OSIS', 'PEMBINA_EKSKUL', 'WALI_KELAS', 'GURU_PIKET', 'GURU'];
  var PENGELOLA_SURAT = ['BENDAHARA', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'PEMBINA_OSIS'];
  var PIMPINAN = ['SUPERADMIN', 'KEPALA_MADRASAH'];

  /*
   * Struktur menu v1.2:
   * - Master Data hanya Superadmin & Kepala Madrasah (tidak untuk Wali Kelas / Waka)
   * - Ekstrakurikuler, Presensi Guru & Staf, dan PPDB menjadi menu utama
   * - Akun guru: Akademik, Kesiswaan, Informasi, Keuangan (Honorarium & Honorarium Kegiatan)
   */
  // Pembina ditetapkan per ekskul (PembinaID), jadi semua akun guru dapat membuka menu ini;
  // server hanya menampilkan ekskul yang dibina akun tersebut.
  var PEMBINA_EKS = GURU;
  var MENU_TREE = [
    { id: 'dashboard', label: 'Menu Utama', icon: 'home', roles: '*', single: true,
      submenus: [{ id: 'dashboard', label: 'Dashboard', icon: 'dashboard', roles: '*' }] },
    {
      id: 'master', label: 'Master Data', icon: 'groups', roles: PIMPINAN,
      submenus: [
        { id: 'siswa', label: 'Data Siswa & Kartu Pelajar', icon: 'badge', roles: '*' },
        { id: 'guru', label: 'Data Guru & Staf', icon: 'person_apron', roles: '*' },
        { id: 'kelas', label: 'Kelas', icon: 'meeting_room', roles: '*' },
        { id: 'mapel', label: 'Mata Pelajaran', icon: 'menu_book', roles: '*' },
        { id: 'jadwal', label: 'Jadwal Pelajaran', icon: 'calendar_clock', roles: '*' },
        { id: 'tahun_akademik', label: 'Tahun Akademik', icon: 'event_note', roles: '*' },
        { id: 'kenaikan', label: 'Lulus & Naik Kelas', icon: 'school', roles: ['SUPERADMIN', 'KEPALA_MADRASAH'] },
        { id: 'reset', label: 'Reset Akun', icon: 'lock_reset', roles: ['SUPERADMIN'] }
      ]
    },
    // v1.26.0: Profil Madrasah (data dari berbagai menu + isian manual, ekspor PDF/PPT/Word/Excel)
    {
      id: 'profil_madrasah', label: 'Profil Madrasah', icon: 'account_balance', roles: PIMPINAN,
      submenus: [
        { id: 'identitas', label: 'Identitas & Legalitas', icon: 'badge', roles: '*' },
        { id: 'visi', label: 'Visi, Misi, dan Tujuan', icon: 'flag', roles: '*' },
        { id: 'sejarah', label: 'Sejarah Singkat', icon: 'history_edu', roles: '*' },
        { id: 'struktur', label: 'Struktur Organisasi & SDM', icon: 'account_tree', roles: '*' },
        { id: 'data', label: 'Data Peserta Didik & Guru', icon: 'groups', roles: '*' },
        { id: 'sarana', label: 'Sarana & Prasarana', icon: 'domain', roles: '*' },
        { id: 'kegiatan', label: 'Ekstrakurikuler & Prestasi', icon: 'emoji_events', roles: '*' },
        { id: 'ekspor', label: 'Ekspor Profil', icon: 'download', roles: '*' }
      ]
    },
    {
      id: 'akademik', label: 'Akademik', icon: 'school', roles: GURU.concat(['SISWA', 'ORTU']),
      submenus: [
        { id: 'jadwal', label: 'Jadwal Pelajaran', icon: 'calendar_month', roles: GURU.concat(['SISWA', 'ORTU']) },
        { id: 'jurnal', label: 'Jurnal Mengajar', icon: 'edit_note', roles: ['KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU'] },
        // v1.13.10: submenu LMS Materi & Tugas dihapus — digantikan Sumber Materi Pembelajaran (data lama tetap tersimpan)
        { id: 'cbt', label: 'CBT & Ujian Online', icon: 'quiz', roles: ['KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU', 'SISWA'] },
        { id: 'nilai', label: 'Nilai & Raport', icon: 'grade', roles: ['KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU', 'SISWA', 'ORTU'] },
        // v1.23.0: dasbor nilai dari Kuis, Tugas, CBT, dan Nilai Raport
        { id: 'rekap_nilai', label: 'Rekapitulasi Nilai', icon: 'monitoring', roles: ['KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU', 'SISWA', 'ORTU'] },
        { id: 'bank_soal', label: 'Bank Soal', icon: 'library_books', roles: ['KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU'] },
        // v1.13.8: Koreksi Lembar Jawaban Komputer otomatis (scan)
        { id: 'ljk', label: 'Koreksi LJK', icon: 'document_scanner', roles: ['KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU'] },
        // v1.11: Perpustakaan diganti Sumber Materi Pembelajaran (link PDF/Word/Excel/YouTube), tampil di semua akun
        { id: 'materi', label: 'Sumber Materi Pembelajaran', icon: 'video_library', roles: '*' }
      ]
    },
    {
      id: 'ekskul', label: 'Ekstrakurikuler', icon: 'sports_soccer', roles: GURU.concat(['SISWA', 'ORTU']),
      submenus: [
        { id: 'daftar', label: 'Daftar Ekstrakurikuler', icon: 'sports_soccer', roles: '*' },
        { id: 'persetujuan', label: 'Anggota Disetujui Pembina', icon: 'how_to_reg', roles: PEMBINA_EKS },
        { id: 'presensi', label: 'Presensi Latihan (QR)', icon: 'qr_code_2', roles: PEMBINA_EKS.concat(['SISWA']) },
        { id: 'rekap', label: 'Rekap Absensi Latihan', icon: 'summarize', roles: PEMBINA_EKS },
        { id: 'jurnal', label: 'Jurnal Ekskul', icon: 'edit_note', roles: PEMBINA_EKS.concat(['PEMBINA_OSIS']) }
      ]
    },
    { id: 'presensi_guru', label: 'Presensi Guru & Staf', icon: 'my_location', roles: GURU, single: true,
      submenus: [{ id: 'presensi', label: 'Presensi Guru & Staf', icon: 'my_location', roles: '*' }] },
    { id: 'ppdb', label: 'PPDB', icon: 'how_to_reg', roles: ['KEPALA_MADRASAH', 'WAKA_KESISWAAN'], single: true,
      submenus: [{ id: 'pendaftar', label: 'PPDB', icon: 'how_to_reg', roles: '*' }] },
    {
      id: 'kesiswaan', label: 'Kesiswaan', icon: 'fact_check', roles: GURU.concat(['SISWA', 'ORTU']),
      submenus: [
        // v1.13.8: Presensi Siswa juga untuk Kepala Madrasah, Waka Kurikulum, Wali Kelas & Pembina OSIS
        { id: 'presensi_siswa', label: 'Presensi Siswa', icon: 'qr_code_scanner', roles: ['GURU_PIKET', 'WAKA_KESISWAAN', 'KEPALA_MADRASAH', 'WAKA_KURIKULUM', 'WALI_KELAS', 'PEMBINA_OSIS'] },
        // v1.10: pengajuan izin/sakit hanya di akun siswa; approval di akun guru
        { id: 'izin_ajukan', label: 'Pengajuan Izin & Sakit', icon: 'sick', roles: ['SISWA'] },
        { id: 'izin_approval', label: 'Approval Izin & Sakit', icon: 'fact_check', roles: ['KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WALI_KELAS', 'GURU_PIKET', 'GURU'] },
        { id: 'bk', label: 'BK & Pelanggaran', icon: 'psychology', roles: ['KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WALI_KELAS', 'GURU_PIKET', 'GURU', 'SISWA', 'ORTU'] },
        { id: 'rekap_absensi', label: 'Rekapitulasi Kehadiran', icon: 'summarize', roles: ['KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WAKA_KURIKULUM', 'WALI_KELAS', 'GURU_PIKET', 'GURU', 'SISWA', 'ORTU'] }
      ]
    },
    // v1.12: Buku Induk Siswa
    {
      id: 'bukuinduk', label: 'Buku Induk', icon: 'menu_book', roles: ['SISWA', 'ORTU', 'WAKA_KURIKULUM', 'KEPALA_MADRASAH'],
      submenus: [
        { id: 'saya', label: 'Buku Induk Saya', icon: 'badge', roles: ['SISWA', 'ORTU'] },
        { id: 'daftar', label: 'Daftar & Edit Siswa', icon: 'list_alt', roles: ['WAKA_KURIKULUM', 'KEPALA_MADRASAH'] },
        { id: 'rekap', label: 'Rekapitulasi', icon: 'donut_large', roles: ['WAKA_KURIKULUM', 'KEPALA_MADRASAH'] },
        { id: 'cetak_data', label: 'Cetak Data Siswa', icon: 'print', roles: ['WAKA_KURIKULUM', 'KEPALA_MADRASAH'] }
      ]
    },
    // v1.11: OSIS (Pembina OSIS mengelola; Kepala Madrasah & Waka Kesiswaan melihat)
    {
      id: 'osis', label: 'OSIS', icon: 'diversity_3', roles: ['PEMBINA_OSIS', 'KEPALA_MADRASAH', 'WAKA_KESISWAAN'],
      submenus: [
        { id: 'pengurus', label: 'Susunan Pengurus OSIS', icon: 'account_tree', roles: '*' },
        { id: 'proker', label: 'Program Kerja OSIS', icon: 'checklist', roles: '*' },
        { id: 'kalender', label: 'Kalender Program Kerja', icon: 'calendar_month', roles: '*' },
        { id: 'dokumentasi', label: 'Dokumentasi Kegiatan', icon: 'photo_camera', roles: '*' }
      ]
    },
    // v1.14.0: Administrasi (SK & surat ber-kop); v1.19.0: SK Saya untuk semua akun guru
    {
      id: 'administrasi', label: 'Administrasi', icon: 'folder_managed', roles: GURU,
      submenus: [
        { id: 'sk_guru', label: 'SK Guru', icon: 'workspace_premium', roles: PENGELOLA_SURAT },
        { id: 'sk_yayasan', label: 'SK Yayasan', icon: 'account_balance', roles: PENGELOLA_SURAT },
        { id: 'keluar', label: 'Surat Keluar', icon: 'outgoing_mail', roles: PENGELOLA_SURAT },
        { id: 'tugas', label: 'Surat Tugas', icon: 'assignment_ind', roles: PENGELOLA_SURAT },
        { id: 'keterangan', label: 'Surat Keterangan', icon: 'verified', roles: PENGELOLA_SURAT },
        { id: 'sk_saya', label: 'SK Saya', icon: 'badge', roles: '*' }
      ]
    },
    // v1.16.0: Administrasi Ujian/Ulangan
    {
      id: 'ujian_adm', label: 'Administrasi Ujian/Ulangan', icon: 'assignment', roles: ['WAKA_KURIKULUM'],
      submenus: [
        { id: 'pengaturan', label: 'Pengaturan Ujian/Ulangan', icon: 'tune', roles: '*' },
        { id: 'ruang', label: 'Ruang Ujian/Ulangan', icon: 'meeting_room', roles: '*' },
        { id: 'berita_acara', label: 'Berita Acara', icon: 'description', roles: '*' },
        { id: 'peserta', label: 'Daftar Peserta', icon: 'groups', roles: '*' },
        { id: 'hadir_peserta', label: 'Daftar Hadir Peserta', icon: 'fact_check', roles: '*' },
        { id: 'hadir_pengawas', label: 'Daftar Hadir Pengawas', icon: 'how_to_reg', roles: '*' },
        { id: 'kartu', label: 'Kartu Peserta', icon: 'badge', roles: '*' },
        { id: 'tatib', label: 'Tata Tertib', icon: 'gavel', roles: '*' },
        { id: 'jadwal', label: 'Jadwal Ujian/Ulangan', icon: 'calendar_month', roles: '*' }
      ]
    },
    // v1.17.0: TPG Guru, hanya akun guru
    {
      id: 'tpg', label: 'TPG Guru', icon: 'card_membership', roles: GURU,
      submenus: [
        { id: 'kinerja', label: 'Laporan Kinerja', icon: 'edit_note', roles: '*' },
        { id: 'spj', label: 'SPJ TPG', icon: 'receipt_long', roles: '*' },
        { id: 'rekap', label: 'Rekap Laporan Kinerja', icon: 'fact_check', roles: '*' },
        { id: 'grafik', label: 'Rekapitulasi Penginputan', icon: 'monitoring', roles: '*' }
      ]
    },
    // v1.11: Penilaian kepribadian bintang 1–5
    {
      id: 'penilaian', label: 'Penilaian Kepribadian', icon: 'star_rate', roles: GURU.concat(['SISWA', 'ORTU']),
      submenus: [
        { id: 'siswa', label: 'Penilaian Siswa', icon: 'face', roles: GURU.concat(['SISWA', 'ORTU']) },
        { id: 'guru', label: 'Penilaian Guru', icon: 'co_present', roles: GURU.concat(['SISWA']) },
        { id: 'sekolah', label: 'Penilaian Sekolah', icon: 'apartment', roles: GURU.concat(['SISWA']) },
        { id: 'rekap', label: 'Grafik & Rekapitulasi', icon: 'monitoring', roles: ['KEPALA_MADRASAH', 'WAKA_KESISWAAN', 'WAKA_KURIKULUM'] }
      ]
    },
    {
      id: 'keuangan', label: 'Keuangan', icon: 'account_balance_wallet', roles: GURU.concat(['SISWA', 'ORTU']),
      submenus: [
        { id: 'pembayaran', label: 'Pembayaran', icon: 'payments', roles: ['BENDAHARA', 'KEPALA_MADRASAH', 'SISWA', 'ORTU'] },
        { id: 'konfirmasi', label: 'Konfirmasi Bayar di Sekolah', icon: 'storefront', roles: ['SISWA', 'ORTU'] },
        { id: 'kartu_bayar', label: 'Cetak Kartu Pembayaran', icon: 'credit_card', roles: ['BENDAHARA', 'KEPALA_MADRASAH', 'SISWA', 'ORTU'] },
        { id: 'riwayat', label: 'Riwayat', icon: 'history', roles: ['BENDAHARA', 'KEPALA_MADRASAH'] },
        { id: 'kas', label: 'Kas', icon: 'account_balance', roles: ['BENDAHARA', 'KEPALA_MADRASAH'] },
        { id: 'laporan', label: 'Laporan', icon: 'bar_chart', roles: ['BENDAHARA', 'KEPALA_MADRASAH'] },
        { id: 'bos', label: 'Bantuan Operasional (BOS)', icon: 'account_balance', roles: ['BENDAHARA', 'KEPALA_MADRASAH'] },
        { id: 'honor', label: 'Honorarium', icon: 'request_quote', roles: GURU },
        { id: 'honor_kegiatan', label: 'Honorarium Kegiatan', icon: 'volunteer_activism', roles: GURU }
      ]
    },
    {
      id: 'informasi', label: 'Informasi', icon: 'campaign', roles: GURU,
      submenus: [
        { id: 'pengumuman', label: 'Pengumuman Sekolah', icon: 'campaign', roles: GURU },
        { id: 'kalender', label: 'Kalender Kegiatan', icon: 'event', roles: GURU },
        { id: 'publikasi', label: 'Publikasi', icon: 'newspaper', roles: ['KEPALA_MADRASAH', 'PEMBINA_OSIS', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN'] },
        { id: 'galeri', label: 'Galeri Foto', icon: 'photo_library', roles: ['KEPALA_MADRASAH', 'PEMBINA_OSIS'] },
        { id: 'landing', label: 'Pengaturan Landing Page', icon: 'web', roles: ['SUPERADMIN'] }
      ]
    },
    { id: 'profil', label: 'Setting Data & Foto', icon: 'manage_accounts', roles: GURU.concat(['SISWA']), single: true, kecualiSuper: true,
      submenus: [{ id: 'data', label: 'Setting Data & Foto Profil', icon: 'manage_accounts', roles: '*' }] },
    {
      id: 'sistem', label: 'Sistem & Keamanan', icon: 'security', roles: PIMPINAN,
      submenus: [
        { id: 'rbac', label: 'Peran & Hak Akses', icon: 'admin_panel_settings', roles: PIMPINAN },
        { id: 'whatsapp', label: 'WhatsApp Gateway', icon: 'chat', roles: ['SUPERADMIN'] },
        { id: 'modul', label: 'Manajemen Modul Fitur', icon: 'extension', roles: ['SUPERADMIN'] },
        { id: 'database', label: 'Database & Backup', icon: 'storage', roles: PIMPINAN }
      ]
    }
  ];

  function canAccess(roleList, roleKode) {
    return roleList === '*' || roleKode === 'SUPERADMIN' || (Array.isArray(roleList) && roleList.indexOf(roleKode) > -1);
  }

  function getMenuTreeForRole(roleKode) {
    return MENU_TREE.filter(function (g) {
      if (g.kecualiSuper && roleKode === 'SUPERADMIN') return false;
      return canAccess(g.roles, roleKode);
    }).map(function (g) {
      var subs = g.submenus.filter(function (s) { return canAccess(s.roles, roleKode); });
      return Object.assign({}, g, { submenus: subs });
    }).filter(function (g) { return g.submenus.length > 0; });
  }

  /** Submenu (tab) sebuah grup yang boleh dilihat peran aktif */
  function subTabs(groupId) {
    var u = API.getStoredUser() || {};
    var g = getMenuTreeForRole(u.role).filter(function (x) { return x.id === groupId; })[0];
    return g ? g.submenus : [];
  }

  /** Peran yang boleh dipilih akun ini (akun guru + jabatan tambahan; Superadmin: semua) */
  function switchableRoles() {
    var u = API.getStoredUser() || {};
    if (API.isDemoMode() || u.darurat) return ALL_ROLES;
    var list = Array.isArray(u.roles) ? u.roles : [];
    if (list.indexOf('SUPERADMIN') > -1) return ALL_ROLES;
    return ALL_ROLES.filter(function (r) { return list.indexOf(r.kode) > -1; });
  }

  function namaPeran(kode) {
    var r = ALL_ROLES.filter(function (x) { return x.kode === kode; })[0];
    return r ? r.nama : kode;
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
      if (global.PengumumanPortal) PengumumanPortal.tandaiLogin(); // v1.13.14: tampilkan pengumuman setelah login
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
    if (global.App && App.lupakanDataAkun) App.lupakanDataAkun(); // v1.13.15
  }

  global.Auth = {
    ALL_ROLES: ALL_ROLES,
    MENU_TREE: MENU_TREE,
    GURU_ROLES: GURU,
    getMenuTreeForRole: getMenuTreeForRole,
    subTabs: subTabs,
    switchableRoles: switchableRoles,
    namaPeran: namaPeran,
    hasRole: hasRole,
    loginByCredential: loginByCredential,
    activateAccount: activateAccount,
    resetUserPass: resetUserPass,
    switchRole: switchRole,
    logout: logout
  };
})(window);
