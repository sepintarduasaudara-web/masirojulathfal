/**
 * administrasi.js — v1.19.0 Menu Administrasi: SK Guru, SK Yayasan, Surat Keluar, Surat Tugas, Surat Keterangan,
 * SK Saya (semua akun guru), dan kirim surat lewat WhatsApp
 * Isian di kiri, desain surat A4 di kanan. Pratinjau dan PDF digambar oleh mesin tata letak yang SAMA
 * (kelas Kertas), jadi pemenggalan baris & halaman di layar sama dengan hasil cetak.
 */
(function (global) {
  'use strict';
  var esc = function (s) { return UI.esc(s); };
  var INPUT = 'w-full rounded-xl border-slate-300 dark:border-white/10 dark:bg-dark-surface-2 text-sm';
  var LABEL = 'text-xs font-semibold block mb-1 text-slate-600 dark:text-slate-300';
  var HARI = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var JENIS = {
    sk_guru: { kode: 'SK_GURU', nama: 'SK Guru', ikon: 'workspace_premium' },
    sk_yayasan: { kode: 'SK_YAYASAN', nama: 'SK Yayasan', ikon: 'account_balance' },
    keluar: { kode: 'KELUAR', nama: 'Surat Keluar', ikon: 'outgoing_mail' },
    tugas: { kode: 'TUGAS', nama: 'Surat Tugas', ikon: 'assignment_ind' },
    keterangan: { kode: 'KETERANGAN', nama: 'Surat Keterangan', ikon: 'verified' }
  };
  var IKON_WA = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="#fff"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91A9.86 9.86 0 0 0 12.04 2zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24a8.2 8.2 0 0 1 5.83 2.42 8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23zm4.52-6.17c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.13-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.07-.1-.23-.16-.48-.28z"/></svg>';
  var BISA_WA = ['KELUAR', 'TUGAS', 'KETERANGAN'];
  var _d = null;        // data dari server untuk submenu aktif
  var _edit = null;     // { tab, id, no, f, templat, kotor } — bertahan bila halaman digambar ulang
  var _cari = '', _logo = '';
  var _gbr = {}, _gbrVersi = '';   // gambar tanda tangan & stempel: hanya di memori, tidak disimpan di browser
  var ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  function adalahSK(kode) { return kode === 'SK_GURU' || kode === 'SK_YAYASAN'; }
  function yayasan() { return _d.setelan.yayasan || { nama: 'Yayasan Zainiyyah Tamamiyyah', baris: '', alamat: '', ketua: '' }; }
  function polaNomor(pola, no, t) { t = String(t || ''); return String(pola || '').replace(/\{no\}/g, no).replace(/\{bln\}/g, t.slice(5, 7) || '..').replace(/\{bulan\}/g, ROMAWI[Number(t.slice(5, 7)) - 1] || '..').replace(/\{tahun\}/g, t.slice(0, 4)); }
  function samakan(v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

  function isoHariIni() { var d = new Date(), p = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function tgl(v) { return /^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? Exporter.tglPanjangId(String(v).slice(0, 10)) : String(v || ''); }
  function hariTgl(v) { var d = new Date(String(v).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? tgl(v) : HARI[d.getDay()] + ', ' + tgl(v); }
  function rentang(a, b) { return !a ? '' : (!b || a === b ? hariTgl(a) : hariTgl(a) + ' s.d. ' + hariTgl(b)); }
  function ttl(f) { return [f.TempatLahir, f.TanggalLahir ? tgl(f.TanggalLahir) : ''].filter(Boolean).join(', '); }
  function baris(v) { return String(v || '').split('\n').map(function (x) { return x.replace(/^\s*(?:[a-z0-9]{1,2}[.)]|[-•])\s+/i, '').trim(); }).filter(Boolean); }
  /** {nama}, {tugas}, dst. diganti isi formulir, sehingga teks bawaan ikut berubah saat data berubah */
  function isiKan(teks, f) {
    var m = {
      nama: f.Nama, tugas: f.Tugas, jabatan: f.Jabatan, tp: f.TahunPelajaran, mulai: tgl(f.Mulai), sampai: tgl(f.Selesai), keperluan: f.Keperluan,
      madrasah: _d.kop.nama, yayasan: yayasan().nama, kelas: String(f.Jabatan || '').replace(/^kelas\s+/i, ''), tujuan: f.SekolahTujuan
    };
    return String(teks || '').replace(/\{(\w+)\}/g, function (s, k) { return k in m ? (m[k] || '..........') : s; });
  }

  /* ====================================================================
   * 1. MESIN TATA LETAK: satu kali hitung → PDF (jsPDF) + pratinjau (SVG)
   * ==================================================================== */
  var KIRI = 25, KANAN = 190, BAWAH = 278, UK = 12;
  function bersih(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[\u02BB\u02BC\u02BF]/g, "'").split('').map(function (c) {
      return c.charCodeAt(0) < 256 || /[‘’“”–—•…]/.test(c) ? c : (c.normalize('NFD').charAt(0).charCodeAt(0) < 256 ? c.normalize('NFD').charAt(0) : '');
    }).join('');
  }
  function Kertas() { this.doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }); this.hal = [[]]; this.y = 20; }
  Kertas.prototype = {
    huruf: function (o) { this.doc.setFont('times', o.b ? (o.i ? 'bolditalic' : 'bold') : (o.i ? 'italic' : 'normal')); this.doc.setFontSize(o.uk || UK); },
    /** Lebar tanpa kerning, sama dengan cara jsPDF mencetak, supaya spasi tidak merapat */
    lebar: function (s, o) { this.huruf(o); return this.doc.getStringUnitWidth(s, { doKerning: false }) * (o.uk || UK) * 25.4 / 72; },
    op: function (x) { this.hal[this.hal.length - 1].push(x); },
    baru: function () { this.doc.addPage('a4', 'portrait'); this.hal.push([]); this.y = 24; },
    ruang: function (h) { if (this.y + h > BAWAH) this.baru(); },
    /** Satu potong teks di posisi tetap */
    tulis: function (s, x, y, o) {
      o = o || {}; s = bersih(s); if (!s) return 0;
      var w = this.lebar(s, o), c = o.warna || '#000000';
      x = o.rata === 'tengah' ? x - w / 2 : o.rata === 'kanan' ? x - w : x;
      this.doc.setTextColor(c); this.doc.text(s, x, y);
      this.op({ t: 't', s: s, x: x, y: y, w: w, uk: o.uk || UK, b: o.b, i: o.i, c: c });
      if (o.garis) this.garis(x, y + 0.9, x + w, y + 0.9, 0.3, c);
      return w;
    },
    garis: function (x1, y1, x2, y2, tebal, c) { this.doc.setDrawColor(c || '#000000'); this.doc.setLineWidth(tebal); this.doc.line(x1, y1, x2, y2); this.op({ t: 'l', a: [x1, y1, x2, y2], w: tebal, c: c || '#000000' }); },
    gambar: function (src, x, y, w, h, alias) { if (!src) return; try { this.doc.addImage(src, 'PNG', x, y, w, h, alias || 'logo', 'FAST'); this.op({ t: 'g', s: src, a: [x, y, w, h] }); } catch (e) {} },
    /** Paragraf rata kiri-kanan. **tebal** didukung; baris baru dihormati. */
    para: function (teks, o) {
      o = o || {};
      var x = o.x || KIRI, w = o.w || KANAN - x, uk = o.uk || UK, lh = uk * 0.3528 * (o.lh || 1.4), saya = this;
      String(teks || '').split('\n').forEach(function (par, ip) {
        var kata = [], tebal = !!o.b;
        bersih(par).split('**').forEach(function (seg, i) {
          if (i) tebal = !tebal;
          seg.split(/(\s+)/).forEach(function (k) {
            if (!k) return;
            if (/^\s+$/.test(k)) { if (kata.length) kata[kata.length - 1].sp = true; return; }
            // kata sangat panjang dipotong agar tidak keluar kertas
            while (saya.lebar(k, { b: tebal, i: o.i, uk: uk }) > w) { var n = k.length; while (n > 1 && saya.lebar(k.slice(0, n), { b: tebal, i: o.i, uk: uk }) > w) n--; kata.push({ s: k.slice(0, n), b: tebal, w: saya.lebar(k.slice(0, n), { b: tebal, i: o.i, uk: uk }), sp: true }); k = k.slice(n); }
            kata.push({ s: k, b: tebal, w: saya.lebar(k, { b: tebal, i: o.i, uk: uk }), sp: false });
          });
        });
        if (!kata.length) { if (ip) saya.y += lh * 0.6; return; }
        var spasi = saya.lebar(' ', { i: o.i, uk: uk }), brs = [[]], pj = o.masuk || 0;
        kata.forEach(function (k) {
          var ini = brs[brs.length - 1], sblm = ini[ini.length - 1], tambah = (sblm && sblm.sp ? spasi : 0) + k.w;
          if (ini.length && sblm.sp && pj + tambah > w + 0.01) { brs.push([k]); pj = k.w; } else { ini.push(k); pj += tambah; }
        });
        brs.forEach(function (b, i) {
          saya.ruang(lh);
          var masuk = i === 0 ? (o.masuk || 0) : 0, isi = b.reduce(function (a, k) { return a + k.w; }, 0), sela = b.filter(function (k, j) { return k.sp && j < b.length - 1; }).length;
          var jarak = !o.rata && i < brs.length - 1 && sela ? (w - masuk - isi) / sela : spasi, total = isi + sela * jarak;
          var cx = o.rata === 'tengah' ? x + (w - total) / 2 : x + masuk, by = saya.y + uk * 0.3528 * 0.8;
          b.forEach(function (k, j) { saya.tulis(k.s, cx, by, { uk: uk, b: k.b, i: o.i, warna: o.warna }); cx += k.w + (k.sp && j < b.length - 1 ? jarak : 0); });
          saya.y += lh;
        });
      });
      this.y += o.jarak === undefined ? 2 : o.jarak;
    },
    /** Label : isi (kolom titik dua sejajar) */
    pasangan: function (list, o) {
      o = o || {}; var x = o.x || KIRI, lb = o.label || 42, saya = this;
      list.forEach(function (p) {
        if (!p || !p[1]) return;
        saya.ruang(6); var y0 = saya.y, h0 = saya.hal.length;
        saya.tulis(p[0], x, y0 + UK * 0.3528 * 0.8); saya.tulis(':', x + lb, y0 + UK * 0.3528 * 0.8);
        saya.para(p[1], { x: x + lb + 3.5, rata: 'kiri', b: p[2], jarak: 0 });
        if (saya.hal.length === h0) saya.y = Math.max(saya.y, y0 + 5.9);
      });
      this.y += o.jarak === undefined ? 3 : o.jarak;
    },
    /** Butir bernomor dengan isi menjorok */
    butir: function (list, o) {
      o = o || {}; var x = o.x || KIRI, saya = this;
      list.forEach(function (s, i) {
        saya.ruang(6);
        if (o.nomor !== false && list.length > 1 || o.nomor) saya.tulis(o.huruf ? String.fromCharCode(97 + i % 26) + '.' : (i + 1) + '.', x, saya.y + UK * 0.3528 * 0.8);
        saya.para(s, { x: x + (list.length > 1 || o.nomor ? 6.5 : 0), jarak: 0.8 });
      });
      this.y += 1.5;
    },
    tabel: function (kolom, rows) {
      var x = KIRI, saya = this, P = 1.8, uk = 11, lh = 5;
      var pecah = function (s, w, b) { saya.huruf({ b: b, uk: uk }); return saya.doc.splitTextToSize(bersih(s) || ' ', w - 2 * P); };
      var gbr = function (sel, b) {
        var pc = sel.map(function (s, i) { return pecah(s, kolom[i].w, b); }), h = Math.max.apply(null, pc.map(function (p) { return p.length; })) * lh + 2.4;
        saya.ruang(h); var cx = x, y = saya.y;
        kolom.forEach(function (k, i) {
          pc[i].forEach(function (s, j) { saya.tulis(s, b || k.tengah ? cx + k.w / 2 : cx + P, y + 4.6 + j * lh, { uk: uk, b: b, rata: b || k.tengah ? 'tengah' : '' }); });
          saya.garis(cx, y, cx, y + h, 0.25); cx += k.w;
        });
        saya.garis(cx, y, cx, y + h, 0.25); saya.garis(x, y, cx, y, 0.25); saya.garis(x, y + h, cx, y + h, 0.25); saya.y += h;
      };
      gbr(kolom.map(function (k) { return k.l; }), true); rows.forEach(function (r) { gbr(r, false); }); this.y += 4;
    },
    svg: function () {
      return this.hal.map(function (ops, i, a) {
        return '<svg class="adm-kertas" viewBox="0 0 210 297" role="img" aria-label="Pratinjau halaman ' + (i + 1) + ' dari ' + a.length + '"><rect width="210" height="297" fill="#fff"/>' + ops.map(function (o) {
          if (o.t === 'l') return '<line x1="' + o.a[0] + '" y1="' + o.a[1] + '" x2="' + o.a[2] + '" y2="' + o.a[3] + '" stroke="' + o.c + '" stroke-width="' + o.w + '"/>';
          if (o.t === 'g') return '<image href="' + o.s + '" x="' + o.a[0] + '" y="' + o.a[1] + '" width="' + o.a[2] + '" height="' + o.a[3] + '"/>';
          return '<text x="' + o.x.toFixed(2) + '" y="' + o.y.toFixed(2) + '" font-size="' + (o.uk * 0.3528).toFixed(3) + '" fill="' + o.c + '"' + (o.b ? ' font-weight="700"' : '') + (o.i ? ' font-style="italic"' : '') + (o.s.length > 1 ? ' textLength="' + o.w.toFixed(2) + '" lengthAdjust="spacingAndGlyphs"' : '') + '>' + esc(o.s) + '</text>';
        }).join('') + '</svg>';
      }).join('');
    }
  };

  /* ====================================================================
   * 2. DESAIN: kop, tanda tangan, dan empat jenis surat
   * ==================================================================== */
  function kopYayasan(k) {
    var Y = yayasan(), X = 117, muat = function (t, uk, y) { while (uk > 8 && k.lebar(bersih(t), { b: true, uk: uk }) > 146) uk -= 0.5; k.tulis(t, X, y, { uk: uk, b: true, rata: 'tengah' }); };
    var g = _gbr.logo_yayasan, w = 23, h = 23, rasio = g ? g.w / g.h : 1;   // bawaan: logo aplikasi, lambang yayasan yang sama
    if (rasio > 1) h = w / rasio; else w = h * rasio;
    k.gambar(g ? g.src : _logo, 31.5 - w / 2, 21.5 - h / 2, w, h, 'logoy');
    muat(Y.nama.toUpperCase(), 17, 17); if (Y.baris) muat(Y.baris, 12, 23.2); if (Y.alamat) muat(Y.alamat, 12, 28.8);
    k.garis(18, 35, 192, 35, 1.1); k.garis(18, 36.4, 192, 36.4, 0.35); k.y = 43;
  }
  function kopSurat(k) {
    var K = _d.kop, st = _d.setelan, modern = st.gaya === 'modern', warna = st.gaya === 'klasik' ? '#000000' : '#0B5A2A';
    var x = modern ? 45 : 116, o = function (e) { return Object.assign({ rata: modern ? '' : 'tengah' }, e); }, y = 14;
    if (modern) k.garis(0, 1.5, 210, 1.5, 3, '#0B5A2A');
    if (st.barisAtas) { k.tulis(st.barisAtas.toUpperCase(), x, y, o({ uk: 12, b: true })); y += 6.4; } else y += 2;
    var nama = K.nama.toUpperCase(), uk = 18; while (uk > 12 && k.lebar(bersih(nama), { b: true, uk: uk }) > 142) uk--;
    k.tulis(nama, x, y + 1, o({ uk: uk, b: true, warna: warna })); y += 6.6;
    if (st.barisBawah) { k.tulis(st.barisBawah, x, y, o({ uk: 10, b: true })); y += 4.6; }
    k.huruf({ uk: 10 });
    k.doc.splitTextToSize(bersih(K.alamat), 145).slice(0, 2).forEach(function (s) { k.tulis(s, x, y, o({ uk: 10 })); y += 4.4; });
    var kontak = [K.telepon ? 'Telp. ' + K.telepon : '', K.email ? 'Email: ' + K.email : ''].filter(Boolean).join('   ');
    if (kontak) { k.tulis(kontak, x, y, o({ uk: 10 })); y += 4.4; }
    k.gambar(_logo, 19, 10 + Math.max(0, (y - 12 - 24) / 2), 23, 23);
    y = Math.max(y - 0.5, 36);
    if (st.gaya === 'klasik') { k.garis(18, y, 192, y, 1); k.garis(18, y + 1.2, 192, y + 1.2, 0.3); }
    else { k.garis(18, y, 192, y, 1.1, '#0B5A2A'); k.garis(18, y + 1.3, 192, y + 1.3, 0.5, '#D9A400'); }
    k.y = y + 8;
  }
  function judul(k, s, no) {
    k.tulis(s, 107.5, k.y + 4, { b: true, uk: 14, rata: 'tengah', garis: true }); k.y += 10;
    k.tulis('Nomor: ' + no, 107.5, k.y, { rata: 'tengah' }); k.y += 9;
  }
  /** Tanda tangan hanya dipasang bila nama penanda tangan sama dengan pemilik gambar */
  function gambarTtd(pihak, f) {
    var slot = (_d.gambar || {}).slot || {}, t = pihak === 'yayasan' ? 'ttd_yayasan' : 'ttd_kepala', c = 'stempel_' + pihak;
    var ambil = function (n) { return slot[n] && _gbr[n] ? Object.assign({ alias: n }, _gbr[n], slot[n]) : null; };
    return { ttd: f.PakaiTtd === 'Ya' && slot[t] && samakan(slot[t].nama) === samakan(f.TtdNama) ? ambil(t) : null, stempel: f.PakaiStempel === 'Ya' ? ambil(c) : null };
  }
  function infoTtd(tab, f) {
    var slot = (_d.gambar || {}).slot || {}, ya = tab === 'sk_yayasan', t = slot[ya ? 'ttd_yayasan' : 'ttd_kepala'], c = slot[ya ? 'stempel_yayasan' : 'stempel_madrasah'], p = [];
    if (f.PakaiTtd === 'Ya') { if (!t) p.push('Gambar tanda tangan belum tersedia untuk akun ini.'); else if (samakan(t.nama) !== samakan(f.TtdNama)) p.push('Tanda tangan tidak dipasang karena gambarnya milik ' + t.nama + ', berbeda dengan nama penanda tangan di surat ini.'); }
    if (f.PakaiStempel === 'Ya' && !c) p.push('Gambar stempel belum tersedia untuk akun ini.');
    if (p.length && (!t || !c)) p.push('Superadmin mengunggahnya lewat tombol "Tanda Tangan & Stempel" di halaman daftar surat.');
    return p.join(' ');
  }
  function tandaTangan(k, f, o) {
    o = o || {}; var X = 122, G = gambarTtd(o.yayasan ? 'yayasan' : 'madrasah', f), kedua = f.TtdKiriJabatan || f.TtdKiriNama;
    k.ruang(o.sk ? 52 : 46); k.y += 4; var y = k.y + 4, tempat = f.Tempat || _d.kop.tempat;
    if (o.sk) { k.tulis('Ditetapkan di', X, y); k.tulis(': ' + (tempat || '....................'), X + 26, y); y += 5.6; k.tulis('Pada tanggal', X, y); k.tulis(': ' + tgl(f.TanggalSurat), X + 26, y); y += 7; }
    else if (!o.tanpaTgl) { k.tulis((tempat ? tempat + ', ' : '') + tgl(f.TanggalSurat), X, y); y += 5.6; }
    var sisi = function (x, jab, nama, nip, bergambar) {
      k.huruf({}); var j = k.doc.splitTextToSize(bersih(jab || '') + (jab ? ',' : ''), 66); j.forEach(function (s, i) { k.tulis(s, x, y + i * 5.6); });
      var yn = y + (j.length - 1) * 5.6 + 27;
      if (bergambar) [[G.ttd, 22], [G.stempel, 1]].forEach(function (p) {
        var g = p[0]; if (!g) return; var w = g.lebar, h = w * g.h / g.w; if (h > 45) { w *= 45 / h; h = 45; }
        k.gambar(g.src, x + p[1] + g.dx - w / 2, yn - 12.5 + g.dy - h / 2, w, h, g.alias);
      });
      k.tulis(nama || '......................................', x, yn, { b: true, garis: !!nama }); if (nip) k.tulis('NUPTK/NIP. ' + nip, x, yn + 5.6, { uk: 11 });
      return yn + 8;
    };
    var a = sisi(X, f.TtdJabatan, f.TtdNama, f.TtdNip, true), b = kedua ? sisi(KIRI, f.TtdKiriJabatan, f.TtdKiriNama, f.TtdKiriNip) : 0;
    k.y = Math.max(a, b) + 2;
  }
  function tembusan(k, v) {
    var l = baris(v); if (!l.length) return;
    k.ruang(6 + Math.min(l.length, 3) * 5); k.tulis('Tembusan:', KIRI, k.y + 4, { uk: 10.5, garis: true }); k.y += 6;
    l.forEach(function (s, i) { k.para((i + 1) + '. ' + s, { uk: 10.5, jarak: 0, rata: 'kiri' }); });
  }

  var DESAIN = {
    SK_GURU: function (k, f, no, ya) {
      var tengah = function (s, o) { k.para(s, Object.assign({ rata: 'tengah', b: true, jarak: 0.5 }, o)); };
      var badan = ya ? yayasan().nama : f.Pejabat || '';
      if (ya) { k.tulis('KEPUTUSAN ' + badan.toUpperCase(), 107.5, k.y + 4, { b: true, uk: 13, rata: 'tengah', garis: true }); k.tulis('Nomor : ' + no, 107.5, k.y + 9.8, { rata: 'tengah' }); k.y += 14; }
      else { tengah('KEPUTUSAN ' + badan.toUpperCase(), { uk: 13 }); tengah('NOMOR: ' + no, { jarak: 3 }); }
      tengah('TENTANG', { jarak: 1.5 }); tengah(isiKan(f.Tentang, f).toUpperCase(), { x: 38, w: 139, jarak: 4 });
      tengah(String(f.Pejabat || '').toUpperCase() + ',', { jarak: 3 });
      var bagian = function (l, v, huruf) {
        var b = baris(isiKan(v, f)); if (!b.length) return;
        k.ruang(8); k.tulis(l, KIRI, k.y + UK * 0.3528 * 0.8); k.tulis(':', KIRI + 28, k.y + UK * 0.3528 * 0.8); k.butir(b, { x: KIRI + 31.5, huruf: huruf });
      };
      bagian('Menimbang', f.Menimbang, true); bagian('Mengingat', f.Mengingat); bagian('Memperhatikan', f.Memperhatikan);
      k.ruang(30); k.y += 1; tengah('MEMUTUSKAN:', { jarak: 2.5 });
      var KE = ['KESATU', 'KEDUA', 'KETIGA', 'KEEMPAT', 'KELIMA', 'KEENAM', 'KETUJUH', 'KEDELAPAN', 'KESEMBILAN', 'KESEPULUH'];
      k.tulis('Menetapkan', KIRI, k.y + UK * 0.3528 * 0.8); k.tulis(':', KIRI + 28, k.y + UK * 0.3528 * 0.8);
      k.para(('KEPUTUSAN ' + badan + ' TENTANG ' + isiKan(f.Tentang, f)).toUpperCase() + '.', { x: KIRI + 31.5, b: true, jarak: 2.5 });
      baris(isiKan(f.Diktum, f)).slice(0, 10).forEach(function (s, i) {
        k.ruang(12); k.tulis(KE[i], KIRI, k.y + UK * 0.3528 * 0.8); k.tulis(':', KIRI + 28, k.y + UK * 0.3528 * 0.8); k.para(s, { x: KIRI + 31.5, jarak: 1.5 });
        if (i === 0) k.pasangan([['Nama', f.Nama, true], ['Tempat, tanggal lahir', ttl(f)], ['NUPTK/NIP', f.NomorInduk], ['Jabatan', f.Jabatan], ['Tugas', f.Tugas], ['Tahun pelajaran', f.TahunPelajaran]], { x: KIRI + 31.5, label: 39, jarak: 2.5 });
      });
      tandaTangan(k, f, { sk: true, yayasan: ya }); tembusan(k, f.Tembusan);
    },
    KELUAR: function (k, f, no) {
      k.tulis((f.Tempat || _d.kop.tempat ? (f.Tempat || _d.kop.tempat) + ', ' : '') + tgl(f.TanggalSurat), KANAN, k.y + UK * 0.3528 * 0.8, { rata: 'kanan' });
      var w = k.y; k.pasangan([['Nomor', no], ['Lampiran', f.Lampiran || '-']], { label: 20, jarak: 0 }); k.y = Math.max(k.y, w + 11.8);
      k.pasangan([['Perihal', f.Perihal, true]], { label: 20, jarak: 5 });
      k.para('Yth. **' + String(f.Kepada || '').split('\n').join('**\n**') + '**', { rata: 'kiri', jarak: 0 });
      if (f.Alamat) k.para(f.Alamat, { rata: 'kiri', jarak: 5 }); else k.y += 5;
      if (f.Salam !== 'Tidak') k.para("Assalamu'alaikum Warahmatullahi Wabarakatuh", { i: true, rata: 'kiri', jarak: 2.5 });
      var isi = function (v) { isiKan(v, f).split(/\n\s*\n/).filter(function (s) { return s.trim(); }).forEach(function (s) { k.para(s.trim(), { masuk: 10, jarak: 2 }); }); };
      isi(f.Pembuka);
      if (f.AcaraMulai || f.AcaraWaktu || f.AcaraTempat || f.Acara) k.pasangan([['Hari, tanggal', rentang(f.AcaraMulai, f.AcaraSelesai)], ['Waktu', f.AcaraWaktu], ['Tempat', f.AcaraTempat], ['Acara', f.Acara]], { x: KIRI + 10, label: 28 });
      isi(f.Penutup);
      if (f.Salam !== 'Tidak') k.para("Wassalamu'alaikum Warahmatullahi Wabarakatuh", { i: true, rata: 'kiri', jarak: 1 });
      tandaTangan(k, f, { tanpaTgl: true }); tembusan(k, f.Tembusan); // tanggal sudah ada di kanan atas
    },
    TUGAS: function (k, f, no) {
      judul(k, 'SURAT TUGAS', no);
      if (f.Dasar) { k.para('Dasar:', { jarak: 0.5, rata: 'kiri' }); k.butir(baris(f.Dasar), { nomor: true }); }
      k.para('Yang bertanda tangan di bawah ini:', { jarak: 1.5 });
      k.pasangan([['Nama', f.TtdNama, true], ['NUPTK/NIP', f.TtdNip], ['Jabatan', f.TtdJabatan ? f.TtdJabatan + (/madrasah$/i.test(f.TtdJabatan) ? ' ' + _d.kop.nama : '') : '']], { x: KIRI + 6 });
      k.para('dengan ini menugaskan kepada:', { jarak: 2 });
      var o = f.Petugas || [];
      if (o.length === 1) k.pasangan([['Nama', o[0].Nama, true], ['NUPTK/NIS/NISN', o[0].Nomor], ['Jabatan', o[0].Jabatan]], { x: KIRI + 6 });
      else k.tabel([{ l: 'No.', w: 11, tengah: true }, { l: 'Nama', w: 65 }, { l: 'NUPTK/NIS/NISN', w: 45, tengah: true }, { l: 'Jabatan', w: 44 }], (o.length ? o : [{}, {}]).map(function (x, i) { return [String(i + 1), x.Nama || '', x.Nomor || '-', x.Jabatan || '']; }));
      k.para('untuk melaksanakan tugas sebagai berikut:', { jarak: 1.5 });
      k.pasangan([['Tugas', f.Tugas], ['Hari, tanggal', rentang(f.Mulai, f.Selesai)], ['Waktu', f.Waktu], ['Tempat', f.TempatTugas]], { x: KIRI + 6 });
      k.para(isiKan(f.Penutup, f)); tandaTangan(k, f); tembusan(k, f.Tembusan);
    },
    KETERANGAN: function (k, f, no) {
      judul(k, String(f.JudulSurat || 'SURAT KETERANGAN').toUpperCase(), no);
      k.para('Yang bertanda tangan di bawah ini:', { jarak: 1.5 });
      k.pasangan([['Nama', f.TtdNama, true], ['NUPTK/NIP', f.TtdNip], ['Jabatan', f.TtdJabatan], ['Unit kerja', _d.kop.nama]], { x: KIRI + 6 });
      k.para('dengan ini menerangkan bahwa:', { jarak: 1.5 });
      var sis = f.Tipe !== 'guru';
      k.pasangan([['Nama', f.Nama, true], ['Tempat, tanggal lahir', ttl(f)], [sis ? 'NIS/NISN' : 'NUPTK/NIP', f.NomorInduk], [sis ? 'Kelas' : 'Jabatan', sis ? String(f.Jabatan || '').replace(/^kelas\s+/i, '') : f.Jabatan], ['Nama orang tua/wali', sis ? f.NamaOrtu : ''], ['Alamat', f.Alamat]], { x: KIRI + 6, label: 44 });
      isiKan(f.Isi, f).split(/\n\s*\n/).filter(function (s) { return s.trim(); }).forEach(function (s) { k.para(s.trim(), { jarak: 2.5 }); });
      k.para(isiKan(f.Penutup, f)); tandaTangan(k, f); tembusan(k, f.Tembusan);
    }
  };
  DESAIN.SK_YAYASAN = function (k, f, no) { DESAIN.SK_GURU(k, f, no, true); };
  /** lanjut: teruskan ke dokumen yang sama (unduh banyak surat dalam satu PDF) */
  function susun(tab, f, no, lanjut) { var k = lanjut || new Kertas(); if (lanjut) k.baru(); (tab === 'sk_yayasan' ? kopYayasan : kopSurat)(k); DESAIN[JENIS[tab].kode](k, f, no); return k; }

  /* ====================================================================
   * 3. TEKS BAWAAN (semua dapat diedit di formulir)
   * ==================================================================== */
  var MENGINGAT = 'Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional;\nUndang-Undang Nomor 14 Tahun 2005 tentang Guru dan Dosen;\nPeraturan Pemerintah Nomor 74 Tahun 2008 tentang Guru sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 19 Tahun 2017;\nPeraturan Menteri Agama Nomor 90 Tahun 2013 tentang Penyelenggaraan Pendidikan Madrasah sebagaimana telah diubah terakhir dengan Peraturan Menteri Agama Nomor 66 Tahun 2016.';
  var DIKTUM_AKHIR = '\nKeputusan ini berlaku mulai tanggal {mulai} dengan ketentuan apabila di kemudian hari terdapat kekeliruan akan diperbaiki sebagaimana mestinya.';
  var sk = function (tentang, timbang, diktum) { return { Tentang: tentang, Menimbang: timbang + '\nbahwa nama yang tercantum dalam keputusan ini dipandang cakap dan mampu melaksanakan tugas tersebut;\nbahwa berdasarkan pertimbangan di atas perlu ditetapkan dengan keputusan.', Diktum: diktum + '\nMelaksanakan tugas dengan penuh tanggung jawab dan melaporkan hasilnya kepada Kepala Madrasah.' + DIKTUM_AKHIR }; };
  var skY = function (a, b, c) { var o = sk(a, b, c); o.Diktum = o.Diktum.replace('melaporkan hasilnya kepada Kepala Madrasah', 'mematuhi peraturan yang berlaku di lingkungan yayasan dan madrasah'); return o; };
  var TEMPLAT = {
    SK_GURU: {
      'Pembagian Tugas Mengajar': sk('Pembagian Tugas Mengajar Guru Tahun Pelajaran {tp}', 'bahwa untuk kelancaran kegiatan belajar mengajar di {madrasah} Tahun Pelajaran {tp} perlu ditetapkan pembagian tugas guru;', 'Menetapkan tugas mengajar kepada:'),
      'Pengangkatan Guru': sk('Pengangkatan Guru {madrasah}', 'bahwa untuk memenuhi kebutuhan tenaga pendidik di {madrasah} perlu mengangkat guru;', 'Mengangkat sebagai guru di {madrasah}:'),
      'Penetapan Wali Kelas': sk('Penetapan Wali Kelas Tahun Pelajaran {tp}', 'bahwa untuk kelancaran pembinaan dan administrasi kelas Tahun Pelajaran {tp} perlu ditetapkan wali kelas;', 'Menetapkan sebagai wali kelas:'),
      'Penetapan Pembina Ekstrakurikuler': sk('Penetapan Pembina Ekstrakurikuler Tahun Pelajaran {tp}', 'bahwa untuk pengembangan minat dan bakat siswa Tahun Pelajaran {tp} perlu ditetapkan pembina ekstrakurikuler;', 'Menetapkan sebagai pembina ekstrakurikuler:'),
      'Lainnya': sk('', 'bahwa untuk kelancaran kegiatan di {madrasah} perlu menetapkan petugas;', 'Menetapkan:')
    },
    SK_YAYASAN: {
      'Pengangkatan Guru Tetap Yayasan': skY('Pengangkatan Guru Tetap Yayasan pada {madrasah}', 'bahwa untuk menjamin kelancaran pendidikan di {madrasah} perlu mengangkat guru tetap yayasan;', 'Mengangkat sebagai Guru Tetap Yayasan pada {madrasah}:'),
      'Pengangkatan Guru Tidak Tetap': skY('Pengangkatan Guru Tidak Tetap pada {madrasah} Tahun Pelajaran {tp}', 'bahwa untuk memenuhi kebutuhan tenaga pendidik di {madrasah} Tahun Pelajaran {tp} perlu mengangkat guru tidak tetap;', 'Mengangkat sebagai Guru Tidak Tetap pada {madrasah} Tahun Pelajaran {tp}:'),
      'Pengangkatan Tenaga Kependidikan': skY('Pengangkatan Tenaga Kependidikan pada {madrasah}', 'bahwa untuk kelancaran administrasi dan layanan pendidikan di {madrasah} perlu mengangkat tenaga kependidikan;', 'Mengangkat sebagai tenaga kependidikan pada {madrasah}:'),
      'Pengangkatan Kepala Madrasah': skY('Pengangkatan Kepala {madrasah}', 'bahwa untuk kelancaran penyelenggaraan pendidikan di {madrasah} perlu mengangkat kepala madrasah;', 'Mengangkat sebagai Kepala {madrasah}:'),
      'Lainnya': skY('', 'bahwa untuk kelancaran penyelenggaraan pendidikan di {madrasah} perlu menetapkan keputusan yayasan;', 'Menetapkan:')
    },
    KELUAR: {
      'Undangan': { Perihal: 'Undangan', Pembuka: 'Puji syukur kita panjatkan ke hadirat Allah SWT. Selawat dan salam semoga tercurah kepada Nabi Muhammad SAW.\n\nDengan ini kami mengundang Bapak/Ibu untuk hadir pada kegiatan yang akan dilaksanakan pada:', Penutup: 'Mengingat pentingnya acara tersebut, kami mohon Bapak/Ibu hadir tepat waktu. Atas perhatian dan kehadirannya, kami ucapkan terima kasih.' },
      'Pemberitahuan': { Perihal: 'Pemberitahuan', Pembuka: 'Dengan hormat, melalui surat ini kami memberitahukan bahwa ', Penutup: 'Demikian pemberitahuan ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.' },
      'Permohonan': { Perihal: 'Permohonan', Pembuka: 'Dengan hormat, sehubungan dengan akan dilaksanakannya kegiatan di {madrasah}, kami bermaksud mengajukan permohonan ', Penutup: 'Demikian permohonan ini kami sampaikan. Atas perhatian dan bantuan Bapak/Ibu, kami ucapkan terima kasih.' },
      'Kosong': { Perihal: '', Pembuka: '', Penutup: '' }
    },
    KETERANGAN: {
      'Siswa Aktif': { Tipe: 'siswa', JudulSurat: 'Surat Keterangan Siswa Aktif', Isi: 'adalah benar siswa {madrasah} yang masih aktif mengikuti kegiatan belajar pada Tahun Pelajaran {tp}.\n\nSurat keterangan ini dibuat untuk keperluan {keperluan}.' },
      'Berkelakuan Baik': { Tipe: 'siswa', JudulSurat: 'Surat Keterangan Berkelakuan Baik', Isi: 'adalah benar siswa {madrasah}. Selama menjadi siswa, yang bersangkutan berkelakuan baik dan menaati tata tertib madrasah.\n\nSurat keterangan ini dibuat untuk keperluan {keperluan}.' },
      'Siswa Pindah': { Tipe: 'siswa', JudulSurat: 'Surat Keterangan Pindah', Isi: 'adalah benar siswa {madrasah} yang mengajukan pindah ke {tujuan} atas permintaan orang tua/wali dengan alasan {keperluan}.' },
      'Guru Aktif Mengajar': { Tipe: 'guru', JudulSurat: 'Surat Keterangan Aktif Mengajar', Isi: 'adalah benar guru/staf {madrasah} yang aktif melaksanakan tugas pada Tahun Pelajaran {tp}.\n\nSurat keterangan ini dibuat untuk keperluan {keperluan}.' },
      'Lainnya': { Tipe: 'siswa', JudulSurat: 'Surat Keterangan', Isi: '' }
    }
  };
  var PENUTUP = 'Demikian surat ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.';

  /* Kolom formulir: [kunci, label, tipe, opsi]. tipe: teks | area | tanggal | pilih | templat | orang | petugas | judul */
  var TTD = [['', 'Tanggal & Penanda Tangan', 'judul'], ['TanggalSurat', 'Tanggal surat *', 'tanggal'], ['Tempat', 'Tempat', 'teks'], ['TtdJabatan', 'Jabatan penanda tangan', 'teks'], ['TtdNama', 'Nama penanda tangan', 'teks'], ['TtdNip', 'NUPTK/NIP', 'teks'], ['PakaiTtd', 'Gambar tanda tangan', 'pilih', { o: [['Tidak', 'Kosong (tanda tangan basah)'], ['Ya', 'Pasang gambar']] }], ['PakaiStempel', 'Gambar stempel', 'pilih', { o: [['Tidak', 'Kosong (stempel basah)'], ['Ya', 'Pasang gambar']] }], ['InfoTtd', '', 'info'], ['Tembusan', 'Tembusan (satu per baris, boleh kosong)', 'area', { r: 2 }]];
  var FORM = {
    SK_GURU: [['Templat', 'Jenis SK', 'templat'], ['Orang', 'Ambil dari Data Guru & Staf', 'orang', { tipe: 'guru' }],
      ['', 'Data Guru', 'judul'], ['Nama', 'Nama guru *', 'teks', { l: 1 }], ['TempatLahir', 'Tempat lahir', 'teks'], ['TanggalLahir', 'Tanggal lahir', 'tanggal'], ['NomorInduk', 'NUPTK/NIP', 'teks'], ['Jabatan', 'Jabatan', 'teks'], ['Tugas', 'Tugas / mata pelajaran / kelas', 'teks', { l: 1, ph: 'Contoh: Fikih kelas X, XI, XII (12 jam)' }], ['TahunPelajaran', 'Tahun pelajaran', 'teks'], ['Mulai', 'Berlaku mulai *', 'tanggal'],
      ['', 'Isi Keputusan', 'judul'], ['Pejabat', 'Pejabat yang menetapkan *', 'teks', { l: 1 }], ['Tentang', 'Tentang *', 'area', { r: 2 }], ['Menimbang', 'Menimbang (satu butir per baris)', 'area', { r: 5 }], ['Mengingat', 'Mengingat (satu butir per baris)', 'area', { r: 6 }], ['Memperhatikan', 'Memperhatikan (boleh kosong)', 'area', { r: 2 }], ['Diktum', 'Memutuskan (baris pertama = KESATU, diikuti data guru)', 'area', { r: 5 }]].concat(TTD),
    KELUAR: [['Templat', 'Contoh isi surat', 'templat'], ['', 'Tujuan Surat', 'judul'], ['Perihal', 'Perihal *', 'teks', { l: 1 }], ['Kepada', 'Kepada Yth. *', 'area', { r: 2, ph: 'Contoh: Bapak/Ibu Wali Murid Kelas XII' }], ['Alamat', 'Alamat tujuan', 'area', { r: 2 }], ['Lampiran', 'Lampiran', 'teks', { ph: 'Contoh: 1 berkas' }], ['Salam', 'Salam pembuka & penutup', 'pilih', { o: [['Ya', 'Pakai salam'], ['Tidak', 'Tanpa salam']] }],
      ['', 'Isi Surat', 'judul'], ['Pembuka', 'Isi / pembuka *', 'area', { r: 6 }], ['AcaraMulai', 'Tanggal acara', 'tanggal'], ['AcaraSelesai', 'Sampai tanggal', 'tanggal'], ['AcaraWaktu', 'Waktu', 'teks', { ph: 'Contoh: 08.00 WIB s.d. selesai' }], ['AcaraTempat', 'Tempat acara', 'teks'], ['Acara', 'Nama acara', 'teks', { l: 1 }], ['Penutup', 'Penutup', 'area', { r: 3 }]].concat(TTD, [['', 'Penanda Tangan Kedua (boleh kosong, tampil di kiri)', 'judul'], ['TtdKiriJabatan', 'Jabatan', 'teks', { ph: 'Contoh: Ketua Panitia' }], ['TtdKiriNama', 'Nama', 'teks']]),
    TUGAS: [['', 'Petugas', 'judul'], ['Petugas', 'Yang ditugaskan *', 'petugas'], ['', 'Rincian Tugas', 'judul'], ['Tugas', 'Tugas yang dilaksanakan *', 'area', { r: 2, ph: 'Contoh: Mengikuti pelatihan Kurikulum Merdeka' }], ['Mulai', 'Mulai tanggal *', 'tanggal'], ['Selesai', 'Sampai tanggal', 'tanggal'], ['Waktu', 'Waktu', 'teks'], ['TempatTugas', 'Tempat tugas', 'teks'], ['Dasar', 'Dasar penugasan (satu per baris, boleh kosong)', 'area', { r: 2 }], ['Penutup', 'Penutup', 'area', { r: 3 }]].concat(TTD),
    KETERANGAN: [['Templat', 'Jenis keterangan', 'templat'], ['Tipe', 'Untuk', 'pilih', { o: [['siswa', 'Siswa'], ['guru', 'Guru/Staf']], ulang: 1 }], ['Orang', 'Ambil dari data madrasah', 'orang'],
      ['', 'Data yang Diterangkan', 'judul'], ['Nama', 'Nama *', 'teks', { l: 1 }], ['TempatLahir', 'Tempat lahir', 'teks'], ['TanggalLahir', 'Tanggal lahir', 'tanggal'], ['NomorInduk', 'NIS/NISN atau NUPTK', 'teks'], ['Jabatan', 'Kelas / jabatan', 'teks'], ['NamaOrtu', 'Nama orang tua/wali', 'teks'], ['TahunPelajaran', 'Tahun pelajaran', 'teks'], ['Alamat', 'Alamat', 'area', { r: 2 }],
      ['', 'Isi Keterangan', 'judul'], ['JudulSurat', 'Judul surat *', 'teks', { l: 1 }], ['Keperluan', 'Keperluan / alasan', 'teks', { l: 1, ph: 'Contoh: pengajuan beasiswa' }], ['SekolahTujuan', 'Sekolah tujuan (khusus siswa pindah)', 'teks', { l: 1 }], ['Isi', 'Isi keterangan *', 'area', { r: 6 }], ['Penutup', 'Penutup', 'area', { r: 2 }]].concat(TTD)
  };
  FORM.SK_YAYASAN = FORM.SK_GURU;
  /** Formulir SK banyak guru: data per orang diganti daftar guru */
  function formAktif() {
    var F = FORM[JENIS[_edit.tab].kode]; if (!_edit.massal) return F;
    var buang = ['Orang', 'Nama', 'TempatLahir', 'TanggalLahir', 'NomorInduk', 'Jabatan', 'Tugas'], out = [];
    F.forEach(function (c) { if (buang.indexOf(c[0]) > -1) return; if (c[1] === 'Data Guru') { out.push(['', 'Data SK', 'judul']); return; } if (c[1] === 'Isi Keputusan') out.push(['', 'Daftar Guru', 'judul'], ['Daftar', '', 'daftar']); out.push(c); });
    return out;
  }
  var WAJIB = { SK_YAYASAN: ['Nama', 'Mulai', 'Pejabat', 'Tentang', 'Diktum'], SK_GURU: ['Nama', 'Mulai', 'Pejabat', 'Tentang', 'Diktum'], KELUAR: ['Perihal', 'Kepada', 'Pembuka'], TUGAS: ['Petugas', 'Tugas', 'Mulai'], KETERANGAN: ['Nama', 'JudulSurat', 'Isi'] };

  function isianAwal(tab) {
    var kode = JENIS[tab].kode, K = _d.kop, f = { TanggalSurat: isoHariIni(), Tempat: K.tempat, TtdJabatan: 'Kepala Madrasah', TtdNama: K.kepala, TtdNip: K.nipKepala, TahunPelajaran: _d.tahunPelajaran, PakaiTtd: 'Ya', PakaiStempel: 'Ya', Tembusan: '' };
    if (kode === 'SK_GURU') Object.assign(f, { Pejabat: 'Kepala ' + K.nama, Mulai: isoHariIni(), Mengingat: MENGINGAT, Memperhatikan: '' });
    if (kode === 'SK_YAYASAN') Object.assign(f, { Pejabat: 'Ketua ' + yayasan().nama, TtdJabatan: 'Ketua Yayasan', TtdNama: yayasan().ketua, TtdNip: '', Mulai: isoHariIni(), Mengingat: MENGINGAT.replace(/\.$/, ';') + '\nAnggaran Dasar dan Anggaran Rumah Tangga ' + yayasan().nama + '.', Memperhatikan: '' });
    if (kode === 'KELUAR') Object.assign(f, { Salam: 'Ya', Lampiran: '-', Alamat: 'di Tempat' });
    if (kode === 'TUGAS') Object.assign(f, { Petugas: [], Penutup: 'Demikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab. Setelah selesai, petugas menyampaikan laporan kepada Kepala Madrasah.' });
    if (kode === 'KETERANGAN') f.Penutup = PENUTUP;
    var T = TEMPLAT[kode]; if (T) { f.Templat = Object.keys(T)[0]; Object.assign(f, T[f.Templat]); }
    return f;
  }

  /* ====================================================================
   * 4. HALAMAN: arsip & editor
   * ==================================================================== */
  function render(main, sub) {
    var tabs = Auth.subTabs('administrasi');
    if (!tabs.length) { main.innerHTML = '<p class="text-sm text-slate-500">Menu tidak tersedia untuk peran ini.</p>'; return; }
    var tab = tabs.some(function (t) { return t.id === sub; }) ? sub : tabs[0].id;
    if (_edit && _edit.tab !== tab) _edit = null;
    if (tab === 'sk_saya') { skSaya(main); return; }
    main.innerHTML = '<div id="adm-akar" class="view-enter"><div class="sirfal-card p-6 text-sm text-slate-500">Memuat ' + esc(JENIS[tab].nama) + '...</div></div>';
    var akar = document.getElementById('adm-akar');
    API.call('surat.list', { Jenis: JENIS[tab].kode }).then(function (res) {
      if (!document.body.contains(akar)) return;
      if (!res || !res.success) throw new Error((res && res.message) || 'Gagal memuat data.');
      _d = res.data; _d.tab = tab;
      if (_edit) editor(akar, tab); else arsip(akar, tab);
    }).catch(function (e) {
      if (document.body.contains(akar)) akar.innerHTML = '<div class="sirfal-card p-6 flex flex-col gap-3 items-start"><p class="text-sm text-danger">' + esc(/aksi|tidak dikenal/i.test(e.message) ? e.message + ' Pastikan Apps Script sudah versi 1.15.0.' : e.message) + '</p><button type="button" id="adm-ulang" class="btn-pill btn-outline text-xs">Coba Lagi</button></div>';
      var b = document.getElementById('adm-ulang'); if (b) b.onclick = function () { render(main, tab); };
    });
  }

  function arsip(akar, tab) {
    var J = JENIS[tab];
    akar.innerHTML =
      '<div class="sirfal-card p-5 flex flex-col gap-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-title font-bold text-lg">' + esc(J.nama) + '</h2><p class="text-xs text-slate-500">' + _d.rows.length + ' surat tersimpan. Nomor berikutnya: <b>' + esc(_d.nomorBerikut) + '</b></p></div>' +
          '<div class="flex flex-wrap gap-2">' + (_d.bolehSetelan ? '<button type="button" id="adm-setelan" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">tune</span>Kop & Nomor</button><button type="button" id="adm-gambar" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">signature</span>Tanda Tangan & Stempel</button>' : '') +
          (adalahSK(J.kode) ? '<button type="button" id="adm-massal" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">group_add</span>Generate Semua Guru</button>' : '') +
          '<button type="button" id="adm-baru" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">add</span>Buat ' + esc(J.nama) + '</button></div></div>' +
        (_d.rows.length ? '<input id="adm-cari" type="search" value="' + esc(_cari) + '" placeholder="Cari nomor, nama, atau perihal..." aria-label="Cari surat" class="' + INPUT + '">' : '') +
        (_d.rows.length > 1 ? '<div><button type="button" id="adm-semua" class="btn-pill btn-outline text-xs"></button></div>' : '') +
        '<div id="adm-list" class="flex flex-col"></div>' +
      '</div>';
    function tersaring() { var q = _cari.toLowerCase(); return _d.rows.filter(function (r) { return !q || [r.NoSurat, r.Perihal, r.Tujuan, r.NamaPembuat].join(' ').toLowerCase().indexOf(q) > -1; }); }
    function gambar() {
      var list = tersaring(), sm = document.getElementById('adm-semua');
      if (sm) { sm.disabled = !list.length; sm.innerHTML = '<span class="material-symbols-outlined text-base">picture_as_pdf</span>Unduh ' + Math.min(list.length, 150) + (_cari ? ' hasil pencarian' : ' surat') + ' (1 PDF)'; }
      var el = document.getElementById('adm-list');
      el.innerHTML = list.length ? list.slice(0, 200).map(function (r) {
        var b = function (a, ikon, l, x) { return '<button type="button" data-a="' + a + '" data-id="' + esc(r.SuratID) + '" title="' + l + '" aria-label="' + l + ' ' + esc(r.NoSurat) + '" class="w-10 h-10 rounded-full flex items-center justify-center hover:bg-light-surface-low dark:hover:bg-dark-surface-2 ' + (x || 'text-slate-600 dark:text-slate-300') + '"><span class="material-symbols-outlined text-xl">' + ikon + '</span></button>'; };
        return '<div class="py-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-x-4 gap-y-1">' +
          '<div class="flex-1 min-w-[220px]"><p class="font-bold text-sm text-slate-900 dark:text-white break-words">' + esc(r.Tujuan) + '</p><p class="text-sm text-slate-600 dark:text-slate-300 break-words">' + esc(r.Perihal) + '</p>' +
          '<p class="text-xs text-slate-500 mt-0.5">' + esc([r.NoSurat, tgl(r.TanggalSurat), 'oleh ' + r.NamaPembuat].join(' • ')) + '</p>' +
          (r.terhubung === false ? '<p class="text-xs font-semibold text-amber-700 dark:text-amber-400 mt-0.5">Belum tampil di akun guru: nama tidak cocok dengan Data Guru &amp; Staf.' + (r.boleh ? ' Klik Ubah, lalu pilih namanya di "Ambil dari Data Guru &amp; Staf".' : '') + '</p>' : '') + '</div>' +
          '<div class="flex items-center">' + b('buka', r.boleh ? 'edit' : 'visibility', r.boleh ? 'Ubah' : 'Lihat') + b('pdf', 'picture_as_pdf', 'Unduh PDF', 'text-light-primary dark:text-dark-primary') + (BISA_WA.indexOf(J.kode) > -1 ? '<button type="button" data-a="wa" data-id="' + esc(r.SuratID) + '" title="Kirim WhatsApp" aria-label="Kirim WhatsApp ' + esc(r.NoSurat) + '" class="w-10 h-10 rounded-full flex items-center justify-center hover:bg-light-surface-low dark:hover:bg-dark-surface-2"><span class="w-7 h-7 rounded-full flex items-center justify-center" style="background:#25D366">' + IKON_WA.replace(/width="20" height="20"/, 'width="16" height="16"') + '</span></button>' : '') + b('salin', 'content_copy', 'Salin jadi surat baru') + (r.boleh ? b('hapus', 'delete', 'Hapus', 'text-danger') : '') + '</div></div>';
      }).join('') : '<p class="text-sm text-slate-500 py-6 text-center">' + (_d.rows.length ? 'Tidak ada surat yang cocok.' : 'Belum ada surat. Klik <b>Buat ' + esc(J.nama) + '</b> untuk memulai.') + '</p>';
      el.querySelectorAll('[data-a]').forEach(function (b) {
        b.onclick = async function () {
          var r = _d.rows.filter(function (x) { return x.SuratID === b.getAttribute('data-id'); })[0], a = b.getAttribute('data-a');
          var f = Object.assign(isianKosong(tab), JSON.parse(JSON.stringify(r.Data)), { TanggalSurat: a === 'salin' ? isoHariIni() : r.TanggalSurat });
          if (a === 'pdf') { b.disabled = true; await keluarkan(tab, f, r.NoSurat, r.Tujuan, false); b.disabled = false; }
          else if (a === 'wa') { b.disabled = true; await formWa(tab, r.SuratID, f, r.NoSurat, r.Tujuan); b.disabled = false; }
          else if (a === 'hapus') {
            if (!confirm('Hapus surat No. ' + r.NoSurat + ' untuk ' + r.Tujuan + '?\n\nSurat akan hilang dari arsip dan tidak bisa dikembalikan.')) return;
            b.disabled = true; var h = await kirim('surat.hapus', { SuratID: r.SuratID }); UI.toast(h.message, h.success ? 'success' : 'error');
            if (h.success) muatUlang(akar, tab); else b.disabled = false;
          } else { _edit = { tab: tab, id: a === 'salin' ? '' : r.SuratID, no: a === 'salin' ? '' : r.NoSurat, baca: a !== 'salin' && !r.boleh, f: f }; editor(akar, tab); }
        };
      });
    }
    gambar();
    var c = document.getElementById('adm-cari'); if (c) c.oninput = function () { _cari = c.value; gambar(); };
    document.getElementById('adm-baru').onclick = function () { _edit = { tab: tab, id: '', no: '', f: isianAwal(tab) }; editor(akar, tab); };
    if (_d.bolehSetelan) { document.getElementById('adm-setelan').onclick = function () { formSetelan(akar, tab); }; document.getElementById('adm-gambar').onclick = function () { formGambar(akar, tab); }; }
    var ms = document.getElementById('adm-massal'); if (ms) ms.onclick = async function () {
      ms.disabled = true; var r = await kirim('surat.orang', { tipe: 'semuaGuru' }); ms.disabled = false;
      if (!r.success || !Array.isArray(r.data)) { UI.toast(r.success ? 'Apps Script belum versi 1.15.0.' : r.message, 'error'); return; }
      _edit = { tab: tab, id: '', no: '', massal: true, lihat: 0, f: isianAwal(tab), orang: r.data.map(function (g) { return Object.assign({}, g, { TanggalLahir: String(g.TanggalLahir || '').slice(0, 10), Tugas: g.Mapel || '' }); }) };
      delete _edit.f.Nama; editor(akar, tab);
    };
    var sm = document.getElementById('adm-semua'); if (sm) sm.onclick = async function () {
      var list = tersaring().slice(0, 150).reverse(); sm.disabled = true;
      if (await siapkanPdf()) {
        var k = null; for (var i = 0; i < list.length; i++) {
          k = susun(tab, Object.assign(isianKosong(tab), list[i].Data, { TanggalSurat: list[i].TanggalSurat }), list[i].NoSurat, k);
          if (i % 5 === 4) { sm.textContent = 'Menyusun ' + (i + 1) + ' dari ' + list.length + '...'; await new Promise(function (ok) { setTimeout(ok, 0); }); }
        }
        k.doc.save(J.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + list.length + '-surat.pdf');
      } else UI.toast('PDF gagal disiapkan. Periksa koneksi internet lalu coba lagi.', 'error');
      if (document.body.contains(sm)) gambar();
    };
  }
  function isianKosong(tab) { var o = {}; FORM[JENIS[tab].kode].forEach(function (k) { if (k[0]) o[k[0]] = k[2] === 'petugas' ? [] : ''; }); return o; }
  async function kirim(aksi, data) { try { return (await API.call(aksi, data)) || { success: false, message: 'Server tidak menjawab.' }; } catch (e) { return { success: false, message: 'Gagal terhubung ke server. Periksa koneksi internet.' }; } }
  async function muatUlang(akar, tab) { var r = await kirim('surat.list', { Jenis: JENIS[tab].kode }); if (r.success && document.body.contains(akar)) { _d = r.data; _d.tab = tab; arsip(akar, tab); } }

  function ukuran(src) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok({ w: i.naturalWidth, h: i.naturalHeight, el: i }); }; i.onerror = function () { ok(null); }; i.src = src; }); }
  async function siapkanPdf() {
    if (!(await Exporter.muatLib('pdf'))) return false;
    if (!_logo) _logo = await Exporter.logoDataUrl();
    var info = _d.gambar || { versi: '', slot: {} }, versi = (_d.isiGambar ? 'luar:' : '') + info.versi;
    if (versi !== _gbrVersi) {
      var r = _d.isiGambar ? { success: true, data: { gambar: _d.isiGambar } } : await kirim('surat.gambar', {}), baru = {}; if (!r.success) return false;
      for (var n in r.data.gambar) { var u = await ukuran(r.data.gambar[n]); if (u) baru[n] = { src: r.data.gambar[n], w: u.w, h: u.h }; }
      if (Object.keys(info.slot).some(function (n) { return !baru[n]; })) UI.toast('Sebagian gambar tanda tangan/stempel gagal dimuat. Periksa hasil surat sebelum dipakai.', 'error');
      _gbr = baru; _gbrVersi = versi;
    }
    return true;
  }
  function namaBerkas(tab, tujuan) { return (JENIS[tab].nama + '-' + (tujuan || '')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) + '.pdf'; }
  async function keluarkan(tab, f, no, tujuan, cetak) {
    var jendela = cetak ? global.open('', '_blank') : null;   // dibuka saat klik agar tidak diblokir browser
    if (!(await siapkanPdf())) { if (jendela) jendela.close(); UI.toast('Library PDF gagal dimuat. Periksa koneksi internet lalu coba lagi.', 'error'); return; }
    var k = susun(tab, f, no), nama = namaBerkas(tab, tujuan);
    k.doc.setProperties({ title: JENIS[tab].nama + ' ' + no });
    if (cetak && jendela) { k.doc.autoPrint(); jendela.location.href = URL.createObjectURL(k.doc.output('blob')); }
    else k.doc.save(nama);
  }

  function htmlKolom(c) {
    var k = c[0], l = c[1], t = c[2], o = c[3] || {}, f = _edit.f, id = 'adm-f-' + k, v = f[k] === undefined ? '' : f[k], isi, lebar = o.l || /^(area|templat|orang|petugas)$/.test(t);
    if (t === 'judul') return '<h3 class="sm:col-span-2 font-title font-bold text-sm text-light-primary dark:text-dark-primary pt-3 mt-1 border-t border-slate-200 dark:border-white/10">' + esc(l) + '</h3>';
    if (t === 'info') return '<p id="adm-info-ttd" class="sm:col-span-2 text-xs rounded-xl bg-warning-bg text-amber-900 p-3 hidden"></p>';
    if (t === 'daftar') return '<div id="adm-daftar" class="sm:col-span-2"></div>';
    var at = 'id="' + id + '" data-k="' + k + '" class="' + INPUT + '" placeholder="' + esc(o.ph || '') + '"';
    if (t === 'area') isi = '<textarea ' + at + ' rows="' + (o.r || 3) + '">' + esc(v) + '</textarea>';
    else if (t === 'pilih') isi = '<select ' + at + '>' + o.o.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === v ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
    else if (t === 'templat') isi = '<select id="adm-templat" class="' + INPUT + '">' + Object.keys(TEMPLAT[JENIS[_edit.tab].kode]).map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>';
    else if (t === 'orang') { var tp = o.tipe || f.Tipe || 'siswa'; isi = '<input id="adm-orang" data-tipe="' + tp + '" list="adm-dl" autocomplete="off" class="' + INPUT + '" placeholder="Ketik nama ' + (tp === 'guru' ? 'guru/staf' : 'siswa') + ', lalu pilih">' + daftarOrang('adm-dl', tp); id = 'adm-orang'; }
    else if (t === 'petugas') isi = '<div id="adm-petugas"></div>';
    else isi = '<input type="' + (t === 'tanggal' ? 'date' : 'text') + '" ' + at + ' value="' + esc(v) + '">';
    return '<div class="' + (lebar ? 'sm:col-span-2' : '') + '"><label class="' + LABEL + '" for="' + (t === 'templat' ? 'adm-templat' : id) + '">' + esc(l) + '</label>' + isi + '</div>';
  }
  function labelOrang(x) { return x.nama + (x.ket ? ' (' + x.ket + ')' : ''); }
  function daftarOrang(id, tipe) { return '<datalist id="' + id + '">' + (_d[tipe] || []).map(function (x) { return '<option value="' + esc(labelOrang(x)) + '"></option>'; }).join('') + '</datalist>'; }
  function cocok(v, tipe) { return (_d[tipe] || []).filter(function (x) { return labelOrang(x) === v; })[0]; }

  function editor(akar, tab) {
    var J = JENIS[tab], E = _edit, f = E.f, T = TEMPLAT[J.kode], jam = 0, nomorOtomatis = function () { return polaNomor(_d.setelan.nomor[J.kode], '....', f.TanggalSurat); };
    akar.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-3 mb-4"><div class="flex items-center gap-2"><button type="button" id="adm-kembali" aria-label="Kembali ke daftar" class="w-11 h-11 rounded-full bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/10 flex items-center justify-center"><span class="material-symbols-outlined">arrow_back</span></button>' +
        '<h2 class="font-title font-bold text-lg">' + (E.massal ? 'Generate ' + esc(J.nama) + ' Semua Guru' : (E.baca ? 'Lihat ' : E.id ? 'Ubah ' : 'Buat ') + esc(J.nama)) + '</h2></div>' +
        (E.massal ? '<button type="button" id="adm-generate" class="btn-pill btn-primary text-xs"></button></div>' : '<div class="flex flex-wrap gap-2"><button type="button" id="adm-cetak" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">print</span>Cetak</button><button type="button" id="adm-pdf" class="btn-pill btn-mint text-xs"><span class="material-symbols-outlined text-base">picture_as_pdf</span>Unduh PDF</button>' +
        (BISA_WA.indexOf(J.kode) > -1 ? '<button type="button" id="adm-wa" class="btn-pill btn-outline text-xs"><span class="w-5 h-5 rounded-full flex items-center justify-center" style="background:#25D366">' + IKON_WA.replace(/width="20" height="20"/, 'width="12" height="12"') + '</span>WhatsApp</button>' : '') +
        (E.baca ? '' : '<button type="button" id="adm-simpan" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">save</span>Simpan</button>') + '</div></div>') +
      '<div class="adm-tab xl:hidden mb-4" role="tablist"><button type="button" role="tab" data-panel="isian" aria-selected="true">Isian Data</button><button type="button" role="tab" data-panel="desain" aria-selected="false">Desain Surat</button></div>' +
      '<div class="adm-dua" data-aktif="isian">' +
        '<form id="adm-form" class="sirfal-card p-5" novalidate><fieldset class="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0"' + (E.baca ? ' disabled' : '') + '>' +
          (E.baca ? '<p class="sm:col-span-2 text-xs rounded-xl bg-info-bg text-info p-3">Surat ini dibuat akun lain, jadi hanya bisa dilihat, dicetak, atau disalin.</p>' : '') +
          '<div class="sm:col-span-2"><label class="' + LABEL + '" for="adm-no">' + (E.massal ? 'Nomor urut mulai dari' : 'Nomor surat') + '</label><input id="adm-no" class="' + INPUT + '" value="' + esc(E.no) + '" ' + (E.massal ? 'inputmode="numeric" placeholder="Kosongkan: melanjutkan nomor terakhir"' : 'placeholder="Kosongkan: nomor otomatis saat disimpan"') + '></div>' +
          formAktif().map(htmlKolom).join('') +
        '</fieldset></form>' +
        '<div id="adm-desain"><div id="adm-pratinjau"><p class="text-sm text-slate-500 p-6">Menyiapkan desain surat...</p></div></div>' +
      '</div>';
    var form = document.getElementById('adm-form'), pra = document.getElementById('adm-pratinjau'), inNo = document.getElementById('adm-no');

    function gambar() {
      clearTimeout(jam);
      jam = setTimeout(async function () {
        if (!(await siapkanPdf())) { pra.innerHTML = '<p class="text-sm text-danger p-6">Pratinjau belum bisa dimuat. Periksa koneksi internet lalu buka ulang.</p>'; return; }
        if (!document.body.contains(pra)) return;
        var it = document.getElementById('adm-info-ttd'), pesan = infoTtd(tab, f); if (it) { it.textContent = pesan; it.classList.toggle('hidden', !pesan); }
        if (E.massal) {
          var ls = dipilih(), i = Math.max(0, Math.min(E.lihat, ls.length - 1)), mulai = Number(E.no) || 0; E.lihat = i;
          if (!ls.length) { pra.innerHTML = '<p class="text-sm text-slate-500 p-6 text-center">Centang minimal satu guru untuk melihat desain SK.</p>'; return; }
          var km = susun(tab, gabung(ls[i]), mulai ? polaNomor(_d.setelan.nomor[J.kode], ('00' + (mulai + i)).slice(-Math.max(3, String(mulai + i).length)), f.TanggalSurat) : nomorOtomatis());
          var pn = function (d, ikon, l, mati) { return '<button type="button" data-geser="' + d + '" aria-label="' + l + '"' + (mati ? ' disabled' : '') + ' class="w-11 h-11 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-dark-surface flex items-center justify-center disabled:opacity-40"><span class="material-symbols-outlined">' + ikon + '</span></button>'; };
          pra.innerHTML = '<div class="flex items-center justify-between gap-2 mb-3">' + pn(-1, 'chevron_left', 'SK sebelumnya', i === 0) + '<p class="text-sm text-center min-w-0"><b class="break-words">' + esc(ls[i].Nama || 'Nama belum diisi') + '</b><br><span class="text-xs text-slate-500">SK ' + (i + 1) + ' dari ' + ls.length + '</span></p>' + pn(1, 'chevron_right', 'SK berikutnya', i === ls.length - 1) + '</div>' + km.svg();
          pra.querySelectorAll('[data-geser]').forEach(function (b) { b.onclick = function () { E.lihat += Number(b.getAttribute('data-geser')); gambar(); }; });
          return;
        }
        var k = susun(tab, f, E.no || nomorOtomatis());
        pra.innerHTML = k.svg() + '<p class="text-xs text-slate-500 text-center">' + k.hal.length + ' halaman A4</p>';
      }, 120);
    }
    function ubah(k, v) { if (k === 'Nama') f.OrangID = ''; f[k] = v; E.kotor = true; gambar(); }
    function setKolom(k, v) { f[k] = v; var el = form.querySelector('[data-k="' + k + '"]'); if (el) el.value = v; }
    form.addEventListener('input', function (e) { var k = e.target.getAttribute('data-k'); if (k) ubah(k, e.target.value); });
    form.addEventListener('change', function (e) { if (e.target.getAttribute('data-k') === 'Tipe') { f.OrangID = ''; E.kotor = true; editor(akar, tab); } });
    form.onsubmit = function (e) { e.preventDefault(); };
    inNo.oninput = function () { E.no = inNo.value.trim(); E.kotor = true; gambar(); };

    var tpl = document.getElementById('adm-templat');
    if (tpl) tpl.onchange = function () {
      var lama = T[f.Templat] || {}, baru = T[tpl.value], diubah = Object.keys(baru).some(function (k) { return k !== 'Tipe' && f[k] && f[k] !== lama[k]; });
      if (diubah && !confirm('Teks surat yang sudah Anda ubah akan diganti dengan contoh "' + tpl.value + '". Lanjutkan?')) { tpl.value = f.Templat; return; }
      f.Templat = tpl.value; E.kotor = true; var tp = f.Tipe; Object.assign(f, baru);
      if (tp !== f.Tipe) { ['Nama', 'TempatLahir', 'TanggalLahir', 'NomorInduk', 'Jabatan', 'NamaOrtu', 'Alamat'].forEach(function (k) { f[k] = ''; }); f.OrangID = ''; }
      editor(akar, tab);
    };
    var org = document.getElementById('adm-orang');
    if (org) org.onchange = async function () {
      var x = cocok(org.value, org.getAttribute('data-tipe')); if (!x) { if (org.value) UI.toast('Pilih nama dari daftar yang muncul.', 'info'); return; }
      org.disabled = true; var r = await kirim('surat.orang', { tipe: org.getAttribute('data-tipe'), id: x.id }); org.disabled = false;
      if (!r.success) { UI.toast(r.message, 'error'); return; }
      ['Nama', 'TempatLahir', 'TanggalLahir', 'NomorInduk', 'Jabatan', 'Alamat', 'NamaOrtu'].forEach(function (k) { if (k in f || form.querySelector('[data-k="' + k + '"]')) setKolom(k, String(r.data[k] || '').slice(0, k === 'TanggalLahir' ? 10 : 6000)); });
      f.OrangID = x.id;   // penghubung ke akun guru / nomor WhatsApp
      if (adalahSK(J.kode) && r.data.Mapel) setKolom('Tugas', r.data.Mapel);
      E.kotor = true; gambar();
    };
    if (J.kode === 'TUGAS') petugas();
    if (E.massal) { tandaiAda(); daftarGuru(); form.addEventListener('change', function (e) { if (e.target.getAttribute('data-k') === 'TahunPelajaran') { tandaiAda(); daftarGuru(); gambar(); } }); document.getElementById('adm-generate').onclick = generate; }
    function dipilih() { return (E.orang || []).filter(function (o) { return o.pilih; }); }
    function gabung(o) { return Object.assign({}, f, { OrangID: o.GuruID || '', Nama: String(o.Nama || '').trim(), TempatLahir: o.TempatLahir || '', TanggalLahir: o.TanggalLahir || '', NomorInduk: o.NomorInduk || '', Jabatan: o.Jabatan || '', Tugas: o.Tugas || '' }); }
    /** Guru yang sudah punya SK jenis & tahun pelajaran sama tidak dicentang lagi, supaya tidak kembar */
    function tandaiAda() {
      var kunci = function (n, d) { return samakan(n) + '|' + d.Templat + '|' + samakan(d.TahunPelajaran); }, ada = {};
      _d.rows.forEach(function (r) { ada[kunci(r.Data.Nama, r.Data)] = r.NoSurat; });
      E.orang.forEach(function (o) {
        o.ada = ada[kunci(o.Nama, f)] || ''; if (o.sentuh) return;
        var guru = /guru|wali|waka|wakil|kepala|pembina|ustad|pendidik/i.test(o.Jabatan) || !!o.Tugas;
        o.pilih = !o.ada && guru && !(tab === 'sk_guru' && samakan(o.Nama) === samakan(f.TtdNama));
      });
    }
    function hitung() {
      var n = dipilih().length, b = document.getElementById('adm-generate'), h = document.getElementById('adm-hitung');
      b.innerHTML = '<span class="material-symbols-outlined text-base">done_all</span>Simpan ' + n + ' SK'; b.disabled = !n; if (h) h.textContent = n + ' dari ' + E.orang.length + ' dipilih';
    }
    function daftarGuru() {
      var el = document.getElementById('adm-daftar');
      el.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2 mb-2"><p id="adm-hitung" class="text-xs font-semibold text-slate-600 dark:text-slate-300"></p><div class="flex gap-4"><button type="button" data-semua="1" class="text-xs font-semibold text-light-primary dark:text-dark-primary underline min-h-[32px]">Pilih semua</button><button type="button" data-semua="" class="text-xs font-semibold text-light-primary dark:text-dark-primary underline min-h-[32px]">Kosongkan</button></div></div>' +
        E.orang.map(function (o, i) {
          var inp = function (k, ph) { return '<input data-o="' + i + '" data-ok="' + k + '" value="' + esc(o[k] || '') + '" placeholder="' + ph + '" aria-label="' + ph + ' ' + esc(o.Nama || 'baris ' + (i + 1)) + '" class="' + INPUT + '">'; };
          return '<div class="grid grid-cols-[auto_1fr] gap-3 py-3 border-t border-slate-200 dark:border-white/10"><input type="checkbox" data-pilih="' + i + '"' + (o.pilih ? ' checked' : '') + ' aria-label="Buat SK untuk ' + esc(o.Nama || 'baris ' + (i + 1)) + '" class="w-6 h-6 mt-1.5 rounded border-slate-300 text-green-700">' +
            '<div class="min-w-0">' + (o.manual ? '<div class="mb-2">' + inp('Nama', 'Nama lengkap') + '</div>' : '<p class="text-sm font-bold text-slate-900 dark:text-white break-words mb-1.5">' + esc(o.Nama) + '</p>') + (o.ada ? '<p class="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1.5">Sudah punya SK ini: ' + esc(o.ada) + '</p>' : '') +
            '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' + (o.manual ? inp('TempatLahir', 'Tempat lahir') + '<input type="date" data-o="' + i + '" data-ok="TanggalLahir" value="' + esc(o.TanggalLahir || '') + '" aria-label="Tanggal lahir baris ' + (i + 1) + '" class="' + INPUT + '">' + inp('NomorInduk', 'NUPTK/NIP') : '') + inp('Jabatan', 'Jabatan') + inp('Tugas', 'Tugas / mata pelajaran') + '</div></div></div>';
        }).join('') + '<button type="button" id="adm-o-tambah" class="btn-pill btn-outline text-xs mt-1"><span class="material-symbols-outlined text-base">person_add</span>Tambah guru lain</button>';
      hitung();
      var ubahO = function () { E.kotor = true; hitung(); gambar(); };
      el.querySelectorAll('[data-pilih]').forEach(function (b) { b.onchange = function () { var o = E.orang[Number(b.getAttribute('data-pilih'))]; o.pilih = b.checked; o.sentuh = true; if (b.checked) E.lihat = dipilih().indexOf(o); ubahO(); }; });
      el.querySelectorAll('[data-o]').forEach(function (b) { b.oninput = function () { var o = E.orang[Number(b.getAttribute('data-o'))]; o[b.getAttribute('data-ok')] = b.value; if (o.pilih) E.lihat = dipilih().indexOf(o); ubahO(); }; });
      el.querySelectorAll('[data-semua]').forEach(function (b) { b.onclick = function () { var y = !!b.getAttribute('data-semua'); E.orang.forEach(function (o) { o.pilih = y && !o.ada; o.sentuh = true; }); ubahO(); daftarGuru(); }; });
      document.getElementById('adm-o-tambah').onclick = function () { E.orang.push({ manual: true, pilih: true, sentuh: true, Nama: '', Jabatan: 'Guru', Tugas: '' }); E.lihat = 1e6; ubahO(); daftarGuru(); var a = el.querySelectorAll('[data-ok="Nama"]'); a[a.length - 1].focus(); };
    }
    async function generate() {
      if (kurang()) return;
      var ls = dipilih(), tanpa = ls.filter(function (o) { return !String(o.Nama || '').trim(); });
      if (tanpa.length) { UI.toast('Ada guru tambahan yang namanya belum diisi.', 'error'); return; }
      if (E.no && !/^\d{1,6}$/.test(E.no)) { UI.toast('Nomor urut mulai harus berupa angka, contoh: 21.', 'error'); inNo.focus(); return; }
      if (!confirm('Buat dan simpan ' + ls.length + ' SK sekaligus' + (E.no ? ' mulai nomor urut ' + E.no : '') + '?\n\nSetelah tersimpan, setiap SK tetap bisa diubah satu per satu.')) return;
      var b = document.getElementById('adm-generate'); b.disabled = true; b.textContent = 'Menyimpan...';
      var res = await kirim('surat.generate', { Jenis: J.kode, TanggalSurat: f.TanggalSurat, NoMulai: E.no, Surat: ls.map(function (o) { var g = gabung(o); return { Perihal: isiKan(g.Tentang, g), Tujuan: g.Nama, Data: g }; }) });
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (!res.success) { if (document.body.contains(b)) hitung(); return; }
      _edit = null; _cari = ''; muatUlang(akar, tab);
    }
    function petugas() {
      var el = document.getElementById('adm-petugas'); f.Petugas = Array.isArray(f.Petugas) ? f.Petugas : [];
      el.innerHTML = f.Petugas.map(function (x, i) {
        var inp = function (k, ph) { return '<input data-p="' + i + '" data-pk="' + k + '" value="' + esc(x[k] || '') + '" placeholder="' + ph + '" aria-label="' + ph + ' petugas ' + (i + 1) + '" class="' + INPUT + '">'; };
        return '<div class="grid grid-cols-[1fr_auto] gap-2 mb-3 pb-3 border-b border-slate-200 dark:border-white/10"><div class="grid grid-cols-1 sm:grid-cols-3 gap-2">' + inp('Nama', 'Nama') + inp('Nomor', 'NUPTK/NIS') + inp('Jabatan', 'Jabatan') + '</div><button type="button" data-ph="' + i + '" aria-label="Hapus petugas ' + (i + 1) + '" class="w-10 h-10 rounded-full text-danger hover:bg-danger-bg flex items-center justify-center"><span class="material-symbols-outlined">delete</span></button></div>';
      }).join('') +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2"><input id="adm-p-guru" list="adm-dl-guru" autocomplete="off" aria-label="Tambah guru atau staf" placeholder="+ Ketik nama guru/staf" class="' + INPUT + '"><input id="adm-p-siswa" list="adm-dl-siswa" autocomplete="off" aria-label="Tambah siswa" placeholder="+ Ketik nama siswa" class="' + INPUT + '"></div>' + daftarOrang('adm-dl-guru', 'guru') + daftarOrang('adm-dl-siswa', 'siswa') +
        '<button type="button" id="adm-p-manual" class="mt-2 text-xs font-semibold text-light-primary dark:text-dark-primary underline min-h-[32px]">Tambah nama di luar data</button>';
      el.querySelectorAll('[data-p]').forEach(function (b) { b.oninput = function () { var pt = f.Petugas[Number(b.getAttribute('data-p'))]; if (b.getAttribute('data-pk') === 'Nama') pt.ID = ''; pt[b.getAttribute('data-pk')] = b.value; E.kotor = true; gambar(); }; });
      el.querySelectorAll('[data-ph]').forEach(function (b) { b.onclick = function () { f.Petugas.splice(Number(b.getAttribute('data-ph')), 1); E.kotor = true; petugas(); gambar(); }; });
      ['guru', 'siswa'].forEach(function (tp) {
        var b = document.getElementById('adm-p-' + tp);
        b.onchange = async function () {
          var x = cocok(b.value, tp); if (!x) return; if (f.Petugas.length >= 40) { UI.toast('Maksimal 40 petugas per surat.', 'error'); return; }
          b.value = '';   // kosongkan dulu: peristiwa change kedua dari browser tidak menambah nama dua kali
          b.disabled = true; var r = await kirim('surat.orang', { tipe: tp, id: x.id });
          if (r.success) { f.Petugas.push({ ID: x.id, Nama: r.data.Nama, Nomor: r.data.NomorInduk, Jabatan: tp === 'siswa' ? 'Siswa ' + r.data.Jabatan : r.data.Jabatan }); E.kotor = true; petugas(); gambar(); document.getElementById('adm-p-' + tp).focus(); }
          else { b.disabled = false; b.value = labelOrang(x); UI.toast(r.message, 'error'); }
        };
      });
      document.getElementById('adm-p-manual').onclick = function () { f.Petugas.push({ Nama: '', Nomor: '', Jabatan: '' }); petugas(); var a = el.querySelectorAll('[data-pk="Nama"]'); a[a.length - 1].focus(); };
    }

    function kurang() {
      var k = WAJIB[J.kode].filter(function (x) { return x === 'Petugas' ? !(f.Petugas || []).some(function (p) { return String(p.Nama || '').trim(); }) : !String(f[x] || '').trim(); });
      if (E.massal) k = k.filter(function (x) { return x !== 'Nama'; });
      if (!f.TanggalSurat) k.push('TanggalSurat');
      if (!k.length) return false;
      var kol = FORM[J.kode].filter(function (c) { return c[0] === k[0]; })[0]; UI.toast('Isi dulu: ' + kol[1].replace(/ ?\*/, '').replace(/ \(.*/, '') + '.', 'error');
      panel('isian'); var el = form.querySelector('[data-k="' + k[0] + '"]') || document.getElementById('adm-p-guru'); if (el) el.focus();
      return true;
    }
    function ringkas() {
      if (J.kode === 'KELUAR') return { p: f.Perihal, t: String(f.Kepada).split('\n')[0] };
      if (J.kode === 'TUGAS') { var n = f.Petugas.filter(function (x) { return x.Nama; }); return { p: String(f.Tugas).split('\n')[0], t: n[0].Nama + (n.length > 1 ? ' dan ' + (n.length - 1) + ' lainnya' : '') }; }
      return { p: adalahSK(J.kode) ? isiKan(f.Tentang, f) : f.JudulSurat, t: f.Nama };
    }
    function panel(p) { akar.querySelector('.adm-dua').setAttribute('data-aktif', p); akar.querySelectorAll('[data-panel]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-panel') === p)); }); }
    akar.querySelectorAll('[data-panel]').forEach(function (b) { b.onclick = function () { panel(b.getAttribute('data-panel')); }; });
    async function simpan() {
      if (kurang()) return false;
      if (J.kode === 'TUGAS') f.Petugas = f.Petugas.filter(function (x) { return String(x.Nama || '').trim(); });
      var r = ringkas(), b = document.getElementById('adm-simpan'); b.disabled = true;
      var res = await kirim('surat.save', { Jenis: J.kode, SuratID: E.id, NoSurat: E.no, TanggalSurat: f.TanggalSurat, Perihal: r.p, Tujuan: r.t, Data: f });
      if (document.body.contains(b)) b.disabled = false;
      UI.toast(res.message, res.success ? 'success' : 'error');
      if (!res.success) return false;
      E.id = res.data.SuratID; E.no = res.data.NoSurat; E.kotor = false; inNo.value = E.no; gambar();
      return true;
    }
    var s = document.getElementById('adm-simpan'); if (s) s.onclick = simpan;
    /** Surat harus tersimpan dulu supaya nomornya resmi dan tidak dipakai surat lain */
    var keluar = function (cetak) {
      return async function () {
        if (!E.baca && (!E.id || E.kotor)) { if (kurang()) return; if (!confirm('Surat akan disimpan dulu agar mendapat nomor resmi. Lanjutkan?')) return; if (!(await simpan())) return; if (cetak === true) { UI.toast('Tersimpan. Klik Cetak sekali lagi untuk mencetak.', 'info'); return; } }
        if (cetak === 'wa') { formWa(tab, E.id, f, E.no, ringkas().t); return; }
        keluarkan(tab, f, E.no, ringkas().t, cetak);
      };
    };
    if (!E.massal) document.getElementById('adm-pdf').onclick = keluar(false); if (!E.massal) document.getElementById('adm-cetak').onclick = keluar(true);
    var bw = document.getElementById('adm-wa'); if (bw) bw.onclick = keluar('wa');
    document.getElementById('adm-kembali').onclick = function () {
      if (E.kotor && !E.baca && !confirm('Perubahan belum disimpan. Tinggalkan halaman ini?')) return;
      _edit = null; akar.innerHTML = '<div class="sirfal-card p-6 text-sm text-slate-500">Memuat...</div>'; muatUlang(akar, tab);
    };
    gambar();
  }

  /* ====================================================================
   * 4b. KIRIM LEWAT WHATSAPP (Surat Keluar, Surat Tugas, Surat Keterangan)
   * ==================================================================== */
  function nomorWa(v) { var d = String(v || '').replace(/\D/g, ''); if (d.charAt(0) === '0') d = '62' + d.slice(1); else if (d.charAt(0) === '8') d = '62' + d; return /^628\d{8,12}$/.test(d) ? d : ''; }
  function sapaan(k) { return k.tipe === 'siswa' ? (k.wali ? 'Bapak/Ibu ' + k.wali + ', orang tua/wali dari ' + k.nama : 'Bapak/Ibu orang tua/wali dari ' + k.nama) : (k.nama ? 'Bapak/Ibu ' + k.nama : 'Bapak/Ibu'); }
  async function formWa(tab, id, f, no, tujuan) {
    var r = await kirim('surat.kontak', { SuratID: id });
    if (!r.success) { UI.toast(/tidak dikenal|aksi/i.test(r.message) ? 'Apps Script belum versi 1.19.0.' : r.message, 'error'); return; }
    var W = r.data, daftar = W.kontak, kelas = {}, berkas = null;
    _d.siswa.forEach(function (s) { if (s.ket) kelas[s.ket] = 1; });
    var BLOK = '\n\nSurat dapat dibuka dan diunduh di sini:\n{tautan}\n(berlaku sampai ' + tgl(W.tautan.sampai) + ')';
    var pesan = "Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYth. {nama}\n\nKami dari " + W.madrasah + ' menyampaikan *' + W.surat.Jenis + '* nomor ' + W.surat.NoSurat + ' perihal *' + W.surat.Perihal + '*.' + BLOK + "\n\nTerima kasih.\nWassalamu'alaikum Warahmatullahi Wabarakatuh.";
    var url = global.location.origin + global.location.pathname + '#surat=' + W.tautan.token;
    UI.openModal('Kirim Surat lewat WhatsApp', '<div class="flex flex-col gap-4">' +
      '<p class="text-sm text-slate-600 dark:text-slate-300"><b class="text-slate-900 dark:text-white">' + esc(W.surat.Jenis) + '</b> No. ' + esc(no) + '</p>' +
      '<section><h4 class="font-title font-bold text-sm mb-1">Penerima</h4><p class="text-xs text-slate-500 mb-2">Nomor diambil dari Data Guru &amp; Staf dan nomor wali di Data Siswa &amp; Kartu Pelajar. Nomor yang diubah di sini hanya dipakai untuk pengiriman ini.</p><div id="wa-list"></div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3"><input id="wa-guru" list="wa-dl-guru" autocomplete="off" aria-label="Tambah guru atau staf" placeholder="+ Ketik nama guru/staf" class="' + INPUT + '"><input id="wa-siswa" list="wa-dl-siswa" autocomplete="off" aria-label="Tambah siswa" placeholder="+ Ketik nama siswa" class="' + INPUT + '">' +
        '<select id="wa-kelas" aria-label="Tambah satu kelas" class="' + INPUT + '"><option value="">+ Tambah wali satu kelas</option>' + Object.keys(kelas).sort(function (a, b) { return a.localeCompare(b, 'id', { numeric: true }); }).map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</select><button type="button" id="wa-manual" class="btn-pill btn-outline text-xs">Nomor lain</button></div>' + daftarOrang('wa-dl-guru', 'guru') + daftarOrang('wa-dl-siswa', 'siswa') + '</section>' +
      '<section><label class="' + LABEL + '" for="wa-pesan">Isi pesan</label><textarea id="wa-pesan" rows="10" class="' + INPUT + '">' + esc(pesan) + '</textarea><p class="text-xs text-slate-500 mt-1"><b>{nama}</b> diganti nama penerima, <b>{tautan}</b> diganti alamat surat.</p>' +
        '<label class="flex items-start gap-2 text-sm mt-3"><input type="checkbox" id="wa-taut" checked class="rounded mt-0.5 w-5 h-5 text-green-700"><span>Sertakan tautan surat<span class="block text-xs text-slate-500">Siapa pun yang memegang tautan bisa membuka surat ini tanpa login sampai ' + esc(tgl(W.tautan.sampai)) + '. Hilangkan centang untuk surat yang rahasia, lalu lampirkan PDF-nya sendiri.</span></span></label></section>' +
      '<div class="flex flex-wrap gap-2 border-t border-slate-200 dark:border-white/10 pt-3"><button type="button" id="wa-berkas" class="btn-pill btn-outline text-xs" disabled><span class="material-symbols-outlined text-base">hourglass_empty</span>Menyiapkan PDF...</button><a id="wa-lihat" href="' + esc(url) + '" target="_blank" rel="noopener" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">open_in_new</span>Lihat tautan</a></div></div>');
    var el = document.getElementById('wa-list'), ta = document.getElementById('wa-pesan');
    function gambar() {
      el.innerHTML = (W.belum.length ? '<p class="text-xs rounded-xl bg-warning-bg text-amber-900 p-3 mb-2">Tidak ditemukan di data madrasah: <b>' + esc(W.belum.join(', ')) + '</b>. Tambahkan lewat "Nomor lain".</p>' : '') +
        (daftar.length ? daftar.map(function (k, i) {
          return '<div class="py-3 border-t border-slate-200 dark:border-white/10 grid grid-cols-[1fr_auto] gap-2 items-center"><div class="min-w-0">' +
            (k.tipe === 'lain' ? '<input data-wn="' + i + '" value="' + esc(k.nama) + '" placeholder="Nama penerima" aria-label="Nama penerima ' + (i + 1) + '" class="' + INPUT + ' mb-1.5">' : '<p class="text-sm font-bold text-slate-900 dark:text-white break-words">' + esc(k.nama) + '</p><p class="text-xs text-slate-500 mb-1.5">' + esc(k.tipe === 'siswa' ? 'Siswa ' + k.ket + ' • ke nomor wali' + (k.wali ? ': ' + k.wali : '') : k.ket) + '</p>') +
            '<input data-wa="' + i + '" value="' + esc(k.wa ? '0' + k.wa.slice(2) : k.ketik || '') + '" inputmode="tel" placeholder="Nomor belum ada, isi 08..." aria-label="Nomor WhatsApp ' + esc(k.nama || 'penerima ' + (i + 1)) + '" class="' + INPUT + '"></div>' +
            '<div class="flex items-center gap-1"><button type="button" data-kirim="' + i + '" class="btn-pill text-xs ' + (k.sudah ? 'btn-outline' : 'text-white') + '"' + (k.sudah ? '' : ' style="background:#128C4A"') + '>' + (k.sudah ? 'Buka lagi' : 'Kirim') + '</button><button type="button" data-buang="' + i + '" aria-label="Keluarkan ' + esc(k.nama || 'penerima ' + (i + 1)) + '" class="w-10 h-10 rounded-full flex items-center justify-center text-slate-500"><span class="material-symbols-outlined">close</span></button></div></div>';
        }).join('') : '<p class="text-sm text-slate-500 py-3">Belum ada penerima. Tambahkan guru, siswa, atau nomor lain di bawah.</p>');
      el.querySelectorAll('[data-wn]').forEach(function (b) { b.oninput = function () { daftar[b.getAttribute('data-wn')].nama = b.value; }; });
      el.querySelectorAll('[data-wa]').forEach(function (b) { b.oninput = function () { var k = daftar[b.getAttribute('data-wa')]; k.ketik = b.value; k.wa = nomorWa(b.value); }; });
      el.querySelectorAll('[data-buang]').forEach(function (b) { b.onclick = function () { daftar.splice(Number(b.getAttribute('data-buang')), 1); gambar(); }; });
      el.querySelectorAll('[data-kirim]').forEach(function (b) {
        b.onclick = function () {
          var i = Number(b.getAttribute('data-kirim')), k = daftar[i];
          if (!k.wa) { UI.toast('Isi nomor WhatsApp yang benar dulu, contoh: 081234567890.', 'error'); el.querySelector('[data-wa="' + i + '"]').focus(); return; }
          var isi = ta.value.replace(/\{nama\}/g, function () { return sapaan(k); }).replace(/\{tautan\}/g, function () { return document.getElementById('wa-taut').checked ? url : ''; });
          global.open('https://wa.me/' + k.wa + '?text=' + encodeURIComponent(isi.trim()), '_blank', 'noopener'); k.sudah = true; gambar();
        };
      });
    }
    gambar();
    async function tambah(data) {
      var x = await kirim('surat.kontak', data); if (!x.success) { UI.toast(x.message, 'error'); return; }
      var baru = x.data.kontak.filter(function (k) { return !daftar.some(function (y) { return y.id && y.id === k.id; }); });
      if (!baru.length) UI.toast('Penerima itu sudah ada di daftar.', 'info');
      daftar = daftar.concat(baru); if (document.body.contains(el)) gambar();
    }
    ['guru', 'siswa'].forEach(function (tp) { var b = document.getElementById('wa-' + tp); b.onchange = function () { var x = cocok(b.value, tp); if (!x) return; b.value = ''; var o = {}; o[tp] = x.id; tambah(o); }; });
    var kl = document.getElementById('wa-kelas'); kl.onchange = function () { var v = kl.value; kl.value = ''; if (v) tambah({ kelas: v }); };
    document.getElementById('wa-manual').onclick = function () { daftar.push({ tipe: 'lain', id: '', nama: '', wa: '' }); gambar(); var a = el.querySelectorAll('[data-wn]'); a[a.length - 1].focus(); };
    document.getElementById('wa-taut').onchange = function () {
      if (this.checked) { if (ta.value.indexOf('{tautan}') === -1) ta.value = ta.value.indexOf('\n\nTerima kasih.') > -1 ? ta.value.replace('\n\nTerima kasih.', function (s) { return BLOK + s; }) : ta.value + BLOK; }
      else ta.value = ta.value.replace(BLOK, '').replace(/\{tautan\}/g, '');
      document.getElementById('wa-lihat').classList.toggle('hidden', !this.checked);
    };
    // PDF disiapkan lebih dulu supaya tombol bagikan langsung jalan saat disentuh
    var bb = document.getElementById('wa-berkas');
    if (!(await siapkanPdf())) { if (document.body.contains(bb)) bb.innerHTML = 'PDF gagal disiapkan'; return; }
    var kt = susun(tab, f, no); kt.doc.setProperties({ title: JENIS[tab].nama + ' ' + no });
    try { berkas = new File([kt.doc.output('blob')], namaBerkas(tab, tujuan), { type: 'application/pdf' }); } catch (e) {}
    if (!document.body.contains(bb)) return;
    var bagi = !!(berkas && global.navigator.canShare && global.navigator.canShare({ files: [berkas] }) && global.matchMedia('(pointer: coarse)').matches);
    bb.disabled = false; bb.innerHTML = '<span class="material-symbols-outlined text-base">' + (bagi ? 'share' : 'picture_as_pdf') + '</span>' + (bagi ? 'Bagikan berkas PDF' : 'Unduh PDF');
    bb.onclick = function () { if (bagi) global.navigator.share({ files: [berkas] }).catch(function (e) { if (e && e.name !== 'AbortError') kt.doc.save(berkas.name); }); else kt.doc.save(namaBerkas(tab, tujuan)); };
  }

  /* ====================================================================
   * 4c. SK SAYA (semua akun guru) & SURAT DARI TAUTAN WHATSAPP (tanpa login)
   * ==================================================================== */
  var KE_TAB = {}; Object.keys(JENIS).forEach(function (t) { KE_TAB[JENIS[t].kode] = t; });
  function isiLuar(r) { return Object.assign(isianKosong(KE_TAB[r.Jenis]), r.Data, { TanggalSurat: r.TanggalSurat }); }
  function tombolSurat() { return '<button type="button" data-s="pdf" class="btn-pill btn-primary text-xs"><span class="material-symbols-outlined text-base">picture_as_pdf</span>Unduh PDF</button><button type="button" data-s="cetak" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">print</span>Cetak</button>'; }
  function pasangSurat(kotak, r) {
    kotak.querySelectorAll('[data-s]').forEach(function (b) {
      b.onclick = async function () { b.disabled = true; await keluarkan(KE_TAB[r.Jenis], isiLuar(r), r.NoSurat, r.Tujuan, b.getAttribute('data-s') === 'cetak'); b.disabled = false; };
    });
  }
  async function pratinjau(el, r) {
    if (!(await siapkanPdf())) { el.innerHTML = '<p class="text-sm text-danger p-6 text-center">Surat belum bisa ditampilkan. Periksa koneksi internet lalu muat ulang halaman.</p>'; return; }
    if (document.body.contains(el)) el.innerHTML = susun(KE_TAB[r.Jenis], isiLuar(r), r.NoSurat).svg();
  }
  function skSaya(main) {
    main.innerHTML = '<div id="adm-akar" class="view-enter"><div class="sirfal-card p-6 text-sm text-slate-500">Memuat SK Saya...</div></div>';
    var akar = document.getElementById('adm-akar');
    kirim('surat.saya', {}).then(function (res) {
      if (!document.body.contains(akar)) return;
      if (!res.success) {
        akar.innerHTML = '<div class="sirfal-card p-6 flex flex-col gap-3 items-start"><p class="text-sm text-danger">' + esc(/tidak dikenal|aksi/i.test(res.message) ? 'SK Saya belum aktif di server. Pastikan Apps Script sudah versi 1.19.0.' : res.message) + '</p><button type="button" id="adm-ulang" class="btn-pill btn-outline text-xs">Coba Lagi</button></div>';
        document.getElementById('adm-ulang').onclick = function () { skSaya(main); }; return;
      }
      _d = res.data; daftar();
    });
    function daftar() {
      var rows = _d.rows;
      akar.innerHTML = '<div class="sirfal-card p-5 flex flex-col gap-3"><div><h2 class="font-title font-bold text-lg">SK Saya</h2><p class="text-xs text-slate-500">' + (rows.length ? rows.length + ' SK atas nama ' + esc(_d.nama) : 'SK Guru dan SK Yayasan atas nama Anda tampil di sini.') + '</p></div>' +
        (_d.ttdDibatasi && rows.some(function (r) { return r.Data.PakaiTtd === 'Ya' || r.Data.PakaiStempel === 'Ya'; }) ? '<p class="text-xs rounded-xl bg-info-bg text-info p-3">Tanda tangan dan stempel tidak ikut tercetak karena pemakaiannya dibatasi Superadmin. Mintalah tanda tangan basah atau berkas bertanda tangan ke madrasah.</p>' : '') +
        (rows.length ? '<div class="flex flex-col">' + rows.map(function (r, i) {
          return '<div data-sk="' + i + '" class="py-4 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-x-4 gap-y-3"><div class="flex-1 min-w-[220px]"><p class="text-xs font-semibold text-light-primary dark:text-dark-primary">' + esc(JENIS[KE_TAB[r.Jenis]].nama) + '</p><p class="font-bold text-sm text-slate-900 dark:text-white break-words">' + esc(r.Perihal) + '</p><p class="text-xs text-slate-500 mt-0.5">' + esc([r.NoSurat, tgl(r.TanggalSurat)].join(' • ')) + '</p></div>' +
            '<div class="flex flex-wrap gap-2"><button type="button" data-lihat="' + i + '" class="btn-pill btn-outline text-xs"><span class="material-symbols-outlined text-base">visibility</span>Lihat</button>' + tombolSurat() + '</div></div>';
        }).join('') + '</div>' : '<p class="text-sm text-slate-500 py-6 text-center">' + (_d.terhubung ? 'Belum ada SK atas nama Anda. SK muncul otomatis setelah dibuat di menu Administrasi.' : 'Akun ini belum terhubung ke Data Guru &amp; Staf, jadi SK belum bisa ditampilkan.') + '</p>') + '</div>';
      akar.querySelectorAll('[data-sk]').forEach(function (k) { pasangSurat(k, rows[Number(k.getAttribute('data-sk'))]); });
      akar.querySelectorAll('[data-lihat]').forEach(function (b) { b.onclick = function () { lihat(rows[Number(b.getAttribute('data-lihat'))]); }; });
    }
    function lihat(r) {
      akar.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-3 mb-4"><div class="flex items-center gap-2 min-w-0"><button type="button" id="adm-kembali" aria-label="Kembali ke daftar" class="w-11 h-11 shrink-0 rounded-full bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/10 flex items-center justify-center"><span class="material-symbols-outlined">arrow_back</span></button><h2 class="font-title font-bold text-lg break-words min-w-0">' + esc(JENIS[KE_TAB[r.Jenis]].nama) + '</h2></div><div class="flex flex-wrap gap-2">' + tombolSurat() + '</div></div><div id="adm-pratinjau"><p class="text-sm text-slate-500 p-6 text-center">Menyiapkan SK...</p></div>';
      pasangSurat(akar, r); document.getElementById('adm-kembali').onclick = daftar; pratinjau(document.getElementById('adm-pratinjau'), r); global.scrollTo(0, 0);
    }
  }
  async function renderTautan(root, token) {
    var kartu = function (h) { return '<main class="min-h-dvh py-8 px-4 max-w-3xl mx-auto flex flex-col gap-5 view-enter">' + h + '</main>'; };
    root.innerHTML = kartu('<div class="sirfal-card p-6 text-sm text-slate-500 text-center">Membuka surat...</div>');
    var r = await kirim('public.surat', { t: token });
    if (global.location.hash !== '#surat=' + token) return;   // sudah pindah halaman
    if (!r.success) { root.innerHTML = kartu('<div class="sirfal-card p-6 flex flex-col items-center gap-4 text-center"><span class="material-symbols-outlined text-4xl text-slate-400">link_off</span><p class="text-sm">' + esc(r.message) + '</p><a href="#landing" class="btn-pill btn-outline text-xs">Ke halaman madrasah</a></div>'); return; }
    _d = r.data; _edit = null; var s = r.data.surat;
    root.innerHTML = kartu('<header class="sirfal-card p-5 flex flex-wrap items-center justify-between gap-4"><div class="flex-1 min-w-[220px]"><p class="text-xs text-slate-500">' + esc(_d.kop.nama) + '</p><h1 class="font-headline font-bold text-lg text-slate-900 dark:text-white break-words">' + esc(JENIS[KE_TAB[s.Jenis]].nama) + ': ' + esc(s.Perihal) + '</h1><p class="text-xs text-slate-500 mt-1">No. ' + esc(s.NoSurat) + ' • ' + esc(tgl(s.TanggalSurat)) + '</p></div><div class="flex flex-wrap gap-2">' + tombolSurat() + '</div></header><div id="adm-pratinjau"><p class="text-sm text-slate-500 p-6 text-center">Menyiapkan surat...</p></div><p class="text-xs text-slate-500 text-center">Tautan ini berlaku sampai ' + esc(tgl(r.data.sampai)) + '.</p>');
    pasangSurat(root, s); pratinjau(document.getElementById('adm-pratinjau'), s);
  }

  function formSetelan(akar, tab) {
    var st = _d.setelan, inp = function (n, l, v, ph) { return '<div><label class="' + LABEL + '" for="st-' + n + '">' + l + '</label><input id="st-' + n + '" name="' + n + '" value="' + esc(v || '') + '" placeholder="' + esc(ph || '') + '" class="' + INPUT + '"></div>'; };
    UI.openModal('Kop & Nomor Surat', '<form id="adm-st" class="flex flex-col gap-3">' +
      '<div><label class="' + LABEL + '" for="st-gaya">Gaya kop surat</label><select id="st-gaya" name="gaya" class="' + INPUT + '">' + [['hijau', 'Hijau madrasah (garis hijau & emas)'], ['klasik', 'Klasik hitam putih (garis ganda)'], ['modern', 'Modern (teks rata kiri)']].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === st.gaya ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
      inp('barisAtas', 'Baris di atas nama madrasah (boleh kosong)', st.barisAtas, 'Contoh: Yayasan Sirojul Athfal') + inp('barisBawah', 'Baris di bawah nama madrasah (boleh kosong)', st.barisBawah, 'Contoh: NSM ... NPSN ... Terakreditasi B') + inp('tempat', 'Tempat penandatanganan', st.tempat, _d.kop.tempat || 'Contoh: Bogor') +
      '<p class="text-xs text-slate-500">Nama, alamat, telepon, dan email mengikuti Pengaturan Landing Page. Nama kepala mengikuti Data Guru & Staf.</p>' +
      '<p class="font-bold text-sm pt-2">Kop SK Yayasan</p>' + inp('y_nama', 'Nama yayasan', yayasan().nama) + inp('y_baris', 'Baris kedua (akta notaris)', yayasan().baris) + inp('y_alamat', 'Baris alamat', yayasan().alamat) + inp('y_ketua', 'Nama Ketua Yayasan', yayasan().ketua, 'Penanda tangan SK Yayasan') +
      '<p class="font-bold text-sm pt-2">Format nomor surat</p>' + Object.keys(JENIS).map(function (t) { return inp('n_' + JENIS[t].kode, JENIS[t].nama, st.nomor[JENIS[t].kode]); }).join('') +
      '<p class="text-xs text-slate-500"><b>{no}</b> = nomor urut, <b>{bulan}</b> = bulan romawi, <b>{bln}</b> = bulan angka, <b>{tahun}</b> = tahun. Nomor urut mulai dari 001 setiap tahun untuk tiap jenis surat.</p>' +
      '<div class="flex justify-end gap-2 pt-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="submit" class="btn-pill btn-primary text-xs">Simpan</button></div></form>');
    var form = document.getElementById('adm-st');
    form.onsubmit = async function (e) {
      e.preventDefault(); var v = {}, b = form.querySelector('[type=submit]'); new FormData(form).forEach(function (x, k) { v[k] = x; });
      var nomor = {}; Object.keys(JENIS).forEach(function (t) { nomor[JENIS[t].kode] = v['n_' + JENIS[t].kode]; });
      b.disabled = true; var r = await kirim('surat.setelanSave', { gaya: v.gaya, barisAtas: v.barisAtas, barisBawah: v.barisBawah, tempat: v.tempat, nomor: nomor, yayasan: { nama: v.y_nama, baris: v.y_baris, alamat: v.y_alamat, ketua: v.y_ketua } }); b.disabled = false;
      UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) { UI.closeModal(); muatUlang(akar, tab); }
    };
  }

  /* ====================================================================
   * 5. GAMBAR TANDA TANGAN & STEMPEL (Superadmin)
   * ==================================================================== */
  /** Hapus latar kertas (termasuk yang agak gelap karena foto), potong tepi kosong, hasil PNG transparan */
  function olahGambar(img, hapusLatar) {
    var sk = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), W = Math.max(1, Math.round(img.naturalWidth * sk)), H = Math.max(1, Math.round(img.naturalHeight * sk));
    var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
    var im = x.getImageData(0, 0, W, H), d = im.data, i, n = W * H, bening = 0;
    for (i = 0; i < n; i++) if (d[i * 4 + 3] < 200) bening++;
    if (hapusLatar && bening < n * 0.03) {
      // terang kertas dihitung per kotak lalu dihaluskan, supaya bayangan foto ikut hilang
      var G = 12, peta = [], semua = [], gx, gy, px, py;
      var persen = function (a) { a.sort(function (p, q) { return p - q; }); return a[Math.floor(a.length * 0.85)] || 255; };
      for (gy = 0; gy < G; gy++) for (gx = 0; gx < G; gx++) {
        var a = []; for (py = Math.floor(gy * H / G); py < (gy + 1) * H / G; py += 3) for (px = Math.floor(gx * W / G); px < (gx + 1) * W / G; px += 3) { i = (py * W + px) * 4; a.push(Math.min(d[i], d[i + 1], d[i + 2])); }
        peta.push(persen(a)); semua = semua.concat(a);
      }
      var umum = persen(semua); peta = peta.map(function (v) { return Math.max(v, umum * 0.72); });
      for (py = 0; py < H; py++) for (px = 0; px < W; px++) {
        var fx = Math.max(0, Math.min(G - 1.001, px * G / W - 0.5)), fy = Math.max(0, Math.min(G - 1.001, py * G / H - 0.5)), x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
        var bg = (peta[y0 * G + x0] * (1 - ax) + peta[y0 * G + x0 + 1] * ax) * (1 - ay) + (peta[(y0 + 1) * G + x0] * (1 - ax) + peta[(y0 + 1) * G + x0 + 1] * ax) * ay;
        i = (py * W + px) * 4; var t = Math.max(0, Math.min(1, ((bg - Math.min(d[i], d[i + 1], d[i + 2])) / bg - 0.14) / 0.3)), al = t * t * (3 - 2 * t);
        if (al > 0 && al < 1) for (var q = 0; q < 3; q++) d[i + q] = Math.max(0, Math.min(255, (d[i + q] - (1 - al) * bg) / al));
        d[i + 3] = Math.round(al * 255);
      }
      x.putImageData(im, 0, 0);
    }
    // potong tepi kosong; baris/kolom dengan bintik sangat sedikit diabaikan
    var kol = new Array(W).fill(0), brs = new Array(H).fill(0); for (i = 0; i < n; i++) if (d[i * 4 + 3] > 90) { kol[i % W]++; brs[Math.floor(i / W)]++; }
    var tepi = function (a) { var m = 0, z = a.length - 1; while (m < z && a[m] < 2) m++; while (z > m && a[z] < 2) z--; return [m, z]; }, kx = tepi(kol), ky = tepi(brs);
    var w = kx[1] - kx[0] + 1, h = ky[1] - ky[0] + 1; if (w < 8 || h < 8) return '';
    var s2 = Math.min(1, 640 / Math.max(w, h)), o = document.createElement('canvas'); o.width = Math.round(w * s2); o.height = Math.round(h * s2);
    var ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(c, kx[0], ky[0], w, h, 0, 0, o.width, o.height); return o.toDataURL('image/png');
  }

  async function formGambar(akar, tab) {
    if (!(await siapkanPdf())) { UI.toast('Gambar gagal dimuat. Periksa koneksi internet lalu coba lagi.', 'error'); return; }
    var info = JSON.parse(JSON.stringify((_d.gambar || {}).slot || {})), asli = {}, akses = _d.setelan.ttdAkses;
    var pihak = [['madrasah', 'Madrasah', _d.kop.kepala, 'Kepala Madrasah', [['ttd_kepala', 'Tanda tangan', 40], ['stempel_madrasah', 'Stempel', 32]]], ['yayasan', 'Yayasan', yayasan().ketua, 'Ketua Yayasan', [['ttd_yayasan', 'Tanda tangan', 40], ['stempel_yayasan', 'Stempel', 32], ['logo_yayasan', 'Logo kop (ganti logo bawaan)', 23]]]];
    var st = {}; pihak.forEach(function (p) { p[4].forEach(function (s) { var a = info[s[0]], g = _gbr[s[0]]; st[s[0]] = { ada: !!(a && g), src: g && g.src, w: g && g.w, h: g && g.h, lebar: a ? a.lebar : s[2], dx: a ? a.dx : 0, dy: a ? a.dy : 0, ubah: false, baru: false }; }); });
    var geser = function (n, k, l, a, b) { return '<label class="block text-xs text-slate-600 dark:text-slate-300">' + l + '<input type="range" min="' + a + '" max="' + b + '" step="1" value="' + st[n][k] + '" data-g="' + n + '" data-gk="' + k + '" class="w-full accent-green-700"></label>'; };
    UI.openModal('Tanda Tangan & Stempel', '<div class="flex flex-col gap-4">' +
      '<p class="text-sm text-slate-600 dark:text-slate-300">Tanda tangani atau cap di kertas putih polos, foto dari atas, lalu unggah. Latar kertas dihapus otomatis.</p>' +
      '<div><label class="' + LABEL + '" for="adm-akses">Siapa yang boleh memasang gambar ini di surat</label><select id="adm-akses" class="' + INPUT + '"><option value="semua">Semua peran di menu Administrasi</option><option value="superadmin"' + (akses === 'superadmin' ? ' selected' : '') + '>Hanya Superadmin</option></select></div>' +
      pihak.map(function (p) {
        return '<section class="border-t border-slate-200 dark:border-white/10 pt-3"><h4 class="font-title font-bold text-sm mb-2">' + p[1] + '</h4><svg id="adm-contoh-' + p[0] + '" viewBox="0 0 100 52" role="img" aria-label="Contoh posisi tanda tangan ' + p[1] + '" class="w-full max-w-sm mx-auto block rounded-xl border border-slate-200 dark:border-white/10 bg-white mb-3" style="font-family:\'Times New Roman\',serif"></svg>' +
          p[4].map(function (s) {
            var n = s[0], logo = n === 'logo_yayasan';
            return '<div class="mb-4"><p class="' + LABEL + '">' + s[1] + '</p><div class="flex flex-wrap items-center gap-2"><label class="btn-pill btn-outline text-xs cursor-pointer"><span class="material-symbols-outlined text-base">upload</span><span data-lbl="' + n + '"></span><input type="file" accept="image/png,image/jpeg,image/webp" data-file="' + n + '" class="sr-only"></label><button type="button" data-hps="' + n + '" class="btn-pill btn-outline text-xs text-danger">Hapus</button>' + (logo ? '<img data-img="' + n + '" alt="Logo yayasan" class="h-14 bg-white rounded">' : '') + '</div>' +
              (logo ? '' : '<div data-atur="' + n + '" class="grid grid-cols-3 gap-3 mt-2">' + geser(n, 'lebar', 'Ukuran', 15, 65) + geser(n, 'dx', 'Kiri / kanan', -30, 30) + geser(n, 'dy', 'Atas / bawah', -18, 18) + '</div>') + '</div>';
          }).join('') + '</section>';
      }).join('') +
      '<label class="flex items-center gap-2 text-sm"><input type="checkbox" id="adm-latar" checked class="rounded border-slate-300 text-green-700">Hapus latar kertas otomatis</label>' +
      '<div class="flex justify-end gap-2"><button type="button" onclick="UI.closeModal()" class="btn-pill btn-outline text-xs">Batal</button><button type="button" id="adm-g-simpan" class="btn-pill btn-primary text-xs">Simpan</button></div></div>');
    var M = document.getElementById('modal-root');
    function segar() {
      pihak.forEach(function (p) {
        // kotak contoh 100x52 mm; x=30 setara awal kolom tanda tangan di surat, y nama = 41
        var g = '', X = 30, Y = 41; p[4].slice(0, 2).forEach(function (s, i) { var o = st[s[0]]; if (!o.src) return; var w = o.lebar, h = w * o.h / o.w; if (h > 45) { w *= 45 / h; h = 45; } g += '<image href="' + o.src + '" x="' + (X + (i ? 1 : 22) + o.dx - w / 2) + '" y="' + (Y - 12.5 + o.dy - h / 2) + '" width="' + w + '" height="' + h + '"/>'; });
        document.getElementById('adm-contoh-' + p[0]).innerHTML = '<text x="' + X + '" y="14" font-size="4.2">' + p[3] + ',</text><text x="' + X + '" y="' + Y + '" font-size="4.2" font-weight="700" text-decoration="underline">' + esc(p[2] || '................................') + '</text>' + g;
        p[4].forEach(function (s) {
          var n = s[0], o = st[n]; M.querySelector('[data-lbl="' + n + '"]').textContent = o.src ? 'Ganti gambar' : 'Pilih gambar'; M.querySelector('[data-hps="' + n + '"]').classList.toggle('hidden', !o.src);
          var a = M.querySelector('[data-atur="' + n + '"]'); if (a) a.classList.toggle('hidden', !o.src); var im = M.querySelector('[data-img="' + n + '"]'); if (im) { im.src = o.src || 'img/logo.png'; }
        });
      });
    }
    async function pasang(n) {
      var src = olahGambar(asli[n], document.getElementById('adm-latar').checked && n !== 'logo_yayasan'), u = src && await ukuran(src);
      if (!u) { UI.toast('Goresan tidak terbaca di gambar itu. Coba foto yang lebih terang dan jelas.', 'error'); return; }
      Object.assign(st[n], { src: src, w: u.w, h: u.h, ubah: true, baru: true }); segar();
    }
    M.querySelectorAll('[data-file]').forEach(function (b) {
      b.onchange = async function () {
        var n = b.getAttribute('data-file'), file = b.files[0]; b.value = ''; if (!file) return;
        var url = URL.createObjectURL(file), u = await ukuran(url); URL.revokeObjectURL(url);
        if (!u) { UI.toast('File itu tidak bisa dibuka. Pakai gambar JPG atau PNG.', 'error'); return; }
        asli[n] = u.el; pasang(n);
      };
    });
    document.getElementById('adm-latar').onchange = async function () { for (var n in asli) if (st[n].src) await pasang(n); };
    M.querySelectorAll('[data-hps]').forEach(function (b) { b.onclick = function () { var n = b.getAttribute('data-hps'); delete asli[n]; Object.assign(st[n], { src: '', ubah: st[n].ada, baru: false }); segar(); }; });
    M.querySelectorAll('[data-g]').forEach(function (b) { b.oninput = function () { var o = st[b.getAttribute('data-g')]; o[b.getAttribute('data-gk')] = Number(b.value); o.ubah = true; segar(); }; });
    document.getElementById('adm-g-simpan').onclick = async function () {
      var b = this, ak = document.getElementById('adm-akses').value, gagal = false, ada = 0; b.disabled = true; b.textContent = 'Menyimpan...';
      if (ak !== akses) { var r0 = await kirim('surat.setelanSave', Object.assign({}, _d.setelan, { ttdAkses: ak })); if (!r0.success) { UI.toast(r0.message, 'error'); gagal = true; } else { akses = ak; ada++; } }
      for (var n in st) {
        var o = st[n]; if (gagal || !o.ubah) continue;
        var r = await kirim('surat.gambarSave', o.src ? { slot: n, gambar: o.baru ? o.src : '', lebar: o.lebar, dx: o.dx, dy: o.dy } : { slot: n, hapus: true });
        if (r.success) { o.ubah = false; o.ada = !!o.src; ada++; } else { UI.toast(r.message, 'error'); gagal = true; }
      }
      if (gagal) { b.disabled = false; b.textContent = 'Simpan'; if (ada) segarkanData(); return; }
      UI.closeModal(); if (ada) UI.toast('Tanda tangan & stempel disimpan.', 'success'); muatUlang(akar, tab);
    };
    async function segarkanData() { var r = await kirim('surat.list', { Jenis: JENIS[tab].kode }); if (r.success) { _d = r.data; _d.tab = tab; } }
    segar();
  }

  // v1.16.0: kop, tanda tangan & mesin kertas dipakai bersama menu Administrasi Ujian/Ulangan
  global.AdministrasiView = { render: render, renderTautan: renderTautan, mesin: { Kertas: Kertas, kop: kopSurat, judul: judul, ttd: tandaTangan, gambarTtd: gambarTtd, bersih: bersih, logo: function () { return _logo; }, pakai: function (d) { _d = d; return siapkanPdf(); } } };
})(window);
