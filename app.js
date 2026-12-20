/* ============ نور الحفظ — التطبيق: التنقل، الورد، التقدم، ملخص المعلم ============ */
(function (global) {
  'use strict';
  const N = global.Noor;
  const DB = global.NoorDB;
  const { $, $$, el, ar, arTime, dayKey, prettyDate, state, save, reset, BY_NUMBER, SURAHS,
    isMem, memInSurah, countMem, surahsTouched, TOTAL_AYAHS, Player, Rec, toast, surahLabel } = N;

  let view = 'read';

  function go(name) {
    view = name;
    $$('.view').forEach(v => v.classList.toggle('is-active', v.id === 'view-' + name));
    $$('.tab, .bottomnav button').forEach(b => b.classList.toggle('is-active', b.dataset.view === name));
    if (name === 'wird') Wird.render();
    if (name === 'progress') Progress.refresh();
    if (name === 'summary') Teacher.render();
    if (name === 'submissions') Submissions.render();
    if (name === 'teacher') N.Teacher.render();
    if (name === 'parent') N.Parent.render();
    if (name === 'read') N.Read.refresh();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ================= الورد ================= */
  const Wird = {
    prefill(surah) {
      $('#wirdSurah').value = String(surah);
      $('#wirdFrom').value = 1;
      this.syncMax();
    },
    syncMax() {
      const s = BY_NUMBER[+$('#wirdSurah').value];
      $('#wirdFrom').max = s.ayahs.length;
      const c = +$('#wirdCount').value || 5;
      $('#wirdCount').max = Math.max(1, s.ayahs.length);
    },
    render() {
      const w = state.wird;
      const today = dayKey();
      const active = w && w.date === today;
      $('#wirdSetup').hidden = !!active;
      $('#wirdActive').hidden = !active;
      if (active) this.renderActive();
      this.renderHistory();
    },
    start() {
      const surah = +$('#wirdSurah').value;
      const s = BY_NUMBER[surah];
      let from = Math.max(1, Math.min(s.ayahs.length, +$('#wirdFrom').value || 1));
      let count = Math.max(1, Math.min(20, +$('#wirdCount').value || 5));
      if (from + count - 1 > s.ayahs.length) {
        count = s.ayahs.length - from + 1;
        if (count < 1) { from = Math.max(1, s.ayahs.length - 4); count = s.ayahs.length - from + 1; }
        toast('السورة أقصر من كده — الورد اتظبط على آخر ' + ar(count) + ' آية');
      }
      state.wird = { date: dayKey(), surah, from, count, marked: [] };
      save();
      this.render();
    },
    renderActive() {
      const w = state.wird;
      const s = BY_NUMBER[w.surah];
      const to = Math.min(s.ayahs.length, w.from + w.count - 1);
      $('#wirdTitle').textContent = 'سورة ' + s.name + ' · آية ' + ar(w.from) + ' إلى ' + ar(to);
      $('#wirdSub').textContent = 'استمع للآية، كرّرها، ولما تحفظها اضغط ✓ حفظت';
      $('#wirdTotal').textContent = ar(to - w.from + 1);

      const list = $('#wirdList');
      list.innerHTML = '';
      for (let a = w.from; a <= to; a++) {
        list.appendChild(N.UI.renderAyah(w.surah, a, { onChange: () => this.updateActive() }));
      }
      this.updateActive();
    },
    updateActive() {
      const w = state.wird;
      if (!w) return;
      const s = BY_NUMBER[w.surah];
      const to = Math.min(s.ayahs.length, w.from + w.count - 1);
      let done = 0;
      for (let a = w.from; a <= to; a++) if (isMem(w.surah, a)) done++;
      const total = to - w.from + 1;
      $('#wirdDone').textContent = ar(done);
      $('#wirdTotal').textContent = ar(total);
      $('#wirdBar').style.width = (done / total * 100) + '%';
      const fin = $('#wirdFinish');
      fin.disabled = done < total;
      fin.textContent = done < total ? 'خلّصت الورد' : 'خلّصت الورد ✓';
      $('#wirdPlay').dataset.surah = w.surah;
      $('#wirdPlay').dataset.from = w.from;
      $('#wirdPlay').dataset.to = to;
    },
    finish() {
      const w = state.wird;
      if (!w) return;
      const s = BY_NUMBER[w.surah];
      const to = Math.min(s.ayahs.length, w.from + w.count - 1);
      state.days[w.date] = { surah: w.surah, from: w.from, to, count: to - w.from + 1, at: Date.now() };
      save();
      toast('مبروك! اتسجل ورد النهاردة ✓');
      this.renderHistory();
      Progress.refresh();
    },
    renderHistory() {
      const list = $('#wirdHistoryList');
      list.innerHTML = '';
      const keys = Object.keys(state.days).sort().reverse().slice(0, 8);
      if (!keys.length) {
        list.appendChild(el('li', {}, [el('span', { class: 'h-body', text: 'لسه مفيش أيام مكتملة. ابدأ ورد النهاردة وكمّل أول يوم.' })]));
        return;
      }
      keys.forEach(k => {
        const d = state.days[k];
        const s = BY_NUMBER[d.surah];
        list.appendChild(el('li', {}, [
          el('span', { class: 'h-date', text: prettyDate(k) }),
          el('span', { class: 'h-body', text: 'سورة ' + s.name + ' · آية ' + ar(d.from) + '–' + ar(d.to) + ' (' + ar(d.count) + ' آية)' }),
          el('span', { class: 'h-date', text: k === dayKey() ? 'النهاردة' : '' })
        ]));
      });
    },
    bind() {
      const sel = $('#wirdSurah');
      SURAHS.forEach(s => sel.appendChild(el('option', { value: String(s.n), text: ar(s.n) + ' — ' + s.name })));
      sel.value = '1';
      sel.addEventListener('change', () => { this.syncMax(); });
      $('#wirdStart').addEventListener('click', () => this.start());
      $('#wirdReset').addEventListener('click', () => {
        state.wird = null; save(); this.render();
      });
      $('#wirdFinish').addEventListener('click', () => this.finish());
      $('#wirdPlay').addEventListener('click', e => {
        const b = e.currentTarget;
        Player.playRange(+b.dataset.surah, +b.dataset.from, +b.dataset.to);
      });
      $$('.quick-counts .chip').forEach(chip => {
        chip.addEventListener('click', () => {
          $$('.quick-counts .chip').forEach(c => c.classList.toggle('is-active', c === chip));
          $('#wirdCount').value = chip.dataset.count;
        });
      });
      $('#wirdCount').addEventListener('input', () => {
        $$('.quick-counts .chip').forEach(c => c.classList.toggle('is-active', c.dataset.count === $('#wirdCount').value));
      });
      $('#todayLabel').textContent = prettyDate(dayKey()) + ' · ' + ar(new Date().getFullYear());
      this.syncMax();
    }
  };

  /* ================= تقدمي ================= */
  const Progress = {
    refresh() {
      const mem = countMem();
      const pct = (mem / TOTAL_AYAHS) * 100;
      const days = Object.keys(state.days).length;
      const recs = Rec.items.length;

      const cards = $('#statCards');
      cards.innerHTML = '';
      [
        [ar(mem), 'آية محفوظة'],
        [ar(surahsTouched()), 'سورة بدأتها'],
        [ar(days), 'يوم ورد مكتمل'],
        [ar(recs), 'تسجيل صوتي']
      ].forEach(([v, l]) => {
        cards.appendChild(el('div', { class: 'stat' }, [el('b', { text: v }), el('span', { text: l })]));
      });

      $('#overallBar').style.width = pct.toFixed(2) + '%';
      $('#overallText').textContent = ar(mem) + ' من ' + ar(TOTAL_AYAHS) + ' آية · ' + pct.toFixed(2).replace('.', '٫').replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]) + '٪';

      // آخر ٧ أيام
      const chart = $('#weekChart');
      chart.innerHTML = '';
      const days7 = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const k = dayKey(d);
        days7.push({ k, n: state.activity[k] || 0, label: ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'][d.getDay()] });
      }
      const max = Math.max(1, ...days7.map(d => d.n));
      days7.forEach(d => {
        const col = el('div', { class: 'col' + (d.n ? '' : ' zero') }, [
          el('b', { text: d.n ? ar(d.n) : '' }),
          el('i', { style: 'height:' + Math.max(4, (d.n / max) * 88) + '%' }),
          el('span', { text: d.label })
        ]);
        chart.appendChild(col);
      });

      // تقدم السور
      const sp = $('#surahProgressList');
      sp.innerHTML = '';
      const touched = SURAHS.filter(s => memInSurah(s.n) > 0)
        .sort((a, b) => memInSurah(b.n) - memInSurah(a.n));
      if (!touched.length) {
        sp.appendChild(el('li', {}, [el('span', { class: 'card-note', text: 'لسه مفيش سور فيها آيات محفوظة. افتح أي سورة واضغط ✓ حفظت.' })]));
      } else {
        touched.slice(0, 25).forEach(s => {
          const done = memInSurah(s.n);
          const pctS = (done / s.ayahs.length) * 100;
          sp.appendChild(el('li', {}, [
            el('div', { class: 'sp-top' }, [
              el('b', { text: 'سورة ' + s.name }),
              el('span', { text: ar(done) + ' من ' + ar(s.ayahs.length) })
            ]),
            el('div', { class: 'bar' }, [el('i', { style: 'width:' + pctS.toFixed(1) + '%' })])
          ]));
        });
      }

      // التسجيلات
      const rl = $('#recList');
      rl.innerHTML = '';
      $('#recEmpty').hidden = Rec.items.length > 0;
      $('#recCountNote').textContent = ar(Rec.items.length) + ' تسجيل';
      Rec.items.forEach(r => {
        const s = BY_NUMBER[r.s];
        const li = el('li', {}, [
          el('div', {}, [
            el('div', { class: 'r-title', text: 'سورة ' + s.name + ' · آية ' + ar(r.a) }),
            el('div', { class: 'r-date', text: N.arTime(r.dur) + ' · ' + prettyDate(dayKey(new Date(r.ts))) })
          ])
        ]);
        const audio = el('audio', { controls: '', preload: 'metadata' });
        audio.src = URL.createObjectURL(r.blob);
        const del = el('button', { class: 'mini', text: 'حذف' });
        del.addEventListener('click', async () => {
          await Rec.del(r.id);
          this.refresh();
          toast('اتحذف التسجيل');
        });
        li.append(audio, del);
        rl.appendChild(li);
      });
    }
  };

  /* ================= ملخص المعلم ================= */
  const Teacher = {
    streak() {
      let n = 0;
      const d = new Date();
      // لو النهاردة مش مكتمل، ابدأ من إمبارح
      if (!state.days[dayKey(d)]) d.setDate(d.getDate() - 1);
      while (state.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
      return n;
    },
    render() {
      $('#studentName').value = state.name || '';
      const mem = countMem();
      const pct = ((mem / TOTAL_AYAHS) * 100).toFixed(2);
      const days = Object.keys(state.days).length;
      const root = $('#teacherSummary');
      root.innerHTML = '';

      const head = el('div', { class: 'sum-head' }, [
        el('div', {}, [
          el('h3', { text: state.name ? state.name : 'الطالب' }),
          el('p', { text: 'ملخص الحفظ · ' + prettyDate(dayKey()) })
        ]),
        el('p', { class: 'sum-note', text: 'المصدر: بيانات محفوظة على جهاز الطالب' })
      ]);
      root.appendChild(head);

      const grid = el('div', { class: 'sum-grid' });
      [
        [ar(mem), 'آية محفوظة'],
        [pct.replace('.', '٫').replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]) + '٪', 'من القرآن'],
        [ar(surahsTouched()), 'سورة بدأها'],
        [ar(days), 'يوم ورد مكتمل'],
        [ar(this.streak()), 'أيام متتابعة'],
        [ar(Rec.items.length), 'تسجيل صوتي']
      ].forEach(([v, l]) => {
        grid.appendChild(el('div', { class: 'sum-box' }, [el('b', { text: v }), el('span', { text: l })]));
      });
      root.appendChild(grid);

      // جدول آخر الأيام
      const keys = Object.keys(state.days).sort().reverse().slice(0, 10);
      const table = el('table', { class: 'sum-table' });
      table.appendChild(el('thead', {}, [el('tr', {}, [
        el('th', { text: 'اليوم' }), el('th', { text: 'السورة' }),
        el('th', { text: 'الآيات' }), el('th', { text: 'العدد' })
      ])]));
      const tb = el('tbody');
      if (!keys.length) {
        tb.appendChild(el('tr', {}, [el('td', { colspan: '4', text: 'لسه مفيش أيام ورد مكتملة.' })]));
      } else {
        keys.forEach(k => {
          const d = state.days[k];
          tb.appendChild(el('tr', {}, [
            el('td', { text: prettyDate(k) }),
            el('td', { text: 'سورة ' + BY_NUMBER[d.surah].name }),
            el('td', { text: 'من ' + ar(d.from) + ' إلى ' + ar(d.to) }),
            el('td', { text: ar(d.count) })
          ]));
        });
      }
      table.appendChild(tb);
      root.appendChild(el('div', {}, [el('h3', { class: 'card-title', text: 'سجل الورد' }), table]));

      // أقوى السور
      const touched = SURAHS.filter(s => memInSurah(s.n) > 0)
        .sort((a, b) => memInSurah(b.n) - memInSurah(a.n)).slice(0, 6);
      if (touched.length) {
        const ul = el('div', { class: 'sum-grid' });
        touched.forEach(s => {
          ul.appendChild(el('div', { class: 'sum-box' }, [
            el('b', { text: ar(memInSurah(s.n)) + ' من ' + ar(s.ayahs.length) }),
            el('span', { text: 'سورة ' + s.name })
          ]));
        });
        root.appendChild(el('div', {}, [el('h3', { class: 'card-title', text: 'أكثر السور حفظًا' }), ul]));
      }

      root.appendChild(el('p', { class: 'sum-note', text: 'آخر تحديث: ' + prettyDate(dayKey()) + ' — ' + ar(mem) + ' آية محفوظة من ' + ar(TOTAL_AYAHS) + '.' }));
    },
    bind() {
      const input = $('#studentName');
      input.addEventListener('input', () => {
        state.name = input.value.trim();
        save();
        this.render();
      });
      $('#printSummary').addEventListener('click', () => window.print());
      $('#resetAll').addEventListener('click', () => {
        if (!confirm('هيتشال كل الحفظ والورد والتسجيلات من الجهاز. متأكد؟')) return;
        reset();
        Rec.items.slice().forEach(r => Rec.del(r.id));
        Player.stop();
        this.render();
        Progress.refresh();
        Wird.render();
        N.Read.refresh();
        toast('اتمسحت كل البيانات');
      });
    }
  };


  /* ================= تلاوتي (الطالب) ================= */
  const Submissions = {
    render() {
      const user = DB.currentUser();
      const list = $('#submissionsList');
      const empty = $('#submissionsEmpty');
      if (!user) return;
      const recs = DB.recitationsOf(user.id);
      list.innerHTML = '';
      empty.hidden = recs.length > 0;
      recs.forEach(r => {
        const su = BY_NUMBER[r.surah];
        const row = el('div', { class: 'rec-row' }, [
          el('div', { class: 'rr-main' }, [
            el('b', { text: 'سورة ' + su.name + ' · آية ' + ar(r.from) + (r.to !== r.from ? '–' + ar(r.to) : '') }),
            el('small', { text: prettyDate(dayKey(new Date(r.ts))) })
          ]),
          r.status === 'reviewed'
            ? el('span', { class: 'pill ok', text: 'مقيّمة · ' + String(r.review.score).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]) + '/١٠' })
            : el('span', { class: 'pill pending', text: 'بانتظار مراجعة المعلم' })
        ]);
        const item = N.Rec.items.find(x => x.id === r.recId);
        if (item) {
          const audio = el('audio', { controls: '', preload: 'metadata' });
          audio.src = URL.createObjectURL(item.blob);
          row.appendChild(audio);
        }
        if (r.review) {
          if (r.review.comment) row.appendChild(el('p', { class: 'ri-comment', text: '«' + r.review.comment + '»' }));
          if ((r.review.errors || []).length) {
            const errs = el('div', { class: 'err-list' });
            r.review.errors.forEach(e => errs.appendChild(el('span', { class: 'err-chip' }, [
              el('b', { text: e.word || 'الآية كاملة' }),
              el('small', { text: e.type + ' · آية ' + ar(e.ayah) })
            ])));
            row.appendChild(errs);
          }
        }
        list.appendChild(row);
      });
    }
  };

  /* ================= التشغيل ================= */
  function applyFont() {
    document.documentElement.style.setProperty('--qfs', state.fs + 'px');
  }

  function bindGlobal() {
    $$('.tab, .bottomnav button').forEach(b => {
      if (!b.dataset.view) return;
      b.addEventListener('click', () => go(b.dataset.view));
    });
    $$('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));

    $('#fontPlus').addEventListener('click', () => {
      state.fs = Math.min(46, state.fs + 2); save(); applyFont();
    });
    $('#fontMinus').addEventListener('click', () => {
      state.fs = Math.max(20, state.fs - 2); save(); applyFont();
    });
    const sel = $('#reciterSelect');
    sel.value = state.reciter;
    sel.addEventListener('change', () => {
      state.reciter = sel.value; save();
      Player.updateBar();
      toast('القارئ: ' + N.RECITERS[sel.value]);
    });
    document.addEventListener('noor:recchange', () => Progress.refresh());

    const logout = $('#logoutBtn');
    if (logout) logout.addEventListener('click', () => {
      if (!confirm('تسجيل الخروج من الحساب؟')) return;
      DB.logout();
      location.reload();
    });
    const sw = $('#switchBtn');
    if (sw) sw.addEventListener('click', () => { DB.logout(); location.reload(); });
  }

  function buildBottomNav() {
    // نافذة التنقل السفلية على الموبايل
    const nav = document.createElement('nav');
    nav.className = 'bottomnav';
    nav.setAttribute('aria-label', 'تنقل سريع');
    [['read', 'المصحف', 'M4 5.5A2.5 2.5 0 016.5 3H19v15H6.5A2.5 2.5 0 004 20.5z', 'student'],
     ['wird', 'ورد النهاردة', 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3.5 2', 'student'],
     ['progress', 'تقدمي', 'M4 19V5M4 19h16M8 15v-4M12 15V7M16 15v-6', 'student'],
     ['submissions', 'تلاوتي', 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3', 'student'],
     ['summary', 'ملخص', 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21a8 8 0 0116 0', 'student'],
     ['teacher', 'طلابي', 'M3 7l9-4 9 4-9 4-9-4zM7 11v5c0 1.7 2.2 3 5 3s5-1.3 5-3v-5', 'teacher'],
     ['parent', 'متابعة ابني', 'M8 11a3 3 0 100-6 3 3 0 000 6zM2 20a6 6 0 0112 0M17 11a3 3 0 100-6M15 20a6 6 0 017-5.7', 'parent']
    ].forEach(([v, label, d, role]) => {
      const b = el('button', { type: 'button', 'data-view': v, 'data-role': role, class: v === 'read' ? 'is-active' : '' });
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg><span>' + label + '</span>';
      b.addEventListener('click', () => go(v));
      nav.appendChild(b);
    });
    document.querySelector('.app').appendChild(nav);
  }

  function showLogin() {
    $('#loginScreen').hidden = false;
    document.querySelector('.app').classList.add('is-locked');
    DB.renderLogin();
    const hint = $('#loginModeHint');
    if (hint) hint.textContent = DB.isDemo()
      ? 'نسخة تجريبية: الحسابات والتقييمات محفوظة على الجهاز بس. ربط Supabase جاهز في config.js.'
      : 'متصل بقاعدة البيانات.';
  }

  function applyRole(user) {
    $('#userChip').hidden = false;
    $('#userRole').textContent = DB.ROLE_LABEL[user.role] || '';
    $('#userName').textContent = user.name;
    const role = user.role;
    $$('.tab[data-role]').forEach(t => { t.hidden = t.dataset.role !== role; });
    // القارئ وحجم الخط للطالب بس
    const reciter = document.querySelector('.field-inline');
    const fontctl = document.querySelector('.fontctl');
    if (reciter) reciter.hidden = role !== 'student';
    if (fontctl) fontctl.hidden = role !== 'student';
    $$('.bottomnav button[data-role]').forEach(t => { t.hidden = t.dataset.role !== role; });
    const start = role === 'teacher' ? 'teacher' : role === 'parent' ? 'parent' : 'read';
    go(start);
  }

  function init() {
    applyFont();
    buildBottomNav();
    bindGlobal();
    Player.bindUI();

    const user = DB.currentUser();
    if (!user) {
      showLogin();
      return;
    }

    N.Read.init();
    Wird.bind();
    Teacher.bind();
    Rec.init().then(() => { Progress.refresh(); Submissions.render(); });
    Wird.render();
    Progress.refresh();
    Teacher.render();
    Submissions.render();
    applyRole(user);
    if (state.last) $('#continueBtn').hidden = false;
    document.addEventListener('noor:submissions', () => Submissions.render());
  }

  N.go = go;
  N.Submissions = Submissions;
  N.Wird = Wird;
  N.Progress = Progress;
  N.Summary = Teacher;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
