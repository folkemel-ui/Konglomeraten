// Fase 116: purringer teller per dag, ikke per regning, og varselet om papirarbeidet sier hvor mange regninger som blir for sene.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) { return w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg'); }

test('Kreditt 116: mange purringer samme dag teller som én', function () {
  var w = T.world();
  var s = game(w);
  for (var i = 0; i < 50; i++) w.Credit.noteLate(s);
  assert.equal(w.Credit.lateCount(s), 1);
  s.day += 1;
  w.Credit.noteLate(s);
  assert.equal(w.Credit.lateCount(s), 2);
  var hist = w.Credit.calc(s).parts.find(function (p) { return p.id === 'history'; });
  assert.equal(hist.points, -2 * w.Config.credit.latePenalty);
  assert.equal(hist.text, 'Purringer 2 dager siste år');
});

test('Kreditt 116: mange regninger for sent i papirarbeidet gir én purring', function () {
  var w = T.world();
  var s = game(w);
  s.money = 1e9;
  for (var i = 0; i < 30; i++) w.Engine.addBill(s, 'tax', 'Skatt ' + i, 1000, s.day + 1);
  s.adminBacklog = w.Config.adminBacklogMax;
  s.hours.admin = 0;
  T.run(w, s, 1);
  assert.equal(s.bills.filter(function (b) { return b.overdue; }).length, 0, 'ikke forfalt ennå');
  T.run(w, s, 1);
  assert.equal(s.bills.filter(function (b) { return b.overdue; }).length, 30, 'alle forfalt samme dag');
  assert.equal(w.Credit.lateCount(s), 1);
});

test('Kreditt 116: varselet om papirarbeidet sier hvor mange regninger som forfaller', function () {
  var w = T.world();
  var s = game(w);
  s.adminBacklog = w.Config.adminBacklogMax;
  for (var i = 0; i < 3; i++) w.Engine.addBill(s, 'tax', 'Skatt ' + i, 1000, s.day + 4);
  w.Engine.addBill(s, 'tax', 'Senere', 1000, s.day + w.Config.adminLatePayDays + 5);
  var a = w.Advisor.alerts(s).find(function (x) { return x.id === 'admin'; });
  assert.ok(a, 'varselet står');
  assert.ok(a.text.indexOf('3 regninger forfaller om 4 dager') >= 0, a.text);
  assert.equal(a.level, 3);
  s.bills = [];
  a = w.Advisor.alerts(s).find(function (x) { return x.id === 'admin'; });
  assert.ok(a.text.indexOf('Regninger betales for sent.') >= 0, a.text);
});
