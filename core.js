'use strict';
/* Cuaderno de entreno · núcleo: estado, almacenamiento por perfil, utilidades, dominio y gráficos. Datos en IndexedDB (copia en localStorage), sin servidor. */
const APP_VERSION = '3.0.0';
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- valores por defecto ---------- */
const ORIGINAL_ROUTINE = {
  name: 'Upper / lower de recomposición',
  order: ['D1', 'D4', 'D3', 'D2'],
  days: {
    D1: { name: 'Upper · tensión', ex: [
      { n: 'Pronated Lat Pulldown', s: 3, lo: 6, hi: 8, rir: '1-2', rest: 180 },
      { n: 'Technogym Chest Press', s: 3, lo: 6, hi: 8, rir: '1-2', rest: 180 },
      { n: 'Bilateral Cable Rows', s: 3, lo: 6, hi: 10, rir: '1-2', rest: 150 },
      { n: 'Pullover en polea alta', s: 3, lo: 10, hi: 12, rir: '1', rest: 90 },
      { n: 'Chest supported DB lateral raise', s: 3, lo: 10, hi: 15, rir: '0-1', rest: 90 },
      { n: 'Face pull con cuerda', s: 3, lo: 15, hi: 20, rir: '2-3', rest: 60, nf: true },
      { n: 'Cable bicep curl', s: 2, lo: 8, hi: 12, rir: '0', rest: 90, ss: true },
      { n: 'Tricep rope extension', s: 2, lo: 8, hi: 12, rir: '0', rest: 90, ss: true }] },
    D4: { name: 'Lower · tensión', ex: [
      { n: 'RDL', s: 3, lo: 6, hi: 8, rir: '2', rest: 210, nf: true },
      { n: 'Single leg press', s: 3, lo: 8, hi: 12, rir: '1-2', rest: 180, per: 'por pierna' },
      { n: 'Seated leg curl', s: 3, lo: 8, hi: 12, rir: '1', rest: 120 },
      { n: 'Abductors', s: 2, lo: 12, hi: 15, rir: '1', rest: 90 },
      { n: 'Adductors', s: 2, lo: 12, hi: 15, rir: '1', rest: 90 },
      { n: 'Calves of choice', s: 3, lo: 10, hi: 15, rir: '1', rest: 90 },
      { n: 'Plancha lateral Copenhague', s: 3, lo: 20, hi: 30, rir: '—', rest: 60, t: 'time', per: 'por lado' }] },
    D3: { name: 'Upper · volumen', ex: [
      { n: 'Incline DB press', s: 3, lo: 8, hi: 12, rir: '1', rest: 120 },
      { n: 'Single arm neutral lat pulldown', s: 3, lo: 10, hi: 15, rir: '0-1', rest: 90, per: 'por brazo' },
      { n: 'Single arm machine row', s: 3, lo: 12, hi: 15, rir: '0-1', rest: 90, per: 'por brazo' },
      { n: 'Chest high-to-low flys', s: 2, lo: 12, hi: 15, rir: '0', rest: 75 },
      { n: 'DB lateral raise', s: 3, lo: 15, hi: 20, rir: '0', rest: 60 },
      { n: 'Rotación externa con banda a 90°', s: 2, lo: 15, hi: 15, rir: '3', rest: 60, t: 'reps', per: 'por lado', nf: true },
      { n: 'Preacher machine bicep curl', s: 2, lo: 10, hi: 15, rir: '0', rest: 90, ss: true },
      { n: 'Tricep straight bar pushdown', s: 2, lo: 10, hi: 15, rir: '0', rest: 90, ss: true }] },
    D2: { name: 'Lower · volumen', ex: [
      { n: 'Leg press', s: 3, lo: 12, hi: 20, rir: '1', rest: 120 },
      { n: 'Bulgarian split squat', s: 3, lo: 10, hi: 15, rir: '1', rest: 90, per: 'por pierna' },
      { n: 'Lying leg curl', s: 3, lo: 12, hi: 15, rir: '0-1', rest: 90 },
      { n: 'Leg extension', s: 3, lo: 15, hi: 20, rir: '0', rest: 90 },
      { n: 'Adductors', s: 2, lo: 15, hi: 25, rir: '0-1', rest: 60, ss: true },
      { n: 'Abductors', s: 2, lo: 15, hi: 25, rir: '0-1', rest: 60, ss: true },
      { n: 'Calves of choice', s: 3, lo: 15, hi: 20, rir: '0-1', rest: 60 },
      { n: 'Crunch en polea', s: 3, lo: 10, hi: 15, rir: '1', rest: 60 }] }
  }
};
const LEGACY_TARGETS = {
  train: { label: 'Entreno', kcal: 2450, p: 170, c: 285, f: 70 },
  bike: { label: 'Bici', kcal: 2050, p: 170, c: 195, f: 65 },
  rest: { label: 'Descanso', kcal: 1850, p: 170, c: 145, f: 65 }
};
const DEFAULT_TARGETS = {
  train: { label: 'Entreno', kcal: 2400, p: 150, c: 270, f: 70 },
  bike: { label: 'Activo', kcal: 2200, p: 150, c: 230, f: 68 },
  rest: { label: 'Descanso', kcal: 2000, p: 150, c: 180, f: 65 }
};
const DEFAULT_PATTERN = ['train', 'rest', 'train', 'rest', 'train', 'rest', 'rest']; /* lunes a domingo */
const LEGACY_PATTERN = ['train', 'bike', 'train', 'bike', 'train', 'rest', 'rest'];
const TIPS = {
  train: 'Pon el 60-70 % de los carbohidratos en las comidas de antes y después del entreno.',
  bike: 'Día activo (bici, caminata, deporte): carbohidratos sobre todo en las comidas previas y posteriores a la actividad.',
  rest: 'Fruta, verdura y una ración de almidón. Si mañana toca gimnasio, ponla en la cena.'
};
const GOALS = {
  fat: { l: 'Perder grasa', d: 'Bajar peso conservando músculo' }, muscle: { l: 'Ganar músculo', d: 'Más volumen y fuerza' },
  recomp: { l: 'Recomposición', d: 'Menos grasa y más músculo a la vez' }, strength: { l: 'Ganar fuerza', d: 'Levantar cada vez más' },
  general: { l: 'Estar en forma', d: 'Salud, energía y constancia' }
};
const LEVELS = { beginner: 'Principiante', intermediate: 'Intermedio', advanced: 'Avanzado' };
const METRICS = [
  { k: 'weight', l: 'Peso', u: 'kg', min: 30, max: 250 }, { k: 'waist', l: 'Cintura', u: 'cm', min: 40, max: 200 }, { k: 'bf', l: '% grasa', u: '%', min: 3, max: 60 },
  { k: 'chest', l: 'Pecho', u: 'cm', min: 50, max: 200 }, { k: 'hip', l: 'Cadera', u: 'cm', min: 50, max: 200 }, { k: 'arm', l: 'Brazo', u: 'cm', min: 15, max: 80 }, { k: 'thigh', l: 'Muslo', u: 'cm', min: 25, max: 120 }
];
const DAYN = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DAYLONG = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

