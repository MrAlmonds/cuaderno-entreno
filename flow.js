'use strict';
/* Cuaderno de entreno · primera vez (guía de inicio), selector de ejercicios y rutinas compartidas. */

/* ---------- guía de inicio ---------- */
function obInit() {
  const pat = S.settings.weekPattern.map(x => x === 'train');
  ui.ob = ui.ob || { step: 1, name: S.profile.name || '', goal: S.profile.goal || 'general', level: S.profile.level || 'beginner', days: pat.some(Boolean) ? pat : [true, false, true, false, true, false, false],
    nutri: 'calc', sex: 'f', age: '', h: '', w: '', act: 2, tpl: ui.incoming ? 'incoming' : null };
  return ui.ob;
}
function vOnboard() {
  const o = obInit(), N = 4;
  let h = '<div class="onb-top"><span class="eyebrow">Paso ' + o.step + ' de ' + N + '</span><div class="obdots" aria-hidden="true">' + [1, 2, 3, 4].map(i => '<i class="' + (i <= o.step ? 'on' : '') + '"></i>').join('') + '</div></div>';
  if (o.step === 1) {
    h += '<section class="card"><h2>Bienvenido a tu cuaderno</h2><p class="muted">Apunta tus series y pesos, sigue tu progreso y ten tu rutina siempre a mano. Todo se guarda en tu teléfono, sin cuentas ni conexión.</p>' +
      '<label class="fld" for="obname">¿Cómo te llamas?<input id="obname" data-ob="name" value="' + esc(o.name) + '" maxlength="30" autocomplete="given-name" placeholder="Tu nombre"></label>' +
      '<div class="eyebrow">¿Cuál es tu objetivo?</div><div class="opts" role="radiogroup" aria-label="Objetivo">' + Object.keys(GOALS).map(k => '<button class="optcard" role="radio" aria-checked="' + (o.goal === k) + '" data-act="ob-goal" data-v="' + k + '"><b>' + GOALS[k].l + '</b><small>' + GOALS[k].d + '</small></button>').join('') + '</div></section>';
    if (P.list.length === 1) h += '<section class="card"><div class="eyebrow">¿Ya usabas el cuaderno?</div><p class="small muted">Si tienes una copia de seguridad, impórtala y sigue donde lo dejaste.</p><div class="row"><label class="btn ghost" for="impfile">Importar mi copia</label><input type="file" id="impfile" accept=".json,application/json,text/plain" hidden></div></section>';
  } else if (o.step === 2) {
    h += '<section class="card"><h2>Tu experiencia</h2><div class="opts" role="radiogroup" aria-label="Nivel">' + Object.keys(LEVELS).map(k => '<button class="optcard" role="radio" aria-checked="' + (o.level === k) + '" data-act="ob-level" data-v="' + k + '"><b>' + LEVELS[k] + '</b><small>' + ({ beginner: 'Menos de un año entrenando', intermediate: 'Entre 1 y 3 años', advanced: 'Más de 3 años' })[k] + '</small></button>').join('') + '</div></section>' +
      '<section class="card"><h2>¿Qué días entrenas?</h2><p class="muted small">Elige los días de la semana en los que quieres ir. Puedes cambiarlo cuando quieras.</p><div class="weekedit" role="group" aria-label="Días de entreno">' + o.days.map((v, i) => '<button data-act="ob-day" data-i="' + i + '" class="' + (v ? 'train' : 'rest') + '" aria-pressed="' + v + '" aria-label="' + DAYLONG[i] + '"><b>' + DAYN[i] + '</b><span>' + (v ? 'Entreno' : 'Libre') + '</span></button>').join('') + '</div><p><b>' + o.days.filter(Boolean).length + '</b> ' + (o.days.filter(Boolean).length === 1 ? 'día' : 'días') + ' por semana</p></section>';
  } else if (o.step === 3) {
    h += '<section class="card"><h2>Nutrición</h2><p class="muted small">Si quieres, te propongo calorías y macros según tu objetivo. Es solo orientativo y lo puedes cambiar o apagar después.</p><div class="opts" role="radiogroup" aria-label="Nutrición">' +
      [['calc', 'Calcular mis objetivos', 'Con tu edad, altura y peso'], ['off', 'No quiero seguir la comida', 'Solo entrenamiento']].map(([k, l, d]) => '<button class="optcard" role="radio" aria-checked="' + (o.nutri === k) + '" data-act="ob-nutri" data-v="' + k + '"><b>' + l + '</b><small>' + d + '</small></button>').join('') + '</div></section>';
    if (o.nutri === 'calc') h += '<section class="card"><div class="calc"><label class="fld" for="o-sex">Sexo' + sel('o-sex', [['f', 'Mujer'], ['m', 'Hombre']], o.sex, 'data-ob="sex"') + '</label><label class="fld" for="o-age">Edad<input id="o-age" data-ob="age" inputmode="numeric" value="' + esc(o.age) + '" placeholder="30"></label><label class="fld" for="o-h">Altura (cm)<input id="o-h" data-ob="h" inputmode="numeric" value="' + esc(o.h) + '" placeholder="170"></label><label class="fld" for="o-w">Peso (kg)<input id="o-w" data-ob="w" inputmode="decimal" value="' + esc(o.w) + '" placeholder="70"></label></div>' +
      '<label class="fld" for="o-act">Actividad fuera del gimnasio' + sel('o-act', [[1, 'Sedentaria (oficina, poco movimiento)'], [2, 'Ligera (algo de paseo)'], [3, 'Moderada (de pie o caminando mucho)'], [4, 'Alta (trabajo físico)']], o.act, 'data-ob="act"') + '</label></section>';
  } else {
    const wk = o.days.filter(Boolean).length || 3;
    h += '<section class="card"><h2>Tu rutina</h2><p class="muted small">Elige una para empezar. Luego puedes cambiar cualquier ejercicio, serie o día.</p><div class="opts one" role="radiogroup" aria-label="Rutina">';
    if (ui.incoming) h += '<button class="optcard" role="radio" aria-checked="' + (o.tpl === 'incoming') + '" data-act="ob-tpl" data-v="incoming"><b>' + esc(ui.incoming.name) + '</b><small>Rutina que te han compartido · ' + ui.incoming.order.length + ' días</small></button>';
    TEMPLATES.filter(t => !t.original).sort((a, b) => Math.abs(a.perWeek - wk) - Math.abs(b.perWeek - wk)).forEach(t => {
      h += '<button class="optcard" role="radio" aria-checked="' + (o.tpl === t.id) + '" data-act="ob-tpl" data-v="' + t.id + '"><b>' + esc(t.name) + '</b><small>' + esc(t.level) + ' · ' + t.days.length + ' días · ' + esc(t.desc) + '</small></button>';
    });
    h += '<button class="optcard" role="radio" aria-checked="' + (o.tpl === 'empty') + '" data-act="ob-tpl" data-v="empty"><b>Crearla yo desde cero</b><small>Empieza vacía y añade tus ejercicios</small></button></div>';
    if (!ui.incoming) h += '<details class="more"><summary class="link">Tengo un código o enlace de rutina</summary><label class="fld" for="obcode" style="margin-top:8px">Enlace o código<textarea id="obcode" data-ob="code" rows="2">' + esc(o.code || '') + '</textarea></label><div><button class="btn ghost small" data-act="ob-code">Usar este código</button></div></details>';
    h += '</section>';
  }
  h += '<div class="obnav">' + (o.step > 1 ? '<button class="btn ghost" data-act="ob-prev">Atrás</button>' : (P.list.length > 1 ? '<button class="btn ghost" data-act="ob-cancel">Cancelar</button>' : '<span></span>')) + (o.step < N ? '<button class="btn" data-act="ob-next">Siguiente</button>' : '<button class="btn" data-act="ob-finish">Empezar</button>') + '</div>';
  view.innerHTML = h;
}
function obNext() {
  const o = ui.ob;
  if (o.step === 1 && !o.name.trim()) { toast('Escribe tu nombre'); $('#obname') && $('#obname').focus(); return; }
  if (o.step === 2 && !o.days.some(Boolean)) { toast('Elige al menos un día de entreno'); return; }
  if (o.step === 3 && o.nutri === 'calc') {
    const a = num(o.age), hh = num(o.h), w = num(o.w);
    if (!(a >= 14 && a <= 99) || !(hh >= 120 && hh <= 230) || !(w >= 30 && w <= 250)) { toast('Revisa la edad, la altura y el peso'); return; }
  }
  o.step++; render(); window.scrollTo(0, 0);
}
function obFinish() {
  const o = ui.ob; let r = null;
  if (o.tpl === 'incoming' && ui.incoming) r = clone(ui.incoming);
  else if (o.tpl === 'empty') r = { name: 'Mi rutina', order: [], days: {} };
  else if (o.tpl) { const t = TEMPLATES.find(x => x.id === o.tpl); if (t) r = templateRoutine(t); }
  if (!r) { toast('Elige una rutina o empieza desde cero'); return; }
  S.profile = Object.assign(S.profile, { name: o.name.trim().slice(0, 30), goal: o.goal, level: o.level, onboarded: true });
  S.settings.weekPattern = o.days.map(v => v ? 'train' : 'rest');
  if (o.nutri === 'calc') {
    const c = calcNutrition({ sex: o.sex, age: num(o.age), h: num(o.h), w: num(o.w), act: +o.act, goal: o.goal });
    ['train', 'bike', 'rest'].forEach(k => { S.settings.targets[k] = { label: c[k].label, kcal: c[k].kcal, p: c[k].p, c: c[k].c, f: c[k].f }; });
    S.settings.nutrition = true;
    if (num(o.w)) S.metrics.push({ id: today() + '-' + uid(), date: today(), ts: Date.now(), weight: num(o.w) });
  } else S.settings.nutrition = false;
  S.routine = r; ui.incoming = null; ui.ob = null; ui.tab = 'hoy'; ui.sub = null;
  const me = P.list.find(p => p.id === P.active); if (me) me.name = S.profile.name;
  saveIdx(); flush(); render(); window.scrollTo(0, 0); toast('Todo listo, ' + S.profile.name);
}

