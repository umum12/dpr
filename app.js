(function () {
  'use strict';
  var L = window.DPRLogic, Lay = window.DPRLayout, R = window.DPRRender;
  var $ = function (id) { return document.getElementById(id); };

  var state = L.loadState(window.localStorage);
  var rows = L.getRows(state, state.year, state.month);
  var rowEls = [];        // referensi elemen per baris untuk pembaruan in-place

  // ---------- Simpan otomatis ----------
  var saveTimer = null;
  function setSaveLabel(t, err) { var el = $('saveState'); el.textContent = t; el.classList.toggle('err', !!err); }
  function persistNow() {
    clearTimeout(saveTimer); saveTimer = null;
    var ok = L.saveState(window.localStorage, state);
    setSaveLabel(ok ? 'Tersimpan' : 'Gagal menyimpan', !ok);
    return ok;
  }
  function scheduleSave() {
    setSaveLabel('Menyimpan…');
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
  var EKS_ALL = [{ v: '', t: '—' }].concat(range(0, L.EKS_MAX).map(function (n) { return { v: n, t: n }; }));
  fillSelect($('eksAll'), EKS_ALL, '');

  $('company').addEventListener('input', function (e) { state.company = e.target.value; scheduleSave(); });
  // Isi massal: menimpa EKS semua baris non-LIBUR; setelah itu tiap baris tetap bisa diedit sendiri.
  $('eksAll').addEventListener('change', function (e) {
    if (e.target.value === '') return;                 // '—' = tidak ada tindakan
    L.setAllEks(rows, e.target.value);
    rows.forEach(function (_, i) { syncRow(i); });
    updateTotal(); commitRows(); scheduleSave();
  });
  function onPeriodChange() {
    $('eksAll').value = '';
    state.month = Number($('month').value); state.year = Number($('year').value);
    rows = L.getRows(state, state.year, state.month);   // periode baru -> baris kosong; periode lama -> data tersimpan
    renderRows(); scheduleSave();
  }
  $('month').addEventListener('change', onPeriodChange);
  $('year').addEventListener('change', onPeriodChange);

  // ---------- Editor baris ----------
  function mkSelect(opts, cls) {
    var s = document.createElement('select'); s.className = cls;
    opts.forEach(function (o) { var e = document.createElement('option'); e.value = o.v; e.textContent = o.t; s.appendChild(e); });
    return s;
  }
  function cell(cls, child) {
    var d = document.createElement('div'); d.className = 'c ' + cls;
    if (typeof child === 'string') d.textContent = child; else if (child) d.appendChild(child);
    return d;
  }
  var EKS_OPTS = [{ v: '', t: '—' }].concat(range(0, L.EKS_MAX).map(function (n) { return { v: n, t: n }; }));
  var TTD_OPTS = [{ v: '', t: '—' }, { v: 'LIBUR', t: 'LIBUR' }];
  var KET_OPTS = [{ v: '', t: '—' }, { v: 'KIRIM', t: 'KIRIM' }];

  function renderRows() {
    var host = $('rows'), frag = document.createDocumentFragment();
    rowEls = [];
    rows.forEach(function (row, i) {
      var wrap = document.createElement('div'); wrap.className = 'grid row'; wrap.dataset.i = i;
      var eks = mkSelect(EKS_OPTS, 'eks'), ttd = mkSelect(TTD_OPTS, 'ttd'), ket = mkSelect(KET_OPTS, 'ket');
      eks.setAttribute('aria-label', 'EKS tanggal ' + (i + 1));
      ttd.setAttribute('aria-label', 'TTD Pengirim tanggal ' + (i + 1));
      ket.setAttribute('aria-label', 'Keterangan tanggal ' + (i + 1));
      wrap.appendChild(cell('no', String(i + 1)));
      wrap.appendChild(cell('dt', L.fmtDate(state.year, state.month, i + 1)));
      wrap.appendChild(cell('g', eks)); wrap.appendChild(cell('g', ttd)); wrap.appendChild(cell('g', ket));
      frag.appendChild(wrap);
      rowEls.push({ wrap: wrap, eks: eks, ttd: ttd, ket: ket });
      syncRow(i);
    });
    host.innerHTML = ''; host.appendChild(frag);
    updateTotal();
  }
  function syncRow(i) {
    var r = rows[i], e = rowEls[i];
    e.wrap.classList.toggle('libur', r.libur);
    e.eks.value = r.eks === null ? '' : String(r.eks);
    e.ttd.value = r.libur ? 'LIBUR' : '';
    e.ket.value = r.ket;
    e.eks.disabled = r.libur; e.ket.disabled = r.libur;
  }
  function updateTotal() { $('total').textContent = String(L.total(rows)); }

  $('rows').addEventListener('change', function (ev) {
    var wrap = ev.target.closest('.row'); if (!wrap) return;
    var i = Number(wrap.dataset.i), r = rows[i], t = ev.target;
    if (t.classList.contains('eks')) L.setEks(r, t.value);
    else if (t.classList.contains('ket')) L.setKet(r, t.value);
    else if (t.classList.contains('ttd')) L.setLibur(r, t.value === 'LIBUR');
    syncRow(i); updateTotal(); commitRows(); scheduleSave();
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

  $('btnPreview').addEventListener('click', openPreview);
  $('btnClose').addEventListener('click', closePreview);
  $('btnShare').addEventListener('click', share);
  $('btnDownload').addEventListener('click', download);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closePreview(); });
  window.addEventListener('pagehide', persistNow);
  document.addEventListener('visibilitychange', function () { if (document.hidden && saveTimer) persistNow(); });

  // ---------- Mulai ----------
  document.documentElement.style.setProperty('--bar-h', document.querySelector('.topbar').offsetHeight + 'px');
  renderRows();
  persistNow();                                   // menyimpan seed awal pada pemakaian pertama
  R.preload().catch(function () {});              // font dimuat lebih awal (di-cache SW)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
