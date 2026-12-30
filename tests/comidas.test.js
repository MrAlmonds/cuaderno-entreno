/* Registro de comidas. node --test tests/*.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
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
  for (const f of [...read('index.html').matchAll(/<script src="([^"?]+)/g)].map(m => m[1])) vm.runInContext(read(f), ctx, { filename: f });
  vm.runInContext('render = () => {}; renderSheet = () => {}; toast = () => {};', ctx);
  return code => vm.runInContext(code, ctx);
}
const json = (run, code) => JSON.parse(run('JSON.stringify(' + code + ')'));
const entry = "{ id: 'a', date: '2026-12-01', meal: 'lunch', name: 'Arroz', g: 150, per: { kcal: 130, p: 2.7, c: 28, f: 0.3, fib: null }, src: 'ciqual', ref: '9104' }";

test('los totales salen de los gramos y un dato que falta no cuenta como cero sin avisar', () => {
  const run = app();
  run(`S.food.log.push(cleanEntry(${entry}))`);
  const t = json(run, "totals(dayLog('2026-12-01'))");
  assert.strictEqual(t.kcal, 195);
  assert.strictEqual(t.missing.fib, true);
  assert.ok(!t.missing.kcal);
});

test('las comidas viajan en la copia sin duplicarse y las copias antiguas siguen entrando', () => {
  const run = app();
  const copy = `{ sessions: [], food: { log: [${entry}], own: [], meals: [], done: { '2026-12-01': true }, dishes: [{ id: 'd1', name: 'Guiso', serves: 2, items: [${entry}] }] } }`;
  assert.strictEqual(run(`importData(${copy}).nf`), 1);
  assert.strictEqual(run(`importData(${copy}).nf`), 0);
  assert.strictEqual(run('S.food.log.length'), 1);
  assert.strictEqual(run('S.food.dishes.length'), 1);
  assert.strictEqual(run('importData({ sessions: [], metrics: [] }).nf'), 0);
  assert.deepStrictEqual(json(run, "migrate({ v: 4, sessions: [] }).food"), { log: [], own: [], meals: [], dishes: [], done: {} });
});

test('de Open Food Facts solo entra lo que trae, y los kJ se convierten', () => {
  const run = app();
  const x = json(run, "fromOff({ code: '8480000160072', product_name: 'Yogur', brands: ['xx:Marca'], nutriments: { energy_100g: 418.4, proteins_100g: 10 } })");
  assert.strictEqual(x.per.kcal, 100);
  assert.strictEqual(x.per.c, null);
  assert.strictEqual(x.brand, 'Marca');
});

test('un código mal leído no se busca', () => {
  const run = app();
  assert.strictEqual(run("validCode('3017620422003')"), true);
  assert.strictEqual(run("validCode('3017620422004')"), false);
  assert.strictEqual(run("validCode('96385074')"), true);
});

test('el mantenimiento solo se estima con datos suficientes', () => {
  const run = app();
  assert.strictEqual(run("energyTrend('2026-12-28').ready"), false);
  run(`for (let i = 0; i < 20; i++) { const d = addDays('2026-12-01', i); S.food.log.push(cleanEntry({ date: d, meal: 'lunch', name: 'x', g: 1000, per: { kcal: 200 } })); S.food.done[d] = true; S.metrics.push({ date: d, weight: 80 - i * 0.05 }); }`);
  const r = json(run, "energyTrend('2026-12-28')");
  assert.strictEqual(r.ready, true);
  assert.strictEqual(r.avg, 2000);
  assert.strictEqual(r.maint, 2400);
});
