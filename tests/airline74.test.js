// Fase 74: flyselskapet – oppstart, flåten, ruter, belegg, penger og verdi.
var T = require('./run');
var test = T.test, assert = T.assert;

function group(w, markets) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 2e9;
  (markets || ['sverige', 'tyskland']).forEach(function (m) { assert.ok(w.Group.establish(s, 'kaffebar', m), m); });
  return s;
}

test('Fly 74: oppstart krever tre land og penger fra kassa', function () {
  var w = T.world();
  var s = group(w, ['sverige']);
  assert.ok(/minst 3 land/.test(w.Airline.startProblem(s)));
  s = group(w);
  s.groupName = 'Nordstjerne';
  var pw = s.personalWealth, money = s.money;
  assert.ok(w.Airline.start(s));
  assert.equal(s.airline.name, 'Nordstjerne Air');
  assert.equal(money - s.money, w.Config.airline.startCost);
  assert.equal(s.personalWealth, pw, 'ikke privat formue');
  assert.equal(s.month.invest, w.Config.airline.startCost);
  assert.ok(/finnes/.test(w.Airline.startProblem(s)));
});

test('Fly 74: rekkevidden bestemmer rutene, flytimene begrenser avgangene', function () {
  var w = T.world(), A = w.Airline;
  var s = group(w);
  A.start(s);
  assert.ok(/Kjøp/.test(A.routePlan(s, 'tyskland', 'regional', 4).problem));
  A.buyPlane(s, 'regional');
  assert.ok(/når ikke så langt/.test(A.routePlan(s, 'usa', 'regional', 1).problem));
  assert.ok(/når ikke så langt/.test(A.routePlan(s, 'australia', 'long', 1).problem), 'Australia er for langt');
  var p = A.routePlan(s, 'tyskland', 'regional', 4, A.fairPrice('tyskland'));
  assert.equal(p.problem, null);
  assert.ok(p.max >= 4 && p.max <= 28);
  assert.ok(A.openRoute(s, 'tyskland', 'regional', p.max));
  assert.ok(/fullt booket|Høyst/.test(A.routePlan(s, 'uk', 'regional', 4).problem), 'flyet er brukt opp');
  assert.ok(/trengs på rutene/.test(A.sellProblem(s, 'regional')));
  assert.ok(A.setRoute(s, s.airline.routes[0].id, { weekly: 2 }));
  assert.equal(A.sellProblem(s, 'regional') !== null, true, 'fortsatt i bruk');
  assert.near(A.distance('norge', 'usa'), 5913, 30);
});

test('Fly 74: belegget avgjør – fullt fly tjener, halvtomt fly taper', function () {
  var w = T.world(), A = w.Airline;
  var s = group(w);
  A.start(s); A.buyPlane(s, 'medium');
  s.day = 91;   // april: vanlig sesong (fase 75)
  var sug = A.suggest(s, 'usa', 'medium');
  var good = A.routePlan(s, 'usa', 'medium', sug.weekly, sug.price);
  var bad = A.routePlan(s, 'usa', 'medium', 4, A.fairPrice('usa'));
  assert.above(good.week.load, 0.9);
  assert.above(good.monthly, 0);
  assert.below(bad.week.load, 0.6);
  assert.below(bad.monthly, 0);
  // Tynne marginer: selv den beste prisen gir under halvparten i margin
  assert.below(good.week.profit / good.week.rev, 0.5);
  // Flere datterselskaper i landet gir flere forretningsreisende
  var d0 = A.baseDemand(s, 'usa');
  w.Group.establish(s, 'kaffebar', 'usa');
  assert.above(A.baseDemand(s, 'usa'), d0);
});

test('Fly 74: penger, månedstall, verdi og ingen NaN etter et halvt år', function () {
  var w = T.world(), A = w.Airline;
  var s = group(w);
  s.lastMonthProfit = 5e6; s.lastMonthOperating = 5e6;
  A.start(s); A.buyPlane(s, 'regional'); A.buyPlane(s, 'medium');
  var value0 = w.Engine.operatingValue(s);
  ['tyskland', 'uk', 'sverige'].forEach(function (m) { var g = A.suggest(s, m, 'regional'); assert.ok(A.openRoute(s, m, 'regional', g.weekly, g.price), m); });
  var e = A.suggest(s, 'emiratene', 'medium'); assert.ok(A.openRoute(s, 'emiratene', 'medium', e.weekly, e.price));
  assert.near(A.assetValue(s), (40e6 + 120e6) * 0.7, 1);
  T.run(w, s, 180);
  var a = s.airline;
  assert.ok(a.last && a.last.pax > 0, 'passasjerer');
  assert.ok(a.last.load > 0 && a.last.load <= 1);
  assert.equal(a.history.length, 6);
  assert.ok(a.routes.every(function (r) { return r.last && r.last.seats > 0; }));
  assert.ok(a.fuel >= 0.6 && a.fuel <= 1.6);
  assert.above(s.monthHistory[s.monthHistory.length - 1].subRevenue, 0, 'omsetningen føres som konsern');
  T.noNaN(a); T.noNaN(A.figures(s));
  assert.above(A.prestige(s), 0);
  assert.ok(isFinite(w.Engine.valuation(s)));
  assert.ok(w.Engine.operatingValue(s) > 0 && value0 > 0);
});
