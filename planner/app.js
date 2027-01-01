'use strict';
{
  /* ================= helpers ================= */
  const KEY = 'munjez:v1', TKEY = 'munjez:timer';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const pd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const today = () => ymd(new Date());
  const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const dayDiff = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const toMin = s => { const [h, m] = String(s || '').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const isTime = s => /^\d{2}:\d{2}$/.test(s || '');
  const toNum = s => {
    const v = String(s ?? '').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776)
      .replace(/[٬,\s]/g, '').replace(/٫/g, '.').replace(/[^\d.]/g, '');
    const n = parseFloat(v); return isFinite(n) ? n : NaN;
  };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const I = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const mk = (loc, o) => { try { return new Intl.DateTimeFormat(loc, o); } catch (e) { return new Intl.DateTimeFormat('ar', o); } };
  const F_DAY = mk('ar-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
  const F_DATE = mk('ar-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  const F_SHORT = mk('ar-u-ca-gregory-nu-latn', { day: 'numeric', month: 'short' });
  const WD = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  const F_WD = { format: d => WD[d.getDay()] };
  const F_WDL = mk('ar-u-ca-gregory-nu-latn', { weekday: 'long' });
  const F_MONTH = mk('ar-u-ca-gregory-nu-latn', { month: 'long', year: 'numeric' });
  const F_TIME = mk('ar-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
  let F_HIJRI = null;
  try { F_HIJRI = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { F_HIJRI = null; }
  let F_NUM; try { F_NUM = new Intl.NumberFormat('ar-u-nu-latn', { maximumFractionDigits: 2 }); } catch (e) { F_NUM = new Intl.NumberFormat('en', { maximumFractionDigits: 2 }); }
  const num = n => F_NUM.format(Math.round((Number(n) || 0) * 100) / 100);
  const timeLabel = s => F_TIME.format(new Date(2000, 0, 1, ...String(s).split(':').map(Number)));
  const dateLabel = s => {
    const d = dayDiff(today(), s);
    if (d === 0) return 'اليوم';
    if (d === 1) return 'غدًا';
    if (d === -1) return 'أمس';
    if (d > 1 && d < 7) return F_WDL.format(pd(s));
    return F_SHORT.format(pd(s));
  };
  const plural = (n, w) => {
    if (!n) return '';
    if (n === 1) return w[0];
    if (n === 2) return w[1];
    const m = n % 100;
    return `${n} ${m >= 3 && m <= 10 ? w[2] : w[3]}`;
  };
  const W = {
    task: ['مهمة واحدة', 'مهمتان', 'مهام', 'مهمة'],
    day: ['يوم واحد', 'يومان', 'أيام', 'يومًا'],
    habit: ['عادة واحدة', 'عادتان', 'عادات', 'عادة'],
    session: ['جلسة واحدة', 'جلستان', 'جلسات', 'جلسة']
  };
  const fmtMins = m => {
    m = Math.round(m || 0);
    const h = Math.floor(m / 60), r = m % 60;
    if (!h) return `${r} د`;
    return r ? `${h} س ${r} د` : `${h} س`;
  };
  const shortMins = m => m < 60 ? `${Math.round(m)} د` : `${(Math.round(m / 6) / 10)} س`;

  const CATS = { study: { n: 'دراسة', i: 'study' }, work: { n: 'عمل', i: 'log' }, personal: { n: 'شخصي', i: 'home' } };
  const CAT_OPTS = Object.entries(CATS).map(([v, c]) => [v, c.n]);
  const PRIO_OPTS = [['1', 'عادية'], ['2', 'مهمة'], ['3', 'عاجلة']];
  const REMINDS = [[-1, 'بدون تذكير'], [0, 'في وقت الموعد'], [5, 'قبل 5 دقائق'], [15, 'قبل 15 دقيقة'], [30, 'قبل 30 دقيقة'], [60, 'قبل ساعة'], [180, 'قبل 3 ساعات'], [1440, 'قبل يوم']];
  const REPEATS = [['none', 'لا يتكرر'], ['daily', 'كل يوم'], ['weekdays', 'أيام الدوام (الأحد إلى الخميس)'], ['weekly', 'كل أسبوع'], ['monthly', 'كل شهر']];
  const MONEY_CATS = ['أكل وقهوة', 'مواصلات', 'فواتير', 'تسوق', 'دراسة', 'صحة', 'ترفيه', 'راتب ودخل', 'أخرى'];
  const NOTE_COLORS = [['none', 'بدون'], ['yellow', 'أصفر'], ['pink', 'وردي'], ['blue', 'أزرق'], ['green', 'أخضر'], ['purple', 'بنفسجي']];
  const VIEWS = {
    home: { t: 'الرئيسية', i: 'home' },
    tasks: { t: 'المهام', i: 'tasks' },
    log: { t: 'سجل الأعمال', i: 'log' },
    study: { t: 'الدراسة والتركيز', s: 'الدراسة', i: 'study' },
    habits: { t: 'العادات', i: 'habits' },
    notes: { t: 'الملاحظات', i: 'notes' },
    money: { t: 'المصاريف', i: 'wallet' },
    settings: { t: 'الإعدادات', i: 'settings' }
  };
  const TABS = ['home', 'tasks', 'study', 'habits'];
  const MORE = ['log', 'notes', 'money', 'settings'];

  /* ================= state ================= */
  const defaults = () => ({
    v: 1, tasks: [], logs: [], habits: [], sessions: [], countdowns: [], notes: [], money: [],
    settings: { name: '', theme: 'auto', notify: false, digest: '08:00', evening: '21:00', lastDigest: '', lastEvening: '', focus: 25, brk: 5, budget: 0, currency: 'ريال', autoLock: 5, privateNotif: false, toneFocus: 'chime', toneBreak: 'marimba', alarmVol: 0.8 },
    seeded: false, examples: false
  });
  /* Every value read from storage or a backup file is checked and rebuilt field by field,
     so a tampered file can never put markup, scripts or odd types into the page. */
  const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  const txt = (v, max) => (typeof v === 'string' ? v : v == null ? '' : String(v)).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, max);
  const nIn = (v, a, b, d) => { const n = Number(v); return isFinite(n) ? clamp(n, a, b) : d; };
  const ts = v => { const n = Number(v); return isFinite(n) && n > 0 && n < 4102444800000 ? n : null; };
  const okId = v => (typeof v === 'string' && ID_RE.test(v)) ? v : uid();
  const okCat = v => CATS[v] ? v : 'personal';
  const okDate = v => isDate(v) ? v : '';
  const REMIND_VALS = REMINDS.map(r => r[0]), REPEAT_VALS = REPEATS.map(r => r[0]), COLOR_VALS = NOTE_COLORS.map(c => c[0]);
  const MAX_ITEMS = 20000;
  const BUILTIN_TONES = [['chime', 'أجراس'], ['marimba', 'ماريمبا'], ['bell', 'جرس هادئ'], ['pulse', 'نبض'], ['classic', 'منبه كلاسيكي'], ['rise', 'شروق']];
  const okTone = (v, d) => (v === 'none' || BUILTIN_TONES.some(t => t[0] === v) || (typeof v === 'string' && /^c_[A-Za-z0-9]{4,40}$/.test(v))) ? v : d;
  const CLEAN = {
    tasks: x => ({ id: okId(x.id), title: txt(x.title, 140).trim() || 'بدون عنوان', cat: okCat(x.cat), prio: Math.round(nIn(x.prio, 1, 3, 1)), due: okDate(x.due), time: isTime(x.time) ? x.time : '', remind: REMIND_VALS.includes(Number(x.remind)) ? Number(x.remind) : -1, repeat: REPEAT_VALS.includes(x.repeat) ? x.repeat : 'none', notes: txt(x.notes, 2000), done: !!x.done, doneAt: ts(x.doneAt), created: ts(x.created) || Date.now(), notified: !!x.notified, spawned: (typeof x.spawned === 'string' && ID_RE.test(x.spawned)) ? x.spawned : undefined, ex: !!x.ex }),
    logs: x => ({ id: okId(x.id), text: txt(x.text, 200).trim() || 'بدون وصف', cat: okCat(x.cat), mins: Math.round(nIn(x.mins, 0, 1440, 0)), date: okDate(x.date) || today(), created: ts(x.created) || Date.now(), ex: !!x.ex }),
    habits: x => { const days = {}; if (x.days && typeof x.days === 'object') Object.keys(x.days).slice(0, 4000).forEach(k => { if (isDate(k) && x.days[k]) days[k] = true; }); return { id: okId(x.id), name: txt(x.name, 60).trim() || 'عادة', days, created: ts(x.created) || Date.now(), ex: !!x.ex }; },
    sessions: x => ({ id: okId(x.id), date: okDate(x.date) || today(), mins: Math.round(nIn(x.mins, 0, 600, 0)), subject: txt(x.subject, 60), at: ts(x.at), ex: !!x.ex }),
    countdowns: x => ({ id: okId(x.id), title: txt(x.title, 80).trim() || 'موعد', date: okDate(x.date) || today(), cat: okCat(x.cat), n0: !!x.n0, n1: !!x.n1, created: ts(x.created) || Date.now(), ex: !!x.ex }),
    notes: x => ({ id: okId(x.id), text: txt(x.text, 5000), color: COLOR_VALS.includes(x.color) ? x.color : 'none', pinned: !!x.pinned, updated: ts(x.updated) || Date.now(), ex: !!x.ex }),
    money: x => ({ id: okId(x.id), type: x.type === 'in' ? 'in' : 'out', amount: Math.round(nIn(x.amount, 0, 1e9, 0) * 100) / 100, label: txt(x.label, 80), cat: MONEY_CATS.includes(x.cat) ? x.cat : 'أخرى', date: okDate(x.date) || today(), created: ts(x.created) || Date.now(), ex: !!x.ex })
  };
  const normalize = src => {
    const d = defaults();
    if (!src || typeof src !== 'object' || Array.isArray(src)) src = d;
    const out = { v: 1, seeded: !!src.seeded, examples: !!src.examples };
    for (const k of Object.keys(CLEAN)) {
      const seen = new Set();
      out[k] = (Array.isArray(src[k]) ? src[k] : []).slice(0, MAX_ITEMS).filter(x => x && typeof x === 'object' && !Array.isArray(x)).map(CLEAN[k]).filter(x => !seen.has(x.id) && seen.add(x.id));
    }
    out.tasks.forEach(t => { if (t.spawned === undefined) delete t.spawned; });
    const i = (src.settings && typeof src.settings === 'object') ? src.settings : {}, ds = d.settings;
    out.settings = {
      name: txt(i.name, 30).trim(), theme: ['auto', 'light', 'dark'].includes(i.theme) ? i.theme : 'auto', notify: !!i.notify,
      digest: i.digest === '' || isTime(i.digest) ? (i.digest ?? ds.digest) : ds.digest, evening: i.evening === '' || isTime(i.evening) ? (i.evening ?? ds.evening) : ds.evening,
      lastDigest: okDate(i.lastDigest), lastEvening: okDate(i.lastEvening),
      focus: Math.round(nIn(i.focus, 1, 180, ds.focus)), brk: Math.round(nIn(i.brk, 1, 180, ds.brk)),
      budget: Math.round(nIn(i.budget, 0, 1e9, 0) * 100) / 100, currency: txt(i.currency, 10).trim() || ds.currency,
      autoLock: [0, 1, 5, 15, 60].includes(Number(i.autoLock)) ? Number(i.autoLock) : 5, privateNotif: !!i.privateNotif,
      toneFocus: okTone(i.toneFocus, 'chime'), toneBreak: okTone(i.toneBreak, 'marimba'), alarmVol: Math.round(nIn(i.alarmVol, 0, 1, 0.8) * 100) / 100
    };
    if (i.exBudget) out.settings.exBudget = true;
    return out;
  };

  /* ---------- encryption at rest (AES-256-GCM, key from the lock code via PBKDF2-SHA256) ---------- */
  const THEME_KEY = 'munjez:theme', GKEY = 'munjez:guard', SEAL = 'mz-aes-gcm', KDF_ITER = 600000;
  const canCrypto = !!(window.crypto && crypto.subtle && window.isSecureContext !== false);
  const b64e = u8 => { let str = ''; for (let i = 0; i < u8.length; i += 0x8000) str += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(str); };
  const b64d = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
  const isSealed = o => !!o && typeof o === 'object' && o.__enc === SEAL && typeof o.ct === 'string' && typeof o.iv === 'string' && typeof o.salt === 'string';
  const pinNorm = p => String(p || '').normalize('NFKC').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776);
  const deriveKey = async (pin, salt, iter) => {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pinNorm(pin)), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  };
  const seal = async (key, salt, iter, kind, json) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(json));
    return { __enc: SEAL, v: 1, kdf: 'PBKDF2-SHA256', iter, kind, salt: b64e(salt), iv: b64e(iv), ct: b64e(new Uint8Array(ct)) };
  };
  const unseal = async (key, blob) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(blob.iv) }, key, b64d(blob.ct))));
  const blobIter = b => Math.round(nIn(b.iter, 100000, 5000000, KDF_ITER));
  const L = { key: null, salt: null, iter: KDF_ITER, kind: 'num', locked: false, needKey: false };
  const readRaw = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };

  let S = defaults(), sealedAtBoot = null, booted = false;
  { const raw = readRaw(); if (isSealed(raw)) { sealedAtBoot = raw; L.needKey = true; } else S = normalize(raw); }
  let saveWarned = false, saveGen = 0, saveChain = Promise.resolve();
  const writeRaw = str => {
    try { localStorage.setItem(KEY, str); return true; }
    catch (e) { if (!saveWarned) { saveWarned = true; toast('تعذّر الحفظ في هذا المتصفح. جرّب تفتحه من سفاري أو كروم بدون التصفح الخفي.'); } return false; }
  };
  const save = () => {
    if (L.needKey) return; // never overwrite encrypted data we can't read
    try { localStorage.setItem(THEME_KEY, S.settings.theme); } catch (e) { /* ignore */ }
    const gen = ++saveGen, json = JSON.stringify(S);
    if (!L.key) { writeRaw(json); return; }
    const { key, salt, iter, kind } = L;
    saveChain = saveChain.then(async () => {
      const blob = await seal(key, salt, iter, kind, json);
      if (gen === saveGen) writeRaw(JSON.stringify(blob));
    }).catch(() => { if (!saveWarned) { saveWarned = true; toast('تعذّر تشفير البيانات وحفظها.'); } });
  };
  const snapshot = () => JSON.stringify(S);
  const restore = snap => { S = normalize(JSON.parse(snap)); save(); applyTheme(); render(); };

  const ui = { tf: 'today', tc: 'all', q: '', nq: '', qcat: 'personal', month: today().slice(0, 7) };
  let cur = 'home';

  /* ================= domain ================= */
  const findIn = (arr, id) => S[arr].find(x => x.id === id);
  const dueTs = t => {
    if (!isDate(t.due)) return null;
    const d = pd(t.due);
    if (isTime(t.time)) { const [h, m] = t.time.split(':').map(Number); d.setHours(h, m, 0, 0); }
    else d.setHours(23, 59, 59, 0);
    return d.getTime();
  };
  const remindAt = t => {
    if (t.remind == null || t.remind < 0 || !isDate(t.due)) return null;
    const d = pd(t.due);
    const [h, m] = (isTime(t.time) ? t.time : '09:00').split(':').map(Number);
    d.setHours(h, m, 0, 0);
    return d.getTime() - t.remind * 60000;
  };
  const isOverdue = t => !t.done && isDate(t.due) && dueTs(t) < Date.now();
  const sortTasks = list => list.slice().sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const da = dueTs(a), db = dueTs(b);
    if (da !== db) { if (da == null) return 1; if (db == null) return -1; return da - db; }
    return (b.prio || 1) - (a.prio || 1) || (a.created || 0) - (b.created || 0);
  });
  const nextDue = (s, rep) => {
    const d = pd(s);
    if (rep === 'daily') d.setDate(d.getDate() + 1);
    else if (rep === 'weekly') d.setDate(d.getDate() + 7);
    else if (rep === 'weekdays') { do { d.setDate(d.getDate() + 1); } while (d.getDay() === 5 || d.getDay() === 6); }
    else if (rep === 'monthly') { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); }
    return ymd(d);
  };
  const streak = h => {
    let d = today();
    if (!h.days[d]) d = addDays(d, -1);
    let n = 0;
    while (h.days[d] && n < 3660) { n++; d = addDays(d, -1); }
    return n;
  };
  const weekRate = h => { let n = 0; for (let i = 0; i < 7; i++) if (h.days[addDays(today(), -i)]) n++; return n; };
  const last7 = () => Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6));
  const minutesByDay = d => {
    const r = { study: 0, work: 0, personal: 0 };
    S.logs.forEach(l => { if (l.date === d && r[l.cat] != null) r[l.cat] += Number(l.mins) || 0; });
    S.sessions.forEach(s => { if (s.date === d) r.study += Number(s.mins) || 0; });
    return r;
  };
  const monthTx = m => S.money.filter(x => String(x.date).slice(0, 7) === m);
  const sumBy = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);

  /* ================= notifications ================= */
  let swReg = null;
  const canNotify = 'Notification' in window;
  const notifState = () => canNotify ? Notification.permission : 'unsupported';
  const notifOn = () => S.settings.notify && notifState() === 'granted';
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(() => {});
  }
  const notify = async (title, body, tag) => {
    if (!notifOn()) return false;
    if (S.settings.privateNotif && tag && /^(task|cd|digest|evening)/.test(tag)) { title = 'منجز'; body = 'عندك تذكير جديد. افتح التطبيق عشان تشوف التفاصيل.'; }
    const opts = { body, tag: tag || undefined, lang: 'ar', dir: 'rtl', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { url: location.href.split('#')[0] } };
    if (tag) opts.renotify = true;
    try {
      const reg = swReg || (navigator.serviceWorker && await navigator.serviceWorker.getRegistration());
      if (reg && reg.showNotification) { await reg.showNotification(title, opts); return true; }
    } catch (e) { /* fall through */ }
    try { new Notification(title, opts); return true; } catch (e) { return false; }
  };
  const enableNotify = async () => {
    if (!canNotify) {
      toast(isIOS && !standalone() ? 'في الآيفون: أضف منجز للشاشة الرئيسية أولًا، وبعدها فعّل التنبيهات من داخله.' : 'هذا المتصفح ما يدعم التنبيهات. استخدم التقويم بدلها.');
      return;
    }
    let p = Notification.permission;
    if (p === 'default') { try { p = await Notification.requestPermission(); } catch (e) { p = Notification.permission; } }
    S.settings.notify = p === 'granted';
    save(); render();
    if (p === 'granted') notify('التنبيهات شغّالة', 'بنذكّرك بمهامك ومواعيدك في وقتها.', 'welcome');
    else if (p === 'denied') toast('التنبيهات مقفلة من إعدادات المتصفح. افتحها من إعدادات الموقع وارجع جرّب.');
    else toast('ما تم السماح بالتنبيهات.');
  };

  const checkReminders = () => {
    if (!booted || L.needKey) return;
    const now = Date.now(), td = today(), nm = nowMin(), s = S.settings;
    let changed = false;
    for (const t of S.tasks) {
      if (t.done || t.notified) continue;
      const at = remindAt(t);
      if (at == null || at > now) continue;
      t.notified = true; changed = true;
      if (now - at < 6 * 3600e3) {
        const when = isTime(t.time) ? `${dateLabel(t.due)} الساعة ${timeLabel(t.time)}` : dateLabel(t.due);
        notify(`تذكير: ${t.title}`, `موعدها ${when}${t.notes ? '\n' + t.notes.slice(0, 120) : ''}`, 'task-' + t.id);
        if (document.visibilityState === 'visible') toast(`تذكير: ${t.title}`);
      }
    }
    for (const c of S.countdowns) {
      const d = dayDiff(td, c.date);
      if (d === 1 && !c.n1 && nm >= 540) { c.n1 = true; changed = true; notify(`غدًا: ${c.title}`, 'استعد من الحين، باقي يوم واحد.', 'cd-' + c.id); }
      if (d === 0 && !c.n0 && nm >= 420) { c.n0 = true; changed = true; notify(`اليوم: ${c.title}`, 'بالتوفيق!', 'cd-' + c.id); }
    }
    if (isTime(s.digest) && s.lastDigest !== td && nm >= toMin(s.digest)) {
      s.lastDigest = td; changed = true;
      if (nm <= toMin(s.digest) + 180) {
        const open = S.tasks.filter(t => !t.done && isDate(t.due) && t.due <= td).length;
        if (open) notify(`${greeting()}${s.name ? ' يا ' + s.name : ''}`, `عندك اليوم ${plural(open, W.task)}. افتح منجز وابدأ بالأهم.`, 'digest');
      }
    }
    if (isTime(s.evening) && s.lastEvening !== td && nm >= toMin(s.evening)) {
      s.lastEvening = td; changed = true;
      const left = S.tasks.filter(t => !t.done && t.due === td).length;
      const hl = S.habits.filter(h => !h.days[td]).length;
      if (left || hl) {
        const parts = [];
        if (left) parts.push(`${plural(left, W.task)} ما خلصت`);
        if (hl) parts.push(`${plural(hl, W.habit)} ما سجلتها`);
        notify('لا تنسى قبل نهاية اليوم', `باقي ${parts.join(' و')}.`, 'evening');
      }
    }
    if (changed) { save(); if (cur === 'home' || cur === 'tasks') render(); else paintChrome(); }
  };
  const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'مساء الخير' : h < 12 ? 'صباح الخير' : h < 17 ? 'نهارك سعيد' : 'مساء الخير'; };

  /* ================= calendar (.ics) ================= */
  const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const icsDate = s => s.replace(/-/g, '');
  const ENC = typeof TextEncoder === 'function' ? new TextEncoder() : null;
  const fold = line => {
    let out = '', part = '', n = 0;
    for (const ch of line) {
      const b = ENC ? ENC.encode(ch).length : (ch.charCodeAt(0) > 127 ? 3 : 1);
      if (n + b > 73) { out += part + '\r\n '; part = ''; n = 1; }
      part += ch; n += b;
    }
    return out + part;
  };
  const buildICS = (tasks, cds = []) => {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Munjez//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:منجز'];
    const alarm = (trigger, title) => L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(title), 'TRIGGER:' + trigger, 'END:VALARM');
    const dur = m => (m < 0 ? '-' : '') + 'PT' + Math.abs(m) + 'M';
    for (const t of tasks) {
      if (!isDate(t.due)) continue;
      L.push('BEGIN:VEVENT', 'UID:' + t.id + '@munjez', 'DTSTAMP:' + stamp, 'SUMMARY:' + icsEsc(t.title));
      if (isTime(t.time)) {
        const st = icsDate(t.due) + 'T' + t.time.replace(':', '') + '00';
        const e = new Date(pd(t.due).getTime()); const [h, m] = t.time.split(':').map(Number); e.setHours(h, m + 30, 0, 0);
        L.push('DTSTART:' + st, 'DTEND:' + ymd(e).replace(/-/g, '') + 'T' + pad(e.getHours()) + pad(e.getMinutes()) + '00');
        if (t.remind >= 0) alarm(dur(-t.remind), t.title);
      } else {
        L.push('DTSTART;VALUE=DATE:' + icsDate(t.due), 'DTEND;VALUE=DATE:' + icsDate(addDays(t.due, 1)));
        if (t.remind >= 0) alarm(dur(540 - t.remind), t.title);
      }
      const rr = { daily: 'FREQ=DAILY', weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY', weekdays: 'FREQ=WEEKLY;BYDAY=SU,MO,TU,WE,TH' }[t.repeat];
      if (rr) L.push('RRULE:' + rr);
      if (t.notes) L.push('DESCRIPTION:' + icsEsc(t.notes));
      L.push('END:VEVENT');
    }
    for (const c of cds) {
      if (!isDate(c.date)) continue;
      L.push('BEGIN:VEVENT', 'UID:cd-' + c.id + '@munjez', 'DTSTAMP:' + stamp, 'SUMMARY:' + icsEsc(c.title), 'DTSTART;VALUE=DATE:' + icsDate(c.date), 'DTEND;VALUE=DATE:' + icsDate(addDays(c.date, 1)));
      alarm('-PT900M', c.title); // the day before at 9am
      alarm('PT420M', c.title);  // the same day at 7am
      L.push('END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  };
  const download = (name, text, type) => {
    try {
      const url = URL.createObjectURL(new Blob([text], { type }));
      const a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return true;
    } catch (e) { toast('تعذّر تنزيل الملف في هذا المتصفح.'); return false; }
  };

  /* ================= UI pieces ================= */
  const seg = (name, opts, val, cls = '') => `<div class="seg ${cls}" role="radiogroup">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${esc(v)}" ${String(v) === String(val) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
  const options = (opts, val) => opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const empty = (icon, title, text, btn = '') => `<div class="empty"><div class="em-ic">${I(icon)}</div><b>${title}</b>${text ? `<p>${text}</p>` : ''}${btn}</div>`;
  const ring = (pct, size = 148, sw = 12, inner = '') => {
    const r = (size - sw) / 2 - 2, c = 2 * Math.PI * r, off = c * (1 - clamp(pct, 0, 100) / 100);
    return `<svg viewBox="0 0 ${size} ${size}"><circle class="tr" cx="${size / 2}" cy="${size / 2}" r="${r}"/><circle class="pr" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(pct <= 0 ? c : off).toFixed(2)}" ${pct <= 0 ? 'stroke-opacity="0"' : ''}/></svg>${inner}`;
  };

  const taskLI = t => {
    const late = isOverdue(t);
    const meta = [`<span class="chip c-${t.cat}">${CATS[t.cat] ? CATS[t.cat].n : ''}</span>`];
    if (t.prio === 3) meta.push('<span class="chip red">عاجلة</span>');
    else if (t.prio === 2) meta.push('<span class="chip amber">مهمة</span>');
    if (isDate(t.due)) meta.push(`<span class="when ${late ? 'late' : ''}">${I('clock')}${late ? 'متأخرة، ' : ''}${dateLabel(t.due)}${isTime(t.time) ? '، ' + timeLabel(t.time) : ''}</span>`);
    if (t.remind >= 0 && isDate(t.due)) meta.push(`<span class="when" title="تذكير">${I(notifOn() ? 'bell' : 'bell-off')}</span>`);
    if (t.repeat && t.repeat !== 'none') meta.push(`<span class="when" title="تتكرر">${I('repeat')}</span>`);
    return `<li class="task c-${t.cat} ${t.done ? 'done' : ''}">
      <button class="check" data-act="toggleTask" data-id="${t.id}" aria-label="${t.done ? 'إلغاء الإنجاز' : 'تم الإنجاز'}: ${esc(t.title)}">${I('check')}</button>
      <button class="t-body" data-act="editTask" data-id="${t.id}">
        <span class="t-title">${esc(t.title)}</span>
        <span class="t-meta">${meta.join('')}</span>
        ${t.notes ? `<span class="t-note">${esc(t.notes.split('\n')[0])}</span>` : ''}
      </button>
      <button class="icon-btn sm del" data-act="delTask" data-id="${t.id}" aria-label="حذف ${esc(t.title)}">${I('trash', 'sm')}</button>
    </li>`;
  };
  const quickForm = (extraCls = '') => `<form class="quick ${extraCls}" data-form="quick" autocomplete="off">
      <input id="qa" name="title" placeholder="أضف مهمة واضغط إدخال" maxlength="140" enterkeyhint="done" aria-label="مهمة جديدة">
      ${ui.tc === 'all' || cur !== 'tasks' ? seg('qcat', CAT_OPTS, ui.qcat, 'sm') : ''}
      <button class="btn primary" type="submit" aria-label="إضافة">${I('plus')}</button>
    </form>`;

  /* ================= views ================= */
  const R = {};

  R.home = () => {
    const td = today(), now = Date.now();
    const dueToday = S.tasks.filter(t => t.due === td);
    const doneN = dueToday.filter(t => t.done).length;
    const older = S.tasks.filter(t => !t.done && isDate(t.due) && t.due < td);
    const open = sortTasks(S.tasks.filter(t => !t.done && isDate(t.due) && t.due <= td));
    const doneList = sortTasks(dueToday.filter(t => t.done));
    const pct = dueToday.length ? Math.round(doneN / dueToday.length * 100) : 0;
    const leftToday = dueToday.length - doneN;
    let summary;
    if (!dueToday.length && !older.length) summary = 'ما عندك مهام لليوم. اكتب أول مهمة تحت وابدأ يومك.';
    else {
      summary = dueToday.length ? `أنجزت ${doneN} من ${dueToday.length}${leftToday ? `، وباقي لك ${plural(leftToday, W.task)}.` : '. خلصت كل مهام اليوم، عمل رائع.'}` : '';
      if (older.length) summary += ` ${summary ? 'وعندك' : 'عندك'} ${plural(older.length, W.task)} متأخرة من أيام سابقة.`;
    }
    const hijri = F_HIJRI ? F_HIJRI.format(new Date()) : '';

    const ups = S.tasks.filter(t => !t.done && remindAt(t) > now).sort((a, b) => remindAt(a) - remindAt(b)).slice(0, 4);
    const upsHTML = ups.length ? `<div class="list">${ups.map(t => {
      const at = new Date(remindAt(t));
      return `<div class="row click c-${t.cat}" data-act="editTask" data-id="${t.id}"><span class="dot c-${t.cat}"></span><div class="grow"><div class="r-t">${esc(t.title)}</div><div class="r-s">${dateLabel(ymd(at))}، ${F_TIME.format(at)}</div></div>${I(notifOn() ? 'bell' : 'bell-off', 'sm')}</div>`;
    }).join('')}</div>` : empty('bell', 'ما فيه تذكيرات قادمة', 'لما تضيف مهمة بوقت وتذكير، بتطلع هنا.');
    const notifCall = notifOn() ? '' : `<div class="callout">${I('bell', 'lg')}<p>فعّل التنبيهات عشان يوصلك تذكير على جوالك لو نسيت شي.</p><button class="btn primary sm" data-act="enableNotify">تفعيل</button></div>`;

    const habits = S.habits.slice(0, 5);
    const habitsHTML = habits.length ? `<div class="hchips">${habits.map(h => {
      const on = !!h.days[td], st = streak(h);
      return `<div class="hmini"><div class="grow">${esc(h.name)}</div>${st ? `<span class="streak" title="أيام متتالية">${I('habits')}${st}</span>` : ''}<button class="hbtn ${on ? 'on' : ''}" data-act="habit" data-id="${h.id}" data-d="${td}" aria-pressed="${on}" aria-label="${esc(h.name)}">${I('check')}</button></div>`;
    }).join('')}</div>` : empty('habits', 'ابدأ بعادة وحدة', 'مثل شرب الماء أو القراءة. تسجلها كل يوم بضغطة.', '<button class="btn sm" data-act="newHabit">أضف عادة</button>');

    const days = last7(), vals = days.map(minutesByDay), tot = vals.map(v => v.study + v.work + v.personal);
    const max = Math.max(60, ...tot), weekTotal = tot.reduce((a, b) => a + b, 0);
    const chart = `<div class="wk" role="img" aria-label="وقت الإنجاز في آخر سبعة أيام">${days.map((d, i) => {
      const v = vals[i];
      return `<div class="wk-col ${d === td ? 'now' : ''}"><div class="wk-track"><span class="wk-v">${tot[i] ? shortMins(tot[i]) : ''}</span><div class="wk-bar" style="height:${Math.max(3, tot[i] / max * 82)}%">${['study', 'work', 'personal'].map(c => v[c] ? `<i class="c-${c}" style="height:${v[c] / (tot[i] || 1) * 100}%"></i>` : '').join('')}</div></div><span class="wk-d">${F_WD.format(pd(d))}</span></div>`;
    }).join('')}</div><div class="legend">${Object.entries(CATS).map(([k, c]) => `<span><i class="dot c-${k}"></i>${c.n}</span>`).join('')}</div>`;

    const cds = S.countdowns.filter(c => dayDiff(td, c.date) >= 0).sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 3);
    const cdHTML = cds.length ? `<div class="list">${cds.map(c => {
      const d = dayDiff(td, c.date);
      return `<div class="row c-${c.cat}"><span class="dot c-${c.cat}"></span><div class="grow"><div class="r-t">${esc(c.title)}</div><div class="r-s">${F_DATE.format(pd(c.date))}</div></div><span class="num" style="color:var(--c)">${d === 0 ? 'اليوم' : d === 1 ? 'غدًا' : plural(d, W.day)}</span></div>`;
    }).join('')}</div>` : empty('calendar', 'ما فيه مواعيد مهمة', 'أضف اختبار أو تسليم أو مناسبة، ونحسب لك الأيام الباقية.', '<button class="btn sm" data-act="newCountdown">أضف موعد</button>');

    const focusToday = sumBy(S.sessions.filter(s => s.date === td), s => s.mins);
    const m = td.slice(0, 7), tx = monthTx(m), out = sumBy(tx.filter(x => x.type === 'out'), x => x.amount), bud = Number(S.settings.budget) || 0;

    return `
      ${S.examples ? `<div class="banner">${I('sparkle')}<p>هذي بيانات تجريبية عشان تشوف كيف يشتغل منجز. امسحها وابدأ ببياناتك متى ما حبيت.</p><button class="btn sm" data-act="clearExamples">امسح الأمثلة</button></div>` : ''}
      <section class="card hero s8">
        <div class="hero-main">
          <p class="hello">${greeting()}${S.settings.name ? '، ' + esc(S.settings.name) : ''}</p>
          <h2 class="hero-date">${F_DAY.format(new Date())}</h2>
          ${hijri ? `<p class="hijri">${hijri}</p>` : ''}
          <p class="summary">${summary}</p>
        </div>
        <div class="ring-wrap" role="img" aria-label="نسبة إنجاز مهام اليوم ${pct}%">${ring(pct, 148, 12, `<div class="ring-in"><b>${pct}%</b><small>${doneN} من ${dueToday.length}</small></div>`)}</div>
        <div class="hero-quick">${quickForm()}</div>
      </section>
      <section class="card s4">
        <div class="card-h"><h2>${I('bell')}التذكيرات القادمة</h2><a href="#tasks" data-tf="upcoming">الكل${I('chev-l')}</a></div>
        ${notifCall}${upsHTML}
      </section>
      <section class="card s7">
        <div class="card-h"><h2>${I('tasks')}مهام اليوم</h2><a href="#tasks">كل المهام${I('chev-l')}</a></div>
        ${open.length || doneList.length ? `<ul class="list">${open.map(taskLI).join('')}${doneList.map(taskLI).join('')}</ul>` : empty('tasks', 'يومك فاضي', 'أضف مهمة من فوق، أو خطط لبكرة من صفحة المهام.')}
      </section>
      <div class="s5 stack"><div class="duo stack">
        <section class="card">
          <div class="card-h"><h2>${I('habits')}عادات اليوم</h2><a href="#habits">الكل${I('chev-l')}</a></div>
          ${habitsHTML}
        </section>
        <section class="card">
          <div class="card-h"><h2>${I('target')}إنجازك هذا الأسبوع</h2><span class="big">${fmtMins(weekTotal)}</span></div>
          ${chart}
        </section>
      </div></div>
      <section class="card s4 m12">
        <div class="card-h"><h2>${I('calendar')}مواعيد مهمة</h2><a href="#study">الكل${I('chev-l')}</a></div>
        ${cdHTML}
      </section>
      <section class="card s4 m6" id="focusMini">
        <div class="card-h"><h2>${I('target')}التركيز</h2><a href="#study">المؤقت${I('chev-l')}</a></div>
        <p class="big">${fmtMins(focusToday)} <small>تركيز اليوم</small></p>
        <p class="r-s" style="color:var(--muted);margin:6px 0 14px">${plural(S.sessions.filter(s => s.date === td).length, W.session) || 'ولا جلسة'} اليوم. جلسة ${S.settings.focus} دقيقة ثم راحة ${S.settings.brk}.</p>
        <button class="btn primary block" data-act="tToggle" id="tMiniBtn">${T.running ? I('pause') + 'إيقاف مؤقت' : I('play') + 'ابدأ جلسة تركيز'}</button>
      </section>
      <section class="card s4 m6">
        <div class="card-h"><h2>${I('wallet')}مصاريف الشهر</h2><a href="#money">التفاصيل${I('chev-l')}</a></div>
        <p class="big">${num(out)} <small>${esc(S.settings.currency)}</small></p>
        ${bud ? `<div class="meter ${out > bud ? 'over' : ''}"><i style="width:${clamp(out / bud * 100, 0, 100)}%"></i></div><p class="r-s" style="color:var(--muted)">${out > bud ? `تجاوزت الميزانية بـ ${num(out - bud)}` : `باقي ${num(bud - out)} من ميزانية ${num(bud)}`}</p>` : `<p class="r-s" style="color:var(--muted);margin:8px 0 12px">حدد ميزانية شهرية عشان نتابعها معك.</p><button class="btn sm" data-act="setBudget">حدد الميزانية</button>`}
      </section>`;
  };

  const TF = [['today', 'اليوم'], ['upcoming', 'القادمة'], ['overdue', 'المتأخرة'], ['nodate', 'بدون تاريخ'], ['done', 'المنجزة'], ['all', 'الكل']];
  const taskBase = (useQ = true) => {
    const q = useQ ? ui.q.trim().toLowerCase() : '';
    return S.tasks.filter(t => (ui.tc === 'all' || t.cat === ui.tc) && (!q || (t.title + ' ' + (t.notes || '')).toLowerCase().includes(q)));
  };
  const filterTasks = (f, base) => {
    const td = today();
    if (f === 'today') return base.filter(t => isDate(t.due) && ((!t.done && t.due <= td) || (t.done && t.due === td)));
    if (f === 'upcoming') return base.filter(t => !t.done && isDate(t.due) && t.due > td);
    if (f === 'overdue') return base.filter(isOverdue);
    if (f === 'nodate') return base.filter(t => !t.done && !isDate(t.due));
    if (f === 'done') return base.filter(t => t.done);
    return base;
  };
  const taskListHTML = () => {
    const list = filterTasks(ui.tf, taskBase());
    if (!list.length) {
      if (ui.q.trim()) return `<div class="card">${empty('search', 'ما لقينا شي', `ما فيه مهام فيها «${esc(ui.q.trim())}».`)}</div>`;
      const msg = { today: ['ولا مهمة لليوم', 'أضف مهمة من فوق وخلّ يومك واضح.'], upcoming: ['ما فيه مهام قادمة', 'خطط للأيام الجاية من زر «مهمة جديدة».'], overdue: ['ولا مهمة متأخرة', 'ممتاز، أنت ماشي على الوقت.'], nodate: ['كل مهامك لها تاريخ', 'المهام بدون تاريخ تطلع هنا.'], done: ['ما أنجزت شي للحين', 'أول ما تخلص مهمة بتطلع هنا.'], all: ['ما عندك مهام', 'ابدأ بأول مهمة.'] }[ui.tf];
      return `<div class="card">${empty('tasks', msg[0], msg[1])}</div>`;
    }
    if (ui.tf === 'done') return `<div class="card"><ul class="list">${list.slice().sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)).map(taskLI).join('')}</ul></div>`;
    if (ui.tf === 'today' || ui.tf === 'overdue') return `<div class="card"><ul class="list">${sortTasks(list).map(taskLI).join('')}</ul></div>`;
    const td = today(), groups = new Map();
    const push = (k, t) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); };
    sortTasks(list).forEach(t => {
      if (t.done) push('~done', t);
      else if (!isDate(t.due)) push('~nodate', t);
      else if (t.due < td) push('!late', t);
      else push(t.due, t);
    });
    const keys = [...groups.keys()].sort((a, b) => {
      const rank = k => k === '!late' ? 0 : k === '~nodate' ? 2 : k === '~done' ? 3 : 1;
      return rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0);
    });
    return `<div class="card">${keys.map(k => {
      const label = k === '!late' ? 'متأخرة' : k === '~nodate' ? 'بدون تاريخ' : k === '~done' ? 'منجزة' : `${dateLabel(k)}${dayDiff(td, k) > 1 ? '، ' + F_SHORT.format(pd(k)) : ''}`;
      return `<h3 class="group-h ${k === '!late' ? 'late' : ''}">${label}<span class="badge" style="background:var(--track);color:var(--muted)">${groups.get(k).length}</span></h3><ul class="list">${groups.get(k).map(taskLI).join('')}</ul>`;
    }).join('')}</div>`;
  };
  R.tasks = () => {
    const base = taskBase(false);
    return `
      <div class="card toolbar">
        <div class="search">${I('search')}<input id="tq" class="inp" type="search" placeholder="ابحث في المهام والملاحظات" value="${esc(ui.q)}" aria-label="بحث" autocomplete="off"></div>
        <div class="tabs" role="tablist">${TF.map(([v, l]) => { const n = filterTasks(v, base).length; return `<button class="tab ${ui.tf === v ? 'on' : ''} ${v === 'overdue' && n ? 'late' : ''}" role="tab" aria-selected="${ui.tf === v}" data-act="tf" data-v="${v}">${l}<b>${n}</b></button>`; }).join('')}</div>
        <div class="chips">${[['all', 'كل التصنيفات'], ...CAT_OPTS].map(([v, l]) => `<button class="chip-btn ${v !== 'all' ? 'c-' + v : ''} ${ui.tc === v ? 'on' : ''}" data-act="tc" data-v="${v}">${v !== 'all' ? `<i class="dot c-${v}"></i>` : I('list', 'sm')}${l}</button>`).join('')}</div>
      </div>
      ${quickForm('card')}
      <div id="taskList">${taskListHTML()}</div>`;
  };

  R.log = () => {
    const td = today(), days = last7();
    const by = { study: 0, work: 0, personal: 0 };
    S.logs.forEach(l => { if (days.includes(l.date) && by[l.cat] != null) by[l.cat] += Number(l.mins) || 0; });
    const total = by.study + by.work + by.personal, mx = Math.max(1, by.study, by.work, by.personal);
    const logs = S.logs.slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.created || 0) - (a.created || 0));
    const groups = new Map();
    logs.forEach(l => { if (!groups.has(l.date)) groups.set(l.date, []); groups.get(l.date).push(l); });
    const todayMins = sumBy(S.logs.filter(l => l.date === td), l => l.mins);
    return `
      <section class="card s5">
        <div class="card-h"><h2>${I('target')}آخر 7 أيام</h2></div>
        <p class="big">${fmtMins(total)}</p>
        <p style="color:var(--muted);font-size:14px;margin:4px 0 18px">${todayMins ? `سجلت اليوم ${fmtMins(todayMins)}.` : 'ما سجلت شي اليوم للحين.'} ${(() => { const n = S.logs.filter(l => days.includes(l.date)).length; return n ? `${plural(n, ['عمل واحد', 'عملان', 'أعمال', 'عملًا'])} في آخر 7 أيام.` : ''; })()}</p>
        <div class="bars">${Object.entries(CATS).map(([k, c]) => `<div class="bar-r c-${k}"><span><i class="dot c-${k}"></i>${c.n}</span><div class="bar-t"><i style="width:${by[k] / mx * 100}%"></i></div><b>${fmtMins(by[k])}</b></div>`).join('')}</div>
        <button class="btn primary block" style="margin-top:20px" data-act="newLog">${I('plus')}سجّل عمل أنجزته</button>
      </section>
      <section class="card s7">
        <div class="card-h"><h2>${I('log')}السجل</h2><span style="color:var(--muted);font-size:14px">${S.logs.length ? plural(S.logs.length, ['عمل واحد', 'عملان', 'أعمال', 'عملًا']) : ''}</span></div>
        ${logs.length ? [...groups.entries()].map(([d, arr]) => `<h3 class="group-h">${dateLabel(d)}${Math.abs(dayDiff(td, d)) > 1 ? '، ' + F_SHORT.format(pd(d)) : ''}<span style="margin-inline-start:auto;font-weight:600">${fmtMins(sumBy(arr, l => l.mins))}</span></h3><div class="list">${arr.map(l => `<div class="row click" data-act="editLog" data-id="${l.id}"><span class="dot c-${l.cat}"></span><div class="grow"><div class="r-t">${esc(l.text)}</div><div class="r-s">${CATS[l.cat] ? CATS[l.cat].n : ''}</div></div><span class="num">${l.mins ? fmtMins(l.mins) : ''}</span></div>`).join('')}</div>`).join('') : empty('log', 'سجلك فاضي', 'سجّل كل شي تنجزه في دراستك أو عملك أو حياتك، وشوف وقتك وين يروح.', '<button class="btn sm" data-act="newLog">أول تسجيل</button>')}
      </section>`;
  };

  R.study = () => {
    const td = today(), days = last7();
    const todayS = S.sessions.filter(s => s.date === td);
    const weekMins = sumBy(S.sessions.filter(s => days.includes(s.date)), s => s.mins);
    const cds = S.countdowns.slice().sort((a, b) => {
      const pa = dayDiff(td, a.date) < 0, pb = dayDiff(td, b.date) < 0;
      if (pa !== pb) return pa ? 1 : -1;
      return a.date < b.date ? -1 : 1;
    });
    const recent = S.sessions.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 6);
    return `
      <section class="card s7 timer-card">
        <div class="seg" role="tablist"><button class="${T.mode === 'focus' ? 'on' : ''}" data-act="tMode" data-v="focus" id="tmFocus">تركيز</button><button class="${T.mode === 'break' ? 'on' : ''}" data-act="tMode" data-v="break" id="tmBreak">استراحة</button></div>
        <div class="timer ${T.mode === 'break' ? 'brk' : ''}" id="tBox">${ring(100, 240, 12)}<div class="t-center"><div class="t-time" id="tTime">00:00</div><div class="t-label" id="tLabel"></div></div></div>
        <div class="t-ctrl">
          <button class="btn primary lg" data-act="tToggle" id="tToggle"></button>
          <button class="icon-btn glass" data-act="tReset" aria-label="إعادة المؤقت">${I('reset')}</button>
        </div>
        <div class="fields">
          <label class="field"><span>وش بتذاكر أو تشتغل عليه؟</span><input id="tSubject" maxlength="60" placeholder="مثال: إحصاء، الفصل الثالث" value="${esc(T.subject)}" autocomplete="off"></label>
          <div class="row2">
            <label class="field"><span>مدة التركيز (دقيقة)</span><input id="tFocus" inputmode="numeric" value="${S.settings.focus}" data-pomo="focus"></label>
            <label class="field"><span>مدة الاستراحة (دقيقة)</span><input id="tBreak" inputmode="numeric" value="${S.settings.brk}" data-pomo="brk"></label>
          </div>
          <div class="tone-box">
            <h3 class="group-h" style="margin:0">${I('bell', 'sm')}صوت المنبه</h3>
            ${[['toneFocus', 'لما يخلص التركيز'], ['toneBreak', 'لما تخلص الاستراحة']].map(([k, l]) => `<div class="tone-row"><label class="field"><span>${l}</span><select id="${k}" data-tone="${k}">${toneOptions(S.settings[k])}</select></label><button type="button" class="btn sm ghost" data-act="tonePreview" data-k="${k}">${I('play', 'sm')}اسمع</button></div>`).join('')}
            <label class="field"><span>مستوى الصوت</span><input type="range" id="alarmVol" min="0" max="1" step="0.05" value="${S.settings.alarmVol}" aria-label="مستوى صوت المنبه"></label>
            <div class="my-tones">
              <div class="set-row"><div><b>نغماتك</b><small>أضف أي نغمة عندك في الجوال (m4r، m4a، mp3) من تطبيق الملفات</small></div><label class="btn sm primary" for="toneFile">${I('plus', 'sm')}أضف نغمة</label><input type="file" id="toneFile" accept="audio/*,.m4r,.m4a,.mp3,.wav,.aac,.caf" hidden></div>
              ${myTones.length ? `<div class="tone-chips">${myTones.map(t => `<span class="tone-chip">${I('bell', 'sm')}<b>${esc(t.name)}</b><button type="button" class="icon-btn sm del" data-act="toneDel" data-id="${t.id}" aria-label="حذف ${esc(t.name)}">${I('x', 'sm')}</button></span>`).join('')}</div>` : ''}
            </div>
            <p class="hint">${I('phone', 'sm')}المنبه يرن والتطبيق مفتوح قدامك، حتى لو الجوال على الصامت. لو الجوال مقفل يوصلك ${notifOn() ? 'تنبيه' : 'تنبيه (فعّله من الإعدادات)'} بصوت الآيفون العادي.</p>
          </div>
        </div>
      </section>
      <section class="card s5">
        <div class="card-h"><h2>${I('target')}تركيزك</h2></div>
        <div class="stats">
          <div class="stat"><span>اليوم</span><b>${fmtMins(sumBy(todayS, s => s.mins))}</b></div>
          <div class="stat"><span>الأسبوع</span><b>${fmtMins(weekMins)}</b></div>
          <div class="stat"><span>جلسات اليوم</span><b>${todayS.length}</b></div>
        </div>
        <h3 class="group-h">آخر الجلسات</h3>
        ${recent.length ? `<div class="list">${recent.map(s => `<div class="row"><span class="dot c-study"></span><div class="grow"><div class="r-t">${esc(s.subject || 'جلسة تركيز')}</div><div class="r-s">${dateLabel(s.date)}${s.at ? '، ' + F_TIME.format(new Date(s.at)) : ''}</div></div><span class="num">${fmtMins(s.mins)}</span><button class="icon-btn sm del" data-act="delSession" data-id="${s.id}" aria-label="حذف الجلسة">${I('trash', 'sm')}</button></div>`).join('')}</div>` : empty('target', 'ما فيه جلسات للحين', 'شغّل المؤقت وركّز. كل جلسة تخلصها تنحفظ هنا.')}
      </section>
      <section class="card s12">
        <div class="card-h"><h2>${I('calendar')}الاختبارات والمواعيد المهمة</h2><button class="btn sm" data-act="newCountdown">${I('plus', 'sm')}موعد جديد</button></div>
        ${cds.length ? `<div class="cd-grid">${cds.map(c => {
          const d = dayDiff(td, c.date);
          return `<div class="cd c-${c.cat} ${d < 0 ? 'past' : ''}"><span class="n">${d < 0 ? 'انتهى' : d === 0 ? 'اليوم' : d === 1 ? 'غدًا' : `${d} <small>${d === 2 ? 'يومان' : d % 100 >= 3 && d % 100 <= 10 ? 'أيام' : 'يومًا'}</small>`}</span><span class="t">${esc(c.title)}</span><span class="d">${F_DATE.format(pd(c.date))}</span><button class="icon-btn sm del" data-act="delCountdown" data-id="${c.id}" aria-label="حذف ${esc(c.title)}">${I('trash', 'sm')}</button></div>`;
        }).join('')}</div>` : empty('calendar', 'أضف اختباراتك وتسليماتك', 'نعد لك الأيام الباقية ونذكّرك قبلها بيوم وفي يومها.', '<button class="btn sm" data-act="newCountdown">أضف موعد</button>')}
      </section>`;
  };

  R.habits = () => {
    const td = today(), days = last7();
    const doneToday = S.habits.filter(h => h.days[td]).length;
    const best = S.habits.reduce((a, h) => Math.max(a, streak(h)), 0);
    return `
      <section class="card s12">
        <div class="card-h"><h2>${I('habits')}عاداتك اليومية</h2><button class="btn sm" data-act="newHabit">${I('plus', 'sm')}عادة جديدة</button></div>
        ${S.habits.length ? `
          <div class="stats">
            <div class="stat"><span>اليوم</span><b>${doneToday} من ${S.habits.length}</b></div>
            <div class="stat"><span>أطول سلسلة</span><b>${plural(best, W.day) || 'لا شي'}</b></div>
            <div class="stat"><span>التزام الأسبوع</span><b>${Math.round(sumBy(S.habits, weekRate) / (S.habits.length * 7) * 100)}%</b></div>
          </div>
          <div class="hab-head"><span></span><div class="hab-days">${days.map(d => `<span class="${d === td ? 'now' : ''}">${d === td ? 'اليوم' : F_WD.format(pd(d))}</span>`).join('')}</div><span class="sp"></span></div>
          <div class="hab-grid">${S.habits.map(h => {
            const st = streak(h);
            return `<div class="hab">
              <div class="hab-n"><b>${esc(h.name)}</b><small><span class="streak">${I('habits')}${st ? plural(st, W.day) + ' على التوالي' : 'ابدأ السلسلة اليوم'}</span><span>${weekRate(h)} من 7 هذا الأسبوع</span></small></div>
              <div class="hab-days">${days.map(d => `<div style="display:flex;flex-direction:column;align-items:center;gap:3px"><span class="lbl">${d === td ? 'اليوم' : F_WD.format(pd(d))}</span><button class="hbtn ${h.days[d] ? 'on' : ''} ${d === td ? 'today' : ''}" data-act="habit" data-id="${h.id}" data-d="${d}" aria-pressed="${!!h.days[d]}" aria-label="${esc(h.name)}، ${dateLabel(d)}">${I('check')}</button></div>`).join('')}</div>
              <button class="icon-btn sm" data-act="editHabit" data-id="${h.id}" aria-label="تعديل ${esc(h.name)}">${I('edit', 'sm')}</button>
            </div>`;
          }).join('')}</div>` : empty('habits', 'ما عندك عادات للحين', 'العادات الصغيرة كل يوم تصنع فرق كبير. ابدأ بوحدة.', '<button class="btn primary sm" data-act="newHabit">أضف أول عادة</button>')}
      </section>`;
  };

  const notesHTML = () => {
    const q = ui.nq.trim().toLowerCase();
    const list = S.notes.filter(n => !q || n.text.toLowerCase().includes(q)).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updated || 0) - (a.updated || 0));
    if (!list.length) return q ? empty('search', 'ما لقينا شي', `ما فيه ملاحظات فيها «${esc(ui.nq.trim())}».`) : empty('notes', 'ما عندك ملاحظات', 'اكتب أفكارك، قوائمك، أو أي شي تبغى تتذكره.', '<button class="btn primary sm" data-act="newNote">ملاحظة جديدة</button>');
    return `<div class="notes">${list.map(n => {
      const lines = n.text.split('\n'), title = lines[0].trim(), body = lines.slice(1).join('\n').trim();
      return `<div class="note n-${n.color || 'none'}" data-act="editNote" data-id="${n.id}" role="button" tabindex="0"><h3>${esc(title || 'بدون عنوان')}</h3>${body ? `<p>${esc(body)}</p>` : ''}<small>${n.updated ? dateLabel(ymd(new Date(n.updated))) : ''}</small><button class="icon-btn sm ${n.pinned ? 'on' : ''}" data-act="pinNote" data-id="${n.id}" aria-pressed="${!!n.pinned}" aria-label="${n.pinned ? 'إلغاء التثبيت' : 'تثبيت'}">${I('pin', 'sm')}</button></div>`;
    }).join('')}</div>`;
  };
  R.notes = () => `
    <div class="card toolbar"><div class="search">${I('search')}<input id="nq" class="inp" type="search" placeholder="ابحث في الملاحظات" value="${esc(ui.nq)}" aria-label="بحث في الملاحظات" autocomplete="off"></div></div>
    <div id="notesList">${notesHTML()}</div>`;

  R.money = () => {
    const m = ui.month, tx = monthTx(m).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.created || 0) - (a.created || 0));
    const inc = sumBy(tx.filter(x => x.type === 'in'), x => x.amount), out = sumBy(tx.filter(x => x.type === 'out'), x => x.amount);
    const bud = Number(S.settings.budget) || 0, cur$ = esc(S.settings.currency);
    const byCat = {};
    tx.filter(x => x.type === 'out').forEach(x => { byCat[x.cat] = (byCat[x.cat] || 0) + (Number(x.amount) || 0); });
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...cats.map(c => c[1]));
    const [y, mo] = m.split('-').map(Number);
    const isNow = m === today().slice(0, 7);
    const groups = new Map();
    tx.forEach(x => { if (!groups.has(x.date)) groups.set(x.date, []); groups.get(x.date).push(x); });
    return `
      <section class="card s5">
        <div class="card-h"><div class="month-nav"><button class="icon-btn sm" data-act="month" data-v="-1" aria-label="الشهر السابق">${I('chev-r')}</button><b>${F_MONTH.format(new Date(y, mo - 1, 1))}</b><button class="icon-btn sm" data-act="month" data-v="1" aria-label="الشهر التالي" ${isNow ? 'disabled style="opacity:.3"' : ''}>${I('chev-l')}</button></div></div>
        <div class="stats">
          <div class="stat in"><span>الدخل</span><b>${num(inc)}</b></div>
          <div class="stat out"><span>المصروف</span><b>${num(out)}</b></div>
          <div class="stat"><span>الصافي</span><b>${num(inc - out)}</b></div>
        </div>
        <div class="set-row"><div><b>الميزانية الشهرية</b><small>${bud ? (out > bud ? `تجاوزتها بـ ${num(out - bud)} ${cur$}` : `باقي ${num(bud - out)} ${cur$}`) : 'حدد مبلغ تبغى ما تتجاوزه بالشهر'}</small></div><button class="btn sm ghost" data-act="setBudget">${bud ? num(bud) + ' ' + cur$ : 'تحديد'}</button></div>
        ${bud ? `<div class="meter ${out > bud ? 'over' : ''}"><i style="width:${clamp(out / bud * 100, 0, 100)}%"></i></div>` : ''}
        <h3 class="group-h" style="margin-top:18px">وين راحت فلوسك</h3>
        ${cats.length ? `<div class="bars">${cats.map(([c, v]) => `<div class="bar-r"><span>${esc(c)}</span><div class="bar-t"><i style="width:${v / mx * 100}%"></i></div><b>${num(v)}</b></div>`).join('')}</div>` : `<p style="color:var(--muted);font-size:14px">ما فيه مصاريف مسجلة في هذا الشهر.</p>`}
        <button class="btn primary block" style="margin-top:20px" data-act="newTx">${I('plus')}سجّل مصروف أو دخل</button>
      </section>
      <section class="card s7">
        <div class="card-h"><h2>${I('wallet')}العمليات</h2></div>
        ${tx.length ? [...groups.entries()].map(([d, arr]) => `<h3 class="group-h">${dateLabel(d)}${Math.abs(dayDiff(today(), d)) > 1 ? '، ' + F_SHORT.format(pd(d)) : ''}</h3><div class="list">${arr.map(x => `<div class="row click" data-act="editTx" data-id="${x.id}"><span class="em-ic" style="width:34px;height:34px;border-radius:11px;display:grid;place-items:center;background:${x.type === 'in' ? 'color-mix(in srgb,var(--personal) 15%,transparent)' : 'var(--track)'};color:${x.type === 'in' ? 'var(--personal)' : 'var(--muted)'}">${I(x.type === 'in' ? 'down' : 'up', 'sm')}</span><div class="grow"><div class="r-t">${esc(x.label || x.cat)}</div><div class="r-s">${esc(x.cat)}</div></div><span class="num ${x.type === 'in' ? 'amt-in' : 'amt-out'}">${x.type === 'in' ? '+' : '−'}${num(x.amount)}</span></div>`).join('')}</div>`).join('') : empty('wallet', 'ما فيه عمليات', 'سجّل مصاريفك أول بأول عشان تعرف وين تروح فلوسك.', '<button class="btn sm" data-act="newTx">أول عملية</button>')}
      </section>`;
  };

  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (cur === 'settings') render(); });
  R.settings = () => {
    const st = notifState(), s = S.settings;
    const status = st === 'granted' && s.notify ? '<span class="status ok">' + I('check', 'sm') + 'مفعّلة</span>' : st === 'denied' ? '<span class="status no">مقفلة من المتصفح</span>' : st === 'unsupported' ? '<span class="status wait">غير مدعومة هنا</span>' : '<span class="status wait">غير مفعّلة</span>';
    const upcoming = S.tasks.filter(t => !t.done && isDate(t.due) && t.remind >= 0 && (t.repeat !== 'none' || t.due >= today()));
    const lockOn = !!L.key;
    const shield = [
      [lockOn, 'تشفير بياناتك بالرمز (AES-256)', lockOn ? 'محد يقدر يقرأ مهامك وملاحظاتك بدون الرمز، حتى لو فتح ملفات المتصفح.' : 'يشتغل أول ما تفعّل القفل.'],
      [true, 'بياناتك ما تطلع من جهازك', 'ما فيه حسابات ولا خوادم، ولا شي ينرسل لأي جهة.'],
      [true, 'منع أي كود خارجي', 'سياسة أمان تسمح بس بملفات التطبيق نفسه، حتى الخطوط محفوظة داخله.'],
      [true, 'منع عرض التطبيق داخل مواقع ثانية', 'يحميك من صفحات تحاول تخدعك بنسخة مزيفة.'],
      [true, 'فحص الملفات المستوردة', 'أي نسخة احتياطية تنفحص حقل حقل قبل ما تدخل.']
    ];
    return `
      <section class="card s12">
        <div class="card-h"><h2>${I('shield')}الحماية والخصوصية</h2>${lockOn ? '<span class="status ok">' + I('lock', 'sm') + 'القفل مفعّل</span>' : '<span class="status wait">القفل غير مفعّل</span>'}</div>
        <div class="sec-grid">
          <div class="set-list">
            ${!canCrypto ? `<div class="callout">${I('shield', 'lg')}<p>هذا المتصفح ما يدعم التشفير هنا. افتح التطبيق من رابطه (https) في سفاري أو كروم.</p></div>` : lockOn ? `
              <div class="set-row"><div><b>القفل التلقائي</b><small>يقفل التطبيق بعد ما تتركه</small></div><select class="inp" style="width:auto;min-width:170px" id="setAutoLock" data-set="autoLock">${options([[0, 'فورًا لما تطلع منه'], [1, 'بعد دقيقة'], [5, 'بعد 5 دقائق'], [15, 'بعد 15 دقيقة'], [60, 'بعد ساعة']], s.autoLock)}</select></div>
              <div class="set-row"><div><b>رمز القفل</b><small>${L.kind === 'text' ? 'كلمة مرور' : 'رمز أرقام'}</small></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm primary" data-act="lockNow">${I('lock', 'sm')}اقفل الآن</button><button class="btn sm ghost" data-act="lockChange">تغيير الرمز</button><button class="btn sm ghost danger" data-act="lockOff">إلغاء القفل</button></div></div>
            ` : `
              <p style="font-size:14px;color:var(--muted)">حط رمز يقفل التطبيق ويشفّر كل بياناتك. بدون الرمز محد يقدر يفتحه ولا يقرأ شي منه.</p>
              <button class="btn primary" data-act="lockSetup">${I('lock')}فعّل قفل التطبيق</button>
            `}
            <hr class="sep">
            <label class="set-row switch-row"><div><b>إخفاء التفاصيل في التنبيهات</b><small>تنبيهات شاشة القفل ما تعرض اسم المهمة</small></div><input type="checkbox" class="switch" id="setPrivate" data-set="privateNotif" ${s.privateNotif ? 'checked' : ''}></label>
            ${lockOn ? `<p class="hint">${I('sparkle', 'sm')}لو نسيت الرمز ما فيه طريقة ترجع البيانات، هذا معنى التشفير. خذ نسخة احتياطية (تنحفظ مشفّرة بنفس الرمز).</p>` : ''}
          </div>
          <ul class="shield">${shield.map(([on, t, d]) => `<li class="${on ? 'on' : ''}"><span>${I(on ? 'check' : 'lock', 'sm')}</span><div><b>${t}</b><small>${d}</small></div></li>`).join('')}</ul>
        </div>
      </section>
      <section class="card s6">
        <div class="card-h"><h2>${I('bell')}التنبيهات على جوالك</h2>${status}</div>
        <div class="set-list">
          <p style="font-size:14px;color:var(--muted)">يوصلك تنبيه وقت تذكير كل مهمة، وملخص الصباح، وتنبيه بالليل لو باقي شي ما خلصته، وتنبيه لما يخلص مؤقت التركيز.</p>
          <div class="set-row"><div><b>تشغيل التنبيهات</b><small>${st === 'granted' && s.notify ? 'كل شي جاهز.' : 'لازم تسمح للموقع يرسل تنبيهات.'}</small></div>${st === 'granted' && s.notify ? `<button class="btn sm ghost" data-act="testNotify">${I('bell', 'sm')}جرّب تنبيه</button>` : `<button class="btn sm primary" data-act="enableNotify">تفعيل</button>`}</div>
          <hr class="sep">
          <div class="set-row"><div><b>ملخص الصباح</b><small>كم مهمة عندك اليوم</small></div><input class="inp inline-time" type="time" id="setDigest" data-set="digest" value="${esc(s.digest)}"></div>
          <div class="set-row"><div><b>تذكير آخر اليوم</b><small>لو باقي مهام أو عادات ما سجلتها</small></div><input class="inp inline-time" type="time" id="setEvening" data-set="evening" value="${esc(s.evening)}"></div>
          <hr class="sep">
          ${isIOS ? `<div><b style="font-size:15px">في الآيفون</b><ol class="steps" style="margin-top:6px"><li>افتح منجز من <b>سفاري</b>.</li><li>اضغط زر <b>المشاركة</b> ثم <b>إضافة إلى الشاشة الرئيسية</b>.</li><li>افتح منجز من أيقونته، واضغط <b>تفعيل</b> هنا.</li></ol><p class="hint" style="margin-top:8px">${I('phone', 'sm')}${standalone() ? 'أنت فاتحه من الشاشة الرئيسية، ممتاز.' : 'الآيفون يرسل التنبيهات بس للتطبيقات المضافة للشاشة الرئيسية (iOS 16.4 أو أحدث).'}</p></div>` : `<div><b style="font-size:15px">في الأندرويد والكمبيوتر</b><ol class="steps" style="margin-top:6px"><li>افتح منجز من <b>كروم</b> أو <b>إيدج</b>.</li><li>اضغط <b>تثبيت التطبيق</b>${installEvt ? ' من الزر تحت' : ' من قائمة المتصفح'} عشان يصير له أيقونة.</li><li>اضغط <b>تفعيل</b> واسمح بالتنبيهات.</li></ol></div>`}
          ${installEvt ? `<button class="btn primary" data-act="install">${I('download')}ثبّت منجز على جهازك</button>` : ''}
          <p class="hint">${I('sparkle', 'sm')}التنبيهات توصل والتطبيق مفتوح أو في الخلفية. عشان توصلك حتى لو قفلته تمامًا، أضف التذكيرات لتقويم جوالك من تحت.</p>
        </div>
      </section>
      <section class="card s6">
        <div class="card-h"><h2>${I('calendar')}تقويم جوالك</h2></div>
        <div class="set-list">
          <p style="font-size:14px;color:var(--muted)">أضمن طريقة: ننزّل لك ملف فيه كل مهامك اللي لها تذكير ومواعيدك المهمة، تفتحه ويضيفها تقويم جوالك بتنبيهاتها. توصلك حتى لو الجوال مقفل ومنجز مسكّر.</p>
          <div class="set-row"><div><b>${plural(upcoming.length, W.task) || 'ولا مهمة'} بتذكير، و${plural(S.countdowns.filter(c => dayDiff(today(), c.date) >= 0).length, ['موعد واحد', 'موعدان', 'مواعيد', 'موعدًا']) || 'ولا موعد'}</b><small>تقدر تضيف مهمة وحدة من شاشة تعديلها</small></div><button class="btn sm primary" data-act="icsAll">${I('download', 'sm')}أضف للتقويم</button></div>
        </div>
        <hr class="sep" style="margin:18px 0">
        <div class="card-h"><h2>${I('sun')}المظهر</h2></div>
        <div class="seg full">${[['auto', 'حسب الجهاز'], ['light', 'نهاري'], ['dark', 'ليلي']].map(([v, l]) => `<button class="${s.theme === v ? 'on' : ''}" data-act="theme" data-v="${v}">${l}</button>`).join('')}</div>
        <hr class="sep" style="margin:18px 0">
        <div class="set-list">
          <label class="field"><span>اسمك (للترحيب)</span><input id="setName" data-set="name" maxlength="30" value="${esc(s.name)}" placeholder="اكتب اسمك" autocomplete="given-name"></label>
          <label class="field"><span>العملة</span><input id="setCur" data-set="currency" maxlength="10" value="${esc(s.currency)}"></label>
        </div>
      </section>
      <section class="card s12">
        <div class="card-h"><h2>${I('settings')}بياناتك</h2></div>
        <div class="set-list">
          <p style="font-size:14px;color:var(--muted)">كل بياناتك محفوظة في جهازك أنت بس، ما تنرسل لأي مكان. خذ نسخة احتياطية بين فترة وفترة، وتقدر ترجعها على أي جهاز.</p>
          <div class="set-row"><div><b>نسخة احتياطية</b><small>${L.key ? 'ملف مشفّر بنفس رمز القفل' : 'ملف فيه كل مهامك وسجلك وعاداتك وملاحظاتك (غير مشفّر، احفظه في مكان آمن)'}</small></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm ghost" data-act="backup">${I('download', 'sm')}تنزيل</button><label class="btn sm ghost" for="importFile">${I('upload', 'sm')}استرجاع</label><input type="file" id="importFile" accept="application/json,.json" hidden></div></div>
          ${S.examples ? `<div class="set-row"><div><b>البيانات التجريبية</b><small>امسح الأمثلة وخل بياناتك بس</small></div><button class="btn sm ghost" data-act="clearExamples">امسح الأمثلة</button></div>` : ''}
          <div class="set-row"><div><b>مسح كل شي</b><small>يحذف كل البيانات من هذا الجهاز</small></div><button class="btn sm ghost danger" data-act="wipe">${I('trash', 'sm')}مسح الكل</button></div>
        </div>
      </section>`;
  };

  const toneOptions = val => `<optgroup label="نغمات التطبيق">${BUILTIN_TONES.map(([v, l]) => `<option value="${v}" ${v === val ? 'selected' : ''}>${l}</option>`).join('')}</optgroup>${myTones.length ? `<optgroup label="نغماتك">${myTones.map(t => `<option value="${t.id}" ${t.id === val ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</optgroup>` : ''}<option value="none" ${val === 'none' ? 'selected' : ''}>بدون صوت</option>`;

  /* ================= forms (modal) ================= */
  let modalSubmit = null, modalDelete = null, lastFocus = null;
  const openModal = (title, body, onSubmit, onDelete, focus = true) => {
    const m = $('#modal');
    $('#mTitle').textContent = title;
    $('#mBody').innerHTML = body;
    modalSubmit = onSubmit; modalDelete = onDelete || null;
    lastFocus = document.activeElement;
    m.hidden = false;
    document.body.classList.add('locked');
    const card = $('.modal-card', m); card.scrollTop = 0;
    if (focus && matchMedia('(hover: hover)').matches) { const f = $('#mBody input:not([type=radio]):not([type=hidden]):not([type=file]), #mBody textarea'); if (f) f.focus(); }
    else $('.modal-h .icon-btn', m).focus({ preventScroll: true });
  };
  const closeModal = () => {
    const m = $('#modal'); if (m.hidden) return;
    m.hidden = true; $('#mBody').innerHTML = '';
    document.body.classList.remove('locked');
    modalSubmit = modalDelete = null;
    if (lastFocus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  };
  const bad = (form, name, msg) => {
    const el = form.elements[name]; if (!el) return false;
    const f = el.closest('.field'); if (f) { f.classList.remove('bad'); void f.offsetWidth; f.classList.add('bad'); let e = $('.err', f); if (!e) { e = document.createElement('small'); e.className = 'err'; f.appendChild(e); } e.textContent = msg; }
    el.focus();
    return false;
  };
  const actions = (del, extra = '') => `<div class="m-actions">${del ? `<button type="button" class="btn ghost danger sm" data-act="mDelete">${I('trash', 'sm')}حذف</button>` : ''}${extra}<span class="grow"></span><button type="button" class="btn ghost" data-act="closeModal">إلغاء</button><button type="submit" class="btn primary">حفظ</button></div>`;

  const taskModal = t => {
    const edit = !!t;
    const v = t || { title: '', cat: ui.tc !== 'all' ? ui.tc : ui.qcat, prio: 1, due: cur === 'tasks' && ui.tf === 'upcoming' ? addDays(today(), 1) : cur === 'tasks' && ui.tf === 'nodate' ? '' : today(), time: '', remind: -1, repeat: 'none', notes: '' };
    openModal(edit ? 'تعديل المهمة' : 'مهمة جديدة', `<form id="mform" data-form="modal" novalidate autocomplete="off">
      <label class="field"><span>المهمة</span><input name="title" maxlength="140" value="${esc(v.title)}" placeholder="مثال: مراجعة الفصل الثالث"></label>
      <div class="field"><span>التصنيف</span>${seg('cat', CAT_OPTS, v.cat, 'full')}</div>
      <div class="field"><span>الأولوية</span>${seg('prio', PRIO_OPTS, String(v.prio || 1), 'full')}</div>
      <div class="row2"><label class="field"><span>التاريخ</span><input type="date" name="due" value="${esc(v.due || '')}"></label><label class="field"><span>الوقت (اختياري)</span><input type="time" name="time" value="${esc(v.time || '')}"></label></div>
      <div class="row2"><label class="field"><span>التذكير</span><select name="remind">${options(REMINDS, v.remind ?? -1)}</select></label><label class="field"><span>التكرار</span><select name="repeat">${options(REPEATS, v.repeat || 'none')}</select></label></div>
      <p class="hint">${I('bell', 'sm')}${notifOn() ? 'لو ما حددت وقت، نذكّرك الساعة 9 الصبح في يومها.' : 'التنبيهات غير مفعّلة. فعّلها من الإعدادات، أو أضف المهمة لتقويم جوالك بعد الحفظ.'}</p>
      <label class="field"><span>ملاحظات</span><textarea name="notes" rows="3" maxlength="2000" placeholder="تفاصيل، روابط، أي شي يساعدك">${esc(v.notes || '')}</textarea></label>
      ${actions(edit, edit && isDate(v.due) ? `<button type="button" class="btn ghost sm" data-act="icsOne" data-id="${v.id}">${I('calendar', 'sm')}للتقويم</button>` : '')}
    </form>`, (fd, form) => {
      const title = String(fd.get('title') || '').trim();
      if (!title) return bad(form, 'title', 'اكتب اسم المهمة');
      let due = String(fd.get('due') || ''); const time = String(fd.get('time') || '');
      const remind = Number(fd.get('remind')), repeat = String(fd.get('repeat') || 'none');
      if (due && !isDate(due)) return bad(form, 'due', 'التاريخ غير صحيح');
      if ((remind >= 0 || repeat !== 'none' || isTime(time)) && !due) due = today();
      const data = { title, cat: CATS[fd.get('cat')] ? String(fd.get('cat')) : 'personal', prio: clamp(Number(fd.get('prio')) || 1, 1, 3), due, time: isTime(time) ? time : '', remind: isFinite(remind) ? remind : -1, repeat, notes: String(fd.get('notes') || '').trim() };
      if (edit) {
        const before = remindAt(t);
        Object.assign(t, data);
        const after = remindAt(t);
        if (after !== before) t.notified = after != null && after <= Date.now();
        toast('تم حفظ التعديل');
      } else {
        const n = { id: uid(), ...data, done: false, created: Date.now() };
        const at = remindAt(n); n.notified = at != null && at <= Date.now();
        S.tasks.push(n);
        toast(data.remind >= 0 && !n.notified ? `أُضيفت، وبنذكّرك ${dateLabel(ymd(new Date(at)))} الساعة ${F_TIME.format(new Date(at))}` : 'أُضيفت المهمة');
      }
      save(); render();
    }, edit ? () => delTask(t.id) : null, !edit);
  };
  const delTask = id => {
    const t = findIn('tasks', id); if (!t) return;
    const snap = snapshot();
    S.tasks = S.tasks.filter(x => x.id !== id);
    save(); render(); toast(`حُذفت «${t.title}»`, snap);
  };

  const logModal = l => {
    const edit = !!l, v = l || { text: '', cat: ui.qcat, mins: '', date: today() };
    openModal(edit ? 'تعديل التسجيل' : 'سجّل عمل أنجزته', `<form id="mform" data-form="modal" novalidate autocomplete="off">
      <label class="field"><span>وش أنجزت؟</span><input name="text" maxlength="200" value="${esc(v.text)}" placeholder="مثال: خلصت تقرير المبيعات"></label>
      <div class="field"><span>التصنيف</span>${seg('cat', CAT_OPTS, v.cat, 'full')}</div>
      <div class="row2"><label class="field"><span>المدة بالدقائق</span><input name="mins" inputmode="numeric" value="${esc(v.mins)}" placeholder="مثال: 45"></label><label class="field"><span>التاريخ</span><input type="date" name="date" value="${esc(v.date)}" max="${today()}"></label></div>
      <div class="presets">${[15, 30, 45, 60, 90, 120].map(m => `<button type="button" class="btn sm ghost" data-act="preset" data-v="${m}">${fmtMins(m)}</button>`).join('')}</div>
      ${actions(edit)}
    </form>`, (fd, form) => {
      const text = String(fd.get('text') || '').trim();
      if (!text) return bad(form, 'text', 'اكتب وش أنجزت');
      const raw = String(fd.get('mins') || '').trim(), mins = raw ? toNum(raw) : 0;
      if (raw && (!isFinite(mins) || mins < 0 || mins > 1440)) return bad(form, 'mins', 'اكتب رقم بين 0 و 1440');
      let date = String(fd.get('date') || ''); if (!isDate(date)) date = today();
      const data = { text, cat: CATS[fd.get('cat')] ? String(fd.get('cat')) : 'personal', mins: Math.round(mins), date };
      if (edit) Object.assign(l, data); else S.logs.push({ id: uid(), ...data, created: Date.now() });
      save(); render(); toast(edit ? 'تم الحفظ' : 'انضاف للسجل');
    }, edit ? () => { const snap = snapshot(); S.logs = S.logs.filter(x => x.id !== l.id); save(); render(); toast('حُذف التسجيل', snap); } : null, !edit);
  };

  const habitModal = h => {
    const edit = !!h;
    openModal(edit ? 'تعديل العادة' : 'عادة جديدة', `<form id="mform" data-form="modal" novalidate autocomplete="off">
      <label class="field"><span>اسم العادة</span><input name="name" maxlength="60" value="${esc(h ? h.name : '')}" placeholder="مثال: قراءة 10 صفحات"></label>
      ${edit ? '' : `<div class="presets">${['شرب 8 أكواب ماء', 'قراءة 10 صفحات', 'رياضة 30 دقيقة', 'نوم قبل 12', 'مراجعة الدروس', 'بدون جوال قبل النوم'].map(n => `<button type="button" class="btn sm ghost" data-act="presetName" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>`}
      ${actions(edit)}
    </form>`, (fd, form) => {
      const name = String(fd.get('name') || '').trim();
      if (!name) return bad(form, 'name', 'اكتب اسم العادة');
      if (edit) h.name = name; else S.habits.push({ id: uid(), name, days: {}, created: Date.now() });
      save(); render(); toast(edit ? 'تم الحفظ' : 'انضافت العادة. سجلها كل يوم بضغطة.');
    }, edit ? () => { const snap = snapshot(); S.habits = S.habits.filter(x => x.id !== h.id); save(); render(); toast('حُذفت العادة', snap); } : null, !edit);
  };

  const countdownModal = () => {
    openModal('موعد مهم جديد', `<form id="mform" data-form="modal" novalidate autocomplete="off">
      <label class="field"><span>وش الموعد؟</span><input name="title" maxlength="80" placeholder="مثال: اختبار الإحصاء النهائي"></label>
      <label class="field"><span>التاريخ</span><input type="date" name="date" min="${today()}" value="${addDays(today(), 7)}"></label>
      <div class="field"><span>التصنيف</span>${seg('cat', CAT_OPTS, 'study', 'full')}</div>
      <p class="hint">${I('bell', 'sm')}بنذكّرك قبلها بيوم الساعة 9 الصبح، وفي يومها الساعة 7.</p>
      ${actions(false)}
    </form>`, (fd, form) => {
      const title = String(fd.get('title') || '').trim();
      if (!title) return bad(form, 'title', 'اكتب اسم الموعد');
      const date = String(fd.get('date') || '');
      if (!isDate(date)) return bad(form, 'date', 'اختر التاريخ');
      if (date < today()) return bad(form, 'date', 'اختر تاريخ اليوم أو بعده');
      S.countdowns.push({ id: uid(), title, date, cat: CATS[fd.get('cat')] ? String(fd.get('cat')) : 'study', created: Date.now() });
      save(); render(); toast(`باقي ${dayDiff(today(), date) === 0 ? 'أقل من يوم' : plural(dayDiff(today(), date), W.day)} على «${title}»`);
    });
  };

  const noteModal = n => {
    const edit = !!n;
    openModal(edit ? 'تعديل الملاحظة' : 'ملاحظة جديدة', `<form id="mform" data-form="modal" novalidate autocomplete="off">
      <label class="field"><span>الملاحظة (أول سطر هو العنوان)</span><textarea name="text" rows="8" maxlength="5000" placeholder="العنوان&#10;وبعدها التفاصيل">${esc(n ? n.text : '')}</textarea></label>
      <div class="field"><span>اللون</span><div class="colors">${NOTE_COLORS.map(([v, l]) => `<label class="n-${v}" title="${l}"><input type="radio" name="color" value="${v}" ${(n ? n.color || 'none' : 'none') === v ? 'checked' : ''} aria-label="${l}"><span></span></label>`).join('')}</div></div>
      ${actions(edit)}
    </form>`, (fd, form) => {
      const text = String(fd.get('text') || '').replace(/\s+$/, '');
      if (!text.trim()) return bad(form, 'text', 'اكتب شي في الملاحظة');
      const color = NOTE_COLORS.some(c => c[0] === fd.get('color')) ? String(fd.get('color')) : 'none';
      if (edit) Object.assign(n, { text, color, updated: Date.now() });
      else S.notes.push({ id: uid(), text, color, pinned: false, updated: Date.now() });
      save(); render(); toast(edit ? 'تم الحفظ' : 'انحفظت الملاحظة');
    }, edit ? () => { const snap = snapshot(); S.notes = S.notes.filter(x => x.id !== n.id); save(); render(); toast('حُذفت الملاحظة', snap); } : null, !edit);
  };

  const txModal = x => {
    const edit = !!x, v = x || { type: 'out', amount: '', label: '', cat: MONEY_CATS[0], date: today() };
    openModal(edit ? 'تعديل العملية' : 'عملية جديدة', `<form id="mform" data-form="modal" novalidate autocomplete="off">
      <div class="field"><span>النوع</span>${seg('type', [['out', 'مصروف'], ['in', 'دخل']], v.type, 'full')}</div>
      <div class="row2"><label class="field"><span>المبلغ (${esc(S.settings.currency)})</span><input name="amount" inputmode="decimal" value="${esc(v.amount)}" placeholder="0"></label><label class="field"><span>التاريخ</span><input type="date" name="date" value="${esc(v.date)}"></label></div>
      <label class="field"><span>الوصف (اختياري)</span><input name="label" maxlength="80" value="${esc(v.label)}" placeholder="مثال: غداء مع الشباب"></label>
      <label class="field"><span>التصنيف</span><select name="cat">${options(MONEY_CATS.map(c => [c, c]), v.cat)}</select></label>
      ${actions(edit)}
    </form>`, (fd, form) => {
      const amount = toNum(fd.get('amount'));
      if (!isFinite(amount) || amount <= 0) return bad(form, 'amount', 'اكتب مبلغ صحيح أكبر من صفر');
      if (amount > 1e9) return bad(form, 'amount', 'المبلغ كبير جدًا');
      let date = String(fd.get('date') || ''); if (!isDate(date)) date = today();
      const data = { type: fd.get('type') === 'in' ? 'in' : 'out', amount: Math.round(amount * 100) / 100, label: String(fd.get('label') || '').trim(), cat: MONEY_CATS.includes(fd.get('cat')) ? String(fd.get('cat')) : 'أخرى', date };
      if (edit) Object.assign(x, data); else S.money.push({ id: uid(), ...data, created: Date.now() });
      ui.month = date.slice(0, 7);
      save(); render(); toast(edit ? 'تم الحفظ' : 'انسجلت العملية');
    }, edit ? () => { const snap = snapshot(); S.money = S.money.filter(y => y.id !== x.id); save(); render(); toast('حُذفت العملية', snap); } : null, !edit);
  };

  const budgetModal = () => {
    openModal('الميزانية الشهرية', `<form id="mform" data-form="modal" novalidate autocomplete="off">
      <label class="field"><span>المبلغ اللي ما تبغى تتجاوزه بالشهر (${esc(S.settings.currency)})</span><input name="budget" inputmode="decimal" value="${S.settings.budget || ''}" placeholder="مثال: 3000"></label>
      <p class="hint">${I('sparkle', 'sm')}خله فاضي أو صفر عشان تلغي الميزانية.</p>
      ${actions(false)}
    </form>`, (fd, form) => {
      const raw = String(fd.get('budget') || '').trim(), b = raw ? toNum(raw) : 0;
      if (!isFinite(b) || b < 0) return bad(form, 'budget', 'اكتب رقم صحيح');
      S.settings.budget = Math.round(b * 100) / 100;
      save(); render(); toast(b ? 'انحفظت الميزانية' : 'ألغيت الميزانية');
    });
  };

  /* ================= timer ================= */
  /* ================= alarm tones =================
     Built-in tones are synthesised with Web Audio (no files). The user's own tones are audio files they pick
     from the phone (Files app); they are decoded in the page and kept in IndexedDB on this device only. */
  const toneDB = (() => {
    let p = null;
    const open = () => p || (p = new Promise((res, rej) => {
      if (!window.indexedDB) { rej(new Error('no-idb')); return; }
      const r = indexedDB.open('munjez-tones', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('tones', { keyPath: 'id' });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const run = (mode, fn) => open().then(db => new Promise((res, rej) => {
      const tx = db.transaction('tones', mode), req = fn(tx.objectStore('tones'));
      tx.oncomplete = () => res(req ? req.result : undefined); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    }));
    return { all: () => run('readonly', st => st.getAll()), get: id => run('readonly', st => st.get(id)), put: o => run('readwrite', st => st.put(o)), del: id => run('readwrite', st => st.delete(id)), clear: () => run('readwrite', st => st.clear()) };
  })();
  let myTones = []; // [{id, name, size}]
  const toneBuffers = new Map();
  const loadMyTones = () => toneDB.all().then(list => {
    myTones = (list || []).filter(t => t && /^c_[A-Za-z0-9]{4,40}$/.test(t.id)).map(t => ({ id: t.id, name: txt(t.name, 40) || 'نغمة', size: Number(t.size) || 0, created: Number(t.created) || 0 })).sort((a, b) => a.created - b.created);
    if (booted && !L.locked && cur === 'study') render();
  }).catch(() => { myTones = []; });
  const toneName = id => id === 'none' ? 'بدون صوت' : (BUILTIN_TONES.find(t => t[0] === id) || [])[1] || (myTones.find(t => t.id === id) || {}).name || 'أجراس';

  let AC = null, master = null;
  const audio = () => {
    if (!AC) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      try { AC = new C(); master = AC.createGain(); master.connect(AC.destination); } catch (e) { AC = null; return null; }
    }
    const vol = Number(S.settings.alarmVol); master.gain.value = isFinite(vol) ? clamp(vol, 0, 1) : 0.8;
    return AC;
  };
  // iPhone only lets a page make sound after a tap, so every tap on the timer "unlocks" audio for later.
  const unlockAudio = () => {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* plays even on silent */ }
    const c = audio(); if (!c) return;
    if (c.state !== 'running') c.resume().catch(() => {});
    try { const b = c.createBuffer(1, 1, 22050), src = c.createBufferSource(); src.buffer = b; src.connect(master); src.start(0); } catch (e) { /* ignore */ }
  };
  const note = (c, out, t, freq, dur, type = 'sine', peak = 0.5, attack = 0.008) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  };
  // one phrase of each built-in tone; returns its length in seconds
  const PHRASES = {
    chime: (c, o, t) => { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => { note(c, o, t + i * 0.16, f, 1.4, 'sine', 0.32); note(c, o, t + i * 0.16, f * 2.01, 0.6, 'sine', 0.06); }); return 1.9; },
    marimba: (c, o, t) => { [[784, 0], [988, 0.14], [1175, 0.28], [988, 0.42], [1319, 0.62]].forEach(([f, d]) => { note(c, o, t + d, f, 0.45, 'triangle', 0.42, 0.004); note(c, o, t + d, f * 4, 0.12, 'sine', 0.05, 0.002); }); return 1.5; },
    bell: (c, o, t) => { [[1, 0.36], [2.76, 0.12], [5.4, 0.05], [8.93, 0.02]].forEach(([m, a]) => note(c, o, t, 523.25 * m, 2.6 / Math.sqrt(m), 'sine', a, 0.005)); return 2.6; },
    pulse: (c, o, t) => { [0, 0.18, 0.62, 0.8].forEach(d => note(c, o, t + d, 880, 0.12, 'square', 0.12, 0.004)); return 1.5; },
    classic: (c, o, t) => { for (let i = 0; i < 4; i++) note(c, o, t + i * 0.13, 1000, 0.08, 'square', 0.13, 0.003); return 1.0; },
    rise: (c, o, t) => { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => note(c, o, t + i * 0.22, f, 0.9, 'sine', 0.18 + i * 0.05, 0.06)); return 2.2; }
  };
  const getBuffer = async id => {
    if (toneBuffers.has(id)) return toneBuffers.get(id);
    const rec = await toneDB.get(id); if (!rec || !rec.data) throw new Error('missing');
    const c = audio(); if (!c) throw new Error('no-audio');
    const buf = await new Promise((res, rej) => { const pr = c.decodeAudioData(rec.data.slice(0), res, rej); if (pr && pr.catch) pr.catch(rej); });
    toneBuffers.set(id, buf); return buf;
  };
  let ringing = null; // { stop }
  const stopTone = () => { if (ringing) { const r = ringing; ringing = null; r.stop(); } };
  // plays a tone; loop=true repeats it until stopped or maxMs
  const playTone = async (id, { loop = false, maxMs = 30000 } = {}) => {
    stopTone();
    if (id === 'none') return false;
    const c = audio(); if (!c) return false;
    if (c.state !== 'running') { try { await c.resume(); } catch (e) { /* ignore */ } }
    const bus = c.createGain(); bus.connect(master);
    let alive = true, timer = null, src = null;
    const handle = { stop: () => { alive = false; clearTimeout(timer); try { if (src) src.stop(); } catch (e) { /* ignore */ } const t = c.currentTime; try { bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + 0.08); } catch (e) { /* ignore */ } setTimeout(() => { try { bus.disconnect(); } catch (e) { /* ignore */ } }, 200); paintRinging(); } };
    ringing = handle;
    const endAt = Date.now() + maxMs;
    if (PHRASES[id]) {
      const go = () => {
        if (!alive) return;
        const len = PHRASES[id](c, bus, c.currentTime + 0.03);
        if (loop && Date.now() + len * 1000 < endAt) timer = setTimeout(go, len * 1000 + 450);
        else timer = setTimeout(() => { if (ringing === handle) { ringing = null; paintRinging(); } }, len * 1000 + 100);
      };
      go();
    } else {
      try {
        const buf = await getBuffer(id);
        if (!alive) return false;
        src = c.createBufferSource(); src.buffer = buf; src.loop = loop; src.connect(bus); src.start();
        const stopAfter = loop ? maxMs : Math.min(maxMs, buf.duration * 1000);
        timer = setTimeout(() => { if (ringing === handle) handle.stop(); }, stopAfter);
      } catch (e) {
        if (ringing === handle) ringing = null;
        return playTone('chime', { loop, maxMs });
      }
    }
    paintRinging();
    return true;
  };
  const paintRinging = () => {
    document.querySelectorAll('[data-act=tonePreview]').forEach(b => { const on = !!ringing && b.dataset.playing === '1'; if (!ringing) b.dataset.playing = ''; b.innerHTML = (ringing && b.dataset.playing === '1') ? I('pause', 'sm') + 'إيقاف' : I('play', 'sm') + 'اسمع'; b.classList.toggle('on', on); });
    if (!ringing && !$('#alarm').hidden && $('#alarm').dataset.sound === '1') { $('#alarm').dataset.sound = ''; const s = $('#alarmStop'); if (s) s.textContent = 'تمام'; }
  };
  const showAlarm = (wasFocus) => {
    const a = $('#alarm');
    $('#alarmTitle').textContent = wasFocus ? 'خلص وقت التركيز' : 'خلصت الاستراحة';
    $('#alarmSub').textContent = wasFocus ? `أحسنت! خذ استراحة ${S.settings.brk} ${S.settings.brk > 10 || S.settings.brk < 3 ? 'دقيقة' : 'دقائق'}.` : 'جاهز للجلسة الجاية؟';
    $('#alarmNext').textContent = wasFocus ? 'ابدأ الاستراحة' : 'ابدأ التركيز';
    $('#alarmStop').textContent = 'إيقاف المنبه';
    a.dataset.sound = '1'; a.hidden = false;
    $('#alarmStop').focus({ preventScroll: true });
  };
  const hideAlarm = () => { stopTone(); $('#alarm').hidden = true; };
  $('#alarmStop').addEventListener('click', hideAlarm);
  $('#alarmNext').addEventListener('click', () => { hideAlarm(); unlockAudio(); T.full = durOf(T.mode); tStart(); });
  const ringAlarm = wasFocus => {
    showAlarm(wasFocus);
    playTone(wasFocus ? S.settings.toneFocus : S.settings.toneBreak, { loop: true, maxMs: 30000 }).then(ok => { if (!ok) { $('#alarm').dataset.sound = ''; $('#alarmStop').textContent = 'تمام'; } });
  };
  const addToneFile = async file => {
    if (!file) return;
    if (!/^audio\//.test(file.type) && !/\.(m4r|m4a|mp3|wav|aac|caf|aif|aiff|ogg|opus|flac)$/i.test(file.name)) { toast('اختر ملف صوت (مثل m4r أو m4a أو mp3)'); return; }
    if (file.size > 8 * 1024 * 1024) { toast('النغمة كبيرة. اختر ملف أصغر من 8 ميجا'); return; }
    if (myTones.length >= 12) { toast('وصلت للحد (12 نغمة). احذف وحدة وأضف غيرها'); return; }
    const c = audio(); if (!c) { toast('هذا المتصفح ما يدعم تشغيل الأصوات'); return; }
    try {
      const data = await file.arrayBuffer();
      const buf = await new Promise((res, rej) => { const pr = c.decodeAudioData(data.slice(0), res, rej); if (pr && pr.catch) pr.catch(rej); });
      const id = 'c_' + uid().replace(/[^A-Za-z0-9]/g, '');
      const name = txt(file.name.replace(/\.[^.]+$/, ''), 40).trim() || 'نغمتي';
      await toneDB.put({ id, name, size: file.size, type: file.type, data, created: Date.now() });
      toneBuffers.set(id, buf);
      await loadMyTones();
      if (S.settings.toneFocus === 'chime' || !myTones.some(t => t.id === S.settings.toneFocus)) S.settings.toneFocus = id;
      save(); render();
      toast(`انضافت «${name}» وصارت نغمة نهاية التركيز`);
    } catch (e) { toast('ما قدرنا نشغّل هذا الملف. جرّب ملف m4a أو mp3'); }
  };

  let T = { mode: 'focus', running: false, endAt: 0, left: 25 * 60, subject: '' };
  try { const t = JSON.parse(localStorage.getItem(TKEY)); if (t && typeof t === 'object') T = Object.assign(T, t); } catch (e) { /* ignore */ }
  const durOf = m => (m === 'break' ? S.settings.brk : S.settings.focus) * 60;
  if (!isFinite(T.left) || T.left < 0) T.left = durOf(T.mode);
  const saveT = () => { try { localStorage.setItem(TKEY, JSON.stringify(T)); } catch (e) { /* ignore */ } };
  const tLeft = () => T.running ? Math.max(0, Math.ceil((T.endAt - Date.now()) / 1000)) : T.left;
  const mmss = s => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  const tStart = () => { if (T.running) return; if (T.left <= 0) T.left = durOf(T.mode); T.endAt = Date.now() + T.left * 1000; T.running = true; saveT(); paintTimer(); };
  const tPause = () => { if (!T.running) return; T.left = tLeft(); T.running = false; saveT(); paintTimer(); };
  const tReset = () => { T.running = false; T.left = durOf(T.mode); saveT(); paintTimer(); };
  const tMode = m => { if (m !== 'focus' && m !== 'break') return; T.mode = m; T.running = false; T.left = durOf(m); saveT(); if (cur === 'study') render(); else paintTimer(); };
  const tDone = () => {
    const wasFocus = T.mode === 'focus';
    const fresh = Date.now() - (Number(T.endAt) || 0) < 90000;
    const mins = Math.round((Number(T.full) || durOf('focus')) / 60);
    T.running = false;
    if (wasFocus) {
      S.sessions.push({ id: uid(), date: today(), mins: mins || S.settings.focus, subject: T.subject || '', at: Date.now() });
      save();
      notify('خلصت جلسة التركيز', `أحسنت! خذ استراحة ${S.settings.brk} دقائق.`, 'timer');
      toast('خلصت جلسة التركيز. خذ استراحة.');
      T.mode = 'break';
    } else {
      notify('انتهت الاستراحة', 'يلا نرجع للتركيز؟', 'timer');
      toast('انتهت الاستراحة.');
      T.mode = 'focus';
    }
    T.left = durOf(T.mode); T.full = T.left;
    saveT();
    if (booted && !L.locked && (cur === 'study' || cur === 'home')) render(); else paintTimer();
    if (fresh && booted) ringAlarm(wasFocus);
  };
  const baseTitle = 'منجز';
  const paintTimer = () => {
    const left = tLeft();
    const full = T.running ? (Number(T.full) || durOf(T.mode)) : durOf(T.mode);
    const tt = $('#tTime'); if (tt) tt.textContent = mmss(left);
    const lb = $('#tLabel'); if (lb) lb.textContent = T.mode === 'focus' ? (T.running ? 'ركّز، أنت قدها' : 'جلسة تركيز') : (T.running ? 'استرح شوي' : 'استراحة');
    const pr = $('#tBox .pr');
    if (pr) { const c = Number(pr.getAttribute('stroke-dasharray')); const p = full ? clamp(left / full, 0, 1) : 0; pr.setAttribute('stroke-dashoffset', (c * (1 - p)).toFixed(2)); pr.setAttribute('stroke-opacity', p > 0 ? '1' : '0'); }
    const box = $('#tBox'); if (box) box.classList.toggle('brk', T.mode === 'break');
    const tg = $('#tToggle'); if (tg) tg.innerHTML = T.running ? I('pause') + 'إيقاف مؤقت' : I('play') + (left < durOf(T.mode) && left > 0 ? 'كمّل' : 'ابدأ');
    const mb = $('#tMiniBtn'); if (mb) mb.innerHTML = T.running ? I('pause') + `إيقاف مؤقت (${mmss(left)})` : I('play') + 'ابدأ جلسة تركيز';
    const fb = $('#tmFocus'), bb = $('#tmBreak'); if (fb && bb) { fb.classList.toggle('on', T.mode === 'focus'); bb.classList.toggle('on', T.mode === 'break'); }
    const pill = $('#timerPill');
    if (pill) { const show = T.running && cur !== 'study'; pill.hidden = !show; if (show) pill.innerHTML = I('clock', 'sm') + `<span dir="ltr">${mmss(left)}</span>`; }
    document.title = T.running ? `${mmss(left)} · ${T.mode === 'focus' ? 'تركيز' : 'استراحة'}` : baseTitle;
  };
  const tick = () => { if (T.running && tLeft() <= 0) tDone(); else if (T.running) paintTimer(); };
  setInterval(tick, 250);

  /* ================= toasts ================= */
  const toast = (msg, undoSnap) => {
    const box = $('#toasts'); if (!box) return;
    while (box.children.length > 2) box.firstChild.remove();
    const el = document.createElement('div');
    el.className = 'toast'; el.setAttribute('role', 'status');
    el.innerHTML = `<p></p>${undoSnap ? '<button type="button">تراجع</button>' : ''}`;
    el.firstChild.textContent = msg;
    let gone = false;
    const kill = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => el.remove(), 220); };
    if (undoSnap) el.querySelector('button').addEventListener('click', () => { kill(); restore(undoSnap); toast('تم التراجع'); });
    box.appendChild(el);
    setTimeout(kill, undoSnap ? 6000 : 3800);
  };

  /* ================= chrome & routing ================= */
  const SUBS = {
    tasks: () => { const n = S.tasks.filter(t => !t.done).length; return n ? `${plural(n, W.task)} مفتوحة` : 'كل مهامك منجزة'; },
    log: () => 'سجّل اللي أنجزته وشوف وقتك وين يروح',
    study: () => 'مؤقت تركيز، جلساتك، واختباراتك القادمة',
    habits: () => 'خطوة صغيرة كل يوم',
    notes: () => S.notes.length ? plural(S.notes.length, ['ملاحظة واحدة', 'ملاحظتان', 'ملاحظات', 'ملاحظة']) : 'أفكارك وقوائمك في مكان واحد',
    money: () => 'تابع دخلك ومصاريفك',
    settings: () => 'التنبيهات، المظهر، وبياناتك'
  };
  const ADD = {
    home: ['مهمة جديدة', () => taskModal()], tasks: ['مهمة جديدة', () => taskModal()], log: ['تسجيل جديد', () => logModal()],
    study: ['موعد جديد', () => countdownModal()], habits: ['عادة جديدة', () => habitModal()], notes: ['ملاحظة جديدة', () => noteModal()], money: ['عملية جديدة', () => txModal()]
  };
  const paintChrome = () => {
    const late = S.tasks.filter(isOverdue).length;
    const navItem = (k, cls) => `<a class="${cls} ${cur === k ? 'on' : ''}" href="#${k}" ${cur === k ? 'aria-current="page"' : ''}>${I(VIEWS[k].i)}<span>${cls === 'tab-a' && VIEWS[k].s ? VIEWS[k].s : VIEWS[k].t}</span>${k === 'tasks' && late && cls === 'nav-a' ? `<span class="badge red">${late}</span>` : ''}${k === 'tasks' && late && cls === 'tab-a' ? '<span class="dot"></span>' : ''}</a>`;
    $('#sideNav').innerHTML = Object.keys(VIEWS).map(k => navItem(k, 'nav-a')).join('');
    $('#tabbar').innerHTML = TABS.map(k => navItem(k, 'tab-a')).join('') + `<button class="tab-a ${MORE.includes(cur) ? 'on' : ''}" data-act="openSheet" aria-haspopup="dialog">${I('more')}<span>${MORE.includes(cur) ? VIEWS[cur].t.split(' ')[0] : 'المزيد'}</span></button>`;
    $('#sideFoot').innerHTML = notifOn() ? `<div class="side-note">${I('bell', 'sm')}<span>التنبيهات شغّالة. بنذكّرك بكل شي في وقته.</span></div>` : `<div class="side-note">${I('bell-off', 'sm')}<span>التنبيهات مطفية. <a class="link" href="#settings">فعّلها</a> عشان ما يفوتك شي.</span></div>`;
    $('#viewTitle').textContent = cur === 'home' ? `${greeting()}${S.settings.name ? '، ' + S.settings.name : ''}` : VIEWS[cur].t;
    $('#viewSub').textContent = cur === 'home' ? 'هذا ملخص يومك' : (SUBS[cur] ? SUBS[cur]() : '');
    const dark = document.documentElement.dataset.theme === 'dark';
    $('#themeBtn').innerHTML = I(dark ? 'sun' : 'moon');
    $('#themeBtn').setAttribute('aria-label', dark ? 'الوضع النهاري' : 'الوضع الليلي');
    $('#bellBtn').innerHTML = I(notifOn() ? 'bell' : 'bell-off');
    $('#bellBtn').classList.toggle('on', notifOn());
    $('#lockTopBtn').hidden = !L.key;
    const add = ADD[cur]; const ab = $('#addBtn');
    ab.hidden = !add;
    if (add) { ab.innerHTML = I('plus') + `<span class="lbl">${add[0]}</span>`; ab.setAttribute('aria-label', add[0]); }
    paintTimer();
  };
  const render = () => {
    const v = $('#view');
    const a = document.activeElement;
    let keep = null;
    if (a && a.id && v.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'file') keep = { id: a.id, val: a.value, s: a.selectionStart, e: a.selectionEnd };
    v.innerHTML = (R[cur] || R.home)();
    v.dataset.view = cur;
    paintChrome();
    if (keep) {
      const el = document.getElementById(keep.id);
      if (el) { el.value = keep.val; try { el.focus({ preventScroll: true }); el.setSelectionRange(keep.s, keep.e); } catch (e) { /* ignore */ } }
    }
  };
  const route = () => {
    if (!booted) return;
    const h = location.hash.replace('#', '');
    const next = VIEWS[h] ? h : 'home';
    const changed = next !== cur;
    cur = next;
    closeSheet();
    if ($('#modal') && !$('#modal').hidden) closeModal();
    render();
    if (changed) window.scrollTo(0, 0);
  };
  const openSheet = () => {
    $('#sheetCard').innerHTML = MORE.map(k => `<a href="#${k}" class="${cur === k ? 'on' : ''}">${I(VIEWS[k].i)}${VIEWS[k].t}</a>`).join('');
    $('#sheet').hidden = false;
    const f = $('#sheetCard a'); if (f) f.focus({ preventScroll: true });
  };
  const closeSheet = () => { const s = $('#sheet'); if (s) s.hidden = true; };

  const applyTheme = () => {
    const t = S.settings.theme;
    const dark = t === 'dark' || (t !== 'light' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#07080b' : '#f2f1ee';
  };
  if (window.matchMedia) { const mq = matchMedia('(prefers-color-scheme: dark)'); const on = () => { if (S.settings.theme === 'auto') { applyTheme(); paintChrome(); } }; mq.addEventListener ? mq.addEventListener('change', on) : mq.addListener(on); }

  /* ================= actions ================= */
  const A = {
    add: () => { const a = ADD[cur]; if (a) a[1](); },
    closeModal, openSheet, closeSheet,
    mDelete: () => { const d = modalDelete; closeModal(); if (d) d(); },
    toggleTask: el => {
      const t = findIn('tasks', el.dataset.id); if (!t) return;
      const snap = snapshot();
      t.done = !t.done; t.doneAt = t.done ? Date.now() : null;
      let msg = t.done ? 'أحسنت! تم الإنجاز' : 'رجعت للمهام المفتوحة';
      if (t.done && t.repeat && t.repeat !== 'none' && isDate(t.due) && !t.spawned) {
        let nd = nextDue(t.due, t.repeat); let guard = 0;
        while (nd < today() && guard++ < 400) nd = nextDue(nd, t.repeat);
        const n = { ...t, id: uid(), done: false, doneAt: null, due: nd, created: Date.now(), spawned: undefined };
        delete n.spawned;
        const at = remindAt(n); n.notified = at != null && at <= Date.now();
        t.spawned = n.id;
        S.tasks.push(n);
        msg = `أحسنت! وانحطت المرة الجاية ${dateLabel(nd)}`;
      }
      save(); render(); toast(msg, snap);
    },
    editTask: el => { const t = findIn('tasks', el.dataset.id); if (t) taskModal(t); },
    delTask: el => delTask(el.dataset.id),
    tf: el => { ui.tf = el.dataset.v; render(); },
    tc: el => { ui.tc = el.dataset.v; if (ui.tc !== 'all') ui.qcat = ui.tc; render(); },
    habit: el => {
      const h = findIn('habits', el.dataset.id), d = el.dataset.d; if (!h || !isDate(d)) return;
      if (h.days[d]) delete h.days[d]; else h.days[d] = true;
      save(); render();
      if (h.days[d] && d === today()) { const st = streak(h); if (st > 1) toast(`«${h.name}» ${plural(st, W.day)} على التوالي. استمر!`); }
    },
    newHabit: () => habitModal(),
    editHabit: el => { const h = findIn('habits', el.dataset.id); if (h) habitModal(h); },
    newLog: () => logModal(),
    editLog: el => { const l = findIn('logs', el.dataset.id); if (l) logModal(l); },
    newCountdown: () => countdownModal(),
    delCountdown: el => { const c = findIn('countdowns', el.dataset.id); if (!c) return; const snap = snapshot(); S.countdowns = S.countdowns.filter(x => x.id !== c.id); save(); render(); toast(`حُذف «${c.title}»`, snap); },
    delSession: el => { const snap = snapshot(); S.sessions = S.sessions.filter(x => x.id !== el.dataset.id); save(); render(); toast('حُذفت الجلسة', snap); },
    newNote: () => noteModal(),
    editNote: (el, e) => { if (e && e.target.closest('[data-act="pinNote"]')) return; const n = findIn('notes', el.dataset.id); if (n) noteModal(n); },
    pinNote: el => { const n = findIn('notes', el.dataset.id); if (!n) return; n.pinned = !n.pinned; save(); render(); toast(n.pinned ? 'ثبّتناها فوق' : 'ألغينا التثبيت'); },
    newTx: () => txModal(),
    editTx: el => { const x = findIn('money', el.dataset.id); if (x) txModal(x); },
    setBudget: () => budgetModal(),
    month: el => {
      const [y, m] = ui.month.split('-').map(Number), d = new Date(y, m - 1 + Number(el.dataset.v), 1), nm = ymd(d).slice(0, 7);
      if (nm > today().slice(0, 7)) return;
      ui.month = nm; render();
    },
    preset: el => { const f = $('#mform'); if (f && f.elements.mins) f.elements.mins.value = el.dataset.v; },
    presetName: el => { const f = $('#mform'); if (f && f.elements.name) { f.elements.name.value = el.dataset.v; f.elements.name.focus(); } },
    tToggle: () => { unlockAudio(); if (T.running) tPause(); else { T.full = T.left > 0 && T.left < durOf(T.mode) ? (Number(T.full) || durOf(T.mode)) : durOf(T.mode); tStart(); } },
    tReset: () => { tReset(); T.full = durOf(T.mode); saveT(); },
    tMode: el => tMode(el.dataset.v),
    enableNotify: () => enableNotify(),
    testNotify: async () => { const ok = await notify('هذا تنبيه تجريبي', 'كذا بيوصلك التذكير لما يجي وقت مهمتك.', 'test'); toast(ok ? 'أرسلنا تنبيه تجريبي' : 'ما قدرنا نرسل التنبيه. تأكد إنه مسموح في إعدادات الجوال.'); },
    goNotify: () => { if (notifOn()) { location.hash = '#settings'; } else enableNotify(); },
    themeToggle: () => { S.settings.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme(); render(); },
    theme: el => { S.settings.theme = el.dataset.v; save(); applyTheme(); render(); },
    icsOne: el => { const t = findIn('tasks', el.dataset.id); if (!t) return; if (download(`munjez-${t.id}.ics`, buildICS([t]), 'text/calendar;charset=utf-8')) toast('افتح الملف وبيضيفها تقويم جوالك مع التنبيه'); },
    icsAll: () => {
      const tasks = S.tasks.filter(t => !t.done && isDate(t.due) && t.remind >= 0 && (t.repeat !== 'none' || t.due >= today()));
      const cds = S.countdowns.filter(c => dayDiff(today(), c.date) >= 0);
      if (!tasks.length && !cds.length) { toast('ما فيه مهام بتذكير أو مواعيد قادمة للحين'); return; }
      if (download('munjez-reminders.ics', buildICS(tasks, cds), 'text/calendar;charset=utf-8')) toast('افتح الملف وبتنضاف كلها لتقويمك');
    },
    backup: async () => {
      let text = JSON.stringify(S, null, 2);
      if (L.key) { try { text = JSON.stringify(await seal(L.key, L.salt, L.iter, L.kind, JSON.stringify(S))); } catch (e) { toast('تعذّر تشفير النسخة الاحتياطية'); return; } }
      if (download(`munjez-backup-${today()}.json`, text, 'application/json')) toast(L.key ? 'نزّلنا نسخة احتياطية مشفّرة' : 'نزّلنا النسخة الاحتياطية');
    },
    tonePreview: el => {
      if (ringing && el.dataset.playing === '1') { stopTone(); return; }
      unlockAudio();
      document.querySelectorAll('[data-act=tonePreview]').forEach(b => { b.dataset.playing = ''; });
      el.dataset.playing = '1';
      playTone(S.settings[el.dataset.k], { loop: false, maxMs: 6000 }).then(ok => { if (!ok) { el.dataset.playing = ''; toast(S.settings[el.dataset.k] === 'none' ? 'اخترت بدون صوت' : 'ما قدرنا نشغّل الصوت'); } paintRinging(); });
    },
    toneDel: async el => {
      const id = el.dataset.id, t = myTones.find(x => x.id === id); if (!t) return;
      if (el.dataset.armed !== '1') { el.dataset.armed = '1'; el.classList.add('armed'); toast(`اضغط مرة ثانية عشان تحذف «${t.name}»`); setTimeout(() => { el.dataset.armed = ''; el.classList.remove('armed'); }, 3500); return; }
      stopTone();
      try { await toneDB.del(id); } catch (e) { /* ignore */ }
      toneBuffers.delete(id);
      if (S.settings.toneFocus === id) S.settings.toneFocus = 'chime';
      if (S.settings.toneBreak === id) S.settings.toneBreak = 'marimba';
      save(); await loadMyTones(); render(); toast(`حُذفت «${t.name}»`);
    },
    lockSetup: () => lockModal('setup'),
    lockChange: () => lockModal('change'),
    lockOff: () => lockModal('off'),
    lockNow: () => lockNow(),
    pinKind: el => { const f = $('#mform'); if (!f) return; ['pin', 'pin2'].forEach(n => { if (f.elements[n]) f.elements[n].inputMode = el.dataset.v === 'num' ? 'numeric' : 'text'; }); },
    install: async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { /* ignore */ } installEvt = null; render(); },
    clearExamples: () => {
      const snap = snapshot();
      ['tasks', 'logs', 'habits', 'sessions', 'countdowns', 'notes', 'money'].forEach(k => { S[k] = S[k].filter(x => !x.ex); });
      if (S.settings.exBudget) { S.settings.budget = 0; delete S.settings.exBudget; }
      S.examples = false; save(); render(); toast('مسحنا الأمثلة. يومك صار لك.', snap);
    },
    wipe: el => {
      if (el.dataset.armed !== '1') { el.dataset.armed = '1'; el.innerHTML = I('trash', 'sm') + 'متأكد؟ اضغط مرة ثانية'; setTimeout(() => { if (document.contains(el)) { el.dataset.armed = ''; el.innerHTML = I('trash', 'sm') + 'مسح الكل'; } }, 4000); return; }
      const snap = snapshot(); const theme = S.settings.theme;
      S = defaults(); S.seeded = true; S.settings.theme = theme;
      L.key = null; L.salt = null; paintChrome();
      toneDB.clear().catch(() => {}); toneBuffers.clear(); myTones = [];
      T = { mode: 'focus', running: false, endAt: 0, left: durOf('focus'), subject: '' }; saveT();
      save(); render(); toast('انمسحت كل البيانات', snap);
    }
  };

  document.addEventListener('click', e => {
    if (e.target.closest('#sheetCard a')) closeSheet();
    const el = e.target.closest('[data-act]');
    if (el && !el.disabled) { const f = A[el.dataset.act]; if (f) { e.preventDefault(); f(el, e); } return; }
    const tfLink = e.target.closest('a[data-tf]');
    if (tfLink) ui.tf = tfLink.dataset.tf;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#alarm').hidden) { hideAlarm(); return; }
    if (e.key === 'Escape') { if (!$('#modal').hidden) { closeModal(); return; } if (!$('#sheet').hidden) { closeSheet(); return; } }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.note[data-act]')) { e.preventDefault(); A.editNote(e.target, e); return; }
    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
    if (typing || e.metaKey || e.ctrlKey || e.altKey || !$('#modal').hidden) return;
    if (e.key === 'n' || e.key === 'ى' || e.key === 'N') { e.preventDefault(); A.add(); }
    if (e.key === '/' && cur === 'tasks') { e.preventDefault(); const q = $('#tq'); if (q) q.focus(); }
  });
  document.addEventListener('submit', e => {
    const form = e.target; e.preventDefault();
    if (form.dataset.form === 'modal') {
      if (!modalSubmit) return;
      const r = modalSubmit(new FormData(form), form);
      if (r !== false) closeModal();
    } else if (form.dataset.form === 'quick') {
      const inp = form.elements.title, title = inp.value.trim();
      if (!title) { inp.focus(); return; }
      const cat = form.elements.qcat ? (Array.from(form.querySelectorAll('input[name=qcat]')).find(r => r.checked) || {}).value || ui.qcat : (ui.tc !== 'all' ? ui.tc : ui.qcat);
      let due = today();
      if (cur === 'tasks' && ui.tf === 'upcoming') due = addDays(today(), 1);
      if (cur === 'tasks' && ui.tf === 'nodate') due = '';
      S.tasks.push({ id: uid(), title: title.slice(0, 140), cat: CATS[cat] ? cat : 'personal', prio: 1, due, time: '', remind: -1, repeat: 'none', notes: '', done: false, created: Date.now(), notified: false });
      inp.value = '';
      save(); render();
      const again = $('#qa'); if (again && matchMedia('(hover: hover)').matches) again.focus();
      toast(`أُضيفت${due ? ' لـ' + dateLabel(due) : ''}. اضغط عليها لو تبغى وقت أو تذكير.`);
    }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'tq') { ui.q = t.value; const l = $('#taskList'); if (l) l.innerHTML = taskListHTML(); }
    else if (t.id === 'nq') { ui.nq = t.value; const l = $('#notesList'); if (l) l.innerHTML = notesHTML(); }
    else if (t.id === 'tSubject') { T.subject = t.value.slice(0, 60); saveT(); }
    else if (t.id === 'alarmVol') { S.settings.alarmVol = clamp(Number(t.value) || 0, 0, 1); if (master) master.gain.value = S.settings.alarmVol; save(); }
    else if (t.closest && t.closest('.field.bad')) t.closest('.field.bad').classList.remove('bad');
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'qcat') { ui.qcat = t.value; return; }
    if (t.dataset && t.dataset.tone) {
      const k = t.dataset.tone; S.settings[k] = okTone(t.value, k === 'toneFocus' ? 'chime' : 'marimba'); save();
      unlockAudio(); const b = t.closest('.tone-row').querySelector('[data-act=tonePreview]');
      document.querySelectorAll('[data-act=tonePreview]').forEach(x => { x.dataset.playing = ''; }); b.dataset.playing = '1';
      playTone(S.settings[k], { loop: false, maxMs: 6000 }).then(() => paintRinging());
      return;
    }
    if (t.id === 'toneFile') { const f = t.files && t.files[0]; t.value = ''; unlockAudio(); addToneFile(f); return; }
    if (t.name === 'kind' && t.closest('#mform')) { A.pinKind({ dataset: { v: t.value } }); return; }
    if (t.dataset && t.dataset.set) {
      const k = t.dataset.set; let v = t.value;
      if (k === 'privateNotif') { S.settings.privateNotif = !!t.checked; save(); toast(t.checked ? 'التنبيهات بتطلع بدون تفاصيل' : 'التنبيهات بتعرض اسم المهمة'); return; }
      if (k === 'autoLock') { S.settings.autoLock = [0, 1, 5, 15, 60].includes(Number(v)) ? Number(v) : 5; save(); toast('انحفظ'); return; }
      if (k === 'digest' || k === 'evening') { if (v && !isTime(v)) return; S.settings[k] = v; if (v && nowMin() >= toMin(v)) S.settings[k === 'digest' ? 'lastDigest' : 'lastEvening'] = today(); }
      else if (k === 'name') S.settings.name = v.trim().slice(0, 30);
      else if (k === 'currency') S.settings.currency = v.trim().slice(0, 10) || 'ريال';
      save(); paintChrome(); toast('انحفظ');
      return;
    }
    if (t.dataset && t.dataset.pomo) {
      const k = t.dataset.pomo, n = Math.round(toNum(t.value));
      const val = isFinite(n) ? clamp(n, 1, 180) : (k === 'focus' ? 25 : 5);
      S.settings[k] = val; t.value = val; save();
      if (!T.running && ((k === 'focus' && T.mode === 'focus') || (k === 'brk' && T.mode === 'break'))) { T.left = durOf(T.mode); T.full = T.left; saveT(); }
      paintTimer();
      return;
    }
    if (t.id === 'importFile' && t.files && t.files[0]) {
      const file = t.files[0];
      if (file.size > 10 * 1024 * 1024) { toast('الملف كبير جدًا'); t.value = ''; return; }
      const r = new FileReader();
      r.onload = () => {
        t.value = '';
        let data;
        try { data = JSON.parse(r.result); } catch (err) { toast('هذا الملف مو نسخة احتياطية من منجز'); return; }
        const apply = obj => {
          if (!obj || typeof obj !== 'object' || !Array.isArray(obj.tasks)) { toast('هذا الملف مو نسخة احتياطية من منجز'); return; }
          const snap = snapshot();
          S = normalize(obj); S.seeded = true;
          save(); applyTheme(); render(); toast('رجّعنا بياناتك من النسخة الاحتياطية', snap);
        };
        if (!isSealed(data)) { apply(data); return; }
        if (!canCrypto) { toast('هذا المتصفح ما يقدر يفك تشفير الملف'); return; }
        openModal('نسخة احتياطية مشفّرة', `<form id="mform" data-form="modal" novalidate autocomplete="off">
          <p class="hint">${I('lock', 'sm')}هذي النسخة مشفّرة. اكتب الرمز اللي كان مستخدم وقت ما نزّلتها.</p>
          <label class="field"><span>الرمز</span><input name="pin" type="password" inputmode="${data.kind === 'text' ? 'text' : 'numeric'}" autocomplete="off" maxlength="64"></label>
          ${actions(false)}
        </form>`, (fd, form) => {
          const btn = form.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'جاري فك التشفير…';
          (async () => {
            try { const key = await deriveKey(String(fd.get('pin') || ''), b64d(data.salt), blobIter(data)); const obj = await unseal(key, data); closeModal(); apply(obj); }
            catch (err) { btn.disabled = false; btn.textContent = 'حفظ'; bad(form, 'pin', 'الرمز غلط'); }
          })();
          return false;
        });
      };
      r.onerror = () => { toast('ما قدرنا نقرأ الملف'); t.value = ''; };
      r.readAsText(file);
    }
  });
  window.addEventListener('hashchange', route);
  let hiddenAt = 0, lastActive = Date.now();
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => document.addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); if (L.key && !L.locked && S.settings.autoLock === 0) lockNow(); return; }
    if (L.key && !L.locked && hiddenAt && Date.now() - hiddenAt >= S.settings.autoLock * 60000) lockNow();
    hiddenAt = 0; lastActive = Date.now();
    checkReminders(); tick(); if (cur === 'home' && booted && !L.locked) render();
  });
  setInterval(() => { if (L.key && !L.locked && S.settings.autoLock > 0 && document.visibilityState === 'visible' && Date.now() - lastActive >= S.settings.autoLock * 60000) lockNow(); }, 10000);
  window.addEventListener('storage', async e => {
    if (e.key !== KEY || !booted || !e.newValue) return;
    try {
      const raw = JSON.parse(e.newValue);
      if (isSealed(raw)) {
        if (!L.key) { L.salt = b64d(raw.salt); L.iter = blobIter(raw); L.kind = raw.kind === 'text' ? 'text' : 'num'; L.needKey = true; showLock(); return; }
        try { S = normalize(await unseal(L.key, raw)); } catch (err) { L.key = null; L.needKey = true; showLock(); return; }
      } else { L.key = null; S = normalize(raw); }
      applyTheme(); if (!L.locked) render();
    } catch (err) { /* ignore */ }
  });

  /* ================= lock screen ================= */
  const GUARD_FREE = 5;
  const guardGet = () => { try { const g = JSON.parse(localStorage.getItem(GKEY)); return g && typeof g === 'object' ? { f: nIn(g.f, 0, 1e6, 0), u: nIn(g.u, 0, 1e15, 0) } : { f: 0, u: 0 }; } catch (e) { return { f: 0, u: 0 }; } };
  const guardSet = g => { try { localStorage.setItem(GKEY, JSON.stringify(g)); } catch (e) { /* ignore */ } };
  const waitText = ms => { const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.ceil(s / 60)} د` : `${s} ث`; };
  let guardTimer = null;
  const paintGuard = () => {
    const g = guardGet(), err = $('#lockErr'), btn = $('#lockBtn'), left = g.u - Date.now();
    clearTimeout(guardTimer);
    if (left > 0) {
      err.textContent = `محاولات كثيرة غلط. جرّب بعد ${waitText(left)}.`;
      btn.disabled = true; $('#lockPin').disabled = true;
      guardTimer = setTimeout(paintGuard, 1000);
    } else {
      btn.disabled = false; $('#lockPin').disabled = false;
      if (err.dataset.cooldown === '1') { err.textContent = ''; err.dataset.cooldown = ''; }
    }
    if (left > 0) err.dataset.cooldown = '1';
  };
  const setInert = on => ['.app', '#tabbar', '#toasts', '#modal', '#sheet'].forEach(sel => { const el = $(sel); if (el) { el.inert = on; if (on) el.setAttribute('aria-hidden', 'true'); else el.removeAttribute('aria-hidden'); } });
  const showLock = () => {
    L.locked = true;
    closeModal(); closeSheet();
    const lk = $('#lock');
    lk.hidden = false; setInert(true); document.body.classList.add('is-locked');
    const pin = $('#lockPin'); pin.value = ''; pin.inputMode = L.kind === 'text' ? 'text' : 'numeric';
    $('#lockErr').textContent = ''; $('#lockForgotBox').hidden = true; $('#lockWipe').dataset.armed = ''; $('#lockWipe').textContent = 'امسح كل البيانات وابدأ من جديد';
    paintGuard();
    if (matchMedia('(hover: hover)').matches) setTimeout(() => { if (!pin.disabled) pin.focus(); }, 50);
  };
  const hideLock = () => { L.locked = false; $('#lock').hidden = true; setInert(false); document.body.classList.remove('is-locked'); lastActive = Date.now(); };
  const lockNow = () => { if (!L.key || L.locked) return; showLock(); };
  $('#lockForm').addEventListener('submit', async e => {
    e.preventDefault();
    const g = guardGet(); if (g.u > Date.now()) { paintGuard(); return; }
    const pinEl = $('#lockPin'), pin = pinEl.value, btn = $('#lockBtn'), err = $('#lockErr');
    if (!pin) { pinEl.focus(); return; }
    btn.disabled = true; btn.textContent = 'جاري التحقق…'; err.textContent = '';
    try {
      await saveChain;
      const raw = readRaw();
      let data;
      if (isSealed(raw)) {
        const salt = b64d(raw.salt), iter = blobIter(raw);
        const key = await deriveKey(pin, salt, iter);
        data = await unseal(key, raw);
        Object.assign(L, { key, salt, iter, kind: raw.kind === 'text' ? 'text' : 'num', needKey: false });
      } else { data = raw; L.needKey = false; }
      guardSet({ f: 0, u: 0 });
      S = normalize(data);
      hideLock();
      if (!booted) start(); else { applyTheme(); render(); }
    } catch (ex) {
      g.f += 1;
      if (g.f >= GUARD_FREE) g.u = Date.now() + Math.min(15 * 60000, 30000 * 2 ** (g.f - GUARD_FREE));
      guardSet(g);
      pinEl.value = '';
      err.textContent = g.f < GUARD_FREE ? `الرمز غلط. باقي لك ${GUARD_FREE - g.f} ${GUARD_FREE - g.f > 2 ? 'محاولات' : GUARD_FREE - g.f === 2 ? 'محاولتين' : 'محاولة'} قبل الانتظار.` : '';
      pinEl.closest('.lock-card').classList.remove('shake'); void pinEl.offsetWidth; pinEl.closest('.lock-card').classList.add('shake');
      paintGuard();
      if (!pinEl.disabled) pinEl.focus();
    } finally { btn.textContent = 'فتح'; if (guardGet().u <= Date.now()) btn.disabled = false; }
  });
  $('#lockForgot').addEventListener('click', () => { $('#lockForgotBox').hidden = !$('#lockForgotBox').hidden; });
  $('#lockWipe').addEventListener('click', e => {
    const b = e.currentTarget;
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'متأكد؟ كل شي بينمسح. اضغط مرة ثانية'; return; }
    try { [KEY, TKEY, GKEY, THEME_KEY].forEach(k => localStorage.removeItem(k)); } catch (ex) { /* ignore */ }
    try { indexedDB.deleteDatabase('munjez-tones'); } catch (ex) { /* ignore */ }
    location.reload();
  });

  /* ================= lock code: set, change, remove ================= */
  const pinRules = (kind, pin) => {
    const p = pinNorm(pin);
    if (kind === 'num') { if (!/^\d{4,12}$/.test(p)) return 'الرمز لازم يكون من 4 إلى 12 رقم'; if (/^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p)) return 'الرمز سهل مرة، اختر أرقام ما تمشي بالترتيب'; }
    else if (p.length < 6 || p.length > 64) return 'كلمة المرور لازم تكون 6 أحرف على الأقل';
    return '';
  };
  const lockModal = mode => {
    if (!canCrypto) { toast('هذا المتصفح ما يدعم التشفير هنا'); return; }
    const title = { setup: 'قفل التطبيق', change: 'تغيير الرمز', off: 'إلغاء القفل' }[mode];
    const cur = mode !== 'setup' ? `<label class="field"><span>الرمز الحالي</span><input name="old" type="password" inputmode="${L.kind === 'text' ? 'text' : 'numeric'}" autocomplete="current-password" maxlength="64"></label>` : '';
    const fresh = mode !== 'off' ? `
      <div class="field"><span>نوع الرمز</span><div class="seg full" role="radiogroup"><label><input type="radio" name="kind" value="num" ${L.kind !== 'text' ? 'checked' : ''}><span>أرقام</span></label><label><input type="radio" name="kind" value="text" ${L.kind === 'text' ? 'checked' : ''}><span>كلمة مرور</span></label></div></div>
      <label class="field"><span>${mode === 'change' ? 'الرمز الجديد' : 'الرمز'}</span><input name="pin" type="password" inputmode="${L.kind === 'text' ? 'text' : 'numeric'}" autocomplete="new-password" maxlength="64"></label>
      <label class="field"><span>أكّد الرمز</span><input name="pin2" type="password" inputmode="${L.kind === 'text' ? 'text' : 'numeric'}" autocomplete="new-password" maxlength="64"></label>
      <p class="hint">${I('shield', 'sm')}الأفضل 6 أرقام أو أكثر. لو نسيت الرمز ما فيه طريقة ترجع البيانات.</p>` : `<p class="hint">${I('lock', 'sm')}بعد الإلغاء بتنحفظ بياناتك بدون تشفير في هذا الجهاز.</p>`;
    openModal(title, `<form id="mform" data-form="modal" novalidate autocomplete="off">${cur}${fresh}${actions(false)}</form>`, (fd, form) => {
      const kind = fd.get('kind') === 'text' ? 'text' : 'num', pin = String(fd.get('pin') || ''), pin2 = String(fd.get('pin2') || ''), old = String(fd.get('old') || '');
      if (mode !== 'setup' && !old) return bad(form, 'old', 'اكتب الرمز الحالي');
      if (mode !== 'off') {
        const msg = pinRules(kind, pin); if (msg) return bad(form, 'pin', msg);
        if (pinNorm(pin) !== pinNorm(pin2)) return bad(form, 'pin2', 'الرمزين مو متطابقين');
      }
      const btn = form.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = mode === 'off' ? 'جاري التحقق…' : 'جاري التشفير…';
      (async () => {
        try {
          if (mode !== 'setup') {
            await saveChain;
            const raw = readRaw();
            if (!isSealed(raw)) throw new Error('state');
            try { await unseal(await deriveKey(old, b64d(raw.salt), blobIter(raw)), raw); }
            catch (ex) { btn.disabled = false; btn.textContent = 'حفظ'; bad(form, 'old', 'الرمز الحالي غلط'); return; }
          }
          if (mode === 'off') { L.key = null; L.salt = null; }
          else {
            const salt = crypto.getRandomValues(new Uint8Array(16));
            const key = await deriveKey(pin, salt, KDF_ITER);
            Object.assign(L, { key, salt, iter: KDF_ITER, kind });
            if (mode === 'setup') S.settings.privateNotif = true;
          }
          save(); await saveChain;
          closeModal(); render();
          toast(mode === 'setup' ? 'تفعّل القفل وتشفّرت بياناتك' : mode === 'change' ? 'تغيّر الرمز' : 'ألغينا القفل');
        } catch (ex) { btn.disabled = false; btn.textContent = 'حفظ'; toast('صار خطأ، جرّب مرة ثانية'); }
      })();
      return false;
    });
  };

  /* ================= first run examples ================= */
  const seed = () => {
    const td = today(), d = n => addDays(td, n), now = Date.now();
    const task = (title, cat, prio, due, time, remind, repeat, done) => {
      const t = { id: uid(), title, cat, prio, due, time, remind, repeat, notes: '', done: !!done, doneAt: done ? now : null, created: now, ex: true };
      const at = remindAt(t); t.notified = at != null && at <= now;
      return t;
    };
    S.tasks = [
      task('مراجعة الفصل الثالث من الإحصاء', 'study', 3, td, '19:00', 30, 'none'),
      task('تسليم تقرير المشروع للمدير', 'work', 2, td, '13:00', 60, 'none', true),
      task('الرد على إيميلات العملاء', 'work', 1, td, '', -1, 'none'),
      task('المشي 30 دقيقة', 'personal', 1, td, '', -1, 'daily'),
      task('شراء مقاضي البيت', 'personal', 1, d(-1), '', -1, 'none'),
      task('حجز موعد الأسنان', 'personal', 2, d(1), '10:00', 1440, 'none'),
      task('حل واجب الرياضيات', 'study', 2, d(2), '21:00', 60, 'none'),
      task('تجهيز عرض اجتماع الأحد', 'work', 2, d(4), '09:00', 180, 'none')
    ];
    S.tasks[0].notes = 'التركيز على التوزيع الطبيعي والانحراف المعياري';
    const hab = (name, pattern) => { const h = { id: uid(), name, days: {}, created: now, ex: true }; pattern.forEach((on, i) => { if (on) h.days[d(-i - 1)] = true; }); return h; };
    S.habits = [
      hab('شرب 8 أكواب ماء', [1, 1, 1, 0, 1, 1, 1, 1]),
      hab('قراءة 10 صفحات', [1, 1, 0, 1, 1, 0, 1]),
      hab('رياضة 30 دقيقة', [0, 1, 0, 1, 0, 1])
    ];
    S.habits[0].days[td] = true;
    const log = (text, cat, mins, day) => ({ id: uid(), text, cat, mins, date: d(day), created: now + day, ex: true });
    S.logs = [
      log('اجتماع الفريق الأسبوعي', 'work', 45, 0), log('مذاكرة الفصل الثاني', 'study', 90, 0),
      log('تصميم عرض المشروع', 'work', 120, -1), log('ترتيب الغرفة', 'personal', 30, -1),
      log('حل تمارين الإحصاء', 'study', 60, -2), log('كتابة تقرير المبيعات', 'work', 150, -3),
      log('قراءة كتاب', 'personal', 40, -3), log('مراجعة محاضرة الاقتصاد', 'study', 45, -4),
      log('مكالمة مع عميل جديد', 'work', 30, -5), log('تمرين في النادي', 'personal', 60, -5), log('تلخيص الفصل الأول', 'study', 75, -6)
    ];
    S.sessions = [
      { id: uid(), date: td, mins: 25, subject: 'إحصاء', at: now - 3 * 3600e3, ex: true },
      { id: uid(), date: td, mins: 25, subject: 'إحصاء', at: now - 2.4 * 3600e3, ex: true },
      { id: uid(), date: d(-1), mins: 25, subject: 'اقتصاد', at: now - 26 * 3600e3, ex: true }
    ];
    S.countdowns = [
      { id: uid(), title: 'اختبار الإحصاء النهائي', date: d(12), cat: 'study', ex: true },
      { id: uid(), title: 'تسليم مشروع التخرج', date: d(30), cat: 'work', ex: true },
      { id: uid(), title: 'سفر العائلة', date: d(20), cat: 'personal', ex: true }
    ];
    S.notes = [
      { id: uid(), text: 'أفكار للمشروع\n- لوحة متابعة للمبيعات\n- تقرير شهري تلقائي\n- استبيان رضا العملاء', color: 'yellow', pinned: true, updated: now, ex: true },
      { id: uid(), text: 'كتب أبغى أقرأها\nالعادات الذرية\nقوة التركيز\nفكر تصبح غنيًا', color: 'blue', pinned: false, updated: now - 864e5, ex: true },
      { id: uid(), text: 'أسئلة للدكتور\nهل الاختبار يشمل الفصل الخامس؟\nموعد الساعات المكتبية', color: 'green', pinned: false, updated: now - 2 * 864e5, ex: true }
    ];
    const m0 = td.slice(0, 8), dom = new Date().getDate();
    const tx = (type, amount, label, cat, day) => ({ id: uid(), type, amount, label, cat, date: Math.max(1, dom + day) === dom + day ? d(day) : m0 + '01', created: now + day, ex: true });
    S.money = [
      tx('in', 8000, 'الراتب', 'راتب ودخل', 1 - dom),
      tx('out', 18, 'قهوة الصباح', 'أكل وقهوة', 0), tx('out', 45, 'غداء', 'أكل وقهوة', 0),
      tx('out', 30, 'بنزين', 'مواصلات', -1), tx('out', 250, 'فاتورة الجوال والنت', 'فواتير', -3),
      tx('out', 320, 'ملابس', 'تسوق', -5), tx('out', 120, 'كتب ومذكرات', 'دراسة', -6), tx('out', 85, 'سينما', 'ترفيه', -8)
    ];
    S.settings.budget = 3000; S.settings.exBudget = true;
    S.seeded = true; S.examples = true;
    save();
  };
  /* ================= boot ================= */
  const start = () => {
    if (booted) return;
    booted = true;
    loadMyTones();
    if (!S.seeded) seed();
    applyTheme();
    route();
    checkReminders();
    setInterval(checkReminders, 20000);
    if (T.running) tick();
  };
  if (sealedAtBoot) {
    L.salt = b64d(sealedAtBoot.salt); L.iter = blobIter(sealedAtBoot); L.kind = sealedAtBoot.kind === 'text' ? 'text' : 'num';
    if (!canCrypto) { $('#lockErr').textContent = 'هذا المتصفح ما يدعم فك التشفير. افتح التطبيق من رابطه في سفاري أو كروم.'; }
    showLock();
  } else start();
}
