/**
 * api.js — Klien REST API Turbo (gas-pro-api + gas-scale-turbo)
 * Fitur:
 * 1. Anti-CORS POST (Content-Type: text/plain;charset=utf-8)
 * 2. SWR Cache (Memori + LocalStorage) agar klik antar menu & data instan 0ms
 * 3. Deduplikasi request in-flight (_inflight + _writeEpoch)
 * 4. Automatic Tick Batching (coalesce read calls dalam 1 tick menjadi action 'batch')
 * 5. Adaptive Background Sync & Async Notif Queue Drainer
 * 6. Built-in Demo Sandbox Engine apabila GAS_URL belum diisi (memudahkan pratinjau penuh)
 */
(function (global) {
  'use strict';

  var CACHE_PREFIX = 'sirfal_swr_v2_';
  var TOKEN_KEY = 'sirfal_session_token';
  var USER_KEY = 'sirfal_session_user';
  var _memCache = {};
  var _inflight = {};
  var _writeEpoch = 0;
  // v1.11: waktu simpan terakhir. Cache yang dibuat SEBELUM simpan tidak pernah dipakai instan.
  var _lastWriteTs = 0;
  var _bgRefresh = {};
  var PREFETCH_KEY = 'sirfal_prefetch_v1';
  var CACHE_INSTAN_MS = 30 * 60 * 1000; // data layar dipakai instan maks 30 menit, lalu tetap diperbarui di latar
  var _batchQueue = [];
  var _batchTimer = null;

  function getGasUrl() {
    var url = (global.APP_CONFIG && global.APP_CONFIG.GAS_URL) || '';
    if (!url || url.indexOf('TEMPEL_URL_EXEC') > -1 || url.indexOf('XXXX') > -1) return '';
    return url.replace(/\/+$/, '');
  }

  function isDemoMode() {
    return !getGasUrl();
  }

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }

  function setSession(token, user) {
    // Ganti/hapus sesi = bersihkan seluruh cache data user sebelumnya
    if (!token || !user || (getStoredUser() && getStoredUser().email !== user.email)) {
      try { invalidateAllSwr(); } catch (e) {}
    }
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_KEY);
    } catch (e) {}
  }

  function getStoredUser() {
    try {
      var raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  // v1.4: daftar baca diperluas. Aksi baca yang dulu dianggap "tulis" ikut menghapus seluruh
  // cache layar setiap kali dibuka, sehingga semua halaman terasa lambat.
  var AKSI_BACA_TAMBAHAN = /^(cbt\.hasil|jurnal\.(referensi|kehadiran)|ljk\.(opsi|detail)|berkas\.lihat|kartu\.(setting|data|ids|qr)|akun\.superList|jadwal\.saya|honor\.(setting|rekap|potonganList|kegiatanList|tambahanList)|loket\.siswa|izin\.siswaList|surat\.(orang|gambar|saya|kontak)|ujianAdm\.(data|foto)|tpg\.(kinerja|jurnal|foto|bulan)|osis\.data|profilMad\.data|lms\.(data|hasil|berkas)|raport\.setelan|rekap\.(nilai|siswa)|nilai\.harianLms|bukuInduk\.(get|list|nilaiKelas|dataCetak)|presensi\.rekapHadir|bayar\.konfirmasi(Data|List)|penilaian\.(data|rekap)|kas\.data|keuangan\.(riwayat|bku|kop)|bayar\.(jenisList|jenisData|list|kartu)|kenaikan\.data|profil\.get|presensi\.(guruInfo|lokasi|aturan)|cbt\.soal|soal\.(opsi|paketList|list)|ekskul\.(data|sesiList|sesiToken|presensiSesi|rekap)|finance\.(\w+List|laporan)|bos\.data|system\.(rolesList|secretsList|auditList|backupJson)|migrasi\.scan|supabase\.analitik|akun\.sandiLihat|system\.log(Info|Arsip))$/;
  // Dibaca langsung tanpa disimpan di cache (data besar / berubah tiap detik)
  var AKSI_TANPA_CACHE = /^(surat\.(list|orang|gambar|saya|kontak)|ujianAdm\.(data|foto)|tpg\.(kinerja|jurnal|foto|bulan)|cbt\.(hasil|list)|jurnal\.kehadiran|ljk\.detail|public\.(kunjungan|juaraFoto|surat)|profil\.get|profilMad\.data|berkas\.lihat|lms\.(data|hasil|berkas)|rekap\.(nilai|siswa)|nilai\.harianLms|bukuInduk\.dataCetak|ekskul\.sesiToken|kartu\.(data|ids|qr)|presensi\.(guruInfo|lokasi|aturan)|system\.backupJson|migrasi\.scan|cbt\.soal|supabase\.analitik|akun\.sandiLihat|system\.log(Info|Arsip))$/;
  function isReadAction(action) {
    return AKSI_BACA_TAMBAHAN.test(action) ||
      /^(app\.boot|dashboard\.|public\.|auth\.config|auth\.me|kwitansi\.|.*\.list|.*\.mine|.*\.pending|.*\.history|.*\.eligible|.*\.summary|.*\.preview|.*\.receipt|.*\.track)/i.test(action);
  }

  // Kunci cache memuat identitas user (bukan hanya peran) agar di HP bersama
  // data user sebelumnya tidak pernah tampil ke user berikutnya.
  function cacheKey(action, data) {
    var u = getStoredUser();
    var who = u ? ((u.role || '') + ':' + (u.refId || u.email || '')) : 'anon';
    return who + '|' + action + '|' + JSON.stringify(data || {});
  }

  function readSwr(key, maxAgeMs) {
    var mem = _memCache[key];
    if (mem && (!maxAgeMs || (Date.now() - mem.ts) < maxAgeMs)) return mem.val;
    try {
      var raw = localStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (maxAgeMs && (Date.now() - parsed.ts) > maxAgeMs) return null;
      _memCache[key] = parsed;
      return parsed.val;
    } catch (e) {
      return null;
    }
  }

  function readSwrEntry(key) {
    var mem = _memCache[key];
    if (mem) return mem;
    try {
      var raw = localStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      _memCache[key] = parsed;
      return parsed;
    } catch (e) { return null; }
  }

  function writeSwr(key, val, ts) {
    var entry = { ts: ts || Date.now(), val: val };
    _memCache[key] = entry;
    try {
      var s = JSON.stringify(entry);
      if (s.length < 250000) localStorage.setItem(CACHE_PREFIX + key, s);
    } catch (e) {}
  }

  function invalidateAllSwr() {
    _memCache = {};
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf(CACHE_PREFIX) === 0) localStorage.removeItem(k);
      });
    } catch (e) {}
  }

  async function rawPost(action, data) {
    var gasUrl = getGasUrl();
    if (!gasUrl) {
      return DemoEngine.handle(action, data);
    }
    var res = await fetch(gasUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // WAJIB text/plain agar bebas CORS preflight
      body: JSON.stringify({ action: action, data: data || {}, token: getToken() })
    });
    // v1.13.1: jangan pernah gagal diam-diam — respons non-JSON (halaman error Apps Script) diubah jadi pesan jelas
    var teks = await res.text(), json;
    try { json = JSON.parse(teks); }
    catch (e) {
      var cuplik = String(teks || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
      return { success: false, kodeGalat: 'SERVER_BUKAN_JSON', status: res.status,
        message: 'Server Apps Script tidak mengirim data (HTTP ' + res.status + '). Biasanya karena ada file .gs yang error/terpotong saat ditempel, atau deployment belum "Versi baru".' + (cuplik ? ' Pesan server: ' + cuplik : '') };
    }
    if (json && json.v) global.API_VERSI_SERVER = json.v;
    if (json && json.nq > 0) {
      setTimeout(function () {
        fetch(gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'notif.drain', data: {}, token: getToken() })
        }).catch(function () {});
      }, 250);
    }
    return json;
  }

  function flushBatch() {
    var items = _batchQueue.slice();
    _batchQueue = [];
    _batchTimer = null;
    if (!items.length) return;
    if (items.length === 1) {
      var single = items[0];
      rawPost(single.action, single.data).then(single.resolve, single.reject);
      return;
    }
    var calls = items.map(function (it, i) { return { key: 'c' + i, action: it.action, data: it.data }; });
    rawPost('batch', { calls: calls }).then(function (res) {
      if (!res || !res.success || !res.data) {
        items.forEach(function (it) { it.resolve(res || { success: false, message: 'Batch gagal' }); });
        return;
      }
      items.forEach(function (it, i) {
        it.resolve(res.data['c' + i] || { success: false, message: 'Kosong' });
      });
    }, function (err) {
      items.forEach(function (it) { it.reject(err); });
    });
  }

  function queuedRead(action, data) {
    return new Promise(function (resolve, reject) {
      _batchQueue.push({ action: action, data: data, resolve: resolve, reject: reject });
      if (!_batchTimer) _batchTimer = setTimeout(flushBatch, 0);
    });
  }

  /**
   * API Call Utama dengan Deduplikasi In-Flight + SWR Instant Cache
   */
  async function call(action, data, opts) {
    opts = opts || {};
    var isRead = isReadAction(action);

    if (!isRead) {
      // v1.4: cache layar TIDAK dihapus setelah simpan. Tampilan langsung memakai data
      // terakhir lalu otomatis diperbarui dari server (stale-while-revalidate), jadi
      // tidak ada lagi layar "Memuat..." setelah setiap simpan.
      _writeEpoch++;
      _lastWriteTs = Date.now();
      return rawPost(action, data);
    }
    if (AKSI_TANPA_CACHE.test(action)) return rawPost(action, data);
    catatPrefetch_(action, data);

    // v1.11 MENU INSTAN: bila data layar ini pernah dimuat (dan belum ada simpan sesudahnya),
    // tampilkan seketika dari cache, lalu perbarui dari server di latar.
    if (!opts.force && !opts.fresh && !isDemoMode()) {
      var ck = cacheKey(action, data), ent = readSwrEntry(ck);
      if (ent && ent.ts > _lastWriteTs && (Date.now() - ent.ts) < CACHE_INSTAN_MS) {
        if (Date.now() - ent.ts > 5000) segarkanLatar_(action, data, ck, ent);
        return Promise.resolve({ success: true, data: ent.val, message: '', fromCache: true });
      }
    }

    var k = _writeEpoch + '|' + cacheKey(action, data);
    if (_inflight[k] && !opts.force) return _inflight[k];

    var mulai = Date.now();
    var p = (opts.noBatch ? rawPost(action, data) : queuedRead(action, data)).then(function (res) {
      if (res && res.success) writeSwr(cacheKey(action, data), res.data, mulai);
      return res;
    });
    _inflight[k] = p;
    p.then(function () { delete _inflight[k]; }, function () { delete _inflight[k]; });
    return p;
  }

  /** Perbarui cache di latar; kabari layar bila datanya berubah */
  function segarkanLatar_(action, data, ck, lama) {
    if (_bgRefresh[ck]) return;
    _bgRefresh[ck] = true;
    var mulai = Date.now(), rute = global.location.hash;
    queuedRead(action, data).then(function (res) {
      delete _bgRefresh[ck];
      if (!res || !res.success) return;
      if (mulai < _lastWriteTs) return; // ada simpan saat menunggu → biarkan pemuatan berikutnya
      var berubah = JSON.stringify(res.data) !== JSON.stringify(lama.val);
      writeSwr(ck, res.data, mulai);
      if (berubah) {
        try { global.dispatchEvent(new CustomEvent('sirfal:data-baru', { detail: { action: action, route: rute } })); } catch (e) {}
      }
    }, function () { delete _bgRefresh[ck]; });
  }

  /* ---- v1.11 Prefetch belajar: catat data yang dipakai tiap menu, muat duluan berikutnya ---- */
  function bacaPeta_() { try { return JSON.parse(localStorage.getItem(PREFETCH_KEY) || '{}'); } catch (e) { return {}; } }
  function catatPrefetch_(action, data) {
    var h = String(global.location.hash || '');
    if (h.indexOf('#app') !== 0 || /\.(lihat|qr|token)$/.test(action)) return;
    var u = getStoredUser(); if (!u) return;
    var s = JSON.stringify(data || {});
    if (s.length > 300) return;
    var peta = bacaPeta_(), kunci = (u.role || '') + h;
    var daftar = (peta[kunci] || []).filter(function (x) { return !(x.a === action && x.d === s); });
    daftar.unshift({ a: action, d: s });
    peta[kunci] = daftar.slice(0, 4);
    var keys = Object.keys(peta);
    if (keys.length > 60) delete peta[keys[0]];
    try { localStorage.setItem(PREFETCH_KEY, JSON.stringify(peta)); } catch (e) {}
  }
  /** Muat duluan data sebuah menu (dipanggil saat kursor/jari menyentuh menu) */
  function prefetchRoute(hash) {
    var u = getStoredUser(); if (!u || isDemoMode()) return;
    var peta = bacaPeta_(), kunci = (u.role || '') + hash;
    var daftar = peta[kunci] || [];
    if (!daftar.length) { var cocok = Object.keys(peta).filter(function (k) { return k.indexOf(kunci + '/') === 0; })[0]; daftar = cocok ? peta[cocok] : []; }
    daftar.forEach(function (x) {
      var data; try { data = JSON.parse(x.d); } catch (e) { return; }
      var ck = cacheKey(x.a, data), ent = readSwrEntry(ck);
      if (ent && ent.ts > _lastWriteTs && Date.now() - ent.ts < 60000) return;
      if (_bgRefresh[ck]) return;
      _bgRefresh[ck] = true;
      var mulai = Date.now();
      queuedRead(x.a, data).then(function (res) { delete _bgRefresh[ck]; if (res && res.success && mulai >= _lastWriteTs) writeSwr(ck, res.data, mulai); }, function () { delete _bgRefresh[ck]; });
    });
  }
  /** Setelah login/buka aplikasi: muat duluan menu yang paling sering dibuka peran ini */
  function prefetchSemua(batas) {
    var u = getStoredUser(); if (!u) return;
    var awalan = u.role || '';
    Object.keys(bacaPeta_()).filter(function (k) { return k.indexOf(awalan + '#') === 0; }).slice(-(batas || 12))
      .forEach(function (k) { prefetchRoute(k.slice(awalan.length)); });
  }

  /**
   * SWR Instan: Jika cache tersedia, langsung panggil onData(cached, true) dalam 0ms,
   * lalu revalidasi di latar dan panggil onData(fresh, false) jika berhasil.
   */
  function swr(action, data, onData, opts) {
    opts = opts || {};
    var key = cacheKey(action, data);
    var cached = !opts.force ? readSwr(key, opts.ttlMs || 3600000) : null;
    if (cached !== null) {
      onData(cached, true);
    }
    return call(action, data, Object.assign({}, opts, { fresh: true })).then(function (res) {
      if (res && res.success) {
        onData(res.data, false, res);
      } else if (cached === null && opts.onError) {
        opts.onError(res ? res.message : 'Gagal memuat data');
      }
      return res;
    }).catch(function (err) {
      if (cached === null && opts.onError) opts.onError(err.message);
    });
  }

  /* ==========================================================================
   * DEMO SANDBOX ENGINE (Aktif otomatis jika GAS_URL belum diisi di config.js)
   * Memastikan pengguna dapat langsung mencoba seluruh fitur 0ms tanpa error!
   * ========================================================================== */
  var DemoEngine = (function () {
    var storeKey = 'sirfal_demo_db_v1';
    function today() { return new Date().toISOString().slice(0, 10); }
    function bulan() { return today().slice(0, 7); }

    function initialDb() {
      var t = today();
      var b = bulan();
      return {
        settings: {
          nama_madrasah: 'MAS Sirojul Athfal',
          subjudul_portal: 'Portal Resmi & SIM-SIRFAL',
          npsn: '20192837',
          alamat: 'Jl. Pendidikan Islam No. 45, Kota Nusantara',
          telepon: '(021) 8890-4412',
          email_resmi: 'info@sirojulathfal.sch.id',
          tahun_akademik_aktif: '2026/2027',
          semester_aktif: 'Ganjil',
          hero_badge: 'Akreditasi A • Terintegrasi SIM-SIRFAL',
          hero_judul: "Membentuk Generasi Qur'ani, Cerdas, dan Berakhlak Mulia",
          hero_subjudul: 'Madrasah modern dengan kurikulum terpadu, pembinaan tahfidz, riset sains, dan keterbukaan informasi akademik serta keuangan langsung bagi orang tua.',
          hero_cta_daftar: 'Daftar PPDB 2026/2027',
          hero_cta_masuk: 'Masuk Portal',
          eko_badge: 'Ekosistem Digital Madrasah',
          eko_label: 'Transparansi Akademik & Keuangan',
          eko_judul: 'Satu Portal 16 Peran Stakeholder',
          eko_fitur_1_judul: 'Presensi & WA', eko_fitur_1_desc: 'Notifikasi real-time ke wali',
          eko_fitur_2_judul: 'SPP & Kwitansi QR', eko_fitur_2_desc: 'Verifikasi HMAC anti-palsu',
          eko_fitur_3_judul: 'E-Raport & LMS', eko_fitur_3_desc: 'Nilai, tugas & ujian CBT',
          eko_fitur_4_judul: 'Laporan Dana BOS', eko_fitur_4_desc: 'Siap diaudit Excel/Word/PDF',
          profil_1_judul: 'Kurikulum Terpadu', profil_1_isi: "Memadukan Kurikulum Nasional, Diniyah, dan program Tahfidz Al-Qur'an bersanad.",
          profil_2_judul: 'Keuangan Transparan', profil_2_isi: 'Wali murid bebas mengecek tagihan SPP, unggah bukti, dan unduh kwitansi PDF ber-QR kapan saja.',
          profil_3_judul: 'Pantau Kehadiran & Nilai', profil_3_isi: 'Presensi siswa, pengajuan izin digital, ekstrakurikuler, hingga E-Raport dalam satu portal.',
          ppdb_banner_judul: 'Penerimaan Peserta Didik Baru Telah Dibuka',
          ppdb_banner_subjudul: 'Daftar secara daring dari rumah, dapatkan nomor pendaftaran otomatis, dan pantau status verifikasi berkas secara real-time.',
          footer_teks: '© 2026 MAS Sirojul Athfal • Ditenagai SIM-SIRFAL (Google Apps Script + GitHub Pages)',
          ppdb_aktif: 'Ya',
          ppdb_kuota: '250',
          ppdb_tanggal_buka: '2026-11-01',
          ppdb_tanggal_tutup: '2027-03-31',
          notif_wa_aktif: 'Ya',
          fitur_lms: 'Ya', fitur_cbt: 'Ya', fitur_ppdb: 'Ya', fitur_tabungan: 'Ya',
          fitur_bos: 'Ya', fitur_bk: 'Ya', fitur_ekskul: 'Ya', fitur_perpus: 'Ya', fitur_presensi_gps: 'Ya'
        },
        Bank_Soal: [
          { SoalID: 'SOL-0001', MapelID: 'MPL-0001', NamaMapel: 'Matematika', Tingkat: '8', Kategori: 'Pilihan Ganda', Pertanyaan: 'Himpunan penyelesaian dari 2x + y = 7 dan x - y = 2 adalah...', OpsiA: '{(3, 1)}', OpsiB: '{(2, 3)}', OpsiC: '{(1, 5)}', OpsiD: '{(4, 2)}', KunciJawaban: 'A', Bobot: 10 }
        ],
        Perpustakaan_Buku: [
          { BukuID: 'BKU-0001', KodeBuku: 'PAI-001', Judul: 'Bulughul Maram Min Adillatil Ahkam', Pengarang: 'Ibnu Hajar Al-Asqalani', Penerbit: 'Darul Kutub', Kategori: 'Kitab & Fiqih', Stok: 30, Tersedia: 28, Rak: 'A-01' },
          { BukuID: 'BKU-0002', KodeBuku: 'MTK-008', Judul: 'Matematika MA Kelas XI', Pengarang: 'Kemenag RI', Penerbit: 'Kemenag', Kategori: 'Buku Paket', Stok: 120, Tersedia: 118, Rak: 'B-02' }
        ],
        Perpustakaan_Pinjam: [
          { PinjamID: 'PJM-0001', BukuID: 'BKU-0001', JudulBuku: 'Bulughul Maram Min Adillatil Ahkam', SiswaID: 'SIS-0001', NamaSiswa: 'Aisyah Putri Rahmawati', TanggalPinjam: t, TanggalKembaliRencana: t, Status: 'Dipinjam' }
        ],
        Kalender_Kegiatan: [
          { KalenderID: 'KLN-0001', TanggalMulai: t, TanggalSelesai: t, Judul: 'Penilaian Akhir Semester (PAS) Ganjil', Kategori: 'Akademik', Lokasi: 'Lab CBT & Ruang Kelas', Keterangan: 'Wajib membawa kartu ujian CBT.', Dipublikasikan: 'Ya' },
          { KalenderID: 'KLN-0002', TanggalMulai: '2026-12-22', TanggalSelesai: '2026-12-22', Judul: 'Pembagian E-Raport & Pertemuan Wali Murid', Kategori: 'Kesiswaan', Lokasi: 'Aula Madrasah', Keterangan: 'Orang tua/wali hadir pukul 08.00 WIB.', Dipublikasikan: 'Ya' }
        ],
        Galeri_Foto: [
          { GaleriID: 'GLR-0001', Judul: 'Wisuda Tahfidz Angkatan ke-12', Kategori: 'Keagamaan', Deskripsi: 'Prosesi wisuda 45 hafidz Juz 30 & Juz 29.', GambarURL: '', Tanggal: t, Dipublikasikan: 'Ya' },
          { GaleriID: 'GLR-0002', Judul: 'Tim Riset Sains Juara 1 OSM Provinsi', Kategori: 'Prestasi', Deskripsi: 'Penyerahan piala Olimpiade Sains Madrasah.', GambarURL: '', Tanggal: t, Dipublikasikan: 'Ya' }
        ],
        Tahun_Akademik: [{ TahunAkademikID: 'TA-0001', NamaTahun: '2026/2027', Semester: 'Ganjil', Aktif: 'Ya', TanggalMulai: '2026-07-13', TanggalSelesai: '2026-12-20' }],
        Kelas: [
          { KelasID: 'KLS-0001', NamaKelas: 'VII-A', Tingkat: '7', WaliKelasID: 'GRU-0003', NamaWaliKelas: 'Ustadzah Siti Aminah, S.Pd.', Kapasitas: 36, Ruangan: 'R.101' },
          { KelasID: 'KLS-0002', NamaKelas: 'VIII-A', Tingkat: '8', WaliKelasID: 'GRU-0004', NamaWaliKelas: 'Ustadz Ridwan Kamil, M.Pd.', Kapasitas: 36, Ruangan: 'R.201' },
          { KelasID: 'KLS-0003', NamaKelas: 'IX-A', Tingkat: '9', WaliKelasID: 'GRU-0005', NamaWaliKelas: 'Ustadzah Nurul Hidayah, S.Ag.', Kapasitas: 36, Ruangan: 'R.301' }
        ],
        Mapel: [
          { MapelID: 'MPL-0001', KodeMapel: 'MTK', NamaMapel: 'Matematika', Kelompok: 'Umum', KKM: 75, JamPerMinggu: 4 },
          { MapelID: 'MPL-0002', KodeMapel: 'FIQ', NamaMapel: 'Fiqih', Kelompok: 'PAI', KKM: 78, JamPerMinggu: 2 },
          { MapelID: 'MPL-0003', KodeMapel: 'ARB', NamaMapel: 'Bahasa Arab', Kelompok: 'PAI', KKM: 75, JamPerMinggu: 3 },
          { MapelID: 'MPL-0005', KodeMapel: 'QTH', NamaMapel: "Tahfidz Al-Qur'an", Kelompok: 'Unggulan', KKM: 80, JamPerMinggu: 4 }
        ],
        Siswa: [
          { SiswaID: 'SIS-0001', NIS: '20240812', NISN: '0112345671', NIK: '3201011205110001', NamaLengkap: 'Aisyah Putri Rahmawati', JenisKelamin: 'P', KelasID: 'KLS-0002', NamaKelas: 'VIII-A', Status: 'Aktif', NoWAWali: '081288001001', NamaWali: 'Bapak Rahmat Hidayat', EmailWali: 'wali.aisyah@example.com', TarifSPP: 350000 },
          { SiswaID: 'SIS-0002', NIS: '20230904', NISN: '0109876542', NIK: '3201010409110002', NamaLengkap: 'Zayd Al-Farisi', JenisKelamin: 'L', KelasID: 'KLS-0002', NamaKelas: 'VIII-A', Status: 'Aktif', NoWAWali: '081288001002', NamaWali: 'Ibu Fatimah Az-Zahra', EmailWali: 'wali.zayd@example.com', TarifSPP: 350000 },
          { SiswaID: 'SIS-0003', NIS: '20250115', NISN: '0124455663', NIK: '3201011501130003', NamaLengkap: 'Muhammad Bilal Al-Fatih', JenisKelamin: 'L', KelasID: 'KLS-0001', NamaKelas: 'VII-A', Status: 'Aktif', NoWAWali: '081288001003', NamaWali: 'Bapak Hasan Basri', EmailWali: 'wali.bilal@example.com', TarifSPP: 350000 },
          { SiswaID: 'SIS-0004', NIS: '20220319', NISN: '0098877664', NIK: '3201011903100004', NamaLengkap: 'Khadijah Azzahra', JenisKelamin: 'P', KelasID: 'KLS-0003', NamaKelas: 'IX-A', Status: 'Aktif', NoWAWali: '081288001004', NamaWali: 'Bapak Umar Faruq', EmailWali: 'wali.khadijah@example.com', TarifSPP: 375000 },
          { SiswaID: 'SIS-0005', NIS: '20240520', NISN: '0115566775', NIK: '3201012005120005', NamaLengkap: 'Luqman Hakim', JenisKelamin: 'L', KelasID: 'KLS-0002', NamaKelas: 'VIII-A', Status: 'Aktif', NoWAWali: '081288001005', NamaWali: 'Ibu Maryam', EmailWali: 'wali.luqman@example.com', TarifSPP: 350000 }
        ],
        Guru_Staff: [
          { GuruID: 'GRU-0001', NIK: '3201010101800001', NamaLengkap: 'Ustadz Ahmad Fauzi, M.Pd.I', Jabatan: 'Guru Piket', RoleKode: 'GURU', JabatanTambahan: 'GURU_PIKET', MapelAmpu: 'Fiqih', NoWA: '081234560001', Email: 'kepsek@sirojulathfal.sch.id', Status: 'Aktif', GajiPokok: 5500000, Tunjangan: 1500000 },
          { GuruID: 'GRU-0002', NIK: '3201010101800001', NamaLengkap: 'Hendra Wijaya, S.E.', Jabatan: 'Bendahara Madrasah', RoleKode: 'BENDAHARA', MapelAmpu: '-', NoWA: '081234560002', Email: 'bendahara@sirojulathfal.sch.id', Status: 'Aktif', GajiPokok: 4200000, Tunjangan: 1000000 },
          { GuruID: 'GRU-0003', NIK: '3201010101800001', NamaLengkap: 'Ustadzah Siti Aminah, S.Pd.', Jabatan: 'Wali Kelas VII-A', RoleKode: 'WALI_KELAS', MapelAmpu: 'Matematika', NoWA: '081234560003', Email: 'aminah@sirojulathfal.sch.id', Status: 'Aktif', GajiPokok: 3600000, Tunjangan: 750000 },
          { GuruID: 'GRU-0004', NIK: '3201010101800001', NamaLengkap: 'Ustadz Ridwan Kamil, M.Pd.', Jabatan: 'Wali Kelas VIII-A', RoleKode: 'GURU', MapelAmpu: 'Bahasa Arab', NoWA: '081234560004', Email: 'ridwan@sirojulathfal.sch.id', Status: 'Aktif', GajiPokok: 3800000, Tunjangan: 800000 },
          { GuruID: 'GRU-0005', NIK: '3201010101800001', NamaLengkap: 'Ustadzah Nurul Hidayah, S.Ag.', Jabatan: 'Pembina Ekstrakurikuler', RoleKode: 'PEMBINA_EKSKUL', MapelAmpu: "Tahfidz Al-Qur'an", NoWA: '081234560005', Email: 'nurul@sirojulathfal.sch.id', Status: 'Aktif', GajiPokok: 3500000, Tunjangan: 650000 }
        ],
        Jadwal: [
          { JadwalID: 'JDW-0001', KelasID: 'KLS-0002', NamaKelas: 'VIII-A', MapelID: 'MPL-0001', NamaMapel: 'Matematika', GuruID: 'GRU-0003', NamaGuru: 'Ustadzah Siti Aminah, S.Pd.', Hari: 'Senin', JamMulai: '07:30', JamSelesai: '09:00', Ruangan: 'R.201' },
          { JadwalID: 'JDW-0002', KelasID: 'KLS-0002', NamaKelas: 'VIII-A', MapelID: 'MPL-0003', NamaMapel: 'Bahasa Arab', GuruID: 'GRU-0004', NamaGuru: 'Ustadz Ridwan Kamil, M.Pd.', Hari: 'Senin', JamMulai: '09:15', JamSelesai: '10:45', Ruangan: 'R.201' }
        ],
        Presensi_Siswa: [
          { PresensiID: 'PRS-0001', Tanggal: t, Periode: 'Harian', SiswaID: 'SIS-0001', NIS: '20240812', NamaSiswa: 'Aisyah Putri Rahmawati', NamaKelas: 'VIII-A', Status: 'Hadir', Metode: 'Scan QR', JamMasuk: '06:52' },
          { PresensiID: 'PRS-0002', Tanggal: t, Periode: 'Harian', SiswaID: 'SIS-0003', NIS: '20250115', NamaSiswa: 'Muhammad Bilal Al-Fatih', NamaKelas: 'VII-A', Status: 'Hadir', Metode: 'RFID', JamMasuk: '06:58' },
          { PresensiID: 'PRS-0003', Tanggal: t, Periode: 'Harian', SiswaID: 'SIS-0004', NIS: '20220319', NamaSiswa: 'Khadijah Azzahra', NamaKelas: 'IX-A', Status: 'Hadir', Metode: 'Manual', JamMasuk: '07:01' }
        ],
        Presensi_Guru: [
          { PresensiGuruID: 'PRG-0001', Tanggal: t, GuruID: 'GRU-0003', NamaGuru: 'Ustadzah Siti Aminah, S.Pd.', Status: 'Hadir', JamMasuk: '06:45', JarakMeter: 18, Metode: 'Selfie GPS' }
        ],
        Izin: [
          { IzinID: 'IZN-0001', PemohonTipe: 'Siswa', RefID: 'SIS-0002', NamaPemohon: 'Zayd Al-Farisi', KelasID: 'KLS-0002', JenisIzin: 'Sakit', TanggalMulai: t, TanggalSelesai: t, Alasan: 'Demam ringan, istirahat di rumah (lampiran surat dokter)', Status: 'Menunggu', VerifikasiWali: 'Terverifikasi' }
        ],
        Nilai: [
          { NilaiID: 'NIL-0001', SiswaID: 'SIS-0001', NamaSiswa: 'Aisyah Putri Rahmawati', KelasID: 'KLS-0002', MapelID: 'MPL-0001', NamaMapel: 'Matematika', NilaiTugas: 92, NilaiUTS: 88, NilaiUAS: 94, NilaiAkhir: 91.6, Predikat: 'A', Catatan: 'Sangat aktif dalam pemecahan masalah.' },
          { NilaiID: 'NIL-0002', SiswaID: 'SIS-0001', NamaSiswa: 'Aisyah Putri Rahmawati', KelasID: 'KLS-0002', MapelID: 'MPL-0005', NamaMapel: "Tahfidz Al-Qur'an", NilaiTugas: 95, NilaiUTS: 94, NilaiUAS: 96, NilaiAkhir: 95.1, Predikat: 'A', Catatan: 'Hafalan Juz 30 & 29 mutqin.' }
        ],
        Jurnal_Mengajar: [
          { JurnalID: 'JRN-0001', Tanggal: t, NamaKelas: 'VIII-A', NamaMapel: 'Matematika', NamaGuru: 'Ustadzah Siti Aminah, S.Pd.', Materi: 'Sistem Persamaan Linear Dua Variabel', JumlahHadir: 34, JumlahTidakHadir: 2, StatusPengesahan: 'Menunggu Supervisi' }
        ],
        LMS_Tugas: [
          { TugasID: 'LMS-0001', NamaMapel: 'Matematika', NamaKelas: 'VIII-A', NamaGuru: 'Ustadzah Siti Aminah, S.Pd.', Tipe: 'Tugas', Judul: 'Latihan Soal SPLDV Bab 4', Deskripsi: 'Kerjakan soal nomor 1-10 di buku latihan lalu unggah foto jawaban.', Tenggat: t, Status: 'Aktif' }
        ],
        CBT_Ujian: [
          { UjianID: 'CBT-0001', Judul: 'Penilaian Akhir Semester (PAS) Matematika', NamaMapel: 'Matematika', KelasID: 'KLS-0002', TanggalMulai: t, DurasiMenit: 90, TokenUjian: 'MTK842', SyaratBebasTunggakan: 'Ya', Status: 'Aktif' }
        ],
        Ekskul: [
          { EkskulID: 'EKS-0001', NamaEkskul: "Tahfidz & Tilawah Qur'an", Kategori: 'Keagamaan', NamaPembina: 'Ustadzah Nurul Hidayah, S.Ag.', JadwalHari: 'Rabu', Jam: '15:30 - 17:00', Kuota: 40, Aktif: 'Ya' },
          { EkskulID: 'EKS-0002', NamaEkskul: 'Pramuka & Kepemimpinan', Kategori: 'Kepanduan', NamaPembina: 'Ustadz Ridwan Kamil, M.Pd.', JadwalHari: 'Sabtu', Jam: '08:00 - 10:30', Kuota: 60, Aktif: 'Ya' }
        ],
        Jurnal_Ekskul: [
          { JurnalEkskulID: 'JEK-0001', EkskulID: 'EKS-0001', NamaEkskul: "Tahfidz & Tilawah Qur'an", Tanggal: t, NamaPembina: 'Ustadzah Nurul Hidayah, S.Ag.', MateriKegiatan: 'Setoran Murojaah Surah An-Naba & Tahsin Makharijul Huruf', JumlahHadir: 32, CatatanPerkembangan: 'Kelancaran tajwid siswa meningkat signifikan.', NilaiRata: 92, StatusPengesahan: 'Menunggu Supervisi' }
        ],
        Pelanggaran: [
          { PelanggaranID: 'PLG-0001', Tanggal: t, SiswaID: 'SIS-0005', NamaSiswa: 'Luqman Hakim', Kelas: 'VIII-A', Kategori: 'Kedisiplinan', Deskripsi: 'Terlambat hadir apel pagi 15 menit', Poin: 10, TindakLanjut: 'Pembinaan wali kelas', LevelSP: 'Pembinaan' }
        ],
        Konseling: [
          { KonselingID: 'KSL-0001', Tanggal: t, SiswaID: 'SIS-0002', NamaSiswa: 'Zayd Al-Farisi', Kelas: 'VIII-A', Topik: 'Motivasi Belajar & Adaptasi Kelas', RingkasanRahasia: 'Sesi pendampingan berkala dengan hasil positif.', TindakLanjut: 'Pemantauan 2 pekan bersama wali murid', Status: 'Selesai' }
        ],
        Tarif: [
          { TarifID: 'TRF-0001', KodeTarif: 'SPP-REG', NamaPos: 'SPP Bulanan Reguler', Jenis: 'Bulanan', Nominal: 350000, Tingkat: 'Semua', Aktif: 'Ya' },
          { TarifID: 'TRF-0002', KodeTarif: 'UP-2026', NamaPos: 'Uang Pangkal & Seragam', Jenis: 'Sekali', Nominal: 1500000, Tingkat: '7', Aktif: 'Ya' }
        ],
        Tagihan: [
          { TagihanID: 'TGH-0001', SubjekID: 'SIS-0001', NamaSiswa: 'Aisyah Putri Rahmawati', NIS: '20240812', NamaKelas: 'VIII-A', Jenis: 'Bulanan', Periode: b, KodeTagihan: b, NamaTagihan: 'SPP Bulan ' + b, JumlahAsal: 350000, Potongan: 0, Jumlah: 350000, AlasanPotongan: '', Status: 'Lunas', TanggalTerbit: t, JatuhTempo: b + '-10', TanggalLunas: t },
          { TagihanID: 'TGH-0002', SubjekID: 'SIS-0002', NamaSiswa: 'Zayd Al-Farisi', NIS: '20230904', NamaKelas: 'VIII-A', Jenis: 'Bulanan', Periode: b, KodeTagihan: b, NamaTagihan: 'SPP Bulan ' + b, JumlahAsal: 350000, Potongan: 0, Jumlah: 350000, AlasanPotongan: '', Status: 'Terlambat', TanggalTerbit: t, JatuhTempo: b + '-10', TanggalLunas: '' },
          { TagihanID: 'TGH-0003', SubjekID: 'SIS-0003', NamaSiswa: 'Muhammad Bilal Al-Fatih', NIS: '20250115', NamaKelas: 'VII-A', Jenis: 'Bulanan', Periode: b, KodeTagihan: b, NamaTagihan: 'SPP Bulan ' + b, JumlahAsal: 350000, Potongan: 50000, Jumlah: 300000, AlasanPotongan: 'Beasiswa Tahfidz', Status: 'Menunggu Verifikasi', TanggalTerbit: t, JatuhTempo: b + '-10', TanggalLunas: '' },
          { TagihanID: 'TGH-0004', SubjekID: 'SIS-0004', NamaSiswa: 'Khadijah Azzahra', NIS: '20220319', NamaKelas: 'IX-A', Jenis: 'Bulanan', Periode: b, KodeTagihan: b, NamaTagihan: 'SPP Bulan ' + b, JumlahAsal: 375000, Potongan: 0, Jumlah: 375000, AlasanPotongan: '', Status: 'Belum Bayar', TanggalTerbit: t, JatuhTempo: b + '-20', TanggalLunas: '' },
          { TagihanID: 'TGH-0005', SubjekID: 'SIS-0001', NamaSiswa: 'Aisyah Putri Rahmawati', NIS: '20240812', NamaKelas: 'VIII-A', Jenis: 'Sekali', Periode: b, KodeTagihan: 'PAS-2026', NamaTagihan: 'Biaya Ujian PAS', JumlahAsal: 175000, Potongan: 0, Jumlah: 175000, AlasanPotongan: '', Status: 'Belum Bayar', TanggalTerbit: t, JatuhTempo: b + '-25', TanggalLunas: '' }
        ],
        Pembayaran: [
          { PembayaranID: 'PBY-0001', TagihanID: 'TGH-0001', SubjekID: 'SIS-0001', Jumlah: 350000, Metode: 'Transfer BSI', NoReferensi: 'BSI-998123', Status: 'Terverifikasi', TanggalBayar: t, VerifiedBy: 'bendahara@sirojulathfal.sch.id', GrupBayar: 'PBY-0001', NoKwitansi: 'KW-2026-000001' },
          { PembayaranID: 'PBY-0002', TagihanID: 'TGH-0003', SubjekID: 'SIS-0003', Jumlah: 300000, Metode: 'QRIS Madrasah', NoReferensi: 'QR-77412', Status: 'Menunggu', TanggalBayar: t, GrupBayar: 'PBY-0002', NoKwitansi: '' }
        ],
        PotonganTagihan: [
          { PotonganID: 'POT-0001', SubjekID: 'SIS-0003', NamaSiswa: 'Muhammad Bilal Al-Fatih', NamaKelas: 'VII-A', Tipe: 'Nominal', Nilai: 50000, Berlaku: 'Bulanan', Alasan: 'Beasiswa Tahfidz 5 Juz', Aktif: 'Ya' }
        ],
        Tabungan: [
          { TabunganID: 'TAB-0001', SiswaID: 'SIS-0001', NIS: '20240812', NamaSiswa: 'Aisyah Putri Rahmawati', Kelas: 'VIII-A', Tanggal: t, Jenis: 'Setor', Nominal: 500000, SaldoSetelah: 500000, Keterangan: 'Setoran awal' },
          { TabunganID: 'TAB-0002', SiswaID: 'SIS-0003', NIS: '20250115', NamaSiswa: 'Muhammad Bilal Al-Fatih', Kelas: 'VII-A', Tanggal: t, Jenis: 'Setor', Nominal: 250000, SaldoSetelah: 250000, Keterangan: 'Tabungan pekanan' }
        ],
        Kas: [
          { KasID: 'KAS-0001', Tanggal: t, Jenis: 'Masuk', Kategori: 'Saldo Awal Kas', Uraian: 'Saldo Kas Madrasah Awal Periode', Nominal: 145000000, SumberDana: 'BSI', ReferensiID: 'SLD-01' },
          { KasID: 'KAS-0002', Tanggal: t, Jenis: 'Masuk', Kategori: 'Pembayaran Tagihan Siswa', Uraian: 'SPP Aisyah Putri Rahmawati', Nominal: 350000, SumberDana: 'Transfer BSI', ReferensiID: 'KW-2026-000001' }
        ],
        Gaji: [
          { GajiID: 'GAJ-0001', Periode: b, GuruID: 'GRU-0001', NamaGuru: 'Ustadz Ahmad Fauzi, M.Pd.I', Jabatan: 'Guru Piket', GajiPokok: 5500000, Tunjangan: 1500000, PotonganKasbon: 0, TotalDiterima: 7000000, Status: 'Dibayar', TanggalBayar: t }
        ],
        Kegiatan_BOS: [
          { KegiatanBOSID: 'KGB-0001', TahunAnggaran: '2026', Triwulan: 'IV', KodeKegiatan: '02.01', NamaKegiatan: 'Pengadaan Buku Perpustakaan & Modul', StandarSNP: 'Standar Isi', PaguAnggaran: 45000000, Realisasi: 32500000, Status: 'Berjalan' },
          { KegiatanBOSID: 'KGB-0002', TahunAnggaran: '2026', Triwulan: 'IV', KodeKegiatan: '05.03', NamaKegiatan: 'Pemeliharaan Lab Komputer & CBT', StandarSNP: 'Sarana Prasarana', PaguAnggaran: 35000000, Realisasi: 28000000, Status: 'Selesai' }
        ],
        Penerimaan_BOS: [
          { PenerimaanBOSID: 'TRB-0001', Tanggal: t, TahunAnggaran: '2026', Tahap: 'Tahap 2', Sumber: 'BOS Reguler Kemenag', Nominal: 199650000, NoBukti: 'SP2D-BOS-2026-02', Keterangan: 'Pencairan Semester Ganjil' }
        ],
        Pengeluaran_BOS: [
          { PengeluaranBOSID: 'KLR-0001', Tanggal: t, NamaKegiatan: 'Pengadaan Buku Perpustakaan', Uraian: 'Pembelian 300 eksemplar kitab & modul', Kategori: 'Belanja Barang', Nominal: 32500000, NoNota: 'INV-PUSTAKA-09', StatusVerifikasi: 'Terverifikasi' },
          { PengeluaranBOSID: 'KLR-0002', Tanggal: t, NamaKegiatan: 'Pemeliharaan Lab CBT', Uraian: 'Upgrade switch & server lokal CBT', Kategori: 'Belanja Modal', Nominal: 28000000, NoNota: 'INV-TECH-14', StatusVerifikasi: 'Terverifikasi' }
        ],
        SPMB: [
          { PendaftaranID: 'PPDB-0001', NoPendaftaran: 'SPMB-2026-0001', Gelombang: 'Gelombang 1', Jalur: 'Tahfidz', NamaLengkap: 'Nadia Khairunnisa', NISN: '0139988771', AsalSekolah: 'SDIT Al-Hikmah', NamaOrtu: 'Bapak Sulaiman', NoWAOrtu: '081377889900', Status: 'Terverifikasi', CatatanVerifikasi: 'Berkas lengkap, jadwal tes baca Qur\'an Sabtu.', TanggalDaftar: t }
        ],
        Artikel: [
          { ArtikelID: 'ART-0001', Judul: 'MAS Sirojul Athfal Raih Juara 1 Olimpiade Sains Madrasah Tingkat Provinsi', Kategori: 'Prestasi', Ringkasan: 'Tim riset dan sains MAS Sirojul Athfal berhasil membawa pulang medali emas pada ajang OSM 2026.', Konten: 'Alhamdulillah, siswa-siswi MAS Sirojul Athfal menorehkan prestasi membanggakan di tingkat provinsi.', Penulis: 'Tim Humas', TanggalTerbit: t, Dipublikasikan: 'Ya' },
          { ArtikelID: 'ART-0002', Judul: 'Peluncuran Portal Transparansi Akademik & Keuangan SIM-SIRFAL', Kategori: 'Madrasah', Ringkasan: 'Orang tua kini dapat memantau presensi harian, tagihan SPP, hingga rapor anak secara real-time.', Konten: 'Melalui SIM-SIRFAL, madrasah mewujudkan tata kelola modern berbasis Google Workspace.', Penulis: 'Operator Madrasah', TanggalTerbit: t, Dipublikasikan: 'Ya' }
        ],
        Pengumuman: [
          { PengumumanID: 'PNG-0001', Judul: 'Pembukaan PPDB Gelombang 1 Tahun Ajaran 2026/2027', Kategori: 'PPDB', TargetPeran: 'Semua', Isi: 'Pendaftaran peserta didik baru jalur Reguler, Prestasi, dan Tahfidz dibuka hingga 31 Maret 2027.', TanggalTerbit: t, Prioritas: 'Tinggi', Dipublikasikan: 'Ya' },
          { PengumumanID: 'PNG-0002', Judul: 'Jadwal Penilaian Akhir Semester (PAS) Berbasis CBT', Kategori: 'Akademik', TargetPeran: 'Siswa,Ortu,Guru', Isi: 'Kartu ujian CBT dapat diunduh otomatis melalui dashboard siswa setelah administrasi semester terpenuhi.', TanggalTerbit: t, Prioritas: 'Normal', Dipublikasikan: 'Ya' }
        ],
        Audit_Log: [
          { LogID: 'LOG-0001', Waktu: new Date().toISOString(), ActorEmail: 'sistem@sirojulathfal.sch.id', ActorRole: 'SYSTEM', Aksi: 'INIT_DEMO', Target: 'SIM-SIRFAL', DetailJSON: '{"mode":"pratinjau_lokal"}', Status: 'OK' }
        ]
      };
    }

    function loadDb() {
      try {
        var raw = localStorage.getItem(storeKey);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      var db = initialDb();
      saveDb(db);
      return db;
    }

    function saveDb(db) {
      try { localStorage.setItem(storeKey, JSON.stringify(db)); } catch (e) {}
    }

    function computeSummary(db) {
      var kasIn = db.Kas.filter(function (k) { return k.Jenis === 'Masuk'; }).reduce(function (a, b) { return a + Number(b.Nominal || 0); }, 0);
      var kasOut = db.Kas.filter(function (k) { return k.Jenis === 'Keluar'; }).reduce(function (a, b) { return a + Number(b.Nominal || 0); }, 0);
      var bosIn = db.Penerimaan_BOS.reduce(function (a, b) { return a + Number(b.Nominal || 0); }, 0);
      var bosOut = db.Pengeluaran_BOS.reduce(function (a, b) { return a + Number(b.Nominal || 0); }, 0);
      var tunggakan = db.Tagihan.filter(function (t) { return t.Status === 'Belum Bayar' || t.Status === 'Terlambat'; });
      var pending = {};
      db.Pembayaran.filter(function (p) { return p.Status === 'Menunggu'; }).forEach(function (p) { pending[p.GrupBayar || p.PembayaranID] = true; });
      return {
        totalSiswa: db.Siswa.length,
        totalGuru: db.Guru_Staff.length,
        kehadiranPersen: 96.4, presensiTercatat: 1228,
        grafik: {
          judul: 'Penerimaan Pembayaran (Contoh Mode Demo)', subjudul: 'Data contoh — hubungkan GAS_URL untuk data asli',
          minggu: [{ label: 'Sen', value: 4.2, display: 'Rp 4,2jt' }, { label: 'Sel', value: 3.1, display: 'Rp 3,1jt' }, { label: 'Rab', value: 5.6, display: 'Rp 5,6jt' }, { label: 'Kam', value: 2.8, display: 'Rp 2,8jt' }, { label: 'Jum', value: 6.3, display: 'Rp 6,3jt' }, { label: 'Sab', value: 1.9, display: 'Rp 1,9jt', highlight: true }],
          bulan: [{ label: 'Jul', value: 78, display: 'Rp 78jt' }, { label: 'Agu', value: 92, display: 'Rp 92jt' }, { label: 'Sep', value: 84, display: 'Rp 84jt' }, { label: 'Okt', value: 98, display: 'Rp 98jt' }, { label: 'Nov', value: 89, display: 'Rp 89jt' }, { label: 'Des', value: 114, display: 'Rp 114jt', highlight: true }],
          tahun: [{ label: '2022', value: 780 }, { label: '2023', value: 890 }, { label: '2024', value: 980 }, { label: '2025', value: 1120 }, { label: '2026', value: 1228, highlight: true }]
        },
        komposisiHadir: { hadir: 1184, izinSakit: 32, alfa: 12 },
        saldoKasDanBos: (kasIn - kasOut) + (bosIn - bosOut),
        totalTunggakan: tunggakan.reduce(function (a, b) { return a + Number(b.Jumlah || 0); }, 0),
        jumlahTagihanTunggak: tunggakan.length,
        totalPenerimaanLunas: db.Tagihan.filter(function (t) { return t.Status === 'Lunas'; }).reduce(function (a, b) { return a + Number(b.Jumlah || 0); }, 0),
        antreanVerifikasiBayar: Object.keys(pending).length,
        ppdbJumlah: db.SPMB.length,
        ppdbKuota: Number(db.settings.ppdb_kuota || 250),
        izinMenunggu: db.Izin.filter(function (i) { return i.Status === 'Menunggu'; }).length,
        tagihanSayaTotal: db.Tagihan.filter(function (t) { return t.SubjekID === 'SIS-0001' && t.Status !== 'Lunas'; }).reduce(function (a, b) { return a + Number(b.Jumlah || 0); }, 0),
        aktivitasTerbaru: [
          { entitas: 'Aisyah Putri Rahmawati', kode: '20240812', modul: 'Keuangan (SPP)', waktu: today(), keterangan: 'Rp 350.000 • Transfer BSI', status: 'Lunas' },
          { entitas: 'Zayd Al-Farisi', kode: '20230904', modul: 'Presensi & Izin', waktu: today(), keterangan: 'Izin Sakit (Lampiran Surat)', status: 'Menunggu' },
          { entitas: 'Nadia Khairunnisa', kode: 'SPMB-2026-0001', modul: 'PPDB Gelombang 1', waktu: today(), keterangan: 'Jalur Tahfidz', status: 'Terverifikasi' }
        ]
      };
    }

    function juaraDemo(db) {
      var a = []; try { a = JSON.parse(db.settings.juara_kelas || '[]'); } catch (e) {}
      if (!a.length || db.settings.juara_tampil === 'Tidak') return null;
      var per = db.settings.juara_periode || a.map(function (x) { return x.Periode; }).sort().pop();
      return { periode: per, daftar: a.filter(function (x) { return x.Periode === per; }).map(function (x) {
        var s = db.Siswa.filter(function (y) { return y.SiswaID === x.SiswaID; })[0] || {};
        return { Nama: s.NamaLengkap || '', Kelas: x.NamaKelas, Kode: '' };
      }) };
    }
    function ok(data, message) { return { success: true, data: data, message: message || 'OK (Mode Pratinjau)' }; }
    function fail(message) { return { success: false, message: message }; }

    function handle(action, p) {
      p = p || {};
      var db = loadDb();
      var u = getStoredUser() || { email: 'demo@sirojulathfal.sch.id', nama: 'Admin Pratinjau', role: 'SUPERADMIN', roleNama: 'Superadmin' };

      if (action === 'batch') {
        var out = {};
        (p.calls || []).forEach(function (c) { out[c.key] = handle(c.action, c.data); });
        return ok(out);
      }

      switch (action) {
        case 'auth.config':
          return ok({ appName: 'SIM-SIRFAL', orgName: db.settings.nama_madrasah, googleLoginEnabled: false, demoMode: true });
        case 'auth.login':
        case 'auth.emergency': {
          var tipe = p.tipe || 'admin';
          var idf = String(p.identifier || p.username || '').trim();
          if (tipe === 'guru') {
            var gr = db.Guru_Staff.filter(function (g) { return g.GuruID.toUpperCase() === idf.toUpperCase() || g.NIP === idf; })[0];
            if (!gr) return fail('Kode Pegawai / NIP "' + idf + '" tidak ditemukan. Contoh pratinjau: GRU-0001 atau GRU-0003.');
            var rg = p.roleKode || gr.RoleKode || 'GURU';
            return ok({ token: 'demo-' + gr.GuruID, user: { email: gr.Email, nama: gr.NamaLengkap, kodePegawai: gr.GuruID, role: rg, baseRole: gr.RoleKode || 'GURU', roleNama: rg, refId: gr.GuruID } }, 'Selamat datang, ' + gr.NamaLengkap);
          }
          if (tipe === 'siswa') {
            var sw = db.Siswa.filter(function (s) { return s.NISN === idf || s.NIS === idf; })[0];
            if (!sw) return fail('NISN "' + idf + '" tidak ditemukan. Contoh pratinjau: 0112345671.');
            var rs = (p.roleKode === 'ORTU') ? 'ORTU' : 'SISWA';
            var nm = rs === 'ORTU' ? ('Wali dari ' + sw.NamaLengkap) : sw.NamaLengkap;
            return ok({ token: 'demo-' + sw.SiswaID, user: { email: sw.EmailWali || 'siswa@sirojulathfal.sch.id', nama: nm, nisn: sw.NISN, role: rs, baseRole: rs, roleNama: rs, refId: sw.SiswaID } }, 'Selamat datang, ' + nm);
          }
          var role = p.roleKode || 'SUPERADMIN';
          var usr = { email: idf || 'admin@sirojulathfal.sch.id', nama: 'Ustadz Ahmad Fauzi (' + role + ')', role: role, baseRole: 'SUPERADMIN', roleNama: role, refId: role === 'ORTU' || role === 'SISWA' ? 'SIS-0001' : 'GRU-0001', darurat: true };
          return ok({ token: 'demo-token-' + role, user: usr }, 'Masuk berhasil (Mode Pratinjau Lokal).');
        }
        case 'auth.activate':
          return ok(null, 'Akun berhasil diaktivasi (Mode Pratinjau). Silakan langsung masuk!');
        case 'auth.resetUserPass':
          return ok(null, 'Kata sandi pengguna ' + (p.refId || '') + ' berhasil diperbarui.');
        case 'auth.switchRole': {
          var nu = Object.assign({}, u, { role: p.roleKode, roleNama: p.roleKode, refId: (p.roleKode === 'ORTU' || p.roleKode === 'SISWA') ? 'SIS-0001' : 'GRU-0001' });
          return ok({ token: 'demo-token-' + p.roleKode, user: nu }, 'Berpindah peran ke ' + p.roleKode);
        }
        case 'public.announcements':
          return ok((db.Pengumuman || []).filter(function (x) { return String(x.Dipublikasikan) !== 'Tidak'; }));
        case 'public.landing':
          return ok({
            settings: db.settings,
            stats: { siswaAktif: 1228, guruTersertifikasi: 86, pendaftarPpdb: db.SPMB.length + 183, kuotaPpdb: Number(db.settings.ppdb_kuota || 250) },
            artikel: db.Artikel,
            pengumuman: db.Pengumuman,
            galeri: db.Galeri_Foto || [],
            kalender: db.Kalender_Kegiatan || [],
            juara: juaraDemo(db)
          });
        case 'public.ppdbSubmit': {
          var no = 'SPMB-2026-' + String(db.SPMB.length + 1).padStart(4, '0');
          var row = Object.assign({}, p, { PendaftaranID: 'PPDB-' + Date.now(), NoPendaftaran: no, Status: 'Menunggu Verifikasi', CatatanVerifikasi: 'Diterima sistem pratinjau.', TanggalDaftar: today() });
          db.SPMB.unshift(row); saveDb(db);
          return ok(row, 'Pendaftaran berhasil! Nomor pendaftaran: ' + no);
        }
        case 'public.ppdbTrack': {
          var f = db.SPMB.filter(function (x) { return x.NoPendaftaran === p.kode || x.NISN === p.kode; })[0];
          return f ? ok(f) : fail('Nomor pendaftaran atau NISN tidak ditemukan.');
        }
        case 'public.contact':
          return ok(null, 'Pesan Anda terkirim ke Tata Usaha (Mode Pratinjau).');
        case 'public.kunjungan': {
          // v1.13.7 Mode Pratinjau: data contoh 14 hari + kunjungan sesi ini
          var kj = db.Kunjungan || (db.Kunjungan = { total: 4821, unik: 2310, h: {} });
          var seriK = [], hk = new Date();
          for (var ik = 13; ik >= 0; ik--) {
            var dk = new Date(hk.getFullYear(), hk.getMonth(), hk.getDate() - ik);
            var tk = dk.getFullYear() + '-' + String(dk.getMonth() + 1).padStart(2, '0') + '-' + String(dk.getDate()).padStart(2, '0');
            if (!kj.h[tk]) kj.h[tk] = ik === 0 ? [0, 0] : [40 + ((dk.getDate() * 37) % 90), 22 + ((dk.getDate() * 19) % 50)];
            seriK.push({ tanggal: tk, kunjungan: kj.h[tk][0], pengunjung: kj.h[tk][1] });
          }
          var kini = seriK[13].tanggal;
          if (p.catat) { kj.h[kini][0]++; kj.total++; if (p.baru) { kj.h[kini][1]++; kj.unik++; } seriK[13].kunjungan = kj.h[kini][0]; seriK[13].pengunjung = kj.h[kini][1]; }
          saveDb(db);
          var jmlK = function (n) { return seriK.slice(14 - n).reduce(function (a, x) { return a + x.kunjungan; }, 0); };
          return ok({ hariIni: seriK[13].kunjungan, pengunjungHariIni: seriK[13].pengunjung, kemarin: seriK[12].kunjungan, mingguIni: jmlK(7), bulanIni: jmlK(14) + 1260, total: kj.total + Number(db.settings.kunjungan_awal || 0), totalPengunjung: kj.unik, sejak: seriK[0].tanggal, seri: seriK });
        }
        case 'kwitansi.verify': {
          var kw = String(p.kode || '').split('.')[0];
          var pb = db.Pembayaran.filter(function (x) { return x.NoKwitansi === kw; })[0];
          return pb ? ok({ valid: true, noKwitansi: kw, namaSiswa: 'A*** R***', kelas: 'VIII-A', tanggalBayar: pb.TanggalBayar, jumlahItem: 1, totalNominal: pb.Jumlah }, 'Kwitansi ASLI & TERVERIFIKASI.') : fail('Kode kwitansi tidak ditemukan.');
        }
        case 'app.boot':
          return ok({ user: u, settings: db.settings, summary: computeSummary(db), tahunAkademik: db.Tahun_Akademik, kelas: db.Kelas, mapel: db.Mapel, tarif: db.Tarif, pengumuman: db.Pengumuman, siswa: db.Siswa, guru: db.Guru_Staff });
        case 'dashboard.summary':
          return ok(computeSummary(db));
        case 'master.list': {
          var mapTbl = { siswa: 'Siswa', guru: 'Guru_Staff', kelas: 'Kelas', mapel: 'Mapel', jadwal: 'Jadwal', tahun_akademik: 'Tahun_Akademik', tarif: 'Tarif', ekskul: 'Ekskul', pengguna: 'Guru_Staff' };
          return ok(db[mapTbl[p.entity]] || []);
        }
        case 'master.save': {
          var mapT = { siswa: 'Siswa', guru: 'Guru_Staff', kelas: 'Kelas', mapel: 'Mapel', jadwal: 'Jadwal', tahun_akademik: 'Tahun_Akademik', tarif: 'Tarif', ekskul: 'Ekskul' };
          var tn = mapT[p.entity];
          if (!tn) return ok(p.row);
          var r = Object.assign({}, p.row);
          delete r.PasswordBaru;
          var pk = Object.keys(db[tn][0] || { ID: '' })[0];
          if (!r[pk]) { r[pk] = tn.slice(0, 3).toUpperCase() + '-' + String(db[tn].length + 1).padStart(4, '0'); db[tn].push(r); }
          else { db[tn] = db[tn].map(function (x) { return x[pk] === r[pk] ? r : x; }); }
          saveDb(db);
          return ok(r, 'Data tersimpan.');
        }
        case 'master.delete': {
          var mapTd = { siswa: 'Siswa', guru: 'Guru_Staff', kelas: 'Kelas', mapel: 'Mapel', jadwal: 'Jadwal', tahun_akademik: 'Tahun_Akademik', tarif: 'Tarif', ekskul: 'Ekskul' };
          var tnd = mapTd[p.entity];
          if (!tnd) return fail('Entitas tidak dikenal.');
          var pkd = Object.keys(db[tnd][0] || { ID: '' })[0];
          db[tnd] = db[tnd].filter(function (x) { return String(x[pkd]) !== String(p.id); });
          saveDb(db);
          return ok(null, 'Data berhasil dihapus.');
        }
        case 'master.importBatch': {
          var mapTi = { siswa: 'Siswa', guru: 'Guru_Staff', kelas: 'Kelas', mapel: 'Mapel', jadwal: 'Jadwal' };
          var tni = mapTi[p.entity];
          if (!tni) return fail('Entitas tidak dikenal.');
          var pki = Object.keys(db[tni][0] || { ID: '' })[0];
          var rowsIn = Array.isArray(p.rows) ? p.rows : [];
          rowsIn.forEach(function (item, idx) {
            var cp = Object.assign({}, item);
            if (!cp[pki]) cp[pki] = tni.slice(0, 3).toUpperCase() + '-' + String(Date.now()).slice(-4) + idx;
            db[tni].push(cp);
          });
          saveDb(db);
          return ok({ inserted: rowsIn.length, skipped: 0 }, rowsIn.length + ' baris berhasil diimpor.');
        }
        case 'presensi.list':
          return ok(p.tipe === 'guru' ? db.Presensi_Guru : db.Presensi_Siswa);
        case 'presensi.catatSiswa': {
          var s = db.Siswa.filter(function (x) { return x.NIS === p.NIS || x.SiswaID === p.SiswaID; })[0];
          if (!s) return fail('Siswa tidak ditemukan.');
          var pr = { PresensiID: 'PRS-' + Date.now(), Tanggal: today(), Periode: 'Harian', SiswaID: s.SiswaID, NIS: s.NIS, NamaSiswa: s.NamaLengkap, NamaKelas: s.NamaKelas, Status: p.Status || 'Hadir', Metode: p.Metode || 'Manual', JamMasuk: new Date().toTimeString().slice(0, 5) };
          db.Presensi_Siswa.unshift(pr); saveDb(db);
          return ok(pr, 'Presensi ' + s.NamaLengkap + ' tercatat.');
        }
        case 'presensi.catatGuru': {
          var pg = { PresensiGuruID: 'PRG-' + Date.now(), Tanggal: today(), NamaGuru: u.nama, Status: 'Hadir', JamMasuk: new Date().toTimeString().slice(0, 5), JarakMeter: 12, Metode: 'Selfie GPS' };
          db.Presensi_Guru.unshift(pg); saveDb(db);
          return ok(pg, 'Presensi guru tercatat.');
        }
        case 'izin.list': return ok(db.Izin);
        case 'izin.submit': {
          var iz = Object.assign({ IzinID: 'IZN-' + Date.now(), NamaPemohon: u.nama, Status: 'Menunggu', VerifikasiWali: 'Menunggu' }, p);
          db.Izin.unshift(iz); saveDb(db);
          return ok(iz, 'Pengajuan izin dikirim.');
        }
        case 'izin.verify': {
          db.Izin = db.Izin.map(function (x) { return x.IzinID === p.IzinID ? Object.assign({}, x, { Status: p.Status }) : x; });
          saveDb(db);
          return ok(null, 'Status izin diperbarui.');
        }
        case 'nilai.list': return ok(db.Nilai);
        case 'nilai.saveBatch': {
          (p.items || []).forEach(function (it) { db.Nilai.push(Object.assign({ NilaiID: 'NIL-' + Date.now() }, it)); });
          saveDb(db);
          return ok(null, 'Nilai disimpan.');
        }
        case 'jurnal.list': return ok(db.Jurnal_Mengajar);
        case 'jurnal.save': {
          var j = Object.assign({ JurnalID: 'JRN-' + Date.now(), Tanggal: today(), NamaGuru: u.nama, StatusPengesahan: 'Menunggu Supervisi' }, p.row || p);
          db.Jurnal_Mengajar.unshift(j); saveDb(db);
          return ok(j, 'Jurnal disimpan.');
        }
        case 'jurnal.approve': {
          db.Jurnal_Mengajar = db.Jurnal_Mengajar.map(function (x) { return x.JurnalID === p.JurnalID ? Object.assign({}, x, { StatusPengesahan: 'Disahkan' }) : x; });
          saveDb(db); return ok(null, 'Jurnal disahkan.');
        }
        case 'lms.list': return ok(db.LMS_Tugas);
        case 'lms.save': {
          var lm = Object.assign({ TugasID: 'LMS-' + Date.now(), NamaGuru: u.nama, Status: 'Aktif' }, p.row || p);
          db.LMS_Tugas.unshift(lm); saveDb(db); return ok(lm, 'Tugas LMS disimpan.');
        }
        case 'cbt.list': return ok(db.CBT_Ujian.map(function (c) { return Object.assign({}, c, { eligibleKartuUjian: true }); }));
        case 'cbt.save': {
          var cb = Object.assign({ UjianID: 'CBT-' + Date.now(), TokenUjian: 'CBT992', Status: 'Aktif' }, p.row || p);
          db.CBT_Ujian.unshift(cb); saveDb(db); return ok(cb, 'Ujian CBT disimpan.');
        }
        case 'ekskul.list': return ok({ ekskul: db.Ekskul, jurnal: db.Jurnal_Ekskul });
        case 'ekskul.jurnalSave': {
          var je = Object.assign({ JurnalEkskulID: 'JEK-' + Date.now(), Tanggal: today(), NamaPembina: u.nama, StatusPengesahan: 'Menunggu Supervisi' }, p.row || p);
          db.Jurnal_Ekskul.unshift(je); saveDb(db); return ok(je, 'Jurnal ekskul tersimpan.');
        }
        case 'ekskul.jurnalApprove': {
          db.Jurnal_Ekskul = db.Jurnal_Ekskul.map(function (x) { return x.JurnalEkskulID === p.JurnalEkskulID ? Object.assign({}, x, { StatusPengesahan: 'Disahkan' }) : x; });
          saveDb(db); return ok(null, 'Jurnal ekskul disahkan.');
        }
        case 'bk.list': return ok({ pelanggaran: db.Pelanggaran, konseling: db.Konseling });
        case 'bk.savePelanggaran': {
          var pl = Object.assign({ PelanggaranID: 'PLG-' + Date.now(), Tanggal: today(), LevelSP: 'Pembinaan' }, p.row || p);
          db.Pelanggaran.unshift(pl); saveDb(db); return ok(pl, 'Pelanggaran dicatat.');
        }
        case 'bk.saveKonseling': {
          var ks = Object.assign({ KonselingID: 'KSL-' + Date.now(), Tanggal: today(), Status: 'Selesai' }, p.row || p);
          db.Konseling.unshift(ks); saveDb(db); return ok(ks, 'Konseling dicatat.');
        }
        case 'billing.list': return ok(db.Tagihan);
        case 'billing.mine': return ok({ subjek: [db.Siswa[0]], tagihan: db.Tagihan.filter(function (t) { return t.SubjekID === 'SIS-0001'; }), pembayaran: db.Pembayaran.filter(function (pb) { return pb.SubjekID === 'SIS-0001'; }) });
        case 'billing.pending': {
          var m = {};
          db.Pembayaran.filter(function (x) { return x.Status === 'Menunggu'; }).forEach(function (x) {
            var s = db.Siswa.filter(function (y) { return y.SiswaID === x.SubjekID; })[0] || {};
            var tg = db.Tagihan.filter(function (y) { return y.TagihanID === x.TagihanID; })[0] || {};
            var g = x.GrupBayar || x.PembayaranID;
            if (!m[g]) m[g] = { GrupBayar: g, SubjekID: x.SubjekID, NamaSiswa: s.NamaLengkap || x.SubjekID, NIS: s.NIS || '', NamaKelas: s.NamaKelas || '', Metode: x.Metode, NoReferensi: x.NoReferensi, TanggalBayar: x.TanggalBayar, Catatan: x.Catatan, TotalJumlah: 0, Items: [] };
            m[g].TotalJumlah += Number(x.Jumlah || 0);
            m[g].Items.push({ PembayaranID: x.PembayaranID, TagihanID: x.TagihanID, NamaTagihan: tg.NamaTagihan || x.TagihanID, Jumlah: x.Jumlah });
          });
          return ok(Object.values(m));
        }
        case 'billing.genBatch':
        case 'billing.genForSelected': {
          var pers = Array.isArray(p.periodes) && p.periodes.length ? p.periodes : [bulan()];
          var added = 0;
          db.Siswa.forEach(function (s) {
            pers.forEach(function (per) {
              var kd = p.jenis === 'Sekali' ? (p.kodeTagihan || 'TAG-' + today().slice(0, 4)) : per;
              var exists = db.Tagihan.some(function (t) { return t.SubjekID === s.SiswaID && t.KodeTagihan === kd; });
              if (exists) return;
              var asal = p.jenis === 'Sekali' ? Number(p.nominal || 200000) : Number(s.TarifSPP || 350000);
              db.Tagihan.unshift({ TagihanID: 'TGH-' + Date.now() + added, SubjekID: s.SiswaID, NamaSiswa: s.NamaLengkap, NIS: s.NIS, NamaKelas: s.NamaKelas, Jenis: p.jenis || 'Bulanan', Periode: per, KodeTagihan: kd, NamaTagihan: p.jenis === 'Sekali' ? (p.namaTagihan || kd) : 'SPP Bulan ' + per, JumlahAsal: asal, Potongan: 0, Jumlah: asal, Status: 'Belum Bayar', TanggalTerbit: today(), JatuhTempo: per + '-10' });
              added++;
            });
          });
          saveDb(db);
          return ok({ inserted: added }, added + ' tagihan berhasil diterbitkan.');
        }
        case 'billing.submitProof': {
          var tids = p.tagihanIds || [];
          var grup = 'PBY-' + Date.now();
          var kw = p.langsungLunas ? ('KW-2026-' + String(db.Pembayaran.length + 10).padStart(6, '0')) : '';
          tids.forEach(function (tid) {
            var tg = db.Tagihan.filter(function (x) { return x.TagihanID === tid; })[0];
            if (!tg) return;
            tg.Status = p.langsungLunas ? 'Lunas' : 'Menunggu Verifikasi';
            db.Pembayaran.unshift({ PembayaranID: 'PBY-' + Math.random().toString(36).slice(2, 7), TagihanID: tid, SubjekID: tg.SubjekID, Jumlah: tg.Jumlah, Metode: p.metode || 'Transfer', NoReferensi: p.noReferensi || '', Status: p.langsungLunas ? 'Terverifikasi' : 'Menunggu', TanggalBayar: today(), GrupBayar: grup, NoKwitansi: kw });
          });
          saveDb(db);
          return ok({ grupBayar: grup, noKwitansi: kw }, p.langsungLunas ? 'Pembayaran lunas! Kwitansi: ' + kw : 'Bukti dikirim ke antrean verifikasi bendahara.');
        }
        case 'billing.verifyPayment': {
          var setuju = p.keputusan === 'Terima' || p.approve === true;
          var kw2 = setuju ? ('KW-2026-' + String(db.Pembayaran.length + 12).padStart(6, '0')) : '';
          db.Pembayaran.forEach(function (pb) {
            if ((pb.GrupBayar || pb.PembayaranID) === p.grupBayar && pb.Status === 'Menunggu') {
              pb.Status = setuju ? 'Terverifikasi' : 'Ditolak';
              pb.NoKwitansi = kw2;
              db.Tagihan.forEach(function (tg) {
                if (tg.TagihanID === pb.TagihanID) {
                  tg.Status = setuju ? 'Lunas' : 'Belum Bayar';
                  if (setuju) tg.TanggalLunas = today();
                }
              });
            }
          });
          saveDb(db);
          return ok({ noKwitansi: kw2 }, setuju ? 'Diverifikasi! No. Kwitansi: ' + kw2 : 'Ditolak, tagihan kembali Belum Bayar.');
        }
        case 'billing.cancel': {
          db.Tagihan = db.Tagihan.filter(function (t) { return t.TagihanID !== p.TagihanID; });
          saveDb(db); return ok(null, 'Tagihan dibatalkan.');
        }
        case 'billing.receipt': {
          var pbs = db.Pembayaran.filter(function (x) { return x.NoKwitansi === p.noKwitansi; });
          var s0 = db.Siswa.filter(function (x) { return x.SiswaID === (pbs[0] && pbs[0].SubjekID); })[0] || db.Siswa[0];
          var rincian = pbs.map(function (pb) {
            var tg = db.Tagihan.filter(function (x) { return x.TagihanID === pb.TagihanID; })[0] || {};
            return { NamaTagihan: tg.NamaTagihan || pb.TagihanID, KodeTagihan: tg.KodeTagihan || '', Jumlah: Number(pb.Jumlah || 0) };
          });
          return ok({
            noKwitansi: p.noKwitansi,
            qrToken: p.noKwitansi + '.DEMO9812HMAC',
            tanggalBayar: (pbs[0] && pbs[0].TanggalBayar) || today(),
            metode: (pbs[0] && pbs[0].Metode) || 'Transfer BSI',
            siswa: { nama: s0.NamaLengkap, nis: s0.NIS, kelas: s0.NamaKelas },
            madrasah: { nama: db.settings.nama_madrasah, alamat: db.settings.alamat, telepon: db.settings.telepon },
            total: rincian.reduce(function (a, b) { return a + b.Jumlah; }, 0),
            rincian: rincian
          });
        }
        case 'discount.list': return ok(db.PotonganTagihan);
        case 'discount.save': {
          var dc = Object.assign({ PotonganID: 'POT-' + Date.now(), Aktif: 'Ya' }, p.row || p);
          db.PotonganTagihan.unshift(dc); saveDb(db); return ok(dc, 'Potongan disimpan.');
        }
        case 'reminder.preview':
          return ok(db.Tagihan.filter(function (t) { return t.Status === 'Belum Bayar' || t.Status === 'Terlambat'; }).map(function (t) {
            return { Mode: t.Status === 'Terlambat' ? 'TUNGGAK' : 'H3', Nama: t.NamaSiswa, NamaTagihan: t.NamaTagihan, Jumlah: t.Jumlah, JatuhTempo: t.JatuhTempo };
          }));
        case 'reminder.run': return ok({ queued: 2 }, 'Pengingat WA H-3/H-0 diantrekan (Mode Pratinjau).');
        case 'finance.tabunganList': return ok(db.Tabungan);
        case 'finance.tabunganSave': {
          var sw = db.Siswa.filter(function (x) { return x.SiswaID === p.SiswaID; })[0] || db.Siswa[0];
          var tb = { TabunganID: 'TAB-' + Date.now(), SiswaID: sw.SiswaID, NIS: sw.NIS, NamaSiswa: sw.NamaLengkap, Kelas: sw.NamaKelas, Tanggal: today(), Jenis: p.Jenis || 'Setor', Nominal: Number(p.Nominal || 0), SaldoSetelah: 500000 + Number(p.Nominal || 0), Keterangan: p.Keterangan || 'Setoran' };
          db.Tabungan.unshift(tb); saveDb(db); return ok(tb, 'Tabungan dicatat.');
        }
        case 'finance.kasList': return ok(db.Kas);
        case 'finance.kasSave': {
          var ks2 = Object.assign({ KasID: 'KAS-' + Date.now(), Tanggal: today() }, p.row || p);
          db.Kas.unshift(ks2); saveDb(db); return ok(ks2, 'Kas dicatat.');
        }
        case 'finance.gajiList': return ok({ gaji: db.Gaji, kasbon: [] });
        case 'finance.gajiGenerate': return ok({ inserted: 5 }, 'Slip gaji periode ini digenerate.');
        case 'finance.bosList': return ok({ kegiatan: db.Kegiatan_BOS, penerimaan: db.Penerimaan_BOS, pengeluaran: db.Pengeluaran_BOS });
        case 'finance.bosSave': {
          var bItem = Object.assign({ PengeluaranBOSID: 'KLR-' + Date.now(), Tanggal: today(), StatusVerifikasi: 'Terverifikasi' }, p.row || p);
          db.Pengeluaran_BOS.unshift(bItem); saveDb(db); return ok(bItem, 'Transaksi BOS dicatat.');
        }
        case 'ppdb.list': return ok(db.SPMB);
        case 'ppdb.updateStatus': {
          db.SPMB = db.SPMB.map(function (x) { return x.PendaftaranID === p.PendaftaranID ? Object.assign({}, x, { Status: p.Status, CatatanVerifikasi: p.CatatanVerifikasi || '' }) : x; });
          saveDb(db); return ok(null, 'Status PPDB diperbarui.');
        }
        case 'cms.saveArtikel': {
          var ar = Object.assign({ ArtikelID: 'ART-' + Date.now(), TanggalTerbit: today(), Dipublikasikan: 'Ya' }, p.row || p);
          db.Artikel.unshift(ar); saveDb(db); return ok(ar, 'Artikel dipublikasikan.');
        }
        case 'cms.savePengumuman': {
          var pg2 = Object.assign({ PengumumanID: 'PNG-' + Date.now(), TanggalTerbit: today(), Dipublikasikan: 'Ya' }, p.row || p);
          var idxPg = db.Pengumuman.findIndex(function (x) { return x.PengumumanID === pg2.PengumumanID; });
          if (idxPg > -1) db.Pengumuman[idxPg] = Object.assign({}, db.Pengumuman[idxPg], pg2); else db.Pengumuman.unshift(pg2);
          saveDb(db); return ok(pg2, 'Pengumuman disimpan.');
        }
        case 'kunjungan.reset':
          db.Kunjungan = { total: 0, unik: 0, h: {} }; saveDb(db);
          return ok(null, 'Penghitung kunjungan dikosongkan (Mode Pratinjau).');
        case 'cms.fotoTestimoni':
          return ok({ url: p.fotoBase64 || '' }, 'Foto alumni siap (Mode Pratinjau).');
        case 'cms.saveLanding': {
          Object.assign(db.settings, p.settings || p);
          saveDb(db); return ok(db.settings, 'Pengaturan landing page disimpan.');
        }
        case 'cbt.bankList': return ok(db.Bank_Soal || []);
        case 'cbt.bankSave': {
          var bs = Object.assign({ SoalID: 'SOL-' + Date.now() }, p.row || p);
          db.Bank_Soal = db.Bank_Soal || [];
          var idxBs = db.Bank_Soal.findIndex(function (x) { return x.SoalID === bs.SoalID; });
          if (idxBs > -1) db.Bank_Soal[idxBs] = bs; else db.Bank_Soal.unshift(bs);
          saveDb(db); return ok(bs, 'Soal disimpan ke Bank Soal.');
        }
        case 'cbt.bankDelete': {
          db.Bank_Soal = (db.Bank_Soal || []).filter(function (x) { return x.SoalID !== p.SoalID; });
          saveDb(db); return ok(null, 'Soal dihapus.');
        }
        case 'perpus.list': return ok({ buku: db.Perpustakaan_Buku || [], pinjam: db.Perpustakaan_Pinjam || [] });
        case 'perpus.saveBuku': {
          var bk = Object.assign({ BukuID: 'BKU-' + Date.now(), Tersedia: (p.row && p.row.Stok) || 1 }, p.row || p);
          db.Perpustakaan_Buku = db.Perpustakaan_Buku || [];
          var idxBk = db.Perpustakaan_Buku.findIndex(function (x) { return x.BukuID === bk.BukuID; });
          if (idxBk > -1) db.Perpustakaan_Buku[idxBk] = bk; else db.Perpustakaan_Buku.unshift(bk);
          saveDb(db); return ok(bk, 'Data buku disimpan.');
        }
        case 'perpus.pinjam': {
          var pj = { PinjamID: 'PJM-' + Date.now(), BukuID: p.BukuID, JudulBuku: p.JudulBuku || p.BukuID, SiswaID: p.SiswaID, NamaSiswa: p.NamaSiswa || p.SiswaID, TanggalPinjam: today(), TanggalKembaliRencana: p.TanggalKembaliRencana || today(), Status: 'Dipinjam' };
          db.Perpustakaan_Pinjam = db.Perpustakaan_Pinjam || [];
          db.Perpustakaan_Pinjam.unshift(pj); saveDb(db); return ok(pj, 'Peminjaman dicatat.');
        }
        case 'perpus.kembali': {
          db.Perpustakaan_Pinjam = (db.Perpustakaan_Pinjam || []).map(function (x) { return x.PinjamID === p.PinjamID ? Object.assign({}, x, { Status: 'Dikembalikan', TanggalKembaliAktual: today() }) : x; });
          saveDb(db); return ok(null, 'Buku dikembalikan.');
        }
        case 'kalender.list': return ok(db.Kalender_Kegiatan || []);
        case 'kalender.save': {
          var kl = Object.assign({ KalenderID: 'KLN-' + Date.now(), Dipublikasikan: 'Ya' }, p.row || p);
          db.Kalender_Kegiatan = db.Kalender_Kegiatan || [];
          var idxKl = db.Kalender_Kegiatan.findIndex(function (x) { return x.KalenderID === kl.KalenderID; });
          if (idxKl > -1) db.Kalender_Kegiatan[idxKl] = kl; else db.Kalender_Kegiatan.unshift(kl);
          saveDb(db); return ok(kl, 'Kegiatan kalender disimpan.');
        }
        case 'kalender.delete': {
          db.Kalender_Kegiatan = (db.Kalender_Kegiatan || []).filter(function (x) { return x.KalenderID !== p.KalenderID; });
          saveDb(db); return ok(null, 'Kegiatan dihapus.');
        }
        case 'galeri.list': return ok(db.Galeri_Foto || []);
        case 'galeri.save': {
          var gl = Object.assign({ GaleriID: 'GLR-' + Date.now(), Tanggal: today(), Dipublikasikan: 'Ya' }, p.row || p);
          db.Galeri_Foto = db.Galeri_Foto || [];
          var idxGl = db.Galeri_Foto.findIndex(function (x) { return x.GaleriID === gl.GaleriID; });
          if (idxGl > -1) db.Galeri_Foto[idxGl] = gl; else db.Galeri_Foto.unshift(gl);
          saveDb(db); return ok(gl, 'Foto galeri disimpan.');
        }
        case 'galeri.delete': {
          db.Galeri_Foto = (db.Galeri_Foto || []).filter(function (x) { return x.GaleriID !== p.GaleriID; });
          saveDb(db); return ok(null, 'Foto galeri dihapus.');
        }
        case 'system.rolesList':
          return ok({ roles: [], hakAkses: [], definisiStandar: global.Auth ? global.Auth.ALL_ROLES : [] });
        case 'system.secretsList':
          return ok({
            dbMode: 'sheets',
            spreadsheetId: 'DEMO-SHEET-ID',
            rootFolderId: 'DEMO-DRIVE-FOLDER',
            secrets: [
              { key: 'FONNTE_TOKEN', ada: true, masked: 'fnt_••••••92x' },
              { key: 'WA_GATEWAY_URL', ada: true, masked: 'http••••••end' },
              { key: 'QR_SECRET', ada: true, masked: 'qr_s••••••a7B' },
              { key: 'SUPABASE_URL', ada: false, masked: '' },
              { key: 'SUPABASE_SERVICE_KEY', ada: false, masked: '' }
            ]
          });
        case 'system.secretsSave':
          return ok(handle('system.secretsList', {}).data, 'Pengaturan keamanan disimpan di Script Properties.');
        case 'system.auditList':
          return ok(db.Audit_Log);
        case 'system.backupJson':
          return ok(db, 'Backup JSON siap.');
        default:
          return ok(null);
      }
    }

    return { handle: handle };
  })();

  global.API = {
    getGasUrl: getGasUrl,
    isDemoMode: isDemoMode,
    getToken: getToken,
    setSession: setSession,
    getStoredUser: getStoredUser,
    call: call,
    swr: swr,
    prefetchRoute: prefetchRoute,
    prefetchSemua: prefetchSemua,
    invalidate: function () { _lastWriteTs = Date.now(); invalidateAllSwr(); }
  };
})(window);
