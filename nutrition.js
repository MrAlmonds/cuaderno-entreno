'use strict';
/* Registro de comidas. Los valores son siempre por 100 g (o 100 ml) y cada apunte guarda una copia,
   así que no cambian aunque cambie la fuente. Un dato que la fuente no da es null, nunca cero.
   Fuentes: tabla CIQUAL (foods.js), platos por receta (dishes.js), Open Food Facts (envasados) y lo que escribas
   de la etiqueta. */
const MEALS = [['breakfast', 'Desayuno'], ['lunch', 'Comida'], ['dinner', 'Cena'], ['snack', 'Entre horas']];
const NUTR = ['kcal', 'p', 'c', 'f', 'fib', 'sug', 'sat', 'salt'];
const SRC_L = { ciqual: 'Tabla CIQUAL (Anses)', off: 'Open Food Facts', own: 'Escrito por ti', recipe: 'Estimación por receta tipo', planeat: 'Estimación por receta PLAN\'EAT', mine: 'Plato tuyo' };
const OFF = 'https://world.openfoodfacts.org', OFF_SEARCH = 'https://search.openfoodfacts.org';

/* ---------- datos ---------- */
const isDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
/* Solo entra lo que tiene la forma esperada: sirve para lo guardado, lo importado y lo que llega de fuera. */
function cleanItem(x) {
  if (!x || typeof x !== 'object' || !x.name || !x.per || typeof x.per !== 'object') return null;
  const per = {};
  NUTR.forEach(k => { const v = x.per[k]; per[k] = v != null && v !== '' && isFinite(+v) && +v >= 0 && +v <= (k === 'kcal' ? 950 : 100) ? Math.round(+v * 100) / 100 : null; });
  const o = { name: String(x.name).slice(0, 120), per, src: SRC_L[x.src] ? x.src : 'own' };
  if (x.brand) o.brand = String(x.brand).slice(0, 60);
  if (x.ref) o.ref = String(x.ref).slice(0, 20);
  if (+x.unit > 0 && +x.unit <= 2000) o.unit = +x.unit;
  return o;
}
function cleanEntry(x) {
  const o = cleanItem(x); if (!o || !isDay(x.date) || !(+x.g > 0 && +x.g <= 5000)) return null;
  return Object.assign(o, { id: String(x.id || uid()), date: x.date, meal: MEALS.some(m => m[0] === x.meal) ? x.meal : 'snack', g: +x.g, ts: +x.ts || Date.now() });
}
function cleanSaved(x) {
  if (!x || !x.name || !Array.isArray(x.items)) return null;
  const items = x.items.map(i => { const o = cleanItem(i); return o && +i.g > 0 ? Object.assign(o, { g: +i.g }) : null; }).filter(Boolean);
  return items.length ? { id: String(x.id || uid()), name: String(x.name).slice(0, 60), items } : null;
}
/* Un plato tuyo: ingredientes con sus gramos para todo lo cocinado, y cuántas raciones salen. */
function cleanDish(x) {
  const o = cleanSaved(x); if (!o) return null;
  return Object.assign(o, { serves: +x.serves >= 1 && +x.serves <= 50 ? +x.serves : 1 });
}
function cleanFood(f) {
  const o = freshFood(); if (!f || typeof f !== 'object') return o;
  o.log = (Array.isArray(f.log) ? f.log : []).map(cleanEntry).filter(Boolean);
  o.own = (Array.isArray(f.own) ? f.own : []).map(x => { const i = cleanItem(x); return i && Object.assign(i, { id: String(x.id || uid()) }); }).filter(Boolean);
  o.meals = (Array.isArray(f.meals) ? f.meals : []).map(cleanSaved).filter(Boolean);
  o.dishes = (Array.isArray(f.dishes) ? f.dishes : []).map(cleanDish).filter(Boolean);
  Object.keys(f.done || {}).forEach(d => { if (isDay(d) && f.done[d]) o.done[d] = true; });
  return o;
}
/* Importar suma lo que falte; devuelve cuántos apuntes son nuevos. */
function mergeFood(inc) {
  const src = cleanFood(inc); S.food = S.food || freshFood(); let n = 0;
  ['log', 'own', 'meals', 'dishes'].forEach(k => { const ids = new Set(S.food[k].map(x => x.id)); src[k].forEach(x => { if (!ids.has(x.id)) { S.food[k].push(x); ids.add(x.id); if (k === 'log') n++; } }); });
  Object.assign(S.food.done, src.done);
  return n;
}
const part = (e, k) => e.per[k] == null ? null : e.per[k] * e.g / 100;
/* Suma de un grupo de apuntes. `missing` marca los totales a los que les falta algún dato. */
function totals(list) {
  const t = { missing: {} };
  NUTR.forEach(k => { t[k] = 0; list.forEach(e => { const v = part(e, k); if (v == null) t.missing[k] = true; else t[k] += v; }); });
  return t;
}
const dayLog = d => S.food.log.filter(e => e.date === d);

/* ---------- alimentos disponibles ---------- */
let ciqualCache = null;
function ciqual() {
  if (ciqualCache && ciqualCache.lang === LANG) return ciqualCache.list;
  const list = (typeof FOODS === 'undefined' ? [] : FOODS).map(r => {
    const per = {}; NUTR.forEach((k, i) => { per[k] = r[3 + i]; });
    const o = { name: LANG === 'en' ? r[2] : r[1], ref: String(r[0]), src: 'ciqual', per };
    if (r[11]) o.unit = r[11];
    return o;
  });
  ciqualCache = { lang: LANG, list };
  return list;
}
const foodKey = x => x.src + '|' + (x.ref || norm(x.name));
/* Lo ya apuntado, lo último primero, con los gramos de la última vez. */
function recentFoods() {
  const seen = new Map();
  S.food.log.slice().sort((a, b) => b.ts - a.ts).forEach(e => { const k = foodKey(e); if (!seen.has(k)) seen.set(k, Object.assign({}, e, { last: e.g })); });
  return [...seen.values()];
}
function searchFoods(q) {
  const words = norm(q).split(/\s+/).filter(Boolean); if (!words.length) return recentFoods().slice(0, 25);
  const hit = x => { const s = norm(x.name + ' ' + (x.brand || '')); return words.every(w => s.includes(w)); };
  const out = new Map();
  [recentFoods(), S.food.own, ciqual()].forEach(l => l.filter(hit).forEach(x => { const k = foodKey(x); if (!out.has(k)) out.set(k, x); }));
  return [...out.values()].slice(0, 40);
}

