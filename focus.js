'use strict';
/* Cuaderno de entreno: modo Focus. Un ejercicio en pantalla, teclado propio para apuntar con una mano
   y el descanso en el mismo sitio que el teclado. Escribe en S.draft igual que la vista de lista. */

const focusEl = $('#focus');
const KG_STEPS = [0.5, 1, 1.25, 2, 2.5, 5];
/* estado de la pantalla: ejercicio y serie elegidos, campo activo y si la siguiente tecla sustituye el valor */
const fx = { ex: null, j: null, k: 'w', fresh: true, pad: false, timerEnd: null, shown: null };

function focusOpen() { const d = S.draft; return !!(S.settings.focus && ui.tab === 'entreno' && d && !d.editingId && !ui.confirm && S.profile.onboarded && !ui.ob && exList(d).length); }

/* Valores que se proponen en gris para una serie (los mismos en la lista y en Focus). */
function setHints(vals, j, ls, sg) {
  const v = vals[j] || {}, pv = j > 0 && v.k !== 'w' ? vals[j - 1] : null, pvOk = pv && pv.k !== 'w' && pv.done;
  return {
    w: sg && (sg.kind === 'up' || sg.force) ? sg.w : ls && ls.w != null ? ls.w : pvOk && num(pv.w) ? num(pv.w) : sg ? sg.w : null,
    r: ls ? ls.r : pvOk && num(pv.r) ? pv.r : ''
  };
}

/* Todo lo que hace falta saber del ejercicio y la serie en pantalla. */
function focusState() {
  const d = S.draft, list = exList(d); ui.cur = list;
  const cur = currentEx(d, list);
  let i = list.findIndex(e => e.n === fx.ex);
  if (i < 0) i = list.findIndex(e => e.n === ui.openEx);
  if (i < 0) i = cur ? cur.i : list.length - 1;
  const e = list[i], t = tType(e), vals = d.vals[e.n] || [], rows = d.rows[e.n] || e.s || 1;
  let pending = -1; for (let q = 0; q < rows; q++) if (!(vals[q] && vals[q].done)) { pending = q; break; }
  const j = fx.j != null && fx.j < rows ? fx.j : pending < 0 ? rows - 1 : pending;
  const last = lastFor(e.n, d.editingId, curGrip(d, e.n)), sg = planSuggest(e, d);
  const lastOf = q => { if (!last || (vals[q] && vals[q].k === 'w')) return null; let wb = 0; for (let p = 0; p < q; p++) if (vals[p] && vals[p].k === 'w') wb++; return last.sets[q - wb] || null; };
  const fields = t === 'w' || t === 'dist' ? ['w', 'r'] : ['r'];
  const effort = t === 'w' || t === 'reps';
  const k = fields.includes(fx.k) || (fx.k === 'rir' && effort) ? fx.k : fields[0];
  const v = vals[j] || {}, ph = setHints(vals, j, lastOf(j), sg);
  const shown = f => v[f] != null && v[f] !== '' ? String(v[f]) : ph[f] == null || ph[f] === '' ? '' : fmtIn(+num(ph[f]));
  return { d, list, cur, i, e, t, vals, rows, pending, j, v, last, lastOf, sg, fields, effort, k, shown };
}

function focusStep(e) {
  const own = (S.settings.steps || {})[e.n]; if (own) return own;
  const x = exInfo(e.n); return x && x.eq === 'db' ? 2 : 2.5;
}
function unitOf(t, f) { return f === 'w' ? (t === 'dist' ? 'km' : 'kg') : t === 'time' ? T('segundos') : t === 'dist' ? T('min') : 'reps'; }
function repRange(e, t) { const r = e.lo != null ? (e.lo === e.hi ? e.lo : e.lo + '-' + e.hi) : ''; return r + (t === 'time' ? ' s' : t === 'dist' ? ' min' : ''); }

