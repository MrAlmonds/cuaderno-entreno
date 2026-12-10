'use strict';
/* Cuaderno de entreno · acciones, temporizador, eventos y arranque. */

/* ---------- sesiones ---------- */
function startDraft(day) {
  if (S.draft && !S.draft.editingId && doneSets(S.draft) === 0) S.draft = null;
  if (S.draft) { ui.tab = 'entreno'; render(); toast('Termina o descarta antes la sesión en curso'); return; }
  S.draft = { day, date: today(), startedAt: Date.now(), vals: {}, rows: {}, skip: {}, extra: [], note: '', editingId: null };
  ui.summary = null; ui.tab = 'entreno'; ui.sub = null; save(); render(); window.scrollTo(0, 0);
  if (day === 'LIBRE') openPicker('session');
}
function loadForEdit(id) {
  if (S.draft) { toast('Termina o descarta antes la sesión en curso'); return; }
  const s = S.sessions.find(x => x.id === id); if (!s) return;
  const d = { day: s.day, date: s.date, startedAt: Date.now(), vals: {}, rows: {}, skip: {}, extra: [], note: s.note || '', editingId: s.id };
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
  const sess = { id: d.editingId || d.date + '-' + d.day + '-' + uid(), date: d.date || today(), ts: old ? old.ts : Date.now(), day: d.day, dn: dayName(d.day, old), ex, note: (d.note || '').slice(0, 2000), dur: dur > 240 ? null : dur };
  if (old) S.sessions = S.sessions.map(x => x.id === old.id ? sess : x); else S.sessions.push(sess);
  S.dayTypes[sess.date] = 'train';
  ui.summary = { day: sess.day, name: dayName(sess.day, sess), sets: nSets(sess), vol: vol(sess), dur: sess.dur, prs };
  S.draft = null; ui.timer = null; ui.confirm = null; ui.tab = 'hoy'; ui.sub = null;
  flush(); render(); window.scrollTo(0, 0);
}
function addMeasure() {
  const date = $('#mdate').value || today(), m = { id: date + '-' + uid(), date, ts: Date.now() }; let any = false;
  const ids = { weight: 'mw', waist: 'mc' };
  for (const M of METRICS) {
    const el = document.getElementById(ids[M.k] || 'm-' + M.k); if (!el) continue;
    const v = num(el.value); if (v == null) continue;
    if (v < M.min || v > M.max) { toast('Revisa «' + M.l + '»: parece fuera de rango'); return; }
    m[M.k] = v; any = true;
  }
  if (!any) { toast('Escribe al menos una medida'); return; }
  S.metrics.push(m); flush(); toast('Medida guardada'); render();
}

