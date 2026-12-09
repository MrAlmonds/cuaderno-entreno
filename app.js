'use strict';
/* Cuaderno de entreno · PWA. Datos en IndexedDB (con copia en localStorage), sin servidor. */
const APP_VERSION = '2.0.0';

const DEFAULT_ROUTINE = {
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
const DEFAULT_TARGETS = {
  train: { label: 'Entreno', kcal: 2450, p: 170, c: 285, f: 70 },
  bike: { label: 'Bici', kcal: 2050, p: 170, c: 195, f: 65 },
  rest: { label: 'Descanso', kcal: 1850, p: 170, c: 145, f: 65 }
};
const TIPS = {
  train: 'Pon el 60-70 % de los carbohidratos en las comidas de antes y después del entreno.',
  bike: 'Carbohidratos sobre todo en desayuno y comida: son las comidas que alimentan los trayectos.',
  rest: 'Fruta, verdura y una ración de almidón. Si mañana toca gimnasio, ponla en la cena.'
};
const TITLES = { hoy: 'Hoy', entreno: 'Entreno', progreso: 'Progreso', historial: 'Historial', ajustes: 'Ajustes' };
const clone = o => JSON.parse(JSON.stringify(o));

function freshState() {
  return { v: 2, sessions: [], metrics: [], routine: clone(DEFAULT_ROUTINE),
    settings: { targets: clone(DEFAULT_TARGETS), waistGoal: 86, lastExport: null, sound: true },
    dayTypes: {}, draft: null };
}
function migrate(s) {
  const f = freshState();
  if (!s || typeof s !== 'object') return f;
  const out = Object.assign(f, s);
  out.settings = Object.assign(freshState().settings, s.settings || {});
  out.settings.targets = Object.assign(clone(DEFAULT_TARGETS), (s.settings || {}).targets || {});
  if (!out.routine || !Array.isArray(out.routine.order) || !out.routine.days) out.routine = clone(DEFAULT_ROUTINE);
  out.sessions = Array.isArray(out.sessions) ? out.sessions : [];
  out.metrics = Array.isArray(out.metrics) ? out.metrics : [];
  out.dayTypes = out.dayTypes || {};
  if (out.draft && (!out.draft.vals || !out.draft.day)) out.draft = null;
  if (out.draft && !out.draft.rows) out.draft.rows = {};
  return out;
}

/* ---------- almacenamiento ---------- */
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
  async get() {
    try {
      this.db = this.db || await this.open();
      const v = await new Promise((res, rej) => {
        const q = this.db.transaction('kv').objectStore('kv').get('state');
        q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error);
      });
      if (v) return v;
    } catch (e) { /* cae a localStorage */ }
    try { return JSON.parse(localStorage.getItem('cuaderno_state') || 'null'); } catch (e) { return null; }
  },
  async put(v) {
    let ok = false;
    try {
      this.db = this.db || await this.open();
      await new Promise((res, rej) => {
        const tx = this.db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(v, 'state');
        tx.oncomplete = res; tx.onerror = () => rej(tx.error);
      });
      ok = true;
    } catch (e) { /* sigue con localStorage */ }
    try { localStorage.setItem('cuaderno_state', JSON.stringify(v)); ok = true; } catch (e) { /* lleno o bloqueado */ }
    if (!ok) toast('No se pudo guardar en el teléfono. Exporta una copia.');
  }
};
let S = freshState();
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(flush, 250); }
function flush() { clearTimeout(saveT); saveT = null; Store.put(clone(S)); }

const ui = { tab: 'hoy', prog: 'fuerza', progEx: null, confirm: null, summary: null, timer: null, installEvt: null, cur: [], ac: null, wake: null };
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
function fdate(s) { const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y.slice(2); }
function flong(s) { return parseD(s).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }); }
function daysBetween(a, b) { return Math.round((parseD(b) - parseD(a)) / 86400000); }
function mmss(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2800); }

/* ---------- dominio ---------- */
function tType(e) { return e && e.t && e.t !== 'w' ? e.t : 'w'; }
function sortedSessions() { return S.sessions.slice().sort((a, b) => a.date === b.date ? (a.ts || 0) - (b.ts || 0) : a.date < b.date ? -1 : 1); }
function routineEx(name) { for (const k of S.routine.order) { const e = (S.routine.days[k]?.ex || []).find(x => x.n === name); if (e) return e; } return null; }
function exType(name) {
  const e = routineEx(name); if (e) return tType(e);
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
  const s = sortedSessions(), o = S.routine.order, last = s[s.length - 1];
  return last && o.includes(last.day) ? o[(o.indexOf(last.day) + 1) % o.length] : o[0];
}
function dayType(date) {
  if (S.dayTypes[date]) return S.dayTypes[date];
  if (S.sessions.some(s => s.date === date)) return 'train';
  return ['rest', 'train', 'bike', 'train', 'bike', 'train', 'rest'][parseD(date).getDay()];
}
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
function exList(d) {
  const base = (S.routine.days[d.day]?.ex || []).map(e => Object.assign({}, e));
  Object.keys(d.vals).forEach(n => { if (!base.some(e => e.n === n)) { const r = routineEx(n); base.push(Object.assign({ n, s: d.rows[n] || 1, rest: 90 }, r || { t: exType(n) === 'w' ? undefined : exType(n) }, { n })); } });
  return base;
}
function plannedSets(d, list) { return list.reduce((a, e) => a + (d.rows[e.n] || e.s || 1), 0); }
function doneSets(d) { let c = 0; Object.values(d.vals).forEach(a => (a || []).forEach(v => { if (v && v.done) c++; })); return c; }
function needsBackup() { if (!S.sessions.length) return false; const l = S.settings.lastExport; return !l || daysBetween(l.slice(0, 10), today()) >= 14; }

