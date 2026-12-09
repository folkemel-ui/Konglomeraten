// Fase 49: Oversikt – emnet følger med fanetallene, og Marked sier når leveransen kommer.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Oversikt 49: fanetall med råd har emnet fra rådet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e7;
  w.DevTools.apply(s, 'unlock');
  w.DevTools.apply(s, 'subsidiary', null, w.rand);
  T.run(w, s, 40);
  s.subsidiaries.forEach(function (x) { x.management = 'none'; });
  var k = w.Advisor.tabFigures(s).filter(function (f) { return f.tab === 'konsern'; })[0];
  assert.equal(k.topic, 'leaderless');
  var todo = w.Advisor.todo(s, 3);
  assert.ok(todo.some(function (it) { return it.topic === k.topic; }), 'samme emne står i «Gjør nå»: ' + todo.map(function (t) { return t.topic; }));
  w.Advisor.tabFigures(s).forEach(function (f) { if (f.tone === 'neutral') assert.equal(f.topic, null, f.tab); });
});

test('Oversikt 49: Marked-ruten sier når råvarene kommer', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.ui.unlocked.marked = 1;
  var m = function () { return w.Advisor.tabFigures(s).filter(function (f) { return f.tab === 'marked'; })[0].value; };
  s.supply.orders = [];
  assert.ok(!/levering/.test(m()), 'uten bestilling: ' + m());
  s.supply.orders = [{ id: 1, qty: 10, unitPrice: 1, eta: s.day + 1, arrival: s.day + 1, delayed: false }];
  assert.ok(/levering i morgen/.test(m()), m());
  s.supply.orders[0].arrival = s.day + 4; s.supply.orders[0].eta = s.day + 4;
  assert.ok(/levering om 4 d/.test(m()), m());
  s.supply.orders[0].delayed = true;
  assert.ok(/levering forsinket/.test(m()), m());
});
