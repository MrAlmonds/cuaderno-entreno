'use strict';
/* Cuaderno de entreno · pantallas principales: Hoy, Entreno, Progreso e Historial. */
const TITLES = { hoy: 'Hoy', entreno: 'Entreno', progreso: 'Progreso', historial: 'Historial', ajustes: 'Ajustes' };

function render() {
  const onb = !S.profile.onboarded || ui.ob;
  document.body.classList.toggle('onb', !!onb);
  applyTheme();
  if (onb) { vOnboard(); renderTimer(); return; }
  document.querySelectorAll('.tabbar button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false'));
  $('#ttl').textContent = ui.tab === 'ajustes' && ui.sub ? SUBTITLES[ui.sub] : TITLES[ui.tab];
  $('#tdot').hidden = !S.draft;
  const hs = $('#hsub'), many = P.list.length > 1, nm = S.profile.name;
  hs.textContent = many ? (nm || 'Perfil') + ' ▾' : ui.tab === 'hoy' && nm ? 'Hola, ' + nm : S.sessions.length + ' sesiones';
  if (ui.tab === 'entreno' && S.draft && !many) hs.textContent = '';
  hs.disabled = !many;
  const fid = document.activeElement && document.activeElement.id, fe = document.activeElement;
  const pos = fe && typeof fe.selectionStart === 'number' ? fe.selectionStart : null;
  ({ hoy: vHoy, entreno: vEntreno, progreso: vProg, historial: vHist, ajustes: vAjustes })[ui.tab]();
  if (fid) {
    const el = document.getElementById(fid);
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { el.focus({ preventScroll: true }); try { if (pos != null && el.type !== 'date') el.setSelectionRange(pos, pos); } catch (e) { /* tipo sin selección */ } }
  }
  renderTimer(); keepAwake();
}
function stat(v, l) { return '<div class="stat"><b>' + v + '</b><span>' + l + '</span></div>'; }
function macroTiles(tg) {
  const k = [tg.p * 4, tg.c * 4, tg.f * 9], tot = k.reduce((x, y) => x + y, 0) || 1;
  return [['Proteína', tg.p, k[0], 'var(--m1)'], ['Carbohidratos', tg.c, k[1], 'var(--m2)'], ['Grasa', tg.f, k[2], 'var(--m3)']].map(m => {
    const pc = Math.round(m[2] / tot * 100);
    return '<div class="macro" style="--mc:' + m[3] + '"><b>' + fmt(m[1], 0) + ' g</b><span>' + m[0] + '</span><div class="mb" aria-hidden="true"><i style="width:' + pc + '%"></i></div><small>' + pc + ' % de la energía</small></div>';
  }).join('');
}

