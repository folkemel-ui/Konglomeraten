// Fase 36: utskilling (spin-off), fusjon, valutasikring, patenter, kundetilfredshet, samfunnsrolle, rekordtavle og memoarer.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  w.Engine.ensureFields(s);
  s.money = 1e9;
  return s;
}
function addSub(w, s, sector, market, level) {
  w.Group.establish(s, sector, market);
  var sub = s.subsidiaries[s.subsidiaries.length - 1];
  sub.level = level || 1;
  return sub;
}

test('Fase 36: spin-off selger 30 %, og minoriteten tar sin del av verdien', function () {
  var w = T.world();
  var s = game(w);
  var sub = addSub(w, s, 'kaffebar', 'norge', 3);
  sub.lastMonthProfit = 100000;
  assert.ok(w.Group.spinOffProblem(s, sub), 'nivå 3 er for lite');
  sub.level = 6;
  assert.equal(w.Group.spinOffProblem(s, sub), null);
  var plan = w.Group.spinOffPlan(s, sub);
  assert.near(plan.net / plan.gross, 0.96, 0.01);
  var before = w.Group.totalAssetValue(s), money = s.money;
  assert.ok(w.Group.spinOff(s, sub.id));
  assert.equal(s.money - money, plan.net);
  assert.equal(w.Group.listedShare(sub), 0.3);
  assert.near(w.Group.totalAssetValue(s) / before, 0.7, 0.02);
  assert.ok(!w.Group.spinOff(s, sub.id), 'ikke to ganger');
  // Kjøp tilbake
  var price = w.Group.buyBackPrice(s, sub);
  assert.above(price, plan.gross);
  assert.ok(w.Group.buyBack(s, sub.id));
  assert.equal(sub.listed, null);
});

test('Fase 36: fusjon av to selskaper i samme land og sektor legger sammen nivåene', function () {
  var w = T.world();
  var s = game(w);
  var a = addSub(w, s, 'kaffebar', 'norge', 3);
  var b = addSub(w, s, 'kaffebar', 'norge', 4);
  var c = addSub(w, s, 'kaffebar', 'sverige', 2);
  var partners = w.Group.mergePartners(s, a);
  assert.ok(partners.indexOf(b) >= 0 && partners.indexOf(c) < 0, 'bare samme land');
  var plan = w.Group.mergePlan(s, a, b);
  assert.equal(plan.level, 7);
  assert.above(plan.fee, 0);
  var n = s.subsidiaries.length;
  assert.ok(w.Group.merge(s, a.id, b.id));
  assert.equal(s.subsidiaries.length, n - 1);
  var kept = s.subsidiaries.find(function (x) { return x.level === 7; });
  assert.ok(kept, 'nytt nivå 7');
  assert.ok(!w.Group.merge(s, a.id, c.id), 'ikke på tvers av land');
});

test('Fase 36: valutasikring låser kursen i ett år', function () {
  var w = T.world();
  var s = game(w);
  addSub(w, s, 'kaffebar', 'sverige', 3);
  assert.ok(w.World.hedgeProblem(s, 'norge'), 'kroner kan ikke sikres');
  s.fx.sverige = 1.1;
  assert.equal(w.World.hedgeProblem(s, 'sverige'), null);
  assert.ok(w.World.hedge(s, 'sverige'));
  s.fx.sverige = 0.7;
  assert.near(w.World.fx(s, 'sverige'), 1.1, 1e-9);
  assert.near(w.World.spot(s, 'sverige'), 0.7, 1e-9);
  s.day += 361;
  w.World.unhedge(s, 'sverige');
  w.World.tick(s, function () { return 0.5; });
  assert.ok(!s.hedges.sverige, 'avtalen gikk ut');
  assert.near(w.World.fx(s, 'sverige'), w.World.spot(s, 'sverige'), 1e-9);
});

