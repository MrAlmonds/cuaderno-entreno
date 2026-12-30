'use strict';
/* Cuaderno de entreno: entrenador. Modelos de progresión por ejercicio, el porqué de cada recomendación,
   la opción de no seguirla y los gimnasios (con qué cargas se cuenta). Son reglas visibles, sin cajas negras. */

const PROGS = {
  double: ['Doble progresión', 'Primero sumas repeticiones; al llegar al máximo en todas las series, subes peso.'],
  linear: ['Lineal', 'Subes peso cada vez que completas todas las series.'],
  topset: ['Serie tope y descargas', 'La serie más pesada manda. Las demás van con un 10 % menos.'],
  rir: ['Por esfuerzo (RIR)', 'El peso sube o baja según las repeticiones que te quedaban.'],
  volume: ['Por volumen', 'Mismo peso, sumando repeticiones totales.'],
  hold: ['Mantenimiento', 'Conservar el peso y las repeticiones.'],
  manual: ['Manual', 'Sin recomendaciones.']
};
const DECLINE = { tired: 'Hoy estoy cansado', plates: 'No hay discos', machine: 'He cambiado de máquina', technique: 'He cambiado la técnica', keep: 'Prefiero mantener el peso', pain: 'Tengo molestias' };
const GYM_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5];

/* ---------- gimnasios ---------- */
function cleanGym(g) {
  if (!g || typeof g !== 'object' || !g.id) return null;
  const within = (v, lo, hi, def) => Number.isFinite(+v) && +v >= lo && +v <= hi ? +v : def;
  const plates = GYM_PLATES.filter(p => Array.isArray(g.plates) && g.plates.map(Number).includes(p));
  return { id: String(g.id).slice(0, 20), name: String(g.name || T('Gimnasio')).slice(0, 30), bar: within(g.bar, 0, 30, 20), plates: plates.length ? plates : GYM_PLATES.slice(0, 7), dbStep: within(g.dbStep, 0.5, 10, 2), dbMax: within(g.dbMax, 1, 200, 50) };
}
function theGym() { return (S.gyms || []).find(g => g.id === S.gym) || null; }
const gymBar = () => theGym() ? theGym().bar : 20;
const gymPlates = () => theGym() ? theGym().plates : null;
/* Las cargas de máquinas y poleas no son comparables entre gimnasios. Las sesiones sin gimnasio son del primero. */
function gymSpecific(name) { const x = exInfo(name); return !!(x && (x.eq === 'ma' || x.eq === 'ca')); }
function sameGym(s, name) { const g = theGym(); return !g || !gymSpecific(name) || (s.gym || S.gyms[0].id) === g.id; }

/* Redondea a una carga que se pueda montar. dir: 1 hacia arriba, -1 hacia abajo. */
function loadable(w, name, dir) {
  const g = theGym(), x = exInfo(name); if (!g || !x) return w;
  const snap = step => (dir > 0 ? Math.ceil(w / step - 1e-9) : Math.floor(w / step + 1e-9)) * step;
  if (x.eq === 'db') return Math.min(g.dbMax, Math.max(g.dbStep, snap(g.dbStep)));
  if (x.eq === 'bb') { const step = 2 * Math.min(...g.plates); return g.bar + Math.max(0, (dir > 0 ? Math.ceil((w - g.bar) / step - 1e-9) : Math.floor((w - g.bar) / step + 1e-9)) * step); }
  return w;
}