/* ---------- platos: cada uno es una receta por ración, y sus valores salen de los ingredientes ---------- */
const OILS = /^(aceite|mantequilla|butter|(olive|sunflower|sesame|rapeseed) oil|oil)\b/i;
const dishName = d => LANG === 'en' ? d[2] : d[1];
const ingPer = r => { const per = {}; NUTR.forEach((k, j) => { per[k] = r[2 + j]; }); return per; };
const gramsOf = v => num(v) > 0 ? num(v) : 0;
/* Un plato listo para elegir ración: ingredientes y gramos de UNA ración. Sirve para los de la lista y los tuyos. */
function listDish(n) {
  const d = DISHES[n], items = [], base = [];
  d[4].forEach((x, i) => { if (i % 2) base.push(x); else items.push({ name: DISH_ING[x][LANG === 'en' ? 1 : 0], per: ingPer(DISH_ING[x]), src: 'ciqual' }); });
  return { name: dishName(d), label: T(CUISINES[d[0]]) + ', ' + T(d[3] ? 'receta de la base PLAN\'EAT' : 'receta tipo'), src: d[3] ? 'planeat' : 'recipe', items, base };
}
function myDish(m) {
  return { id: m.id, name: m.name, label: T('Plato tuyo'), src: 'mine', items: m.items, base: m.items.map(i => Math.round(i.g / m.serves * 10) / 10) };
}
const withChoice = x => Object.assign(x, { portion: 1, oil: 1, open: false, grams: x.base.slice() });
const oilGrams = (x, oil) => x.base.map((g, i) => Math.round(g * (OILS.test(x.items[i].name) ? oil : 1) * 10) / 10);
/* Mezcla: valores por 100 g y peso de una ración. Si falta un dato en un ingrediente que pesa, el total es null. */
function dishItem(x, grams) {
  const rows = grams.map((g, i) => ({ g: gramsOf(g), per: x.items[i].per })), w = rows.reduce((a, r) => a + r.g, 0); if (!w) return null;
  const per = {};
  NUTR.forEach(k => { per[k] = rows.some(r => r.per[k] == null && r.g > w * 0.05) ? null : Math.min(k === 'kcal' ? 950 : 100, Math.round(rows.reduce((a, r) => a + (r.per[k] || 0) * r.g, 0) / w * 100) / 100); });
  return { name: x.name, src: x.src, unit: Math.round(w), per };
}
/* Todas las palabras en el nombre (en cualquiera de los dos idiomas) o en la cocina; primero los que empiezan así. */
function searchDishes(q) {
  const words = norm(q).split(/\s+/).filter(Boolean); if (!words.length || typeof DISHES === 'undefined') return [];
  const out = [];
  DISHES.forEach((d, i) => { const s = norm(d[1] + ' ' + d[2] + ' ' + CUISINES[d[0]] + ' ' + T(CUISINES[d[0]])); if (words.every(w => s.includes(w))) out.push([norm(dishName(d)).startsWith(words[0]) ? 0 : 1, i]); });
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[1]);
}
const rowKcal = x => { const i = dishItem(x, x.base); return !i || i.per.kcal == null ? '?' : fmt(i.per.kcal * i.unit / 100, 0); };
function dishRow(i) {
  const x = listDish(i);
  return '<button class="frow" data-act="fooddish" data-v="' + i + '"><span><b>' + esc(x.name) + '</b><small>' + esc(T(CUISINES[DISHES[i][0]])) + '</small></span><em>' + rowKcal(x) + ' kcal</em></button>';
}
function myDishRow(m) {
  return '<div class="fsaved"><button class="frow" data-act="foodmine" data-id="' + esc(m.id) + '"><span><b>' + esc(m.name) + '</b><small>' + esc(m.items.map(i => i.name).join(', ')) + '</small></span><em>' + rowKcal(myDish(m)) + ' kcal</em></button><button class="link" data-act="foodbuild" data-id="' + esc(m.id) + '">' + T('Cambiar') + '</button></div>';
}

/* ---------- Open Food Facts: solo sale el texto buscado o el código ---------- */
function fromOff(p) {
  if (!p) return null;
  const n = p.nutriments || {}, v = k => n[k + '_100g'] != null ? +n[k + '_100g'] : null;
  let kcal = v('energy-kcal'); if (kcal == null) { const kj = v('energy-kj') != null ? v('energy-kj') : v('energy'); if (kj != null) kcal = Math.round(kj / 4.184); }
  const name = p['product_name_' + LANG] || p.product_name || p.product_name_es || p.product_name_en;
  if (!name) return null;
  const brand = String((Array.isArray(p.brands) ? p.brands[0] : String(p.brands || '').split(',')[0]) || '').replace(/^[a-z]{2}:/, '');
  return cleanItem({ name, brand: brand && brand.trim(), ref: p.code, src: 'off', unit: p.serving_quantity,
    per: { kcal, p: v('proteins'), c: v('carbohydrates'), f: v('fat'), fib: v('fiber'), sug: v('sugars'), sat: v('saturated-fat'), salt: v('salt') } });
}
const OFF_FIELDS = 'code,product_name,product_name_es,product_name_en,brands,nutriments,serving_quantity';
async function getJson(url) {
  const c = typeof AbortController !== 'undefined' ? new AbortController() : null, t = c && setTimeout(() => c.abort(), 12000);
  try {
    const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: c ? c.signal : undefined });
    if (r.status === 404) return { status: 0 };
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { if (t) clearTimeout(t); }
}
async function offProduct(code) {
  const j = await getJson(OFF + '/api/v2/product/' + encodeURIComponent(code) + '.json?fields=' + OFF_FIELDS);
  return j && j.product ? fromOff(Object.assign({ code }, j.product)) : null;
}
async function offSearch(q) {
  let list;
  try { list = (await getJson(OFF_SEARCH + '/search?page_size=25&langs=' + LANG + ',en&fields=' + OFF_FIELDS + '&q=' + encodeURIComponent(q))).hits; }
  catch (e) { list = null; }
  if (!Array.isArray(list)) list = (await getJson(OFF + '/cgi/search.pl?search_simple=1&action=process&json=1&page_size=25&fields=' + OFF_FIELDS + '&search_terms=' + encodeURIComponent(q))).products || [];
  return list.map(fromOff).filter(x => x && x.per.kcal != null);
}
/* Dígito de control de EAN-8, UPC-A y EAN-13: evita buscar un código mal leído o mal escrito. */
function validCode(c) {
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  const d = c.split('').map(Number), check = d.pop();
  return (10 - d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0) % 10) % 10 === check;
}