/* ---------- selector de ejercicios ---------- */
function openPicker(mode, day) { ui.sheet = { mode, day, q: '', g: '', create: false }; renderSheet(); const q = $('#shq'); if (q) q.focus(); }
function closeSheet() { ui.sheet = null; ui.incomingModal = false; renderSheet(); }
function renderSheet() {
  const el = $('#sheet'), sh = ui.sheet;
  if (!sh) { el.hidden = true; el.innerHTML = ''; document.body.classList.remove('sheet-open'); return; }
  document.body.classList.add('sheet-open'); el.hidden = false;
  if (sh.mode === 'incoming') {
    const r = ui.incoming;
    el.innerHTML = '<div class="sheet-bg" data-act="sheetclose"></div><div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="sht"><div class="sheet-h"><h2 id="sht">Rutina compartida</h2><button class="x" data-act="sheetclose" aria-label="Cerrar">×</button></div>' +
      '<p><b>' + esc(r.name) + '</b></p><ul class="inlist">' + r.order.map(k => '<li><b>' + esc(r.days[k].name) + '</b> <span class="muted small">' + r.days[k].ex.length + ' ejercicios</span></li>').join('') + '</ul>' +
      '<p class="small muted">Se usará como tu rutina activa. La que tienes ahora se guarda por si quieres volver a ella, y tu historial no cambia.</p><div class="row"><button class="btn" data-act="incoming-use">Usar esta rutina</button><button class="btn ghost" data-act="sheetclose">Descartar</button></div></div>';
    return;
  }
  el.innerHTML = '<div class="sheet-bg" data-act="sheetclose"></div><div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="sht"><div class="sheet-h"><h2 id="sht">' + (sh.create ? 'Ejercicio propio' : 'Añadir ejercicio') + '</h2><button class="x" data-act="sheetclose" aria-label="Cerrar">×</button></div>' + (sh.create ? sheetCreate() : sheetBody()) + '</div>';
  if (!sh.create) renderSheetList();
}
function sheetBody() {
  const sh = ui.sheet;
  return '<input type="search" id="shq" placeholder="Buscar ejercicio" value="' + esc(sh.q) + '" autocomplete="off" aria-label="Buscar ejercicio"><div class="chips2 scrollx" role="radiogroup" aria-label="Músculo">' +
    [['', 'Todos']].concat(GROUPS.map(g => [g, g])).map(([v, l]) => '<button class="pill" role="radio" aria-checked="' + (sh.g === v) + '" data-act="shg" data-v="' + esc(v) + '">' + esc(l) + '</button>').join('') +
    '</div><div class="sheet-list" id="shlist"></div><button class="btn ghost block" data-act="sheetnew">+ Crear ejercicio propio</button>';
}
function sheetCreate() {
  const sh = ui.sheet;
  return '<label class="fld" for="nexn">Nombre<input id="nexn" maxlength="80" value="' + esc(sh.nn || '') + '" autocomplete="off"></label><label class="fld" for="nexg">Músculo principal' + sel('nexg', GROUPS.map(g => [g, g]), sh.ng || 'Pecho') + '</label><label class="fld" for="next">Cómo lo registras' + sel('next', [['w', 'Peso y repeticiones'], ['reps', 'Solo repeticiones'], ['time', 'Tiempo (segundos)']], sh.nt || 'w') + '</label><div class="row"><button class="btn" data-act="sheetcreate">Crear y añadir</button><button class="btn ghost" data-act="sheetback">Volver</button></div>';
}
function sheetItems() {
  const sh = ui.sheet, q = norm(sh.q);
  return allLib().filter(x => (!sh.g || x.g === sh.g) && (!q || norm(x.n).includes(q) || norm(x.g).includes(q) || norm(x.eq).includes(q)));
}
function inTarget(n) {
  const sh = ui.sheet;
  if (sh.mode === 'day') return !!(S.routine.days[sh.day] && S.routine.days[sh.day].ex.some(e => e.n === n));
  return !!(S.draft && exList(S.draft).some(e => e.n === n));
}
function renderSheetList() {
  const box = $('#shlist'); if (!box) return;
  const items = sheetItems();
  box.innerHTML = items.length ? items.slice(0, 80).map(x => { const has = inTarget(x.n); return '<button class="shitem" data-act="sheetpick" data-n="' + esc(x.n) + '"' + (has ? ' aria-describedby="shhas"' : '') + '><span><b>' + esc(x.n) + '</b><small>' + esc(x.g) + ' · ' + esc(x.eq) + '</small></span>' + (has ? '<em class="chip up">Ya está</em>' : '<i aria-hidden="true">+</i>') + '</button>'; }).join('') + (items.length > 80 ? '<p class="small muted">Hay más resultados: sigue escribiendo para acotar.</p>' : '') + '<span id="shhas" hidden>Este ejercicio ya está en la lista</span>'
    : '<p class="empty">No hay ejercicios con esa búsqueda. Puedes crear uno propio.</p>';
}
function pickExercise(name) {
  const sh = ui.sheet, item = allLib().find(x => x.n === name); if (!item) return;
  if (sh.mode === 'day') {
    const D = S.routine.days[sh.day]; if (!D) return;
    if (D.ex.some(e => e.n === name)) { toast('Ese ejercicio ya está en el día'); return; }
    D.ex.push(newEx(item)); ui.rday = sh.day; ui.rex = sh.day + '|' + (D.ex.length - 1); save(); closeSheet(); render(); toast('Añadido: ' + name);
  } else {
    const d = S.draft; if (!d) return;
    if (exList(d).some(e => e.n === name)) { toast('Ese ejercicio ya está en la sesión'); return; }
    if (d.skip) delete d.skip[name];
    d.extra = d.extra || []; d.extra.push(newEx(item)); save(); closeSheet(); render(); toast('Añadido: ' + name);
  }
}
function createExercise() {
  const sh = ui.sheet, n = ($('#nexn').value || '').trim().slice(0, 80);
  sh.nn = n; sh.ng = $('#nexg').value; sh.nt = $('#next').value;
  if (!n) { toast('Escribe el nombre del ejercicio'); return; }
  if (allLib().some(x => norm(x.n) === norm(n))) { toast('Ya existe un ejercicio con ese nombre'); return; }
  S.customEx.push({ n, g: sh.ng, t: sh.nt }); save(); sh.create = false; pickExercise(n);
}
