const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function load() {
  const ctx = vm.createContext({ LANG: 'es' });
  vm.runInContext(read('dishes.js') + ';this.D={CUISINES,DISH_ING,DISHES}', ctx);
  return ctx.D;
}
test('cada plato tiene cocina, nombres en los dos idiomas e ingredientes que existen', () => {
  const { CUISINES, DISH_ING, DISHES } = load();
  assert.ok(DISHES.length > 300);
  const names = new Set();
  DISHES.forEach(d => {
    assert.ok(CUISINES[d[0]] && d[1] && d[2], d[1]);
    assert.ok(!names.has(d[1].toLowerCase()), 'repetido ' + d[1]); names.add(d[1].toLowerCase());
    assert.ok(d[4].length >= 2 && d[4].length % 2 === 0, d[1]);
    let kcal = 0, g = 0;
    for (let i = 0; i < d[4].length; i += 2) { const r = DISH_ING[d[4][i]]; assert.ok(r && d[4][i + 1] > 0, d[1]); kcal += r[2] * d[4][i + 1] / 100; g += d[4][i + 1]; }
    assert.ok(kcal > 30 && kcal < 1500 && g < 1200, d[1] + ' ' + Math.round(kcal) + ' kcal, ' + g + ' g');
  });
});
test('están los tres platos pedidos', () => {
  const names = load().DISHES.map(d => d[1]);
  ['Bacalao con sanfaina', 'Dorada al horno con patatas', 'Gambas al ajillo'].forEach(n => assert.ok(names.includes(n), n));
});
test('un plato tuyo reparte los ingredientes entre las raciones que salen', () => {
  const ctx = vm.createContext({ LANG: 'es', T: s => s, uid: () => 'x', freshFood: () => ({ log: [], own: [], meals: [], dishes: [], done: {} }), norm: s => s.toLowerCase(), num: v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; } });
  vm.runInContext(read('nutrition.js') + ';this.api={cleanFood,myDish,dishItem}', ctx);
  const per = { kcal: 100, p: 10, c: 0, f: 0, fib: null, sug: 0, sat: 0, salt: 0 };
  const f = ctx.api.cleanFood({ dishes: [{ id: 'a', name: 'Guiso', serves: 4, items: [{ name: 'Carne', per, src: 'ciqual', g: 800 }] }, { name: 'sin ingredientes', items: [] }] });
  assert.equal(f.dishes.length, 1);
  const x = ctx.api.myDish(f.dishes[0]), item = ctx.api.dishItem(x, x.base);
  assert.equal(item.unit, 200);
  assert.equal(item.per.kcal, 100);
  assert.equal(item.per.fib, null);
  assert.equal(item.src, 'mine');
});
