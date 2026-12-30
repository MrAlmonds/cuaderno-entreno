'use strict';
/* Cuaderno de entreno: predicciones. Antes de cada serie, un rango de repeticiones para ese peso, que se guarda
   con la serie y después se compara con lo que salió. Los parámetros discutibles están todos en PRED. */
const PRED = {
  level: 0.8,      /* cobertura que se busca: 8 de cada 10 */
  last: 4,         /* sesiones comparables que forman el punto central */
  min: 2,          /* con menos no hay predicción */
  age: 120,        /* días tras los que una sesión ya no cuenta */
  jump: 0.15,      /* diferencia máxima de peso con la sesión de referencia */
  carry: 0.5,      /* cuánto pesa lo que ya ha pasado hoy en las series siguientes */
  own: 12,         /* errores propios del ejercicio para usar solo los suyos */
  pool: 30,        /* errores entre todos los ejercicios, si el propio no llega */
  window: 40       /* errores más recientes que forman el rango */
};
const predMode = () => ['blind', 'off'].includes(S.settings.pred) ? S.settings.pred : 'show';
/* Cuentan las series normales y al fallo. Calentamiento y drop sets quedan fuera. */
const predKind = z => !z || (z.k !== 'w' && z.k !== 'd');

/* Historial comparable de un ejercicio (mismo agarre, mismo gimnasio en máquinas, sin descargas), de antiguo a reciente. */
function predHistory(name, grip, until, exclude) {
  const ok = gripFilter(name, grip, exclude), out = [];
  sortedSessions().forEach(s => {
    if (s.id === exclude || (until && s.date > until) || (s.wk && s.wk.k === 'deload') || !sameGym(s, name)) return;
    const e = s.ex.find(x => x.n === name && ok(x)); if (!e) return;
    const sets = e.sets.filter(z => predKind(z) && z.w > 0 && z.r > 0);
    if (sets.length) out.push({ date: s.date, sets });
  });
  return out;
}
/* Repeticiones de la serie j llevadas al peso w: cada sesión aporta las suyas, corregidas con la fórmula de Epley
   (1RM = peso × (1 + reps/30)), y el punto central es la mediana. */
function predBase(hist, end, date, w, j) {
  const v = [], lim = addDays(date, -PRED.age); let far = false;
  for (let i = end - 1; i >= 0 && v.length < PRED.last; i--) {
    if (hist[i].date < lim) break;
    const z = hist[i].sets[Math.min(j, hist[i].sets.length - 1)];
    if (Math.abs(z.w / w - 1) > PRED.jump + 1e-9) { far = true; continue; }
    v.push(z.r + (30 + z.r) * (z.w / w - 1));
  }
  return v.length >= PRED.min ? { r: median(v), n: v.length } : { r: null, n: v.length, far };
}
/* done: series de hoy ya hechas antes de esta, cada una con su posición j. */
function predPoint(hist, end, date, w, j, done) {
  const b = predBase(hist, end, date, w, j); if (b.r == null) return b;
  const d = (done || []).map(z => { const x = predBase(hist, end, date, z.w, z.j); return x.r == null ? null : z.r - x.r; }).filter(x => x != null);
  return { r: b.r + (d.length ? PRED.carry * d.reduce((a, x) => a + x, 0) / d.length : 0), n: b.n };
}
/* Lo que se habría equivocado este método en cada serie pasada, usando solo lo que había antes de ella. */
function predErrors(hist) {
  const out = [];
  for (let i = PRED.min; i < hist.length; i++) hist[i].sets.forEach((z, j) => {
    const p = predPoint(hist, i, hist[i].date, z.w, j, hist[i].sets.slice(0, j).map((x, q) => ({ w: x.w, r: x.r, j: q })));
    if (p.r != null) out.push({ e: z.r - p.r, first: j === 0, date: hist[i].date });
  });
  return out;
}
let predPoolMemo = null;
function predPool() {
  const key = S.sessions.length + '|' + S.sessions.reduce((a, s) => a + (s.ts || 0) + nSets(s), 0) + '|' + S.gym;
  if (predPoolMemo && predPoolMemo.key === key && predPoolMemo.S === S) return predPoolMemo.v;
  const seen = new Set(); S.sessions.forEach(s => s.ex.forEach(e => seen.add(e.n + '\u0000' + (e.grip || ''))));
  let v = [];
  seen.forEach(k => { const [n, g] = k.split('\u0000'); if (exType(n) === 'w') v = v.concat(predErrors(predHistory(n, g))); });
  v.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  predPoolMemo = { key, S, v }; return v;
}
/* Cuantiles de los errores, con la corrección para muestras pequeñas de la predicción conforme. */
function predQuantiles(errs) {
  const v = errs.map(x => x.e).sort((a, b) => a - b), n = v.length, a = (1 - PRED.level) / 2;
  const at = i => v[Math.max(0, Math.min(n - 1, i))];
  return [at(Math.floor((n + 1) * a) - 1), at(Math.ceil((n + 1) * (1 - a) - 1e-9) - 1)];
}
/* Predicción para la serie j (contando solo series que cuentan) de un ejercicio con un peso. Devuelve { lo, hi, src }
   o { miss } con el motivo por el que no se puede decir nada. */
