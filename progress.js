'use strict';
/* Cuaderno de entreno: pestaña Progreso (Resumen, Fuerza, Volumen, Cuerpo, Récords) y sus cálculos. */
const UPPER_G = ['chest', 'back', 'shoulders', 'biceps', 'triceps'], LOWER_G = ['quads', 'hamstrings', 'glutes', 'calves'];
const PUSH_P = ['ph', 'pv'], PULL_P = ['th', 'tv'];
const NOT_LIFT = ['cardio', 'mobility'];

/* ---------- utilidades ---------- */
function pUnit(t) { return t === 'w' ? 'kg' : t === 'time' ? 's' : t === 'dist' ? 'min' : 'reps'; }
function sgn(v, d) { return (v > 0.0005 ? '+' : v < -0.0005 ? '−' : '') + fmt(Math.abs(v), d == null ? 1 : d); }
function pct(a, b) { return b ? (a - b) / b * 100 : null; }
function between(from, to) { return S.sessions.filter(s => s.date >= from && s.date <= to); }
function periodStats(from, to) {
  const ss = between(from, to); let sets = 0, v = 0, dur = 0, nd = 0;
  ss.forEach(s => { sets += nSets(s); v += vol(s); if (s.dur) { dur += s.dur; nd++; } });
  return { n: ss.length, sets, vol: v, dur: nd ? dur / nd : null };
}
/* Chip de variación: inv = true cuando bajar es bueno. */
function dchip(cur, prev, inv) {
  if (prev == null || !prev || cur == null) return '';
  const p = (cur - prev) / prev * 100; if (!isFinite(p)) return '';
  const flat = Math.abs(p) < 1, cls = flat ? 'fl' : (inv ? p < 0 : p > 0) ? 'up' : 'dn';
  return '<small class="dl ' + cls + '">' + (flat ? '= ' : p > 0 ? '▲ ' : '▼ ') + fmt(Math.abs(p), 0) + ' %</small>';
}
function kpi(v, l, d) { return '<div class="stat kpi"><b>' + v + '</b><span>' + l + '</span>' + (d || '') + '</div>'; }
function spark(vals) {
  if (vals.length < 2) return '<span class="spark"></span>';
  const w = 76, h = 26, mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
  const pts = vals.map((v, i) => [2 + i / (vals.length - 1) * (w - 4), h - 3 - (v - mn) / r * (h - 6)]);
  const lp = pts[pts.length - 1];
  return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><polyline points="' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><circle cx="' + lp[0].toFixed(1) + '" cy="' + lp[1].toFixed(1) + '" r="2.6" fill="var(--accent)"/></svg>';
}
function emptyCard(txt) { return '<section class="card"><p class="empty">' + txt + '</p></section>'; }

/* ---------- cálculos por ejercicio ---------- */
/* Mejor valor de cada sesión (1RM estimado en ejercicios con peso), volumen y marcas de récord. */
function exSeries(n, grip) {
  /* un ejercicio 'con peso' que nunca se ha hecho con carga se sigue por repeticiones */
  const t0 = exType(n), t = t0 === 'w' && !S.sessions.some(s => s.ex.some(e => e.n === n && work(e.sets).some(z => z.w > 0))) ? 'reps' : t0, pts = [];
  sortedSessions().forEach(s => {
    const e = s.ex.find(x => x.n === n); if (!e || !sameGym(s, n) || (typeof grip === 'string' && grip && e.grip !== grip)) return;
    const ws = work(e.sets); let best = null, bs = null, tv = 0;
    ws.forEach(z => {
      /* en ejercicios con peso, las series sin carga no comparten escala con el 1RM */
      const m = t === 'w' && !(z.w > 0) ? null : metric(t, z); if (m != null && (best == null || m > best)) { best = m; bs = z; }
      tv += t === 'w' && z.w && z.r ? z.w * z.r : (t === 'w' || t === 'reps' ? z.r || 0 : 0);
    });
    if (best != null) pts.push({ d: s.date, y: best, v: tv, n: ws.length, z: bs, deload: !!(s.wk && s.wk.k === 'deload') });
  });
  let run = -Infinity; pts.forEach((p, i) => { if (p.y > run + 1e-9) { if (i > 0) p.pr = true; run = p.y; } });
  return { n, t, pts };
}
/* Recta de mínimos cuadrados sobre los puntos (x en días). */
function trendOf(pts) {
  if (pts.length < 3) return null;
  const t0 = parseD(pts[0].d).getTime(), xs = pts.map(p => (parseD(p.d).getTime() - t0) / 86400000), ys = pts.map(p => p.y), n = xs.length;
  if (xs[n - 1] < 10) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n; let sxx = 0, sxy = 0;
  xs.forEach((x, i) => { sxx += (x - mx) * (x - mx); sxy += (x - mx) * (ys[i] - my); });
  if (sxx < 1e-9) return null;
  const b = sxy / sxx; return { perWeek: b * 7, a: my - b * mx, last: xs[n - 1], my };
}
function liftList() { return allExerciseNames().filter(n => !NOT_LIFT.includes(groupOf(n))).map(n => exSeries(n)).filter(se => se.pts.length); }
/* Cambio del último valor frente al de hace 4 semanas (o el primero si no hay tanto histórico). */
function change28(se) {
  const p = se.pts; if (p.length < 2) return null;
  const lim = addDays(today(), -28); let ref = null; p.forEach(x => { if (x.d <= lim) ref = x; });
  if (!ref) ref = p[0];
  /* weeks4: la referencia es de hace unas cuatro semanas; si no, hay que decir desde qué día se compara */
  return { pct: pct(p[p.length - 1].y, ref.y), ref, weeks4: ref.d <= lim && ref.d >= addDays(lim, -14) };
}
/* Tarjeta plegada: lo secundario de una vista. Recuerda si está abierta mientras no se cierre la app. */
function fold(id, title, body, meta) {
  return '<details class="card fold" data-fold="' + id + '"' + (ui.fold[id] ? ' open' : '') + '><summary><span class="eyebrow">' + title + '</span>' + (meta ? '<span class="small muted">' + meta + '</span>' : '') + '</summary><div class="foldb">' + body + '</div></details>';
}

