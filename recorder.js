/* ============ نور الحفظ — تسجيل صوت الطالب ============ */
(function (global) {
  'use strict';
  const N = global.Noor;
  const { toast } = N;

  const DB_NAME = 'noor-quran-db';
  const STORE = 'recordings';
  let db = null;
  let items = [];
  let ready = false;

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(STORE)) {
          const st = d.createObjectStore(STORE, { keyPath: 'id' });
          st.createIndex('ts', 'ts');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function init() {
    try {
      db = await openDB();
      items = await getAll();
      ready = true;
    } catch (e) {
      ready = false;
      items = [];
    }
    return items;
  }

  function getAll() {
    return new Promise((resolve, reject) => {
      if (!db) return resolve([]);
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve((req.result || []).sort((a, b) => b.ts - a.ts));
      req.onerror = () => reject(req.error);
    });
  }

  function put(rec) {
    return new Promise((resolve, reject) => {
      if (!db) return reject(new Error('no-db'));
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(rec);
      tx.oncomplete = () => resolve(rec);
      tx.onerror = () => reject(tx.error);
    });
  }

  function remove(id) {
    return new Promise((resolve, reject) => {
      if (!db) return reject(new Error('no-db'));
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /* ---------- التسجيل ---------- */
  const rec = {
    mediaRecorder: null,
    stream: null,
    chunks: [],
    startedAt: 0,
    timer: null,
    target: null,      // { s, a }
    active: false
  };

  function pickMime() {
    const list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    if (!global.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    for (const m of list) if (MediaRecorder.isTypeSupported(m)) return m;
    return '';
  }

  async function start(surah, ayah, hooks) {
    if (rec.active) stop();
    hooks = hooks || {};
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('المتصفح ده مش بيدعم التسجيل');
      if (hooks.onError) hooks.onError('unsupported');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true }
      });
      const mime = pickMime();
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      rec.mediaRecorder = mr;
      rec.stream = stream;
      rec.chunks = [];
      rec.target = { s: surah, a: ayah };
      rec.startedAt = Date.now();
      rec.active = true;

      mr.ondataavailable = e => { if (e.data && e.data.size) rec.chunks.push(e.data); };
      mr.onstop = async () => {
        const dur = (Date.now() - rec.startedAt) / 1000;
        const blob = new Blob(rec.chunks, { type: mime || 'audio/webm' });
        cleanupStream();
        rec.active = false;
        if (blob.size < 800 || dur < 0.6) {
          toast('التسجيل قصير جدًا — جرّب تاني');
          if (hooks.onError) hooks.onError('short');
          return;
        }
        const record = {
          id: 'r-' + rec.target.s + '-' + rec.target.a + '-' + Date.now(),
          s: rec.target.s, a: rec.target.a, ts: Date.now(),
          dur: Math.round(dur), blob
        };
        try { await put(record); } catch (e) { /* ممكن يكون في وضع خاص */ }
        items.unshift(record);
        if (hooks.onSaved) hooks.onSaved(record);
        toast('اتسجل ✓');
      };

      mr.start(200);
      let t = 0;
      if (hooks.onTick) hooks.onTick(0);
      rec.timer = setInterval(() => {
        t = (Date.now() - rec.startedAt) / 1000;
        if (hooks.onTick) hooks.onTick(t);
        if (t > 120) stop();
      }, 200);
      return true;
    } catch (e) {
      rec.active = false;
      const name = e && e.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        toast('محتاج إذن الميكروفون من المتصفح');
      } else if (name === 'NotFoundError') {
        toast('مفيش ميكروفون متاح');
      } else {
        toast('مش قادر أفتح الميكروفون');
      }
      if (hooks.onError) hooks.onError(name || 'error');
      return false;
    }
  }

  function cleanupStream() {
    if (rec.timer) { clearInterval(rec.timer); rec.timer = null; }
    if (rec.stream) {
      rec.stream.getTracks().forEach(t => t.stop());
      rec.stream = null;
    }
  }

  function stop() {
    if (!rec.active || !rec.mediaRecorder) return;
    try { rec.mediaRecorder.stop(); } catch (e) { /* ignore */ }
  }

  async function del(id) {
    try { await remove(id); } catch (e) { /* ignore */ }
    items = items.filter(r => r.id !== id);
  }

  N.Rec = {
    init, start, stop, del,
    get items() { return items; },
    get isActive() { return rec.active; },
    get target() { return rec.target; },
    get ready() { return ready; }
  };
})(window);
