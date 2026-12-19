/**
 * kartu.js — Kartu Pelajar MAS Sirojul Athfal
 * - Editor desain halaman DEPAN & BELAKANG (ukuran ID card 8,6 × 5,4 cm)
 * - Data tersinkron dengan Data Siswa: NIS, NISN, Nama, Jenis Kelamin, Tempat & Tanggal Lahir, Foto
 * - QR berisi NIS, NISN, Nama, TTL + kode presensi bertanda tangan (sama dengan QR di Data Siswa)
 * - Tipografi: grid label/titik dua/nilai sejajar, pilihan jenis huruf & warna aksen
 * - Cetak sebagai JPG 300 dpi (1016 × 638 px), satuan per siswa, ZIP satu kelas, atau lembar A4
 */
(function (global) {
  'use strict';

  var W = 1016; // 8,6 cm @ 300 dpi
  var H = 638;  // 5,4 cm @ 300 dpi
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var _cfg = null;
  var _gambar = { latarDepan: '', latarBelakang: '', ttd: '' };
  var _imgCache = {};
  var _logo = null;

  var CONTOH = {
    SiswaID: 'SIS-CONTOH', NIS: '20260001', NISN: '0123456789', NamaLengkap: 'Muhammad Contoh Siswa', JenisKelamin: 'Laki-laki',
    TempatLahir: 'Bogor', TanggalLahir: '2010-01-17', NamaKelas: 'X-A', foto: '', qr: 'KARTU PELAJAR MAS SIROJUL ATHFAL\nNIS: 20260001\nNISN: 0123456789\nNama: Muhammad Contoh Siswa\nTTL: Bogor, 17 Januari 2010\nID: SRF2.SIS-CONTOH.contohqr00'
  };

  /* ---------- util gambar ---------- */
  // v1.6: foto siswa & QR tidak disimpan di cache (ratusan kartu = ratusan MB memori);
  // yang di-cache hanya gambar desain bersama (latar, tanda tangan, logo).
  function muatGambar(src, tanpaCache) {
    if (!src) return Promise.resolve(null);
    if (_imgCache[src]) return Promise.resolve(_imgCache[src]);
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { if (!tanpaCache) _imgCache[src] = img; resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }
  function logo() {
    if (_logo) return Promise.resolve(_logo);
    return muatGambar('img/logo.png').then(function (img) { _logo = img; return img; });
  }
  // v1.7: satu sumber QR untuk kartu, QR per siswa, dan QR massal (warna ikut desain kartu)
  function warnaQrValid(w) { return /^#[0-9A-Fa-f]{6}$/.test(String(w || '')) ? w : '#0F172A'; }
  async function qrUrl(teks, ukuran, warna, margin) {
    if (!teks || !(await MuatLib.qr())) return '';
    return global.QRCode.toDataURL(teks, { width: ukuran, margin: margin === undefined ? 1 : margin, errorCorrectionLevel: 'M', color: { dark: warnaQrValid(warna), light: '#FFFFFF' } }).catch(function () { return ''; });
  }
  function qrGambar(teks, ukuran, warna) {
    return qrUrl(teks, ukuran, warna).then(function (u) { return u ? muatGambar(u, true) : null; });
  }
  function tanggalIndo(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? parseInt(m[3], 10) + ' ' + BULAN[parseInt(m[2], 10) - 1] + ' ' + m[1] : String(iso || '');
  }
  function gambarCover(ctx, img, x, y, w, h) {
    var r = Math.max(w / img.width, h / img.height);
    var sw = w / r, sh = h / r;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  }
  function kotakBulat(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  /* ---------- tipografi ---------- */
  var FONT_LIST = ['Plus Jakarta Sans', 'Poppins', 'Montserrat', 'Inter', 'Lato', 'Roboto', 'Source Sans 3', 'Nunito Sans'];
  var _fontSiap = {};
  /** Muat font Google sekali, lalu tunggu sampai siap dipakai canvas */
  function siapkanFont(nama) {
    nama = FONT_LIST.indexOf(nama) > -1 ? nama : FONT_LIST[0];
    if (_fontSiap[nama]) return _fontSiap[nama];
    var id = 'font-kartu-' + nama.replace(/\s+/g, '-');
    if (!document.getElementById(id) && nama !== 'Plus Jakarta Sans') {
      var l = document.createElement('link');
      l.id = id; l.rel = 'stylesheet';
      var berat = nama === 'Lato' ? '400;700;900' : '400;500;600;700;800';
      l.href = 'https://fonts.googleapis.com/css2?family=' + nama.replace(/\s+/g, '+') + ':wght@' + berat + '&display=swap';
      document.head.appendChild(l);
    }
    _fontSiap[nama] = !document.fonts ? Promise.resolve(nama) : Promise.all(['400', '600', '700', '800'].map(function (w) {
      return document.fonts.load(w + ' 24px "' + nama + '"').catch(function () {});
    })).then(function () { return nama; });
    return _fontSiap[nama];
  }
  function f(berat, ukuran, nama) { return berat + ' ' + ukuran + 'px "' + (nama || FONT_LIST[0]) + '", "Plus Jakarta Sans", Arial, sans-serif'; }
  /** Tulis teks; perkecil huruf bila tidak muat */
  function teksMuat(ctx, teks, x, y, maxW, ukuran, berat, min, nama) {
    var s = ukuran;
    do {
      ctx.font = f(berat || '600', s, nama);
      if (ctx.measureText(teks).width <= maxW || s <= (min || 14)) break;
      s -= 1;
    } while (true);
    ctx.fillText(teks, x, y);
    return s;
  }
  /** Teks berspasi huruf (tracking) untuk judul kecil kapital */
  function teksSpasi(ctx, teks, x, y, spasi) {
    teks = String(teks || '');
    if ('letterSpacing' in ctx) { ctx.letterSpacing = spasi + 'px'; ctx.fillText(teks, x + (ctx.textAlign === 'center' ? spasi / 2 : 0), y); ctx.letterSpacing = '0px'; return; }
    var lebar = ctx.measureText(teks).width + spasi * Math.max(0, teks.length - 1);
    var rata = ctx.textAlign, cx = rata === 'center' ? x - lebar / 2 : x;
    ctx.textAlign = 'left';
    for (var i = 0; i < teks.length; i++) { ctx.fillText(teks[i], cx, y); cx += ctx.measureText(teks[i]).width + spasi; }
    ctx.textAlign = rata;
  }

  function bungkus(ctx, teks, maxW) {
    var baris = [];
    String(teks || '').split('\n').forEach(function (par) {
      var kata = par.split(' '), cur = '';
      kata.forEach(function (k) {
        var coba = cur ? cur + ' ' + k : k;
        if (ctx.measureText(coba).width > maxW && cur) { baris.push(cur); cur = k; } else cur = coba;
      });
      baris.push(cur);
    });
    return baris;
  }
  function latar(ctx, warna1, warna2, img) {
    if (img) { gambarCover(ctx, img, 0, 0, W, H); return; }
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, warna1); g.addColorStop(1, warna2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // ornamen lembut
    ctx.save(); ctx.globalAlpha = 0.08; ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(W - 90, 60, 220, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(60, H + 40, 200, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* ---------- gambar kartu ---------- */
  /*
   * Grid kartu depan (1016 × 638 px @300 dpi, margin 40 px):
   *  - Kepala 0–168: logo 108 px, judul kecil berspasi, nama madrasah, alamat
   *  - Garis aksen 4 px pada y=168
   *  - Foto 3×4 (180 × 240) di x=40, y=200
   *  - Data: kolom label rata kiri, titik dua sejajar, nilai; baris 44 px
   *  - QR 156 px di pojok kanan bawah, pita aksen 10 px di dasar kartu
   */
  async function gambarDepan(canvas, s, cfg, gbr) {
    var d = cfg.depan;
    var FN = await siapkanFont(d.font);
    var ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    var bg = await muatGambar(gbr.latarDepan);
    latar(ctx, d.warna1, d.warna2, bg);
    var aksen = d.warnaAksen || '#F5C518';
    var M = 40;

    // Kepala kartu
    var lg = d.tampilLogo ? await logo() : null;
    var xTeks = M;
    if (lg) {
      ctx.save(); ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
      kotakBulat(ctx, M, 30, 112, 112, 24); ctx.fill(); ctx.restore();
      var sk = Math.min(92 / lg.width, 92 / lg.height);
      ctx.drawImage(lg, M + 56 - lg.width * sk / 2, 86 - lg.height * sk / 2, lg.width * sk, lg.height * sk);
      xTeks = M + 112 + 26;
    }
    var lebarKepala = W - xTeks - M;
    ctx.fillStyle = aksen; ctx.font = f('700', 19, FN);
    teksSpasi(ctx, String(d.judul || '').toUpperCase(), xTeks, 60, 4);
    ctx.fillStyle = d.warnaTeks;
    teksMuat(ctx, d.namaSekolah, xTeks, 104, lebarKepala, 38, '800', 22, FN);
    ctx.save(); ctx.globalAlpha = 0.85;
    teksMuat(ctx, d.alamat, xTeks, 136, lebarKepala, 18, '500', 12, FN);
    ctx.restore();
    ctx.fillStyle = aksen; ctx.fillRect(M, 166, W - M * 2, 4);

    // Foto 3×4
    var fx = M, fy = 200, fw = 180, fh = 240;
    ctx.save(); ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = 'rgba(0,0,0,0.2)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    kotakBulat(ctx, fx - 5, fy - 5, fw + 10, fh + 10, 16); ctx.fill(); ctx.restore();
    var foto = await muatGambar(s.foto, true);
    ctx.save(); kotakBulat(ctx, fx, fy, fw, fh, 12); ctx.clip();
    if (foto) gambarCover(ctx, foto, fx, fy, fw, fh);
    else {
      ctx.fillStyle = '#E2E8F0'; ctx.fillRect(fx, fy, fw, fh);
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath(); ctx.arc(fx + fw / 2, fy + 92, 48, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(fx + fw / 2, fy + fh + 10, 84, 92, 0, Math.PI, 0); ctx.fill();
    }
    ctx.restore();
    // Kelas di bawah foto
    if (s.NamaKelas) {
      ctx.save(); ctx.fillStyle = aksen; kotakBulat(ctx, fx, fy + fh + 18, fw, 40, 20); ctx.fill(); ctx.restore();
      ctx.fillStyle = d.warna1; ctx.textAlign = 'center';
      teksMuat(ctx, 'KELAS ' + s.NamaKelas, fx + fw / 2, fy + fh + 45, fw - 20, 20, '800', 14, FN);
      ctx.textAlign = 'left';
    }

    // Data siswa: label | : | nilai (kolom sejajar)
    var tampilQR = d.tampilQR && s.qr;
    var qrUk = 168, qrX = W - M - qrUk, qrY = H - 26 - qrUk;
    var dx = fx + fw + 40;
    var baris = [
      ['Nama', s.NamaLengkap],
      ['NIS', s.NIS],
      ['NISN', s.NISN],
      ['Jenis Kelamin', s.JenisKelamin],
      ['Tempat Lahir', s.TempatLahir],
      ['Tanggal Lahir', tanggalIndo(s.TanggalLahir)]
    ];
    ctx.font = f('500', 20, FN);
    var lebarLabel = Math.max.apply(null, baris.map(function (b) { return ctx.measureText(b[0]).width; }));
    var xTitik = dx + lebarLabel + 14, xNilai = xTitik + 18;
    var y = 226, tinggiBaris = 42;
    baris.forEach(function (b, i) {
      var nama = i === 0;
      // Baris yang sejajar QR dibatasi agar tidak menabrak QR
      var batasKanan = (tampilQR && y > qrY - 30) ? qrX - 24 : W - M;
      ctx.fillStyle = d.warnaTeks;
      ctx.save(); ctx.globalAlpha = 0.8; ctx.font = f('500', 20, FN); ctx.fillText(b[0], dx, y); ctx.fillText(':', xTitik, y); ctx.restore();
      teksMuat(ctx, String(b[1] || '-'), xNilai, y, batasKanan - xNilai, nama ? 25 : 22, nama ? '800' : '700', 15, FN);
      if (nama) { ctx.save(); ctx.globalAlpha = 0.25; ctx.fillRect(dx, y + 15, (tampilQR ? qrX - 24 : W - M) - dx, 1.5); ctx.restore(); y += 10; }
      y += tinggiBaris;
    });

    // QR presensi
    if (tampilQR) {
      var q = await qrGambar(s.qr, 420, d.warnaQR);
      if (q) {
        ctx.save(); ctx.fillStyle = '#FFFFFF'; kotakBulat(ctx, qrX - 8, qrY - 8, qrUk + 16, qrUk + 16, 14); ctx.fill(); ctx.restore();
        ctx.drawImage(q, qrX, qrY, qrUk, qrUk);
        ctx.fillStyle = d.warnaTeks; ctx.textAlign = 'center'; ctx.font = f('700', 13, FN);
        teksSpasi(ctx, String(d.labelQR === undefined ? 'SCAN PRESENSI' : d.labelQR).toUpperCase(), qrX + qrUk / 2, qrY - 18, 2);
        ctx.textAlign = 'left';
      }
    }
    // Pita aksen dasar
    ctx.fillStyle = aksen; ctx.fillRect(0, H - 10, W, 10);
    return canvas;
  }

  async function gambarBelakang(canvas, s, cfg, gbr) {
    var b = cfg.belakang;
    var FN = await siapkanFont(b.font);
    var ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    var bg = await muatGambar(gbr.latarBelakang);
    latar(ctx, b.warna1, b.warna2, bg);
    var aksen = b.warnaAksen || '#14532D';
    var M = 48;

    // Logo samar di tengah sebagai watermark
    var lg = await logo();
    if (lg && !bg) { ctx.save(); ctx.globalAlpha = 0.06; ctx.drawImage(lg, W / 2 - 190, H / 2 - 170, 380, 380); ctx.restore(); }

    // Pita aksen atas + judul
    ctx.fillStyle = aksen; ctx.fillRect(0, 0, W, 10);
    ctx.fillStyle = aksen; ctx.textAlign = 'center'; ctx.font = f('800', 26, FN);
    teksSpasi(ctx, String(b.judul || '').toUpperCase(), W / 2, 64, 5);
    ctx.textAlign = 'left';
    ctx.fillRect(W / 2 - 40, 80, 80, 4);

    // Isi ketentuan: nomor menggantung (hanging indent) agar rapi
    var tampilQR = b.tampilQR && s.qr;
    ctx.fillStyle = b.warnaTeks;
    ctx.font = f('500', 20, FN);
    var y = 122, maxY = 388;
    String(b.isi || '').split('\n').forEach(function (par) {
      if (y > maxY) return;
      var m = par.match(/^\s*(\d+[.)]|[-•])\s+(.*)$/);
      var nomor = m ? m[1] : '', teks = m ? m[2] : par;
      var xIsi = nomor ? M + 34 : M;
      if (nomor) { ctx.save(); ctx.font = f('700', 20, FN); ctx.fillStyle = aksen; ctx.fillText(nomor, M, y); ctx.restore(); }
      bungkus(ctx, teks, W - M - xIsi).forEach(function (t) {
        if (y > maxY) return;
        ctx.fillText(t, xIsi, y); y += 29;
      });
      y += 4;
    });

    // Tanda tangan (kanan bawah, rata tengah blok)
    var tx = W - M - 150;
    ctx.textAlign = 'center';
    ctx.font = f('500', 18, FN);
    ctx.fillText(b.kotaTanggal || '', tx, 428);
    ctx.fillText(b.jabatanTtd || '', tx, 452);
    var ttd = await muatGambar(gbr.ttd);
    if (ttd) {
      var th = 86, tw = Math.min(250, ttd.width * th / ttd.height);
      ctx.drawImage(ttd, tx - tw / 2, 460, tw, th);
    }
    if (b.namaTtd) {
      teksMuat(ctx, b.namaTtd, tx, 572, 300, 20, '800', 14, FN);
      var lebarNama = Math.min(300, ctx.measureText(b.namaTtd).width);
      ctx.fillRect(tx - lebarNama / 2, 579, lebarNama, 2);
    }
    if (b.nipTtd) { ctx.font = f('500', 16, FN); ctx.fillText(b.nipTtd, tx, 602); }
    ctx.textAlign = 'left';

    // Kiri bawah: QR (opsional) & masa berlaku
    if (tampilQR) {
      var q = await qrGambar(s.qr, 360, (cfg.depan || {}).warnaQR);
      if (q) { ctx.save(); ctx.fillStyle = '#FFFFFF'; kotakBulat(ctx, M - 6, 430, 166, 166, 12); ctx.fill(); ctx.restore(); ctx.drawImage(q, M, 436, 154, 154); }
    }
    if (b.berlaku) {
      var bx = tampilQR ? M + 180 : M;
      ctx.font = f('700', 15, FN);
      var lb = ctx.measureText(b.berlaku).width + 32;
      ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = aksen; kotakBulat(ctx, bx, 568, lb, 36, 18); ctx.fill(); ctx.restore();
      ctx.fillStyle = aksen; ctx.fillText(b.berlaku, bx + 16, 592);
    }
    ctx.fillStyle = aksen; ctx.fillRect(0, H - 10, W, 10);
    return canvas;
  }

  function unduh(dataUrl, nama) {
    var a = document.createElement('a');
    a.href = dataUrl; a.download = nama;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function namaFile(s, sisi) {
    return (String(s.NIS || s.SiswaID) + '_' + String(s.NamaLengkap || '').replace(/[^A-Za-z0-9 ]+/g, '').trim().replace(/\s+/g, '_') + '_' + sisi + '.jpg');
  }
  async function jpgKartu(s, sisi) {
    var c = document.createElement('canvas');
    if (sisi === 'depan') await gambarDepan(c, s, _cfg, _gambar); else await gambarBelakang(c, s, _cfg, _gambar);
    return c.toDataURL('image/jpeg', 0.95);
  }

  async function muatSetting(force) {
    if (_cfg && !force) return;
    var res = await API.call('kartu.setting', {}, { force: true });
    if (!res || !res.success) throw new Error((res && res.message) || 'Gagal memuat desain kartu');
    _cfg = res.data.config;
    _gambar = res.data.gambar || { latarDepan: '', latarBelakang: '', ttd: '' };
  }

  /* ==========================================================================
   * EDITOR DESAIN KARTU (DEPAN & BELAKANG)
   * ========================================================================== */
  async function renderDesain(el) {
    el.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat desain kartu...</div>';
    try { await muatSetting(true); } catch (e) { el.innerHTML = '<div class="sirfal-card p-6 text-sm text-danger">' + UI.esc(e.message) + '</div>'; return; }
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
    var contoh = CONTOH;
    var siswaBoot = ((App.bootData && App.bootData.siswa) || []).filter(function (s) { return s.Status !== 'Nonaktif'; });
    var baru = { latarDepan: '', latarBelakang: '', ttd: '' };
    var d = _cfg.depan, b = _cfg.belakang;
    var inp = function (side, key, label, type) {
      var v = (side === 'depan' ? d : b)[key];
      if (type === 'color') return '<label class="text-[11px] font-semibold flex flex-col gap-1">' + label + '<input type="color" data-k="' + side + '.' + key + '" value="' + UI.esc(v) + '" class="w-full h-10 rounded-xl border-slate-300"></label>';
      if (type === 'check') return '<label class="text-xs font-semibold flex items-center gap-2"><input type="checkbox" data-k="' + side + '.' + key + '" ' + (v ? 'checked' : '') + ' class="rounded"> ' + label + '</label>';
      if (type === 'area') return '<label class="sm:col-span-3 text-[11px] font-semibold flex flex-col gap-1">' + label + '<textarea rows="5" data-k="' + side + '.' + key + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' + UI.esc(v) + '</textarea></label>';
      return '<label class="text-[11px] font-semibold flex flex-col gap-1 ' + (type === 'wide' ? 'sm:col-span-3' : '') + '">' + label + '<input data-k="' + side + '.' + key + '" value="' + UI.esc(v) + '" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm"></label>';
    };
    var pilihFont = function (side) {
      var v = (side === 'depan' ? d : b).font || FONT_LIST[0];
      return '<label class="sm:col-span-2 text-[11px] font-semibold flex flex-col gap-1">Jenis huruf<select data-k="' + side + '.font" class="rounded-xl border-slate-300 dark:bg-dark-surface-2 text-sm">' +
        FONT_LIST.map(function (n) { return '<option ' + (n === v ? 'selected' : '') + ' style="font-family:\'' + n + '\'">' + n + '</option>'; }).join('') + '</select></label>';
    };
    var unggah = function (id, label) {
      return '<div class="text-[11px] font-semibold flex flex-col gap-1">' + label +
        '<div class="flex gap-2 items-center"><input type="file" accept="image/*" id="' + id + '" class="text-xs w-full"><button type="button" data-hapus="' + id + '" class="px-2.5 py-1 rounded-full bg-danger-bg text-danger text-xs font-semibold shrink-0">Hapus</button></div></div>';
    };

    el.innerHTML =
      '<div class="grid grid-cols-1 xl:grid-cols-12 gap-5">' +
        '<div class="xl:col-span-5 flex flex-col gap-5">' +
          '<div class="sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Halaman Depan</h3>' +
            '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
              inp('depan', 'warna1', 'Warna latar 1', 'color') + inp('depan', 'warna2', 'Warna latar 2', 'color') + inp('depan', 'warnaTeks', 'Warna teks', 'color') +
              inp('depan', 'warnaAksen', 'Warna aksen (garis, judul)', 'color') + pilihFont('depan') +
              inp('depan', 'judul', 'Judul kartu', 'wide') + inp('depan', 'namaSekolah', 'Nama sekolah', 'wide') + inp('depan', 'alamat', 'Alamat', 'wide') +
            '</div>' +
            '<div class="flex flex-wrap gap-4">' + inp('depan', 'tampilLogo', 'Tampilkan logo', 'check') + inp('depan', 'tampilQR', 'QR presensi di depan', 'check') + '</div>' +
            '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' + inp('depan', 'warnaQR', 'Warna QR', 'color') + inp('depan', 'labelQR', 'Tulisan di atas QR') + '</div>' +
            '<p class="text-[11px] text-slate-500 -mt-1">Warna & tulisan QR juga dipakai di menu <b>QR Siswa</b> (QR seluruh siswa) dan tombol QR di Data Siswa. Pakai warna gelap agar mudah dipindai.</p>' +
            unggah('up-latar-depan', 'Gambar latar depan (opsional, menggantikan warna)') +
          '</div>' +
          '<div class="sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Halaman Belakang</h3>' +
            '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
              inp('belakang', 'warna1', 'Warna latar 1', 'color') + inp('belakang', 'warna2', 'Warna latar 2', 'color') + inp('belakang', 'warnaTeks', 'Warna teks', 'color') +
              inp('belakang', 'warnaAksen', 'Warna aksen', 'color') + pilihFont('belakang') +
              inp('belakang', 'judul', 'Judul', 'wide') + inp('belakang', 'isi', 'Isi / ketentuan kartu', 'area') +
              inp('belakang', 'kotaTanggal', 'Kota & tanggal terbit', 'wide') +
              inp('belakang', 'jabatanTtd', 'Jabatan penanda tangan', 'wide') + inp('belakang', 'namaTtd', 'Nama penanda tangan', 'wide') + inp('belakang', 'nipTtd', 'NIP / NIK penanda tangan', 'wide') +
              inp('belakang', 'berlaku', 'Masa berlaku', 'wide') +
            '</div>' +
            inp('belakang', 'tampilQR', 'QR presensi di belakang', 'check') +
            unggah('up-ttd', 'Gambar tanda tangan / stempel (PNG transparan)') +
            unggah('up-latar-belakang', 'Gambar latar belakang (opsional)') +
          '</div>' +
          '<button type="button" id="kartu-simpan" class="btn-pill btn-primary text-sm self-start"><span class="material-symbols-outlined text-base">save</span><span>Simpan Desain</span></button>' +
        '</div>' +
        '<div class="xl:col-span-7 flex flex-col gap-4">' +
          '<div class="sirfal-card p-5 flex flex-col gap-3 xl:sticky xl:top-24">' +
            '<div class="flex flex-wrap items-center justify-between gap-2"><h3 class="font-title font-bold text-base">Pratinjau (8,6 × 5,4 cm)</h3>' +
              '<select id="kartu-contoh" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-xs max-w-[220px]"><option value="">Data contoh</option>' +
                siswaBoot.map(function (s) { return '<option value="' + UI.esc(s.SiswaID) + '">' + UI.esc(s.NamaLengkap) + '</option>'; }).join('') + '</select></div>' +
            '<p class="text-[11px] text-slate-500">Depan</p><canvas id="pv-depan" class="w-full rounded-xl shadow border border-slate-200" style="aspect-ratio:86/54"></canvas>' +
            '<p class="text-[11px] text-slate-500">Belakang</p><canvas id="pv-belakang" class="w-full rounded-xl shadow border border-slate-200" style="aspect-ratio:86/54"></canvas>' +
            '<p class="text-[11px] text-slate-500">Hasil cetak JPG berukuran 1016 × 638 piksel (300 dpi) = 8,6 × 5,4 cm. Cetak dengan skala 100% / "ukuran sebenarnya".</p>' +
          '</div>' +
        '</div>' +
      '</div>';

    var gbrPreview = function () {
      return {
        latarDepan: baru.latarDepan === 'HAPUS' ? '' : (baru.latarDepan || _gambar.latarDepan),
        latarBelakang: baru.latarBelakang === 'HAPUS' ? '' : (baru.latarBelakang || _gambar.latarBelakang),
        ttd: baru.ttd === 'HAPUS' ? '' : (baru.ttd || _gambar.ttd)
      };
    };
    var jadwal = null;
    var gambarUlang = function () {
      clearTimeout(jadwal);
      jadwal = setTimeout(async function () {
        await gambarDepan(document.getElementById('pv-depan'), contoh, _cfg, gbrPreview());
        await gambarBelakang(document.getElementById('pv-belakang'), contoh, _cfg, gbrPreview());
      }, 120);
    };
    el.querySelectorAll('[data-k]').forEach(function (inpEl) {
      var ev = function () {
        var parts = inpEl.getAttribute('data-k').split('.');
        _cfg[parts[0]][parts[1]] = inpEl.type === 'checkbox' ? inpEl.checked : inpEl.value;
        gambarUlang();
      };
      inpEl.addEventListener('input', ev);
      inpEl.addEventListener('change', ev);
    });
    [['up-latar-depan', 'latarDepan', 1400], ['up-latar-belakang', 'latarBelakang', 1400], ['up-ttd', 'ttd', 700]].forEach(function (x) {
      document.getElementById(x[0]).onchange = async function (e) {
        var f = e.target.files[0]; if (!f) return;
        try {
          baru[x[1]] = x[1] === 'ttd' ? await bacaPngTransparan(f, x[2]) : await UI.readFileAsDataUrl(f, { maxSide: x[2] });
          gambarUlang();
        } catch (err) { UI.toast(err.message, 'error'); }
      };
    });
    el.querySelectorAll('[data-hapus]').forEach(function (btn) {
      btn.onclick = function () {
        var map = { 'up-latar-depan': 'latarDepan', 'up-latar-belakang': 'latarBelakang', 'up-ttd': 'ttd' };
        baru[map[btn.getAttribute('data-hapus')]] = 'HAPUS';
        document.getElementById(btn.getAttribute('data-hapus')).value = '';
        gambarUlang();
      };
    });
    document.getElementById('kartu-contoh').onchange = async function (e) {
      if (!e.target.value) { contoh = CONTOH; gambarUlang(); return; }
      var res = await API.call('kartu.data', { siswaIds: [e.target.value] });
      if (res.success && res.data[0]) { contoh = res.data[0]; gambarUlang(); } else UI.toast(res.message, 'error');
    };
    document.getElementById('kartu-simpan').onclick = async function () {
      var btn = this;
      await UI.withBusy(btn, async function () {
        var kirim = {};
        Object.keys(baru).forEach(function (k) { if (baru[k]) kirim[k] = baru[k]; });
        var res = await API.call('kartu.settingSave', { config: _cfg, gambar: kirim });
        UI.toast(res.success ? 'Desain kartu disimpan.' : res.message, res.success ? 'success' : 'error');
        if (res.success) { _cfg = res.data.config; _gambar = res.data.gambar; baru = { latarDepan: '', latarBelakang: '', ttd: '' }; }
      });
    };
    gambarUlang();
  }

  /** Tanda tangan dipertahankan sebagai PNG agar latar transparan tidak jadi hitam/putih */
  function bacaPngTransparan(file, maxSide) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onerror = function () { reject(new Error('Berkas gagal dibaca.')); };
      r.onload = function (ev) {
        var img = new Image();
        img.onload = function () {
          var sk = Math.min(1, maxSide / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.round(img.width * sk); c.height = Math.round(img.height * sk);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/png'));
        };
        img.onerror = function () { reject(new Error('Format gambar tidak didukung.')); };
        img.src = ev.target.result;
      };
      r.readAsDataURL(file);
    });
  }

  /* ==========================================================================
   * CETAK KARTU (JPG) — per siswa, ZIP satu kelas, atau lembar A4
   * ========================================================================== */
  var _kelasCetak = '';
  var PER_MUAT = 30;          // siswa per panggilan server (foto ikut dikirim)
  var TW = 340, TH = 213;     // ukuran pratinjau di layar (kartu asli 1016 × 638)
  async function renderCetak(el, pilihanAwal) {
    var kelas = (App.bootData && App.bootData.kelas) || [];
    var totalAktif = ((App.bootData && App.bootData.siswa) || []).filter(function (s) { return s.Status !== 'Nonaktif'; }).length;
    el.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-wrap items-end justify-between gap-3">' +
          '<div class="flex flex-wrap items-end gap-2">' +
            '<label class="text-[11px] font-semibold flex flex-col gap-1">Kelas<select id="ct-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm min-w-[200px]">' +
              '<option value="__semua" ' + (_kelasCetak === '__semua' ? 'selected' : '') + '>Semua kelas (' + totalAktif + ' siswa aktif)</option>' +
              kelas.map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '" ' + (_kelasCetak === k.KelasID ? 'selected' : '') + '>' + UI.esc(k.NamaKelas) + ' (' + (k.JumlahSiswa || 0) + ' siswa)</option>'; }).join('') +
            '</select></label>' +
            '<button type="button" id="ct-muat" class="btn-pill btn-primary text-xs">Muat Kartu</button>' +
          '</div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" id="ct-zip" disabled class="btn-pill btn-mint text-xs opacity-60"><span class="material-symbols-outlined text-base">folder_zip</span><span>Unduh Semua JPG (ZIP)</span></button>' +
            '<button type="button" id="ct-a4" disabled class="btn-pill btn-outline text-xs opacity-60"><span class="material-symbols-outlined text-base">print</span><span>Lembar A4 (JPG)</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="flex flex-col gap-1.5"><div id="ct-status" class="text-xs text-slate-500"></div>' +
          '<div id="ct-bar" class="hidden h-1.5 rounded-full bg-slate-100 dark:bg-dark-surface-3 overflow-hidden"><div class="h-full bg-light-primary dark:bg-dark-primary transition-all" style="width:0%"></div></div></div>' +
        '<div id="ct-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"></div>' +
      '</div>';

    var data = [];
    var grid = document.getElementById('ct-grid');
    var status = document.getElementById('ct-status');
    var bar = document.getElementById('ct-bar');
    var btnZip = document.getElementById('ct-zip');
    var btnA4 = document.getElementById('ct-a4');
    var btnMuat = document.getElementById('ct-muat');
    var sesi = 0;
    var pengamat = null;

    function kemajuan(n, total) {
      bar.classList.toggle('hidden', !total || n >= total);
      bar.firstChild.style.width = (total ? Math.round(n / total * 100) : 0) + '%';
    }
    function aturTombol(aktif) { [btnZip, btnA4].forEach(function (b) { b.disabled = !aktif; b.classList.toggle('opacity-60', !aktif); }); }

    // Pratinjau digambar hanya saat kartunya terlihat di layar (ratusan kartu tetap ringan)
    var antre = Promise.resolve();
    function gambarPratinjau(kanvas, siswa) {
      antre = antre.then(async function () {
        if (kanvas._sudah) return;
        kanvas._sudah = true;
        var besar = document.createElement('canvas');
        await gambarDepan(besar, siswa, _cfg, _gambar);
        kanvas.width = TW; kanvas.height = TH;
        var cx = kanvas.getContext('2d');
        cx.imageSmoothingQuality = 'high';
        cx.drawImage(besar, 0, 0, TW, TH);
        besar.width = besar.height = 0;
      }).catch(function () {});
      return antre;
    }

    function tambahKartu(siswa) {
      var kartu = document.createElement('div');
      kartu.className = 'sirfal-card p-3 flex flex-col gap-2';
      kartu.innerHTML = '<canvas width="' + TW + '" height="' + TH + '" class="w-full rounded-lg border border-slate-200 bg-slate-50" style="aspect-ratio:86/54"></canvas>' +
        '<div class="flex items-center justify-between gap-2"><p class="text-xs font-semibold truncate">' + UI.esc(siswa.NamaLengkap) + (siswa.foto ? '' : ' <span class="text-warning">(tanpa foto)</span>') + '</p>' +
        '<div class="flex gap-1 shrink-0"><button type="button" data-dl="depan" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-[11px] font-semibold">JPG Depan</button>' +
        '<button type="button" data-dl="belakang" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-[11px] font-semibold">JPG Belakang</button></div></div>';
      grid.appendChild(kartu);
      var kanvas = kartu.querySelector('canvas');
      kanvas._siswa = siswa;
      if (pengamat) pengamat.observe(kanvas); else gambarPratinjau(kanvas, siswa);
      kartu.querySelectorAll('[data-dl]').forEach(function (b) {
        b.onclick = async function () {
          var sisi = b.getAttribute('data-dl');
          unduh(await jpgKartu(siswa, sisi), namaFile(siswa, sisi));
        };
      });
    }

    async function muat(param) {
      var saya = ++sesi;
      data = [];
      grid.innerHTML = '';
      aturTombol(false);
      if (pengamat) pengamat.disconnect();
      pengamat = global.IntersectionObserver ? new IntersectionObserver(function (entri) {
        entri.forEach(function (en) { if (en.isIntersecting) { pengamat.unobserve(en.target); gambarPratinjau(en.target, en.target._siswa); } });
      }, { rootMargin: '400px' }) : null;
      status.textContent = 'Memuat desain kartu...';
      try { await muatSetting(); } catch (e) { status.textContent = e.message; return; }
      if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
      var ids = param.siswaIds;
      if (!ids) {
        var rid = await API.call('kartu.ids', { kelasId: param.kelasId || '' });
        if (!rid || !rid.success) { status.textContent = (rid && rid.message) || 'Gagal memuat daftar siswa.'; return; }
        ids = rid.data || [];
      }
      if (!ids.length) { status.textContent = 'Tidak ada siswa aktif di pilihan ini.'; return; }
      // Bertahap per 30 siswa: tidak ada batas jumlah total kartu
      for (var i = 0; i < ids.length; i += PER_MUAT) {
        if (saya !== sesi) return;
        status.textContent = 'Memuat data & foto siswa ' + Math.min(i + PER_MUAT, ids.length) + ' / ' + ids.length + '...';
        kemajuan(i, ids.length);
        var res = await API.call('kartu.data', { siswaIds: ids.slice(i, i + PER_MUAT) });
        if (saya !== sesi) return;
        if (!res || !res.success) { status.textContent = (res && res.message) || 'Gagal memuat.'; kemajuan(0, 0); break; }
        (res.data || []).forEach(function (s) { data.push(s); tambahKartu(s); });
      }
      kemajuan(0, 0);
      var tanpaFoto = data.filter(function (s) { return !s.foto; }).length;
      status.textContent = data.length + ' kartu siap' + (tanpaFoto ? ' (' + tanpaFoto + ' tanpa foto)' : '') + '. Tiap kartu dapat diunduh sebagai JPG depan & belakang.';
      aturTombol(data.length > 0);
    }

    btnMuat.onclick = function () {
      _kelasCetak = document.getElementById('ct-kelas').value;
      muat({ kelasId: _kelasCetak === '__semua' ? '' : _kelasCetak });
    };
    function namaPilihan() {
      if (_kelasCetak === '__semua') return 'Semua_Kelas';
      return ((kelas.filter(function (k) { return k.KelasID === _kelasCetak; })[0] || {}).NamaKelas || 'kelas').replace(/[^A-Za-z0-9-]+/g, '_');
    }
    function dataUrlKeBiner(u) { return u.split(',')[1]; }
    btnZip.onclick = async function () {
      if (!global.JSZip) await MuatLib.zip();
      if (!global.JSZip) { UI.toast('Library ZIP belum termuat. Periksa koneksi internet.', 'error'); return; }
      await UI.withBusy(btnZip, async function () {
        var zip = new global.JSZip();
        for (var i = 0; i < data.length; i++) {
          status.textContent = 'Menyiapkan JPG ' + (i + 1) + ' / ' + data.length + '...';
          kemajuan(i, data.length);
          var folder = data.length > 60 ? zip.folder(String(data[i].NamaKelas || 'Tanpa_Kelas').replace(/[^A-Za-z0-9-]+/g, '_')) : zip;
          folder.file(namaFile(data[i], 'depan'), dataUrlKeBiner(await jpgKartu(data[i], 'depan')), { base64: true });
          folder.file(namaFile(data[i], 'belakang'), dataUrlKeBiner(await jpgKartu(data[i], 'belakang')), { base64: true });
        }
        status.textContent = 'Mengemas ZIP...';
        var blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' }, function (m) { kemajuan(m.percent, 100); });
        kemajuan(0, 0);
        var url = URL.createObjectURL(blob);
        unduh(url, 'Kartu_Pelajar_' + namaPilihan() + '.zip');
        setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        status.textContent = data.length + ' kartu (' + (data.length * 2) + ' JPG) diunduh dalam ZIP' + (data.length > 60 ? ', dikelompokkan per kelas' : '') + '.';
      });
    };
    btnA4.onclick = async function () {
      await UI.withBusy(btnA4, async function () {
        // A4 300 dpi = 2480 × 3508 px; 2 kolom × 5 baris = 10 kartu per lembar
        var per = 10, lembar = 0, totalLembar = Math.ceil(data.length / per);
        var zip = totalLembar > 1 && global.JSZip ? new global.JSZip() : null;
        for (var mulai = 0; mulai < data.length; mulai += per) {
          lembar++;
          status.textContent = 'Menyusun lembar A4 ' + lembar + ' / ' + totalLembar + '...';
          kemajuan(lembar - 1, totalLembar);
          for (var si = 0; si < 2; si++) {
            var sisi = si === 0 ? 'depan' : 'belakang';
            var c = document.createElement('canvas'); c.width = 2480; c.height = 3508;
            var ctx = c.getContext('2d'); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height);
            var mx = Math.round((2480 - 2 * W - 60) / 2), my = 180;
            var potong = data.slice(mulai, mulai + per);
            for (var i = 0; i < potong.length; i++) {
              var col = i % 2, row = Math.floor(i / 2);
              // Belakang dicerminkan kolomnya agar pas saat dicetak bolak-balik
              if (sisi === 'belakang') col = 1 - col;
              var kc = document.createElement('canvas');
              if (sisi === 'depan') await gambarDepan(kc, potong[i], _cfg, _gambar); else await gambarBelakang(kc, potong[i], _cfg, _gambar);
              var x = mx + col * (W + 60), y = my + row * (H + 40);
              ctx.drawImage(kc, x, y);
              kc.width = kc.height = 0;
              ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 2; ctx.strokeRect(x, y, W, H);
            }
            ctx.fillStyle = '#64748B'; ctx.font = '600 34px Arial'; ctx.fillText('Kartu Pelajar — ' + sisi.toUpperCase() + ' — lembar ' + lembar + ' dari ' + totalLembar + ' (cetak A4, skala 100%)', mx, 110);
            var nama = 'Kartu_Pelajar_A4_lembar' + ('00' + lembar).slice(-3) + '_' + sisi + '.jpg';
            var jpg = c.toDataURL('image/jpeg', 0.92);
            if (zip) zip.file(nama, dataUrlKeBiner(jpg), { base64: true }); else unduh(jpg, nama);
            c.width = c.height = 0;
          }
        }
        if (zip) {
          // Banyak lembar dikemas satu ZIP (peramban memblokir puluhan unduhan sekaligus)
          var blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
          var url = URL.createObjectURL(blob);
          unduh(url, 'Kartu_Pelajar_A4_' + namaPilihan() + '.zip');
          setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        }
        kemajuan(0, 0);
        status.textContent = lembar + ' lembar A4 (depan & belakang) diunduh' + (zip ? ' dalam satu ZIP' : '') + '.';
      });
    };
    if (pilihanAwal && pilihanAwal.length) muat({ siswaIds: pilihanAwal });
    else if (kelas.length) { if (!_kelasCetak) _kelasCetak = kelas[0].KelasID; document.getElementById('ct-kelas').value = _kelasCetak; }
  }

  /* ==========================================================================
   * v1.7 QR SELURUH SISWA — label QR mengikuti desain kartu pelajar
   * (warna latar, aksen, huruf, logo, nama madrasah, warna & tulisan QR).
   * Isi QR identik dengan QR di kartu: NIS, NISN, Nama, TTL + kode presensi.
   * ========================================================================== */
  var LW = 600, LH = 840; // label 5 × 7 cm @300 dpi

  async function gambarLabelQr(canvas, s, cfg) {
    var d = cfg.depan;
    var FN = await siapkanFont(d.font);
    canvas.width = LW; canvas.height = LH;
    var ctx = canvas.getContext('2d');
    ctx.textBaseline = 'alphabetic';
    var aksen = d.warnaAksen || '#F5C518';
    // Kartu putih berbingkai warna aksen desain
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, LW, LH);
    // Kepala: gradasi warna latar kartu depan + logo + nama madrasah
    var g = ctx.createLinearGradient(0, 0, LW, 190);
    g.addColorStop(0, d.warna1); g.addColorStop(1, d.warna2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, LW, 190);
    ctx.save(); ctx.globalAlpha = 0.08; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(LW - 40, 10, 150, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    var lg = d.tampilLogo ? await logo() : null;
    var xT = 32;
    if (lg) {
      ctx.save(); ctx.fillStyle = '#FFFFFF'; kotakBulat(ctx, 32, 34, 96, 96, 20); ctx.fill(); ctx.restore();
      var sk = Math.min(78 / lg.width, 78 / lg.height);
      ctx.drawImage(lg, 80 - lg.width * sk / 2, 82 - lg.height * sk / 2, lg.width * sk, lg.height * sk);
      xT = 150;
    }
    ctx.fillStyle = aksen; ctx.font = f('700', 17, FN); ctx.textAlign = 'left';
    teksSpasi(ctx, String(d.judul || 'KARTU PELAJAR').toUpperCase(), xT, 66, 3);
    ctx.fillStyle = d.warnaTeks;
    teksMuat(ctx, d.namaSekolah, xT, 104, LW - xT - 28, 30, '800', 18, FN);
    ctx.save(); ctx.globalAlpha = 0.85; teksMuat(ctx, d.alamat, xT, 134, LW - xT - 28, 16, '500', 11, FN); ctx.restore();
    ctx.fillStyle = aksen; ctx.fillRect(0, 186, LW, 6);
    // Tulisan & QR
    var lbl = String(d.labelQR === undefined ? 'SCAN PRESENSI' : d.labelQR).toUpperCase();
    var qy = lbl ? 262 : 232, qUk = 380, qx = (LW - qUk) / 2;
    if (lbl) { ctx.fillStyle = warnaQrValid(d.warnaQR); ctx.textAlign = 'center'; ctx.font = f('800', 20, FN); teksSpasi(ctx, lbl, LW / 2, 228, 3); }
    var q = await qrGambar(s.qr, 760, d.warnaQR);
    ctx.save(); ctx.strokeStyle = aksen; ctx.lineWidth = 4; kotakBulat(ctx, qx - 16, qy - 16, qUk + 32, qUk + 32, 22); ctx.stroke(); ctx.restore();
    if (q) ctx.drawImage(q, qx, qy, qUk, qUk);
    // Identitas
    ctx.textAlign = 'center'; ctx.fillStyle = '#0F172A';
    var yN = qy + qUk + 62;
    var nm = String(s.NamaLengkap || '-');
    ctx.font = f('800', 30, FN);
    var uk = 30; while (ctx.measureText(nm).width > LW - 56 && uk > 18) { uk--; ctx.font = f('800', uk, FN); }
    ctx.fillText(nm, LW / 2, yN);
    ctx.fillStyle = '#334155'; ctx.font = f('600', 20, FN);
    ctx.fillText('NIS ' + (s.NIS || '-') + '   •   NISN ' + (s.NISN || '-'), LW / 2, yN + 38);
    if (s.NamaKelas) {
      ctx.font = f('700', 18, FN);
      var tk = 'KELAS ' + String(s.NamaKelas).toUpperCase(), lb = ctx.measureText(tk).width + 36;
      ctx.save(); ctx.globalAlpha = 0.14; ctx.fillStyle = d.warna1; kotakBulat(ctx, (LW - lb) / 2, yN + 56, lb, 34, 17); ctx.fill(); ctx.restore();
      ctx.fillStyle = d.warna1; ctx.fillText(tk, LW / 2, yN + 79);
    }
    // Pita bawah: gradasi kartu + aksen
    ctx.fillStyle = g; ctx.fillRect(0, LH - 22, LW, 22);
    ctx.fillStyle = aksen; ctx.fillRect(0, LH - 26, LW, 4);
    ctx.textAlign = 'left';
    return canvas;
  }

  function namaFileQr(s, jenis) {
    return String(s.NIS || s.SiswaID) + '_' + String(s.NamaLengkap || '').replace(/[^A-Za-z0-9 ]+/g, '').trim().replace(/\s+/g, '_') + '_' + jenis + '.png';
  }
  async function labelQrUrl(s) {
    var c = document.createElement('canvas');
    await gambarLabelQr(c, s, _cfg);
    var u = c.toDataURL('image/png'); c.width = c.height = 0; return u;
  }
  /** Dipakai tombol QR di Data Siswa: QR & label memakai desain kartu terbaru */
  async function qrSiswa(s) {
    try { await muatSetting(); } catch (e) {}
    var d = (_cfg && _cfg.depan) || {};
    return { qr: await qrUrl(s.qr, 760, d.warnaQR, 2), label: _cfg ? await labelQrUrl(s) : '', labelQR: d.labelQR };
  }

  var _kelasQr = '__semua';
  async function renderQr(el) {
    var kelas = (App.bootData && App.bootData.kelas) || [];
    el.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-col gap-3">' +
          '<div class="flex flex-wrap items-end justify-between gap-3">' +
            '<div class="flex flex-wrap items-end gap-2">' +
              '<label class="text-[11px] font-semibold flex flex-col gap-1">Kelas<select id="qr-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm min-w-[200px]">' +
                '<option value="__semua">Semua kelas</option>' +
                kelas.map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '" ' + (_kelasQr === k.KelasID ? 'selected' : '') + '>' + UI.esc(k.NamaKelas) + ' (' + (k.JumlahSiswa || 0) + ' siswa)</option>'; }).join('') +
              '</select></label>' +
              '<label class="text-xs font-semibold flex items-center gap-2 pb-2"><input type="checkbox" id="qr-nonaktif" class="rounded"> Termasuk siswa nonaktif</label>' +
              '<button type="button" id="qr-muat" class="btn-pill btn-primary text-xs">Buat QR</button>' +
            '</div>' +
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" id="qr-zip-label" disabled class="btn-pill btn-mint text-xs opacity-60"><span class="material-symbols-outlined text-base">folder_zip</span><span>Label QR (ZIP)</span></button>' +
              '<button type="button" id="qr-zip-polos" disabled class="btn-pill btn-outline text-xs opacity-60"><span class="material-symbols-outlined text-base">qr_code_2</span><span>QR saja (ZIP)</span></button>' +
              '<button type="button" id="qr-pdf" disabled class="btn-pill btn-outline text-xs opacity-60"><span class="material-symbols-outlined text-base">print</span><span>Cetak A4 (PDF)</span></button>' +
              '<button type="button" id="qr-xlsx" disabled class="btn-pill btn-outline text-xs opacity-60"><span class="material-symbols-outlined text-base">table_view</span><span>Daftar (Excel)</span></button>' +
            '</div>' +
          '</div>' +
          '<p class="text-[11px] text-slate-500">QR ini <b>sama persis</b> dengan QR di kartu pelajar (NIS, NISN, Nama, TTL + kode presensi) dan otomatis mengikuti Data Siswa terbaru. ' +
            'Warna, huruf, logo, dan tulisan label mengikuti <b>Desain Kartu Pelajar</b>. Label 5 × 7 cm; PDF A4 berisi 16 label per halaman.</p>' +
        '</div>' +
        '<div class="flex flex-col gap-1.5"><div id="qr-status" class="text-xs text-slate-500"></div>' +
          '<div id="qr-bar" class="hidden h-1.5 rounded-full bg-slate-100 dark:bg-dark-surface-3 overflow-hidden"><div class="h-full bg-light-primary dark:bg-dark-primary transition-all" style="width:0%"></div></div></div>' +
        '<div id="qr-grid" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3"></div>' +
      '</div>';
    var grid = document.getElementById('qr-grid'), status = document.getElementById('qr-status'), bar = document.getElementById('qr-bar');
    var tombol = ['qr-zip-label', 'qr-zip-polos', 'qr-pdf', 'qr-xlsx'].map(function (id) { return document.getElementById(id); });
    var data = [], sesi = 0, pengamat = null, antre = Promise.resolve();
    function kemajuan(n, t) { bar.classList.toggle('hidden', !t || n >= t); bar.firstChild.style.width = (t ? Math.round(n / t * 100) : 0) + '%'; }
    function aturTombol(a) { tombol.forEach(function (b) { b.disabled = !a; b.classList.toggle('opacity-60', !a); }); }
    function namaPilihan() {
      if (_kelasQr === '__semua') return 'Semua_Kelas';
      return ((kelas.filter(function (k) { return k.KelasID === _kelasQr; })[0] || {}).NamaKelas || 'kelas').replace(/[^A-Za-z0-9-]+/g, '_');
    }
    function unduhBlob(blob, nama) { var u = URL.createObjectURL(blob); unduh(u, nama); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
    function gambarThumb(kanvas) {
      antre = antre.then(async function () {
        if (kanvas._sudah) return; kanvas._sudah = true;
        var besar = document.createElement('canvas');
        await gambarLabelQr(besar, kanvas._siswa, _cfg);
        kanvas.width = 240; kanvas.height = 336;
        var cx = kanvas.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(besar, 0, 0, 240, 336);
        besar.width = besar.height = 0;
      }).catch(function () {});
    }
    function tambah(s) {
      var el2 = document.createElement('div');
      el2.className = 'sirfal-card p-2 flex flex-col gap-1.5';
      el2.innerHTML = '<canvas width="240" height="336" class="w-full rounded-lg border border-slate-200 bg-slate-50" style="aspect-ratio:5/7"></canvas>' +
        '<p class="text-[11px] font-semibold truncate" title="' + UI.esc(s.NamaLengkap) + '">' + UI.esc(s.NamaLengkap) + (s.Status === 'Nonaktif' ? ' <span class="text-slate-400">(nonaktif)</span>' : '') + '</p>' +
        '<div class="flex gap-1"><button type="button" data-q="label" class="flex-1 px-2 py-1 rounded-full bg-mint-surface text-on-mint-surface text-[10px] font-semibold">Label PNG</button>' +
        '<button type="button" data-q="polos" class="flex-1 px-2 py-1 rounded-full bg-slate-100 text-slate-700 dark:bg-dark-surface-3 dark:text-slate-200 text-[10px] font-semibold">QR PNG</button></div>';
      grid.appendChild(el2);
      var kv = el2.querySelector('canvas'); kv._siswa = s;
      if (pengamat) pengamat.observe(kv); else gambarThumb(kv);
      el2.querySelector('[data-q="label"]').onclick = async function () { unduh(await labelQrUrl(s), namaFileQr(s, 'label_qr')); };
      el2.querySelector('[data-q="polos"]').onclick = async function () { unduh(await qrUrl(s.qr, 760, _cfg.depan.warnaQR, 2), namaFileQr(s, 'qr')); };
    }
    async function muat() {
      var saya = ++sesi;
      data = []; grid.innerHTML = ''; aturTombol(false);
      if (pengamat) pengamat.disconnect();
      pengamat = global.IntersectionObserver ? new IntersectionObserver(function (en) {
        en.forEach(function (x) { if (x.isIntersecting) { pengamat.unobserve(x.target); gambarThumb(x.target); } });
      }, { rootMargin: '400px' }) : null;
      status.textContent = 'Memuat desain kartu & data siswa...';
      try { await muatSetting(true); } catch (e) { status.textContent = e.message; return; }
      status.textContent = 'Memuat library QR...';
      if (!(await MuatLib.qr())) { status.textContent = 'Library QR gagal dimuat dari semua server (CDN). Periksa koneksi internet atau apakah jaringan sekolah memblokir cdn.jsdelivr.net / unpkg.com, lalu klik Buat QR lagi.'; return; }
      if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
      var res = await API.call('kartu.qr', { kelasId: _kelasQr === '__semua' ? '' : _kelasQr, termasukNonaktif: document.getElementById('qr-nonaktif').checked });
      if (saya !== sesi) return;
      if (!res || !res.success) { status.textContent = (res && res.message) || 'Gagal memuat data.'; return; }
      data = res.data || [];
      if (!data.length) { status.textContent = 'Tidak ada siswa pada pilihan ini.'; return; }
      data.forEach(tambah);
      status.textContent = data.length + ' QR siswa siap (sesuai desain kartu pelajar). Unduh per siswa atau sekaligus.';
      aturTombol(true);
    }
    document.getElementById('qr-muat').onclick = function () { _kelasQr = document.getElementById('qr-kelas').value; muat(); };
    async function zip(jenis, btn) {
      if (!global.JSZip) await MuatLib.zip();
      if (!global.JSZip) { UI.toast('Library ZIP belum termuat. Periksa koneksi internet.', 'error'); return; }
      await UI.withBusy(btn, async function () {
        var z = new global.JSZip();
        for (var i = 0; i < data.length; i++) {
          status.textContent = 'Menyiapkan ' + (jenis === 'label' ? 'label QR ' : 'QR ') + (i + 1) + ' / ' + data.length + '...';
          kemajuan(i, data.length);
          var s = data[i];
          var folder = _kelasQr === '__semua' ? z.folder(String(s.NamaKelas || 'Tanpa_Kelas').replace(/[^A-Za-z0-9-]+/g, '_')) : z;
          var u = jenis === 'label' ? await labelQrUrl(s) : await qrUrl(s.qr, 760, _cfg.depan.warnaQR, 2);
          folder.file(namaFileQr(s, jenis === 'label' ? 'label_qr' : 'qr'), u.split(',')[1], { base64: true });
        }
        status.textContent = 'Mengemas ZIP...';
        unduhBlob(await z.generateAsync({ type: 'blob', compression: 'STORE' }), (jenis === 'label' ? 'Label_QR_' : 'QR_Siswa_') + namaPilihan() + '.zip');
        kemajuan(0, 0);
        status.textContent = data.length + ' ' + (jenis === 'label' ? 'label QR' : 'QR') + ' diunduh dalam ZIP' + (_kelasQr === '__semua' ? ' (folder per kelas)' : '') + '.';
      });
    }
    tombol[0].onclick = function () { zip('label', tombol[0]); };
    tombol[1].onclick = function () { zip('polos', tombol[1]); };
    tombol[2].onclick = async function () {
      await MuatLib.pdf();
      var J = global.jspdf && global.jspdf.jsPDF;
      if (!J) { UI.toast('Library PDF belum termuat. Periksa koneksi internet.', 'error'); return; }
      await UI.withBusy(tombol[2], async function () {
        // A4 210 × 297 mm: 4 kolom × 4 baris label 45 × 63 mm (garis potong tipis)
        var doc = new J({ unit: 'mm', format: 'a4' });
        var lw = 45, lh = 63, gx = 4, gy = 5, x0 = (210 - (4 * lw + 3 * gx)) / 2, y0 = 16;
        var hal = Math.ceil(data.length / 16);
        for (var i = 0; i < data.length; i++) {
          var p = i % 16;
          if (i && p === 0) doc.addPage();
          if (p === 0) { doc.setFontSize(8); doc.setTextColor(100); doc.text('QR Siswa — ' + namaPilihan().replace(/_/g, ' ') + ' — halaman ' + (Math.floor(i / 16) + 1) + ' / ' + hal + ' (cetak skala 100%)', x0, 10); }
          status.textContent = 'Menyusun PDF ' + (i + 1) + ' / ' + data.length + '...';
          kemajuan(i, data.length);
          var c = document.createElement('canvas');
          await gambarLabelQr(c, data[i], _cfg);
          var x = x0 + (p % 4) * (lw + gx), y = y0 + Math.floor(p / 4) * (lh + gy);
          doc.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', x, y, lw, lh);
          c.width = c.height = 0;
          doc.setDrawColor(200); doc.setLineWidth(0.1); doc.rect(x, y, lw, lh);
        }
        doc.save('QR_Siswa_A4_' + namaPilihan() + '.pdf');
        kemajuan(0, 0);
        status.textContent = 'PDF ' + hal + ' halaman (' + data.length + ' label QR) diunduh.';
      });
    };
    tombol[3].onclick = function () {
      Exporter.exportExcel('qr-siswa-' + namaPilihan(), 'Daftar QR Siswa', data, [
        { key: 'NIS', label: 'NIS' }, { key: 'NISN', label: 'NISN' }, { key: 'NamaLengkap', label: 'Nama Lengkap' }, { key: 'NamaKelas', label: 'Kelas' },
        { key: 'Status', label: 'Status' }, { key: 'kodeQR', label: 'Kode Presensi (ID QR)' }, { key: 'qr', label: 'Isi QR' }
      ]);
    };
    document.getElementById('qr-kelas').value = kelas.some(function (k) { return k.KelasID === _kelasQr; }) ? _kelasQr : '__semua';
  }

  global.KartuView = { renderDesain: renderDesain, renderCetak: renderCetak, renderQr: renderQr, qrSiswa: qrSiswa };
})(window);
