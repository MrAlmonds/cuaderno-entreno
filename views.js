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
  applyTheme(); paintSystemBar(); translateStatic();
  document.body.dataset.tab = ui.tab;
  if (onb) { document.body.classList.remove('training'); vOnboard(); renderTimer(); renderLive(); renderFocus(); return; }
  const nav = inRoutines() ? 'rutinas' : ui.tab;
  document.querySelectorAll('.tabbar button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === nav ? 'page' : 'false'));
  $('#ttl').textContent = ui.tab === 'ajustes' && ui.sub ? T(SUBTITLES[ui.sub]) : T(TITLES[ui.tab]);
  $('#tdot').hidden = !S.draft;
  const hs = $('#hsub'), nm = (S.profile.name || '').trim();
  hs.innerHTML = (P.list.length > 1 && nm ? '<span class="hname">' + esc(nm) + '</span>' : '') + '<span class="avatar" aria-hidden="true">' + esc(nm.slice(0, 1).toUpperCase() || '?') + '</span>';
  hs.hidden = false; hs.setAttribute('aria-label', T('Ajustes'));
  if (ui.tab === 'ajustes' && !inRoutines()) hs.setAttribute('aria-current', 'page'); else hs.removeAttribute('aria-current');
  const fid = document.activeElement && document.activeElement.id, fe = document.activeElement;
  const pos = fe && typeof fe.selectionStart === 'number' ? fe.selectionStart : null;
  ({ hoy: vHoy, entreno: vEntreno, progreso: vProg, historial: vHist, ajustes: vAjustes })[ui.tab]();
  if (fid) {
    const el = document.getElementById(fid);
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { el.focus({ preventScroll: true }); try { if (pos != null && el.type !== 'date') el.setSelectionRange(pos, pos); } catch (e) { /* tipo sin selección */ } }
  }
  document.body.classList.toggle('training', ui.tab === 'entreno' && !!S.draft && !S.draft.editingId);
  renderTimer(); renderLive(); renderFocus(); keepAwake();
}
/* Las rutinas tienen pestaña propia, aunque sus pantallas viven en settings.js. */
function inRoutines() { return ui.tab === 'ajustes' && ['rutinas', 'rutina', 'plantillas'].includes(ui.sub); }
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
  const show = !!d && !d.editingId && ui.tab !== 'entreno' && ui.tab !== 'hoy' && !document.body.classList.contains('onb');
  el.hidden = !show; document.body.classList.toggle('has-live', show);
  if (show) el.className = 'livebar ' + dayTone(d.day, d.rid);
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
  if (ui.summary) h += finishHtml(ui.summary);
  if (needsBackup() && !(S.settings.backupSnooze && S.settings.backupSnooze > t)) {
    h += '<div class="strip" role="status"><span><b>' + T('Copia de seguridad') + '</b> ' + (S.settings.lastExport ? T('La última es de hace {n} días.', { n: daysBetween(S.settings.lastExport.slice(0, 10), t) }) : T('Tus datos solo están en este teléfono.')) + '</span><button class="btn small" data-act="export">' + T('Exportar') + '</button><button class="x" data-act="hidebackup" aria-label="' + T('Ocultar tres días') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
  }
  if (S.draft) {
    const d = S.draft, list = exList(d), dn = doneSets(d), pl = plannedSets(d, list);
    h += '<section class="card hero ' + dayTone(d.day, d.rid) + '"><div class="eyebrow">' + (d.pausedAt ? T('Sesión en pausa') : T('Sesión en curso')) + '</div><div class="herorow"><div class="heroday' + (d.day.length > 2 ? ' sm' : '') + '">' + esc(dayBadge(d.day)) + '</div><div class="herotxt"><h2>' + esc(dayName(d.day)) + '</h2><p class="muted">' + T('{n} de {t} series hechas', { n: dn, t: pl }) + '</p></div></div><div class="pbar" aria-hidden="true"><i style="width:' + Math.min(100, pl ? dn / pl * 100 : 0) + '%"></i></div><button class="btn" data-act="go" data-tab="entreno">' + T('Continuar') + '</button></section>';
  } else if (!R.order.length) {
    h += '<section class="card hero"><div class="eyebrow">' + T('Empieza aquí') + '</div><div class="herotxt"><h2>' + T('Aún no tienes rutina') + '</h2><p class="muted">' + T('Elige una plantilla, importa la de otra persona o crea la tuya desde cero.') + '</p></div><button class="btn" data-act="gorutinas">' + T('Elegir rutina') + '</button><div class="herolinks"><button class="link" data-act="startfree">' + T('Entrenar sin rutina') + '</button></div></section>';
  } else {
    const nx = nextDay(), D = weekDay(R, R.days[nx]), wk = planWeek(R);
    h += '<section class="card hero ' + dayTone(nx) + '"><div class="row between"><div class="eyebrow">' + T('Te toca') + '</div><button class="link rlink" data-act="gorutinas">' + esc(R.name) + ' ›</button></div><div class="herorow"><div class="heroday' + (nx.length > 2 ? ' sm' : '') + '">' + esc(dayBadge(nx)) + '</div><div class="herotxt"><h2>' + esc(D.name) + '</h2><p class="muted">' + (isCardioDay(D) ? T('Cardio') + ', ' : '') + plural(D.ex.reduce((a, e) => a + (e.s || 0), 0), 'serie', 'series') + (D.ex.length ? ', ' + T('unos {m} min', { m: estMinutes(D, nx) }) : '') + '</p>' + (wk ? '<p class="wkline">' + esc(weekLabel(wk)) + '</p>' : '') + '</div></div>' + '<button class="btn" data-act="start" data-day="' + esc(nx) + '">' + T('Empezar sesión') + '</button>' + todayGoal(D) + startList(D) + '<div class="herolinks"><button class="link" data-act="go" data-tab="entreno">' + T('Elegir otro día') + '</button><button class="link" data-act="time" data-day="' + esc(nx) + '">' + T('Poco tiempo') + '</button><button class="link" data-act="startfree">' + T('Sesión libre') + '</button></div></section>';
  }
  h += weekCard(t) + mvCard(t) + progressCard(t);
  if (S.settings.nutrition && !ui.nutriOpen) {
    h += '<section class="card nutri-sum"><div class="row between"><div><div class="eyebrow">' + T('Nutrición de hoy') + '</div><p class="nk"><b>' + fmt(tg.kcal, 0) + ' kcal</b> <span class="muted">' + esc(tLabel(type)) + '</span></p></div><button class="link" data-act="nutri" aria-expanded="false">' + T('Ver macros') + '</button></div></section>';
  } else if (S.settings.nutrition) {
    h += '<section class="card"><div class="row between"><div class="eyebrow">' + T('Nutrición de hoy') + '</div><button class="link" data-act="nutri" aria-expanded="true">' + T('Ocultar') + '</button></div><div class="seg" role="radiogroup" aria-label="' + T('Tipo de día') + '">' +
      ['train', 'bike', 'rest'].map(k => '<button role="radio" aria-checked="' + (k === type) + '" data-act="daytype" data-v="' + k + '">' + esc(tLabel(k)) + '</button>').join('') +
      '</div><div class="kcal"><b>' + fmt(tg.kcal, 0) + '</b><span>' + T('kcal objetivo') + '</span></div><div class="macros">' + macroTiles(tg) + '</div><p class="muted small">' + T(TIPS[type]) + '</p></section>';
  } else {
    h += '<section class="card"><div class="eyebrow">' + T('Nutrición de hoy') + '</div><div class="row between"><b>' + esc(tLabel(type)) + '</b><button class="link" data-act="gonutri">' + T('Activar calorías y macros') + '</button></div></section>';
  }
  const ws = S.metrics.filter(m => m.weight != null).sort((a, b) => a.date < b.date ? -1 : 1);
  const lastW = ws[ws.length - 1], avg = lastW ? avg7(ws, lastW.date) : null;
  h += fold('medidas', T('Peso y medidas'), measureForm(), avg != null ? T('Media de 7 días: {v} kg', { v: fmt(avg) }) : '');
  view.innerHTML = h;
}
/* Semana en curso: qué días has entrenado y cuánto falta para el objetivo. */
function weekCard(t) {
  const mon = monday(t), goal = weeklyGoal(), sk = streak();
  let wk = '', cnt = 0, wsets = 0;
  for (let i = 0; i < 7; i++) {
    const dd = addDays(mon, i), ss = S.sessions.filter(s => s.date === dd);
    cnt += ss.length; ss.forEach(s => (wsets += nSets(s)));
    const dt = dayType(dd);
    const mv = mvOn(dd).length;
    wk += '<div class="' + (dd === t ? 'today' : '') + '"><i class="' + (ss.length ? 'on ' + dayTone(ss[0].day, ss[0].rid) : dt === 'bike' ? 'bike' : '') + (mv ? ' mv' : '') + '" title="' + esc(tLabel(dt) + (mv ? ', ' + T('Caminatas y bici') : '')) + '">' + (ss.length ? esc(ss[0].day === 'LIBRE' ? '✓' : ss[0].day) : dt === 'bike' ? esc(tLabel('bike').slice(0, 4).toLowerCase()) : '') + '</i>' + DAYN()[i] + '</div>';
  }
  return '<section class="card weekcard"><div class="row between"><div><h2 class="eyebrow">' + T('Esta semana') + '</h2><p class="small muted">' + esc(flong(t)) + '</p></div><span class="small muted wkn">' + T('{n} de {g} sesiones', { n: cnt, g: goal }) + ', ' + plural(wsets, 'serie', 'series') + '</span></div><div class="week">' + wk + '</div>' +
    (sk > 0 ? '<p class="small streak"><b>' + T('Racha') + ' ' + plural(sk, 'semana', 'semanas') + '</b> <span class="muted">' + T('cumpliendo tu objetivo semanal') + '</span></p>' : '') + '</section>';
}
/* Minutos previstos: lo que sueles tardar en ese día; sin historial, series por (trabajo + descanso). */
function estMinutes(D, k) {
  const durs = sessionsOf(AR()).filter(s => s.day === k && s.dur >= 10).slice(-5).map(s => s.dur).sort((a, b) => a - b);
  const sec = durs.length ? durs[Math.floor(durs.length / 2)] * 60 : D.ex.reduce((a, e) => {
    const ty = tType(e), n = e.s || 1, work = ty === 'dist' ? (e.hi || 20) * 60 : ty === 'time' ? (e.hi || 40) : 45;
    return a + n * (work + (e.rest != null ? e.rest : S.settings.defaultRest || 90));
  }, 0);
  return Math.max(5, Math.round(sec / 300) * 5);
}
/* Qué intentar hoy: el primer ejercicio con peso del día, comparado con la última vez que lo hiciste.
   Solo propone subir peso si todas las series fueron con la misma carga. */
