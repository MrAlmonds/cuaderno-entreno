/* Pruebas de la planificación por bloques y de las sesiones cortas: node --test tests/*.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

/* Carga la app en un entorno con un DOM de mentira: cualquier cosa del documento existe y no hace nada. */
function app() {
  const dummy = () => new Proxy(function () {}, {
    get: (t, k) => k === Symbol.toPrimitive ? () => '' : k in t && k !== 'name' && k !== 'length' ? t[k] : (t[k] = dummy()),
    apply: () => dummy()
  });
  const store = {};
  const ctx = vm.createContext({
    console, setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, requestAnimationFrame: () => 0,
    document: dummy(), window: dummy(), navigator: { language: 'es' }, location: { protocol: 'file:', hash: '', pathname: '/', search: '' }, history: dummy(),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } }
  });
  const files = [...read('index.html').matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
  for (const f of files) vm.runInContext(read(f), ctx, { filename: f });
  vm.runInContext('render = () => {}; renderSheet = () => {}; toast = () => {};', ctx);
  return code => vm.runInContext(code, ctx);
}
const json = (run, code) => JSON.parse(run('JSON.stringify(' + code + ')'));
const rutina = `S.routines = [{ id: 'r', name: 'R', order: ['D1'], days: { D1: { name: 'A', ex: [
  { n: 'leg-press', s: 4, lo: 8, hi: 12, rir: '1-2', rest: 150 }, { n: 'cable-row', s: 4, lo: 8, hi: 12, rir: '1', rest: 120 },
  { n: 'Uno', s: 3, lo: 10, hi: 15, rir: '1', rest: 90 }, { n: 'Dos', s: 3, lo: 10, hi: 15, rir: '1', rest: 90, pri: true }] } } }]; S.activeRoutine = 'r';`;
const descarga = `S.routines[0].plan = { start: monday(today()), weeks: [newWeek('deload')] };`;

test('sin plan, la sesión es la rutina tal cual', () => {
  const run = app(); run(rutina); run("startDraft('D1')");
  assert.deepStrictEqual(json(run, "exList(S.draft).map(e => [e.s, e.rir])"), [[4, '1-2'], [4, '1'], [3, '1'], [3, '1']]);
  assert.strictEqual(run('S.draft.wk'), undefined);
});

test('las semanas se cuentan de lunes a domingo y el bloque se repite', () => {
  const run = app(); run(rutina);
  run("S.routines[0].plan = { start: '2026-01-05', weeks: ['adapt', 'accum', 'deload'].map(newWeek) }");
  const k = d => run(`(planWeek(AR(), '${d}') || {}).k`);
  assert.deepStrictEqual(['2026-01-04', '2026-01-11', '2026-01-12', '2026-01-25', '2026-01-26'].map(k), [undefined, 'adapt', 'accum', 'deload', 'adapt']);
});

test('una descarga reduce series y peso, no cambia la rutina y no cuenta para progresar', () => {
  const run = app(); run(rutina);
  run("S.sessions = [{ id: 'a', date: addDays(today(), -7), ts: 1, day: 'D1', rid: 'r', ex: [{ n: 'leg-press', sets: [{ w: 100, r: 10 }] }] }]");
  run(descarga); run("startDraft('D1')");
  assert.strictEqual(run('exList(S.draft)[0].s'), 2);
  assert.strictEqual(run('planSuggest(exList(S.draft)[0], S.draft).w'), 90);
  run("S.draft.vals = { 'leg-press': [{ w: '90', r: '10', done: true }] }; saveSession()");
  assert.strictEqual(run('S.routines[0].days.D1.ex[0].s'), 4);
  assert.strictEqual(run("lastNormal('leg-press').sets[0].w"), 100);
});

test('lo previsto sobrevive a cambiar la rutina, editar y restaurar una copia', () => {
  const run = app(); run(rutina); run(descarga); run("startDraft('D1')");
  run("S.draft.vals = { 'leg-press': [{ w: '90', r: '10', done: true }] }; saveSession()");
  run("S.routines[0].days.D1.ex[0].s = 9; loadForEdit(S.sessions[0].id); saveSession()");
  assert.strictEqual(run('S.sessions[0].rx[0].s'), 2);
  assert.strictEqual(run('S.sessions[0].wk.k'), 'deload');
  run('const copia = JSON.parse(JSON.stringify({ sessions: S.sessions, routines: S.routines })); S = freshState(); importData(copia)');
  assert.deepStrictEqual(json(run, '[S.sessions[0].rx.length, S.sessions[0].wk.k, S.routines[0].plan.weeks[0].k, S.routines[0].days.D1.ex[3].pri]'), [4, 'deload', 'deload', true]);
});

test('con poco tiempo caben menos series, lo prioritario aguanta y la rutina no cambia', () => {
  const run = app(); run(rutina);
  const fit = json(run, "fitSession(dayPlan('D1'), 20).items.map(i => [i.e.n, i.s, i.s0])");
  const s = Object.fromEntries(fit.map(x => [x[0], x[1]]));
  assert.ok(fit.reduce((a, x) => a + x[1], 0) < 14);
  assert.ok(s.Dos >= s.Uno);
  assert.ok(run("fitSession(dayPlan('D1'), 20).mins") <= 20);
  assert.strictEqual(run('S.routines[0].days.D1.ex[0].s'), 4);
});
