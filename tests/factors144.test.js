// Fase 144: faktorene i et register (Engine.addFactor / applyFactors / factorList).
var T = require('./run');
var test = T.test, assert = T.assert;

function prod(list) { return list.reduce(function (p, x) { return p * x.value; }, 1); }

test('Faktorer 144: modulene har meldt inn faktorene sine', function () {
  var w = T.world();
  var d = w.Engine.factorIds('demand'), r = w.Engine.factorIds('subRevenue'), v = w.Engine.factorIds('subVarCost'), h = w.Engine.factorIds('homeCost');
  ['products', 'sales-hours', 'marketing', 'reputation', 'quality', 'season', 'events', 'competitors', 'franchise', 'football', 'satisfaction', 'patents', 'weekend']
    .forEach(function (id) { assert.ok(d.indexOf(id) >= 0, 'demand mangler ' + id); });
  ['fx', 'crisis', 'chain', 'projects', 'research', 'port', 'football', 'patents', 'frontier', 'region', 'airline', 'newcity', 'mars', 'flagship']
    .forEach(function (id) { assert.ok(r.indexOf(id) >= 0, 'subRevenue mangler ' + id); });
  assert.equal(v.join(), 'projects,chain,solar,airline');
  assert.equal(h.join(), 'events,projects,chain');
  assert.equal(d[d.length - 1], 'weekend');
});

test('Faktorer 144: factorList gir navn og verdi, og ganget sammen blir det samme som motoren regner', function () {
  var w = T.world(), s = w.Engine.newGame('kaffebar', 'Test', 'Test');
  w.DevTools.apply(s, 'unlock');
  s.money = 1e8;
  w.Group.establish(s, Object.keys(w.Config.sectors)[0], w.Config.markets[1].id);
  T.run(w, s, 60);
  var list = w.Engine.factorList(s, 'demand');
  assert.ok(list.every(function (x) { return x.label && isFinite(x.value); }));
  var b = w.Config.industries[s.industry];
  var base = b.baseDemand * Math.pow(b.referencePrice * w.Products.priceFactor(s) / Math.max(s.business.price, 1), b.elasticity);
  assert.near(base * prod(list), w.Engine.walkInDemand(s), 1e-9);
  var sub = s.subsidiaries[0];
  var rev = w.Engine.factorList(s, 'subRevenue', sub);
  assert.ok(rev.length >= 15 && rev.every(function (x) { return isFinite(x.value); }));
  var m = w.World.market(sub.market);
  var start = w.Group.managementFactor ? w.Group.managementFactor(sub, s) : null;
  if (start !== null) assert.near(start * m.size * (1 - m.competition) * w.World.culture(m, sub.sector) * prod(rev), w.Group.revenueFactor(s, sub), 1e-9);
});

test('Faktorer 144: en ny faktor virker uten å endre motoren, og samme id byttes ut', function () {
  var w = T.world(), s = w.Engine.newGame('kaffebar', 'Test', 'Test');
  var before = w.Engine.walkInDemand(s);
  w.Engine.addFactor('demand', 'test-x', function () { return 2; }, { order: 500, label: 'Test' });
  assert.near(w.Engine.walkInDemand(s), before * 2, 1e-9);
  w.Engine.addFactor('demand', 'test-x', function () { return 1; }, { order: 500 });
  assert.near(w.Engine.walkInDemand(s), before, 1e-9);
  assert.equal(w.Engine.factorIds('demand').filter(function (x) { return x === 'test-x'; }).length, 1);
  assert.throws(function () { w.Engine.addFactor('ukjent', 'x', function () { return 1; }); });
});