/* ---------- gráficos ---------- */
function niceScale(lo, hi) {
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  return { lo: Math.floor(lo / step) * step, hi: Math.ceil(hi / step) * step, step };
}
function lineChart(series, o = {}) {
  const W = 360, H = 210, L = 40, R = 10, T = 18, B = 26;
  const all = series.flatMap(s => s.pts); if (!all.length) return '';
  const ts = all.map(p => parseD(p.d).getTime()), x0 = Math.min(...ts), x1 = Math.max(...ts);
  let ys = all.map(p => p.y); if (o.ref != null) ys.push(o.ref);
  const sc = niceScale(Math.min(...ys), Math.max(...ys));
  const X = d => x1 === x0 ? L + (W - L - R) / 2 : L + (parseD(d).getTime() - x0) / (x1 - x0) * (W - L - R);
  const Y = v => T + (sc.hi - v) / (sc.hi - sc.lo) * (H - T - B);
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Evolución') + '">';
  for (let v = sc.lo; v <= sc.hi + 1e-9; v += sc.step) { const y = Y(v).toFixed(1); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (L - 8) + '" y="' + (+y + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)" font-family="ui-monospace,monospace">' + fmt(v) + '</text>'; }
  if (o.ref != null) { const y = Y(o.ref).toFixed(1); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--good)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="' + (W - R) + '" y="' + (y - 6) + '" text-anchor="end" font-size="11" fill="var(--good)">' + esc(o.refLabel || '') + '</text>'; }
  series.forEach(s => {
    const P = s.pts.map(p => [X(p.d), Y(p.y)]); if (!P.length) return;
    if (s.area && P.length > 1) g += '<path d="M' + P[0][0] + ' ' + (H - B) + ' L' + P.map(p => p.join(' ')).join(' L') + ' L' + P[P.length - 1][0] + ' ' + (H - B) + ' Z" fill="var(--accent-soft)" opacity=".75"/>';
    if (P.length > 1 && s.w !== 0) g += '<polyline points="' + P.map(p => p.join(',')).join(' ') + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.w ?? 2.25) + '" stroke-linejoin="round" stroke-linecap="round"' + (s.dash ? ' stroke-dasharray="' + s.dash + '"' : '') + '/>';
    if (s.dots) P.forEach((p, i) => { const end = i === P.length - 1; g += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (end ? 5 : 3) + '" fill="' + (end ? s.color : 'var(--surface)') + '" stroke="' + s.color + '" stroke-width="2"/>'; });
  });
  const main = series[0], lp = main.pts[main.pts.length - 1];
  if (lp) { const px = X(lp.d), py = Y(lp.y); g += '<text x="' + Math.min(px, W - R) + '" y="' + Math.max(12, py - 11) + '" text-anchor="' + (main.pts.length > 1 ? 'end' : 'middle') + '" font-size="12.5" font-weight="700" fill="var(--ink)" font-family="ui-monospace,monospace">' + fmt(lp.y) + '</text>'; }
  const f = all.reduce((a, p) => p.d < a ? p.d : a, all[0].d), l = all.reduce((a, p) => p.d > a ? p.d : a, all[0].d);
  g += '<text x="' + L + '" y="' + (H - 8) + '" font-size="11" fill="var(--muted)">' + fdate(f) + '</text>';
  if (l !== f) g += '<text x="' + (W - R) + '" y="' + (H - 8) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + fdate(l) + '</text>';
  return g + '</svg>';
}
function barChart(data, o = {}) {
  const W = 360, H = 190, L = 28, R = 4, T = 16, B = 24;
  const max = Math.max(1, ...data.map(d => d.y)), sc = niceScale(0, max);
  const bw = (W - L - R) / data.length, Y = v => T + (sc.hi - v) / (sc.hi - sc.lo) * (H - T - B);
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">';
  for (let v = 0; v <= sc.hi + 1e-9; v += sc.step) { const y = Y(v).toFixed(1); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="' + (+y + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)" font-family="ui-monospace,monospace">' + fmt(v, 0) + '</text>'; }
  data.forEach((d, i) => {
    const x = L + i * bw + bw * 0.18, w = bw * 0.64, y = Y(d.y), h = Y(0) - y, cur = i === data.length - 1;
    if (d.y > 0) g += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + (cur ? 'var(--accent)' : 'var(--accent-soft)') + '" stroke="var(--accent)" stroke-width="' + (cur ? 0 : 1) + '"/>';
    if (d.y > 0) g += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" text-anchor="middle" font-size="11" fill="var(--ink)" font-family="ui-monospace,monospace">' + fmt(d.y, 0) + '</text>';
    g += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle" font-size="10" fill="var(--muted)">' + esc(d.label) + '</text>';
  });
  return g + '</svg>';
}

/* ---------- vistas ---------- */
function render() {
  document.querySelectorAll('.tabbar button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false'));
  $('#ttl').textContent = TITLES[ui.tab];
  $('#tdot').hidden = !S.draft;
  $('#hsub').textContent = ui.tab === 'entreno' && S.draft ? '' : S.sessions.length + ' sesiones';
  const fid = document.activeElement && document.activeElement.id;
  ({ hoy: vHoy, entreno: vEntreno, progreso: vProg, historial: vHist, ajustes: vAjustes })[ui.tab]();
  if (fid) { const el = document.getElementById(fid); if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) el.focus({ preventScroll: true }); }
  renderTimer(); keepAwake();
}
function stat(v, l) { return '<div class="stat"><b>' + v + '</b><span>' + l + '</span></div>'; }

function vHoy() {
  const t = today(), type = dayType(t), tg = S.settings.targets[type];
  let h = '';
  if (ui.summary) {
    const m = ui.summary;
    h += '<section class="card ok"><div class="eyebrow">Sesión guardada</div><h2>' + esc(m.day) + ' · ' + esc(m.name) + '</h2><div class="stats">' + stat(m.sets, 'series') + stat(fmt(m.vol, 0) + ' kg', 'volumen') + stat(m.dur ? m.dur + ' min' : '—', 'duración') + '</div>';
    if (m.prs.length) h += '<ul class="prs">' + m.prs.map(p => '<li><span class="chip pr">Récord</span> ' + esc(p.n) + ' · ' + esc(p.txt) + '</li>').join('') + '</ul>';
    h += '<div><button class="btn ghost small" data-act="dismiss">Cerrar</button></div></section>';
  }
  if (!S.sessions.length && !S.metrics.length) {
    h += '<section class="card accent"><h2>Trae tus datos</h2><p>En la app anterior, abre Historial y pulsa <b>Exportar copia</b>. Luego importa ese archivo aquí y tendrás todas tus sesiones y medidas.</p><div><button class="btn" data-act="goimport">Importar mis datos</button></div></section>';
  } else if (needsBackup()) {
    h += '<section class="card warn"><p><b>Haz una copia de seguridad.</b> Tus datos solo están en este teléfono. ' + (S.settings.lastExport ? 'La última es de hace ' + daysBetween(S.settings.lastExport.slice(0, 10), t) + ' días.' : 'Aún no has hecho ninguna.') + '</p><div><button class="btn small" data-act="export">Exportar copia</button></div></section>';
  }
  if (S.draft) {
    const d = S.draft, list = exList(d), D = S.routine.days[d.day] || { name: '' };
    h += '<section class="card hero"><div class="eyebrow">Sesión en curso</div><h2>' + esc(d.day) + ' · ' + esc(D.name) + '</h2><p class="muted">' + doneSets(d) + ' de ' + plannedSets(d, list) + ' series hechas</p><div><button class="btn" data-act="go" data-tab="entreno">Continuar</button></div></section>';
  } else {
    const nx = nextDay(), D = S.routine.days[nx];
    h += '<section class="card hero"><div class="eyebrow">Siguiente sesión</div><h2>' + esc(nx) + ' · ' + esc(D.name) + '</h2><p class="muted">' + D.ex.length + ' ejercicios · ' + D.ex.reduce((a, e) => a + (e.s || 0), 0) + ' series</p><div><button class="btn" data-act="start" data-day="' + esc(nx) + '">Empezar entreno</button></div></section>';
  }
  h += '<section class="card"><div class="eyebrow">' + esc(flong(t)) + '</div><div class="seg" role="radiogroup" aria-label="Tipo de día">' +
    ['train', 'bike', 'rest'].map(k => '<button role="radio" aria-checked="' + (k === type) + '" data-act="daytype" data-v="' + k + '">' + esc(S.settings.targets[k].label) + '</button>').join('') +
    '</div><div class="kcal"><b>' + fmt(tg.kcal, 0) + '</b><span>kcal objetivo</span></div><div class="macros">' +
    '<div class="macro"><b>' + fmt(tg.p, 0) + ' g</b><span>Proteína</span></div><div class="macro"><b>' + fmt(tg.c, 0) + ' g</b><span>Carbohidratos</span></div><div class="macro"><b>' + fmt(tg.f, 0) + ' g</b><span>Grasa</span></div></div><p class="muted small">' + TIPS[type] + '</p></section>';
  const mon = monday(t), names = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  let wk = '', cnt = 0, wsets = 0;
  for (let i = 0; i < 7; i++) {
    const dd = addDays(mon, i), ss = S.sessions.filter(s => s.date === dd);
    cnt += ss.length; ss.forEach(s => (wsets += nSets(s)));
    const dt = dayType(dd);
    wk += '<div class="' + (dd === t ? 'today' : '') + '"><i class="' + (ss.length ? 'on' : dt === 'bike' ? 'bike' : '') + '" title="' + esc(S.settings.targets[dt].label) + '">' + (ss.length ? esc(ss[0].day) : dt === 'bike' ? 'bici' : '') + '</i>' + names[i] + '</div>';
  }
  h += '<section class="card"><div class="row between"><div class="eyebrow">Esta semana</div><span class="small muted">' + cnt + ' de 3 sesiones · ' + wsets + ' series</span></div><div class="week">' + wk + '</div></section>';
  const ws = S.metrics.filter(m => m.weight != null).sort((a, b) => a.date < b.date ? -1 : 1);
  const lastW = ws[ws.length - 1], avg = lastW ? avg7(ws, lastW.date) : null;
  h += '<section class="card"><div class="row between"><div class="eyebrow">Peso y cintura</div><span class="small muted">' + (avg != null ? 'Media 7 días: ' + fmt(avg) + ' kg' : 'Pésate 3-4 mañanas por semana') + '</span></div>' + measureForm() + '</section>';
  view.innerHTML = h;
}
function avg7(ws, date) { const from = addDays(date, -6); const a = ws.filter(m => m.date >= from && m.date <= date); return a.length ? a.reduce((x, m) => x + m.weight, 0) / a.length : null; }
function measureForm() {
  return '<form class="mform" id="mform"><label class="fld" for="mdate">Fecha<input type="date" id="mdate" value="' + today() + '"></label><label class="fld" for="mw">Peso (kg)<input id="mw" inputmode="decimal" placeholder="82,0" autocomplete="off"></label><label class="fld" for="mc">Cintura (cm)<input id="mc" inputmode="decimal" placeholder="92" autocomplete="off"></label><button class="btn ghost" type="submit">Guardar medida</button></form>';
}

