'use strict';
/* Cuaderno de entreno: mapa muscular y matriz de volumen frente a rendimiento por grupo. */

/* Series por grupo: los músculos principales cuentan 1 y los que ayudan ANA.secondary. */
function exGroups(n) {
  const w = {}, x = exInfo(n), main = groupOf(n); w[main] = 1;
  if (x && !x.custom) x.m.concat(x.s).forEach(m => { const g = MUSCLES[m] && MUSCLES[m][2]; if (g && !w[g]) w[g] = x.m.includes(m) ? 1 : ANA.secondary; });
  return w;
}
function groupWork(from, to) {
  const out = {};
  S.sessions.forEach(s => { if (s.date < from || s.date > to) return; s.ex.forEach(e => {
    const n = work(e.sets).length; if (!n) return;
    const gw = exGroups(e.n);
    Object.keys(gw).forEach(g => { const o = out[g] || (out[g] = { sets: 0, days: new Set(), ex: {} }); o.sets += n * gw[g]; o.days.add(s.date); o.ex[e.n] = (o.ex[e.n] || 0) + n * gw[g]; });
  }); });
  return out;
}

/* Figura esquemática de bloques, de frente y de espalda (coordenadas en una caja de 100 x 200). */
const BODY_BASE = '44,2 56,2 58,8 57,20 52,25 48,25 43,20 42,8';
const BODY = [
  [ /* frente */
    ['shoulders', '24,32 36,29 35,44 22,49'], ['shoulders', '76,32 64,29 65,44 78,49'], ['chest', '37,30 49,30 49,52 40,54 35,45'], ['chest', '63,30 51,30 51,52 60,54 65,45'],
    ['biceps', '22,51 34,47 31,70 20,72'], ['biceps', '78,51 66,47 69,70 80,72'], [null, '19,75 30,73 24,103 16,101'], [null, '81,75 70,73 76,103 84,101'],
    ['core', '39,57 61,56 59,92 41,92'], ['quads', '39,95 49,95 48,142 37,142 34,112'], ['quads', '61,95 51,95 52,142 63,142 66,112'], ['calves', '37,147 47,147 45,192 39,192'], ['calves', '63,147 53,147 55,192 61,192']],
  [ /* espalda */
    ['back', '42,28 58,28 64,31 50,56 36,31'], ['shoulders', '24,32 35,30 35,44 22,49'], ['shoulders', '76,32 65,30 65,44 78,49'], ['back', '36,35 49,58 49,82 41,82 36,52'], ['back', '64,35 51,58 51,82 59,82 64,52'],
    ['triceps', '22,51 34,47 31,70 20,72'], ['triceps', '78,51 66,47 69,70 80,72'], [null, '19,75 30,73 24,103 16,101'], [null, '81,75 70,73 76,103 84,101'],
    ['glutes', '40,85 49,85 49,108 36,108'], ['glutes', '60,85 51,85 51,108 64,108'], ['hamstrings', '36,111 49,111 48,143 38,143'], ['hamstrings', '64,111 51,111 52,143 62,143'], ['calves', '37,147 48,147 45,174 39,174'], ['calves', '63,147 52,147 55,174 61,174']]
];
const MAP_LAYERS = [['sets', 'Series'], ['freq', 'Días'], ['last', 'Último']];
function muscleMapHtml() {
  if (!S.sessions.length) return '';
  const t = today(), wk = effWeeks(), now = groupWork(addDays(t, -7 * wk + 1), t), ever = groupWork('0000', t);
  if (!MAP_LAYERS.some(l => l[0] === ui.mlayer)) ui.mlayer = 'sets';
  const last = g => ever[g] ? daysBetween([...ever[g].days].sort().pop(), t) : null;
  const value = g => ui.mlayer === 'sets' ? (now[g] ? now[g].sets / wk : 0) : ui.mlayer === 'freq' ? (now[g] ? now[g].days.size / wk : 0) : last(g);
  const level = g => { const v = value(g); if (ui.mlayer === 'last') return v == null || v > 14 ? 0 : v <= 2 ? 3 : v <= 6 ? 2 : 1; const c = ui.mlayer === 'sets' ? [0, 10, 20] : [0, 1.5, 2.5]; return v <= c[0] ? 0 : v < c[1] ? 1 : v <= c[2] ? 2 : 3; };
  const fill = ['var(--surface-2)', 'color-mix(in srgb,var(--blue) 35%,var(--surface))', 'color-mix(in srgb,var(--blue) 70%,var(--surface))', 'var(--blue)'];
  const fig = (parts, label) => '<svg viewBox="12 0 76 196" role="img" aria-label="' + label + '" style="width:44%;height:auto"><polygon points="' + BODY_BASE + '" fill="var(--line)"/>' + parts.map(([g, pts]) =>
    '<polygon points="' + pts + '" fill="' + (g ? fill[level(g)] : 'var(--line)') + '"' + (g ? ' data-act="mus" data-v="' + g + '"' + (ui.mgroup === g ? ' stroke="var(--ink)" stroke-width="1.6"' : '') : '') + '/>').join('') + '</svg>';
  let h = '<div class="seg small" role="radiogroup" aria-label="' + T('Capa') + '">' + MAP_LAYERS.map(([k, l]) => '<button role="radio" aria-checked="' + (ui.mlayer === k) + '" data-act="mlayer" data-v="' + k + '">' + T(l) + '</button>').join('') + '</div>';
  h += '<div class="row" style="justify-content:space-around;align-items:flex-start">' + fig(BODY[0], T('Cuerpo de frente')) + fig(BODY[1], T('Cuerpo de espalda')) + '</div>';
  const note = { sets: 'Series por semana. Cuanto más intenso el azul, más series: menos de 10, de 10 a 20, más de 20.', freq: 'Días por semana en que lo trabajas: uno, dos, tres o más.', last: 'Días desde la última vez. Cuanto más intenso el azul, más reciente.' };
  h += '<p class="muted small">' + T(note[ui.mlayer]) + ' ' + T('Los músculos que ayudan cuentan media serie.') + '</p>';
  h += '<div class="chips2">' + GROUPS.filter(g => !NOT_LIFT.includes(g)).map(g => '<button class="pill" role="radio" aria-checked="' + (ui.mgroup === g) + '" data-act="mus" data-v="' + g + '">' + esc(gLabel(g)) + '</button>').join('') + '</div>';
  if (ui.mgroup) {
    const o = now[ui.mgroup], d = last(ui.mgroup);
    h += '<p><b>' + esc(gLabel(ui.mgroup)) + '</b><br><span class="small muted">' + (o ? T('{s} series y {d} días por semana.', { s: fmt(o.sets / wk, 1), d: fmt(o.days.size / wk, 1) }) : T('No hay series en este periodo.')) + (d != null ? ' ' + T('Última vez hace {d} días.', { d }) : '') + '</span></p>';
    if (o) h += '<div class="tablewrap"><table class="t"><tbody>' + Object.keys(o.ex).sort((a, b) => o.ex[b] - o.ex[a]).map(n => '<tr><td>' + esc(exName(n)) + '</td><td class="m">' + plural(fmt(o.ex[n] / wk, 1), 'serie', 'series') + '</td></tr>').join('') + '</tbody></table></div>';
  }
  return '<section class="card" id="mmap"><h2 class="eyebrow">' + T('Mapa muscular') + '</h2>' + h + '</section>';
}

