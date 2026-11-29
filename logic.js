/* Logika murni (tanpa DOM) — aturan bisnis blueprint. Dipakai app & tes Node. */
(function (root) {
  'use strict';

  var MONTHS = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI',
    'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  var YEAR_MIN = 2024, YEAR_MAX = 2047;
  var EKS_MAX = 75;
  var STORAGE_KEY = 'dpr.tandaterima.v1';
  var DEFAULT_COMPANY = 'ABCDEFG ABCDEFG';

  function daysIn(year, month) { return new Date(year, month + 1, 0).getDate(); }
  function periodKey(year, month) { return year + '-' + String(month + 1).padStart(2, '0'); }
  // Format tampilan EDISI: DD/MM/YYYY (revisi 2; sebelumnya M/D/YY)
  function fmtDate(year, month, day) {
    return String(day).padStart(2, '0') + '/' + String(month + 1).padStart(2, '0') + '/' + year;
  }

  // Baris baru: EKS kosong, Keterangan default 'KIRIM' (revisi 4)
  function emptyRow() { return { eks: null, libur: false, ket: 'KIRIM' }; }
  function normalizeRow(r) {
    r = r || {};
    var libur = r.libur === true;
    var eks = (typeof r.eks === 'number' && Number.isInteger(r.eks) && r.eks >= 0 && r.eks <= EKS_MAX) ? r.eks : null;
    var ket = r.ket === 'KIRIM' ? 'KIRIM' : '';
    if (libur) { eks = null; ket = ''; }
    return { eks: eks, libur: libur, ket: ket };
  }

  // Selalu mengembalikan tepat `daysIn` baris yang valid.
  function getRows(state, year, month) {
    var n = daysIn(year, month);
    var saved = state.periods[periodKey(year, month)] || [];
    var rows = [];
    for (var i = 0; i < n; i++) rows.push(saved[i] ? normalizeRow(saved[i]) : emptyRow());
    return rows;
  }

  function seedAugust2024() {
    var rows = [];
    for (var d = 1; d <= 31; d++) {
      if (d === 1 || d === 9 || d === 23) rows.push({ eks: null, libur: true, ket: '' });
      else rows.push({ eks: 38, libur: false, ket: 'KIRIM' });
    }
    return rows;
  }

  function defaultState() {
    var periods = {};
    periods[periodKey(2024, 7)] = seedAugust2024();
    return { v: 2, company: DEFAULT_COMPANY, month: 7, year: 2024, periods: periods };
  }

  function sanitizeState(raw) {
    var def = defaultState();
    if (!raw || typeof raw !== 'object') return def;
    var s = { v: 2, company: def.company, month: def.month, year: def.year, periods: {} };
    var migrate = raw.v !== 2;   // data v1: Keterangan kosong -> default 'KIRIM' (kecuali LIBUR)
    if (typeof raw.company === 'string') s.company = raw.company.slice(0, 80);
    if (Number.isInteger(raw.month) && raw.month >= 0 && raw.month <= 11) s.month = raw.month;
    if (Number.isInteger(raw.year) && raw.year >= YEAR_MIN && raw.year <= YEAR_MAX) s.year = raw.year;
    if (raw.periods && typeof raw.periods === 'object') {
      Object.keys(raw.periods).forEach(function (k) {
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(k) && Array.isArray(raw.periods[k])) {
          s.periods[k] = raw.periods[k].slice(0, 31).map(function (r) {
            var n = normalizeRow(r);
            if (migrate && !n.libur && n.ket === '') n.ket = 'KIRIM';
            return n;
          });
        }
      });
    }
    return s;
  }

  function loadState(storage) {
    try {
      var txt = storage.getItem(STORAGE_KEY);
      if (!txt) return defaultState();
      return sanitizeState(JSON.parse(txt));
    } catch (e) { return defaultState(); }
  }
  function saveState(storage, state) {
    try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
    catch (e) { return false; }
  }

  // --- Mutasi baris (aturan LIBUR) ---
  function setLibur(row, on) {
    row.libur = !!on;
    if (row.libur) { row.eks = null; row.ket = ''; } // mengembalikan ke kosong tidak memulihkan nilai lama
    return row;
  }
  function setEks(row, value) {
    if (row.libur) return row;
    var v = (value === '' || value === null || value === undefined) ? null : Number(value);
    row.eks = (v !== null && Number.isInteger(v) && v >= 0 && v <= EKS_MAX) ? v : null;
    return row;
  }
  // Isi seluruh kolom EKS (baris LIBUR tetap kosong). Nilai tiap baris tetap bisa diedit sendiri.
  function setAllEks(rows, value) {
    rows.forEach(function (r) { setEks(r, value); });
    return rows;
  }
  function setKet(row, value) {
    if (row.libur) return row;
    row.ket = value === 'KIRIM' ? 'KIRIM' : '';
    return row;
  }

  function total(rows) {
    return rows.reduce(function (sum, r) {
      return sum + ((!r.libur && typeof r.eks === 'number') ? r.eks : 0);
    }, 0);
  }

  function titleText(company) { return 'TANDA TERIMA HARIAN EKONOMI  "' + company + '"'; }
  function fileName(year, month) { return 'Tanda-Terima-DPR_' + MONTHS[month] + '_' + year + '.pdf'; }

  var api = {
    MONTHS: MONTHS, YEAR_MIN: YEAR_MIN, YEAR_MAX: YEAR_MAX, EKS_MAX: EKS_MAX,
    STORAGE_KEY: STORAGE_KEY, DEFAULT_COMPANY: DEFAULT_COMPANY,
    daysIn: daysIn, periodKey: periodKey, fmtDate: fmtDate,
    getRows: getRows, defaultState: defaultState, sanitizeState: sanitizeState,
    loadState: loadState, saveState: saveState,
    setLibur: setLibur, setEks: setEks, setAllEks: setAllEks, setKet: setKet, total: total,
    titleText: titleText, fileName: fileName
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DPRLogic = api;
})(typeof self !== 'undefined' ? self : this);
