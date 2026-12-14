/**
 * kartu.js — Kartu Pelajar MAS Sirojul Athfal
 * - Editor desain halaman DEPAN & BELAKANG (ukuran ID card 8,6 × 5,4 cm)
 * - Data tersinkron dengan Data Siswa: NIS, NISN, Nama, Jenis Kelamin, Tempat & Tanggal Lahir, Foto
 * - QR presensi bertanda tangan (dipindai di Kesiswaan → Presensi Siswa)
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
    TempatLahir: 'Bogor', TanggalLahir: '2010-01-17', NamaKelas: 'X-A', foto: '', qr: 'SRF1.SIS-CONTOH.contohqr00'
  };

  /* ---------- util gambar ---------- */
  function muatGambar(src) {
    if (!src) return Promise.resolve(null);
    if (_imgCache[src]) return Promise.resolve(_imgCache[src]);
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { _imgCache[src] = img; resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }
  function logo() {
    if (_logo) return Promise.resolve(_logo);
    return muatGambar('img/logo.png').then(function (img) { _logo = img; return img; });
  }
  function qrGambar(teks, ukuran) {
    if (!global.QRCode || !teks) return Promise.resolve(null);
    return global.QRCode.toDataURL(teks, { width: ukuran, margin: 1, errorCorrectionLevel: 'M' }).then(muatGambar).catch(function () { return null; });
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
  /** Tulis teks; perkecil huruf bila tidak muat */
  function teksMuat(ctx, teks, x, y, maxW, ukuran, berat, min) {
    var s = ukuran;
    do {
      ctx.font = (berat || '600') + ' ' + s + 'px "Plus Jakarta Sans", "Instrument Sans", Arial, sans-serif';
      if (ctx.measureText(teks).width <= maxW || s <= (min || 14)) break;
      s -= 1;
    } while (true);
    ctx.fillText(teks, x, y);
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
  async function gambarDepan(canvas, s, cfg, gbr) {
    var d = cfg.depan;
    var ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    var bg = await muatGambar(gbr.latarDepan);
    latar(ctx, d.warna1, d.warna2, bg);

    // Kepala kartu
    var lg = d.tampilLogo ? await logo() : null;
    var xTeks = 36;
    if (lg) {
      ctx.save(); ctx.fillStyle = '#FFFFFF'; kotakBulat(ctx, 30, 24, 118, 118, 22); ctx.fill(); ctx.restore();
      ctx.drawImage(lg, 36, 30, 106, 106);
      xTeks = 168;
    }
    ctx.fillStyle = d.warnaTeks; ctx.textBaseline = 'alphabetic';
    teksMuat(ctx, d.judul, xTeks, 64, W - xTeks - 30, 34, '800');
    teksMuat(ctx, d.namaSekolah, xTeks, 104, W - xTeks - 30, 30, '700');
    teksMuat(ctx, d.alamat, xTeks, 134, W - xTeks - 30, 19, '500', 12);
    ctx.save(); ctx.globalAlpha = 0.6; ctx.fillRect(30, 156, W - 60, 3); ctx.restore();

    // Foto 3×4
    var fx = 40, fy = 184, fw = 198, fh = 264;
    ctx.save(); ctx.fillStyle = '#FFFFFF'; kotakBulat(ctx, fx - 6, fy - 6, fw + 12, fh + 12, 16); ctx.fill(); ctx.restore();
    var foto = await muatGambar(s.foto);
    ctx.save(); kotakBulat(ctx, fx, fy, fw, fh, 12); ctx.clip();
    if (foto) gambarCover(ctx, foto, fx, fy, fw, fh);
    else {
      ctx.fillStyle = '#E2E8F0'; ctx.fillRect(fx, fy, fw, fh);
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath(); ctx.arc(fx + fw / 2, fy + 100, 52, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(fx + fw / 2, fy + fh + 10, 92, 100, 0, Math.PI, 0); ctx.fill();
    }
    ctx.restore();

    // Data siswa (sinkron dari Data Siswa)
    var tampilQR = d.tampilQR && s.qr;
    var dx = 272, lebarData = (tampilQR ? 790 : W - 36) - dx;
    var baris = [
      ['Nama', s.NamaLengkap],
      ['NIS', s.NIS],
      ['NISN', s.NISN],
      ['Jenis Kelamin', s.JenisKelamin],
      ['Tempat, Tgl. Lahir', [s.TempatLahir, tanggalIndo(s.TanggalLahir)].filter(Boolean).join(', ')]
    ];
    if (s.NamaKelas) baris.push(['Kelas', s.NamaKelas]);
    var y = 206, gap = Math.min(52, Math.floor(300 / baris.length));
    baris.forEach(function (b) {
      ctx.fillStyle = d.warnaTeks;
      ctx.save(); ctx.globalAlpha = 0.78;
      ctx.font = '600 17px "Instrument Sans", Arial, sans-serif';
      ctx.fillText(b[0].toUpperCase(), dx, y);
      ctx.restore();
      teksMuat(ctx, b[1] || '-', dx, y + 27, lebarData, b[0] === 'Nama' ? 28 : 24, b[0] === 'Nama' ? '800' : '700', 14);
      y += gap;
    });

    // QR presensi
    if (tampilQR) {
      var q = await qrGambar(s.qr, 360);
      if (q) {
        ctx.save(); ctx.fillStyle = '#FFFFFF'; kotakBulat(ctx, 806, 420, 182, 182, 14); ctx.fill(); ctx.restore();
        ctx.drawImage(q, 812, 426, 170, 170);
        ctx.fillStyle = d.warnaTeks; ctx.font = '700 15px "Instrument Sans", Arial, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('SCAN PRESENSI', 897, 412); ctx.textAlign = 'left';
      }
    }
    return canvas;
  }

  async function gambarBelakang(canvas, s, cfg, gbr) {
    var b = cfg.belakang;
    var ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    var bg = await muatGambar(gbr.latarBelakang);
    latar(ctx, b.warna1, b.warna2, bg);
    ctx.fillStyle = b.warnaTeks;

    // Logo samar di tengah sebagai watermark
    var lg = await logo();
    if (lg && !bg) { ctx.save(); ctx.globalAlpha = 0.07; ctx.drawImage(lg, W / 2 - 200, H / 2 - 200, 400, 400); ctx.restore(); }

    ctx.textAlign = 'center';
    teksMuat(ctx, b.judul, W / 2, 62, W - 80, 32, '800');
    ctx.textAlign = 'left';
    ctx.save(); ctx.globalAlpha = 0.5; ctx.fillRect(40, 80, W - 80, 2); ctx.restore();

    var tampilQR = b.tampilQR && s.qr;
    var isiLebar = W - 80;
    ctx.font = '500 21px "Instrument Sans", Arial, sans-serif';
    var baris = bungkus(ctx, b.isi, isiLebar);
    var y = 118;
    baris.slice(0, 9).forEach(function (t) { ctx.fillText(t, 40, y); y += 30; });

    // Tanda tangan (kanan bawah)
    var tx = W - 60;
    ctx.textAlign = 'right';
    ctx.font = '500 19px "Instrument Sans", Arial, sans-serif';
    ctx.fillText(b.kotaTanggal || '', tx, 420);
    ctx.fillText(b.jabatanTtd || '', tx, 446);
    var ttd = await muatGambar(gbr.ttd);
    if (ttd) {
      var th = 90, tw = Math.min(260, ttd.width * th / ttd.height);
      ctx.drawImage(ttd, tx - tw, 456, tw, th);
    }
    if (b.namaTtd) {
      ctx.font = '800 21px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(b.namaTtd, tx, 574);
      var lebarNama = ctx.measureText(b.namaTtd).width;
      ctx.fillRect(tx - lebarNama, 580, lebarNama, 2);
    }
    if (b.nipTtd) { ctx.font = '500 17px "Instrument Sans", Arial, sans-serif'; ctx.fillText(b.nipTtd, tx, 604); }
    ctx.textAlign = 'left';

    // Kiri bawah: QR (opsional) & masa berlaku
    if (tampilQR) {
      var q = await qrGambar(s.qr, 300);
      if (q) { ctx.save(); ctx.fillStyle = '#FFFFFF'; kotakBulat(ctx, 36, 440, 160, 160, 12); ctx.fill(); ctx.restore(); ctx.drawImage(q, 42, 446, 148, 148); }
    }
    ctx.font = '600 16px "Instrument Sans", Arial, sans-serif';
    ctx.fillText(b.berlaku || '', tampilQR ? 214 : 40, 600);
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
              inp('depan', 'judul', 'Judul kartu', 'wide') + inp('depan', 'namaSekolah', 'Nama sekolah', 'wide') + inp('depan', 'alamat', 'Alamat', 'wide') +
            '</div>' +
            '<div class="flex flex-wrap gap-4">' + inp('depan', 'tampilLogo', 'Tampilkan logo', 'check') + inp('depan', 'tampilQR', 'QR presensi di depan', 'check') + '</div>' +
            unggah('up-latar-depan', 'Gambar latar depan (opsional, menggantikan warna)') +
          '</div>' +
          '<div class="sirfal-card p-5 flex flex-col gap-3"><h3 class="font-title font-bold text-base">Halaman Belakang</h3>' +
            '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
              inp('belakang', 'warna1', 'Warna latar 1', 'color') + inp('belakang', 'warna2', 'Warna latar 2', 'color') + inp('belakang', 'warnaTeks', 'Warna teks', 'color') +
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
                siswaBoot.slice(0, 200).map(function (s) { return '<option value="' + UI.esc(s.SiswaID) + '">' + UI.esc(s.NamaLengkap) + '</option>'; }).join('') + '</select></div>' +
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
  async function renderCetak(el, pilihanAwal) {
    var kelas = (App.bootData && App.bootData.kelas) || [];
    el.innerHTML =
      '<div class="flex flex-col gap-5">' +
        '<div class="sirfal-card p-5 flex flex-wrap items-end justify-between gap-3">' +
          '<div class="flex flex-wrap items-end gap-2">' +
            '<label class="text-[11px] font-semibold flex flex-col gap-1">Kelas<select id="ct-kelas" class="rounded-full border-slate-300 dark:bg-dark-surface-2 text-sm min-w-[160px]">' +
              kelas.map(function (k) { return '<option value="' + UI.esc(k.KelasID) + '" ' + (_kelasCetak === k.KelasID ? 'selected' : '') + '>' + UI.esc(k.NamaKelas) + ' (' + (k.JumlahSiswa || 0) + ' siswa)</option>'; }).join('') +
            '</select></label>' +
            '<button type="button" id="ct-muat" class="btn-pill btn-primary text-xs">Muat Kartu</button>' +
          '</div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" id="ct-zip" disabled class="btn-pill btn-mint text-xs opacity-60"><span class="material-symbols-outlined text-base">folder_zip</span><span>Unduh Semua JPG (ZIP)</span></button>' +
            '<button type="button" id="ct-a4" disabled class="btn-pill btn-outline text-xs opacity-60"><span class="material-symbols-outlined text-base">print</span><span>Lembar A4 (JPG)</span></button>' +
          '</div>' +
        '</div>' +
        '<div id="ct-status" class="text-xs text-slate-500"></div>' +
        '<div id="ct-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"></div>' +
      '</div>';

    var data = [];
    var grid = document.getElementById('ct-grid');
    var status = document.getElementById('ct-status');
    var btnZip = document.getElementById('ct-zip');
    var btnA4 = document.getElementById('ct-a4');

    async function muat(param) {
      status.textContent = 'Memuat data & foto siswa...';
      grid.innerHTML = '';
      try { await muatSetting(); } catch (e) { status.textContent = e.message; return; }
      if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
      var res = await API.call('kartu.data', param);
      if (!res || !res.success) { status.textContent = (res && res.message) || 'Gagal memuat.'; return; }
      data = res.data || [];
      status.textContent = data.length + ' kartu siap. Tiap kartu dapat diunduh sebagai JPG depan & belakang.';
      [btnZip, btnA4].forEach(function (b) { b.disabled = !data.length; b.classList.toggle('opacity-60', !data.length); });
      for (var i = 0; i < data.length; i++) {
        var s = data[i];
        var kartu = document.createElement('div');
        kartu.className = 'sirfal-card p-3 flex flex-col gap-2';
        kartu.innerHTML = '<canvas class="w-full rounded-lg border border-slate-200" style="aspect-ratio:86/54"></canvas>' +
          '<div class="flex items-center justify-between gap-2"><p class="text-xs font-semibold truncate">' + UI.esc(s.NamaLengkap) + (s.foto ? '' : ' <span class="text-warning">(tanpa foto)</span>') + '</p>' +
          '<div class="flex gap-1 shrink-0"><button type="button" data-dl="depan" class="px-2.5 py-1 rounded-full bg-mint-surface text-on-mint-surface text-[11px] font-semibold">JPG Depan</button>' +
          '<button type="button" data-dl="belakang" class="px-2.5 py-1 rounded-full bg-info-bg text-info text-[11px] font-semibold">JPG Belakang</button></div></div>';
        grid.appendChild(kartu);
        await gambarDepan(kartu.querySelector('canvas'), s, _cfg, _gambar);
        (function (siswa, el2) {
          el2.querySelectorAll('[data-dl]').forEach(function (b) {
            b.onclick = async function () {
              var sisi = b.getAttribute('data-dl');
              unduh(await jpgKartu(siswa, sisi), namaFile(siswa, sisi));
            };
          });
        })(s, kartu);
      }
    }

    document.getElementById('ct-muat').onclick = function () {
      _kelasCetak = document.getElementById('ct-kelas').value;
      muat({ kelasId: _kelasCetak });
    };
    btnZip.onclick = async function () {
      if (!global.JSZip) { UI.toast('Library ZIP belum termuat. Periksa koneksi internet.', 'error'); return; }
      await UI.withBusy(btnZip, async function () {
        var zip = new global.JSZip();
        for (var i = 0; i < data.length; i++) {
          status.textContent = 'Menyiapkan JPG ' + (i + 1) + ' / ' + data.length + '...';
          zip.file(namaFile(data[i], 'depan'), (await jpgKartu(data[i], 'depan')).split(',')[1], { base64: true });
          zip.file(namaFile(data[i], 'belakang'), (await jpgKartu(data[i], 'belakang')).split(',')[1], { base64: true });
        }
        var blob = await zip.generateAsync({ type: 'blob' });
        var namaKelas = (kelas.filter(function (k) { return k.KelasID === _kelasCetak; })[0] || {}).NamaKelas || 'kelas';
        unduh(URL.createObjectURL(blob), 'Kartu_Pelajar_' + namaKelas.replace(/[^A-Za-z0-9-]+/g, '_') + '.zip');
        status.textContent = data.length + ' kartu (' + (data.length * 2) + ' JPG) diunduh dalam ZIP.';
      });
    };
    btnA4.onclick = async function () {
      await UI.withBusy(btnA4, async function () {
        // A4 300 dpi = 2480 × 3508 px; 2 kolom × 5 baris = 10 kartu per lembar
        var per = 10, lembar = 0;
        for (var mulai = 0; mulai < data.length; mulai += per) {
          lembar++;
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
              ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 2; ctx.strokeRect(x, y, W, H);
            }
            ctx.fillStyle = '#64748B'; ctx.font = '600 34px Arial'; ctx.fillText('Kartu Pelajar — ' + sisi.toUpperCase() + ' — lembar ' + lembar + ' (cetak A4, skala 100%)', mx, 110);
            unduh(c.toDataURL('image/jpeg', 0.92), 'Kartu_Pelajar_A4_lembar' + lembar + '_' + sisi + '.jpg');
          }
        }
        status.textContent = lembar + ' lembar A4 (depan & belakang) diunduh.';
      });
    };
    if (pilihanAwal && pilihanAwal.length) muat({ siswaIds: pilihanAwal });
    else if (kelas.length) { if (!_kelasCetak) _kelasCetak = kelas[0].KelasID; document.getElementById('ct-kelas').value = _kelasCetak; }
  }

  global.KartuView = { renderDesain: renderDesain, renderCetak: renderCetak };
})(window);
