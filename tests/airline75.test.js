// Fase 75: flyselskapet – leie, alder, sesong, konkurranse, sikring av drivstoff og koblinger til konsernet.
var T = require('./run');
var test = T.test, assert = T.assert;

function airline(w, day) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 2e9;
  ['sverige', 'tyskland'].forEach(function (m) { w.Group.establish(s, 'kaffebar', m); });
  if (day) s.day = day;
  assert.ok(w.Airline.start(s));
  return s;
}

test('Fly 75: leie er billig i starten og dyrere for hver måned; leide fly er ikke dine', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  var money = s.money;
  assert.ok(A.leasePlane(s, 'regional'));
  assert.equal(s.money, money, 'ingenting betales med en gang');
  var p = s.airline.planes[0];
  var r0 = A.leaseRent(s, p);
  assert.near(r0, 40e6 * 0.008, 1);
  s.day += 360;
  assert.above(A.leaseRent(s, p), r0 * 1.2);
  assert.equal(A.assetValue(s), 0, 'leid fly teller ikke i verdien');
  assert.ok(/Du har ingen egne/.test(A.sellProblem(s, 'regional')));
  assert.equal(A.returnProblem(s, 'regional'), null);
  assert.ok(A.returnLease(s, 'regional'));
  assert.equal(s.airline.planes.length, 0);
});

test('Fly 75: eldre fly koster mer i vedlikehold, er verdt mindre og står oftere på bakken', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  A.buyPlane(s, 'regional');
  var p = s.airline.planes[0], m0 = A.maintenance(s, p), v0 = A.planeValue(s, p);
  s.day += 360 * 10;
  assert.above(A.maintenance(s, p), m0 * 1.5);
  assert.below(A.planeValue(s, p), v0 * 0.5);
  // Mange dager med et gammelt fly: det står på bakken av og til, og ruten flys mindre de dagene
  var g = A.suggest(s, 'tyskland', 'regional');
  A.openRoute(s, 'tyskland', 'regional', g.weekly, g.price);
  var down = 0;
  for (var i = 0; i < 360; i++) { A.tick(s); if (p.down > s.day) { down++; assert.equal(A.availability(s, 'regional'), 0); } s.day++; }
  assert.above(down, 0, 'har stått på bakken');
});

test('Fly 75: sommer og jul er topper, vinteren er lav', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  s.day = 1; var jan = A.demand(s, 'uk', 1640);
  s.day = 181; var jul = A.demand(s, 'uk', 1640);
  s.day = 331; var des = A.demand(s, 'uk', 1640);
  assert.above(jul, jan * 1.5);
  assert.above(des, jan);
});

test('Fly 75: lavprisselskapet tar passasjerer – mest når prisen din er høy', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w, 181);
  A.buyPlane(s, 'regional');
  A.openRoute(s, 'uk', 'regional', 3, 2000);
  var rt = s.airline.routes[0], before = A.demand(s, 'uk', 2000);
  rt.lcc = { since: s.day, price: 1150 };
  assert.below(A.demand(s, 'uk', 2000), before * 0.7);
  assert.above(A.lccShare(rt.lcc, 2000), A.lccShare(rt.lcc, 1200));
  // Dukker opp på en lønnsom rute med fulle fly (sjekkes ved hver månedsslutt)
  rt.lcc = null;
  var came = false;
  for (var i = 0; i < 60 && !came; i++) { s.day = 210 + i * 30; rt.last = { rev: 1e7, profit: 3e6, load: 0.95 }; A.lccMonthly(s); came = !!rt.lcc; }
  assert.ok(came, 'lavprisselskapet kom');
  assert.equal(rt.lcc.price, Math.round(A.fairPrice('uk') * 0.7 / 10) * 10);
  assert.ok(s.news.list.some(function (n) { return /SkyBudget/.test(n.head); }));
});

test('Fly 75: drivstoffsikring låser prisen i et år', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  assert.ok(/Ingen ruter/.test(A.hedgeProblem(s)));
  A.buyPlane(s, 'medium');
  A.openRoute(s, 'usa', 'medium', 2, 6000);
  var fee = A.hedgeFee(s);
  assert.above(fee, 0);
  var money = s.money;
  assert.ok(A.hedgeFuel(s));
  assert.equal(money - s.money, fee);
  var locked = s.airline.hedge.rate;
  s.airline.fuel = 1.5;
  assert.equal(A.fuelPrice(s), locked);
  s.day += 361;
  A.unhedgeFuel(s);
  A.tick(s);
  assert.equal(s.airline.hedge, null);
  assert.near(A.fuelPrice(s), s.airline.fuel, 1e-9);
});

test('Fly 75: koblinger – rute til landet gir datterselskapene mer, verksted og bank gjør flyene billigere', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  w.Group.establish(s, 'hotell', 'uk');
  var hotel = s.subsidiaries.find(function (x) { return x.sector === 'hotell'; });
  var f0 = w.Group.expected(s, hotel).revenue, c0 = w.Group.varCostRate(s, hotel);
  A.buyPlane(s, 'regional'); A.leasePlane(s, 'regional');
  A.openRoute(s, 'uk', 'regional', 2, 1640);
  assert.near(w.Group.expected(s, hotel).revenue / f0, 1.03 * 1.1, 1e-6);
  assert.near(w.Group.varCostRate(s, hotel) / c0, 0.98, 1e-6);
  var p = s.airline.planes[0], lp = s.airline.planes[1], m0 = A.maintenance(s, p), l0 = A.leaseRent(s, lp);
  for (var i = 0; i < 6; i++) { w.Group.establish(s, 'verksted', 'norge'); w.Group.establish(s, 'bank', 'norge'); }
  s.subsidiaries.forEach(function (x) { if (x.sector === 'verksted' || x.sector === 'bank') x.level = 10; });
  assert.below(A.maintenance(s, p), m0);
  assert.below(A.leaseRent(s, lp), l0);
  assert.ok(A.links(s).some(function (l) { return l.id === 'hotel' && l.active; }));
  T.noNaN(A.links(s));
});

test('Fly 75: lagringer fra fase 74 får fly med alder', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  var a = s.airline;
  delete a.planes; delete a.nextPlane; delete a.hedge;
  a.fleet = { regional: 2, medium: 1, long: 0 };
  w.Engine.ensureFields(s);
  assert.equal(a.planes.length, 3);
  assert.equal(a.fleet.regional, 2);
  assert.ok(a.planes.every(function (p) { return !p.lease && p.day === a.founded; }));
});
