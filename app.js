/* ============ نور الحفظ — التطبيق: التنقل، الورد، التقدم، ملخص المعلم ============ */
(function (global) {
  'use strict';
  const N = global.Noor;
  const { $, $$, el, ar, arTime, dayKey, prettyDate, state, save, reset, BY_NUMBER, SURAHS,
    isMem, memInSurah, countMem, surahsTouched, TOTAL_AYAHS, Player, Rec, toast, surahLabel } = N;

  let view = 'read';

  function go(name) {
    view = name;
    $$('.view').forEach(v => v.classList.toggle('is-active', v.id === 'view-' + name));
    $$('.tab, .bottomnav button').forEach(b => b.classList.toggle('is-active', b.dataset.view === name));
    if (name === 'wird') Wird.render();
    if (name === 'progress') Progress.refresh();
    if (name === 'teacher') Teacher.render();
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
  }

  function buildBottomNav() {
    // نافذة التنقل السفلية على الموبايل
    const nav = document.createElement('nav');
    nav.className = 'bottomnav';
    nav.setAttribute('aria-label', 'تنقل سريع');
    [['read', 'المصحف', 'M4 5.5A2.5 2.5 0 016.5 3H19v15H6.5A2.5 2.5 0 004 20.5z'],
     ['wird', 'ورد النهاردة', 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3.5 2'],
     ['progress', 'تقدمي', 'M4 19V5M4 19h16M8 15v-4M12 15V7M16 15v-6'],
     ['teacher', 'ملخص المعلم', 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21a8 8 0 0116 0']
    ].forEach(([v, label, d]) => {
      const b = el('button', { type: 'button', 'data-view': v, class: v === 'read' ? 'is-active' : '' });
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg><span>' + label + '</span>';
      b.addEventListener('click', () => go(v));
      nav.appendChild(b);
    });
    document.querySelector('.app').appendChild(nav);
  }

  function init() {
    applyFont();
    buildBottomNav();
    bindGlobal();
    Player.bindUI();
    N.Read.init();
    Wird.bind();
    Teacher.bind();
    Rec.init().then(() => Progress.refresh());
    Wird.render();
    Progress.refresh();
    Teacher.render();
    // زرار المتابعة
    if (state.last) $('#continueBtn').hidden = false;
  }

  N.go = go;
  N.Wird = Wird;
  N.Progress = Progress;
  N.Teacher = Teacher;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
