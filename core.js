'use strict';
/* Cuaderno de entreno: estado, almacenamiento por perfil, utilidades, dominio y gráficos.
   Datos en IndexedDB (copia en localStorage), sin servidor. */
const APP_VERSION = '5.10.0';
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- valores por defecto ---------- */
const ORIGINAL_ROUTINE = {
  name: 'Upper / lower de recomposición',
  order: ['D1', 'D4', 'D3', 'D2'],
  days: {
    D1: { name: 'Upper tensión', ex: [
      { n: 'Pronated Lat Pulldown', s: 3, lo: 6, hi: 8, rir: '1-2', rest: 180 },
      { n: 'Technogym Chest Press', s: 3, lo: 6, hi: 8, rir: '1-2', rest: 180 },
      { n: 'Bilateral Cable Rows', s: 3, lo: 6, hi: 10, rir: '1-2', rest: 150 },
      { n: 'Pullover en polea alta', s: 3, lo: 10, hi: 12, rir: '1', rest: 90 },
      { n: 'Chest supported DB lateral raise', s: 3, lo: 10, hi: 15, rir: '0-1', rest: 90 },
      { n: 'Face pull con cuerda', s: 3, lo: 15, hi: 20, rir: '2-3', rest: 60, nf: true },
      { n: 'Cable bicep curl', s: 2, lo: 8, hi: 12, rir: '0', rest: 90, ss: true },
      { n: 'Tricep rope extension', s: 2, lo: 8, hi: 12, rir: '0', rest: 90, ss: true }] },
    D4: { name: 'Lower tensión', ex: [
      { n: 'RDL', s: 3, lo: 6, hi: 8, rir: '2', rest: 210, nf: true },
      { n: 'Single leg press', s: 3, lo: 8, hi: 12, rir: '1-2', rest: 180, per: 'por pierna' },
      { n: 'Seated leg curl', s: 3, lo: 8, hi: 12, rir: '1', rest: 120 },
      { n: 'Abductors', s: 2, lo: 12, hi: 15, rir: '1', rest: 90 },
      { n: 'Adductors', s: 2, lo: 12, hi: 15, rir: '1', rest: 90 },
      { n: 'Calves of choice', s: 3, lo: 10, hi: 15, rir: '1', rest: 90 },
      { n: 'copenhagen-plank', s: 3, lo: 20, hi: 30, rir: '—', rest: 60, t: 'time', per: 'por lado' }] },
    D3: { name: 'Upper volumen', ex: [
      { n: 'Incline DB press', s: 3, lo: 8, hi: 12, rir: '1', rest: 120 },
      { n: 'Single arm neutral lat pulldown', s: 3, lo: 10, hi: 15, rir: '0-1', rest: 90, per: 'por brazo' },
      { n: 'Single arm machine row', s: 3, lo: 12, hi: 15, rir: '0-1', rest: 90, per: 'por brazo' },
      { n: 'Chest high-to-low flys', s: 2, lo: 12, hi: 15, rir: '0', rest: 75 },
      { n: 'DB lateral raise', s: 3, lo: 15, hi: 20, rir: '0', rest: 60 },
      { n: 'Rotación externa con banda a 90°', s: 2, lo: 15, hi: 15, rir: '3', rest: 60, t: 'reps', per: 'por lado', nf: true },
      { n: 'Preacher machine bicep curl', s: 2, lo: 10, hi: 15, rir: '0', rest: 90, ss: true },
      { n: 'Tricep straight bar pushdown', s: 2, lo: 10, hi: 15, rir: '0', rest: 90, ss: true }] },
    D2: { name: 'Lower volumen', ex: [
      { n: 'Leg press', s: 3, lo: 12, hi: 20, rir: '1', rest: 120 },
      { n: 'Bulgarian split squat', s: 3, lo: 10, hi: 15, rir: '1', rest: 90, per: 'por pierna' },
      { n: 'Lying leg curl', s: 3, lo: 12, hi: 15, rir: '0-1', rest: 90 },
      { n: 'Leg extension', s: 3, lo: 15, hi: 20, rir: '0', rest: 90 },
      { n: 'Adductors', s: 2, lo: 15, hi: 25, rir: '0-1', rest: 60, ss: true },
      { n: 'Abductors', s: 2, lo: 15, hi: 25, rir: '0-1', rest: 60, ss: true },
      { n: 'Calves of choice', s: 3, lo: 15, hi: 20, rir: '0-1', rest: 60 },
      { n: 'cable-crunch', s: 3, lo: 10, hi: 15, rir: '1', rest: 60 }] }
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
  bike: 'Día activo (bici, caminata, deporte): carbohidratos sobre todo en las comidas de antes y después de la actividad.',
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

/* Comidas apuntadas, alimentos propios, comidas guardadas y días completos (el resto está en nutrition.js). */
function freshFood() { return { log: [], own: [], meals: [], dishes: [], done: {} }; }
function freshState() {
  return { v: 4, profile: { name: '', goal: 'general', level: 'beginner', onboarded: false, createdAt: Date.now() },
    sessions: [], trash: [], metrics: [], activities: [], food: freshFood(), routines: [], activeRoutine: null, customEx: [], videos: {}, gyms: [], gym: null, coach: {},
    settings: { targets: clone(DEFAULT_TARGETS), waistGoal: null, weightGoal: null, lastExport: null, sound: true, restNotify: false, nutrition: true, weekPattern: DEFAULT_PATTERN.slice(), theme: 'auto', defaultRest: 90 },
    dayTypes: {}, draft: null };
}
function validRoutine(r) { return r && Array.isArray(r.order) && r.days && typeof r.days === 'object' && r.order.every(k => r.days[k] && Array.isArray(r.days[k].ex)); }

/* Nombre guardado → id del catálogo cuando coincide con un nombre conocido (ES o EN). Lo demás se queda tal cual. */
function canon(n) {
  n = String(n == null ? '' : n);
  if (EXI[n]) return n;
  const id = EX_BY_NAME[n.toLowerCase()];
  return id || n;
}
function canonEx(e) { if (e && e.n) e.n = canon(e.n); if (e && Array.isArray(e.alts)) e.alts = e.alts.map(canon); if (e && e.g && !GROUP_L[e.g]) e.g = GROUP_FROM_ES[e.g] || undefined; if (e && !e.g) delete e.g; return e; }
function canonRoutine(r) { r.order.forEach(k => r.days[k].ex.forEach(canonEx)); return r; }

/* Sesiones borradas: se pueden recuperar durante 30 días. */
const TRASH_DAYS = 30;
function liveTrash(list) { const lim = addDays(today(), -TRASH_DAYS); return (Array.isArray(list) ? list : []).filter(x => x && x.s && x.at > lim); }
function trashSession(id) {
  const s = S.sessions.find(x => x.id === id); if (!s) return false;
  S.sessions = S.sessions.filter(x => x !== s); S.trash = liveTrash(S.trash).filter(x => x.s.id !== id); S.trash.push({ s, at: today() });
  return true;
}
function restoreSession(id) {
  const i = S.trash.findIndex(x => x.s.id === id); if (i < 0) return false;
  const [{ s }] = S.trash.splice(i, 1);
  if (!S.sessions.some(x => x.id === id)) S.sessions.push(s);
  return true;
}
function migrate(s) {
  const base = freshState();
  if (!s || typeof s !== 'object') return base;
  const legacy = !s.v || s.v < 3, out = Object.assign({}, base, s), st = s.settings || {};
  out.v = 4;
  out.profile = Object.assign({}, base.profile, s.profile || {});
  if (legacy) out.profile.onboarded = true;
  out.settings = Object.assign({}, base.settings, legacy ? { waistGoal: 86, weekPattern: LEGACY_PATTERN.slice() } : {}, st);
  out.settings.targets = Object.assign(clone(legacy ? LEGACY_TARGETS : DEFAULT_TARGETS), st.targets || {});
  if (!Array.isArray(out.settings.weekPattern) || out.settings.weekPattern.length !== 7 || out.settings.weekPattern.some(x => !['train', 'bike', 'rest'].includes(x))) out.settings.weekPattern = (legacy ? LEGACY_PATTERN : DEFAULT_PATTERN).slice();
  /* rutinas: de una activa + guardadas (v3.0) a una lista con id */
  if (!Array.isArray(s.routines)) {
    const list = [];
    let act = validRoutine(s.routine) ? clone(s.routine) : legacy ? clone(ORIGINAL_ROUTINE) : null;
    if (act && act.order.length) { act.id = uid(); act.name = String(act.name || 'Mi rutina'); act.legacy = true; list.push(act); }
    (Array.isArray(s.savedRoutines) ? s.savedRoutines : []).forEach(x => { const src = x && (validRoutine(x.routine) ? x.routine : validRoutine(x) ? x : null); if (src) { const r = clone(src); r.id = x.id || uid(); r.name = String(x.name || r.name || 'Rutina'); list.push(r); } });
    out.routines = list; out.activeRoutine = act && act.order.length ? act.id : null;
  }
  out.routines = out.routines.filter(validRoutine).map(r => { r.id = r.id || uid(); r.name = String(r.name || 'Rutina').slice(0, 60); return canonRoutine(r); });
  /* nombres de día de la rutina original con punto medio (versiones anteriores) */
  out.routines.forEach(r => r.order.forEach(k => { const D = r.days[k]; if (/^(Upper|Lower) · (tensión|volumen)$/.test(D.name)) D.name = D.name.replace(' · ', ' '); }));
  out.routines.forEach(r => { r.name = r.name.replace(/ · (\d+ días)$/, ', $1'); });
  (out.sessions || []).forEach(x => { if (typeof x.dn === 'string' && /^(Upper|Lower) · (tensión|volumen)$/.test(x.dn)) x.dn = x.dn.replace(' · ', ' '); });
  if (!out.routines.some(r => r.id === out.activeRoutine)) out.activeRoutine = out.routines.length ? out.routines[0].id : null;
  delete out.routine; delete out.savedRoutines;
  out.sessions = (Array.isArray(out.sessions) ? out.sessions : []).map(x => { (x.ex || []).forEach(e => { e.n = canon(e.n); }); return x; });
  out.metrics = Array.isArray(out.metrics) ? out.metrics : [];
  out.trash = liveTrash(out.trash).map(x => { (x.s.ex || []).forEach(e => { e.n = canon(e.n); }); return x; });
  out.customEx = (Array.isArray(out.customEx) ? out.customEx : []).filter(x => x && x.n).map(x => { x.g = GROUP_L[x.g] ? x.g : GROUP_FROM_ES[x.g] || 'other'; return x; });
  out.activities = (Array.isArray(out.activities) ? out.activities : []).map(mvClean).filter(Boolean);
  out.dayTypes = out.dayTypes || {};
  out.videos = cleanVideos(out.videos);
  out.food = cleanFood(out.food);
  out.gyms = (Array.isArray(out.gyms) ? out.gyms : []).map(cleanGym).filter(Boolean);
  if (!out.gyms.some(g => g.id === out.gym)) out.gym = null;
  out.coach = out.coach && typeof out.coach === 'object' ? out.coach : {};
  if (out.draft && (!out.draft.vals || !out.draft.day)) out.draft = null;
  if (out.draft) {
    const d = out.draft, rk = o => { const r = {}; Object.keys(o || {}).forEach(k => { r[canon(k)] = o[k]; }); return r; };
    d.vals = rk(d.vals); d.rows = rk(d.rows); d.skip = rk(d.skip); d.grip = rk(d.grip); d.extra = (d.extra || []).map(canonEx); d.swap = d.swap || {};
    if (!d.rid) d.rid = out.activeRoutine; d.pausedMs = d.pausedMs || 0;
  }
  return out;
}

/* ---------- almacenamiento: un estado por perfil ---------- */
const Store = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('IndexedDB'));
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
    if (!ok) toast(T('No se pudo guardar en el teléfono. Exporta una copia.'));
    return ok;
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
  return Store.wr(skey(P.active), lkey(P.active), clone(S));
}
function saveIdx() { Store.wr('profiles', 'cuaderno_profiles', clone(P)); }

