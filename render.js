/* Dua renderer untuk model tata letak yang sama (layout.js):
 *  - drawCanvas : pratinjau di layar
 *  - makePdf    : PDF A4 (jsPDF lokal, font di-embed, tanpa jaringan)  */
(function (root) {
  'use strict';
  var PAGE = root.DPRLayout.PAGE;

  var FONTS = {
    'calibri-0': { file: 'fonts/Carlito-Regular.subset.ttf', family: 'Carlito', cssFamily: 'DPR Calibri', bold: false },
    'calibri-1': { file: 'fonts/Carlito-Bold.subset.ttf', family: 'Carlito', cssFamily: 'DPR Calibri', bold: true },
    'arial-0': { file: 'fonts/LiberationSans-Regular.subset.ttf', family: 'LiberationSans', cssFamily: 'DPR Arial', bold: false },
    'arial-1': { file: 'fonts/LiberationSans-Bold.subset.ttf', family: 'LiberationSans', cssFamily: 'DPR Arial', bold: true }
  };
  var fontBuffers = null;   // Promise<{key: ArrayBuffer}>
  var canvasFontsReady = null;

  function loadBuffers() {
    if (!fontBuffers) {
      var keys = Object.keys(FONTS);
      fontBuffers = Promise.all(keys.map(function (k) {
        return fetch(FONTS[k].file).then(function (r) {
          if (!r.ok) throw new Error('Font gagal dimuat: ' + FONTS[k].file);
          return r.arrayBuffer();
        });
      })).then(function (bufs) {
        var out = {}; keys.forEach(function (k, i) { out[k] = bufs[i]; }); return out;
      }).catch(function (e) { fontBuffers = null; throw e; });
    }
    return fontBuffers;
  }

  function loadCanvasFonts() {
    if (!canvasFontsReady) {
      canvasFontsReady = loadBuffers().then(function (bufs) {
        return Promise.all(Object.keys(FONTS).map(function (k) {
          var f = new FontFace(FONTS[k].cssFamily, bufs[k], { weight: FONTS[k].bold ? '700' : '400' });
          return f.load().then(function (ff) { document.fonts.add(ff); });
        }));
      }).catch(function (e) { canvasFontsReady = null; throw e; });
    }
    return canvasFontsReady;
  }

  function toBase64(buf) {
    var bytes = new Uint8Array(buf), s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }

  function drawCanvas(canvas, layout, scale) {
    return loadCanvasFonts().then(function () {
      canvas.width = Math.round(PAGE.w * scale);
      canvas.height = Math.round(PAGE.h * scale);
      var ctx = canvas.getContext('2d');
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PAGE.w, PAGE.h);
      ctx.lineWidth = 0.5; ctx.strokeStyle = '#000'; ctx.textBaseline = 'alphabetic';
      layout.ops.forEach(function (op) {
        if (op.k === 'fill') { ctx.fillStyle = op.color; ctx.fillRect(op.x, op.y, op.w, op.h); }
        else if (op.k === 'box') { ctx.strokeRect(op.x, op.y, op.w, op.h); }
        else if (op.k === 'text') {
          var fm = FONTS[op.font + '-' + (op.bold ? 1 : 0)];
          ctx.font = (op.bold ? 'bold ' : '') + op.size + 'px "' + fm.cssFamily + '"';
          ctx.fillStyle = '#000'; ctx.textAlign = op.align;
          ctx.fillText(op.t, op.x, op.y);
        }
      });
    });
  }

  function makePdf(layout, title) {
    return loadBuffers().then(function (bufs) {
      var jsPDF = root.jspdf.jsPDF;
      var doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait', compress: true });
      Object.keys(FONTS).forEach(function (k) {
        var fm = FONTS[k], vfs = k + '.ttf';
        doc.addFileToVFS(vfs, toBase64(bufs[k]));
        doc.addFont(vfs, fm.family, fm.bold ? 'bold' : 'normal');
      });
      doc.setProperties({ title: title });
      doc.setLineWidth(0.5); doc.setDrawColor(0, 0, 0);
      layout.ops.forEach(function (op) {
        if (op.k === 'fill') {
          var c = parseInt(op.color.slice(1), 16);
          doc.setFillColor((c >> 16) & 255, (c >> 8) & 255, c & 255);
          doc.rect(op.x, op.y, op.w, op.h, 'F');
        } else if (op.k === 'box') {
          doc.rect(op.x, op.y, op.w, op.h, 'S');
        } else if (op.k === 'text') {
          var fm = FONTS[op.font + '-' + (op.bold ? 1 : 0)];
          doc.setFont(fm.family, op.bold ? 'bold' : 'normal');
          doc.setFontSize(op.size); doc.setTextColor(0, 0, 0);
          doc.text(op.t, op.x, op.y, { align: op.align });
        }
      });
      return doc.output('blob');
    });
  }

  root.DPRRender = { drawCanvas: drawCanvas, makePdf: makePdf, preload: loadCanvasFonts };
})(self);
