/* Pruebas de fiabilidad de datos. Sin dependencias: node --test tests/ */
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

test('una serie desmarcada no se guarda sin preguntar', () => {
  const run = app();
  run(draft("[{ w: '20', r: '10', done: false }]"));
  run('saveSession()');
  assert.deepStrictEqual(sets(run), []);
  assert.strictEqual(run('ui.confirm'), 'unchecked');
  assert.ok(run('S.draft'), 'la sesión sigue abierta');
});

test('al confirmar se puede guardar solo lo marcado o incluirlo todo', () => {
  const vals = "[{ w: '20', r: '10', done: true }, { w: '25', r: '8', done: false }]";
  for (const [mode, n] of [['done', 1], ['all', 2]]) {
    const run = app();
    run(draft(vals)); run(`saveSession('${mode}')`);
    assert.strictEqual(sets(run)[0][0].length, n);
  }
});

test('editar una sesión sin cambios conserva series, tipos y orden', () => {
  const run = app();
  run(draft('[]'));
  run(`S.draft = null; S.sessions = [{ id: 's', date: '2026-01-01', ts: 1, day: 'D1', rid: 'r', dn: 'A', note: '', dur: 30, ex: [
    { n: 'Extra', sets: [{ w: 5, r: 5 }] },
    { n: 'Prueba', sets: [{ w: 10, r: 8, k: 'w' }, { w: 20, r: 10 }, { w: 20, r: 9, k: 'f' }, { w: 12.5, r: 8, k: 'd' }] }] }];`);
  const before = json(run, 'S.sessions[0].ex');
  run("loadForEdit('s'); saveSession()");
  assert.deepStrictEqual(json(run, 'S.sessions[0].ex'), before);
});

test('editar conserva el peso aunque el ejercicio ya no lleve peso en la rutina', () => {
  const run = app();
  run(draft('[]'));
  run("S.draft = null; S.routines[0].days.D1.ex[0].t = 'reps'; S.sessions = [{ id: 's', date: '2026-01-01', day: 'D1', rid: 'r', ex: [{ n: 'Prueba', sets: [{ w: 20, r: 10 }] }] }]; loadForEdit('s'); saveSession()");
  assert.deepStrictEqual(sets(run)[0][0], [{ w: 20, r: 10 }]);
});

test('restaurar una copia conserva los tipos de serie y recupera los perdidos', () => {
  const copy = "{ sessions: [{ id: 's', date: '2026-01-01', day: 'D1', ex: [{ n: 'Prueba', sets: [{ w: 10, r: 8, k: 'w' }, { w: 20, r: 10 }] }] }] }";
  const empty = app();
  empty(`importData(${copy})`);
  assert.strictEqual(sets(empty)[0][0][0].k, 'w');
  const damaged = app();
  damaged("S.sessions = [{ id: 's', date: '2026-01-01', day: 'D1', ex: [{ n: 'Prueba', sets: [{ w: 10, r: 8 }, { w: 20, r: 10 }] }] }];");
  assert.strictEqual(damaged(`importData(${copy}).fixed`), 1);
  assert.strictEqual(sets(damaged)[0][0][0].k, 'w');
  assert.strictEqual(damaged('S.sessions.length'), 1);
  const changed = app();
  changed("S.sessions = [{ id: 's', date: '2026-01-01', day: 'D1', ex: [{ n: 'Prueba', sets: [{ w: 10, r: 8 }, { w: 22, r: 10 }] }] }];");
  assert.strictEqual(changed(`importData(${copy}).fixed`), 0);
  assert.strictEqual(sets(changed)[0][0][0].k, undefined);
});

test('solo se recomienda subir si las series previstas se hicieron con el peso más alto', () => {
  const run = app();
  const sug = s => json(run, `suggest(${EX}, { date: '2026-01-01', sets: ${s} })`);
  const uneven = sug('[{ w: 60, r: 12 }, { w: 50, r: 12 }, { w: 45, r: 12 }]');
  assert.strictEqual(uneven.kind, 'hold'); assert.strictEqual(uneven.w, 60); assert.match(uneven.txt, /las 3 series/);
  assert.strictEqual(sug('[{ w: 60, r: 12 }, { w: 60, r: 12 }, { w: 60, r: 12 }]').w, 62.5);
  assert.strictEqual(sug('[{ w: 40, r: 12 }, { w: 60, r: 12 }, { w: 60, r: 12 }, { w: 60, r: 12 }]').kind, 'up');
  assert.strictEqual(sug("[{ w: 60, r: 12 }, { w: 60, r: 12 }, { w: 40, r: 12, k: 'd' }]").kind, 'up');
  assert.strictEqual(sug('[{ w: 60, r: 12 }, { w: 60, r: 11 }, { w: 60, r: 12 }]').kind, 'hold');
  assert.strictEqual(sug('[{ w: 60, r: 12 }, { w: 60, r: 12 }]').kind, 'hold');
});

