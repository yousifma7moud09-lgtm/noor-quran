/* ============ نور الحفظ — لوحة ولي الأمر ============ */
(function (global) {
  'use strict';
  const N = global.Noor;
  const DB = global.NoorDB;
  const { ar, el, BY_NUMBER, prettyDate, dayKey, TOTAL_AYAHS } = N;

  let childId = null;

  const me = () => DB.currentUser();
  const fmtDate = ts => prettyDate(dayKey(new Date(ts)));
  const arabicNum = v => String(v).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);

  function render() {
    const box = document.querySelector('#view-parent');
    const user = me();
    box.innerHTML = '';
    if (!user || user.role !== 'parent') {
      box.innerHTML = '<p class="empty">الصفحة دي لأولياء الأمور بس.</p>';
      return;
    }
    const children = DB.childrenOf(user.id);
    if (!children.length) {
      box.innerHTML = '<p class="empty">مفيش أبناء مربوطين بحسابك.</p>';
      return;
    }
    if (!childId || !children.some(c => c.id === childId)) childId = children[0].id;
    const child = children.find(c => c.id === childId);

    box.appendChild(el('div', { class: 'view-head' }, [
      el('h2', { class: 'view-title', text: 'متابعة ' + child.name }),
      el('p', { class: 'view-sub', text: 'أخطاء ابنك، تقييمات المعلم، وسجل التقدم في مكان واحد.' })
    ]));

    if (children.length > 1) {
      const tabs = el('div', { class: 'chips child-tabs' });
      children.forEach(c => {
        const b = el('button', { class: 'chip' + (c.id === childId ? ' is-active' : ''), type: 'button', text: c.name });
        b.addEventListener('click', () => { childId = c.id; render(); });
        tabs.appendChild(b);
      });
      box.appendChild(tabs);
    }

    const st = DB.statsOf(child.id);
    const pct = (st.mem / TOTAL_AYAHS) * 100;

    const stats = el('div', { class: 'stats' });
    [
      [ar(st.mem), 'آية محفوظة'],
      [arabicNum(pct.toFixed(2).replace('.', '٫')) + '٪', 'من القرآن'],
      [ar(st.days), 'يوم ورد مكتمل'],
      [st.avg != null ? arabicNum(st.avg.toFixed(1).replace('.', '٫')) : '—', 'متوسط التقييم'],
      [ar(st.errors), 'أخطاء مسجلة'],
      [ar(st.pending), 'بانتظار مراجعة المعلم']
    ].forEach(([v, l]) => stats.appendChild(el('div', { class: 'stat' }, [el('b', { text: v }), el('span', { text: l })])));
    box.appendChild(stats);

    /* توزيع الأخطاء */
    const recs = DB.recitationsOf(child.id);
    const reviewed = recs.filter(r => r.status === 'reviewed' && r.review);
    const byType = {};
    reviewed.forEach(r => (r.review.errors || []).forEach(e => { byType[e.type] = (byType[e.type] || 0) + 1; }));
    const types = Object.keys(byType).sort((a, b) => byType[b] - byType[a]);
    const errCard = el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [
        el('h3', { class: 'card-title', text: 'أخطاء ابنك حسب النوع' }),
        el('span', { class: 'card-note', text: ar(st.errors) + ' خطأ في ' + ar(reviewed.length) + ' تلاوة' })
      ])
    ]);
    if (!types.length) {
      errCard.appendChild(el('p', { class: 'card-note', text: 'ما شاء الله، مفيش أخطاء مسجلة لحد دلوقتي.' }));
    } else {
      const max = byType[types[0]];
      types.forEach(t => {
        errCard.appendChild(el('div', { class: 'type-row' }, [
          el('span', { class: 'type-name', text: t }),
          el('div', { class: 'bar' }, [el('i', { style: 'width:' + (byType[t] / max * 100) + '%' })]),
          el('b', { class: 'type-count', text: ar(byType[t]) })
        ]));
      });
    }
    box.appendChild(errCard);

    /* آخر التقييمات */
    const listCard = el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [
        el('h3', { class: 'card-title', text: 'تقييمات المعلم' }),
        el('span', { class: 'card-note', text: 'الأحدث الأول' })
      ])
    ]);
    if (!recs.length) {
      listCard.appendChild(el('p', { class: 'card-note', text: 'لسه مفيش تلاوات مرفوعة.' }));
    }
    recs.slice(0, 8).forEach(r => {
      const su = BY_NUMBER[r.surah];
      const item = el('div', { class: 'review-item' });
      const head = el('div', { class: 'ri-head' }, [
        el('div', {}, [
          el('b', { text: 'سورة ' + su.name + ' · آية ' + ar(r.from) + '–' + ar(r.to) }),
          el('small', { text: fmtDate(r.ts) })
        ]),
        r.status === 'reviewed'
          ? el('span', { class: 'score-badge', text: arabicNum(r.review.score) + '/١٠' })
          : el('span', { class: 'pill pending', text: 'بانتظار المراجعة' })
      ]);
      item.appendChild(head);

      if (r.review) {
        if (r.review.comment) item.appendChild(el('p', { class: 'ri-comment', text: '«' + r.review.comment + '»' }));
        if ((r.review.errors || []).length) {
          const errs = el('div', { class: 'err-list' });
          r.review.errors.forEach(e => {
            errs.appendChild(el('span', { class: 'err-chip' }, [
              el('b', { text: e.word || 'الآية كاملة' }),
              el('small', { text: e.type + ' · آية ' + ar(e.ayah) })
            ]));
          });
          item.appendChild(errs);
        }
      }
      listCard.appendChild(item);
    });
    box.appendChild(listCard);

    /* سجل التقدم */
    const prog = el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [
        el('h3', { class: 'card-title', text: 'سجل آخر ٧ أيام' }),
        el('span', { class: 'card-note', text: 'آيات علّم عليها ابنك إنه حفظها' })
      ])
    ]);
    const chart = el('div', { class: 'chart' });
    const stRaw = DB.stateOf(child.id);
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      days.push({ n: stRaw.activity[dayKey(d)] || 0, label: ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'][d.getDay()] });
    }
    const maxD = Math.max(1, ...days.map(d => d.n));
    days.forEach(d => chart.appendChild(el('div', { class: 'col' + (d.n ? '' : ' zero') }, [
      el('b', { text: d.n ? ar(d.n) : '' }),
      el('i', { style: 'height:' + Math.max(4, (d.n / maxD) * 88) + '%' }),
      el('span', { text: d.label })
    ])));
    prog.appendChild(chart);
    box.appendChild(prog);
  }

  N.Parent = { render };
})(window);