function vEntreno() {
  const d = S.draft;
  if (!d) {
    const nx = nextDay();
    let h = '<section class="card"><div class="eyebrow">Elige la sesión</div><div class="daychips">';
    S.routine.order.forEach(k => { h += '<button class="daychip' + (k === nx ? ' next' : '') + '" data-act="start" data-day="' + esc(k) + '"><b>' + esc(k) + '</b><span>' + esc(S.routine.days[k].name) + '</span>' + (k === nx ? '<i class="tag">Toca</i>' : '') + '</button>'; });
    h += '</div><p class="muted small">La rotación es ' + S.routine.order.join(' → ') + '. Si un día no puedes ir, haz la siguiente cuando vuelvas.</p></section>';
    view.innerHTML = h; return;
  }
  const D = S.routine.days[d.day] || { name: '' }, list = exList(d); ui.cur = list;
  const done = doneSets(d), plan = plannedSets(d, list);
  let h = '<section class="card"><div class="sesshead"><div><div class="eyebrow">' + (d.editingId ? 'Editando sesión' : 'En curso · <span id="elapsed">' + mmss((Date.now() - d.startedAt) / 1000) + '</span>') + '</div><h2>' + esc(d.day) + ' · ' + esc(D.name) + '</h2></div><div class="prog"><b>' + done + '/' + plan + '</b><span>series</span></div></div><div class="pbar"><i style="width:' + Math.min(100, plan ? done / plan * 100 : 0) + '%"></i></div>';
  h += '<label class="fld" for="sdate">Fecha<input type="date" id="sdate" value="' + esc(d.date) + '"></label></section>';
  list.forEach((e, i) => { h += exCard(e, i, d); });
  h += '<label class="fld" for="snote">Notas<textarea id="snote" placeholder="Sensaciones, molestias, máquina ocupada…">' + esc(d.note || '') + '</textarea></label>';
  h += '<p class="muted small">El ✓ marca la serie y arranca el descanso. Si la dejas vacía, copia lo que pone en gris.</p>';
  if (ui.confirm === 'discard') h += '<div class="savebar"><button class="btn danger" data-act="discard-yes">' + (d.editingId ? 'Descartar cambios' : 'Borrar esta sesión') + '</button><button class="btn ghost" data-act="cancel">Seguir</button></div>';
  else h += '<div class="savebar"><button class="btn ghost" data-act="discard" style="flex:0 0 auto">Descartar</button><button class="btn" data-act="save">' + (d.editingId ? 'Guardar cambios' : 'Terminar y guardar') + '</button></div>';
  view.innerHTML = h;
}
function exCard(e, i, d) {
  const t = tType(e), vals = d.vals[e.n] || [], rows = d.rows[e.n] || e.s || 1;
  const last = lastFor(e.n, d.editingId), sg = suggest(e, last);
  let allDone = true; for (let j = 0; j < rows; j++) if (!(vals[j] && vals[j].done)) allDone = false;
  const range = e.lo != null ? (e.lo === e.hi ? e.lo : e.lo + '-' + e.hi) : '';
  const target = (e.s || rows) + ' × ' + range + (t === 'time' ? ' s' : '') + (e.per ? ' ' + e.per : '') + (e.rir ? ' · RIR ' + e.rir : '');
  let h = '<article class="ex' + (allDone ? ' alldone' : '') + '"><header><span class="num">' + (allDone ? '✓' : i + 1) + '</span><div class="hd"><h3>' + esc(e.n) + '</h3><div class="target">' + esc(target) + '</div></div><div class="chips">' +
    (sg && sg.kind === 'up' ? '<span class="chip up">Sube peso</span>' : '') + (e.ss ? '<span class="chip ss">Superserie</span>' : '') + (e.nf ? '<span class="chip nf">Sin fallo</span>' : '') + '</div></header>';
  h += '<div class="line">' + (last ? 'Última (' + fdate(last.date) + '): ' + esc(last.sets.map(z => setTxt(t, z)).join(' · ')) : 'Sin registros todavía') + '</div>';
  if (sg) h += '<div class="line sg' + (sg.kind === 'up' ? '' : ' hold') + '">' + esc(sg.txt) + '</div>';
  h += '<div class="sets">';
  for (let j = 0; j < rows; j++) {
    const v = vals[j] || {}, ls = last && last.sets[j];
    const phW = sg && sg.kind === 'up' ? sg.w : ls && ls.w != null ? ls.w : sg ? sg.w : null;
    const phR = ls ? ls.r : '';
    h += '<div class="set' + (t !== 'w' ? ' nw' : '') + (v.done ? ' done' : '') + '"><span class="sn">' + (j + 1) + '</span>';
    if (t === 'w') h += '<div class="unit"><input id="w-' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" data-k="w" inputmode="decimal" autocomplete="off" aria-label="Peso, serie ' + (j + 1) + '" placeholder="' + fmtIn(phW) + '" value="' + esc(v.w ?? '') + '"><em>kg</em></div>';
    h += '<div class="unit"><input id="r-' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" data-k="r" inputmode="numeric" autocomplete="off" aria-label="' + (t === 'time' ? 'Segundos' : 'Repeticiones') + ', serie ' + (j + 1) + '" placeholder="' + esc(phR) + '" value="' + esc(v.r ?? '') + '"><em>' + (t === 'time' ? 's' : 'reps') + '</em></div>';
    h += '<button class="check" data-act="check" data-i="' + i + '" data-j="' + j + '" aria-pressed="' + !!v.done + '" aria-label="Serie ' + (j + 1) + ' hecha"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button></div>';
  }
  h += '</div><div class="exfoot"><button class="link" data-act="addset" data-i="' + i + '">+ Serie</button>' + (rows > 1 ? '<button class="link" data-act="delset" data-i="' + i + '">− Serie</button>' : '') + (e.rest ? '<button class="link" data-act="rest" data-i="' + i + '">Descanso ' + mmss(e.rest) + '</button>' : '') + '</div></article>';
  return h;
}