function predict(name, o) {
  if (!(o.w > 0)) return null;
  const date = o.date || today(), hist = predHistory(name, o.grip, date, o.exclude);
  const p = predPoint(hist, hist.length, date, o.w, o.j, o.done);
  if (p.r == null) return { miss: p.far ? 'weight' : 'sessions', n: PRED.min - p.n };
  const all = predErrors(hist), first = o.j === 0, strat = all.filter(x => x.first === first);
  let errs = strat.length >= PRED.own ? strat : all, src = 'o';
  if (errs.length < PRED.own) { const pool = predPool(); if (pool.length < PRED.pool) return { miss: 'errors', n: all.length }; errs = pool; src = 'p'; }
  /* las repeticiones son enteras: entran las que caen dentro de [centro + a, centro + b] */
  const [a, b] = predQuantiles(errs.slice(-PRED.window)), lo = Math.max(0, Math.ceil(p.r + a - 1e-9));
  return { lo, hi: Math.max(lo, Math.floor(p.r + b + 1e-9)), src };
}

/* ---------- en la sesión en curso ---------- */
/* La serie q del borrador con el peso w: posición, lo ya hecho hoy y la predicción. */
function predDraft(e, d, q, w) {
  if (predMode() === 'off' || !d || d.editingId || tType(e) !== 'w' || (d.wk && d.wk.k === 'deload')) return null;
  const vals = d.vals[e.n] || []; if (!predKind(vals[q])) return null;
  let j = 0; const done = [];
  for (let i = 0; i < q; i++) { const z = vals[i]; if (!predKind(z)) continue; if (z && z.done && num(z.w) > 0 && num(z.r) > 0) done.push({ w: num(z.w), r: num(z.r), j }); j++; }
  return predict(e.n, { grip: curGrip(d, e.n), date: d.date, w: num(w), j, done });
}
/* Al marcar la serie se fija lo previsto. Una vez fijado no se recalcula, aunque se desmarque y se cambie. */
function predFreeze(e, d, q) {
  const v = d.vals[e.n][q]; if (v.p) return;
  const p = predDraft(e, d, q, v.w);
  if (p && !p.miss) v.p = { lo: p.lo, hi: p.hi, w: num(v.w), src: p.src, ...(predMode() === 'blind' ? { b: 1 } : {}) };
}
const predRange = p => p.lo === p.hi ? T('{a} reps', { a: p.lo }) : T('entre {a} y {b} reps', { a: p.lo, b: p.hi });
/* true dentro, false fuera, null si no cuenta (sin predicción, otro peso o tipo de serie que no se predice). */
function predHit(z) {
  const w = num(z.w), r = num(z.r);
  return !z.p || !predKind(z) || w == null || Math.abs(w - z.p.w) > 1e-9 || !(r > 0) ? null : r >= z.p.lo && r <= z.p.hi;
}
/* Una línea con lo previsto para la serie que viene. */
function predText(p, w, q) {
  if (!p) return '';
  const set = T('Serie {n} con {w} kg', { n: q + 1, w: fmt(w) });
  if (p.miss === 'sessions') return set + ': ' + T('sin datos suficientes para predecir. Faltan {n} sesiones comparables.', { n: p.n });
  if (p.miss === 'weight') return set + ': ' + T('sin predicción, el peso es muy distinto al de tus últimas sesiones.');
  if (p.miss === 'errors') return set + ': ' + T('sin datos suficientes para dar un rango todavía.');
  if (predMode() === 'blind') return set + ': ' + T('predicción guardada, la verás al marcar la serie.');
  return set + ': <b>' + predRange(p) + '</b>' + (p.src === 'p' ? ' <small>' + T('(rango aproximado, aún hay pocos datos de este ejercicio)') + '</small>' : '');
}
/* Lo previsto frente a lo hecho, debajo de una serie marcada. */
function predResult(v) {
  if (!v || !v.done || !v.p || predMode() === 'off') return '';
  const hit = predHit(v);
  return hit == null ? T('Previsto con {w} kg: no cuenta', { w: fmt(v.p.w) }) : T('Previsto {r}', { r: predRange(v.p) }) + ', ' + (hit ? T('dentro') : T('fuera'));
}
/* Peso que se ve en la serie q de la lista: el escrito o el propuesto en gris. */
function predNext(e, d, rows, ls, sg) {
  const vals = d.vals[e.n] || [];
  let q = 0; while (q < rows && vals[q] && (vals[q].done || vals[q].k === 'w' || vals[q].k === 'd')) q++;
  if (q >= rows) return null;
  let wb = 0; for (let i = 0; i < q; i++) if (vals[i] && vals[i].k === 'w') wb++;
  const w = num((vals[q] || {}).w) || num(setHints(vals, q, ls && ls.sets[q - wb], sg).w);
  return w > 0 ? { q, w } : null;
}
function predLine(e, i, d, rows, last, sg) {
  const n = predNext(e, d, rows, last, sg), p = n && predDraft(e, d, n.q, n.w);
  return '<p class="line pred" data-pred="' + i + '"' + (p ? '' : ' hidden') + '>' + (p ? predText(p, n.w, n.q) : '') + '</p>';
}
/* Al escribir un peso en la lista se actualiza la línea sin volver a pintar. */
function predRefresh(i) {
  const d = S.draft, e = ui.cur[i], el = view.querySelector('[data-pred="' + i + '"]'); if (!d || !e || !el) return;
  const t = document.createElement('div'); t.innerHTML = predLine(e, i, d, d.rows[e.n] || e.s || 1, lastFor(e.n, d.editingId, curGrip(d, e.n)), planSuggest(e, d));
  el.replaceWith(t.firstChild);
}

