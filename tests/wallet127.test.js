// Fase 127: privatøkonomien – pengene inn og ut av privat formue, fordelt på kilde og bruk, og formuen måned for måned.
var T = require('./run');
var test = T.test, assert = T.assert;

function sum(o) { return Object.keys(o).reduce(function (s, k) { return s + o[k]; }, 0); }

test('Privat 127: lønn og kjøp føres på riktig kategori, og måneden lagres ved månedsslutt', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 5e6; s.personalWealth = 2e6; s.person.salary = 30000;
  var fundId = w.Config.investments.funds[0].id;
  w.Investments.deposit(s, 100000, fundId);
  assert.near(s.wallet.month.out.investeringer, 100000, 1);
  T.run(w, s, 30);
  var last = s.wallet.last;
  assert.ok(last, 'måneden er lagret');
  assert.near(last.in.lonn, 30000 * (1 - w.Config.person.incomeTax), 50);
  assert.near(last.out.investeringer, 100000, 1);
  assert.equal(s.wallet.history.length, 1);
  assert.near(s.wallet.history[0].cash, s.personalWealth, 1);
  assert.equal(sum(s.wallet.month.in), 0, 'ny måned starter tom');
  var sm = w.Wallet.summary(s);
  assert.equal(sm.period, 'last');
  assert.equal(sm.ins[0].id, 'lonn');
  assert.equal(sm.ins[0].label, 'Lønn');
  assert.near(sm.net, sm.totalIn - sm.totalOut, 0.5);
});

test('Privat 127: summen inn minus ut er endringen i privat formue', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 5e7; s.personalWealth = 5e7; s.person.salary = 50000;
  var start = s.personalWealth;
  var fundId = w.Config.investments.funds[0].id;
  w.Investments.deposit(s, 1e6, fundId);
  var poss = w.Config.possessions[0];
  w.Personal.buy(s, poss.id);
  T.run(w, s, 89);   // tre måneder minus en dag: alt er i lagrede måneder eller måneden nå
  w.Investments.withdraw(s, 200000, fundId);
  w.Charity.give && w.Charity.give(s, Object.keys(w.Config.charity.causes || {})[0], 100000);
  var flows = s.wallet.history.reduce(function (t, h) { return t + h.in - h.out; }, 0) + sum(s.wallet.month.in) - sum(s.wallet.month.out);
  assert.near(s.personalWealth - start, flows, 5 * (s.wallet.history.length + 1), 'rundet per måned');
  T.noNaN(s.wallet);
});

test('Privat 127: grafen har høyst 120 måneder, og gamle lagringer får feltet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  delete s.wallet;
  w.Engine.ensureFields(s);
  assert.ok(s.wallet && s.wallet.month && Array.isArray(s.wallet.history));
  for (var i = 0; i < 130; i++) w.Wallet.monthEnd(s);
  assert.equal(s.wallet.history.length, 120);
  assert.equal(w.Wallet.summary(s).ins.length, 0);
});
