'use strict';
/* Cuaderno de entreno: planificación opcional. Bloques de semanas (con descargas), lo previsto en cada
   sesión y el modo «Hoy tengo poco tiempo». Sin plan ni recorte, nada de esto cambia la rutina. */

/* ---------- semanas ---------- */
/* sets y load son porcentajes de la rutina y del peso; reps desplaza el rango; rir sustituye al de cada ejercicio. */
const PHASES = {
  adapt: { l: 'Adaptación', sets: 80, rir: '3', reps: 0, load: 100 },
  accum: { l: 'Acumulación', sets: 100, rir: '2', reps: 0, load: 100 },
  intens: { l: 'Intensificación', sets: 100, rir: '1', reps: -2, load: 100 },
  consol: { l: 'Consolidación', sets: 90, rir: '2', reps: 0, load: 100 },
  deload: { l: 'Descarga', sets: 60, rir: '4', reps: 0, load: 90 }
};
const DEFAULT_WEEKS = ['adapt', 'accum', 'accum', 'intens', 'deload'];
const newWeek = k => ({ k, sets: PHASES[k].sets, rir: PHASES[k].rir, reps: PHASES[k].reps, load: PHASES[k].load });
const clampN = (v, lo, hi, def) => { const n = Math.round(Number(v)); return v === '' || v == null || !isFinite(n) ? def : Math.max(lo, Math.min(hi, n)); };
function cleanWeek(w) {
  const k = w && PHASES[w.k] ? w.k : 'accum', p = PHASES[k];
  return { k, sets: clampN(w && w.sets, 20, 200, p.sets), rir: String(w && w.rir != null ? w.rir : p.rir).slice(0, 10), reps: clampN(w && w.reps, -10, 10, p.reps), load: clampN(w && w.load, 40, 120, p.load) };
}
function cleanPlan(p) {
  if (!p || !Array.isArray(p.weeks) || !p.weeks.length) return null;
  const start = typeof p.start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.start) ? p.start : today();
  return { start: monday(start), weeks: p.weeks.slice(0, 24).map(cleanWeek) };
}
/* Semana del plan que toca en una fecha. Al acabar la última, el bloque vuelve a empezar. */
function planWeek(R, date) {
  const p = R && R.plan; if (!p || !p.weeks || !p.weeks.length) return null;
  const i = Math.floor(daysBetween(p.start, monday(date || today())) / 7); if (i < 0) return null;
  const n = p.weeks.length;
  return Object.assign({ i: i % n, n }, p.weeks[i % n]);
}
function weekLabel(w) { return T('Semana {i} de {n}', { i: w.i + 1, n: w.n }) + ': ' + T(PHASES[w.k].l).toLowerCase(); }
/* Ejercicio de la rutina tal como queda en una semana del plan. */
function weekEx(e, w) {
  const o = Object.assign({}, e); if (!w) return o;
  const t = tType(e);
  if (t !== 'dist') o.s = Math.max(1, Math.round((e.s || 1) * w.sets / 100));
  if (w.rir && e.rir && e.rir !== '—') o.rir = w.rir;
  if (w.reps && (t === 'w' || t === 'reps') && e.lo != null) { o.lo = Math.max(1, e.lo + w.reps); o.hi = Math.max(o.lo, e.hi + w.reps); }
  return o;
}
/* Día de la rutina con la semana actual aplicada, para las vistas previas. */
function weekDay(R, D) { const w = planWeek(R); return w ? Object.assign({}, D, { ex: D.ex.map(e => weekEx(e, w)) }) : D; }
/* Lo previsto para un ejercicio en la sesión en curso: semana del plan y, si lo hay, recorte por tiempo. */
function draftEx(e, d) {
  const o = weekEx(e, d.wk);
  if (d.cut && d.cut[e.n] != null) o.s = d.cut[e.n];
  return o;
}