/* ---------- Hoy ---------- */
function vHoy() {
  const t = today(), type = dayType(t), tg = S.settings.targets[type];
  let h = '';
  if (ui.summary) {
    const m = ui.summary;
    h += '<section class="card ok"><div class="eyebrow">Sesión guardada</div><h2>' + esc(m.day === 'LIBRE' ? m.name : m.day + ' · ' + m.name) + '</h2><div class="stats">' + stat(m.sets, 'series') + stat(fmt(m.vol, 0) + ' kg', 'volumen') + stat(m.dur ? m.dur + ' min' : '—', 'duración') + '</div>';
    if (m.prs.length) h += '<ul class="prs">' + m.prs.map(p => '<li><span class="chip pr">Récord</span> ' + esc(p.n) + ' · ' + esc(p.txt) + '</li>').join('') + '</ul>';
    h += '<div><button class="btn ghost small" data-act="dismiss">Cerrar</button></div></section>';
  }
  if (needsBackup()) {
    h += '<section class="card warn"><p><b>Haz una copia de seguridad.</b> Tus datos solo están en este teléfono. ' + (S.settings.lastExport ? 'La última es de hace ' + daysBetween(S.settings.lastExport.slice(0, 10), t) + ' días.' : 'Aún no has hecho ninguna.') + '</p><div><button class="btn small" data-act="export">Exportar copia</button></div></section>';
  }
  if (S.draft) {
    const d = S.draft, list = exList(d), dn = doneSets(d), pl = plannedSets(d, list);
    h += '<section class="card hero"><div class="eyebrow">Sesión en curso</div><div class="herorow"><div class="heroday' + (d.day.length > 2 ? ' sm' : '') + '">' + esc(dayBadge(d.day)) + '</div><div class="herotxt"><h2>' + esc(dayName(d.day)) + '</h2><p class="muted">' + dn + ' de ' + pl + ' series hechas</p></div></div><div class="pbar" aria-hidden="true"><i style="width:' + Math.min(100, pl ? dn / pl * 100 : 0) + '%"></i></div><button class="btn" data-act="go" data-tab="entreno">Continuar</button></section>';
  } else if (!S.routine.order.length) {
    h += '<section class="card hero"><div class="eyebrow">Empieza aquí</div><div class="herotxt"><h2>Aún no tienes rutina</h2><p class="muted">Elige una plantilla, importa la de otra persona o crea la tuya desde cero.</p></div><button class="btn" data-act="goroutine">Crear mi rutina</button><div class="herolinks"><button class="link" data-act="startfree">Entrenar sin rutina</button></div></section>';
  } else {
    const nx = nextDay(), D = S.routine.days[nx];
    h += '<section class="card hero"><div class="eyebrow">Siguiente sesión</div><div class="herorow"><div class="heroday' + (nx.length > 2 ? ' sm' : '') + '">' + esc(dayBadge(nx)) + '</div><div class="herotxt"><h2>' + esc(D.name) + '</h2><p class="muted">' + D.ex.length + ' ejercicios · ' + D.ex.reduce((a, e) => a + (e.s || 0), 0) + ' series</p></div></div><button class="btn" data-act="start" data-day="' + esc(nx) + '">Empezar entreno</button><div class="herolinks"><button class="link" data-act="go" data-tab="entreno">Elegir otra sesión</button><button class="link" data-act="startfree">Sesión libre</button></div></section>';
  }
  if (S.settings.nutrition) {
    h += '<section class="card"><div class="eyebrow">' + esc(flong(t)) + '</div><div class="seg" role="radiogroup" aria-label="Tipo de día">' +
      ['train', 'bike', 'rest'].map(k => '<button role="radio" aria-checked="' + (k === type) + '" data-act="daytype" data-v="' + k + '">' + esc(S.settings.targets[k].label) + '</button>').join('') +
      '</div><div class="kcal"><b>' + fmt(tg.kcal, 0) + '</b><span>kcal objetivo</span></div><div class="macros">' + macroTiles(tg) + '</div><p class="muted small">' + TIPS[type] + '</p></section>';
  } else {
    h += '<section class="card"><div class="eyebrow">' + esc(flong(t)) + '</div><div class="row between"><b>' + esc(S.settings.targets[type].label) + '</b><button class="link" data-act="gonutri">Activar calorías y macros</button></div></section>';
  }
  const mon = monday(t), goal = weeklyGoal(), sk = streak();
  let wk = '', cnt = 0, wsets = 0;
  for (let i = 0; i < 7; i++) {
    const dd = addDays(mon, i), ss = S.sessions.filter(s => s.date === dd);
    cnt += ss.length; ss.forEach(s => (wsets += nSets(s)));
    const dt = dayType(dd);
    wk += '<div class="' + (dd === t ? 'today' : '') + '"><i class="' + (ss.length ? 'on' : dt === 'bike' ? 'bike' : '') + '" title="' + esc(S.settings.targets[dt].label) + '">' + (ss.length ? esc(ss[0].day === 'LIBRE' ? '✓' : ss[0].day) : dt === 'bike' ? esc(S.settings.targets.bike.label.slice(0, 4).toLowerCase()) : '') + '</i>' + DAYN[i] + '</div>';
  }
  h += '<section class="card"><div class="row between"><div class="eyebrow">Esta semana</div><span class="small muted">' + cnt + ' de ' + goal + ' sesiones · ' + wsets + ' series</span></div><div class="week">' + wk + '</div>' +
    (sk > 0 ? '<p class="small"><span class="chip up">Racha ' + sk + (sk === 1 ? ' semana' : ' semanas') + '</span> <span class="muted">cumpliendo tu objetivo semanal</span></p>' : '') + '</section>';
  const ws = S.metrics.filter(m => m.weight != null).sort((a, b) => a.date < b.date ? -1 : 1);
  const lastW = ws[ws.length - 1], avg = lastW ? avg7(ws, lastW.date) : null;
  h += '<section class="card"><div class="row between"><div class="eyebrow">Peso y medidas</div><span class="small muted">' + (avg != null ? 'Media 7 días: ' + fmt(avg) + ' kg' : 'Apunta tu peso cuando quieras') + '</span></div>' + measureForm() + '</section>';
  view.innerHTML = h;
}
function measureForm() {
  const more = METRICS.slice(2).map(m => '<label class="fld" for="m-' + m.k + '">' + m.l + ' (' + m.u + ')<input id="m-' + m.k + '" inputmode="decimal" autocomplete="off"></label>').join('');
  return '<form class="mform" id="mform"><label class="fld" for="mdate">Fecha<input type="date" id="mdate" value="' + today() + '"></label><label class="fld" for="mw">Peso (kg)<input id="mw" inputmode="decimal" placeholder="70,5" autocomplete="off"></label><label class="fld" for="mc">Cintura (cm)<input id="mc" inputmode="decimal" placeholder="80" autocomplete="off"></label>' +
    '<details class="more"><summary class="link">Más medidas</summary><div class="mgrid">' + more + '</div></details><button class="btn ghost" type="submit">Guardar medida</button></form>';
}

