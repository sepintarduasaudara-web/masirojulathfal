/**
 * dasborsuper.js — v1.27.0 Dasbor Superadmin satu layar
 * Kiri: angka utama. Kanan: batang tagihan, kehadiran per kelas, donat pengeluaran, dua meteran, selisih kas.
 * Data per bulan (Juli–Juni) dari server; memilih bulan tidak memuat ulang.
 */
(function (global) {
  'use strict';
  var _bulan = null, W = { utama: '#2A9DB5', langit: '#2BB8F0', abu: '#C3CAD1', kuning: '#F5B800', merah: '#F4524F', tua: '#31577F' };
  var DONAT = ['#2A8299', '#4F8EDC', '#B09FCB', '#F5B800', '#7C8794', '#31577F'];
  var NAMA = ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni'];
  var esc = function (s) { return UI.esc(s); }, rp = function (n) { return Exporter.formatRp(Math.round(n)).replace(' ', '\u00a0'); };
  var rk = function (n) { return Charts.ringkas(n); }, pct = function (v) { return v === null || v === undefined ? '–' : String(Math.round(v * 10) / 10).replace('.', ',') + '%'; };
  var bagi = function (a, b) { return b ? Math.min(100, a / b * 100) : null; };
  function besar(n) { return Math.abs(n) >= 1e9 ? 'Rp\u00a0' + (Math.round(n / 1e7) / 100).toLocaleString('id-ID') + ' M' : rp(n); }
  function skala(m) { if (m <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(m))), l = [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8, 10]; for (var i = 0; i < l.length; i++) if (l[i] * p >= m) return l[i] * p; return 10 * p; }

  /** Hitung semua angka untuk bulan ke-i (kumulatif sejak Juli) */
  function hitung(d, i) {
    var o = { target: 0, terbayar: 0, keluar: 0, masuk: 0, jenis: {}, kat: {}, gH: 0, gT: 0, sH: 0, sT: 0 };
    d.bulan.slice(0, i + 1).forEach(function (b) {
      ['target', 'terbayar', 'keluar', 'masuk'].forEach(function (k) { o[k] += b[k]; });
      o.gH += b.gHadir; o.gT += b.gTotal; o.sH += b.sHadir; o.sT += b.sTotal;
      Object.keys(b.jenis).forEach(function (k) { var x = o.jenis[k] || (o.jenis[k] = [0, 0]); x[0] += b.jenis[k][0]; x[1] += b.jenis[k][1]; });
      Object.keys(b.kat).forEach(function (k) { o.kat[k] = (o.kat[k] || 0) + b.kat[k]; });
    });
    return o;
  }
  function naik(kini, lalu, baikTurun, nama) {
    if (!lalu || kini === lalu) return '';
    var p = Math.round((kini - lalu) / lalu * 100); if (Math.abs(p) > 999) return '';
    return '<span class="ds-naik ' + ((p >= 0) !== !!baikTurun ? 'atas' : 'bawah') + '">' + (p >= 0 ? '▲' : '▼') + ' ' + Math.abs(p) + '% dari ' + nama + '</span>';
  }
  function cincin(p) {
    var r = 30, k = 2 * Math.PI * r;
    return '<svg viewBox="0 0 84 84" class="ds-cincin" role="img" aria-label="Tagihan terbayar ' + pct(p) + '"><circle cx="42" cy="42" r="' + r + '" fill="none" stroke-width="13" class="ds-rel"/>' +
      (p ? '<circle cx="42" cy="42" r="' + r + '" fill="none" stroke="' + W.utama + '" stroke-width="13" stroke-dasharray="' + (k * p / 100).toFixed(1) + ' ' + k.toFixed(1) + '" transform="rotate(-90 42 42)"/>' : '') +
      '<text x="42" y="47" text-anchor="middle" class="ds-t" font-size="14" font-weight="700">' + (p === null ? '–' : Math.round(p) + '%') + '</text></svg>';
  }

  function html(sum) {
    var d = sum.dasbor, i = _bulan === null || _bulan > d.kini ? d.kini : _bulan, h = hitung(d, i), b = d.bulan[i], l = i ? d.bulan[i - 1] : null, sd = 's.d. ' + NAMA[i];
    var tunggak = Math.max(0, h.target - h.terbayar), semua = Number(sum.totalTunggakan) || 0;
    var kpi = function (n, j, ke, ekstra, ket) { return '<button type="button" class="ds-kpi" onclick="App.navigate(\'app/' + ke + '\')">' + (n ? '<b>' + n + '</b>' : '') + (ekstra || '') + '<span>' + j + '</span>' + (ket ? '<small>' + ket + '</small>' : '') + '</button>'; };
    var panel = function (a, id, j, ket, leg) { return '<article class="ds-p" style="grid-area:' + a + '"><h3>' + j + '</h3><p class="ds-ket">' + ket + '</p>' + (leg ? '<div class="ds-leg">' + leg.map(function (x) { return '<span><i class="' + (x[2] || '') + '" style="background:' + x[1] + '"></i>' + x[0] + '</span>'; }).join('') + '</div>' : '') + '<div class="ds-g" data-ds="' + id + '"></div></article>'; };
    var hg = (sum.rekapGuru || {}).hariIni || {}, hs = d.siswaHariIni || {};
    var hariIni = function (j, total, daftar) {
      var jml = daftar.reduce(function (a, x) { return a + (x[1] || 0); }, 0) || 1;
      return '<article class="ds-p"><h3>' + j + '</h3><p class="ds-ket">' + Number(total || 0).toLocaleString('id-ID') + ' orang aktif</p><div class="ds-tumpuk" role="img" aria-label="' + esc(daftar.map(function (x) { return x[0] + ' ' + (x[1] || 0); }).join(', ')) + '">' +
        daftar.map(function (x) { return x[1] ? '<i style="flex:' + (x[1] / jml * 100).toFixed(2) + ';background:' + x[2] + '" data-tip="' + esc(x[0] + ': ' + x[1]) + '"></i>' : ''; }).join('') + '</div><div class="ds-status">' +
        daftar.map(function (x) { return '<span><i style="background:' + x[2] + '"></i>' + x[0] + ' <b>' + (x[1] || 0) + '</b></span>'; }).join('') + '</div></article>';
    };
    return '<section id="dasborsuper" class="ds">' +
      '<header class="ds-kepala"><div><h2>Dasbor Madrasah</h2><p>' + Number(d.siswaAktif).toLocaleString('id-ID') + ' siswa aktif, ' + d.guruAktif + ' guru dan staf. Tahun pelajaran ' + esc(d.tahun) + '.</p></div>' +
        '<label class="ds-pilih"><span>Pilih bulan</span><select id="ds-bulan">' + d.bulan.slice(0, d.kini + 1).map(function (x, n) { return '<option value="' + n + '"' + (n === i ? ' selected' : '') + '>' + NAMA[n] + ' ' + x.k.slice(0, 4) + '</option>'; }).join('') + '</select></label></header>' +
      '<div class="ds-grid"><div class="ds-kiri" style="grid-area:k">' +
          kpi(besar(h.terbayar), 'Tagihan terbayar', 'keuangan/pembayaran', naik(b.terbayar, l && l.terbayar, false, l && l.l), sd) +
          kpi(besar(h.target), 'Total tagihan', 'keuangan/pembayaran', '', sd) +
          kpi('', 'Ketercapaian', 'keuangan/pembayaran', cincin(bagi(h.terbayar, h.target))) +
          kpi(besar(tunggak), 'Tunggakan', 'keuangan/pembayaran', '', semua > tunggak ? 'Semua tunggakan ' + besar(semua) : sd) +
          kpi(besar(h.keluar), 'Pengeluaran', 'keuangan', naik(b.keluar, l && l.keluar, true, l && l.l), sd) +
          kpi(besar(sum.saldoKasDanBos || 0), 'Saldo Kas dan BOS', 'keuangan', '', 'saat ini') +
        '</div>' +
        panel('a', 'jenis', 'Tagihan per jenis', 'Terbayar dibanding total, ' + sd, [['Terbayar', W.langit], ['Total tagihan', '', 'ds-ttk']]) +
        panel('b', 'bulanan', 'Tagihan terbayar per bulan', 'Dibanding total tagihan bulan itu', [['100%', W.utama], ['90–99%', W.kuning], ['Di bawah 90%', W.merah], ['Total tagihan', '', 'ds-ttk']]) +
        panel('c', 'kelas', 'Kehadiran siswa per kelas', 'Persen hadir, ' + NAMA[i] + (l ? ' dan ' + NAMA[i - 1] : ''), [[NAMA[i], W.langit]].concat(l ? [[NAMA[i - 1], W.abu]] : [])) +
        panel('d', 'donat', 'Pengeluaran per kategori', 'Kas dan BOS, ' + sd) +
        panel('e', 'selisih', 'Selisih penerimaan dan pengeluaran', 'Kas dan BOS per bulan', [['Lebih', W.utama], ['Kurang', W.merah]]) +
        panel('g', 'mGuru', 'Kehadiran guru', NAMA[i]) + panel('h', 'mSiswa', 'Kehadiran siswa', NAMA[i]) +
      '</div>' +
      '<div class="ds-dua">' + hariIni('Guru dan staf hari ini', hg.total, [['Hadir', hg.hadir, W.utama], ['Izin', hg.izin, '#4F8EDC'], ['Sakit', hg.sakit, W.kuning], ['Dinas luar', hg.dinas, '#B09FCB'], ['Belum presensi', hg.belum, W.abu]]) +
        hariIni('Siswa hari ini', d.siswaAktif, [['Hadir', hs.Hadir, W.utama], ['Terlambat', hs.Terlambat, W.langit], ['Izin', hs.Izin, '#4F8EDC'], ['Sakit', hs.Sakit, W.kuning], ['Alfa', hs.Alfa, W.merah], ['Belum presensi', hs.Belum, W.abu]]) + '</div></section>';
  }

  /* ------------------------------ gambar grafik (lebar sebenarnya, teks tidak mengecil di HP) ------------------------------ */
  function kosong(t) { return '<div class="ds-kosong"><span class="material-symbols-outlined">bar_chart</span>' + t + '</div>'; }
  function svg(w, h, isi, label) { return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label) + '">' + isi + '</svg>'; }
  function teks(x, y, t, a, k) { return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="' + (a || 'middle') + '" class="ds-t' + (k ? ' ' + k : '') + '">' + esc(t) + '</text>'; }
  function sumbu(maks, kiri, kanan, Y) { var s = ''; for (var n = 0; n <= 4; n++) { var v = maks * n / 4; s += '<path d="M' + kiri + ',' + Y(v).toFixed(1) + 'H' + kanan + '" class="ds-grs"/>' + teks(kiri - 6, Y(v) + 4, n ? rk(v) : '0', 'end', 'redup'); } return s; }

  /** Batang dengan kotak total (garis luar) & garis tebal penanda total */
  function batang(data, w, h, warna, penuh, label) {
    var kiri = 42, bawah = 24, atas = 20, maks = skala(Math.max.apply(null, data.map(function (x) { return Math.max(x.t, x.v); }))), ph = h - atas - bawah, Y = function (v) { return h - bawah - v / maks * ph; };
    var gw = (w - kiri - 4) / data.length, bw = Math.min(38, gw * (penuh ? .62 : .5)), s = sumbu(maks, kiri, w - 4, Y);
    data.forEach(function (x, n) {
      var cx = kiri + gw * (n + .5), a = cx - bw / 2, yt = Y(x.t), yv = Y(x.v), p = bagi(x.v, x.t);
      s += '<g data-tip="' + esc('<b>' + esc(x.nama || x.l) + '</b><br>Terbayar ' + rp(x.v) + '<br>Total ' + rp(x.t) + (p === null ? '' : '<br>' + pct(p))) + '"><rect x="' + (cx - gw / 2) + '" y="' + atas + '" width="' + gw + '" height="' + ph + '" fill="transparent"/>' +
        (x.t ? '<rect x="' + a + '" y="' + yt + '" width="' + bw + '" height="' + Math.max(0, h - bawah - yt) + '" class="ds-sisa"/>' : '') +
        (x.v ? '<rect x="' + a + '" y="' + yv + '" width="' + bw + '" height="' + (h - bawah - yv) + '" fill="' + warna(p, x) + '"' + (x.nanti ? ' opacity=".5"' : '') + '/>' : '') +
        (x.t ? '<rect x="' + (a - 2) + '" y="' + (yt - 1.5) + '" width="' + (bw + 4) + '" height="3.5" class="ds-tanda"/>' : '') + '</g>' +
        (x.t && gw > 30 && !(x.nanti && !x.v) ? teks(cx, Math.min(yt, yv) - 6, p === null ? '' : Math.round(p) + '%', 'middle', 'tebal') : '');
      var nama = String(x.l), muat = Math.max(3, Math.floor(gw / 6.3)); if (gw < 24 && n % 2) nama = '';
      s += teks(cx, h - 8, nama.length > muat && gw >= 24 ? nama.slice(0, muat - 1) + '…' : nama, 'middle', x.aktif ? 'tebal' : 'redup');
    });
    return svg(w, h, s, label);
  }
  function meter(v, w, lalu, rata, label) {
    var lebar = Math.min(w, 230), h = 118, cx = lebar / 2, cy = 100, r = 72, tb = 26, s = '';
    var ttk = function (p, rr) { var a = Math.PI * (1 - p / 100); return (cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy - rr * Math.sin(a)).toFixed(1); };
    var busur = function (a, b, c) { return '<path d="M' + ttk(a, r) + 'A' + r + ',' + r + ' 0 0 1 ' + ttk(b, r) + '" fill="none" stroke="' + c + '" stroke-width="' + tb + '"/>'; };
    s = busur(0, 74.4, '#9CC3E6') + busur(75, 89.4, W.utama) + busur(90, 100, W.tua) + teks(cx - r, cy + 16, '0', 'middle', 'redup') + teks(cx + r, cy + 16, '100', 'middle', 'redup');
    if (v !== null) s += '<path d="M' + cx + ',' + cy + 'L' + ttk(v, r + 9) + '" class="ds-jarum"/><circle cx="' + cx + '" cy="' + cy + '" r="5" class="ds-poros"/>';
    return '<div class="ds-meter">' + svg(lebar, h, s, label + ' ' + pct(v)) + '<b>' + pct(v) + '</b><span>' + (v === null ? 'Belum ada presensi bulan ini' : 'Bulan sebelumnya: ' + pct(lalu)) + '</span><span class="lain">Rata-rata tahun ini: ' + pct(rata) + '</span></div>';
  }
  function gambar(akar, sum) {
    var d = sum.dasbor, i = _bulan === null || _bulan > d.kini ? d.kini : _bulan, h = hitung(d, i), b = d.bulan[i], l = i ? d.bulan[i - 1] : null;
    var isi = {
      jenis: function (w) {
        var a = Object.keys(h.jenis).map(function (k) { return { l: k, nama: k, t: h.jenis[k][0], v: h.jenis[k][1] }; }).filter(function (x) { return x.t; }).sort(function (x, y) { return y.t - x.t; });
        if (!a.length) return kosong('Belum ada tagihan.');
        if (a.length > 5) a = a.slice(0, 4).concat([a.slice(4).reduce(function (o, x) { o.t += x.t; o.v += x.v; return o; }, { l: 'Lainnya', nama: 'Jenis lainnya', t: 0, v: 0 })]);
        return batang(a, w, 210, function () { return W.langit; }, false, 'Tagihan terbayar per jenis');
      },
      bulanan: function (w) {
        if (!d.bulan.some(function (x) { return x.target; })) return kosong('Belum ada tagihan pada tahun pelajaran ini.');
        return batang(d.bulan.map(function (x, n) { return { l: x.l, nama: NAMA[n] + ' ' + x.k.slice(0, 4), t: x.target, v: x.terbayar, aktif: n === i, nanti: n > i }; }), w, 210, function (p) { return p >= 99.95 ? W.utama : p >= 90 ? W.kuning : W.merah; }, true, 'Tagihan terbayar per bulan');
      },
      kelas: function (w) {
        var a = d.kelas.map(function (k) { return { nama: k.nama, v: bagi.apply(null, b.kelas[k.id] || [0, 0]), u: l ? bagi.apply(null, l.kelas[k.id] || [0, 0]) : null }; }).filter(function (x) { return x.v !== null || x.u !== null; });
        if (!a.length) return kosong('Belum ada presensi siswa ' + NAMA[i] + '.');
        var tb = Math.max(25, Math.min(46, 224 / a.length)), kiri = Math.min(96, 12 + 7 * Math.max.apply(null, a.map(function (x) { return x.nama.length; }))), pw = w - kiri - 44, bh = Math.min(15, tb * .38), s = '';
        a.forEach(function (x, n) {
          var y = n * tb + (tb - bh * 2 - 1) / 2;
          s += '<g data-tip="' + esc('<b>' + esc(x.nama) + '</b><br>' + NAMA[i] + ': ' + pct(x.v) + (l ? '<br>' + NAMA[i - 1] + ': ' + pct(x.u) : '')) + '"><rect x="0" y="' + n * tb + '" width="' + w + '" height="' + tb + '" fill="transparent"/>' + teks(kiri - 8, n * tb + tb / 2 + 4, x.nama.length > 12 ? x.nama.slice(0, 11) + '…' : x.nama, 'end') +
            (x.v !== null ? '<rect x="' + kiri + '" y="' + y + '" width="' + Math.max(2, pw * x.v / 100) + '" height="' + bh + '" fill="' + W.langit + '"/>' : '') + teks(kiri + pw * (x.v || 0) / 100 + 5, y + bh / 2 + 4, pct(x.v), 'start', 'tebal') +
            (x.u !== null ? '<rect x="' + kiri + '" y="' + (y + bh + 1) + '" width="' + Math.max(2, pw * x.u / 100) + '" height="' + bh + '" fill="' + W.abu + '"/>' : '') + '</g>';
        });
        return svg(w, a.length * tb + 6, '<path d="M' + kiri + ',0V' + a.length * tb + '" class="ds-dsr"/>' + s, 'Kehadiran siswa per kelas');
      },
      donat: function (w) {
        var a = Object.keys(h.kat).map(function (k) { return [k, h.kat[k]]; }).filter(function (x) { return x[1] > 0; }).sort(function (x, y) { return y[1] - x[1]; });
        if (a.length > 6) a = a.slice(0, 5).concat([['Lainnya', a.slice(5).reduce(function (t, x) { return t + x[1]; }, 0)]]);
        var tot = a.reduce(function (t, x) { return t + x[1]; }, 0), r = 58, k = 2 * Math.PI * r, kini = 0;
        var s = '<circle cx="80" cy="80" r="' + r + '" fill="none" stroke-width="30" class="ds-rel"/>' + a.map(function (x, n) { var p = x[1] / tot * k, o = '<circle cx="80" cy="80" r="' + r + '" fill="none" stroke="' + DONAT[n] + '" stroke-width="30" stroke-dasharray="' + Math.max(.5, p - (a.length > 1 ? 2 : 0)).toFixed(1) + ' ' + k.toFixed(1) + '" stroke-dashoffset="' + (-kini).toFixed(1) + '" transform="rotate(-90 80 80)" data-tip="' + esc('<b>' + esc(x[0]) + '</b><br>' + rp(x[1]) + ' (' + pct(x[1] / tot * 100) + ')') + '"/>'; kini += p; return o; }).join('') +
          teks(80, 77, tot ? rk(tot) : 'Rp 0', 'middle', 'pusat') + teks(80, 93, 'total', 'middle', 'redup');
        return '<div class="ds-donat">' + svg(160, 160, s, 'Pengeluaran per kategori') + (a.length ? '<ul>' + a.map(function (x, n) { return '<li><i style="background:' + DONAT[n] + '"></i><span>' + esc(x[0]) + '</span><b>' + rk(x[1]) + ', ' + Math.round(x[1] / tot * 100) + '%</b></li>'; }).join('') + '</ul>' : '<p>Belum ada pengeluaran tercatat.</p>') + '</div>';
      },
      selisih: function (w) {
        var a = d.bulan.map(function (x, n) { return n > d.kini ? null : x.masuk - x.keluar; }), ada = a.some(function (v) { return v; });
        var hh = 200, kiri = 8, atas = 24, bawah = 42, nol, mx = Math.max.apply(null, a.concat(0)), mn = Math.min.apply(null, a.concat(0)), rent = (mx - mn) || 1, ph = hh - atas - bawah, Y = function (v) { return atas + (mx - v) / rent * ph; }, gw = (w - kiri * 2) / 12, bw = Math.min(40, gw * .56), s = '';
        nol = ada ? Y(0) : hh / 2 - 8;
        a.forEach(function (v, n) {
          var cx = kiri + gw * (n + .5), y = Y(Math.max(0, v || 0)), t = Math.abs((v || 0) / rent * ph), nama = gw < 26 && n % 2 ? '' : d.bulan[n].l;
          s += '<g data-tip="' + esc('<b>' + NAMA[n] + '</b><br>' + (v === null ? 'Belum berjalan' : 'Masuk ' + rp(d.bulan[n].masuk) + '<br>Keluar ' + rp(d.bulan[n].keluar) + '<br>Selisih ' + rp(v))) + '"><rect x="' + (cx - gw / 2) + '" y="0" width="' + gw + '" height="' + hh + '" fill="transparent"/>' +
            (v ? '<rect x="' + (cx - bw / 2) + '" y="' + y + '" width="' + bw + '" height="' + Math.max(2, t) + '" fill="' + (v > 0 ? W.utama : W.merah) + '"/>' + (gw > 34 ? teks(cx, v > 0 ? y - 6 : y + t + 14, (v < 0 ? '−' : '') + rk(Math.abs(v)), 'middle', 'tebal') : '') : '') + '</g>' + teks(cx, hh - 8, nama, 'middle', n === i ? 'tebal' : 'redup');
        });
        return svg(w, hh, '<path d="M' + kiri + ',' + nol + 'H' + (w - kiri) + '" class="ds-dsr"/>' + s + (ada ? '' : teks(w / 2, nol - 14, 'Belum ada penerimaan atau pengeluaran tercatat.', 'middle', 'redup')), 'Selisih penerimaan dan pengeluaran per bulan');
      },
      mGuru: function (w) { return meter(bagi(b.gHadir, b.gTotal), w, l ? bagi(l.gHadir, l.gTotal) : null, bagi(h.gH, h.gT), 'Kehadiran guru'); },
      mSiswa: function (w) { return meter(bagi(b.sHadir, b.sTotal), w, l ? bagi(l.sHadir, l.sTotal) : null, bagi(h.sH, h.sT), 'Kehadiran siswa'); }
    };
    akar.querySelectorAll('[data-ds]').forEach(function (e) { e.innerHTML = isi[e.getAttribute('data-ds')](Math.max(220, Math.floor(e.clientWidth))); });
    Grafik3D.hidupkan(akar);
  }
  var _amat = null;
  /** Pasang setelah html() dimasukkan ke halaman; ulang() menggambar ulang seluruh dasbor */
  function hidupkan(sum, ulang) {
    var akar = document.getElementById('dasborsuper'); if (!akar) return;
    document.getElementById('ds-bulan').onchange = function (e) { _bulan = Number(e.target.value); ulang(); var s = document.getElementById('ds-bulan'); if (s) s.focus(); };
    gambar(akar, sum);
    if (_amat) _amat.disconnect();
    if (!global.ResizeObserver) return;
    var lebar = akar.clientWidth, tunda;
    _amat = new ResizeObserver(function () { if (Math.abs(akar.clientWidth - lebar) < 4) return; lebar = akar.clientWidth; clearTimeout(tunda); tunda = setTimeout(function () { if (akar.isConnected) gambar(akar, sum); }, 120); });
    _amat.observe(akar);
  }
  global.DasborSuper = { html: html, hidupkan: hidupkan };
})(window);