function allExerciseNames() {
  const names = []; S.routine.order.forEach(k => S.routine.days[k].ex.forEach(e => { if (!names.includes(e.n)) names.push(e.n); }));
  S.sessions.forEach(s => s.ex.forEach(e => { if (!names.includes(e.n)) names.push(e.n); }));
  return names;
}
function vProg() {
  let h = '<div class="seg" role="radiogroup" aria-label="Vista">' + [['fuerza', 'Fuerza'], ['volumen', 'Volumen'], ['cuerpo', 'Cuerpo']].map(([k, l]) => '<button role="radio" aria-checked="' + (ui.prog === k) + '" data-act="prog" data-v="' + k + '">' + l + '</button>').join('') + '</div>';
  if (ui.prog === 'fuerza') h += progFuerza(); else if (ui.prog === 'volumen') h += progVolumen(); else h += progCuerpo();
  view.innerHTML = h;
}
function progFuerza() {
  const names = allExerciseNames();
  const withData = names.filter(n => S.sessions.some(s => s.ex.some(e => e.n === n)));
  if (!ui.progEx || !names.includes(ui.progEx)) ui.progEx = withData[0] || names[0];
  let h = '<section class="card"><label class="fld" for="psel">Ejercicio<select id="psel">';
  S.routine.order.forEach(k => { h += '<optgroup label="' + esc(k + ' · ' + S.routine.days[k].name) + '">'; S.routine.days[k].ex.forEach(e => { h += '<option' + (e.n === ui.progEx ? ' selected' : '') + '>' + esc(e.n) + '</option>'; }); h += '</optgroup>'; });
  const extra = names.filter(n => !routineEx(n));
  if (extra.length) { h += '<optgroup label="Fuera de la rutina">'; extra.forEach(n => { h += '<option' + (n === ui.progEx ? ' selected' : '') + '>' + esc(n) + '</option>'; }); h += '</optgroup>'; }
  h += '</select></label>';
  const t = exType(ui.progEx), pts = [], rowsT = [];
  sortedSessions().forEach(s => { const e = s.ex.find(x => x.n === ui.progEx); if (!e) return; let best = null, bs = null; e.sets.forEach(z => { const m = metric(t, z); if (m != null && (best == null || m > best)) { best = m; bs = z; } }); if (best != null) { pts.push({ d: s.date, y: best }); rowsT.push({ date: s.date, sets: e.sets, best: bs }); } });
  const unit = t === 'w' ? 'kg' : t === 'time' ? 's' : 'reps';
  if (!pts.length) { h += '<p class="empty">Todavía no hay series de este ejercicio.</p></section>'; return h; }
  const first = pts[0].y, lastp = pts[pts.length - 1].y, max = Math.max(...pts.map(p => p.y));
  h += '<div class="stats">' + stat(fmt(lastp) + ' ' + unit, t === 'w' ? '1RM est. último' : 'Mejor serie, última') + stat(fmt(max) + ' ' + unit, 'Mejor marca') + stat((lastp >= first ? '+' : '') + fmt(first ? (lastp - first) / first * 100 : 0) + ' %', 'Desde el inicio') + '</div>';
  h += '<div class="chart">' + lineChart([{ pts, color: 'var(--accent)', area: true, dots: true }], { label: 'Evolución de ' + ui.progEx }) + '</div>';
  if (t === 'w') h += '<p class="muted small">1RM estimado (Epley) de la mejor serie de cada sesión: permite comparar días con distinto peso y repeticiones.</p>';
  h += '<div class="tablewrap"><table class="t"><thead><tr><th>Fecha</th><th style="text-align:right">Series</th></tr></thead><tbody>' + rowsT.slice(-8).reverse().map(r => '<tr><td>' + fdate(r.date) + '</td><td class="m">' + esc(r.sets.map(z => setTxt(t, z)).join(' · ')) + '</td></tr>').join('') + '</tbody></table></div></section>';
  return h;
}
function progVolumen() {
  const cur = monday(today()), weeks = [];
  for (let i = 9; i >= 0; i--) { const m = addDays(cur, -7 * i); weeks.push({ m, sets: 0, vol: 0, n: 0, upper: 0, lower: 0 }); }
  S.sessions.forEach(s => { const w = weeks.find(x => x.m === monday(s.date)); if (!w) return; w.sets += nSets(s); w.vol += vol(s); w.n++; const up = /upper/i.test((S.routine.days[s.day] || {}).name || ''); if (up) w.upper += nSets(s); else w.lower += nSets(s); });
  const has = weeks.some(w => w.n);
  let h = '<section class="card"><div class="eyebrow">Series por semana · últimas 10</div>';
  if (!has) return h + '<p class="empty">Cuando guardes sesiones verás aquí el volumen semanal.</p></section>';
  h += '<div class="chart">' + barChart(weeks.map(w => ({ label: +w.m.slice(8) + '/' + +w.m.slice(5, 7), y: w.sets })), { label: 'Series por semana' }) + '</div>';
  const cw = weeks[weeks.length - 1], act = weeks.filter(w => w.n);
  h += '<div class="stats">' + stat(cw.n + '/3', 'sesiones esta semana') + stat(fmt(act.reduce((a, w) => a + w.n, 0) / act.length), 'sesiones/semana de media') + stat(fmt(cw.vol / 1000, 1) + ' t', 'tonelaje esta semana') + '</div></section>';
  h += '<section class="card"><div class="eyebrow">Reparto esta semana</div><div class="stats">' + stat(cw.upper, 'series de superior') + stat(cw.lower, 'series de pierna') + stat(cw.sets, 'series en total') + '</div></section>';
  return h;
}
function progCuerpo() {
  const ms = S.metrics.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0));
  const wp = ms.filter(m => m.weight != null).map(m => ({ d: m.date, y: m.weight }));
  const cp = ms.filter(m => m.waist != null).map(m => ({ d: m.date, y: m.waist }));
  let h = '<section class="card"><div class="eyebrow">Nueva medida</div>' + measureForm() + '</section>';
  if (!ms.length) return h + '<p class="empty">Apunta el peso 3-4 mañanas por semana y la cintura una vez por semana. Objetivo de cintura: menos de ' + fmt(S.settings.waistGoal) + ' cm.</p>';
  if (wp.length) {
    const wsAll = ms.filter(m => m.weight != null), dates = [...new Set(wp.map(p => p.d))];
    const avgPts = dates.map(d => ({ d, y: avg7(wsAll, d) }));
    h += '<section class="card"><div class="row between"><div class="eyebrow">Peso · kg</div><span class="small muted">Línea: media de 7 días</span></div><div class="chart">' + lineChart([{ pts: avgPts, color: 'var(--accent)', w: 2.5 }, { pts: wp, color: 'var(--muted)', dots: true, w: 0 }], { label: 'Peso' }) + '</div></section>';
  }
  if (cp.length) {
    const d0 = cp[0].y, dl = cp[cp.length - 1].y;
    h += '<section class="card"><div class="row between"><div class="eyebrow">Cintura · cm</div><span class="small muted">' + (cp.length > 1 ? (dl <= d0 ? '−' : '+') + fmt(Math.abs(dl - d0)) + ' cm desde ' + fdate(cp[0].d) : '') + '</span></div><div class="chart">' + lineChart([{ pts: cp, color: 'var(--accent)', area: true, dots: true }], { ref: S.settings.waistGoal, refLabel: 'Objetivo ' + fmt(S.settings.waistGoal) + ' cm', label: 'Cintura' }) + '</div></section>';
  }
  h += '<section class="card"><div class="eyebrow">Registros</div><div class="mlist">' + ms.slice().reverse().slice(0, 30).map(m => '<div><span>' + fdate(m.date) + '</span><span>' + (m.weight != null ? fmt(m.weight) + ' kg' : '') + '</span><span>' + (m.waist != null ? fmt(m.waist) + ' cm' : '') + '</span>' + (ui.confirm === 'm:' + m.id ? '<button class="x" data-act="delm" data-id="' + esc(m.id) + '" aria-label="Confirmar borrado" style="color:var(--bad)">✓</button>' : '<button class="x" data-act="askm" data-id="' + esc(m.id) + '" aria-label="Borrar medida del ' + fdate(m.date) + '">×</button>') + '</div>').join('') + '</div></section>';
  return h;
}