/* ---------- Entreno ---------- */
function vEntreno() {
  const d = S.draft;
  if (!d) {
    const nx = nextDay();
    let h = '<section class="card"><div class="eyebrow">Elige la sesión</div>';
    if (!S.routine.order.length) h += '<p>Todavía no tienes rutina. Crea una o entrena sin plan y añade los ejercicios sobre la marcha.</p><div class="row"><button class="btn" data-act="goroutine">Crear mi rutina</button></div>';
    else {
      h += '<div class="daychips">';
      S.routine.order.forEach(k => { h += '<button class="daychip' + (k === nx ? ' next' : '') + '" data-act="start" data-day="' + esc(k) + '"><b>' + esc(k) + '</b><span>' + esc(S.routine.days[k].name) + '</span>' + (k === nx ? '<i class="tag">Toca</i>' : '') + '</button>'; });
      h += '</div><p class="muted small">La rotación es ' + S.routine.order.join(' → ') + '. Si un día no puedes ir, haz la siguiente cuando vuelvas.</p>';
    }
    h += '</section><section class="card"><div class="eyebrow">Sin plan</div><p>Entrena lo que quieras: añades los ejercicios mientras tanto y todo queda en tu historial.</p><div><button class="btn ghost" data-act="startfree">Empezar sesión libre</button></div></section>';
    view.innerHTML = h; return;
  }
  const list = exList(d); ui.cur = list;
  const done = doneSets(d), plan = plannedSets(d, list);
  let h = '<section class="card"><div class="sesshead"><div><div class="eyebrow">' + (d.editingId ? 'Editando sesión' : 'En curso · <span id="elapsed">' + mmss((Date.now() - d.startedAt) / 1000) + '</span>') + '</div><h2>' + esc(d.day === 'LIBRE' ? 'Sesión libre' : d.day + ' · ' + dayName(d.day)) + '</h2></div><div class="prog"><b>' + done + '/' + plan + '</b><span>series</span></div></div><div class="pbar"><i style="width:' + Math.min(100, plan ? done / plan * 100 : 0) + '%"></i></div>';
  h += '<label class="fld" for="sdate">Fecha<input type="date" id="sdate" value="' + esc(d.date) + '"></label></section>';
  list.forEach((e, i) => { h += exCard(e, i, d); });
  if (!list.length) h += '<p class="empty">Aún no hay ejercicios. Añade el primero.</p>';
  h += '<button class="btn ghost block" data-act="pickex">+ Añadir ejercicio</button>';
  h += '<label class="fld" for="snote">Notas<textarea id="snote" placeholder="Sensaciones, molestias, máquina ocupada…">' + esc(d.note || '') + '</textarea></label>';
  h += '<p class="muted small">El ✓ marca la serie y arranca el descanso. Si la dejas vacía, copia lo que pone en gris.</p>';
  if (ui.confirm === 'discard') h += '<div class="savebar"><button class="btn danger" data-act="discard-yes">' + (d.editingId ? 'Descartar cambios' : 'Borrar esta sesión') + '</button><button class="btn ghost" data-act="cancel">Seguir</button></div>';
  else h += '<div class="savebar"><button class="btn ghost" data-act="discard" style="flex:0 0 auto">Descartar</button><button class="btn" data-act="save">' + (d.editingId ? 'Guardar cambios' : 'Terminar y guardar') + '</button></div>';
  view.innerHTML = h;
}
function exCard(e, i, d) {
  const t = tType(e), vals = d.vals[e.n] || [], rows = d.rows[e.n] || e.s || 1;
  const last = lastFor(e.n, d.editingId), sg = suggest(e, last);
  let allDone = true; for (let j = 0; j < rows; j++) if (!(vals[j] && vals[j].done)) allDone = false;
  const range = e.lo != null ? (e.lo === e.hi ? e.lo : e.lo + '-' + e.hi) : '';
  const target = (e.s || rows) + ' × ' + range + (t === 'time' ? ' s' : '') + (e.per ? ' ' + e.per : '') + (e.rir ? ' · RIR ' + e.rir : '');
  let h = '<article class="ex' + (allDone ? ' alldone' : '') + '"><header><span class="num">' + (allDone ? '✓' : i + 1) + '</span><div class="hd"><h3>' + esc(e.n) + '</h3><div class="target">' + esc(target) + '</div></div><div class="chips">' +
    (sg && sg.kind === 'up' ? '<span class="chip up">Sube peso</span>' : '') + (e.ss ? '<span class="chip ss">Superserie</span>' : '') + (e.nf ? '<span class="chip nf">Sin fallo</span>' : '') + '</div></header>';
  h += '<div class="line">' + (last ? 'Última (' + fdate(last.date) + '): ' + esc(last.sets.map(z => setTxt(t, z)).join(' · ')) : 'Sin registros todavía') + '</div>';
  if (sg) h += '<div class="line sg' + (sg.kind === 'up' ? '' : ' hold') + '">' + esc(sg.txt) + '</div>';
  h += '<div class="sets">';
  for (let j = 0; j < rows; j++) {
    const v = vals[j] || {}, ls = last && last.sets[j];
    const phW = sg && sg.kind === 'up' ? sg.w : ls && ls.w != null ? ls.w : sg ? sg.w : null;
    const phR = ls ? ls.r : '';
    h += '<div class="set' + (t !== 'w' ? ' nw' : '') + (v.done ? ' done' : '') + '"><span class="sn">' + (j + 1) + '</span>';
    if (t === 'w') h += '<div class="unit"><input id="w-' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" data-k="w" inputmode="decimal" autocomplete="off" aria-label="Peso, serie ' + (j + 1) + '" placeholder="' + fmtIn(phW) + '" value="' + esc(v.w ?? '') + '"><em>kg</em></div>';
    h += '<div class="unit"><input id="r-' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" data-k="r" inputmode="numeric" autocomplete="off" aria-label="' + (t === 'time' ? 'Segundos' : 'Repeticiones') + ', serie ' + (j + 1) + '" placeholder="' + esc(phR) + '" value="' + esc(v.r ?? '') + '"><em>' + (t === 'time' ? 's' : 'reps') + '</em></div>';
    h += '<button class="check" data-act="check" data-i="' + i + '" data-j="' + j + '" aria-pressed="' + !!v.done + '" aria-label="Serie ' + (j + 1) + ' hecha"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button></div>';
  }
  h += '</div><div class="exfoot"><button class="link" data-act="addset" data-i="' + i + '">+ Serie</button>' + (rows > 1 ? '<button class="link" data-act="delset" data-i="' + i + '">− Serie</button>' : '') + (e.rest ? '<button class="link" data-act="rest" data-i="' + i + '">Descanso ' + mmss(e.rest) + '</button>' : '') + '<button class="link danger-t" data-act="exskip" data-i="' + i + '">' + (ui.confirm === 'xs:' + e.n ? 'Seguro, quitar' : 'Quitar') + '</button></div></article>';
  return h;
}

