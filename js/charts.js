/**
 * charts.js — Komponen Grafik Ringan & Responsif (Finora Style: Bar, Line, Donut)
 * Tanpa library eksternal berat -> 0ms render, tabular-nums, dan ramah dark-mode.
 */
(function (global) {
  'use strict';

  function barChart(items, opts) {
    opts = opts || {};
    var max = Math.max.apply(null, items.map(function (i) { return i.value || 0; }).concat([1]));
    return '<div class="grid grid-cols-' + Math.min(items.length, 8) + ' items-end gap-3 sm:gap-5 h-48 pt-6 px-1">' +
      items.map(function (it, idx) {
        var hPct = Math.max(10, Math.round((it.value / max) * 85));
        var isPeak = idx === items.length - 1 || it.highlight;
        var barClass = isPeak
          ? 'bg-light-primary dark:bg-emerald-accent'
          : 'bg-mint-surface dark:bg-emerald-950 hover:bg-emerald-200 dark:hover:bg-emerald-900';
        return '<div class="flex flex-col items-center gap-1.5 h-full justify-end group">' +
          '<span class="' + (isPeak ? 'px-2 py-0.5 rounded-full bg-light-primary text-white dark:bg-emerald-accent font-semibold' : 'text-slate-500 dark:text-slate-400') + ' text-[11px] tabular-nums whitespace-nowrap">' + (it.display || it.value) + '</span>' +
          '<div class="w-full max-w-[36px] rounded-t-lg transition-all duration-300 ' + barClass + '" style="height:' + hPct + '%"></div>' +
          '<span class="text-xs font-semibold ' + (isPeak ? 'text-light-primary dark:text-dark-primary' : 'text-slate-500 dark:text-slate-400') + '">' + it.label + '</span>' +
        '</div>';
      }).join('') +
    '</div>';
  }

  function donutChart(segments, centerTop, centerBottom) {
    var total = segments.reduce(function (a, b) { return a + (b.value || 0); }, 0) || 1;
    var offset = 0;
    var circles = segments.map(function (seg) {
      var pct = (seg.value / total) * 100;
      var c = '<circle cx="18" cy="18" r="15" fill="none" stroke="' + seg.color + '" stroke-width="4" stroke-dasharray="' + pct.toFixed(1) + ' 100" stroke-dashoffset="-' + offset.toFixed(1) + '" stroke-linecap="round"></circle>';
      offset += pct;
      return c;
    }).join('');

    var legend = segments.map(function (seg) {
      var pct = ((seg.value / total) * 100).toFixed(1).replace('.', ',');
      return '<div class="flex items-center justify-between text-sm">' +
        '<div class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:' + seg.color + '"></span><span class="text-slate-700 dark:text-slate-200">' + seg.label + '</span></div>' +
        '<span class="font-semibold tabular-nums text-slate-900 dark:text-slate-100">' + seg.value.toLocaleString('id-ID') + ' (' + pct + '%)</span>' +
      '</div>';
    }).join('');

    return '<div class="flex flex-col gap-4">' +
      '<div class="flex items-center justify-center py-2">' +
        '<div class="relative w-36 h-36 flex items-center justify-center">' +
          '<svg viewBox="0 0 36 36" class="w-full h-full -rotate-90" aria-hidden="true">' +
            '<circle cx="18" cy="18" r="15" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="4"></circle>' +
            circles +
          '</svg>' +
          '<div class="absolute inset-0 flex flex-col items-center justify-center text-center">' +
            '<span class="font-headline font-bold text-xl tabular-nums text-slate-900 dark:text-white">' + centerTop + '</span>' +
            '<span class="text-xs text-slate-500 dark:text-slate-400">' + centerBottom + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="flex flex-col gap-2">' + legend + '</div>' +
    '</div>';
  }

  function lineChart(points, opts) {
    opts = opts || {};
    var max = Math.max.apply(null, points.map(function (p) { return p.value; }).concat([1]));
    var w = 320, h = 110, pad = 12;
    var step = points.length > 1 ? (w - pad * 2) / (points.length - 1) : 0;
    var coords = points.map(function (p, i) {
      var x = pad + i * step;
      var y = h - pad - ((p.value / max) * (h - pad * 2));
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    return '<div class="w-full">' +
      '<svg viewBox="0 0 ' + w + ' ' + h + '" class="w-full h-32 overflow-visible">' +
        '<polyline fill="none" stroke="#16A34A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="' + coords.join(' ') + '"></polyline>' +
        points.map(function (p, i) {
          var xy = coords[i].split(',');
          return '<circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="4" fill="#14532D" stroke="#FFFFFF" stroke-width="2"></circle>';
        }).join('') +
      '</svg>' +
      '<div class="flex justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-2">' +
        points.map(function (p) { return '<span>' + p.label + '</span>'; }).join('') +
      '</div>' +
    '</div>';
  }

  global.Charts = {
    barChart: barChart,
    donutChart: donutChart,
    lineChart: lineChart
  };
})(window);
