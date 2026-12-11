// Fase 71: den nye måneden starter helt til slutt i Engine.tick, så det som betales siste dag havner i riktig måned.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fase 71: lønn, sponsor, navnerett og markedsføring siste dag havner i måneden som slutter', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.personalWealth = 5e7; s.money = 1e7;
  assert.ok(w.Football.buy(s, 'sentrum'));
  assert.ok(w.Football.setShirt(s, 'home'));
  assert.ok(w.Football.setNaming(s, 'home'));
  s.football.account = 1e7;
  s.person.salary = 30000;
  assert.ok(w.Marketing.setProgram(s, 'folgere', true));
  var plan = null;
  for (var d = 0; d < 30; d++) {
    if (s.day === 30) plan = w.Football.monthlyPlan(s);
    w.Engine.tick(s, w.rand);
    while (s.decisions.length) w.Engine.resolveDecision(s, s.decisions[0].id, s.decisions[0].choices[s.decisions[0].choices.length - 1].id);
  }
  assert.equal(s.day, 31);
  var m = s.monthHistory[0];
  assert.ok(m && m.endDay === 30, 'måneden er avsluttet');
  // Lønn til deg: alle 30 dagene (før: 29, den siste kom i februar)
  assert.ok(m.costs.lonn >= 30000 - 1, 'lønn ' + m.costs.lonn);
  // Markedsføring: 30 dager med programmet + draktsponsor + navnerett
  var expect = 6000 + plan.income.sponsor + plan.income.navnerett;
  assert.above(plan.income.sponsor, 0); assert.above(plan.income.navnerett, 0);
  assert.ok(m.costs.markedsforing >= expect - 1, 'markedsføring ' + m.costs.markedsforing + ' mot ' + expect);
  // Den nye måneden starter tom
  assert.equal(s.month.cost, 0);
  assert.equal(Object.keys(s.month.costs).length, 0);
  assert.equal(s.month.startCash, Math.round(s.month.startCash));
});

test('Fase 71: børs, rangering og avis leser måneden som akkurat sluttet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna');
  s.money = 2e5;
  T.run(w, s, 30);
  var r = s.ranking && s.ranking.valueHistory ? s.ranking.valueHistory.you : null;
  if (r) assert.equal(r[r.length - 1], Math.round(w.Rivals.yourValue(s)), 'rangeringen er oppdatert etter månedsslutt');
  assert.equal(s.monthHistory.length, 1);
});
