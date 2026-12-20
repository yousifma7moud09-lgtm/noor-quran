/* ============ نور الحفظ — شاشات المعلم ============ */
(function (global) {
  'use strict';
  const N = global.Noor;
  const DB = global.NoorDB;
  const { ar, el, BY_NUMBER, prettyDate, dayKey } = N;

  const state = { screen: 'list', studentId: null, recId: null };
  let draft = null;   // { errors: [], score, comment, type }

  function root() { return document.querySelector('#view-teacher'); }
  const me = () => DB.currentUser();

  function fmtDate(ts) { return prettyDate(dayKey(new Date(ts))); }
  const num = v => String(v).replace('.', '٫').replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
  const range = r => 'آية ' + ar(r.from) + (r.to !== r.from ? '–' + ar(r.to) : '');

  function playerFor(rec) {
    const wrap = el('div', { class: 'review-audio' });
    const item = rec.recId ? (N.Rec.items || []).find(r => r.id === rec.recId) : null;
    if (item) {
      const audio = el('audio', { controls: '', preload: 'metadata' });
      audio.src = URL.createObjectURL(item.blob);
      wrap.appendChild(audio);
    } else {
      wrap.appendChild(el('p', { class: 'card-note', text: 'تسجيل تجريبي من غير صوت — لما الطالب يسجّل من حسابه الصوت هيظهر هنا.' }));
    }
    return wrap;
  }

  /* ---------------- قائمة الطلاب ---------------- */
  function renderList() {
    state.screen = 'list';
    const box = root();
    box.innerHTML = '';
    box.appendChild(el('div', { class: 'view-head' }, [
      el('h2', { class: 'view-title', text: 'طلابي' }),
      el('p', { class: 'view-sub', text: 'راجع تلاوات الطلاب، حدد الأخطاء، وقيّم.' })
    ]));

    const students = DB.studentsOf(me().id);
    const grid = el('div', { class: 'student-grid' });
    students.forEach(s => {
      const st = DB.statsOf(s.id);
      const card = el('button', { class: 'student-card', type: 'button' }, [
        el('div', { class: 'sc-top' }, [
          el('span', { class: 'avatar', text: (s.name || '؟').trim().charAt(0) }),
          el('div', {}, [
            el('b', { text: s.name }),
            el('small', { text: s.note || '' })
          ]),
          st.pending ? el('span', { class: 'pill pending', text: ar(st.pending) + ' بانتظار المراجعة' }) : null
        ]),
        el('div', { class: 'sc-stats' }, [
          el('span', {}, [el('b', { text: ar(st.mem) }), el('small', { text: 'آية محفوظة' })]),
          el('span', {}, [el('b', { text: ar(st.reviewed) }), el('small', { text: 'تلاوة مراجعة' })]),
          el('span', {}, [el('b', { text: st.avg != null ? num(st.avg.toFixed(1)) : '—' }), el('small', { text: 'متوسط التقييم' })]),
          el('span', {}, [el('b', { text: ar(st.errors) }), el('small', { text: 'أخطاء مسجلة' })])
        ]),
        el('div', { class: 'sc-foot', text: st.last ? 'آخر تسليم: ' + fmtDate(st.last) : 'لسه مفيش تسليم' })
      ]);
      card.addEventListener('click', () => { state.studentId = s.id; renderStudent(); });
      grid.appendChild(card);
    });
    if (!students.length) grid.appendChild(el('p', { class: 'empty', text: 'مفيش طلاب مربوطة بحسابك.' }));
    box.appendChild(grid);
  }

  /* ---------------- طالب واحد ---------------- */
  function renderStudent() {
    state.screen = 'student';
    const s = DB.userById(state.studentId);
    const box = root();
    box.innerHTML = '';
    box.appendChild(el('button', { class: 'back', type: 'button', text: '→ كل الطلاب', onclick: renderList }));
    box.appendChild(el('div', { class: 'view-head' }, [
      el('h2', { class: 'view-title', text: s.name }),
      el('p', { class: 'view-sub', text: (s.note || '') + ' · ' + ar(DB.statsOf(s.id).mem) + ' آية محفوظة' })
    ]));

    const recs = DB.recitationsOf(s.id);
    if (!recs.length) {
      box.appendChild(el('p', { class: 'empty', text: 'لسه مفيش تلاوات مرفوعة من الطالب.' }));
      return;
    }
    const list = el('div', { class: 'rec-rows' });
    recs.forEach(r => {
      const su = BY_NUMBER[r.surah];
      const row = el('div', { class: 'rec-row' }, [
        el('div', { class: 'rr-main' }, [
          el('b', { text: 'سورة ' + su.name + ' · ' + range(r) }),
          el('small', { text: fmtDate(r.ts) })
        ]),
        r.status === 'reviewed'
          ? el('span', { class: 'pill ok', text: 'مقيّمة · ' + num(r.review.score) + '/١٠' })
          : el('span', { class: 'pill pending', text: 'بانتظار المراجعة' }),
        el('button', { class: 'btn' + (r.status === 'reviewed' ? ' ghost' : ' gold'), type: 'button', text: r.status === 'reviewed' ? 'عرض/تعديل' : 'راجع التلاوة', onclick: () => { state.recId = r.id; renderReview(); } })
      ]);
      list.appendChild(row);
    });
    box.appendChild(list);
  }

  /* ---------------- شاشة المراجعة ---------------- */
  function renderReview() {
    state.screen = 'review';
    const rec = DB.recitationById(state.recId);
    const s = DB.userById(rec.studentId);
    const su = BY_NUMBER[rec.surah];

    draft = {
      errors: (rec.review && rec.review.errors ? rec.review.errors.map(e => Object.assign({}, e)) : []),
      score: rec.review ? rec.review.score : 8,
      comment: rec.review ? rec.review.comment : '',
      type: DB.ERR_TYPES[0]
    };

    const box = root();
    box.innerHTML = '';
    box.appendChild(el('button', { class: 'back', type: 'button', text: '→ ' + s.name, onclick: renderStudent }));

    const head = el('div', { class: 'card review-head' }, [
      el('div', { class: 'review-title' }, [
        el('h2', { class: 'view-title', text: 'سورة ' + su.name + ' · ' + range(rec) }),
        el('p', { class: 'view-sub', text: s.name + ' · ' + fmtDate(rec.ts) })
      ]),
      playerFor(rec)
    ]);
    box.appendChild(head);

    // أدوات تحديد الأخطاء
    const tools = el('div', { class: 'card err-tools' }, [
      el('div', { class: 'err-tools-head' }, [
        el('b', { text: 'نوع الخطأ' }),
        el('span', { class: 'card-note', text: 'اختار النوع الأول، بعدين اضغط على الكلمة الغلط في الآية' })
      ])
    ]);
    const chips = el('div', { class: 'chips' });
    DB.ERR_TYPES.forEach(t => {
      const c = el('button', { class: 'chip' + (t === draft.type ? ' is-active' : ''), type: 'button', text: t });
      c.addEventListener('click', () => {
        draft.type = t;
        chips.querySelectorAll('.chip').forEach(x => x.classList.toggle('is-active', x === c));
      });
      chips.appendChild(c);
    });
    tools.appendChild(chips);
    box.appendChild(tools);

    // الآيات
    const ayahs = el('div', { class: 'ayahs review-ayahs' });
    for (let a = rec.from; a <= rec.to; a++) {
      const row = el('article', { class: 'ayah review-ayah', 'data-a': a });
      const textWrap = el('div', { class: 'ayah-text' });
      const words = su.ayahs[a - 1].split(/\s+/).filter(Boolean);
      words.forEach((w, i) => {
        const span = el('span', { class: 'word', text: w + ' ', 'data-i': i });
        span.addEventListener('click', () => toggleWord(a, i, w, span));
        textWrap.appendChild(span);
      });
      textWrap.appendChild(el('span', { class: 'ayah-num', text: ar(a) }));
      row.appendChild(textWrap);

      const whole = el('button', { class: 'mini', type: 'button', text: 'الآية كلها فيها خطأ' });
      whole.addEventListener('click', () => toggleWord(a, -1, '[الآية كاملة]', whole));
      row.appendChild(el('div', { class: 'ayah-tools' }, [whole]));
      ayahs.appendChild(row);
    }
    box.appendChild(ayahs);
    paintErrors();

    // التقييم
    const grade = el('div', { class: 'card grade-card' });
    grade.appendChild(el('div', { class: 'card-head' }, [
      el('h3', { class: 'card-title', text: 'التقييم' }),
      el('span', { class: 'card-note', id: 'errCount' })
    ]));
    const scoreWrap = el('label', { class: 'field' }, [
      el('span', { text: 'الدرجة من ١٠' }),
      el('input', { type: 'number', min: '0', max: '10', step: '0.5', value: String(draft.score), id: 'scoreInput' })
    ]);
    const comment = el('label', { class: 'field' }, [
      el('span', { text: 'ملاحظة للطالب وولي الأمر' }),
      el('textarea', { rows: '3', id: 'commentInput', placeholder: 'مثال: ركّز على المدّ في «ٱلْمُتَّقِينَ»…' })
    ]);
    comment.querySelector('textarea').value = draft.comment;
    const saveBtn = el('button', { class: 'btn gold wide', type: 'button', text: 'حفظ المراجعة وإرسال التقييم' });
    saveBtn.addEventListener('click', saveReview);
    grade.append(scoreWrap, comment, saveBtn);
    box.appendChild(grade);

    updateErrCount();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function toggleWord(ayah, idx, word, node) {
    const i = draft.errors.findIndex(e => e.ayah === ayah && e.wordIndex === idx);
    if (i >= 0) {
      draft.errors.splice(i, 1);
      node.classList.remove('err');
    } else {
      draft.errors.push({ ayah, wordIndex: idx, word, type: draft.type });
      node.classList.add('err');
    }
    paintErrors();
    updateErrCount();
  }

  function paintErrors() {
    document.querySelectorAll('.review-ayah').forEach(row => {
      const a = +row.dataset.a;
      const errs = draft.errors.filter(e => e.ayah === a);
      row.classList.toggle('has-err', errs.length > 0);
      row.querySelectorAll('.word').forEach(w => {
        const hit = errs.some(e => e.wordIndex === +w.dataset.i);
        w.classList.toggle('err', hit);
      });
    });
  }

  function updateErrCount() {
    const c = document.querySelector('#errCount');
    if (c) c.textContent = draft.errors.length ? ar(draft.errors.length) + ' خطأ محدد' : 'مفيش أخطاء محددة';
  }

  function saveReview() {
    const scoreEl = document.querySelector('#scoreInput');
    const commentEl = document.querySelector('#commentInput');
    const score = Math.max(0, Math.min(10, parseFloat(scoreEl.value) || 0));
    DB.saveReview(state.recId, {
      score,
      comment: commentEl.value.trim(),
      errors: draft.errors.slice(),
      teacherId: me().id,
      at: Date.now()
    });
    N.toast('اتحفظت المراجعة ✓ ووصلت للطالب وولي الأمر');
    renderStudent();
  }

  function render() {
    const user = me();
    if (!user || user.role !== 'teacher') {
      root().innerHTML = '<p class="empty">الصفحة دي للمعلمين بس.</p>';
      return;
    }
    if (state.screen === 'review' && state.recId) return renderReview();
    if (state.screen === 'student' && state.studentId) return renderStudent();
    return renderList();
  }

  N.Teacher = { render, reset() { state.screen = 'list'; state.studentId = null; state.recId = null; } };
})(window);