function renderFocus() {
  const open = focusOpen();
  document.body.classList.toggle('focusing', open);
  if (!open) { focusEl.hidden = true; focusEl.innerHTML = ''; fx.ex = fx.j = fx.shown = null; return; }
  const s = focusState(), { d, list, i, e, t, vals, rows, j, v, k } = s;
  const resting = !!ui.timer;
  if (resting && fx.timerEnd !== ui.timer.total + ':' + ui.timer.label) { fx.timerEnd = ui.timer.total + ':' + ui.timer.label; fx.pad = false; }
  if (!resting) fx.timerEnd = null;
  const changed = fx.shown !== e.n; fx.shown = e.n;
  const x = exInfo(e.n), target = (e.s || rows) + ' × ' + repRange(e, t) + (e.per ? ' ' + T(e.per) : '');
  const muscles = x && x.m && x.m.length ? x.m.concat(x.s || []).slice(0, 3).map(mLabel).join(', ') : '';
  const sc = focusEl.querySelector('.fbody'), top = sc && !changed ? sc.scrollTop : 0;

  let h = '<section class="ftop ' + dayTone(d.day, d.rid) + '"><div class="frow"><button class="fnav" data-f="prev" aria-label="' + T('Ejercicio anterior') + '"' + (i === 0 ? ' disabled' : '') + '>‹</button>' +
    '<p><b>' + T('Ejercicio {n} de {t}', { n: i + 1, t: list.length }) + '</b><span>' + T('{n} de {t} series', { n: doneSets(d), t: plannedSets(d, list) }) + (resting && fx.pad ? ', ' + T('Descanso') + ' <i data-rest></i>' : '') + '</span></p>' +
    '<button class="fnav" data-f="next" aria-label="' + T('Ejercicio siguiente') + '"' + (i === list.length - 1 ? ' disabled' : '') + '>›</button>' +
    '<b class="fclock" data-clock>' + mmss(elapsed(d) / 1000) + '</b><button class="fexit" data-f="exit">' + T('Lista') + '</button></div>' + barLoad(d, list) + '</section>';

  h += '<div class="fbody' + (changed ? ' enter' : '') + '"><div class="fname"><h2>' + esc(exName(e.n)) + '</h2>' + gripButton(e, i, d, true) + '</div><div class="fhead">' + (muscles ? '<p class="muted fmus">' + esc(muscles) + '</p>' : '') +
    '<p class="ftarget"><b>' + esc(target) + '</b>' + (e.rir && e.rir !== '—' ? '<span>' + ico('rir') + 'RIR ' + esc(e.rir) + '</span>' : '') + (e.rest ? '<span>' + ico('rest') + T('Descanso') + ' ' + mmss(e.rest) + '</span>' : '') + (e.ss ? '<span>' + ico('superset') + T('Superserie') + '</span>' : '') + '</p>' +
    (gripNote(d, e.n, s.last) ? '<p class="small muted">' + gripNote(d, e.n, s.last) + '</p>' : '') +
    (e.note ? '<p class="line exnote">' + esc(e.note) + '</p>' : '') + (s.sg ? '<button class="fwhy line sg' + (s.sg.kind === 'up' ? '' : ' hold') + '" data-act="why" data-i="' + i + '" aria-haspopup="dialog"><b>' + esc(s.sg.txt) + '</b><span>' + T('Por qué') + '</span></button>' : '') + '</div>';
  h += '<div class="fsets"><div class="fsh' + (s.fields.length === 1 ? ' one' : '') + '" aria-hidden="true"><span>' + T('Serie') + '</span><span>' + T('Anterior') + '</span>' + s.fields.map(f => '<span>' + unitOf(t, f) + '</span>').join('') + '<span></span></div>';
  for (let q = 0; q < rows; q++) {
    const a = vals[q] || {}, ls = s.lastOf(q), ph = setHints(vals, q, ls, s.sg);
    const cell = f => a[f] != null && a[f] !== '' ? esc(a[f]) : '<em>' + (ph[f] == null || ph[f] === '' ? '' : fmtIn(+num(ph[f]))) + '</em>';
    h += '<div class="fset' + (q === j ? ' on' : '') + (a.done ? ' done' : '') + (s.fields.length === 1 ? ' one' : '') + '"><button class="sn' + (a.k ? ' k-' + a.k : '') + '" data-act="setkind" data-i="' + i + '" data-j="' + q + '" aria-label="' + T('Serie {n}', { n: q + 1 }) + '. ' + T('Toca para cambiar el tipo') + '">' + (a.k ? kindLetter(a.k) : q + 1 - vals.slice(0, q).filter(z => z && z.k === 'w').length) + '</button>' +
      '<button class="fpick" data-f="set" data-j="' + q + '" aria-pressed="' + (q === j) + '"><span class="fprev">' + (ls ? esc(setTxt(t, ls)) : '—') + (ls && ls.rir != null ? '<small>RIR ' + rirTxt(ls.rir) + '</small>' : '') + '</span>' + s.fields.map(f => '<b>' + cell(f) + '</b>').join('') + '<span class="fok" aria-hidden="true">' + (a.done ? '✓' : '') + '</span></button></div>';
  }
  h += '</div><div class="ffoot">' + (i < list.length - 1 ? '<p class="small muted">' + T('Siguiente') + ': ' + esc(exName(list[i + 1].n)) + '</p>' : '<span></span>') + '<button class="link" data-act="exopts" data-i="' + i + '" aria-haspopup="dialog">' + T('Opciones') + '</button></div></div>';

  h += resting && !fx.pad ? focusRest(s) : focusPad(s);
  focusEl.innerHTML = h; focusEl.hidden = false;
  const nb = focusEl.querySelector('.fbody'); nb.scrollTop = top;
  const on = focusEl.querySelector('.fset.on'); if (on) { const r = on.getBoundingClientRect(), br = nb.getBoundingClientRect(); const under = nb.querySelector('.fname').offsetHeight + 8; if (r.bottom > br.bottom) nb.scrollTop += r.bottom - br.bottom + 6; else if (r.top < br.top + under) nb.scrollTop -= br.top + under - r.top; }
  focusTick();
}

