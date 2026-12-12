// Fase 102: flyselskapet – tallene nå, ikke forrige måned, og riktige månedstall.
var T = require('./run');
var test = T.test, assert = T.assert;

function airline(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 2e9;
  ['sverige', 'tyskland'].forEach(function (m) { assert.ok(w.Group.establish(s, 'kaffebar', m), m); });
  var A = w.Airline;
  A.start(s); A.buyPlane(s, 'regional'); A.buyPlane(s, 'medium');
  ['tyskland', 'uk', 'sverige'].forEach(function (m) { var g = A.suggest(s, m, 'regional'); assert.ok(A.openRoute(s, m, 'regional', g.weekly, g.price), m); });
  var e = A.suggest(s, 'emiratene', 'medium'); assert.ok(A.openRoute(s, 'emiratene', 'medium', e.weekly, e.price));
  return s;
}

test('Fly 102: de faste kostnadene føres én gang, og rutene summerer seg til selskapet', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  // Spill til dagen før en månedsslutt, og følg kassa gjennom de neste 30 dagene
  var a = s.airline;
  while (!a.last) w.Engine.tick(s);   // til første månedsslutt
  assert.equal(Math.round(a.month.cost), 0, 'ny måned starter uten faste kostnader fra forrige');
  T.run(w, s, 30);
  var l = a.last, sum = a.routes.reduce(function (t, r) { return t + r.last.profit; }, 0);
  assert.near(l.profit + l.tax, sum, a.routes.length + 2, 'rutene (med sin del av de faste kostnadene) = selskapet før skatt');
  assert.near(l.rev - l.cost, sum, a.routes.length + 2);
  assert.ok(l.cost >= l.fixed);
  T.noNaN(l);
});

test('Fly 102: routesNow gir tallene nå med sesongen og en del av de faste kostnadene', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  var rn = A.routesNow(s), f = A.figures(s), a = s.airline;
  var total = a.routes.reduce(function (t, r) { return t + rn[r.id].profit; }, 0);
  assert.near(total, f.profitMonth, a.routes.length + 1, 'summen = selskapet nå');
  var fixed = a.routes.reduce(function (t, r) { return t + rn[r.id].fixed; }, 0);
  assert.near(fixed, A.fixedMonthly(s), a.routes.length + 1);
  a.routes.forEach(function (r) {
    var x = rn[r.id], wk = A.week(s, r);
    assert.near(x.load, wk.load, 1e-9);
    assert.equal(x.own, Math.round(wk.profit * 30 / 7));
    assert.equal(x.best, A.bestPrice(s, r.to, r.type, r.weekly));
    assert.ok(x.bestOwn >= x.own - 1, 'beste pris er minst like god');
    assert.equal(x.losing, x.bestOwn < 0);
  });
  // Sesongen slår inn med en gang, ikke først neste måned
  var se = w.Config.airline.season, low = se.indexOf(Math.min.apply(null, se)), high = se.indexOf(Math.max.apply(null, se));
  s.day = low * 30 + 15; var lowLoad = A.figures(s).load;
  s.day = high * 30 + 15; var highLoad = A.figures(s).load;
  assert.ok(lowLoad <= highLoad, lowLoad + ' / ' + highLoad);
  T.noNaN(rn);
});

test('Fly 102: en rute som taper ved alle priser er merket', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  var rn = A.routesNow(s), r = s.airline.routes.find(function (x) { return !rn[x.id].losing; });
  assert.ok(r && rn[r.id].bestOwn >= 0, 'minst én rute tjener penger');
  // Dyrt drivstoff: ingen pris dekker kostnadene
  s.airline.fuel = 40;
  var x = A.routesNow(s)[r.id];
  assert.ok(x.losing && x.bestOwn < 0, JSON.stringify(x));
});