function vHist() {
  const s = sortedSessions().reverse();
  if (!s.length) { view.innerHTML = '<p class="empty">Aún no hay sesiones. Ve a Entreno, apunta tus series y pulsa Terminar y guardar.</p>'; return; }
  let h = '', curM = '';
  s.forEach(x => {
    const mo = parseD(x.date).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    if (mo !== curM) { curM = mo; const cnt = s.filter(y => parseD(y.date).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) === mo).length; h += '<div class="eyebrow month">' + esc(mo) + ' · ' + cnt + ' sesiones</div>'; }
    const D = S.routine.days[x.day] || { name: '' };
    h += '<details class="sess"' + (ui.confirm === 's:' + x.id ? ' open' : '') + '><summary><span class="d">' + esc(x.day) + '</span><span class="t"><b>' + esc(D.name) + '</b><span>' + esc(flong(x.date)) + ' · ' + nSets(x) + ' series' + (x.dur ? ' · ' + x.dur + ' min' : '') + '</span></span><span class="v">' + fmt(vol(x), 0) + ' kg</span></summary><div class="body"><div class="tablewrap"><table class="t"><tbody>';
    x.ex.forEach(e => { const t = exType(e.n); h += '<tr><td>' + esc(e.n) + '</td><td class="m">' + esc(e.sets.map(z => setTxt(t, z)).join(' · ')) + '</td></tr>'; });
    h += '</tbody></table></div>' + (x.note ? '<p class="small muted">' + esc(x.note) + '</p>' : '');
    h += ui.confirm === 's:' + x.id ? '<div class="row"><button class="btn danger small" data-act="dels" data-id="' + esc(x.id) + '">Confirmar borrado</button><button class="btn ghost small" data-act="cancel">Cancelar</button></div>'
      : '<div class="row"><button class="btn ghost small" data-act="edit" data-id="' + esc(x.id) + '">Editar</button><button class="btn ghost small" data-act="asks" data-id="' + esc(x.id) + '">Borrar</button></div>';
    h += '</div></details>';
  });
  view.innerHTML = h;
}

