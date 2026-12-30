'use strict';
/* Cuaderno de entreno: agarre o accesorio con el que se hace un ejercicio (barra, MAG, cuerda...).
   Se guarda en cada ejercicio de la sesión (e.grip) y las comparaciones se hacen con el mismo agarre. */

const GRIPS = { bar: ['Barra', 'Bar'], mag: ['MAG', 'MAG'], v: ['Triángulo', 'V-handle'], neutral: ['Barra neutra', 'Neutral bar'], ez: ['Barra Z', 'EZ bar'], rope: ['Cuerda', 'Rope'], handle: ['Asa', 'Single handle'] };
function cleanGrip(g) { return typeof g === 'string' ? g.trim().slice(0, 24) : ''; }
function gripLabel(g) { return Object.hasOwn(GRIPS, g) ? L(GRIPS[g]) : String(g || ''); }
function exLabel(e) { return exName(e.n) + (e.grip ? ' (' + gripLabel(e.grip) + ')' : ''); }

/* El de la última sesión con este ejercicio: es el que se propone. */
function lastGrip(name, exclude) {
  const s = sortedSessions();
  for (let i = s.length - 1; i >= 0; i--) { if (s[i].id === exclude) continue; const e = s[i].ex.find(x => x.n === name); if (e) return e.grip || ''; }
  return '';
}
/* El de la sesión en curso. '' es «sin anotar». Al editar una sesión pasada no se propone nada. */
function curGrip(d, name) {
  if (d && d.grip && Object.hasOwn(d.grip, name)) return d.grip[name];
  return d && d.editingId ? '' : lastGrip(name);
}
/* Qué registros sirven de comparación con un agarre. Los del mismo; si todavía no hay ninguno, los que
   no tienen agarre anotado (el historial anterior). En récords (strict) solo se usan esos si nunca se ha anotado ninguno. */
function gripFilter(name, grip, exclude, strict) {
  if (!grip) return () => true;
  let same = false, marked = false;
  S.sessions.forEach(s => { if (s.id !== exclude) s.ex.forEach(e => { if (e.n === name && e.grip) { marked = true; if (e.grip === grip) same = true; } }); });
  if (same) return e => e.grip === grip;
  if (strict) return () => !marked;
  return e => !e.grip;
}
/* Agarres que aparecen en el historial de un ejercicio, del más reciente al más antiguo. */
function gripsOf(name) {
  const out = [];
  sortedSessions().reverse().forEach(s => s.ex.forEach(e => { if (e.n === name && e.grip && !out.includes(e.grip)) out.push(e.grip); }));
  return out;
}

/* ---------- en la sesión ---------- */
/* En poleas se ofrece siempre; en el resto, desde «Opciones» y, una vez anotado, también a la vista. */
function gripShown(e, d) { const x = exInfo(e.n); return !!(curGrip(d, e.n) || (x && x.eq === 'ca') || gripsOf(e.n).length); }
function gripNote(d, name, last) { return !curGrip(d, name) ? '' : !last ? T('Primera vez con este agarre') : last.unmarked ? T('Se compara con sesiones sin agarre anotado') : ''; }
/* short: en Focus va junto al nombre, con el valor solo, para no quitar sitio a las series. */
function gripButton(e, i, d, short) {
  if (!gripShown(e, d)) return '';
  const g = curGrip(d, e.n), v = g ? esc(gripLabel(g)) : short ? T('Agarre') : T('Sin anotar');
  return '<button class="grip" data-act="grip" data-i="' + i + '" aria-haspopup="dialog" aria-label="' + T('Agarre') + ': ' + (g ? esc(gripLabel(g)) : T('Sin anotar')) + '">' + (short ? '' : '<span>' + T('Agarre') + '</span>') + '<b>' + v + '</b><i aria-hidden="true">▾</i></button>';
}
function gripLine(e, i, d, last) {
  const b = gripButton(e, i, d), note = gripNote(d, e.n, last);
  return b ? '<div class="gripline">' + b + (note ? '<small>' + note + '</small>' : '') + '</div>' : '';
}
function gripSheet() {
  const d = S.draft, name = ui.sheet.n; if (!d) return '';
  const cur = curGrip(d, name), used = new Set(gripsOf(name));
  Object.values(d.grip || {}).concat(S.sessions.flatMap(s => s.ex.map(e => e.grip))).forEach(g => { if (g && !Object.hasOwn(GRIPS, g)) used.add(g); });
  const all = [...used].filter(g => !Object.hasOwn(GRIPS, g)), list = Object.keys(GRIPS).concat(all);
  const opt = (g, label) => '<button class="pill" role="radio" aria-checked="' + (cur === g) + '" data-act="gripset" data-v="' + esc(g) + '">' + esc(label) + '</button>';
  return '<p class="small muted">' + T('Vale para todas las series de {n} en esta sesión. La última vez, los récords y las recomendaciones comparan cada agarre por separado.', { n: '<b>' + esc(exName(name)) + '</b>' }) + '</p>' +
    '<div class="chips2 grips" role="radiogroup" aria-label="' + T('Agarre') + '">' + list.map(g => opt(g, gripLabel(g))).join('') + opt('', T('Sin anotar')) + '</div>' +
    '<label class="fld" for="gripnew">' + T('Otro agarre') + '<span class="gripadd"><input id="gripnew" maxlength="24" autocomplete="off" placeholder="' + T('Por ejemplo, MAG estrecho') + '"><button class="btn small" data-act="gripadd">' + T('Usar') + '</button></span></label>';
}
function setGrip(name, g) {
  const d = S.draft; if (!d) return;
  d.grip = d.grip || {}; d.grip[name] = g; save();
}
function gripAct(a, b) {
  if (a === 'grip') { const e = ui.cur[+b.dataset.i]; if (e) openPicker('grip', { n: e.n }); return; }
  const sh = b.planSheet || ui.sheet; if (!sh) return;
  const g = cleanGrip(a === 'gripadd' ? ($('#gripnew') || {}).value : b.dataset.v);
  if (a === 'gripadd' && !g) { toast(T('Escribe el nombre del agarre')); return; }
  /* si el texto coincide con uno de la lista, se guarda el de la lista */
  const known = Object.keys(GRIPS).find(k => GRIPS[k].some(x => x.toLowerCase() === g.toLowerCase()));
  setGrip(sh.n, known || g); closeSheet(); render();
}

/* ---------- en el progreso ---------- */
/* El agarre elegido para ver un ejercicio. Con dos o más, por defecto el último usado; si no, todos. */
function progGrip(name) {
  const gs = gripsOf(name);
  if (ui.pgrip && ui.pgrip.n === name && (ui.pgrip.g === '' || gs.includes(ui.pgrip.g))) return ui.pgrip.g;
  return gs.length > 1 ? gs[0] : '';
}
function gripTabs(name) {
  const gs = gripsOf(name); if (!gs.length) return '';
  const cur = progGrip(name);
  return '<div class="chips2 grips" role="radiogroup" aria-label="' + T('Agarre') + '">' + gs.concat('').map(g => '<button class="pill" role="radio" aria-checked="' + (cur === g) + '" data-act="pgrip" data-v="' + esc(g) + '">' + (g ? esc(gripLabel(g)) : T('Todos los agarres')) + '</button>').join('') + '</div>';
}
