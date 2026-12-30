/* Calorías gastadas. node --test tests/*.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
function app() {
  const dummy = () => new Proxy(function () {}, {
    get: (t, k) => k === Symbol.toPrimitive ? () => '' : k in t && k !== 'name' && k !== 'length' ? t[k] : (t[k] = dummy()),
    apply: () => dummy()
  });
  const ctx = vm.createContext({
    console, setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, requestAnimationFrame: () => 0,
    document: dummy(), window: dummy(), navigator: { language: 'es' }, location: { protocol: 'file:', hash: '', pathname: '/', search: '' }, history: dummy(),
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }
  });
  for (const m of read('index.html').matchAll(/<script src="([^"?]+)/g)) vm.runInContext(read(m[1]), ctx, { filename: m[1] });
  vm.runInContext('render = () => {}; renderSheet = () => {}; toast = () => {};', ctx);
  return code => vm.runInContext(code, ctx);
}
const run = app();
const kc = code => JSON.parse(run('JSON.stringify(' + code + ')'));

test('sin peso, sin tiempo o sin tipo conocido no se inventa nada', () => {
  run('S.metrics = []');
  assert.deepStrictEqual(kc("kcActivity({ t: 'walk', min: 30, date: '2026-01-10' })"), { why: 'weight' });
  run("S.metrics = [{ date: '2026-01-01', weight: 70 }]");
  assert.deepStrictEqual(kc("kcActivity({ t: 'walk', km: 3, date: '2026-01-10' })"), { why: 'min' });
  assert.deepStrictEqual(kc("kcActivity({ t: 'other', min: 30, date: '2026-01-10' })"), { why: 'type' });
});

test('el ritmo cambia el valor y una errata no lo dispara', () => {
  run("S.metrics = [{ date: '2026-01-01', weight: 70 }]");
  /* 7,5 km en 25 min son 18 km/h: 6,8 MET, (6,8 - 1) x 70 x 25 / 60 */
  assert.ok(Math.abs(kc("kcActivity({ t: 'bike', min: 25, km: 7.5, date: '2026-01-10' })").kcal - 5.8 * 70 * 25 / 60) < 0.01);
  assert.strictEqual(kc("kcPaceMet('walk', 60, 5)"), 3.8);
  assert.strictEqual(kc("kcPaceMet('walk', 30)"), 3.5);
  assert.strictEqual(kc("kcPaceMet('walk', 30, 75)"), 3.5);
});

test('entreno: pesas, cardio dentro de la sesión y duraciones que no valen', () => {
  run("S.metrics = [{ date: '2026-01-01', weight: 80 }]");
  const sets = 'Array.from({ length: 16 }, () => ({ w: 50, r: 8 }))';
  assert.ok(Math.abs(kc("kcSession({ date: '2026-01-10', dur: 60, ex: [{ n: 'Prueba', sets: " + sets + " }] })").kcal - 2.5 * 80) < 0.01);
  const mixed = kc("kcSession({ date: '2026-01-10', dur: 60, ex: [{ n: 'Prueba', sets: " + sets + " }, { n: 'elliptical', sets: [{ w: null, r: 15 }] }] })").kcal;
  assert.ok(Math.abs(mixed - (2.5 * 80 * 45 / 60 + 4 * 80 * 15 / 60)) < 0.01);
  assert.deepStrictEqual(kc("kcSession({ date: '2026-01-10', dur: 2, ex: [{ n: 'Prueba', sets: " + sets + " }] })"), { why: 'short' });
  assert.deepStrictEqual(kc("kcSession({ date: '2026-01-10', dur: null, ex: [] })"), { why: 'min' });
});