/* ---------- importar y exportar ---------- */
function sessSig(s) { return s.date + '|' + s.day + '|' + JSON.stringify((s.ex || []).map(e => [e.n, (e.sets || []).map(z => [z.w ?? null, z.r])])); }
function importData(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.sessions)) throw new Error('El archivo no parece una copia del cuaderno');
  const restore = !S.sessions.length;
  const ids = new Set(S.sessions.map(s => s.id)), sigs = new Set(S.sessions.map(sessSig));
  let ns = 0, dup = 0, nm = 0;
  o.sessions.forEach(s => {
    if (!s || typeof s.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.date) || !Array.isArray(s.ex)) return;
    const clean = { id: String(s.id || s.date + '-' + (s.day || 'X') + '-' + uid()), date: s.date, ts: +s.ts || parseD(s.date).getTime(), day: String(s.day || (S.routine.order[0] || 'LIBRE')),
      ex: s.ex.map(e => ({ n: String(e && e.n || '').slice(0, 120), sets: (e && Array.isArray(e.sets) ? e.sets : []).map(z => ({ w: z && z.w != null && isFinite(+z.w) ? +z.w : null, r: +(z && z.r) })).filter(z => z.r > 0 && isFinite(z.r)) })).filter(e => e.n && e.sets.length),
      note: String(s.note || '').slice(0, 2000), dur: s.dur ? +s.dur : null };
    if (s.dn) clean.dn = String(s.dn).slice(0, 60);
    if (!clean.ex.length) return;
    if (ids.has(clean.id) || sigs.has(sessSig(clean))) { dup++; return; }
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
  (Array.isArray(o.customEx) ? o.customEx : []).forEach(x => { if (x && x.n && !S.customEx.some(y => y.n === x.n)) S.customEx.push({ n: String(x.n).slice(0, 80), g: GROUPS.includes(x.g) ? x.g : 'Core', t: ['w', 'reps', 'time'].includes(x.t) ? x.t : 'w' }); });
  if (restore) {
    if (o.profile && typeof o.profile === 'object') { if (o.profile.name && !S.profile.name) S.profile.name = String(o.profile.name).slice(0, 30); if (GOALS[o.profile.goal]) S.profile.goal = o.profile.goal; if (LEVELS[o.profile.level]) S.profile.level = o.profile.level; }
    if (validRoutine(o.routine)) { S.routine = clone(o.routine); S.routine.name = String(S.routine.name || 'Mi rutina'); }
    const st = o.settings || {};
    if (st.targets) S.settings.targets = Object.assign(clone(S.settings.targets), st.targets);
    if (isFinite(+st.waistGoal) && st.waistGoal != null) S.settings.waistGoal = +st.waistGoal;
    if (isFinite(+st.weightGoal) && st.weightGoal != null) S.settings.weightGoal = +st.weightGoal;
    if (Array.isArray(st.weekPattern) && st.weekPattern.length === 7 && st.weekPattern.every(x => ['train', 'bike', 'rest'].includes(x))) S.settings.weekPattern = st.weekPattern.slice();
    if (typeof st.nutrition === 'boolean') S.settings.nutrition = st.nutrition;
    if (o.dayTypes && typeof o.dayTypes === 'object') Object.keys(o.dayTypes).forEach(k => { if (!S.dayTypes[k] && ['train', 'bike', 'rest'].includes(o.dayTypes[k])) S.dayTypes[k] = o.dayTypes[k]; });
    if (Array.isArray(o.savedRoutines)) S.savedRoutines = o.savedRoutines.filter(x => x && x.id && validRoutine(x.routine)).slice(0, 12);
  }
  if (!S.profile.onboarded) { if (!S.profile.name && ui.ob && ui.ob.name) S.profile.name = ui.ob.name.trim().slice(0, 30); S.profile.onboarded = true; ui.ob = null; }
  const me = P.list.find(p => p.id === P.active); if (me) me.name = S.profile.name;
  saveIdx(); flush();
  return { ns, nm, dup };
}
function doImport(text) {
  try { const r = importData(JSON.parse(text)); toast('Importadas ' + r.ns + ' sesiones y ' + r.nm + ' medidas' + (r.dup ? ' (' + r.dup + ' ya estaban)' : '')); ui.tab = 'hoy'; ui.sub = null; render(); }
  catch (e) { toast(e instanceof SyntaxError ? 'El texto no es un JSON válido' : e.message); }
}
function download(name, text) {
  const blob = new Blob([text], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function exportData() {
  flush();
  const st = S.settings, payload = { app: 'cuaderno-entreno', v: 3, exportedAt: new Date().toISOString(), profile: { name: S.profile.name, goal: S.profile.goal, level: S.profile.level }, sessions: sortedSessions(), metrics: S.metrics, routine: S.routine, savedRoutines: S.savedRoutines, customEx: S.customEx,
    settings: { targets: st.targets, waistGoal: st.waistGoal, weightGoal: st.weightGoal, weekPattern: st.weekPattern, nutrition: st.nutrition }, dayTypes: S.dayTypes };
  const who = norm(S.profile.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name = 'cuaderno-entreno-' + (who ? who + '-' : '') + today() + '.json', text = JSON.stringify(payload, null, 1);
  const mark = () => { S.settings.lastExport = new Date().toISOString(); flush(); render(); toast('Copia exportada'); };
  try {
    const file = new File([new Blob([text], { type: 'application/json' })], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) { await navigator.share({ files: [file], title: 'Copia del cuaderno de entreno' }); mark(); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  download(name, text); mark();
}
function renameEx(oldN, newN) {
  newN = newN.trim().slice(0, 120); if (!newN || newN === oldN) return false;
  S.routine.order.forEach(k => S.routine.days[k].ex.forEach(e => { if (e.n === oldN) e.n = newN; }));
  S.sessions.forEach(s => s.ex.forEach(e => { if (e.n === oldN) e.n = newN; }));
  S.savedRoutines.forEach(x => x.routine.order.forEach(k => x.routine.days[k].ex.forEach(e => { if (e.n === oldN) e.n = newN; })));
  S.customEx.forEach(x => { if (x.n === oldN) x.n = newN; });
  if (S.draft) { const d = S.draft; ['vals', 'rows', 'skip'].forEach(f => { if (d[f] && d[f][oldN] != null) { d[f][newN] = d[f][oldN]; delete d[f][oldN]; } }); (d.extra || []).forEach(e => { if (e.n === oldN) e.n = newN; }); }
  if (ui.progEx === oldN) ui.progEx = newN;
  return true;
}

/* ---------- compartir ---------- */
async function copyText(t, msg) {
  try { await navigator.clipboard.writeText(t); ui.shareText = null; toast(msg); render(); return true; }
  catch (e) { ui.shareText = t; render(); toast('Copia el texto de la caja'); return false; }
}
async function shareUrl(title, text, url, okMsg) {
  if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  copyText(url, okMsg);
}
function showIncoming(r) { ui.incoming = r; if (S.profile.onboarded && !ui.ob) { ui.sheet = { mode: 'incoming' }; renderSheet(); } else render(); }
function checkHash() {
  const m = location.hash.match(/^#r=([A-Za-z0-9_-]+)/); if (!m) return;
  try { showIncoming(parseShared(m[1])); } catch (e) { toast('El enlace de la rutina no es válido'); }
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* sin historial */ }
}

/* ---------- perfiles ---------- */
async function loadProfile(id) {
  P.active = id; saveIdx();
  const raw = await Store.rd(skey(id), lkey(id));
  S = raw ? migrate(raw) : freshState();
  stopTimer(); ui.tab = S.draft ? 'entreno' : 'hoy'; ui.sub = null; ui.progEx = null; ui.confirm = null; ui.summary = null; ui.ob = null; ui.shareText = null; ui.calcRes = null; ui.calc = null; ui.hq = '';
  render(); window.scrollTo(0, 0);
}
async function switchProfile(id) { if (id === P.active) return; flush(); await loadProfile(id); }
function addProfile() {
  flush(); const prev = P.active, id = 'p' + uid().slice(0, 5);
  P.list.push({ id, name: '' }); P.active = id; saveIdx(); S = freshState(); stopTimer();
  ui.prevProfile = prev; ui.ob = null; ui.sub = null; ui.tab = 'hoy'; render(); window.scrollTo(0, 0);
}
async function removeProfile(id) {
  if (P.list.length < 2) return;
  await Store.del(skey(id), lkey(id));
  const was = P.active === id; P.list = P.list.filter(p => p.id !== id);
  if (was) { await loadProfile(P.list[0].id); } else { saveIdx(); ui.confirm = null; render(); }
  toast('Perfil borrado');
}

/* ---------- temporizador ---------- */
function startTimer(sec, label) { ui.timer = { end: Date.now() + sec * 1000, total: sec, label, fired: false }; document.body.classList.add('timing'); renderTimer(); }
function stopTimer() { ui.timer = null; document.body.classList.remove('timing'); renderTimer(); }
function renderTimer() {
  const el = $('#timer'), t = ui.timer;
  if (!t || document.body.classList.contains('onb')) { el.hidden = true; document.body.classList.remove('timing'); return; }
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
document.querySelector('.tabbar').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (!b) return; ui.tab = b.dataset.tab; ui.sub = null; ui.confirm = null; ui.shareText = null; render(); window.scrollTo(0, 0); });
$('#hsub').addEventListener('click', () => { if (P.list.length > 1) { ui.tab = 'ajustes'; ui.sub = 'perfil'; render(); window.scrollTo(0, 0); } });
$('#timer').addEventListener('click', e => {
  const b = e.target.closest('button[data-tact]'); if (!b || !ui.timer) return;
  const a = b.dataset.tact; if (a === 'stop') return stopTimer();
  const delta = +a; ui.timer.end = Math.max(Date.now() + 1000, ui.timer.end + delta * 1000); if (delta > 0) ui.timer.total += delta; ui.timer.fired = false; renderTimer();
});
document.addEventListener('pointerdown', () => { if (!ui.ac) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ui.ac = new AC(); } catch (e) { /* sin audio */ } } else if (ui.ac.state === 'suspended') ui.ac.resume(); }, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) closeSheet(); });