function vAjustes() {
  const le = S.settings.lastExport;
  let h = '<section class="card"><div class="eyebrow">Copia de seguridad</div><p>Tus datos viven solo en este teléfono. Exporta una copia cada par de semanas y guárdala en iCloud, Drive o donde prefieras.</p><p class="small muted">' + (le ? 'Última copia: ' + fdate(le.slice(0, 10)) : 'Aún no has hecho ninguna copia.') + ' · ' + S.sessions.length + ' sesiones · ' + S.metrics.length + ' medidas</p>';
  h += '<div class="row"><button class="btn" data-act="export">Exportar copia</button><label class="btn ghost" for="impfile">Importar archivo</label><input type="file" id="impfile" accept=".json,application/json,text/plain" hidden></div>';
  h += '<details><summary class="small" style="cursor:pointer;color:var(--accent);font-weight:600">Pegar una copia como texto</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px"><textarea id="imptext" placeholder=\'{"sessions":[…],"metrics":[…]}\'></textarea><div><button class="btn ghost small" data-act="importtext">Importar texto</button></div></div></details>';
  h += '<p class="small muted">Importar suma lo que no tengas ya: no borra nada ni duplica sesiones.</p></section>';

  h += '<section class="card"><div class="eyebrow">Instalar en el móvil</div>';
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) h += '<p>Ya la estás usando como app instalada.</p>';
  else if (ui.installEvt) h += '<p>Instálala para abrirla desde el icono, a pantalla completa y sin conexión.</p><div><button class="btn" data-act="install">Instalar app</button></div>';
  else h += '<p><b>iPhone (Safari):</b> botón Compartir → <i>Añadir a pantalla de inicio</i>.<br><b>Android (Chrome):</b> menú ⋮ → <i>Instalar aplicación</i>.</p>';
  h += '</section>';

  const tg = S.settings.targets;
  h += '<section class="card"><div class="eyebrow">Objetivos nutricionales</div><div class="tgt"><span class="h">Día</span><span class="h">kcal</span><span class="h">Prot.</span><span class="h">Carb.</span><span class="h">Grasa</span>';
  ['train', 'bike', 'rest'].forEach(k => { h += '<span>' + esc(tg[k].label) + '</span>' + ['kcal', 'p', 'c', 'f'].map(f => '<input id="tg-' + k + '-' + f + '" data-tg="' + k + '" data-tf="' + f + '" inputmode="numeric" value="' + esc(tg[k][f]) + '" aria-label="' + esc(tg[k].label + ' ' + f) + '">').join(''); });
  h += '</div><label class="fld" for="waistgoal" style="max-width:160px">Objetivo de cintura (cm)<input id="waistgoal" inputmode="decimal" value="' + esc(fmtIn(S.settings.waistGoal)) + '"></label></section>';

  h += '<section class="card"><div class="eyebrow">Rutina</div><p class="small muted">Cambiar el nombre de un ejercicio también lo cambia en tu historial, así no pierdes la progresión.</p>';
  S.routine.order.forEach(k => {
    const D = S.routine.days[k];
    h += '<details class="rday"' + (ui.rday === k ? ' open' : '') + ' data-rday="' + esc(k) + '"><summary>' + esc(k) + ' · ' + esc(D.name) + ' <span class="muted small">(' + D.ex.length + ' ejercicios)</span></summary>';
    h += '<label class="fld" for="rdn-' + k + '" style="margin-bottom:8px">Nombre del día<input id="rdn-' + k + '" data-rdn="' + esc(k) + '" value="' + esc(D.name) + '"></label>';
    D.ex.forEach((e, i) => {
      const id = 'r-' + k + '-' + i;
      h += '<div class="rex"><label class="fld name" for="' + id + '-n">Ejercicio ' + (i + 1) + '<input id="' + id + '-n" data-rd="' + esc(k) + '" data-ri="' + i + '" data-rf="n" value="' + esc(e.n) + '"></label>' +
        '<label class="fld" for="' + id + '-s">Series<input id="' + id + '-s" data-rd="' + esc(k) + '" data-ri="' + i + '" data-rf="s" inputmode="numeric" value="' + esc(e.s) + '"></label>' +
        '<label class="fld" for="' + id + '-lo">Mín.<input id="' + id + '-lo" data-rd="' + esc(k) + '" data-ri="' + i + '" data-rf="lo" inputmode="numeric" value="' + esc(e.lo) + '"></label>' +
        '<label class="fld" for="' + id + '-hi">Máx.<input id="' + id + '-hi" data-rd="' + esc(k) + '" data-ri="' + i + '" data-rf="hi" inputmode="numeric" value="' + esc(e.hi) + '"></label>' +
        '<label class="fld" for="' + id + '-rir">RIR<input id="' + id + '-rir" data-rd="' + esc(k) + '" data-ri="' + i + '" data-rf="rir" value="' + esc(e.rir || '') + '"></label>' +
        '<label class="fld" for="' + id + '-rest">Desc. (s)<input id="' + id + '-rest" data-rd="' + esc(k) + '" data-ri="' + i + '" data-rf="rest" inputmode="numeric" value="' + esc(e.rest || '') + '"></label>' +
        '<label class="fld" for="' + id + '-t">Tipo<select id="' + id + '-t" data-rd="' + esc(k) + '" data-ri="' + i + '" data-rf="t">' + [['w', 'Peso'], ['reps', 'Reps'], ['time', 'Tiempo']].map(([v, l]) => '<option value="' + v + '"' + (tType(e) === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
        '<div class="acts"><button class="link" data-act="exup" data-d="' + esc(k) + '" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + '>↑ Subir</button><button class="link" data-act="exdown" data-d="' + esc(k) + '" data-i="' + i + '"' + (i === D.ex.length - 1 ? ' disabled' : '') + '>↓ Bajar</button><button class="link" data-act="exss" data-d="' + esc(k) + '" data-i="' + i + '">' + (e.ss ? 'Quitar superserie' : 'Superserie') + '</button><button class="link" data-act="exdel" data-d="' + esc(k) + '" data-i="' + i + '" style="color:var(--bad)">Quitar</button></div></div>';
    });
    h += '<div style="padding:4px 0 12px"><button class="btn ghost small" data-act="exadd" data-d="' + esc(k) + '">+ Añadir ejercicio</button></div></details>';
  });
  h += ui.confirm === 'resetroutine' ? '<div class="row"><button class="btn danger small" data-act="resetroutine-yes">Sí, restaurar</button><button class="btn ghost small" data-act="cancel">Cancelar</button></div>' : '<div><button class="link" data-act="resetroutine">Restaurar la rutina de la guía</button></div>';
  h += '</section>';

  h += '<section class="card"><div class="eyebrow">Preferencias</div><label class="row" for="snd"><input type="checkbox" id="snd"' + (S.settings.sound ? ' checked' : '') + '> Pitido y vibración al terminar el descanso</label></section>';
  h += '<section class="card"><div class="eyebrow">Borrar datos</div><p class="small muted">Borra sesiones, medidas y ajustes de este teléfono. Exporta antes una copia.</p>' + (ui.confirm === 'wipe' ? '<div class="row"><button class="btn danger small" data-act="wipe-yes">Borrar todo definitivamente</button><button class="btn ghost small" data-act="cancel">Cancelar</button></div>' : '<div><button class="btn danger small" data-act="wipe">Borrar todos los datos</button></div>') + '</section>';
  h += '<p class="small muted" style="text-align:center">Cuaderno de entreno ' + APP_VERSION + ' · funciona sin conexión</p>';
  view.innerHTML = h;
}

/* ---------- acciones ---------- */
function startDraft(day) {
  S.draft = { day, date: today(), startedAt: Date.now(), vals: {}, rows: {}, note: '', editingId: null };
  ui.summary = null; ui.tab = 'entreno'; save(); render(); window.scrollTo(0, 0);
}
function loadForEdit(id) {
  if (S.draft) { toast('Termina o descarta antes la sesión en curso'); return; }
  const s = S.sessions.find(x => x.id === id); if (!s) return;
  const d = { day: s.day, date: s.date, startedAt: Date.now(), vals: {}, rows: {}, note: s.note || '', editingId: s.id };
  s.ex.forEach(e => { d.vals[e.n] = e.sets.map(z => ({ w: z.w == null ? '' : fmtIn(z.w), r: String(z.r), done: true })); d.rows[e.n] = e.sets.length; });
  S.draft = d; ui.confirm = null; ui.tab = 'entreno'; save(); render(); window.scrollTo(0, 0);
}
function saveSession() {
  const d = S.draft, list = exList(d), ex = [];
  list.forEach(e => {
    const t = tType(e), rows = d.rows[e.n] || e.s || 1;
    const sets = (d.vals[e.n] || []).slice(0, rows).filter(Boolean).map(v => ({ w: t === 'w' ? num(v.w) : null, r: num(v.r) })).filter(z => z.r != null && z.r > 0);
    if (sets.length) ex.push({ n: e.n, sets });
  });
  if (!ex.length) { toast('Apunta al menos una serie con repeticiones'); return; }
  const prs = [];
  ex.forEach(e => { const t = exType(e.n), prev = bestFor(e.n, d.editingId); let cur = null, cs = null; e.sets.forEach(z => { const m = metric(t, z); if (m != null && (cur == null || m > cur)) { cur = m; cs = z; } }); if (prev != null && cur > prev + 1e-9) prs.push({ n: e.n, txt: setTxt(t, cs) + (t === 'w' && cs.w ? ' (1RM est. ' + fmt(cur) + ' kg)' : '') }); });
  const old = d.editingId ? S.sessions.find(x => x.id === d.editingId) : null;
  const dur = old ? old.dur || null : Math.max(1, Math.round((Date.now() - d.startedAt) / 60000));
  const sess = { id: d.editingId || d.date + '-' + d.day + '-' + uid(), date: d.date || today(), ts: old ? old.ts : Date.now(), day: d.day, ex, note: (d.note || '').slice(0, 2000), dur: dur > 240 ? null : dur };
  if (old) S.sessions = S.sessions.map(x => x.id === old.id ? sess : x); else S.sessions.push(sess);
  if (!S.dayTypes[sess.date] || S.dayTypes[sess.date] !== 'train') S.dayTypes[sess.date] = 'train';
  ui.summary = { day: sess.day, name: (S.routine.days[sess.day] || {}).name || '', sets: nSets(sess), vol: vol(sess), dur: sess.dur, prs };
  S.draft = null; ui.timer = null; ui.confirm = null; ui.tab = 'hoy';
  flush(); render(); window.scrollTo(0, 0);
}
function addMeasure() {
  const w = num($('#mw').value), c = num($('#mc').value), d = $('#mdate').value || today();
  if (w == null && c == null) { toast('Escribe el peso, la cintura o ambos'); return; }
  if ((w != null && (w < 30 || w > 250)) || (c != null && (c < 40 || c > 200))) { toast('Revisa el valor: parece fuera de rango'); return; }
  const m = { id: d + '-' + uid(), date: d, ts: Date.now() }; if (w != null) m.weight = w; if (c != null) m.waist = c;
  S.metrics.push(m); flush(); toast('Medida guardada'); render();
}
function sessSig(s) { return s.date + '|' + s.day + '|' + JSON.stringify((s.ex || []).map(e => [e.n, (e.sets || []).map(z => [z.w ?? null, z.r])])); }
function importData(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.sessions)) throw new Error('El archivo no parece una copia del cuaderno');
  const ids = new Set(S.sessions.map(s => s.id)), sigs = new Set(S.sessions.map(sessSig));
  let ns = 0, dup = 0, nm = 0;
  o.sessions.forEach(s => {
    if (!s || typeof s.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.date) || !Array.isArray(s.ex)) return;
    const clean = { id: String(s.id || s.date + '-' + (s.day || 'X') + '-' + uid()), date: s.date, ts: +s.ts || parseD(s.date).getTime(), day: String(s.day || S.routine.order[0]),
      ex: s.ex.map(e => ({ n: String(e && e.n || '').slice(0, 120), sets: (e && Array.isArray(e.sets) ? e.sets : []).map(z => ({ w: z && z.w != null && isFinite(+z.w) ? +z.w : null, r: +(z && z.r) })).filter(z => z.r > 0 && isFinite(z.r)) })).filter(e => e.n && e.sets.length),
      note: String(s.note || '').slice(0, 2000), dur: s.dur ? +s.dur : null };
    if (!clean.ex.length) return;
    if (ids.has(clean.id) || sigs.has(sessSig(clean))) { dup++; return; }
    S.sessions.push(clean); ids.add(clean.id); sigs.add(sessSig(clean)); ns++;
  });
  const mkeys = new Set(S.metrics.map(m => m.id)), mvals = new Set(S.metrics.map(m => m.date + '|' + (m.weight ?? '') + '|' + (m.waist ?? '')));
  (Array.isArray(o.metrics) ? o.metrics : []).forEach(m => {
    if (!m || typeof m.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(m.date)) return;
    const c = { id: String(m.id || m.date + '-' + uid()), date: m.date, ts: +m.ts || Date.now() };
    if (m.weight != null && isFinite(+m.weight)) c.weight = +m.weight; if (m.waist != null && isFinite(+m.waist)) c.waist = +m.waist;
    if (c.weight == null && c.waist == null) return;
    const key = c.date + '|' + (c.weight ?? '') + '|' + (c.waist ?? '');
    if (mkeys.has(c.id) || mvals.has(key)) return; S.metrics.push(c); mkeys.add(c.id); mvals.add(key); nm++;
  });
  if (o.v === 2) {
    if (o.routine && Array.isArray(o.routine.order) && o.routine.days && o.routine.order.every(k => o.routine.days[k] && Array.isArray(o.routine.days[k].ex))) S.routine = clone(o.routine);
    if (o.settings && o.settings.targets) S.settings.targets = Object.assign(clone(DEFAULT_TARGETS), o.settings.targets);
    if (o.settings && isFinite(+o.settings.waistGoal)) S.settings.waistGoal = +o.settings.waistGoal;
    if (o.dayTypes && typeof o.dayTypes === 'object') Object.keys(o.dayTypes).forEach(k => { if (!S.dayTypes[k] && ['train', 'bike', 'rest'].includes(o.dayTypes[k])) S.dayTypes[k] = o.dayTypes[k]; });
  }
  flush();
  return { ns, nm, dup };
}
function doImport(text) {
  try { const r = importData(JSON.parse(text)); toast('Importadas ' + r.ns + ' sesiones y ' + r.nm + ' medidas' + (r.dup ? ' (' + r.dup + ' ya estaban)' : '')); ui.tab = 'hoy'; render(); }
  catch (e) { toast(e instanceof SyntaxError ? 'El texto no es un JSON válido' : e.message); }
}
async function exportData() {
  flush();
  const payload = { app: 'cuaderno-entreno', v: 2, exportedAt: new Date().toISOString(), sessions: sortedSessions(), metrics: S.metrics, routine: S.routine, settings: { targets: S.settings.targets, waistGoal: S.settings.waistGoal }, dayTypes: S.dayTypes };
  const name = 'cuaderno-entreno-' + today() + '.json', blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
  const mark = () => { S.settings.lastExport = new Date().toISOString(); flush(); render(); toast('Copia exportada'); };
  try {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) { await navigator.share({ files: [file], title: 'Copia del cuaderno de entreno' }); mark(); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); mark();
}
function renameEx(oldN, newN) {
  newN = newN.trim().slice(0, 120); if (!newN || newN === oldN) return false;
  S.routine.order.forEach(k => S.routine.days[k].ex.forEach(e => { if (e.n === oldN) e.n = newN; }));
  S.sessions.forEach(s => s.ex.forEach(e => { if (e.n === oldN) e.n = newN; }));
  if (S.draft) { if (S.draft.vals[oldN]) { S.draft.vals[newN] = S.draft.vals[oldN]; delete S.draft.vals[oldN]; } if (S.draft.rows[oldN]) { S.draft.rows[newN] = S.draft.rows[oldN]; delete S.draft.rows[oldN]; } }
  if (ui.progEx === oldN) ui.progEx = newN;
  return true;
}

