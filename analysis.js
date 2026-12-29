'use strict';
/* Cuaderno de entreno: estadística del rendimiento (tendencia por ejercicio, estados e índice de fuerza).
   Solo cálculos, sin HTML. Los parámetros discutibles están todos en ANA. */
const ANA = {
  window: 56,        /* días de la tendencia y del estado */
  minN: 5,           /* sesiones mínimas en la ventana para opinar */
  minSpan: 21,       /* días mínimos entre la primera y la última */
  z: 1.645,          /* intervalo del 90 % */
  stallN: 6, stallSpan: 42,
  mrc: 0.25,         /* cambio mínimo relevante, % por semana */
  inactive: 28,      /* días sin registros para darlo por inactivo */
  skip: 1,           /* sesiones de familiarización que no cuentan en el índice */
  base: 3,           /* sesiones para la referencia y para la mediana móvil */
  fresh: 42,         /* días tras los que un registro deja de ser actual */
  secondary: 0.5     /* cuánto cuenta una serie para un músculo que solo ayuda */
};
function median(a) { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

/* Pendiente de Theil-Sen (mediana de las pendientes entre pares) sobre log(y), con el intervalo de Sen.
   Resiste días sueltos muy buenos o muy malos. Devuelve % por semana. */
function senTrend(pts) {
  if (pts.length < 3 || pts.some(p => !(p.y > 0))) return null;
  const x = pts.map(p => daysBetween(pts[0].d, p.d)), y = pts.map(p => Math.log(p.y)), sl = [], n = pts.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (x[j] !== x[i]) sl.push((y[j] - y[i]) / (x[j] - x[i]));
  if (!sl.length) return null;
  sl.sort((a, b) => a - b);
  const N = sl.length, C = ANA.z * Math.sqrt(n * (n - 1) * (2 * n + 5) / 18);
  const at = r => sl[Math.max(0, Math.min(N - 1, r))];
  const b = median(sl), bl = at(Math.floor((N - C) / 2)), bh = at(Math.ceil((N + C) / 2));
  const mx = median(x), my = median(y.map((v, i) => v - b * x[i])) + b * mx;
  const pw = s => (Math.exp(7 * s) - 1) * 100;
  /* valor de la recta, y del abanico de pendientes, en una fecha */
  const line = (d, s) => Math.exp(my + (s == null ? b : s) * (daysBetween(pts[0].d, d) - mx));
  return { rate: pw(b), lo: pw(bl), hi: pw(bh), n, span: x[n - 1] - x[0], line, band: d => { const a = line(d, bl), c = line(d, bh); return { d, lo: Math.min(a, c), hi: Math.max(a, c) }; } };
}
/* Sesiones de la ventana que termina en el último registro. */
function recentPts(pts) { if (!pts.length) return []; const lim = addDays(pts[pts.length - 1].d, -ANA.window); return pts.filter(p => p.d >= lim); }
function exTrend(se) {
  const r = recentPts(se.pts.filter(p => !p.deload)), t = r.length >= ANA.minN ? senTrend(r) : null;
  return t && t.span >= ANA.minSpan ? Object.assign(t, { from: r[0].d, to: r[r.length - 1].d }) : null;
}
function exStatus(se) {
  const p = se.pts; if (!p.length) return { k: 'new', cls: 'fl', l: 'Pocos datos' };
  if (daysBetween(p[p.length - 1].d, today()) > ANA.inactive) return { k: 'off', cls: 'fl', l: 'Inactivo' };
  const tr = exTrend(se); if (!tr) return { k: 'new', cls: 'fl', l: 'Pocos datos' };
  const rel = tr.rate;
  if (tr.lo > 0) return { k: 'up', cls: 'up', l: 'Subiendo', rel };
  if (tr.hi < 0) return { k: 'down', cls: 'dn', l: 'Bajando', rel };
  const lp = [...p].reverse().find(x => x.pr), since = daysBetween((lp || p[0]).d, p[p.length - 1].d);
  if (tr.n >= ANA.stallN && tr.span >= ANA.stallSpan && rel < ANA.mrc && since >= ANA.stallSpan) return { k: 'stall', cls: 'nf', l: 'Sin avanzar', rel, since };
  return { k: 'flat', cls: 'fl', l: 'Estable', rel };
}

/* Valor actual de un ejercicio en cada registro a partir de la referencia: mediana de sus últimas sesiones.
   El primer valor es la referencia (mediana de las sesiones siguientes a la familiarización). */
function levels(pts) {
  const u = pts.slice(ANA.skip), out = [];
  for (let i = ANA.base - 1; i < u.length; i++) {
    const lim = addDays(u[i].d, -ANA.fresh), win = u.slice(i - ANA.base + 1, i + 1).filter(p => p.d >= lim);
    out.push({ d: u[i].d, l: median(win.map(p => Math.log(p.y))) });
  }
  return out;
}
/* Índice encadenado, base 100: cada semana avanza con la media geométrica de los cambios de los ejercicios con datos recientes.
   Añadir o dejar un ejercicio no produce saltos. */
function strengthIndex() {
  const lifts = liftList().filter(se => se.t === 'w');
  const act = lifts.filter(se => se.pts[se.pts.length - 1].d >= addDays(today(), -ANA.fresh));
  const ls = lifts.map(se => levels(se.pts.filter(p => !p.deload))).filter(l => l.length);
  const res = { pts: [], used: act.filter(se => levels(se.pts.filter(p => !p.deload)).length).length, total: act.length, need: ANA.skip + ANA.base };
  if (!ls.length) return res;
  const start = monday(ls.reduce((a, l) => l[0].d < a ? l[0].d : a, ls[0][0].d)), end = monday(today()), prev = [];
  let log = 0;
  for (let w = start; w <= end; w = addDays(w, 7)) {
    const we = addDays(w, 6), lim = addDays(we, -ANA.fresh); let sum = 0, c = 0, seen = 0;
    ls.forEach((l, i) => {
      let v = null; for (const p of l) { if (p.d > we) break; v = p; }
      if (!v || v.d < lim) return;
      seen++;
      if (prev[i] != null) { sum += v.l - prev[i]; c++; }
      prev[i] = v.l;
    });
    if (c) log += sum / c;
    if (seen) res.pts.push({ d: w, y: Math.round(Math.exp(log) * 1000) / 10 });
  }
  return res;
}