/* ---------- Progreso ---------- */
function vProg() {
  let h = '<div class="seg" role="radiogroup" aria-label="Vista">' + [['fuerza', 'Fuerza'], ['volumen', 'Volumen'], ['cuerpo', 'Cuerpo'], ['records', 'Récords']].map(([k, l]) => '<button role="radio" aria-checked="' + (ui.prog === k) + '" data-act="prog" data-v="' + k + '">' + l + '</button>').join('') + '</div>';
  if (ui.prog === 'fuerza') h += progFuerza(); else if (ui.prog === 'volumen') h += progVolumen(); else if (ui.prog === 'cuerpo') h += progCuerpo(); else h += progRecords();
  view.innerHTML = h;
}
function progFuerza() {
  const names = allExerciseNames();
  if (!names.length) return '<section class="card"><p class="empty">Cuando guardes sesiones verás aquí la evolución de cada ejercicio.</p></section>';
  const withData = names.filter(n => S.sessions.some(s => s.ex.some(e => e.n === n)));
  if (!ui.progEx || !names.includes(ui.progEx)) ui.progEx = withData[0] || names[0];
  let h = '<section class="card"><label class="fld" for="psel">Ejercicio<select id="psel">';
  S.routine.order.forEach(k => { h += '<optgroup label="' + esc(k + ' · ' + S.routine.days[k].name) + '">'; S.routine.days[k].ex.forEach(e => { h += '<option' + (e.n === ui.progEx ? ' selected' : '') + '>' + esc(e.n) + '</option>'; }); h += '</optgroup>'; });
  const extra = names.filter(n => !routineEx(n));
  if (extra.length) { h += '<optgroup label="Fuera de la rutina">'; extra.forEach(n => { h += '<option' + (n === ui.progEx ? ' selected' : '') + '>' + esc(n) + '</option>'; }); h += '</optgroup>'; }
  h += '</select></label>';
  const t = exType(ui.progEx), pts = [], rowsT = [];
  sortedSessions().forEach(s => { const e = s.ex.find(x => x.n === ui.progEx); if (!e) return; let best = null, bs = null; e.sets.forEach(z => { const m = metric(t, z); if (m != null && (best == null || m > best)) { best = m; bs = z; } }); if (best != null) { pts.push({ d: s.date, y: best }); rowsT.push({ date: s.date, sets: e.sets, best: bs }); } });
  const unit = t === 'w' ? 'kg' : t === 'time' ? 's' : 'reps';
  if (!pts.length) { h += '<p class="empty">Todavía no hay series de este ejercicio.</p></section>'; return h; }
  const first = pts[0].y, lastp = pts[pts.length - 1].y, max = Math.max(...pts.map(p => p.y));
  h += '<div class="stats">' + stat(fmt(lastp) + ' ' + unit, t === 'w' ? '1RM est. último' : 'Mejor serie, última') + stat(fmt(max) + ' ' + unit, 'Mejor marca') + stat((lastp >= first ? '+' : '') + fmt(first ? (lastp - first) / first * 100 : 0) + ' %', 'Desde el inicio') + '</div>';
  h += '<div class="chart">' + lineChart([{ pts, color: 'var(--accent)', area: true, dots: true }], { label: 'Evolución de ' + ui.progEx }) + '</div>';
  if (t === 'w') h += '<p class="muted small">1RM estimado (Epley) de la mejor serie de cada sesión: permite comparar días con distinto peso y repeticiones.</p>';
  h += '<div class="tablewrap"><table class="t"><thead><tr><th>Fecha</th><th style="text-align:right">Series</th></tr></thead><tbody>' + rowsT.slice(-8).reverse().map(r => '<tr><td>' + fdate(r.date) + '</td><td class="m">' + esc(r.sets.map(z => setTxt(t, z)).join(' · ')) + '</td></tr>').join('') + '</tbody></table></div></section>';
  return h;
}
function progVolumen() {
  const cur = monday(today()), weeks = [];
  for (let i = 9; i >= 0; i--) { const m = addDays(cur, -7 * i); weeks.push({ m, sets: 0, vol: 0, n: 0 }); }
  S.sessions.forEach(s => { const w = weeks.find(x => x.m === monday(s.date)); if (!w) return; w.sets += nSets(s); w.vol += vol(s); w.n++; });
  const has = weeks.some(w => w.n);
  let h = '<section class="card"><div class="eyebrow">Series por semana · últimas 10</div>';
  if (!has) return h + '<p class="empty">Cuando guardes sesiones verás aquí el volumen semanal.</p></section>';
  h += '<div class="chart">' + barChart(weeks.map(w => ({ label: +w.m.slice(8) + '/' + +w.m.slice(5, 7), y: w.sets })), { label: 'Series por semana' }) + '</div>';
  const cw = weeks[weeks.length - 1], act = weeks.filter(w => w.n);
  h += '<div class="stats">' + stat(cw.n + '/' + weeklyGoal(), 'sesiones esta semana') + stat(fmt(act.reduce((a, w) => a + w.n, 0) / act.length), 'sesiones/semana de media') + stat(fmt(cw.vol / 1000, 1) + ' t', 'tonelaje esta semana') + '</div></section>';
  const ms = muscleSets(addDays(today(), -6), today()), ent = Object.entries(ms).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...ent.map(x => x[1]));
  h += '<section class="card"><div class="eyebrow">Series por músculo · últimos 7 días</div>';
  if (!ent.length) h += '<p class="empty">No hay series en los últimos 7 días.</p>';
  else h += '<div class="mus">' + ent.map(([g, n]) => '<div class="mu"><span>' + esc(g) + '</span><div class="mbar" aria-hidden="true"><i style="width:' + Math.round(n / mx * 100) + '%"></i></div><b>' + n + '</b></div>').join('') + '</div><p class="muted small">Como referencia general, 10-20 series semanales por grupo muscular funcionan bien para la mayoría de personas.</p>';
  return h + '</section>';
}
function progCuerpo() {
  const ms = S.metrics.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0));
  let h = '<section class="card"><div class="eyebrow">Nueva medida</div>' + measureForm() + '</section>';
  const avail = METRICS.filter(m => ms.some(x => x[m.k] != null));
  if (!avail.length) return h + '<p class="empty">Apunta tu peso, tu cintura o lo que quieras seguir. Con unas cuantas medidas verás aquí la tendencia.</p>';
  if (!avail.some(m => m.k === ui.pmet)) ui.pmet = avail[0].k;
  const M = METRICS.find(m => m.k === ui.pmet), pts = ms.filter(x => x[M.k] != null).map(x => ({ d: x.date, y: x[M.k] }));
  h += '<section class="card"><div class="chips2" role="radiogroup" aria-label="Medida">' + avail.map(m => '<button class="pill" role="radio" aria-checked="' + (m.k === ui.pmet) + '" data-act="pmet" data-v="' + m.k + '">' + m.l + '</button>').join('') + '</div>';
  const goal = M.k === 'waist' ? S.settings.waistGoal : M.k === 'weight' ? S.settings.weightGoal : null;
  const d0 = pts[0].y, dl = pts[pts.length - 1].y;
  h += '<div class="row between"><div class="eyebrow">' + M.l + ' · ' + M.u + '</div><span class="small muted">' + (pts.length > 1 ? (dl <= d0 ? '−' : '+') + fmt(Math.abs(dl - d0)) + ' ' + M.u + ' desde ' + fdate(pts[0].d) : '') + '</span></div>';
  const series = [];
  if (M.k === 'weight') { const wsAll = ms.filter(x => x.weight != null), dates = [...new Set(pts.map(p => p.d))]; series.push({ pts: dates.map(d => ({ d, y: avg7(wsAll, d) })), color: 'var(--accent)', w: 2.5 }, { pts, color: 'var(--muted)', dots: true, w: 0 }); }
  else series.push({ pts, color: 'var(--accent)', area: true, dots: true });
  h += '<div class="chart">' + lineChart(series, { ref: goal, refLabel: goal != null ? 'Objetivo ' + fmt(goal) + ' ' + M.u : '', label: M.l }) + '</div>';
  if (M.k === 'weight') h += '<p class="muted small">La línea es la media de 7 días; los puntos grises son cada pesada.</p>';
  h += '</section>';
  h += '<section class="card"><div class="eyebrow">Registros</div><div class="mlist">' + ms.slice().reverse().slice(0, 30).map(m => '<div><span>' + fdate(m.date) + '</span><span class="vals">' + METRICS.filter(x => m[x.k] != null).map(x => esc(x.l + ' ' + fmt(m[x.k]) + ' ' + x.u)).join(' · ') + '</span>' + (ui.confirm === 'm:' + m.id ? '<button class="x" data-act="delm" data-id="' + esc(m.id) + '" aria-label="Confirmar borrado" style="color:var(--bad)">✓</button>' : '<button class="x" data-act="askm" data-id="' + esc(m.id) + '" aria-label="Borrar medida del ' + fdate(m.date) + '">×</button>') + '</div>').join('') + '</div></section>';
  return h;
}
function progRecords() {
  const prs = prEvents().slice(0, 8), best = bestList().sort((a, b) => a.n.localeCompare(b.n, 'es'));
  if (!best.length) return '<section class="card"><p class="empty">Aquí verás tus mejores marcas y cada vez que batas un récord.</p></section>';
  let h = '<section class="card"><div class="eyebrow">Récords recientes</div>';
  h += prs.length ? '<ul class="prs">' + prs.map(p => '<li><span class="chip pr">Récord</span> ' + esc(p.n) + ' · ' + esc(p.txt) + ' <span class="muted small">' + fdate(p.date) + '</span></li>').join('') + '</ul>' : '<p class="empty">Todavía no has batido ningún récord. Se registran cuando superas una marca anterior.</p>';
  h += '</section><section class="card"><div class="eyebrow">Mejor marca de cada ejercicio</div><div class="tablewrap"><table class="t"><tbody>' + best.map(b => '<tr><td>' + esc(b.n) + '<br><span class="muted small">' + fdate(b.date) + '</span></td><td class="m">' + esc(setTxt(b.t, b.z)) + (b.t === 'w' && b.z.w ? '<br>1RM est. ' + fmt(b.v) + ' kg' : '') + '</td></tr>').join('') + '</tbody></table></div></section>';
  return h;
}