/* ---------- progresión y descargas ---------- */
/* Última vez que se hizo el ejercicio fuera de una descarga: las descargas no cuentan para progresar. */
function lastNormal(name, exclude, grip) {
  if (grip === undefined) grip = lastGrip(name, exclude);
  const s = sortedSessions(), ok = gripFilter(name, grip, exclude);
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i].id === exclude || (s[i].wk && s[i].wk.k === 'deload')) continue;
    const e = s[i].ex.find(x => x.n === name); if (e && ok(e) && work(e.sets).length) return { date: s[i].date, sets: work(e.sets), grip, unmarked: !!grip && !e.grip };
  }
  return null;
}
/* Recomendación de peso de la sesión: la de siempre, saltando las descargas, o el peso de descarga. */
function planSuggest(e, d) {
  const grip = curGrip(d, e.n), last = lastNormal(e.n, d.editingId, grip), sg = suggest(e, last), w = d.wk;
  if (!w || w.load === 100 || tType(e) !== 'w' || !last) return sg && sg.kind !== 'up' && lastWasDeload(e.n, d.editingId, grip) ? Object.assign({ force: true }, sg) : sg;
  const top = Math.max(0, ...last.sets.map(z => z.w || 0)); if (!top) return sg;
  const kg = Math.round(top * w.load / 100 * 2) / 2;
  return { kind: 'hold', force: true, w: kg, txt: w.k === 'deload' ? T('Descarga: usa {w} kg y no llegues al fallo', { w: fmt(kg) }) : T('Esta semana usa {w} kg', { w: fmt(kg) }) };
}
function lastWasDeload(name, exclude, grip) { const a = lastFor(name, exclude, grip), b = lastNormal(name, exclude, grip); return !!(a && b && a.date !== b.date); }

/* ---------- lo previsto ---------- */
/* Foto de la sesión prevista, para compararla después aunque la rutina cambie. */
function snapshotRx(d) {
  const day = draftRoutine(d).days[d.day]; if (!day) return null;
  return day.ex.map(e => {
    const o = weekEx(e, d.wk), x = { n: e.n, s: o.s || 1, lo: o.lo, hi: o.hi };
    if (o.rir && o.rir !== '—') x.rir = o.rir;
    if (e.t) x.t = e.t;
    if (d.cut && d.cut[e.n] != null) x.c = d.cut[e.n];
    return x;
  });
}
/* Datos del plan que acompañan a una sesión guardada o importada. */
function planFields(src) {
  const out = {};
  if (src && Array.isArray(src.rx)) {
    const rx = src.rx.slice(0, 40).filter(x => x && x.n).map(x => {
      const o = { n: canon(String(x.n).slice(0, 120)), s: clampN(x.s, 1, 30, 1), lo: clampN(x.lo, 0, 900, 0), hi: clampN(x.hi, 0, 900, 0) };
      if (x.rir) o.rir = String(x.rir).slice(0, 10);
      if (['reps', 'time', 'dist'].includes(x.t)) o.t = x.t;
      if (x.c != null) o.c = clampN(x.c, 0, 30, 0);
      return o;
    });
    if (rx.length) out.rx = rx;
  }
  if (src && src.wk && PHASES[src.wk.k]) out.wk = Object.assign(cleanWeek(src.wk), { i: clampN(src.wk.i, 0, 23, 0), n: clampN(src.wk.n, 1, 24, 1) });
  if (src && +src.short > 0) out.short = clampN(src.short, 5, 240, 30);
  return out;
}
function rxTxt(x) { const r = x.lo === x.hi ? x.lo : x.lo + '-' + x.hi; return x.s + ' × ' + r + (x.t === 'time' ? ' s' : x.t === 'dist' ? ' min' : '') + (x.rir ? ', RIR ' + x.rir : ''); }
/* Detalle del historial: lo previsto junto a lo hecho, al pedirlo. */
function rxHtml(s) {
  if (!s.rx) return '';
  const open = ui.rxOpen === s.id;
  let h = '<div><button class="link" data-act="rx" data-id="' + esc(s.id) + '" aria-expanded="' + open + '">' + (open ? T('Ocultar lo previsto') : T('Comparar con lo previsto')) + '</button></div>';
  if (!open) return h;
  const ctx = [s.wk ? weekLabel(s.wk) : '', s.short ? T('Adaptada a {m} min', { m: s.short }) : ''].filter(Boolean).join('. ');
  h += (ctx ? '<p class="small muted">' + esc(ctx) + '</p>' : '') + '<div class="tablewrap"><table class="t rxt"><thead><tr><th>' + T('Ejercicio') + '</th><th>' + T('Previsto') + '</th><th>' + T('Hecho') + '</th></tr></thead><tbody>';
  s.rx.forEach(x => {
    const e = s.ex.find(y => y.n === x.n), planned = x.c != null ? x.c : x.s;
    h += '<tr><td>' + esc(exName(x.n)) + '</td><td>' + esc(rxTxt(x)) + (x.c != null ? '<br><small class="muted">' + (x.c ? T('Hoy: {n} series', { n: x.c }) : T('Fuera hoy')) + '</small>' : '') + '</td><td class="m">' + (e ? setsHtml(exType(e.n), e.sets) : planned ? T('Sin hacer') : '') + '</td></tr>';
  });
  return h + '</tbody></table></div>';
}

