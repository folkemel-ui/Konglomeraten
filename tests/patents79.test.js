// Fase 79: patentene – lisens og eksklusiv i kroner, side om side.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.money = 1e7;
  return s;
}

test('Patent 79: et produktpatent regnes om til kroner – bare kunder du har varer til teller', function () {
  var w = T.world(), P = w.Patents;
  var s = game(w);
  var prod = w.Config.products.kaffebar[0];
  s.research.done[prod.id] = 1;
  P.file(s, 'p:' + prod.id);
  var p = s.patents[0];
  // Ingen ledig kapasitet: eksklusiv gir ingenting
  s.production = 0; s.inventory = 0;
  var none = P.compare(s, p);
  assert.equal(none.license, p.income);
  assert.ok(none.exclusive >= 0);
  // Med god kapasitet: fortjenesten = ekstra kunder × margin × 30
  w.Engine.capacity = function () { return 1e6; };
  var e = w.Marketing.estimate(s, w.Config.patents.exclusive, 30);
  var c = P.compare(s, p);
  assert.equal(c.exclusive, Math.max(0, e.profit));
  assert.above(c.exclusive, 0);
  assert.equal(c.best, c.exclusive > c.license ? 'eksklusiv' : 'lisens');
  assert.equal(c.diff, Math.abs(c.license - c.exclusive));
  // Samme tall når patentet allerede er eksklusivt (det du ville mistet)
  P.setMode(s, p.key, 'eksklusiv');
  var c2 = P.compare(s, p);
  assert.near(c2.exclusive, c.exclusive, c.exclusive * 0.05 + 1000);
});

test('Patent 79: et forskningspatent regnes om med datterselskapenes omsetning, bidrag og eierandel', function () {
  var w = T.world(), P = w.Patents, G = w.Group;
  var s = game(w);
  G.establish(s, 'hotell', 'sverige'); G.establish(s, 'hotell', 'tyskland'); G.establish(s, 'kaffebar', 'uk');
  var p = { key: 'rd:hotell:1', kind: 'rd', sector: 'hotell', income: 5000, mode: 'lisens', until: 1e9, earned: 0 };
  s.patents = [p];
  var hotels = s.subsidiaries.filter(function (x) { return x.sector === 'hotell'; });
  var want = hotels.reduce(function (sum, sub) {
    return sum + G.expected(s, sub).revenue * w.Config.patents.exclusive * (1 - G.varCostRate(s, sub)) * 30;
  }, 0);
  var c = P.compare(s, p);
  assert.near(c.exclusive, want, 1);
  assert.equal(c.detail.subs, 2);
  // Eksklusivt nå: samme tall (omsetningen uten patentet)
  p.mode = 'eksklusiv';
  assert.near(P.compare(s, p).exclusive, want, 2);
  // Børsnotert del trekkes fra
  p.mode = 'lisens';
  hotels[0].listed = { share: 0.4, day: 1, value: 0, history: [] };
  assert.below(P.compare(s, p).exclusive, want);
  T.noNaN(P.compare(s, p));
});

test('Patent 79: medisin fra rommet kan bare lisensieres', function () {
  var w = T.world(), P = w.Patents;
  var s = game(w);
  var c = P.compare(s, { key: 'space:med', kind: 'space', sectors: null, income: 9000, mode: 'lisens' });
  assert.equal(c.can, false);
  assert.equal(c.exclusive, null);
  assert.equal(c.best, 'lisens');
});
