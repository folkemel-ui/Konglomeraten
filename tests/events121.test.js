// Fase 121: rettssaker, bøter og kopivarer måles på salget i hjemmebedriften (Engine.homeSales), ikke all omsetning.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) { return w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg'); }

test('Hendelser 121: patenter og datterselskaper gjør ikke kravet større', function () {
  var w = T.world(), E = w.Engine, Ev = w.Events;
  var s = game(w);
  E.addIncome(s, 1e6, 'salg');
  var claim = Ev.scaled(s, 15000, 0.15);
  assert.equal(claim, Math.round(1e6 * 0.15 / 1000) * 1000);
  E.addIncome(s, 500e6, 'patenter');
  E.addIncome(s, 200e6, 'romfart');
  s.month.subRevenue = 300e6; s.month.revenue += 300e6;
  assert.equal(Ev.scaled(s, 15000, 0.15), claim, 'samme krav');
  var liab = w.Insurance.risk(s, 'liability').items[0];
  assert.below(liab.amount, 1e6, 'ansvarsrisikoen følger salget: ' + liab.amount);
});

test('Hendelser 121: minstebeløpene er som før i et nytt spill', function () {
  var w = T.world(), Ev = w.Events;
  var s = game(w);
  assert.equal(Ev.scaled(s, 15000, 0.15), 15000);
  assert.equal(Ev.scaled(s, 20000, 0.15), 20000);
});

test('Hendelser 121: rettssaken bruker salget', function () {
  var w = T.world(), E = w.Engine, Ev = w.Events;
  var s = game(w);
  E.addIncome(s, 2e6, 'salg');
  E.addIncome(s, 900e6, 'patenter');
  var ev = Ev.EVENTS.find(function (e) { return e.id === 'lawsuit'; });
  ev.run(s);
  var d = s.decisions[s.decisions.length - 1];
  assert.ok(d, 'valget kom');
  var text = JSON.stringify(d).replace(/[\u00a0\u202f]/g, ' ');
  assert.ok(text.indexOf('300 000') >= 0, 'kravet er 15 % av salget: ' + text.slice(0, 300));
  assert.ok(!/\d{3} \d{3} \d{3}/.test(text), 'ingen beløp i hundrevis av millioner: ' + text.slice(0, 300));
});

test('Hendelser 121: utsalgsstedene deler salget, ikke patentinntektene', function () {
  var w = T.world(), E = w.Engine;
  var s = game(w);
  s.monthHistory.push({ endDay: 30, revenue: 101e6, subRevenue: 0, incomes: { salg: 1e6, patenter: 100e6 }, costs: {} });
  var rows = E.outletStats(s).rows;
  var sum = rows.reduce(function (a, r) { return a + (r.revenue || 0); }, 0);
  assert.near(sum, 1e6, rows.length + 1);
  // Gamle måneder uten incomes: omsetning minus datterselskaper og royalty
  s.monthHistory = [{ endDay: 30, revenue: 5e6, subRevenue: 1e6, costs: {} }];
  assert.equal(E.homeSales(s.monthHistory[0]), 4e6);
});
