(function () {
  'use strict';
  var L = window.DPRLogic, Lay = window.DPRLayout, R = window.DPRRender;
  var $ = function (id) { return document.getElementById(id); };
  var DOW = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  var state = L.loadState(window.localStorage);
  var rows = L.getRows(state, state.year, state.month);
  var rowEls = [];        // referensi elemen per baris untuk pembaruan in-place

  function tick() { try { if (navigator.vibrate) navigator.vibrate(6); } catch (e) {} }

  // ---------- Simpan otomatis ----------
  var saveTimer = null;
  function setSaveLabel(t, cls) {
    var el = $('saveState'); el.textContent = t;
    el.classList.toggle('busy', cls === 'busy'); el.classList.toggle('err', cls === 'err');
  }
  function persistNow() {
    clearTimeout(saveTimer); saveTimer = null;
    var ok = L.saveState(window.localStorage, state);
    setSaveLabel(ok ? 'Tersimpan' : 'Gagal menyimpan', ok ? '' : 'err');
    return ok;
  }
  function scheduleSave() {
    setSaveLabel('Menyimpan…', 'busy');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNow, 150);
  }
  function commitRows() { state.periods[L.periodKey(state.year, state.month)] = rows; }

  // ---------- Pengaturan ----------
  function fillSelect(sel, items, value) {
    sel.innerHTML = '';
    items.forEach(function (it) {
      var o = document.createElement('option'); o.value = it.v; o.textContent = it.t; sel.appendChild(o);
    });
    sel.value = value;
  }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(i); return o; }

  fillSelect($('month'), L.MONTHS.map(function (m, i) { return { v: i, t: m }; }), state.month);
  fillSelect($('year'), range(L.YEAR_MIN, L.YEAR_MAX).map(function (y) { return { v: y, t: y }; }), state.year);
  $('company').value = state.company;
  var EKS_OPTS = [{ v: '', t: '—' }].concat(range(0, L.EKS_MAX).map(function (n) { return { v: n, t: n }; }));
  fillSelect($('eksAll'), EKS_OPTS, '');

  $('company').addEventListener('input', function (e) { state.company = e.target.value; scheduleSave(); });
  $('company').addEventListener('keydown', function (e) { if (e.key === 'Enter') e.target.blur(); });

  // Isi massal: menimpa EKS semua baris non-LIBUR; setelah itu tiap baris tetap bisa diedit sendiri.
  $('eksAll').addEventListener('change', function (e) {
    if (e.target.value === '') return;                 // '—' = tidak ada tindakan
    L.setAllEks(rows, e.target.value);
    rows.forEach(function (_, i) { syncRow(i); });
    updateSummary(); commitRows(); scheduleSave(); tick();
  });

  function onPeriodChange() {
    $('eksAll').value = '';
    state.month = Number($('month').value); state.year = Number($('year').value);
    rows = L.getRows(state, state.year, state.month);   // periode baru -> baris baru; periode lama -> data tersimpan
    renderRows(); updateNav(); scheduleSave();
  }
  function updateNav() {
    $('prevMonth').disabled = state.year === L.YEAR_MIN && state.month === 0;
    $('nextMonth').disabled = state.year === L.YEAR_MAX && state.month === 11;
  }
  function shiftMonth(d) {
    var m = state.month + d, y = state.year;
    if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
    if (y < L.YEAR_MIN || y > L.YEAR_MAX) return;
    $('month').value = m; $('year').value = y;
    onPeriodChange(); tick();
    window.scrollTo(0, 0);
  }
  $('month').addEventListener('change', onPeriodChange);
  $('year').addEventListener('change', onPeriodChange);
  $('prevMonth').addEventListener('click', function () { shiftMonth(-1); });
  $('nextMonth').addEventListener('click', function () { shiftMonth(1); });

  // ---------- Editor harian ----------
  function el(tag, cls, text) {
    var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e;
  }
  function todayIndex() {
    var n = new Date();
    return (n.getFullYear() === state.year && n.getMonth() === state.month) ? n.getDate() - 1 : -1;
  }

  function renderRows() {
    var host = $('rows'), frag = document.createDocumentFragment(), today = todayIndex();
    rowEls = [];
    rows.forEach(function (row, i) {
      var n = i + 1, dow = new Date(state.year, state.month, n).getDay();
      var wrap = el('div', 'day' + (dow === 0 ? ' wk' : '') + (i === today ? ' today' : ''));
      wrap.dataset.i = i;
      if (i === today) wrap.setAttribute('aria-current', 'date');

      var rail = el('div', 'rail');
      rail.appendChild(el('span', 'dow', DOW[dow]));
      rail.appendChild(el('span', 'dt', L.fmtDate(state.year, state.month, n)));

      var step = el('div', 'step');
      var minus = el('button', 'minus', '−'); minus.type = 'button'; minus.dataset.act = 'minus';
      minus.setAttribute('aria-label', 'Kurangi EKS tanggal ' + n);
      var sel = el('select', 'eks');
      EKS_OPTS.forEach(function (o) { var op = el('option', '', String(o.t)); op.value = o.v; sel.appendChild(op); });
      sel.setAttribute('aria-label', 'EKS tanggal ' + n);
      var plus = el('button', 'plus', '+'); plus.type = 'button'; plus.dataset.act = 'plus';
      plus.setAttribute('aria-label', 'Tambah EKS tanggal ' + n);
      step.appendChild(minus); step.appendChild(sel); step.appendChild(plus);

      var seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Status tanggal ' + n);
      var kirim = el('button', 'kirim', 'Kirim'); kirim.type = 'button'; kirim.dataset.act = 'kirim';
      var libur = el('button', 'libur', 'Libur'); libur.type = 'button'; libur.dataset.act = 'libur';
      seg.appendChild(kirim); seg.appendChild(libur);

      wrap.appendChild(rail); wrap.appendChild(step); wrap.appendChild(seg);
      frag.appendChild(wrap);
      rowEls.push({ wrap: wrap, step: step, sel: sel, minus: minus, plus: plus, kirim: kirim, libur: libur });
      syncRow(i);
    });
    host.innerHTML = ''; host.appendChild(frag);
    $('jumpToday').hidden = today < 0;
    updateSummary(true);
  }

  function syncRow(i) {
    var r = rows[i], e = rowEls[i];
    e.wrap.classList.toggle('libur', r.libur);
    e.step.classList.toggle('off', r.libur);
    e.sel.value = r.eks === null ? '' : String(r.eks);
    e.sel.disabled = r.libur; e.minus.disabled = r.libur; e.plus.disabled = r.libur;
    e.kirim.setAttribute('aria-pressed', String(!r.libur && r.ket === 'KIRIM'));
    e.libur.setAttribute('aria-pressed', String(r.libur));
  }

  function updateSummary(silent) {
    var total = L.total(rows), kirim = 0, libur = 0, warn = 0;
    rows.forEach(function (r) {
      if (r.libur) libur++;
      else { if (r.ket === 'KIRIM') kirim++; if (r.eks === null || r.ket === '') warn++; }
    });
    var t = $('total'), prev = t.textContent;
    t.textContent = String(total);
    if (!silent && prev !== t.textContent) { t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); }
    $('statKirim').textContent = kirim + ' kirim';
    $('statLibur').textContent = libur + ' libur';
    $('statWarn').textContent = warn + ' belum lengkap';
    $('statWarn').hidden = warn === 0;
  }

  // + pada baris kosong menyalin EKS dari baris terdekat di atasnya (atau 1 jika belum ada).
  function nearestPrevEks(i) {
    for (var k = i - 1; k >= 0; k--) if (!rows[k].libur && rows[k].eks !== null) return rows[k].eks;
    return 1;
  }
  function stepEks(i, delta) {
    var r = rows[i]; if (r.libur) return;
    if (r.eks === null) { if (delta > 0) L.setEks(r, nearestPrevEks(i)); return; }
    var next = r.eks + delta;
    if (next >= 0 && next <= L.EKS_MAX) L.setEks(r, next);
  }

  function afterEdit(i) { syncRow(i); updateSummary(); commitRows(); scheduleSave(); }

  $('rows').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-act]'); if (!btn) return;
    var wrap = btn.closest('.day'), i = Number(wrap.dataset.i), r = rows[i], act = btn.dataset.act;
    if (act === 'plus') stepEks(i, 1);
    else if (act === 'minus') stepEks(i, -1);
    else if (act === 'libur') L.setLibur(r, !r.libur);
    else if (act === 'kirim') {
      if (!r.libur && r.ket === 'KIRIM') L.setKet(r, '');          // ketuk lagi = kosongkan
      else { L.setLibur(r, false); L.setKet(r, 'KIRIM'); }
    }
    afterEdit(i); tick();
  });
  $('rows').addEventListener('change', function (ev) {
    if (!ev.target.classList.contains('eks')) return;
    var i = Number(ev.target.closest('.day').dataset.i);
    L.setEks(rows[i], ev.target.value);
    afterEdit(i);
  });

  $('jumpToday').addEventListener('click', function () {
    var i = todayIndex(); if (i < 0) return;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    rowEls[i].wrap.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  });

  // ---------- Pratinjau, bagikan, unduh ----------
  var modal = $('modal'), pdfBlob = null, pdfName = '', previewToken = 0;
  var canShareFiles = false;

  function setMsg(t, err) { var m = $('modalMsg'); m.textContent = t || ''; m.classList.toggle('err', !!err); }

  function openPreview() {
    persistNow();                                // PDF selalu dari data yang sudah tersimpan
    var token = ++previewToken;
    pdfBlob = null; pdfName = L.fileName(state.year, state.month);
    $('btnShare').disabled = true; $('btnDownload').disabled = true;
    $('modalBody').classList.remove('zoom'); $('btnZoom').setAttribute('aria-pressed', 'false'); $('btnZoom').textContent = 'Perbesar';
    $('modalBody').scrollTop = 0;
    setMsg('Menyiapkan PDF…');
    modal.hidden = false; document.body.style.overflow = 'hidden';
    var layout = Lay.build(state);
    var scale = Math.min(3, Math.max(2, window.devicePixelRatio || 2));
    R.drawCanvas($('preview'), layout, scale)
      .then(function () { return R.makePdf(layout, pdfName); })
      .then(function (blob) {
        if (token !== previewToken) return;
        pdfBlob = blob;
        $('btnDownload').disabled = false;
        var file = new File([blob], pdfName, { type: 'application/pdf' });
        canShareFiles = !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] }));
        $('btnShare').disabled = !canShareFiles;
        setMsg(canShareFiles ? pdfName : 'Perangkat ini belum mendukung berbagi file. Gunakan Unduh PDF, lalu lampirkan dari Outlook/WhatsApp.');
      })
      .catch(function (e) { if (token === previewToken) setMsg('Gagal membuat PDF: ' + (e && e.message || e), true); });
  }
  function closePreview() { previewToken++; modal.hidden = true; document.body.style.overflow = ''; }

  function download() {
    if (!pdfBlob) return;
    var url = URL.createObjectURL(pdfBlob), a = document.createElement('a');
    a.href = url; a.download = pdfName; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }
  function share() {
    if (!pdfBlob || !canShareFiles) return;
    var file = new File([pdfBlob], pdfName, { type: 'application/pdf' });
    navigator.share({ files: [file], title: pdfName }).catch(function (e) {
      if (e && e.name !== 'AbortError') setMsg('Gagal membagikan. Gunakan Unduh PDF.', true);
    });
  }
  function toggleZoom() {
    var on = $('modalBody').classList.toggle('zoom');
    $('btnZoom').setAttribute('aria-pressed', String(on)); $('btnZoom').textContent = on ? 'Perkecil' : 'Perbesar';
  }

  $('btnPreview').addEventListener('click', openPreview);
  $('btnClose').addEventListener('click', closePreview);
  $('btnShare').addEventListener('click', share);
  $('btnDownload').addEventListener('click', download);
  $('btnZoom').addEventListener('click', toggleZoom);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closePreview(); });
  window.addEventListener('pagehide', persistNow);
  document.addEventListener('visibilitychange', function () { if (document.hidden && saveTimer) persistNow(); });

  // ---------- Mulai ----------
  renderRows(); updateNav();
  persistNow();                                   // menyimpan seed awal pada pemakaian pertama
  var t0 = todayIndex();
  if (t0 >= 0) setTimeout(function () { rowEls[t0].wrap.scrollIntoView({ block: 'center' }); }, 0);   // buka langsung di hari ini
  R.preload().catch(function () {});              // font dimuat lebih awal (di-cache SW)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
