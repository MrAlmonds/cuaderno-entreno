'use strict';
/* Cuaderno de entreno: récords por ejercicio, hitos y resumen anual. */

/* ---------- récords de un ejercicio ---------- */
function bodyWeightAt(d) {
  let best = null, gap = 31;
  S.metrics.forEach(m => { if (m.weight == null) return; const g = Math.abs(daysBetween(m.date, d)); if (g < gap) { gap = g; best = m.weight; } });
  return best;
}
function exRecords(n, grip) {
  const t = exType(n), R = {}, put = (k, v, d, z) => { if (v > 0 && (!R[k] || v > R[k].v + 1e-9)) R[k] = { v, d, z }; };
  sortedSessions().forEach(s => {
    let tv = 0;
    s.ex.forEach(e => {
      if (e.n !== n || (grip && e.grip !== grip)) return;
      work(e.sets).forEach(z => {
        if (!(z.r > 0)) return;
        if (t !== 'w') { put('max', z.r, s.date, z); tv += z.r; return; }
        if (!(z.w > 0)) return;
        tv += z.w * z.r;
        put('load', z.w, s.date, z);
        [5, 8, 10].forEach(k => { if (z.r >= k) put('r' + k, z.w, s.date, z); });
        const bw = bodyWeightAt(s.date); if (bw) put('rel', metric(t, z) / bw, s.date, z);
      });
    });
    put('vol', tv, s.date);
  });
  return R;
}
function exRecordsHtml(n, grip) {
  const t = exType(n), R = exRecords(n, grip), row = (l, r, txt) => r ? '<tr><td>' + l + '<br><span class="muted small">' + fdate(r.d) + '</span></td><td class="m">' + txt + '</td></tr>' : '';
  const body = t === 'w'
    ? row(T('Más peso'), R.load, R.load && esc(setTxt(t, R.load.z))) + [5, 8, 10].map(k => row(T('Mejor serie de {n} o más', { n: k }), R['r' + k], R['r' + k] && esc(setTxt(t, R['r' + k].z)))).join('') +
      row(T('Más tonelaje en un día'), R.vol, R.vol && fmt(R.vol.v, 0) + ' kg') + row(T('1RM est. frente a tu peso'), R.rel, R.rel && fmt(R.rel.v, 2) + ' ×')
    : row(T('Mejor serie'), R.max, R.max && esc(setTxt(t, R.max.z))) + row(T('Más en un día'), R.vol, R.vol && fmt(R.vol.v, 0) + ' ' + pUnit(t));
  return body ? fold('exrec', T('Récords de este ejercicio'), '<div class="tablewrap"><table class="t"><tbody>' + body + '</tbody></table></div>') : '';
}

/* ---------- hitos ---------- */
function milestones() {
  const ss = sortedSessions(), out = [], goal = weeklyGoal();
  const add = (name, desc, date, have, need) => out.push({ name, desc, date, have: Math.min(have, need), need });
  const nth = k => ss[k - 1] ? ss[k - 1].date : null;
  [['Primer disco', 1], ['Diez sesiones', 10], ['Cincuenta', 50], ['Centenario', 100]].forEach(([name, k]) => add(name, T(k === 1 ? 'Tu primer entrenamiento' : '{n} entrenamientos', { n: k }), nth(k), ss.length, k));
  let kg = 0; const tons = [[1000, 'Una tonelada'], [100000, 'Cien toneladas'], [1000000, 'Mil toneladas']], when = {};
  ss.forEach(s => { kg += vol(s); tons.forEach(([k]) => { if (kg >= k && !when[k]) when[k] = s.date; }); });
  tons.forEach(([k, name]) => add(name, T('{n} kg levantados en total', { n: fmt(k, 0) }), when[k] || null, Math.round(kg / 1000), k / 1000));
  const pr = prEvents(); add('Nueva marca', T('Tu primer récord'), pr.length ? pr[pr.length - 1].date : null, pr.length ? 1 : 0, 1);
  let back = null; for (let i = 1; i < ss.length; i++) if (daysBetween(ss[i - 1].date, ss[i].date) >= 21) { back = ss[i].date; break; }
  add('Regreso', T('Volver tras tres semanas o más de pausa'), back, back ? 1 : 0, 1);
  /* semanas seguidas cumpliendo el objetivo actual */
  const wk = {}; ss.forEach(s => { const m = monday(s.date); wk[m] = (wk[m] || 0) + 1; });
  let run = 0, best = 0, got = null;
  if (ss.length) for (let m = monday(ss[0].date); m <= monday(today()); m = addDays(m, 7)) { run = (wk[m] || 0) >= goal ? run + 1 : 0; best = Math.max(best, run); if (run === 12 && !got) got = addDays(m, 6) > today() ? today() : addDays(m, 6); }
  add('Constancia', T('{n} semanas seguidas cumpliendo tu objetivo', { n: 12 }), got, best, 12);
  return out;
}
function milestonesHtml() {
  const all = milestones(), got = all.filter(x => x.date);
  return fold('miles', T('Hitos'), '<div class="tablewrap"><table class="t"><tbody>' + got.concat(all.filter(x => !x.date)).map(x =>
    '<tr><td>' + (x.date ? '<b>' + T(x.name) + '</b>' : '<span class="muted">' + T(x.name) + '</span>') + '<br><span class="muted small">' + x.desc + '</span></td><td class="m">' + (x.date ? '<span class="chip pr">' + fdate(x.date) + '</span>' : '<span class="muted">' + fmt(x.have, 0) + ' / ' + fmt(x.need, 0) + '</span>') + '</td></tr>').join('') + '</tbody></table></div>', got.length + ' / ' + all.length);
}

