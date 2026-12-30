/* Pruebas del agarre por ejercicio. node --test tests/ */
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
const EX = "{ n: 'Prueba', s: 3, lo: 8, hi: 12, rest: 0 }";
const draft = vals => `S.routines = [{ id: 'r', name: 'R', order: ['D1'], days: { D1: { name: 'A', ex: [${EX}] } } }]; S.activeRoutine = 'r';
  S.draft = { day: 'D1', rid: 'r', date: today(), startedAt: Date.now(), pausedMs: 0, vals: { Prueba: ${vals} }, rows: {}, skip: {}, extra: [], swap: {}, note: '', editingId: null };`;
const sets = run => json(run, 'S.sessions.map(s => s.ex.map(e => e.sets))');

const past = (date, grip, w) => `{ id: '${date}', date: '${date}', ts: 1, day: 'D1', rid: 'r', ex: [{ n: 'Prueba', ${grip ? `grip: '${grip}', ` : ''}sets: [{ w: ${w}, r: 12 }, { w: ${w}, r: 12 }, { w: ${w}, r: 12 }] }] }`;
const start = list => { const run = app(); run(draft('[]')); run(`S.sessions = [${list}]`); return run; };

test('cada agarre se compara solo con el suyo', () => {
  const run = start([past('2026-01-01', 'bar', 60), past('2026-01-05', 'mag', 40)]);
  assert.strictEqual(run("curGrip(S.draft, 'Prueba')"), 'mag', 'propone el último');
  assert.strictEqual(run("lastFor('Prueba').sets[0].w"), 40);
  assert.strictEqual(run("lastFor('Prueba', null, 'bar').sets[0].w"), 60);
  run("S.draft.grip = { Prueba: 'bar' }");
  assert.strictEqual(run('planSuggest(exList(S.draft)[0], S.draft).w > 60'), true);
  assert.strictEqual(run("bestFor('Prueba', null, 'mag') < bestFor('Prueba', null, 'bar')"), true);
  assert.strictEqual(run("lastFor('Prueba', null, 'rope')"), null);
  assert.strictEqual(run("bestFor('Prueba', null, 'rope')"), null, 'sin récord falso con un agarre nuevo');
});

test('el historial sin agarre sirve de referencia hasta que haya registros con ese agarre', () => {
  const run = start([past('2026-01-01', '', 60)]);
  assert.strictEqual(run("curGrip(S.draft, 'Prueba')"), '');
  assert.strictEqual(run("lastFor('Prueba', null, 'mag').unmarked"), true);
  assert.strictEqual(run("bestFor('Prueba', null, 'mag') > 60"), true);
});

test('se guarda, se conserva al editar y sobrevive a exportar e importar', () => {
  const run = start([past('2026-01-01', 'bar', 60)]);
  run("S.draft.grip = { Prueba: 'mag' }; S.draft.vals.Prueba = [{ w: '40', r: '10', done: true }]; saveSession()");
  assert.strictEqual(run('S.sessions[1].ex[0].grip'), 'mag');
  assert.strictEqual(run('ui.summary.prs.length'), 0);
  run("loadForEdit(S.sessions[0].id); saveSession()");
  assert.strictEqual(run('S.sessions[0].ex[0].grip'), 'bar');
  const copy = json(run, '{ sessions: S.sessions }');
  run('S.sessions = []; importData(' + JSON.stringify(copy) + ')');
  assert.deepStrictEqual(json(run, 'S.sessions.map(s => s.ex[0].grip)'), ['bar', 'mag']);
});