/* Repeticiones que quedaban en la recámara. Tocar la marcada la quita. */
function rirChips(j, val) {
  return '<div class="frirs" role="group" aria-label="' + T('Repeticiones que te quedaban (RIR)') + '">' + [0, 1, 2, 3, 4].map(n => '<button data-f="rir" data-j="' + j + '" data-v="' + n + '" aria-pressed="' + (val === n) + '">' + rirTxt(n) + '</button>').join('') + '</div>';
}

function focusPad(s) {
  const { e, t, i, j, v, k, fields, pending, list, effort } = s;
  const allDone = pending < 0, editing = !!v.done;
  const step = k === 'w' ? (t === 'dist' ? 0.5 : focusStep(e)) : t === 'time' ? 5 : 1;
  let h = '<div class="fpad">';
  if (!v.done && t === 'w') { const w = num(s.shown('w')), p = w > 0 && predDraft(e, s.d, j, w); if (p) h += '<p class="fpred">' + predText(p, w, j) + '</p>'; }
  else if (predResult(v)) h += '<p class="fpred">' + predResult(v) + '</p>';
  h += '<div class="ffields">' + fields.map(f => '<button class="ffield" data-f="field" data-v="' + f + '" aria-pressed="' + (f === k) + '"><b class="' + (v[f] != null && v[f] !== '' ? '' : 'ghost') + '">' + (esc(s.shown(f)) || '0') + '</b><small>' + unitOf(t, f) + '</small></button>').join('') + (effort ? '<button class="ffield frir" data-f="field" data-v="rir" aria-pressed="' + (k === 'rir') + '"><b class="' + (v.rir != null ? '' : 'ghost') + '">' + (v.rir != null ? rirTxt(v.rir) : '—') + '</b><small>RIR</small></button>' : '') + '</div>';
  h += k === 'rir' ? rirChips(j, v.rir) : '<div class="fsteps"><button data-f="step" data-v="' + -step + '" aria-label="' + T('Restar {v}', { v: fmt(step, 2) }) + '">−' + fmt(step, 2) + '</button>' +
    (k === 'w' && t === 'w' ? '<button class="fchoose" data-f="stepsize" aria-label="' + T('Salto de {v} kg. Toca para cambiarlo', { v: fmt(step, 2) }) + '">±' + fmt(step, 2) + '</button>' : '') +
    '<button data-f="step" data-v="' + step + '" aria-label="' + T('Sumar {v}', { v: fmt(step, 2) }) + '">+' + fmt(step, 2) + '</button></div>';
  h += '<div class="fquick"><button data-f="copy"' + (j === 0 ? ' disabled' : '') + '>' + T('Copiar la anterior') + '</button><button data-f="lastv"' + (s.lastOf(j) ? '' : ' disabled') + '>' + T('Como la última vez') + '</button></div>';
  h += '<div class="fkeys">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'].map(c => {
    const dec = c === ',', off = k === 'rir' || (dec && k === 'r');
    return '<button data-f="key" data-v="' + c + '"' + (off ? ' disabled' : '') + (c === 'del' ? ' aria-label="' + T('Borrar') + '"' : '') + '>' + (c === 'del' ? '⌫' : dec && LANG === 'en' ? '.' : c) + '</button>';
  }).join('') + '</div>';
  if (editing && allDone) {
    h += '<div class="fgo"><button class="btn ghost" data-f="undo">' + T('Desmarcar') + '</button>' + (i < list.length - 1 ? '<button class="btn" data-f="next">' + T('Siguiente ejercicio') + '</button>' : '<button class="btn" data-act="save">' + T('Terminar y guardar') + '</button>') + '</div>';
  } else if (editing) h += '<div class="fgo"><button class="btn ghost" data-f="undo">' + T('Desmarcar') + '</button><button class="btn" data-f="back">' + T('Guardar cambio') + '</button></div>';
  else h += '<div class="fgo"><button class="btn" data-f="done">' + T('Completar serie {n}', { n: j + 1 }) + '</button></div>';
  return h + '</div>';
}

