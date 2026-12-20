/* ============ نور الحفظ — النواة: بيانات + تخزين + مساعدات ============ */
(function (global) {
  'use strict';

  const DATA = global.QURAN_DATA;
  if (!DATA || !DATA.surahs || DATA.surahs.length !== 114) {
    document.body.insertAdjacentHTML('afterbegin',
      '<p style="padding:24px;color:#ff8a8a">مشكلة في تحميل بيانات القرآن (data/quran-data.js).</p>');
    return;
  }

  const SURAHS = DATA.surahs;
  const TOTAL_AYAHS = SURAHS.reduce((n, s) => n + s.ayahs.length, 0);
  const BY_NUMBER = {};
  SURAHS.forEach(s => { BY_NUMBER[s.n] = s; });

  const RECITERS = {
    Alafasy_128kbps: 'مشاري العفاسي',
    Husary_128kbps: 'محمود خليل الحصري',
    Minshawy_Murattal_128kbps: 'محمد صديق المنشاوي',
    Abdul_Basit_Murattal_192kbps: 'عبد الباسط عبد الصمد'
  };
  const AUDIO_BASE = 'https://everyayah.com/data/';

  /* ---------- أرقام عربية ---------- */
  const AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) {
    return String(n).replace(/\d/g, d => AR[+d]);
  }
  function arTime(sec) {
    sec = Math.max(0, Math.round(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return ar(m) + ':' + ar(String(s).padStart(2, '0'));
  }

  /* ---------- تواريخ ---------- */
  function dayKey(d) {
    d = d || new Date();
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  const AR_DAYS = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function prettyDate(key) {
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return AR_DAYS[dt.getDay()] + ' ' + ar(d) + ' ' + AR_MONTHS[m - 1];
  }

  /* ---------- التخزين ---------- */
  const KEY = 'noor.quds.v1' + (global.NoorSession ? '.' + global.NoorSession : '');
  const DEFAULT_STATE = {
    name: '',
    memorized: {},     // "2:255": timestamp
    wird: null,        // { date, surah, from, count, marked:[ayahs] }
    days: {},          // "2026-12-21": { surah, from, to, count, at }
    activity: {},      // "2026-12-21": عدد آيات
    reciter: 'Alafasy_128kbps',
    fs: 30,
    last: null         // { surah, ayah }
  };

  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      const s = Object.assign(JSON.parse(JSON.stringify(DEFAULT_STATE)), JSON.parse(raw));
      if (!s.memorized || typeof s.memorized !== 'object') s.memorized = {};
      if (!s.days) s.days = {};
      if (!s.activity) s.activity = {};
      return s;
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* مساحة ممتلئة */ }
  }
  function reset() {
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    save();
  }

  /* ---------- مفاتيح الآيات ---------- */
  const key = (s, a) => s + ':' + a;
  function isMem(s, a) { return !!state.memorized[key(s, a)]; }
  function setMem(s, a, on) {
    const k = key(s, a);
    if (on) {
      if (!state.memorized[k]) {
        state.memorized[k] = Date.now();
        const d = dayKey();
        state.activity[d] = (state.activity[d] || 0) + 1;
      }
    } else {
      delete state.memorized[k];
    }
    save();
  }
  function countMem() { return Object.keys(state.memorized).length; }
  function memInSurah(n) {
    const s = BY_NUMBER[n];
    let c = 0;
    for (let a = 1; a <= s.ayahs.length; a++) if (state.memorized[key(n, a)]) c++;
    return c;
  }
  function surahsTouched() {
    return SURAHS.filter(s => memInSurah(s.n) > 0).length;
  }

  /* ---------- مساعدات DOM ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(k => {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(c => c && node.appendChild(c));
    return node;
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function audioUrl(reciter, s, a) {
    return AUDIO_BASE + (reciter || state.reciter) + '/' +
      String(s).padStart(3, '0') + String(a).padStart(3, '0') + '.mp3';
  }

  function surahLabel(n) {
    const s = BY_NUMBER[n];
    return 'سورة ' + s.name;
  }

  global.Noor = {
    DATA, SURAHS, TOTAL_AYAHS, BY_NUMBER, RECITERS, AUDIO_BASE,
    ar, arTime, dayKey, prettyDate, AR_DAYS, AR_MONTHS,
    get state() { return state; }, save, reset,
    key, isMem, setMem, countMem, memInSurah, surahsTouched,
    $, $$, el, toast, audioUrl, surahLabel
  };
})(window);