const ui = { tab: 'hoy', sub: null, prog: 'resumen', pmet: 'weight', progEx: null, confirm: null, summary: null, timer: null, installEvt: null, cur: [], ac: null, ob: null, sheet: null, rday: null, rex: null, hq: '', hlim: 8, fold: {}, redit: null, savedAt: null, guide: null };
const $ = s => document.querySelector(s);
const view = $('#view');

/* ---------- utilidades ---------- */
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function num(v) { if (v == null || v === '') return null; const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
function fmt(n, d = 1) { return n == null || !isFinite(n) ? '—' : Number(n).toLocaleString(LOC(), { maximumFractionDigits: d }); }
function fmtIn(n) { if (n == null) return ''; const s = String(Math.round(n * 100) / 100); return LANG === 'es' ? s.replace('.', ',') : s; }
function uid() { return Math.random().toString(36).slice(2, 10); }
function ds(d) { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
function today() { return ds(new Date()); }
function parseD(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(s, n) { const d = parseD(s); d.setDate(d.getDate() + n); return ds(d); }
function monday(s) { const d = parseD(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ds(d); }
function wdIdx(s) { return (parseD(s).getDay() + 6) % 7; }
function fdate(s) { const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y.slice(2); }
function flong(s) { return parseD(s).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }); }
function daysBetween(a, b) { return Math.round((parseD(b) - parseD(a)) / 86400000); }
function mmss(sec) { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = String(sec % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s; }
function hhmm(ts) { return new Date(ts).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' }); }
function toast(msg, act) {
  const t = $('#toast'); t.textContent = ''; const m = document.createElement('span'); m.textContent = msg; t.appendChild(m);
  if (act) { const b = document.createElement('button'); b.type = 'button'; b.className = 'tundo'; b.textContent = act.label; b.addEventListener('click', () => { clearTimeout(toast.t); t.hidden = true; act.fn(); }); t.appendChild(b); }
  t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), act ? 7000 : 3000);
}
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function b64e(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function b64d(t) { t = String(t).trim().replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; return JSON.parse(decodeURIComponent(escape(atob(t)))); }
function applyTheme() { const t = S.settings.theme; if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
/* La barra del sistema acompaña al fondo de la app. */
function paintSystemBar() {
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}
function plural(n, one, many) { return n + ' ' + T(n === 1 ? one : many); }

/* ---------- ejercicios ---------- */
function exInfo(n) {
  if (EXI[n]) return EXI[n];
  if (ALIAS[n]) return EXI[ALIAS[n]];
  const c = S.customEx.find(x => x.n === n);
  if (c) return { id: n, custom: true, es: n, en: n, p: null, m: [], s: [], eq: 'ot', t: c.t || 'w', g: c.g || 'other' };
  return null;
}
function exName(n) { const x = EXI[n], a = ALIAS_NAMES[n]; return x ? (LANG === 'en' ? x.en : x.es) : a ? a[LANG === 'en' ? 1 : 0] : String(n); }
function allLib() { return EX.concat(S.customEx.map(x => ({ id: x.n, es: x.n, en: x.n, p: null, m: [], s: [], eq: 'ot', t: x.t || 'w', g: x.g || 'other', custom: true }))); }
function libGroup(x) { if (!x) return 'other'; if (x.custom) return x.g || 'other'; if (x.p === 'mo') return 'mobility'; return MUSCLES[x.m[0]] ? MUSCLES[x.m[0]][2] : 'other'; }
function groupOf(n, e) {
  if (e && e.g && GROUP_L[e.g]) return e.g;
  const x = exInfo(n); if (x) return libGroup(x);
  const r = routineEx(n); return r && r.g && GROUP_L[r.g] ? r.g : 'other';
}
function gLabel(g) { return L(GROUP_L[g] || GROUP_L.other); }
function mLabel(m) { return MUSCLES[m] ? L(MUSCLES[m]) : m; }
function newEx(item) {
  const e = { n: item.id, s: 3, lo: 8, hi: 12, rir: '1-2', rest: S.settings.defaultRest || 90 };
  if (item.t === 'time') { e.lo = 30; e.hi = 45; e.rir = '—'; e.rest = 60; e.t = 'time'; }
  else if (item.t === 'dist') { e.s = 1; e.lo = 20; e.hi = 40; e.rir = '—'; e.rest = 0; e.t = 'dist'; }
  else if (item.t === 'reps') { e.lo = 10; e.hi = 15; e.t = 'reps'; }
  if (item.p === 'mo') { e.s = 2; e.rir = '—'; e.rest = 30; }
  if (item.custom && item.g) e.g = item.g;
  return e;
}
/* Alternativas para cambiar un ejercicio: mismo patrón y músculo, luego mismo músculo, luego mismo patrón. */
function alternatives(n, exclude) {
  const x = exInfo(n); if (!x) return [];
  const g = libGroup(x), skip = new Set([x.id, n].concat(exclude || []));
  const score = y => {
    if (skip.has(y.id)) return -1;
    let s = 0;
    if (x.p && y.p === x.p) s += 3;
    if (x.m && x.m.length && y.m.some(m => x.m.includes(m))) s += 4;
    else if (libGroup(y) === g) s += 2;
    if (y.eq === x.eq) s += 0.5;
    return s >= 3 ? s : -1;
  };
  return allLib().map(y => ({ y, s: score(y) })).filter(o => o.s > 0).sort((a, b) => b.s - a.s).slice(0, 10).map(o => o.y);
}
/* Alternativas rápidas: las que guardaste en la rutina y, si faltan, variantes parecidas con otro material (por ejemplo, sin máquina). */
function quickAlts(e, exclude, max) {
  max = max || 3; const skip = new Set(exclude || []), out = [];
  (e.alts || []).forEach(a => { if (!skip.has(a) && exInfo(a) && out.length < max) { out.push(a); skip.add(a); } });
  if (out.length >= max) return out;
  const x = exInfo(e.n), seenEq = new Set(x ? [x.eq] : []);
  const cand = alternatives(e.n, [...skip]);
  cand.forEach(y => { if (out.length < max && !seenEq.has(y.eq)) { out.push(y.id); seenEq.add(y.eq); skip.add(y.id); } });
  cand.forEach(y => { if (out.length < max && !skip.has(y.id)) { out.push(y.id); skip.add(y.id); } });
  return out;
}

/* ---------- rutinas ---------- */
const NO_ROUTINE = { id: null, name: '', order: [], days: {} };
function AR() { return S.routines.find(r => r.id === S.activeRoutine) || NO_ROUTINE; }
function routineById(id) { return S.routines.find(r => r.id === id) || null; }
function draftRoutine(d) { return (d && routineById(d.rid)) || AR(); }
function touch(r) { if (r) r.updatedAt = Date.now(); }
function addRoutine(r, activate) {
  const x = clone(r); x.id = uid(); x.name = String(x.name || T('Mi rutina')).slice(0, 60); delete x.legacy; touch(x);
  S.routines.unshift(x); if (activate) setActive(x.id);
  return x;
}
function setActive(id) {
  S.activeRoutine = id;
  if (S.draft && !S.draft.editingId && !doneSets(S.draft)) S.draft = null;
}
function useRoutine(r) {
  const same = S.routines.find(x => sameRoutine(x, r));
  if (same) { setActive(same.id); return same; }
  return addRoutine(r, true);
}
function sameRoutine(a, b) { return JSON.stringify(a.order.map(k => a.days[k])) === JSON.stringify(b.order.map(k => b.days[k])); }
function templateRoutine(t) {
  if (t.original) { const r = canonRoutine(clone(ORIGINAL_ROUTINE)); r.name = L(t.name); r.i18n = t.name.slice(); return r; }
  const r = { name: L(t.name), i18n: t.name.slice(), order: [], days: {} };
  t.days.forEach((d, i) => {
    const k = 'D' + (i + 1); r.order.push(k);
    r.days[k] = { name: L(d.name), i18n: d.name.slice(), ...(d.cardio ? { cardio: true } : {}), ex: d.ex.map(a => {
      const l = EXI[a[0]]; const e = { n: a[0], s: a[1], lo: a[2], hi: a[3], rir: a[4], rest: a[5] };
      if (l && l.t !== 'w') e.t = l.t;
      if (a[6] === 'ss') e.ss = true; if (a[6] === 'nf') e.nf = true; return e;
    }) };
  });
  return r;
}

/* ---------- dominio ---------- */
function tType(e) { return e && e.t && e.t !== 'w' ? e.t : 'w'; }
function sortedSessions() { return S.sessions.slice().sort((a, b) => a.date === b.date ? (a.ts || 0) - (b.ts || 0) : a.date < b.date ? -1 : 1); }
function routineEx(name, R) { R = R || AR(); for (const k of R.order) { const e = (R.days[k]?.ex || []).find(x => x.n === name); if (e) return e; } return null; }
function exType(name) {
  const e = routineEx(name); if (e) return tType(e);
  const l = exInfo(name); if (l && l.t) return l.t;
  for (const s of S.sessions) for (const x of s.ex) if (x.n === name && x.sets.some(z => z.w != null)) return 'w';
  return 'reps';
}
function metric(t, s) { return t === 'w' && s.w > 0 ? s.w * (1 + s.r / 30) : s.r; }
function setTxt(t, s) { return t === 'dist' ? fmt(s.r, 0) + ' min' + (s.w > 0 ? ' (' + fmt(s.w) + ' km)' : '') : t === 'time' ? fmt(s.r, 0) + ' s' : t === 'reps' ? fmt(s.r, 0) : s.w != null ? fmt(s.w) + '×' + fmt(s.r, 0) : fmt(s.r, 0) + ' reps'; }
function setsHtml(t, sets) { return '<span class="sets-t">' + sets.map(z => '<span' + (SET_KINDS[z.k] ? ' class="sk sk-' + z.k + '"' : '') + '>' + (SET_KINDS[z.k] ? '<i>' + kindLetter(z.k) + '</i>' : '') + esc(setTxt(t, z)) + '</span>').join('') + '</span>'; }
/* Tipos de serie: calentamiento (no cuenta en récords, volumen ni series), al fallo y drop set. */
const SET_KINDS = { w: ['Calentamiento', 'C'], f: ['Al fallo', 'F'], d: ['Drop set', 'D'] };
const KIND_ORDER = ['', 'w', 'f', 'd'];
/* Lo que lleva una serie además de peso y repeticiones. Guardar, editar e importar pasan por aquí. */
/* p: lo que se predijo antes de la serie, { lo, hi, w, src, b } (predict.js).
   rir: repeticiones que quedaban en la recámara, 0 a 4 (4 = cuatro o más). Opcional.
   gap: segundos desde que se marcó la serie anterior del mismo ejercicio (incluye hacer la serie). Opcional. */
function setExtras(z) {
  const o = z && Object.hasOwn(SET_KINDS, z.k) ? { k: z.k } : {};
  if (z && Number.isInteger(z.rir) && z.rir >= 0 && z.rir <= 4) o.rir = z.rir;
  if (z && Number.isFinite(z.gap) && z.gap >= 20 && z.gap <= 600) o.gap = Math.round(z.gap);
  const p = z && z.p;
  if (p && Number.isInteger(p.lo) && Number.isInteger(p.hi) && p.lo >= 0 && p.hi >= p.lo && p.hi <= 999 && Number.isFinite(p.w) && p.w > 0) o.p = { lo: p.lo, hi: p.hi, w: p.w, src: p.src === 'p' ? 'p' : 'o', ...(p.b ? { b: 1 } : {}) };
  return o;
}
function rirTxt(n) { return n >= 4 ? '4+' : String(n); }
function kindLetter(k) { return SET_KINDS[k] ? T(SET_KINDS[k][1]) : ''; }
function work(sets) { return (sets || []).filter(z => z && z.k !== 'w'); }
/* Series de aproximación hasta el peso de trabajo (aprox. 50, 70 y 85 %), redondeadas a 2,5 kg. */
function warmupSets(w, bar) {
  const out = [], min = bar ? 20 : 0;
  [[0.5, 8], [0.7, 5], [0.85, 3]].forEach(([p, r]) => { const x = Math.max(min, Math.round(w * p / 2.5) * 2.5); if (x > 0 && x < w && !out.some(o => o.w === x)) out.push({ w: x, r }); });
  if (bar && w > 30 && !out.some(o => o.w === 20)) out.unshift({ w: 20, r: 10 });
  return out.slice(-3);
}
/* Discos por lado para un peso total con barra. */
function plateSplit(total, bar, plates) {
  let side = (total - bar) / 2; const out = [];
  if (!(side > 0)) return null;
  (plates || [25, 20, 15, 10, 5, 2.5, 1.25]).forEach(p => { const n = Math.floor(side / p + 1e-9); if (n > 0) { out.push(n + ' × ' + fmt(p, 2)); side -= n * p; } });
  return { out, rest: side > 0.01 ? side * 2 : 0 };
}
/* Texto para compartir una sesión con amigos. */
function shareText(s) {
  const dn = s.day === 'LIBRE' && !s.dn ? T('una sesión libre') : dayName(s.day, s);
  const lines = [(S.profile.name ? T('{n} ha completado {d}', { n: S.profile.name, d: dn }) : T('He completado {d}', { d: dn })) + ' (' + flong(s.date) + ')'];
  const parts = [plural(nSets(s), 'serie', 'series')]; if (s.dur) parts.push(s.dur + ' min'); const v = vol(s); if (v) parts.push(fmt(v, 0) + ' kg ' + T('levantados'));
  lines.push(parts.join(', '));
  s.ex.forEach(e => { const t = exType(e.n), ws = work(e.sets); if (ws.length) lines.push('- ' + exLabel(e) + ': ' + ws.map(z => setTxt(t, z)).join(', ')); });
  return lines.join('\n');
}
function vol(s) { let v = 0; s.ex.forEach(e => { if (exType(e.n) !== 'w') return; work(e.sets).forEach(z => { if (z.w && z.r) v += z.w * z.r; }); }); return v; }
function nSets(s) { return s.ex.reduce((a, e) => a + work(e.sets).length, 0); }
/* grip: agarre con el que comparar; sin indicarlo, el último usado; '' compara con todo. */
function lastFor(name, exclude, grip) {
  if (grip === undefined) grip = lastGrip(name, exclude);
  const s = sortedSessions(), ok = gripFilter(name, grip, exclude);
  for (let i = s.length - 1; i >= 0; i--) { if (s[i].id === exclude || !sameGym(s[i], name)) continue; const e = s[i].ex.find(x => x.n === name); if (e && ok(e) && work(e.sets).length) return { date: s[i].date, sets: work(e.sets), grip, unmarked: !!grip && !e.grip }; }
  return null;
}
function bestFor(name, exclude, grip) {
  if (grip === undefined) grip = lastGrip(name, exclude);
  const t = exType(name), ok = gripFilter(name, grip, exclude, true); let b = null;
  S.sessions.forEach(s => { if (s.id === exclude) return; s.ex.forEach(e => { if (e.n !== name || !ok(e)) return; work(e.sets).forEach(z => { const m = metric(t, z); if (m != null && (b == null || m > b)) b = m; }); }); });
  return b;
}
function sessionsOf(R) { return sortedSessions().filter(x => x.rid ? x.rid === R.id : R.legacy && R.order.includes(x.day)); }
function nextDay() {
  const R = AR(), o = R.order; if (!o.length) return null;
  const s = sessionsOf(R), last = s[s.length - 1];
  return last && o.includes(last.day) ? o[(o.indexOf(last.day) + 1) % o.length] : o[0];
}
function dayType(date) {
  if (S.dayTypes[date]) return S.dayTypes[date];
  if (S.sessions.some(s => s.date === date)) return 'train';
  return S.settings.weekPattern[wdIdx(date)] || 'rest';
}
function weeklyGoal() { return Math.max(1, S.settings.weekPattern.filter(x => x === 'train').length); }
function dayName(k, s) {
  if (s && s.dn) return s.dn;
  const R = s && s.rid ? routineById(s.rid) || AR() : AR();
  return (R.days[k] && R.days[k].name) || (k === 'LIBRE' ? T('Sesión libre') : k);
}
/* Cada día de la rutina lleva el color de un disco, según su posición. */
function dayTone(k, rid) { const R = (rid && routineById(rid)) || AR(), i = R.order.indexOf(k); return i < 0 ? 'px' : 'p' + i % 5; }
function dayBadge(k) { return k === 'LIBRE' ? 'LIB' : k; }
function tLabel(k) { return T(S.settings.targets[k].label); }
/* Sobrecarga progresiva: cuando todas las series llegan al máximo del rango se sube la carga,
   con un salto pequeño (como mucho un 10 %, según las recomendaciones del ACSM de subir entre un 2 y un 10 %). */
function loadStep(top) {
  const inc = top < 10 ? 0.5 : top < 30 ? 1 : top < 80 ? 2.5 : 5;
  const cap = Math.max(0.5, top * 0.1);
  return Math.max(0.5, Math.floor(Math.min(inc, cap) * 2) / 2);
}
function suggest(e, last) {
  if (!last || tType(e) !== 'w' || !e.hi) return null;
  last = { date: last.date, sets: work(last.sets), grip: last.grip };
  if (!last.sets.some(z => z.w > 0)) return null;
  return coachSuggest(e, last, doubleProg(e, last));
}
/* Doble progresión, el modelo por defecto. */
function doubleProg(e, last) {
  const ws = last.sets.filter(z => z.w != null && z.w > 0);
  const top = Math.max(...ws.map(z => z.w));
  const need = Math.max(1, e.s || 1);
  /* solo se sube si las series previstas se hicieron con el peso más alto; los drop sets no cuentan */
  const straight = last.sets.filter(z => z.k !== 'd'), heavy = straight.filter(z => z.w === top), want = Math.max(1, Math.min(need, straight.length));
  const enough = last.sets.length >= need, hitAll = enough && heavy.length >= want && heavy.slice(0, want).every(z => z.r >= e.hi);
  if (hitAll) { const w = Math.round((top + loadStep(top)) * 2) / 2; return { kind: 'up', w, txt: T('Sube a {w} kg y vuelve a {lo} reps', { w: fmt(w), lo: e.lo }) }; }
  if (last.sets.filter(z => z.w === top).some(z => z.r < e.lo)) return { kind: 'hold', w: top, txt: T('Mantén {w} kg hasta llegar a {lo} reps en todas', { w: fmt(top), lo: e.lo }) };
  if (enough && heavy.length < want && heavy.every(z => z.r >= e.hi)) return { kind: 'hold', w: top, txt: T('Mantén {w} kg y haz con ese peso las {n} series', { w: fmt(top), n: want }) };
  return { kind: 'hold', w: top, txt: T('Mantén {w} kg y suma 1 rep hasta {hi}', { w: fmt(top), hi: e.hi }) };
}
function exDefaults(n, rows) {
  const r = routineEx(n), l = exInfo(n);
  const e = r ? Object.assign({}, r) : l ? newEx(l) : { n, s: 3, lo: 8, hi: 12, rir: '1-2', rest: S.settings.defaultRest || 90 };
  e.n = n; e.s = rows || e.s || 1; return e;
}
/* Ejercicio que sustituye a otro: conserva series, rango y descanso y adapta el tipo de registro. */
function swapped(e, to) {
  const o = Object.assign({}, e, { n: to }), l = exInfo(to);
  if (Array.isArray(e.alts)) o.alts = [e.n].concat(e.alts.filter(a => a !== to && a !== e.n)).slice(0, 4);
  delete o.g; delete o.per;
  if (l) {
    const from = tType(e), to2 = l.t || 'w';
    if (to2 === 'w') delete o.t; else o.t = to2;
    if (from !== to2 && (from === 'time' || from === 'dist' || to2 === 'time' || to2 === 'dist')) {
      if (to2 === 'time') { o.lo = 30; o.hi = 45; o.rir = '—'; o.rest = e.rest || 60; }
      else if (to2 === 'dist') { o.s = 1; o.lo = 20; o.hi = 40; o.rir = '—'; o.rest = 0; }
      else { o.lo = to2 === 'reps' ? 10 : 8; o.hi = to2 === 'reps' ? 15 : 12; o.rir = '1-2'; if (from === 'dist') { o.s = 3; o.rest = S.settings.defaultRest || 90; } }
    }
    if (l.custom && l.g) o.g = l.g;
  }
  return o;
}
function exList(d) {
  const skip = d.skip || {}, sw = d.swap || {}, R = draftRoutine(d), day = R.days[d.day];
  const base = (day ? day.ex : []).map(e => { const o = draftEx(e, d); return sw[e.n] ? swapped(o, sw[e.n]) : o; }).filter(e => e.s !== 0 && !skip[e.n]);
  const seen = new Set(base.map(e => e.n));
  (d.extra || []).forEach(e => { if (!seen.has(e.n) && !skip[e.n]) { base.push(Object.assign({}, e)); seen.add(e.n); } });
  Object.keys(d.vals).forEach(n => { if (!seen.has(n) && !skip[n]) { base.push(exDefaults(n, d.rows[n])); seen.add(n); } });
  /* orden cambiado durante la sesión */
  if (Array.isArray(d.order) && d.order.length) {
    const pos = n => { const i = d.order.indexOf(n); return i < 0 ? 1e4 : i; };
    base.forEach((e, i) => { e._i = i; });
    base.sort((a, b) => (pos(a.n) - pos(b.n)) || (a._i - b._i));
    base.forEach(e => { delete e._i; });
  }
  return base;
}
function plannedSets(d, list) { return list.reduce((a, e) => a + (d.rows[e.n] || e.s || 1), 0); }
function doneSets(d) { let c = 0; Object.values(d.vals).forEach(a => (a || []).forEach(v => { if (v && v.done) c++; })); return c; }
function elapsed(d) { if (!d) return 0; const end = d.pausedAt || Date.now(); return Math.max(0, end - d.startedAt - (d.pausedMs || 0)); }
/* Series con repeticiones escritas pero sin marcar, por ejercicio. */
function uncheckedSets(d, list) {
  return list.map(e => ({ n: e.n, c: (d.vals[e.n] || []).slice(0, d.rows[e.n] || e.s || 1).filter(v => v && !v.done && num(v.r) > 0).length })).filter(x => x.c);
}
/* Ejercicio actual: el primero con series pendientes. */
function currentEx(d, list) {
  for (let i = 0; i < list.length; i++) {
    const e = list[i], rows = d.rows[e.n] || e.s || 1, v = d.vals[e.n] || [];
    for (let j = 0; j < rows; j++) if (!(v[j] && v[j].done)) return { i, j, e, rows };
  }
  return null;
}
function needsBackup() { if (!S.sessions.length && !mvList().length) return false; const l = S.settings.lastExport; return !l || daysBetween(l.slice(0, 10), today()) >= 14; }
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
  S.sessions.forEach(s => { if (s.date < from || s.date > to) return; s.ex.forEach(e => { const g = groupOf(e.n); m[g] = (m[g] || 0) + work(e.sets).length; }); });
  return m;
}
/* Series semanales que planifica una rutina por grupo muscular, según las sesiones por semana. */
/* Día de cardio: marcado a mano o con todos sus ejercicios de cardio. */
function isCardioDay(D) { return !!(D && (D.cardio || (D.ex.length && D.ex.every(e => groupOf(e.n, e) === 'cardio')))); }
function routineWeekly(R) {
  const out = {}; if (!R.order.length) return out;
  const f = weeklyGoal() / R.order.length;
  R.order.forEach(k => R.days[k].ex.forEach(e => { const g = groupOf(e.n, e); if (g === 'mobility' || g === 'cardio') return; out[g] = (out[g] || 0) + (e.s || 0) * f; }));
  return out;
}
/* Pista de orden: un accesorio antes de un multiarticular que trabaja el mismo grupo. */
function orderHint(day) {
  const ex = day.ex;
  for (let i = 0; i < ex.length; i++) {
    const a = exInfo(ex[i].n); if (!a || a.custom || COMPOUND.includes(a.p) || a.p === 'mo' || a.p === 'hi' || a.p === 'cc') continue;
    for (let j = i + 1; j < ex.length; j++) {
      const b = exInfo(ex[j].n); if (!b || !COMPOUND.includes(b.p)) continue;
      if (b.m.concat(b.s).some(m => a.m.includes(m))) return { iso: ex[i].n, comp: ex[j].n };
    }
  }
  return null;
}
function prEvents() {
  const best = {}, out = [];
  sortedSessions().forEach(s => s.ex.forEach(e => {
    const t = exType(e.n); let cur = null, cs = null;
    work(e.sets).forEach(z => { const m = metric(t, z); if (m != null && (cur == null || m > cur)) { cur = m; cs = z; } });
    if (cur == null) return;
    if (best[e.n] != null && cur > best[e.n] + 1e-9) out.push({ n: e.n, date: s.date, txt: setTxt(t, cs) + (t === 'w' && cs.w ? ', ' + T('1RM est.') + ' ' + fmt(cur) + ' kg' : '') });
    if (best[e.n] == null || cur > best[e.n]) best[e.n] = cur;
  }));
  return out.reverse();
}
function bestList() {
  const m = {};
  sortedSessions().forEach(s => s.ex.forEach(e => {
    const t = exType(e.n);
    work(e.sets).forEach(z => { const v = metric(t, z); if (v != null && (!m[e.n] || v > m[e.n].v)) m[e.n] = { n: e.n, v, date: s.date, z, t }; });
  }));
  return Object.values(m);
}
function allExerciseNames() {
  const names = [], R = AR(); R.order.forEach(k => R.days[k].ex.forEach(e => { if (!names.includes(e.n)) names.push(e.n); }));
  S.sessions.forEach(s => s.ex.forEach(e => { if (!names.includes(e.n)) names.push(e.n); }));
  return names;
}

/* ---------- rutinas: limpieza y compartir ---------- */
/* Nombres de plantilla: mientras el usuario no los cambie, siguen el idioma elegido. */
function pair(x) { return Array.isArray(x) && x.length === 2 && x.every(v => typeof v === 'string') ? [x[0].slice(0, 60), x[1].slice(0, 60)] : null; }
function relabel() {
  let ch = false;
  const fix = o => { if (o.i18n && o.i18n.includes(o.name) && o.name !== L(o.i18n)) { o.name = L(o.i18n); ch = true; } };
  S.routines.forEach(r => {
    fix(r);
    r.order.forEach(k => {
      const D = r.days[k], old = D.name; fix(D);
      if (old !== D.name) S.sessions.forEach(s => { if (s.rid === r.id && s.dn === old) s.dn = D.name; });
    });
  });
  return ch;
}
function cleanRoutine(r) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.order) || !r.days || typeof r.days !== 'object') return null;
  const out = { name: String(r.name || 'Rutina').slice(0, 60), order: [], days: {} };
  if (pair(r.i18n)) out.i18n = pair(r.i18n);
  r.order.slice(0, 14).forEach(k => {
    const d = r.days[k]; if (!d || !Array.isArray(d.ex)) return;
    /* La clave del día se conserva porque el historial la usa; solo se cambia si no es válida o está repetida. */
    let key = /^D\d{1,3}$/.test(k) && !out.days[k] ? k : '';
    for (let n = 1; !key; n++) if (!out.days['D' + n] && !r.order.includes('D' + n)) key = 'D' + n;
    out.order.push(key);
    const c = x => Math.max(0, Math.min(900, Math.round(+x) || 0));
    out.days[key] = { name: String(d.name || key).slice(0, 60), ...(pair(d.i18n) ? { i18n: pair(d.i18n) } : {}), ...(d.cardio ? { cardio: true } : {}), ex: d.ex.slice(0, 40).map(e => {
      if (!e || !e.n) return null;
      const o = { n: canon(String(e.n).slice(0, 120)), s: Math.max(1, Math.min(12, Math.round(+e.s) || 3)), lo: Math.max(1, c(e.lo) || 8), hi: Math.max(1, c(e.hi) || 12), rir: String(e.rir == null ? '' : e.rir).slice(0, 10), rest: c(e.rest) };
      if (o.hi < o.lo) o.hi = o.lo;
      if (e.t === 'reps' || e.t === 'time' || e.t === 'dist') o.t = e.t;
      if (e.per) o.per = String(e.per).slice(0, 30);
      if (e.note) o.note = String(e.note).slice(0, 140);
      if (Array.isArray(e.alts)) { const al = e.alts.map(a => canon(String(a).slice(0, 120))).filter(a => a && a !== o.n); if (al.length) o.alts = [...new Set(al)].slice(0, 4); }
      if (e.nf) o.nf = true; if (e.ss) o.ss = true; if (e.pri) o.pri = true;
      if (Object.hasOwn(PROGS, e.prog)) o.prog = e.prog;
      const g = GROUP_L[e.g] ? e.g : GROUP_FROM_ES[e.g]; if (g) o.g = g;
      return o;
    }).filter(Boolean) };
  });
  const plan = cleanPlan(r.plan); if (plan) out.plan = plan;
  return out.order.length ? out : null;
}
function routinePayload(r) {
  const videos = {}; r.order.forEach(k => r.days[k].ex.forEach(e => [e.n].concat(e.alts || []).forEach(n => { if (S.videos[n]) videos[n] = S.videos[n]; })));
  const o = { app: 'cuaderno-rutina', v: 2, name: r.name, order: r.order, days: r.days }; if (r.plan) o.plan = r.plan; if (Object.keys(videos).length) o.videos = videos; return o;
}
function shareCode(r) { return b64e(routinePayload(r)); }
function shareLink(r) { return location.href.split('#')[0] + '#r=' + shareCode(r); }
/* ---------- vídeos ---------- */
/* Id de YouTube a partir de un enlace (watch, youtu.be, shorts, embed) o del id suelto. */
function ytId(u) {
  u = String(u || '').trim();
  const m = u.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/) || u.match(/^([A-Za-z0-9_-]{11})$/);
  return m ? m[1] : null;
}
function cleanVideos(o) { const r = {}; if (o && typeof o === 'object') Object.keys(o).slice(0, 600).forEach(k => { const id = ytId(o[k]); if (id) r[canon(String(k).slice(0, 120))] = id; }); return r; }
/* Añade vídeos recibidos sin pisar los que ya tengas elegidos. */
function mergeVideos(o) { const v = cleanVideos(o); let n = 0; Object.keys(v).forEach(k => { if (!S.videos[k]) { S.videos[k] = v[k]; n++; } }); return n; }
function videoSearchUrl(n) {
  const q = LANG === 'en' ? exName(n) + ' exercise proper form' : exName(n) + ' ejercicio técnica correcta';
  return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
}
function parseShared(txt) {
  let t = String(txt || '').trim(); if (!t) throw new Error(T('Pega un código o un enlace'));
  const m = t.match(/#r=([A-Za-z0-9_-]+)/); if (m) t = m[1];
  let o; try { o = t[0] === '{' ? JSON.parse(t) : b64d(t); } catch (e) { throw new Error(T('El código no es válido')); }
  const vids = o && o.videos;
  if (o && o.routine) o = o.routine;
  const r = cleanRoutine(o);
  if (r && vids) mergeVideos(vids); if (!r) throw new Error(T('No he encontrado ninguna rutina en ese código'));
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
const FONT = 'Archivo,system-ui,sans-serif';
function lineChart(series, o = {}) {
  const W = 360, H = 210, L = 40, R = 10, T = 18, B = 26;
  const all = series.flatMap(s => s.pts); if (!all.length) return '';
  const ts = all.map(p => parseD(p.d).getTime()), x0 = Math.min(...ts), x1 = Math.max(...ts);
  let ys = all.map(p => p.y); series.forEach(s => (s.band || []).forEach(p => ys.push(p.lo, p.hi))); if (o.ref != null) ys.push(o.ref);
  const sc = niceScale(Math.min(...ys), Math.max(...ys));
  const X = d => x1 === x0 ? L + (W - L - R) / 2 : L + (parseD(d).getTime() - x0) / (x1 - x0) * (W - L - R);
  const Y = v => T + (sc.hi - v) / (sc.hi - sc.lo) * (H - T - B);
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Evolución') + '">';
  for (let v = sc.lo; v <= sc.hi + 1e-9; v += sc.step) { const y = Y(v).toFixed(1); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (L - 8) + '" y="' + (+y + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + fmt(v) + '</text>'; }
  if (o.ref != null) { const y = Y(o.ref).toFixed(1); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--good)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="' + (W - R) + '" y="' + (y - 6) + '" text-anchor="end" font-size="11" fill="var(--good)" font-family="' + FONT + '" font-weight="600">' + esc(o.refLabel || '') + '</text>'; }
  series.forEach(s => { if (s.band) g += '<polygon points="' + s.band.map(p => X(p.d) + ',' + Y(p.hi)).concat(s.band.slice().reverse().map(p => X(p.d) + ',' + Y(p.lo))).join(' ') + '" fill="var(--muted)" opacity=".22"/>'; });
  series.forEach(s => {
    const Pt = s.pts.map(p => [X(p.d), Y(p.y)]); if (!Pt.length) return;
    if (s.area && Pt.length > 1) g += '<path d="M' + Pt[0][0] + ' ' + (H - B) + ' L' + Pt.map(p => p.join(' ')).join(' L') + ' L' + Pt[Pt.length - 1][0] + ' ' + (H - B) + ' Z" fill="var(--accent-soft)" opacity=".75"/>';
    if (Pt.length > 1 && s.w !== 0) g += '<polyline points="' + Pt.map(p => p.join(',')).join(' ') + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.w ?? 2.25) + '" stroke-linejoin="round" stroke-linecap="round"' + (s.dash ? ' stroke-dasharray="' + s.dash + '"' : '') + '/>';
    if (s.dots) Pt.forEach((p, i) => { const end = i === Pt.length - 1, pr = s.pts[i].pr && !end; g += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (end ? 5 : pr ? 4.5 : 3) + '" fill="' + (end ? s.color : pr ? 'var(--warn)' : 'var(--surface)') + '" stroke="' + (pr ? 'var(--warn)' : s.color) + '" stroke-width="2"/>'; });
  });
  const main = series[0], lp = main.pts[main.pts.length - 1];
  if (lp) { const px = X(lp.d), py = Y(lp.y); g += '<text x="' + Math.min(px, W - R) + '" y="' + Math.max(12, py - 11) + '" text-anchor="' + (main.pts.length > 1 ? 'end' : 'middle') + '" font-size="12.5" font-weight="700" fill="var(--ink)" font-family="' + FONT + '">' + fmt(lp.y) + '</text>'; }
  const f = all.reduce((a, p) => p.d < a ? p.d : a, all[0].d), l = all.reduce((a, p) => p.d > a ? p.d : a, all[0].d);
  g += '<text x="' + L + '" y="' + (H - 8) + '" font-size="11" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + fdate(f) + '</text>';
  if (l !== f) g += '<text x="' + (W - R) + '" y="' + (H - 8) + '" text-anchor="end" font-size="11" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + fdate(l) + '</text>';
  if (x1 - x0 >= 20 * 86400000) { const md = new Date((x0 + x1) / 2), mi = md.getFullYear() + '-' + String(md.getMonth() + 1).padStart(2, '0') + '-' + String(md.getDate()).padStart(2, '0'); g += '<text x="' + ((L + W - R) / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + fdate(mi) + '</text>'; }
  return g + '</svg>';
}
function barChart(data, o = {}) {
  const W = 360, H = 190, L = 28, R = 4, T = 16, B = 24;
  const max = Math.max(1, ...data.map(d => d.y)), sc = niceScale(0, max);
  const bw = (W - L - R) / data.length, Y = v => T + (sc.hi - v) / (sc.hi - sc.lo) * (H - T - B);
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">';
  for (let v = 0; v <= sc.hi + 1e-9; v += sc.step) { const y = Y(v).toFixed(1); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="' + (+y + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + fmt(v, o.dec || 0) + '</text>'; }
  data.forEach((d, i) => {
    const x = L + i * bw + bw * 0.18, w = bw * 0.64, y = Y(d.y), h = Y(0) - y, cur = i === data.length - 1;
    if (d.y > 0) g += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + (cur ? 'var(--accent)' : 'var(--accent-soft)') + '" stroke="var(--accent)" stroke-width="' + (cur ? 0 : 1) + '"/>';
    if (d.y > 0) g += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" text-anchor="middle" font-size="11" fill="var(--ink)" font-family="' + FONT + '" font-weight="600">' + fmt(d.y, o.dec || 0) + '</text>';
    if (data.length <= 8 || (data.length - 1 - i) % 2 === 0) g += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="' + FONT + '" font-weight="600">' + esc(d.label) + '</text>';
  });
  return g + '</svg>';
}
