/* ============ نور الحفظ — المصحف: قائمة السور + القارئ ============ */
(function (global) {
  'use strict';
  const N = global.Noor;
  const { $, el, ar, SURAHS, BY_NUMBER, Player, isMem, memInSurah, state, save, surahLabel } = N;

  let currentSurah = null;
  let filterType = 'all';
  let query = '';
  let rendered = 0;
  const CHUNK = 40;

  /* ---------------- شبكة السور ---------------- */
  function matches(s) {
    if (filterType !== 'all' && s.type !== filterType) return false;
    if (!query) return true;
    const q = query.trim();
    if (/^\d+$/.test(q)) return String(s.n) === q || String(s.n) === q.replace(/^0+/, '');
    return s.name.includes(q) || (s.en || '').toLowerCase().includes(q.toLowerCase());
  }

  function renderGrid() {
    const grid = $('#surahGrid');
    const empty = $('#surahEmpty');
    grid.innerHTML = '';
    const list = SURAHS.filter(matches);
    empty.hidden = list.length > 0;
    const frag = document.createDocumentFragment();
    list.forEach(s => {
      const done = memInSurah(s.n);
      const btn = el('button', { class: 'surah-card', type: 'button', 'aria-label': surahLabel(s.n) + '، ' + s.count + ' آية' }, [
        el('span', { class: 'num', text: ar(s.n) }),
        el('span', { class: 'sc-t' }, [
          el('b', { text: s.name }),
          el('small', { text: s.type + ' · ' + ar(s.count) + ' آية' + (done ? ' · محفوظ ' + ar(done) : '') })
        ]),
        done >= s.count ? el('span', { class: 'done-dot', title: 'السورة كاملة' }) : null
      ]);
      btn.addEventListener('click', () => open(s.n));
      frag.appendChild(btn);
    });
    grid.appendChild(frag);
  }

  /* ---------------- فتح سورة ---------------- */
  function open(n, ayah) {
    currentSurah = n;
    const s = BY_NUMBER[n];
    $('#surahBrowser').hidden = true;
    $('#reader').hidden = false;

    $('#readerNo').textContent = ar(n);
    $('#readerName').textContent = s.name;
    $('#readerMeta').textContent = s.type + ' · ' + ar(s.count) + ' آية · السورة ' + ar(n) + ' في المصحف';
    $('#basmala').hidden = (n === 1 || n === 9);
    $('#playSurah').dataset.surah = n;

    state.last = { surah: n, ayah: ayah || 1 };
    save();
    updateContinue();

    const list = $('#ayahList');
    list.innerHTML = '';
    rendered = 0;
    renderChunk();

    updateReaderProgress();
    if (ayah && ayah > 1) {
      // عرض من الآية المطلوبة
      renderUntil(ayah);
      const node = $('#a-' + n + '-' + ayah);
      if (node) node.scrollIntoView({ block: 'center' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function renderChunk() {
    const n = currentSurah;
    if (!n) return;
    const s = BY_NUMBER[n];
    const list = $('#ayahList');
    const end = Math.min(s.ayahs.length, rendered + CHUNK);
    const frag = document.createDocumentFragment();
    for (let a = rendered + 1; a <= end; a++) {
      frag.appendChild(N.UI.renderAyah(n, a, { onChange: updateReaderProgress }));
    }
    list.appendChild(frag);
    rendered = end;

    const old = $('#moreBtn');
    if (old) old.remove();
    if (rendered < s.ayahs.length) {
      const more = el('button', { class: 'btn ghost wide', id: 'moreBtn', text: 'عرض باقي الآيات (' + ar(s.ayahs.length - rendered) + ')' });
      more.addEventListener('click', renderChunk);
      list.appendChild(more);
    }
  }

  function renderUntil(ayah) {
    while (rendered < ayah && rendered < BY_NUMBER[currentSurah].ayahs.length) renderChunk();
  }

  function updateReaderProgress() {
    if (!currentSurah) return;
    const s = BY_NUMBER[currentSurah];
    const done = memInSurah(currentSurah);
    const pct = s.ayahs.length ? (done / s.ayahs.length) * 100 : 0;
    $('#readerBar').style.width = pct + '%';
    $('#readerProgressText').textContent = ar(done) + ' من ' + ar(s.ayahs.length) + ' آية محفوظة';
    if (global.Noor.Progress && global.Noor.Progress.refresh) global.Noor.Progress.refresh();
  }

  function showGrid() {
    $('#reader').hidden = true;
    $('#surahBrowser').hidden = false;
    currentSurah = null;
    renderGrid();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateContinue() {
    const btn = $('#continueBtn');
    if (!btn) return;
    const last = state.last;
    if (last && BY_NUMBER[last.surah]) {
      btn.hidden = false;
      btn.textContent = 'كمّل سورة ' + BY_NUMBER[last.surah].name + ' من آية ' + ar(last.ayah || 1);
    } else {
      btn.hidden = true;
    }
  }

  function bind() {
    $('#surahSearch').addEventListener('input', e => { query = e.target.value; renderGrid(); });
    $('#typeFilter').addEventListener('click', e => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      N.$$('#typeFilter .chip').forEach(c => c.classList.toggle('is-active', c === chip));
      filterType = chip.dataset.filter;
      renderGrid();
    });
    $('#backToGrid').addEventListener('click', showGrid);
    $('#playSurah').addEventListener('click', () => {
      if (!currentSurah) return;
      if (Player.playing && Player.surah === currentSurah) Player.stop();
      else Player.playSurah(currentSurah);
    });
    document.addEventListener('noor:playerchange', () => {
      const btn = $('#playSurah');
      if (!btn) return;
      const on = Player.playing && Player.surah === currentSurah;
      const label = btn.querySelector('span');
      if (label) label.textContent = on ? 'إيقاف التلاوة' : 'تشغيل السورة';
      btn.classList.toggle('ghost', on);
      btn.classList.toggle('gold', !on);
    });
    $('#wirdFromHere').addEventListener('click', () => {
      if (!currentSurah) return;
      N.Wird.prefill(currentSurah);
      N.go('wird');
    });
    $('#continueBtn').addEventListener('click', () => {
      const last = state.last;
      if (last) open(last.surah, last.ayah || 1);
    });
  }

  N.Read = { init() { bind(); renderGrid(); updateContinue(); }, open, showGrid, refresh() { renderGrid(); updateContinue(); }, get current() { return currentSurah; } };
})(window);
