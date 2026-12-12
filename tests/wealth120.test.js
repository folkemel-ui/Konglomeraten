// Fase 120: beløp som vokser med formuen – forvalteren kan sette inn ledige penger, gavene går høyere,
// og reparasjon og storm koster mer i en større bedrift (målt på salget, ikke all omsetning).
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) { return w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg'); }

test('Formue 120: forvalteren setter inn en andel av ledige penger over bufferen', function () {
  var w = T.world(), S = w.Steward;
  var s = game(w);
  s.person.salary = 50000;
  s.personalWealth = 1e9;
  assert.ok(S.start(s, 'balansert'));
  assert.equal(S.cashAmount(s), 0, 'av som standard');
  assert.ok(!S.setCash(s, 0.02), 'bare beløpene i lista');
  assert.ok(S.setCash(s, 0.05));
  var reserve = S.cashReserve(s);
  assert.equal(reserve, Math.max(w.Config.investments.steward.cashReserveMin, Math.round(50000 * (1 - w.Config.person.incomeTax) * 12)));
  var cash = S.cashAmount(s);
  assert.equal(cash, Math.floor((1e9 - reserve) * 0.05));
  var before = w.Investments.fundTotal(s), wealth = s.personalWealth;
  assert.ok(S.monthly(s));
  var r = S.lastReport(s);
  assert.equal(r.saved, S.saveAmount(s, 'balansert') + cash);
  assert.near(wealth - s.personalWealth, r.saved, 1, 'pengene gikk fra kontoen');
  assert.above(w.Investments.fundTotal(s), before + cash * 0.99);
  // Bufferen røres ikke
  s.personalWealth = reserve - 1;
  assert.equal(S.cashAmount(s), 0);
});

test('Formue 120: gamle lagringer får cash = 0, og de store gavene finnes', function () {
  var w = T.world(), S = w.Steward;
  var s = game(w);
  delete s.steward;
  S.ensure(s);
  assert.equal(s.steward.invest.cash, 0);
  assert.ok(w.Config.investments.steward.giveBudgets.indexOf(100000000) >= 0);
  s.personalWealth = 5e8;
  assert.ok(S.setGive(s, true, 25000000, 'helse'));
  assert.equal(S.giveMonthly(s), 25000000);
});

test('Formue 120: reparasjon og storm vokser med salget, med minstebeløpet som før', function () {
  var w = T.world(), I = w.Insurance, k = w.Config.insurance;
  var s = game(w);
  assert.equal(I.repairCost(s), k.repairCost, 'ny bedrift: som før');
  assert.equal(I.stormCost(s), k.stormCost);
  s.monthHistory.push({ endDay: 30, revenue: 50e6, subRevenue: 0, incomes: { salg: 30e6, patenter: 20e6 } });
  assert.equal(I.homeRevenue(s), 30e6, 'bare salget, ikke patentene');
  assert.equal(I.repairCost(s), Math.round(30e6 * k.repairShare / 1000) * 1000);
  assert.equal(I.stormCost(s), Math.round(30e6 * k.stormShare / 1000) * 1000);
  var items = I.risk(s, 'property').items;
  assert.equal(items.find(function (x) { return x.one === 'reparasjon'; }).amount, I.repairCost(s));
  // Måneder fra før fase 111 (uten incomes) bruker den gamle regelen
  s.monthHistory = [{ endDay: 30, revenue: 50e6, subRevenue: 10e6 }];
  assert.equal(I.homeRevenue(s), 40e6);
});

test('Formue 120: hendelsen «reparasjon» bruker det skalerte beløpet', function () {
  var w = T.world(), I = w.Insurance;
  var s = game(w);
  s.monthHistory.push({ endDay: 30, revenue: 10e6, subRevenue: 0, incomes: { salg: 10e6 } });
  var ev = w.Events.EVENTS.find(function (e) { return e.id === 'repair'; });
  assert.ok(ev, 'hendelsen finnes');
  var bills = s.bills.length;
  ev.run(s);
  var b = s.bills[s.bills.length - 1];
  assert.equal(s.bills.length, bills + 1);
  assert.equal(b.amount, I.repairCost(s));
});