/* ---------- resumen del año ---------- */
function yearStats(y) {
  const ss = sortedSessions().filter(s => s.date.slice(0, 4) === y);
  if (!ss.length) return null;
  let min = 0, kg = 0; const sets = {};
  ss.forEach(s => { min += s.dur || 0; kg += vol(s); s.ex.forEach(e => { if (!NOT_LIFT.includes(groupOf(e.n))) sets[e.n] = (sets[e.n] || 0) + work(e.sets).length; }); });
  const fav = Object.keys(sets).sort((a, b) => sets[b] - sets[a])[0] || null;
  /* mayor progresión: mediana de las 3 primeras sesiones del año frente a las 3 últimas, con 6 o más */
  let up = null;
  liftList().filter(se => se.t === 'w').forEach(se => {
    const p = se.pts.filter(x => x.d.slice(0, 4) === y); if (p.length < 6) return;
    const v = pct(median(p.slice(-3).map(x => x.y)), median(p.slice(0, 3).map(x => x.y)));
    if (v > 0 && (!up || v > up.v)) up = { n: se.n, v };
  });
  return { y, n: ss.length, hours: min / 60, kg, prs: prEvents().filter(p => p.date.slice(0, 4) === y).length, fav, up };
}
function yearRows(a) {
  return [[fmt(a.n, 0), T('entrenamientos')], [fmt(a.hours, 0), T('horas entrenando')], [a.kg < 10000 ? fmt(a.kg, 0) + ' kg' : fmt(a.kg / 1000, 1) + ' t', T('levantados')], [fmt(a.prs, 0), T('récords personales')]];
}
function yearHtml() {
  const years = [...new Set(S.sessions.map(s => s.date.slice(0, 4)))].sort().reverse();
  if (!years.length) return '';
  if (!years.includes(ui.year)) ui.year = years[0];
  const a = yearStats(ui.year);
  let b = years.length > 1 ? '<div class="chips2">' + years.map(y => '<button class="pill" aria-checked="' + (y === ui.year) + '" role="radio" data-act="year" data-v="' + y + '">' + y + '</button>').join('') + '</div>' : '';
  b += '<div class="stats">' + yearRows(a).map(r => kpi(r[0], r[1])).join('') + '</div>';
  if (a.fav) b += '<p class="small">' + T('Tu ejercicio favorito') + '<br><b>' + esc(exName(a.fav)) + '</b></p>';
  if (a.up) b += '<p class="small">' + T('Tu mayor progresión') + '<br><b>' + esc(exName(a.up.n)) + ' +' + fmt(a.up.v, 0) + ' %</b></p>';
  b += '<button class="btn ghost block" data-act="yearimg">' + T('Compartir como imagen') + '</button><p class="muted small">' + T('La imagen no incluye tu peso ni tus medidas.') + '</p>';
  return fold('year', T('Tu año {y}', { y: ui.year }), b);
}
async function shareYear() {
  const a = yearStats(ui.year); if (!a) return;
  const c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1350, g = c.getContext('2d');
  try { await document.fonts.load('900 100px Archivo'); } catch (e) { /* fuente del sistema */ }
  const font = (w, s) => { g.font = w + ' ' + s + 'px Archivo, sans-serif'; };
  const fit = (txt, w, s, x, y) => { font(w, s); while (g.measureText(txt).width > W - 2 * x && s > 24) font(w, s -= 4); g.fillText(txt, x, y); };
  g.fillStyle = '#121212'; g.fillRect(0, 0, W, H);
  ['#c9202a', '#1656b0', '#f4c20d', '#16784a'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i * W / 4, 0, W / 4, 28); });
  g.fillStyle = '#fff'; fit(T('Tu año {y}', { y: a.y }), 900, 110, 80, 200);
  let y = 370;
  yearRows(a).forEach(r => { g.fillStyle = '#fff'; fit(r[0], 900, 110, 80, y); g.fillStyle = '#a2a29a'; fit(r[1], 600, 38, 80, y + 52); y += 175; });
  [[T('Tu ejercicio favorito'), a.fav && exName(a.fav)], [T('Tu mayor progresión'), a.up && exName(a.up.n) + ' +' + fmt(a.up.v, 0) + ' %']].forEach(([l, v]) => {
    if (!v) return; g.fillStyle = '#a2a29a'; fit(l, 600, 34, 80, y); g.fillStyle = '#f4c20d'; fit(v, 900, 58, 80, y + 66); y += 140;
  });
  const blob = await new Promise(res => c.toBlob(res, 'image/png')); if (!blob) return;
  const name = 'entreno-' + a.y + '.png', file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 2000);
}
