/* Predicciones de repeticiones. */
'use strict';
const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
function app() {
  const dummy = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k in t && k !== 'name' && k !== 'length' ? t[k] : (t[k] = dummy()), apply: () => dummy() });
  const store = {};
  const ctx = vm.createContext({ console, setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, requestAnimationFrame: () => 0, document: dummy(), window: dummy(), navigator: { language: 'es' }, location: { protocol: 'file:', hash: '', pathname: '/', search: '' }, history: dummy(), localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } } });
  for (const m of read('index.html').matchAll(/<script src="([^"?]+)/g)) vm.runInContext(read(m[1]), ctx, { filename: m[1] });
  vm.runInContext('render = () => {}; renderSheet = () => {}; toast = () => {}; renderTimer = () => {}; renderFocus = () => {};', ctx);
  return code => vm.runInContext(code, ctx);
}
/* n sesiones semanales de tres series con 80 kg; reps(i, j) da las repeticiones. */
const history = (n, reps = (i, j) => 10 - j) => `S.sessions = Array.from({ length: ${n} }, (_, i) => ({ id: 's' + i, day: 'D1', ts: i, date: addDays(today(), -7 * (${n} - i)), ex: [{ n: 'Prueba', sets: [0, 1, 2].map(j => ({ w: 80, r: (${reps})(i, j) })) }] }));`;
const ask = (run, o) => JSON.parse(run(`JSON.stringify(predict('Prueba', ${JSON.stringify(o)}))`));

test('sin historial suficiente lo dice en lugar de inventar un rango', () => {
  const run = app(); run(history(1));
  assert.deepStrictEqual(ask(run, { w: 80, j: 0 }), { miss: 'sessions', n: 1 });
  run(history(3));
  assert.strictEqual(ask(run, { w: 80, j: 0 }).miss, 'errors');
  run(history(8));
  assert.strictEqual(ask(run, { w: 120, j: 0 }).miss, 'weight');
});

test('con un historial regular acierta la serie y el peso cambia la previsión', () => {
  const run = app(); run(history(8));
  assert.deepStrictEqual(ask(run, { w: 80, j: 1 }), { lo: 9, hi: 9, src: 'o' });
  assert.ok(ask(run, { w: 85, j: 0 }).hi < 10);
});

test('la previsión queda fijada al marcar y no se recalcula', () => {
  const run = app(); run(history(8));
  run(`S.draft = { day: 'LIBRE', date: today(), startedAt: Date.now(), pausedMs: 0, vals: { Prueba: [{ w: '80', r: '7' }] }, rows: {}, skip: {}, extra: [{ n: 'Prueba', s: 3, lo: 8, hi: 12, rest: 0 }], swap: {}, note: '', editingId: null };
    predFreeze(S.draft.extra[0], S.draft, 0);`);
  const p = () => JSON.parse(run('JSON.stringify(S.draft.vals.Prueba[0].p)'));
  assert.deepStrictEqual(p(), { lo: 10, hi: 10, w: 80, src: 'o' });
  assert.strictEqual(run('predHit(S.draft.vals.Prueba[0])'), false);
  run(`S.draft.vals.Prueba[0].w = '70'; predFreeze(S.draft.extra[0], S.draft, 0);`);
  assert.deepStrictEqual(p(), { lo: 10, hi: 10, w: 80, src: 'o' });
  assert.strictEqual(run('predHit(S.draft.vals.Prueba[0])'), null, 'con otro peso no cuenta');
});

test('una predicción guardada sobrevive a guardar, editar e importar; las series antiguas no cuentan', () => {
  const run = app();
  run(history(2));
  run(`S.sessions[1].ex[0].sets[0].p = { lo: 9, hi: 11, w: 80, src: 'o' };`);
  assert.strictEqual(run('predScore().length'), 1);
  assert.strictEqual(run('JSON.stringify(setExtras(S.sessions[1].ex[0].sets[0]).p)'), '{"lo":9,"hi":11,"w":80,"src":"o"}');
  assert.strictEqual(run('setExtras({ p: { lo: 5, hi: 2, w: 80 } }).p'), undefined);
});
