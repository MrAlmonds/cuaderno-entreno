'use strict';
/* Cuaderno de entreno: acciones, temporizador, eventos y arranque. */

/* ---------- sesiones ---------- */
/* Si el ejercicio abierto no se ve entero, se sube hasta su cabecera, debajo de la barra. */
function showEx(i) { const el = document.getElementById('ex-' + i); if (!el) return; const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 110) el.scrollIntoView({ block: 'start' }); }
function startDraft(day, adapt) {
  if (S.draft && !S.draft.editingId && doneSets(S.draft) === 0) S.draft = null;
  if (S.draft) { ui.tab = 'entreno'; render(); toast(T('Termina o descarta antes la sesión en curso')); return; }
  S.draft = { day, rid: day === 'LIBRE' ? null : AR().id, date: today(), startedAt: Date.now(), pausedMs: 0, pausedAt: null, vals: {}, rows: {}, skip: {}, extra: [], swap: {}, note: '', editingId: null };
  if (adapt) Object.assign(S.draft, adapt);
  if (day !== 'LIBRE') { const wk = planWeek(AR(), S.draft.date); if (wk) S.draft.wk = wk; S.draft.rx = snapshotRx(S.draft); }
  ui.summary = null; ui.tab = 'entreno'; ui.sub = null; ui.guide = null; ui.openEx = null; save(); render(); window.scrollTo(0, 0);
  toast(T('Sesión iniciada. El cronómetro está en marcha.'));
  if (day === 'LIBRE') openPicker('session');
}
function togglePause() {
  const d = S.draft; if (!d || d.editingId) return;
  if (d.pausedAt) { d.pausedMs = (d.pausedMs || 0) + (Date.now() - d.pausedAt); d.pausedAt = null; d.resumedAt = Date.now(); toast(T('Sesión reanudada')); }
  else { d.pausedAt = Date.now(); stopTimer(); toast(T('Sesión en pausa')); }
  save(); render();
}
function loadForEdit(id) {
  if (S.draft) { toast(T('Termina o descarta antes la sesión en curso')); return; }
  const s = S.sessions.find(x => x.id === id); if (!s) return;
  const d = { day: s.day, rid: s.rid || null, date: s.date, startedAt: Date.now(), pausedMs: 0, pausedAt: null, vals: {}, rows: {}, grip: {}, skip: {}, extra: [], swap: {}, note: s.note || '', editingId: s.id };
  s.ex.forEach(e => { d.vals[e.n] = e.sets.map(z => Object.assign({ w: z.w == null ? '' : fmtIn(z.w), r: String(z.r), done: true }, setExtras(z))); d.rows[e.n] = e.sets.length; });
  d.order = s.ex.map(e => e.n); s.ex.forEach(e => { d.grip[e.n] = e.grip || ''; });
  /* los ejercicios del día que no se hicieron no aparecen al editar */
  const R = draftRoutine(d); (R.days[d.day] ? R.days[d.day].ex : []).forEach(e => { if (!d.vals[e.n]) d.skip[e.n] = true; });
  S.draft = d; ui.confirm = null; ui.tab = 'entreno'; save(); render(); window.scrollTo(0, 0);
}
/* unchecked: sin valor pregunta si hay series con datos sin marcar; 'all' las incluye y 'done' las deja fuera. */
function saveSession(unchecked) {
  const d = S.draft, list = exList(d), ex = [];
  if (!unchecked && uncheckedSets(d, list).length) {
    ui.confirm = 'unchecked'; render();
    window.scrollTo(0, document.documentElement.scrollHeight);
    return;
  }
  list.forEach(e => {
    const t = tType(e), rows = d.rows[e.n] || e.s || 1;
    /* al editar se conserva el peso guardado aunque el ejercicio haya cambiado de tipo en la rutina */
    const sets = (d.vals[e.n] || []).slice(0, rows).filter(v => v && (v.done || unchecked === 'all')).map(v => Object.assign({ w: t === 'w' || t === 'dist' || d.editingId ? num(v.w) : null, r: num(v.r) }, setExtras(v))).filter(z => z.r != null && z.r > 0);
    const grip = curGrip(d, e.n);
    if (sets.length) ex.push(grip ? { n: e.n, sets, grip } : { n: e.n, sets });
  });
  if (!ex.length) { toast(T('Apunta al menos una serie con repeticiones')); return; }
  const prs = [];
  ex.forEach(e => { const t = exType(e.n), prev = bestFor(e.n, d.editingId, e.grip || ''); let cur = null, cs = null; work(e.sets).forEach(z => { const m = metric(t, z); if (m != null && (cur == null || m > cur)) { cur = m; cs = z; } }); if (prev != null && cur > prev + 1e-9) prs.push({ n: e.n, grip: e.grip, txt: setTxt(t, cs) + (t === 'w' && cs.w ? ' (' + T('1RM est.') + ' ' + fmt(cur) + ' kg)' : '') }); });
  const old = d.editingId ? S.sessions.find(x => x.id === d.editingId) : null;
  const dur = old ? old.dur || null : Math.max(1, Math.round(elapsed(d) / 60000));
  const sess = { id: d.editingId || d.date + '-' + d.day + '-' + uid(), date: d.date || today(), ts: old ? old.ts : Date.now(), day: d.day, dn: old && old.dn ? old.dn : d.dn || dayName(d.day, d.rid ? { rid: d.rid } : null), ex, note: (d.note || '').slice(0, 2000), dur: dur > 300 ? null : dur };
  if (d.rid) sess.rid = d.rid;
  const gym = old ? old.gym : S.gym; if (gym) sess.gym = gym;
  Object.assign(sess, planFields(old || d));
  if (old) S.sessions = S.sessions.map(x => x.id === old.id ? sess : x); else S.sessions.push(sess);
  /* un día de cardio cuenta como día activo; si ese día ya hubo fuerza, se queda como entreno */
  const dR = d.rid ? routineById(d.rid) : null, cardio = (ex.length && ex.every(e => groupOf(e.n) === 'cardio')) || !!(dR && isCardioDay(dR.days[d.day]));
  if (cardio) sess.cardio = true;
  S.dayTypes[sess.date] = cardio && S.dayTypes[sess.date] !== 'train' ? 'bike' : 'train';
  ui.summary = { id: sess.id, day: sess.day, name: sess.day === 'LIBRE' ? (d.dn || T('Sesión libre')) : sess.day + '  ' + sess.dn, sets: nSets(sess), vol: vol(sess), dur: sess.dur, prs };
  S.draft = null; ui.timer = null; ui.confirm = null; ui.tab = 'hoy'; ui.sub = null; ui.guide = null;
  stopTimer(); flush(); render(); window.scrollTo(0, 0);
}
function addMeasure() {
  const date = $('#mdate').value || today(), m = { id: date + '-' + uid(), date, ts: Date.now() }; let any = false;
  const ids = { weight: 'mw', waist: 'mc' };
  for (const M of METRICS) {
    const el = document.getElementById(ids[M.k] || 'm-' + M.k); if (!el) continue;
    const v = num(el.value); if (v == null) continue;
    if (v < M.min || v > M.max) { toast(T('Revisa «{n}»: parece fuera de rango', { n: T(M.l) })); return; }
    m[M.k] = v; any = true;
  }
  if (!any) { toast(T('Escribe al menos una medida')); return; }
  S.metrics.push(m); ui.mdraft = null; flush(); toast(T('Medida guardada')); render();
}

/* ---------- rutinas ---------- */
function savedRoutine(R) { touch(R); ui.savedAt = Date.now(); flush(); }
function newDayKey(R) { let n = 1; while (R.days['D' + n]) n++; return 'D' + n; }

/* ---------- importar y exportar ---------- */
function sessSig(s) { return s.date + '|' + s.day + '|' + JSON.stringify((s.ex || []).map(e => [e.n, (e.sets || []).map(z => [z.w ?? null, z.r])])); }
/* Si una sesión guardada perdió los tipos de serie (fallo anterior a la 4.0.2) y la copia los tiene
   con los mismos pesos y repeticiones, se recuperan. */
