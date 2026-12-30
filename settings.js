'use strict';
/* Cuaderno de entreno: Ajustes (perfiles, rutinas y su editor, plantillas, nutrición, semana, datos, herramientas y preferencias). */
const SUBTITLES = { perfil: 'Perfiles', rutinas: 'Mis rutinas', rutina: 'Editar rutina', plantillas: 'Plantillas', nutri: 'Nutrición', semana: 'Mi semana', datos: 'Copia y datos', tools: 'Herramientas', gym: 'Gimnasios', prefs: 'Preferencias' };
const BACK_TO = { rutina: 'rutinas', plantillas: 'rutinas' };
const back = () => { const to = BACK_TO[ui.sub]; return '<button class="back" data-act="back"' + (to ? ' data-v="' + to + '"' : '') + '>‹ ' + T(to ? SUBTITLES[to] : 'Ajustes') + '</button>'; };
const mrow = (v, t, s, act) => '<button class="mrow" data-act="' + (act || 'sub') + '" data-v="' + v + '"><span><b>' + t + '</b><small>' + s + '</small></span><i aria-hidden="true">›</i></button>';
const sel = (id, opts, cur, attrs) => '<select id="' + id + '" ' + (attrs || '') + '>' + opts.map(([v, l]) => '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';

function vAjustes() {
  if (!ui.sub) return subMenu();
  if (ui.sub === 'rutina' && !edR()) ui.sub = 'rutinas';
  ({ perfil: subPerfil, rutinas: subRutinas, rutina: subRutina, plantillas: subPlantillas, nutri: subNutri, semana: subSemana, datos: subDatos, tools: subTools, gym: subGym, prefs: subPrefs })[ui.sub]();
}
function subMenu() {
  const le = S.settings.lastExport, pat = S.settings.weekPattern.filter(x => x === 'train').length;
  let h = '<section class="menu">' +
    mrow('perfil', esc(S.profile.name || T('Tu perfil')), esc(T(GOALS[S.profile.goal].l)) + (P.list.length > 1 ? ', ' + T('{n} perfiles en este móvil', { n: P.list.length }) : '')) +
    mrow('semana', T('Mi semana'), plural(pat, 'sesión por semana', 'sesiones por semana')) +
    mrow('nutri', T('Nutrición'), S.settings.nutrition ? T('Calorías y macros activados') : T('Desactivada')) +
    mrow('gym', T('Gimnasios'), theGym() ? esc(theGym().name) : T('Barra, discos y mancuernas que tienes')) +
    mrow('tools', T('Herramientas'), T('Calculadora de 1RM y de discos')) +
    mrow('datos', T('Copia y datos'), le ? T('Última copia: {d}', { d: fdate(le.slice(0, 10)) }) : T('Aún sin copia de seguridad')) +
    mrow('prefs', T('Preferencias'), T('Idioma, tema, sonido, instalar y compartir la app')) + '</section>';
  h += '<p class="small muted" style="text-align:center">' + T('FORJA {v}, funciona sin conexión', { v: APP_VERSION }) + '</p>';
  view.innerHTML = h;
}

/* ---------- perfiles ---------- */
function subPerfil() {
  const pr = S.profile;
  let h = back() + '<section class="card"><div class="eyebrow">' + T('Tu perfil') + '</div>' +
    '<label class="fld" for="pname">' + T('Nombre') + '<input id="pname" value="' + esc(pr.name) + '" maxlength="30" autocomplete="off"></label>' +
    '<label class="fld" for="pgoal">' + T('Objetivo') + sel('pgoal', Object.keys(GOALS).map(k => [k, T(GOALS[k].l)]), pr.goal, 'data-pf="goal"') + '</label>' +
    '<label class="fld" for="plevel">' + T('Nivel') + sel('plevel', Object.keys(LEVELS).map(k => [k, T(LEVELS[k])]), pr.level, 'data-pf="level"') + '</label></section>';
  h += '<section class="card"><div class="eyebrow">' + T('Perfiles en este móvil') + '</div><p class="small muted">' + T('Cada perfil tiene sus propias rutinas, sesiones y medidas. Los datos se guardan solo en este teléfono.') + '</p><div class="plist">';
  P.list.forEach(p => {
    const act = p.id === P.active;
    h += '<div class="prow' + (act ? ' on' : '') + '"><span class="avatar" aria-hidden="true">' + esc((p.name || '?').trim().slice(0, 1).toUpperCase() || '?') + '</span><span class="pn"><b>' + esc(p.name || T('Sin nombre')) + '</b>' + (act ? '<small>' + T('Perfil activo') + '</small>' : '') + '</span>';
    if (!act) h += '<button class="btn ghost small" data-act="useprof" data-id="' + esc(p.id) + '">' + T('Usar') + '</button>';
    if (P.list.length > 1) h += ui.confirm === 'pd:' + p.id ? '<button class="btn danger small" data-act="delprof-yes" data-id="' + esc(p.id) + '">' + T('Borrar') + '</button><button class="btn ghost small" data-act="cancel">' + T('No') + '</button>' : '<button class="x" data-act="delprof" data-id="' + esc(p.id) + '" aria-label="' + T('Borrar perfil {n}', { n: esc(p.name || '') }) + '">×</button>';
    h += '</div>';
  });
  h += '</div><div><button class="btn" data-act="addprof">+ ' + T('Añadir perfil') + '</button></div></section>';
  view.innerHTML = h;
}

/* ---------- lista de rutinas ---------- */
function subRutinas() {
  let h = '<section class="card"><p class="small muted">' + T('Puedes tener varias rutinas y cambiar entre ellas. La activa es la que aparece en Hoy y en Entreno; el historial se conserva siempre.') + '</p>' +
    '<div class="row"><button class="btn" data-act="rnew">+ ' + T('Nueva rutina') + '</button><button class="btn ghost" data-act="sub" data-v="plantillas">' + T('Desde una plantilla') + '</button></div></section>';
  if (!S.routines.length) h += '<p class="empty">' + T('Todavía no tienes rutinas. Crea una o elige una plantilla.') + '</p>';
  const list = S.routines.slice().sort((a, b) => (b.id === S.activeRoutine) - (a.id === S.activeRoutine));
  h += '<div class="rlist">';
  list.forEach(r => {
    const act = r.id === S.activeRoutine, nEx = r.order.reduce((a, k) => a + r.days[k].ex.length, 0), last = sessionsOf(r).pop();
    h += '<article class="rcard' + (act ? ' on' : '') + '"><div class="rtop"><div class="rname"><b>' + esc(r.name) + '</b><small>' + plural(r.order.length, 'día', 'días') + ', ' + plural(nEx, 'ejercicio', 'ejercicios') + (last ? ', ' + T('último entreno el {d}', { d: fdate(last.date) }) : '') + '</small></div>' + (act ? '<span class="chip up">' + T('Activa') + '</span>' : '') + '</div>' +
      '<div class="rdays">' + r.order.map(k => '<span>' + esc(r.days[k].name) + '</span>').join('') + '</div><div class="row racts">' +
      (act ? '' : '<button class="btn small" data-act="ruse" data-id="' + esc(r.id) + '">' + T('Usar esta') + '</button>') +
      '<button class="btn ghost small" data-act="redit" data-id="' + esc(r.id) + '">' + T('Editar') + '</button><button class="btn ghost small" data-act="rdup" data-id="' + esc(r.id) + '">' + T('Duplicar') + '</button>' +
      (ui.confirm === 'rd:' + r.id ? '<button class="btn danger small" data-act="rdel-yes" data-id="' + esc(r.id) + '">' + T('Sí, eliminar') + '</button><button class="btn ghost small" data-act="cancel">' + T('No') + '</button>' : '<button class="link danger-t" data-act="rdel" data-id="' + esc(r.id) + '">' + T('Eliminar') + '</button>') + '</div></article>';
  });
  h += '</div>';
  h += '<section class="card"><div class="eyebrow">' + T('Importar una rutina') + '</div><p class="small muted">' + T('Pega el enlace o el código que te ha enviado otra persona, o abre su archivo. Se añade a tu lista sin tocar tus datos.') + '</p>' +
    '<label class="fld" for="impr">' + T('Enlace o código') + '<textarea id="impr" rows="2" placeholder="https://…#r=…"></textarea></label>' +
    '<div class="row"><button class="btn ghost" data-act="importr">' + T('Importar') + '</button><label class="btn ghost" for="imprfile">' + T('Abrir archivo') + '</label><input type="file" id="imprfile" accept=".json,application/json,text/plain" hidden></div></section>';
  h += '<section class="menu">' + mrow('catalog', T('Catálogo de ejercicios'), T('{n} ejercicios con guía de ejecución', { n: EX.length }), 'catalog') + '</section>';
  view.innerHTML = h;
}

/* ---------- editor de rutina ---------- */
function edR() { return routineById(ui.redit) || null; }
function exSummary(e) {
  const t = tType(e), rg = e.lo === e.hi ? e.lo : e.lo + '-' + e.hi, parts = [(e.s || 1) + ' × ' + rg + (t === 'time' ? ' s' : t === 'dist' ? ' min' : '') + (e.per ? ' ' + T(e.per) : '')];
  if (e.rir && e.rir !== '—') parts.push('RIR ' + e.rir);
  if (e.rest) parts.push(T('descanso') + ' ' + mmss(e.rest));
  if (e.pri) parts.push(T('prioritario')); if (e.ss) parts.push(T('superserie')); if (e.nf) parts.push(T('sin fallo'));
  if (e.alts && e.alts.length) parts.push(plural(e.alts.length, 'alternativa', 'alternativas'));
  return parts.join(', ');
}
function subRutina() {
  const R = edR(), act = R.id === S.activeRoutine;
  let h = back() + '<section class="card"><div class="row between"><span class="chip ' + (act ? 'up' : 'ss') + '">' + (act ? T('Rutina activa') : T('No activa')) + '</span><span class="savestate" id="savestate" role="status">' + (ui.savedAt ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + T('Guardado a las {h}', { h: hhmm(ui.savedAt) }) : T('Los cambios se guardan solos')) + '</span></div>' +
    '<label class="fld" for="rname">' + T('Nombre de la rutina') + '<input id="rname" value="' + esc(R.name) + '" maxlength="60"></label>' +
    (act ? '' : '<div><button class="btn" data-act="ruse" data-id="' + esc(R.id) + '">' + T('Usar esta rutina') + '</button></div>') +
    '<div class="row"><button class="btn ghost small" data-act="sharelink">' + T('Compartir enlace') + '</button><button class="btn ghost small" data-act="sharecode">' + T('Copiar código') + '</button><button class="btn ghost small" data-act="sharefile">' + T('Descargar archivo') + '</button></div>';
  if (ui.shareText) h += '<label class="fld" for="sharebox">' + T('Copia este texto y envíalo') + '<textarea id="sharebox" readonly rows="3">' + esc(ui.shareText) + '</textarea></label>';
  h += '</section>';
  if (R.order.length) h += planEditor(R);
  if (!R.order.length) h += '<p class="empty">' + T('Esta rutina no tiene días. Añade el primero.') + '</p>';
  R.order.forEach((k, di) => {
    const D = R.days[k], open = ui.rday === k, hint = orderHint(D);
    h += '<details class="rday"' + (open ? ' open' : '') + ' data-rday="' + esc(k) + '"><summary><span class="dcode ' + dayTone(k, edR().id) + '">' + esc(k) + '</span><span class="dn"><b>' + esc(D.name) + '</b><small>' + (isCardioDay(D) ? T('Cardio') + ', ' : '') + plural(D.ex.length, 'ejercicio', 'ejercicios') + ', ' + plural(D.ex.reduce((a, e) => a + (e.s || 0), 0), 'serie', 'series') + '</small></span><i class="caret" aria-hidden="true">⌄</i></summary>';
    h += '<label class="fld" for="rdn-' + k + '" style="margin-bottom:6px">' + T('Nombre del día') + '<input id="rdn-' + k + '" data-rdn="' + esc(k) + '" value="' + esc(D.name) + '"></label>';
    if (hint) h += '<p class="small note">' + T('Sugerencia: los ejercicios multiarticulares suelen rendir más al principio. Prueba a poner {a} antes que {b}.', { a: '<b>' + esc(exName(hint.comp)) + '</b>', b: esc(exName(hint.iso)) }) + '</p>';
    D.ex.forEach((e, i) => {
      const id = 'r-' + k + '-' + i, o = ui.rex === k + '|' + i, d = 'data-rd="' + esc(k) + '" data-ri="' + i + '"', info = exInfo(e.n), lib = info && !info.custom && EXI[e.n];
      h += '<div class="rexrow' + (o ? ' open' : '') + '"><button class="rexsum" data-act="rexopen" data-d="' + esc(k) + '" data-i="' + i + '" aria-expanded="' + o + '"><span class="rnum">' + (i + 1) + '</span><span class="rtx"><b>' + esc(exName(e.n)) + '</b><small>' + esc(exSummary(e)) + '</small>' + (e.note ? '<small class="rnote">' + esc(e.note) + '</small>' : '') + '</span><i aria-hidden="true">' + (o ? '⌃' : '⌄') + '</i></button>';
      if (o) {
        h += '<div class="rex">' + (lib ? '' : '<label class="fld wide" for="' + id + '-n">' + T('Nombre del ejercicio') + '<input id="' + id + '-n" ' + d + ' data-rf="n" value="' + esc(exName(e.n)) + '"></label>') +
          '<label class="fld" for="' + id + '-s">' + T('Series') + '<input id="' + id + '-s" ' + d + ' data-rf="s" inputmode="numeric" value="' + esc(e.s) + '"></label>' +
          '<label class="fld" for="' + id + '-lo">' + T('Reps mín.') + '<input id="' + id + '-lo" ' + d + ' data-rf="lo" inputmode="numeric" value="' + esc(e.lo) + '"></label>' +
          '<label class="fld" for="' + id + '-hi">' + T('Reps máx.') + '<input id="' + id + '-hi" ' + d + ' data-rf="hi" inputmode="numeric" value="' + esc(e.hi) + '"></label>' +
          '<label class="fld" for="' + id + '-rir">RIR<input id="' + id + '-rir" ' + d + ' data-rf="rir" value="' + esc(e.rir || '') + '"></label>' +
          '<label class="fld" for="' + id + '-rest">' + T('Descanso (s)') + '<input id="' + id + '-rest" ' + d + ' data-rf="rest" inputmode="numeric" value="' + esc(e.rest || '') + '"></label>' +
          '<label class="fld" for="' + id + '-t">' + T('Registro') + sel(id + '-t', [['w', T('Peso')], ['reps', T('Reps')], ['time', T('Segundos')], ['dist', T('Minutos y km')]], tType(e), d + ' data-rf="t"') + '</label>' +
          (lib ? '' : '<label class="fld wide" for="' + id + '-g">' + T('Músculo principal') + sel(id + '-g', GROUPS.map(g => [g, gLabel(g)]), groupOf(e.n, e), d + ' data-rf="g"') + '</label>') +
          '<label class="fld wide" for="' + id + '-note">' + T('Nota (asiento, agarre, variante…)') + '<input id="' + id + '-note" ' + d + ' data-rf="note" maxlength="140" value="' + esc(e.note || '') + '"></label>' +
          altEditor(k, i, e) +
          '<div class="acts"><button class="link" data-act="exup" data-d="' + esc(k) + '" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + '>↑ ' + T('Subir') + '</button><button class="link" data-act="exdown" data-d="' + esc(k) + '" data-i="' + i + '"' + (i === D.ex.length - 1 ? ' disabled' : '') + '>↓ ' + T('Bajar') + '</button>' +
          '<button class="link" data-act="rswap" data-d="' + esc(k) + '" data-i="' + i + '">' + T('Cambiar ejercicio') + '</button>' + (lib ? '<button class="link" data-act="guide" data-v="r:' + esc(e.n) + '">' + T('Técnica') + '</button>' : '') +
          '<button class="link" data-act="exss" data-d="' + esc(k) + '" data-i="' + i + '">' + (e.ss ? T('Quitar superserie') : T('Superserie')) + '</button><button class="link" data-act="expri" data-d="' + esc(k) + '" data-i="' + i + '" aria-pressed="' + !!e.pri + '">' + (e.pri ? T('Quitar prioridad') : T('Prioritario')) + '</button><button class="link" data-act="exnf" data-d="' + esc(k) + '" data-i="' + i + '">' + (e.nf ? T('Permitir fallo') : T('Sin fallo')) + '</button><button class="link danger-t" data-act="exdel" data-d="' + esc(k) + '" data-i="' + i + '">' + T('Quitar') + '</button></div>' +
          (ui.guide === 'r:' + e.n && lib ? guideHtml(lib) : '') + '</div>';
      }
      h += '</div>';
    });
    h += '<div class="row dayacts"><button class="btn ghost small" data-act="exadd" data-d="' + esc(k) + '">+ ' + T('Añadir ejercicio') + '</button></div>';
    h += '<div class="row dayacts2"><button class="link" data-act="dayup" data-d="' + esc(k) + '"' + (di === 0 ? ' disabled' : '') + '>↑ ' + T('Subir día') + '</button><button class="link" data-act="daydown" data-d="' + esc(k) + '"' + (di === R.order.length - 1 ? ' disabled' : '') + '>↓ ' + T('Bajar día') + '</button><button class="link" data-act="daydup" data-d="' + esc(k) + '">' + T('Duplicar día') + '</button><button class="link" data-act="daycardio" data-d="' + esc(k) + '" aria-pressed="' + !!D.cardio + '">' + (D.cardio ? T('Quitar marca de cardio') : T('Marcar como día de cardio')) + '</button>' +
      (ui.confirm === 'dd:' + k ? '<button class="btn danger small" data-act="daydel-yes" data-d="' + esc(k) + '">' + T('Sí, borrar día') + '</button><button class="btn ghost small" data-act="cancel">' + T('No') + '</button>' : '<button class="link danger-t" data-act="daydel" data-d="' + esc(k) + '">' + T('Borrar día') + '</button>') + '</div></details>';
  });
  h += '<div class="row"><button class="btn ghost" data-act="dayadd">+ ' + T('Añadir día') + '</button><button class="btn ghost" data-act="dayadd" data-v="cardio">+ ' + T('Añadir día de cardio') + '</button></div>';
  const wv = Object.entries(routineWeekly(R)).sort((a, b) => b[1] - a[1]);
  if (wv.length) {
    h += '<section class="card"><div class="eyebrow">' + T('Series semanales por grupo') + '</div><p class="small muted">' + T('Estimación con {n} sesiones por semana (lo puedes cambiar en Mi semana).', { n: weeklyGoal() }) + '</p>' + musBars(wv, Math.max(20, ...wv.map(x => x[1]))) +
      '<p class="small muted">' + T('Referencia orientativa: unas 10-20 series semanales por grupo muscular para ganar músculo, y menos si estás empezando. Si subes el volumen, hazlo poco a poco.') + '</p></section>';
  }
  h += '<p class="small muted">' + T('Al cambiar o quitar un ejercicio, o al borrar un día, tu historial se conserva.') + '</p>';
  view.innerHTML = h;
}

/* Alternativas guardadas en la rutina: en el entreno aparecen para cambiar con un toque. */
function altEditor(k, i, e) {
  const alts = (e.alts || []).filter(a => exInfo(a)), d = 'data-d="' + esc(k) + '" data-i="' + i + '"';
  let h = '<div class="fld wide altedit"><span>' + T('Alternativas') + '</span><div class="altlist">' +
    alts.map(a => '<span class="altchip on">' + esc(exName(a)) + '<button data-act="ralt-del" ' + d + ' data-n="' + esc(a) + '" aria-label="' + T('Quitar {n}', { n: esc(exName(a)) }) + '">×</button></span>').join('') +
    (alts.length < 4 ? '<button class="altchip add" data-act="ralt-add" ' + d + '>+ ' + T('Elegir') + '</button>' : '') + '</div>';
  if (alts.length < 4) {
    const sug = quickAlts({ n: e.n }, [e.n].concat(alts), 3);
    if (sug.length) h += '<div class="altlist sug"><small>' + T('Sugerencias') + ':</small>' + sug.map(a => '<button class="altchip" data-act="ralt-sug" ' + d + ' data-n="' + esc(a) + '">+ ' + esc(exName(a)) + '<small>' + esc(L(EQUIP[(exInfo(a) || {}).eq] || EQUIP.ot)) + '</small></button>').join('') + '</div>';
  }
  return h + '<small class="muted">' + T('Aparecen en el entreno para cambiar con un toque, por ejemplo si la máquina está ocupada.') + '</small></div>';
}

/* ---------- plantillas ---------- */
function subPlantillas() {
  const wk = weeklyGoal(), lv = S.profile.level;
  let h = back() + '<section class="card"><p class="small muted">' + T('Ordenadas según tus sesiones por semana ({n}) y tu nivel. Al usar una, se añade a Mis rutinas y pasa a ser la activa; las demás se conservan.', { n: wk }) + '</p></section><div class="tpls">';
  TEMPLATES.slice().sort((a, b) => (Math.abs(a.perWeek - wk) + (a.level === lv ? 0 : 0.5)) - (Math.abs(b.perWeek - wk) + (b.level === lv ? 0 : 0.5))).forEach(t => {
    const days = t.original ? ORIGINAL_ROUTINE.order.map(k => ORIGINAL_ROUTINE.days[k].name) : t.days.map(d => L(d.name));
    h += '<div class="tpl"><div class="tpltop"><b>' + esc(L(t.name)) + '</b><span class="chip ss">' + T(LEVELS[t.level]) + '</span></div><p class="small muted">' + esc(L(t.desc)) + '</p><div class="rdays">' + days.map(n => '<span>' + esc(n) + '</span>').join('') + '</div>' +
      (ui.confirm === 'tp:' + t.id ? '<div class="row"><button class="btn small" data-act="usetpl-yes" data-id="' + t.id + '">' + T('Sí, usar esta') + '</button><button class="btn ghost small" data-act="cancel">' + T('Cancelar') + '</button></div>' : '<div><button class="btn ghost small" data-act="usetpl" data-id="' + t.id + '">' + T('Usar plantilla') + '</button></div>') + '</div>';
  });
  view.innerHTML = h + '</div>';
}

/* ---------- semana ---------- */
function weekHint(n) {
  if (n < 2) return T('La OMS recomienda trabajar la fuerza de los grandes grupos musculares al menos 2 días por semana.');
  if (n >= 7) return T('Dejar al menos un día sin entreno ayuda a recuperarte y a progresar.');
  return '';
}
function subSemana() {
  const pat = S.settings.weekPattern, n = weeklyGoal(), hint = weekHint(pat.filter(x => x === 'train').length);
  let h = back() + '<section class="card"><div class="eyebrow">' + T('Tu semana tipo') + '</div><p class="small muted">' + T('Toca cada día para cambiarlo. Sirve para los objetivos de nutrición de cada día, tu objetivo semanal y tu racha.') + '</p><div class="weekedit">';
  pat.forEach((v, i) => { h += '<button data-act="wday" data-i="' + i + '" class="' + v + '" aria-label="' + DAYLONG()[i] + ': ' + esc(tLabel(v)) + '"><b>' + DAYN()[i] + '</b><span>' + esc(tLabel(v).slice(0, 7)) + '</span></button>'; });
  h += '</div><p><b>' + T('Objetivo semanal') + ':</b> ' + plural(n, 'sesión de entreno', 'sesiones de entreno') + '.</p>' + (hint ? '<p class="small note">' + hint + '</p>' : '') + '</section>';
  view.innerHTML = h;
}

/* ---------- nutrición ---------- */
const ACT_OPTS = () => [[1, T('Sedentaria (oficina, poco movimiento)')], [2, T('Ligera (algo de paseo)')], [3, T('Moderada (de pie o caminando mucho)')], [4, T('Alta (trabajo físico)')]];
function subNutri() {
  const tg = S.settings.targets, c = ui.calc = ui.calc || { sex: 'f', age: '', h: '', w: '', act: 2 };
  if (!c.w) { const lw = S.metrics.filter(m => m.weight != null).sort((a, b) => a.date < b.date ? -1 : 1).pop(); if (lw) c.w = fmtIn(lw.weight); }
  let h = back() + '<section class="card"><label class="row" for="nutri"><input type="checkbox" id="nutri"' + (S.settings.nutrition ? ' checked' : '') + '> ' + T('Mostrar calorías y macros en Hoy') + '</label></section>';
  h += '<section class="card"><div class="eyebrow">' + T('Calculadora orientativa') + '</div><p class="small muted">' + T('Estima tus calorías con la fórmula de Mifflin-St Jeor y tu objetivo ({g}). Es una referencia general y no sustituye a un dietista ni a un médico.', { g: T(GOALS[S.profile.goal].l).toLowerCase() }) + '</p>' +
    '<div class="calc"><label class="fld" for="c-sex">' + T('Sexo') + sel('c-sex', [['f', T('Mujer')], ['m', T('Hombre')]], c.sex, 'data-calc="sex"') + '</label>' +
    '<label class="fld" for="c-age">' + T('Edad') + '<input id="c-age" data-calc="age" inputmode="numeric" value="' + esc(c.age) + '" placeholder="30"></label>' +
    '<label class="fld" for="c-h">' + T('Altura (cm)') + '<input id="c-h" data-calc="h" inputmode="numeric" value="' + esc(c.h) + '" placeholder="170"></label>' +
    '<label class="fld" for="c-w">' + T('Peso') + ' (kg)<input id="c-w" data-calc="w" inputmode="decimal" value="' + esc(c.w) + '" placeholder="70"></label></div>' +
    '<label class="fld" for="c-act">' + T('Actividad fuera del gimnasio') + sel('c-act', ACT_OPTS(), c.act, 'data-calc="act"') + '</label>' +
    '<div><button class="btn ghost" data-act="calcnutri">' + T('Calcular') + '</button></div>';
  if (ui.calcRes) {
    const r = ui.calcRes;
    h += '<div class="calcres"><p class="small muted">' + T('Mantenimiento estimado: {k} kcal. Propuesta para tu objetivo:', { k: '<b>' + r.maint + '</b>' }) + '</p><div class="tgt"><span class="h">' + T('Día') + '</span><span class="h">kcal</span><span class="h">' + T('Prot.') + '</span><span class="h">' + T('Carb.') + '</span><span class="h">' + T('Grasa') + '</span>' +
      ['train', 'bike', 'rest'].map(k => '<span>' + esc(T(r[k].label)) + '</span><b>' + r[k].kcal + '</b><b>' + r[k].p + '</b><b>' + r[k].c + '</b><b>' + r[k].f + '</b>').join('') + '</div><div><button class="btn" data-act="applynutri">' + T('Usar estos objetivos') + '</button></div></div>';
  }
  h += '</section><section class="card"><div class="eyebrow">' + T('Objetivos de cada día') + '</div><div class="tgt"><span class="h">' + T('Día') + '</span><span class="h">kcal</span><span class="h">' + T('Prot.') + '</span><span class="h">' + T('Carb.') + '</span><span class="h">' + T('Grasa') + '</span>';
  ['train', 'bike', 'rest'].forEach(k => { h += '<input id="tgl-' + k + '" data-tgl="' + k + '" value="' + esc(tLabel(k)) + '" maxlength="14" aria-label="' + T('Nombre del tipo de día') + '">' + ['kcal', 'p', 'c', 'f'].map(f => '<input id="tg-' + k + '-' + f + '" data-tg="' + k + '" data-tf="' + f + '" inputmode="numeric" value="' + esc(tg[k][f]) + '" aria-label="' + esc(tLabel(k) + ' ' + f) + '">').join(''); });
  h += '</div></section><section class="card"><div class="eyebrow">' + T('Metas corporales (opcional)') + '</div><div class="row"><label class="fld" for="weightgoal" style="flex:1">' + T('Peso objetivo (kg)') + '<input id="weightgoal" inputmode="decimal" value="' + esc(fmtIn(S.settings.weightGoal)) + '" placeholder="—"></label><label class="fld" for="waistgoal" style="flex:1">' + T('Cintura objetivo (cm)') + '<input id="waistgoal" inputmode="decimal" value="' + esc(fmtIn(S.settings.waistGoal)) + '" placeholder="—"></label></div></section>';
  view.innerHTML = h;
}

/* ---------- datos ---------- */
function subDatos() {
  const le = S.settings.lastExport;
  let h = back() + '<section class="card"><div class="eyebrow">' + T('Copia de seguridad') + '</div><p>' + T('Tus datos viven solo en este teléfono. Exporta una copia cada par de semanas y guárdala en iCloud, Drive o donde prefieras.') + '</p><p class="small muted">' + (le ? T('Última copia: {d}', { d: fdate(le.slice(0, 10)) }) : T('Aún no has hecho ninguna copia.')) + ' ' + T('{s} sesiones y {m} medidas.', { s: S.sessions.length, m: S.metrics.length }) + '</p>';
  h += '<div class="row"><button class="btn" data-act="export">' + T('Exportar copia') + '</button><label class="btn ghost" for="impfile">' + T('Importar archivo') + '</label><input type="file" id="impfile" accept=".json,application/json,text/plain" hidden></div>';
  h += '<details><summary class="small" style="cursor:pointer;color:var(--accent);font-weight:650">' + T('Pegar una copia como texto') + '</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px"><textarea id="imptext" placeholder=\'{"sessions":[…],"metrics":[…]}\'></textarea><div><button class="btn ghost small" data-act="importtext">' + T('Importar texto') + '</button></div></div></details>';
  h += '<p class="small muted">' + T('Importar suma lo que no tengas ya: no borra nada ni duplica sesiones. La copia es del perfil activo ({n}).', { n: esc(S.profile.name || T('sin nombre')) }) + '</p></section>';
  h += '<section class="card"><div class="eyebrow">' + T('Hoja de cálculo') + '</div><p class="small muted">' + T('Todas tus series en un archivo CSV que se abre con Excel, Numbers o Google Sheets.') + '</p><div><button class="btn ghost" data-act="csv"' + (S.sessions.length ? '' : ' disabled') + '>' + T('Exportar a hoja de cálculo') + '</button></div></section>';
  h += '<section class="card"><div class="eyebrow">' + T('Borrar datos') + '</div><p class="small muted">' + T('Borra las sesiones, medidas, rutinas y ajustes de este perfil. Exporta antes una copia.') + '</p>' + (ui.confirm === 'wipe' ? '<div class="row"><button class="btn danger small" data-act="wipe-yes">' + T('Borrar todo definitivamente') + '</button><button class="btn ghost small" data-act="cancel">' + T('Cancelar') + '</button></div>' : '<div><button class="btn danger small" data-act="wipe">' + T('Borrar los datos de este perfil') + '</button></div>') + '</section>';
  view.innerHTML = h;
}

/* ---------- herramientas ---------- */
function subTools() {
  const t = ui.tools = ui.tools || { w: '', r: '', pw: '', pb: '20' };
  view.innerHTML = back() + '<section class="card"><div class="eyebrow">' + T('Calculadora de 1RM') + '</div><p class="small muted">' + T('Estima el peso máximo para una repetición a partir de una serie.') + '</p><div class="row2"><label class="fld" for="t1w">' + T('Peso') + ' (kg)<input id="t1w" data-tool="w" inputmode="decimal" value="' + esc(t.w) + '"></label><label class="fld" for="t1r">' + T('Repeticiones') + '<input id="t1r" data-tool="r" inputmode="numeric" value="' + esc(t.r) + '"></label></div><div id="t1out" aria-live="polite"></div></section>' +
    '<section class="card"><div class="eyebrow">' + ico('plates') + T('Calculadora de discos') + '</div><p class="small muted">' + T('Qué discos poner a cada lado de la barra.') + '</p><div class="row2"><label class="fld" for="tpw">' + T('Peso total (kg)') + '<input id="tpw" data-tool="pw" inputmode="decimal" value="' + esc(t.pw) + '"></label><label class="fld" for="tpb">' + T('Barra (kg)') + '<input id="tpb" data-tool="pb" inputmode="decimal" value="' + esc(t.pb) + '"></label></div><div id="tpout" aria-live="polite"></div></section>';
  updateTools();
}
function updateTools() {
  const t = ui.tools, w = num(t.w), r = num(t.r), o1 = $('#t1out'), o2 = $('#tpout');
  if (o1) {
    if (w > 0 && r >= 1 && r <= 30) {
      const ep = w * (1 + r / 30), br = r < 37 ? w * 36 / (37 - r) : ep, rm = (ep + br) / 2;
      o1.innerHTML = '<div class="stats">' + stat(fmt(rm) + ' kg', T('1RM estimado')) + stat(fmt(ep) + ' kg', 'Epley') + stat(fmt(br) + ' kg', 'Brzycki') + '</div><table class="t"><thead><tr><th>' + T('% del 1RM') + '</th><th style="text-align:right">' + T('Peso') + '</th></tr></thead><tbody>' + [95, 90, 85, 80, 75, 70, 65, 60].map(p => '<tr><td>' + p + ' %</td><td class="m">' + fmt(Math.round(rm * p / 100 * 2) / 2) + ' kg</td></tr>').join('') + '</tbody></table>';
    } else o1.innerHTML = '<p class="empty">' + T('Escribe el peso y las repeticiones (de 1 a 30).') + '</p>';
  }
  if (o2) {
    const pw = num(t.pw), pb = num(t.pb) ?? 20;
    if (pw > pb && pb >= 0) {
      let side = (pw - pb) / 2; const out = [];
      [25, 20, 15, 10, 5, 2.5, 1.25].forEach(p => { const n = Math.floor(side / p + 1e-9); if (n > 0) { out.push(n + ' × ' + fmt(p, 2) + ' kg'); side -= n * p; } });
      o2.innerHTML = '<p><b>' + T('Por lado') + ':</b> ' + (out.join(' + ') || '—') + '</p>' + (side > 0.01 ? '<p class="small muted">' + T('Faltan {v} kg para llegar justo a ese peso con discos estándar.', { v: fmt(side * 2, 2) }) + '</p>' : '');
    } else o2.innerHTML = '<p class="empty">' + T('Escribe un peso total mayor que el de la barra.') + '</p>';
  }
}

/* ---------- preferencias ---------- */
function subPrefs() {
  let h = back() + '<section class="card"><div class="eyebrow">' + T('Idioma') + '</div><div class="seg" role="radiogroup" aria-label="' + T('Idioma') + '">' + [['es', 'Español'], ['en', 'English']].map(([k, l]) => '<button role="radio" aria-checked="' + (LANG === k) + '" data-act="lang" data-v="' + k + '" lang="' + k + '">' + l + '</button>').join('') + '</div></section>';
  h += '<section class="card"><div class="eyebrow">' + T('Tema') + '</div><div class="seg" role="radiogroup" aria-label="' + T('Tema') + '">' + [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, l]) => '<button role="radio" aria-checked="' + (S.settings.theme === k) + '" data-act="theme" data-v="' + k + '">' + T(l) + '</button>').join('') + '</div></section>';
  h += '<section class="card"><div class="eyebrow">' + T('Entrenamiento') + '</div><label class="row" for="snd"><input type="checkbox" id="snd"' + (S.settings.sound ? ' checked' : '') + '> ' + T('Sonido, vibración y destello al terminar el descanso') + '</label><div><button class="btn ghost small" data-act="testalarm">' + T('Probar el aviso') + '</button></div>' +
    '<label class="row" for="rnotify"><input type="checkbox" id="rnotify"' + (S.settings.restNotify ? ' checked' : '') + '> ' + T('Notificación al bloquear el móvil') + '</label><p class="small muted">' + T('Muestra a qué hora termina el descanso, sin cortar tu música. En iPhone solo funciona con la app añadida a la pantalla de inicio, y no puede avisar al terminar.') + '</p>' +
    '<label class="row" for="wake"><input type="checkbox" id="wake"' + (S.settings.wake !== false ? ' checked' : '') + '> ' + T('Mantener la pantalla encendida durante el entreno') + '</label><label class="fld" for="predmode">' + T('Predicción de repeticiones') + sel('predmode', [['show', T('Verla antes de cada serie')], ['blind', T('Verla solo al marcar la serie')], ['off', T('No calcularla')]], predMode()) + '</label><label class="fld" for="defrest" style="max-width:220px">' + T('Descanso por defecto (s)') + '<input id="defrest" inputmode="numeric" value="' + esc(S.settings.defaultRest) + '"></label><p class="small muted">' + T('Se usa para los ejercicios nuevos que añadas.') + '</p></section>';
  h += '<section class="card"><div class="eyebrow">' + T('Instalar en el móvil') + '</div>';
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) h += '<p>' + T('Ya la estás usando como app instalada.') + '</p>';
  else if (ui.installEvt) h += '<p>' + T('Instálala para abrirla desde el icono, a pantalla completa y sin conexión.') + '</p><div><button class="btn" data-act="install">' + T('Instalar app') + '</button></div>';
  else h += '<p>' + T('<b>iPhone (Safari):</b> botón Compartir → <i>Añadir a pantalla de inicio</i>.<br><b>Android (Chrome):</b> menú ⋮ → <i>Instalar aplicación</i>.') + '</p>';
  h += '</section><section class="card"><div class="eyebrow">' + T('Compartir la app') + '</div><p class="small muted">' + T('Envía el enlace a quien quieras. Cada persona tiene sus propios datos en su teléfono y no ve los tuyos.') + '</p><div class="row"><button class="btn" data-act="shareapp">' + T('Compartir enlace') + '</button></div>';
  if (ui.shareText) h += '<label class="fld" for="sharebox">' + T('Copia este texto') + '<textarea id="sharebox" readonly rows="2">' + esc(ui.shareText) + '</textarea></label>';
  view.innerHTML = h + '</section>';
}