/* ---------- Hoy ---------- */
function kcalBar(v, goal) { return '<div class="fbar' + (v > goal * 1.05 ? ' over' : '') + '" aria-hidden="true"><i style="width:' + Math.min(100, goal ? v / goal * 100 : 0) + '%"></i></div>'; }
function macroProgress(tot, tg) {
  return '<div class="macros">' + [['Proteína', 'p', 'var(--m1)'], ['Carbohidratos', 'c', 'var(--m2)'], ['Grasa', 'f', 'var(--m3)']].map(m =>
    '<div class="macro" style="--mc:' + m[2] + '"><b>' + fmt(tot[m[1]], 0) + ' g</b><span>' + T(m[0]) + '</span><small>' + T('de {g} g', { g: fmt(tg[m[1]], 0) }) + '</small></div>').join('') + '</div>';
}
function nutriCard(t) {
  const tg = S.settings.targets[dayType(t)], tot = totals(dayLog(t));
  return '<section class="card"><div class="row between"><div class="eyebrow">' + T('Nutrición de hoy') + '</div><span class="small muted">' + esc(tLabel(dayType(t))) + '</span></div>' +
    '<div class="kcal fk"><b>' + fmt(tot.kcal, 0) + '</b><span>' + T('de {g} kcal', { g: fmt(tg.kcal, 0) }) + '</span></div>' + kcalBar(tot.kcal, tg.kcal) + macroProgress(tot, tg) +
    '<div class="row"><button class="btn" data-act="foodadd" data-d="' + t + '">' + T('Añadir comida') + '</button><button class="btn ghost" data-act="foodday" data-d="' + t + '">' + T('Ver el día') + '</button></div></section>';
}

/* ---------- pantalla de un día ---------- */
function vFoodDay() {
  const t = today(), d = ui.fday && ui.fday <= t ? ui.fday : t, type = dayType(d), tg = S.settings.targets[type], list = dayLog(d), tot = totals(list);
  const left = tg.kcal - tot.kcal;
  let h = '<button class="back" data-act="foodback">‹ ' + T('Hoy') + '</button>';
  h += '<div class="fdnav"><button class="btn ghost small" data-act="foodmove" data-v="-1" aria-label="' + T('Día anterior') + '">‹</button><b>' + (d === t ? T('Hoy') : esc(flong(d))) + '</b><button class="btn ghost small" data-act="foodmove" data-v="1" aria-label="' + T('Día siguiente') + '"' + (d === t ? ' disabled' : '') + '>›</button></div>';
  h += '<section class="card"><div class="seg" role="radiogroup" aria-label="' + T('Tipo de día') + '">' + ['train', 'bike', 'rest'].map(k => '<button role="radio" aria-checked="' + (k === type) + '" data-act="foodtype" data-v="' + k + '">' + esc(tLabel(k)) + '</button>').join('') + '</div>' +
    '<div class="kcal fk"><b>' + fmt(tot.kcal, 0) + '</b><span>' + T('de {g} kcal', { g: fmt(tg.kcal, 0) }) + '</span></div>' + kcalBar(tot.kcal, tg.kcal) +
    '<p class="small muted">' + (left >= 0 ? T('Te quedan {n} kcal', { n: fmt(left, 0) }) : T('{n} kcal por encima del objetivo', { n: fmt(-left, 0) })) + '</p>' + macroProgress(tot, tg) +
    (list.length ? '<p class="small muted">' + T('Fibra {a} g, azúcares {b} g, grasa saturada {c} g, sal {d} g', { a: fmt(tot.fib, 0), b: fmt(tot.sug, 0), c: fmt(tot.sat, 0), d: fmt(tot.salt, 1) }) + '</p>' : '') +
    (NUTR.some(k => tot.missing[k]) ? '<p class="small muted">' + T('A algún alimento le faltan datos en su fuente, así que esos totales son un mínimo.') + '</p>' : '') +
    '<p class="muted small">' + T(TIPS[type]) + '</p></section>';
  MEALS.forEach(([k, l]) => {
    const items = list.filter(e => e.meal === k).sort((a, b) => a.ts - b.ts), sum = totals(items);
    h += '<section class="card meal"><div class="row between"><h2 class="eyebrow">' + T(l) + '</h2><span class="small muted">' + (items.length ? fmt(sum.kcal, 0) + ' kcal' : '') + '</span></div>' +
      items.map(e => '<button class="frow" data-act="foodedit" data-id="' + esc(e.id) + '"><span><b>' + esc(e.name) + '</b><small>' + fmt(e.g, 0) + ' g' + (e.brand ? ', ' + esc(e.brand) : '') + ', ' + esc(T(SRC_L[e.src])) + '</small></span><em>' + (e.per.kcal == null ? '?' : fmt(part(e, 'kcal'), 0)) + ' kcal</em></button>').join('') +
      '<div class="row between"><button class="link" data-act="foodadd" data-d="' + d + '" data-v="' + k + '">+ ' + T('Añadir') + '</button>' + (items.length > 1 ? '<button class="link" data-act="foodsavemeal" data-v="' + k + '">' + T('Guardar para repetir') + '</button>' : '') + '</div></section>';
  });
  h += '<section class="card"><label class="row" for="fdone"><input type="checkbox" id="fdone" data-d="' + d + '"' + (S.food.done[d] ? ' checked' : '') + '> ' + T('He apuntado todo lo de este día') + '</label><p class="small muted">' + T('Solo los días completos cuentan para comparar con tu peso.') + '</p></section>';
  h += trendCard(d);
  h += '<p class="small muted fsrc">' + T('Fuentes: tabla de composición Ciqual de Anses (Licence Ouverte) para alimentos frescos y cocinados, y Open Food Facts (ODbL) para envasados, que rellena su comunidad. Los platos son recetas estimadas; algunas son de la base PLAN\'EAT (CC BY 4.0), adaptadas a los ingredientes de Ciqual. Comprueba la etiqueta cuando puedas.') + '</p>';
  view.innerHTML = h;
}
/* Con varias semanas de comidas completas y de peso se puede estimar el mantenimiento real. 7700 kcal por kg. */
function energyTrend(end) {
  const from = addDays(end, -27), days = Object.keys(S.food.done).filter(d => d >= from && d <= end && dayLog(d).length);
  const ws = S.metrics.filter(m => m.weight != null && m.date >= from && m.date <= end);
  const span = ws.length ? (parseD(ws.reduce((a, m) => m.date > a ? m.date : a, from)) - parseD(ws.reduce((a, m) => m.date < a ? m.date : a, end))) / 86400000 : 0;
  if (days.length < 10 || ws.length < 5 || span < 14) return { ready: false, days: days.length, weights: ws.length };
  const xs = ws.map(m => (parseD(m.date) - parseD(from)) / 86400000), mx = xs.reduce((a, x) => a + x, 0) / xs.length, my = ws.reduce((a, m) => a + m.weight, 0) / ws.length;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ws[i].weight - my), 0) / xs.reduce((a, x) => a + (x - mx) * (x - mx), 0);
  const avg = days.reduce((a, d) => a + totals(dayLog(d)).kcal, 0) / days.length;
  return { ready: true, days: days.length, avg: Math.round(avg), week: slope * 7, maint: Math.round((avg - slope * 7700) / 50) * 50 };
}
function trendCard(d) {
  const r = energyTrend(d);
  const body = r.ready
    ? '<p>' + T('En las últimas 4 semanas has comido {a} kcal de media en {n} días completos, y tu peso cambia {w} kg por semana.', { a: fmt(r.avg, 0), n: r.days, w: (r.week > 0 ? '+' : '') + fmt(r.week, 2) }) + '</p><p><b>' + T('Tu mantenimiento rondaría las {m} kcal.', { m: fmt(r.maint, 0) }) + '</b></p><p class="small muted">' + T('Es una estimación: el agua mueve el peso y ninguna etiqueta es exacta. Sirve más cuantas más semanas lleves. Las calorías de la actividad ya van dentro, no las sumes.') + '</p>'
    : '<p class="small muted">' + T('Cuando tengas 10 días completos y 5 pesajes repartidos en dos semanas, aquí verás cuánto gastas de verdad. Días completos: {n}. Pesajes: {w}.', { n: r.days, w: r.weights }) + '</p>';
  return '<section class="card"><div class="eyebrow">' + T('Comida y peso') + '</div>' + body + '</section>';
}

