'use strict';
/* Cuaderno de entreno: pantallas principales (Hoy, Entreno, Progreso, Historial) y elementos fijos (cabecera, barra de sesión). */
const TITLES = { hoy: 'Hoy', entreno: 'Entreno', progreso: 'Progreso', historial: 'Historial', ajustes: 'Ajustes' };

function translateStatic() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = T(el.dataset.t); });
  document.querySelectorAll('[data-ta]').forEach(el => { el.setAttribute('aria-label', T(el.dataset.ta)); });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)));
}
function render() {
  const onb = !S.profile.onboarded || ui.ob;
  document.body.classList.toggle('onb', !!onb);
  applyTheme(); translateStatic();
  if (onb) { vOnboard(); renderTimer(); renderLive(); return; }
  document.querySelectorAll('.tabbar button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false'));
  $('#ttl').textContent = ui.tab === 'ajustes' && ui.sub ? T(SUBTITLES[ui.sub]) : T(TITLES[ui.tab]);
  $('#tdot').hidden = !S.draft;
  const hs = $('#hsub'), many = P.list.length > 1, nm = S.profile.name;
  hs.textContent = many ? (nm || T('Perfil')) + ' ▾' : ui.tab === 'hoy' && nm ? T('Hola, {n}', { n: nm }) : '';
  hs.hidden = !hs.textContent; hs.disabled = !many;
  const fid = document.activeElement && document.activeElement.id, fe = document.activeElement;
  const pos = fe && typeof fe.selectionStart === 'number' ? fe.selectionStart : null;
  ({ hoy: vHoy, entreno: vEntreno, progreso: vProg, historial: vHist, ajustes: vAjustes })[ui.tab]();
  if (fid) {
    const el = document.getElementById(fid);
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { el.focus({ preventScroll: true }); try { if (pos != null && el.type !== 'date') el.setSelectionRange(pos, pos); } catch (e) { /* tipo sin selección */ } }
  }
  renderTimer(); renderLive(); keepAwake();
}
function stat(v, l) { return '<div class="stat"><b>' + v + '</b><span>' + l + '</span></div>'; }
function macroTiles(tg) {
  const k = [tg.p * 4, tg.c * 4, tg.f * 9], tot = k.reduce((x, y) => x + y, 0) || 1;
  return [['Proteína', tg.p, k[0], 'var(--m1)'], ['Carbohidratos', tg.c, k[1], 'var(--m2)'], ['Grasa', tg.f, k[2], 'var(--m3)']].map(m => {
    const pc = Math.round(m[2] / tot * 100);
    return '<div class="macro" style="--mc:' + m[3] + '"><b>' + fmt(m[1], 0) + ' g</b><span>' + T(m[0]) + '</span><div class="mb" aria-hidden="true"><i style="width:' + pc + '%"></i></div><small>' + T('{p} % de la energía', { p: pc }) + '</small></div>';
  }).join('');
}

/* ---------- barra de sesión en curso (visible fuera de la pestaña Entreno) ---------- */
function renderLive() {
  if (typeof keepAwake === 'function') keepAwake();
  const el = $('#livebar'), d = S.draft;
  const show = !!d && !d.editingId && ui.tab !== 'entreno' && !document.body.classList.contains('onb');
  el.hidden = !show; document.body.classList.toggle('has-live', show);
  requestAnimationFrame(() => { const h = document.querySelector('header.top'); if (h && h.offsetHeight) document.documentElement.style.setProperty('--toph', h.offsetHeight + 'px'); });
  if (!show) return;
  const list = exList(d), dn = doneSets(d), pl = plannedSets(d, list);
  el.innerHTML = '<span class="ldot' + (d.pausedAt ? ' paused' : '') + '" aria-hidden="true"></span><span class="ltxt"><b>' + (d.pausedAt ? T('Sesión en pausa') : T('Sesión en curso')) + '</b><small>' + esc(dayName(d.day)) + '</small></span><span class="lclock" data-clock>' + mmss(elapsed(d) / 1000) + '</span><span class="lprog">' + dn + '/' + pl + '</span><span class="lgo">' + T('Volver') + ' ›</span>';
  el.setAttribute('aria-label', T('Volver a la sesión en curso'));
}