function todayGoal(D) {
  const wk = planWeek(AR());
  if (wk && wk.load !== 100) return '';
  for (const e of D.ex) {
    if (tType(e) !== 'w' || !e.hi) continue;
    const last = lastNormal(e.n); if (!last) continue;
    const sg = suggest(e, last); if (!sg) continue;
    const need = Math.max(1, e.s || 1), sets = last.sets.slice(0, need), loaded = sets.filter(z => z.w > 0);
    if (!loaded.length) continue;
    const top = Math.max(...loaded.map(z => z.w)), n = exLabel({ n: e.n, grip: last.grip }), w = fmt(top);
    let txt;
    if (!sets.every(z => z.w === top)) txt = T('La última vez en {n} cambiaste de peso entre series. Hoy intenta una serie más con {w} kg.', { n, w });
    else if (sets.length < need) txt = T('La última vez hiciste {a} de {b} series de {n}. Hoy complétalas todas con {w} kg.', { a: sets.length, b: need, n, w });
    else if (sg.kind === 'up') txt = T('En {n} completaste todas las repeticiones con {w} kg. Hoy prueba con {x} kg.', { n, w, x: fmt(sg.w) });
    else if (sg.declined || e.prog || sets.every(z => z.r >= e.hi)) txt = n + ': ' + sg.txt;
    else txt = T('La última vez en {n} hiciste {a} de {b} repeticiones con {w} kg. Hoy intenta una más.', { n, w, a: sets.reduce((x, z) => x + Math.min(z.r, e.hi), 0), b: need * e.hi });
    return '<div class="goal"><b>' + T('Objetivo de hoy') + '</b><p>' + esc(txt) + '</p></div>';
  }
  return '';
}
/* Cómo vas: últimos 7 días frente a los 7 anteriores. */
function progressCard(t) {
  if (!S.sessions.length) return '';
  const cur = periodStats(addDays(t, -6), t), prev = periodStats(addDays(t, -13), addDays(t, -7));
  const first = sortedSessions()[0].date, full = daysBetween(first, t) >= 13;
  const idx = strengthIndex().pts, now = idx[idx.length - 1], before = idx[idx.length - 2];
  const prs = prEvents().filter(p => daysBetween(p.date, t) < 7).length;
  const col = (v, l, d) => '<div><b>' + v + '</b><span>' + l + '</span>' + (d || '') + '</div>';
  return '<section class="card"><div class="row between"><h2 class="eyebrow">' + T('Últimos 7 días') + '</h2><button class="link" data-act="go" data-tab="progreso">' + T('Ver progreso') + ' ›</button></div><div class="kpis">' +
    col(fmt(cur.vol / 1000) + ' t', T('Volumen'), full ? dchip(cur.vol, prev.vol) : '') +
    (now ? col(fmt(now.y), T('Índice de fuerza'), before ? dchip(now.y, before.y) : '') : '') +
    col(prs, T('Récords')) + '</div>' + muscleMini(t) + '</section>';
}
/* Orden de la sesión, como la lista de salida de una competición. */
function startList(D) {
  if (!D.ex.length) return '';
  return '<details class="exlist" data-fold="hoyex"' + (ui.fold.hoyex ? ' open' : '') + '><summary>' + plural(D.ex.length, 'ejercicio', 'ejercicios') + '</summary><ol class="startlist">' + D.ex.map(e => { const t = tType(e), range = e.lo != null ? (e.lo === e.hi ? e.lo : e.lo + '-' + e.hi) : ''; return '<li><span>' + esc(exName(e.n)) + '</span><b>' + (e.s || 1) + ' × ' + range + (t === 'time' ? ' s' : t === 'dist' ? ' min' : '') + '</b></li>'; }).join('') + '</ol></details>';
}
function measureForm() {
  const dr = ui.mdraft || {}, val = id => ' value="' + esc(dr[id] || '') + '"';
  const more = METRICS.slice(2).map(m => '<label class="fld" for="m-' + m.k + '">' + T(m.l) + ' (' + m.u + ')<input id="m-' + m.k + '" inputmode="decimal" autocomplete="off"' + val('m-' + m.k) + '></label>').join('');
  return '<form class="mform" id="mform"><label class="fld" for="mdate">' + T('Fecha') + '<input type="date" id="mdate" value="' + esc(dr.mdate || today()) + '"></label><label class="fld" for="mw">' + T('Peso') + ' (kg)<input id="mw"' + val('mw') + ' inputmode="decimal" placeholder="' + fmtIn(70.5) + '" autocomplete="off"></label><label class="fld" for="mc">' + T('Cintura') + ' (cm)<input id="mc"' + val('mc') + ' inputmode="decimal" placeholder="80" autocomplete="off"></label>' +
    '<details class="more"' + (METRICS.slice(2).some(m => dr['m-' + m.k]) ? ' open' : '') + '><summary class="link">' + T('Más medidas') + '</summary><div class="mgrid">' + more + '</div></details><button class="btn ghost" type="submit">' + T('Guardar medida') + '</button></form>';
}