test('Fase 36: patenter gir lisensinntekt hver måned, eller flere kunder som eksklusive', function () {
  var w = T.world();
  var s = game(w);
  var prod = w.Config.products.kaffebar[0];
  s.research.done[prod.id] = 1;
  var c = w.Patents.candidates(s).find(function (x) { return x.key === 'p:' + prod.id; });
  assert.ok(c, 'produktet kan patenteres');
  assert.ok(w.Patents.file(s, c.key));
  assert.ok(!w.Patents.candidates(s).some(function (x) { return x.key === c.key; }), 'ikke to ganger');
  var money = s.money;
  s.day = 30;
  w.Patents.tick(s);
  assert.equal(s.money - money, c.income);
  assert.equal(w.Patents.homeFactor(s), 1);
  assert.ok(w.Patents.setMode(s, c.key, 'eksklusiv'));
  assert.near(w.Patents.homeFactor(s), 1 + w.Config.patents.exclusive, 1e-9);
  // Går ut etter ti år
  s.day = 30 + 360 * 10;
  w.Patents.tick(s);
  assert.equal(s.patents.length, 0);
});

test('Fase 36: kundetilfredshet faller med høy pris og gir anmeldelser', function () {
  var w = T.world();
  var s = game(w);
  s.business.price = w.Config.industries.kaffebar.referencePrice * 4;
  for (var i = 0; i < 60; i++) { s.day++; w.Satisfaction.tick(s, { demand: 10, lostCustomers: 0 }); }
  assert.ok(s.satisfaction.value < 50, 'lav tilfredshet');
  assert.ok(s.satisfaction.reviews.length > 0, 'anmeldelser');
  assert.ok(w.Satisfaction.demandFactor(s) < 1, 'færre kunder');
  T.noNaN(s.satisfaction);
});

test('Fase 36: samfunnsroller tar timer, gir innflytelse og krever valgkamp', function () {
  var w = T.world();
  var s = game(w);
  s.personalWealth = 1e7;
  var key = Object.keys(s.hours).sort(function (a, b) { return s.hours[b] - s.hours[a]; })[0];
  s.hours[key] -= 3;   // frigjør tre timer
  var free = w.Engine.freeHours(s);
  assert.ok(w.Society.take(s, 'naering'));
  assert.near(w.Engine.freeHours(s), free - 0.5, 1e-9);
  assert.ok(w.Society.problem(s, 'bystyre'), 'krever innflytelse');
  s.person.influence = 10;
  assert.equal(w.Society.problem(s, 'storting') !== null, true);
  assert.ok(w.Society.take(s, 'bystyre'));
  assert.ok(s.person.campaign, 'valgkamp');
  assert.ok(!w.Society.holds(s, 'bystyre'));
  s.day = s.person.campaign.until;
  w.Society.tick(s);
  assert.equal(s.person.campaign, null);
  // Månedlig innflytelse
  var inf = s.person.influence;
  s.day = Math.ceil(s.day / 30) * 30;
  w.Society.tick(s);
  assert.above(s.person.influence, inf);
  assert.ok(w.Society.quit(s, 'naering'));
  assert.ok(!w.Society.holds(s, 'naering'));
});

test('Fase 36: rekordtavla husker beste dag, største oppkjøp og vekst', function () {
  var w = T.world();
  var s = game(w);
  T.run(w, s, 60);
  var rows = w.Records.list(s);
  var day = rows.find(function (r) { return r.key === 'bestDay'; });
  assert.above(day.value, 0);
  assert.ok(day.day >= 1);
  w.Records.deal(s, 5e6, 'Testkjøp');
  w.Records.deal(s, 2e6, 'Mindre');
  var deal = w.Records.list(s).find(function (r) { return r.key === 'biggestDeal'; });
  assert.equal(deal.value, 5e6);
  assert.equal(deal.text, 'Testkjøp');
  s.yearHistory = [{ year: 1, valuation: 1e6 }, { year: 2, valuation: 3e6 }, { year: 3, valuation: 4e6 }];
  var g = w.Records.growth(s);
  assert.equal(g.year, 2);
  assert.near(g.value, 2, 1e-9);
});

test('Fase 36: memoarene har ett kapittel per generasjon', function () {
  var w = T.world();
  var s = game(w);
  T.run(w, s, 400);
  var m = w.Timeline.memoir(s);
  assert.ok(m.title.indexOf('Bønna') >= 0);
  assert.ok(m.chapters.length >= 1);
  assert.ok(m.chapters[0].lines.length >= 1, 'minst starten');
  assert.ok(m.epilogue.length >= 1);
  var text = w.Timeline.memoirText(s);
  assert.ok(text.indexOf('Kapittel 1') >= 0);
});