/* El descanso ocupa el sitio del teclado: cuenta atrás, serie que viene, discos a preparar y la clave técnica. */
function focusRest(s) {
  const { e, t, j, cur, fields } = s;
  const x = exInfo(e.n), up = s.pending < 0 ? null : j;
  const next = up == null ? '' : fields.map(f => (s.shown(f) || '?') + ' ' + unitOf(t, f)).join(' × ');
  const w = up != null && t === 'w' && x && x.eq === 'bb' ? num(s.shown('w')) : null;
  const ls = up != null ? s.lastOf(j) : null, g = x && x.guide && (x.guide[LANG] || x.guide.es);
  let h = '<div class="fpad frest"><div class="fbar"><i data-fill></i></div><div class="fcount"><b data-rest></b><span data-restlabel></span></div>';
  /* la serie que acabas de hacer: aquí es cuando mejor se recuerda el esfuerzo */
  let done = -1, at = 0; s.vals.forEach((z, q) => { if (z && z.done && z.at >= at) { at = z.at; done = q; } });
  if (s.effort && done >= 0 && s.vals[done].k !== 'w') h += '<div class="fask"><span>' + T('¿Cuántas más podrías haber hecho en la serie {n}?', { n: done + 1 }) + '</span>' + rirChips(done, s.vals[done].rir) + '</div>';
  if (done >= 0 && predResult(s.vals[done])) h += '<p class="small fcue">' + T('Serie {n}', { n: done + 1 }) + ': ' + predResult(s.vals[done]) + '</p>';
  const uw = up != null && t === 'w' ? num(s.shown('w')) : null, pr = uw > 0 ? predDraft(e, s.d, j, uw) : null;
  if (pr) h += '<p class="fpred">' + predText(pr, uw, j) + '</p>';
  if (up != null) h += '<div class="fup"><span>' + T('Ahora toca') + ': ' + T('serie {j} de {n}', { j: j + 1, n: s.rows }) + '</span><b>' + esc(next) + '</b>' + (ls ? '<small>' + T('Última vez ({d})', { d: fdate(s.last.date) }) + ': ' + esc(setTxt(t, ls)) + '</small>' : '') + '</div>';
  else if (cur) h += '<div class="fup"><span>' + T('Ahora toca') + '</span><b>' + esc(exName(cur.e.n)) + '</b></div>';
  if (w >= gymBar()) h += loadedBar(w);
  if (g && g.cues) h += '<p class="small fcue"><b>' + T('Clave') + ':</b> ' + esc(g.cues) + '</p>';
  h += '<div class="ftbtns"><button data-f="adj" data-v="-15">−15</button><button data-f="adj" data-v="15">+15</button><button class="skip" data-f="skip">' + T('Saltar') + '</button></div>';
  return h + '<button class="link" data-f="pad">' + T('Apuntar') + '</button></div>';
}