/* ---------- Entreno ---------- */
function vEntreno() {
  const d = S.draft, R = AR();
  if (!d) {
    const nx = nextDay();
    let h = '<section class="card"><div class="row between"><div class="eyebrow">' + T('Elige el día') + '</div>' + (R.order.length ? '<button class="link" data-act="gorutinas">' + esc(R.name) + ' ›</button>' : '') + '</div>';
    if (!R.order.length) h += '<p>' + T('Todavía no tienes rutina. Elige una o entrena sin plan y añade los ejercicios sobre la marcha.') + '</p><div class="row"><button class="btn" data-act="gorutinas">' + T('Elegir rutina') + '</button></div>';
    else {
      const sel = R.order.includes(ui.pday) ? ui.pday : nx, SD = weekDay(R, R.days[sel]);
      h += '<div class="daychips">';
      R.order.forEach(k => { h += '<button class="daychip ' + dayTone(k) + (k === sel ? ' sel' : '') + (k === nx ? ' next' : '') + '" data-act="pday" data-day="' + esc(k) + '" aria-pressed="' + (k === sel) + '"><b>' + esc(k) + '</b><span>' + esc(R.days[k].name) + '</span><small>' + plural(R.days[k].ex.length, 'ejercicio', 'ejercicios') + '</small>' + (isCardioDay(R.days[k]) ? '<i class="tag cardio">' + T('Cardio') + '</i>' : '') + (k === nx ? '<i class="tag">' + T('Toca') + '</i>' : '') + '</button>'; });
      h += '</div></section>' + previewCard(R, sel, SD);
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
    h = '<section class="live ' + dayTone(d.day, d.rid) + (paused ? ' paused' : '') + '" aria-label="' + T('Sesión en curso') + '"><div class="live-row"><div class="live-title"><h2>' + esc(title) + '</h2><p>' + (paused ? T('En pausa') : d.date === today() ? T('Hoy') : fdate(d.date)) + ', ' + T('{n} de {t} series', { n: done, t: plan }) + '</p>' + (d.wk ? '<p>' + esc(weekLabel(d.wk)) + '</p>' : '') + '</div>' +
      '<b class="live-clock" data-clock>' + mmss(elapsed(d) / 1000) + '</b>' +
      '<button class="live-pause" data-act="pause" aria-pressed="' + paused + '" aria-label="' + (paused ? T('Seguir') : T('Pausar')) + '">' + (paused ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>') + '</button></div>' +
      barLoad(d, list) + '</section>';
    if (list.length) h += '<div class="seg modes" role="radiogroup" aria-label="' + T('Vista del entreno') + '"><button role="radio" aria-checked="true">' + T('Lista') + '</button><button role="radio" aria-checked="false" data-act="focuson">Focus</button></div>';
  }
  if (!d.editingId && !S.settings.tipsSeen && S.sessions.length < 2) h += '<div class="firsttip"><p>' + T('Apunta peso y repeticiones y marca cada serie: el descanso arranca solo. Toca el número de la serie para marcarla como calentamiento, al fallo o drop set.') + '</p><button class="link" data-act="tipsdone">' + T('Entendido') + '</button></div>';
  /* durante el entreno solo hay un ejercicio abierto: el elegido o, si no, el actual */
  const open = ui.openEx === '' || list.some(e => e.n === ui.openEx) ? ui.openEx : cur ? cur.e.n : null;
  list.forEach((e, i) => { const isCur = !!(cur && cur.i === i && !d.editingId); h += d.editingId || e.n === open ? exCard(e, i, d, isCur) : exRow(e, i, d, isCur); });
  if (!list.length) h += '<p class="empty">' + T('Aún no hay ejercicios. Añade el primero.') + '</p>';
  h += '<button class="btn ghost block" data-act="pickex">+ ' + T('Añadir ejercicio') + '</button>';
  if (!d.editingId) h += '<label class="fld" for="sdate">' + T('Fecha') + '<input type="date" id="sdate" value="' + esc(d.date) + '"></label>';
  h += '<label class="fld" for="snote">' + T('Notas de la sesión') + '<textarea id="snote" placeholder="' + T('Sensaciones, molestias, máquina ocupada…') + '">' + esc(d.note || '') + '</textarea></label>';
  h += '<p class="muted small">' + T('El ✓ marca la serie y arranca el descanso. Si dejas un campo vacío, se usa lo que aparece en gris.') + '</p>';
  if (plan && !cur && !d.editingId) h += '<p class="small note"><b>' + T('Todas las series hechas.') + '</b> ' + T('Pulsa Terminar y guardar.') + '</p>';
  if (ui.confirm === 'discard') h += '<div class="finish"><button class="btn danger" data-act="discard-yes">' + (d.editingId ? T('Descartar cambios') : T('Borrar esta sesión')) + '</button><button class="btn ghost" data-act="cancel">' + T('Seguir') + '</button></div>';
  else if (ui.confirm === 'unchecked' && uncheckedSets(d, list).length) {
    const un = uncheckedSets(d, list), n = un.reduce((a, x) => a + x.c, 0), some = list.some(e => (d.vals[e.n] || []).slice(0, d.rows[e.n] || e.s || 1).some(v => v && v.done && num(v.r) > 0));
    h += '<div class="finish" id="unchecked" role="alert"><p><b>' + T(n === 1 ? 'Hay 1 serie con datos sin marcar' : 'Hay {n} series con datos sin marcar', { n }) + '</b><br><span class="small muted">' + un.map(x => esc(exName(x.n)) + ' (' + x.c + ')').join(', ') + '</span></p>' +
      '<button class="btn" data-act="save" data-v="all">' + T('Guardar incluyéndolas') + '</button>' + (some ? '<button class="btn ghost" data-act="save" data-v="done">' + T('Guardar solo las marcadas') + '</button>' : '') + '<button class="btn ghost" data-act="cancel">' + T('Revisar') + '</button></div>';
  }
  else h += '<div class="finish"><button class="btn" data-act="save">' + (d.editingId ? T('Guardar cambios') : T('Terminar y guardar')) + '</button><button class="btn ghost" data-act="discard">' + T('Descartar') + '</button></div>';
  view.innerHTML = h;
}
/* Un disco por serie prevista, agrupados por ejercicio; las hechas van llenas. */
function barLoad(d, list) {
  return '<div class="bar-load" aria-hidden="true"><span class="collar"></span>' + list.map(e => {
    const rows = d.rows[e.n] || e.s || 1, n = Math.min(rows, (d.vals[e.n] || []).slice(0, rows).filter(v => v && v.done).length);
    return '<span class="grp">' + '<i class="on"></i>'.repeat(n) + '<i></i>'.repeat(rows - n) + '</span>';
  }).join('') + '</div>';
}
/* Barra olímpica de 20 kg con los discos de un lado, en los colores de competición. */
const PLATE_LOOK = [[25, '#c9202a', 60], [20, '#1656b0', 60], [15, '#f4c20d', 54], [10, '#16784a', 46], [5, '#e9e9e6', 34], [2.5, '#c9202a', 28], [1.25, '#8d8d86', 22]];
function loadedBar(w) {
  const bar = gymBar(), ps = plateSplit(w, bar, gymPlates()); let side = (w - bar) / 2, x = 22, g = '';
  PLATE_LOOK.forEach(([kg, col, h]) => { if (gymPlates() && !gymPlates().includes(kg)) return; while (side >= kg - 1e-9 && x < 118) { const wd = kg >= 10 ? 11 : 7; g += '<rect x="' + x + '" y="' + (32 - h / 2) + '" width="' + wd + '" height="' + h + '" rx="1.5" fill="' + col + '" stroke="#14140f" stroke-opacity=".35"/>'; x += wd + 1.5; side -= kg; } });
  return '<div class="loaded"><svg viewBox="0 0 132 64" aria-hidden="true"><path fill="#9a9a93" d="M0 29h132v6H0z"/><path fill="#6f6f69" d="M14 22h6v20h-6z"/>' + g + '</svg><p>' +
    (ps ? T('{w} kg con barra de {b}: por lado {p}', { b: fmt(bar), w: fmt(w), p: '<b>' + (ps.out.join(' + ') || '—') + '</b>' }) + (ps.rest ? ' ' + T('(faltan {v} kg)', { v: fmt(ps.rest, 2) }) : '') : T('{w} kg: la barra sola.', { w: fmt(w) })) + '</p></div>';
}
/* Vista previa del día elegido: una fila por ejercicio, con el nombre y su pauta (series, repeticiones, RIR, descanso) separados. */
function previewCard(R, sel, SD) {
  const ex = SD.ex, sets = ex.reduce((a, e) => a + (e.s || 0), 0), cardio = isCardioDay(SD);
  const secs = ex.reduce((a, e) => a + (e.s || 1) * (45 + (e.rest != null ? e.rest : 75)), 0), mins = Math.max(5, Math.round(secs / 300) * 5);
  const grp = []; ex.forEach(e => { const g = groupOf(e.n, e); if (g !== 'other' && !grp.includes(g)) grp.push(g); });
  let h = '<section class="card prev ' + dayTone(sel) + '"><div class="prevhead"><span class="pbadge' + (sel.length > 2 ? ' sm' : '') + '">' + esc(dayBadge(sel)) + '</span><div><div class="eyebrow">' + T('Vista previa') + '</div><h2>' + esc(SD.name) + '</h2></div></div>' +
    '<div class="pmeta"><span><b>' + ex.length + '</b> ' + T(ex.length === 1 ? 'ejercicio' : 'ejercicios') + '</span>' + (sets ? '<span><b>' + sets + '</b> ' + T(sets === 1 ? 'serie' : 'series') + '</span>' : '') + (cardio || !sets ? '' : '<span><b>~' + mins + '</b> min</span>') + '</div>' +
    (grp.length ? '<div class="pgroups">' + grp.slice(0, 6).map(g => '<span>' + esc(gLabel(g)) + '</span>').join('') + '</div>' : '') + '<ol class="pl">' +
    ex.map((e, i) => {
      const t = tType(e), range = e.lo != null ? (e.lo === e.hi ? e.lo : e.lo + '-' + e.hi) : '', unit = t === 'time' ? ' s' : t === 'dist' ? ' min' : '';
      const bits = []; if (e.per) bits.push(esc(T(e.per))); if (e.rir && e.rir !== '—') bits.push(rirHelp(e.rir)); if (e.rest) bits.push(ico('rest') + T('Descanso') + ' ' + mmss(e.rest));
      return '<li><span class="pn">' + (i + 1) + '</span><div class="pt"><b>' + esc(exName(e.n)) + '</b><span class="ps"><span class="sx">' + (e.s || 1) + ' × ' + range + unit + '</span>' + bits.map(x => '<span>' + x + '</span>').join('') + '</span></div>' +
        (e.ss || e.nf ? '<span class="ptags">' + (e.ss ? '<span class="chip ss">' + ico('superset') + T('Superserie') + '</span>' : '') + (e.nf ? '<span class="chip nf">' + T('Sin fallo') + '</span>' : '') + '</span>' : '') + '</li>';
    }).join('') + '</ol><button class="btn" data-act="start" data-day="' + esc(sel) + '">' + T('Empezar') + ' ' + esc(sel) + '</button>' + (planWeek(R) ? '<p class="small">' + esc(weekLabel(planWeek(R))) + '</p>' : '') + '<button class="link" data-act="time" data-day="' + esc(sel) + '">' + T('Hoy tengo poco tiempo') + '</button><p class="muted small">' + T('Los días van en orden: {o}. Si un día no puedes entrenar, haz el siguiente cuando vuelvas.', { o: R.order.join(' → ') }) + '</p></section>';
  return h;
}
/* «RIR 1» como botón: al tocarlo se explica qué es. */
function rirHelp(rir) { return '<button class="rirq" data-act="rirhelp" aria-haspopup="dialog">RIR ' + esc(rir) + '</button>'; }
function targetTxt(e, rows) {
  const t = tType(e), range = e.lo != null ? (e.lo === e.hi ? e.lo : e.lo + '-' + e.hi) : '';
  return (e.s || rows) + ' × ' + range + (t === 'time' ? ' s' : t === 'dist' ? ' min' : '') + (e.per ? ' ' + T(e.per) : '') + (e.rir && e.rir !== '—' ? ', RIR ' + e.rir : '');
}
/* Ejercicio plegado: una línea con su estado. */
function exRow(e, i, d, isCur) {
  const t = tType(e), vals = d.vals[e.n] || [], rows = d.rows[e.n] || e.s || 1;
  const done = vals.slice(0, rows).filter(v => v && v.done), all = done.length >= rows;
  const sets = work(done.map(v => ({ w: num(v.w), r: num(v.r), k: v.k })));
  const sub = all && sets.length ? setsHtml(t, sets) : esc(targetTxt(e, rows) + (e.ss ? ', ' + T('superserie') : '') + (curGrip(d, e.n) ? ', ' + gripLabel(curGrip(d, e.n)) : ''));
  return '<button class="exrow' + (all ? ' alldone' : '') + (isCur ? ' cur' : '') + '" id="ex-' + i + '" data-act="exopen" data-i="' + i + '" aria-expanded="false"><span class="num">' + (all ? '✓' : i + 1) + '</span><span class="xtx"><b>' + esc(exName(e.n)) + '</b><small>' + sub + '</small></span><span class="xn">' + done.length + '/' + rows + '</span></button>';
}
function exCard(e, i, d, isCur) {
  const t = tType(e), vals = d.vals[e.n] || [], rows = d.rows[e.n] || e.s || 1;
  const last = lastFor(e.n, d.editingId, curGrip(d, e.n)), sg = planSuggest(e, d), info = exInfo(e.n);
  const sw = Object.values(d.swap || {}).includes(e.n);
  let allDone = true; for (let j = 0; j < rows; j++) if (!(vals[j] && vals[j].done)) allDone = false;
  let h = '<article class="ex' + (allDone ? ' alldone' : '') + (isCur ? ' cur' : '') + '" id="ex-' + i + '"><header' + (d.editingId ? '' : ' data-act="exopen" data-i="' + i + '"') + '><span class="num">' + (allDone ? '✓' : i + 1) + '</span><div class="hd">' + (isCur ? '<span class="nowtag">' + T('Ahora') + '</span>' : '') + '<h3>' + (d.editingId ? esc(exName(e.n)) : '<button class="xt" aria-expanded="true">' + esc(exName(e.n)) + '</button>') + '</h3><div class="target">' + (esc(targetTxt(e, rows))).replace(/RIR ([^,<]+)/, (m, v) => rirHelp(v)) + '</div></div><div class="chips">' +
    (sg && sg.kind === 'up' ? '<span class="chip up">' + T('Sube peso') + '</span>' : '') + (e.ss ? '<span class="chip ss">' + ico('superset') + T('Superserie') + '</span>' : '') + (e.nf ? '<span class="chip nf">' + T('Sin fallo') + '</span>' : '') + (sw ? '<span class="chip ss">' + T('Cambiado hoy') + '</span>' : '') + '</div>' +
    '</header>';
  h += gripLine(e, i, d, last);
  if (e.note) h += '<div class="line exnote">' + esc(e.note) + '</div>';
  h += '<div class="line sg' + (sg && sg.kind === 'up' ? '' : ' hold') + '">' + (last ? T('Última vez ({d})', { d: fdate(last.date) }) + ': ' + setsHtml(t, last.sets) : T('Sin registros todavía')) + (sg ? '<br><b>' + esc(sg.txt) + '</b>' : '') + '</div>';
  h += predLine(e, i, d, rows, last, sg);
  h += '<button class="link whybtn" data-act="why" data-i="' + i + '" aria-haspopup="dialog">' + (sg ? T('Por qué y opciones de progresión') : T('Progresión')) + '</button>';
  if (ui.guide === 'c:' + e.n && info) h += guideHtml(info);
  const barbell = !!(info && info.eq === 'bb');
  if (t === 'w' && barbell) {
    let cj = 0; while (cj < rows - 1 && vals[cj] && vals[cj].done) cj++;
    const el = vals[cj] || {};
    const jj = cj, prevW = sg && (sg.kind === 'up' || sg.force) ? sg.w : last && last.sets[jj] && last.sets[jj].w;
    const w = num(el.w) || prevW || (sg ? sg.w : null) || 0;
    if (w >= gymBar()) h += loadedBar(w);
  }
  h += '<div class="sets"><div class="sethead' + (t !== 'w' && t !== 'dist' ? ' nw' : '') + '" aria-hidden="true"><span>' + T('Serie') + '</span>' + (t === 'w' ? '<span>kg</span>' : t === 'dist' ? '<span>km</span>' : '') + '<span>' + (t === 'time' ? T('segundos') : t === 'dist' ? 'min' : 'reps') + '</span><span></span></div>';
  for (let j = 0; j < rows; j++) {
    const v = vals[j] || {}; let wb = 0; for (let q = 0; q < j; q++) if (vals[q] && vals[q].k === 'w') wb++;
    const ls = v.k === 'w' ? null : last && last.sets[j - wb];
    const { w: phW, r: phR } = setHints(vals, j, ls, sg);
    h += '<div class="set' + (t !== 'w' && t !== 'dist' ? ' nw' : '') + (v.done ? ' done' : '') + '"><button class="sn' + (v.k ? ' k-' + v.k : '') + '" data-act="setkind" data-i="' + i + '" data-j="' + j + '" aria-label="' + T('Serie {n}', { n: j + 1 }) + ': ' + (SET_KINDS[v.k] ? T(SET_KINDS[v.k][0]) : T('normal')) + '. ' + T('Toca para cambiar el tipo') + '">' + (v.k ? kindLetter(v.k) : j + 1 - wb) + '</button>';
    if (t === 'dist') h += '<div class="unit"><input id="w-' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" data-k="w" inputmode="decimal" autocomplete="off" aria-label="' + T('Kilómetros (opcional), serie {n}', { n: j + 1 }) + '" placeholder="' + (ls && ls.w != null ? fmtIn(ls.w) : '') + '" value="' + esc(v.w ?? '') + '"><em>km</em></div>';
    if (t === 'w') h += '<div class="unit"><input id="w-' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" data-k="w" inputmode="decimal" autocomplete="off" aria-label="' + T('Peso, serie {n}', { n: j + 1 }) + '" placeholder="' + fmtIn(phW) + '" value="' + esc(v.w ?? '') + '"><em>kg</em></div>';
    h += '<div class="unit"><input id="r-' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" data-k="r" inputmode="numeric" autocomplete="off" aria-label="' + (t === 'time' ? T('Segundos, serie {n}', { n: j + 1 }) : t === 'dist' ? T('Minutos, serie {n}', { n: j + 1 }) : T('Repeticiones, serie {n}', { n: j + 1 })) + '" placeholder="' + esc(phR) + '" value="' + esc(v.r ?? '') + '"><em>' + (t === 'time' ? 's' : t === 'dist' ? 'min' : 'reps') + '</em></div>';
    h += '<button class="check" data-act="check" data-i="' + i + '" data-j="' + j + '" aria-pressed="' + !!v.done + '" aria-label="' + T('Serie {n} hecha', { n: j + 1 }) + '"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button></div>';
    const res = predResult(v); if (res) h += '<p class="predres' + (predHit(v) === false ? ' out' : '') + '">' + res + '</p>';
  }
  h += '</div><div class="exbtns">' + (info ? '<button class="btn soft small" data-act="guide" data-v="c:' + esc(e.n) + '" aria-expanded="' + (ui.guide === 'c:' + e.n) + '">' + T('Técnica') + '</button>' : '') +
    '<button class="btn soft small" data-act="exopts" data-i="' + i + '" aria-haspopup="dialog">' + T('Opciones') + '</button></div></article>';
  return h;
}
/* Hoja «Opciones» de un ejercicio: lo que se usa de vez en cuando. */
function optsSheet() {
  const sh = ui.sheet, d = S.draft, e = d && ui.cur[sh.i];
  if (!e) return '';
  const t = tType(e), vals = d.vals[e.n] || [], rows = d.rows[e.n] || e.s || 1, x = exInfo(e.n);
  const fresh = !vals.some(v => v && v.done);
  const icons = { addset: 'setadd', delset: 'setdel', warmup: 'warmup', grip: 'grip', rest: 'rest', swap: 'swap', exskip: 'skip' };
  const opt = (act, title, sub, extra) => '<button class="opt' + (extra || '') + '" data-act="' + act + '" data-i="' + sh.i + '" data-opt>' + ico(icons[act]) + '<b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</button>';
  let h = '<div class="opts2">' + opt('addset', T('Añadir serie'), T('Ahora son {n}', { n: rows })) + (rows > 1 ? opt('delset', T('Quitar serie'), T('Quita la última')) : '');
  if (t === 'w' && !d.editingId && fresh && !vals.some(v => v && v.k === 'w')) h += opt('warmup', T('Añadir calentamiento'), T('Series de aproximación hasta el peso de trabajo'));
  if (!gripShown(e, d) && (t === 'w' || t === 'reps')) h += opt('grip', T('Anotar agarre'), T('Barra, MAG, cuerda…'));
  if (e.rest && !d.editingId) h += opt('rest', T('Iniciar descanso'), mmss(e.rest));
  h += opt('swap', T('Cambiar ejercicio'), T('Alternativas parecidas o buscar en el catálogo'));
  if (!d.editingId && ui.cur.length > 1) h += '<div class="optmove">' + [[-1, T('Subir'), sh.i === 0], [1, T('Bajar'), sh.i === ui.cur.length - 1]].map(m => '<button class="btn ghost small" data-act="exmove" data-i="' + sh.i + '" data-v="' + m[0] + '" data-opt' + (m[2] ? ' disabled' : '') + '>' + (m[0] < 0 ? '↑ ' : '↓ ') + m[1] + '</button>').join('') + '</div>';
  return h + opt('exskip', d.editingId ? T('Quitar') : T('Quitar de hoy'), T('La rutina no cambia'), ' danger-t') + '</div>';
}
function videoHtml(n) {
  const own = S.videos[n], def = stockVideo(n), v = own || def;
  let h = '<div class="vid">';
  if (v && navigator.onLine === false) h += '<p class="small muted">' + T('Sin conexión. El vídeo necesita internet.') + '</p>';
  else if (v) h += '<button class="vthumb" data-act="vidplay" data-v="' + esc(v) + '" aria-label="' + T('Reproducir vídeo de {n}', { n: esc(exName(n)) }) + '"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + esc(v) + '/hqdefault.jpg"><span class="vplay" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span></button>';
  h += '<div class="vacts"><a class="btn ghost small" href="' + esc(videoSearchUrl(n)) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 15l5-3-5-3z"/><rect x="2.5" y="5" width="19" height="14" rx="4"/></svg>' + (v ? T('Ver más vídeos') : T('Ver vídeos en YouTube')) + '</a>' + (own ? '<button class="link danger-t" data-act="viddel" data-n="' + esc(n) + '">' + (def ? T('Volver al vídeo original') : T('Quitar vídeo')) + '</button>' : '') + '</div>';
  if (!own) h += '<details class="vsave"><summary>' + (def ? T('Cambiar por otro vídeo') : T('Guardar un vídeo aquí')) + '</summary><p class="small muted">' + T('Busca uno que te guste, copia el enlace y pégalo. Se verá aquí sin salir de la app, y si compartes la rutina, tus amigos también lo verán.') + '</p><div class="row"><input type="url" inputmode="url" autocomplete="off" placeholder="https://youtu.be/…" aria-label="' + T('Enlace del vídeo') + '"><button class="btn small" data-act="vidsave" data-n="' + esc(n) + '">' + T('Guardar') + '</button></div></details>';
  return h + '</div>';
}
function guideHtml(x) {
  if (x.custom || !x.guide) return '<div class="guide"><p class="small muted">' + T('Ejercicio propio, sin guía.') + '</p>' + videoHtml(x.id) + '</div>';
  const g = x.guide[LANG] || x.guide.es;
  const mus = x.m.map(mLabel).join(', ') + (x.s.length ? '. ' + T('También') + ': ' + x.s.map(mLabel).join(', ') : '');
  return '<div class="guide"><div class="gmeta"><span class="chip ss">' + esc(L(PATTERNS[x.p])) + '</span><span class="chip">' + esc(L(EQUIP[x.eq])) + '</span></div><p class="small muted">' + esc(mus) + '</p>' +
    '<dl><dt>' + T('Posición inicial') + '</dt><dd>' + esc(g.setup) + '</dd><dt>' + T('Ejecución') + '</dt><dd>' + esc(g.exec) + '</dd><dt>' + T('Claves') + '</dt><dd>' + esc(g.cues) + '</dd><dt>' + T('Errores frecuentes') + '</dt><dd>' + esc(g.errors) + '</dd></dl>' + videoHtml(x.id) + '</div>';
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
    const ds = ym + '-' + String(d).padStart(2, '0'), ss = byDate[ds] || [], c = ss.length ? (ss.every(x => x.cardio) ? ' cardio' : ' tr ' + dayTone(ss[ss.length - 1].day, ss[ss.length - 1].rid)) : '';
    const mv = mvOn(ds).length ? ' mv' : '';
    if (!ss.length && mv) h += '<button class="cd mv' + (ds === t ? ' today' : '') + (ui.hday === ds ? ' sel' : '') + '" data-act="calday" data-v="' + ds + '" aria-label="' + esc(flong(ds)) + ': ' + T('Caminatas y bici') + '">' + d + '</button>';
    else h += ss.length ? '<button class="cd' + c + mv + (ds === t ? ' today' : '') + (ui.hday === ds ? ' sel' : '') + '" data-act="calday" data-v="' + ds + '" aria-label="' + esc(flong(ds)) + ': ' + plural(ss.length, 'sesión', 'sesiones') + ', ' + esc(ss.map(x => dayName(x.day, x)).join(', ')) + '">' + d + '<small aria-hidden="true">' + esc(dayBadge(ss[ss.length - 1].day)) + '</small></button>' : '<span class="cd' + (ds === t ? ' today' : '') + '">' + d + '</span>';
  }
  const sk = streak();
  h += '</div><div class="calf small muted"><span>' + plural(monthSess.length, 'sesión este mes', 'sesiones este mes') + '</span>' + (sk > 0 ? '<span>' + T('Racha') + ': ' + plural(sk, 'semana', 'semanas') + '</span>' : '') + '</div></section>';
  return h;
}
function trashHtml() {
  const list = liveTrash(S.trash).slice().reverse(); if (!list.length) return '';
  return fold('trash', T('Papelera'), list.map(({ s }) => '<div class="row between"><span class="small"><b>' + esc(dayName(s.day, s)) + '</b><br><span class="muted">' + esc(flong(s.date)) + ', ' + plural(nSets(s), 'serie', 'series') + '</span></span><button class="btn ghost small" data-act="untrash" data-id="' + esc(s.id) + '">' + T('Recuperar') + '</button></div>').join('') + '<p class="small muted">' + T('Las sesiones borradas se guardan aquí 30 días.') + '</p>', list.length);
}
function vHist() {
  const all = sortedSessions().reverse();
  if (!all.length && !mvList().length) { view.innerHTML = '<p class="empty">' + T('Aún no hay sesiones. Ve a Entreno, apunta tus series y pulsa Terminar y guardar.') + '</p>' + trashHtml(); return; }
  const q = norm(ui.hq), byDay = ui.hday ? all.filter(x => x.date === ui.hday) : all, s = q ? byDay.filter(x => norm(dayName(x.day, x)).includes(q) || x.ex.some(e => norm(exName(e.n)).includes(q) || norm(e.n).includes(q)) || norm(x.note).includes(q)) : byDay;
  let h = calendarHtml(all) + (ui.hday ? '<div class="row between"><b>' + esc(flong(ui.hday)) + '</b><button class="link" data-act="calday" data-v="">' + T('Ver todas') + '</button></div>' : '') + '<label class="fld" for="hq">' + T('Buscar') + '<input type="search" id="hq" placeholder="' + T('Ejercicio, sesión o nota') + '" value="' + esc(ui.hq) + '" autocomplete="off"></label>', curM = '';
  if (ui.hday) h += mvDay(ui.hday);
  if (!s.length && !(ui.hday && !q && mvOn(ui.hday).length)) h += '<p class="empty">' + (all.length ? T('No hay sesiones que coincidan con «{q}».', { q: esc(ui.hq) }) : T('Aún no hay sesiones. Ve a Entreno, apunta tus series y pulsa Terminar y guardar.')) + '</p>';
  const mo = x => parseD(x.date).toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
  /* sin búsqueda ni día elegido, solo las últimas; el resto a un toque */
  const lim = q || ui.hday ? s.length : ui.hlim;
  s.slice(0, lim).forEach(x => {
    const m = mo(x);
    if (m !== curM) { curM = m; const cnt = s.filter(y => mo(y) === m).length; h += '<div class="row between month"><span class="eyebrow">' + esc(m) + '</span><span class="small muted">' + plural(cnt, 'sesión', 'sesiones') + '</span></div>'; }
    h += '<details class="sess"' + (ui.confirm === 's:' + x.id || q || ui.hday ? ' open' : '') + '><summary><span class="d ' + dayTone(x.day, x.rid) + (x.day.length > 2 ? ' sm' : '') + '">' + esc(dayBadge(x.day)) + '</span><span class="t"><b>' + esc(dayName(x.day, x)) + '</b><span>' + esc(flong(x.date)) + ', ' + plural(nSets(x), 'serie', 'series') + (x.dur ? ', ' + x.dur + ' min' : '') + '</span></span><span class="v">' + (vol(x) ? fmt(vol(x), 0) + ' kg' : '') + '</span></summary><div class="body"><div class="tablewrap"><table class="t"><tbody>';
    x.ex.forEach(e => { const t = exType(e.n); h += '<tr><td>' + esc(exLabel(e)) + '</td><td class="m">' + setsHtml(t, e.sets) + '</td></tr>'; });
    h += '</tbody></table></div>' + compareHtml(x) + (x.note ? '<p class="small muted">' + esc(x.note) + '</p>' : '') + rxHtml(x);
    h += ui.confirm === 's:' + x.id ? '<div class="row"><button class="btn danger small" data-act="dels" data-id="' + esc(x.id) + '">' + T('Confirmar borrado') + '</button><button class="btn ghost small" data-act="cancel">' + T('Cancelar') + '</button></div>'
      : '<div class="row"><button class="btn small" data-act="repeat" data-id="' + esc(x.id) + '">' + T('Repetir') + '</button><button class="btn ghost small" data-act="sharesess" data-id="' + esc(x.id) + '">' + T('Compartir') + '</button><button class="btn ghost small" data-act="sess2routine" data-id="' + esc(x.id) + '">' + T('Guardar como rutina') + '</button><button class="btn ghost small" data-act="edit" data-id="' + esc(x.id) + '">' + T('Editar') + '</button><button class="link danger-t" data-act="asks" data-id="' + esc(x.id) + '">' + T('Borrar') + '</button></div>';
    h += '</div></details>';
  });
  if (s.length > lim) h += '<button class="btn ghost block" data-act="hmore">' + T('Ver sesiones anteriores ({n})', { n: s.length - lim }) + '</button>';
  view.innerHTML = h + (ui.hday || q ? '' : mvHistory()) + trashHtml();
}
