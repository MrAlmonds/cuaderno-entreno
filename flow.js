'use strict';
/* Cuaderno de entreno: guía de inicio, selector de ejercicios (añadir, cambiar, consultar) y rutinas compartidas. */

/* ---------- guía de inicio ---------- */
function obInit() {
  const pat = S.settings.weekPattern.map(x => x === 'train');
  ui.ob = ui.ob || { step: 1, name: S.profile.name || '', goal: S.profile.goal || 'general', level: S.profile.level || 'beginner', days: pat.some(Boolean) ? pat : [true, false, true, false, true, false, false],
    nutri: 'calc', sex: 'f', age: '', h: '', w: '', act: 2, tpl: ui.incoming ? 'incoming' : null };
  return ui.ob;
}
function langSwitch() { return '<div class="lang" role="group" aria-label="' + T('Idioma') + '">' + ['es', 'en'].map(l => '<button data-act="lang" data-v="' + l + '" aria-pressed="' + (LANG === l) + '" lang="' + l + '">' + l.toUpperCase() + '</button>').join('') + '</div>'; }
function vOnboard() {
  const o = obInit(), N = 4;
  let h = '<div class="onb-top"><span class="eyebrow">' + T('Paso {n} de {t}', { n: o.step, t: N }) + '</span><div class="obdots" aria-hidden="true">' + [1, 2, 3, 4].map(i => '<i class="' + (i <= o.step ? 'on' : '') + '"></i>').join('') + '</div>' + langSwitch() + '</div>';
  if (o.step === 1) {
    h += '<section class="card"><div class="oblogo"><svg class="stacked" viewBox="0 0 540 390" role="img" aria-label="FORJA"><g transform="translate(20 14) scale(1)" fill="currentColor"><g transform="translate(130 0) scale(2.4)" class="sym"><path fill-rule="evenodd" d="M24 39L20 27C16 14 25 5 38 5H62C75 5 84 14 80 27L76 39C85 46 90 56 90 67Q90 82 76 94H67L66 90L61 85C56 78 61 67 82 65V56H36V59H16C23 66 31 69 39 70C46 71 48 80 45 85L39 90L38 94H24Q10 82 10 67C10 56 15 46 24 39ZM35 33Q50 29 65 33L68 24Q70 16 61 16H39Q30 16 32 24Z"/></g><g transform="translate(0 254) scale(1)" fill="currentColor"><g transform="translate(24 0) skewX(-14)" fill-rule="evenodd"><path d="M0 100V0H90C85 16 76 25 59 25H31V42H75L70 66H31V100Z"/><path d="M120 -1H164Q191 -1 191 25V73Q191 101 164 101H120Q93 101 93 75V27Q93 -1 120 -1ZM133 24Q124 24 124 33V67Q124 76 133 76H151Q160 76 160 67V33Q160 24 151 24Z"/><path d="M201 100V0H269Q296 0 296 25V41Q296 60 277 64L301 100H266L246 68H232V100ZM232 24V46H257Q265 46 265 38V32Q265 24 257 24Z"/><path d="M345 0H376V72Q376 100 347 100H315L299 76H335Q345 76 345 66Z"/><path d="M381 100L415 0H459L496 100H463L458 83H417L412 100ZM422 61H451L437 19Z"/></g></g></g></svg></div><h2>' + T('La fuerza se construye') + '</h2><p class="muted">' + T('Apunta tus series y pesos, sigue tu progreso y ten tu rutina siempre a mano. Todo se guarda en tu teléfono, sin cuentas ni conexión.') + '</p>' +
      '<label class="fld" for="obname">' + T('¿Cómo te llamas?') + '<input id="obname" data-ob="name" value="' + esc(o.name) + '" maxlength="30" autocomplete="given-name" placeholder="' + T('Tu nombre') + '"></label>' +
      '<div class="eyebrow">' + T('¿Cuál es tu objetivo?') + '</div><div class="opts" role="radiogroup" aria-label="' + T('Objetivo') + '">' + Object.keys(GOALS).map(k => '<button class="optcard" role="radio" aria-checked="' + (o.goal === k) + '" data-act="ob-goal" data-v="' + k + '"><b>' + T(GOALS[k].l) + '</b><small>' + T(GOALS[k].d) + '</small></button>').join('') + '</div></section>';
    if (P.list.length === 1) h += '<section class="card"><div class="eyebrow">' + T('¿Ya usabas el cuaderno?') + '</div><p class="small muted">' + T('Si tienes una copia de seguridad, impórtala y sigue donde lo dejaste.') + '</p><div class="row"><label class="btn ghost" for="impfile">' + T('Importar mi copia') + '</label><input type="file" id="impfile" accept=".json,application/json,text/plain" hidden></div></section>';
  } else if (o.step === 2) {
    const nd = o.days.filter(Boolean).length, hint = weekHint(nd);
    h += '<section class="card"><h2>' + T('Tu experiencia') + '</h2><div class="opts" role="radiogroup" aria-label="' + T('Nivel') + '">' + Object.keys(LEVELS).map(k => '<button class="optcard" role="radio" aria-checked="' + (o.level === k) + '" data-act="ob-level" data-v="' + k + '"><b>' + T(LEVELS[k]) + '</b><small>' + T(({ beginner: 'Menos de un año entrenando', intermediate: 'Entre 1 y 3 años', advanced: 'Más de 3 años' })[k]) + '</small></button>').join('') + '</div></section>' +
      '<section class="card"><h2>' + T('¿Qué días entrenas?') + '</h2><p class="muted small">' + T('Elige los días en los que quieres entrenar. Mejor algo que puedas mantener que un plan muy ambicioso.') + '</p><div class="weekedit" role="group" aria-label="' + T('Días de entreno') + '">' + o.days.map((v, i) => '<button data-act="ob-day" data-i="' + i + '" class="' + (v ? 'train' : 'rest') + '" aria-pressed="' + v + '" aria-label="' + DAYLONG()[i] + '"><b>' + DAYN()[i] + '</b><span>' + (v ? T('Entreno') : T('Libre')) + '</span></button>').join('') + '</div><p><b>' + nd + '</b> ' + T(nd === 1 ? 'día por semana' : 'días por semana') + '</p>' + (hint ? '<p class="small note">' + hint + '</p>' : '') + '</section>';
  } else if (o.step === 3) {
    h += '<section class="card"><h2>' + T('Nutrición') + '</h2><p class="muted small">' + T('Si quieres, te propongo calorías y macros según tu objetivo. Es orientativo y lo puedes cambiar o desactivar después.') + '</p><div class="opts" role="radiogroup" aria-label="' + T('Nutrición') + '">' +
      [['calc', 'Calcular mis objetivos', 'Con tu edad, altura y peso'], ['off', 'No quiero seguir la comida', 'Solo entrenamiento']].map(([k, l, d]) => '<button class="optcard" role="radio" aria-checked="' + (o.nutri === k) + '" data-act="ob-nutri" data-v="' + k + '"><b>' + T(l) + '</b><small>' + T(d) + '</small></button>').join('') + '</div></section>';
    if (o.nutri === 'calc') h += '<section class="card"><div class="calc"><label class="fld" for="o-sex">' + T('Sexo') + sel('o-sex', [['f', T('Mujer')], ['m', T('Hombre')]], o.sex, 'data-ob="sex"') + '</label><label class="fld" for="o-age">' + T('Edad') + '<input id="o-age" data-ob="age" inputmode="numeric" value="' + esc(o.age) + '" placeholder="30"></label><label class="fld" for="o-h">' + T('Altura (cm)') + '<input id="o-h" data-ob="h" inputmode="numeric" value="' + esc(o.h) + '" placeholder="170"></label><label class="fld" for="o-w">' + T('Peso') + ' (kg)<input id="o-w" data-ob="w" inputmode="decimal" value="' + esc(o.w) + '" placeholder="70"></label></div>' +
      '<label class="fld" for="o-act">' + T('Actividad fuera del gimnasio') + sel('o-act', ACT_OPTS(), o.act, 'data-ob="act"') + '</label></section>';
  } else {
    const wk = o.days.filter(Boolean).length || 3;
    h += '<section class="card"><h2>' + T('Tu rutina') + '</h2><p class="muted small">' + T('Elige una para empezar. Después puedes cambiar cualquier ejercicio, serie o día, y tener otras rutinas.') + '</p><div class="opts one" role="radiogroup" aria-label="' + T('Rutina') + '">';
    if (ui.incoming) h += '<button class="optcard" role="radio" aria-checked="' + (o.tpl === 'incoming') + '" data-act="ob-tpl" data-v="incoming"><b>' + esc(ui.incoming.name) + '</b><small>' + T('Rutina que te han compartido') + ', ' + plural(ui.incoming.order.length, 'día', 'días') + '</small></button>';
    TEMPLATES.filter(t => !t.original).sort((a, b) => (Math.abs(a.perWeek - wk) + (a.level === o.level ? 0 : 0.5)) - (Math.abs(b.perWeek - wk) + (b.level === o.level ? 0 : 0.5))).forEach(t => {
      h += '<button class="optcard" role="radio" aria-checked="' + (o.tpl === t.id) + '" data-act="ob-tpl" data-v="' + t.id + '"><b>' + esc(L(t.name)) + '</b><small>' + esc(T(LEVELS[t.level])) + '. ' + esc(L(t.desc)) + '</small></button>';
    });
    h += '<button class="optcard" role="radio" aria-checked="' + (o.tpl === 'empty') + '" data-act="ob-tpl" data-v="empty"><b>' + T('Crearla yo desde cero') + '</b><small>' + T('Empieza vacía y añade tus ejercicios') + '</small></button></div>';
    if (!ui.incoming) h += '<details class="more"><summary class="link">' + T('Tengo un código o enlace de rutina') + '</summary><label class="fld" for="obcode" style="margin-top:8px">' + T('Enlace o código') + '<textarea id="obcode" data-ob="code" rows="2">' + esc(o.code || '') + '</textarea></label><div><button class="btn ghost small" data-act="ob-code">' + T('Usar este código') + '</button></div></details>';
    h += '</section>';
  }
  h += '<div class="obnav">' + (o.step > 1 ? '<button class="btn ghost" data-act="ob-prev">' + T('Atrás') + '</button>' : (P.list.length > 1 ? '<button class="btn ghost" data-act="ob-cancel">' + T('Cancelar') + '</button>' : '<span></span>')) + (o.step < N ? '<button class="btn" data-act="ob-next">' + T('Siguiente') + '</button>' : '<button class="btn" data-act="ob-finish">' + T('Empezar') + '</button>') + '</div>';
  view.innerHTML = h;
}
function obNext() {
  const o = ui.ob;
  if (o.step === 1 && !o.name.trim()) { toast(T('Escribe tu nombre')); $('#obname') && $('#obname').focus(); return; }
  if (o.step === 2 && !o.days.some(Boolean)) { toast(T('Elige al menos un día de entreno')); return; }
  if (o.step === 3 && o.nutri === 'calc') {
    const a = num(o.age), hh = num(o.h), w = num(o.w);
    if (!(a >= 14 && a <= 99) || !(hh >= 120 && hh <= 230) || !(w >= 30 && w <= 250)) { toast(T('Revisa la edad, la altura y el peso')); return; }
  }
  o.step++; render(); window.scrollTo(0, 0);
}
function obFinish() {
  const o = ui.ob; let r = null;
  if (o.tpl === 'incoming' && ui.incoming) r = clone(ui.incoming);
  else if (o.tpl === 'empty') r = { name: T('Mi rutina'), order: ['D1'], days: { D1: { name: T('Día {n}', { n: 1 }), ex: [] } } };
  else if (o.tpl) { const t = TEMPLATES.find(x => x.id === o.tpl); if (t) r = templateRoutine(t); }
  if (!r) { toast(T('Elige una rutina o empieza desde cero')); return; }
  S.profile = Object.assign(S.profile, { name: o.name.trim().slice(0, 30), goal: o.goal, level: o.level, onboarded: true });
  S.settings.weekPattern = o.days.map(v => v ? 'train' : 'rest');
  if (o.nutri === 'calc') {
    const c = calcNutrition({ sex: o.sex, age: num(o.age), h: num(o.h), w: num(o.w), act: +o.act, goal: o.goal });
    ['train', 'bike', 'rest'].forEach(k => { S.settings.targets[k] = { label: c[k].label, kcal: c[k].kcal, p: c[k].p, c: c[k].c, f: c[k].f }; });
    S.settings.nutrition = true;
    if (num(o.w)) S.metrics.push({ id: today() + '-' + uid(), date: today(), ts: Date.now(), weight: num(o.w) });
  } else S.settings.nutrition = false;
  const x = addRoutine(r, true); ui.incoming = null; ui.ob = null; ui.tab = 'hoy'; ui.sub = null;
  if (o.tpl === 'empty') { ui.tab = 'ajustes'; ui.sub = 'rutina'; ui.redit = x.id; ui.rday = 'D1'; }
  const me = P.list.find(p => p.id === P.active); if (me) me.name = S.profile.name;
  saveIdx(); flush(); render(); window.scrollTo(0, 0); toast(T('Todo listo, {n}', { n: S.profile.name }));
}