function liveField(t) {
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
    if (t.dataset.k) { const ex = ui.cur[+t.dataset.i]; if (!ex) return; const j = +t.dataset.j; d.vals[ex.n] = d.vals[ex.n] || []; d.vals[ex.n][j] = d.vals[ex.n][j] || {}; d.vals[ex.n][j][t.dataset.k] = t.value; save(); return; }
    if (t.id === 'snote') { d.note = t.value; save(); return; }
    if (t.id === 'sdate') { d.date = t.value || today(); save(); return; }
  }
});
view.addEventListener('change', e => {
  const t = e.target;
  if (liveField(t)) return;
  if (t.id === 'psel') { ui.progEx = t.value; render(); return; }
  if (t.id === 'impfile') { const f = t.files && t.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => doImport(String(r.result)); r.onerror = () => toast('No se pudo leer el archivo'); r.readAsText(f); t.value = ''; return; }
  if (t.id === 'imprfile') { const f = t.files && t.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { showIncoming(parseShared(String(r.result))); } catch (err) { toast(err.message); } }; r.onerror = () => toast('No se pudo leer el archivo'); r.readAsText(f); t.value = ''; return; }
  if (t.id === 'snd') { S.settings.sound = t.checked; save(); return; }
  if (t.id === 'nutri') { S.settings.nutrition = t.checked; save(); return; }
  if (t.id === 'defrest') { const v = num(t.value); if (v == null || v < 10 || v > 900) { toast('Escribe los segundos (10-900)'); render(); return; } S.settings.defaultRest = Math.round(v); save(); return; }
  if (t.id === 'pname') { S.profile.name = t.value.trim().slice(0, 30); save(); render(); return; }
  if (t.dataset.pf) { S.profile[t.dataset.pf] = t.value; save(); return; }
  if (t.id === 'rname') { const v = t.value.trim(); if (v) { S.routine.name = v.slice(0, 60); save(); } else render(); return; }
  if (t.dataset.tgl) { const v = t.value.trim().slice(0, 14); if (v) { S.settings.targets[t.dataset.tgl].label = v; save(); } else render(); return; }
  if (t.dataset.tg) { const v = num(t.value); if (v == null || v < 0) { toast('Escribe un número'); render(); return; } S.settings.targets[t.dataset.tg][t.dataset.tf] = Math.round(v); save(); return; }
  if (t.id === 'waistgoal' || t.id === 'weightgoal') {
    const k = t.id === 'waistgoal' ? 'waistGoal' : 'weightGoal', v = num(t.value);
    if (t.value.trim() === '') { S.settings[k] = null; save(); return; }
    if (v != null && v > 30 && v < 250) { S.settings[k] = v; save(); } else { toast('Escribe un valor válido'); render(); } return;
  }
  if (t.dataset.rdn) { const v = t.value.trim(); if (v) { S.routine.days[t.dataset.rdn].name = v.slice(0, 60); ui.rday = t.dataset.rdn; save(); render(); } return; }
  if (t.dataset.rd) {
    const k = t.dataset.rd, i = +t.dataset.ri, f = t.dataset.rf, ex = S.routine.days[k].ex[i]; ui.rday = k;
    if (f === 'n') { if (!renameEx(ex.n, t.value)) { render(); return; } }
    else if (f === 'rir') ex.rir = t.value.trim().slice(0, 10);
    else if (f === 'g') ex.g = t.value;
    else if (f === 't') { if (t.value === 'w') delete ex.t; else ex.t = t.value; }
    else { const v = num(t.value); if (v == null || v < 0) { toast('Escribe un número'); render(); return; } ex[f] = Math.round(v); if (f === 'lo' && ex.hi < ex.lo) ex.hi = ex.lo; if (f === 'hi' && ex.lo > ex.hi) ex.lo = ex.hi; if (f === 's' && ex.s < 1) ex.s = 1; }
    save(); render(); return;
  }
});
view.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details.rday') && d.open) ui.rday = d.dataset.rday; }, true);
view.addEventListener('submit', e => { if (e.target.id === 'mform') { e.preventDefault(); addMeasure(); } });
$('#sheet').addEventListener('input', e => { if (e.target.id === 'shq') { ui.sheet.q = e.target.value; renderSheetList(); } });