test('con pocos días de datos no se habla de cuatro semanas', () => {
  const run = app();
  const insights = ages => {
    run(`S.sessions = ${JSON.stringify(ages)}.map((a, i) => ({ id: 's' + i, date: addDays(today(), -a), day: 'LIBRE', ex: [{ n: 'Prueba', sets: [{ w: 20 + i * 2, r: 10 }] }] }));`);
    return json(run, 'progInsights({ n: S.sessions.length }, { n: 0 }, liftList()).map(x => x.txt)').join(' | ');
  };
  const short = insights([6, 3, 0]);
  assert.match(short, /sube un 20 % desde el/); assert.doesNotMatch(short, /cuatro semanas\./);
  assert.match(insights([30, 3, 0]), /sube un 20 % en cuatro semanas/);
  assert.doesNotMatch(insights([8, 7, 6, 5, 3, 0]), /sesiones previstas/);
});

test('el service worker solo borra cachés del cuaderno', async () => {
  const on = {}, deleted = [];
  const caches = { keys: async () => ['cuaderno-v1', 'otra-app', 'workbox-precache'], delete: async k => { deleted.push(k); } };
  vm.runInNewContext(read('sw.js'), { caches, self: { addEventListener: (n, f) => { on[n] = f; }, clients: { claim: async () => {} } } });
  let done; on.activate({ waitUntil: p => { done = p; } }); await done;
  assert.deepStrictEqual(deleted, ['cuaderno-v1']);
});

test('una sesión borrada se puede recuperar durante 30 días', () => {
  const run = app();
  run("S.sessions = [{ id: 's', date: '2026-01-01', day: 'D1', ex: [] }]; trashSession('s')");
  assert.strictEqual(run('S.sessions.length'), 0);
  assert.strictEqual(run('migrate(clone(S)).trash.length'), 1);
  run("restoreSession('s')");
  assert.strictEqual(run('S.sessions.length + "," + S.trash.length'), '1,0');
  run("trashSession('s'); S.trash[0].at = addDays(today(), -31)");
  assert.strictEqual(run('migrate(clone(S)).trash.length'), 0);
});

test('la vista previa de una copia no cambia nada', () => {
  const run = app();
  run("S.profile.onboarded = true; S.sessions = [{ id: 'a', date: '2026-01-01', day: 'D1', ex: [{ n: 'Prueba', sets: [{ w: 20, r: 10 }] }] }];");
  const before = run('JSON.stringify(S)');
  run(`doImport(JSON.stringify({ profile: { name: 'Otra' }, sessions: [S.sessions[0], { id: 'b', date: '2026-02-01', day: 'D1', ex: [{ n: 'Prueba', sets: [{ w: 22, r: 10 }] }] }], metrics: [{ date: '2026-02-01', weight: 70 }], customEx: [{ n: 'Mío' }], videos: {} }))`);
  assert.strictEqual(run('JSON.stringify(S)'), before);
  assert.deepStrictEqual(json(run, '[ui.sheet.p.ns, ui.sheet.p.dup, ui.sheet.p.nm, ui.sheet.p.total]'), [1, 1, 1, 2]);
  run('applyImport()');
  assert.strictEqual(run('S.sessions.length + "," + S.metrics.length'), '2,1');
});

test('el RIR y el descanso real se conservan al guardar y al editar', () => {
  const run = app();
  run(draft("[{ w: '20', r: '10', done: true, rir: 2, gap: 95 }, { w: '20', r: '9', done: true, rir: 9, gap: 4000 }]"));
  run('saveSession()');
  const want = [[[{ w: 20, r: 10, rir: 2, gap: 95 }, { w: 20, r: 9 }]]];
  assert.deepStrictEqual(sets(run), want);
  run('loadForEdit(S.sessions[0].id); saveSession()');
  assert.deepStrictEqual(sets(run), want);
});

const past = (sets, extra) => `S.sessions = [{ id: 'a', date: addDays(today(), -3), ts: 1, day: 'D1', ex: [{ n: 'Prueba', sets: ${sets} }]${extra || ''} }];`;
const sug = (run, prog) => json(run, `suggest({ n: 'Prueba', s: 2, lo: 8, hi: 12, rir: '1-2', prog: '${prog || ''}' }, lastFor('Prueba'))`);

test('entrenador: doble progresión con esfuerzo, lineal y manual', () => {
  const run = app();
  run(past("[{ w: 60, r: 12, rir: 0 }, { w: 60, r: 12, rir: 0 }]"));
  assert.strictEqual(sug(run).kind, 'hold');
  run(past("[{ w: 60, r: 12, rir: 2 }, { w: 60, r: 12, rir: 1 }]"));
  assert.strictEqual(sug(run).w, 62.5);
  run(past("[{ w: 60, r: 9 }, { w: 60, r: 8 }]"));
  assert.strictEqual(sug(run, 'linear').kind, 'up');
  assert.strictEqual(sug(run, 'manual'), null);
});

test('entrenador: decir que no mantiene el peso y las cargas salen del gimnasio', () => {
  const run = app();
  run(past("[{ w: 60, r: 12 }, { w: 60, r: 12 }]"));
  run("S.coach = { Prueba: { date: today(), why: 'pain' } }");
  const r = sug(run);
  assert.strictEqual(r.w, 60);
  assert.ok(r.declined);
  run("S.coach = {}; S.customEx = []; S.gyms = [cleanGym({ id: 'g1', name: 'G', dbStep: 4 })]; S.gym = 'g1'");
  assert.strictEqual(run("loadable(21, 'bench-db', 1)"), 24);
});