/* Vista rápida en Hoy: qué has trabajado en los últimos 7 días. Lleva al mapa completo. */
function muscleMini(t) {
  const now = groupWork(addDays(t, -6), t);
  const fill = g => { const v = g && now[g] ? now[g].sets : 0; return !v ? 'var(--line)' : v < 5 ? 'color-mix(in srgb,var(--blue) 40%,var(--surface))' : v < 10 ? 'color-mix(in srgb,var(--blue) 70%,var(--surface))' : 'var(--blue)'; };
  const fig = parts => '<svg viewBox="12 0 76 196" aria-hidden="true"><polygon points="' + BODY_BASE + '" fill="var(--line)"/>' + parts.map(([g, pts]) => '<polygon points="' + pts + '" fill="' + fill(g) + '"/>').join('') + '</svg>';
  const top = Object.keys(now).filter(g => !NOT_LIFT.includes(g)).sort((a, b) => now[b].sets - now[a].sets).slice(0, 3);
  return '<button class="musmini" data-act="gomap">' + fig(BODY[0]) + fig(BODY[1]) + '<span><b>' + T('Mapa muscular') + '</b><small>' + (top.length ? T('Lo más trabajado: {m}', { m: top.map(g => gLabel(g).toLowerCase()).join(', ') }) : T('Sin series en los últimos 7 días')) + '</small></span></button>';
}

