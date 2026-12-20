/* ============ نور الحفظ — مشغل التلاوة ============ */
(function (global) {
  'use strict';
  const N = global.Noor;
  const { $, ar, audioUrl, toast, BY_NUMBER, RECITERS } = N;

  const audio = new Audio();
  audio.preload = 'none';

  const P = {
    surah: null,
    queue: [],      // أرقام الآيات داخل السورة
    idx: -1,
    playing: false
  };

  function bar() { return $('#player'); }

  function showBar() {
    const b = bar();
    if (b) b.hidden = false;
  }
  function hideBar() {
    const b = bar();
    if (b) b.hidden = true;
  }

  function setIcon(playing) {
    document.dispatchEvent(new CustomEvent('noor:playerchange', { detail: { playing: !!playing, surah: P.surah } }));
    const icon = $('#playerIcon');
    if (!icon) return;
    icon.setAttribute('d', playing
      ? 'M8 5h3v14H8zM13 5h3v14h-3z'
      : 'M7 4l12 8-12 8z');
    const btn = $('#playerToggle');
    if (btn) btn.setAttribute('aria-label', playing ? 'إيقاف مؤقت' : 'تشغيل');
  }

  function updateBar() {
    if (P.surah == null || P.idx < 0) return;
    const s = BY_NUMBER[P.surah];
    const a = P.queue[P.idx];
    const t = $('#playerTitle'), sub = $('#playerSub');
    if (t) t.textContent = 'سورة ' + s.name + ' · آية ' + ar(a);
    if (sub) sub.textContent = RECITERS[N.state.reciter] || '';
  }

  function highlight() {
    document.querySelectorAll('.ayah.is-active').forEach(n => n.classList.remove('is-active'));
    if (P.surah == null || P.idx < 0) return;
    const a = P.queue[P.idx];
    const node = document.querySelector('.ayah[data-k="' + P.surah + ':' + a + '"]');
    if (!node) return;
    node.classList.add('is-active');
    const r = node.getBoundingClientRect();
    if (r.top < 90 || r.bottom > window.innerHeight - 60) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function load(i, autoplay) {
    P.idx = i;
    const a = P.queue[i];
    audio.src = audioUrl(N.state.reciter, P.surah, a);
    updateBar();
    highlight();
    if (autoplay !== false) {
      audio.play().then(() => { P.playing = true; setIcon(true); })
        .catch(() => { P.playing = false; setIcon(false); });
    }
  }

  function playList(surah, list, startAt) {
    P.surah = surah;
    P.queue = list.slice();
    showBar();
    const i = Math.max(0, P.queue.indexOf(startAt != null ? startAt : P.queue[0]));
    load(i, true);
  }

  function playAyah(surah, ayah) {
    playList(surah, [ayah], ayah);
  }

  function playRange(surah, from, to) {
    const s = BY_NUMBER[surah];
    const list = [];
    for (let a = Math.max(1, from); a <= Math.min(s.ayahs.length, to); a++) list.push(a);
    if (!list.length) return;
    playList(surah, list, list[0]);
  }

  function playSurah(surah) {
    const s = BY_NUMBER[surah];
    const list = [];
    for (let a = 1; a <= s.ayahs.length; a++) list.push(a);
    playList(surah, list, 1);
  }

  function toggle() {
    if (!audio.src) return;
    if (audio.paused) {
      audio.play().then(() => { P.playing = true; setIcon(true); }).catch(() => toast('مش قادر أشغّل الصوت'));
    } else {
      audio.pause();
      P.playing = false;
      setIcon(false);
    }
  }

  function stop() {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    P.playing = false;
    P.queue = [];
    P.idx = -1;
    P.surah = null;
    setIcon(false);
    hideBar();
    document.querySelectorAll('.ayah.is-active').forEach(n => n.classList.remove('is-active'));
  }

  function next() {
    if (P.surah == null) return;
    if (P.idx + 1 < P.queue.length) load(P.idx + 1, true);
    else { stop(); toast('خلصت السورة'); }
  }

  function prev() {
    if (P.surah == null) return;
    if (P.idx > 0) load(P.idx - 1, true);
  }

  audio.addEventListener('ended', () => {
    if (P.surah == null) return;
    if (P.idx + 1 < P.queue.length) load(P.idx + 1, true);
    else { P.playing = false; setIcon(false); highlight(); }
  });
  audio.addEventListener('error', () => {
    if (!audio.src) return;
    P.playing = false;
    setIcon(false);
    toast('الصوت مش وصل — اتأكد من الإنترنت وحاول تاني');
  });
  audio.addEventListener('play', () => { P.playing = true; setIcon(true); });
  audio.addEventListener('pause', () => { P.playing = false; setIcon(false); });

  function bindUI() {
    const t = $('#playerToggle'); if (t) t.addEventListener('click', toggle);
    const n = $('#playerNext'); if (n) n.addEventListener('click', next);
    const p = $('#playerPrev'); if (p) p.addEventListener('click', prev);
    const c = $('#playerClose'); if (c) c.addEventListener('click', stop);
  }

  P.bindUI = bindUI;
  P.playAyah = playAyah;
  P.playRange = playRange;
  P.playSurah = playSurah;
  P.toggle = toggle;
  P.stop = stop;
  P.next = next;
  P.prev = prev;
  P.updateBar = updateBar;
  P.audio = audio;
  N.Player = P;
})(window);
