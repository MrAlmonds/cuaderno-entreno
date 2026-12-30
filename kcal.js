'use strict';
/* Calorías gastadas, aproximadas e informativas: no cambian ningún objetivo ni se guardan.
   kcal = (MET - 1) × kg × horas, es decir, lo gastado de más respecto a estar en reposo.
   MET: Compendio de Actividades Físicas para adultos, 2024 (pacompendium.com;
   Herrmann y otros, J Sport Health Sci 2024;13:6-12). Entre paréntesis, el código de cada valor. */

/* Tramos por ritmo: [desde km/h, MET]. El Compendio los da en millas por hora. */
const KC_PACE = {
  /* 17151, 17152, 17170, 17190, 17200, 17220, 17230, 17231 */
  walk: { max: 9, met: 3.5 /* 17160, sin distancia */, steps: [[0, 2.3], [3.2, 2.8], [4, 3], [4.5, 3.8], [5.6, 4.8], [6.4, 5.5], [7.2, 7], [8, 8.5]] },
  /* 01010, 01020, 01030, 01040, 01050, 01060 */
  bike: { max: 50, met: 6.8 /* 01011, al trabajo a tu ritmo */, steps: [[0, 4], [16, 6.8], [19.3, 8], [22.5, 10], [25.7, 12], [32.2, 16.8]] },
  /* 12026, 12028, 12029, 12030, 12045, 12050, 12060, 12070, 12080, 12090, 12100, 12110, 12120, 12130, 12132 */
  run: { max: 25, met: 7.5 /* 12020, sin distancia */, steps: [[0, 3.3], [6.4, 6.5], [6.9, 7.8], [8, 8.5], [8.85, 9], [9.65, 9.3], [10.6, 10.5], [11.25, 11], [12, 11.8], [12.9, 12], [13.8, 12.5], [14.5, 13], [15, 14.8], [17.7, 16.8], [19.3, 18.5]] }
};
const KC_LIFT = 3.5; /* 02054: pesas, varios ejercicios, 8 a 15 repeticiones */
const KC_HIIT = 7; /* 02210: intervalos, esfuerzo moderado */
/* Cardio del catálogo que se apunta en minutos: ritmo (si hay km) o un MET fijo. */
const KC_CARDIO = { run: 'run', 'treadmill-run': 'run', 'brisk-walk': 'walk', cycling: 'bike', 'stationary-bike': 6.8 /* 01200 */, 'spin-class': 9 /* 01270 */,
  elliptical: 5 /* 02048 */, 'row-steady': 5 /* 02071 */, 'stair-steady': 9.3 /* 02065 */, hiking: 5.3 /* 17082 */ };

/* Si se escribe un ritmo imposible (una errata), se usa el valor sin distancia. */
function kcPaceMet(t, min, km) {
  const p = KC_PACE[t], v = km > 0 && min > 0 ? km / (min / 60) : 0;
  if (!(v > 0) || v > p.max) return p.met;
  return p.steps.reduce((m, s) => v >= s[0] ? s[1] : m, p.steps[0][1]);
}
/* El peso apuntado más cercano: el último hasta ese día o, si no hay, el primero posterior. */
function kcWeight(date) {
  const ws = S.metrics.filter(m => m.weight > 0).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0));
  const before = ws.filter(m => m.date <= date);
  const m = before.length ? before[before.length - 1] : ws[0];
  return m ? m.weight : null;
}
const kcNet = (met, kg, min) => (met - 1) * kg * min / 60;
function kcTxt(k) { return '≈ ' + fmt(Math.max(10, Math.round(k / 10) * 10), 0) + ' kcal'; }

/* { kcal } o { why: 'weight' | 'min' | 'type' | 'short' } */
function kcActivity(a) {
  if (!Object.hasOwn(KC_PACE, a.t)) return { why: 'type' };
  if (!a.min) return { why: 'min' };
  const kg = kcWeight(a.date); if (!kg) return { why: 'weight' };
  return { kcal: kcNet(kcPaceMet(a.t, a.min, a.km), kg, a.min) };
}
function kcSession(s) {
  if (!s.dur) return { why: 'min' };
  /* una sesión apuntada a posteriori guarda un cronómetro de pocos minutos: no vale como duración */
  if (s.dur < nSets(s) * 0.75) return { why: 'short' };
  const kg = kcWeight(s.date); if (!kg) return { why: 'weight' };
  let kcal = 0, used = 0, other = 0;
  s.ex.forEach(e => {
    const c = Object.hasOwn(KC_CARDIO, e.n) && exType(e.n) === 'dist' ? KC_CARDIO[e.n] : null;
    if (!c) { other += work(e.sets).length; return; }
    work(e.sets).forEach(z => {
      const min = Math.min(z.r || 0, s.dur - used); if (!(min > 0)) return;
      used += min; kcal += kcNet(typeof c === 'number' ? c : kcPaceMet(c, z.r, z.w), kg, min);
    });
  });
  /* el resto del tiempo: pesas o, si toda la sesión es de cardio, intervalos */
  if (other || !used) {
    const hiit = s.ex.length && s.ex.every(e => groupOf(e.n) === 'cardio');
    kcal += kcNet(hiit ? KC_HIIT : KC_LIFT, kg, s.dur - used);
  }
  return { kcal };
}
/* Suma de lo que se puede calcular. */
function kcSum(list) { return list.reduce((n, a) => n + (kcActivity(a).kcal || 0), 0); }

const KC_WHY = { weight: 'Sin tu peso no se calcula. Apúntalo en Peso y medidas.', min: 'Sin duración no se calcula.', type: 'No hay estimación para «Otra».', short: 'La duración guardada es muy corta para las series hechas, así que no se calcula.' };
function kcSessionHtml(s) {
  if (!s) return '';
  const r = kcSession(s);
  return '<p class="kcline">' + (r.kcal != null ? T('Gasto aproximado: {k}', { k: '<b>' + kcTxt(r.kcal) + '</b>' }) : T(KC_WHY[r.why])) + ' <button class="link" data-act="mvkcal">' + T('Cómo se calcula') + '</button></p>';
}
function kcSheet() {
  return '<div class="sheet-bg" data-act="sheetclose"></div><div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="sht"><div class="sheet-h"><h2 id="sht">' + T('Cómo se calcula') + '</h2><button class="x" data-act="sheetclose" aria-label="' + T('Cerrar') + '">×</button></div>' +
    '<p>' + T('Es lo que gastas de más respecto a estar en reposo, a partir de tu peso, la duración y el tipo de actividad. En caminar, bici y correr también cuenta el ritmo si apuntas la distancia.') + '</p>' +
    '<p>' + T('Es una aproximación. Sin pulsómetro el margen es amplio, sobre todo con las pesas: no sabe cuánto descansas, las cuestas, el viento ni si la bici es eléctrica.') + '</p>' +
    '<p>' + T('Es solo informativo: no se suma a tu objetivo de calorías.') + '</p>' +
    '<p class="small muted">' + T('Valores del Compendio de Actividades Físicas para adultos, edición de 2024.') + ' <a href="https://pacompendium.com" target="_blank" rel="noopener">pacompendium.com</a></p></div>';
}