/* ---------- hoja para añadir ---------- */
function mealNow() { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h >= 13 && h < 17 ? 'lunch' : h >= 20 || h < 4 ? 'dinner' : 'snack'; }
function openFood(o) { ui.sheet = Object.assign({ mode: 'food', step: 'find', q: '', date: today(), meal: mealNow(), online: null }, o); renderSheet(); const c = $('.sheet-card'); if (c) c.scrollTop = 0; syncNav(); }
function foodStep(step, o) { foodStopScan(); Object.assign(ui.sheet, o || {}, { step }); renderSheet(); $('.sheet-card').scrollTop = 0; }
const mealSelect = cur => '<label class="fld" for="fmeal">' + T('Momento') + sel('fmeal', MEALS.map(([k, l]) => [k, T(l)]), cur) + '</label>';
function foodSheet(el) {
  const sh = ui.sheet;
  const title = { find: 'Añadir comida', dish: 'Ración', build: ui.sheet.step === 'build' && ui.sheet.draft.id ? 'Cambiar plato' : 'Crear un plato', amount: sh.id ? 'Cambiar' : 'Cantidad', new: 'Alimento de la etiqueta', scan: 'Escanear código', savemeal: 'Guardar para repetir' }[sh.step];
  const body = { find: foodFind, dish: foodDish, build: foodBuild, amount: foodAmount, new: foodNew, scan: foodScanView, savemeal: foodSaveMeal }[sh.step]();
  el.innerHTML = '<div class="sheet-bg" data-act="sheetclose"></div><div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="sht"><div class="sheet-h"><h2 id="sht">' + T(title) + '</h2><button class="x" data-act="sheetclose" aria-label="' + T('Cerrar') + '">×</button></div>' + body + '</div>';
  if (sh.step === 'find') foodList();
  if (sh.step === 'amount') foodPreview();
  if (sh.step === 'dish') dishPreview();
  if (sh.step === 'build') { buildList(); buildPreview(); }
}
function foodFind() {
  const sh = ui.sheet;
  return mealSelect(sh.meal) + '<input type="search" id="fq" value="' + esc(sh.q) + '" placeholder="' + T('Buscar plato, alimento o marca') + '" aria-label="' + T('Buscar plato, alimento o marca') + '" autocomplete="off">' +
    '<div class="row"><button class="btn ghost small" data-act="foodbuild">' + T('Crear un plato') + '</button><button class="btn ghost small" data-act="foodscan">' + T('Escanear código') + '</button><button class="btn ghost small" data-act="foodnew">' + T('Crear desde la etiqueta') + '</button></div><div class="sheet-list" id="flist"></div>';
}
const perLine = x => (x.per.kcal == null ? T('Sin dato de calorías') : T('{k} kcal por 100 g', { k: fmt(x.per.kcal, 0) })) + (x.brand ? ', ' + esc(x.brand) : '') + ', ' + esc(T(SRC_L[x.src]));
const pickRow = (x, i, list) => '<button class="frow" data-act="foodpick" data-v="' + list + '" data-i="' + i + '"><span><b>' + esc(x.name) + '</b><small>' + perLine(x) + '</small></span></button>';
function foodList() {
  const sh = ui.sheet, box = $('#flist'); if (!box) return;
  const dishes = searchDishes(sh.q), words = norm(sh.q).split(/\s+/).filter(Boolean);
  const mine = S.food.dishes.filter(m => words.every(w => norm(m.name).includes(w)));
  // lo ya comido sale en «Recientes»; al buscar, los platos tienen su propia lista
  sh.local = searchFoods(sh.q).filter(x => x.src !== 'mine' && (!sh.q || (x.src !== 'recipe' && x.src !== 'planeat')));
  let h = '';
  const saved = S.food.meals.filter(m => !sh.q || norm(m.name).includes(norm(sh.q)));
  if (saved.length) h += '<h3 class="fh">' + T('Comidas guardadas') + '</h3>' + saved.map(m => '<div class="fsaved"><button class="frow" data-act="foodusemeal" data-id="' + esc(m.id) + '"><span><b>' + esc(m.name) + '</b><small>' + esc(m.items.map(i => i.name).join(', ')) + '</small></span><em>' + fmt(totals(m.items).kcal, 0) + ' kcal</em></button><button class="x" data-act="fooddelmeal" data-id="' + esc(m.id) + '" aria-label="' + T('Borrar la comida guardada') + '">×</button></div>').join('');
  if (mine.length) h += '<h3 class="fh">' + T('Mis platos') + '</h3>' + mine.map(myDishRow).join('');
  if (dishes.length) h += '<h3 class="fh">' + T('Platos') + '</h3>' + dishes.slice(0, sh.more ? 400 : 8).map(dishRow).join('') + (!sh.more && dishes.length > 8 ? '<button class="link" data-act="fooddishmore">' + T('Ver los {n} platos', { n: dishes.length }) + '</button>' : '');
  if (sh.local.length) h += '<h3 class="fh">' + (sh.q ? T('Alimentos') : T('Recientes')) + '</h3>' + sh.local.map((x, i) => pickRow(x, i, 'local')).join('');
  else if (!sh.q) h += '<p class="small muted">' + T('Escribe para buscar un plato o un alimento. Lo que apuntes aparecerá aquí la próxima vez.') + '</p>';
  if (!sh.q && typeof DISHES !== 'undefined') {
    if (sh.cuisine == null) h += '<h3 class="fh">' + T('Platos por cocina') + '</h3><div class="chips2">' + CUISINES.map((c, i) => '<button class="btn ghost small" data-act="foodcuisine" data-v="' + i + '">' + esc(T(c)) + '</button>').join('') + '</div>';
    else h = '<button class="link" data-act="foodcuisine">‹ ' + T('Todas las cocinas') + '</button><h3 class="fh">' + esc(T(CUISINES[sh.cuisine])) + '</h3>' + DISHES.map((d, i) => d[0] === sh.cuisine ? [dishName(d), i] : null).filter(Boolean).sort((a, b) => a[0].localeCompare(b[0], LANG)).map(x => dishRow(x[1])).join('');
  }
  if (sh.q.trim().length > 2) {
    const o = sh.online;
    if (!o || o.q !== sh.q) h += '<button class="btn ghost block" data-act="foodonline">' + T('Buscar en productos envasados') + '</button>';
    else if (o.loading) h += '<p class="small muted" role="status">' + T('Buscando en Open Food Facts…') + '</p>';
    else if (o.error) h += '<p class="small" role="status">' + T('No se ha podido buscar. Comprueba la conexión e inténtalo en un momento.') + '</p><button class="btn ghost block" data-act="foodonline">' + T('Reintentar') + '</button>';
    else h += '<h3 class="fh">' + T('Envasados') + '</h3>' + (o.list.length ? o.list.map((x, i) => pickRow(x, i, 'online')).join('') : '<p class="small muted">' + T('Sin resultados. Puedes crearlo desde la etiqueta.') + '</p>');
  }
  box.innerHTML = h;
}
const PORTIONS = [[0.5, 'Media'], [0.75, 'Pequeña'], [1, 'Normal'], [1.35, 'Grande'], [2, 'Doble']];
const OIL_LEVELS = [[0.5, 'Poco'], [1, 'Normal'], [1.8, 'Mucho']];
const choice = (act, list, cur) => '<div class="seg small" role="radiogroup">' + list.map(([v, l]) => '<button role="radio" aria-checked="' + (v === cur) + '" data-act="' + act + '" data-v="' + v + '">' + T(l) + '</button>').join('') + '</div>';
function foodDish() {
  const x = ui.sheet.dish, oily = x.items.some((i, n) => OILS.test(i.name) && x.base[n] > 0);
  return '<p><b>' + esc(x.name) + '</b><br><span class="small muted">' + esc(x.label) + '</span></p>' +
    '<h3 class="fh">' + T('Ración') + '</h3>' + choice('fooddp', PORTIONS, x.portion) +
    (oily ? '<h3 class="fh">' + T('Aceite o mantequilla') + '</h3>' + choice('fooddo', OIL_LEVELS, x.oil) : '') +
    '<div id="fprev" aria-live="polite"></div>' +
    '<details class="recipe"' + (x.open ? ' open' : '') + '><summary class="small">' + T('Ver y cambiar la receta') + '</summary><p class="small muted">' + T('Gramos en crudo para una ración normal. Cambia lo que no coincida con lo que has comido.') + '</p>' +
    x.grams.map((g, i) => '<label class="ing" for="fi' + i + '"><span>' + esc(x.items[i].name) + '</span><input id="fi' + i + '" data-di="' + i + '" inputmode="decimal" autocomplete="off" value="' + esc(fmtIn(num(g))) + '"><span>g</span></label>').join('') + '</details>' +
    mealSelect(ui.sheet.meal) +
    '<p class="small muted">' + T('Es una estimación: cada casa y cada restaurante cocina distinto.') + '</p>' +
    '<div class="row"><button class="btn" data-act="fooddishsave">' + T('Añadir') + '</button><button class="btn ghost" data-act="foodfind">' + T('Volver') + '</button></div>' +
    (x.src === 'mine' ? '<button class="link" data-act="foodbuild" data-id="' + esc(x.id) + '">' + T('Cambiar plato') + '</button>' : '<button class="link" data-act="foodcopydish">' + T('Guardar como plato mío y cambiarlo') + '</button>');
}
function dishPreview() {
  const x = ui.sheet.dish, box = $('#fprev'); if (!box) return;
  const item = dishItem(x, x.grams);
  if (!item) { box.innerHTML = ''; return; }
  const e = { g: item.unit * x.portion, per: item.per }, v = k => item.per[k] == null ? '?' : fmt(part(e, k), 0);
  box.innerHTML = '<div class="kcal fk"><b>' + v('kcal') + '</b><span>kcal</span></div><p class="small muted">' + T('Proteína {p} g, carbohidratos {c} g, grasa {f} g', { p: v('p'), c: v('c'), f: v('f') }) + '</p>';
}

