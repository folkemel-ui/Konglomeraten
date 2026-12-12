// Fase 124: tapte satellitter erstattes automatisk, sjansen forklart, og øvelser som senker risikoen ved ferden.
var T = require('./run');
var test = T.test, assert = T.assert;

function spaceGame(w, version) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.money = 50e9;
  assert.ok(w.Space.found(s), 'romselskapet startet');
  s.space.version = version;
  return s;
}
function monthEnd(w, s) {
  while (s.day % w.Config.monthLength !== 0) s.day += 1;
  w.SpaceBiz.monthly(s);
}

test('Rom 124: tapte satellitter erstattes automatisk, med samme oppgave', function () {
  var w = T.world(), B = w.SpaceBiz, c = w.Config.space.ventures.satellites;
  var s = spaceGame(w, 2);
  for (var i = 0; i < 10; i++) assert.ok(B.act(s, 'satellite', i < 3 ? 'obs' : 'kom'));
  var x = B.state(s);
  assert.equal(x.peak, 10);
  // Et tap: nettet er under fullt, og tapet har en pris
  x.sats -= 1; x.satsLost += 1; x.roles.kom -= 1; x.missing.push('kom');
  assert.equal(B.satsMissing(s), 1);
  assert.equal(B.lossCost(s), c.cost);
  assert.equal(B.replace(s), 0, 'av som standard');
  var money = s.money;
  assert.ok(B.setAuto(s, true));
  assert.equal(x.sats, 10, 'erstattet med en gang');
  assert.equal(x.roles.kom, 7);
  assert.near(money - s.money, c.cost, 1);
  assert.equal(B.satsMissing(s), 0);
});

test('Rom 124: erstatningen venter til kassa rekker, og gamle lagringer får et nett å holde oppe', function () {
  var w = T.world(), B = w.SpaceBiz, c = w.Config.space.ventures.satellites;
  var s = spaceGame(w, 2);
  s.space.ventures = { sats: 22, satsLost: 68, tourism: 0, paused: 0, base: { stage: 0, daysLeft: 0 }, roles: { kom: 22, obs: 0, nav: 0 } };
  var x = B.state(s);
  assert.equal(x.peak, c.max, 'tap gir et fullt nett å holde oppe');
  assert.equal(x.auto, false);
  s.money = c.cost + 1;
  B.setAuto(s, true);
  assert.equal(x.sats, 23, 'bare én rakk kassa');
  s.money = 10 * c.cost;
  monthEnd(w, s);
  assert.equal(x.sats, c.max, 'resten kjøpes ved månedsslutt, også om en ny ble truffet');
});

test('Rom 124: sjansen deles i delene og risikoen ved ferden', function () {
  var w = T.world(), S = w.Space;
  var s = spaceGame(w, 6);   // mannskap til Mars, risiko 0,15
  var v = S.current(s);
  v.parts.forEach(function (p, i) { s.space.parts[p.id] = { q: i === 0 ? 0.96 : 1 }; });
  var p = S.chanceParts(s);
  assert.near(p.parts, 0.96 * 0.4 + ((0.96 + v.parts.length - 1) / v.parts.length) * 0.6, 1e-9);
  assert.near(p.risk, v.risk, 1e-9);
  assert.equal(p.drill, 0);
  assert.near(p.chance, p.parts - v.risk, 1e-9);
  assert.equal(S.chance(s), p.chance);
});

test('Rom 124: øvelser tar bort en del av risikoen hver måned og stopper ved taket', function () {
  var w = T.world(), S = w.Space, d = w.Config.space.drill;
  var s = spaceGame(w, 6);
  var v = S.current(s);
  v.parts.forEach(function (p) { s.space.parts[p.id] = { q: 0.98 }; });
  var before = S.chance(s);
  assert.ok(S.setDrill(s, true));
  var cost = S.drillCost(s), bills = s.bills.length;
  assert.equal(cost, Math.round(v.build.cost * d.costShare / 100000) * 100000);
  // Én måned
  s.day = 30; S.tick(s, function () { return 0.5; });
  assert.equal(S.drillState(s).months, 1);
  assert.ok(s.bills.slice(bills).some(function (b) { return b.amount === cost; }), 'øvelsene betales');
  assert.near(S.chance(s) - before, v.risk * d.step, 1e-9);
  // Til taket
  for (var m = 2; m <= 8; m++) { s.day = 30 * m; S.tick(s, function () { return 0.5; }); }
  assert.equal(S.drillState(s).on, false, 'stanser selv ved taket');
  assert.near(S.drillCut(s), d.max, 1e-9);
  assert.ok(S.drillProblem(s), 'kan ikke øve mer');
  assert.near(S.chanceParts(s).drill, v.risk * d.max, 1e-9);
});

test('Rom 124: testraketten har ingen risiko å øve bort', function () {
  var w = T.world(), S = w.Space;
  var s = spaceGame(w, 0);
  assert.equal(S.current(s).risk, 0);
  assert.ok(S.drillProblem(s));
  assert.ok(!S.setDrill(s, true));
});