/* ---------- hoy tengo poco tiempo ---------- */
const SET_WORK = 40, SETUP = 60;
/* Segundos previstos de un ejercicio con s series. En superserie el descanso se comparte. */
function exSecs(e, s) {
  if (!s) return 0;
  const t = tType(e), w = t === 'time' ? e.hi || SET_WORK : t === 'dist' ? (e.hi || 20) * 60 : SET_WORK;
  const rest = (e.rest != null ? e.rest : 75) * (e.ss ? 0.5 : 1);
  return s * (w + rest) + (t === 'dist' ? 0 : SETUP);
}
/* Cuánto tardas tú respecto a la estimación: mediana de tus últimas sesiones con duración. */
function paceFactor() {
  const r = [];
  sortedSessions().reverse().forEach(x => {
    if (r.length >= 8 || !x.dur) return;
    const R = (x.rid && routineById(x.rid)) || AR();
    const est = x.ex.reduce((a, e) => a + exSecs(routineEx(e.n, R) || { n: e.n, rest: 90 }, e.sets.length), 0);
    if (est > 600) r.push(x.dur * 60 / est);
  });
  if (r.length < 3) return 1;
  r.sort((a, b) => a - b);
  const m = r.length % 2 ? r[(r.length - 1) / 2] : (r[r.length / 2 - 1] + r[r.length / 2]) / 2;
  return Math.max(0.7, Math.min(1.6, m));
}
/* Recorta series y ejercicios hasta caber en los minutos pedidos. Primero se quitan series a lo menos
   prioritario y después ejercicios. Cuenta como prioridad: marcado a mano, multiarticular, ir antes en la
   sesión y que su grupo lleve pocas series esta semana. */