/* ---------- cuánto acierta ---------- */
/* Solo cuentan las predicciones guardadas con su serie antes de saber el resultado. */
function predScore(name) {
  const all = [];
  sortedSessions().forEach(s => s.ex.forEach(e => { if (!name || e.n === name) e.sets.forEach(z => { const hit = predHit(z); if (hit != null) all.push({ n: e.n, hit, low: z.r < z.p.lo, width: z.p.hi - z.p.lo + 1, b: !!z.p.b }); }); }));
  return all;
}
/* Intervalo de Wilson del 90 % para una proporción. */
function wilson(k, n) {
  const z = 1.645, p = k / n, c = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)), q = 1 + z * z / n;
  return [Math.max(0, (c - h) / q), Math.min(1, (c + h) / q)];
}
const predPct = x => Math.round(x * 100);
function predCard() {
  const a = predScore(); if (!a.length && predMode() === 'off') return '';
  let h = '<section class="card predcard"><div class="eyebrow">' + T('Predicciones de repeticiones') + '</div>';
  if (!a.length) return h + '<p class="muted">' + T('Todavía no hay ninguna comprobada. Se cuentan las series que marques con un rango previsto.') + '</p></section>';
  const k = a.filter(x => x.hit).length, n = a.length, [lo, hi] = wilson(k, n), low = a.filter(x => !x.hit && x.low).length;
  h += '<p class="predbig"><b>' + T('{k} de {n}', { k, n }) + '</b> ' + T('dentro del rango ({p} %). El objetivo es {o} %.', { p: predPct(k / n), o: predPct(PRED.level) }) + '</p>' +
    '<p class="small muted">' + (n < 20 ? T('Con menos de 20 predicciones el porcentaje todavía dice poco.') + ' ' : '') + T('Con estos datos, el acierto real estaría entre {a} % y {b} % (intervalo del 90 %). Fuera por abajo {l}, por arriba {u}. El rango abarca de media {w} valores posibles.', { a: predPct(lo), b: predPct(hi), l: low, u: n - k - low, w: fmt(a.reduce((s, x) => s + x.width, 0) / n) }) + '</p>';
  const seen = a.filter(x => !x.b), blind = a.filter(x => x.b), part = v => T('{k} de {n}', { k: v.filter(x => x.hit).length, n: v.length });
  if (seen.length && blind.length) h += '<p class="small">' + T('Viendo el rango antes: {a}. Sin verlo: {b}.', { a: part(seen), b: part(blind) }) + '</p>';
  const by = new Map(); a.forEach(x => { if (!by.has(x.n)) by.set(x.n, []); by.get(x.n).push(x); });
  h += fold('predex', T('Por ejercicio'), '<div class="tablewrap"><table class="t"><tbody>' + [...by].sort((x, y) => y[1].length - x[1].length).map(([nm, v]) => '<tr><td>' + esc(exName(nm)) + '</td><td class="m">' + part(v) + '</td></tr>').join('') + '</tbody></table></div>', by.size);
  h += fold('predhow', T('Cómo se calcula'), '<p class="small">' + T('El punto central es la mediana de tus últimas {n} sesiones con ese ejercicio, en la misma serie, llevadas al peso de hoy con la fórmula de Epley. En la segunda serie y siguientes se corrige con lo que ya has hecho hoy.', { n: PRED.last }) + '</p><p class="small">' + T('La anchura sale de cuánto se habría equivocado este método en tus series anteriores. No supone ninguna distribución, pero sí que tus próximas series se parecen a las recientes.') + '</p><p class="small">' + T('Cuenta solo lo previsto antes de marcar la serie. No sabe nada de cómo has dormido, del orden de los ejercicios ni de cuánto has descansado, y supone que te acercas al fallo como sueles.') + '</p>');
  return h + '</section>';
}
