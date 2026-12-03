// Fase 15: én kanal for råd og varsler – varsellinjen gjentar ikke «Nå bør du».
var T = require('./run');
var test = T.test, assert = T.assert;

function overdueGame(w) {
  var s = w.Engine.newGame('kaffebar');
  w.Engine.addBill(s, 'other', 'Testregning', 5000, s.day - 1);
  s.bills[s.bills.length - 1].overdue = true;
  return s;
}

test('Varsler: forfalt regning gir varsel og råd med samme emne', function () {
  var w = T.world();
  var s = overdueGame(w);
  var a = w.Advisor.alerts(s);
  assert.ok(a.some(function (x) { return x.topic === 'bills' && x.tab === 'drift'; }), 'varsel om regningen');
  assert.equal(w.Advisor.status(s).topic, 'bills');
});

test('Varsler: linjen i Drift gjentar ikke rådet, men andre faner viser det', function () {
  var w = T.world();
  var s = overdueGame(w);
  assert.equal(w.Advisor.alertLine(s, 'drift').filter(function (x) { return x.topic === 'bills'; }).length, 0, 'skjult i Drift');
  assert.ok(w.Advisor.alertLine(s, 'logg').some(function (x) { return x.topic === 'bills'; }), 'vises i Logg');
});

test('Varsler: lukkede varsler står ikke i linjen', function () {
  var w = T.world();
  var s = overdueGame(w);
  var id = w.Advisor.alerts(s)[0].id;
  s.ui.dismissed[id] = s.day;
  assert.ok(!w.Advisor.alertLine(s, 'logg').some(function (x) { return x.id === id; }));
});

test('Varsler: hvert varsel har emne, fane og tekst', function () {
  var w = T.world();
  var s = overdueGame(w);
  s.person.stress = 95; s.person.health = 10; s.adminBacklog = 99;
  w.Advisor.alerts(s).forEach(function (a) {
    assert.ok(a.id && a.topic && a.tab && a.text && a.cls, JSON.stringify(a));
  });
});
