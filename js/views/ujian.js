/**
 * ujian.js — v1.16.0 Menu Administrasi Ujian/Ulangan
 * Semua submenu membaca satu sumber: Pengaturan Ujian (peserta, ruang) + jadwal. Data siswa & guru hanya dibaca.
 * Kop, tanda tangan, dan stempel memakai mesin surat (AdministrasiView.mesin), jadi pratinjau = PDF = kop surat.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm';
  var LABEL = 'text-xs font-semibold block mb-1 text-slate-600 dark:text-slate-300';
  var H3 = 'font-title font-bold text-sm text-light-primary dark:text-dark-primary';
  var TAUT = 'text-xs font-semibold text-light-primary dark:text-dark-primary underline min-h-[32px]';
  var HARI = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], TITIK = '..............................';
  var NAMA_UJIAN = ['Ulangan Harian', 'Penilaian Tengah Semester', 'Penilaian Akhir Semester', 'Penilaian Akhir Tahun', 'Ujian Madrasah', 'Ujian Praktik', 'Try Out'];
  var TATIB_PESERTA = 'Peserta hadir di madrasah paling lambat 15 menit sebelum ujian dimulai.\nPeserta memakai seragam madrasah yang rapi sesuai ketentuan hari itu.\nPeserta membawa kartu peserta dan meletakkannya di atas meja.\nPeserta masuk ruang setelah tanda masuk dibunyikan dan duduk sesuai nomor peserta.\nPeserta yang terlambat boleh mengikuti ujian setelah mendapat izin panitia, tanpa tambahan waktu.\nPeserta membawa alat tulis sendiri dan tidak meminjam selama ujian berlangsung.\nTas, buku, catatan, telepon genggam, dan jam tangan pintar disimpan di tempat yang ditentukan pengawas.\nPeserta berdoa sebelum mulai dan mengisi daftar hadir.\nPeserta menulis identitas dengan lengkap dan jelas pada lembar jawaban.\nPeserta tidak menyontek, bekerja sama, atau mengganggu peserta lain.\nPeserta yang perlu keluar ruang meminta izin kepada pengawas.\nPeserta yang selesai lebih awal tetap duduk tenang sampai waktu yang ditentukan pengawas.\nPeserta meninggalkan ruang dengan tertib setelah lembar jawaban dan naskah soal dikumpulkan.\nPelanggaran tata tertib dicatat dalam berita acara dan ditindaklanjuti panitia.';
  var TATIB_PENGAWAS = 'Pengawas hadir di ruang panitia paling lambat 20 menit sebelum ujian dimulai.\nPengawas mengisi daftar hadir pengawas dan menerima naskah soal, lembar jawaban, daftar hadir, serta berita acara.\nPengawas masuk ruang 10 menit sebelum ujian dimulai dan memeriksa kesiapan ruang.\nPengawas memeriksa kartu peserta dan memastikan peserta duduk sesuai nomornya.\nPengawas memimpin doa dan membacakan tata tertib peserta.\nPengawas membuka naskah soal di hadapan peserta dan membagikannya tepat waktu.\nPengawas mengedarkan daftar hadir dan mencocokkannya dengan jumlah peserta.\nPengawas menjaga ketenangan, tidak memakai telepon genggam, dan tidak meninggalkan ruang tanpa pengganti.\nPengawas tidak memberi petunjuk atau bantuan jawaban kepada peserta.\nPengawas mengingatkan peserta saat waktu tersisa 5 menit.\nPengawas mengumpulkan dan mengurutkan lembar jawaban sesuai nomor peserta.\nPengawas mengisi berita acara, lalu menyerahkan seluruh berkas kepada panitia.';

  var _d = null, _s = null, _kotor = false, _idAktif = '';   // _s = salinan kerja ujian aktif
  var _foto = {}, _pilih = {}, _akar = null, _tab = '';

  function hariIni() { var d = new Date(), p = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function tgl(v) { return v ? Exporter.tglPanjangId(String(v).slice(0, 10)) : ''; }
  function hari(v) { var d = new Date(String(v).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? '' : HARI[d.getDay()]; }
  function jam(j) { return j.m ? j.m.replace(':', '.') + (j.s ? ' - ' + j.s.replace(':', '.') : '') : ''; }
  function idBaru(a, awal) { var n = 1, ada = {}; a.forEach(function (x) { ada[x.id] = 1; }); while (ada[awal + n]) n++; return awal + n; }
  function siswa(id) { return _d.peta[id] || { id: id, nama: '(siswa sudah tidak ada di data)', nis: '', nisn: '', kelas: '' }; }
  function guru(id) { return _d.guru.filter(function (g) { return g.id === id; })[0]; }
  function ruang(id) { return _s.isi.ruang.filter(function (r) { return r.id === id; })[0]; }
  function isiRuang(id) { return _s.isi.peserta.filter(function (p) { return p.r === id; }); }
  function sesiUrut() { return _s.isi.jadwal.slice().sort(function (a, b) { return (a.tgl + a.m).localeCompare(b.tgl + b.m); }); }
  function untukPeserta(j, p) { return !j.untuk.length || j.untuk.indexOf(p.k) > -1; }
  function kelasPeserta() { var a = []; _s.isi.peserta.forEach(function (p) { if (a.indexOf(p.k) === -1) a.push(p.k); }); return a; }
  function judulUjian() { var n = String(_s.NamaUjian).trim(), m = _s.Semester; return !m || /\b(ganjil|genap)\b/i.test(n) ? n : n + (/semester$/i.test(n) ? ' ' : ' Semester ') + m; }
  function namaPengawas(j, r, i) { var a = ((_s.isi.pengawas[j.id] || {})[r.id] || [])[i]; var g = a && guru(a); return g ? g.nama : ''; }
  async function kirim(aksi, data) { try { return (await API.call(aksi, data)) || { success: false, message: 'Server tidak menjawab.' }; } catch (e) { return { success: false, message: 'Gagal terhubung ke server. Periksa koneksi internet.' }; } }

  /* ====================================================================
   * 1. KERTAS: mesin surat + huruf Helvetica dan kotak warna untuk kartu
   * ==================================================================== */
  function buatKertas() {
    var M = AdministrasiView.mesin, k = new M.Kertas(), tulis0 = k.tulis;
    k.huruf = function (o) { this.doc.setFont(o.f || 'times', o.b ? (o.i ? 'bolditalic' : 'bold') : (o.i ? 'italic' : 'normal')); this.doc.setFontSize(o.uk || 12); };
    k.tulis = function (s, x, y, o) { var w = tulis0.call(this, s, x, y, o); if (w && o && o.f) { var h = this.hal[this.hal.length - 1]; for (var i = h.length - 1; i >= 0; i--) if (h[i].t === 't') { h[i].f = 1; break; } } return w; };
    /** Teks satu baris: dikecilkan sampai muat, lalu dipotong */
    k.muat = function (s, x, y, w, o) {
      o = Object.assign({}, o); o.uk = o.uk || 11; s = M.bersih(s); if (!s) return; var min = o.min || Math.max(5, o.uk * 0.72);
      while (o.uk > min && this.lebar(s, o) > w) o.uk -= 0.25;
      if (this.lebar(s, o) > w) { while (s.length > 1 && this.lebar(s + '...', o) > w) s = s.slice(0, -1); s += '...'; }
      this.tulis(s, x, y, o);
    };
    k.kotak = function (x, y, w, h, isi, garis, tebal) {
      if (isi) this.doc.setFillColor(isi); if (garis) { this.doc.setDrawColor(garis); this.doc.setLineWidth(tebal || 0.25); }
      this.doc.rect(x, y, w, h, isi && garis ? 'FD' : isi ? 'F' : 'S'); this.op({ t: 'r', a: [x, y, w, h], c: isi || 'none', g: garis, w: tebal || 0.25 });
    };
    /** Tabel dengan kepala berulang tiap halaman. kolom: {l, w, rata, b}; sel boleh fungsi(k, x, y, w, h) */
    k.daftar = function (kolom, rows, o) {
      o = o || {}; var x0 = o.x || 18, h = o.h || 7, uk = o.uk || 11, saya = this;
      var kepala = function () {
        var x = x0, hk = o.hk || 8; saya.kotak(x0, saya.y, kolom.reduce(function (a, c) { return a + c.w; }, 0), hk, '#EDF3EF');
        kolom.forEach(function (c) { saya.kotak(x, saya.y, c.w, hk, '', '#000000'); saya.muat(c.l, x + c.w / 2, saya.y + hk / 2 + 1.4, c.w - 1.5, { b: true, uk: uk, rata: 'tengah' }); x += c.w; }); saya.y += hk;
      };
      this.ruang(8 + h * Math.min(rows.length, 3)); kepala();
      rows.forEach(function (r, i) {
        if (saya.y + h > 280 - (i === rows.length - 1 ? 0 : 0)) { saya.baru(); kepala(); }
        var x = x0; kolom.forEach(function (c, n) {
          saya.kotak(x, saya.y, c.w, h, '', '#000000'); var v = r[n];
          if (typeof v === 'function') v(saya, x, saya.y, c.w, h);
          else if (v && h >= 6 && saya.lebar(v, { uk: uk * 0.82, b: c.b }) > c.w - 2.8) {   // teks panjang: dua baris
            var u2 = Math.min(uk * 0.76, h * 1.18); saya.huruf({ uk: u2, b: c.b }); var ln = saya.doc.splitTextToSize(AdministrasiView.mesin.bersih(v), c.w - 3), dua = [ln[0], ln.slice(1).join(' ')];
            dua.forEach(function (t, q) { saya.muat(t, c.rata === 'tengah' ? x + c.w / 2 : x + 1.6, saya.y + h / 2 + (q ? 1 : 0) * u2 * 0.36 - u2 * 0.06, c.w - 2.8, { uk: u2, b: c.b, rata: c.rata }); });
          }
          else if (v) saya.muat(v, c.rata === 'tengah' ? x + c.w / 2 : x + 1.6, saya.y + h / 2 + uk * 0.125, c.w - 2.8, { uk: uk, b: c.b, rata: c.rata });
          x += c.w;
        }); saya.y += h;
      });
    };
    return k;
  }
  function svg(k, maks) {
    var L = k.L || 210, T = k.T || 297;
    return k.hal.slice(0, maks || 99).map(function (ops, i) {
      return '<svg class="adm-kertas" viewBox="0 0 ' + L + ' ' + T + '" role="img" aria-label="Pratinjau halaman ' + (i + 1) + '"><rect width="' + L + '" height="' + T + '" fill="#fff"/>' + ops.map(function (o) {
        if (o.t === 'l') return '<line x1="' + o.a[0] + '" y1="' + o.a[1] + '" x2="' + o.a[2] + '" y2="' + o.a[3] + '" stroke="' + o.c + '" stroke-width="' + o.w + '"/>';
        if (o.t === 'r') return '<rect x="' + o.a[0] + '" y="' + o.a[1] + '" width="' + o.a[2] + '" height="' + o.a[3] + '" fill="' + o.c + '"' + (o.g ? ' stroke="' + o.g + '" stroke-width="' + o.w + '"' : '') + '/>';
        if (o.t === 'g') return '<image href="' + o.s + '" x="' + o.a[0] + '" y="' + o.a[1] + '" width="' + o.a[2] + '" height="' + o.a[3] + '" preserveAspectRatio="none"/>';
        return '<text x="' + o.x.toFixed(2) + '" y="' + o.y.toFixed(2) + '" font-size="' + (o.uk * 0.3528).toFixed(3) + '" fill="' + o.c + '"' + (o.f ? ' font-family="Helvetica,Arial,sans-serif"' : '') + (o.b ? ' font-weight="700"' : '') + (o.i ? ' font-style="italic"' : '') + (o.s.length > 1 ? ' textLength="' + o.w.toFixed(2) + '" lengthAdjust="spacingAndGlyphs"' : '') + '>' + esc(o.s) + '</text>';
      }).join('') + '</svg>';
    }).join('');
  }
  /** Susun beberapa dokumen; tiap dokumen mulai di halaman baru */
  function susun(units) { var k = buatKertas(); units.forEach(function (u, i) { if (i) k.baru(); u(k); }); return k; }

  /* ====================================================================
   * 2. DESAIN DOKUMEN
   * ==================================================================== */
  function kepala(k, judul, sub) {
    AdministrasiView.mesin.kop(k); k.y -= 2;
    k.muat(judul.toUpperCase(), 105, k.y + 4, 174, { b: true, uk: 14, rata: 'tengah' }); k.y += 9.5;
    k.muat(judulUjian().toUpperCase(), 105, k.y, 174, { b: true, uk: 12, rata: 'tengah' }); k.y += 5.2;
    if (_s.TahunPelajaran) { k.tulis('Tahun Pelajaran ' + _s.TahunPelajaran, 105, k.y, { rata: 'tengah' }); k.y += 5; }
    if (sub) { k.muat(sub, 105, k.y, 174, { rata: 'tengah' }); k.y += 5; }
    k.y += 2;
  }
  function info(k, list) {   // dua kolom label : isi
    list.forEach(function (p, i) { var x = i % 2 ? 112 : 18, y = k.y + 4; k.tulis(p[0], x, y, { uk: 11.5 }); k.tulis(':', x + 30, y, { uk: 11.5 }); k.muat(p[1] || TITIK, x + 32.5, y, i % 2 ? 47 : 58, { uk: 11.5, b: !!p[2] }); if (i % 2 || i === list.length - 1) k.y += 5.8; }); k.y += 2;
  }
  function ttdPanitia(o) {
    var I = _s.isi.info, K = _d.kop;
    return Object.assign({ TanggalSurat: I.TanggalSurat || _s.TanggalMulai, Tempat: I.Tempat || K.tempat, TtdJabatan: 'Kepala Madrasah', TtdNama: K.kepala, TtdNip: K.nipKepala, TtdKiriJabatan: 'Ketua Panitia', TtdKiriNama: I.Ketua, TtdKiriNip: I.KetuaNip, PakaiTtd: I.PakaiTtd, PakaiStempel: I.PakaiStempel }, o);
  }
  function ttdPengawas(j, r) { return { TtdKiriJabatan: 'Pengawas 1', TtdKiriNama: j ? namaPengawas(j, r, 0) : '', TtdJabatan: 'Pengawas 2', TtdNama: j ? namaPengawas(j, r, 1) : '' }; }
  function tinggiBaris(k, n, sisaTtd, min, maks) { return Math.max(min, Math.min(maks, (278 - sisaTtd - k.y - 8) / Math.max(1, n))); }

  var DOK = {
    rekapRuang: function (k) {
      kepala(k, 'Daftar Ruang dan Pembagian Peserta');
      var R = _s.isi.ruang, tot = 0, kap = 0;
      var rows = R.map(function (r, i) {
        var a = isiRuang(r.id), kls = {}; a.forEach(function (p) { kls[p.k] = (kls[p.k] || 0) + 1; }); tot += a.length; kap += r.kap;
        return [String(i + 1), r.nama, String(r.kap), String(a.length), rentangNo(a), Object.keys(kls).map(function (x) { return x + ' (' + kls[x] + ')'; }).join(', ')];
      });
      rows.push(['', 'Jumlah', String(kap), String(tot), '', '']);
      k.daftar([{ l: 'No.', w: 11, rata: 'tengah' }, { l: 'Ruang', w: 30 }, { l: 'Kapasitas', w: 20, rata: 'tengah' }, { l: 'Peserta', w: 18, rata: 'tengah' }, { l: 'Nomor Peserta', w: 55, rata: 'tengah' }, { l: 'Kelas', w: 40 }], rows, { h: tinggiBaris(k, rows.length, 58, 7, 9.5) });
      AdministrasiView.mesin.ttd(k, ttdPanitia());
    },
    pintu: function (k, r) {
      var a = isiRuang(r.id), kls = {}; AdministrasiView.mesin.kop(k); a.forEach(function (p) { kls[p.k] = (kls[p.k] || 0) + 1; });
      k.muat(judulUjian().toUpperCase(), 105, 62, 174, { b: true, uk: 18, rata: 'tengah' }); k.tulis('Tahun Pelajaran ' + _s.TahunPelajaran, 105, 71, { uk: 15, rata: 'tengah' });
      k.kotak(18, 86, 174, 74, '#F2F7F4', '#0B5A2A', 1.2); k.muat(r.nama.toUpperCase(), 105, 131, 160, { b: true, uk: 76, min: 22, rata: 'tengah', warna: '#0B5A2A' });
      k.tulis('Nomor Peserta', 105, 180, { uk: 18, rata: 'tengah' }); var rg = (rentangNo(a) || '-').split(', '), ur = rg.length > 1 ? Math.max(15, 30 - rg.length * 3) : 34; k.y = 184; rg.forEach(function (x) { k.y += ur * 0.44; k.muat(x, 105, k.y, 174, { b: true, uk: ur, rata: 'tengah' }); });
      k.y += 13; k.tulis('Jumlah: ' + a.length + ' peserta', 105, k.y, { uk: 18, rata: 'tengah' }); k.y += 5;
      k.para(Object.keys(kls).map(function (x) { return x + ': ' + kls[x]; }).join('   |   '), { x: 18, w: 174, rata: 'tengah', uk: 15 });
    },
    peserta: function (k, judul, list, perRuang) {
      kepala(k, 'Daftar Peserta', judul + ' (' + list.length + ' peserta)');
      k.daftar([{ l: 'No.', w: 11, rata: 'tengah' }, { l: 'Nomor Peserta', w: 34, rata: 'tengah' }, { l: 'NISN', w: 28, rata: 'tengah' }, { l: 'Nama Peserta', w: 67 }, { l: 'L/P', w: 10, rata: 'tengah' }, { l: perRuang ? 'Kelas' : 'Ruang', w: 24, rata: 'tengah' }],
        list.map(function (p, i) { var s = siswa(p.id), r = ruang(p.r); return [String(i + 1), p.no, s.nisn || s.nis, s.nama, s.jk, perRuang ? p.k : (r ? r.nama : '-')]; }), { h: tinggiBaris(k, list.length, 56, 6, 7.5) });
      AdministrasiView.mesin.ttd(k, ttdPanitia());
    },
    hadirPeserta: function (k, r, j) {
      var a = isiRuang(r.id).filter(function (p) { return !j || untukPeserta(j, p); });
      kepala(k, 'Daftar Hadir Peserta');
      info(k, [['Mata pelajaran', j && j.mapel, 1], ['Ruang', r.nama, 1], ['Hari, tanggal', j && j.tgl ? hari(j.tgl) + ', ' + tgl(j.tgl) : ''], ['Waktu', j ? jam(j) : '']]);
      var tt = function (i) { return function (kk, x, y, w, h) { kk.tulis((i + 1) + '.', i % 2 ? x + w / 2 + 1 : x + 1.6, y + h / 2 + 1.3, { uk: 9.5 }); }; };
      k.daftar([{ l: 'No.', w: 11, rata: 'tengah' }, { l: 'Nomor Peserta', w: 32, rata: 'tengah' }, { l: 'Nama Peserta', w: 64 }, { l: 'Kelas', w: 19, rata: 'tengah' }, { l: 'Tanda Tangan', w: 48 }],
        a.map(function (p, i) { return [String(i + 1), p.no, siswa(p.id).nama, p.k, tt(i)]; }), { h: tinggiBaris(k, a.length, 64, 6.4, 8.5) });
      k.y += 5; k.ruang(50); k.tulis('Jumlah peserta: ' + a.length + ' orang      Hadir: ............ orang      Tidak hadir: ............ orang', 18, k.y + 1, { uk: 11 }); k.y += 1;
      AdministrasiView.mesin.ttd(k, ttdPengawas(j, r), { tanpaTgl: true });
    },
    beritaAcara: function (k, r, j) {
      var a = r ? isiRuang(r.id).filter(function (p) { return !j || untukPeserta(j, p); }) : null, t = j && j.tgl;
      kepala(k, 'Berita Acara Pelaksanaan');
      k.para('Pada hari ini ' + (t ? '**' + hari(t) + '**, tanggal **' + tgl(t) + '**' : '.................... tanggal ........................................') + ', bertempat di ' + _d.kop.nama + ', telah dilaksanakan ' + judulUjian() + ' Tahun Pelajaran ' + _s.TahunPelajaran + ' dengan rincian sebagai berikut:', { x: 18, w: 174, jarak: 2.5 });
      var b = function (l, v) { k.tulis(l, 24, k.y + 4); k.tulis(':', 88, k.y + 4); k.muat(v, 91, k.y + 4, 100, { uk: 12 }); k.y += 6.4; };
      b('Mata pelajaran', (j && j.mapel) || TITIK + TITIK); b('Waktu', j && jam(j) ? 'pukul ' + jam(j) + ' WIB' : 'pukul .............. s.d. .............. WIB'); b('Ruang', r ? r.nama : TITIK);
      b('Jumlah peserta seharusnya', a ? a.length + ' orang' : '.............. orang'); b('Jumlah peserta hadir', '.............. orang'); b('Jumlah peserta tidak hadir', '.............. orang'); b('Nomor peserta tidak hadir', ''); k.y -= 6.4;
      [0, 1].forEach(function () { k.garis(91, k.y + 5, 192, k.y + 5, 0.15, '#555555'); k.y += 6.4; });
      k.y += 2; k.tulis('Catatan selama pelaksanaan:', 18, k.y + 4); k.y += 6;
      for (var i = 0; i < 4; i++) { k.garis(18, k.y + 5, 192, k.y + 5, 0.15, '#555555'); k.y += 7; }
      k.y += 2; k.para('Demikian berita acara ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.', { x: 18, w: 174, jarak: 0 });
      AdministrasiView.mesin.ttd(k, ttdPengawas(j, r || { id: '' }), { tanpaTgl: true });
      k.y -= 4; AdministrasiView.mesin.ttd(k, ttdPanitia());
    },
    hadirPengawas: function (k, tanggal, list) {
      kepala(k, 'Daftar Hadir Pengawas Ruang'); info(k, [['Hari, tanggal', tanggal ? hari(tanggal) + ', ' + tgl(tanggal) : '', 1]]);
      var rows = [], n = 0; list.forEach(function (j) {
        _s.isi.ruang.forEach(function (r) {
          if (!isiRuang(r.id).some(function (p) { return untukPeserta(j, p); })) return;
          [0, 1].forEach(function (i) { var nm = namaPengawas(j, r, i); if (!nm && (i || namaPengawas(j, r, 1))) return; var no = n++; rows.push([String(no + 1), nm, r.nama, j.mapel, jam(j), function (kk, x, y, w, h) { kk.tulis((no + 1) + '.', no % 2 ? x + w / 2 : x + 1.4, y + h / 2 + 1.3, { uk: 9.5 }); }]); });
        });
      });
      k.daftar([{ l: 'No.', w: 10, rata: 'tengah' }, { l: 'Nama Pengawas', w: 54 }, { l: 'Ruang', w: 22, rata: 'tengah' }, { l: 'Mata Pelajaran', w: 32 }, { l: 'Waktu', w: 22, rata: 'tengah' }, { l: 'Tanda Tangan', w: 34 }], rows, { h: tinggiBaris(k, rows.length, 56, 7.4, 9), uk: 10.5 });
      AdministrasiView.mesin.ttd(k, ttdPanitia(tanggal ? { TanggalSurat: tanggal } : {}));
    },
    tatib: function (k, siapa) {
      kepala(k, 'Tata Tertib ' + (siapa === 'peserta' ? 'Peserta' : 'Pengawas')); k.y += 2;
      var l = String(_s.isi.tatib[siapa] || (siapa === 'peserta' ? TATIB_PESERTA : TATIB_PENGAWAS)).split('\n').map(function (x) { return x.replace(/^\s*(\d{1,2}[.)]|[-•])\s+/, '').trim(); }).filter(Boolean);
      l.forEach(function (s, i) { k.ruang(6); k.tulis((i + 1) + '.', 20, k.y + 3.4); k.para(s, { x: 28, w: 162, jarak: 1.4 }); });
      AdministrasiView.mesin.ttd(k, ttdPanitia());
    },
    jadwal: function (k, kls) {
      kepala(k, 'Jadwal', kls ? 'Kelas ' + kls.replace(/^kelas\s+/i, '') : '');
      var list = sesiUrut().filter(function (j) { return !kls || !j.untuk.length || j.untuk.indexOf(kls) > -1; }), lalu = '', no = 0;
      var rows = list.map(function (j) { var b = j.tgl !== lalu; lalu = j.tgl; if (b) no++; return [b ? String(no) : '', b ? hari(j.tgl) + ', ' + tgl(j.tgl) : '', jam(j), j.mapel].concat(kls ? [] : [j.untuk.length ? j.untuk.join(', ') : 'Semua']); });
      k.daftar([{ l: 'No.', w: 11, rata: 'tengah' }, { l: 'Hari, Tanggal', w: 52 }, { l: 'Waktu', w: 28, rata: 'tengah' }, { l: 'Mata Pelajaran', w: kls ? 83 : 50 }].concat(kls ? [] : [{ l: 'Kelas', w: 33 }]), rows, { h: tinggiBaris(k, rows.length, 56, 6.4, 9) });
      AdministrasiView.mesin.ttd(k, ttdPanitia());
    }
  };
  /** Rentang nomor yang benar-benar berurutan; ruang campur kelas bisa punya beberapa rentang */
  function rentangNo(a) {
    if (!a.length) return ''; var urut = _s.isi.peserta.map(function (p) { return p.no; }).sort(function (x, y) { return x.localeCompare(y, 'id', { numeric: true }); }), ada = {}, out = [], g = null;
    a.forEach(function (p) { ada[p.no] = 1; }); urut.forEach(function (n) { if (!ada[n]) { g = null; return; } if (!g) { g = [n, n]; out.push(g); } else g[1] = n; });
    return out.length > 6 ? out[0][0] + ' dst. (lihat daftar)' : out.map(function (x) { return x[0] === x[1] ? x[0] : x[0] + ' s.d. ' + x[1]; }).join(', ');
  }

  /* ---- Kartu ukuran plastik ID card A3 landscape (plastik 115 x 92 mm; kartu bawaan 100 x 78 mm) ---- */
  function petak() {
    var w = _s.isi.info.Lebar || 100, h = _s.isi.info.Tinggi || 78, kol = Math.max(1, Math.floor(200.01 / w)), brs = Math.max(1, Math.floor(287.01 / h));
    return { w: w, h: h, kol: kol, brs: brs, n: kol * brs, x: (210 - kol * w) / 2, y: (297 - brs * h) / 2 };
  }
  function kopKartu(k, x, y, w, s, judul) {
    var K = _d.kop, T = { f: 'helvetica' }, cx = x + w / 2 + 6 * s, muat = w - 26 * s;
    k.kotak(x, y, w, 15.2 * s, '#F2F7F4'); k.gambar(AdministrasiView.mesin.logo(), x + 3.5 * s, y + 1.9 * s, 11.4 * s, 11.4 * s, 'logo');
    k.muat(K.nama.toUpperCase(), cx, y + 6.2 * s, muat, Object.assign({ uk: 12 * s, b: true, rata: 'tengah', warna: '#0B5A2A' }, T)); k.muat(K.alamat, cx, y + 10.4 * s, muat, Object.assign({ uk: 6.3 * s, min: 4.2, rata: 'tengah', warna: '#333333' }, T));
    k.kotak(x, y + 15.2 * s, w, 0.8 * s, '#0B5A2A'); k.kotak(x, y + 16 * s, w, 0.4 * s, '#D9A400');
    k.muat(judul, x + w / 2, y + 21.4 * s, w - 8 * s, Object.assign({ uk: 10.5 * s, b: true, rata: 'tengah' }, T));
    k.muat(judulUjian().toUpperCase() + (_s.TahunPelajaran ? ' ' + _s.TahunPelajaran : ''), x + w / 2, y + 25.4 * s, w - 8 * s, Object.assign({ uk: 7.6 * s, min: 5, rata: 'tengah' }, T));
  }
  function kartuPeserta(k, p, x, y, w, h) {
    var s = Math.min(w / 100, h / 78), S = siswa(p.id), r = ruang(p.r), T = { f: 'helvetica' }, I = _s.isi.info, yb = y + 29.5 * s;
    kopKartu(k, x, y, w, s, 'KARTU PESERTA');
    var fw = 24 * s, fh = 32 * s, fx = x + 5 * s;
    if (_foto[p.id]) k.gambar(_foto[p.id], fx, yb, fw, fh, 'f-' + p.id); else { k.kotak(fx, yb, fw, fh, '#F8FAFC', '#94A3B8', 0.2); k.tulis('Foto', fx + fw / 2, yb + fh / 2 - 0.5, Object.assign({ uk: 7 * s, rata: 'tengah', warna: '#64748B' }, T)); k.tulis('3 x 4', fx + fw / 2, yb + fh / 2 + 3 * s, Object.assign({ uk: 7 * s, rata: 'tengah', warna: '#64748B' }, T)); }
    if (_foto[p.id]) k.kotak(fx, yb, fw, fh, '', '#94A3B8', 0.2);
    var lx = fx + fw + 4 * s, vx = lx + 19 * s, vw = x + w - 4 * s - vx;
    [['No. Peserta', p.no, 1], ['Nama', S.nama, 1], [S.nisn ? 'NISN' : 'NIS', S.nisn || S.nis || '-'], ['Kelas', p.k], ['Ruang', r ? r.nama : '-']].forEach(function (b, i) {
      var yy = yb + 3.6 * s + i * 5 * s; k.tulis(b[0], lx, yy, Object.assign({ uk: 8 * s, warna: '#334155' }, T)); k.tulis(':', vx - 2.2 * s, yy, Object.assign({ uk: 8 * s }, T)); k.muat(b[1], vx, yy, vw, Object.assign({ uk: (i ? 8.6 : 10.5) * s, min: 5.5, b: !!b[2] }, T));
    });
    // tanda tangan Kepala Madrasah, gambar sama dengan di surat
    var f = ttdPanitia(), G = AdministrasiView.mesin.gambarTtd('madrasah', f), tx = x + w - 47 * s, ty = y + 57.5 * s, q = 0.42 * s, yn = y + h - 4.2 * s;
    k.muat((f.Tempat ? f.Tempat + ', ' : '') + tgl(f.TanggalSurat), tx, ty, 44 * s, Object.assign({ uk: 6.8 * s }, T)); k.tulis('Kepala Madrasah,', tx, ty + 3 * s, Object.assign({ uk: 6.8 * s }, T));
    [[G.ttd, 22], [G.stempel, 1]].forEach(function (g) { var o = g[0]; if (!o) return; var gw = o.lebar * q, gh = gw * o.h / o.w, m = 14 * s; if (gh > m) { gw *= m / gh; gh = m; } k.gambar(o.src, tx + (g[1] + o.dx) * q - gw / 2 + 3 * s, yn - 5.4 * s + o.dy * q - gh / 2, gw, gh, o.alias); });
    k.muat(f.TtdNama || '.........................', tx, yn, 44 * s, Object.assign({ uk: 7.2 * s, b: true }, T));
    k.muat('Kartu wajib dibawa setiap ujian.', x + 5 * s, yn, tx - x - 7 * s, Object.assign({ uk: 6.4 * s, i: true, warna: '#475569' }, T));
    k.kotak(x, y, w, h, '', '#94A3B8', 0.2);
  }
  function kartuJadwal(k, kls, x, y, w, h) {
    var s = Math.min(w / 100, h / 78), T = { f: 'helvetica' }, list = sesiUrut().filter(function (j) { return !kls || !j.untuk.length || j.untuk.indexOf(kls) > -1; });
    kopKartu(k, x, y, w, s, 'JADWAL' + (kls ? ' KELAS ' + kls.replace(/^kelas\s+/i, '').toUpperCase() : ''));
    var y0 = y + 28 * s, x0 = x + 4 * s, W = w - 8 * s, L = [0.35, 0.22, 0.43].map(function (a) { return a * W; }), hk = 4.6 * s, hb = Math.min(6 * s, (h - 28 * s - hk - 3 * s) / Math.max(1, list.length)), uk = Math.min(8 * s, hb / 0.3528 * 0.72);
    k.kotak(x0, y0, W, hk, '#0B5A2A'); ['Hari, Tanggal', 'Waktu', 'Mata Pelajaran'].forEach(function (l, i) { k.muat(l, x0 + L.slice(0, i).reduce(function (a, b) { return a + b; }, 0) + L[i] / 2, y0 + hk * 0.68, L[i] - 1, Object.assign({ uk: 7.6 * s, b: true, rata: 'tengah', warna: '#FFFFFF' }, T)); });
    var lalu = null; list.forEach(function (j, n) {
      var yy = y0 + hk + n * hb, by = yy + hb / 2 + uk * 0.125; if (j.tgl !== lalu) k.garis(x0, yy, x0 + W, yy, 0.2, '#64748B'); else k.garis(x0 + L[0], yy, x0 + W, yy, 0.1, '#CBD5E1');
      if (j.tgl !== lalu) k.muat(hari(j.tgl) + ', ' + tglPendek(j.tgl), x0 + 1 * s, by, L[0] - 1.6 * s, Object.assign({ uk: uk, b: true, min: 4 }, T)); lalu = j.tgl;
      k.muat(jam(j), x0 + L[0] + L[1] / 2, by, L[1] - 1, Object.assign({ uk: uk, rata: 'tengah', min: 4 }, T)); k.muat(j.mapel + (!kls && j.untuk.length ? ' (' + j.untuk.join(', ') + ')' : ''), x0 + L[0] + L[1] + 1.4 * s, by, L[2] - 2 * s, Object.assign({ uk: uk, min: 4 }, T));
    });
    var yb = y0 + hk + list.length * hb; k.garis(x0, yb, x0 + W, yb, 0.2, '#64748B'); [0, L[0], L[0] + L[1], W].forEach(function (a) { k.garis(x0 + a, y0 + hk, x0 + a, yb, 0.15, '#64748B'); });
    k.kotak(x, y, w, h, '', '#94A3B8', 0.2);
  }
  function tglPendek(v) { var B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], p = v.split('-'); return Number(p[2]) + ' ' + B[Number(p[1]) - 1] + ' ' + p[0]; }
  /** Lembar A4 berisi beberapa kartu */
  function lembarKartu(list, gambar) {
    var P = petak(), out = [];
    for (var i = 0; i < list.length; i += P.n) (function (bag) { out.push(function (k) { bag.forEach(function (it, n) { gambar(k, it, P.x + (n % P.kol) * P.w, P.y + Math.floor(n / P.kol) * P.h, P.w, P.h); }); }); })(list.slice(i, i + P.n));
    return out;
  }
  /** Foto profil siswa: diambil bertahap, dipotong 3:4, hanya disimpan di memori */
  async function muatFoto(list, lapor) {
    var perlu = list.filter(function (p) { return siswa(p.id).foto && _foto[p.id] === undefined; }).map(function (p) { return p.id; }), gagal = 0;
    for (var i = 0; i < perlu.length; i += 12) {
      var b = perlu.slice(i, i + 12); if (lapor) lapor(Math.min(i + 12, perlu.length), perlu.length);
      var r = await kirim('ujianAdm.foto', { id: _s.id, siswaIds: b });
      if (!r.success) { gagal += b.length; continue; }
      for (var n = 0; n < b.length; n++) { var f = r.data[b[n]] ? await potong34(r.data[b[n]]) : ''; _foto[b[n]] = f; if (!f) gagal++; }
    }
    return gagal;
  }
  function potong34(src) {
    return new Promise(function (ok) {
      var g = new Image(); g.onload = function () {
        try { var W = g.naturalWidth, H = g.naturalHeight, w = Math.min(W, H * 0.75), h = w / 0.75, c = document.createElement('canvas'); c.width = 270; c.height = 360; var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 270, 360); x.imageSmoothingQuality = 'high'; x.drawImage(g, (W - w) / 2, (H - h) * 0.25, w, h, 0, 0, 270, 360); ok(c.toDataURL('image/jpeg', 0.85)); } catch (e) { ok(''); }
      }; g.onerror = function () { ok(''); }; g.src = src;
    });
  }

  /* ====================================================================
   * 3. HALAMAN
   * ==================================================================== */
  function render(main, sub) {
    var tabs = Auth.subTabs('ujian_adm');
    if (!tabs.length) { main.innerHTML = '<p class="text-sm text-slate-500">Menu tidak tersedia untuk peran ini.</p>'; return; }
    var tab = tabs.some(function (t) { return t.id === sub; }) ? sub : tabs[0].id;
    if (_kotor && _s && _tab && _tab !== tab && !confirm('Perubahan di Pengaturan/Jadwal/Pengawas belum disimpan. Buang perubahan itu?')) { App.navigate('app/ujian_adm/' + _tab); return; }
    if (_kotor && _tab === tab && _d) { pasang(main, tab); return; }   // halaman digambar ulang aplikasi: isian tidak hilang
    _kotor = false; _tab = tab;
    main.innerHTML = '<div id="uj-akar" class="view-enter"><div class="sirfal-card p-6 text-sm text-slate-500">Memuat data ujian...</div></div>';
    var akar = document.getElementById('uj-akar');
    muat(_idAktif).then(function (r) {
      if (!document.body.contains(akar)) return;
      if (r.success) { pasang(main, tab); return; }
      akar.innerHTML = '<div class="sirfal-card p-6 flex flex-col gap-3 items-start"><p class="text-sm text-danger">' + esc(/aksi|tidak dikenal/i.test(r.message) ? r.message + ' Pastikan Apps Script sudah versi 1.16.0.' : r.message) + '</p><button type="button" id="uj-ulang" class="btn-pill btn-outline text-xs">Coba Lagi</button></div>';
      document.getElementById('uj-ulang').onclick = function () { render(main, tab); };
    });
  }
  async function muat(id) {
    var r = await kirim('ujianAdm.data', { id: id || '' }); if (!r.success) return r;
    if (id && !r.data.ujian) { r = await kirim('ujianAdm.data', { id: '' }); if (!r.success) return r; }
    _d = r.data; _d.peta = {}; _d.siswa.forEach(function (s) { _d.peta[s.id] = s; });
    if (_s && _d.ujian && _s.id !== _d.ujian.id) _pilih = {};
    _s = _d.ujian ? siapkan(_d.ujian) : null; _idAktif = _s ? _s.id : ''; return r;
  }
  function siapkan(u) {
    var i = u.isi = u.isi || {}; ['kelas', 'ruang', 'peserta', 'jadwal'].forEach(function (k) { i[k] = i[k] || []; }); i.info = i.info || {}; i.pengawas = i.pengawas || {}; i.tatib = i.tatib || { peserta: '', pengawas: '' }; return u;
  }
  function ujianBaru() {
    return siapkan({ id: '', versi: '', NamaUjian: 'Penilaian Akhir Semester', TahunPelajaran: _d.tahunPelajaran, Semester: _d.semester, TanggalMulai: '', TanggalSelesai: '', isi: { info: { Ketua: '', KetuaNip: '', Tempat: _d.kop.tempat, TanggalSurat: '', PakaiTtd: 'Ya', PakaiStempel: 'Ya', PolaNomor: '{thn}-{no}', Lebar: 100, Tinggi: 78 } } });
  }
  function sidik() { return JSON.stringify([_s.NamaUjian, _s.TahunPelajaran, _s.Semester, _s.TanggalMulai, _s.TanggalSelesai, _s.isi]); }
  async function simpan(pesan) {
    var kerja = _s, saat = sidik(), r = await kirim('ujianAdm.save', { ujian: { id: _s.id, versi: _s.versi, NamaUjian: _s.NamaUjian, TahunPelajaran: _s.TahunPelajaran, Semester: _s.Semester, TanggalMulai: _s.TanggalMulai, TanggalSelesai: _s.TanggalSelesai, isi: _s.isi } });
    UI.toast(r.success ? (pesan || r.message) : r.message, r.success ? 'success' : 'error');
    if (r.success) { if (_s !== kerja) return true; var baru = !_s.id; _s.id = _idAktif = r.data.id; _s.versi = r.data.versi; _kotor = sidik() !== saat; var x = _d.daftar.filter(function (d) { return d.id === _s.id; })[0]; if (!x) { x = { id: _s.id }; _d.daftar.unshift(x); } Object.assign(x, { nama: _s.NamaUjian, tp: _s.TahunPelajaran, semester: _s.Semester, mulai: _s.TanggalMulai }); return baru ? 'baru' : true; }
    return false;
  }
  function pasang(main, tab) {
    if (!document.getElementById('uj-akar')) main.innerHTML = '<div id="uj-akar" class="view-enter"></div>';
    _akar = document.getElementById('uj-akar'); _tab = tab;
    var opsi = _d.daftar.map(function (x) { return '<option value="' + esc(x.id) + '"' + (_s && x.id === _s.id ? ' selected' : '') + '>' + esc([x.nama, x.semester, x.tp].filter(Boolean).join(' • ')) + '</option>'; }).join('');
    _akar.innerHTML = '<div class="sirfal-card p-4 mb-4 flex flex-wrap items-end gap-3"><div class="flex-1 min-w-[220px]"><label class="' + LABEL + '" for="uj-pilih">Ujian/ulangan yang dikerjakan</label><select id="uj-pilih" class="' + INPUT + '"' + (_d.daftar.length ? '' : ' disabled') + '>' + (_s && !_s.id ? '<option selected value="">(baru, belum disimpan)</option>' : '') + (opsi || '<option>Belum ada</option>') + '</select></div>' +
      (tab === 'pengaturan' ? '<button type="button" id="uj-baru" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">add</span>Ujian Baru</button>' + (_s && _s.id ? '<button type="button" id="uj-hapus" class="btn-pill btn-outline text-xs text-danger"><span class="material-symbols-outlined text-base">delete</span>Hapus</button>' : '') : '') + '</div><div id="uj-isi"></div>';
    var sel = document.getElementById('uj-pilih'), isi = document.getElementById('uj-isi');
    sel.onchange = async function () { if (_kotor && !confirm('Perubahan belum disimpan. Buang dan buka ujian lain?')) { pasang(main, tab); return; } sel.disabled = true; _kotor = false; _pilih = {}; _foto = {}; var r = await muat(sel.value); if (!r.success) UI.toast(r.message, 'error'); if (document.body.contains(_akar)) pasang(main, tab); };
    var b = document.getElementById('uj-baru'); if (b) b.onclick = function () { if (_kotor && !confirm('Perubahan belum disimpan. Buang dan buat ujian baru?')) return; _s = ujianBaru(); _kotor = false; _pilih = {}; pasang(main, tab); };
    b = document.getElementById('uj-hapus'); if (b) b.onclick = async function () {
      if (!confirm('Hapus data "' + _s.NamaUjian + '" beserta pembagian ruang, jadwal, dan pengawasnya?\n\nData siswa dan guru tidak ikut terhapus.')) return;
      b.disabled = true; var r = await kirim('ujianAdm.hapus', { id: _s.id }); UI.toast(r.message, r.success ? 'success' : 'error'); if (!r.success) { b.disabled = false; return; }
      _kotor = false; _idAktif = ''; _pilih = {}; await muat(''); if (document.body.contains(_akar)) pasang(main, tab);
    };
    if (tab === 'pengaturan') { if (!_s) _s = ujianBaru(); halPengaturan(isi, main); return; }
    if (!_s || !_s.id) { kosong(isi, 'Belum ada data ujian. Buat dulu di Pengaturan Ujian/Ulangan.', 'pengaturan', 'Buka Pengaturan'); return; }
    if (tab !== 'tatib' && tab !== 'jadwal' && !_s.isi.peserta.length) { kosong(isi, 'Peserta ujian ini belum dipilih. Centang kelasnya di Pengaturan Ujian/Ulangan.', 'pengaturan', 'Buka Pengaturan'); return; }
    if (/^(ruang|berita_acara|hadir_peserta|hadir_pengawas)$/.test(tab) && !_s.isi.ruang.length) { kosong(isi, 'Ruang ujian belum dibuat. Tambahkan di Pengaturan Ujian/Ulangan.', 'pengaturan', 'Buka Pengaturan'); return; }
    HAL[tab](isi);
  }
  function kosong(el, teks, ke, tombol) { el.innerHTML = '<div class="sirfal-card p-8 text-center"><p class="text-sm text-slate-600 dark:text-slate-300 mb-4">' + esc(teks) + '</p><button type="button" class="btn-pill btn-primary text-xs">' + esc(tombol) + '</button></div>'; el.querySelector('button').onclick = function () { App.navigate('app/ujian_adm/' + ke); }; }
  function kolom(id, l, isi, lebar) { return '<div class="' + (lebar ? 'sm:col-span-2' : 'min-w-0') + '"><label class="' + LABEL + '" for="' + id + '">' + esc(l) + '</label>' + isi + '</div>'; }
  function pilihan(id, arr, v) { return '<select id="' + id + '" class="' + INPUT + '">' + arr.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v === undefined ? '' : v) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>'; }
  function ikon(n) { return '<span class="material-symbols-outlined text-base">' + n + '</span>'; }
  function hapusBtn(a, i, l) { return '<button type="button" ' + a + '="' + i + '" aria-label="' + esc(l) + '" class="w-10 h-10 shrink-0 rounded-full text-danger hover:bg-danger-bg flex items-center justify-center"><span class="material-symbols-outlined">delete</span></button>'; }

  /* ---- 3a. Pengaturan ---- */
  function bangunNomor(ulang) {
    var pola = _s.isi.info.PolaNomor || '{thn}-{no}', thn = String(_s.TanggalMulai || hariIni()), pakai = {}, maks = 0;
    if (pola.indexOf('{no}') === -1) pola += '{no}';
    if (ulang) _s.isi.peserta.forEach(function (p) { p.no = ''; }); else _s.isi.peserta.forEach(function (p) { if (p.no) pakai[p.no] = 1; });
    _s.isi.peserta.forEach(function (p) {
      if (p.no) return; var r = ruang(p.r), no;
      do { maks++; no = pola.replace(/\{no\}/g, ('00' + maks).slice(-Math.max(3, String(maks).length))).replace(/\{thn\}/g, thn.slice(2, 4)).replace(/\{tahun\}/g, thn.slice(0, 4)).replace(/\{kelas\}/g, p.k.replace(/^kelas\s+/i, '')).replace(/\{ruang\}/g, r ? r.nama.replace(/^ruang\s+/i, '') : '0').slice(0, 40); } while (pakai[no]);
      p.no = no; pakai[no] = 1;
    });
  }
  /** Samakan peserta dengan Data Siswa untuk kelas yang dicentang; nomor & ruang yang sudah ada dipertahankan */
  function samakanPeserta() {
    var lama = {}; _s.isi.peserta.forEach(function (p) { lama[p.id] = p; });
    var baru = _d.siswa.filter(function (s) { return s.aktif && _s.isi.kelas.indexOf(s.kid) > -1; }).map(function (s) { var p = lama[s.id]; return { id: s.id, no: p ? p.no : '', r: p ? p.r : '', k: s.kelas }; });
    var n = baru.filter(function (p) { return !lama[p.id]; }).length, h = _s.isi.peserta.length - (baru.length - n); _s.isi.peserta = baru; return { tambah: n, hilang: h };
  }
  function bagiRuang(cara, ulang) {
    var P = _s.isi.peserta, isi = {}, antre; if (ulang) P.forEach(function (p) { p.r = ''; });
    _s.isi.ruang.forEach(function (r) { isi[r.id] = isiRuang(r.id).length; }); antre = P.filter(function (p) { return !p.r; });
    if (cara === 'campur') {   // selang-seling antar kelas agar yang duduk berdekatan beda kelas
      var g = {}, urut = []; antre.forEach(function (p) { if (!g[p.k]) { g[p.k] = []; urut.push(p.k); } g[p.k].push(p); }); antre = [];
      while (urut.some(function (x) { return g[x].length; })) urut.forEach(function (x) { if (g[x].length) antre.push(g[x].shift()); });
    }
    _s.isi.ruang.forEach(function (r) { while (antre.length && isi[r.id] < r.kap) { antre.shift().r = r.id; isi[r.id]++; } });
    return antre.length;
  }
  function halPengaturan(el, main) {
    var I = _s.isi.info, kls = [], jml = {};
    _d.siswa.forEach(function (s) { if (!s.aktif || !s.kid) return; if (!jml[s.kid]) { jml[s.kid] = 0; kls.push([s.kid, s.kelas]); } jml[s.kid]++; });
    var inp = function (k, l, v, x, lebar) { return kolom('uj-' + k, l, '<input id="uj-' + k + '" data-u="' + k + '" value="' + esc(v || '') + '" class="' + INPUT + '" ' + (x || '') + '>', lebar); };
    el.innerHTML = '<form id="uj-form" class="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start" novalidate>' +
      '<section class="sirfal-card p-5"><h3 class="' + H3 + ' mb-3">1. Identitas ujian/ulangan</h3><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        inp('NamaUjian', 'Nama ujian/ulangan *', _s.NamaUjian, 'list="uj-dl-nama" maxlength="120"', 1) + '<datalist id="uj-dl-nama">' + NAMA_UJIAN.map(function (n) { return '<option value="' + n + '"></option>'; }).join('') + '</datalist>' +
        inp('TahunPelajaran', 'Tahun pelajaran', _s.TahunPelajaran, 'maxlength="20"') + kolom('uj-Semester', 'Semester', pilihan('uj-Semester', [['', '-'], ['Ganjil', 'Ganjil'], ['Genap', 'Genap']].concat(_s.Semester && ['Ganjil', 'Genap'].indexOf(_s.Semester) === -1 ? [[_s.Semester, _s.Semester]] : []), _s.Semester)) +
        inp('TanggalMulai', 'Tanggal mulai *', _s.TanggalMulai, 'type="date"') + inp('TanggalSelesai', 'Tanggal selesai *', _s.TanggalSelesai, 'type="date"') +
        inp('i_Ketua', 'Ketua panitia', I.Ketua, 'list="uj-dl-guru" autocomplete="off" placeholder="Ketik nama guru"') + inp('i_KetuaNip', 'NUPTK/NIP ketua panitia', I.KetuaNip) + '<datalist id="uj-dl-guru">' + _d.guru.map(function (g) { return '<option value="' + esc(g.nama) + '"></option>'; }).join('') + '</datalist>' +
        inp('i_Tempat', 'Tempat tanda tangan', I.Tempat, 'placeholder="' + esc(_d.kop.tempat) + '"') + inp('i_TanggalSurat', 'Tanggal di dokumen (kosong = tanggal mulai)', I.TanggalSurat, 'type="date"') +
        kolom('uj-i_PakaiTtd', 'Tanda tangan Kepala Madrasah', pilihan('uj-i_PakaiTtd', [['Tidak', 'Kosong (tanda tangan basah)'], ['Ya', 'Pasang gambar dari menu surat']], I.PakaiTtd || 'Tidak')) + kolom('uj-i_PakaiStempel', 'Stempel madrasah', pilihan('uj-i_PakaiStempel', [['Tidak', 'Kosong (stempel basah)'], ['Ya', 'Pasang gambar dari menu surat']], I.PakaiStempel || 'Tidak')) +
        inp('i_Lebar', 'Lebar kartu (mm)', I.Lebar, 'type="number" min="60" max="190"') + inp('i_Tinggi', 'Tinggi kartu (mm)', I.Tinggi, 'type="number" min="50" max="140"') +
        '<p id="uj-ukuran" class="sm:col-span-2 text-xs text-slate-500"></p></div></section>' +
      '<div class="flex flex-col gap-4 min-w-0"><section class="sirfal-card p-5"><div class="flex items-center justify-between gap-3 mb-3"><h3 class="' + H3 + '">2. Kelas yang ikut</h3><button type="button" id="uj-semua" class="' + TAUT + '">Pilih semua</button></div><div class="grid grid-cols-2 sm:grid-cols-3 gap-2">' +
        (kls.map(function (k) { return '<label class="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 px-3 min-h-[44px] text-sm cursor-pointer"><input type="checkbox" data-kls="' + esc(k[0]) + '"' + (_s.isi.kelas.indexOf(k[0]) > -1 ? ' checked' : '') + ' class="w-5 h-5 rounded border-slate-300 text-green-700"><span class="min-w-0 break-words"><b>' + esc(k[1]) + '</b> <span class="text-xs text-slate-500">' + jml[k[0]] + ' siswa</span></span></label>'; }).join('') || '<p class="text-sm text-slate-500 col-span-full">Belum ada siswa aktif yang punya kelas di Data Siswa.</p>') +
        '</div><p class="text-xs text-slate-500 mt-3">Nama, NISN, kelas, dan foto diambil dari Data Siswa & Kartu Pelajar.</p></section>' +
      '<section class="sirfal-card p-5"><h3 class="' + H3 + ' mb-3">3. Ruang (diisi manual)</h3><div id="uj-ruang"></div></section>' +
      '<section class="sirfal-card p-5"><h3 class="' + H3 + ' mb-3">4. Nomor peserta & pembagian ruang</h3><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        inp('i_PolaNomor', 'Format nomor peserta', I.PolaNomor, 'maxlength="60"') + kolom('uj-cara', 'Cara mengisi ruang', pilihan('uj-cara', [['urut', 'Urut per kelas'], ['campur', 'Campur antar kelas (selang-seling)']], _pilih.cara || 'urut')) +
        '<p class="sm:col-span-2 text-xs text-slate-500"><b>{no}</b> = nomor urut, <b>{thn}</b> = 2 angka tahun, <b>{tahun}</b>, <b>{kelas}</b>, <b>{ruang}</b>. Peserta baru otomatis diberi nomor dan ruang kosong saat disimpan.</p></div>' +
        '<div class="flex flex-wrap gap-2 mt-3"><button type="button" id="uj-bagi" class="btn-pill btn-outline text-xs">' + ikon('shuffle') + 'Bagi ulang ruang</button><button type="button" id="uj-nomor" class="btn-pill btn-outline text-xs">' + ikon('format_list_numbered') + 'Nomori ulang</button></div><p id="uj-ringkas" class="text-sm mt-3" role="status"></p></section>' +
      '<button type="submit" class="btn-pill btn-primary justify-center">' + ikon('save') + 'Simpan Pengaturan</button></div></form>';
    var form = document.getElementById('uj-form');
    function kotor() { _kotor = true; }
    function ringkas() {
      var P = _s.isi.peserta, kap = _s.isi.ruang.reduce(function (a, r) { return a + r.kap; }, 0), tanpa = P.filter(function (p) { return !p.r; }).length, pt = petak();
      document.getElementById('uj-ringkas').innerHTML = '<b>' + P.length + '</b> peserta, <b>' + _s.isi.ruang.length + '</b> ruang, kapasitas <b>' + kap + '</b>.' + (tanpa && P.length ? ' <span class="font-semibold text-amber-700 dark:text-amber-400">' + (kap < P.length ? 'Kapasitas kurang ' + (P.length - kap) + ' kursi.' : tanpa + ' peserta belum punya ruang (terisi otomatis saat disimpan).') + '</span>' : '');
      document.getElementById('uj-ukuran').textContent = 'Plastik ID card A3 landscape berukuran 115 x 92 mm, jadi kartunya dibuat sedikit lebih kecil. Ukuran ini memuat ' + pt.n + ' kartu per lembar A4.';
    }
    function gambarRuang() {
      var R = _s.isi.ruang, e = document.getElementById('uj-ruang');
      e.innerHTML = R.map(function (r, i) { return '<div class="flex items-end gap-2 mb-2"><div class="flex-1 min-w-0"><input data-r="' + i + '" data-rk="nama" value="' + esc(r.nama) + '" placeholder="Nama ruang" aria-label="Nama ruang ' + (i + 1) + '" maxlength="60" class="' + INPUT + '"></div><div class="w-24"><input data-r="' + i + '" data-rk="kap" type="number" min="1" max="200" value="' + r.kap + '" aria-label="Kapasitas ruang ' + (i + 1) + '" class="' + INPUT + '"></div>' + hapusBtn('data-rh', i, 'Hapus ruang ' + r.nama) + '</div>'; }).join('') +
        (R.length ? '<p class="text-xs text-slate-500 mb-2">Kolom kedua adalah kapasitas peserta.</p>' : '<p class="text-sm text-slate-500 mb-2">Belum ada ruang.</p>') + '<button type="button" id="uj-r-tambah" class="btn-pill btn-outline text-xs">' + ikon('add') + 'Tambah ruang</button>';
      e.querySelectorAll('[data-r]').forEach(function (b) { b.oninput = function () { var r = R[Number(b.getAttribute('data-r'))], k = b.getAttribute('data-rk'); r[k] = k === 'kap' ? Math.max(0, Math.min(200, parseInt(b.value, 10) || 0)) : b.value; kotor(); ringkas(); }; });
      e.querySelectorAll('[data-rh]').forEach(function (b) { b.onclick = function () { var r = R[Number(b.getAttribute('data-rh'))], n = isiRuang(r.id).length; if (n && !confirm('Hapus ' + r.nama + '? ' + n + ' peserta di dalamnya dipindah ke ruang lain yang masih kosong saat disimpan.')) return; _s.isi.peserta.forEach(function (p) { if (p.r === r.id) p.r = ''; }); R.splice(R.indexOf(r), 1); kotor(); gambarRuang(); ringkas(); }; });
      document.getElementById('uj-r-tambah').onclick = function () { var n = R.length + 1; R.push({ id: idBaru(R, 'R'), nama: 'Ruang ' + ('0' + n).slice(-2), kap: R.length ? R[R.length - 1].kap || 20 : 20 }); kotor(); gambarRuang(); ringkas(); var a = e.querySelectorAll('[data-rk="nama"]'); a[a.length - 1].focus(); a[a.length - 1].select(); };
    }
    form.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-u') || (/^uj-(Semester|i_)/.test(e.target.id) ? e.target.id.slice(3) : ''); if (!k) return; kotor();
      if (k.indexOf('i_') === 0) { k = k.slice(2); I[k] = k === 'Lebar' || k === 'Tinggi' ? Number(e.target.value) || 0 : e.target.value; if (k === 'Ketua') { var g = _d.guru.filter(function (x) { return x.nama === e.target.value; })[0]; if (g) { I.KetuaNip = g.nuptk; document.getElementById('uj-i_KetuaNip').value = g.nuptk; } } if (k === 'Lebar' || k === 'Tinggi') ringkas(); }
      else { _s[k] = e.target.value; if (k === 'TanggalMulai' && !_s.TanggalSelesai) { _s.TanggalSelesai = e.target.value; document.getElementById('uj-TanggalSelesai').value = e.target.value; } }
    });
    function setKelas(list) { _s.isi.kelas = list; samakanPeserta(); kotor(); ringkas(); }
    form.querySelectorAll('[data-kls]').forEach(function (b) { b.onchange = function () { setKelas(Array.prototype.filter.call(form.querySelectorAll('[data-kls]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-kls'); })); }; });
    document.getElementById('uj-semua').onclick = function () { form.querySelectorAll('[data-kls]').forEach(function (x) { x.checked = true; }); setKelas(kls.map(function (k) { return k[0]; })); };
    document.getElementById('uj-cara').onchange = function () { _pilih.cara = this.value; };
    document.getElementById('uj-bagi').onclick = function () { if (!_s.isi.ruang.length || !_s.isi.peserta.length) { UI.toast('Pilih kelas dan tambah ruang dulu.', 'error'); return; } if (_s.isi.peserta.some(function (p) { return p.r; }) && !confirm('Bagi ulang semua peserta ke ruang? Pemindahan manual yang sudah dibuat akan hilang.')) return; bagiRuang(document.getElementById('uj-cara').value, true); kotor(); ringkas(); UI.toast('Ruang dibagi ulang. Klik Simpan Pengaturan.', 'info'); };
    document.getElementById('uj-nomor').onclick = function () { if (!_s.isi.peserta.length) { UI.toast('Pilih kelas dulu.', 'error'); return; } if (_s.id && !confirm('Nomor semua peserta akan dibuat ulang. Kartu yang sudah dicetak jadi tidak berlaku. Lanjutkan?')) return; bangunNomor(true); kotor(); ringkas(); UI.toast('Contoh nomor: ' + _s.isi.peserta[0].no + '. Klik Simpan Pengaturan.', 'info'); };
    form.onsubmit = async function (e) {
      e.preventDefault(); var b = form.querySelector('[type=submit]'), R = _s.isi.ruang;
      if (!String(_s.NamaUjian).trim() || !_s.TanggalMulai || !_s.TanggalSelesai) { UI.toast('Isi dulu nama ujian, tanggal mulai, dan tanggal selesai.', 'error'); return; }
      if (R.some(function (r) { return !String(r.nama).trim() || !r.kap; })) { UI.toast('Lengkapi nama dan kapasitas semua ruang.', 'error'); return; }
      samakanPeserta(); if (R.length) bagiRuang(document.getElementById('uj-cara').value, false); bangunNomor(false);
      I.Lebar = Math.max(60, Math.min(190, I.Lebar || 100)); I.Tinggi = Math.max(50, Math.min(140, I.Tinggi || 78));
      b.disabled = true; var ok = await simpan(); if (document.body.contains(b)) b.disabled = false; if (ok && document.body.contains(_akar)) pasang(main, 'pengaturan');
    };
    // siswa baru/pindah/keluar sejak terakhir disimpan
    if (_s.id && !_kotor) { var c = JSON.stringify(_s.isi.peserta), beda = samakanPeserta(), jadi = JSON.stringify(_s.isi.peserta); _s.isi.peserta = JSON.parse(c); if (jadi !== c) { var n = document.createElement('div'); n.className = 'xl:col-span-2 rounded-xl bg-warning-bg text-amber-900 p-3 text-sm'; n.textContent = 'Data Siswa berubah sejak ujian ini disimpan' + (beda.tambah || beda.hilang ? ' (' + beda.tambah + ' siswa baru, ' + beda.hilang + ' tidak ikut lagi)' : ' (ada siswa pindah kelas)') + '. Klik Simpan Pengaturan untuk menyamakan. Nomor peserta lain tidak berubah.'; form.insertBefore(n, form.firstChild); } }
    gambarRuang(); ringkas();
  }

  /* ---- 3b. Kerangka halaman dokumen: kendali di kiri, pratinjau di kanan ---- */
  function dokumen(el, o) {
    el.innerHTML = '<div class="adm-tab xl:hidden mb-4" role="tablist"><button type="button" role="tab" data-panel="isian" aria-selected="true">Pengaturan</button><button type="button" role="tab" data-panel="desain" aria-selected="false">Hasil Cetak</button></div>' +
      '<div class="adm-dua" data-aktif="isian"><div id="adm-form" class="flex flex-col gap-4 min-w-0"><div class="sirfal-card p-5"><h2 class="font-title font-bold text-lg mb-3">' + esc(o.judul) + '</h2><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' + (o.kendali || '') + '</div>' +
      '<div class="flex flex-wrap gap-2 mt-4"><button type="button" id="uj-cetak" class="btn-pill btn-outline text-xs">' + ikon('print') + 'Cetak</button><button type="button" id="uj-pdf" class="btn-pill btn-primary text-xs">' + ikon('picture_as_pdf') + 'Unduh PDF</button></div><p id="uj-status" class="text-xs text-slate-500 mt-2" role="status"></p></div>' + (o.bawah || '') + '</div>' +
      '<div id="adm-desain"><div id="uj-pratinjau"><p class="text-sm text-slate-500 p-6">Menyiapkan pratinjau...</p></div></div></div>';
    el.querySelectorAll('[data-panel]').forEach(function (b) { b.onclick = function () { el.querySelector('.adm-dua').setAttribute('data-aktif', b.getAttribute('data-panel')); el.querySelectorAll('[data-panel]').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); }); }; });
    var pra = document.getElementById('uj-pratinjau'), st = document.getElementById('uj-status'), giliran = 0, jeda = 0;
    async function gambar() {
      var g = ++giliran; clearTimeout(jeda); await new Promise(function (ok) { jeda = setTimeout(ok, 100); });
      if (!(await AdministrasiView.mesin.pakai(_d))) { if (document.body.contains(pra)) pra.innerHTML = '<p class="text-sm text-danger p-6">Pratinjau belum bisa dimuat. Periksa koneksi internet lalu buka ulang.</p>'; return; }
      if (g !== giliran || !document.body.contains(pra)) return; var u = o.lembar();
      if (!u.length) { pra.innerHTML = '<div class="sirfal-card p-8 text-center text-sm text-slate-500">' + esc(o.kosong || 'Belum ada data untuk dicetak.') + '</div>'; return; }
      if (o.foto) { pra.innerHTML = '<p class="text-sm text-slate-500 p-6">Memuat foto siswa...</p>'; await muatFoto(o.foto(true)); if (g !== giliran || !document.body.contains(pra)) return; }
      var n = Math.min(u.length, o.contoh || 1), k = susun(u.slice(0, n)); pra.innerHTML = svg(k, 4) + '<p class="text-xs text-slate-500 text-center">' + (u.length > n ? 'Contoh dokumen pertama dari ' + u.length + '. Cetak dan PDF memuat semuanya.' : k.hal.length + ' halaman A4') + '</p>';
    }
    async function keluarkan(cetak) {
      var j = cetak ? global.open('', '_blank') : null, tb = [document.getElementById('uj-cetak'), document.getElementById('uj-pdf')]; tb.forEach(function (b) { b.disabled = true; });
      try {
        if (!(await AdministrasiView.mesin.pakai(_d))) throw new Error('PDF gagal disiapkan. Periksa koneksi internet lalu coba lagi.');
        var u = o.lembar(); if (!u.length) throw new Error(o.kosong || 'Belum ada data untuk dicetak.');
        if (o.foto) { var gagal = await muatFoto(o.foto(false), function (a, b) { st.textContent = 'Memuat foto ' + a + ' dari ' + b + '...'; }); if (gagal) UI.toast(gagal + ' foto gagal dimuat, kartunya diberi kotak kosong.', 'error'); }
        var k = buatKertas(); for (var i = 0; i < u.length; i++) { if (i) k.baru(); u[i](k); if (i % 8 === 7) { st.textContent = 'Menyusun ' + (i + 1) + ' dari ' + u.length + '...'; await new Promise(function (ok) { setTimeout(ok, 0); }); } }
        var nama = (o.nama + '-' + _s.NamaUjian).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80) + '.pdf'; k.doc.setProperties({ title: o.nama + ' ' + _s.NamaUjian });
        if (j) { k.doc.autoPrint(); j.location.href = URL.createObjectURL(k.doc.output('blob')); } else k.doc.save(nama);
      } catch (e) { if (j) j.close(); UI.toast(e.message, 'error'); }
      st.textContent = ''; tb.forEach(function (b) { b.disabled = false; });
    }
    document.getElementById('uj-cetak').onclick = function () { keluarkan(true); }; document.getElementById('uj-pdf').onclick = function () { keluarkan(false); };
    gambar(); return gambar;
  }
  function ikat(ids, fn) { ids.forEach(function (i) { var e = document.getElementById('uj-' + i); if (e) e.onchange = function () { _pilih[i] = e.value; fn(); }; }); }
  function opsiRuang() { return [['', 'Semua ruang']].concat(_s.isi.ruang.map(function (r) { return [r.id, r.nama]; })); }
  function opsiSesi() { return [['', 'Semua jadwal']].concat(sesiUrut().map(function (j) { return [j.id, hari(j.tgl) + ', ' + tglPendek(j.tgl) + ' ' + jam(j) + ' ' + j.mapel]; }), [['kosong', 'Blangko (mapel ditulis tangan)']]); }
  function ruangTerpilih() { return _s.isi.ruang.filter(function (r) { return (!_pilih.ruang || r.id === _pilih.ruang) && isiRuang(r.id).length; }); }
  /** Pasangan jadwal x ruang yang benar-benar ada pesertanya */
  function pasanganSesi() {
    var S = _pilih.sesi === 'kosong' || !_s.isi.jadwal.length ? [null] : sesiUrut().filter(function (j) { return !_pilih.sesi || j.id === _pilih.sesi; }), out = [];
    S.forEach(function (j) { ruangTerpilih().forEach(function (r) { if (!j || isiRuang(r.id).some(function (p) { return untukPeserta(j, p); })) out.push([r, j]); }); }); return out;
  }
  function catatanJadwal() { return _s.isi.jadwal.length ? '' : '<p class="sm:col-span-2 text-xs rounded-xl bg-warning-bg text-amber-900 p-3">Jadwal belum diisi, jadi yang tampil blangko. Isi di submenu Jadwal Ujian/Ulangan agar mapel, hari, dan waktu terisi otomatis.</p>'; }

  var HAL = {
    ruang: function (el) {
      if (!ruang(_pilih.lihat)) _pilih.lihat = _s.isi.ruang[0].id;
      var g = dokumen(el, {
        judul: 'Ruang Ujian/Ulangan', nama: 'ruang', kendali: kolom('uj-jenis', 'Yang dicetak', pilihan('uj-jenis', [['rekap', 'Rekap pembagian ruang'], ['pintu', 'Tempelan pintu tiap ruang']], _pilih.jenis), 1),
        bawah: '<div class="sirfal-card p-5" id="uj-susun"></div>',
        lembar: function () { return _pilih.jenis === 'pintu' ? _s.isi.ruang.map(function (r) { return function (k) { DOK.pintu(k, r); }; }) : [DOK.rekapRuang]; }
      });
      ikat(['jenis'], g);
      function isi() {
        var e = document.getElementById('uj-susun'), tanpa = isiRuang(''), a = _pilih.lihat === 'tanpa' ? tanpa : isiRuang(_pilih.lihat), r = ruang(_pilih.lihat);
        e.innerHTML = '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end mb-3">' + kolom('uj-lihat', 'Lihat isi ruang', pilihan('uj-lihat', _s.isi.ruang.map(function (x) { return [x.id, x.nama + ' (' + isiRuang(x.id).length + '/' + x.kap + ')']; }).concat(tanpa.length ? [['tanpa', 'Belum punya ruang (' + tanpa.length + ')']] : []), _pilih.lihat)) + '<button type="button" id="uj-simpan" class="btn-pill btn-primary text-xs justify-center"' + (_kotor ? '' : ' disabled') + '>' + ikon('save') + 'Simpan Pemindahan</button></div>' +
          (r && a.length > r.kap ? '<p class="text-xs rounded-xl bg-warning-bg text-amber-900 p-3 mb-2">Isi ruang ini melebihi kapasitas ' + r.kap + '.</p>' : '') +
          (a.map(function (p) { var s = siswa(p.id); return '<div class="flex items-center gap-3 py-2 border-t border-slate-200 dark:border-white/10"><div class="flex-1 min-w-0"><p class="text-sm font-semibold break-words">' + esc(s.nama) + '</p><p class="text-xs text-slate-500">' + esc(p.no + ' • ' + p.k) + '</p></div><select data-pindah="' + esc(p.id) + '" aria-label="Pindahkan ' + esc(s.nama) + ' ke ruang" class="rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-xs max-w-[46%]">' + (p.r ? '' : '<option value="">Pilih ruang</option>') + _s.isi.ruang.map(function (x) { return '<option value="' + x.id + '"' + (x.id === p.r ? ' selected' : '') + '>' + esc(x.nama) + '</option>'; }).join('') + '</select></div>'; }).join('') || '<p class="text-sm text-slate-500 py-3">Ruang ini masih kosong.</p>');
        document.getElementById('uj-lihat').onchange = function () { _pilih.lihat = this.value; isi(); };
        e.querySelectorAll('[data-pindah]').forEach(function (b) { b.onchange = function () { _s.isi.peserta.filter(function (p) { return p.id === b.getAttribute('data-pindah'); })[0].r = b.value; _kotor = true; if (_pilih.lihat === 'tanpa' && !isiRuang('').length) _pilih.lihat = b.value; isi(); g(); }; });
        document.getElementById('uj-simpan').onclick = async function () { this.disabled = true; await simpan('Pemindahan ruang tersimpan.'); if (document.body.contains(e)) isi(); };
      }
      isi();
    },
    berita_acara: function (el) {
      var g = dokumen(el, { judul: 'Berita Acara', nama: 'berita-acara', kendali: kolom('uj-sesi', 'Jadwal', pilihan('uj-sesi', opsiSesi(), _pilih.sesi)) + kolom('uj-ruang', 'Ruang', pilihan('uj-ruang', opsiRuang(), _pilih.ruang)) + catatanJadwal(), lembar: function () { return pasanganSesi().map(function (x) { return function (k) { DOK.beritaAcara(k, x[0], x[1]); }; }); } });
      ikat(['sesi', 'ruang'], g);
    },
    hadir_peserta: function (el) {
      var g = dokumen(el, { judul: 'Daftar Hadir Peserta', nama: 'daftar-hadir-peserta', kendali: kolom('uj-sesi', 'Jadwal', pilihan('uj-sesi', opsiSesi(), _pilih.sesi)) + kolom('uj-ruang', 'Ruang', pilihan('uj-ruang', opsiRuang(), _pilih.ruang)) + catatanJadwal(), lembar: function () { return pasanganSesi().map(function (x) { return function (k) { DOK.hadirPeserta(k, x[0], x[1]); }; }); } });
      ikat(['sesi', 'ruang'], g);
    },
    peserta: function (el) {
      var g = dokumen(el, {
        judul: 'Daftar Peserta', nama: 'daftar-peserta', kendali: kolom('uj-per', 'Dikelompokkan', pilihan('uj-per', [['ruang', 'Per ruang'], ['kelas', 'Per kelas']], _pilih.per)) + '<div id="uj-saring"></div>',
        lembar: function () {
          if (_pilih.per === 'kelas') return kelasPeserta().filter(function (c) { return !_pilih.kelas || c === _pilih.kelas; }).map(function (c) { var a = _s.isi.peserta.filter(function (p) { return p.k === c; }); return function (k) { DOK.peserta(k, 'Kelas ' + c.replace(/^kelas\s+/i, ''), a, false); }; });
          return ruangTerpilih().map(function (r) { return function (k) { DOK.peserta(k, r.nama, isiRuang(r.id), true); }; });
        }, kosong: 'Belum ada peserta yang mendapat ruang.'
      });
      function saring() { document.getElementById('uj-saring').innerHTML = _pilih.per === 'kelas' ? kolom('uj-kelas', 'Kelas', pilihan('uj-kelas', [['', 'Semua kelas']].concat(kelasPeserta().map(function (c) { return [c, c]; })), _pilih.kelas)) : kolom('uj-ruang', 'Ruang', pilihan('uj-ruang', opsiRuang(), _pilih.ruang)); ikat(['kelas', 'ruang'], g); }
      saring(); ikat(['per'], function () { saring(); g(); });
    },
    hadir_pengawas: function (el) {
      if (!_s.isi.jadwal.length) { kosong(el, 'Jadwal belum diisi. Pengawas dipasang per jadwal dan ruang, jadi isi jadwalnya dulu.', 'jadwal', 'Buka Jadwal'); return; }
      var hr = []; sesiUrut().forEach(function (j) { if (hr.indexOf(j.tgl) === -1) hr.push(j.tgl); });
      if (!_s.isi.jadwal.some(function (j) { return j.id === _pilih.sesiP; })) _pilih.sesiP = sesiUrut()[0].id;
      var g = dokumen(el, {
        judul: 'Daftar Hadir Pengawas Ruang', nama: 'daftar-hadir-pengawas', kendali: kolom('uj-tgl', 'Hari', pilihan('uj-tgl', [['', 'Semua hari']].concat(hr.map(function (t) { return [t, hari(t) + ', ' + tgl(t)]; })), _pilih.tgl), 1), bawah: '<div class="sirfal-card p-5" id="uj-awas"></div>',
        lembar: function () { return hr.filter(function (t) { return !_pilih.tgl || t === _pilih.tgl; }).map(function (t) { return function (k) { DOK.hadirPengawas(k, t, sesiUrut().filter(function (j) { return j.tgl === t; })); }; }); }
      });
      ikat(['tgl'], g);
      function bareng(a, b) { return a.id !== b.id && a.tgl === b.tgl && (a.m || '00:00') < (b.s || '99:99') && (b.m || '00:00') < (a.s || '99:99'); }
      function sibuk(j, gid, rid, slot) {   // guru sudah bertugas di ruang/jadwal lain pada waktu yang sama
        var out = ''; _s.isi.jadwal.forEach(function (x) { if (x.id !== j.id && !bareng(j, x)) return; var P = _s.isi.pengawas[x.id] || {}; Object.keys(P).forEach(function (r) { P[r].forEach(function (z, n) { if (z !== gid || (x.id === j.id && r === rid && n === slot) || (x.id !== j.id && r === rid)) return; out = (ruang(r) || {}).nama || 'ruang lain'; }); }); }); return out;
      }
      function ruangJ(j) { return _s.isi.ruang.filter(function (r) { return isiRuang(r.id).some(function (p) { return untukPeserta(j, p); }); }); }
      function isi() {
        var e = document.getElementById('uj-awas'), j = _s.isi.jadwal.filter(function (x) { return x.id === _pilih.sesiP; })[0], P = _s.isi.pengawas[j.id] || {};
        var pil = function (r, n) { var v = (P[r.id] || [])[n] || '', b = v && sibuk(j, v, r.id, n); return '<div class="min-w-0"><select data-pw="' + r.id + '" data-n="' + n + '" aria-label="Pengawas ' + (n + 1) + ' ' + esc(r.nama) + '" class="' + INPUT + '"><option value="">' + (n ? 'Pengawas 2 (boleh kosong)' : 'Pilih pengawas 1') + '</option>' + _d.guru.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === v ? ' selected' : '') + '>' + esc(x.nama) + '</option>'; }).join('') + '</select>' + (b ? '<p class="text-xs font-semibold text-amber-700 dark:text-amber-400 mt-1">Bentrok dengan ' + esc(b) + ' pada waktu yang sama.</p>' : '') + '</div>'; };
        e.innerHTML = '<h3 class="' + H3 + ' mb-3">Atur pengawas (dari Data Guru & Staf)</h3>' + kolom('uj-sesiP', 'Jadwal', pilihan('uj-sesiP', opsiSesi().slice(1, -1), _pilih.sesiP)) + '<div class="mt-3">' + ruangJ(j).map(function (r) { return '<div class="py-3 border-t border-slate-200 dark:border-white/10"><p class="text-sm font-bold mb-2">' + esc(r.nama) + '</p><div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' + pil(r, 0) + pil(r, 1) + '</div></div>'; }).join('') + '</div>' +
          '<div class="flex flex-wrap gap-2 mt-3"><button type="button" id="uj-auto1" class="btn-pill btn-outline text-xs">' + ikon('auto_awesome') + 'Isi otomatis, 1 per ruang</button><button type="button" id="uj-auto2" class="btn-pill btn-outline text-xs">2 per ruang</button><button type="button" id="uj-simpan" class="btn-pill btn-primary text-xs"' + (_kotor ? '' : ' disabled') + '>' + ikon('save') + 'Simpan Pengawas</button></div><p class="text-xs text-slate-500 mt-2">Isi otomatis membagi tugas merata untuk semua jadwal dan menghindari bentrok. Hasilnya bisa diganti satu per satu.</p>';
        document.getElementById('uj-sesiP').onchange = function () { _pilih.sesiP = this.value; isi(); };
        e.querySelectorAll('[data-pw]').forEach(function (b) { b.onchange = function () { var r = b.getAttribute('data-pw'), x = _s.isi.pengawas[j.id] = _s.isi.pengawas[j.id] || {}; x[r] = (x[r] || ['', '']).slice(); while (x[r].length < 2) x[r].push(''); x[r][Number(b.getAttribute('data-n'))] = b.value; _kotor = true; isi(); g(); }; });
        var auto = function (n) {
          return function () {
            if (Object.keys(_s.isi.pengawas).length && !confirm('Pengawas semua jadwal akan diisi ulang. Lanjutkan?')) return;
            var calon = _d.guru.filter(function (x) { return /guru|wali|waka|wakil|pembina|ustad|pendidik/i.test(x.jabatan) || x.mapel; }), beban = {}, kurang = 0; if (!calon.length) calon = _d.guru; _s.isi.pengawas = {};
            sesiUrut().forEach(function (q) { var x = _s.isi.pengawas[q.id] = {}; for (var i = 0; i < n; i++) ruangJ(q).forEach(function (r) { x[r.id] = x[r.id] || ['', '']; var c = calon.filter(function (y) { return !sibuk(q, y.id, r.id, i) && x[r.id].indexOf(y.id) === -1; }).sort(function (a, b) { return (beban[a.id] || 0) - (beban[b.id] || 0); })[0]; if (!c) { kurang++; return; } x[r.id][i] = c.id; beban[c.id] = (beban[c.id] || 0) + 1; }); });
            _kotor = true; isi(); g(); UI.toast(kurang ? kurang + ' tugas belum terisi karena jumlah guru kurang.' : 'Pengawas terisi. Klik Simpan Pengawas.', kurang ? 'error' : 'info');
          };
        };
        document.getElementById('uj-auto1').onclick = auto(1); document.getElementById('uj-auto2').onclick = auto(2);
        document.getElementById('uj-simpan').onclick = async function () { this.disabled = true; await simpan('Data pengawas tersimpan.'); if (document.body.contains(e)) isi(); };
      }
      isi();
    },
    kartu: function (el) {
      var list = function () { return _s.isi.peserta.filter(function (p) { return (!_pilih.kelas || p.k === _pilih.kelas) && (!_pilih.ruang || p.r === _pilih.ruang) && (!_pilih.siswa || p.id === _pilih.siswa); }); }, P = petak(), tanpa = _s.isi.peserta.filter(function (p) { return !siswa(p.id).foto; }).length;
      var g = dokumen(el, {
        judul: 'Kartu Peserta', nama: 'kartu-peserta', kendali: kolom('uj-kelas', 'Kelas', pilihan('uj-kelas', [['', 'Semua kelas']].concat(kelasPeserta().map(function (c) { return [c, c]; })), _pilih.kelas)) + kolom('uj-ruang', 'Ruang', pilihan('uj-ruang', opsiRuang(), _pilih.ruang)) + '<div class="sm:col-span-2" id="uj-w-siswa"></div>' +
          '<p class="sm:col-span-2 text-xs text-slate-500">Ukuran kartu ' + P.w + ' x ' + P.h + ' mm untuk plastik ID card A3 landscape, ' + P.n + ' kartu per lembar A4. Cetak dengan skala 100% (jangan "Fit to page"). Ukuran diubah di Pengaturan.' + (tanpa ? ' <b>' + tanpa + ' siswa belum punya foto profil</b>, kartunya diberi kotak foto kosong.' : '') + '</p>',
        lembar: function () { return lembarKartu(list(), kartuPeserta); }, foto: function (contoh) { return contoh ? list().slice(0, petak().n) : list(); }, kosong: 'Tidak ada peserta yang cocok dengan pilihan ini.'
      });
      function nama() { var s = _pilih.siswa; _pilih.siswa = ''; var L = list(); if (L.some(function (p) { return p.id === s; })) _pilih.siswa = s; document.getElementById('uj-w-siswa').innerHTML = kolom('uj-siswa', 'Siswa', pilihan('uj-siswa', [['', 'Semua (' + L.length + ' kartu)']].concat(L.map(function (p) { return [p.id, siswa(p.id).nama + ' (' + p.no + ')']; })), _pilih.siswa)); ikat(['siswa'], g); }
      nama(); ikat(['kelas', 'ruang'], function () { nama(); g(); });
    },
    tatib: function (el) {
      var T = _s.isi.tatib; T.peserta = T.peserta || TATIB_PESERTA; T.pengawas = T.pengawas || TATIB_PENGAWAS;
      var g = dokumen(el, {
        judul: 'Tata Tertib', nama: 'tata-tertib', kendali: kolom('uj-siapa', 'Yang dicetak', pilihan('uj-siapa', [['', 'Peserta dan pengawas'], ['peserta', 'Tata tertib peserta'], ['pengawas', 'Tata tertib pengawas']], _pilih.siapa), 1), contoh: 2,
        bawah: '<div class="sirfal-card p-5 flex flex-col gap-3">' + ['peserta', 'pengawas'].map(function (k) { return kolom('uj-t-' + k, 'Tata tertib ' + k + ' (satu butir per baris)', '<textarea id="uj-t-' + k + '" rows="12" maxlength="6000" class="' + INPUT + '">' + esc(T[k]) + '</textarea>'); }).join('') + '<button type="button" id="uj-simpan" class="btn-pill btn-primary text-xs self-start">' + ikon('save') + 'Simpan Tata Tertib</button></div>',
        lembar: function () { return ['peserta', 'pengawas'].filter(function (k) { return !_pilih.siapa || k === _pilih.siapa; }).map(function (x) { return function (k) { DOK.tatib(k, x); }; }); }
      });
      ikat(['siapa'], g); ['peserta', 'pengawas'].forEach(function (k) { document.getElementById('uj-t-' + k).oninput = function () { T[k] = this.value; _kotor = true; g(); }; });
      document.getElementById('uj-simpan').onclick = async function () { this.disabled = true; await simpan('Tata tertib tersimpan.'); this.disabled = false; };
    },
    jadwal: function (el) {
      var J = _s.isi.jadwal, kls = kelasPeserta(), P = petak();
      var g = dokumen(el, {
        judul: 'Jadwal Ujian/Ulangan', nama: 'jadwal', contoh: 1,
        kendali: kolom('uj-bentuk', 'Bentuk cetak', pilihan('uj-bentuk', [['kartu', 'Kartu ID card A3 landscape'], ['a4', 'Lembar A4 berkop']], _pilih.bentuk)) + kolom('uj-kelasJ', 'Untuk kelas', pilihan('uj-kelasJ', [['', 'Semua kelas (satu jadwal)'], ['tiap', 'Tiap kelas dibuatkan']].concat(kls.map(function (c) { return [c, c]; })), _pilih.kelasJ)) + '<div id="uj-w-jml" class="sm:col-span-2"></div>',
        lembar: function () {
          if (!J.some(function (j) { return j.tgl && j.mapel; })) return []; var K = _pilih.kelasJ === 'tiap' ? kls : [_pilih.kelasJ || ''];
          if (_pilih.bentuk === 'a4') return K.map(function (c) { return function (k) { DOK.jadwal(k, c); }; });
          var L = []; K.forEach(function (c) { var n = _pilih.jml === 'peserta' ? _s.isi.peserta.filter(function (p) { return !c || p.k === c; }).length : P.n; for (var i = 0; i < n; i++) L.push(c); }); return lembarKartu(L, kartuJadwal);
        }, kosong: 'Tambahkan jadwal dulu di panel Isi Jadwal.', bawah: '<div class="sirfal-card p-5" id="uj-jad"></div>'
      });
      function jml() { document.getElementById('uj-w-jml').innerHTML = _pilih.bentuk === 'a4' ? '' : kolom('uj-jml', 'Jumlah kartu', pilihan('uj-jml', [['lembar', 'Satu lembar penuh (' + P.n + ' kartu)'], ['peserta', 'Sebanyak peserta']], _pilih.jml)); ikat(['jml'], g); }
      jml(); ikat(['bentuk', 'kelasJ'], function () { jml(); g(); });
      function isi() {
        var e = document.getElementById('uj-jad');
        e.innerHTML = '<h3 class="' + H3 + ' mb-3">Isi jadwal</h3>' + J.map(function (j, i) {
          var f = function (k, t, l, x) { return '<div class="min-w-0"><label class="' + LABEL + '" for="uj-j' + i + k + '">' + l + '</label><input id="uj-j' + i + k + '" data-j="' + i + '" data-jk="' + k + '" type="' + t + '" value="' + esc(j[k]) + '" class="' + INPUT + '" ' + (x || '') + '></div>'; };
          return '<div class="border-t border-slate-200 dark:border-white/10 py-3"><div class="grid grid-cols-2 sm:grid-cols-4 gap-2"><div class="col-span-2 sm:col-span-2 grid grid-cols-1">' + f('mapel', 'text', 'Mata pelajaran', 'list="uj-dl-mapel" maxlength="100"') + '</div><div class="col-span-2 sm:col-span-2 grid grid-cols-1">' + f('tgl', 'date', 'Tanggal') + '</div>' + f('m', 'time', 'Mulai') + f('s', 'time', 'Selesai') +
            '<div class="col-span-2 flex items-end gap-2"><details class="flex-1 min-w-0 rounded-xl border border-slate-300 dark:border-white/10 px-3 py-2 text-sm"><summary class="cursor-pointer" data-sum="' + i + '">' + esc(j.untuk.length ? j.untuk.join(', ') : 'Semua kelas') + '</summary><div class="flex flex-wrap gap-x-4 gap-y-2 pt-2">' + (kls.map(function (c) { return '<label class="flex items-center gap-1.5 text-xs min-h-[28px]"><input type="checkbox" data-ju="' + i + '" value="' + esc(c) + '"' + (j.untuk.indexOf(c) > -1 ? ' checked' : '') + ' class="rounded border-slate-300 text-green-700">' + esc(c) + '</label>'; }).join('') || '<span class="text-xs text-slate-500">Kelas dipilih di Pengaturan.</span>') + '</div></details>' + hapusBtn('data-jh', i, 'Hapus jadwal ' + (j.mapel || i + 1)) + '</div></div></div>';
        }).join('') + '<datalist id="uj-dl-mapel">' + _d.mapel.map(function (m) { return '<option value="' + esc(m) + '"></option>'; }).join('') + '</datalist><div class="flex flex-wrap gap-2 mt-3"><button type="button" id="uj-j-tambah" class="btn-pill btn-outline text-xs">' + ikon('add') + 'Tambah jadwal</button><button type="button" id="uj-simpan" class="btn-pill btn-primary text-xs">' + ikon('save') + 'Simpan Jadwal</button></div>';
        e.querySelectorAll('[data-j]').forEach(function (b) { b.oninput = function () { J[Number(b.getAttribute('data-j'))][b.getAttribute('data-jk')] = b.value; _kotor = true; g(); }; });
        e.querySelectorAll('[data-ju]').forEach(function (b) { b.onchange = function () { var i = b.getAttribute('data-ju'), j = J[Number(i)]; j.untuk = Array.prototype.filter.call(e.querySelectorAll('[data-ju="' + i + '"]'), function (x) { return x.checked; }).map(function (x) { return x.value; }); if (j.untuk.length === kls.length) j.untuk = []; e.querySelector('[data-sum="' + i + '"]').textContent = j.untuk.length ? j.untuk.join(', ') : 'Semua kelas'; _kotor = true; g(); }; });
        e.querySelectorAll('[data-jh]').forEach(function (b) { b.onclick = function () { var j = J[Number(b.getAttribute('data-jh'))]; if (j.mapel && !confirm('Hapus jadwal ' + j.mapel + '?')) return; delete _s.isi.pengawas[j.id]; J.splice(J.indexOf(j), 1); _kotor = true; isi(); g(); }; });
        document.getElementById('uj-j-tambah').onclick = function () { var a = J[J.length - 1]; J.push({ id: idBaru(J, 'J'), tgl: a ? a.tgl : _s.TanggalMulai, m: a ? a.s || a.m : '07:30', s: a && a.m && a.s ? tambahJam(a.s, a.m, a.s) : '09:00', mapel: '', untuk: a ? a.untuk.slice() : [] }); _kotor = true; isi(); g(); document.getElementById('uj-j' + (J.length - 1) + 'mapel').focus(); };
        document.getElementById('uj-simpan').onclick = async function () {
          var x = J.filter(function (j) { return !j.mapel.trim() || !j.tgl; })[0]; if (x) { UI.toast('Lengkapi mata pelajaran dan tanggal di semua jadwal.', 'error'); return; }
          x = J.filter(function (j) { return j.m && j.s && j.s <= j.m; })[0]; if (x) { UI.toast('Jam selesai ' + x.mapel + ' harus setelah jam mulai.', 'error'); return; }
          this.disabled = true; J.sort(function (a, b) { return (a.tgl + a.m).localeCompare(b.tgl + b.m); }); await simpan('Jadwal tersimpan.'); if (document.body.contains(e)) isi();
        };
      }
      isi();
    }
  };
  function tambahJam(dari, m, s) { var n = function (v) { var p = v.split(':'); return Number(p[0]) * 60 + Number(p[1]); }, t = Math.min(1439, n(dari) + Math.max(0, n(s) - n(m))); return ('0' + Math.floor(t / 60)).slice(-2) + ':' + ('0' + t % 60).slice(-2); }

  // v1.17.0: mesin kertas dipakai bersama menu TPG Guru
  global.UjianAdmView = { render: render, alat: { buatKertas: buatKertas, svg: svg } };
})(window);