/* ---------- Progreso: contenedor ---------- */
function vProg() {
  const tabs = [['resumen', 'Resumen'], ['fuerza', 'Fuerza'], ['volumen', 'Volumen'], ['cuerpo', 'Cuerpo'], ['records', 'Récords']];
  if (!tabs.some(x => x[0] === ui.prog)) ui.prog = 'resumen';
  let h = '<div class="seg five" role="radiogroup" aria-label="' + T('Vista') + '">' + tabs.map(([k, l]) => '<button role="radio" aria-checked="' + (ui.prog === k) + '" data-act="prog" data-v="' + k + '">' + T(l) + '</button>').join('') + '</div>';
  try {
    h += ui.prog === 'resumen' ? progResumen() + predCard() : ui.prog === 'fuerza' ? progFuerza() : ui.prog === 'volumen' ? progVolumen() : ui.prog === 'cuerpo' ? progCuerpo() : progRecords();
  } catch (err) {
    console.error(err);
    h += emptyCard(T('No se ha podido mostrar esta vista. Prueba con otra pestaña.'));
  }
  view.innerHTML = h;
}

/* ---------- Resumen ---------- */
function heatmapHtml() {
  const t = today(), mon = monday(t), start = addDays(mon, -7 * 11), cnt = {};
  S.sessions.forEach(s => { cnt[s.date] = (cnt[s.date] || 0) + nSets(s); });
  let cells = '', total = 0, act = 0;
  for (let w = 0; w < 12; w++) for (let d = 0; d < 7; d++) {
    const dd = addDays(start, w * 7 + d), n = cnt[dd] || 0;
    if (dd > t) { cells += '<i class="fut"></i>'; continue; }
    if (n) total++;
    const l = !n ? 0 : n <= 10 ? 1 : n <= 18 ? 2 : n <= 26 ? 3 : 4;
    cells += '<i class="l' + l + (dd === t ? ' now' : '') + '" title="' + esc(fdate(dd) + ': ' + plural(n, 'serie', 'series')) + '"></i>';
  }
  const wk = new Set(); S.sessions.forEach(s => { if (s.date >= start) wk.add(monday(s.date)); }); act = wk.size;
  const labs = DAYN().map((x, i) => '<span>' + (i % 2 === 0 ? x : '') + '</span>').join('');
  return '<div class="heat"><div class="heatl" aria-hidden="true">' + labs + '</div><div class="heatg" role="img" aria-label="' + T('Mapa de constancia de las últimas 12 semanas') + '">' + cells + '</div></div>' +
    '<div class="heatf small muted"><span>' + T('{n} días de entreno en 12 semanas', { n: total }) + '</span><span class="hleg" aria-hidden="true">' + T('Menos') + ' <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> ' + T('Más') + '</span></div>' +
    (act ? '<p class="small muted">' + T('Has entrenado en {a} de las últimas 12 semanas.', { a: act }) + '</p>' : '');
}
function progInsights(cur, prev, lifts) {
  const out = [], t = today(), R = AR();
  const add = (k, txt) => out.push({ k, txt });
  /* récords y ejercicios que suben */
  const up = lifts.map(se => ({ se, c: change28(se) })).filter(x => x.c && x.c.pct != null && x.se.pts.length >= 3 && x.c.pct >= 2).sort((a, b) => b.c.pct - a.c.pct).slice(0, 2);
  up.forEach(x => add('good', T(x.c.weeks4 ? '{n} sube un {p} % en cuatro semanas.' : '{n} sube un {p} % desde el {d}.', { n: esc(exName(x.se.n)), p: fmt(x.c.pct, 0), d: fdate(x.c.ref.d) })));
  const pe = prEvents();
  if (pe.length) { const d = daysBetween(pe[0].date, t); if (d <= 7) add('good', T('Último récord: {n}, hace {d} días.', { n: esc(exName(pe[0].n)), d })); else if (d >= 45 && S.sessions.length >= 8) add('info', T('Llevas {d} días sin batir un récord. Es normal en fases de consolidación.', { d })); }
  /* estancados y a la baja */
  lifts.forEach(se => { const st = exStatus(se); if (daysBetween(se.pts[se.pts.length - 1].d, t) > 21) return; if (st.k === 'stall') add('warn', T('{n} lleva {w} semanas sin mejorar. Prueba a bajar un 5-10 % el peso y volver a subir, o a cambiar el rango de repeticiones.', { n: esc(exName(se.n)), w: Math.floor(st.since / 7) })); else if (st.k === 'down') add('warn', T('{n} baja un {p} % por semana. Revisa descanso, sueño y comida antes de tocar el plan.', { n: esc(exName(se.n)), p: fmt(Math.abs(st.rel)) })); });
  /* constancia */
  const goal = weeklyGoal(), ad = goal ? cur.n / (goal * 4) * 100 : 0;
  if (cur.n || prev.n) {
    if (ad >= 90) add('good', T('Constancia sólida: {n} sesiones en cuatro semanas, el {p} % de tu objetivo.', { n: cur.n, p: fmt(ad, 0) }));
    else if (ad < 60 && S.sessions.length >= 6 && daysBetween(sortedSessions()[0].date, t) >= 27) add('warn', T('Has hecho {n} de las {g} sesiones previstas en cuatro semanas. La constancia pesa más que cualquier ajuste fino.', { n: cur.n, g: goal * 4 }));
  }
  /* equilibrios */
  const from = addDays(t, -27), pat = { push: 0, pull: 0 }, ms = muscleSets(from, t);
  between(from, t).forEach(s => s.ex.forEach(e => { const x = exInfo(e.n); if (!x || x.custom) return; const n = work(e.sets).length; if (PUSH_P.includes(x.p)) pat.push += n; else if (PULL_P.includes(x.p)) pat.pull += n; }));
  if (pat.push + pat.pull >= 20) {
    if (pat.push > pat.pull * 1.4) add('warn', T('Haces más empuje que tirón ({a} frente a {b} series). Añadir tirón ayuda a los hombros.', { a: pat.push, b: pat.pull }));
    else if (pat.pull > pat.push * 1.4) add('info', T('Haces más tirón que empuje ({a} frente a {b} series). Revisa que el pecho y el hombro no se queden atrás.', { a: pat.pull, b: pat.push }));
    else add('good', T('Empuje y tirón equilibrados ({a} y {b} series).', { a: pat.push, b: pat.pull }));
  }
  const up_ = UPPER_G.reduce((a, g) => a + (ms[g] || 0), 0), lo_ = LOWER_G.reduce((a, g) => a + (ms[g] || 0), 0);
  if (up_ + lo_ >= 30) { const p = lo_ / (up_ + lo_) * 100; if (p < 30) add('warn', T('El tren inferior solo es el {p} % de tus series. Las piernas aguantan mucho más volumen.', { p: fmt(p, 0) })); else if (p > 62) add('info', T('El tren inferior es el {p} % de tus series. Mira si el superior se está quedando corto.', { p: fmt(p, 0) })); }
  /* volumen por músculo */
  const wks = effWeeks(), planned = routineWeekly(R);
  Object.keys(ms).concat(Object.keys(planned)).filter((g, i, a) => a.indexOf(g) === i && !NOT_LIFT.includes(g) && g !== 'other').forEach(g => {
    const v = (ms[g] || 0) / wks; if (v < 6 && (planned[g] || 0) >= 6 && S.sessions.length >= 6) add('warn', T('{g}: {n} series por semana de media. Con 10-20 se nota más el progreso.', { g: gLabel(g), n: fmt(v, 0) })); else if (v > 22) add('warn', T('{g}: {n} series por semana, por encima de 20. Vigila la fatiga.', { g: gLabel(g), n: fmt(v, 0) }));
  });
  /* peso corporal */
  const ws = S.metrics.filter(m => m.weight != null).sort((a, b) => a.date < b.date ? -1 : 1), r = trendRate(ws.map(m => ({ d: m.date, y: m.weight })), 42);
  if (r != null) add('info', T('Peso corporal: {v} kg por semana en las últimas semanas.', { v: sgn(r, 2) }));
  return out;
}
function effWeeks() { const f = sortedSessions()[0]; if (!f) return 4; return Math.min(4, Math.max(1, Math.ceil((daysBetween(f.date, today()) + 1) / 7))); }
function trendRate(pts, days) {
  if (!pts.length) return null;
  const lim = addDays(pts[pts.length - 1].d, -days), p = pts.filter(x => x.d >= lim), tr = trendOf(p);
  return tr ? tr.perWeek : null;
}
function progResumen() {
  if (!S.sessions.length) return emptyCard(T('Cuando guardes sesiones verás aquí un resumen completo: constancia, fuerza, volumen y consejos.'));
  const t = today(), cur = periodStats(addDays(t, -27), t), prev = periodStats(addDays(t, -55), addDays(t, -28)), goal = weeklyGoal();
  const ad = goal ? cur.n / (goal * 4) * 100 : 0, adp = goal ? prev.n / (goal * 4) * 100 : 0, sk = streak();
  let h = '<section class="card"><div class="row between"><div class="eyebrow">' + T('Últimas 4 semanas') + '</div><span class="small muted">' + T('frente a las 4 anteriores') + '</span></div><div class="stats">' +
    kpi(cur.n, T('sesiones'), dchip(cur.n, prev.n)) + kpi(fmt(cur.sets, 0), T('series'), dchip(cur.sets, prev.sets)) + kpi(fmt(cur.vol / 1000, 1) + ' t', T('tonelaje'), dchip(cur.vol, prev.vol)) +
    kpi(cur.dur ? fmt(cur.dur, 0) + ' min' : '—', T('duración media'), cur.dur && prev.dur ? dchip(cur.dur, prev.dur) : '') + kpi(fmt(ad, 0) + ' %', T('objetivo semanal'), prev.n ? dchip(ad, adp) : '') + kpi(sk + ' ' + T('sem.'), T('racha'), '') + '</div></section>';
  const lifts = liftList(), ins = progInsights(cur, prev, lifts), li = list => '<ul class="ins">' + list.map(x => '<li class="' + x.k + '"><i aria-hidden="true"></i><span>' + x.txt + '</span></li>').join('') + '</ul>';
  h += '<section class="card"><div class="eyebrow">' + T('Lo que dicen tus datos') + '</div>';
  h += S.sessions.length < 3 ? '<p class="empty">' + T('Con tres o cuatro sesiones guardadas aparecerán aquí consejos sobre tu progreso.') + '</p>' : ins.length ? li(ins.slice(0, 3)) : '<p class="empty">' + T('Sin avisos: tu entrenamiento va bien equilibrado.') + '</p>';
  h += '</section>';
  if (S.sessions.length >= 3 && ins.length > 3) h += fold('ins', T('Más consejos'), li(ins.slice(3, 8)), Math.min(ins.length, 8) - 3);
  h += indexCard();
  h += fold('heat', T('Constancia, 12 semanas'), heatmapHtml());
  /* ejercicios que más y menos han mejorado */
  const rk = lifts.map(se => ({ se, c: change28(se) })).filter(x => x.c && x.c.pct != null && x.se.pts.length >= 2).sort((a, b) => b.c.pct - a.c.pct);
  if (rk.length >= 2) h += fold('rank', T('Evolución por ejercicio'), rankRows(rk.slice(0, 5), false) + '<button class="link" data-act="prog" data-v="fuerza">' + T('Ver todos') + ' ›</button>');
  return h;
}
function indexCard() {
  const si = strengthIndex(), head = '<section class="card"><div class="row between"><div class="eyebrow">' + T('Índice de fuerza') + '</div>';
  if (si.pts.length < 2) return si.total ? head + '</div><p class="empty">' + T('Aparecerá cuando algún ejercicio con peso tenga {n} sesiones guardadas.', { n: si.need }) + '</p></section>' : '';
  const last = si.pts[si.pts.length - 1], lim = addDays(last.d, -28); let ref = null; si.pts.forEach(p => { if (p.d <= lim) ref = p; });
  return head + '<span class="chip ' + (last.y > 100 ? 'up' : last.y < 100 ? 'dn' : 'fl') + '">' + sgn(last.y - 100, 1) + ' %</span></div>' +
    '<div class="chart">' + lineChart([{ pts: si.pts, color: 'var(--accent)', area: true, dots: si.pts.length < 14, w: 2.5 }], { ref: 100, refLabel: T('Punto de partida') + ' 100', label: T('Índice de fuerza') }) + '</div>' +
    (ref ? '<p class="small">' + T('{v} % en las últimas cuatro semanas.', { v: sgn(pct(last.y, ref.y), 1) }) + '</p>' : '') +
    '<p class="muted small">' + T('Cuenta {a} de tus {b} ejercicios con peso activos.', { a: si.used, b: si.total }) + ' ' + T('Mide cuánto ha cambiado tu fuerza estimada desde tus primeras semanas. Un día suelto muy bueno o muy malo apenas lo mueve.') + '</p></section>';
}
function rankRows(rows, mark) {
  return '<div class="rank">' + rows.map(x => {
    const se = x.se, st = exStatus(se), last = se.pts[se.pts.length - 1], c = x.c;
    return '<button class="rrow' + (mark && se.n === ui.progEx ? ' sel' : '') + '" data-act="pex" data-v="' + esc(se.n) + '"><span class="rn"><b>' + esc(exName(se.n)) + '</b><span class="chip ' + st.cls + '">' + T(st.l) + '</span></span>' + spark(se.pts.slice(-10).map(p => p.y)) +
      '<span class="rv"><b>' + fmt(last.y, 0) + ' <small>' + pUnit(se.t) + '</small></b>' + (c && c.pct != null ? '<small class="dl ' + (Math.abs(c.pct) < 1 ? 'fl' : c.pct > 0 ? 'up' : 'dn') + '">' + (c.pct > 0.5 ? '▲ ' : c.pct < -0.5 ? '▼ ' : '= ') + fmt(Math.abs(c.pct), 0) + ' %</small>' : '') + '</span></button>';
  }).join('') + '</div>';
}

