/**
 * grafik3d.js — v1.26.0 Grafik 3 dimensi ringan (SVG + CSS, tanpa pustaka luar)
 * Tinggi batang & isi tabung selalu sebanding dengan nilainya (mulai dari nol, tanpa perspektif),
 * jadi kesan 3 dimensi tidak mengubah arti angka. Setiap nilai juga ditulis dengan angka.
 */
(function (global) {
  'use strict';
  var WARNA = { guru: '#15803D', siswa: '#2563EB', bayar: '#C2700C', keluar: '#A21CAF', netral: '#64748B', buruk: '#DC2626' };
  var _id = 0;
  function esc(s) { return UI.esc(s); }
  function campur(hex, ke, k) {
    var a = parseInt(hex.slice(1), 16), b = parseInt(ke.slice(1), 16), o = '#';
    [16, 8, 0].forEach(function (s) { var x = (a >> s) & 255, y = (b >> s) & 255; o += ('0' + Math.round(x + (y - x) * k).toString(16)).slice(-2); });
    return o;
  }
  function terang(h, k) { return campur(h, '#FFFFFF', k); }
  function gelap(h, k) { return campur(h, '#04140A', k); }

  /** Tabung kaca berisi cairan. persen null = belum ada data. */
  function tabung(o) {
    var id = 'g3t' + (++_id), W = 132, H = 176, rx = 44, ry = 13, cx = W / 2, atas = 24, bawah = H - 22, tinggi = bawah - atas;
    var ada = o.persen !== null && o.persen !== undefined, p = ada ? Math.max(0, Math.min(100, o.persen)) : 0, y = bawah - tinggi * p / 100, w = o.warna;
    var badan = function (y1, y2) { return 'M' + (cx - rx) + ',' + y1 + 'A' + rx + ',' + ry + ' 0 0 0 ' + (cx + rx) + ',' + y1 + 'V' + y2 + 'A' + rx + ',' + ry + ' 0 0 1 ' + (cx - rx) + ',' + y2 + 'Z'; };
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="g3-tabung" role="img" aria-label="' + esc(o.label) + ': ' + (ada ? String(o.persen).replace('.', ',') + ' persen' : 'belum ada data') + '">' +
      '<defs><linearGradient id="' + id + 'c" x1="0" x2="1"><stop offset="0" stop-color="' + gelap(w, .35) + '"/><stop offset=".28" stop-color="' + terang(w, .28) + '"/><stop offset=".6" stop-color="' + w + '"/><stop offset="1" stop-color="' + gelap(w, .45) + '"/></linearGradient>' +
        '<linearGradient id="' + id + 'k" x1="0" x2="1"><stop offset="0" stop-color="#94A3B8" stop-opacity=".45"/><stop offset=".25" stop-color="#FFFFFF" stop-opacity=".55"/><stop offset=".6" stop-color="#CBD5E1" stop-opacity=".18"/><stop offset="1" stop-color="#64748B" stop-opacity=".45"/></linearGradient>' +
        '<clipPath id="' + id + 'p"><path d="' + badan(atas, bawah) + '"/><ellipse cx="' + cx + '" cy="' + atas + '" rx="' + rx + '" ry="' + ry + '"/></clipPath></defs>' +
      '<ellipse cx="' + cx + '" cy="' + (bawah + 9) + '" rx="' + (rx + 9) + '" ry="' + (ry + 3) + '" class="g3-bayang"/>' +
      '<path d="' + badan(atas, bawah) + '" class="g3-kaca"/>' +
      (p > 0 ? '<g clip-path="url(#' + id + 'p)"><g class="g3-isi" style="--t:' + (bawah - y + 20).toFixed(1) + 'px"><path d="' + badan(y, bawah + 1) + '" fill="url(#' + id + 'c)"/><ellipse cx="' + cx + '" cy="' + y.toFixed(1) + '" rx="' + rx + '" ry="' + ry + '" fill="' + terang(w, .42) + '"/><ellipse cx="' + (cx - 8) + '" cy="' + (y - 1).toFixed(1) + '" rx="' + (rx * .5) + '" ry="' + (ry * .4) + '" fill="#FFFFFF" fill-opacity=".35"/></g></g>' : '') +
      '<path d="' + badan(atas, bawah) + '" fill="url(#' + id + 'k)"/>' +
      '<ellipse cx="' + cx + '" cy="' + atas + '" rx="' + rx + '" ry="' + ry + '" class="g3-bibir"/>' +
      [25, 50, 75].map(function (g) { var gy = bawah - tinggi * g / 100; return '<path d="M' + (cx + rx - 1) + ',' + gy + 'h7" class="g3-ukur"/>'; }).join('') + '</svg>';
  }

  /**
   * Batang 3 dimensi. labels: [...]; seri: [{ nama, warna, nilai: [angka|null] }]
   * opts: { maks, format(v), ringkas(v), kosong, tinggi, label, warnaTiap: [..] }
   */
  function batang(labels, seri, opts) {
    opts = opts || {};
    var fmt = opts.format || function (v) { return Number(v).toLocaleString('id-ID'); }, rk = opts.ringkas || Charts.ringkas;
    var W = opts.lebar || 560, H = opts.tinggi || 250, kiri = opts.tanpaSumbu ? 8 : 46, kanan = 20, dx = 11, dy = 8, atas = 30, bawah = opts.kaki || 32;
    var puncak = 0, adaData = false;
    seri.forEach(function (s) { s.nilai.forEach(function (v) { if (v !== null && v !== undefined) { if (v > 0 || opts.maks) adaData = true; puncak = Math.max(puncak, v); } }); });
    if (!adaData) return '<div class="g3-kosong"><span class="material-symbols-outlined">bar_chart</span><p>' + esc(opts.kosong || 'Belum ada data.') + '</p></div>';
    var maks = opts.maks || skala(puncak), pw = W - kiri - kanan, ph = H - atas - bawah, teks = '', dasar = H - bawah, Y = function (v) { return dasar - v / maks * ph; };
    var gw = pw / labels.length, bw = Math.min(opts.lebarBatang || 30, gw * .74 / seri.length - 3), s = '', i;
    // dinding belakang, lantai, garis bantu
    s += '<path d="M' + (kiri + dx) + ',' + (atas - dy) + 'H' + (W - kanan + dx) + 'V' + (dasar - dy) + 'H' + (kiri + dx) + 'Z" class="g3-dinding"/><path d="M' + kiri + ',' + dasar + 'L' + (kiri + dx) + ',' + (dasar - dy) + 'H' + (W - kanan + dx) + 'L' + (W - kanan) + ',' + dasar + 'Z" class="g3-lantai"/>';
    for (i = 0; i <= 4; i++) { var gv = maks * i / 4, gy = Y(gv); s += '<path d="M' + kiri + ',' + gy + 'l' + dx + ',' + (-dy) + 'H' + (W - kanan + dx) + '" class="g3-garis"/>' + (opts.tanpaSumbu ? '' : '<text x="' + (kiri - 7) + '" y="' + (gy + 4) + '" text-anchor="end" class="g3-sumbu">' + esc(opts.maks === 100 ? gv + '%' : rk(gv)) + '</text>'); }
    labels.forEach(function (lb, g) {
      var x0 = kiri + g * gw + (gw - (bw + 3) * seri.length + 3) / 2;
      seri.forEach(function (se, k) {
        var v = se.nilai[g], x = x0 + k * (bw + 3), w = (opts.warnaTiap && opts.warnaTiap[g]) || se.warna, t = '<b>' + esc(lb) + '</b><br>' + esc(se.nama) + ': ' + (v === null || v === undefined ? 'belum ada data' : esc(fmt(v)));
        if (v === null || v === undefined) { s += '<g data-tip="' + esc(t) + '"><rect x="' + x + '" y="' + atas + '" width="' + bw + '" height="' + ph + '" fill="transparent"/><path d="M' + (x + 3) + ',' + (dasar - 3) + 'h' + (bw - 6) + '" class="g3-nihil"/></g>'; return; }
        var y = Math.min(Y(v), v > 0 ? dasar - 2 : dasar), h = dasar - y, id = 'g3b' + (++_id);
        s += '<g data-tip="' + esc(t) + '"><rect x="' + x + '" y="' + atas + '" width="' + (bw + dx) + '" height="' + ph + '" fill="transparent"/>' +
          (h > 0 ? '<defs><linearGradient id="' + id + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="' + terang(w, .2) + '"/><stop offset="1" stop-color="' + w + '"/></linearGradient></defs>' +
          '<g class="g3-naik" style="transform-origin:0 ' + dasar + 'px;animation-delay:' + (g * 50 + k * 60) + 'ms"><path d="M' + (x + bw) + ',' + y + 'l' + dx + ',' + (-dy) + 'V' + (dasar - dy) + 'L' + (x + bw) + ',' + dasar + 'Z" fill="' + gelap(w, .32) + '"/><path d="M' + x + ',' + y + 'l' + dx + ',' + (-dy) + 'h' + bw + 'l' + (-dx) + ',' + dy + 'Z" fill="' + terang(w, .42) + '"/><rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + h + '" fill="url(#' + id + ')"/></g>' : '') +
          '</g>';
        teks += (bw >= 15 || seri.length === 1 ? '<text x="' + (x + bw / 2 + (h > 0 ? dx / 2 : 0)) + '" y="' + (y - (h > 0 ? dy : 0) - 5) + '" text-anchor="middle" class="g3-angka">' + esc(opts.angka ? opts.angka(v) : opts.maks === 100 ? String(Math.round(v)) + '%' : v ? rk(v) : '0') + '</text>' : '');
      });
      var kata = opts.lipat ? lipat(lb, Math.max(8, Math.floor(gw / 6.2))) : [lb];
      s += kata.map(function (t, n) { return '<text x="' + (kiri + g * gw + gw / 2) + '" y="' + (dasar + 17 + n * 12) + '" text-anchor="middle" class="g3-label">' + esc(t) + '</text>'; }).join('');
    });
    var legenda = seri.length > 1 ? '<div class="g3-legenda">' + seri.map(function (x) { return '<span><i style="background:' + x.warna + '"></i>' + esc(x.nama) + '</span>'; }).join('') + '</div>' : '';
    return legenda + '<div class="g3-geser"><svg viewBox="0 0 ' + W + ' ' + H + '" style="min-width:' + Math.round(Math.min(W * .86, opts.minLebar || 1e4)) + 'px" class="g3-batang" role="img" aria-label="' + esc(opts.label || 'Grafik batang') + '">' + s + teks + '</svg></div>';
  }
  function lipat(t, n) {
    var b = [], c = '';
    String(t).split(' ').forEach(function (k) { if ((c + ' ' + k).trim().length > n && c) { b.push(c); c = k; } else c = (c + ' ' + k).trim(); });
    if (c) b.push(c);
    if (b.length > 3) { b = b.slice(0, 3); b[2] = b[2].slice(0, Math.max(3, n - 1)) + '…'; }
    return b.map(function (x) { return x.length > n + 3 ? x.slice(0, n + 1) + '…' : x; });
  }
  function skala(m) { if (m <= 12) return Math.max(4, Math.ceil(m / 4) * 4); var p = Math.pow(10, Math.floor(Math.log10(m))), l = [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8, 10]; for (var i = 0; i < l.length; i++) if (l[i] * p >= m) return l[i] * p; return 10 * p; }

  /** Aktifkan keterangan saat disentuh & kemiringan kartu mengikuti kursor */
  function hidupkan(akar) {
    if (!akar) return;
    akar.querySelectorAll('[data-akhir] .g3-geser').forEach(function (g) { g.scrollLeft = g.scrollWidth; });   // data terbaru terlihat lebih dulu di HP
    var tip = document.getElementById('g3-tip');
    if (!tip) { tip = document.createElement('div'); tip.id = 'g3-tip'; document.body.appendChild(tip); }
    var sembunyi = function () { tip.style.display = 'none'; };
    sembunyi();
    akar.querySelectorAll('[data-tip]').forEach(function (g) {
      var tampil = function (e) {
        tip.innerHTML = g.getAttribute('data-tip'); tip.style.display = 'block';
        var t = e.touches ? e.touches[0] : e;
        tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, t.clientX + 12)) + 'px'; tip.style.top = Math.max(8, t.clientY - tip.offsetHeight - 12) + 'px';
      };
      g.addEventListener('mousemove', tampil); g.addEventListener('mouseleave', sembunyi);
      g.addEventListener('touchstart', tampil, { passive: true }); g.addEventListener('touchend', function () { setTimeout(sembunyi, 1500); });
    });
    if (!global.matchMedia || !matchMedia('(hover:hover) and (pointer:fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    akar.querySelectorAll('.g3-kartu').forEach(function (k) {
      k.addEventListener('pointermove', function (e) { var r = k.getBoundingClientRect(); k.style.setProperty('--ry', ((e.clientX - r.left) / r.width * 10 - 5).toFixed(1) + 'deg'); k.style.setProperty('--rx', (4 - (e.clientY - r.top) / r.height * 8).toFixed(1) + 'deg'); });
      k.addEventListener('pointerleave', function () { k.style.removeProperty('--ry'); k.style.removeProperty('--rx'); });
    });
  }
  global.Grafik3D = { tabung: tabung, batang: batang, hidupkan: hidupkan, WARNA: WARNA };
})(window);