/* Cambio de volumen (x) frente a cambio de rendimiento (y): últimas 4 semanas contra las 4 anteriores. */
function matrixData() {
  const t = today(), a0 = addDays(t, -27), b0 = addDays(t, -55), b1 = addDays(t, -28);
  const now = muscleSets(a0, t), before = muscleSets(b0, b1), perf = {};
  liftList().filter(se => se.t === 'w').forEach(se => {
    const a = se.pts.filter(p => p.d >= a0).map(p => Math.log(p.y)), b = se.pts.filter(p => p.d >= b0 && p.d <= b1).map(p => Math.log(p.y));
    if (a.length < 2 || b.length < 2) return;
    (perf[groupOf(se.n)] = perf[groupOf(se.n)] || []).push(median(a) - median(b));
  });
  return Object.keys(perf).filter(g => now[g] && before[g]).map(g => ({ g, x: pct(now[g], before[g]), y: (Math.exp(perf[g].reduce((s, v) => s + v, 0) / perf[g].length) - 1) * 100, sets: now[g], k: perf[g].length }));
}
function matrixHtml() {
  if (!S.sessions.length) return '';
  const d = matrixData(), W = 360, H = 300, m = 26;
  if (d.length < 2) return fold('matrix', T('Volumen frente a rendimiento'), '<p class="empty">' + T('Hacen falta unas ocho semanas de registros para compararlo.') + '</p>');
  const mx = Math.max(10, ...d.map(p => Math.abs(p.x))) * 1.15, my = Math.max(3, ...d.map(p => Math.abs(p.y))) * 1.15;
  const X = v => W / 2 + v / mx * (W / 2 - m), Y = v => H / 2 - v / my * (H / 2 - m), txt = (x, y, s, anchor, fill) => '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" font-size="11" font-weight="600" fill="' + (fill || 'var(--muted)') + '" font-family="' + FONT + '">' + s + '</text>';
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + T('Volumen frente a rendimiento') + '"><line x1="0" x2="' + W + '" y1="' + H / 2 + '" y2="' + H / 2 + '" stroke="var(--line)"/><line y1="0" y2="' + H + '" x1="' + W / 2 + '" x2="' + W / 2 + '" stroke="var(--line)"/>';
  g += txt(W / 2 + 6, 11, T('Más fuerza'), 'start') + txt(W / 2 + 6, H - 4, T('Menos fuerza'), 'start') + txt(W, H / 2 - 6, T('Más series'), 'end') + txt(0, H / 2 - 6, T('Menos series'), 'start');
  d.forEach(p => { const x = X(p.x), y = Y(p.y); g += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + Math.min(14, 3 + Math.sqrt(p.sets)).toFixed(1) + '" fill="var(--blue)" opacity=".75"/>' + txt(x.toFixed(1), (y - Math.min(14, 3 + Math.sqrt(p.sets)) - 3).toFixed(1), '', 'middle'); });
  /* los grupos que caen en el mismo sitio comparten etiqueta */
  const spots = [];
  d.forEach(p => { const x = X(p.x), y = Y(p.y), r = Math.min(14, 3 + Math.sqrt(p.sets)), s = spots.find(o => Math.abs(o.x - x) < 46 && Math.abs(o.y - y) < 12); if (s) s.names.push(gLabel(p.g)); else spots.push({ x, y, r, names: [gLabel(p.g)] }); });
  spots.forEach(s => s.names.forEach((n, i) => { g += txt(s.x.toFixed(1), (s.y - s.r - 3 - (s.names.length - 1 - i) * 12).toFixed(1), esc(n), s.x > W - 60 ? 'end' : s.x < 60 ? 'start' : 'middle', 'var(--ink)'); }));
  const table = '<div class="tablewrap"><table class="t"><thead><tr><th>' + T('Grupo') + '</th><th style="text-align:right">' + T('Series y fuerza') + '</th></tr></thead><tbody>' + d.sort((a, b) => b.sets - a.sets).map(p => '<tr><td>' + esc(gLabel(p.g)) + '<br><span class="muted small">' + T('ejercicios comparados: {n}', { n: p.k }) + '</span></td><td class="m">' + sgn(p.x, 0) + ' % / ' + sgn(p.y, 1) + ' %</td></tr>').join('') + '</tbody></table></div>';
  return fold('matrix', T('Volumen frente a rendimiento'), '<div class="chart">' + g + '</svg></div>' + table + '<p class="muted small">' + T('Últimas 4 semanas frente a las 4 anteriores. Que dos cosas cambien a la vez no significa que una cause la otra: mira también descanso, esfuerzo y cambios de ejercicio.') + '</p>');
}