/* ---------- Historial ---------- */
function vHist() {
  const all = sortedSessions().reverse();
  if (!all.length) { view.innerHTML = '<p class="empty">Aún no hay sesiones. Ve a Entreno, apunta tus series y pulsa Terminar y guardar.</p>'; return; }
  const q = norm(ui.hq), s = q ? all.filter(x => norm(dayName(x.day, x)).includes(q) || x.ex.some(e => norm(e.n).includes(q)) || norm(x.note).includes(q)) : all;
  let h = '<label class="fld" for="hq">Buscar<input type="search" id="hq" placeholder="Ejercicio, sesión o nota" value="' + esc(ui.hq) + '" autocomplete="off"></label>', curM = '';
  if (!s.length) h += '<p class="empty">No hay sesiones que coincidan con «' + esc(ui.hq) + '».</p>';
  s.forEach(x => {
    const mo = parseD(x.date).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    if (mo !== curM) { curM = mo; const cnt = s.filter(y => parseD(y.date).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) === mo).length; h += '<div class="eyebrow month">' + esc(mo) + ' · ' + cnt + ' sesiones</div>'; }
    h += '<details class="sess"' + (ui.confirm === 's:' + x.id || q ? ' open' : '') + '><summary><span class="d' + (x.day.length > 2 ? ' sm' : '') + '">' + esc(dayBadge(x.day)) + '</span><span class="t"><b>' + esc(dayName(x.day, x)) + '</b><span>' + esc(flong(x.date)) + ' · ' + nSets(x) + ' series' + (x.dur ? ' · ' + x.dur + ' min' : '') + '</span></span><span class="v">' + (vol(x) ? fmt(vol(x), 0) + ' kg' : '') + '</span></summary><div class="body"><div class="tablewrap"><table class="t"><tbody>';
    x.ex.forEach(e => { const t = exType(e.n); h += '<tr><td>' + esc(e.n) + '</td><td class="m">' + esc(e.sets.map(z => setTxt(t, z)).join(' · ')) + '</td></tr>'; });
    h += '</tbody></table></div>' + (x.note ? '<p class="small muted">' + esc(x.note) + '</p>' : '');
    h += ui.confirm === 's:' + x.id ? '<div class="row"><button class="btn danger small" data-act="dels" data-id="' + esc(x.id) + '">Confirmar borrado</button><button class="btn ghost small" data-act="cancel">Cancelar</button></div>'
      : '<div class="row"><button class="btn ghost small" data-act="edit" data-id="' + esc(x.id) + '">Editar</button><button class="btn ghost small" data-act="asks" data-id="' + esc(x.id) + '">Borrar</button></div>';
    h += '</div></details>';
  });
  view.innerHTML = h;
}
