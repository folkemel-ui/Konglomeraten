// Fase 145: systemene i Engine.SYSTEMS har samme form (ensure, value, valueFactor, netWorth, prestige, score).
var T = require('./run');
var test = T.test, assert = T.assert;

function lateGame() {
  var w = T.world({ seed: 21 }), s = w.Engine.newGame('kaffebar', 'Test', 'Test');
  w.DevTools.apply(s, 'unlock');
  s.money = 5e9; s.personalWealth = 5e8;
  var sectors = Object.keys(w.Config.sectors), markets = w.Config.markets.map(function (m) { return m.id; });
  for (var i = 0; i < 12; i++) w.Group.establish(s, sectors[i % sectors.length], markets[(i * 3) % markets.length]);
  w.Football.buy(s, w.Football.offers(s)[0].id);
  w.Airline.start(s); w.Airline.buyPlane(s, w.Config.airline.types[0].id);
  w.Space.found(s);
  w.Supply.buy(s, s.supply.supplierId);
  assert.ok(w.Charity.give(s, w.Config.charity.causes[0].id, 1e6) !== false, 'gave');
  T.run(w, s, 400);
  return { w: w, s: s };
}

test('Systemer 145: verdi, formue og prestisje er det samme som å legge sammen for hånd', function () {
  var g = lateGame(), w = g.w, s = g.s, E = w.Engine, c = w.Config.investor;
  var base = Math.max(c.minValuation, E.avgProfit ? E.avgProfit(s) * c.profitMultiple : 0);
  if (E.avgProfit) {
    var hand = (base + w.Group.totalAssetValue(s) + w.Supply.ownedValue(s) + w.Airline.assetValue(s) + w.Rivals.ownedValue(s) + w.NewCity.assetValue(s)) *
      w.Personal.valuationFactor(s) * w.Projects.valuationFactor(s) * w.Space.valuationFactor(s);
    assert.near(E.operatingValue(s), hand, Math.abs(hand) * 1e-12);
  }
  assert.ok(w.Airline.assetValue(s) > 0 && w.Supply.ownedValue(s) > 0, 'flåten og leverandøren teller');
  var company = E.valuation(s) * s.ownership / 100;
  var poss = w.Personal.possessionValue(s);
  var worth = s.personalWealth + poss + w.Investments.value(s) + company + w.Football.netWorth(s) + w.Rivals.stakesValue(s);
  assert.near(w.Personal.netWorth(s), worth, Math.abs(worth) * 1e-12);
  assert.ok(w.Football.netWorth(s) > 0, 'klubben teller i formuen');
  assert.equal(w.Personal.possessionValue(s), 0, 'ingen eiendeler i testspillet');
  var prest = w.Collect.prestige(s) + w.Football.prestige(s) + w.Society.prestige(s) + w.Airline.prestige(s) + w.NewCity.prestige(s);
  assert.near(w.Personal.prestige(s), prest, 1e-9);
  var parts = E.systemParts('value', s).map(function (p) { return p.id; });
  assert.equal(parts.join(), 'supply-contract,group,airline,newcity,rivals');
});

test('Systemer 145: poengsummen har radene fra systemene', function () {
  var g = lateGame(), w = g.w, s = g.s;
  var sc = w.Score.calc(s), ids = sc.parts.map(function (p) { return p.id; });
  assert.ok(ids.indexOf('charity') >= 0, 'veldedighet');
  var sum = sc.parts.reduce(function (a, p) { return a + p.points; }, 0);
  assert.equal(sc.total, sum);
  var ch = sc.parts.find(function (p) { return p.id === 'charity'; });
  assert.equal(ch.points, Math.round(w.Charity.legacy(s) / w.Config.score.krPerPoint));
});

test('Systemer 145: et nytt system trenger bare en rad i listen', function () {
  var g = lateGame(), w = g.w, s = g.s, E = w.Engine;
  var v0 = E.operatingValue(s), n0 = w.Personal.netWorth(s), p0 = w.Personal.prestige(s), sc0 = w.Score.calc(s).total;
  var row = { id: 'test-sys', label: 'Test', value: function () { return 1e6; }, valueFactor: function () { return 2; },
    netWorth: function () { return 5000; }, prestige: function () { return 3; },
    score: function () { return { id: 'test', label: 'Test', detail: '', points: 70 }; }, ensure: function (st) { st.testField = 42; } };
  E.SYSTEMS.splice(E.SYSTEMS.length - 1, 0, row);
  try {
    assert.near(E.operatingValue(s), (v0 / (w.Personal.valuationFactor(s) * w.Projects.valuationFactor(s) * w.Space.valuationFactor(s)) + 1e6) *
      w.Personal.valuationFactor(s) * w.Projects.valuationFactor(s) * w.Space.valuationFactor(s) * 2, Math.abs(v0) * 1e-9);
    assert.ok(w.Personal.netWorth(s) > n0 + 5000);
    assert.near(w.Personal.prestige(s), p0 + 3, 1e-9);
    assert.ok(w.Score.calc(s).parts.some(function (p) { return p.id === 'test' && p.points === 70; }));
    assert.ok(w.Score.calc(s).total > sc0);
    delete s.testField;
    E.ensureFields(s);
    assert.equal(s.testField, 42);
    T.run(w, s, 3);   // tick tåler et system uten daily
  } finally {
    E.SYSTEMS.splice(E.SYSTEMS.indexOf(row), 1);
  }
});
