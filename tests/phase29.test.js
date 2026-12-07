// Fase 29: ryddigere Konsern og børs – byggetid for megaprosjekter, kursgraf med hendelser,
// rivalens profil og handlinger for mange selskaper på én gang.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari');
  s.money = 3e8;
  return s;
}

test('Megaprosjekter: betales med en gang, men virker først når bygget står ferdig', function () {
  var w = T.world();
  var s = game(w);
  var p = w.Projects.find('hovedkontor'), money = s.money, val = w.Engine.valuation(s);
  assert.ok(w.Projects.build(s, 'hovedkontor'));
  assert.equal(s.money, money - p.cost);
  assert.ok(!w.Projects.has(s, 'hovedkontor'), 'ikke ferdig ennå');
  assert.ok(!w.Projects.build(s, 'hovedkontor'), 'kan ikke bygges to ganger');
  assert.equal(w.Projects.daysLeft(s, 'hovedkontor'), p.days);
  T.run(w, s, Math.floor(p.days / 2));
  var mid = w.Projects.progress(s, 'hovedkontor');
  assert.ok(mid > 0.3 && mid < 0.7, 'halvveis: ' + mid);
  T.run(w, s, p.days);
  assert.ok(w.Projects.has(s, 'hovedkontor'), 'ferdig');
  assert.ok(!w.Projects.building(s, 'hovedkontor'));
  assert.equal(w.Projects.progress(s, 'hovedkontor'), 1);
  assert.above(w.Projects.valuationFactor(s), 1.05);
  T.noNaN(s, 'state');
});

test('Børs: kursen lagres hver 3. dag og hendelsene merkes', function () {
  var w = T.world();
  var s = game(w);
  for (var i = 0; i < 4; i++) w.Group.establish(s, 'kaffebar', 'sverige');
  s.day = 300;
  w.Engine.ensureFields(s);
  w.Config.stock.minValuation = 0;
  w.Config.stock.minSubsidiaries = 0;
  assert.ok(w.Stock.ipo(s, w.Config.stock.shareOptions[0]), 'børsnotert');
  assert.equal(s.stock.events[0].kind, 'ipo');
  T.run(w, s, 120);
  assert.ok(s.stock.chart.length >= 38 && s.stock.chart.length <= 42, 'punkter: ' + s.stock.chart.length);
  assert.ok(s.stock.events.some(function (e) { return e.kind === 'report' || e.kind === 'beat' || e.kind === 'miss'; }), 'kvartalsrapport merket');
  w.Stock.issueShares(s);
  assert.equal(s.stock.events[s.stock.events.length - 1].kind, 'issue');
  // Gamle lagringer: kursgrafen lages fra den daglige historikken
  delete s.stock.chart; delete s.stock.events;
  w.Engine.ensureFields(s);
  assert.ok(s.stock.chart.length > 0 && Array.isArray(s.stock.events));
});

test('Rivaler: profil med land, bransjer, historikk og tid til du går forbi', function () {
  var w = T.world();
  var s = game(w);
  T.run(w, s, 90);
  var p = w.Rivals.profile(s, 'tinde');
  assert.ok(p.sectors.length && p.markets.length, 'bransjer og land');
  assert.equal(p.history.length, 3, 'tre måneder');
  assert.equal(p.youHistory.length, 3);
  w.Config.rivals.list.forEach(function (r) {
    (r.sectors || []).forEach(function (sec) { assert.ok(w.Config.sectors[sec], r.id + ': ' + sec); });
    (r.markets || []).forEach(function (m) { assert.ok(w.World.market(m), r.id + ': ' + m); });
  });
  // Raskere vekst enn rivalen: du går forbi etter et visst antall måneder
  s.monthHistory = [1e6, 1.2e6, 1.44e6, 1.73e6, 2.07e6].map(function (v) { return { valuation: v }; });
  var g = w.Rivals.yourGrowth(s);
  assert.ok(g > 1 && g <= w.Rivals.GROWTH_CAP, 'vekst ' + g);
  s.ranking.values.tinde = 1e9;
  p = w.Rivals.profile(s, 'tinde');
  assert.ok(!p.ahead && p.gap > 0);
  // Svak vekst: aldri forbi, men vi sier hvor mye som trengs
  s.monthHistory = [1e6, 1e6, 1e6, 1e6].map(function (v) { return { valuation: v }; });
  p = w.Rivals.profile(s, 'nordlys');
  assert.equal(p.monthsToPass, null);
  assert.ok(p.needed3y > 0);
  // Urimelig vekst fra en liten start holdes nede
  s.monthHistory = [1, 10, 1e6, 1.1e6, 1.2e6].map(function (v) { return { valuation: v }; });
  assert.ok(w.Rivals.yourGrowth(s) <= w.Rivals.GROWTH_CAP);
});

test('Konsern: ansett direktører og utvid mange selskaper på én gang', function () {
  var w = T.world();
  var s = game(w);
  for (var i = 0; i < 5; i++) w.Group.establish(s, 'kaffebar', 'sverige');
  s.subsidiaries.forEach(function (x) { x.management = 'none'; x.lastMonthProfit = 10000 * (x.id % 3); });
  var n = s.directorCandidates.length;
  var plan = w.Group.bulkPlan(s, 'directors');
  assert.equal(plan.items.length, Math.min(n, 5));
  assert.equal(plan.left, 5 - plan.items.length);
  assert.equal(w.Group.bulk(s, 'directors'), plan.items.length);
  assert.equal(s.subsidiaries.filter(function (x) { return x.management === 'director'; }).length, plan.items.length);
  var ex = w.Group.bulkPlan(s, 'expand');
  assert.ok(ex.items.every(function (it) { return it.sub.lastMonthProfit > 0; }), 'bare de med overskudd');
  var money = s.money, levels = s.subsidiaries.reduce(function (a, x) { return a + x.level; }, 0);
  w.Group.bulk(s, 'expand');
  assert.equal(s.money, money - ex.cost);
  assert.equal(s.subsidiaries.reduce(function (a, x) { return a + x.level; }, 0), levels + ex.items.length);
  // For lite penger: planen stopper der pengene slutter
  s.money = w.Group.upgradeCost(s.subsidiaries[0]) * 1.5;
  s.subsidiaries.forEach(function (x) { x.lastMonthProfit = 5000; });
  var small = w.Group.bulkPlan(s, 'expand');
  assert.ok(small.cost <= s.money && small.left > 0);
});