/* ---------- selector de ejercicios ----------
   modos: session (añadir a la sesión), day (añadir a un día de la rutina), swap (cambiar en la sesión),
   rswap (cambiar en la rutina) y browse (consultar el catálogo). */
function openPicker(mode, o) { ui.sheet = Object.assign({ mode, q: '', g: '', eq: '', create: false, view: null, to: null }, o || {}); renderSheet(); const q = $('#shq'); if (q && mode !== 'swap' && mode !== 'rswap') q.focus(); }
function closeSheet() { foodStopScan(); ui.sheet = null; renderSheet(); }
function swapFrom() {
  const sh = ui.sheet;
  if (sh.mode === 'swap') { const e = ui.cur[sh.i]; return e ? e.n : null; }
  if (sh.mode === 'rswap') { const R = edR(), e = R && R.days[sh.day] && R.days[sh.day].ex[sh.i]; return e ? e.n : null; }
  return null;
}
/* Ejercicio de referencia para sugerir alternativas (cambiar o elegir alternativa). */
function altBase() {
  const sh = ui.sheet; if (sh.mode === 'ralt') { const R = edR(), e = R && R.days[sh.day] && R.days[sh.day].ex[sh.i]; return e || null; }
  if (sh.mode === 'swap') return ui.cur[sh.i] || null;
  if (sh.mode === 'rswap') { const R = edR(); return (R && R.days[sh.day] && R.days[sh.day].ex[sh.i]) || null; }
  return null;
}
function sheetTitle(sh) {
  if (sh.mode === 'coach') return exName(sh.e.n);
  if (sh.mode === 'opts') { const e = ui.cur[sh.i]; return e ? exName(e.n) : ''; }
  if (sh.mode === 'grip') return T('Agarre');
  if (sh.mode === 'rir') return T('Qué es el RIR');
  if (sh.mode === 'time') return T('Hoy tengo poco tiempo');
  if (sh.create) return T('Ejercicio propio');
  if (sh.to) return T('Cambiar ejercicio');
  if (sh.view) return T('Cómo se hace');
  return { ralt: T('Elegir alternativa'), session: T('Añadir ejercicio'), day: T('Añadir ejercicio'), swap: T('Cambiar ejercicio'), rswap: T('Cambiar ejercicio'), browse: T('Catálogo de ejercicios') }[sh.mode];
}
/* Vista previa de una copia antes de importarla. */
function importSheet(p) {
  const li = (l, v) => '<li><b>' + v + '</b> <span class="muted small">' + l + '</span></li>';
  const nothing = !p.ns && !p.nm && !p.nf && !p.na && !p.fixed && p.routines <= 0;
  return '<div class="sheet-bg" data-act="sheetclose"></div><div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="sht"><div class="sheet-h"><h2 id="sht">' + T('Revisar la copia') + '</h2><button class="x" data-act="sheetclose" aria-label="' + T('Cerrar') + '">×</button></div>' +
    '<p>' + (p.name ? '<b>' + esc(p.name) + '</b><br>' : '') + (p.exportedAt ? T('Copia del {d}', { d: fdate(p.exportedAt) }) + '<br>' : '') + (p.from ? T('Sesiones del {a} al {b}', { a: fdate(p.from), b: fdate(p.to) }) : T('La copia no tiene sesiones')) + '</p>' +
    '<ul class="inlist">' + li(T('sesiones en la copia'), p.total) + li(T('sesiones nuevas'), p.ns) + li(T('ya las tienes'), p.dup) + li(T('medidas nuevas'), p.nm) + (p.na ? li(T('actividades nuevas'), p.na) : '') + (p.nf ? li(T('comidas apuntadas nuevas'), p.nf) : '') + li(T('rutinas nuevas'), Math.max(0, p.routines)) + (p.fixed ? li(T('sesiones que recuperan el tipo de serie'), p.fixed) : '') + '</ul>' +
    '<p class="small muted">' + T('Importar suma lo que no tengas ya: no borra nada ni duplica sesiones. La copia es del perfil activo ({n}).', { n: esc(S.profile.name || T('sin nombre')) }) + '</p>' +
    '<div class="row">' + (nothing ? '<p class="small">' + T('Esta copia no añade nada.') + '</p>' : '<button class="btn" data-act="import-yes">' + T('Importar') + '</button>') + '<button class="btn ghost" data-act="sheetclose">' + T('Cancelar') + '</button></div></div>';
}
function renderSheet() {
  const el = $('#sheet'), sh = ui.sheet;
  if (!sh) { el.hidden = true; el.innerHTML = ''; document.body.classList.remove('sheet-open'); return; }
  document.body.classList.add('sheet-open'); el.hidden = false;
  if (sh.mode === 'import') { el.innerHTML = importSheet(sh.p); return; }
  if (sh.mode === 'food') { foodSheet(el); return; }
  if (sh.mode === 'mv') { el.innerHTML = mvSheet(); return; }
  if (sh.mode === 'kcal') { el.innerHTML = kcSheet(); return; }
  if (sh.mode === 'incoming') {
    const r = ui.incoming;
    el.innerHTML = '<div class="sheet-bg" data-act="sheetclose"></div><div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="sht"><div class="sheet-h"><h2 id="sht">' + T('Rutina compartida') + '</h2><button class="x" data-act="sheetclose" aria-label="' + T('Cerrar') + '">×</button></div>' +
      '<p><b>' + esc(r.name) + '</b></p><ul class="inlist">' + r.order.map(k => '<li><b>' + esc(r.days[k].name) + '</b> <span class="muted small">' + plural(r.days[k].ex.length, 'ejercicio', 'ejercicios') + '</span></li>').join('') + '</ul>' +
      '<p class="small muted">' + T('Se añade a Mis rutinas y pasa a ser la activa. Tus otras rutinas y tu historial no cambian.') + '</p><div class="row"><button class="btn" data-act="incoming-use">' + T('Añadir y usar') + '</button><button class="btn ghost" data-act="incoming-keep">' + T('Solo añadir') + '</button><button class="btn ghost" data-act="sheetclose">' + T('Descartar') + '</button></div></div>';
    return;
  }
  let body;
  if (sh.mode === 'opts') body = optsSheet();
  else if (sh.mode === 'coach') body = coachSheet();
  else if (sh.mode === 'grip') body = gripSheet();
  else if (sh.mode === 'rir') body = rirSheet();
  else if (sh.mode === 'time') body = timeSheet();
  else if (sh.create) body = sheetCreate();
  else if (sh.to) body = sheetSwapConfirm();
  else if (sh.view) body = sheetView();
  else body = sheetBody();
  el.innerHTML = '<div class="sheet-bg" data-act="sheetclose"></div><div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="sht"><div class="sheet-h"><h2 id="sht">' + sheetTitle(sh) + '</h2><button class="x" data-act="sheetclose" aria-label="' + T('Cerrar') + '">×</button></div>' + body + '</div>';
  if (sh.mode !== 'opts' && sh.mode !== 'coach' && sh.mode !== 'grip' && sh.mode !== 'rir' && sh.mode !== 'time' && !sh.create && !sh.to && !sh.view) renderSheetList();
}
/* Ejercicios marcados como favoritos (se guardan con los ajustes del perfil). */
function favList() { return Array.isArray(S.settings.favs) ? S.settings.favs : []; }
function toggleFav(n) { const f = favList(); S.settings.favs = f.includes(n) ? f.filter(x => x !== n) : f.concat(n); save(); renderSheet(); }
function rirSheet() {
  return '<p>' + T('Son las repeticiones en reserva: cuántas más podrías haber hecho con buena técnica al terminar la serie.') + '</p>' +
    '<ul class="inlist"><li><b>RIR 2</b> <span class="muted">' + T('Te quedaban dos.') + '</span></li><li><b>RIR 1</b> <span class="muted">' + T('Te quedaba una.') + '</span></li><li><b>RIR 0</b> <span class="muted">' + T('No podías hacer ninguna más.') + '</span></li></ul>';
}
function sheetBody() {
  const sh = ui.sheet, from = swapFrom();
  let h = '';
  if (from) h += '<p class="small muted">' + T('Cambiar {n} por:', { n: '<b>' + esc(exName(from)) + '</b>' }) + '</p>';
  else if (sh.mode === 'ralt' && altBase()) h += '<p class="small muted">' + T('Alternativa para {n}:', { n: '<b>' + esc(exName(altBase().n)) + '</b>' }) + '</p>';
  h += '<input type="search" id="shq" placeholder="' + T('Buscar por nombre, músculo o material') + '" value="' + esc(sh.q) + '" autocomplete="off" aria-label="' + T('Buscar ejercicio') + '">';
  h += '<div class="chips2 scrollx" role="radiogroup" aria-label="' + T('Grupo muscular') + '">' + [['', T('Todos')]].concat(GROUPS.map(g => [g, gLabel(g)])).map(([v, l]) => '<button class="pill" role="radio" aria-checked="' + (sh.g === v) + '" data-act="shg" data-v="' + esc(v) + '">' + esc(l) + '</button>').join('') + '</div>';
  h += '<div class="chips2 scrollx sm" role="radiogroup" aria-label="' + T('Material') + '">' + [['', T('Cualquier material')]].concat(Object.keys(EQUIP).filter(k => k !== 'ot').map(k => [k, L(EQUIP[k])])).map(([v, l]) => '<button class="pill" role="radio" aria-checked="' + (sh.eq === v) + '" data-act="sheq" data-v="' + esc(v) + '">' + esc(l) + '</button>').join('') + '</div>';
  h += '<div class="sheet-list" id="shlist"></div>' + (sh.mode === 'browse' || sh.mode === 'ralt' ? '' : '<button class="btn ghost block" data-act="sheetnew">+ ' + T('Crear ejercicio propio') + '</button>');
  return h;
}
function sheetCreate() {
  const sh = ui.sheet;
  return '<label class="fld" for="nexn">' + T('Nombre') + '<input id="nexn" maxlength="80" value="' + esc(sh.nn || '') + '" autocomplete="off"></label><label class="fld" for="nexg">' + T('Grupo muscular') + sel('nexg', GROUPS.map(g => [g, gLabel(g)]), sh.ng || 'chest') + '</label><label class="fld" for="next">' + T('Cómo lo registras') + sel('next', [['w', T('Peso y repeticiones')], ['reps', T('Solo repeticiones')], ['time', T('Tiempo (segundos)')], ['dist', T('Minutos y km (cardio)')]], sh.nt || 'w') + '</label><div class="row"><button class="btn" data-act="sheetcreate">' + T('Crear y añadir') + '</button><button class="btn ghost" data-act="sheetback">' + T('Volver') + '</button></div>';
}
function sheetView() {
  const sh = ui.sheet, x = exInfo(sh.view); if (!x) return '';
  const pickLabel = sh.mode === 'browse' ? '' : sh.mode === 'swap' || sh.mode === 'rswap' ? T('Elegir este') : T('Añadir');
  const fav = favList().includes(x.id);
  return '<h3 class="gtitle">' + esc(exName(x.id)) + '</h3><button class="favbtn" data-act="fav" data-n="' + esc(x.id) + '" aria-pressed="' + fav + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>' + (fav ? T('En favoritos') : T('Añadir a favoritos')) + '</button>' + (x.custom ? '<p class="small muted">' + T('Ejercicio propio, sin guía.') + '</p>' + videoHtml(x.id) : guideHtml(x)) +
    '<div class="row">' + (pickLabel ? '<button class="btn" data-act="sheetpick" data-n="' + esc(x.id) + '">' + pickLabel + '</button>' : '') + '<button class="btn ghost" data-act="sheetunview">' + T('Volver a la lista') + '</button></div>';
}
function sheetSwapConfirm() {
  const sh = ui.sheet, from = swapFrom(), to = sh.to;
  let h = '<p>' + T('Vas a cambiar {a} por {b}.', { a: '<b>' + esc(exName(from)) + '</b>', b: '<b>' + esc(exName(to)) + '</b>' }) + '</p>';
  if (sh.mode === 'rswap') return h + '<p class="small muted">' + T('Se cambia en la rutina. Se conservan las series, el rango y el descanso, y el historial del ejercicio anterior no se borra.') + '</p><div class="row"><button class="btn" data-act="swap-routine">' + T('Cambiar en la rutina') + '</button><button class="btn ghost" data-act="sheetunpick">' + T('Volver') + '</button></div>';
  const d = S.draft, R = draftRoutine(d), inRoutine = !!(R.days[d.day] && R.days[d.day].ex.some(e => e.n === from || (d.swap || {})[e.n] === from));
  h += '<div class="swapopts"><button class="optcard" data-act="swap-today"><b>' + T('Solo hoy') + '</b><small>' + T('Tu rutina no cambia. La próxima vez volverá a aparecer {n}.', { n: esc(exName(from)) }) + '</small></button>';
  if (inRoutine) h += '<button class="optcard" data-act="swap-both"><b>' + T('Hoy y en la rutina') + '</b><small>' + T('A partir de ahora la rutina «{r}» usará {n}.', { r: esc(R.name), n: esc(exName(to)) }) + '</small></button>';
  return h + '</div><div><button class="btn ghost" data-act="sheetunpick">' + T('Volver') + '</button></div>';
}
function sheetItems() {
  const sh = ui.sheet, q = norm(sh.q);
  return allLib().filter(x => (!sh.g || libGroup(x) === sh.g) && (!sh.eq || x.eq === sh.eq) && (!q || [x.es, x.en, gLabel(libGroup(x)), L(EQUIP[x.eq] || EQUIP.ot), x.p ? L(PATTERNS[x.p]) : ''].concat(x.m.map(mLabel)).some(s => norm(s).includes(q))))
    .sort((a, b) => exName(a.id).localeCompare(exName(b.id), LANG));
}
function inTarget(n) {
  const sh = ui.sheet;
  if (sh.mode === 'day') { const R = edR(); return !!(R && R.days[sh.day] && R.days[sh.day].ex.some(e => e.n === n)); }
  if (sh.mode === 'session' || sh.mode === 'swap') return !!(S.draft && exList(S.draft).some(e => e.n === n));
  if (sh.mode === 'rswap') { const R = edR(); return !!(R && R.days[sh.day] && R.days[sh.day].ex.some(e => e.n === n)); }
  if (sh.mode === 'ralt') { const e = altBase(); return !!(e && (e.n === n || (e.alts || []).includes(n))); }
  return false;
}
function itemHtml(x) {
  const has = inTarget(x.id), meta = [gLabel(libGroup(x)), L(EQUIP[x.eq] || EQUIP.ot)].join(', ');
  return '<div class="shitem"><button class="shmain" data-act="' + (ui.sheet.mode === 'browse' ? 'sheetview' : 'sheetpick') + '" data-n="' + esc(x.id) + '"' + (has ? ' disabled' : '') + '><span><b>' + esc(exName(x.id)) + '</b><small>' + esc(meta) + '</small></span>' + (has ? '<em class="chip up">' + T('Ya está') + '</em>' : ui.sheet.mode === 'browse' ? '<i aria-hidden="true">›</i>' : '<i aria-hidden="true">+</i>') + '</button>' +
    (ui.sheet.mode !== 'browse' && !x.custom ? '<button class="shinfo" data-act="sheetview" data-n="' + esc(x.id) + '" aria-label="' + T('Cómo se hace: {n}', { n: esc(exName(x.id)) }) + '">?</button>' : '') + '</div>';
}
function renderSheetList() {
  const box = $('#shlist'); if (!box) return;
  const sh = ui.sheet, from = swapFrom(), items = sheetItems();
  let h = '';
  const base = altBase();
  if (!sh.q && !sh.g && !sh.eq && sh.mode !== 'swap' && sh.mode !== 'rswap' && sh.mode !== 'ralt') {
    const favs = favList().map(exInfo).filter(Boolean);
    if (favs.length) h += '<div class="eyebrow shsec">' + T('Favoritos') + '</div>' + favs.map(itemHtml).join('') + (sh.mode === 'browse' ? '<div class="eyebrow shsec">' + T('Todo el catálogo') + '</div>' : '');
  }
  if (!base && !sh.q && !sh.g && !sh.eq && (sh.mode === 'session' || sh.mode === 'day')) {
    const seen = new Set(), rec = [];
    sortedSessions().reverse().forEach(s => s.ex.forEach(e => { if (rec.length < 8 && !seen.has(e.n)) { seen.add(e.n); const x = exInfo(e.n); if (x) rec.push(x); } }));
    if (rec.length) h += '<div class="eyebrow shsec">' + T('Recientes') + '</div>' + rec.map(itemHtml).join('') + '<div class="eyebrow shsec">' + T('Todo el catálogo') + '</div>';
  }
  if (base && !sh.q && !sh.g && !sh.eq) {
    const mine = sh.mode === 'ralt' ? [] : (base.alts || []).map(exInfo).filter(Boolean);
    if (mine.length) h += '<div class="eyebrow shsec">' + T('Tus alternativas') + '</div>' + mine.map(itemHtml).join('');
    const alt = alternatives(base.n, [base.n].concat(base.alts || []));
    if (alt.length) h += '<div class="eyebrow shsec">' + T('Alternativas con el mismo patrón o músculo') + '</div>' + alt.map(itemHtml).join('');
    if (mine.length || alt.length) h += '<div class="eyebrow shsec">' + T('Todo el catálogo') + '</div>';
  }
  h += items.length ? items.slice(0, 150).map(itemHtml).join('') + (items.length > 150 ? '<p class="small muted">' + T('Hay más resultados: sigue escribiendo para acotar.') + '</p>' : '')
    : '<p class="empty">' + T('No hay ejercicios con esa búsqueda.') + (sh.mode === 'browse' ? '' : ' ' + T('Puedes crear uno propio.')) + '</p>';
  box.innerHTML = h;
}
function pickExercise(id) {
  const sh = ui.sheet, item = allLib().find(x => x.id === id); if (!item) return;
  if (sh.mode === 'swap' || sh.mode === 'rswap') { if (id === swapFrom()) return; sh.to = id; sh.view = null; renderSheet(); return; }
  if (sh.mode === 'ralt') { const R = edR(), e = altBase(); if (!e || id === e.n) return; e.alts = (e.alts || []).filter(a => a !== id); e.alts.push(id); e.alts = e.alts.slice(-4); ui.rday = sh.day; ui.rex = sh.day + '|' + sh.i; savedRoutine(R); closeSheet(); render(); toast(T('Alternativa añadida: {n}', { n: exName(id) })); return; }
  if (sh.mode === 'day') {
    const R = edR(), D = R && R.days[sh.day]; if (!D) return;
    if (D.ex.some(e => e.n === id)) { toast(T('Ese ejercicio ya está en el día')); return; }
    D.ex.push(newEx(item)); ui.rday = sh.day; ui.rex = sh.day + '|' + (D.ex.length - 1); savedRoutine(R); closeSheet(); render(); toast(T('Añadido: {n}', { n: exName(id) }));
  } else if (sh.mode === 'session') {
    const d = S.draft; if (!d) return;
    if (exList(d).some(e => e.n === id)) { toast(T('Ese ejercicio ya está en la sesión')); return; }
    if (d.skip) delete d.skip[id];
    d.extra = d.extra || []; d.extra.push(newEx(item)); ui.openEx = id; save(); closeSheet(); render(); toast(T('Añadido: {n}', { n: exName(id) }));
  }
}
function createExercise() {
  const sh = ui.sheet, n = ($('#nexn').value || '').trim().slice(0, 80);
  sh.nn = n; sh.ng = $('#nexg').value; sh.nt = $('#next').value;
  if (!n) { toast(T('Escribe el nombre del ejercicio')); return; }
  if (allLib().some(x => norm(x.es) === norm(n) || norm(x.en) === norm(n) || x.id === n)) { toast(T('Ya existe un ejercicio con ese nombre')); return; }
  S.customEx.push({ n, g: sh.ng, t: sh.nt }); save(); sh.create = false; pickExercise(n);
}
/* Cambio de ejercicio en la sesión: solo hoy (d.swap) o también en la rutina. */
function moveDraftData(d, from, to) {
  if (d.grip) delete d.grip[from];
  ['vals', 'rows'].forEach(f => { if (d[f] && d[f][from] != null) { if (d[f][to] == null) d[f][to] = d[f][from]; delete d[f][from]; } });
  if (d.vals[to]) { const t = exInfo(to), tt = t ? t.t : 'w'; if (tt !== 'w') d.vals[to].forEach(v => { if (v) delete v.w; }); }
}
function applySwap(both) { const sh = ui.sheet; doSwap(swapFrom(), sh && sh.to, both); }
function doSwap(from, to, both) {
  const d = S.draft; if (!d || !from || !to || from === to) return;
  if (Array.isArray(d.order)) d.order = d.order.map(n => n === from ? to : n);
  const R = draftRoutine(d), day = R.days[d.day];
  d.swap = d.swap || {};
  const origKey = Object.keys(d.swap).find(k => d.swap[k] === from);
  const baseName = origKey || from, inDay = day && day.ex.find(e => e.n === baseName);
  moveDraftData(d, from, to);
  if (ui.openEx === from) ui.openEx = to;
  if (inDay) {
    if (both) { const i = day.ex.indexOf(inDay); day.ex[i] = swapped(inDay, to); if (inDay.note) day.ex[i].note = inDay.note; delete d.swap[baseName]; savedRoutine(R); }
    else { if (to === baseName) delete d.swap[baseName]; else d.swap[baseName] = to; }
  } else {
    const ex = (d.extra || []).find(e => e.n === from);
    if (ex) { const i = d.extra.indexOf(ex); d.extra[i] = swapped(ex, to); }
    else { d.extra = d.extra || []; d.extra.push(newEx(exInfo(to) || { id: to })); }
  }
  if (d.skip) delete d.skip[to];
  if (ui.guide === 'c:' + from) ui.guide = null;
  save(); if (ui.sheet) closeSheet(); render();
  toast(both ? T('Cambiado hoy y en la rutina') : T('Cambiado solo para hoy'));
}
function applyRoutineSwap() {
  const sh = ui.sheet, R = edR(), D = R && R.days[sh.day], e = D && D.ex[sh.i]; if (!e || !sh.to) return;
  if (D.ex.some((x, j) => j !== sh.i && x.n === sh.to)) { toast(T('Ese ejercicio ya está en el día')); return; }
  const nx = swapped(e, sh.to); if (e.note) nx.note = e.note;
  D.ex[sh.i] = nx; ui.rday = sh.day; ui.rex = sh.day + '|' + sh.i; savedRoutine(R); closeSheet(); render(); toast(T('Ejercicio cambiado en la rutina'));
}
