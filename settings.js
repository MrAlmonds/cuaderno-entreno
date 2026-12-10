'use strict';
/* Cuaderno de entreno · Ajustes: perfiles, editor de rutina, plantillas, nutrición, semana, datos, herramientas y preferencias. */
const SUBTITLES = { perfil: 'Perfiles', rutina: 'Mi rutina', plantillas: 'Plantillas', nutri: 'Nutrición', semana: 'Mi semana', datos: 'Copia y datos', tools: 'Herramientas', prefs: 'Preferencias' };
const back = () => '<button class="back" data-act="back">‹ Ajustes</button>';
const mrow = (v, t, s) => '<button class="mrow" data-act="sub" data-v="' + v + '"><span><b>' + t + '</b><small>' + s + '</small></span><i aria-hidden="true">›</i></button>';
const sel = (id, opts, cur, attrs) => '<select id="' + id + '" ' + (attrs || '') + '>' + opts.map(([v, l]) => '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';

function vAjustes() {
  if (!ui.sub) return subMenu();
  ({ perfil: subPerfil, rutina: subRutina, plantillas: subPlantillas, nutri: subNutri, semana: subSemana, datos: subDatos, tools: subTools, prefs: subPrefs })[ui.sub]();
}
function subMenu() {
  const R = S.routine, le = S.settings.lastExport, pat = S.settings.weekPattern.filter(x => x === 'train').length;
  let h = '<section class="menu">' +
    mrow('perfil', esc(S.profile.name || 'Tu perfil'), esc(GOALS[S.profile.goal].l) + (P.list.length > 1 ? ' · ' + P.list.length + ' perfiles en este móvil' : '')) +
    mrow('rutina', 'Mi rutina', R.order.length ? esc(R.name) + ' · ' + R.order.length + (R.order.length === 1 ? ' día' : ' días') : 'Sin rutina todavía') +
    mrow('plantillas', 'Plantillas y rutinas guardadas', 'Cambia de rutina o importa la de otra persona') +
    mrow('semana', 'Mi semana', pat + (pat === 1 ? ' sesión' : ' sesiones') + ' por semana') +
    mrow('nutri', 'Nutrición', S.settings.nutrition ? 'Calorías y macros activados' : 'Desactivada') +
    mrow('tools', 'Herramientas', 'Calculadora de 1RM y de discos') +
    mrow('datos', 'Copia y datos', le ? 'Última copia: ' + fdate(le.slice(0, 10)) : 'Aún sin copia de seguridad') +
    mrow('prefs', 'Preferencias', 'Tema, sonido, instalar y compartir la app') + '</section>';
  h += '<p class="small muted" style="text-align:center">Cuaderno de entreno ' + APP_VERSION + ' · funciona sin conexión</p>';
  view.innerHTML = h;
}

/* ---------- perfiles ---------- */
function subPerfil() {
  const pr = S.profile;
  let h = back() + '<section class="card"><div class="eyebrow">Tu perfil</div>' +
    '<label class="fld" for="pname">Nombre<input id="pname" value="' + esc(pr.name) + '" maxlength="30" autocomplete="off"></label>' +
    '<label class="fld" for="pgoal">Objetivo' + sel('pgoal', Object.keys(GOALS).map(k => [k, GOALS[k].l]), pr.goal, 'data-pf="goal"') + '</label>' +
    '<label class="fld" for="plevel">Nivel' + sel('plevel', Object.keys(LEVELS).map(k => [k, LEVELS[k]]), pr.level, 'data-pf="level"') + '</label></section>';
  h += '<section class="card"><div class="eyebrow">Perfiles en este móvil</div><p class="small muted">Cada perfil tiene sus propias rutinas, sesiones y medidas. Los datos se guardan solo en este teléfono.</p><div class="plist">';
  P.list.forEach(p => {
    const act = p.id === P.active;
    h += '<div class="prow' + (act ? ' on' : '') + '"><span class="avatar" aria-hidden="true">' + esc((p.name || '?').trim().slice(0, 1).toUpperCase() || '?') + '</span><span class="pn"><b>' + esc(p.name || 'Sin nombre') + '</b>' + (act ? '<small>Perfil activo</small>' : '') + '</span>';
    if (!act) h += '<button class="btn ghost small" data-act="useprof" data-id="' + esc(p.id) + '">Usar</button>';
    if (P.list.length > 1) h += ui.confirm === 'pd:' + p.id ? '<button class="btn danger small" data-act="delprof-yes" data-id="' + esc(p.id) + '">Borrar</button><button class="btn ghost small" data-act="cancel">No</button>' : '<button class="x" data-act="delprof" data-id="' + esc(p.id) + '" aria-label="Borrar perfil ' + esc(p.name || '') + '">×</button>';
    h += '</div>';
  });
  h += '</div><div><button class="btn" data-act="addprof">+ Añadir perfil</button></div></section>';
  view.innerHTML = h;
}

/* ---------- editor de rutina ---------- */
function exSummary(e) {
  const t = tType(e), rg = e.lo === e.hi ? e.lo : e.lo + '-' + e.hi;
  return (e.s || 1) + ' × ' + rg + (t === 'time' ? ' s' : '') + (e.per ? ' ' + e.per : '') + (e.rir ? ' · RIR ' + e.rir : '') + (e.rest ? ' · ' + mmss(e.rest) : '') + ' · ' + groupOf(e.n);
}
function subRutina() {
  const R = S.routine;
  let h = back() + '<section class="card"><label class="fld" for="rname">Nombre de la rutina<input id="rname" value="' + esc(R.name) + '" maxlength="60"></label>' +
    '<div class="row"><button class="btn" data-act="sharelink">Compartir</button><button class="btn ghost" data-act="sharecode">Copiar código</button><button class="btn ghost" data-act="sharefile">Descargar archivo</button></div>';
  if (ui.shareText) h += '<label class="fld" for="sharebox">Copia este texto y envíalo<textarea id="sharebox" readonly rows="3">' + esc(ui.shareText) + '</textarea></label>';
  h += '<p class="small muted">Quien lo reciba lo abre en su Cuaderno y se añade a su cuenta como rutina nueva, sin tocar sus datos.</p></section>';
  if (!R.order.length) h += '<p class="empty">Esta rutina no tiene días. Añade el primero o elige una plantilla.</p>';
  R.order.forEach((k, di) => {
    const D = R.days[k], open = ui.rday === k;
    h += '<details class="rday"' + (open ? ' open' : '') + ' data-rday="' + esc(k) + '"><summary><span class="dcode">' + esc(k) + '</span><span class="dn"><b>' + esc(D.name) + '</b><small>' + D.ex.length + ' ejercicios · ' + D.ex.reduce((a, e) => a + (e.s || 0), 0) + ' series</small></span></summary>';
    h += '<label class="fld" for="rdn-' + k + '" style="margin-bottom:6px">Nombre del día<input id="rdn-' + k + '" data-rdn="' + esc(k) + '" value="' + esc(D.name) + '"></label>';
    D.ex.forEach((e, i) => {
      const id = 'r-' + k + '-' + i, o = ui.rex === k + '|' + i, d = 'data-rd="' + esc(k) + '" data-ri="' + i + '"';
      h += '<div class="rexrow"><button class="rexsum" data-act="rexopen" data-d="' + esc(k) + '" data-i="' + i + '" aria-expanded="' + o + '"><span><b>' + esc(e.n) + '</b><small>' + esc(exSummary(e)) + (e.ss ? ' · superserie' : '') + (e.nf ? ' · sin fallo' : '') + '</small></span><i aria-hidden="true">' + (o ? '⌃' : '⌄') + '</i></button>';
      if (o) {
        h += '<div class="rex"><label class="fld name" for="' + id + '-n">Ejercicio<input id="' + id + '-n" ' + d + ' data-rf="n" value="' + esc(e.n) + '"></label>' +
          '<label class="fld" for="' + id + '-s">Series<input id="' + id + '-s" ' + d + ' data-rf="s" inputmode="numeric" value="' + esc(e.s) + '"></label>' +
          '<label class="fld" for="' + id + '-lo">Mín.<input id="' + id + '-lo" ' + d + ' data-rf="lo" inputmode="numeric" value="' + esc(e.lo) + '"></label>' +
          '<label class="fld" for="' + id + '-hi">Máx.<input id="' + id + '-hi" ' + d + ' data-rf="hi" inputmode="numeric" value="' + esc(e.hi) + '"></label>' +
          '<label class="fld" for="' + id + '-rir">RIR<input id="' + id + '-rir" ' + d + ' data-rf="rir" value="' + esc(e.rir || '') + '"></label>' +
          '<label class="fld" for="' + id + '-rest">Desc. (s)<input id="' + id + '-rest" ' + d + ' data-rf="rest" inputmode="numeric" value="' + esc(e.rest || '') + '"></label>' +
          '<label class="fld" for="' + id + '-t">Tipo' + sel(id + '-t', [['w', 'Peso'], ['reps', 'Reps'], ['time', 'Tiempo']], tType(e), d + ' data-rf="t"') + '</label>' +
          '<label class="fld" for="' + id + '-g">Músculo' + sel(id + '-g', GROUPS.map(g => [g, g]), groupOf(e.n), d + ' data-rf="g"') + '</label>' +
          '<div class="acts"><button class="link" data-act="exup" data-d="' + esc(k) + '" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + '>↑ Subir</button><button class="link" data-act="exdown" data-d="' + esc(k) + '" data-i="' + i + '"' + (i === D.ex.length - 1 ? ' disabled' : '') + '>↓ Bajar</button><button class="link" data-act="exss" data-d="' + esc(k) + '" data-i="' + i + '">' + (e.ss ? 'Quitar superserie' : 'Superserie') + '</button><button class="link" data-act="exnf" data-d="' + esc(k) + '" data-i="' + i + '">' + (e.nf ? 'Con fallo' : 'Sin fallo') + '</button><button class="link danger-t" data-act="exdel" data-d="' + esc(k) + '" data-i="' + i + '">Quitar</button></div></div>';
      }
      h += '</div>';
    });
    h += '<div class="row dayacts"><button class="btn ghost small" data-act="exadd" data-d="' + esc(k) + '">+ Añadir ejercicio</button></div>';
    h += '<div class="row dayacts2"><button class="link" data-act="dayup" data-d="' + esc(k) + '"' + (di === 0 ? ' disabled' : '') + '>↑ Subir día</button><button class="link" data-act="daydown" data-d="' + esc(k) + '"' + (di === R.order.length - 1 ? ' disabled' : '') + '>↓ Bajar día</button><button class="link" data-act="daydup" data-d="' + esc(k) + '">Duplicar día</button>' +
      (ui.confirm === 'dd:' + k ? '<button class="btn danger small" data-act="daydel-yes" data-d="' + esc(k) + '">Sí, borrar día</button><button class="btn ghost small" data-act="cancel">No</button>' : '<button class="link danger-t" data-act="daydel" data-d="' + esc(k) + '">Borrar día</button>') + '</div></details>';
  });
  h += '<div class="row"><button class="btn" data-act="dayadd">+ Añadir día</button><button class="btn ghost" data-act="sub" data-v="plantillas">Cambiar de rutina</button></div>';
  h += '<p class="small muted">Si cambias el nombre de un ejercicio, también cambia en tu historial, así no pierdes la progresión. Al borrar un día o un ejercicio, el historial se conserva.</p>';
  view.innerHTML = h;
}

/* ---------- plantillas, importar y rutinas guardadas ---------- */
function subPlantillas() {
  const wk = weeklyGoal();
  let h = back() + '<section class="card"><div class="eyebrow">Importar una rutina</div><p class="small muted">Pega el enlace o el código que te ha enviado otra persona, o abre su archivo.</p>' +
    '<label class="fld" for="impr">Enlace o código<textarea id="impr" rows="2" placeholder="https://…#r=… o el código"></textarea></label>' +
    '<div class="row"><button class="btn" data-act="importr">Importar</button><label class="btn ghost" for="imprfile">Abrir archivo</label><input type="file" id="imprfile" accept=".json,application/json,text/plain" hidden></div></section>';
  h += '<section class="card"><div class="eyebrow">Plantillas</div><p class="small muted">Se ordenan según tus sesiones por semana (' + wk + '). Usar una plantilla guarda tu rutina actual para que puedas volver a ella.</p><div class="tpls">';
  TEMPLATES.slice().sort((a, b) => Math.abs(a.perWeek - wk) - Math.abs(b.perWeek - wk)).forEach(t => {
    const n = t.original ? ORIGINAL_ROUTINE.order.length : t.days.length;
    h += '<div class="tpl"><div class="tpltop"><b>' + esc(t.name) + '</b><span class="chip ss">' + esc(t.level) + '</span></div><p class="small muted">' + esc(t.desc) + '</p><p class="small">' + n + ' días · ' + t.perWeek + ' por semana</p>' +
      (ui.confirm === 'tp:' + t.id ? '<div class="row"><button class="btn danger small" data-act="usetpl-yes" data-id="' + t.id + '">Sí, usar esta</button><button class="btn ghost small" data-act="cancel">Cancelar</button></div>' : '<div><button class="btn ghost small" data-act="usetpl" data-id="' + t.id + '">Usar plantilla</button></div>') + '</div>';
  });
  h += '</div></section>';
  h += '<section class="card"><div class="eyebrow">Mis rutinas guardadas</div>';
  if (!S.savedRoutines.length) h += '<p class="empty">Cuando cambies de rutina, la anterior queda aquí.</p>';
  S.savedRoutines.forEach(x => {
    h += '<div class="prow"><span class="pn"><b>' + esc(x.name) + '</b><small>' + x.routine.order.length + ' días · guardada el ' + fdate(ds(new Date(x.savedAt))) + '</small></span><button class="btn ghost small" data-act="usesaved" data-id="' + esc(x.id) + '">Usar</button><button class="x" data-act="delsaved" data-id="' + esc(x.id) + '" aria-label="Borrar rutina guardada ' + esc(x.name) + '">×</button></div>';
  });
  view.innerHTML = h + '</section>';
}

/* ---------- semana ---------- */
function subSemana() {
  const pat = S.settings.weekPattern, tg = S.settings.targets;
  let h = back() + '<section class="card"><div class="eyebrow">Tu semana tipo</div><p class="small muted">Toca cada día para cambiarlo. Sirve para elegir los objetivos de nutrición de cada día y para calcular tu objetivo semanal y tu racha.</p><div class="weekedit">';
  pat.forEach((v, i) => { h += '<button data-act="wday" data-i="' + i + '" class="' + v + '" aria-label="' + DAYLONG[i] + ': ' + esc(tg[v].label) + '"><b>' + DAYN[i] + '</b><span>' + esc(tg[v].label.slice(0, 7)) + '</span></button>'; });
  h += '</div><p><b>Objetivo semanal:</b> ' + weeklyGoal() + (weeklyGoal() === 1 ? ' sesión de entreno' : ' sesiones de entreno') + '.</p></section>';
  view.innerHTML = h;
}

/* ---------- nutrición ---------- */
function subNutri() {
  const tg = S.settings.targets, c = ui.calc = ui.calc || { sex: 'f', age: '', h: '', w: '', act: 2 };
  if (!c.w) { const lw = S.metrics.filter(m => m.weight != null).sort((a, b) => a.date < b.date ? -1 : 1).pop(); if (lw) c.w = fmtIn(lw.weight); }
  let h = back() + '<section class="card"><label class="row" for="nutri"><input type="checkbox" id="nutri"' + (S.settings.nutrition ? ' checked' : '') + '> Mostrar calorías y macros en Hoy</label></section>';
  h += '<section class="card"><div class="eyebrow">Calculadora orientativa</div><p class="small muted">Estima tus calorías con la fórmula de Mifflin-St Jeor y tu objetivo (' + esc(GOALS[S.profile.goal].l.toLowerCase()) + '). Es una referencia general, no sustituye a un dietista ni a un médico.</p>' +
    '<div class="calc"><label class="fld" for="c-sex">Sexo' + sel('c-sex', [['f', 'Mujer'], ['m', 'Hombre']], c.sex, 'data-calc="sex"') + '</label>' +
    '<label class="fld" for="c-age">Edad<input id="c-age" data-calc="age" inputmode="numeric" value="' + esc(c.age) + '" placeholder="30"></label>' +
    '<label class="fld" for="c-h">Altura (cm)<input id="c-h" data-calc="h" inputmode="numeric" value="' + esc(c.h) + '" placeholder="170"></label>' +
    '<label class="fld" for="c-w">Peso (kg)<input id="c-w" data-calc="w" inputmode="decimal" value="' + esc(c.w) + '" placeholder="70"></label></div>' +
    '<label class="fld" for="c-act">Actividad fuera del gimnasio' + sel('c-act', [[1, 'Sedentaria (oficina, poco movimiento)'], [2, 'Ligera (algo de paseo)'], [3, 'Moderada (de pie o caminando mucho)'], [4, 'Alta (trabajo físico)']], c.act, 'data-calc="act"') + '</label>' +
    '<div><button class="btn ghost" data-act="calcnutri">Calcular</button></div>';
  if (ui.calcRes) {
    const r = ui.calcRes;
    h += '<div class="calcres"><p class="small muted">Mantenimiento estimado: <b>' + r.maint + ' kcal</b>. Propuesta para tu objetivo:</p><div class="tgt"><span class="h">Día</span><span class="h">kcal</span><span class="h">Prot.</span><span class="h">Carb.</span><span class="h">Grasa</span>' +
      ['train', 'bike', 'rest'].map(k => '<span>' + esc(r[k].label) + '</span><b>' + r[k].kcal + '</b><b>' + r[k].p + '</b><b>' + r[k].c + '</b><b>' + r[k].f + '</b>').join('') + '</div><div><button class="btn" data-act="applynutri">Usar estos objetivos</button></div></div>';
  }
  h += '</section><section class="card"><div class="eyebrow">Objetivos de cada día</div><div class="tgt"><span class="h">Día</span><span class="h">kcal</span><span class="h">Prot.</span><span class="h">Carb.</span><span class="h">Grasa</span>';
  ['train', 'bike', 'rest'].forEach(k => { h += '<input id="tgl-' + k + '" data-tgl="' + k + '" value="' + esc(tg[k].label) + '" maxlength="14" aria-label="Nombre del tipo de día">' + ['kcal', 'p', 'c', 'f'].map(f => '<input id="tg-' + k + '-' + f + '" data-tg="' + k + '" data-tf="' + f + '" inputmode="numeric" value="' + esc(tg[k][f]) + '" aria-label="' + esc(tg[k].label + ' ' + f) + '">').join(''); });
  h += '</div></section><section class="card"><div class="eyebrow">Metas corporales (opcional)</div><div class="row"><label class="fld" for="weightgoal" style="flex:1">Peso objetivo (kg)<input id="weightgoal" inputmode="decimal" value="' + esc(fmtIn(S.settings.weightGoal)) + '" placeholder="—"></label><label class="fld" for="waistgoal" style="flex:1">Cintura objetivo (cm)<input id="waistgoal" inputmode="decimal" value="' + esc(fmtIn(S.settings.waistGoal)) + '" placeholder="—"></label></div></section>';
  view.innerHTML = h;
}

/* ---------- datos ---------- */
function subDatos() {
  const le = S.settings.lastExport;
  let h = back() + '<section class="card"><div class="eyebrow">Copia de seguridad</div><p>Tus datos viven solo en este teléfono. Exporta una copia cada par de semanas y guárdala en iCloud, Drive o donde prefieras.</p><p class="small muted">' + (le ? 'Última copia: ' + fdate(le.slice(0, 10)) : 'Aún no has hecho ninguna copia.') + ' · ' + S.sessions.length + ' sesiones · ' + S.metrics.length + ' medidas</p>';
  h += '<div class="row"><button class="btn" data-act="export">Exportar copia</button><label class="btn ghost" for="impfile">Importar archivo</label><input type="file" id="impfile" accept=".json,application/json,text/plain" hidden></div>';
  h += '<details><summary class="small" style="cursor:pointer;color:var(--accent);font-weight:700">Pegar una copia como texto</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px"><textarea id="imptext" placeholder=\'{"sessions":[…],"metrics":[…]}\'></textarea><div><button class="btn ghost small" data-act="importtext">Importar texto</button></div></div></details>';
  h += '<p class="small muted">Importar suma lo que no tengas ya: no borra nada ni duplica sesiones. La copia es del perfil activo (' + esc(S.profile.name || 'sin nombre') + ').</p></section>';
  h += '<section class="card"><div class="eyebrow">Borrar datos</div><p class="small muted">Borra las sesiones, medidas y ajustes de este perfil. Exporta antes una copia.</p>' + (ui.confirm === 'wipe' ? '<div class="row"><button class="btn danger small" data-act="wipe-yes">Borrar todo definitivamente</button><button class="btn ghost small" data-act="cancel">Cancelar</button></div>' : '<div><button class="btn danger small" data-act="wipe">Borrar los datos de este perfil</button></div>') + '</section>';
  view.innerHTML = h;
}

/* ---------- herramientas ---------- */
function subTools() {
  const t = ui.tools = ui.tools || { w: '', r: '', pw: '', pb: '20' };
  view.innerHTML = back() + '<section class="card"><div class="eyebrow">Calculadora de 1RM</div><p class="small muted">Estima el peso máximo para una repetición a partir de una serie.</p><div class="row2"><label class="fld" for="t1w">Peso (kg)<input id="t1w" data-tool="w" inputmode="decimal" value="' + esc(t.w) + '"></label><label class="fld" for="t1r">Repeticiones<input id="t1r" data-tool="r" inputmode="numeric" value="' + esc(t.r) + '"></label></div><div id="t1out" aria-live="polite"></div></section>' +
    '<section class="card"><div class="eyebrow">Calculadora de discos</div><p class="small muted">Qué discos poner a cada lado de la barra.</p><div class="row2"><label class="fld" for="tpw">Peso total (kg)<input id="tpw" data-tool="pw" inputmode="decimal" value="' + esc(t.pw) + '"></label><label class="fld" for="tpb">Barra (kg)<input id="tpb" data-tool="pb" inputmode="decimal" value="' + esc(t.pb) + '"></label></div><div id="tpout" aria-live="polite"></div></section>';
  updateTools();
}
function updateTools() {
  const t = ui.tools, w = num(t.w), r = num(t.r), o1 = $('#t1out'), o2 = $('#tpout');
  if (o1) {
    if (w > 0 && r >= 1 && r <= 30) {
      const ep = w * (1 + r / 30), br = r < 37 ? w * 36 / (37 - r) : ep, rm = (ep + br) / 2;
      o1.innerHTML = '<div class="stats">' + stat(fmt(rm) + ' kg', '1RM estimado') + stat(fmt(ep) + ' kg', 'Epley') + stat(fmt(br) + ' kg', 'Brzycki') + '</div><table class="t"><thead><tr><th>% del 1RM</th><th style="text-align:right">Peso</th></tr></thead><tbody>' + [95, 90, 85, 80, 75, 70, 65, 60].map(p => '<tr><td>' + p + ' %</td><td class="m">' + fmt(Math.round(rm * p / 100 * 2) / 2) + ' kg</td></tr>').join('') + '</tbody></table>';
    } else o1.innerHTML = '<p class="empty">Escribe el peso y las repeticiones (de 1 a 30).</p>';
  }
  if (o2) {
    const pw = num(t.pw), pb = num(t.pb) ?? 20;
    if (pw > pb && pb >= 0) {
      let side = (pw - pb) / 2; const out = [];
      [25, 20, 15, 10, 5, 2.5, 1.25].forEach(p => { const n = Math.floor(side / p + 1e-9); if (n > 0) { out.push(n + ' × ' + fmt(p, 2) + ' kg'); side -= n * p; } });
      o2.innerHTML = '<p><b>Por lado:</b> ' + (out.join(' + ') || '—') + '</p>' + (side > 0.01 ? '<p class="small muted">Faltan ' + fmt(side * 2, 2) + ' kg para llegar justo a ese peso con discos estándar.</p>' : '');
    } else o2.innerHTML = '<p class="empty">Escribe un peso total mayor que el de la barra.</p>';
  }
}

/* ---------- preferencias ---------- */
function subPrefs() {
  let h = back() + '<section class="card"><div class="eyebrow">Tema</div><div class="seg" role="radiogroup" aria-label="Tema">' + [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, l]) => '<button role="radio" aria-checked="' + (S.settings.theme === k) + '" data-act="theme" data-v="' + k + '">' + l + '</button>').join('') + '</div></section>';
  h += '<section class="card"><div class="eyebrow">Entrenamiento</div><label class="row" for="snd"><input type="checkbox" id="snd"' + (S.settings.sound ? ' checked' : '') + '> Pitido y vibración al terminar el descanso</label><label class="fld" for="defrest" style="max-width:200px">Descanso por defecto (s)<input id="defrest" inputmode="numeric" value="' + esc(S.settings.defaultRest) + '"></label><p class="small muted">Se usa para los ejercicios nuevos que añadas.</p></section>';
  h += '<section class="card"><div class="eyebrow">Instalar en el móvil</div>';
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) h += '<p>Ya la estás usando como app instalada.</p>';
  else if (ui.installEvt) h += '<p>Instálala para abrirla desde el icono, a pantalla completa y sin conexión.</p><div><button class="btn" data-act="install">Instalar app</button></div>';
  else h += '<p><b>iPhone (Safari):</b> botón Compartir → <i>Añadir a pantalla de inicio</i>.<br><b>Android (Chrome):</b> menú ⋮ → <i>Instalar aplicación</i>.</p>';
  h += '</section><section class="card"><div class="eyebrow">Compartir la app</div><p class="small muted">Envía el enlace a quien quieras. Cada persona tiene sus propios datos en su teléfono; no ve los tuyos.</p><div class="row"><button class="btn" data-act="shareapp">Compartir enlace</button></div>';
  if (ui.shareText) h += '<label class="fld" for="sharebox">Copia este texto<textarea id="sharebox" readonly rows="2">' + esc(ui.shareText) + '</textarea></label>';
  view.innerHTML = h + '</section>';
}