function freshState() {
  return { v: 3, profile: { name: '', goal: 'general', level: 'beginner', onboarded: false, createdAt: Date.now() },
    sessions: [], metrics: [], routine: { name: 'Mi rutina', order: [], days: {} }, savedRoutines: [], customEx: [],
    settings: { targets: clone(DEFAULT_TARGETS), waistGoal: null, weightGoal: null, lastExport: null, sound: true, nutrition: true, weekPattern: DEFAULT_PATTERN.slice(), theme: 'auto', defaultRest: 90 },
    dayTypes: {}, draft: null };
}
function validRoutine(r) { return r && Array.isArray(r.order) && r.days && typeof r.days === 'object' && r.order.every(k => r.days[k] && Array.isArray(r.days[k].ex)); }
function migrate(s) {
  const base = freshState();
  if (!s || typeof s !== 'object') return base;
  const legacy = !s.v || s.v < 3, out = Object.assign({}, base, s), st = s.settings || {};
  out.v = 3;
  out.profile = Object.assign({}, base.profile, s.profile || {});
  if (legacy) out.profile.onboarded = true;
  out.settings = Object.assign({}, base.settings, legacy ? { waistGoal: 86, weekPattern: LEGACY_PATTERN.slice() } : {}, st);
  out.settings.targets = Object.assign(clone(legacy ? LEGACY_TARGETS : DEFAULT_TARGETS), st.targets || {});
  if (!Array.isArray(out.settings.weekPattern) || out.settings.weekPattern.length !== 7 || out.settings.weekPattern.some(x => !['train', 'bike', 'rest'].includes(x))) out.settings.weekPattern = (legacy ? LEGACY_PATTERN : DEFAULT_PATTERN).slice();
  if (!validRoutine(out.routine)) out.routine = legacy ? clone(ORIGINAL_ROUTINE) : clone(base.routine);
  out.routine.name = String(out.routine.name || 'Mi rutina');
  out.sessions = Array.isArray(out.sessions) ? out.sessions : [];
  out.metrics = Array.isArray(out.metrics) ? out.metrics : [];
  out.savedRoutines = Array.isArray(out.savedRoutines) ? out.savedRoutines.filter(x => x && x.id && validRoutine(x.routine)) : [];
  out.customEx = Array.isArray(out.customEx) ? out.customEx.filter(x => x && x.n) : [];
  out.dayTypes = out.dayTypes || {};
  if (out.draft && (!out.draft.vals || !out.draft.day)) out.draft = null;
  if (out.draft) { out.draft.rows = out.draft.rows || {}; out.draft.skip = out.draft.skip || {}; out.draft.extra = out.draft.extra || []; }
  return out;
}

