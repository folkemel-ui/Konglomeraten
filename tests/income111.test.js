// Fase 111: inntekter på ett sted (Engine.addIncome) med kategorier, og fordelingen i månedsrapporten.
var T = require('./run');
var test = T.test, assert = T.assert;
var fs = require('fs'), path = require('path');

test('Inntekter 111: addIncome fører kassa, måneden, totalen og kategorien', function () {
  var w = T.world(), E = w.Engine;
  var s = E.newGame('kaffebar', 'Testbar', 'Kari Berg');
  var m0 = s.money, r0 = s.month.revenue, t0 = s.totals.revenue;
  E.addIncome(s, 1000, 'leie');
  E.addIncome(s, 500, 'leie');
  E.addIncome(s, 200, 'salg', { cash: false });
  assert.equal(s.money, m0 + 1500, 'uten kassa for salget');
  assert.equal(s.month.revenue, r0 + 1700);
  assert.equal(s.totals.revenue, t0 + 1700);
  assert.equal(s.month.incomes.leie, 1500);
  assert.equal(s.month.incomes.salg, 200);
  E.addIncome(s, 0, 'leie'); E.addIncome(s, -50, 'leie'); E.addIncome(s, NaN, 'leie');
  assert.equal(s.month.incomes.leie, 1500, 'null og minus gjør ingenting');
  E.addIncome(s, 10);
  assert.equal(s.month.incomes.annet, 10, 'uten kategori: annet');
  delete s.month.incomes;   // gammel lagring
  E.addIncome(s, 5, 'renter');
  assert.equal(s.month.incomes.renter, 5);
});

test('Inntekter 111: ingen logikkfil fører inntekter for hånd lenger', function () {
  var dir = path.join(__dirname, '..', 'js');
  var bad = fs.readdirSync(dir).filter(function (f) { return /\.js$/.test(f) && !/^ui/.test(f) && f !== 'engine.js'; }).filter(function (f) {
    return /month\.revenue\s*\+=|totals\.revenue\s*\+=/.test(fs.readFileSync(path.join(dir, f), 'utf8'));
  });
  assert.equal(bad.join(', '), '');
  var eng = fs.readFileSync(path.join(dir, 'engine.js'), 'utf8').match(/month\.revenue\s*\+=/g) || [];
  assert.equal(eng.length, 1, 'bare inne i addIncome');
  var ids = w0().Config.incomeCategories.map(function (c) { return c.id; });
  ['salg', 'renter', 'leie', 'leverandorer', 'royalty', 'patenter', 'romfart', 'franchise', 'datterselskaper'].forEach(function (id) {
    assert.ok(ids.indexOf(id) >= 0, id);
  });
  function w0() { return T.world(); }
});

test('Inntekter 111: kategoriene summerer til månedens inntekter, og månedsrapporten viser fordelingen', function () {
  var w = T.world(), E = w.Engine;
  var s = E.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.money = 5e8;   // renter på kassa ved månedsslutt
  var sub = w.Group.addSubsidiary(s, { name: 'Bakeri Oslo', sector: 'bakeri', market: 'norge' });
  sub.management = 'manual';
  T.run(w, s, 60);
  var last = s.monthHistory[s.monthHistory.length - 1];
  var sum = Object.keys(last.incomes).reduce(function (a, k) { return a + last.incomes[k]; }, 0);
  assert.near(sum, last.revenue, Object.keys(last.incomes).length + 1);
  assert.ok(last.incomes.renter > 0, 'renter');
  assert.ok(last.incomes.datterselskaper > 0, 'datterselskaper');
  var r = w.Advisor.monthReport(s);
  assert.ok(r.incomes && r.incomes.list.length >= 2);
  assert.near(r.incomes.list.reduce(function (a, c) { return a + c.share; }, 0), 1, 1e-9);
  assert.ok(r.incomes.list.every(function (c) { return w.Config.incomeCategories.some(function (x) { return x.id === c.id; }); }));
  T.noNaN(s.month);
});