/* Actualiza la cuenta atrás sin volver a pintar la pantalla. */
function focusTick() {
  if (focusEl.hidden || !ui.timer) return;
  const t = ui.timer, left = (t.end - Date.now()) / 1000, txt = left > 0 ? mmss(Math.ceil(left)) : '0:00';
  focusEl.querySelectorAll('[data-rest]').forEach(el => { el.textContent = txt; });
  const l = focusEl.querySelector('[data-restlabel]'); if (l) l.textContent = left > 0 ? T('Descanso') : T('Descanso terminado');
  const f = focusEl.querySelector('[data-fill]'); if (f) f.style.width = Math.max(0, Math.min(100, (1 - left / t.total) * 100)) + '%';
  const b = focusEl.querySelector('.ftbtns .skip'); if (b) b.textContent = left > 0 ? T('Saltar') : T('Cerrar');
  const p = focusEl.querySelector('.frest'); if (p) p.classList.toggle('fin', left <= 0);
}

function focusWrite(s, f, val) {
  const a = s.d.vals[s.e.n] = s.d.vals[s.e.n] || [], v = a[s.j] = a[s.j] || {};
  v[f] = val; fx.ex = s.e.n; fx.j = s.j; save();
}

function focusComplete() {
  const s = focusState(), { d, e, i, j, t } = s;
  const w = s.shown('w'), r = s.shown('r');
  if (!(num(r) > 0)) { fx.k = 'r'; fx.fresh = true; renderFocus(); toast(t === 'time' ? T('Escribe los segundos') : t === 'dist' ? T('Escribe los minutos') : T('Escribe las repeticiones')); return; }
  const snap = JSON.stringify(d);
  const a = d.vals[e.n] = d.vals[e.n] || [], v = a[j] = a[j] || {};
  if (s.fields.includes('w')) v.w = w;
  v.r = r; v.done = true;
  const best = v.k === 'w' ? null : bestFor(e.n, d.editingId, curGrip(d, e.n)), m = metric(exType(e.n), { w: num(v.w), r: num(v.r) });
  const record = best != null && m > best + 1e-9;
  fx.ex = fx.j = null; fx.fresh = true; fx.k = s.fields[0];
  if (S.settings.sound) { try { navigator.vibrate && navigator.vibrate(record ? [40, 60, 40, 60, 120] : 40); } catch (err) { /* sin vibración */ } }
  const undo = { label: T('Deshacer'), fn: () => { stopTimer(); fx.ex = e.n; fx.j = j; undoDraft(snap); } };
  const tEl = $('#toast'); tEl.hidden = true;
  markDone(i, j);
  if (record) toast(T('Récord en {n}', { n: exName(e.n) }), undo);
  else if (tEl.hidden) toast(T('Serie apuntada'), undo);
}