/* ---------- temporizador ---------- */
function startTimer(sec, label) { ui.timer = { end: Date.now() + sec * 1000, total: sec, label, fired: false }; document.body.classList.add('timing'); renderTimer(); }
function stopTimer() { ui.timer = null; document.body.classList.remove('timing'); renderTimer(); }
function renderTimer() {
  const el = $('#timer'), t = ui.timer;
  if (!t) { el.hidden = true; document.body.classList.remove('timing'); return; }
  el.hidden = false; document.body.classList.add('timing');
  const left = (t.end - Date.now()) / 1000;
  $('#tleft').textContent = left > 0 ? mmss(Math.ceil(left)) : '¡Vamos!';
  $('#tlabel').textContent = left > 0 ? 'Descanso · ' + (t.label || '') : 'Siguiente serie';
  $('#tfill').style.width = Math.max(0, Math.min(100, (1 - left / t.total) * 100)) + '%';
  el.classList.toggle('fin', left <= 0);
}
function alarm() {
  if (!S.settings.sound) return;
  try { navigator.vibrate && navigator.vibrate([250, 120, 250, 120, 400]); } catch (e) { /* sin vibración */ }
  try {
    const ac = ui.ac; if (!ac) return; if (ac.state === 'suspended') ac.resume();
    [0, 0.25, 0.5].forEach(o => { const os = ac.createOscillator(), g = ac.createGain(); os.frequency.value = 880; os.connect(g); g.connect(ac.destination); const t0 = ac.currentTime + o; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18); os.start(t0); os.stop(t0 + 0.2); });
  } catch (e) { /* sin audio */ }
}
setInterval(() => {
  if (ui.timer) {
    const left = ui.timer.end - Date.now();
    if (left <= 0 && !ui.timer.fired) { ui.timer.fired = true; alarm(); setTimeout(() => { if (ui.timer && ui.timer.fired && Date.now() - ui.timer.end > 4500) stopTimer(); }, 5000); }
    renderTimer();
  }
  const el = document.getElementById('elapsed'); if (el && S.draft) el.textContent = mmss((Date.now() - S.draft.startedAt) / 1000);
}, 250);
async function keepAwake() {
  const want = !!S.draft && ui.tab === 'entreno' && document.visibilityState === 'visible';
  try {
    if (want && !ui.wake && 'wakeLock' in navigator) { ui.wake = await navigator.wakeLock.request('screen'); ui.wake.addEventListener('release', () => { ui.wake = null; }); }
    else if (!want && ui.wake) { await ui.wake.release(); ui.wake = null; }
  } catch (e) { ui.wake = null; }
}

/* ---------- eventos ---------- */
document.querySelector('.tabbar').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (!b) return; ui.tab = b.dataset.tab; ui.confirm = null; render(); window.scrollTo(0, 0); });
$('#timer').addEventListener('click', e => {
  const b = e.target.closest('button[data-tact]'); if (!b || !ui.timer) return;
  const a = b.dataset.tact; if (a === 'stop') return stopTimer();
  const delta = +a; ui.timer.end = Math.max(Date.now() + 1000, ui.timer.end + delta * 1000); if (delta > 0) ui.timer.total += delta; ui.timer.fired = false; renderTimer();
});
document.addEventListener('pointerdown', () => { if (!ui.ac) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ui.ac = new AC(); } catch (e) { /* sin audio */ } } else if (ui.ac.state === 'suspended') ui.ac.resume(); }, { passive: true });