/* ---------- almacenamiento: un estado por perfil ---------- */
const Store = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('sin IndexedDB'));
      const r = indexedDB.open('cuaderno-entreno', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  },
  async rd(key, lk) {
    try {
      this.db = this.db || await this.open();
      const v = await new Promise((res, rej) => { const q = this.db.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); });
      if (v) return v;
    } catch (e) { /* cae a localStorage */ }
    try { return JSON.parse(localStorage.getItem(lk) || 'null'); } catch (e) { return null; }
  },
  async wr(key, lk, v) {
    let ok = false;
    try {
      this.db = this.db || await this.open();
      await new Promise((res, rej) => { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
      ok = true;
    } catch (e) { /* sigue con localStorage */ }
    try { localStorage.setItem(lk, JSON.stringify(v)); ok = true; } catch (e) { /* lleno o bloqueado */ }
    if (!ok) toast('No se pudo guardar en el teléfono. Exporta una copia.');
  },
  async del(key, lk) {
    try { this.db = this.db || await this.open(); await new Promise(res => { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(key); tx.oncomplete = res; tx.onerror = res; }); } catch (e) { /* nada */ }
    try { localStorage.removeItem(lk); } catch (e) { /* nada */ }
  }
};
/* El primer perfil conserva las claves antiguas ('state'), así que los datos de versiones anteriores siguen ahí. */
const skey = id => id === 'p1' ? 'state' : 'state:' + id;
const lkey = id => id === 'p1' ? 'cuaderno_state' : 'cuaderno_state:' + id;
let P = { active: 'p1', list: [{ id: 'p1', name: '' }] };
let S = freshState();
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(flush, 250); }
function flush() {
  clearTimeout(saveT); saveT = null;
  const me = P.list.find(p => p.id === P.active);
  if (me && me.name !== S.profile.name) { me.name = S.profile.name; Store.wr('profiles', 'cuaderno_profiles', clone(P)); }
  Store.wr(skey(P.active), lkey(P.active), clone(S));
}
function saveIdx() { Store.wr('profiles', 'cuaderno_profiles', clone(P)); }

