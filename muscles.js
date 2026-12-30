'use strict';
/* Cuaderno de entreno: mapa muscular y matriz de volumen frente a rendimiento por grupo. */

/* Series por músculo: los principales cuentan 1 y los que ayudan ANA.secondary.
   De un ejercicio propio solo se sabe el grupo, así que cuenta en los músculos grandes de ese grupo. */
const GROUP_MAIN = { chest: ['chest'], back: ['lats', 'upperback'], shoulders: ['shoulders'], biceps: ['biceps'], triceps: ['triceps'], quads: ['quads'], hamstrings: ['hamstrings'], glutes: ['glutes'], calves: ['calves'], core: ['abs'] };
function exMuscles(n) {
  const w = {}, x = exInfo(n);
  if (x && !x.custom) { x.m.forEach(m => w[m] = 1); x.s.forEach(m => { if (!w[m]) w[m] = ANA.secondary; }); }
  else (GROUP_MAIN[groupOf(n)] || []).forEach(m => w[m] = 1);
  return w;
}
function muscleWork(from, to) {
  const out = {};
  S.sessions.forEach(s => { if (s.date < from || s.date > to) return; s.ex.forEach(e => {
    const n = work(e.sets).length; if (!n) return;
    const mw = exMuscles(e.n);
    Object.keys(mw).forEach(m => { if (m === 'cond') return; const o = out[m] || (out[m] = { sets: 0, days: new Set(), ex: {} }); o.sets += n * mw[m]; o.days.add(s.date); o.ex[e.n] = (o.ex[e.n] || 0) + n * mw[m]; });
  }); });
  return out;
}

/* Figura anatómica de frente y de espalda (los trazos están en bodymap.js). */
const MUSCLE_AREAS = [
  ['Pecho y hombros', ['chest', 'shoulders', 'reardelts', 'rotators']],
  ['Espalda', ['traps', 'upperback', 'lats', 'lowback']],
  ['Brazos', ['biceps', 'triceps', 'forearms']],
  ['Abdomen y cadera', ['abs', 'obliques', 'hipflex']],
  ['Piernas y glúteos', ['quads', 'hamstrings', 'glutes', 'gmed', 'adductors', 'calves', 'tibialis']]
];
const LEVEL_MIX = [0, 22, 42, 66, 100];
function levelFill(l) { return l ? 'color-mix(in srgb,var(--map) ' + LEVEL_MIX[l] + '%,var(--muscle))' : 'var(--muscle)'; }
/* side: 'front' o 'back'. level(m) da la intensidad de 0 a 4; sel marca un músculo; tap permite tocarlo. */
function bodySvg(side, level, o) {
  const fig = BODYMAP[S.settings.figure === 'f' ? 'f' : 'm'], d = fig[side];
  const path = (m, dd, extra) => '<path d="' + dd + '" style="fill:' + levelFill(level(m)) + '"' + (o.tap ? ' data-act="mus" data-v="' + m + '"' : '') + (extra || '') + '/>';
  let parts = '', sel = '';
  Object.keys(d.parts).forEach(k => {
    const dd = d.parts[k];
    if (k === '_') parts += '<path d="' + dd + '" class="bm-n"/>';
    else if (k === 'traps*') { /* el trapecio visto por detrás se parte en dos: arriba trapecio, abajo espalda alta */
      [['traps', 'u', 0, fig.split], ['upperback', 'l', fig.split, 2000]].forEach(([m, id, y0, y1]) => {
        const clip = 'bm' + o.uid + id;
        parts += '<clipPath id="' + clip + '"><rect x="0" y="' + y0 + '" width="2000" height="' + (y1 - y0) + '"/></clipPath>' + path(m, dd, ' clip-path="url(#' + clip + ')"');
        /* el borde no pinta el corte: se añade una raya por ahí, recortada con la forma del trapecio */
        if (o.sel === m) sel += '<path class="bm-sel" d="' + dd + '" clip-path="url(#' + clip + ')"/><clipPath id="' + clip + 's"><path d="' + dd + '"/></clipPath><line class="bm-sel" x1="0" x2="2000" y1="' + fig.split + '" y2="' + fig.split + '" clip-path="url(#' + clip + 's)"/>';
      });
    } else { parts += path(k, dd); if (o.sel === k) sel += '<path class="bm-sel" d="' + dd + '"/>'; }
  });
  return '<svg class="bm" viewBox="' + d.vb + '"' + (o.label ? ' role="img" aria-label="' + o.label + '"' : ' aria-hidden="true"') + '><path d="' + d.line + '" class="bm-line"/>' + parts + sel + '</svg>';
}

