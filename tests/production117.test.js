// Fase 117: automatisk produksjon bruker ledig kapasitet på rolige dager når varen holder seg, ansatte-regnestykket
// ser de neste dagene, og ordene for «tomme hyller» passer bransjen.
var T = require('./run');
var test = T.test, assert = T.assert;

// Lørdag (dag 1 er mandag) i et nytt spill, med produksjonstimer slik at kapasiteten ligger mellom helg og hverdag.
function tight(w, industry) {
  var E = w.Engine, s = E.newGame(industry, 'Test', 'Kari Berg');
  s.day = 6;
  s.business.stock = 0;
  for (var h = 1; h <= 24; h++) {   // timene settes direkte (over 10 t) for å treffe kapasiteten
    s.hours.production = h;
    var d = E.demandAhead(s, w.Config.production.lookAhead), cap = E.capacity(s);
    var peak = Math.max.apply(null, d), sum = d.reduce(function (a, b) { return a + b; }, 0);
    if (cap < peak && cap > d[0] * 1.1 && cap * d.length > sum) return { s: s, d: d, cap: cap };
  }
  return null;
}

test('Produksjon 117: appen lager på lager i helgen før travle hverdager', function () {
  var w = T.world(), E = w.Engine;
  // Gjør hverdagene travle nok til at kapasiteten ikke rekker: høyere baseDemand på denne testverdenen.
  w.Config.industries.app.baseDemand *= 6;
  var t = tight(w, 'app');
  assert.ok(t, 'fant timer der kapasiteten ligger mellom helg og hverdag');
  assert.equal(E.calendar(t.s.day).weekday, 'lørdag');
  var old = Math.ceil(E.expectedDemand(t.s) * 1.05);
  var target = E.autoProductionTarget(t.s);
  assert.above(target, old, 'lager mer enn dagens kunder');
  // Lageret teller: med nok på lager trengs mindre.
  t.s.business.stock = 1000;
  assert.equal(E.autoProductionTarget(t.s), 0);
});

test('Produksjon 117: uten travle dager er målet som før', function () {
  var w = T.world(), E = w.Engine;
  var s = E.newGame('app', 'Test', 'Kari Berg');
  s.hours.production = 10;
  var d = E.demandAhead(s, 7);
  assert.ok(Math.max.apply(null, d) * w.Config.production.aheadMargin < E.capacity(s), 'god plass');
  assert.equal(E.autoProductionTarget(s), Math.ceil(E.expectedDemand(s) * 1.05) - s.business.stock);
});

test('Produksjon 117: kaffebaren lager ikke på forhånd (varen holder seg ikke)', function () {
  var w = T.world(), E = w.Engine;
  w.Config.industries.kaffebar.baseDemand *= 6;
  var s = E.newGame('kaffebar', 'Test', 'Kari Berg');
  s.day = 3;   // onsdag, helgen er travel
  s.hours.production = 1;
  assert.ok(!E.canStockAhead(s));
  assert.equal(E.autoProductionTarget(s), Math.max(0, Math.ceil(E.expectedDemand(s) * 1.05) - s.business.stock));
  // Ansatte-regnestykket ser den travleste dagen
  var d = E.demandAhead(s, 7);
  assert.near(E.productionNeed(s), Math.max.apply(null, d), 1e-9);
});

test('Produksjon 117: demandAhead legger dagen tilbake og følger helgen', function () {
  var w = T.world(), E = w.Engine;
  var s = E.newGame('app', 'Test', 'Kari Berg');
  var day = s.day, d = E.demandAhead(s, 7);
  assert.equal(s.day, day);
  assert.equal(d.length, 7);
  assert.near(d[0], E.expectedDemand(s), 1e-9);
  // Appen har færre kunder i helgen (dag 6 og 7 er lørdag og søndag)
  assert.below(d[5], d[0]);
});

test('Produksjon 117: produksjonsfolk er ikke ledige når de trengs til lageret før hverdagene', function () {
  var w = T.world(), E = w.Engine;
  w.Config.industries.app.baseDemand *= 6;
  var t = tight(w, 'app');
  var perHour = E.capacity(t.s) / Math.max(1e-9, E.totalHours(t.s, 'production'));
  var prod = w.Staff.roleBalance(t.s).find(function (r) { return r.role === 'production'; });
  assert.above(prod.need, E.expectedDemand(t.s) / perHour, 'trenger mer enn dagens kunder');
});

test('Produksjon 117: ordene for tomme hyller passer bransjen', function () {
  var w = T.world(), E = w.Engine;
  assert.equal(E.shortage(E.newGame('app', 'A', 'B')).went, 'får ikke lisens');
  assert.equal(E.shortage(E.newGame('verksted', 'A', 'B')).went, 'får ikke time');
  assert.equal(E.shortage(E.newGame('kaffebar', 'A', 'B')).label, 'Fulle hyller');
});

test('Produksjon 117: varselet om kundeklubben peker på kapasiteten når produksjonen går for fullt', function () {
  var w = T.world(), E = w.Engine;
  var s = E.newGame('app', 'Test', 'Kari Berg');
  s.club.members = 200;
  s.club.days = [];
  for (var i = 0; i < 10; i++) s.club.days.push([1, 6, 5]);
  s.business.autoProduction = true;
  var a = w.Advisor.alerts(s).find(function (x) { return x.id === 'club-empty'; });
  assert.ok(a, 'varselet står');
  assert.ok(a.text.indexOf('får ikke lisens') >= 0, a.text);
  assert.ok(a.text.indexOf('Kapasiteten rekker ikke') >= 0, a.text);
  assert.equal(a.focus, 'hours-row-production');
  s.business.autoProduction = false;
  s.business.production = 0;
  a = w.Advisor.alerts(s).find(function (x) { return x.id === 'club-empty'; });
  assert.ok(/Lag mer\.$/.test(a.text), a.text);
});