focusEl.addEventListener('click', ev => {
  const ab = ev.target.closest('[data-act]');
  if (ab) { if (ab.dataset.act === 'setkind') { fx.ex = ui.cur[+ab.dataset.i].n; fx.j = +ab.dataset.j; } act(ab); return; }
  const b = ev.target.closest('[data-f]'); if (!b || !S.draft) return;
  const a = b.dataset.f;
  if (a === 'exit') { S.settings.focus = false; save(); render(); const c = document.querySelector('.ex'); if (c) showEx(+c.id.slice(3)); return; }
  if (a === 'skip') { stopTimer(); return; }
  if (a === 'adj') { adjustTimer(+b.dataset.v); focusTick(); return; }
  const s = focusState();
  if (a === 'prev' || a === 'next') { const n = s.list[s.i + (a === 'prev' ? -1 : 1)]; if (n) { fx.ex = ui.openEx = n.n; fx.j = null; fx.fresh = true; } }
  else if (a === 'set') { fx.ex = s.e.n; fx.j = +b.dataset.j; fx.fresh = true; fx.pad = true; }
  else if (a === 'pad') fx.pad = true;
  else if (a === 'back') { fx.j = null; fx.fresh = true; fx.pad = false; }
  else if (a === 'field') { fx.k = b.dataset.v; fx.fresh = true; }
  else if (a === 'key') {
    const c = b.dataset.v; let val = fx.fresh ? '' : String(s.v[s.k] ?? '');
    if (c === 'del') val = (fx.fresh ? s.shown(s.k) : val).slice(0, -1);
    else if (c === ',') { if (!/[.,]/.test(val)) val = (val || '0') + (LANG === 'es' ? ',' : '.'); }
    else if (val.replace(/\D/g, '').length < 4) val += c;
    fx.k = s.k; fx.fresh = false; focusWrite(s, s.k, val);
  } else if (a === 'step') {
    const n = Math.max(0, Math.round(((num(s.shown(s.k)) || 0) + +b.dataset.v) * 100) / 100);
    fx.k = s.k; fx.fresh = true; focusWrite(s, s.k, fmtIn(n));
  } else if (a === 'rir') {
    const q = +b.dataset.j, arr = s.d.vals[s.e.n] = s.d.vals[s.e.n] || [], z = arr[q] = arr[q] || {}, n = +b.dataset.v;
    if (z.rir === n) delete z.rir; else z.rir = n;
    if (fx.k === 'rir') fx.k = s.fields[0];
    fx.ex = s.e.n; save();
  } else if (a === 'stepsize') {
    const cur = focusStep(s.e); S.settings.steps = S.settings.steps || {}; S.settings.steps[s.e.n] = KG_STEPS[(KG_STEPS.indexOf(cur) + 1) % KG_STEPS.length]; save();
  } else if (a === 'copy' || a === 'lastv') {
    const src = a === 'copy' ? (() => { const p = s.vals[s.j - 1] || {}, ph = setHints(s.vals, s.j - 1, s.lastOf(s.j - 1), s.sg); return { w: num(p.w) ?? num(ph.w), r: num(p.r) ?? num(ph.r) }; })() : s.lastOf(s.j);
    if (src) s.fields.forEach(f => { if (src[f] != null) focusWrite(s, f, fmtIn(+src[f])); });
    fx.fresh = true;
  } else if (a === 'undo') { s.v.done = false; fx.ex = ui.openEx = s.e.n; fx.j = s.j; save(); render(); return; }
  else if (a === 'done') { focusComplete(); return; }
  renderFocus();
});
view.addEventListener('click', ev => {
  if (!ev.target.closest('[data-act="focuson"]')) return;
  S.settings.focus = true; fx.ex = fx.j = null; fx.fresh = true; fx.pad = false; save(); render();
});
