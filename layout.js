/* Model tata letak dokumen (satuan: pt, A4 portrait).
 * Satu daftar "ops" menggerakkan DUA renderer (pratinjau canvas & PDF) sehingga keduanya identik.
 * Sumber: sheet DPR A1:E44. Lebar kolom Excel -> piksel (round(w*7)) -> pt (x0.75). */
(function (root) {
  'use strict';
  var L = (typeof module !== 'undefined' && module.exports) ? require('./logic.js') : root.DPRLogic;

  var PAGE = { w: 595.28, h: 841.89 };
  var MARGIN = { left: 0, top: 54 };          // left dihitung agar tabel rata tengah (di bawah)
  var ROW_H = 15;                             // tinggi baris default Calibri 11
  var COL_CH = [7.43, 15.29, 5.86, 44.71, 11.14];
  var COL_W = COL_CH.map(function (c) { return Math.round(c * 7) * 0.75; });
  var COL_X = [0]; COL_W.forEach(function (w, i) { COL_X.push(COL_X[i] + w); });
  var TABLE_W = COL_X[5];
  MARGIN.left = (PAGE.w - TABLE_W) / 2;       // rata tengah horizontal pada A4
  var SIZE = 11;
  var GRAY = '#BFBFBF';

  /* PEMETAAN FONT per area. Sumber teks tidak membawa info font per sel; jika di workbook
   * asli berbeda, cukup ubah tabel ini (font: 'calibri' | 'arial'). */
  var F = {
    title: { font: 'arial', bold: true },
    label: { font: 'calibri', bold: true },
    header: { font: 'calibri', bold: true },
    body: { font: 'calibri', bold: false },
    libur: { font: 'calibri', bold: true },
    totalLabel: { font: 'calibri', bold: true },
    total: { font: 'calibri', bold: true },
    sign: { font: 'calibri', bold: false }
  };

  function build(state) {
    var year = state.year, month = state.month;
    var n = L.daysIn(year, month);
    var rows = L.getRows(state, year, month);
    var ops = [];

    var rowTop = function (r) { return MARGIN.top + (r - 1) * ROW_H; };      // r = nomor baris Excel (1-based)
    var colX = function (c) { return MARGIN.left + COL_X[c]; };               // c = indeks kolom 0..5
    var BASE = 3.2;                                                           // jarak baseline dari dasar sel

    function fill(r, c0, c1, color) {
      ops.push({ k: 'fill', x: colX(c0), y: rowTop(r), w: colX(c1 + 1) - colX(c0), h: ROW_H, color: color });
    }
    function box(r, c0, c1) {
      ops.push({ k: 'box', x: colX(c0), y: rowTop(r), w: colX(c1 + 1) - colX(c0), h: ROW_H });
    }
    function text(r, c0, c1, t, style, align) {
      if (t === '' || t === null || t === undefined) return;
      var x0 = colX(c0), x1 = colX(c1 + 1), x;
      if (align === 'center') x = (x0 + x1) / 2;
      else if (align === 'right') x = x1 - 2;
      else x = x0 + 2;
      ops.push({ k: 'text', t: String(t), x: x, y: rowTop(r) + ROW_H - BASE, align: align,
        font: style.font, bold: style.bold, size: SIZE });
    }

    // Judul (merge A:E)
    text(1, 0, 4, L.titleText(state.company), F.title, 'center');
    text(2, 0, 4, 'PERPUSTAKAAN DPR-RI', F.title, 'center');
    text(3, 0, 4, 'JAKARTA', F.title, 'center');
    // Baris 4: BULAN | bulan | tahun
    text(4, 0, 0, 'BULAN', F.label, 'left');
    text(4, 1, 1, L.MONTHS[month], F.label, 'center');
    text(4, 2, 2, String(year), F.label, 'center');

    // Header (baris 6)
    ['NO', 'EDISI', 'EKS', 'TTD Pengirim', 'Keterangan'].forEach(function (h, c) {
      box(6, c, c); text(6, c, c, h, F.header, 'center');
    });

    // Data harian (baris 7 .. 6+n)
    rows.forEach(function (row, i) {
      var r = 7 + i, d = i + 1;
      if (row.libur) fill(r, 2, 4, GRAY);
      for (var c = 0; c < 5; c++) box(r, c, c);
      text(r, 0, 0, d, F.body, 'center');
      text(r, 1, 1, L.fmtDate(year, month, d), F.body, 'center');
      if (row.libur) text(r, 3, 3, 'LIBUR', F.libur, 'center');
      else {
        text(r, 2, 2, row.eks, F.body, 'center');
        text(r, 4, 4, row.ket, F.body, 'center');
      }
    });

    // Total (baris 7+n): A:B merge, C jumlah
    var tr = 7 + n;
    box(tr, 0, 1); box(tr, 2, 2); box(tr, 3, 3); box(tr, 4, 4);
    text(tr, 0, 1, 'Total', F.totalLabel, 'center');
    text(tr, 2, 2, L.total(rows), F.total, 'center');

    // Blok tanda tangan: label di baris 9+n, garis di baris 13+n
    var sr = tr + 2, lr = tr + 6;
    text(sr, 1, 1, 'TTD Pengirim', F.sign, 'center');
    text(sr, 3, 3, 'SEKRET PERPUS', F.sign, 'center');
    text(lr, 1, 1, '(………………)', F.sign, 'center');
    text(lr, 3, 3, '(' + '…'.repeat(27) + '.)', F.sign, 'center');

    var bottom = rowTop(lr + 1);
    return { page: PAGE, ops: ops, bottom: bottom, fits: bottom <= PAGE.h - 54 && TABLE_W <= PAGE.w - 72 };
  }

  var api = { build: build, PAGE: PAGE, COL_W: COL_W, GRAY: GRAY, SIZE: SIZE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DPRLayout = api;
})(typeof self !== 'undefined' ? self : this);
