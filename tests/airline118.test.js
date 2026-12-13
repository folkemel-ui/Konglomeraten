// Fase 118: flyselskapet sier fra om tap – varsel for ruter som taper ved alle priser og underskudd forrige måned,
// og råd om «Juster alle priser» når det gir mer.
var T = require('./run');
var test = T.test, assert = T.assert;

function airline(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 2e9;
  ['sverige', 'tyskland'].forEach(function (m) { assert.ok(w.Group.establish(s, 'kaffebar', m), m); });
  var A = w.Airline;
  A.start(s); A.buyPlane(s, 'regional'); A.buyPlane(s, 'medium');
  ['tyskland', 'uk', 'sverige'].forEach(function (m) { var g = A.suggest(s, m, 'regional'); assert.ok(A.openRoute(s, m, 'regional', g.weekly, g.price), m); });
  s.ui.unlocked.konsern = 1;
  return s;
}
function alert(w, s) { return w.Advisor.alerts(s).find(function (x) { return x.id === 'airline'; }); }

test('Fly 118: ingen varsel når rutene går med overskudd', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  var t = A.trouble(s);
  assert.equal(t.losing.length, 0);
  assert.equal(t.loss, 0);
  assert.ok(!alert(w, s));
});

test('Fly 118: en rute som taper ved alle priser gir varsel med færre avganger som hjelper', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  var r = s.airline.routes.find(function (x) { return x.to === 'uk'; });
  // Alt for mange avganger: setene fylles ikke ved noen pris.
  var max = A.maxWeekly(s, 'uk', r.type);
  r.weekly = Math.max(r.weekly * 6, 12);
  if (max) r.weekly = Math.min(r.weekly, Math.max(max, 12));
  var t = A.trouble(s);
  var l = t.losing.find(function (x) { return x.id === r.id; });
  assert.ok(l, 'ruta taper: ' + JSON.stringify(A.routesNow(s)[r.id]));
  assert.ok(l.fix && l.fix.weekly < r.weekly && l.fix.profit > 0, 'færre avganger gir overskudd: ' + JSON.stringify(l.fix));
  var a = alert(w, s);
  assert.ok(a, 'varselet står');
  assert.equal(a.focus, 'air-row-uk');
  assert.ok(a.text.indexOf('London') >= 0 && /taper penger med \d+ avganger i uka, uansett pris/.test(a.text), a.text);
  assert.ok(/Med bare \d+ avgang(er)? i uka ville den gitt rundt .+ i måneden før faste kostnader\./.test(a.text), a.text);
});

test('Fly 118: underskudd forrige måned gir varsel', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  s.airline.last = { rev: 1e6, cost: 1.2e6, fixed: 1e5, tax: 0, pax: 100, seats: 100, load: 1, profit: -200000, day: s.day, fuel: 1, planes: 2, routes: 3 };
  var a = alert(w, s);
  assert.ok(a, 'varselet står');
  assert.equal(a.focus, 'airline-card');
  assert.ok(a.text.indexOf('underskudd forrige måned') >= 0, a.text);
});

test('Fly 118: rådet i Konsern foreslår nye priser når det gir mer, men ikke med automatisk prising', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  s.airline.routes.forEach(function (r) { r.price = Math.round(r.price * 0.5); });   // alt for billig
  var t = A.trouble(s);
  assert.above(t.priceGain, w.Config.airline.priceAdviceMin);
  var rules = w.Advisor.TAB_RULES.konsern.map(function (f) { return f(s); }).filter(Boolean);
  var adv = rules.find(function (x) { return x.topic === 'air-price'; });
  assert.ok(adv, 'rådet finnes');
  assert.equal(adv.action.focus, 'air-price-all');
  assert.ok(adv.text.indexOf('flyruter gir rundt') >= 0, adv.text);
  A.setAutoPrice(s, true);   // justerer med en gang og tar over
  rules = w.Advisor.TAB_RULES.konsern.map(function (f) { return f(s); }).filter(Boolean);
  assert.ok(!rules.find(function (x) { return x.topic === 'air-price'; }), 'ikke med automatisk prising');
});

test('Fly 118: trouble mellomlagres, men følger endringer i planen', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  var t1 = A.trouble(s);
  assert.ok(A.trouble(s) === t1, 'samme svar samme dag');
  s.airline.routes[0].price += 100;
  assert.ok(A.trouble(s) !== t1, 'ny pris gir nytt svar');
  var t2 = A.trouble(s);
  w.Engine.tick(s);
  if (w.Engine.calendar(s.day).dayOfMonth !== 1) assert.ok(A.trouble(s) === t2, 'samme måned: samme svar');
  T.run(w, s, w.Config.monthLength);
  assert.ok(A.trouble(s) !== t2, 'ny måned gir nytt svar');
});
