// Fase 68: tall per sted, anmeldelser, regionkontor og franchise i utlandet.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fase 68: tall per utsalgssted fordeler forrige måned', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 1e6;
  assert.equal(w.Engine.outletStats(s).rows[0].revenue, null, 'ingen tall før første måned');
  w.Engine.openOutlet(s, 'sentrum'); w.Engine.openOutlet(s, 'forstad');
  s.monthHistory.push({ month: 1, revenue: 300000, subRevenue: 0, costs: { varer: 90000 } });
  var st = w.Engine.outletStats(s);
  assert.equal(st.rows.length, 3);
  var sum = st.rows.reduce(function (a, r) { return a + r.revenue; }, 0);
  assert.near(sum, 300000, 3);
  assert.above(st.rows[1].revenue, st.rows[2].revenue, 'sentrum selger mer enn forstaden');
  assert.equal(st.rows[1].rent, Math.round(w.Engine.industry(s).outletRent * 1.9));
  st.rows.forEach(function (r) { assert.equal(r.profit, r.revenue - r.goods - r.rent); });
});

test('Fase 68: flytte og legge ned et utsalgssted', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 1e6;
  w.Engine.openOutlet(s, 'forstad'); w.Engine.openOutlet(s, 'nabolag');
  var money = s.money, cost = w.Engine.moveCost(s, 'sentrum');
  assert.ok(w.Engine.moveOutlet(s, 1, 'sentrum'));
  assert.equal(s.business.outletList[0], 'sentrum');
  assert.equal(money - s.money, cost);
  assert.ok(!w.Engine.moveOutlet(s, 1, 'sentrum'), 'samme sted igjen går ikke');
  assert.ok(w.Engine.closeOutlet(s, 1));
  assert.equal(s.business.outlets, 2);
  assert.equal(s.business.outletList.join(), 'nabolag');
  assert.ok(!w.Engine.closeOutlet(s, 0), 'hovedbutikken kan ikke legges ned');
});

test('Fase 68: svar på anmeldelser', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  var sat = w.Satisfaction.ensure(s);
  sat.reviews = [{ day: s.day, stars: 2, text: 'Tomt.', who: 'Ola N.' }, { day: s.day, stars: 5, text: 'Bra', who: 'Kari N.' }, { day: s.day, stars: 1, text: 'Dyrt', who: 'Per N.' }];
  var v = sat.value, rep = s.reputation, money = s.money;
  assert.ok(w.Satisfaction.reply(s, 0, 'compensate'));
  assert.near(sat.value, v + 4, 0.001);
  assert.above(s.reputation, rep);
  assert.equal(money - s.money, w.Satisfaction.replyCost(s, 'compensate'));
  assert.equal(w.Satisfaction.replyProblem(s, 0, 'sorry'), 'Allerede besvart');
  assert.ok(/høyst 3 stjerner/.test(w.Satisfaction.replyProblem(s, 1, 'sorry')));
  rep = s.reputation;
  assert.ok(w.Satisfaction.reply(s, 2, 'ignore'));
  assert.below(s.reputation, rep);
  sat.reviews.push({ day: s.day - 30, stars: 1, text: 'x', who: 'y' });
  assert.ok(/For gammel/.test(w.Satisfaction.replyProblem(s, 3, 'sorry')));
});

function group(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 5e7;
  ['norge', 'sverige', 'danmark'].forEach(function (m) { w.Group.establish(s, 'kaffebar', m); });
  w.Group.establish(s, 'bakeri', 'usa');
  return s;
}

