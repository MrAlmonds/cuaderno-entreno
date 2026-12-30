'use strict';
/* Actividad fuera del gimnasio: caminatas, bici, carrera u otra cosa. Se guarda aparte de las sesiones,
   así que no cuenta en series, volumen, récords ni racha.
   S.activities: [{ id, date, ts, t, min?, km?, name? }] */
const MV_TYPES = { walk: 'Caminar', bike: 'Bici', run: 'Correr', other: 'Otra' };
/* A partir de estos minutos, en un día de descanso se ofrece usar el objetivo de día activo. No cambia solo. */
const MV_ACTIVE_MIN = 30;

function mvClean(x) {
  if (!x || typeof x.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return null;
  const o = { id: String(x.id || x.date + '-' + uid()), date: x.date, ts: +x.ts || parseD(x.date).getTime(), t: Object.hasOwn(MV_TYPES, x.t) ? x.t : 'other' };
  const min = Math.round(+x.min), km = Math.round(+x.km * 100) / 100, name = String(x.name || '').trim().slice(0, 40);
  if (min > 0 && min <= 1440) o.min = min;
  if (km > 0 && km <= 1000) o.km = km;
  if (name) o.name = name;
  return o;
}
function mvList() { return Array.isArray(S.activities) ? S.activities : (S.activities = []); }
function mvOn(date) { return mvList().filter(a => a.date === date).sort((a, b) => a.ts - b.ts); }
function mvMinutes(date) { return mvOn(date).reduce((n, a) => n + (a.min || 0), 0); }

function mvDur(min) { const h = Math.floor(min / 60), m = min % 60; return h ? h + ' h' + (m ? ' ' + m + ' min' : '') : m + ' min'; }
function mvNums(min, km) { return [min ? mvDur(min) : '', km ? fmt(km, 2) + ' km' : ''].filter(Boolean).join(', '); }
function mvTitle(a) { return a.name ? T(MV_TYPES[a.t]) + ', ' + a.name : T(MV_TYPES[a.t]); }
function mvTotals(list) { return mvNums(list.reduce((n, a) => n + (a.min || 0), 0), list.reduce((n, a) => n + (a.km || 0), 0)); }

function mvWeekTotals(list) { const k = kcSum(list); return [mvTotals(list), k ? kcTxt(k) : ''].filter(Boolean).join(', '); }

/* Lo que más repites (mismo tipo, nombre, tiempo y distancia), para apuntarlo de un toque. */
function mvHabits(max) {
  const m = new Map();
  mvList().forEach(a => {
    const k = [a.t, norm(a.name), a.min || '', a.km || ''].join('|'), h = m.get(k) || { n: 0, ts: 0 };
    h.n++; if (a.ts >= h.ts) { h.ts = a.ts; h.a = a; }
    m.set(k, h);
  });
  return [...m.values()].sort((x, y) => y.n - x.n || y.ts - x.ts).slice(0, max).map(h => h.a);
}
/* Debajo de tiempo y distancia: el gasto, o por qué no se puede calcular. */
function mvKcal(a) {
  const r = kcActivity(a);
  const t = r.kcal != null ? kcTxt(r.kcal) : r.why === 'min' ? T('sin tiempo, sin kcal') : r.why === 'type' ? T('sin estimación') : '';
  return t ? '<small>' + t + '</small>' : '';
}
function mvRow(a, withDate) {
  return '<li><button class="mvrow" data-act="mvedit" data-id="' + esc(a.id) + '" aria-label="' + T('Editar') + ': ' + esc(mvTitle(a)) + '"><span><b>' + esc(mvTitle(a)) + '</b>' + (withDate ? '<small>' + esc(flong(a.date)) + '</small>' : '') + '</span><em>' + esc(mvNums(a.min, a.km)) + mvKcal(a) + '</em></button></li>';
}

/* Tarjeta de Hoy. */
function mvCard(t) {
  const now = mvOn(t), mon = monday(t), week = mvList().filter(a => a.date >= mon && a.date <= t), habits = mvHabits(3), kc = kcSum(week), tot = [mvTotals(week), kc ? kcTxt(kc) : ''].filter(Boolean).join(', ');
  let h = '<section class="card mvcard"><div class="row between"><h2 class="eyebrow">' + T('Caminatas y bici') + '</h2>' + (tot ? '<span class="small muted mvtot">' + T('Semana: {v}', { v: tot }) + '</span>' : '') + '</div>';
  if (now.length) h += '<div><p class="small muted">' + T('Hoy') + '</p><ul class="mvlist">' + now.map(a => mvRow(a)).join('') + '</ul></div>';
  else if (!habits.length) h += '<p class="small muted">' + T('Apunta un paseo o el trayecto en bici, con tiempo, distancia o sin nada más.') + '</p>';
  if (now.some(a => kcActivity(a).why === 'weight')) h += '<p class="small muted">' + T(KC_WHY.weight) + '</p>';
  if (week.length) h += '<button class="link mvhow" data-act="mvkcal">' + T('Cómo se calculan las kcal') + '</button>';
  if (habits.length) h += '<div><p class="small muted">' + T('Repetir hoy con un toque') + '</p><div class="mvquick">' + habits.map(a => '<button class="mvchip" data-act="mvquick" data-id="' + esc(a.id) + '"><b>+ ' + esc(mvTitle(a)) + '</b>' + (a.min || a.km ? '<small>' + esc(mvNums(a.min, a.km)) + '</small>' : '') + '</button>').join('') + '</div></div>';
  if (S.settings.nutrition && !S.dayTypes[t] && dayType(t) === 'rest' && mvMinutes(t) >= MV_ACTIVE_MIN)
    h += '<div class="row between"><span class="small muted">' + T('Hoy te has movido {v}.', { v: mvDur(mvMinutes(t)) }) + '</span><button class="link" data-act="daytype" data-v="bike">' + T('Usar objetivo {n}, {k} kcal', { n: esc(tLabel('bike')), k: fmt(S.settings.targets.bike.kcal, 0) }) + '</button></div>';
  return h + '<button class="btn ghost" data-act="mvnew">' + T('Apuntar actividad') + '</button></section>';
}

/* Historial: todo lo apuntado, por semanas. */
function mvHistory() {
  const all = mvList().slice().sort((a, b) => a.date === b.date ? b.ts - a.ts : a.date < b.date ? 1 : -1);
  if (!all.length) return '';
  const lim = ui.mvlim || 20; let h = '', wk = '';
  all.slice(0, lim).forEach(a => {
    const m = monday(a.date);
    if (m !== wk) { if (wk) h += '</ul>'; wk = m; h += '<div class="row between mvweek"><b class="small">' + T('Semana del {d}', { d: fdate(m) }) + '</b><span class="small muted">' + esc(mvWeekTotals(all.filter(x => monday(x.date) === m))) + '</span></div><ul class="mvlist">'; }
    h += mvRow(a, true);
  });
  h += '</ul>';
  if (all.length > lim) h += '<button class="btn ghost small" data-act="mvmore">' + T('Ver más') + '</button>';
  return fold('mv', T('Caminatas y bici'), h, all.length);
}
/* Lo de un día concreto, al tocarlo en el calendario. */
function mvDay(date) {
  const l = mvOn(date);
  return l.length ? '<section class="card"><h2 class="eyebrow">' + T('Caminatas y bici') + '</h2><ul class="mvlist">' + l.map(a => mvRow(a)).join('') + '</ul></section>' : '';
}

/* Hoja para apuntar o corregir. */
function mvOpen(a) {
  ui.sheet = { mode: 'mv', id: a ? a.id : null, t: a ? a.t : (mvHabits(1)[0] || { t: 'walk' }).t, date: a ? a.date : today(), min: a && a.min ? String(a.min) : '', km: a && a.km ? fmtIn(a.km) : '', name: a && a.name || '' };
  renderSheet();
}
function mvSheet() {
  const sh = ui.sheet, names = [...new Set(mvList().filter(a => a.t === sh.t && a.name).map(a => a.name))].slice(-8);
  const field = (k, label, extra) => '<label class="fld" for="mv-' + k + '">' + label + '<input id="mv-' + k + '" data-mv="' + k + '" value="' + esc(sh[k]) + '" autocomplete="off" ' + extra + '></label>';
  return '<div class="sheet-bg" data-act="sheetclose"></div><div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="sht"><div class="sheet-h"><h2 id="sht">' + (sh.id ? T('Editar actividad') : T('Apuntar actividad')) + '</h2><button class="x" data-act="sheetclose" aria-label="' + T('Cerrar') + '">×</button></div>' +
    '<div class="seg" role="radiogroup" aria-label="' + T('Tipo de actividad') + '">' + Object.keys(MV_TYPES).map(k => '<button role="radio" aria-checked="' + (k === sh.t) + '" data-act="mvtype" data-v="' + k + '">' + T(MV_TYPES[k]) + '</button>').join('') + '</div>' +
    '<div class="mvgrid">' + field('min', T('Minutos'), 'inputmode="numeric"') + field('km', T('Distancia (km)'), 'inputmode="decimal"') + '</div>' +
    field('name', T('Nombre (opcional)'), 'maxlength="40" list="mvnames" placeholder="' + T('Por ejemplo, al trabajo') + '"') + '<datalist id="mvnames">' + names.map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>' +
    field('date', T('Fecha'), 'type="date" max="' + today() + '"') +
    '<p class="small muted">' + T('Tiempo y distancia son opcionales.') + '</p>' +
    '<button class="btn" data-act="mvsave">' + T('Guardar') + '</button>' + (sh.id ? '<button class="link danger-t" data-act="mvdel">' + T('Borrar') + '</button>' : '') + '</div>';
}
function mvAdd(a) { mvList().push(a); flush(); render(); }
function mvRemove(id) { S.activities = mvList().filter(a => a.id !== id); flush(); render(); }
function mvSave() {
  const sh = ui.sheet; if (!sh || sh.mode !== 'mv') return;
  const min = sh.min.trim() ? num(sh.min) : null, km = sh.km.trim() ? num(sh.km) : null;
  if (sh.min.trim() && !(min >= 1 && min <= 1440)) { toast(T('Revisa los minutos')); return; }
  if (sh.km.trim() && !(km > 0 && km <= 1000)) { toast(T('Revisa la distancia')); return; }
  const date = sh.date && sh.date <= today() ? sh.date : today(), old = mvList().find(a => a.id === sh.id);
  const a = mvClean({ id: old ? old.id : date + '-' + uid(), date, ts: old ? old.ts : Date.now(), t: sh.t, min, km, name: sh.name });
  closeSheet();
  if (old) S.activities = mvList().filter(x => x !== old);
  mvAdd(a); toast(T('Actividad guardada'));
}
function mvAct(a, b) {
  const found = () => mvList().find(x => x.id === b.dataset.id);
  if (a === 'mvkcal') { ui.sheet = { mode: 'kcal' }; renderSheet(); }
  else if (a === 'mvnew') mvOpen();
  else if (a === 'mvedit') { const x = found(); if (x) mvOpen(x); }
  else if (a === 'mvtype') { ui.sheet.t = b.dataset.v; renderSheet(); }
  else if (a === 'mvsave') mvSave();
  else if (a === 'mvmore') { ui.mvlim = (ui.mvlim || 20) + 20; render(); }
  else if (a === 'mvquick') {
    const x = found(); if (!x) return;
    const n = mvClean(Object.assign({}, x, { id: today() + '-' + uid(), date: today(), ts: Date.now() }));
    mvAdd(n); toast(T('Apuntado: {v}', { v: mvTitle(n) }), { label: T('Deshacer'), fn: () => mvRemove(n.id) });
  } else if (a === 'mvdel') {
    const x = mvList().find(y => y.id === ui.sheet.id); closeSheet(); if (!x) return;
    mvRemove(x.id); toast(T('Actividad borrada'), { label: T('Deshacer'), fn: () => mvAdd(x) });
  }
}
