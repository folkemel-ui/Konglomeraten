// Fase 34: ryddigere faner – logikken bak visningen.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Betal alle forfalte: eldste først, så langt kassa rekker', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.bills = [];
  w.Engine.addBill(s, 'annet', 'Regning A', 300, s.day + 5);
  w.Engine.addBill(s, 'annet', 'Regning B', 200, s.day + 2);
  w.Engine.addBill(s, 'annet', 'Regning C', 100, s.day + 9);
  s.bills.forEach(function (b) { b.overdue = b.text !== 'Regning C'; });
  s.money = 250;
  assert.equal(w.Engine.payOverdue(s), 1, 'bare den eldste (B) har kassa råd til');
  assert.equal(s.bills.map(function (b) { return b.text; }).sort().join(), 'Regning A,Regning C');
  s.money = 1000;
  assert.equal(w.Engine.payOverdue(s), 1);
  assert.equal(s.bills.map(function (b) { return b.text; }).join(), 'Regning C', 'regninger som ikke er forfalt, står');
  assert.equal(s.money, 700);
});
