// Fase 46: lån kan betales ned før tiden (helt eller delvis).
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fase 46: delvis nedbetaling gir lavere restgjeld og lavere avdrag', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.ok(w.Engine.takeLoan(s, 50000, 'bank'));
  var loan = s.loans[0], payBefore = loan.payment, money = s.money;
  var step = w.Engine.repayStep(loan);
  assert.equal(step, 13000);   // en fjerdedel, rundet opp til hele tusen
  assert.equal(w.Engine.repayLoan(s, loan.id, step), step);
  assert.equal(loan.remaining, 37000);
  assert.equal(s.money, money - step);
  assert.ok(loan.payment < payBefore && loan.payment > 0, 'lavere avdrag');
  T.noNaN(loan);
});

test('Fase 46: innfri hele lånet, men ikke uten penger', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  w.Engine.takeLoan(s, 50000, 'bank');
  var id = s.loans[0].id;
  s.money = 1000;
  assert.equal(w.Engine.repayLoan(s, id), 0, 'for lite i kassa');
  assert.equal(s.loans.length, 1);
  s.money = 60000;
  assert.equal(w.Engine.repayLoan(s, id), 50000);
  assert.equal(s.loans.length, 0);
  assert.equal(w.Engine.debt(s), 0);
  assert.equal(s.money, 10000);
});

test('Fase 46: lånet går videre som før etter nedbetaling', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e6;
  assert.ok(w.Engine.takeLoan(s, 50000, 'bank'));
  w.Engine.repayLoan(s, s.loans[0].id, 20000);
  var before = s.loans[0].remaining;
  T.run(w, s, 31);
  assert.ok(!s.loans.length || s.loans[0].remaining < before, 'avdraget betales');
});
