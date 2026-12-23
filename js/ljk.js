/**
 * ljk.js — v1.13.8 Mesin Lembar Jawaban Komputer (LJK) SIM-SIRFAL
 *  1. Tata letak LJK (dipakai bersama oleh template Excel & pemindai)
 *  2. Pembuat template Excel (.xlsx) ber-kop madrasah, 1 halaman per siswa (JSZip, tanpa library lain)
 *  3. Pemindai foto/scan LJK: deteksi 4 tanda sudut → homografi → baca kode siswa & kotak jawaban
 *  4. Suara notifikasi (BERHASIL / DITOLAK) yang juga dipakai Presensi Siswa
 *
 * Prinsip geometri: seluruh area jawaban adalah grid sel SERAGAM (lebar & tinggi sel sama di semua
 * kolom/baris). Perbedaan skala Excel/LibreOffice/printer hanya meregangkan grid secara linear,
 * dan itu ikut dinormalkan oleh homografi dari 4 tanda sudut — jadi posisi kotak tetap tepat.
 */
(function (global) {
  'use strict';

  /* ==========================================================================
   * 1. TATA LETAK
   * ========================================================================== */
  var KOLOM = 26;           // A..Z, semuanya lebar sama
  var BLOK = 3;             // 3 kolom soal
  var LEBAR_BLOK = 7;       // No + A..E + jeda
  var AWAL_BLOK = 3;        // kolom D
  var KODE_AWAL = 4, KODE_BIT = 16;

  function tataLetak(n, opsi) {
    n = Math.max(1, Math.min(60, Number(n) || 0));
    var R = Math.max(5, Math.ceil(n / BLOK));
    var gridRows = R + 7;
    return {
      n: n, opsi: Number(opsi) === 4 ? 4 : 5, R: R, kolom: KOLOM, gridRows: gridRows,
      // pusat tanda sudut dalam satuan sel (tanda = blok 2x2)
      penanda: [{ u: 1, v: 1 }, { u: 25, v: 1 }, { u: 25, v: R + 6 }, { u: 1, v: R + 6 }], // TL, TR, BR, BL
      penandaSel: [{ c: 0, r: 0 }, { c: 24, r: 0 }, { c: 24, r: R + 5 }, { c: 0, r: R + 5 }],
      kode: function (i) { return { c: KODE_AWAL + i, r: 0 }; },
      barisKepala: 3,
      soal: function (q) { var b = Math.floor(q / R); return { b: b, r: 4 + (q % R), cNo: AWAL_BLOK + b * LEBAR_BLOK, c0: AWAL_BLOK + b * LEBAR_BLOK + 1 }; },
      // sel yang pasti kosong (untuk mengukur warna kertas)
      kosong: function () {
        var out = [];
        for (var b = 0; b < BLOK; b++) for (var r = 4; r < 4 + R; r += 2) out.push({ c: AWAL_BLOK + b * LEBAR_BLOK + 6, r: r });
        for (var c = 2; c < 24; c += 3) out.push({ c: c, r: 2 });
        return out;
      }
    };
  }

  /* Kode lembar 16 bit: b0–b7 nomor urut siswa (1–255), b8–b13 kode sesi (0–63), b14/b15 paritas genap */
  function kodeKeBit(noUrut, kodeSesi) {
    var bits = [];
    for (var i = 0; i < 8; i++) bits.push((noUrut >> i) & 1);
    for (var j = 0; j < 6; j++) bits.push((kodeSesi >> j) & 1);
    bits.push(bits.slice(0, 8).reduce(function (a, b) { return a ^ b; }, 0));
    bits.push(bits.slice(8, 14).reduce(function (a, b) { return a ^ b; }, 0));
    return bits;
  }
  function bitKeKode(bits) {
    var p1 = bits.slice(0, 8).reduce(function (a, b) { return a ^ b; }, 0), p2 = bits.slice(8, 14).reduce(function (a, b) { return a ^ b; }, 0);
    if (p1 !== bits[14] || p2 !== bits[15]) return null;
    var no = 0, ks = 0;
    for (var i = 0; i < 8; i++) no |= bits[i] << i;
    for (var j = 0; j < 6; j++) ks |= bits[8 + j] << j;
    if (!no) return null;
    return { noUrut: no, kodeSesi: ks };
  }

  /* ==========================================================================
   * 2. TEMPLATE EXCEL (.xlsx) BER-KOP
   * ========================================================================== */
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function namaKolom(c) { var s = ''; c++; while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; }
  function ref(c, r) { return namaKolom(c) + (r + 1); }

  // Indeks gaya (cellXfs) — lihat stylesXml()
  var G = { kopNama: 1, kopAlamat: 2, kopGaris: 3, judul: 4, sub: 5, label: 6, isi: 7, kotak: 8, nomor: 9, tanda: 10, kode0: 11, kode1: 12, catatan: 13, petunjuk: 14, kepala: 15 };

  function stylesXml() {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="10">' +
        '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
        '<font><b/><sz val="14"/><name val="Calibri"/><family val="2"/></font>' +
        '<font><sz val="9"/><name val="Calibri"/><family val="2"/></font>' +
        '<font><b/><sz val="12"/><name val="Calibri"/><family val="2"/></font>' +
        '<font><sz val="10"/><name val="Calibri"/><family val="2"/></font>' +
        '<font><b/><sz val="9"/><name val="Calibri"/><family val="2"/></font>' +
        '<font><sz val="8"/><color rgb="FFA6A6A6"/><name val="Calibri"/><family val="2"/></font>' +
        '<font><i/><sz val="7"/><color rgb="FF7F7F7F"/><name val="Calibri"/><family val="2"/></font>' +
        '<font><sz val="8"/><name val="Calibri"/><family val="2"/></font>' +
        '<font><b/><sz val="8"/><color rgb="FF14532D"/><name val="Calibri"/><family val="2"/></font>' +
      '</fonts>' +
      '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
        '<fill><patternFill patternType="solid"><fgColor rgb="FF000000"/><bgColor indexed="64"/></patternFill></fill>' +
        '<fill><patternFill patternType="solid"><fgColor rgb="FFE8F5EC"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="4"><border><left/><right/><top/><bottom/><diagonal/></border>' +
        '<border><left/><right/><top/><bottom style="double"><color rgb="FF000000"/></bottom><diagonal/></border>' +
        '<border><left style="thin"><color rgb="FF808080"/></left><right style="thin"><color rgb="FF808080"/></right><top style="thin"><color rgb="FF808080"/></top><bottom style="thin"><color rgb="FF808080"/></bottom><diagonal/></border>' +
        '<border><left/><right/><top/><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="16">' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
        '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyBorder="1"/>' +
        '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="4" fillId="0" borderId="3" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" shrinkToFit="1"/></xf>' +
        '<xf numFmtId="0" fontId="6" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="0" fillId="2" borderId="0" xfId="0" applyFill="1"/>' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="2" xfId="0" applyBorder="1"/>' +
        '<xf numFmtId="0" fontId="0" fillId="2" borderId="0" xfId="0" applyFill="1"/>' +
        '<xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
        '<xf numFmtId="0" fontId="8" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
        '<xf numFmtId="0" fontId="9" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '</cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '</styleSheet>';
  }

  /**
   * Bangun berkas .xlsx (Blob).
   * opts: { kop:{nama,alamat,telepon,email}, logoPng: Uint8Array|null, sesi:{Judul,NamaMapel,NamaKelas,Tanggal,JumlahSoal,JumlahOpsi,NamaGuru},
   *         kodeSesi, siswa:[{no,NamaLengkap,NIS}], tglTeks }
   */
  async function buatTemplateXlsx(opts) {
    if (!global.JSZip && !(global.MuatLib && await global.MuatLib.zip())) throw new Error('Library ZIP gagal dimuat. Periksa koneksi internet.');
    var L = tataLetak(opts.sesi.JumlahSoal, opts.sesi.JumlahOpsi);
    var huruf = 'ABCDE'.slice(0, L.opsi);
    var baris = [];        // {r, ht, sel:[{c, s, t}]}
    var gabung = [];       // 'A1:B2'
    var putus = [];        // nomor baris (1-based) setelah halaman
    var gambar = [];       // {r0, r1}
    var r = 0;
    var tambah = function (ht, sel) { baris.push({ r: r, ht: ht, sel: sel || [] }); r++; return r - 1; };
    var mg = function (c0, r0, c1, r1) { gabung.push(ref(c0, r0) + ':' + ref(c1, r1)); };
    var kop = opts.kop || {};
    var kontak = [kop.telepon ? 'Telp. ' + kop.telepon : '', kop.email || ''].filter(Boolean).join('  •  ');
    var sesi = opts.sesi;
    var garisKop = function (rr) { var s = []; for (var c = 0; c < KOLOM; c++) s.push({ c: c, s: G.kopGaris }); return s; };

    (opts.siswa || []).forEach(function (sw, idx) {
      var awal = r;
      // --- Kop surat
      var k0 = tambah(22, [{ c: 3, s: G.kopNama, t: String(kop.nama || 'MAS Sirojul Athfal').toUpperCase() }]); mg(3, k0, 25, k0);
      var k1 = tambah(14, [{ c: 3, s: G.kopAlamat, t: kop.alamat || '' }]); mg(3, k1, 25, k1);
      var k2 = tambah(13, [{ c: 3, s: G.kopAlamat, t: kontak }]); mg(3, k2, 25, k2);
      tambah(6, garisKop());
      gambar.push({ r0: k0, r1: k2 + 1 });
      // --- Judul
      var j0 = tambah(19, [{ c: 0, s: G.judul, t: 'LEMBAR JAWABAN KOMPUTER (LJK)' }]); mg(0, j0, 25, j0);
      var j1 = tambah(14, [{ c: 0, s: G.sub, t: [sesi.Judul, sesi.NamaMapel].filter(Boolean).join(' — ') }]); mg(0, j1, 25, j1);
      // --- Identitas
      var idn = [['Nama', sw.NamaLengkap, 'Kelas', sesi.NamaKelas], ['NIS', sw.NIS || '-', 'Mapel', sesi.NamaMapel], ['No. Urut', String(sw.no), 'Tanggal', opts.tglTeks || sesi.Tanggal || '']];
      idn.forEach(function (x) {
        var ri = tambah(16, [{ c: 0, s: G.label, t: x[0] }, { c: 3, s: G.isi, t: ': ' + x[1] }].concat(
          (function () { var a = []; for (var c = 4; c <= 14; c++) a.push({ c: c, s: G.isi }); return a; })(),
          [{ c: 16, s: G.label, t: x[2] }, { c: 19, s: G.isi, t: ': ' + x[3] }],
          (function () { var a = []; for (var c = 20; c <= 25; c++) a.push({ c: c, s: G.isi }); return a; })()));
        mg(0, ri, 2, ri); mg(3, ri, 14, ri); mg(16, ri, 18, ri); mg(19, ri, 25, ri);
      });
      tambah(8);
      // --- Grid seragam
      var g0 = r;
      var bits = kodeKeBit(sw.no, opts.kodeSesi);
      for (var gr = 0; gr < L.gridRows; gr++) {
        var sel = [];
        L.penandaSel.forEach(function (m) { if (gr === m.r || gr === m.r + 1) { sel.push({ c: m.c, s: G.tanda }); sel.push({ c: m.c + 1, s: G.tanda }); } });
        if (gr === 0) for (var b = 0; b < KODE_BIT; b++) sel.push({ c: KODE_AWAL + b, s: bits[b] ? G.kode1 : G.kode0 });
        if (gr === 1) sel.push({ c: KODE_AWAL, s: G.catatan, t: 'Kode lembar — jangan dicoret, dilipat, atau ditulisi' });
        if (gr === 2) sel.push({ c: 3, s: G.catatan, t: 'Hitamkan PENUH satu kotak untuk setiap soal' });
        if (gr === L.barisKepala) for (var bb = 0; bb < BLOK; bb++) {
          var cN = AWAL_BLOK + bb * LEBAR_BLOK;
          if (bb * L.R < L.n) sel.push({ c: cN, s: G.kepala, t: 'No' }), sel.push({ c: cN + 1, s: G.kepala, t: 'Jawaban' });
        }
        for (var q = 0; q < L.n; q++) {
          var pq = L.soal(q);
          if (pq.r !== gr) continue;
          sel.push({ c: pq.cNo, s: G.nomor, t: String(q + 1) });
          for (var o = 0; o < L.opsi; o++) sel.push({ c: pq.c0 + o, s: G.kotak, t: huruf[o] });
        }
        sel.sort(function (a, b2) { return a.c - b2.c; });
        tambah(20, sel);
      }
      L.penandaSel.forEach(function (m) { mg(m.c, g0 + m.r, m.c + 1, g0 + m.r + 1); });
      mg(KODE_AWAL, g0 + 1, KODE_AWAL + KODE_BIT - 1, g0 + 1);
      mg(3, g0 + 2, 22, g0 + 2);
      for (var bk = 0; bk < BLOK; bk++) { var cK = AWAL_BLOK + bk * LEBAR_BLOK; if (bk * L.R < L.n) mg(cK + 1, g0 + L.barisKepala, cK + L.opsi, g0 + L.barisKepala); }
      // --- Petunjuk
      var p0 = tambah(24, [{ c: 0, s: G.petunjuk, t: 'Petunjuk: gunakan pensil 2B atau pulpen hitam. Hitamkan penuh kotak huruf jawaban (contoh: ■). Untuk mengganti jawaban, hapus sampai bersih. Jangan mencoret tanda hitam di keempat sudut.' }]); mg(0, p0, 25, p0);
      putus.push(r);
      void awal;
    });

    // --- sheet1.xml
    var rowsXml = baris.map(function (b) {
      var cells = b.sel.map(function (s) {
        return '<c r="' + ref(s.c, b.r) + '" s="' + s.s + '"' + (s.t !== undefined && s.t !== '' ? ' t="inlineStr"><is><t xml:space="preserve">' + esc(s.t) + '</t></is></c>' : '/>');
      }).join('');
      return '<row r="' + (b.r + 1) + '" ht="' + b.ht + '" customHeight="1">' + cells + '</row>';
    }).join('');
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<dimension ref="A1:' + ref(KOLOM - 1, Math.max(0, r - 1)) + '"/>' +
      '<sheetViews><sheetView workbookViewId="0" showGridLines="0" zoomScale="90"/></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="15"/>' +
      '<cols><col min="1" max="' + KOLOM + '" width="3.7109375" customWidth="1"/></cols>' +
      '<sheetData>' + rowsXml + '</sheetData>' +
      (gabung.length ? '<mergeCells count="' + gabung.length + '">' + gabung.map(function (g) { return '<mergeCell ref="' + g + '"/>'; }).join('') + '</mergeCells>' : '') +
      '<printOptions horizontalCentered="1"/>' +
      '<pageMargins left="0.4" right="0.4" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>' +
      '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>' +
      (putus.length > 1 ? '<rowBreaks count="' + (putus.length - 1) + '" manualBreakCount="' + (putus.length - 1) + '">' + putus.slice(0, -1).map(function (x) { return '<brk id="' + x + '" max="16383" man="1"/>'; }).join('') + '</rowBreaks>' : '') +
      (opts.logoPng && gambar.length ? '<drawing r:id="rId1"/>' : '') +
      '</worksheet>';

    var drawing = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      gambar.map(function (g, i) {
        return '<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>0</xdr:col><xdr:colOff>60000</xdr:colOff><xdr:row>' + g.r0 + '</xdr:row><xdr:rowOff>20000</xdr:rowOff></xdr:from>' +
          '<xdr:to><xdr:col>3</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>' + g.r1 + '</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
          '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + (i + 2) + '" name="Logo ' + (i + 1) + '"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
          '<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>' +
          '<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="640080" cy="640080"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:twoCellAnchor>';
      }).join('') + '</xdr:wsDr>';

    var zip = new global.JSZip();
    zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      (opts.logoPng ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : '') +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
      '</Types>');
    zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>');
    zip.file('docProps/core.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>LJK ' + esc(sesi.Judul) + '</dc:title><dc:creator>SIM-SIRFAL</dc:creator></cp:coreProperties>');
    zip.file('docProps/app.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>SIM-SIRFAL</Application></Properties>');
    zip.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="LJK" sheetId="1" r:id="rId1"/></sheets>' +
      '<definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">LJK!$A$1:$Z$' + r + '</definedName></definedNames></workbook>');
    zip.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    zip.file('xl/styles.xml', stylesXml());
    zip.file('xl/worksheets/sheet1.xml', sheet);
    if (opts.logoPng && gambar.length) {
      zip.file('xl/worksheets/_rels/sheet1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>');
      zip.file('xl/drawings/drawing1.xml', drawing);
      zip.file('xl/drawings/_rels/drawing1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/></Relationships>');
      zip.file('xl/media/image1.png', opts.logoPng);
    }
    return zip.generateAsync({ type: opts.tipe || 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
  }

  /* ==========================================================================
   * 3. PEMINDAI
   * ========================================================================== */
  /** RGBA → abu-abu, sekaligus diperkecil (kotak rata-rata) agar sisi terpanjang ≤ maks */
  function keAbu(img, maks) {
    var W = img.width, H = img.height, f = Math.max(1, Math.ceil(Math.max(W, H) / maks));
    var w = Math.floor(W / f), h = Math.floor(H / f), out = new Uint8Array(w * h), d = img.data;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var s = 0;
      for (var yy = 0; yy < f; yy++) { var o = ((y * f + yy) * W + x * f) * 4; for (var xx = 0; xx < f; xx++, o += 4) s += d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114; }
      out[y * w + x] = s / (f * f);
    }
    return { w: w, h: h, g: out, f: f };
  }
  function kecilkan(A, f) {
    var w = Math.floor(A.w / f), h = Math.floor(A.h / f), out = new Uint8Array(w * h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var s = 0; for (var yy = 0; yy < f; yy++) for (var xx = 0; xx < f; xx++) s += A.g[(y * f + yy) * A.w + x * f + xx];
      out[y * w + x] = s / (f * f);
    }
    return { w: w, h: h, g: out };
  }

  /** Ambang adaptif (rata-rata lokal via citra integral) → peta gelap */
  function petaGelap(A) {
    var w = A.w, h = A.h, g = A.g, I = new Float64Array((w + 1) * (h + 1));
    for (var y = 0; y < h; y++) { var s = 0; for (var x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
    var rad = Math.max(8, Math.round(Math.max(w, h) / 9)), m = new Uint8Array(w * h);
    for (var y2 = 0; y2 < h; y2++) {
      var y0 = Math.max(0, y2 - rad), y1 = Math.min(h, y2 + rad + 1);
      for (var x2 = 0; x2 < w; x2++) {
        var x0 = Math.max(0, x2 - rad), x1 = Math.min(w, x2 + rad + 1);
        var mean = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((y1 - y0) * (x1 - x0));
        var v = g[y2 * w + x2];
        m[y2 * w + x2] = (v < mean - Math.max(22, mean * 0.22) && v < 170) ? 1 : 0;
      }
    }
    return m;
  }

  /** Komponen terhubung (4-tetangga) pada peta gelap */
  function komponen(m, w, h) {
    var lab = new Int32Array(w * h), out = [], tumpuk = new Int32Array(w * h);
    for (var i = 0; i < w * h; i++) {
      if (!m[i] || lab[i]) continue;
      var id = out.length + 1, sp = 0, luas = 0, sx = 0, sy = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      tumpuk[sp++] = i; lab[i] = id;
      while (sp) {
        var p = tumpuk[--sp], px = p % w, py = (p - px) / w;
        luas++; sx += px; sy += py;
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        if (px > 0 && m[p - 1] && !lab[p - 1]) { lab[p - 1] = id; tumpuk[sp++] = p - 1; }
        if (px < w - 1 && m[p + 1] && !lab[p + 1]) { lab[p + 1] = id; tumpuk[sp++] = p + 1; }
        if (py > 0 && m[p - w] && !lab[p - w]) { lab[p - w] = id; tumpuk[sp++] = p - w; }
        if (py < h - 1 && m[p + w] && !lab[p + w]) { lab[p + w] = id; tumpuk[sp++] = p + w; }
      }
      out.push({ luas: luas, cx: sx / luas, cy: sy / luas, x0: x0, y0: y0, x1: x1, y1: y1, bw: x1 - x0 + 1, bh: y1 - y0 + 1 });
    }
    return out;
  }

  /** Homografi 4 titik: model (u,v) → citra (x,y) */
  function homografi(src, dst) {
    var A = [], b = [];
    for (var i = 0; i < 4; i++) {
      var u = src[i].u, v = src[i].v, x = dst[i].x, y = dst[i].y;
      A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
      A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
    }
    // eliminasi Gauss dengan pivot
    for (var c = 0; c < 8; c++) {
      var piv = c; for (var r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      var t = A[c]; A[c] = A[piv]; A[piv] = t; var tb = b[c]; b[c] = b[piv]; b[piv] = tb;
      if (Math.abs(A[c][c]) < 1e-12) return null;
      for (var r2 = 0; r2 < 8; r2++) {
        if (r2 === c) continue;
        var k = A[r2][c] / A[c][c];
        if (!k) continue;
        for (var cc = c; cc < 8; cc++) A[r2][cc] -= k * A[c][cc];
        b[r2] -= k * b[c];
      }
    }
    var hh = b.map(function (v2, i2) { return v2 / A[i2][i2]; });
    return function (u2, v3) { var d = hh[6] * u2 + hh[7] * v3 + 1; return { x: (hh[0] * u2 + hh[1] * v3 + hh[2]) / d, y: (hh[3] * u2 + hh[4] * v3 + hh[5]) / d }; };
  }

  function luasSegiEmpat(p) { var s = 0; for (var i = 0; i < 4; i++) { var a = p[i], b = p[(i + 1) % 4]; s += a.x * b.y - b.x * a.y; } return s / 2; }

  /** Pilih 4 tanda sudut terbaik dari kandidat (kotak hitam padat berukuran mirip, membentuk segi empat besar) */
  function pilihPenanda(cand) {
    cand = cand.slice().sort(function (a, b) { return b.luas - a.luas; }).slice(0, 14);
    var terbaik = null;
    for (var a = 0; a < cand.length; a++) for (var b = a + 1; b < cand.length; b++) for (var c = b + 1; c < cand.length; c++) for (var d = c + 1; d < cand.length; d++) {
      var q = [cand[a], cand[b], cand[c], cand[d]];
      var mn = Math.min(q[0].luas, q[1].luas, q[2].luas, q[3].luas), mx = Math.max(q[0].luas, q[1].luas, q[2].luas, q[3].luas);
      if (mn / mx < 0.45) continue;
      // urutkan melingkar searah jarum jam di sekitar titik tengah
      var mx0 = (q[0].cx + q[1].cx + q[2].cx + q[3].cx) / 4, my0 = (q[0].cy + q[1].cy + q[2].cy + q[3].cy) / 4;
      q.sort(function (p1, p2) { return Math.atan2(p1.cy - my0, p1.cx - mx0) - Math.atan2(p2.cy - my0, p2.cx - mx0); });
      var pts = q.map(function (k) { return { x: k.cx, y: k.cy }; });
      var luas = Math.abs(luasSegiEmpat(pts));
      var sisi = Math.sqrt(mx);
      if (luas < sisi * sisi * 30) continue;
      // cembung & sisi berhadapan tidak terlalu timpang
      var len = function (i) { var p1 = pts[i], p2 = pts[(i + 1) % 4]; return Math.hypot(p1.x - p2.x, p1.y - p2.y); };
      var r1 = Math.min(len(0), len(2)) / Math.max(len(0), len(2)), r2 = Math.min(len(1), len(3)) / Math.max(len(1), len(3));
      if (r1 < 0.6 || r2 < 0.6) continue;
      var skor = luas * (mn / mx) * r1 * r2;
      if (!terbaik || skor > terbaik.skor) terbaik = { skor: skor, q: q };
    }
    return terbaik && terbaik.q;
  }

  /**
   * Pindai satu gambar LJK.
   * img: ImageData-like {width,height,data(RGBA)}; info: { jumlahSoal, jumlahOpsi, kodeSesi? }
   * Hasil: { ok, pesan, noUrut, kodeSesi, jawaban:'AB.*C…', nilaiGelap:[[..]], titik:{...} }
   */
  function pindai(img, info) {
    var L = tataLetak(info.jumlahSoal, info.jumlahOpsi);
    var A = keAbu(img, 1800);                               // citra kerja (untuk membaca kotak)
    var fd = Math.max(1, Math.ceil(Math.max(A.w, A.h) / 900));
    var D = fd > 1 ? kecilkan(A, fd) : { w: A.w, h: A.h, g: A.g };   // citra deteksi
    var m = petaGelap(D);
    var semua = komponen(m, D.w, D.h);
    var minSisi = Math.max(6, Math.min(D.w, D.h) * 0.012);
    var cand = semua.filter(function (k) {
      if (k.bw < minSisi || k.bh < minSisi) return false;
      var asp = k.bw / k.bh; if (asp < 0.55 || asp > 1.8) return false;
      if (k.luas / (k.bw * k.bh) < 0.72) return false;
      return k.bw < D.w * 0.25 && k.bh < D.h * 0.25;
    });
    if (cand.length < 4) return { ok: false, pesan: 'Tanda hitam di 4 sudut LJK tidak ditemukan. Foto seluruh lembar dengan terang & tegak lurus.' };
    var q = pilihPenanda(cand);
    if (!q) return { ok: false, pesan: 'Keempat tanda sudut tidak terbaca utuh. Pastikan seluruh lembar masuk ke foto.' };
    var titikCitra = q.map(function (k) { return { x: k.cx * fd + (fd - 1) / 2, y: k.cy * fd + (fd - 1) / 2 }; });

    // sampel abu-abu bilinear pada citra kerja
    var abu = function (x, y) {
      if (x < 0 || y < 0 || x >= A.w - 1 || y >= A.h - 1) return 255;
      var x0 = Math.floor(x), y0 = Math.floor(y), ax = x - x0, ay = y - y0, i = y0 * A.w + x0, g = A.g;
      return g[i] * (1 - ax) * (1 - ay) + g[i + 1] * ax * (1 - ay) + g[i + A.w] * (1 - ax) * ay + g[i + A.w + 1] * ax * ay;
    };
    var cobaRotasi = function (rot) {
      var dst = [0, 1, 2, 3].map(function (i) { return titikCitra[(i + rot) % 4]; });
      var Hm = homografi(L.penanda, dst);
      if (!Hm) return null;
      var kotak = function (u0, v0, u1, v1) {
        var s = 0, n = 0, langkah = 4;
        for (var i = 0; i <= langkah; i++) for (var j = 0; j <= langkah; j++) {
          var p = Hm(u0 + (u1 - u0) * i / langkah, v0 + (v1 - v0) * j / langkah);
          s += abu(p.x, p.y); n++;
        }
        return s / n;
      };
      var sel = function (c, r) { return kotak(c + 0.3, r + 0.3, c + 0.7, r + 0.7); };
      var putih = L.kosong().map(function (k) { return sel(k.c, k.r); }).sort(function (a, b) { return a - b; });
      var wv = putih[Math.floor(putih.length * 0.6)];
      var hitam = L.penandaSel.map(function (k) { return kotak(k.c + 0.45, k.r + 0.45, k.c + 1.55, k.r + 1.55); });
      var bv = hitam.reduce(function (a, b) { return a + b; }, 0) / 4;
      if (wv - bv < 40) return null;
      var gelap = function (c, r) { return Math.max(0, Math.min(1, (wv - sel(c, r)) / (wv - bv))); };
      var bits = []; for (var b = 0; b < KODE_BIT; b++) { var kd = L.kode(b); bits.push(gelap(kd.c, kd.r) > 0.5 ? 1 : 0); }
      var kode = bitKeKode(bits);
      return { rot: rot, Hm: Hm, gelap: gelap, kode: kode, putih: wv, hitam: bv };
    };
    var cocok = null, cadangan = null;
    for (var rot = 0; rot < 4; rot++) {
      var c = cobaRotasi(rot);
      if (!c) continue;
      if (c.kode && (info.kodeSesi === undefined || info.kodeSesi === null || c.kode.kodeSesi === info.kodeSesi)) { cocok = c; break; }
      if (c.kode && !cadangan) cadangan = c;
    }
    var hasilAkhir = cocok || cadangan;
    if (!hasilAkhir) return { ok: false, pesan: 'Kode lembar tidak terbaca. Pastikan baris kode hitam di atas tidak tertutup/tercoret, lalu foto ulang.', titik: titikCitra };

    // Baca jawaban
    var nilai = [], dasar = [];
    for (var qq = 0; qq < L.n; qq++) {
      var ps = L.soal(qq), row = [];
      for (var o = 0; o < L.opsi; o++) { var gv = hasilAkhir.gelap(ps.c0 + o, ps.r); row.push(gv); dasar.push(gv); }
      nilai.push(row);
    }
    var urut = dasar.slice().sort(function (a, b) { return a - b; });
    var base = urut[Math.floor(urut.length * 0.4)] || 0;
    var ambang = Math.max(0.28, base + 0.2);
    var huruf = 'ABCDE', jawaban = '', ragu = 0;
    nilai.forEach(function (row) {
      var idx = row.map(function (v, i) { return i; }).sort(function (a, b) { return row[b] - row[a]; });
      var m1 = row[idx[0]], m2 = row[idx[1]];
      if (m1 < ambang) { jawaban += '.'; if (m1 > ambang * 0.75) ragu++; }
      else if (m2 >= ambang && m2 > m1 * 0.62) jawaban += '*';
      else { jawaban += huruf[idx[0]]; if (m1 - m2 < 0.15) ragu++; }
    });
    var skala = 1 / A.f;
    return {
      ok: true, pesan: 'Terbaca', noUrut: hasilAkhir.kode.noUrut, kodeSesi: hasilAkhir.kode.kodeSesi,
      sesiCocok: !!cocok, rotasi: hasilAkhir.rot, jawaban: jawaban, ragu: ragu, ambang: ambang, nilaiGelap: nilai,
      // posisi pusat kotak di gambar asli (untuk menggambar tanda di pratinjau)
      posisi: function (c, r) { var p = hasilAkhir.Hm(c + 0.5, r + 0.5); return { x: p.x / skala, y: p.y / skala }; },
      tataLetak: L, titik: titikCitra.map(function (p) { return { x: p.x * A.f, y: p.y * A.f }; })
    };
  }

  /** Muat berkas gambar → ImageData (sisi terpanjang maks 2400 px agar ringan di HP) */
  function bacaBerkasGambar(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var f = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
          var cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * f); cv.height = Math.round(img.naturalHeight * f);
          var ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url);
          resolve({ canvas: cv, data: ctx.getImageData(0, 0, cv.width, cv.height) });
        } catch (e) { reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Gambar tidak dapat dibuka (format tidak didukung).')); };
      img.src = url;
    });
  }

  /** Gambar tanda hasil baca di atas pratinjau (hijau = jawaban terbaca, merah = ganda) */
  function gambarPratinjau(canvas, hasil, kunci) {
    var ctx = canvas.getContext('2d');
    if (!hasil || !hasil.ok) {
      (hasil && hasil.titik || []).forEach(function (p) { ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 6; ctx.strokeRect(p.x - 20, p.y - 20, 40, 40); });
      return;
    }
    var L = hasil.tataLetak, rad = Math.max(6, Math.hypot(hasil.posisi(1, 0).x - hasil.posisi(0, 0).x, hasil.posisi(1, 0).y - hasil.posisi(0, 0).y) * 0.45);
    ctx.lineWidth = Math.max(2, rad / 4);
    hasil.titik.forEach(function (p) { ctx.strokeStyle = '#2563eb'; ctx.beginPath(); ctx.arc(p.x, p.y, rad * 1.6, 0, Math.PI * 2); ctx.stroke(); });
    for (var q = 0; q < L.n; q++) {
      var ps = L.soal(q), j = hasil.jawaban[q], k = kunci ? kunci[q] : '';
      for (var o = 0; o < L.opsi; o++) {
        var h = 'ABCDE'[o], p = hasil.posisi(ps.c0 + o, ps.r);
        if (j === h || (j === '*' && hasil.nilaiGelap[q][o] >= hasil.ambang)) {
          ctx.strokeStyle = j === '*' ? '#dc2626' : (!k || k === '*' || k === h ? '#16a34a' : '#ea580c');
          ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.stroke();
        } else if (k === h && j !== h) {
          ctx.strokeStyle = 'rgba(37,99,235,.7)'; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(p.x, p.y, rad * 0.8, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        }
      }
    }
  }

  /* ==========================================================================
   * 4. SUARA NOTIFIKASI
   * ========================================================================== */
  var _ac = null;
  function nada(frek, mulai, durasi, vol, jenis) {
    try {
      if (!_ac) _ac = new (global.AudioContext || global.webkitAudioContext)();
      if (_ac.state === 'suspended') _ac.resume();
      var o = _ac.createOscillator(), g = _ac.createGain(), t = _ac.currentTime + mulai;
      o.type = jenis || 'sine'; o.frequency.value = frek;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + durasi);
      o.connect(g); g.connect(_ac.destination); o.start(t); o.stop(t + durasi + 0.05);
    } catch (e) {}
  }
  function ucap(teks) {
    try {
      if (!global.speechSynthesis || !global.SpeechSynthesisUtterance) return;
      global.speechSynthesis.cancel();
      var u = new global.SpeechSynthesisUtterance(teks);
      u.lang = 'id-ID'; u.rate = 1.05; u.pitch = 1.05; u.volume = 1;
      var suaraId = (global.speechSynthesis.getVoices() || []).filter(function (v) { return /^id|indones/i.test(v.lang + ' ' + v.name); })[0];
      if (suaraId) u.voice = suaraId;
      global.speechSynthesis.speak(u);
    } catch (e) {}
  }
  var Suara = {
    /** Nada naik dua kali + suara "Berhasil" */
    berhasil: function (teks) { nada(880, 0, 0.13, 0.22); nada(1320, 0.12, 0.22, 0.22); setTimeout(function () { ucap(teks || 'Berhasil'); }, 260); if (global.navigator && navigator.vibrate) navigator.vibrate(90); },
    /** Nada rendah + suara "Ditolak" */
    ditolak: function (teks) { nada(220, 0, 0.18, 0.28, 'square'); nada(180, 0.2, 0.28, 0.28, 'square'); setTimeout(function () { ucap(teks || 'Ditolak'); }, 420); if (global.navigator && navigator.vibrate) navigator.vibrate([60, 60, 160]); },
    /** Dipanggil saat tombol pertama ditekan agar browser HP mengizinkan suara */
    siapkan: function () { try { if (!_ac) _ac = new (global.AudioContext || global.webkitAudioContext)(); if (_ac.state === 'suspended') _ac.resume(); if (global.speechSynthesis) global.speechSynthesis.getVoices(); } catch (e) {} }
  };

  global.LJK = { tataLetak: tataLetak, kodeKeBit: kodeKeBit, bitKeKode: bitKeKode, buatTemplateXlsx: buatTemplateXlsx, pindai: pindai, bacaBerkasGambar: bacaBerkasGambar, gambarPratinjau: gambarPratinjau };
  global.Suara = Suara;
})(typeof window !== 'undefined' ? window : globalThis);