/* ---------- Fuerza ---------- */
function progFuerza() {
  const names = allExerciseNames(), R = AR();
  if (!names.length) return emptyCard(T('Cuando guardes sesiones verás aquí la evolución de cada ejercicio.'));
  const withData = names.filter(n => S.sessions.some(s => s.ex.some(e => e.n === n)));
  if (!ui.progEx || !names.includes(ui.progEx)) ui.progEx = withData[0] || names[0];
  let h = '<section class="card"><label class="fld" for="psel">' + T('Ejercicio') + '<select id="psel">';
  R.order.forEach(k => { h += '<optgroup label="' + esc(k + '  ' + R.days[k].name) + '">'; R.days[k].ex.forEach(e => { h += '<option value="' + esc(e.n) + '"' + (e.n === ui.progEx ? ' selected' : '') + '>' + esc(exName(e.n)) + '</option>'; }); h += '</optgroup>'; });
  const extra = names.filter(n => !routineEx(n));
  if (extra.length) { h += '<optgroup label="' + T('Fuera de la rutina') + '">'; extra.forEach(n => { h += '<option value="' + esc(n) + '"' + (n === ui.progEx ? ' selected' : '') + '>' + esc(exName(n)) + '</option>'; }); h += '</optgroup>'; }
  h += '</select></label>';
  const grip = progGrip(ui.progEx), se = exSeries(ui.progEx, grip), t = se.t, unit = pUnit(t), all = se.pts;
  h += gripTabs(ui.progEx);
  const per = ui.pper || 'all', from = per === '1m' ? addDays(today(), -30) : per === '3m' ? addDays(today(), -91) : per === '6m' ? addDays(today(), -182) : '';
  const pts = from ? all.filter(p => p.d >= from) : all.slice();
  h += '<div class="seg small" role="radiogroup" aria-label="' + T('Periodo') + '">' + [['1m', '1 mes'], ['3m', '3 meses'], ['6m', '6 meses'], ['all', 'Todo']].map(([k, l]) => '<button role="radio" aria-checked="' + (per === k) + '" data-act="pper" data-v="' + k + '">' + T(l) + '</button>').join('') + '</div>';
  if (!pts.length) { h += '<p class="empty">' + (all.length ? T('No hay sesiones de este ejercicio en este periodo.') : T('Todavía no hay series de este ejercicio.')) + '</p></section>'; return h + rankCard(); }
  const first = pts[0].y, lastp = pts[pts.length - 1].y, max = Math.max(...pts.map(p => p.y)), st = exStatus({ pts: all, t }), tr = exTrend({ pts: all, t });
  const tot = pts.reduce((a, p) => a + p.v, 0), sets = pts.reduce((a, p) => a + p.n, 0);
  h += '<div class="stats">' + kpi(fmt(lastp, t === 'w' ? 1 : 0) + ' ' + unit, t === 'w' ? T('1RM est. último') : T('Mejor serie, última')) + kpi(fmt(max, t === 'w' ? 1 : 0) + ' ' + unit, T('Mejor marca')) +
    kpi((lastp >= first ? '+' : '−') + fmt(Math.abs(pct(lastp, first) || 0), 1) + ' %', per === 'all' ? T('Desde el inicio') : T('En el periodo')) +
    kpi(tr ? sgn(tr.rate, 1) + ' %' : '—', T('tendencia por semana'), tr ? '<small class="dl fl">' + T('entre {a} y {b}', { a: sgn(tr.lo, 1), b: sgn(tr.hi, 1) }) + '</small>' : '') + kpi(pts.length, T('sesiones'), '<small class="dl fl">' + plural(sets, 'serie', 'series') + '</small>') +
    kpi(t === 'w' ? fmt(tot / 1000, 1) + ' t' : fmt(tot, 0), t === 'w' ? T('tonelaje total') : T('repeticiones totales')) + '</div>';
  const lines = { up: 'Tu marca sube de forma sostenida. Sigue con la progresión actual.', down: 'La tendencia es descendente. Puede ser fatiga acumulada: valora una semana más suave.', stall: 'Llevas más de seis semanas sin récord y la tendencia no sube. Cambia el rango de repeticiones, añade una serie o descarga una semana.', off: 'Hace más de cuatro semanas que no lo entrenas.', flat: 'Sin un cambio claro. Si buscas progresar, sube peso o repeticiones en cuanto te sobre una repetición.', new: 'Hacen falta cinco sesiones en tres semanas o más para ver la tendencia.' };
  h += '<p class="small"><span class="chip ' + st.cls + '">' + T(st.l) + '</span> <span class="muted">' + T(lines[st.k]) + '</span></p>';
  const series = [{ pts, color: 'var(--accent)', area: true, dots: true }];
  /* tendencia reciente (la del estado) y su margen, en la parte visible del gráfico */
  const td = tr ? [...new Set(pts.filter(p => p.d >= tr.from).map(p => p.d))] : [];
  if (td.length > 1) series.push({ pts: td.map(d => ({ d, y: tr.line(d) })), color: 'var(--ink)', dash: '5 4', w: 1.75, band: td.map(tr.band) });
  h += '<div class="chart">' + lineChart(series, { label: T('Evolución de {n}', { n: exName(ui.progEx) }) }) + '</div>';
  h += '<p class="small legend"><i class="lg-pr" aria-hidden="true"></i>' + T('Punto marcado: nuevo récord en ese día') + (series.length > 1 ? '<i class="lg-tr" aria-hidden="true"></i>' + T('Tendencia de las últimas 8 semanas') : '') + '</p>';
  if (series.length > 1) h += '<p class="muted small">' + T('La franja es el margen de la tendencia: cuanto más ancha, menos seguro es el cambio.') + '</p>';
  if (t === 'w') h += '<p class="muted small">' + T('1RM estimado (Epley) de la mejor serie de cada sesión: sirve para comparar días con distinto peso y repeticiones.') + '</p>';
  h += '</section>';
  h += exRecordsHtml(ui.progEx, grip);
  /* volumen por sesión */
  const vs = pts.slice(-12);
  if (vs.length >= 2 && vs.some(p => p.v > 0)) h += fold('exvol', t === 'w' ? T('Tonelaje por sesión (t)') : T('Repeticiones por sesión'), '<div class="chart">' + barChart(vs.map(p => ({ label: +p.d.slice(8) + '/' + +p.d.slice(5, 7), y: t === 'w' ? Math.round(p.v / 100) / 10 : p.v })), { label: T('Volumen por sesión'), dec: t === 'w' ? 1 : 0 }) + '</div>');
  /* mejores series */
  const tops = all.slice().sort((a, b) => b.y - a.y).slice(0, 3);
  h += fold('tops', T('Tus tres mejores series'), '<div class="tablewrap"><table class="t"><tbody>' + tops.map((p, i) => '<tr><td><span class="medal">' + (i + 1) + '</span> ' + fdate(p.d) + '</td><td class="m">' + esc(setTxt(t, p.z)) + (t === 'w' && p.z.w ? '<br><span class="muted small">' + T('1RM est.') + ' ' + fmt(p.y) + ' kg</span>' : '') + '</td></tr>').join('') + '</tbody></table></div>');
  h += fold('exlast', T('Últimas sesiones'), '<div class="tablewrap"><table class="t"><thead><tr><th>' + T('Fecha') + '</th><th style="text-align:right">' + T('Series') + '</th></tr></thead><tbody>' +
    sortedSessions().filter(s => s.ex.some(e => e.n === ui.progEx && (!grip || e.grip === grip))).slice(-8).reverse().map(s => { const e = s.ex.find(x => x.n === ui.progEx), isMax = all.find(p => p.d === s.date && p.y === max); return '<tr' + (isMax ? ' class="bestrow"' : '') + '><td>' + fdate(s.date) + (isMax ? ' <span class="chip pr">' + T('Mejor') + '</span>' : '') + '</td><td class="m">' + setsHtml(t, e.sets) + (!grip && e.grip ? ' <small class="muted">' + esc(gripLabel(e.grip)) + '</small>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>');
  return h + rankCard();
}
function rankCard() {
  const rk = liftList().map(se => ({ se, c: change28(se) })).sort((a, b) => ((b.c && b.c.pct) || -999) - ((a.c && a.c.pct) || -999));
  if (rk.length < 2) return '';
  return fold('all', T('Todos tus ejercicios'), rankRows(rk, true) + '<p class="muted small">' + T('El porcentaje compara tu última sesión con la de hace cuatro semanas, o con la primera si es más reciente.') + '</p>', rk.length);
}

/* ---------- Volumen ---------- */
function splitBar(a, b, la, lb, lo, hi) {
  const tot = a + b; if (!tot) return '';
  const pa = a / tot * 100, ok = pa >= lo && pa <= hi;
  return '<div class="split"><div class="sl"><span>' + la + ' <b>' + fmt(pa, 0) + ' %</b></span><span><b>' + fmt(100 - pa, 0) + ' %</b> ' + lb + '</span></div><div class="sb" aria-hidden="true"><i style="width:' + pa.toFixed(1) + '%"></i><u style="left:' + lo + '%;width:' + (hi - lo) + '%"></u></div><div class="sm small muted">' + (ok ? T('Equilibrado') : T('Descompensado')) + ', ' + T('zona sana: {a}-{b} %', { a: lo, b: hi }) + '</div></div>';
}
function progVolumen() {
  const cur = monday(today()), weeks = [];
  for (let i = 11; i >= 0; i--) { const m = addDays(cur, -7 * i); weeks.push({ m, sets: 0, vol: 0, n: 0 }); }
  S.sessions.forEach(s => { const w = weeks.find(x => x.m === monday(s.date)); if (!w) return; w.sets += nSets(s); w.vol += vol(s); w.n++; });
  if (!weeks.some(w => w.n)) return emptyCard(T('Cuando guardes sesiones verás aquí el volumen semanal.'));
  const lab = w => +w.m.slice(8) + '/' + +w.m.slice(5, 7), cw = weeks[weeks.length - 1], act = weeks.filter(w => w.n), t = today();
  let h = muscleMapHtml() + '<section class="card"><div class="eyebrow">' + T('Series por semana, últimas 12') + '</div><div class="chart">' + barChart(weeks.map(w => ({ label: lab(w), y: w.sets })), { label: T('Series por semana') }) + '</div>';
  h += '<div class="stats">' + kpi(cw.n + '/' + weeklyGoal(), T('sesiones esta semana')) + kpi(fmt(act.reduce((a, w) => a + w.n, 0) / act.length), T('sesiones por semana de media')) + kpi(fmt(act.reduce((a, w) => a + w.sets, 0) / act.length, 0), T('series por semana de media')) + '</div>';
  const pv = weeks.slice(-5, -1).filter(w => w.n), pavg = pv.length ? pv.reduce((a, w) => a + w.sets, 0) / pv.length : 0;
  if (pavg >= 10 && cw.sets > pavg * 1.5) h += '<p class="small note">' + T('Esta semana llevas bastantes más series que tu media reciente ({a} frente a {b}). Si notas más fatiga de la habitual, es normal: sube el volumen poco a poco.', { a: cw.sets, b: fmt(pavg, 0) }) + '</p>';
  h += '</section>';
  const ton = fold('ton', T('Tonelaje por semana (t)'), '<div class="chart">' + barChart(weeks.map(w => ({ label: lab(w), y: Math.round(w.vol / 100) / 10 })), { label: T('Tonelaje por semana'), dec: 1 }) + '</div><p class="muted small">' + T('Tonelaje: peso por repeticiones de todas las series efectivas, en toneladas.') + '</p>');
  /* músculos */
  const wk = effWeeks(), from = addDays(t, -7 * wk + 1), pfrom = addDays(from, -7 * wk), pto = addDays(from, -1);
  const ms = muscleSets(from, t), pm = muscleSets(pfrom, pto), planned = routineWeekly(AR());
  const gs = GROUPS.filter(g => !NOT_LIFT.includes(g) && ((ms[g] || 0) > 0 || (pm[g] || 0) > 0 || (planned[g] || 0) > 0)).sort((a, b) => (ms[b] || 0) - (ms[a] || 0));
  h += '<section class="card"><div class="eyebrow">' + T('Series por músculo y semana') + '</div><p class="small muted">' + T('Media de las últimas {n} semanas, frente a las {n} anteriores. La franja marca el rango de 10 a 20 series.', { n: wk }) + '</p>';
  if (!gs.length) h += '<p class="empty">' + T('No hay series en este periodo.') + '</p>';
  else h += '<div class="mband">' + gs.map(g => {
    const v = (ms[g] || 0) / wk, p = (pm[g] || 0) / wk, st = v < 10 ? ['fl', 'Bajo'] : v <= 20 ? ['up', 'En rango'] : ['nf', 'Alto'], w = Math.min(100, v / 24 * 100);
    return '<div class="mb2"><div class="mh"><span>' + esc(gLabel(g)) + '</span><span class="chip ' + st[0] + '">' + T(st[1]) + '</span><b>' + fmt(v, 1) + '</b></div><div class="track" aria-hidden="true"><u></u><i style="width:' + w.toFixed(1) + '%"></i></div>' + (pm[g] ? '<small class="muted">' + T('Antes') + ': ' + fmt(p, 1) + ' ' + (v > p + 0.4 ? '▲' : v < p - 0.4 ? '▼' : '=') + '</small>' : '') + '</div>';
  }).join('') + '</div>';
  h += '</section>' + matrixHtml() + ton;
  /* equilibrios */
  const f28 = addDays(t, -27), m28 = muscleSets(f28, t), pat = { push: 0, pull: 0 }, rep = [0, 0, 0];
  between(f28, t).forEach(s => s.ex.forEach(e => {
    const x = exInfo(e.n); if (x && !x.custom) { const n = work(e.sets).length; if (PUSH_P.includes(x.p)) pat.push += n; else if (PULL_P.includes(x.p)) pat.pull += n; }
    if (exType(e.n) === 'w') work(e.sets).forEach(z => { if (z.w > 0 && z.r > 0) rep[z.r <= 5 ? 0 : z.r <= 12 ? 1 : 2]++; });
  }));
  const up = UPPER_G.reduce((a, g) => a + (m28[g] || 0), 0), lo = LOWER_G.reduce((a, g) => a + (m28[g] || 0), 0);
  const qd = m28.quads || 0, post = (m28.hamstrings || 0) + (m28.glutes || 0);
  let bal = '';
  if (pat.push + pat.pull) bal += '<div class="eyebrow sub">' + T('Empuje y tirón') + '</div>' + splitBar(pat.push, pat.pull, T('Empuje'), T('Tirón'), 40, 55);
  if (up + lo) bal += '<div class="eyebrow sub">' + T('Tren superior e inferior') + '</div>' + splitBar(up, lo, T('Superior'), T('Inferior'), 45, 65);
  if (qd + post) bal += '<div class="eyebrow sub">' + T('Cuádriceps y cadena posterior') + '</div>' + splitBar(qd, post, T('Cuádriceps'), T('Isquios y glúteo'), 35, 55);
  if (bal) h += fold('bal', T('Equilibrio, últimas 4 semanas'), bal);
  const rt = rep[0] + rep[1] + rep[2];
  if (rt >= 10) {
    const pc = rep.map(x => x / rt * 100), cols = ['var(--m1)', 'var(--m2)', 'var(--m3)'], nm = [T('1-5 reps: fuerza'), T('6-12 reps: hipertrofia'), T('13 o más: resistencia')];
    h += fold('reps', T('Zonas de repeticiones, últimas 4 semanas'), '<div class="stack" aria-hidden="true">' + pc.map((p, i) => p ? '<i style="width:' + p.toFixed(1) + '%;background:' + cols[i] + '"></i>' : '').join('') + '</div><ul class="key">' + pc.map((p, i) => '<li><i style="background:' + cols[i] + '"></i><span>' + nm[i] + '</span><b>' + fmt(p, 0) + ' %</b></li>').join('') + '</ul><p class="muted small">' + T('Series con peso. Lo habitual es pasar la mayor parte del tiempo entre 6 y 12 repeticiones, con algo de trabajo pesado y ligero.') + '</p>');
  }
  return h;
}
function musBars(ent, mx) { return '<div class="mus">' + ent.map(([g, n]) => '<div class="mu"><span>' + esc(gLabel(g)) + '</span><div class="mbar" aria-hidden="true"><i style="width:' + Math.round(n / mx * 100) + '%"></i></div><b>' + fmt(n, 0) + '</b></div>').join('') + '</div>'; }

/* ---------- Cuerpo ---------- */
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
  const series = [], wsAll = ms.filter(x => x.weight != null);
  if (M.k === 'weight') { const dates = [...new Set(pts.map(p => p.d))]; series.push({ pts: dates.map(d => ({ d, y: avg7(wsAll, d) })), color: 'var(--accent)', w: 2.5 }, { pts, color: 'var(--muted)', dots: true, w: 0 }); }
  else series.push({ pts, color: 'var(--accent)', area: true, dots: true });
  h += '<div class="chart">' + lineChart(series, { ref: goal, refLabel: goal != null ? T('Objetivo') + ' ' + fmt(goal) + ' ' + M.u : '', label: T(M.l) }) + '</div>';
  if (M.k === 'weight') h += '<p class="muted small">' + T('La línea es la media de 7 días; los puntos grises son cada pesada.') + '</p>';
  /* análisis */
  const sm = M.k === 'weight' ? pts.map(p => ({ d: p.d, y: avg7(wsAll, p.d) })) : pts, last = sm[sm.length - 1], lim = addDays(last.d, -28);
  let ref = null; sm.forEach(p => { if (p.d <= lim) ref = p; }); if (!ref && sm.length > 1) ref = sm[0];
  const rate = trendRate(sm, 56), mn = Math.min(...pts.map(p => p.y)), mx = Math.max(...pts.map(p => p.y));
  let eta = '—';
  if (goal != null && rate != null && Math.abs(rate) > 0.005 && (goal - last.y) * rate > 0) { const w = (goal - last.y) / rate; if (w > 0 && w <= 104) eta = fdate(addDays(today(), Math.round(w * 7))); }
  else if (goal != null && Math.abs(goal - last.y) < (M.k === 'weight' ? 0.5 : 0.8)) eta = T('Conseguido');
  h += '<div class="stats">' + kpi(fmt(last.y) + ' ' + M.u, M.k === 'weight' ? T('media de 7 días') : T('último valor')) +
    kpi(ref && ref !== last ? sgn(last.y - ref.y, 1) + ' ' + M.u : '—', T('últimas 4 semanas')) + kpi(rate != null ? sgn(rate, 2) + ' ' + M.u : '—', T('ritmo por semana')) +
    kpi(fmt(mn) + ' ' + M.u, T('mínimo')) + kpi(fmt(mx) + ' ' + M.u, T('máximo')) + kpi(goal != null ? eta : '—', goal != null ? T('objetivo') + ' ' + fmt(goal) : T('objetivo')) + '</div>';
  if (M.k === 'weight' && rate != null && S.settings.weightGoal == null && last.y) { const rp = rate / last.y * 100; h += '<p class="small note">' + (Math.abs(rp) > 1 ? T('Cambias {p} % de tu peso por semana: es un ritmo rápido. Lo habitual para ganar o perder con calidad es menos del 1 %.', { p: fmt(Math.abs(rp), 1) }) : T('Ritmo de {p} % de tu peso por semana, dentro de lo habitual.', { p: fmt(Math.abs(rp), 1) })) + '</p>'; }
  /* lectura de recomposición */
  if (M.k === 'weight' || M.k === 'waist') {
    const wr = trendRate(wsAll.map(x => ({ d: x.date, y: x.weight })), 56), cs = ms.filter(x => x.waist != null), cr = trendRate(cs.map(x => ({ d: x.date, y: x.waist })), 56);
    if (wr != null && cr != null) {
      const w = wr / (wsAll[wsAll.length - 1].weight || 1) * 100;
      const msg = cr < -0.05 && Math.abs(w) < 0.25 ? 'Tu cintura baja con el peso estable: señal de recomposición, pierdes grasa y mantienes músculo.' : cr < -0.05 && w < -0.25 ? 'Bajan peso y cintura: vas perdiendo grasa. Vigila que la fuerza se mantenga.' : cr > 0.05 && w > 0.25 ? 'Suben peso y cintura: parte de lo que ganas puede ser grasa. Si no es lo que buscas, ajusta las calorías.' : cr > 0.05 && w <= 0.25 ? 'La cintura sube con el peso estable. Mira el descanso, la sal y el estrés antes de sacar conclusiones.' : 'Peso y cintura se mantienen estables.';
      h += '<p class="small"><b>' + T('Lectura de tendencias') + ':</b> <span class="muted">' + T(msg) + '</span></p>';
    }
  }
  h += '</section>';
  h += fold('mlog', T('Registros'), '<div class="mlist">' + ms.slice().reverse().slice(0, 30).map(m => '<div><span>' + fdate(m.date) + '</span><span class="vals">' + METRICS.filter(x => m[x.k] != null).map(x => '<span>' + esc(T(x.l) + ' ' + fmt(m[x.k]) + ' ' + x.u) + '</span>').join('') + '</span>' + (ui.confirm === 'm:' + m.id ? '<button class="x" data-act="delm" data-id="' + esc(m.id) + '" aria-label="' + T('Confirmar borrado') + '" style="color:var(--bad)">✓</button>' : '<button class="x" data-act="askm" data-id="' + esc(m.id) + '" aria-label="' + T('Borrar medida del {d}', { d: fdate(m.date) }) + '">×</button>') + '</div>').join('') + '</div>', ms.length);
  return h;
}

/* ---------- Récords ---------- */
function progRecords() {
  const all = prEvents(), best = bestList().sort((a, b) => exName(a.n).localeCompare(exName(b.n), LANG));
  if (!best.length) return emptyCard(T('Aquí verás tus mejores marcas y cada vez que batas un récord.'));
  const t = today(), l30 = all.filter(p => p.date >= addDays(t, -29)), lastD = all.length ? daysBetween(all[0].date, t) : null;
  let h = '<section class="card"><div class="eyebrow">' + T('Récords') + '</div><div class="stats">' + kpi(all.length, T('récords batidos')) + kpi(l30.length, T('en 30 días')) + kpi(lastD == null ? '—' : lastD + ' d', T('desde el último')) + '</div>';
  const months = []; for (let i = 5; i >= 0; i--) { const d = parseD(t.slice(0, 8) + '01'); d.setMonth(d.getMonth() - i); months.push(ds(d).slice(0, 7)); }
  const per = months.map(m => ({ label: parseD(m + '-01').toLocaleDateString(LOC(), { month: 'short' }).replace('.', ''), y: all.filter(p => p.date.slice(0, 7) === m).length }));
  if (per.some(x => x.y)) h += '<div class="eyebrow sub">' + T('Récords por mes') + '</div><div class="chart">' + barChart(per, { label: T('Récords por mes') }) + '</div>';
  h += '</section>';
  const timeline = list => {
    let cm = '';
    return '<ul class="prs tl">' + list.map(p => { const m = p.date.slice(0, 7); let hd = ''; if (m !== cm) { cm = m; hd = '<li class="mh2">' + esc(parseD(m + '-01').toLocaleDateString(LOC(), { month: 'long', year: 'numeric' })) + '</li>'; } return hd + '<li><span class="chip pr">' + ico('pr') + T('Récord') + '</span> <b>' + esc(exName(p.n)) + '</b> <span class="muted">' + esc(p.txt) + '</span> <span class="muted small">' + fdate(p.date) + '</span></li>'; }).join('') + '</ul>';
  };
  h += '<section class="card"><div class="eyebrow">' + T('Últimos récords') + '</div>' + (all.length ? timeline(all.slice(0, 5)) : '<p class="empty">' + T('Todavía no has batido ningún récord. Se registran cuando superas una marca anterior.') + '</p>') + '</section>';
  if (all.length > 5) h += fold('tl', T('Récords anteriores'), timeline(all.slice(5, 24)));
  h += fold('best', T('Mejor marca de cada ejercicio'), '<div class="tablewrap"><table class="t"><tbody>' + best.map(b => '<tr><td>' + esc(exName(b.n)) + '<br><span class="muted small">' + fdate(b.date) + '</span></td><td class="m">' + esc(setTxt(b.t, b.z)) + (b.t === 'w' && b.z.w ? '<br>' + T('1RM est.') + ' ' + fmt(b.v) + ' kg' : '') + '</td></tr>').join('') + '</tbody></table></div>', best.length);
  return h + milestonesHtml() + yearHtml();
}
