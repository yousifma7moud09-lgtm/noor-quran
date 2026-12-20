/* ============ نور الحفظ — صف الآية (مشترك بين المصحف والورد) ============ */
(function (global) {
  'use strict';
  const N = global.Noor;
  const { ar, el, isMem, setMem, key, BY_NUMBER, Player, Rec, toast } = N;

  const ICON_PLAY = 'M7 4l12 8-12 8z';
  const ICON_MIC = 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3';
  const ICON_CHECK = 'M4 12l5 5L20 6';
  const ICON_TRASH = 'M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13';
  const ICON_SEND = 'M22 2L11 13M22 2l-7 20-4-9-9-4z';

  function svgIcon(d) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  function latestRec(s, a) {
    return Rec.items.find(r => r.s === s && r.a === a) || null;
  }

  function recLine(rec, onDelete) {
    const box = el('div', { class: 'rec-line' });
    const url = URL.createObjectURL(rec.blob);
    const audio = el('audio', { controls: '', preload: 'metadata' });
    audio.src = url;
    const meta = el('span', { text: 'تسجيلك · ' + N.arTime(rec.dur) + ' · ' + N.prettyDate(N.dayKey(new Date(rec.ts))) });
    const del = el('button', { class: 'mini', title: 'حذف التسجيل', html: svgIcon(ICON_TRASH) + '<span>حذف</span>' });
    del.addEventListener('click', async () => {
      await Rec.del(rec.id);
      box.remove();
      document.dispatchEvent(new CustomEvent('noor:recchange'));
      toast('اتحذف التسجيل');
      if (onDelete) onDelete();
    });
    box.append(audio, meta, del);

    // إرسال التلاوة للمعلم (للطالب فقط)
    const DB = global.NoorDB;
    if (DB) {
      const user = DB.currentUser();
      if (user && user.role === 'student') {
        const sent = DB.recitationsOf(user.id).find(r => r.recId === rec.id);
        const send = el('button', {
          class: 'mini send' + (sent ? ' on' : ''),
          html: svgIcon(ICON_SEND) + '<span>' + (sent ? 'اتبعت ✓' : 'ابعت للمعلم') + '</span>'
        });
        if (sent) {
          send.disabled = true;
        } else {
          send.addEventListener('click', () => {
            DB.addRecitation({ studentId: user.id, surah: rec.s, from: rec.a, to: rec.a, recId: rec.id, dur: rec.dur });
            send.classList.add('on');
            const label = send.querySelector('span');
            if (label) label.textContent = 'اتبعت ✓';
            send.disabled = true;
            toast('اتبعت للمعلم ✓');
            document.dispatchEvent(new CustomEvent('noor:submissions'));
          });
        }
        box.appendChild(send);
      }
    }
    return box;
  }

  function renderAyah(surahNum, ayahNum, opts) {
    opts = opts || {};
    const s = BY_NUMBER[surahNum];
    const text = s.ayahs[ayahNum - 1];
    const k = key(surahNum, ayahNum);

    const textWrap = el('div', { class: 'ayah-text' });
    textWrap.appendChild(document.createTextNode(text + ' '));
    textWrap.appendChild(el('span', { class: 'ayah-num', text: ar(ayahNum) }));

    const tools = el('div', { class: 'ayah-tools' });

    const playBtn = el('button', { class: 'mini', html: svgIcon(ICON_PLAY) + '<span>استماع</span>' });
    playBtn.addEventListener('click', () => Player.playAyah(surahNum, ayahNum));

    const markBtn = el('button', { class: 'mini mark' + (isMem(surahNum, ayahNum) ? ' on' : ''), html: svgIcon(ICON_CHECK) + '<span>حفظت</span>' });
    markBtn.addEventListener('click', () => {
      const next = !isMem(surahNum, ayahNum);
      setMem(surahNum, ayahNum, next);
      markBtn.classList.toggle('on', next);
      row.classList.toggle('is-memorized', next);
      toast(next ? 'تسجّل إنك حفظت الآية ✓' : 'اتشالت من المحفوظ');
      if (opts.onChange) opts.onChange();
    });

    const recBtn = el('button', { class: 'mini rec', html: svgIcon(ICON_MIC) + '<span>سجّل</span>' });
    const recBox = el('div', { class: 'rec-box' });
    recBox.hidden = true;

    const existing = latestRec(surahNum, ayahNum);
    if (existing) {
      recBox.hidden = false;
      recBox.appendChild(recLine(existing));
    }

    recBtn.addEventListener('click', async () => {
      if (Rec.isActive && Rec.target && (Rec.target.s !== surahNum || Rec.target.a !== ayahNum)) {
        Rec.stop();
      }
      recBox.hidden = false;
      recBox.innerHTML = '';
      const timer = el('span', { class: 'rec-timer', text: '٠:٠٠' });
      const stopBtn = el('button', { class: 'mini rec-on', html: '<span>إيقاف التسجيل</span>' });
      const hint = el('span', { text: 'بتسجّل صوتك… اتكلم بوضوح' });
      const line = el('div', { class: 'rec-line' }, [timer, hint, stopBtn]);
      recBox.appendChild(line);
      recBtn.classList.add('rec-on');

      const ok = await Rec.start(surahNum, ayahNum, {
        onTick: t => { timer.textContent = N.arTime(t); },
        onSaved: rec => {
          recBtn.classList.remove('rec-on');
          recBox.innerHTML = '';
          recBox.appendChild(recLine(rec));
          document.dispatchEvent(new CustomEvent('noor:recchange'));
        },
        onError: () => {
          recBtn.classList.remove('rec-on');
          recBox.hidden = true;
        }
      });
      if (!ok) { recBox.hidden = true; recBtn.classList.remove('rec-on'); return; }
      stopBtn.addEventListener('click', () => Rec.stop());
    });

    tools.append(playBtn, markBtn, recBtn);

    const row = el('article', {
      class: 'ayah' + (isMem(surahNum, ayahNum) ? ' is-memorized' : ''),
      'data-k': k, 'data-s': surahNum, 'data-a': ayahNum, id: 'a-' + surahNum + '-' + ayahNum
    }, [textWrap, tools, recBox]);

    row.addEventListener('click', e => {
      if (e.target.closest('button') || e.target.closest('audio')) return;
      Player.playAyah(surahNum, ayahNum);
    });

    return row;
  }

  N.UI = { renderAyah, recLine, latestRec };
})(window);