function fitSession(list, minutes) {
  const f = paceFactor(), wk = muscleSets(monday(today()), today());
  const items = list.map((e, i) => {
    const x = exInfo(e.n), comp = !!(x && COMPOUND.includes(x.p));
    return { e, comp, s0: e.s || 1, s: e.s || 1, score: (e.pri ? 100 : 0) + (comp ? 10 : 0) + (list.length - i) / list.length * 3 - Math.min(20, wk[groupOf(e.n, e)] || 0) / 5 };
  });
  const total = () => items.reduce((a, it) => a + exSecs(it.e, it.s), 0) * f;
  const limit = minutes * 60, low = items.slice().sort((a, b) => a.score - b.score), kept = () => items.filter(it => it.s).length;
  const steps = [
    () => low.find(it => !it.e.pri && it.s > 2),
    () => kept() > 3 && low.find(it => !it.e.pri && !it.comp && it.s),
    () => low.find(it => it.e.pri && it.s > 2),
    () => kept() > 2 && low.find(it => !it.e.pri && it.s),
    () => low.find(it => it.s > 1)
  ];
  const drop = [false, true, false, true, false];
  steps.forEach((pick, k) => { while (total() > limit) { const it = pick(); if (!it) break; if (drop[k]) it.s = 0; else it.s--; } });
  /* si al quitar un ejercicio ha sobrado hueco, se devuelven series a lo más prioritario */
  low.slice().reverse().forEach(it => { while (it.s && it.s < it.s0) { it.s++; if (total() > limit) { it.s--; break; } } });
  /* y, si aún cabe, vuelve algún ejercicio que se había quedado fuera */
  low.slice().reverse().forEach(it => { while (!it.s || (it.s < it.s0 && total() < limit)) { it.s++; if (total() > limit) { it.s--; break; } } });
  return { items, mins: Math.round(total() / 60) };
}
function dayPlan(k) { const R = AR(), D = R.days[k]; return D ? weekDay(R, D).ex : []; }
const fullMins = list => Math.round(list.reduce((a, e) => a + exSecs(e, e.s || 1), 0) * paceFactor() / 60);
function timeSheet() {
  const sh = ui.sheet, list = dayPlan(sh.day), full = fullMins(list);
  const opts = [20, 30, 45, 60].filter(m => m < full - 4);
  if (!opts.length) return '<p>' + T('Esta sesión ya es corta: unos {m} min.', { m: full }) + '</p><button class="btn" data-act="start" data-day="' + esc(sh.day) + '" data-opt>' + T('Empezar entreno') + '</button>';
  let h = '<p class="small muted">' + T('Completa son unos {m} min. ¿Cuánto tienes hoy?', { m: full }) + '</p><div class="seg" role="radiogroup" aria-label="' + T('Minutos') + '">' +
    opts.map(m => '<button role="radio" aria-checked="' + (m === sh.min) + '" data-act="timepick" data-v="' + m + '">' + m + ' min</button>').join('') + '</div>';
  if (!sh.min || !opts.includes(sh.min)) return h;
  const fit = fitSession(list, sh.min), before = fit.items.reduce((a, it) => a + it.s0, 0), after = fit.items.reduce((a, it) => a + it.s, 0);
  h += '<div class="tablewrap"><table class="t rxt"><thead><tr><th>' + T('Ejercicio') + '</th><th>' + T('Completa') + '</th><th>' + T('Hoy') + '</th></tr></thead><tbody>' +
    fit.items.map(it => '<tr' + (it.s ? '' : ' class="out"') + '><td>' + esc(exName(it.e.n)) + '</td><td>' + it.s0 + '</td><td><b>' + (it.s || T('Fuera')) + '</b></td></tr>').join('') +
    '<tr><td><b>' + T('Series') + '</b></td><td>' + before + '</td><td><b>' + after + '</b></td></tr></tbody></table></div>';
  if (fit.mins > sh.min + 2) h += '<p class="small note">' + T('Lo mínimo razonable son unos {m} min.', { m: fit.mins }) + '</p>';
  return h + '<p class="small muted">' + T('La rutina no cambia. Los ejercicios que marques como prioritarios en la rutina se recortan al final.') + '</p><button class="btn" data-act="timestart" data-opt>' + T('Empezar así, unos {m} min', { m: fit.mins }) + '</button>';
}