/* ---------- crear un plato ---------- */
/* El borrador vive en ui: si se cierra la hoja sin querer, al volver sigue ahí. */
const emptyDraft = name => ({ id: null, name: name || '', serves: 1, items: [] });
function openBuild(draft) { foodStep('build', { draft, iq: '', id: null }); }
function foodBuild() {
  const d = ui.sheet.draft;
  return '<label class="fld" for="fbn">' + T('Nombre del plato') + '<input id="fbn" maxlength="60" autocomplete="off" value="' + esc(d.name) + '"></label>' +
    '<h3 class="fh">' + T('Ingredientes') + '</h3><p class="small muted">' + T('Apunta todo lo que lleva lo que has cocinado, también el aceite.') + '</p><div class="recipe">' +
    d.items.map((x, i) => '<div class="ing own"><label for="fb' + i + '">' + esc(x.name) + '</label><input id="fb' + i + '" data-bg="' + i + '" inputmode="decimal" autocomplete="off" value="' + esc(typeof x.g === 'number' ? fmtIn(x.g) : x.g) + '"><span>g</span><button class="x" data-act="foodbuilddel" data-i="' + i + '" aria-label="' + T('Quitar {n}', { n: esc(x.name) }) + '">×</button></div>').join('') + '</div>' +
    '<input type="search" id="fiq" value="' + esc(ui.sheet.iq) + '" placeholder="' + T('Añadir ingrediente') + '" aria-label="' + T('Añadir ingrediente') + '" autocomplete="off"><div class="sheet-list" id="filist"></div>' +
    '<label class="fld" for="fbs">' + T('Raciones que salen') + '<input id="fbs" inputmode="decimal" autocomplete="off" value="' + esc(typeof d.serves === 'number' ? fmtIn(d.serves) : d.serves) + '"></label>' +
    '<div id="fprev" aria-live="polite"></div>' +
    '<div class="row"><button class="btn" data-act="foodbuildsave">' + T('Guardar plato') + '</button><button class="btn ghost" data-act="foodfind">' + T('Volver') + '</button></div>' +
    (d.id ? '<button class="link" data-act="foodbuildremove">' + T('Borrar este plato') + '</button>' : '');
}
/* Ingredientes de cocina primero, luego el resto de alimentos (los tuyos, los recientes y la tabla). */
function searchIngredients(q) {
  const words = norm(q).split(/\s+/).filter(Boolean); if (!words.length) return [];
  const hit = x => words.every(w => norm(x.name).includes(w));
  const basic = (typeof DISH_ING === 'undefined' ? [] : DISH_ING).map(r => ({ name: r[LANG === 'en' ? 1 : 0], per: ingPer(r), src: 'ciqual' })).filter(hit)
    .sort((a, b) => !norm(a.name).startsWith(words[0]) - !norm(b.name).startsWith(words[0]));
  const seen = new Set();
  return basic.concat(searchFoods(q).filter(x => x.src !== 'recipe' && x.src !== 'planeat' && x.src !== 'mine')).filter(x => { const k = norm(x.name); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
}
function buildList() {
  const sh = ui.sheet, box = $('#filist'); if (!box) return;
  sh.found = searchIngredients(sh.iq);
  box.innerHTML = sh.found.map((x, i) => '<button class="frow" data-act="foodbuildadd" data-i="' + i + '"><span><b>' + esc(x.name) + '</b><small>' + perLine(x) + '</small></span></button>').join('') +
    (sh.iq.trim() && !sh.found.length ? '<p class="small muted">' + T('No está en la lista. Puedes crearlo antes desde su etiqueta.') + '</p>' : '');
}
const draftDish = d => cleanDish({ id: d.id || uid(), name: d.name.trim() || '?', serves: num(d.serves), items: d.items.map(x => Object.assign({}, x, { g: gramsOf(x.g) })) });
function buildPreview() {
  const d = ui.sheet.draft, box = $('#fprev'); if (!box) return;
  const m = draftDish(d), item = m && dishItem(myDish(m), myDish(m).base);
  if (!item) { box.innerHTML = ''; return; }
  const e = { g: item.unit, per: item.per }, v = k => item.per[k] == null ? '?' : fmt(part(e, k), 0);
  box.innerHTML = '<div class="kcal fk"><b>' + v('kcal') + '</b><span>' + T('kcal por ración') + '</span></div><p class="small muted">' + T('Proteína {p} g, carbohidratos {c} g, grasa {f} g', { p: v('p'), c: v('c'), f: v('f') }) + '</p>';
}

function foodAmount() {
  const sh = ui.sheet, x = sh.item;
  const quick = [...new Set([x.unit, sh.last, 100].filter(Boolean))];
  return '<p><b>' + esc(x.name) + '</b><br><span class="small muted">' + perLine(x) + '</span></p>' +
    '<label class="fld" for="fg">' + T('Cantidad (g o ml)') + '<input id="fg" inputmode="decimal" autocomplete="off" value="' + esc(fmtIn(sh.g)) + '"></label>' +
    '<div class="row">' + quick.map(g => '<button class="btn ghost small" data-act="foodg" data-v="' + g + '">' + fmt(g, 0) + ' g' + (g === x.unit ? ', ' + T('1 ración') : '') + '</button>').join('') + '</div>' +
    '<div id="fprev" aria-live="polite"></div>' + mealSelect(sh.meal) +
    '<div class="row"><button class="btn" data-act="foodsave">' + (sh.id ? T('Guardar') : T('Añadir')) + '</button>' + (sh.id ? '<button class="btn ghost" data-act="fooddel">' + T('Borrar') + '</button>' : '<button class="btn ghost" data-act="foodfind">' + T('Volver') + '</button>') + '</div>';
}
function foodPreview() {
  const sh = ui.sheet, box = $('#fprev'); if (!box) return;
  const g = num(sh.g) > 0 ? num(sh.g) : 0, e = { g, per: sh.item.per }, v = (k, d) => e.per[k] == null ? '?' : fmt(part(e, k), d);
  box.innerHTML = '<div class="kcal fk"><b>' + v('kcal', 0) + '</b><span>kcal</span></div><p class="small muted">' + T('Proteína {p} g, carbohidratos {c} g, grasa {f} g', { p: v('p', 1), c: v('c', 1), f: v('f', 1) }) + '</p>';
}
function foodNew() {
  const n = ui.sheet.form;
  const f = (k, l, mode) => '<label class="fld" for="fn-' + k + '">' + T(l) + '<input id="fn-' + k + '" data-fn="' + k + '" inputmode="' + (mode || 'decimal') + '" autocomplete="off" value="' + esc(n[k] || '') + '"></label>';
  return (ui.sheet.note ? '<p class="small" role="status">' + esc(ui.sheet.note) + '</p>' : '') + '<p class="small muted">' + T('Copia los valores por 100 g (o 100 ml) de la etiqueta. Deja vacío lo que no ponga.') + '</p>' +
    f('name', 'Nombre', 'text') + f('brand', 'Marca (opcional)', 'text') + '<div class="row2">' + f('kcal', 'Calorías (kcal)') + f('p', 'Proteína (g)') + f('c', 'Carbohidratos (g)') + f('f', 'Grasa (g)') + f('sat', 'Saturada (g)') + f('sug', 'Azúcares (g)') + f('fib', 'Fibra (g)') + f('salt', 'Sal (g)') + f('unit', 'Ración (g, opcional)') + f('ref', 'Código de barras', 'numeric') + '</div>' +
    '<div class="row"><button class="btn" data-act="foodcreate">' + T('Guardar alimento') + '</button><button class="btn ghost" data-act="foodfind">' + T('Volver') + '</button></div>';
}
function foodSaveMeal() {
  return '<label class="fld" for="fmn">' + T('Nombre de la comida') + '<input id="fmn" maxlength="60" autocomplete="off" placeholder="' + T('Desayuno de siempre') + '"></label><div class="row"><button class="btn" data-act="foodsavemealok">' + T('Guardar') + '</button></div>';
}
function foodPick(item, o) { foodStep('amount', Object.assign({ item, g: item.last || item.unit || 100, last: item.last, id: null }, o || {})); }

/* ---------- escáner ---------- */
let scan = null;
function foodStopScan() { if (!scan) return; scan.stop = true; if (scan.stream) scan.stream.getTracks().forEach(t => t.stop()); scan = null; }
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
/* Android trae lector propio (BarcodeDetector). Safari no, así que allí se carga ZXing, incluido en la app. */
let readerP = null;
function barcodeReader() {
  return readerP || (readerP = (async () => {
    if ('BarcodeDetector' in window) {
      try { const has = await window.BarcodeDetector.getSupportedFormats(); if (has.includes('ean_13')) { const d = new window.BarcodeDetector({ formats: FORMATS.filter(f => has.includes(f)) }); return async src => (await d.detect(src)).map(x => x.rawValue); } } catch (e) { /* se usa ZXing */ }
    }
    await new Promise((res, rej) => { if (window.ZXingWASM) return res(); const s = document.createElement('script'); s.src = 'vendor/zxing-reader.js'; s.onload = res; s.onerror = () => { s.remove(); rej(new Error('zxing')); }; document.head.appendChild(s); });
    await window.ZXingWASM.prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? 'vendor/zxing_reader.wasm' : pre + p }, fireImmediately: true });
    const cv = document.createElement('canvas');
    return async src => {
      const w = src.videoWidth || src.width, h = src.videoHeight || src.height; if (!w || !h) return [];
      const k = Math.min(1, 1600 / Math.max(w, h)); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(src, 0, 0, cv.width, cv.height);
      const res = await window.ZXingWASM.readBarcodes(cx.getImageData(0, 0, cv.width, cv.height), { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 });
      return res.map(x => x.text);
    };
  })().catch(e => { readerP = null; throw e; }));
}
function foodScanView() {
  const sh = ui.sheet;
  return '<div class="scanbox"' + (sh.nocam ? ' hidden' : '') + '><video id="fvideo" playsinline muted></video><i aria-hidden="true"></i></div>' +
    '<p class="small" role="status" id="fscanmsg">' + esc(sh.msg || T('Apunta al código de barras.')) + '</p>' +
    '<label class="btn ghost" for="fphoto">' + T('Leer desde una foto') + '<input type="file" id="fphoto" accept="image/*" capture="environment" hidden></label>' +
    '<label class="fld" for="fcode">' + T('O escribe los números del código') + '<input id="fcode" inputmode="numeric" autocomplete="off" value="' + esc(sh.code || '') + '"></label>' +
    '<div class="row"><button class="btn" data-act="foodcode">' + T('Buscar') + '</button><button class="btn ghost" data-act="foodfind">' + T('Volver') + '</button></div>';
}
const scanMsg = m => { if (ui.sheet) ui.sheet.msg = m; const el = $('#fscanmsg'); if (el) el.textContent = m; };
async function startScan() {
  foodStopScan();
  const me = scan = { stop: false, stream: null };
  try {
    me.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
  } catch (e) {
    if (me.stop) return;
    ui.sheet.nocam = true; const box = $('.scanbox'); if (box) box.hidden = true;
    scanMsg(T('No hay acceso a la cámara. Haz una foto o escribe el código.')); return;
  }
  const v = $('#fvideo');
  if (me.stop || !v) { me.stream.getTracks().forEach(t => t.stop()); return; }
  v.srcObject = me.stream; v.muted = true;
  let read;
  try { await v.play(); read = await barcodeReader(); } catch (e) { if (!me.stop) scanMsg(T('No se ha podido iniciar el lector. Escribe el código.')); return; }
  while (!me.stop) {
    try { const code = (await read(v)).find(validCode); if (code && !me.stop) { if (navigator.vibrate) navigator.vibrate(60); return lookupCode(code); } } catch (e) { /* fotograma ilegible */ }
    await new Promise(r => setTimeout(r, 250));
  }
}
async function scanPhoto(file) {
  scanMsg(T('Leyendo la foto…'));
  try {
    const read = await barcodeReader(), img = await createImageBitmap(file);
    const code = (await read(img)).find(validCode);
    if (code) return lookupCode(code);
    scanMsg(T('No se ve ningún código en la foto. Prueba más cerca y con luz, o escribe los números.'));
  } catch (e) { scanMsg(T('No se ha podido leer la foto. Escribe el código.')); }
}
async function lookupCode(code) {
  const sh = ui.sheet; if (!sh || sh.mode !== 'food') return;
  foodStopScan(); sh.code = code;
  const known = S.food.own.concat(recentFoods()).find(x => x.ref === code && x.src !== 'ciqual');
  if (known) return foodPick(known);
  scanMsg(T('Buscando {c}…', { c: code }));
  let item = null, failed = false;
  try { item = await offProduct(code); } catch (e) { failed = true; }
  if (ui.sheet !== sh || sh.step !== 'scan') return;
  if (item && item.per.kcal != null) return foodPick(item);
  if (failed) { scanMsg(T('Sin conexión con Open Food Facts. Inténtalo otra vez o créalo desde la etiqueta.')); return; }
  const form = { ref: code };
  if (item) { form.name = item.name; form.brand = item.brand || ''; NUTR.forEach(k => { if (item.per[k] != null) form[k] = fmtIn(item.per[k]); }); }
  foodStep('new', { form, note: item ? T('Open Food Facts tiene este producto sin calorías. Complétalo con la etiqueta.') : T('Este código no está en Open Food Facts. Créalo desde la etiqueta y la próxima vez saldrá solo.') });
}

