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
  // Format sumber Excel: M/D/YY
  function fmtDate(year, month, day) {
    return (month + 1) + '/' + day + '/' + String(year % 100).padStart(2, '0');
  }

  function emptyRow() { return { eks: null, libur: false, ket: '' }; }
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
    for (var i = 0; i < n; i++) rows.push(normalizeRow(saved[i]));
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
    return { company: DEFAULT_COMPANY, month: 7, year: 2024, periods: periods };
  }

  function sanitizeState(raw) {
    var def = defaultState();
    if (!raw || typeof raw !== 'object') return def;
    var s = { company: def.company, month: def.month, year: def.year, periods: {} };
    if (typeof raw.company === 'string') s.company = raw.company.slice(0, 80);
    if (Number.isInteger(raw.month) && raw.month >= 0 && raw.month <= 11) s.month = raw.month;
    if (Number.isInteger(raw.year) && raw.year >= YEAR_MIN && raw.year <= YEAR_MAX) s.year = raw.year;
    if (raw.periods && typeof raw.periods === 'object') {
      Object.keys(raw.periods).forEach(function (k) {
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(k) && Array.isArray(raw.periods[k])) {
          s.periods[k] = raw.periods[k].slice(0, 31).map(normalizeRow);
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
    setLibur: setLibur, setEks: setEks, setKet: setKet, total: total,
    titleText: titleText, fileName: fileName
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DPRLogic = api;
})(typeof self !== 'undefined' ? self : this);