/* ---------- editor del plan (dentro de la rutina) ---------- */
function planEditor(R) {
  const p = R.plan;
  if (!p) return '<details class="rday plan"' + (ui.planOpen ? ' open' : '') + '><summary><span class="dn"><b>' + T('Bloques y descargas') + '</b><small>' + T('Opcional. Sin plan') + '</small></span><i class="caret" aria-hidden="true">⌄</i></summary><p class="small muted">' + T('Organiza la rutina en semanas: cambian las series, el RIR y las repeticiones, con una semana suave de descarga. La rutina en sí no se toca.') + '</p><div class="row"><button class="btn ghost small" data-act="planon">' + T('Crear un bloque de 5 semanas') + '</button></div></details>';
  const now = planWeek(R);
  let h = '<details class="rday plan"' + (ui.planOpen ? ' open' : '') + '><summary><span class="dn"><b>' + T('Bloques y descargas') + '</b><small>' + (now ? weekLabel(now) : T('Empieza el {d}', { d: fdate(p.start) })) + '</small></span><i class="caret" aria-hidden="true">⌄</i></summary>' +
    '<label class="fld" for="pstart">' + T('La semana 1 empieza el') + '<input type="date" id="pstart" value="' + esc(p.start) + '"></label>';
  const num4 = (i, f, label, v, mode) => '<label class="fld" for="wk-' + i + '-' + f + '">' + label + '<input id="wk-' + i + '-' + f + '" data-wk="' + i + '" data-wf="' + f + '" inputmode="' + mode + '" autocomplete="off" value="' + esc(v) + '"></label>';
  p.weeks.forEach((w, i) => {
    h += '<div class="wk' + (now && now.i === i ? ' now' : '') + '"><div class="wkh"><b>' + T('Semana {n}', { n: i + 1 }) + '</b>' + sel('wk-' + i + '-k', Object.keys(PHASES).map(k => [k, T(PHASES[k].l)]), w.k, 'data-wk="' + i + '" data-wf="k" aria-label="' + T('Fase') + '"') +
      (p.weeks.length > 1 ? '<button class="x" data-act="wkdel" data-i="' + i + '" aria-label="' + T('Quitar semana {n}', { n: i + 1 }) + '">×</button>' : '') + '</div><div class="wkf">' +
      num4(i, 'sets', T('Series %'), w.sets, 'numeric') + num4(i, 'rir', 'RIR', w.rir, 'text') + num4(i, 'reps', T('Reps +/−'), w.reps, 'text') + num4(i, 'load', T('Peso %'), w.load, 'numeric') + '</div></div>';
  });
  return h + '<p class="small muted">' + T('100 % es la rutina tal cual. Al terminar la última semana, vuelve a empezar.') + '</p><div class="row"><button class="btn ghost small" data-act="wkadd">+ ' + T('Añadir semana') + '</button><button class="btn ghost small" data-act="planshift">' + T('Retrasar una semana') + '</button>' +
    (ui.confirm === 'planoff' ? '<button class="btn danger small" data-act="planoff-yes">' + T('Sí, quitar el plan') + '</button><button class="btn ghost small" data-act="cancel">' + T('No') + '</button>' : '<button class="link danger-t" data-act="planoff">' + T('Quitar plan') + '</button>') + '</div></details>';
}
function planChange(t) {
  if (t.id !== 'pstart' && !t.dataset.wf) return false;
  const R = edR(); if (!R || !R.plan) return false;
  if (t.id === 'pstart') { if (t.value) R.plan.start = monday(t.value); }
  else {
    const i = +t.dataset.wk, f = t.dataset.wf, w = R.plan.weeks[i]; if (!w) return false;
    if (f === 'k') R.plan.weeks[i] = newWeek(t.value);
    else { const raw = t.value.trim().replace('−', '-'); R.plan.weeks[i] = cleanWeek(Object.assign({}, w, { [f]: raw === '' ? undefined : raw })); }
  }
  ui.planOpen = true; savedRoutine(R); render(); return true;
}
function planAct(a, b) {
  if (a === 'rx') { ui.rxOpen = ui.rxOpen === b.dataset.id ? null : b.dataset.id; render(); return; }
  if (a === 'time') { openPicker('time', { day: b.dataset.day, min: 30 }); return; }
  if (a === 'timepick') { ui.sheet.min = +b.dataset.v; renderSheet(); return; }
  if (a === 'timestart') {
    const sh = b.planSheet; if (!sh) return;
    const cut = {}; fitSession(dayPlan(sh.day), sh.min).items.forEach(it => { if (it.s !== it.s0) cut[it.e.n] = it.s; });
    startDraft(sh.day, { cut, short: sh.min }); return;
  }
  const R = edR(); if (!R) return;
  if (a === 'expri') { const e = R.days[b.dataset.d].ex[+b.dataset.i]; if (!e) return; if (e.pri) delete e.pri; else e.pri = true; ui.rday = b.dataset.d; savedRoutine(R); render(); return; }
  if (a === 'planon') R.plan = { start: monday(today()), weeks: DEFAULT_WEEKS.map(newWeek) };
  else if (a === 'planoff') { ui.confirm = 'planoff'; ui.planOpen = true; render(); return; }
  else if (a === 'planoff-yes') { delete R.plan; ui.confirm = null; }
  else if (!R.plan) return;
  else if (a === 'wkadd') { if (R.plan.weeks.length < 24) R.plan.weeks.push(newWeek('accum')); }
  else if (a === 'wkdel') R.plan.weeks.splice(+b.dataset.i, 1);
  else if (a === 'planshift') { R.plan.start = addDays(R.plan.start, 7); toast(T('El plan se retrasa una semana')); }
  else return;
  ui.planOpen = true; savedRoutine(R); render();
}
document.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details.plan')) ui.planOpen = d.open; }, true);