/* ---------- acciones ---------- */
async function foodAct(a, b) {
  const sh = ui.sheet;
  switch (a) {
    case 'foodday': ui.tab = 'hoy'; ui.sub = 'comida'; ui.fday = b.dataset.d; render(); window.scrollTo(0, 0); break;
    case 'foodback': ui.sub = null; render(); window.scrollTo(0, 0); break;
    case 'foodmove': { const d = addDays(ui.fday || today(), +b.dataset.v); if (d <= today()) { ui.fday = d; render(); } break; }
    case 'foodtype': S.dayTypes[ui.fday || today()] = b.dataset.v; save(); render(); break;
    case 'foodadd': openFood(Object.assign({ date: b.dataset.d }, b.dataset.v ? { meal: b.dataset.v } : {})); break;
    case 'foodedit': { const e = S.food.log.find(x => x.id === b.dataset.id); if (e) openFood({ step: 'amount', id: e.id, item: e, g: e.g, meal: e.meal, date: e.date }); break; }
    case 'foodfind': foodStep('find', { id: null }); break;
    case 'foodpick': { const x = (b.dataset.v === 'online' ? sh.online.list : sh.local)[+b.dataset.i]; if (x) foodPick(x); break; }
    case 'foodcuisine': sh.cuisine = b.dataset.v != null ? +b.dataset.v : null; foodList(); $('#flist').scrollIntoView({ block: 'nearest' }); break;
    case 'fooddishmore': sh.more = true; foodList(); break;
    case 'fooddish': foodStep('dish', { dish: withChoice(listDish(+b.dataset.v)), id: null }); break;
    case 'foodmine': { const m = S.food.dishes.find(x => x.id === b.dataset.id); if (m) foodStep('dish', { dish: withChoice(myDish(m)), id: null }); break; }
    case 'foodbuild': {
      const m = b.dataset.id && S.food.dishes.find(x => x.id === b.dataset.id);
      openBuild(m ? { id: m.id, name: m.name, serves: m.serves, items: m.items.map(i => Object.assign({}, i)) } : ui.dishDraft || (ui.dishDraft = emptyDraft(sh.q))); break;
    }
    case 'foodcopydish': { const x = sh.dish; openBuild(ui.dishDraft = { id: null, name: x.name, serves: 1, items: x.items.map((i, n) => Object.assign({}, i, { g: gramsOf(x.grams[n]) })) }); break; }
    case 'foodbuildadd': {
      const x = sh.found[+b.dataset.i]; if (!x) return;
      const n = sh.draft.items.push(Object.assign({}, cleanItem(x), { g: '' })) - 1;
      sh.iq = ''; renderSheet(); $('#fb' + n).focus(); break;
    }
    case 'foodbuilddel': { sh.draft.items.splice(+b.dataset.i, 1); const c = $('.sheet-card'), top = c.scrollTop; renderSheet(); $('.sheet-card').scrollTop = top; break; }
    case 'foodbuildsave': {
      const d = sh.draft;
      if (!d.name.trim()) { toast(T('Ponle un nombre')); return; }
      if (!d.items.length || d.items.some(x => !gramsOf(x.g))) { toast(T('Pon los gramos de cada ingrediente')); return; }
      if (!(num(d.serves) >= 1 && num(d.serves) <= 50)) { toast(T('Las raciones van de 1 a 50')); return; }
      const m = draftDish(d); if (!m) return;
      const i = S.food.dishes.findIndex(x => x.id === m.id);
      if (i < 0) S.food.dishes.push(m); else S.food.dishes[i] = m;
      if (!d.id) ui.dishDraft = null;
      save(); toast(T('Plato guardado')); foodStep('dish', { dish: withChoice(myDish(m)) }); break;
    }
    case 'foodbuildremove': S.food.dishes = S.food.dishes.filter(x => x.id !== sh.draft.id); save(); toast(T('Borrado')); foodStep('find', {}); break;
    case 'fooddp': case 'fooddo': {
      const x = sh.dish, v = +b.dataset.v;
      if (a === 'fooddp') x.portion = v;
      else { oilGrams(x, v).forEach((g, i) => { if (OILS.test(x.items[i].name)) x.grams[i] = g; }); x.oil = v; }
      const det = $('.recipe'); x.open = !!(det && det.open);
      const c = $('.sheet-card'), top = c.scrollTop; renderSheet(); $('.sheet-card').scrollTop = top; break;
    }
    case 'fooddishsave': {
      const x = sh.dish, item = dishItem(x, x.grams), g = item && Math.round(item.unit * x.portion);
      const e = item && cleanEntry(Object.assign({}, item, { id: uid(), date: sh.date, meal: sh.meal, g, ts: Date.now() }));
      if (!e) { toast(T('Revisa los gramos de la receta')); return; }
      S.food.log.push(e); closeSheet(); save(); render(); toast(T('Añadido: {n}', { n: e.name })); break;
    }
    case 'foodg': { sh.g = +b.dataset.v; $('#fg').value = fmtIn(sh.g); foodPreview(); break; }
    case 'foodsave': {
      const g = num(sh.g); if (!(g > 0 && g <= 5000)) { toast(T('Escribe los gramos')); return; }
      const old = sh.id && S.food.log.find(x => x.id === sh.id);
      const e = cleanEntry(Object.assign({}, sh.item, { id: old ? old.id : uid(), date: sh.date, meal: sh.meal, g, ts: old ? old.ts : Date.now() }));
      if (!e) return;
      if (old) S.food.log[S.food.log.indexOf(old)] = e; else S.food.log.push(e);
      closeSheet(); save(); render(); toast(old ? T('Guardado') : T('Añadido: {n}', { n: e.name })); break;
    }
    case 'fooddel': S.food.log = S.food.log.filter(x => x.id !== sh.id); closeSheet(); save(); render(); toast(T('Borrado')); break;
    case 'foodnew': foodStep('new', { form: { name: sh.q }, note: '' }); break;
    case 'foodcreate': {
      const n = sh.form, per = {};
      for (const k of NUTR) { const raw = String(n[k] || '').trim(); per[k] = raw ? num(raw) : null; if (raw && !(per[k] >= 0 && per[k] <= (k === 'kcal' ? 950 : 100))) { toast(T('Revisa los valores por 100 g')); return; } }
      if (!String(n.name || '').trim() || per.kcal == null) { toast(T('Pon al menos el nombre y las calorías')); return; }
      const item = cleanItem({ name: n.name.trim(), brand: (n.brand || '').trim(), ref: (n.ref || '').trim(), unit: num(n.unit || ''), per, src: 'own' });
      item.id = uid(); S.food.own.push(item); save(); foodPick(item); break;
    }
    case 'foodsavemeal': openFood({ step: 'savemeal', date: ui.fday || today(), meal: b.dataset.v }); break;
    case 'foodsavemealok': {
      const name = $('#fmn').value.trim(); if (!name) { toast(T('Ponle un nombre')); return; }
      const m = cleanSaved({ name, items: dayLog(sh.date).filter(e => e.meal === sh.meal) });
      if (m) S.food.meals.push(m);
      closeSheet(); save(); render(); toast(T('Comida guardada')); break;
    }
    case 'foodusemeal': {
      const m = S.food.meals.find(x => x.id === b.dataset.id); if (!m) return;
      m.items.forEach((i, n) => S.food.log.push(cleanEntry(Object.assign({}, i, { id: uid(), date: sh.date, meal: sh.meal, ts: Date.now() + n }))));
      closeSheet(); save(); render(); toast(T('Añadido: {n}', { n: m.name })); break;
    }
    case 'fooddelmeal': S.food.meals = S.food.meals.filter(x => x.id !== b.dataset.id); save(); foodList(); break;
    case 'foodonline': {
      const q = sh.q, o = sh.online = { q, loading: true, list: [] }; foodList();
      try { o.list = await offSearch(q); } catch (e) { o.error = true; }
      o.loading = false; if (ui.sheet === sh && sh.online === o) foodList(); break;
    }
    case 'foodscan': foodStep('scan', { msg: '', code: '', nocam: false }); startScan(); break;
    case 'foodcode': { const c = String(sh.code || '').replace(/\s/g, ''); if (!validCode(c)) { scanMsg(T('Ese código no es válido. Revisa los números.')); return; } await lookupCode(c); break; }
  }
}
function foodInput(t) {
  const sh = ui.sheet; if (!sh || sh.mode !== 'food') return;
  if (t.id === 'fq') { sh.q = t.value; sh.more = false; foodList(); }
  else if (t.dataset.di) { sh.dish.grams[+t.dataset.di] = t.value; dishPreview(); }
  else if (t.id === 'fiq') { sh.iq = t.value; buildList(); }
  else if (t.id === 'fbn') sh.draft.name = t.value;
  else if (t.id === 'fbs') { sh.draft.serves = t.value; buildPreview(); }
  else if (t.dataset.bg) { sh.draft.items[+t.dataset.bg].g = t.value; buildPreview(); }
  else if (t.id === 'fg') { sh.g = t.value; foodPreview(); }
  else if (t.id === 'fmeal') sh.meal = t.value;
  else if (t.id === 'fcode') sh.code = t.value;
  else if (t.dataset.fn) sh.form[t.dataset.fn] = t.value;
}
