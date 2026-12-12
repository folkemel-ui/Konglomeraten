// Fase 108: flaggskip – trinn over nivå 20 som koster mye og gir lite, merket i tabellen og på kartet.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.money = 50e9;
  var sub = w.Group.addSubsidiary(s, { name: 'Energi Berlin', sector: 'energi', market: 'tyskland' });
  sub.level = 20;
  return { s: s, sub: sub };
}

test('Flaggskip 108: bare på nivå 20, og «Utvid» blir neste flaggskiptrinn', function () {
  var w = T.world(), G = w.Group, g = game(w);
  var low = G.addSubsidiary(g.s, { name: 'Bakeri Oslo', sector: 'bakeri', market: 'norge' });
  low.level = 19;
  assert.ok(!G.canFlagship(low));
  assert.ok(G.canFlagship(g.sub));
  assert.equal(G.upgradeCost(g.sub), G.flagshipCost(g.sub));
  var m0 = g.s.money, cost = G.flagshipCost(g.sub);
  assert.ok(G.upgrade(g.s, g.sub.id));
  assert.equal(g.sub.level, 20);
  assert.equal(G.flagship(g.sub), 1);
  assert.equal(g.s.money, m0 - cost);
  assert.equal(g.s.month.invest, cost, 'føres som investering');
  assert.ok(g.s.log.some(function (l) { return /Energi Berlin er flaggskip, trinn 1 av 5/.test(l.text); }));
  assert.ok(g.s.timeline.seen['flagship-first']);
});

test('Flaggskip 108: hvert trinn koster dobbelt så mye, gir lite og stopper på øverste trinn', function () {
  var w = T.world(), G = w.Group, g = game(w), k = w.Config.group.flagship;
  var costs = [], gains = [];
  for (var i = 0; i < k.steps; i++) {
    var ug = G.upgradeGain(g.s, g.sub);
    costs.push(ug.cost); gains.push(ug.gain);
    assert.ok(G.upgrade(g.s, g.sub.id));
  }
  for (i = 1; i < costs.length; i++) assert.near(costs[i] / costs[i - 1], 2, 0.01);
  assert.ok(costs[0] > G.upgradeCost(Object.assign({}, g.sub, { level: 19, flagship: 0 })) * 3, 'koster mye mer enn siste utvidelse');
  gains.forEach(function (x, j) { assert.ok(x > 0 && costs[j] / x > 120, 'betaler seg over 10 år: ' + Math.round(costs[j] / x) + ' mnd'); });
  assert.ok(G.topped(g.sub));
  assert.ok(G.upgradeGain(g.s, g.sub).max);
  assert.ok(!G.upgrade(g.s, g.sub.id));
  assert.ok(g.s.timeline.seen['flagship-top']);
  assert.near(G.flagshipFactor(g.sub), 1 + k.steps * k.bonus, 1e-9);
});

test('Flaggskip 108: mer omsetning, en del av prisen i verdien, og antallet per land til kartet', function () {
  var w = T.world(), G = w.Group, g = game(w);
  var rev0 = G.expected(g.s, g.sub).revenue, a0 = G.assetValue(g.sub);
  G.upgrade(g.s, g.sub.id);
  assert.near(G.expected(g.s, g.sub).revenue / rev0, 1 + w.Config.group.flagship.bonus, 1e-6);
  assert.near(G.assetValue(g.sub) - a0, g.sub.flagshipSpent * w.Config.group.flagship.value, 1);
  assert.equal(w.World.marketStats(g.s, 'tyskland').flagships, 1);
  assert.equal(w.World.marketStats(g.s, 'norge').flagships, 0);
  assert.ok(G.subFactors(g.s, g.sub).some(function (f) { return /Flaggskip \(trinn 1\)/.test(f.label); }));
  T.run(w, g.s, 40);
  T.noNaN(g.sub);
});
