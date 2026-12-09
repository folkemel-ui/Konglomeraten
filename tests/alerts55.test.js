// Fase 55: varsler og fanemerker fra samme liste, regninger samlet, lukking per nivå og pause ved fare.
var T = require('./run');
var test = T.test, assert = T.assert;

function withBills(w, n) {
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 20);
  s.bills = [];
  for (var i = 0; i < n; i++) {
    w.Engine.addBill(s, 'other', 'Regning ' + (i + 1), 1000 * (i + 1), s.day - 3 - i);
    s.bills[s.bills.length - 1].overdue = true;
  }
  return s;
}

test('Varsler 55: forfalte regninger er ett varsel med sum, frist og «Betal alle»', function () {
  var w = T.world();
  var s = withBills(w, 3);
  var bills = w.Advisor.alerts(s).filter(function (a) { return a.topic === 'bills'; });
  assert.equal(bills.length, 1);
  var a = bills[0];
  assert.equal(a.id, 'bills');
  assert.equal(a.count, 3);
  assert.equal(a.pay, 'Betal alle');
  assert.ok(/3 forfalte regninger, 6.000 kr – første frist om 9 dager/.test(a.text), a.text);
  assert.equal(w.Advisor.tabCounts(s).drift.n >= 3, true);
  assert.ok(/første frist om 9 dager/.test(w.Advisor.status(s).text), w.Advisor.status(s).text);
});

test('Varsler 55: fanemerkene teller bare det som står i varslene', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  w.DevTools.apply(s, 'unlock');
  s.person.stress = 82;
  var counts = w.Advisor.tabCounts(s), alerts = w.Advisor.alerts(s);
  Object.keys(counts).forEach(function (tab) {
    var n = alerts.filter(function (a) { return a.tab === tab; }).reduce(function (t, a) { return t + (a.count || 1); }, 0);
    assert.equal(counts[tab].n, n, tab);
  });
  assert.ok(alerts.some(function (a) { return a.topic === 'stress' && a.cls === 'warn'; }), 'stress 82 gir varsel (samme grense som merket)');
  s.person.stress = 90;
  assert.ok(w.Advisor.alerts(s).some(function (a) { return a.topic === 'stress' && a.cls === 'bad'; }));
});

test('Varsler 55: et lukket varsel kommer tilbake bare når det blir verre', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e7;
  w.DevTools.apply(s, 'subsidiary', null, w.rand);
  w.DevTools.apply(s, 'subsidiary', null, w.rand);
  w.DevTools.apply(s, 'subsidiary', null, w.rand);
  s.subsidiaries.forEach(function (x, i) { x.management = i < 2 ? 'none' : 'self'; });
  var get = function () { return w.Advisor.alerts(s).filter(function (a) { return a.topic === 'leaderless'; })[0]; };
  var a = get();
  assert.equal(a.id, 'leaderless');
  w.Advisor.dismiss(s, a);
  assert.ok(w.Advisor.isDismissed(s, get()), 'lukket');
  s.subsidiaries[0].management = 'self';
  assert.ok(w.Advisor.isDismissed(s, get()), 'bedre: fortsatt lukket (samme id)');
  s.subsidiaries.forEach(function (x) { x.management = 'none'; });
  assert.ok(!w.Advisor.isDismissed(s, get()), 'verre: vises igjen');
});

test('Varsler 55: pause ved fare én gang per regning', function () {
  var w = T.world();
  var s = withBills(w, 1);
  assert.equal(w.Advisor.dangerBill(s, 5), null, '11 dager igjen: ingen pause');
  s.day += 7;   // 4 dager igjen
  var b = w.Advisor.dangerBill(s, 5);
  assert.ok(b, 'pause ved 5 dager');
  assert.equal(w.Advisor.dangerBill(s, 0), null, 'av');
  w.Advisor.markDanger(s, b);
  assert.equal(w.Advisor.dangerBill(s, 5), null, 'bare én gang');
});