const MAP_LAYERS = [['sets', 'Series'], ['freq', 'Días'], ['last', 'Último']];
const MAP_LEGEND = { sets: ['Sin series', 'Menos de 5', '5 a 10', '10 a 20', 'Más de 20'], freq: ['Ninguno', 'Menos de 1', '1 a 2', '2 a 3', '3 o más'], last: ['Más de 2 semanas', '8 a 14 días', '5 a 7 días', '3 o 4 días', '0 a 2 días'] };
const MAP_NOTE = { sets: 'Series por semana de cada músculo. Los que ayudan cuentan media serie.', freq: 'Días por semana en que trabajas cada músculo.', last: 'Días desde la última vez que trabajaste cada músculo.' };
function muscleData() {
  const t = today(), wk = effWeeks(), now = muscleWork(addDays(t, -7 * wk + 1), t), ever = muscleWork('0000', t);
  const last = m => ever[m] ? daysBetween([...ever[m].days].sort().pop(), t) : null;
  const value = m => ui.mlayer === 'sets' ? (now[m] ? now[m].sets / wk : 0) : ui.mlayer === 'freq' ? (now[m] ? now[m].days.size / wk : 0) : last(m);
  const level = m => {
    const v = value(m);
    if (ui.mlayer === 'last') return v == null || v > 14 ? 0 : v <= 2 ? 4 : v <= 4 ? 3 : v <= 7 ? 2 : 1;
    if (v <= 0) return 0;
    return ui.mlayer === 'sets' ? (v < 5 ? 1 : v < 10 ? 2 : v <= 20 ? 3 : 4) : (v < 1 ? 1 : v < 2 ? 2 : v < 3 ? 3 : 4);
  };
  return { wk, now, last, value, level };
}
function muscleValueText(m, d) {
  const v = d.value(m);
  if (ui.mlayer === 'last') return v == null ? T('Nunca') : v === 0 ? T('Hoy') : v === 1 ? T('Ayer') : T('Hace {d} días', { d: v });
  return fmt(v, 1);
}
function muscleMapHtml() {
  if (!S.sessions.length) return '';
  if (!MAP_LAYERS.some(l => l[0] === ui.mlayer)) ui.mlayer = 'sets';
  if (ui.mmus && !MUSCLES[ui.mmus]) ui.mmus = null;
  const d = muscleData(), opt = { tap: true, sel: ui.mmus, uid: 'map' };
  const seg = (cls, label, act, cur, opts) => '<div class="' + cls + '" role="radiogroup" aria-label="' + T(label) + '">' + opts.map(([k, l]) => '<button role="radio" aria-checked="' + (cur === k) + '" data-act="' + act + '" data-v="' + k + '">' + T(l) + '</button>').join('') + '</div>';
  let h = seg('seg small', 'Capa', 'mlayer', ui.mlayer, MAP_LAYERS);
  h += '<div class="bmpair">' + [['front', 'Delante', 'Cuerpo de frente'], ['back', 'Detrás', 'Cuerpo de espalda']].map(([side, cap, label]) => '<figure>' + bodySvg(side, d.level, Object.assign({ label: T(label) }, opt)) + '<figcaption>' + T(cap) + '</figcaption></figure>').join('') + '</div>';
  h += '<ul class="bmkey">' + MAP_LEGEND[ui.mlayer].map((l, i) => '<li><i style="background:' + levelFill(i) + '"></i>' + T(l) + '</li>').join('') + '</ul>';
  h += '<p class="muted small">' + T(MAP_NOTE[ui.mlayer]) + '</p>';
  const m = ui.mmus;
  if (m) {
    const o = d.now[m], l = d.last(m);
    h += '<div class="bmdetail" aria-live="polite"><h3>' + esc(mLabel(m)) + '</h3><p class="small muted">' + (o ? T('{s} series y {d} días por semana.', { s: fmt(o.sets / d.wk, 1), d: fmt(o.days.size / d.wk, 1) }) : T('No hay series en este periodo.')) + (l != null ? ' ' + T('Última vez hace {d} días.', { d: l }) : '') + '</p>';
    if (o) h += '<div class="tablewrap"><table class="t"><tbody>' + Object.keys(o.ex).sort((a, b) => o.ex[b] - o.ex[a]).map(n => '<tr><td>' + esc(exName(n)) + '</td><td class="m">' + plural(fmt(o.ex[n] / d.wk, 1), 'serie', 'series') + '</td></tr>').join('') + '</tbody></table></div>';
    h += '</div>';
  } else h += '<p class="small">' + T('Toca un músculo para ver con qué ejercicios lo trabajas.') + '</p>';
  /* lista completa: la barra va a la misma escala en todos los músculos */
  const top = ui.mlayer === 'last' ? 14 : Math.max(ui.mlayer === 'sets' ? 20 : 3, ...Object.keys(MUSCLES).filter(k => k !== 'cond').map(k => d.value(k)));
  const width = k => { const v = d.value(k); if (ui.mlayer === 'last') return v == null ? 0 : Math.max(4, 100 - v / top * 100); return v / top * 100; };
  h += MUSCLE_AREAS.map(([area, list]) => '<div class="bmarea"><h3>' + T(area) + '</h3>' + list.map(k => '<button class="bmrow" aria-pressed="' + (m === k) + '" data-act="mus" data-v="' + k + '" data-row="1"><span>' + esc(mLabel(k)) + '</span><i><b style="width:' + width(k).toFixed(0) + '%;background:' + levelFill(d.level(k)) + '"></b></i><em>' + muscleValueText(k, d) + '</em></button>').join('') + '</div>').join('');
  h += '<div class="bmfig"><span class="small muted">' + T('Figura') + '</span>' + seg('seg small', 'Figura', 'mfig', S.settings.figure === 'f' ? 'f' : 'm', [['m', 'Hombre'], ['f', 'Mujer']]) + '</div>';
  return '<section class="card" id="mmap"><h2 class="eyebrow">' + T('Mapa muscular') + '</h2>' + h + '</section>';
}