const ui = { tab: 'hoy', sub: null, prog: 'fuerza', pmet: 'weight', progEx: null, confirm: null, summary: null, timer: null, installEvt: null, cur: [], ac: null, wake: null, ob: null, sheet: null, rday: null, rex: null, hq: '' };
const $ = s => document.querySelector(s);
const view = $('#view');

/* ---------- utilidades ---------- */
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function num(v) { if (v == null || v === '') return null; const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
function fmt(n, d = 1) { return n == null || !isFinite(n) ? '—' : Number(n).toLocaleString('es-ES', { maximumFractionDigits: d }); }
function fmtIn(n) { return n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ','); }
function uid() { return Math.random().toString(36).slice(2, 10); }
function ds(d) { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
function today() { return ds(new Date()); }
function parseD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(s, n) { const d = parseD(s); d.setDate(d.getDate() + n); return ds(d); }
function monday(s) { const d = parseD(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ds(d); }
function wdIdx(s) { return (parseD(s).getDay() + 6) % 7; }
function fdate(s) { const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y.slice(2); }
function flong(s) { return parseD(s).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }); }
function daysBetween(a, b) { return Math.round((parseD(b) - parseD(a)) / 86400000); }
function mmss(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2800); }
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function b64e(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function b64d(t) { t = String(t).trim().replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; return JSON.parse(decodeURIComponent(escape(atob(t)))); }
function applyTheme() { const t = S.settings.theme; if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }

/* ---------- ejercicios ---------- */
function allLib() { return LIB.concat(S.customEx.map(x => ({ n: x.n, g: x.g || 'Core', eq: 'Propio', t: x.t || 'w', custom: true }))); }
function libItem(n) { return LIB.find(x => x.n === n) || S.customEx.find(x => x.n === n) || null; }
function groupOf(n) {
  const l = libItem(n); if (l && l.g) return l.g;
  if (LEGACY_GROUP[n]) return LEGACY_GROUP[n];
  const r = routineEx(n); return r && r.g ? r.g : 'Otros';
}
function newEx(item) {
  const e = { n: item.n, s: 3, lo: 8, hi: 12, rir: '1', rest: S.settings.defaultRest || 90 };
  if (item.t === 'time') { e.lo = 30; e.hi = 45; e.rir = '—'; e.rest = 60; e.t = 'time'; }
  else if (item.t === 'reps') { e.lo = 10; e.hi = 15; e.t = 'reps'; }
  if (item.g) e.g = item.g;
  return e;
}

/* ---------- dominio ---------- */
function tType(e) { return e && e.t && e.t !== 'w' ? e.t : 'w'; }
function sortedSessions() { return S.sessions.slice().sort((a, b) => a.date === b.date ? (a.ts || 0) - (b.ts || 0) : a.date < b.date ? -1 : 1); }
function routineEx(name) { for (const k of S.routine.order) { const e = (S.routine.days[k]?.ex || []).find(x => x.n === name); if (e) return e; } return null; }
function exType(name) {
  const e = routineEx(name); if (e) return tType(e);
  const l = libItem(name); if (l && l.t) return l.t === 'w' ? 'w' : l.t;
  for (const s of S.sessions) for (const x of s.ex) if (x.n === name && x.sets.some(z => z.w != null)) return 'w';
  return 'reps';
}
function metric(t, s) { return t === 'w' && s.w > 0 ? s.w * (1 + s.r / 30) : s.r; }
function setTxt(t, s) { return t === 'time' ? fmt(s.r, 0) + ' s' : t === 'reps' ? fmt(s.r, 0) : s.w != null ? fmt(s.w) + '×' + fmt(s.r, 0) : fmt(s.r, 0) + ' reps'; }
function vol(s) { let v = 0; s.ex.forEach(e => e.sets.forEach(z => { if (z.w && z.r) v += z.w * z.r; })); return v; }
function nSets(s) { return s.ex.reduce((a, e) => a + e.sets.length, 0); }
function lastFor(name, exclude) {
  const s = sortedSessions();
  for (let i = s.length - 1; i >= 0; i--) { if (s[i].id === exclude) continue; const e = s[i].ex.find(x => x.n === name); if (e && e.sets.length) return { date: s[i].date, sets: e.sets }; }
  return null;
}
function bestFor(name, exclude) {
  const t = exType(name); let b = null;
  S.sessions.forEach(s => { if (s.id === exclude) return; s.ex.forEach(e => { if (e.n !== name) return; e.sets.forEach(z => { const m = metric(t, z); if (m != null && (b == null || m > b)) b = m; }); }); });
  return b;
}
function nextDay() {
  const o = S.routine.order; if (!o.length) return null;
  const s = sortedSessions().filter(x => o.includes(x.day)), last = s[s.length - 1];
  return last ? o[(o.indexOf(last.day) + 1) % o.length] : o[0];
}
function dayType(date) {
  if (S.dayTypes[date]) return S.dayTypes[date];
  if (S.sessions.some(s => s.date === date)) return 'train';
  return S.settings.weekPattern[wdIdx(date)] || 'rest';
}
function weeklyGoal() { return Math.max(1, S.settings.weekPattern.filter(x => x === 'train').length); }
function dayName(k, s) { return (S.routine.days[k] && S.routine.days[k].name) || (s && s.dn) || (k === 'LIBRE' ? 'Sesión libre' : k); }
function dayBadge(k) { return k === 'LIBRE' ? 'LIB' : k; }
function suggest(e, last) {
  if (!last || tType(e) !== 'w' || !e.hi) return null;
  const ws = last.sets.filter(z => z.w != null && z.w > 0); if (!ws.length) return null;
  const top = Math.max(...ws.map(z => z.w));
  const need = Math.max(1, e.s || 1);
  const hitAll = last.sets.length >= need && last.sets.slice(0, need).every(z => z.r >= e.hi);
  if (hitAll) { const w = Math.round((top + (top < 15 ? 1 : 2.5)) * 2) / 2; return { kind: 'up', w, txt: 'Sube a ' + fmt(w) + ' kg y vuelve a ' + e.lo + ' reps' }; }
  if (last.sets.filter(z => z.w === top).some(z => z.r < e.lo)) return { kind: 'hold', w: top, txt: 'Mantén ' + fmt(top) + ' kg hasta llegar a ' + e.lo + ' reps en todas' };
  return { kind: 'hold', w: top, txt: 'Mantén ' + fmt(top) + ' kg y suma 1 rep hasta ' + e.hi };
}
function exDefaults(n, rows) {
  const r = routineEx(n), l = libItem(n);
  const e = r ? Object.assign({}, r) : l ? newEx(l) : { n, s: 3, lo: 8, hi: 12, rir: '1', rest: S.settings.defaultRest || 90 };
  e.n = n; e.s = rows || e.s || 1; return e;
}
function exList(d) {
  const skip = d.skip || {}, day = S.routine.days[d.day];
  const base = (day ? day.ex : []).filter(e => !skip[e.n]).map(e => Object.assign({}, e));
  const seen = new Set(base.map(e => e.n));
  (d.extra || []).forEach(e => { if (!seen.has(e.n) && !skip[e.n]) { base.push(Object.assign({}, e)); seen.add(e.n); } });
  Object.keys(d.vals).forEach(n => { if (!seen.has(n) && !skip[n]) { base.push(exDefaults(n, d.rows[n])); seen.add(n); } });
  return base;
}
function plannedSets(d, list) { return list.reduce((a, e) => a + (d.rows[e.n] || e.s || 1), 0); }
function doneSets(d) { let c = 0; Object.values(d.vals).forEach(a => (a || []).forEach(v => { if (v && v.done) c++; })); return c; }
function needsBackup() { if (!S.sessions.length) return false; const l = S.settings.lastExport; return !l || daysBetween(l.slice(0, 10), today()) >= 14; }
function avg7(ws, date, key) { key = key || 'weight'; const from = addDays(date, -6); const a = ws.filter(m => m.date >= from && m.date <= date && m[key] != null); return a.length ? a.reduce((x, m) => x + m[key], 0) / a.length : null; }
function weekCount(mon) { return S.sessions.filter(s => s.date >= mon && s.date <= addDays(mon, 6)).length; }
function streak() {
  const g = weeklyGoal(), cur = monday(today()); let n = 0, w = cur;
  if (weekCount(cur) >= g) n++;
  for (;;) { w = addDays(w, -7); if (weekCount(w) >= g) n++; else break; if (n > 520) break; }
  return n;
}
function muscleSets(from, to) {
  const m = {};
  S.sessions.forEach(s => { if (s.date < from || s.date > to) return; s.ex.forEach(e => { const g = groupOf(e.n); m[g] = (m[g] || 0) + e.sets.length; }); });
  return m;
}
function prEvents() {
  const best = {}, out = [];
  sortedSessions().forEach(s => s.ex.forEach(e => {
    const t = exType(e.n); let cur = null, cs = null;
    e.sets.forEach(z => { const m = metric(t, z); if (m != null && (cur == null || m > cur)) { cur = m; cs = z; } });
    if (cur == null) return;
    if (best[e.n] != null && cur > best[e.n] + 1e-9) out.push({ n: e.n, date: s.date, txt: setTxt(t, cs) + (t === 'w' && cs.w ? ' · 1RM est. ' + fmt(cur) + ' kg' : '') });
    if (best[e.n] == null || cur > best[e.n]) best[e.n] = cur;
  }));
  return out.reverse();
}
function bestList() {
  const m = {};
  sortedSessions().forEach(s => s.ex.forEach(e => {
    const t = exType(e.n);
    e.sets.forEach(z => { const v = metric(t, z); if (v != null && (!m[e.n] || v > m[e.n].v)) m[e.n] = { n: e.n, v, date: s.date, z, t }; });
  }));
  return Object.values(m);
}
function allExerciseNames() {
  const names = []; S.routine.order.forEach(k => S.routine.days[k].ex.forEach(e => { if (!names.includes(e.n)) names.push(e.n); }));
  S.sessions.forEach(s => s.ex.forEach(e => { if (!names.includes(e.n)) names.push(e.n); }));
  return names;
}

/* ---------- rutinas: limpieza, compartir ---------- */
function cleanRoutine(r) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.order) || !r.days || typeof r.days !== 'object') return null;
  const out = { name: String(r.name || 'Rutina').slice(0, 60), order: [], days: {} };
  const used = new Set();
  r.order.slice(0, 14).forEach((k, i) => {
    const d = r.days[k]; if (!d || !Array.isArray(d.ex)) return;
    const key = 'D' + (i + 1); used.add(key); out.order.push(key);
    const c = x => Math.max(0, Math.min(900, Math.round(+x) || 0));
    out.days[key] = { name: String(d.name || key).slice(0, 60), ex: d.ex.slice(0, 40).map(e => {
      if (!e || !e.n) return null;
      const o = { n: String(e.n).slice(0, 120), s: Math.max(1, Math.min(12, Math.round(+e.s) || 3)), lo: Math.max(1, c(e.lo) || 8), hi: Math.max(1, c(e.hi) || 12), rir: String(e.rir == null ? '' : e.rir).slice(0, 10), rest: c(e.rest) };
      if (o.hi < o.lo) o.hi = o.lo;
      if (e.t === 'reps' || e.t === 'time') o.t = e.t;
      if (e.per) o.per = String(e.per).slice(0, 30);
      if (e.nf) o.nf = true; if (e.ss) o.ss = true;
      if (e.g && GROUPS.includes(e.g)) o.g = e.g;
      return o;
    }).filter(Boolean) };
  });
  return out.order.length ? out : null;
}
function shareCode(r) { return b64e({ app: 'cuaderno-rutina', v: 1, name: r.name, order: r.order, days: r.days }); }
function shareLink(r) { return location.href.split('#')[0] + '#r=' + shareCode(r); }
function parseShared(txt) {
  let t = String(txt || '').trim(); if (!t) throw new Error('Pega un código o un enlace');
  const m = t.match(/#r=([A-Za-z0-9_-]+)/); if (m) t = m[1];
  let o; try { o = t[0] === '{' ? JSON.parse(t) : b64d(t); } catch (e) { throw new Error('El código no es válido'); }
  if (o && o.routine) o = o.routine;
  const r = cleanRoutine(o); if (!r) throw new Error('No he encontrado ninguna rutina en ese código');
  return r;
}
function sameRoutine(a, b) { return JSON.stringify(a.order.map(k => a.days[k])) === JSON.stringify(b.order.map(k => b.days[k])); }
function useRoutine(r) {
  if (S.routine.order.length && !sameRoutine(S.routine, r)) {
    S.savedRoutines.unshift({ id: uid(), name: S.routine.name || 'Rutina', routine: clone(S.routine), savedAt: Date.now() });
    S.savedRoutines = S.savedRoutines.slice(0, 12);
  }
  S.routine = clone(r);
  if (S.draft && !S.draft.editingId && !doneSets(S.draft)) S.draft = null;
}
function templateRoutine(t) {
  if (t.original) return clone(ORIGINAL_ROUTINE);
  const r = { name: t.name, order: [], days: {} };
  t.days.forEach((d, i) => {
    const k = 'D' + (i + 1); r.order.push(k);
    r.days[k] = { name: d.name, ex: d.ex.map(a => {
      const l = LIB.find(x => x.n === a[0]); const e = { n: a[0], s: a[1], lo: a[2], hi: a[3], rir: a[4], rest: a[5] };
      if (l && l.t !== 'w') e.t = l.t; if (l) e.g = l.g;
      if (a[6] === 'ss') e.ss = true; if (a[6] === 'nf') e.nf = true; return e;
    }) };
  });
  return r;
}

/* ---------- nutrición orientativa ---------- */
function calcNutrition(o) {
  const w = o.w, bmr = 10 * w + 6.25 * o.h - 5 * o.age + (o.sex === 'm' ? 5 : -161);
  const act = { 1: 1.2, 2: 1.375, 3: 1.55, 4: 1.725 }[o.act] || 1.375;
  const maint = bmr * act, adj = { fat: -0.18, recomp: -0.05, general: 0, strength: 0.05, muscle: 0.1 }[o.goal] || 0;
  const base = Math.max(1400, maint * (1 + adj));
  const pk = { fat: 2.1, recomp: 2.0, muscle: 1.8, strength: 1.8, general: 1.6 }[o.goal] || 1.8;
  const mk = (kcal, label) => {
    kcal = Math.round(Math.max(1300, kcal) / 10) * 10;
    const p = Math.round(w * pk), f = Math.round(Math.max(w * 0.8, kcal * 0.25 / 9)), c = Math.max(40, Math.round((kcal - p * 4 - f * 9) / 4));
    return { label, kcal, p, c, f };
  };
  return { train: mk(base + 150, 'Entreno'), bike: mk(base - 50, 'Activo'), rest: mk(base - 250, 'Descanso'), maint: Math.round(maint) };
}

/* ---------- gráficos ---------- */
function niceScale(lo, hi) {
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  return { lo: Math.floor(lo / step) * step, hi: Math.ceil(hi / step) * step, step };
}
const FONT = 'Figtree,system-ui,sans-serif';
function lineChart(series, o = {}) {
  const W = 360, H = 210, L = 40, R = 10, T = 18, B = 26;
  const all = series.flatMap(s => s.pts); if (!all.length) return '';
  const ts = all.map(p => parseD(p.d).getTime()), x0 = Math.min(...ts), x1 = Math.max(...ts);
  let ys = all.map(p => p.y); if (o.ref != null) ys.push(o.ref);
  const sc = niceScale(Math.min(...ys), Math.max(...ys));
  const X = d => x1 === x0 ? L + (W - L - R) / 2 : L + (parseD(d).getTime() - x0) / (x1 - x0) * (W - L - R);
  const Y = v => T + (sc.hi - v) / (sc.hi - sc.lo) * (H - T - B);
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Evolución') + '">';
  for (let v = sc.lo; v <= sc.hi + 1e-9; v += sc.step) { const y = Y(v).toFixed(1); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (L - 8) + '" y="' + (+y + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + fmt(v) + '</text>'; }
  if (o.ref != null) { const y = Y(o.ref).toFixed(1); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--good)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="' + (W - R) + '" y="' + (y - 6) + '" text-anchor="end" font-size="11" fill="var(--good)" font-family="' + FONT + '" font-weight="600">' + esc(o.refLabel || '') + '</text>'; }
  series.forEach(s => {
    const Pt = s.pts.map(p => [X(p.d), Y(p.y)]); if (!Pt.length) return;
    if (s.area && Pt.length > 1) g += '<path d="M' + Pt[0][0] + ' ' + (H - B) + ' L' + Pt.map(p => p.join(' ')).join(' L') + ' L' + Pt[Pt.length - 1][0] + ' ' + (H - B) + ' Z" fill="var(--accent-soft)" opacity=".75"/>';
    if (Pt.length > 1 && s.w !== 0) g += '<polyline points="' + Pt.map(p => p.join(',')).join(' ') + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.w ?? 2.25) + '" stroke-linejoin="round" stroke-linecap="round"' + (s.dash ? ' stroke-dasharray="' + s.dash + '"' : '') + '/>';
    if (s.dots) Pt.forEach((p, i) => { const end = i === Pt.length - 1; g += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (end ? 5 : 3) + '" fill="' + (end ? s.color : 'var(--surface)') + '" stroke="' + s.color + '" stroke-width="2"/>'; });
  });
  const main = series[0], lp = main.pts[main.pts.length - 1];
  if (lp) { const px = X(lp.d), py = Y(lp.y); g += '<text x="' + Math.min(px, W - R) + '" y="' + Math.max(12, py - 11) + '" text-anchor="' + (main.pts.length > 1 ? 'end' : 'middle') + '" font-size="12.5" font-weight="700" fill="var(--ink)" font-family="' + FONT + '">' + fmt(lp.y) + '</text>'; }
  const f = all.reduce((a, p) => p.d < a ? p.d : a, all[0].d), l = all.reduce((a, p) => p.d > a ? p.d : a, all[0].d);
  g += '<text x="' + L + '" y="' + (H - 8) + '" font-size="11" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + fdate(f) + '</text>';
  if (l !== f) g += '<text x="' + (W - R) + '" y="' + (H - 8) + '" text-anchor="end" font-size="11" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + fdate(l) + '</text>';
  return g + '</svg>';
}
function barChart(data, o = {}) {
  const W = 360, H = 190, L = 28, R = 4, T = 16, B = 24;
  const max = Math.max(1, ...data.map(d => d.y)), sc = niceScale(0, max);
  const bw = (W - L - R) / data.length, Y = v => T + (sc.hi - v) / (sc.hi - sc.lo) * (H - T - B);
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">';
  for (let v = 0; v <= sc.hi + 1e-9; v += sc.step) { const y = Y(v).toFixed(1); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="' + (+y + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + fmt(v, 0) + '</text>'; }
  data.forEach((d, i) => {
    const x = L + i * bw + bw * 0.18, w = bw * 0.64, y = Y(d.y), h = Y(0) - y, cur = i === data.length - 1;
    if (d.y > 0) g += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + (cur ? 'var(--accent)' : 'var(--accent-soft)') + '" stroke="var(--accent)" stroke-width="' + (cur ? 0 : 1) + '"/>';
    if (d.y > 0) g += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" text-anchor="middle" font-size="11" fill="var(--ink)" font-family="' + FONT + '" font-weight="600">' + fmt(d.y, 0) + '</text>';
    g += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + esc(d.label) + '</text>';
  });
  return g + '</svg>';
}