function restoreKinds(mine, copy) {
  const kinds = s => s.ex.some(e => e.sets.some(z => z.k));
  if (!mine || kinds(mine) || !kinds(copy) || mine.date !== copy.date || mine.ex.length !== copy.ex.length) return false;
  const pairs = mine.ex.map(e => [e, copy.ex.find(x => x.n === e.n)]);
  if (!pairs.every(([a, b]) => b && a.sets.length === b.sets.length && a.sets.every((z, j) => (z.w ?? null) === (b.sets[j].w ?? null) && z.r === b.sets[j].r))) return false;
  pairs.forEach(([a, b]) => a.sets.forEach((z, j) => { if (b.sets[j].k) z.k = b.sets[j].k; }));
  return true;
}
/* Qué pasaría al importar, sin cambiar nada: se ensaya sobre una copia del estado. */
function previewImport(o) {
  const real = S; S = clone(S);
  try {
    const r = importData(o, true);
    const dates = o.sessions.map(s => s && s.date).filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    return Object.assign(r, { total: o.sessions.length, from: dates[0], to: dates[dates.length - 1], routines: S.routines.length - real.routines.length, name: o.profile && o.profile.name ? String(o.profile.name).slice(0, 30) : '', exportedAt: typeof o.exportedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(o.exportedAt) ? o.exportedAt.slice(0, 10) : '' });
  } finally { S = real; }
}
function importData(o, dry) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.sessions)) throw new Error(T('El archivo no parece una copia del cuaderno'));
  const restore = !S.sessions.length;
  const ids = new Set(S.sessions.map(s => s.id)), sigs = new Set(S.sessions.map(sessSig));
  let ns = 0, dup = 0, nm = 0, fixed = 0;
  /* rutinas de la copia: formato nuevo (routines) o antiguo (routine + savedRoutines) */
  const inc = [];
  if (Array.isArray(o.routines)) o.routines.forEach(r => { const c = cleanRoutine(r); if (c) { c.oldId = r.id; if (r.legacy) c.legacy = true; inc.push(c); } });
  else {
    if (validRoutine(o.routine)) { const c = cleanRoutine(o.routine); if (c) { c.legacy = true; c.wasActive = true; inc.push(c); } }
    (Array.isArray(o.savedRoutines) ? o.savedRoutines : []).forEach(x => { if (x && validRoutine(x.routine)) { const c = cleanRoutine(Object.assign({}, x.routine, { name: x.name || x.routine.name })); if (c) inc.push(c); } });
  }
  const ridMap = {};
  inc.forEach(c => {
    const ex = S.routines.find(r => sameRoutine(r, c));
    if (ex) { ridMap[c.oldId] = ex.id; return; }
    const x = clone(c); x.id = uid(); if (c.legacy && !S.routines.some(r => r.legacy)) x.legacy = true; delete x.oldId; delete x.wasActive; S.routines.push(x); ridMap[c.oldId] = x.id;
    if (restore && (c.wasActive || c.oldId === o.activeRoutine)) S.activeRoutine = x.id;
  });
  if (!routineById(S.activeRoutine) && S.routines.length) S.activeRoutine = S.routines[0].id;
  o.sessions.forEach(s => {
    if (!s || typeof s.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.date) || !Array.isArray(s.ex)) return;
    const clean = { id: String(s.id || s.date + '-' + (s.day || 'X') + '-' + uid()), date: s.date, ts: +s.ts || parseD(s.date).getTime(), day: String(s.day || 'LIBRE'),
      ex: s.ex.map(e => ({ n: canon(String(e && e.n || '').slice(0, 120)), sets: (e && Array.isArray(e.sets) ? e.sets : []).map(z => Object.assign({ w: z && z.w != null && isFinite(+z.w) ? +z.w : null, r: +(z && z.r) }, setExtras(z))).filter(z => z.r > 0 && isFinite(z.r)), ...(cleanGrip(e && e.grip) ? { grip: cleanGrip(e.grip) } : {}) })).filter(e => e.n && e.sets.length),
      note: String(s.note || '').slice(0, 2000), dur: s.dur ? +s.dur : null };
    if (s.dn) clean.dn = String(s.dn).slice(0, 60);
    if (typeof s.gym === 'string') clean.gym = s.gym.slice(0, 20);
    if (s.rid && ridMap[s.rid]) clean.rid = ridMap[s.rid];
    Object.assign(clean, planFields(s));
    if (!clean.ex.length) return;
    if (ids.has(clean.id) || sigs.has(sessSig(clean))) { if (restoreKinds(S.sessions.find(x => x.id === clean.id), clean)) fixed++; else dup++; return; }
    S.sessions.push(clean); ids.add(clean.id); sigs.add(sessSig(clean)); ns++;
  });
  const key = m => m.date + '|' + METRICS.map(x => m[x.k] ?? '').join('|');
  const mkeys = new Set(S.metrics.map(m => m.id)), mvals = new Set(S.metrics.map(key));
  (Array.isArray(o.metrics) ? o.metrics : []).forEach(m => {
    if (!m || typeof m.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(m.date)) return;
    const c = { id: String(m.id || m.date + '-' + uid()), date: m.date, ts: +m.ts || Date.now() }; let any = false;
    METRICS.forEach(M => { if (m[M.k] != null && isFinite(+m[M.k])) { c[M.k] = +m[M.k]; any = true; } });
    if (!any) return;
    if (mkeys.has(c.id) || mvals.has(key(c))) return; S.metrics.push(c); mkeys.add(c.id); mvals.add(key(c)); nm++;
  });
  (Array.isArray(o.customEx) ? o.customEx : []).forEach(x => { if (x && x.n && !S.customEx.some(y => y.n === x.n) && !EXI[canon(x.n)]) S.customEx.push({ n: String(x.n).slice(0, 80), g: GROUP_L[x.g] ? x.g : GROUP_FROM_ES[x.g] || 'other', t: ['w', 'reps', 'time', 'dist'].includes(x.t) ? x.t : 'w' }); });
  const aids = new Set(mvList().map(a => a.id)); let na = 0;
  (Array.isArray(o.activities) ? o.activities : []).map(mvClean).forEach(a => { if (a && !aids.has(a.id)) { S.activities.push(a); aids.add(a.id); na++; } });
  if (o.videos) mergeVideos(o.videos);
  const nf = o.food ? mergeFood(o.food) : 0;
  (Array.isArray(o.gyms) ? o.gyms : []).map(cleanGym).forEach(g => { if (g && !(S.gyms || []).some(x => x.id === g.id)) S.gyms = (S.gyms || []).concat(g); });
  if (restore && (S.gyms || []).some(g => g.id === o.gym)) S.gym = o.gym;
  if (restore && o.coach && typeof o.coach === 'object') S.coach = Object.assign({}, o.coach);
  if (restore) {
    if (o.profile && typeof o.profile === 'object') { if (o.profile.name && !S.profile.name) S.profile.name = String(o.profile.name).slice(0, 30); if (GOALS[o.profile.goal]) S.profile.goal = o.profile.goal; if (LEVELS[o.profile.level]) S.profile.level = o.profile.level; }
    const st = o.settings || {};
    if (st.targets) S.settings.targets = Object.assign(clone(S.settings.targets), st.targets);
    if (isFinite(+st.waistGoal) && st.waistGoal != null) S.settings.waistGoal = +st.waistGoal;
    if (isFinite(+st.weightGoal) && st.weightGoal != null) S.settings.weightGoal = +st.weightGoal;
    if (Array.isArray(st.weekPattern) && st.weekPattern.length === 7 && st.weekPattern.every(x => ['train', 'bike', 'rest'].includes(x))) S.settings.weekPattern = st.weekPattern.slice();
    if (typeof st.nutrition === 'boolean') S.settings.nutrition = st.nutrition;
    if (['show', 'blind', 'off'].includes(st.pred)) S.settings.pred = st.pred;
    if (o.dayTypes && typeof o.dayTypes === 'object') Object.keys(o.dayTypes).forEach(k => { if (!S.dayTypes[k] && ['train', 'bike', 'rest'].includes(o.dayTypes[k])) S.dayTypes[k] = o.dayTypes[k]; });
  }
  if (dry) return { ns, nm, na, nf, dup, fixed };
  if (!S.profile.onboarded) { if (!S.profile.name && ui.ob && ui.ob.name) S.profile.name = ui.ob.name.trim().slice(0, 30); S.profile.onboarded = true; ui.ob = null; }
  const me = P.list.find(p => p.id === P.active); if (me) me.name = S.profile.name;
  saveIdx(); flush();
  return { ns, nm, na, nf, dup, fixed };
}
function doImport(text) {
  try { const o = JSON.parse(text); ui.sheet = { mode: 'import', o, p: previewImport(o) }; renderSheet(); syncNav(); }
  catch (e) { toast(e instanceof SyntaxError ? T('El texto no es un JSON válido') : e.message); }
}
function applyImport() {
  const sh = ui.sheet; if (!sh || sh.mode !== 'import') return;
  closeSheet();
  try { const r = importData(sh.o); toast(T('Importadas {s} sesiones y {m} medidas', { s: r.ns, m: r.nm }) + (r.na ? ' ' + T('Actividades añadidas: {n}.', { n: r.na }) : '') + (r.dup ? ' ' + T('({d} ya estaban)', { d: r.dup }) : '') + (r.fixed ? ' ' + T('Tipos de serie recuperados en {n} sesiones.', { n: r.fixed }) : '')); ui.tab = 'hoy'; ui.sub = null; render(); }
  catch (e) { toast(e.message); }
}
function undoDraft(snap) { if (!S.draft) return; S.draft = JSON.parse(snap); ui.confirm = null; save(); render(); toast(T('Deshecho')); }
function download(name, text) {
  const blob = new Blob([text], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function shareOut(text, title) {
  try { if (navigator.share) { await navigator.share({ title, text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  let done = false;
  try { await navigator.clipboard.writeText(text); done = true; } catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
    document.body.appendChild(ta); ta.select(); try { done = document.execCommand('copy'); } catch (e2) { done = false; } ta.remove();
  }
  toast(done ? T('Copiado. Pégalo en WhatsApp o donde quieras.') : T('No se ha podido compartir'));
}
/* Hoja de cálculo con todas las series (separador ; y coma decimal en español, para abrir en Excel). */
function exportCsv() {
  const sep = LANG === 'es' ? ';' : ',', dec = x => x == null ? '' : LANG === 'es' ? String(x).replace('.', ',') : String(x);
  const q = x => { x = String(x == null ? '' : x); if (/^[=+@-]/.test(x)) x = "'" + x; /* que la hoja no lo lea como fórmula */ return /[";,\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
  const rows = [[T('Fecha'), T('Sesión'), T('Ejercicio'), T('Serie'), T('Tipo'), 'kg / km', T('Reps / segundos / minutos'), T('Duración (min)'), 'RIR', T('Descanso real (s)'), T('Agarre')]];
  sortedSessions().forEach(s => s.ex.forEach(e => e.sets.forEach((z, j) => rows.push([s.date, dayName(s.day, s), exName(e.n), j + 1, SET_KINDS[z.k] ? T(SET_KINDS[z.k][0]) : '', dec(z.w), dec(z.r), s.dur || '', z.rir != null ? rirTxt(z.rir) : '', z.gap || '', gripLabel(e.grip), z.p ? z.p.lo : '', z.p ? z.p.hi : '']))));
  const text = '\ufeff' + rows.map(r => r.map(q).join(sep)).join('\r\n');
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'cuaderno-entreno-' + today() + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  toast(T('Hoja de cálculo exportada'));
}
/* Pantalla encendida durante el entreno (si el navegador lo permite). */
let wakeLock = null;
async function keepAwake() {
  const d = S.draft, want = !!(d && !d.editingId && !d.pausedAt && S.settings.wake !== false && document.visibilityState === 'visible' && 'wakeLock' in navigator);
  try {
    if (want && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    else if (!want && wakeLock) { const w = wakeLock; wakeLock = null; await w.release(); }
  } catch (e) { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => keepAwake());
async function exportData() {
  flush();
  const st = S.settings, payload = { app: 'cuaderno-entreno', v: 4, exportedAt: new Date().toISOString(), profile: { name: S.profile.name, goal: S.profile.goal, level: S.profile.level }, sessions: sortedSessions(), metrics: S.metrics, activities: mvList(), food: S.food,
    routines: S.routines, activeRoutine: S.activeRoutine, routine: AR().id ? AR() : undefined, customEx: S.customEx, videos: S.videos, gyms: S.gyms, gym: S.gym, coach: S.coach,
    settings: { targets: st.targets, waistGoal: st.waistGoal, weightGoal: st.weightGoal, weekPattern: st.weekPattern, nutrition: st.nutrition, pred: st.pred }, dayTypes: S.dayTypes };
  const who = norm(S.profile.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name = 'cuaderno-entreno-' + (who ? who + '-' : '') + today() + '.json', text = JSON.stringify(payload, null, 1);
  const mark = () => { S.settings.lastExport = new Date().toISOString(); flush(); render(); toast(T('Copia exportada')); };
  try {
    const file = new File([new Blob([text], { type: 'application/json' })], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) { await navigator.share({ files: [file], title: T('Copia de FORJA') }); mark(); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  download(name, text); mark();
}
/* Renombrar solo afecta a ejercicios propios o con nombre libre; se aplica también al historial. */
function renameEx(oldN, newN) {
  newN = canon(newN.trim().slice(0, 120)); if (!newN || newN === oldN) return false;
  S.routines.forEach(R => R.order.forEach(k => R.days[k].ex.forEach(e => { if (e.n === oldN) e.n = newN; })));
  S.sessions.concat((S.trash || []).map(x => x.s)).forEach(s => s.ex.concat(s.rx || []).forEach(e => { if (e.n === oldN) e.n = newN; }));
  S.customEx.forEach(x => { if (x.n === oldN) x.n = newN; });
  if (S.draft) { const d = S.draft; ['vals', 'rows', 'skip'].forEach(f => { if (d[f] && d[f][oldN] != null) { d[f][newN] = d[f][oldN]; delete d[f][oldN]; } }); (d.extra || []).forEach(e => { if (e.n === oldN) e.n = newN; }); }
  if (ui.progEx === oldN) ui.progEx = newN;
  return true;
}

/* ---------- compartir ---------- */
async function copyText(t, msg) {
  try { await navigator.clipboard.writeText(t); ui.shareText = null; toast(msg); render(); return true; }
  catch (e) { ui.shareText = t; render(); toast(T('Copia el texto de la caja')); return false; }
}
async function shareUrl(title, text, url, okMsg) {
  if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  copyText(url, okMsg);
}
function showIncoming(r) { ui.incoming = r; if (S.profile.onboarded && !ui.ob) { ui.sheet = { mode: 'incoming' }; renderSheet(); } else render(); }
function checkHash() {
  const m = location.hash.match(/^#r=([A-Za-z0-9_-]+)/); if (!m) return;
  try { showIncoming(parseShared(m[1])); } catch (e) { toast(T('El enlace de la rutina no es válido')); }
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) { /* sin historial */ }
}

/* ---------- perfiles ---------- */
async function loadProfile(id) {
  P.active = id; saveIdx();
  const raw = await Store.rd(skey(id), lkey(id));
  S = raw ? migrate(raw) : freshState(); if (relabel()) save();
  restoreTimer(); ui.mdraft = null; ui.tab = S.draft ? 'entreno' : 'hoy'; ui.sub = null; ui.progEx = null; ui.confirm = null; ui.summary = null; ui.ob = null; ui.shareText = null; ui.calcRes = null; ui.calc = null; ui.hq = ''; ui.redit = null; ui.guide = null;
  render(); window.scrollTo(0, 0);
}
async function switchProfile(id) { if (id === P.active) return; flush(); await loadProfile(id); }
function addProfile() {
  flush(); const prev = P.active, id = 'p' + uid().slice(0, 5);
  P.list.push({ id, name: '' }); P.active = id; saveIdx(); S = freshState(); stopTimer();
  ui.prevProfile = prev; ui.mdraft = null; ui.ob = null; ui.sub = null; ui.tab = 'hoy'; render(); window.scrollTo(0, 0);
}
async function removeProfile(id) {
  if (P.list.length < 2) return;
  await Store.del(skey(id), lkey(id));
  const was = P.active === id; P.list = P.list.filter(p => p.id !== id);
  if (was) { await loadProfile(P.list[0].id); } else { saveIdx(); ui.confirm = null; render(); }
  toast(T('Perfil borrado'));
}

/* ---------- temporizador de descanso ---------- */
function startTimer(sec, label, next) { ui.restFull = true; ui.timer = { end: Date.now() + sec * 1000, total: sec, label, next: next || '', fired: false }; S.timer = ui.timer; save(); document.body.classList.add('timing'); renderTimer(); renderFocus(); closeRestNotification(); }
/* Recupera el descanso en curso si la app se ha recargado o al cambiar de perfil. */
function restoreTimer() {
  const t = S.timer;
  ui.timer = S.draft && t && t.end > Date.now() ? Object.assign({}, t, { fired: false }) : null;
  S.timer = ui.timer;
  document.body.classList.toggle('timing', !!ui.timer); renderTimer();
}
function stopTimer() { ui.timer = null; if (S.timer) { S.timer = null; save(); } document.body.classList.remove('timing'); renderTimer(); renderFocus(); if (document.visibilityState === 'visible') closeRestNotification(); }
function adjustTimer(delta) {
  const t = ui.timer; if (!t) return;
  t.end = Math.max(Date.now() + 1000, t.end + delta * 1000); if (delta > 0) t.total += delta; t.fired = false; S.timer = t; save(); renderTimer();
}
function renderTimer() {
  const el = $('#timer'), t = ui.timer;
  if (!t || document.body.classList.contains('onb')) { el.hidden = true; document.body.classList.remove('timing'); return; }
  el.hidden = false; document.body.classList.add('timing');
  const left = (t.end - Date.now()) / 1000;
  $('#tleft').textContent = left > 0 ? mmss(Math.ceil(left)) : '0:00';
  $('#tlabel').textContent = left > 0 ? T('Descanso') : T('Descanso terminado');
  $('#tnext').textContent = t.next ? T('Siguiente') + ': ' + t.next : '';
  $('#tdone').textContent = t.label ? T('Serie hecha: {n}', { n: t.label }) : '';
  el.classList.toggle('full', !!ui.restFull);
  $('#tfill').style.width = Math.max(0, Math.min(100, (1 - left / t.total) * 100)) + '%';
  $('#tring').style.setProperty('--p', Math.max(0, Math.min(100, left / t.total * 100)).toFixed(1));
  el.classList.toggle('fin', left <= 0);
  el.querySelector('[data-tact="stop"]').textContent = left > 0 ? T('Saltar') : T('Cerrar');
}
function restFor(i, sec) {
  const ex = ui.cur[i]; if (!ex || !ex.rest) return;
  const d = S.draft, cur = d && currentEx(d, ui.cur);
  startTimer(sec || ex.rest, exName(ex.n), cur ? exName(cur.e.n) + ', ' + T('serie {j} de {n}', { j: cur.j + 1, n: cur.rows }) : '');
}
setInterval(() => {
  if (ui.timer) {
    const left = ui.timer.end - Date.now();
    if (left <= 0 && !ui.timer.fired) { ui.timer.fired = true; const t = ui.timer; alarm(); notifyDone(t); setTimeout(() => { if (ui.timer && ui.timer.fired && Date.now() - ui.timer.end > 9500) stopTimer(); }, 10000); }
    renderTimer();
    focusTick();
  }
  if (S.draft) { const v = mmss(elapsed(S.draft) / 1000); document.querySelectorAll('[data-clock]').forEach(el => { if (el.textContent !== v) el.textContent = v; }); }
}, 250);
function setLanguage(l) { if (l !== 'es' && l !== 'en') return; setLang(l); if (S && relabel()) save(); render(); if (ui.sheet) renderSheet(); }

/* ---------- botón Atrás del móvil ----------
   Cada nivel abierto (pestaña, subpantalla, hoja, paso del inicio) añade una entrada al historial al tocarlo,
   y Atrás cierra un nivel. Desde Hoy, Atrás sale de la app como siempre. */
function navDepth() {
  const sh = ui.sheet, onb = !S.profile.onboarded || !!ui.ob;
  let n = sh ? (sh.view || sh.to || sh.create ? 2 : 1) : 0;
  if (onb) return n + (ui.ob ? ui.ob.step - 1 : 0);
  if (ui.tab !== 'hoy' || ui.sub === 'comida') n++;
  if (focusOpen()) n++;
  if (ui.tab === 'ajustes' && ui.sub) n += (BACK_TO[ui.sub] ? 2 : 1) - (inRoutines() ? 1 : 0);
  return n;
}
function syncNav() {
  for (let d = (history.state && history.state.d) || 0; d < navDepth(); d++) history.pushState({ d: d + 1 }, '');
}
function goBack() {
  const sh = ui.sheet;
  if (sh) { if (sh.view || sh.to || sh.create) { sh.view = null; sh.to = null; sh.create = false; renderSheet(); } else closeSheet(); return; }
  if (!S.profile.onboarded || ui.ob) ui.ob.step--;
  else if (focusOpen()) S.settings.focus = false, save();
  else if (ui.tab === 'ajustes' && ui.sub && ui.sub !== 'rutinas') ui.sub = BACK_TO[ui.sub] || null;
  else { ui.tab = 'hoy'; ui.sub = null; }
  ui.confirm = null; ui.shareText = null; ui.guide = null; render(); window.scrollTo(0, 0);
}
window.addEventListener('popstate', e => {
  const d = (e.state && e.state.d) || 0;
  /* entrada que sobró porque ese nivel ya se cerró desde la propia app: se salta */
  if (navDepth() <= d) { history.back(); return; }
  while (navDepth() > d) goBack();
});
/* va después de los demás manejadores de clic, porque los eventos suben hasta document */
document.addEventListener('click', syncNav);

/* ---------- eventos ---------- */
document.querySelector('.tabbar').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (!b) return; const rut = b.dataset.tab === 'rutinas'; ui.tab = rut ? 'ajustes' : b.dataset.tab; ui.sub = rut ? 'rutinas' : null; ui.confirm = null; ui.shareText = null; render(); window.scrollTo(0, 0); });
$('#hsub').addEventListener('click', () => { ui.tab = 'ajustes'; ui.sub = null; ui.confirm = null; ui.shareText = null; render(); window.scrollTo(0, 0); });
$('#livebar').addEventListener('click', () => { ui.tab = 'entreno'; ui.sub = null; render(); const c = document.querySelector('.ex.cur'); if (c) c.scrollIntoView({ block: 'center' }); else window.scrollTo(0, 0); });
$('#timer').addEventListener('click', e => {
  const b = e.target.closest('button[data-tact]'); if (!ui.timer) return;
  if (!b) { if (!ui.restFull) { ui.restFull = true; renderTimer(); } return; }
  const a = b.dataset.tact; if (a === 'stop') return stopTimer();
  if (a === 'min') { ui.restFull = false; renderTimer(); return; }
  adjustTimer(+a);
});
document.addEventListener('pointerdown', () => { if (!ui.ac) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ui.ac = new AC(); } catch (e) { /* sin audio */ } } else if (ui.ac.state === 'suspended') ui.ac.resume(); }, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) closeSheet(); });

function liveField(t) {
  if (t.form && t.form.id === 'mform') { ui.mdraft = ui.mdraft || {}; ui.mdraft[t.id] = t.value; return true; }
  if (t.dataset.ob && ui.ob) { ui.ob[t.dataset.ob] = t.value; return true; }
  if (t.dataset.calc && ui.calc) { ui.calc[t.dataset.calc] = t.value; return true; }
  if (t.dataset.tool && ui.tools) { ui.tools[t.dataset.tool] = t.value; updateTools(); return true; }
  return false;
}
view.addEventListener('input', e => {
  const t = e.target, d = S.draft;
  if (liveField(t)) return;
  if (t.id === 'hq') { ui.hq = t.value; render(); return; }
  if (ui.tab === 'entreno' && d) {
    if (t.dataset.k) { const ex = ui.cur[+t.dataset.i]; if (!ex) return; const j = +t.dataset.j; d.vals[ex.n] = d.vals[ex.n] || []; d.vals[ex.n][j] = d.vals[ex.n][j] || {}; d.vals[ex.n][j][t.dataset.k] = t.value; save(); if (t.dataset.k === 'w') predRefresh(+t.dataset.i); return; }
    if (t.id === 'snote') { d.note = t.value; save(); return; }
    if (t.id === 'sdate') { d.date = t.value || today(); save(); return; }
  }
});
view.addEventListener('change', e => {
  const t = e.target;
  if (liveField(t)) return;
  if (t.id === 'psel') { ui.progEx = t.value; render(); return; }
  if (t.id === 'impfile') { const f = t.files && t.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => doImport(String(r.result)); r.onerror = () => toast(T('No se pudo leer el archivo')); r.readAsText(f); t.value = ''; return; }
  if (t.id === 'imprfile') { const f = t.files && t.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { showIncoming(parseShared(String(r.result))); } catch (err) { toast(err.message); } }; r.onerror = () => toast(T('No se pudo leer el archivo')); r.readAsText(f); t.value = ''; return; }
  if (t.id === 'snd') { S.settings.sound = t.checked; save(); return; }
  if (t.id === 'rnotify') { setRestNotify(t.checked); return; }
  if (t.id === 'wake') { S.settings.wake = t.checked; save(); keepAwake(); return; }
  if (t.id === 'nutri') { S.settings.nutrition = t.checked; save(); return; }
  if (t.id === 'fdone') { if (t.checked) S.food.done[t.dataset.d] = true; else delete S.food.done[t.dataset.d]; save(); render(); return; }
  if (t.id === 'predmode') { S.settings.pred = t.value; save(); render(); return; }
  if (t.id === 'defrest') { const v = num(t.value); if (v == null || v < 10 || v > 900) { toast(T('Escribe los segundos (10-900)')); render(); return; } S.settings.defaultRest = Math.round(v); save(); return; }
  if (t.id === 'pname') { S.profile.name = t.value.trim().slice(0, 30); save(); render(); return; }
  if (t.dataset.pf) { S.profile[t.dataset.pf] = t.value; save(); return; }
  if (t.id === 'rname') { const R = edR(), v = t.value.trim(); if (R && v) { R.name = v.slice(0, 60); savedRoutine(R); } render(); return; }
  if (t.dataset.tgl) { const v = t.value.trim().slice(0, 14); if (v) { S.settings.targets[t.dataset.tgl].label = v; save(); } else render(); return; }
  if (t.dataset.tg) { const v = num(t.value); if (v == null || v < 0) { toast(T('Escribe un número')); render(); return; } S.settings.targets[t.dataset.tg][t.dataset.tf] = Math.round(v); save(); return; }
  if (t.id === 'waistgoal' || t.id === 'weightgoal') {
    const k = t.id === 'waistgoal' ? 'waistGoal' : 'weightGoal', v = num(t.value);
    if (t.value.trim() === '') { S.settings[k] = null; save(); return; }
    if (v != null && v > 30 && v < 250) { S.settings[k] = v; save(); } else { toast(T('Escribe un valor válido')); render(); } return;
  }
  if (planChange(t)) return;
  const R = edR();
  if (t.dataset.rdn && R) { const v = t.value.trim(); if (v) { R.days[t.dataset.rdn].name = v.slice(0, 60); ui.rday = t.dataset.rdn; savedRoutine(R); } render(); return; }
  if (t.dataset.rd && R) {
    const k = t.dataset.rd, i = +t.dataset.ri, f = t.dataset.rf, ex = R.days[k].ex[i]; ui.rday = k;
    if (f === 'n') { if (!renameEx(ex.n, t.value)) { render(); return; } }
    else if (f === 'rir') ex.rir = t.value.trim().slice(0, 10);
    else if (f === 'note') { const v = t.value.trim().slice(0, 140); if (v) ex.note = v; else delete ex.note; }
    else if (f === 'g') ex.g = t.value;
    else if (f === 't') { if (t.value === 'w') delete ex.t; else ex.t = t.value; }
    else { const v = num(t.value); if (v == null || v < 0) { toast(T('Escribe un número')); render(); return; } ex[f] = Math.round(v); if (f === 'lo' && ex.hi < ex.lo) ex.hi = ex.lo; if (f === 'hi' && ex.lo > ex.hi) ex.lo = ex.hi; if (f === 's' && ex.s < 1) ex.s = 1; if (f === 's' && ex.s > 12) ex.s = 12; }
    savedRoutine(R); render(); return;
  }
});
view.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details.rday') && d.open) ui.rday = d.dataset.rday; }, true);
view.addEventListener('submit', e => { if (e.target.id === 'mform') { e.preventDefault(); addMeasure(); } });
$('#sheet').addEventListener('input', e => { if (e.target.id === 'shq') { ui.sheet.q = e.target.value; renderSheetList(); } else if (e.target.dataset.mv) ui.sheet[e.target.dataset.mv] = e.target.value; else foodInput(e.target); });
$('#sheet').addEventListener('change', e => { if (e.target.id === 'fphoto') { const f = e.target.files && e.target.files[0]; if (f) { foodStopScan(); scanPhoto(f); } e.target.value = ''; } else if (e.target.id === 'fmeal') foodInput(e.target); });

/* Lo que pasa al marcar una serie (desde la lista o desde Focus): qué se abre después, descanso y avisos. */
function markDone(i, j) {
  const d = S.draft, ex = ui.cur[i], v = d.vals[ex.n][j];
  v.done = true;
  if (!d.editingId) predFreeze(ex, d, j);
  /* descanso real: desde la serie anterior del ejercicio, salvo que en medio haya habido una pausa o una interrupción larga */
  const prevAt = Math.max(0, ...d.vals[ex.n].map(z => z && z !== v && z.done && z.at || 0));
  v.at = Date.now(); delete v.gap;
  if (prevAt && !d.editingId && !d.pausedAt && !(d.resumedAt > prevAt)) { const g = Math.round((v.at - prevAt) / 1000); if (g >= 20 && g <= 600) v.gap = g; }
  if (d.pausedAt) { d.pausedMs = (d.pausedMs || 0) + (Date.now() - d.pausedAt); d.pausedAt = null; }
  /* aviso suave ante un salto grande de carga respecto a la última sesión */
  const last = lastNormal(ex.n, d.editingId, curGrip(d, ex.n)), w = num(v.w);
  const lastTop = last ? Math.max(0, ...last.sets.map(z => z.w || 0)) : 0;
  let note = '';
  if (tType(ex) === 'w' && v.k !== 'w' && w && lastTop > 0 && w > lastTop * 1.15 && !d.editingId) note = T('Subida del {p} % respecto a la última sesión. Si la técnica se mantiene, adelante.', { p: Math.round((w / lastTop - 1) * 100) });
  let runStart = i; while (runStart > 0 && ui.cur[runStart - 1].ss && ex.ss) runStart--;
  const next = ui.cur[i + 1], pairFirst = !!(ex.ss && next && next.ss && (i - runStart) % 2 === 0);
  /* qué queda abierto: la pareja de la superserie, este mismo si le faltan series, o el siguiente pendiente */
  const pend = x => { const n = d.rows[x.n] || x.s || 1, a = d.vals[x.n] || []; for (let q = 0; q < n; q++) if (!(a[q] && a[q].done)) return true; return false; };
  const prevEx = ui.cur[i - 1], pair = ex.ss ? (pairFirst ? next : prevEx && prevEx.ss && (i - runStart) % 2 === 1 ? prevEx : null) : null;
  ui.openEx = pair && pend(pair) ? pair.n : pend(ex) ? ex.n : null;
  save(); render();
  if (ui.openEx !== ex.n) { const a = document.querySelector('article.ex'); if (a) showEx(+a.id.slice(3)); }
  if (pairFirst) toast(T('Superserie: pasa a {n}', { n: exName(next.n) }));
  else { if (ex.rest && !d.editingId) restFor(i, v.k === 'w' ? Math.min(60, ex.rest) : null); if (note) toast(note); }
}

async function act(b) {
  const a = b.dataset.act, d = S.draft;
  if (/^(why|decline|undecline|gym)/.test(a)) return coachAct(a, b);
  if (/^grip/.test(a)) return gripAct(a, b);
  if (/^food/.test(a)) return foodAct(a, b);
  if (/^mv/.test(a)) return mvAct(a, b);
  switch (a) {
    case 'lang': setLanguage(b.dataset.v); break;
    case 'start': startDraft(b.dataset.day); break;
    case 'pday': ui.pday = b.dataset.day; render(); break;
    case 'startfree': startDraft('LIBRE'); break;
    case 'gomap': ui.tab = 'progreso'; ui.sub = null; ui.prog = 'volumen'; render(); window.scrollTo(0, 0); break;
    case 'go': ui.tab = b.dataset.tab; ui.sub = null; render(); window.scrollTo(0, 0); break;
    case 'poster': sharePoster(); break;
    case 'dismiss': ui.summary = null; render(); break;
    case 'hidebackup': S.settings.backupSnooze = addDays(today(), 3); flush(); render(); break;
    case 'tipsdone': S.settings.tipsSeen = true; flush(); render(); break;
    case 'setkind': {
      const ex = ui.cur[+b.dataset.i], j = +b.dataset.j; if (!ex || !d) return;
      d.vals[ex.n] = d.vals[ex.n] || []; const v = d.vals[ex.n][j] = d.vals[ex.n][j] || {};
      const nk = KIND_ORDER[(KIND_ORDER.indexOf(v.k || '') + 1) % KIND_ORDER.length]; if (nk) v.k = nk; else delete v.k;
      save(); render(); toast(nk ? T(SET_KINDS[nk][0]) + (nk === 'w' ? '. ' + T('No cuenta en récords ni en volumen.') : '') : T('Serie normal')); break;
    }
    case 'warmup': {
      const ex = ui.cur[+b.dataset.i]; if (!ex || !d) return;
      const rows = d.rows[ex.n] || ex.s || 1, cur = d.vals[ex.n] || [], sg = planSuggest(ex, d), last = lastFor(ex.n, d.editingId, curGrip(d, ex.n));
      const typed = cur.map(v => v && num(v.w)).find(x => x > 0), w = typed || (sg ? sg.w : 0) || (last ? Math.max(0, ...last.sets.map(z => z.w || 0)) : 0);
      if (!(w > 0)) { toast(T('Escribe primero el peso de trabajo en la serie 1')); return; }
      const xi = exInfo(ex.n), ws = warmupSets(w, !!(xi && xi.eq === 'bb'));
      if (!ws.length) { toast(T('Con ese peso no hace falta calentamiento aparte')); return; }
      d.vals[ex.n] = ws.map(z => ({ w: fmtIn(z.w), r: String(z.r), k: 'w' })).concat(Array.from({ length: rows }, (_, j) => cur[j] || null));
      d.rows[ex.n] = rows + ws.length; save(); render(); toast(T('Añadidas {n} series de calentamiento', { n: ws.length })); break;
    }
    case 'sharesess': { const s = S.sessions.find(x => x.id === b.dataset.id); if (s) shareOut(shareText(s), T('Mi entreno')); break; }
    case 'repeat': {
      const s = S.sessions.find(x => x.id === b.dataset.id); if (!s) return;
      if (S.draft && !S.draft.editingId && doneSets(S.draft) > 0) { ui.tab = 'entreno'; render(); toast(T('Termina o descarta antes la sesión en curso')); return; }
      const extra = s.ex.map(e => { const x = exDefaults(e.n); x.s = Math.max(1, work(e.sets).length); delete x.alts; return x; });
      S.draft = { day: 'LIBRE', dn: dayName(s.day, s), rid: null, date: today(), startedAt: Date.now(), pausedMs: 0, pausedAt: null, vals: {}, rows: {}, grip: Object.fromEntries(s.ex.map(e => [e.n, e.grip || ''])), skip: {}, extra, swap: {}, note: '', editingId: null };
      ui.summary = null; ui.tab = 'entreno'; ui.sub = null; ui.openEx = null; save(); render(); window.scrollTo(0, 0); toast(T('Sesión iniciada con los mismos ejercicios')); break;
    }
    case 'sess2routine': {
      const s = S.sessions.find(x => x.id === b.dataset.id); if (!s) return;
      const nm = dayName(s.day, s), ex = s.ex.map(e => { const x = exDefaults(e.n); x.s = Math.max(1, work(e.sets).length); return x; });
      const r = addRoutine({ name: nm, order: ['D1'], days: { D1: { name: nm, ex } } }, false);
      ui.redit = r.id; ui.rday = 'D1'; ui.rex = null; ui.savedAt = Date.now(); ui.tab = 'ajustes'; ui.sub = 'rutina'; flush(); render(); window.scrollTo(0, 0); toast(T('Rutina creada a partir de la sesión')); break;
    }
    case 'calm': ui.calM = b.dataset.v; ui.hday = null; render(); break;
    case 'hmore': ui.hlim += 20; render(); break;
    case 'calday': ui.hday = b.dataset.v && ui.hday !== b.dataset.v ? b.dataset.v : null; render(); break;
    case 'csv': exportCsv(); break;
    case 'gorutinas': ui.tab = 'ajustes'; ui.sub = 'rutinas'; ui.confirm = null; render(); window.scrollTo(0, 0); break;
    case 'daytype': S.dayTypes[today()] = b.dataset.v; save(); render(); break;
    case 'gonutri': ui.tab = 'ajustes'; ui.sub = 'nutri'; render(); window.scrollTo(0, 0); break;
    case 'sub': ui.sub = b.dataset.v; ui.confirm = null; ui.shareText = null; render(); window.scrollTo(0, 0); break;
    case 'back': ui.sub = b.dataset.v || null; ui.confirm = null; ui.shareText = null; ui.guide = null; render(); window.scrollTo(0, 0); break;
    case 'catalog': openPicker('browse'); break;
    case 'export': await exportData(); break;
    case 'pper': ui.pper = b.dataset.v; render(); break;
    case 'pgrip': ui.pgrip = { n: ui.progEx, g: b.dataset.v }; render(); break;
    case 'prog': ui.prog = b.dataset.v; ui.confirm = null; render(); break;
    case 'mlayer': ui.mlayer = b.dataset.v; render(); break;
    case 'mus': ui.mmus = ui.mmus === b.dataset.v ? null : b.dataset.v; render();
      /* desde la lista, subimos a la figura para que se vea lo elegido */
      if (b.dataset.row && ui.mmus) { const el = document.querySelector('#mmap .bmpair'); if (el) el.scrollIntoView({ block: 'start' }); } break;
    case 'mfig': S.settings.figure = b.dataset.v; save(); render(); break;
    case 'year': ui.year = b.dataset.v; render(); break;
    case 'yearimg': shareYear(); break;
    case 'pex': ui.progEx = b.dataset.v; ui.prog = 'fuerza'; render(); window.scrollTo(0, 0); break;
    case 'pmet': ui.pmet = b.dataset.v; render(); break;
    case 'testalarm': testAlarm(); break;
    case 'theme': S.settings.theme = b.dataset.v; save(); render(); break;
    case 'guide': ui.guide = ui.guide === b.dataset.v ? null : b.dataset.v; render(); break;
    /* sesión */
    case 'pause': togglePause(); break;
    case 'check': {
      const i = +b.dataset.i, j = +b.dataset.j, ex = ui.cur[i]; if (!ex || !d) return;
      d.vals[ex.n] = d.vals[ex.n] || []; const v = d.vals[ex.n][j] = d.vals[ex.n][j] || {};
      if (!v.done) {
        const wEl = document.getElementById('w-' + i + '-' + j), rEl = document.getElementById('r-' + i + '-' + j);
        if (wEl) { if (wEl.value) v.w = wEl.value; else if (wEl.placeholder) v.w = wEl.placeholder; }
        if (rEl.value) v.r = rEl.value; else if (rEl.placeholder) v.r = rEl.placeholder;
        if (!(num(v.r) > 0)) { toast(tType(ex) === 'time' ? T('Escribe los segundos') : tType(ex) === 'dist' ? T('Escribe los minutos') : T('Escribe las repeticiones')); rEl.focus(); return; }
        markDone(i, j);
        return;
      } else { v.done = false; delete v.at; delete v.gap; ui.openEx = ex.n; }
      save(); render(); break;
    }
    case 'addset': { const ex = ui.cur[+b.dataset.i]; d.rows[ex.n] = (d.rows[ex.n] || ex.s || 1) + 1; save(); render(); break; }
    case 'delset': {
      const ex = ui.cur[+b.dataset.i], r = (d.rows[ex.n] || ex.s || 1) - 1; if (r < 1) return;
      const snap = JSON.stringify(d); d.rows[ex.n] = r; if (d.vals[ex.n]) d.vals[ex.n].length = Math.min(d.vals[ex.n].length, r); save(); render();
      toast(T('Serie quitada'), { label: T('Deshacer'), fn: () => undoDraft(snap) }); break;
    }
    case 'rest': restFor(+b.dataset.i); break;
    case 'swap': openPicker('swap', { i: +b.dataset.i }); break;
    case 'vidplay': {
      const id = ytId(b.dataset.v); if (!id) return;
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1'; f.title = T('Vídeo'); f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.className = 'vframe';
      b.replaceWith(f); break;
    }
    case 'vidsave': {
      const inp = b.closest('.vsave') && b.closest('.vsave').querySelector('input'), id = ytId(inp && inp.value);
      if (!id) { toast(T('Ese enlace no parece de YouTube')); if (inp) inp.focus(); return; }
      S.videos[b.dataset.n] = id; save(); render(); if (ui.sheet) renderSheet(); toast(T('Vídeo guardado')); break;
    }
    case 'viddel': delete S.videos[b.dataset.n]; save(); render(); if (ui.sheet) renderSheet(); toast(T(stockVideo(b.dataset.n) ? 'Vídeo original recuperado' : 'Vídeo quitado')); break;
    case 'altpick': { const e = ui.cur[+b.dataset.i]; if (!e || !d) return; if (exList(d).some(x => x.n === b.dataset.n)) { toast(T('Ese ejercicio ya está en la sesión')); return; } doSwap(e.n, b.dataset.n, false); break; }
    case 'exmove': {
      if (!d) return; const list = exList(d).map(e => e.n), i = +b.dataset.i, j = i + (+b.dataset.v);
      if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; d.order = list; save(); render();
      const el = document.getElementById('ex-' + j); if (el) el.scrollIntoView({ block: 'nearest' }); break;
    }
    case 'exskip': {
      const ex = ui.cur[+b.dataset.i]; if (!ex || !d) return;
      const snap = JSON.stringify(d);
      d.skip = d.skip || {}; d.skip[ex.n] = true; delete d.vals[ex.n]; delete d.rows[ex.n]; d.extra = (d.extra || []).filter(x => x.n !== ex.n);
      const k = Object.keys(d.swap || {}).find(x => d.swap[x] === ex.n); if (k) { d.skip[k] = true; delete d.swap[k]; }
      ui.confirm = null; save(); render(); toast(T('Quitado de la sesión de hoy. La rutina no cambia.'), { label: T('Deshacer'), fn: () => undoDraft(snap) }); break;
    }
    case 'pickex': openPicker('session'); break;
    case 'exopts': openPicker('opts', { i: +b.dataset.i }); break;
    case 'exopen': {
      const e = ui.cur[+b.dataset.i]; if (!e) return;
      /* tocar la cabecera del abierto lo pliega; tocar una fila lo abre */
      ui.openEx = b.classList.contains('exrow') ? e.n : ''; ui.guide = null; render();
      showEx(+b.dataset.i); break;
    }
    case 'save': saveSession(b.dataset.v); break;
    case 'discard': ui.confirm = 'discard'; render(); break;
    case 'discard-yes': S.draft = null; ui.confirm = null; stopTimer(); ui.tab = 'hoy'; flush(); render(); toast(T('Sesión descartada')); break;
    case 'cancel': ui.confirm = null; render(); break;
    case 'edit': loadForEdit(b.dataset.id); break;
    case 'asks': ui.confirm = 's:' + b.dataset.id; render(); break;
    case 'dels': { const id = b.dataset.id; trashSession(id); ui.confirm = null; flush(); render(); toast(T('Sesión borrada'), { label: T('Deshacer'), fn: () => { restoreSession(id); flush(); render(); } }); break; }
    case 'untrash': restoreSession(b.dataset.id); flush(); render(); toast(T('Sesión recuperada')); break;
    case 'askm': ui.confirm = 'm:' + b.dataset.id; render(); break;
    case 'delm': S.metrics = S.metrics.filter(x => x.id !== b.dataset.id); ui.confirm = null; flush(); render(); toast(T('Medida borrada')); break;
    case 'importtext': doImport($('#imptext').value); break;
    case 'install': if (ui.installEvt) { ui.installEvt.prompt(); try { await ui.installEvt.userChoice; } catch (err) { /* nada */ } ui.installEvt = null; render(); } break;
    /* lista de rutinas */
    case 'rnew': { const x = addRoutine({ name: T('Nueva rutina'), order: ['D1'], days: { D1: { name: T('Día {n}', { n: 1 }), ex: [] } } }, !AR().id); ui.redit = x.id; ui.rday = 'D1'; ui.rex = null; ui.savedAt = Date.now(); ui.sub = 'rutina'; flush(); render(); window.scrollTo(0, 0); toast(T('Rutina creada. Ponle nombre y añade ejercicios.')); break; }
    case 'ruse': { const R = routineById(b.dataset.id); if (!R) return; setActive(R.id); flush(); render(); toast(T('Rutina activa: {n}', { n: R.name })); break; }
    case 'redit': ui.redit = b.dataset.id; ui.rday = null; ui.rex = null; ui.savedAt = null; ui.guide = null; ui.sub = 'rutina'; ui.confirm = null; render(); window.scrollTo(0, 0); break;
    case 'rdup': { const R = routineById(b.dataset.id); if (!R) return; const x = clone(R); x.name = (R.name + ' ' + T('(copia)')).slice(0, 60); delete x.legacy; const n = addRoutine(x, false); S.routines.splice(S.routines.indexOf(n), 1); S.routines.splice(S.routines.indexOf(R) + 1, 0, n); flush(); render(); toast(T('Rutina duplicada')); break; }
    case 'rdel': ui.confirm = 'rd:' + b.dataset.id; render(); break;
    case 'rdel-yes': {
      const id = b.dataset.id; S.routines = S.routines.filter(r => r.id !== id);
      if (S.activeRoutine === id) setActive(S.routines.length ? S.routines[0].id : null);
      if (S.draft && S.draft.rid === id && !S.draft.editingId) S.draft = null;
      ui.confirm = null; flush(); render(); toast(T('Rutina eliminada. El historial se conserva.')); break;
    }
    /* editor de rutina */
    case 'rexopen': { const k = b.dataset.d + '|' + b.dataset.i; ui.rex = ui.rex === k ? null : k; ui.rday = b.dataset.d; ui.guide = null; render(); break; }
    case 'exup': case 'exdown': { const R = edR(), k = b.dataset.d, i = +b.dataset.i, arr = R.days[k].ex, j = a === 'exup' ? i - 1 : i + 1; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; ui.rday = k; ui.rex = k + '|' + j; savedRoutine(R); render(); break; }
    case 'exss': { const R = edR(), k = b.dataset.d, ex = R.days[k].ex[+b.dataset.i]; if (ex.ss) delete ex.ss; else ex.ss = true; ui.rday = k; savedRoutine(R); render(); break; }
    case 'exnf': { const R = edR(), k = b.dataset.d, ex = R.days[k].ex[+b.dataset.i]; if (ex.nf) delete ex.nf; else ex.nf = true; ui.rday = k; savedRoutine(R); render(); break; }
    case 'exdel': { const R = edR(), k = b.dataset.d; R.days[k].ex.splice(+b.dataset.i, 1); ui.rday = k; ui.rex = null; savedRoutine(R); render(); toast(T('Ejercicio quitado de la rutina. Su historial se conserva.')); break; }
    case 'exadd': openPicker('day', { day: b.dataset.d }); break;
    case 'rswap': openPicker('rswap', { day: b.dataset.d, i: +b.dataset.i }); break;
    case 'ralt-add': openPicker('ralt', { day: b.dataset.d, i: +b.dataset.i }); break;
    case 'ralt-sug': case 'ralt-del': {
      const R = edR(), k = b.dataset.d, e = R && R.days[k] && R.days[k].ex[+b.dataset.i], n = b.dataset.n; if (!e) return;
      e.alts = (e.alts || []).filter(a => a !== n); if (a === 'ralt-sug') e.alts.push(n); if (!e.alts.length) delete e.alts;
      ui.rday = k; ui.rex = k + '|' + b.dataset.i; savedRoutine(R); render(); break;
    }
    case 'daycardio': { const R = edR(), D = R && R.days[b.dataset.d]; if (!D) return; if (D.cardio) delete D.cardio; else D.cardio = true; ui.rday = b.dataset.d; savedRoutine(R); render(); toast(D.cardio ? T('Marcado como día de cardio') : T('Ya no es día de cardio')); break; }
    case 'dayadd': {
      const R = edR(), k = newDayKey(R), c = b.dataset.v === 'cardio';
      R.order.push(k); R.days[k] = c ? { name: T('Cardio'), cardio: true, ex: [] } : { name: T('Día {n}', { n: R.order.length }), ex: [] };
      ui.rday = k; savedRoutine(R); render();
      if (c) openPicker('day', { day: k, g: 'cardio' });
      break;
    }
    case 'dayup': case 'daydown': { const R = edR(), i = R.order.indexOf(b.dataset.d), j = a === 'dayup' ? i - 1 : i + 1; if (i < 0 || j < 0 || j >= R.order.length) return; [R.order[i], R.order[j]] = [R.order[j], R.order[i]]; savedRoutine(R); render(); break; }
    case 'daydup': { const R = edR(), src = R.days[b.dataset.d], k = newDayKey(R); R.days[k] = { name: (src.name + ' ' + T('(copia)')).slice(0, 60), ex: clone(src.ex) }; R.order.splice(R.order.indexOf(b.dataset.d) + 1, 0, k); ui.rday = k; savedRoutine(R); render(); break; }
    case 'daydel': ui.confirm = 'dd:' + b.dataset.d; render(); break;
    case 'daydel-yes': { const R = edR(), k = b.dataset.d; R.order = R.order.filter(x => x !== k); delete R.days[k]; ui.confirm = null; ui.rday = null; ui.rex = null; savedRoutine(R); render(); toast(T('Día borrado. Su historial se conserva.')); break; }
    case 'sharelink': { const R = edR(); await shareUrl(R.name, T('Mi rutina «{n}» para FORJA', { n: R.name }), shareLink(R), T('Enlace copiado')); break; }
    case 'sharecode': await copyText(shareCode(edR()), T('Código copiado')); break;
    case 'sharefile': { const R = edR(); download('rutina-' + (norm(R.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cuaderno') + '.json', JSON.stringify(routinePayload(R), null, 1)); toast(T('Archivo descargado')); break; }
    case 'shareapp': await shareUrl(T('FORJA'), T('Te paso la app que uso para apuntar mis entrenos.'), location.href.split('#')[0], T('Enlace copiado')); break;
    case 'importr': try { showIncoming(parseShared($('#impr').value)); } catch (err) { toast(err.message); } break;
    case 'incoming-use': case 'incoming-keep': {
      const r = ui.incoming; if (!r) return;
      const x = a === 'incoming-use' ? useRoutine(r) : (S.routines.find(y => sameRoutine(y, r)) || addRoutine(r, !AR().id));
      ui.incoming = null; closeSheet(); ui.tab = 'ajustes'; ui.sub = 'rutinas'; flush(); render(); window.scrollTo(0, 0);
      toast(a === 'incoming-use' ? T('Rutina activa: {n}', { n: x.name }) : T('Rutina añadida a tu lista')); break;
    }
    case 'usetpl': ui.confirm = 'tp:' + b.dataset.id; render(); break;
    case 'usetpl-yes': { const t = TEMPLATES.find(x => x.id === b.dataset.id); if (!t) return; const x = useRoutine(templateRoutine(t)); ui.confirm = null; ui.sub = 'rutinas'; flush(); render(); window.scrollTo(0, 0); toast(T('Rutina activa: {n}', { n: x.name })); break; }
    /* semana y nutrición */
    case 'wday': { const i = +b.dataset.i, o = ['train', 'bike', 'rest'], c = S.settings.weekPattern[i]; S.settings.weekPattern[i] = o[(o.indexOf(c) + 1) % 3]; save(); render(); break; }
    case 'calcnutri': {
      const c = ui.calc || {}, age = num(c.age), h = num(c.h), w = num(c.w);
      if (!(age >= 14 && age <= 99) || !(h >= 120 && h <= 230) || !(w >= 30 && w <= 250)) { toast(T('Revisa la edad, la altura y el peso')); return; }
      ui.calcRes = calcNutrition({ sex: c.sex || 'f', age, h, w, act: +c.act || 2, goal: S.profile.goal }); render(); break;
    }
    case 'applynutri': { const r = ui.calcRes; if (!r) return; ['train', 'bike', 'rest'].forEach(k => { S.settings.targets[k] = { label: S.settings.targets[k].label, kcal: r[k].kcal, p: r[k].p, c: r[k].c, f: r[k].f }; }); S.settings.nutrition = true; ui.calcRes = null; save(); render(); toast(T('Objetivos actualizados')); break; }
    /* perfiles */
    case 'useprof': await switchProfile(b.dataset.id); break;
    case 'addprof': addProfile(); break;
    case 'delprof': ui.confirm = 'pd:' + b.dataset.id; render(); break;
    case 'delprof-yes': await removeProfile(b.dataset.id); break;
    /* datos */
    case 'wipe': ui.confirm = 'wipe'; render(); break;
    case 'wipe-yes': { const nm = S.profile.name; S = freshState(); S.profile.name = nm; S.profile.onboarded = false; ui.confirm = null; ui.summary = null; ui.ob = null; stopTimer(); flush(); ui.tab = 'hoy'; ui.sub = null; render(); toast(T('Datos borrados')); break; }
    /* guía de inicio */
    case 'ob-goal': ui.ob.goal = b.dataset.v; render(); break;
    case 'ob-level': ui.ob.level = b.dataset.v; render(); break;
    case 'ob-day': { const i = +b.dataset.i; ui.ob.days[i] = !ui.ob.days[i]; render(); break; }
    case 'ob-nutri': ui.ob.nutri = b.dataset.v; render(); break;
    case 'ob-tpl': ui.ob.tpl = b.dataset.v; render(); break;
    case 'ob-code': try { ui.incoming = parseShared(ui.ob.code); ui.ob.tpl = 'incoming'; render(); } catch (err) { toast(err.message); } break;
    case 'ob-next': obNext(); break;
    case 'ob-prev': ui.ob.step = Math.max(1, ui.ob.step - 1); render(); window.scrollTo(0, 0); break;
    case 'ob-finish': obFinish(); break;
    case 'ob-cancel': { const cur = P.active, bk = ui.prevProfile && P.list.some(p => p.id === ui.prevProfile) ? ui.prevProfile : (P.list.find(p => p.id !== cur) || {}).id; P.list = P.list.filter(p => p.id !== cur); Store.del(skey(cur), lkey(cur)); await loadProfile(bk); break; }
    /* selector */
    case 'sheetclose': closeSheet(); break;
    case 'import-yes': applyImport(); break;
    case 'shg': ui.sheet.g = b.dataset.v; renderSheet(); break;
    case 'sheq': ui.sheet.eq = b.dataset.v; renderSheet(); break;
    case 'sheetpick': pickExercise(b.dataset.n); break;
    case 'fav': toggleFav(b.dataset.n); break;
    case 'rirhelp': openPicker('rir'); break;
    case 'sheetview': ui.sheet.view = b.dataset.n; renderSheet(); $('.sheet-card').scrollTop = 0; break;
    case 'sheetunview': ui.sheet.view = null; renderSheet(); break;
    case 'sheetunpick': ui.sheet.to = null; renderSheet(); break;
    case 'sheetnew': ui.sheet.create = true; ui.sheet.nn = ui.sheet.q; renderSheet(); { const n = $('#nexn'); if (n) n.focus(); } break;
    case 'sheetback': ui.sheet.create = false; renderSheet(); break;
    case 'sheetcreate': createExercise(); break;
    case 'swap-today': applySwap(false); break;
    case 'swap-both': applySwap(true); break;
    case 'swap-routine': applyRoutineSwap(); break;
    case 'rx': case 'time': case 'timepick': case 'timestart': case 'expri': case 'planon': case 'planoff': case 'planoff-yes': case 'wkadd': case 'wkdel': case 'planshift': planAct(a, b); break;
  }
}
view.addEventListener('toggle', e => { const id = e.target.dataset && e.target.dataset.fold; if (id) ui.fold[id] = e.target.open; }, true);
view.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && view.contains(b)) act(b); });
$('#sheet').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; b.planSheet = ui.sheet; if (b.hasAttribute('data-opt')) closeSheet(); act(b); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else { keepAwake(); renderTimer(); } });
window.addEventListener('pagehide', flush);
window.addEventListener('hashchange', checkHash);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ui.installEvt = e; if (ui.tab === 'ajustes' && ui.sub === 'prefs') render(); });

/* ---------- arranque ---------- */
(async function boot() {
  try { const idx = await Store.rd('profiles', 'cuaderno_profiles'); if (idx && Array.isArray(idx.list) && idx.list.length && idx.list.some(p => p.id === idx.active)) P = idx; } catch (e) { /* perfil único */ }
  const raw = await Store.rd(skey(P.active), lkey(P.active));
  S = raw ? migrate(raw) : (window.__DEMO ? migrate(window.__DEMO) : freshState()); if (relabel()) save();
  ui.tab = S.draft ? 'entreno' : 'hoy';
  restoreTimer();
  checkHash();
  render();
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* opcional */ }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').then(reg => { reg.update().catch(() => {}); }).catch(() => {});
    /* cuando entra una versión nueva del service worker, se recarga una vez para mostrarla */
    let reloaded = false; const hadCtrl = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadCtrl || reloaded || S.draft && doneSets(S.draft)) return; reloaded = true; flush(); location.reload(); });
  }
})();