/* Vista rápida en Hoy: qué has trabajado en los últimos 7 días. Lleva al mapa completo. */
function muscleMini(t) {
  const now = muscleWork(addDays(t, -6), t);
  const level = m => { const v = now[m] ? now[m].sets : 0; return !v ? 0 : v < 5 ? 1 : v < 10 ? 2 : v <= 20 ? 3 : 4; };
  const top = Object.keys(now).sort((a, b) => now[b].sets - now[a].sets).slice(0, 3);
  return '<button class="musmini" data-act="gomap">' + bodySvg('front', level, { uid: 'mf' }) + bodySvg('back', level, { uid: 'mb' }) + '<span><b>' + T('Mapa muscular') + '</b><small>' + (top.length ? T('Lo más trabajado: {m}', { m: top.map(m => mLabel(m).toLowerCase()).join(', ') }) : T('Sin series en los últimos 7 días')) + '</small></span></button>';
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
  d.forEach(p => { const x = X(p.x), y = Y(p.y); g += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + Math.min(14, 3 + Math.sqrt(p.sets)).toFixed(1) + '" fill="var(--map)" opacity=".75"/>' + txt(x.toFixed(1), (y - Math.min(14, 3 + Math.sqrt(p.sets)) - 3).toFixed(1), '', 'middle'); });
  /* los grupos que caen en el mismo sitio comparten etiqueta */
  const spots = [];
  d.forEach(p => { const x = X(p.x), y = Y(p.y), r = Math.min(14, 3 + Math.sqrt(p.sets)), s = spots.find(o => Math.abs(o.x - x) < 46 && Math.abs(o.y - y) < 12); if (s) s.names.push(gLabel(p.g)); else spots.push({ x, y, r, names: [gLabel(p.g)] }); });
  spots.forEach(s => s.names.forEach((n, i) => { g += txt(s.x.toFixed(1), (s.y - s.r - 3 - (s.names.length - 1 - i) * 12).toFixed(1), esc(n), s.x > W - 60 ? 'end' : s.x < 60 ? 'start' : 'middle', 'var(--ink)'); }));
  const table = '<div class="tablewrap"><table class="t"><thead><tr><th>' + T('Grupo') + '</th><th style="text-align:right">' + T('Series y fuerza') + '</th></tr></thead><tbody>' + d.sort((a, b) => b.sets - a.sets).map(p => '<tr><td>' + esc(gLabel(p.g)) + '<br><span class="muted small">' + T('ejercicios comparados: {n}', { n: p.k }) + '</span></td><td class="m">' + sgn(p.x, 0) + ' % / ' + sgn(p.y, 1) + ' %</td></tr>').join('') + '</tbody></table></div>';
  return fold('matrix', T('Volumen frente a rendimiento'), '<div class="chart">' + g + '</svg></div>' + table + '<p class="muted small">' + T('Últimas 4 semanas frente a las 4 anteriores. Que dos cosas cambien a la vez no significa que una cause la otra: mira también descanso, esfuerzo y cambios de ejercicio.') + '</p>');
}