/* ---------- Hoy ---------- */
function vHoy() {
  const t = today(), type = dayType(t), tg = S.settings.targets[type], R = AR();
  let h = '';
  if (ui.summary) {
    const m = ui.summary;
    h += '<section class="card ok"><div class="eyebrow">' + T('Sesión guardada') + '</div><h2>' + esc(m.name) + '</h2><div class="stats">' + stat(m.sets, T('series')) + stat(fmt(m.vol, 0) + ' kg', T('volumen')) + stat(m.dur ? m.dur + ' min' : '—', T('duración')) + '</div>';
    if (m.prs.length) h += '<ul class="prs">' + m.prs.map(p => '<li><span class="chip pr">' + T('Récord') + '</span> <b>' + esc(exName(p.n)) + '</b> <span class="muted">' + esc(p.txt) + '</span></li>').join('') + '</ul>';
    h += '<div class="row">' + (m.id ? '<button class="btn small" data-act="sharesess" data-id="' + esc(m.id) + '">' + T('Compartir con amigos') + '</button>' : '') + '<button class="btn ghost small" data-act="dismiss">' + T('Cerrar') + '</button></div></section>';
  }
  if (needsBackup() && !(S.settings.backupSnooze && S.settings.backupSnooze > t)) {
    h += '<div class="strip" role="status"><span><b>' + T('Copia de seguridad') + '</b> ' + (S.settings.lastExport ? T('La última es de hace {n} días.', { n: daysBetween(S.settings.lastExport.slice(0, 10), t) }) : T('Tus datos solo están en este teléfono.')) + '</span><button class="btn small" data-act="export">' + T('Exportar') + '</button><button class="x" data-act="hidebackup" aria-label="' + T('Ocultar tres días') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
  }
  if (!S.settings.tipsSeen && S.sessions.length < 2 && !S.draft) {
    h += '<section class="card tips"><div class="eyebrow">' + T('Cómo funciona') + '</div><ol>' +
      '<li><b>' + T('Empieza y apunta') + '</b><span>' + T('Pulsa Empezar entreno. Escribe peso y repeticiones y marca el check de cada serie.') + '</span></li>' +
      '<li><b>' + T('Toca el número de la serie') + '</b><span>' + T('Cambia entre normal, calentamiento, al fallo y drop set.') + '</span></li>' +
      '<li><b>' + T('El descanso va solo') + '</b><span>' + T('Al marcar una serie arranca el temporizador. Al final, Terminar y guardar.') + '</span></li></ol>' +
      '<button class="btn ghost small" data-act="tipsdone">' + T('Entendido') + '</button></section>';
  }
  if (S.draft) {
    const d = S.draft, list = exList(d), dn = doneSets(d), pl = plannedSets(d, list);
    h += '<section class="card hero"><div class="eyebrow">' + (d.pausedAt ? T('Sesión en pausa') : T('Sesión en curso')) + '</div><div class="herorow"><div class="heroday' + (d.day.length > 2 ? ' sm' : '') + '">' + esc(dayBadge(d.day)) + '</div><div class="herotxt"><h2>' + esc(dayName(d.day)) + '</h2><p class="muted">' + T('{n} de {t} series hechas', { n: dn, t: pl }) + '</p></div></div><div class="pbar" aria-hidden="true"><i style="width:' + Math.min(100, pl ? dn / pl * 100 : 0) + '%"></i></div><button class="btn" data-act="go" data-tab="entreno">' + T('Continuar') + '</button></section>';
  } else if (!R.order.length) {
    h += '<section class="card hero"><div class="eyebrow">' + T('Empieza aquí') + '</div><div class="herotxt"><h2>' + T('Aún no tienes rutina') + '</h2><p class="muted">' + T('Elige una plantilla, importa la de otra persona o crea la tuya desde cero.') + '</p></div><button class="btn" data-act="gorutinas">' + T('Elegir rutina') + '</button><div class="herolinks"><button class="link" data-act="startfree">' + T('Entrenar sin rutina') + '</button></div></section>';
  } else {
    const nx = nextDay(), D = R.days[nx];
    h += '<section class="card hero"><div class="row between"><div class="eyebrow">' + T('Siguiente sesión') + '</div><button class="link rlink" data-act="gorutinas">' + esc(R.name) + ' ›</button></div><div class="herorow"><div class="heroday' + (nx.length > 2 ? ' sm' : '') + '">' + esc(dayBadge(nx)) + '</div><div class="herotxt"><h2>' + esc(D.name) + '</h2><p class="muted">' + (isCardioDay(D) ? T('Cardio') + ', ' : '') + plural(D.ex.length, 'ejercicio', 'ejercicios') + ', ' + plural(D.ex.reduce((a, e) => a + (e.s || 0), 0), 'serie', 'series') + '</p></div></div><button class="btn" data-act="start" data-day="' + esc(nx) + '">' + T('Empezar entreno') + '</button><div class="herolinks"><button class="link" data-act="go" data-tab="entreno">' + T('Elegir otro día') + '</button><button class="link" data-act="startfree">' + T('Sesión libre') + '</button></div></section>';
  }
  if (S.settings.nutrition && !ui.nutriOpen) {
    h += '<section class="card nutri-sum"><div class="row between"><div><div class="eyebrow">' + esc(flong(t)) + '</div><p class="nk"><b>' + fmt(tg.kcal, 0) + ' kcal</b> <span class="muted">' + esc(tLabel(type)) + '</span></p></div><button class="link" data-act="nutri" aria-expanded="false">' + T('Ver macros') + '</button></div></section>';
  } else if (S.settings.nutrition) {
    h += '<section class="card"><div class="row between"><div class="eyebrow">' + esc(flong(t)) + '</div><button class="link" data-act="nutri" aria-expanded="true">' + T('Ocultar') + '</button></div><div class="seg" role="radiogroup" aria-label="' + T('Tipo de día') + '">' +
      ['train', 'bike', 'rest'].map(k => '<button role="radio" aria-checked="' + (k === type) + '" data-act="daytype" data-v="' + k + '">' + esc(tLabel(k)) + '</button>').join('') +
      '</div><div class="kcal"><b>' + fmt(tg.kcal, 0) + '</b><span>' + T('kcal objetivo') + '</span></div><div class="macros">' + macroTiles(tg) + '</div><p class="muted small">' + T(TIPS[type]) + '</p></section>';
  } else {
    h += '<section class="card"><div class="eyebrow">' + esc(flong(t)) + '</div><div class="row between"><b>' + esc(tLabel(type)) + '</b><button class="link" data-act="gonutri">' + T('Activar calorías y macros') + '</button></div></section>';
  }
  const mon = monday(t), goal = weeklyGoal(), sk = streak();
  let wk = '', cnt = 0, wsets = 0;
  for (let i = 0; i < 7; i++) {
    const dd = addDays(mon, i), ss = S.sessions.filter(s => s.date === dd);
    cnt += ss.length; ss.forEach(s => (wsets += nSets(s)));
    const dt = dayType(dd);
    wk += '<div class="' + (dd === t ? 'today' : '') + '"><i class="' + (ss.length ? 'on' : dt === 'bike' ? 'bike' : '') + '" title="' + esc(tLabel(dt)) + '">' + (ss.length ? esc(ss[0].day === 'LIBRE' ? '✓' : ss[0].day) : dt === 'bike' ? esc(tLabel('bike').slice(0, 4).toLowerCase()) : '') + '</i>' + DAYN()[i] + '</div>';
  }
  h += '<section class="card"><div class="row between"><div class="eyebrow">' + T('Esta semana') + '</div><span class="small muted">' + T('{n} de {g} sesiones', { n: cnt, g: goal }) + ', ' + plural(wsets, 'serie', 'series') + '</span></div><div class="week">' + wk + '</div>' +
    (sk > 0 ? '<p class="small"><span class="chip up">' + T('Racha') + ' ' + plural(sk, 'semana', 'semanas') + '</span> <span class="muted">' + T('cumpliendo tu objetivo semanal') + '</span></p>' : '') + '</section>';
  const ws = S.metrics.filter(m => m.weight != null).sort((a, b) => a.date < b.date ? -1 : 1);
  const lastW = ws[ws.length - 1], avg = lastW ? avg7(ws, lastW.date) : null;
  h += '<section class="card"><div class="row between"><div class="eyebrow">' + T('Peso y medidas') + '</div><span class="small muted">' + (avg != null ? T('Media de 7 días: {v} kg', { v: fmt(avg) }) : T('Apunta tu peso cuando quieras')) + '</span></div>' + measureForm() + '</section>';
  view.innerHTML = h;
}
function measureForm() {
  const more = METRICS.slice(2).map(m => '<label class="fld" for="m-' + m.k + '">' + T(m.l) + ' (' + m.u + ')<input id="m-' + m.k + '" inputmode="decimal" autocomplete="off"></label>').join('');
  return '<form class="mform" id="mform"><label class="fld" for="mdate">' + T('Fecha') + '<input type="date" id="mdate" value="' + today() + '"></label><label class="fld" for="mw">' + T('Peso') + ' (kg)<input id="mw" inputmode="decimal" placeholder="' + fmtIn(70.5) + '" autocomplete="off"></label><label class="fld" for="mc">' + T('Cintura') + ' (cm)<input id="mc" inputmode="decimal" placeholder="80" autocomplete="off"></label>' +
    '<details class="more"><summary class="link">' + T('Más medidas') + '</summary><div class="mgrid">' + more + '</div></details><button class="btn ghost" type="submit">' + T('Guardar medida') + '</button></form>';
}

