// Fase 103: flyselskapet – prisene følger sesongen («Juster alle priser» og automatisk pris).
var T = require('./run');
var test = T.test, assert = T.assert;

function airline(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 2e9;
  ['sverige', 'tyskland'].forEach(function (m) { assert.ok(w.Group.establish(s, 'kaffebar', m), m); });
  var A = w.Airline;
  A.start(s); A.buyPlane(s, 'regional'); A.buyPlane(s, 'medium');
  ['tyskland', 'uk', 'sverige'].forEach(function (m) { assert.ok(A.openRoute(s, m, 'regional', 4, A.fairPrice(m))); });
  assert.ok(A.openRoute(s, 'emiratene', 'medium', 2, A.fairPrice('emiratene')));
  return s;
}

test('Fly 103: «Juster alle priser» setter hver rute til den beste prisen og gir aldri mindre', function () {
  var w = T.world(), A = w.Airline;
  var s = airline(w);
  s.day = 6 * 30 + 10;   // juli: en annen sesong enn den vanlige prisen er laget for
  var plan = A.pricePlan(s);
  assert.ok(plan.changes.length >= 1, 'noe å justere');
  plan.changes.forEach(function (x) {
    var r = A.route(s, x.id);
    assert.equal(x.from, r.price);
    assert.equal(x.price, A.bestPrice(s, r.to, r.type, r.weekly));
    assert.ok(x.gain >= 0, 'aldri dårligere');
  });
  var before = A.figures(s).profitMonth;
  var n = s.log.length;
  A.priceAll(s);
  assert.ok(A.figures(s).profitMonth >= before - 1);
  assert.equal(A.pricePlan(s).changes.length, 0, 'ingenting igjen å justere');
  assert.ok(/Prisene på \d+ ruter? er justert \(.+\), rundt .+ mer i måneden/.test(s.log[0].text), s.log[0].text);
  assert.equal(s.log.length, n + 1);
  T.noNaN(plan);
});

test('Fly 103: automatisk pris justerer på første dag i måneden, bare når bryteren er på', function () {
  var w = T.world(), A = w.Airline, E = w.Engine;
  var s = airline(w);
  assert.equal(s.airline.autoPrice, false);
  // Av: prisene står stille gjennom et sesongskifte
  var fixed = s.airline.routes.map(function (r) { return r.price; }).join();
  T.run(w, s, 75);
  assert.equal(s.airline.routes.map(function (r) { return r.price; }).join(), fixed);
  // På: prisene justeres med en gang, og igjen ved neste månedsskifte
  assert.ok(A.setAutoPrice(s, true));
  assert.equal(A.pricePlan(s).changes.length, 0, 'justert når bryteren slås på');
  while (E.calendar(s.day).dayOfMonth !== 30) T.run(w, s, 1);
  var m0 = E.calendar(s.day).month;
  // Gjør prisene gale, og se at de rettes på første dag i neste måned
  s.airline.routes.forEach(function (r) { r.price = Math.round(r.price * 1.6); });
  T.run(w, s, 2);   // dag 30 og dag 1: prisene justeres i tikket for første dag i måneden
  assert.ok(E.calendar(s.day).month !== m0 && E.calendar(s.day).dayOfMonth === 2, 'ny måned');
  assert.equal(A.pricePlan(s).changes.length, 0, 'rettet ved månedsskiftet');
  assert.ok(s.log.some(function (l) { return /Prisene er justert for \w+: /.test(l.text); }));
  // Av igjen
  A.setAutoPrice(s, false);
  s.airline.routes.forEach(function (r) { r.price = Math.round(r.price * 1.6); });
  T.run(w, s, 31);
  assert.ok(A.pricePlan(s).changes.length > 0, 'av: står som de er');
});

test('Fly 103: gamle lagringer får bryteren av', function () {
  var w = T.world();
  var s = airline(w);
  delete s.airline.autoPrice;
  var back = w.Engine.ensureFields(JSON.parse(JSON.stringify(s)));
  w.Airline.ensure(back);
  assert.equal(back.airline.autoPrice, false);
});