view.addEventListener('input', e => {
  const t = e.target, d = S.draft;
  if (ui.tab === 'entreno' && d) {
    if (t.dataset.k) { const ex = ui.cur[+t.dataset.i]; if (!ex) return; const j = +t.dataset.j; d.vals[ex.n] = d.vals[ex.n] || []; d.vals[ex.n][j] = d.vals[ex.n][j] || {}; d.vals[ex.n][j][t.dataset.k] = t.value; save(); return; }
    if (t.id === 'snote') { d.note = t.value; save(); return; }
    if (t.id === 'sdate') { d.date = t.value || today(); save(); return; }
  }
});
view.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'psel') { ui.progEx = t.value; render(); return; }
  if (t.id === 'impfile') { const f = t.files && t.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => doImport(String(r.result)); r.onerror = () => toast('No se pudo leer el archivo'); r.readAsText(f); t.value = ''; return; }
  if (t.id === 'snd') { S.settings.sound = t.checked; save(); return; }
  if (t.dataset.tg) { const v = num(t.value); if (v == null || v < 0) { toast('Escribe un número'); render(); return; } S.settings.targets[t.dataset.tg][t.dataset.tf] = Math.round(v); save(); return; }
  if (t.id === 'waistgoal') { const v = num(t.value); if (v != null && v > 40 && v < 200) { S.settings.waistGoal = v; save(); } else { toast('Escribe un valor en cm'); render(); } return; }
  if (t.dataset.rdn) { const v = t.value.trim(); if (v) { S.routine.days[t.dataset.rdn].name = v.slice(0, 60); ui.rday = t.dataset.rdn; save(); render(); } return; }
  if (t.dataset.rd) {
    const k = t.dataset.rd, i = +t.dataset.ri, f = t.dataset.rf, ex = S.routine.days[k].ex[i]; ui.rday = k;
    if (f === 'n') { if (!renameEx(ex.n, t.value)) { render(); return; } }
    else if (f === 'rir') ex.rir = t.value.trim().slice(0, 10);
    else if (f === 't') { if (t.value === 'w') delete ex.t; else ex.t = t.value; }
    else { const v = num(t.value); if (v == null || v < 0) { toast('Escribe un número'); render(); return; } ex[f] = Math.round(v); if (f === 'lo' && ex.hi < ex.lo) ex.hi = ex.lo; if (f === 'hi' && ex.lo > ex.hi) ex.lo = ex.hi; if (f === 's' && ex.s < 1) ex.s = 1; }
    save(); render(); return;
  }
});
view.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details.rday') && d.open) ui.rday = d.dataset.rday; }, true);
view.addEventListener('submit', e => { if (e.target.id === 'mform') { e.preventDefault(); addMeasure(); } });
view.addEventListener('click', async e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const a = b.dataset.act, d = S.draft;
  switch (a) {
    case 'start': startDraft(b.dataset.day); break;
    case 'go': ui.tab = b.dataset.tab; render(); window.scrollTo(0, 0); break;
    case 'dismiss': ui.summary = null; render(); break;
    case 'goimport': ui.tab = 'ajustes'; render(); window.scrollTo(0, 0); break;
    case 'export': await exportData(); break;
    case 'daytype': S.dayTypes[today()] = b.dataset.v; save(); render(); break;
    case 'prog': ui.prog = b.dataset.v; ui.confirm = null; render(); break;
    case 'check': {
      const i = +b.dataset.i, j = +b.dataset.j, ex = ui.cur[i]; if (!ex || !d) return;
      d.vals[ex.n] = d.vals[ex.n] || []; const v = d.vals[ex.n][j] = d.vals[ex.n][j] || {};
      if (!v.done) {
        const wEl = document.getElementById('w-' + i + '-' + j), rEl = document.getElementById('r-' + i + '-' + j);
        if (wEl) { if (wEl.value) v.w = wEl.value; else if (wEl.placeholder) v.w = wEl.placeholder; }
        if (rEl.value) v.r = rEl.value; else if (rEl.placeholder) v.r = rEl.placeholder;
        if (!(num(v.r) > 0)) { toast(tType(ex) === 'time' ? 'Escribe los segundos' : 'Escribe las repeticiones'); rEl.focus(); return; }
        v.done = true;
        let runStart = i; while (runStart > 0 && ui.cur[runStart - 1].ss && ex.ss) runStart--;
        const next = ui.cur[i + 1], pairFirst = !!(ex.ss && next && next.ss && (i - runStart) % 2 === 0);
        if (pairFirst) toast('Superserie: pasa a ' + next.n);
        else if (ex.rest) startTimer(ex.rest, ex.n);
      } else v.done = false;
      save(); render(); break;
    }
    case 'addset': { const ex = ui.cur[+b.dataset.i]; d.rows[ex.n] = (d.rows[ex.n] || ex.s || 1) + 1; save(); render(); break; }
    case 'delset': { const ex = ui.cur[+b.dataset.i], r = (d.rows[ex.n] || ex.s || 1) - 1; if (r < 1) return; d.rows[ex.n] = r; if (d.vals[ex.n]) d.vals[ex.n].length = Math.min(d.vals[ex.n].length, r); save(); render(); break; }
    case 'rest': { const ex = ui.cur[+b.dataset.i]; startTimer(ex.rest, ex.n); break; }
    case 'save': saveSession(); break;
    case 'discard': ui.confirm = 'discard'; render(); break;
    case 'discard-yes': S.draft = null; ui.confirm = null; stopTimer(); ui.tab = 'hoy'; flush(); render(); toast('Sesión descartada'); break;
    case 'cancel': ui.confirm = null; render(); break;
    case 'edit': loadForEdit(b.dataset.id); break;
    case 'asks': ui.confirm = 's:' + b.dataset.id; render(); break;
    case 'dels': S.sessions = S.sessions.filter(x => x.id !== b.dataset.id); ui.confirm = null; flush(); render(); toast('Sesión borrada'); break;
    case 'askm': ui.confirm = 'm:' + b.dataset.id; render(); break;
    case 'delm': S.metrics = S.metrics.filter(x => x.id !== b.dataset.id); ui.confirm = null; flush(); render(); toast('Medida borrada'); break;
    case 'importtext': doImport($('#imptext').value); break;
    case 'install': if (ui.installEvt) { ui.installEvt.prompt(); try { await ui.installEvt.userChoice; } catch (err) { /* nada */ } ui.installEvt = null; render(); } break;
    case 'exup': case 'exdown': { const k = b.dataset.d, i = +b.dataset.i, arr = S.routine.days[k].ex, j = a === 'exup' ? i - 1 : i + 1; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; ui.rday = k; save(); render(); break; }
    case 'exss': { const k = b.dataset.d, ex = S.routine.days[k].ex[+b.dataset.i]; if (ex.ss) delete ex.ss; else ex.ss = true; ui.rday = k; save(); render(); break; }
    case 'exdel': { const k = b.dataset.d; S.routine.days[k].ex.splice(+b.dataset.i, 1); ui.rday = k; save(); render(); toast('Ejercicio quitado de la rutina; su historial se conserva'); break; }
    case 'exadd': { const k = b.dataset.d; let n = 'Nuevo ejercicio', c = 2; while (routineEx(n)) n = 'Nuevo ejercicio ' + c++; S.routine.days[k].ex.push({ n, s: 3, lo: 8, hi: 12, rir: '1', rest: 90 }); ui.rday = k; save(); render(); break; }
    case 'resetroutine': ui.confirm = 'resetroutine'; render(); break;
    case 'resetroutine-yes': S.routine = clone(DEFAULT_ROUTINE); ui.confirm = null; save(); render(); toast('Rutina restaurada'); break;
    case 'wipe': ui.confirm = 'wipe'; render(); break;
    case 'wipe-yes': S = freshState(); ui.confirm = null; ui.summary = null; stopTimer(); flush(); ui.tab = 'hoy'; render(); toast('Datos borrados'); break;
  }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else { keepAwake(); renderTimer(); } });
window.addEventListener('pagehide', flush);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ui.installEvt = e; if (ui.tab === 'ajustes') render(); });

/* ---------- arranque ---------- */
(async function boot() {
  S = migrate(await Store.get());
  ui.tab = S.draft ? 'entreno' : 'hoy';
  render();
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* opcional */ }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