/* ---------- modelos de progresión ---------- */
function rirTarget(e) { const m = String(e.rir || '').match(/\d+/g); return m ? [+m[0], +m[m.length - 1]] : null; }
function meanRir(sets) { const v = sets.filter(z => z.rir != null).map(z => z.rir); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
/* Sesiones con este ejercicio hasta la fecha dada, sin descargas, de la más antigua a la más reciente. */
function pastFor(name, until, since, grip) {
  const ok = gripFilter(name, grip);
  return sortedSessions().filter(s => s.date <= until && (!since || s.date >= since) && !(s.wk && s.wk.k === 'deload') && sameGym(s, name))
    .map(s => ({ date: s.date, sets: work((s.ex.find(x => x.n === name && ok(x)) || {}).sets).filter(z => z.w > 0) })).filter(s => s.sets.length);
}
function confidence(e, last) {
  const n = pastFor(e.n, last.date, addDays(today(), -56), last.grip).length, days = daysBetween(last.date, today()), rir = last.sets.some(z => z.rir != null);
  const level = n >= 4 && days <= 14 && rir ? 'high' : n >= 2 && days <= 28 ? 'mid' : 'low';
  return { level, n, days, rir };
}
const CONF = { high: 'Confianza alta', mid: 'Confianza media', low: 'Confianza baja' };

/* base: la doble progresión de core.js. Devuelve la recomendación según el modelo del ejercicio. */
function byModel(e, last, base) {
  const all = last.sets.filter(z => z.w > 0), ws = all.some(z => z.k !== 'd') ? all.filter(z => z.k !== 'd') : all, top = Math.max(...ws.map(z => z.w)), heavy = ws.filter(z => z.w === top);
  const need = Math.max(1, e.s || 1), prog = PROGS[e.prog] ? e.prog : 'double';
  const up = () => loadable(Math.round((top + loadStep(top)) * 2) / 2, e.n, 1);
  const down = p => loadable(Math.round(top * p * 2) / 2, e.n, -1);
  const rec = (kind, w, txt, why) => ({ kind, w, txt, why, force: kind !== 'up' && w !== top });
  const keep = (txt, why) => rec('hold', top, txt || T('Mantén {w} kg', { w: fmt(top) }), why);
  const reps = heavy.map(z => z.r).join(', '), did = T('La última vez hiciste {r} reps con {w} kg.', { r: reps, w: fmt(top) });
  const goUp = why => { const w = up(); return w > top ? rec('up', w, T('Sube a {w} kg y vuelve a {lo} reps', { w: fmt(w), lo: e.lo }), why) : keep(null, why + ' ' + T('No hay una carga mayor disponible.')); };

  if (prog === 'linear') {
    if (ws.length >= need && ws.every(z => z.r >= e.lo)) return goUp(did + ' ' + T('Completaste todas las series.'));
    const prev = pastFor(e.n, last.date, undefined, last.grip).slice(-2)[0];
    if (prev && prev.date !== last.date && Math.max(...prev.sets.map(z => z.w)) === top && prev.sets.some(z => z.r < e.lo)) { const w = down(0.9); return rec('down', w, T('Baja a {w} kg y vuelve a subir', { w: fmt(w) }), did + ' ' + T('Es la segunda sesión seguida sin completar.')); }
    return keep(null, did + ' ' + T('Para subir hacen falta {n} series de al menos {lo}.', { n: need, lo: e.lo }));
  }
  if (prog === 'topset') {
    const hit = heavy.some(z => z.r >= e.hi), t = hit ? up() : top, b = loadable(Math.round(t * 0.9 * 2) / 2, e.n, -1);
    return rec(hit && t > top ? 'up' : 'hold', t, T('Serie tope con {w} kg y las demás con {b} kg', { w: fmt(t), b: fmt(b) }), did + ' ' + (hit ? T('La serie tope llegó a {hi}.', { hi: e.hi }) : T('La serie tope aún no llega a {hi}.', { hi: e.hi })));
  }
  if (prog === 'rir') {
    const goal = rirTarget(e), got = meanRir(heavy);
    if (!goal || got == null) return Object.assign({}, base, { why: did + ' ' + T('No hay RIR apuntado, así que uso la doble progresión.') });
    const why = did + ' ' + T('Te quedaban de media {a} repeticiones y el objetivo es {b}.', { a: fmt(got), b: e.rir });
    if (got > goal[1] + 0.5 && heavy.every(z => z.r >= e.lo)) return goUp(why);
    if (got < goal[0] - 0.5 && heavy.some(z => z.r < e.lo)) { const w = down(0.95); return rec('down', w, T('Baja a {w} kg', { w: fmt(w) }), why); }
    return keep(null, why);
  }
  if (prog === 'volume') {
    if (base.kind === 'up') return goUp(did + ' ' + T('Llegaste al máximo en todas las series.'));
    const total = ws.reduce((a, z) => a + z.r, 0);
    return keep(T('Mantén {w} kg y haz al menos {n} reps en total', { w: fmt(top), n: total + 1 }), T('La última vez sumaste {n} repeticiones.', { n: total }));
  }
  if (prog === 'hold') return keep(null, T('Este ejercicio está en mantenimiento.'));
  /* doble progresión, teniendo en cuenta el esfuerzo si está apuntado */
  if (base.kind === 'up') {
    const goal = rirTarget(e), got = meanRir(heavy);
    if (goal && got != null && got < goal[0] - 0.5) return keep(T('Repite {w} kg antes de subir', { w: fmt(top) }), did + ' ' + T('Llegaste a {hi}, pero más cerca del fallo de lo previsto.', { hi: e.hi }));
    return goUp(did + ' ' + T('Llegaste al máximo en todas las series.'));
  }
  return Object.assign({}, base, { why: did + ' ' + T('Para subir hay que hacer {n} series de {hi} con ese peso.', { n: need, hi: e.hi }) });
}

/* Lo que se ha dicho que no a la recomendación de un ejercicio, si todavía cuenta. */
function declined(name, last) {
  const r = (S.coach || {})[name]; if (!r || !DECLINE[r.why]) return null;
  if (r.date === today()) return r;
  if (r.why === 'keep' && daysBetween(r.date, today()) < 14) return r;
  if ((r.why === 'pain' || r.why === 'machine' || r.why === 'technique') && !(last.date > r.date)) return r;
  return null;
}
function coachSuggest(e, last, base) {
  if (e.prog === 'manual') return null;
  const c = confidence(e, last), rec = byModel(e, last, base), no = declined(e.n, last);
  const out = Object.assign({}, rec, { conf: c.level, n: c.n });
  if (no) {
    const top = Math.max(...last.sets.map(z => z.w || 0));
    Object.assign(out, { kind: 'hold', w: top, force: true, declined: true, txt: T('Mantén {w} kg', { w: fmt(top) }), why: T('Dijiste: «{m}» ({d}).', { m: T(DECLINE[no.why]), d: fdate(no.date) }) });
    if (no.why === 'machine' || no.why === 'technique') { out.conf = 'low'; out.why += ' ' + T('Toma la próxima sesión como nueva referencia.'); }
  }
  return out;
}

/* ---------- hoja «Por qué» ---------- */
function coachSheet() {
  const sh = ui.sheet, e = sh.e, d = S.draft, last = lastNormal(e.n, d.editingId, curGrip(d, e.n)), sg = planSuggest(e, d), c = last && confidence(e, last);
  let h = '';
  if (sg) {
    h += '<p class="line sg' + (sg.kind === 'up' ? '' : ' hold') + '"><b>' + esc(sg.txt) + '</b></p><p>' + esc(sg.why || '') + '</p>' +
      (!sg.conf ? '' : '<p class="small muted"><b>' + T(CONF[sg.conf]) + '.</b> ' + T('{n} sesiones comparables en 8 semanas, la última hace {d} días, {r}.', { n: c.n, d: c.days, r: c.rir ? T('con RIR apuntado') : T('sin RIR apuntado') }) + '</p>');
  } else h += '<p class="muted">' + (e.prog === 'manual' ? T('Este ejercicio está en manual: no te propongo peso.') : T('Todavía no hay una sesión con la que comparar.')) + '</p>';
  h += '<label class="fld" for="progsel">' + T('Modelo de progresión') + sel('progsel', Object.keys(PROGS).map(k => [k, T(PROGS[k][0])]), e.prog || 'double') + '</label><p class="small muted">' + T(PROGS[e.prog || 'double'][1]) + (routineEx(e.n, draftRoutine(d)) ? '' : ' ' + T('Este ejercicio no está en la rutina: el cambio solo vale hoy.')) + '</p>';
  if (sg && sg.conf && !sg.declined) h += '<div class="eyebrow">' + T('¿Hoy no la sigues?') + '</div><div class="chips2">' + Object.keys(DECLINE).map(k => '<button class="pill" data-act="decline" data-v="' + k + '">' + T(DECLINE[k]) + '</button>').join('') + '</div>';
  if (sg && sg.declined) h += '<div><button class="btn ghost small" data-act="undecline">' + T('Volver a la recomendación') + '</button></div>';
  if (theGym()) h += '<p class="small muted">' + T('Cargas ajustadas a {g}.', { g: esc(theGym().name) }) + '</p>';
  return h;
}
function setProg(e, v) {
  if (!PROGS[v]) return;
  const d = S.draft, R = draftRoutine(d), name = e.n, inR = routineEx(name, R), extra = d && (d.extra || []).find(x => x.n === name);
  [inR, extra, e].forEach(x => { if (x) { if (v === 'double') delete x.prog; else x.prog = v; } });
  if (inR) savedRoutine(R); else save();
  render(); renderSheet();
}
function decline(name, why) {
  S.coach = S.coach || {};
  if (why) S.coach[name] = { date: today(), why }; else delete S.coach[name];
  save(); closeSheet(); render();
  if (why === 'pain') toast(T('Si la molestia sigue, para y consúltalo.'));
}

/* ---------- Ajustes: gimnasios ---------- */
function subGym() {
  const gs = S.gyms || [];
  let h = back() + '<section class="card"><div class="eyebrow">' + T('Dónde entrenas') + '</div><p class="small muted">' + T('Las recomendaciones y la calculadora de discos usan las cargas de este gimnasio. El historial de máquinas y poleas se compara solo dentro del mismo.') + '</p>';
  if (gs.length) h += '<div class="opts one" role="radiogroup">' + [{ id: '', name: T('Sin gimnasio') }].concat(gs).map(g => '<button class="optcard" role="radio" aria-checked="' + ((S.gym || '') === g.id) + '" data-act="gymuse" data-v="' + esc(g.id) + '"><b>' + esc(g.name) + '</b>' + (g.id ? '<small>' + T('Barra de {b} kg, mancuernas de {s} en {s} hasta {m} kg', { b: fmt(g.bar), s: fmt(g.dbStep), m: fmt(g.dbMax) }) + '</small>' : '') + '</button>').join('') + '</div>';
  h += '<div><button class="btn ghost" data-act="gymadd">+ ' + T('Añadir gimnasio') + '</button></div></section>';
  const g = theGym();
  if (g) {
    const f = (k, l) => '<label class="fld" for="gym-' + k + '">' + l + '<input id="gym-' + k + '" data-gym="' + k + '" inputmode="' + (k === 'name' ? 'text' : 'decimal') + '" maxlength="30" value="' + esc(k === 'name' ? g.name : fmtIn(g[k])) + '"></label>';
    h += '<section class="card"><div class="eyebrow">' + esc(g.name) + '</div>' + f('name', T('Nombre')) + f('bar', T('Barra (kg)')) + '<div class="eyebrow sub">' + T('Discos disponibles') + '</div><div class="chips2">' + GYM_PLATES.map(p => '<button class="pill" role="checkbox" aria-checked="' + g.plates.includes(p) + '" data-act="gymplate" data-v="' + p + '">' + fmt(p, 2) + '</button>').join('') + '</div>' + f('dbStep', T('Salto entre mancuernas (kg)')) + f('dbMax', T('Mancuerna más pesada (kg)')) + '<div><button class="link danger-t" data-act="gymdel">' + T('Borrar este gimnasio') + '</button></div></section>';
  }
  view.innerHTML = h;
}
function gymSet(change) {
  const i = (S.gyms || []).findIndex(g => g.id === S.gym); if (i < 0) return;
  S.gyms[i] = cleanGym(Object.assign({}, S.gyms[i], change)); save(); render();
}
function coachAct(a, b) {
  const sh = ui.sheet;
  if (a === 'why') { const e = ui.cur[+b.dataset.i]; if (e) openPicker('coach', { e }); }
  else if (a === 'decline') decline(sh.e.n, b.dataset.v);
  else if (a === 'undecline') decline(sh.e.n, null);
  else if (a === 'gymadd') { const id = 'g' + uid().slice(0, 6); S.gyms = (S.gyms || []).concat(cleanGym({ id, name: T('Gimnasio {n}', { n: (S.gyms || []).length + 1 }) })); S.gym = id; save(); render(); }
  else if (a === 'gymuse') { S.gym = b.dataset.v || null; save(); render(); }
  else if (a === 'gymplate') { const g = theGym(), p = +b.dataset.v; if (g) gymSet({ plates: g.plates.includes(p) ? g.plates.filter(x => x !== p) : g.plates.concat(p) }); }
  else if (a === 'gymdel') { S.gyms = S.gyms.filter(g => g.id !== S.gym); S.gym = S.gyms.length ? S.gyms[0].id : null; save(); render(); }
}
document.querySelector('#sheet').addEventListener('change', ev => { if (ev.target.id === 'progsel' && ui.sheet) setProg(ui.sheet.e, ev.target.value); });
view.addEventListener('change', ev => { const k = ev.target.dataset.gym; if (k) gymSet({ [k]: k === 'name' ? ev.target.value.trim() : num(ev.target.value) }); });