async function act(b) {
  const a = b.dataset.act, d = S.draft;
  switch (a) {
    case 'start': startDraft(b.dataset.day); break;
    case 'startfree': startDraft('LIBRE'); break;
    case 'go': ui.tab = b.dataset.tab; ui.sub = null; render(); window.scrollTo(0, 0); break;
    case 'dismiss': ui.summary = null; render(); break;
    case 'goroutine': ui.tab = 'ajustes'; ui.sub = 'plantillas'; render(); window.scrollTo(0, 0); break;
    case 'gonutri': ui.tab = 'ajustes'; ui.sub = 'nutri'; render(); window.scrollTo(0, 0); break;
    case 'sub': ui.sub = b.dataset.v; ui.confirm = null; ui.shareText = null; render(); window.scrollTo(0, 0); break;
    case 'back': ui.sub = null; ui.confirm = null; ui.shareText = null; render(); window.scrollTo(0, 0); break;
    case 'export': await exportData(); break;
    case 'daytype': S.dayTypes[today()] = b.dataset.v; save(); render(); break;
    case 'prog': ui.prog = b.dataset.v; ui.confirm = null; render(); break;
    case 'pmet': ui.pmet = b.dataset.v; render(); break;
    case 'theme': S.settings.theme = b.dataset.v; save(); render(); break;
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
    case 'exskip': {
      const ex = ui.cur[+b.dataset.i]; if (!ex || !d) return;
      const has = (d.vals[ex.n] || []).some(v => v && (v.done || v.w || v.r));
      if (has && ui.confirm !== 'xs:' + ex.n) { ui.confirm = 'xs:' + ex.n; toast('Toca «Quitar» otra vez para borrar sus series'); break; }
      d.skip = d.skip || {}; d.skip[ex.n] = true; delete d.vals[ex.n]; delete d.rows[ex.n]; d.extra = (d.extra || []).filter(x => x.n !== ex.n); ui.confirm = null; save(); render(); break;
    }
    case 'pickex': openPicker('session'); break;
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
    /* editor de rutina */
    case 'rexopen': { const k = b.dataset.d + '|' + b.dataset.i; ui.rex = ui.rex === k ? null : k; ui.rday = b.dataset.d; render(); break; }
    case 'exup': case 'exdown': { const k = b.dataset.d, i = +b.dataset.i, arr = S.routine.days[k].ex, j = a === 'exup' ? i - 1 : i + 1; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; ui.rday = k; ui.rex = k + '|' + j; save(); render(); break; }
    case 'exss': { const k = b.dataset.d, ex = S.routine.days[k].ex[+b.dataset.i]; if (ex.ss) delete ex.ss; else ex.ss = true; ui.rday = k; save(); render(); break; }
    case 'exnf': { const k = b.dataset.d, ex = S.routine.days[k].ex[+b.dataset.i]; if (ex.nf) delete ex.nf; else ex.nf = true; ui.rday = k; save(); render(); break; }
    case 'exdel': { const k = b.dataset.d; S.routine.days[k].ex.splice(+b.dataset.i, 1); ui.rday = k; ui.rex = null; save(); render(); toast('Ejercicio quitado de la rutina; su historial se conserva'); break; }
    case 'exadd': openPicker('day', b.dataset.d); break;
    case 'dayadd': {
      const R = S.routine; let n = 1; while (R.days['D' + n]) n++;
      const k = 'D' + n; R.order.push(k); R.days[k] = { name: 'Día ' + R.order.length, ex: [] }; ui.rday = k; save(); render(); break;
    }
    case 'dayup': case 'daydown': { const R = S.routine, i = R.order.indexOf(b.dataset.d), j = a === 'dayup' ? i - 1 : i + 1; if (i < 0 || j < 0 || j >= R.order.length) return; [R.order[i], R.order[j]] = [R.order[j], R.order[i]]; save(); render(); break; }
    case 'daydup': {
      const R = S.routine, src = R.days[b.dataset.d]; let n = 1; while (R.days['D' + n]) n++;
      const k = 'D' + n; R.days[k] = { name: (src.name + ' (copia)').slice(0, 60), ex: clone(src.ex) }; R.order.splice(R.order.indexOf(b.dataset.d) + 1, 0, k); ui.rday = k; save(); render(); break;
    }
    case 'daydel': ui.confirm = 'dd:' + b.dataset.d; render(); break;
    case 'daydel-yes': { const R = S.routine, k = b.dataset.d; R.order = R.order.filter(x => x !== k); delete R.days[k]; ui.confirm = null; ui.rday = null; ui.rex = null; save(); render(); toast('Día borrado; su historial se conserva'); break; }
    case 'sharelink': await shareUrl(S.routine.name, 'Mi rutina «' + S.routine.name + '» para Cuaderno de entreno', shareLink(S.routine), 'Enlace copiado'); break;
    case 'sharecode': await copyText(shareCode(S.routine), 'Código copiado'); break;
    case 'sharefile': download('rutina-' + (norm(S.routine.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cuaderno') + '.json', JSON.stringify({ app: 'cuaderno-rutina', v: 1, name: S.routine.name, order: S.routine.order, days: S.routine.days }, null, 1)); toast('Archivo descargado'); break;
    case 'shareapp': await shareUrl('Cuaderno de entreno', 'Te paso el cuaderno que uso para apuntar mis entrenos.', location.href.split('#')[0], 'Enlace copiado'); break;
    case 'importr': try { showIncoming(parseShared($('#impr').value)); } catch (err) { toast(err.message); } break;
    case 'incoming-use': { const r = ui.incoming; if (!r) return; useRoutine(r); ui.incoming = null; closeSheet(); ui.tab = 'ajustes'; ui.sub = 'rutina'; ui.rday = null; save(); render(); toast('Rutina activa: ' + r.name); break; }
    case 'usetpl': ui.confirm = 'tp:' + b.dataset.id; render(); break;
    case 'usetpl-yes': { const t = TEMPLATES.find(x => x.id === b.dataset.id); if (!t) return; useRoutine(templateRoutine(t)); ui.confirm = null; ui.sub = 'rutina'; ui.rday = null; save(); render(); window.scrollTo(0, 0); toast('Rutina activa: ' + t.name); break; }
    case 'usesaved': { const x = S.savedRoutines.find(y => y.id === b.dataset.id); if (!x) return; const r = clone(x.routine); r.name = x.name; S.savedRoutines = S.savedRoutines.filter(y => y.id !== x.id); useRoutine(r); ui.sub = 'rutina'; save(); render(); window.scrollTo(0, 0); toast('Rutina activa: ' + x.name); break; }
    case 'delsaved': S.savedRoutines = S.savedRoutines.filter(y => y.id !== b.dataset.id); save(); render(); toast('Rutina borrada'); break;
    /* semana y nutrición */
    case 'wday': { const i = +b.dataset.i, o = ['train', 'bike', 'rest'], c = S.settings.weekPattern[i]; S.settings.weekPattern[i] = o[(o.indexOf(c) + 1) % 3]; save(); render(); break; }
    case 'calcnutri': {
      const c = ui.calc || {}, age = num(c.age), h = num(c.h), w = num(c.w);
      if (!(age >= 14 && age <= 99) || !(h >= 120 && h <= 230) || !(w >= 30 && w <= 250)) { toast('Revisa la edad, la altura y el peso'); return; }
      ui.calcRes = calcNutrition({ sex: c.sex || 'f', age, h, w, act: +c.act || 2, goal: S.profile.goal }); render(); break;
    }
    case 'applynutri': { const r = ui.calcRes; if (!r) return; ['train', 'bike', 'rest'].forEach(k => { S.settings.targets[k] = { label: S.settings.targets[k].label, kcal: r[k].kcal, p: r[k].p, c: r[k].c, f: r[k].f }; }); S.settings.nutrition = true; ui.calcRes = null; save(); render(); toast('Objetivos actualizados'); break; }
    /* perfiles */
    case 'useprof': await switchProfile(b.dataset.id); break;
    case 'addprof': addProfile(); break;
    case 'delprof': ui.confirm = 'pd:' + b.dataset.id; render(); break;
    case 'delprof-yes': await removeProfile(b.dataset.id); break;
    /* datos */
    case 'wipe': ui.confirm = 'wipe'; render(); break;
    case 'wipe-yes': { const nm = S.profile.name; S = freshState(); S.profile.name = nm; S.profile.onboarded = false; ui.confirm = null; ui.summary = null; ui.ob = null; stopTimer(); flush(); ui.tab = 'hoy'; ui.sub = null; render(); toast('Datos borrados'); break; }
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
    case 'ob-cancel': { const cur = P.active, back = ui.prevProfile && P.list.some(p => p.id === ui.prevProfile) ? ui.prevProfile : (P.list.find(p => p.id !== cur) || {}).id; P.list = P.list.filter(p => p.id !== cur); Store.del(skey(cur), lkey(cur)); await loadProfile(back); break; }
    /* selector */
    case 'sheetclose': closeSheet(); break;
    case 'shg': ui.sheet.g = b.dataset.v; renderSheet(); { const q = $('#shq'); if (q) q.focus(); } break;
    case 'sheetpick': pickExercise(b.dataset.n); break;
    case 'sheetnew': ui.sheet.create = true; ui.sheet.nn = ui.sheet.q; renderSheet(); { const n = $('#nexn'); if (n) n.focus(); } break;
    case 'sheetback': ui.sheet.create = false; renderSheet(); break;
    case 'sheetcreate': createExercise(); break;
  }
}
view.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && view.contains(b)) act(b); });
$('#sheet').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else { keepAwake(); renderTimer(); } });
window.addEventListener('pagehide', flush);
window.addEventListener('hashchange', checkHash);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ui.installEvt = e; if (ui.tab === 'ajustes' && ui.sub === 'prefs') render(); });

/* ---------- arranque ---------- */
(async function boot() {
  try { const idx = await Store.rd('profiles', 'cuaderno_profiles'); if (idx && Array.isArray(idx.list) && idx.list.length && idx.list.some(p => p.id === idx.active)) P = idx; } catch (e) { /* perfil único */ }
  const raw = await Store.rd(skey(P.active), lkey(P.active));
  S = raw ? migrate(raw) : (window.__DEMO ? migrate(window.__DEMO) : freshState());
  ui.tab = S.draft ? 'entreno' : 'hoy';
  checkHash();
  render();
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* opcional */ }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
