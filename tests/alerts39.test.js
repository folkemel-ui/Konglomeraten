// Fase 39: varsler bare i fanen de gjelder, utsettelse og balansen i hjemmebedriften.
var T = require('./run');
var test = T.test, assert = T.assert;

function withLeaderless(w) {
  var s = w.Engine.newGame('kaffebar');
  s.subsidiaries.push({ id: 1, name: 'Test AS', management: 'none', sector: 'kaffebar', market: 'norge' });
  return s;
}

function topics(list) { return list.map(function (a) { return a.topic; }); }

test('Fase 39: varselet om selskaper uten leder står bare i Konsern', function () {
  var w = T.world();
  var s = withLeaderless(w);
  assert.ok(topics(w.Advisor.alerts(s)).indexOf('leaderless') >= 0, 'varselet finnes');
  ['marked', 'finans', 'privat'].forEach(function (tab) {
    assert.ok(topics(w.Advisor.alertLine(s, tab)).indexOf('leaderless') < 0, 'leaderless i ' + tab);
  });
  // Den samlede Drift kan ta med andre faner
  assert.ok(topics(w.Advisor.alertLine(s, 'marked', ['konsern'])).indexOf('leaderless') >= 0);
});

test('Fase 39: forfalte regninger står i alle faner', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.bills.push({ id: 1, kind: 'rent', text: 'Husleie', amount: 7000, dueDay: 1, overdue: true });
  ['marked', 'finans', 'privat'].forEach(function (tab) {
    assert.ok(topics(w.Advisor.alertLine(s, tab)).indexOf('bills') >= 0, 'regningen mangler i ' + tab);
  });
});

test('Fase 39: utsatt varsel kommer tilbake neste måned, regninger kan ikke utsettes', function () {
  var w = T.world();
  var s = withLeaderless(w);
  s.day = 12;
  w.Advisor.snooze(s, 'leaderless');
  assert.equal(w.Advisor.snoozeUntil(s), 31);
  var a = w.Advisor.alerts(s).filter(function (x) { return x.topic === 'leaderless'; })[0];
  assert.ok(w.Advisor.snoozed(s, a));
  assert.ok(!w.Advisor.alertLine(s, 'konsern') || w.Advisor.alertLine(s, 'konsern').topic !== 'leaderless');
  s.day = 31;
  assert.ok(!w.Advisor.snoozed(s, a));
  assert.ok(!w.Advisor.snoozed(s, { topic: 'bills', everywhere: true }));
});

test('Fase 39: balansen i hjemmebedriften: kapasitet, for lite og for mye', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.day = 5;
  s.business.autoProduction = false;
  s.business.stock = 0;
  var demand = w.Engine.expectedDemand(s), cap = w.Engine.capacity(s);
  // For lite: planlagt produksjon langt under etterspørselen
  s.business.production = Math.floor(demand * 0.5);
  var hb = w.Advisor.homeBalance(s);
  assert.ok(hb.kind === 'short' || hb.kind === 'capacity', hb.kind);
  assert.ok(hb.lost >= 1);
  // For lite kapasitet: ingen produksjonstimer, men stor plan
  var oldCap = w.Engine.capacity;
  w.Engine.capacity = function () { return demand * 0.5; };
  s.business.production = Math.ceil(demand * 2);
  assert.equal(w.Advisor.homeBalance(s).kind, 'capacity');
  // For mye: stort lager
  w.Engine.capacity = function () { return demand * 3; };
  s.business.stock = Math.ceil(demand * 2);
  assert.equal(w.Advisor.homeBalance(s).kind, 'over');
  w.Engine.capacity = oldCap;
});
