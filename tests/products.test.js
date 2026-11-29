// Fase 11: produktutvikling.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Produktutvikling tar tid, koster penger og gir flere kunder', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e6;
  var d0 = w.Engine.expectedDemand(s), money = s.money;
  assert.ok(w.Products.start(s, 'bakst'));
  assert.equal(s.money, money - 30000);
  assert.ok(!w.Products.start(s, 'app'), 'ett prosjekt om gangen');
  assert.equal(w.Engine.expectedDemand(s), d0, 'ingen effekt før lansering');
  for (var i = 0; i < 20; i++) w.Products.tick(s);
  assert.ok(w.Products.has(s, 'bakst'));
  assert.near(w.Engine.expectedDemand(s), d0 * 1.08, 0.01);
  assert.ok(!w.Products.start(s, 'bakst'), 'kan ikke utvikles to ganger');
});

test('Produkter som gir høyere pris lar deg ta mer betalt med samme antall kunder', function () {
  var w = T.world();
  var s = w.Engine.newGame('klesmerke');
  var d0 = w.Engine.expectedDemand(s);
  s.research.done.baerekraft = 1;
  s.business.price = Math.round(s.business.price * 1.15);
  assert.near(w.Engine.expectedDemand(s), d0 * 1.05, d0 * 0.02);
});

test('Kvalitet kan forbedres i nivåer og blir dyrere for hvert nivå', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e8;
  var c1 = w.Products.qualityCost(s);
  for (var lvl = 0; lvl < w.Config.products.qualityMaxLevel; lvl++) {
    assert.ok(w.Products.start(s, 'quality'), 'nivå ' + (lvl + 1));
    for (var i = 0; i < w.Config.products.qualityDays; i++) w.Products.tick(s);
  }
  assert.equal(s.research.qualityLevel, w.Config.products.qualityMaxLevel);
  assert.above(w.Products.qualityCost(s), c1 * 10);
  assert.ok(w.Products.problem(s, 'quality'));
});

test('Produktutvikling i et helt spill uten feil', function () {
  var w = T.world();
  ['kaffebar', 'klesmerke'].forEach(function (ind) {
    var s = w.Engine.newGame(ind);
    s.money = 1e7;
    w.Products.list(s).forEach(function (p) { w.Products.start(s, p.id); T.run(w, s, p.days + 1); });
    assert.ok(s.achievements['all-products'], 'Innovatør');
    T.noNaN(s, 'state');
  });
});
