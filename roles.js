/* ============ نور الحفظ — الأدوار والحسابات (ديمو على localStorage) ============ */
(function (global) {
  'use strict';

  const KEY = 'noor.roles.v1';
  const CFG = global.NOOR_CONFIG || {};

  const ROLE_LABEL = { student: 'طالب', teacher: 'معلم', parent: 'ولي أمر' };
  const ROLE_ICON = {
    student: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21a8 8 0 0116 0',
    teacher: 'M3 7l9-4 9 4-9 4-9-4zM7 11v5c0 1.7 2.2 3 5 3s5-1.3 5-3v-5',
    parent: 'M8 11a3 3 0 100-6 3 3 0 000 6zM2 20a6 6 0 0112 0M17 11a3 3 0 100-6M15 20a6 6 0 017-5.7'
  };

  const DEMO_USERS = [
    { id: 't1', role: 'teacher', name: 'أ. محمد عبد الله', code: '1234', note: 'معلم التحفيظ' },
    { id: 's1', role: 'student', name: 'يوسف محمود', code: '1111', teacherId: 't1', parentId: 'p1', note: 'المستوى الثاني' },
    { id: 's2', role: 'student', name: 'أحمد علي', code: '2222', teacherId: 't1', parentId: 'p1', note: 'المستوى الأول' },
    { id: 's3', role: 'student', name: 'مريم حسن', code: '3333', teacherId: 't1', parentId: 'p2', note: 'المستوى الثالث' },
    { id: 'p1', role: 'parent', name: 'أبو يوسف', code: '4444', childIds: ['s1', 's2'], note: 'ولي أمر يوسف وأحمد' },
    { id: 'p2', role: 'parent', name: 'أم مريم', code: '5555', childIds: ['s3'], note: 'ولي أمر مريم' }
  ];

  const ERR_TYPES = ['نسيان', 'تبديل كلمة', 'لحن في التشكيل', 'مخارج الحروف', 'وقف وابتداء'];

  const now = () => Date.now();
  const daysAgo = n => Date.now() - n * 86400000;

  function seed() {
    return {
      users: DEMO_USERS.map(u => Object.assign({}, u)),
      recitations: [
        { id: 'r-s1-1', studentId: 's1', surah: 18, from: 1, to: 5, ts: daysAgo(0) , dur: 0, recId: null, status: 'pending', review: null },
        { id: 'r-s2-1', studentId: 's2', surah: 2, from: 1, to: 3, ts: daysAgo(2), dur: 0, recId: null, status: 'reviewed',
          review: { score: 8, comment: 'تلاوة جيدة، ركّز على «لَا رَيْبَ» والمدّ في «ٱلْمُتَّقِينَ».', teacherId: 't1', at: daysAgo(1),
            errors: [{ ayah: 2, wordIndex: 1, word: 'رَيْبَ', type: 'تبديل كلمة', note: 'اتقرأت «رَأْبَ»' }] } },
        { id: 'r-s3-1', studentId: 's3', surah: 1, from: 1, to: 7, ts: daysAgo(3), dur: 0, recId: null, status: 'reviewed',
          review: { score: 9.5, comment: 'ما شاء الله، الحفظ ثابت. راجعي المدّ اللازم بس.', teacherId: 't1', at: daysAgo(2), errors: [] } }
      ],
      session: null
    };
  }

  let data = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) { const s = seed(); localStorage.setItem(KEY, JSON.stringify(s)); return s; }
      const s = JSON.parse(raw);
      if (!s.users || !s.users.length) return seed();
      if (!Array.isArray(s.recitations)) s.recitations = [];
      return s;
    } catch (e) { return seed(); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }

  /* ---------- الجلسة ---------- */
  function currentUser() {
    if (!data.session) return null;
    return data.users.find(u => u.id === data.session.userId) || null;
  }
  function login(userId) {
    data.session = { userId, at: now() };
    save();
    global.NoorSession = userId;
    return currentUser();
  }
  function logout() {
    data.session = null;
    save();
    global.NoorSession = null;
    try { localStorage.removeItem('noor.roles.session'); } catch (e) {}
  }

  /* ---------- استعلامات ---------- */
  const usersByRole = role => data.users.filter(u => u.role === role);
  const studentsOf = teacherId => data.users.filter(u => u.role === 'student' && u.teacherId === teacherId);
  const childrenOf = parentId => {
    const p = data.users.find(u => u.id === parentId);
    const ids = (p && p.childIds) || [];
    return data.users.filter(u => ids.indexOf(u.id) >= 0);
  };
  const userById = id => data.users.find(u => u.id === id) || null;
  const recitationsOf = studentId => data.recitations.filter(r => r.studentId === studentId).sort((a, b) => b.ts - a.ts);
  const recitationById = id => data.recitations.find(r => r.id === id) || null;

  function addRecitation(rec) {
    rec.id = rec.id || 'r-' + rec.studentId + '-' + now();
    rec.ts = rec.ts || now();
    rec.status = rec.status || 'pending';
    rec.review = rec.review || null;
    data.recitations.push(rec);
    save();
    return rec;
  }
  function saveReview(recId, review) {
    const r = recitationById(recId);
    if (!r) return null;
    r.review = review;
    r.status = 'reviewed';
    save();
    return r;
  }

  /* ---------- تقدّم الطالب (من حالة كل طالب على الجهاز) ---------- */
  function stateOf(userId) {
    try {
      const raw = localStorage.getItem('noor.quds.v1.' + userId);
      if (!raw) return { memorized: {}, days: {}, activity: {} };
      const s = JSON.parse(raw);
      return { memorized: s.memorized || {}, days: s.days || {}, activity: s.activity || {} };
    } catch (e) { return { memorized: {}, days: {}, activity: {} }; }
  }
  function statsOf(userId) {
    const st = stateOf(userId);
    const mem = Object.keys(st.memorized).length;
    const days = Object.keys(st.days).length;
    const recs = recitationsOf(userId);
    const reviewed = recs.filter(r => r.status === 'reviewed' && r.review);
    const avg = reviewed.length ? reviewed.reduce((n, r) => n + (r.review.score || 0), 0) / reviewed.length : null;
    const pending = recs.filter(r => r.status === 'pending').length;
    const errors = reviewed.reduce((n, r) => n + ((r.review.errors || []).length), 0);
    return { mem, days, recs: recs.length, reviewed: reviewed.length, avg, pending, errors, last: recs[0] ? recs[0].ts : null };
  }

  /* ---------- شاشة الدخول ---------- */
  const $ = sel => document.querySelector(sel);

  function el(tag, attrs, kids) {
    const n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(k => {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k === 'html') n.innerHTML = attrs[k];
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null && attrs[k] !== false) n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(c => c && n.appendChild(c));
    return n;
  }

  function renderLogin() {
    const screen = $('#loginScreen');
    if (!screen) return;
    screen.hidden = false;
    const cards = $('#roleCards');
    const accounts = $('#accountList');
    cards.innerHTML = '';
    accounts.hidden = true;
    accounts.innerHTML = '';

    Object.keys(ROLE_LABEL).forEach(role => {
      const btn = el('button', { class: 'role-card', type: 'button', 'data-role': role }, [
        el('span', { class: 'role-ico', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ROLE_ICON[role] + '"/></svg>' }),
        el('b', { text: ROLE_LABEL[role] }),
        el('small', { text: role === 'student' ? 'اسمع، سجّل، واحفظ' : role === 'teacher' ? 'راجع تلاوات طلابك' : 'تابع ابنك' })
      ]);
      btn.addEventListener('click', () => showAccounts(role));
      cards.appendChild(btn);
    });
  }

  function showAccounts(role) {
    const accounts = $('#accountList');
    const cards = $('#roleCards');
    accounts.hidden = false;
    accounts.innerHTML = '';
    cards.querySelectorAll('.role-card').forEach(c => c.classList.toggle('is-active', c.dataset.role === role));

    const head = el('div', { class: 'accounts-head' }, [
      el('b', { text: 'حسابات ' + ROLE_LABEL[role] + ' التجريبية' }),
      el('button', { class: 'linkbtn', type: 'button', text: 'رجوع', onclick: () => { accounts.hidden = true; cards.querySelectorAll('.role-card').forEach(c => c.classList.remove('is-active')); } })
    ]);
    accounts.appendChild(head);

    usersByRole(role).forEach(u => {
      const form = el('form', { class: 'acc-row' });
      const code = el('input', { type: 'password', inputmode: 'numeric', placeholder: 'كود الدخول', 'aria-label': 'كود الدخول لـ ' + u.name, class: 'acc-code' });
      const go = el('button', { class: 'btn gold', type: 'submit', text: 'دخول' });
      const msg = el('span', { class: 'acc-msg' });
      form.append(
        el('div', { class: 'acc-id' }, [el('b', { text: u.name }), el('small', { text: u.note || '' })]),
        code, go, msg
      );
      form.addEventListener('submit', e => {
        e.preventDefault();
        if (code.value.trim() !== u.code) {
          msg.textContent = 'الكود غلط — جرّب ' + u.code;
          msg.className = 'acc-msg bad';
          return;
        }
        login(u.id);
        location.reload();
      });
      accounts.appendChild(form);
    });

    const hint = el('p', { class: 'login-hint' },
      [el('span', { text: 'ديمو: كود كل حساب مكتوب جنبه لو نسيت — البيانات بتتحفظ على الجهاز بس.' })]);
    accounts.appendChild(hint);
  }

  global.NoorDB = {
    ROLE_LABEL, ROLE_ICON, ERR_TYPES,
    get data() { return data; },
    save, currentUser, login, logout,
    usersByRole, studentsOf, childrenOf, userById,
    recitationsOf, recitationById, addRecitation, saveReview,
    stateOf, statsOf,
    renderLogin, el,
    isDemo: () => (CFG.mode || 'demo') !== 'supabase' || !CFG.supabaseUrl
  };

  // الجلسة المحفوظة تُقرأ قبل تحميل core.js
  const u = currentUser();
  global.NoorSession = u ? u.id : null;
})(window);