test('Fase 68: regionkontor – krav, direktør og bonus', function () {
  var w = T.world();
  var s = group(w);
  assert.ok(/minst 3 selskaper/.test(w.Group.regionProblem(s, 'amerika')));
  assert.equal(w.Group.regionProblem(s, 'norden'), null);
  s.directorCandidates = [{ id: 501, name: 'Region Sjef', skill: 4, personality: 'lojal', salary: 40000 }];
  var sub = s.subsidiaries[0], before = w.Group.expected(s, sub).revenue;
  assert.ok(w.Group.appointRegion(s, 'norden', 'candidate', 501));
  assert.equal(s.directorCandidates.length, 0);
  assert.near(w.Group.expected(s, sub).revenue / before, 1.04, 0.0001);
  assert.equal(w.Group.regionFactor(s, s.subsidiaries[3]), 1, 'USA er ikke med');
  assert.equal(w.Group.regionSalary(s.regions.norden), 60000);
  // En direktør fra et selskap kan flyttes opp
  var t = s.subsidiaries[1];
  t.director = { id: 502, name: 'Flink Leder', skill: 5, personality: 'lojal', salary: 30000 }; t.management = 'director';
  assert.ok(w.Group.appointRegion(s, 'norden', 'sub', t.id));
  assert.equal(s.regions.norden.director.name, 'Flink Leder');
  assert.equal(t.management, 'none');
});

test('Fase 68: regiondirektøren ansetter og utvider ved månedsslutt', function () {
  var w = T.world();
  var s = group(w);
  s.directorCandidates = [{ id: 601, name: 'A', skill: 3, personality: 'lojal', salary: 20000 }];
  w.Group.appointRegion(s, 'norden', 'candidate', 601);
  s.subsidiaries.forEach(function (x) { x.management = 'none'; x.lastMonthProfit = 50000; });
  s.directorCandidates = [{ id: 602, name: 'B', skill: 4, personality: 'lojal', salary: 20000 }, { id: 603, name: 'C', skill: 3, personality: 'forsiktig', salary: 18000 }];
  var money = s.money;
  w.Group.regionMonthly(s);
  var o = s.regions.norden;
  var withDir = s.subsidiaries.filter(function (x) { return x.management === 'director'; }).length;
  assert.ok(o.last.hired >= 1, 'minst én ansatt');
  assert.equal(o.last.hired, withDir, 'bare de som ble ansatt, har direktør');
  assert.equal(s.subsidiaries[3].management, 'none', 'USA hører ikke til regionen');
  assert.below(s.money, money);
  T.noNaN(o.last);
  w.Group.setRegionAuto(s, 'norden', 'leaders', false);
  assert.equal(s.regions.norden.auto.leaders, false);
  assert.ok(w.Group.closeRegion(s, 'norden'));
  assert.equal(s.regions.norden, undefined);
});

test('Fase 68: franchise i utlandet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  w.Franchise.ensure(s);
  assert.ok(/Minst 3 franchiser/.test(w.Franchise.abroadProblem(s, 'sverige')));
  s.franchise.list = [1, 2, 3].map(function (i) { return { id: i, town: 'By' + i, quality: 1, day: 0, month: 0, total: 0 }; });
  s.reputation = 70; s.brand = 30;
  assert.equal(w.Franchise.abroadProblem(s, 'sverige'), null);
  assert.equal(w.Franchise.abroadProblem(s, 'norge'), 'Norge er hjemmemarkedet');
  var plan = w.Franchise.abroadPlan(s, 'sverige'), money = s.money;
  assert.above(plan.fee, 0); assert.above(plan.monthly, 0);
  var f = w.Franchise.sellAbroad(s, 'sverige');
  assert.ok(f);
  assert.equal(s.money - money, plan.fee);
  assert.ok(w.Franchise.abroadMarkets(s).indexOf('sverige') < 0);
  assert.equal(w.Franchise.abroadProblem(s, 'sverige'), 'Landet er allerede solgt');
  for (var d = 0; d < 30; d++) w.Franchise.tick(s);
  var royalty = w.Franchise.monthly(s);
  assert.above(royalty, 0);
  assert.above(f.lastMonth, 0);
  s.money = 1e9;
  assert.ok(w.Franchise.terminateAbroad(s, f.id));
  assert.equal(w.Franchise.abroad(s).length, 0);
});