/* ---------- Entreno ---------- */
function vEntreno() {
  const d = S.draft, R = AR();
  if (!d) {
    const nx = nextDay();
    let h = '<section class="card"><div class="row between"><div class="eyebrow">' + T('Elige el día') + '</div>' + (R.order.length ? '<button class="link" data-act="gorutinas">' + esc(R.name) + ' ›</button>' : '') + '</div>';
    if (!R.order.length) h += '<p>' + T('Todavía no tienes rutina. Elige una o entrena sin plan y añade los ejercicios sobre la marcha.') + '</p><div class="row"><button class="btn" data-act="gorutinas">' + T('Elegir rutina') + '</button></div>';
    else {
      const sel = R.order.includes(ui.pday) ? ui.pday : nx, SD = R.days[sel];
      h += '<div class="daychips">';
      R.order.forEach(k => { h += '<button class="daychip' + (k === sel ? ' sel' : '') + (k === nx ? ' next' : '') + '" data-act="pday" data-day="' + esc(k) + '" aria-pressed="' + (k === sel) + '"><b>' + esc(k) + '</b><span>' + esc(R.days[k].name) + '</span><small>' + plural(R.days[k].ex.length, 'ejercicio', 'ejercicios') + '</small>' + (isCardioDay(R.days[k]) ? '<i class="tag cardio">' + T('Cardio') + '</i>' : '') + (k === nx ? '<i class="tag">' + T('Toca') + '</i>' : '') + '</button>'; });
      h += '</div></section><section class="card prev"><div class="row between"><div><div class="eyebrow">' + T('Vista previa') + '</div><h2>' + esc(sel) + ' ' + esc(SD.name) + '</h2></div></div><ol class="pl">' +
        SD.ex.map(e => '<li><span>' + esc(exName(e.n)) + '</span><em>' + esc(targetTxt(e, e.s || 1)) + '</em></li>').join('') + '</ol><button class="btn" data-act="start" data-day="' + esc(sel) + '">' + T('Empezar') + ' ' + esc(sel) + '</button><p class="muted small">' + T('Los días van en orden: {o}. Si un día no puedes entrenar, haz el siguiente cuando vuelvas.', { o: R.order.join(' → ') }) + '</p>';
    }
    h += '</section><div class="plain"><span>' + T('Entrena lo que quieras, sin plan, y todo queda en tu historial.') + '</span><button class="link" data-act="startfree">' + T('Sesión libre') + '</button></div>';
    view.innerHTML = h; return;
  }
  const list = exList(d); ui.cur = list;
  const done = doneSets(d), plan = plannedSets(d, list), cur = currentEx(d, list), paused = !!d.pausedAt;
  const title = d.dn || (d.day === 'LIBRE' ? T('Sesión libre') : d.day + '  ' + dayName(d.day));
  let h;
  if (d.editingId) {
    h = '<section class="card live-edit"><div class="eyebrow">' + T('Editando sesión guardada') + '</div><h2>' + esc(title) + '</h2><label class="fld" for="sdate">' + T('Fecha') + '<input type="date" id="sdate" value="' + esc(d.date) + '"></label></section>';
  } else {
    h = '<section class="live' + (paused ? ' paused' : '') + '" aria-label="' + T('Sesión en curso') + '"><div class="live-row"><div class="live-clock"><span class="state"><i aria-hidden="true"></i>' + (paused ? T('En pausa') : T('En curso')) + '</span><b data-clock>' + mmss(elapsed(d) / 1000) + '</b></div>' +
      '<div class="live-prog"><b>' + done + '<small>/' + plan + '</small></b><span>' + T('series') + '</span></div>' +
      '<button class="live-pause" data-act="pause" aria-pressed="' + paused + '">' + (paused ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>' + T('Seguir') : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>' + T('Pausar')) + '</button></div>' +
      '<div class="pbar"><i style="width:' + Math.min(100, plan ? done / plan * 100 : 0) + '%"></i></div>' +
      '<p class="live-now">' + (cur ? T('Ahora') + ': <b>' + esc(exName(cur.e.n)) + '</b>, ' + T('serie {j} de {n}', { j: cur.j + 1, n: cur.rows }) : plan ? '<b>' + T('Todas las series hechas.') + '</b> ' + T('Pulsa Terminar y guardar.') : T('Añade el primer ejercicio.')) + '</p></section>';
    h += '<section class="card sessmeta"><h2>' + esc(title) + '</h2><label class="fld" for="sdate"><span class="sr">' + T('Fecha') + '</span><input type="date" id="sdate" value="' + esc(d.date) + '"></label></section>';
  }
  list.forEach((e, i) => { h += exCard(e, i, d, cur && cur.i === i && !d.editingId, list.length); });
  if (!list.length) h += '<p class="empty">' + T('Aún no hay ejercicios. Añade el primero.') + '</p>';
  h += '<button class="btn ghost block" data-act="pickex">+ ' + T('Añadir ejercicio') + '</button>';
  h += '<label class="fld" for="snote">' + T('Notas de la sesión') + '<textarea id="snote" placeholder="' + T('Sensaciones, molestias, máquina ocupada…') + '">' + esc(d.note || '') + '</textarea></label>';
  h += '<p class="muted small">' + T('El ✓ marca la serie y arranca el descanso. Si dejas un campo vacío, se usa lo que aparece en gris.') + '</p>';
  if (ui.confirm === 'discard') h += '<div class="savebar"><button class="btn danger" data-act="discard-yes">' + (d.editingId ? T('Descartar cambios') : T('Borrar esta sesión')) + '</button><button class="btn ghost" data-act="cancel">' + T('Seguir') + '</button></div>';
  else h += '<div class="savebar"><button class="btn ghost" data-act="discard" style="flex:0 0 auto">' + T('Descartar') + '</button><button class="btn" data-act="save">' + (d.editingId ? T('Guardar cambios') : T('Terminar y guardar')) + '</button></div>';
  view.innerHTML = h;
}
function targetTxt(e, rows) {
  const t = tType(e), range = e.lo != null ? (e.lo === e.hi ? e.lo : e.lo + '-' + e.hi) : '';
  return (e.s || rows) + ' × ' + range + (t === 'time' ? ' s' : t === 'dist' ? ' min' : '') + (e.per ? ' ' + T(e.per) : '') + (e.rir && e.rir !== '—' ? ', RIR ' + e.rir : '');
}
function exCard(e, i, d, isCur, n) {
  const t = tType(e), vals = d.vals[e.n] || [], rows = d.rows[e.n] || e.s || 1;
  const last = lastFor(e.n, d.editingId), sg = suggest(e, last), info = exInfo(e.n);
  const sw = Object.values(d.swap || {}).includes(e.n);
  let allDone = true; for (let j = 0; j < rows; j++) if (!(vals[j] && vals[j].done)) allDone = false;
  let h = '<article class="ex' + (allDone ? ' alldone' : '') + (isCur ? ' cur' : '') + '" id="ex-' + i + '"><header><span class="num">' + (allDone ? '✓' : i + 1) + '</span><div class="hd">' + (isCur ? '<span class="nowtag">' + T('Ahora') + '</span>' : '') + '<h3>' + esc(exName(e.n)) + '</h3><div class="target">' + esc(targetTxt(e, rows)) + '</div></div><div class="chips">' +
    (sg && sg.kind === 'up' ? '<span class="chip up">' + T('Sube peso') + '</span>' : '') + (e.ss ? '<span class="chip ss">' + T('Superserie') + '</span>' : '') + (e.nf ? '<span class="chip nf">' + T('Sin fallo') + '</span>' : '') + (sw ? '<span class="chip ss">' + T('Cambiado hoy') + '</span>' : '') + '</div>' +
    (d.editingId || n < 2 ? '' : '<div class="mv"><button data-act="exmove" data-i="' + i + '" data-v="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="' + T('Subir {n}', { n: esc(exName(e.n)) }) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button><button data-act="exmove" data-i="' + i + '" data-v="1"' + (i === n - 1 ? ' disabled' : '') + ' aria-label="' + T('Bajar {n}', { n: esc(exName(e.n)) }) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>') + '</header>';
  if (!d.editingId && !vals.some(v => v && v.done)) {
    const qa = quickAlts(e, ui.cur.map(x => x.n));
    if (qa.length) h += '<div class="alts"><span>' + T('Alternativas') + ':</span>' + qa.map(a => '<button class="altchip" data-act="altpick" data-i="' + i + '" data-n="' + esc(a) + '">' + esc(exName(a)) + '<small>' + esc(L(EQUIP[(exInfo(a) || {}).eq] || EQUIP.ot)) + '</small></button>').join('') + '</div>';
  }
  if (e.note) h += '<div class="line exnote">' + esc(e.note) + '</div>';
  h += '<div class="line">' + (last ? T('Última vez ({d})', { d: fdate(last.date) }) + ': ' + setsHtml(t, last.sets) : T('Sin registros todavía')) + '</div>';
  if (sg) h += '<div class="line sg' + (sg.kind === 'up' ? '' : ' hold') + '">' + esc(sg.txt) + '</div>';
  if (ui.guide === 'c:' + e.n && info) h += guideHtml(info);
  h += '<div class="sets">';
  for (let j = 0; j < rows; j++) {
    const v = vals[j] || {}; let wb = 0; for (let q = 0; q < j; q++) if (vals[q] && vals[q].k === 'w') wb++;
    const ls = v.k === 'w' ? null : last && last.sets[j - wb];
    const pv = j > 0 && v.k !== 'w' ? vals[j - 1] : null, pvOk = pv && pv.k !== 'w' && pv.done;
    const phW = sg && sg.kind === 'up' ? sg.w : ls && ls.w != null ? ls.w : pvOk && num(pv.w) ? num(pv.w) : sg ? sg.w : null;
    const phR = ls ? ls.r : pvOk && num(pv.r) ? pv.r : '';
    h += '<div class="set' + (t !== 'w' && t !== 'dist' ? ' nw' : '') + (v.done ? ' done' : '') + '"><button class="sn' + (v.k ? ' k-' + v.k : '') + '" data-act="setkind" data-i="' + i + '" data-j="' + j + '" aria-label="' + T('Serie {n}', { n: j + 1 }) + ': ' + (SET_KINDS[v.k] ? T(SET_KINDS[v.k][0]) : T('normal')) + '. ' + T('Toca para cambiar el tipo') + '">' + (v.k ? kindLetter(v.k) : j + 1 - wb) + '</button>';
    if (t === 'dist') h += '<div class="unit"><input id="w-' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" data-k="w" inputmode="decimal" autocomplete="off" aria-label="' + T('Kilómetros (opcional), serie {n}', { n: j + 1 }) + '" placeholder="' + (ls && ls.w != null ? fmtIn(ls.w) : '') + '" value="' + esc(v.w ?? '') + '"><em>km</em></div>';
    if (t === 'w') h += '<div class="unit"><input id="w-' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" data-k="w" inputmode="decimal" autocomplete="off" aria-label="' + T('Peso, serie {n}', { n: j + 1 }) + '" placeholder="' + fmtIn(phW) + '" value="' + esc(v.w ?? '') + '"><em>kg</em></div>';
    h += '<div class="unit"><input id="r-' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" data-k="r" inputmode="numeric" autocomplete="off" aria-label="' + (t === 'time' ? T('Segundos, serie {n}', { n: j + 1 }) : t === 'dist' ? T('Minutos, serie {n}', { n: j + 1 }) : T('Repeticiones, serie {n}', { n: j + 1 })) + '" placeholder="' + esc(phR) + '" value="' + esc(v.r ?? '') + '"><em>' + (t === 'time' ? 's' : t === 'dist' ? 'min' : 'reps') + '</em></div>';
    h += '<button class="check" data-act="check" data-i="' + i + '" data-j="' + j + '" aria-pressed="' + !!v.done + '" aria-label="' + T('Serie {n} hecha', { n: j + 1 }) + '"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button></div>';
  }
  const x = exInfo(e.n), barbell = !!(x && x.eq === 'bb');
  if (t === 'w' && ui.plates === e.n) {
    const cj = vals.findIndex((v, j) => j < rows && !(v && v.done)), jj = cj < 0 ? 0 : cj, el = vals[jj] || {};
    const w = num(el.w) || (sg ? sg.w : null) || (last ? Math.max(0, ...last.sets.map(z => z.w || 0)) : 0), ps = w ? plateSplit(w, 20) : null;
    h += '<div class="line plates">' + (ps ? T('{w} kg con barra de 20: por lado {p}', { w: fmt(w), p: '<b>' + (ps.out.join(' + ') || '—') + '</b>' }) + (ps.rest ? ' ' + T('(faltan {v} kg)', { v: fmt(ps.rest, 2) }) : '') : T('Escribe el peso de la serie para ver los discos.')) + '</div>';
  }
  h += '</div><div class="exfoot"><div class="tools"><button class="link" data-act="addset" data-i="' + i + '">+ ' + T('Serie') + '</button>' + (rows > 1 ? '<button class="link" data-act="delset" data-i="' + i + '">− ' + T('Serie') + '</button>' : '') + (t === 'w' && !d.editingId && !vals.some(v => v && v.k === 'w') && !vals.some(v => v && v.done) ? '<button class="link" data-act="warmup" data-i="' + i + '">+ ' + T('Calentamiento') + '</button>' : '') + (t === 'w' && barbell ? '<button class="link" data-act="plates" data-i="' + i + '" aria-expanded="' + (ui.plates === e.n) + '">' + T('Discos') + '</button>' : '') + '</div><div class="row2">' + (e.rest ? '<button class="link sec" data-act="rest" data-i="' + i + '">' + T('Descanso') + ' ' + mmss(e.rest) + '</button>' : '') +
    '<span class="sp"></span><button class="link sec" data-act="swap" data-i="' + i + '">' + T('Cambiar') + '</button>' + (info ? '<button class="link sec" data-act="guide" data-v="c:' + esc(e.n) + '" aria-expanded="' + (ui.guide === 'c:' + e.n) + '">' + T('Técnica') + '</button>' : '') +
    '<button class="link sec danger-t" data-act="exskip" data-i="' + i + '">' + (ui.confirm === 'xs:' + e.n ? T('Sí, quitar') : T('Quitar')) + '</button></div></div></article>';
  return h;
}
function videoHtml(n) {
  const v = S.videos[n];
  let h = '<div class="vid">';
  if (v) h += '<button class="vthumb" data-act="vidplay" data-v="' + esc(v) + '" aria-label="' + T('Reproducir vídeo de {n}', { n: esc(exName(n)) }) + '"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + esc(v) + '/hqdefault.jpg"><span class="vplay" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span></button>';
  h += '<div class="vacts"><a class="btn ghost small" href="' + esc(videoSearchUrl(n)) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 15l5-3-5-3z"/><rect x="2.5" y="5" width="19" height="14" rx="4"/></svg>' + (v ? T('Ver más vídeos') : T('Ver vídeos en YouTube')) + '</a>' + (v ? '<button class="link danger-t" data-act="viddel" data-n="' + esc(n) + '">' + T('Quitar vídeo') + '</button>' : '') + '</div>';
  if (!v) h += '<details class="vsave"><summary>' + T('Guardar un vídeo aquí') + '</summary><p class="small muted">' + T('Busca uno que te guste, copia el enlace y pégalo. Se verá aquí sin salir de la app, y si compartes la rutina, tus amigos también lo verán.') + '</p><div class="row"><input type="url" inputmode="url" autocomplete="off" placeholder="https://youtu.be/…" aria-label="' + T('Enlace del vídeo') + '"><button class="btn small" data-act="vidsave" data-n="' + esc(n) + '">' + T('Guardar') + '</button></div></details>';
  return h + '</div>';
}
function guideHtml(x) {
  if (x.custom || !x.guide) return '<div class="guide"><p class="small muted">' + T('Ejercicio propio, sin guía.') + '</p>' + videoHtml(x.id) + '</div>';
  const g = x.guide[LANG] || x.guide.es;
  const mus = x.m.map(mLabel).join(', ') + (x.s.length ? '. ' + T('También') + ': ' + x.s.map(mLabel).join(', ') : '');
  return '<div class="guide"><div class="gmeta"><span class="chip ss">' + esc(L(PATTERNS[x.p])) + '</span><span class="chip">' + esc(L(EQUIP[x.eq])) + '</span></div><p class="small muted">' + esc(mus) + '</p>' +
    '<dl><dt>' + T('Posición inicial') + '</dt><dd>' + esc(g.setup) + '</dd><dt>' + T('Ejecución') + '</dt><dd>' + esc(g.exec) + '</dd><dt>' + T('Claves') + '</dt><dd>' + esc(g.cues) + '</dd><dt>' + T('Errores frecuentes') + '</dt><dd>' + esc(g.errors) + '</dd></dl>' + videoHtml(x.id) + '</div>';
}

/* ---------- Progreso ---------- */
function vProg() {
  let h = '<div class="seg" role="radiogroup" aria-label="' + T('Vista') + '">' + [['fuerza', 'Fuerza'], ['volumen', 'Volumen'], ['cuerpo', 'Cuerpo'], ['records', 'Récords']].map(([k, l]) => '<button role="radio" aria-checked="' + (ui.prog === k) + '" data-act="prog" data-v="' + k + '">' + T(l) + '</button>').join('') + '</div>';
  if (ui.prog === 'fuerza') h += progFuerza(); else if (ui.prog === 'volumen') h += progVolumen(); else if (ui.prog === 'cuerpo') h += progCuerpo(); else h += progRecords();
  view.innerHTML = h;
}
function progFuerza() {
  const names = allExerciseNames(), R = AR();
  if (!names.length) return '<section class="card"><p class="empty">' + T('Cuando guardes sesiones verás aquí la evolución de cada ejercicio.') + '</p></section>';
  const withData = names.filter(n => S.sessions.some(s => s.ex.some(e => e.n === n)));
  if (!ui.progEx || !names.includes(ui.progEx)) ui.progEx = withData[0] || names[0];
  let h = '<section class="card"><label class="fld" for="psel">' + T('Ejercicio') + '<select id="psel">';
  R.order.forEach(k => { h += '<optgroup label="' + esc(k + '  ' + R.days[k].name) + '">'; R.days[k].ex.forEach(e => { h += '<option value="' + esc(e.n) + '"' + (e.n === ui.progEx ? ' selected' : '') + '>' + esc(exName(e.n)) + '</option>'; }); h += '</optgroup>'; });
  const extra = names.filter(n => !routineEx(n));
  if (extra.length) { h += '<optgroup label="' + T('Fuera de la rutina') + '">'; extra.forEach(n => { h += '<option value="' + esc(n) + '"' + (n === ui.progEx ? ' selected' : '') + '>' + esc(exName(n)) + '</option>'; }); h += '</optgroup>'; }
  h += '</select></label>';
  const t = exType(ui.progEx), pts = [], rowsT = [];
  sortedSessions().forEach(s => { const e = s.ex.find(x => x.n === ui.progEx); if (!e) return; let best = null, bs = null; e.sets.forEach(z => { const m = metric(t, z); if (m != null && (best == null || m > best)) { best = m; bs = z; } }); if (best != null) { pts.push({ d: s.date, y: best }); rowsT.push({ date: s.date, sets: e.sets, best: bs, y: best }); } });
  let run = -Infinity; pts.forEach(p => { if (p.y > run) { p.pr = true; run = p.y; } });
  const per = ui.pper || 'all', from = per === '1m' ? addDays(today(), -30) : per === '3m' ? addDays(today(), -91) : per === '6m' ? addDays(today(), -182) : '';
  const allN = pts.length; if (from) { for (let q = pts.length - 1; q >= 0; q--) if (pts[q].d < from) { pts.splice(q, 1); rowsT.splice(q, 1); } }
  h += '<div class="seg small" role="radiogroup" aria-label="' + T('Periodo') + '">' + [['1m', '1 mes'], ['3m', '3 meses'], ['6m', '6 meses'], ['all', 'Todo']].map(([k, l]) => '<button role="radio" aria-checked="' + (per === k) + '" data-act="pper" data-v="' + k + '">' + T(l) + '</button>').join('') + '</div>';
  const unit = t === 'w' ? 'kg' : t === 'time' ? 's' : t === 'dist' ? 'min' : 'reps';
  if (!pts.length) { h += '<p class="empty">' + (allN ? T('No hay sesiones de este ejercicio en este periodo.') : T('Todavía no hay series de este ejercicio.')) + '</p></section>'; return h; }
  const first = pts[0].y, lastp = pts[pts.length - 1].y, max = Math.max(...pts.map(p => p.y));
  h += '<div class="stats">' + stat(fmt(lastp) + ' ' + unit, t === 'w' ? T('1RM est. último') : T('Mejor serie, última')) + stat(fmt(max) + ' ' + unit, T('Mejor marca')) + stat((lastp >= first ? '+' : '') + fmt(first ? (lastp - first) / first * 100 : 0) + ' %', per === 'all' ? T('Desde el inicio') : T('En el periodo')) + '</div>';
  h += '<div class="chart">' + lineChart([{ pts, color: 'var(--accent)', area: true, dots: true }], { label: T('Evolución de {n}', { n: exName(ui.progEx) }) }) + '</div>';
  if (pts.some(p => p.pr)) h += '<p class="small legend"><i class="lg-pr" aria-hidden="true"></i>' + T('Punto marcado: nuevo récord en ese día') + '</p>';
  if (t === 'w') h += '<p class="muted small">' + T('1RM estimado (Epley) de la mejor serie de cada sesión: sirve para comparar días con distinto peso y repeticiones.') + '</p>';
  h += '<div class="tablewrap"><table class="t"><thead><tr><th>' + T('Fecha') + '</th><th style="text-align:right">' + T('Series') + '</th></tr></thead><tbody>' + rowsT.slice(-8).reverse().map(r => '<tr' + (r.y === max ? ' class="bestrow"' : '') + '><td>' + fdate(r.date) + (r.y === max ? ' <span class="chip pr">' + T('Mejor') + '</span>' : '') + '</td><td class="m">' + setsHtml(t, r.sets) + '</td></tr>').join('') + '</tbody></table></div></section>';
  return h;
}
function progVolumen() {
  const cur = monday(today()), weeks = [];
  for (let i = 9; i >= 0; i--) { const m = addDays(cur, -7 * i); weeks.push({ m, sets: 0, vol: 0, n: 0 }); }
  S.sessions.forEach(s => { const w = weeks.find(x => x.m === monday(s.date)); if (!w) return; w.sets += nSets(s); w.vol += vol(s); w.n++; });
  const has = weeks.some(w => w.n);
  let h = '<section class="card"><div class="eyebrow">' + T('Series por semana, últimas 10') + '</div>';
  if (!has) return h + '<p class="empty">' + T('Cuando guardes sesiones verás aquí el volumen semanal.') + '</p></section>';
  h += '<div class="chart">' + barChart(weeks.map(w => ({ label: +w.m.slice(8) + '/' + +w.m.slice(5, 7), y: w.sets })), { label: T('Series por semana') }) + '</div>';
  const cw = weeks[weeks.length - 1], act = weeks.filter(w => w.n);
  h += '<div class="stats">' + stat(cw.n + '/' + weeklyGoal(), T('sesiones esta semana')) + stat(fmt(act.reduce((a, w) => a + w.n, 0) / act.length), T('sesiones por semana de media')) + stat(fmt(cw.vol / 1000, 1) + ' t', T('tonelaje esta semana')) + '</div>';
  /* aviso suave si el volumen sube de golpe respecto a las 4 semanas anteriores */
  const prev = weeks.slice(-5, -1).filter(w => w.n), pavg = prev.length ? prev.reduce((a, w) => a + w.sets, 0) / prev.length : 0;
  if (pavg >= 10 && cw.sets > pavg * 1.5) h += '<p class="small note">' + T('Esta semana llevas bastantes más series que tu media reciente ({a} frente a {b}). Si notas más fatiga de la habitual, es normal: sube el volumen poco a poco.', { a: cw.sets, b: fmt(pavg, 0) }) + '</p>';
  h += '</section>';
  const ms = muscleSets(addDays(today(), -6), today()), ent = Object.entries(ms).filter(([g]) => g !== 'mobility' && g !== 'cardio').sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...ent.map(x => x[1]));
  h += '<section class="card"><div class="eyebrow">' + T('Series por músculo, últimos 7 días') + '</div>';
  if (!ent.length) h += '<p class="empty">' + T('No hay series en los últimos 7 días.') + '</p>';
  else h += musBars(ent, mx) + '<p class="muted small">' + T('Como referencia general, entre 10 y 20 series semanales por grupo muscular funcionan bien para la mayoría de personas.') + '</p>';
  return h + '</section>';
}
function musBars(ent, mx) { return '<div class="mus">' + ent.map(([g, n]) => '<div class="mu"><span>' + esc(gLabel(g)) + '</span><div class="mbar" aria-hidden="true"><i style="width:' + Math.round(n / mx * 100) + '%"></i></div><b>' + fmt(n, 0) + '</b></div>').join('') + '</div>'; }
function progCuerpo() {
  const ms = S.metrics.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0));
  let h = '<section class="card"><div class="eyebrow">' + T('Nueva medida') + '</div>' + measureForm() + '</section>';
  const avail = METRICS.filter(m => ms.some(x => x[m.k] != null));
  if (!avail.length) return h + '<p class="empty">' + T('Apunta tu peso, tu cintura o lo que quieras seguir. Con unas cuantas medidas verás aquí la tendencia.') + '</p>';
  if (!avail.some(m => m.k === ui.pmet)) ui.pmet = avail[0].k;
  const M = METRICS.find(m => m.k === ui.pmet), pts = ms.filter(x => x[M.k] != null).map(x => ({ d: x.date, y: x[M.k] }));
  h += '<section class="card"><div class="chips2" role="radiogroup" aria-label="' + T('Medida') + '">' + avail.map(m => '<button class="pill" role="radio" aria-checked="' + (m.k === ui.pmet) + '" data-act="pmet" data-v="' + m.k + '">' + T(m.l) + '</button>').join('') + '</div>';
  const goal = M.k === 'waist' ? S.settings.waistGoal : M.k === 'weight' ? S.settings.weightGoal : null;
  const d0 = pts[0].y, dl = pts[pts.length - 1].y;
  h += '<div class="row between"><div class="eyebrow">' + T(M.l) + ' (' + M.u + ')</div><span class="small muted">' + (pts.length > 1 ? T('{s}{v} {u} desde el {d}', { s: dl <= d0 ? '−' : '+', v: fmt(Math.abs(dl - d0)), u: M.u, d: fdate(pts[0].d) }) : '') + '</span></div>';
  const series = [];
  if (M.k === 'weight') { const wsAll = ms.filter(x => x.weight != null), dates = [...new Set(pts.map(p => p.d))]; series.push({ pts: dates.map(d => ({ d, y: avg7(wsAll, d) })), color: 'var(--accent)', w: 2.5 }, { pts, color: 'var(--muted)', dots: true, w: 0 }); }
  else series.push({ pts, color: 'var(--accent)', area: true, dots: true });
  h += '<div class="chart">' + lineChart(series, { ref: goal, refLabel: goal != null ? T('Objetivo') + ' ' + fmt(goal) + ' ' + M.u : '', label: T(M.l) }) + '</div>';
  if (M.k === 'weight') h += '<p class="muted small">' + T('La línea es la media de 7 días; los puntos grises son cada pesada.') + '</p>';
  h += '</section>';
  h += '<section class="card"><div class="eyebrow">' + T('Registros') + '</div><div class="mlist">' + ms.slice().reverse().slice(0, 30).map(m => '<div><span>' + fdate(m.date) + '</span><span class="vals">' + METRICS.filter(x => m[x.k] != null).map(x => '<span>' + esc(T(x.l) + ' ' + fmt(m[x.k]) + ' ' + x.u) + '</span>').join('') + '</span>' + (ui.confirm === 'm:' + m.id ? '<button class="x" data-act="delm" data-id="' + esc(m.id) + '" aria-label="' + T('Confirmar borrado') + '" style="color:var(--bad)">✓</button>' : '<button class="x" data-act="askm" data-id="' + esc(m.id) + '" aria-label="' + T('Borrar medida del {d}', { d: fdate(m.date) }) + '">×</button>') + '</div>').join('') + '</div></section>';
  return h;
}
function progRecords() {
  const prs = prEvents().slice(0, 8), best = bestList().sort((a, b) => exName(a.n).localeCompare(exName(b.n), LANG));
  if (!best.length) return '<section class="card"><p class="empty">' + T('Aquí verás tus mejores marcas y cada vez que batas un récord.') + '</p></section>';
  let h = '<section class="card"><div class="eyebrow">' + T('Récords recientes') + '</div>';
  h += prs.length ? '<ul class="prs">' + prs.map(p => '<li><span class="chip pr">' + T('Récord') + '</span> <b>' + esc(exName(p.n)) + '</b> <span class="muted">' + esc(p.txt) + '</span> <span class="muted small">' + fdate(p.date) + '</span></li>').join('') + '</ul>' : '<p class="empty">' + T('Todavía no has batido ningún récord. Se registran cuando superas una marca anterior.') + '</p>';
  h += '</section><section class="card"><div class="eyebrow">' + T('Mejor marca de cada ejercicio') + '</div><div class="tablewrap"><table class="t"><tbody>' + best.map(b => '<tr><td>' + esc(exName(b.n)) + '<br><span class="muted small">' + fdate(b.date) + '</span></td><td class="m">' + esc(setTxt(b.t, b.z)) + (b.t === 'w' && b.z.w ? '<br>' + T('1RM est.') + ' ' + fmt(b.v) + ' kg' : '') + '</td></tr>').join('') + '</tbody></table></div></section>';
  return h;
}

/* ---------- Historial ---------- */
function calendarHtml(all) {
  const t = today(), ym = ui.calM || t.slice(0, 7), [y, mo] = ym.split('-').map(Number), first = new Date(y, mo - 1, 1), days = new Date(y, mo, 0).getDate();
  const byDate = {}; all.forEach(x => { (byDate[x.date] = byDate[x.date] || []).push(x); });
  const pad = (first.getDay() + 6) % 7, monthSess = all.filter(x => x.date.slice(0, 7) === ym);
  const label = first.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' }), prev = new Date(y, mo - 2, 1), next = new Date(y, mo, 1);
  const k = dt => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
  let h = '<section class="card cal"><div class="row between calh"><button class="link" data-act="calm" data-v="' + k(prev) + '" aria-label="' + T('Mes anterior') + '">‹</button><b>' + esc(label) + '</b><button class="link" data-act="calm" data-v="' + k(next) + '"' + (k(next) > t.slice(0, 7) ? ' disabled' : '') + ' aria-label="' + T('Mes siguiente') + '">›</button></div>';
  h += '<div class="calg" role="grid">' + DAYN().map(n => '<span class="cdn">' + n + '</span>').join('') + '<span></span>'.repeat(pad);
  for (let d = 1; d <= days; d++) {
    const ds = ym + '-' + String(d).padStart(2, '0'), ss = byDate[ds] || [], c = ss.length ? (ss.every(x => x.cardio) ? ' cardio' : ' tr') : '';
    h += ss.length ? '<button class="cd' + c + (ds === t ? ' today' : '') + (ui.hday === ds ? ' sel' : '') + '" data-act="calday" data-v="' + ds + '" aria-label="' + esc(flong(ds)) + ': ' + plural(ss.length, 'sesión', 'sesiones') + '">' + d + '</button>' : '<span class="cd' + (ds === t ? ' today' : '') + '">' + d + '</span>';
  }
  const sk = streak();
  h += '</div><div class="calf small muted"><span>' + plural(monthSess.length, 'sesión este mes', 'sesiones este mes') + '</span>' + (sk > 0 ? '<span>' + T('Racha') + ': ' + plural(sk, 'semana', 'semanas') + '</span>' : '') + '</div></section>';
  return h;
}
function vHist() {
  const all = sortedSessions().reverse();
  if (!all.length) { view.innerHTML = '<p class="empty">' + T('Aún no hay sesiones. Ve a Entreno, apunta tus series y pulsa Terminar y guardar.') + '</p>'; return; }
  const q = norm(ui.hq), byDay = ui.hday ? all.filter(x => x.date === ui.hday) : all, s = q ? byDay.filter(x => norm(dayName(x.day, x)).includes(q) || x.ex.some(e => norm(exName(e.n)).includes(q) || norm(e.n).includes(q)) || norm(x.note).includes(q)) : byDay;
  let h = calendarHtml(all) + (ui.hday ? '<div class="row between"><b>' + esc(flong(ui.hday)) + '</b><button class="link" data-act="calday" data-v="">' + T('Ver todas') + '</button></div>' : '') + '<label class="fld" for="hq">' + T('Buscar') + '<input type="search" id="hq" placeholder="' + T('Ejercicio, sesión o nota') + '" value="' + esc(ui.hq) + '" autocomplete="off"></label>', curM = '';
  if (!s.length) h += '<p class="empty">' + T('No hay sesiones que coincidan con «{q}».', { q: esc(ui.hq) }) + '</p>';
  const mo = x => parseD(x.date).toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
  s.forEach(x => {
    const m = mo(x);
    if (m !== curM) { curM = m; const cnt = s.filter(y => mo(y) === m).length; h += '<div class="row between month"><span class="eyebrow">' + esc(m) + '</span><span class="small muted">' + plural(cnt, 'sesión', 'sesiones') + '</span></div>'; }
    h += '<details class="sess"' + (ui.confirm === 's:' + x.id || q || ui.hday ? ' open' : '') + '><summary><span class="d' + (x.day.length > 2 ? ' sm' : '') + '">' + esc(dayBadge(x.day)) + '</span><span class="t"><b>' + esc(dayName(x.day, x)) + '</b><span>' + esc(flong(x.date)) + ', ' + plural(nSets(x), 'serie', 'series') + (x.dur ? ', ' + x.dur + ' min' : '') + '</span></span><span class="v">' + (vol(x) ? fmt(vol(x), 0) + ' kg' : '') + '</span></summary><div class="body"><div class="tablewrap"><table class="t"><tbody>';
    x.ex.forEach(e => { const t = exType(e.n); h += '<tr><td>' + esc(exName(e.n)) + '</td><td class="m">' + setsHtml(t, e.sets) + '</td></tr>'; });
    h += '</tbody></table></div>' + (x.note ? '<p class="small muted">' + esc(x.note) + '</p>' : '');
    h += ui.confirm === 's:' + x.id ? '<div class="row"><button class="btn danger small" data-act="dels" data-id="' + esc(x.id) + '">' + T('Confirmar borrado') + '</button><button class="btn ghost small" data-act="cancel">' + T('Cancelar') + '</button></div>'
      : '<div class="row"><button class="btn small" data-act="repeat" data-id="' + esc(x.id) + '">' + T('Repetir') + '</button><button class="btn ghost small" data-act="sharesess" data-id="' + esc(x.id) + '">' + T('Compartir') + '</button><button class="btn ghost small" data-act="sess2routine" data-id="' + esc(x.id) + '">' + T('Guardar como rutina') + '</button><button class="btn ghost small" data-act="edit" data-id="' + esc(x.id) + '">' + T('Editar') + '</button><button class="link danger-t" data-act="asks" data-id="' + esc(x.id) + '">' + T('Borrar') + '</button></div>';
    h += '</div></details>';
  });
  view.innerHTML = h;
}
