// Fase 69: selskapsverdien bygger på snittet for 12 måneder og netto kassa, så den ikke hopper.
var T = require('./run');
var test = T.test, assert = T.assert;

function steady(w, months, profit) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.day = months * 30 + 5;
  s.monthHistory = [];
  for (var i = 1; i < months; i++) s.monthHistory.push({ month: i, endDay: i * 30, profit: profit });
  s.lastMonthProfit = profit;
  s.monthHistory.push({ month: months, endDay: months * 30, profit: profit });
  return s;
}

test('Fase 69: snittet for 12 måneder', function () {
  var w = T.world();
  var s = steady(w, 20, 1e6);
  assert.equal(w.Engine.avgProfit(s), 1e6);
  s.lastMonthProfit = -11e6; s.monthHistory[s.monthHistory.length - 1].profit = -11e6;
  assert.equal(w.Engine.avgProfit(s), 0, '(11 × 1 mill. − 11 mill.) / 12');
  // Ved månedsslutt, før måneden er lagt inn, er forrige måned lastMonthProfit og ikke telt to ganger
  var t = steady(w, 5, 1e6);
  t.day = 150; t.monthHistory.pop(); t.lastMonthProfit = 4e6;
  assert.equal(w.Engine.avgProfit(t), (4 * 1e6 + 4e6) / 5);
  // Uten historikk: bare forrige måned (som før)
  var u = w.Engine.newGame('kaffebar', 'Kaffebaren'); u.lastMonthProfit = 5000;
  assert.equal(w.Engine.avgProfit(u), 5000);
});

test('Fase 69: én måned med stort underskudd flytter verdien lite', function () {
  var w = T.world();
  var s = steady(w, 24, 2e6);
  s.money = 0;
  var v0 = w.Engine.valuation(s), debt0 = w.Engine.maxDebt(s);
  s.lastMonthProfit = -3e6; s.monthHistory[s.monthHistory.length - 1].profit = -3e6;
  var v1 = w.Engine.valuation(s);
  assert.above(v1, v0 * 0.75, 'før: verdien falt til minsteverdien');
  assert.above(w.Engine.maxDebt(s), debt0 * 0.75, 'lånegrensen følger med');
  s.lastMonthProfit = 2e6; s.monthHistory[s.monthHistory.length - 1].profit = 2e6;
  assert.near(w.Engine.valuation(s), v0, 1);
});

test('Fase 69: netto kassa teller med, gjeld trekker fra', function () {
  var w = T.world();
  var s = steady(w, 12, 1e6);
  s.money = 0; s.loans = [];
  var base = w.Engine.valuation(s);
  assert.equal(base, w.Engine.operatingValue(s));
  s.money = 39e6;
  assert.near(w.Engine.valuation(s) - base, 39e6, 1);
  s.loans = [{ id: 1, remaining: 9e6 }];
  assert.near(w.Engine.valuation(s) - base, 30e6, 1);
  s.loans = [{ id: 1, remaining: 50e6 }];
  // Retting: gjeld utover kassa trekkes fra (før talte den ikke), men verdien går aldri under minsteverdien.
  assert.near(w.Engine.valuation(s), base - 11e6, 1, 'gjeld utover kassa trekkes fra');
  s.loans = [{ id: 1, remaining: 500e6 }];
  assert.equal(w.Engine.valuation(s), w.Config.investor.minValuation, 'aldri under minsteverdien');
});

test('Fase 69: rangering og formue (poeng) svinger ikke med én dårlig måned', function () {
  var w = T.world();
  var s = steady(w, 24, 2e6);
  s.money = 5e6; s.ownership = 100;
  var r0 = w.Rivals.yourValue(s), nw0 = w.Personal.netWorth(s);
  s.lastMonthProfit = -3e6; s.monthHistory[s.monthHistory.length - 1].profit = -3e6;
  assert.above(w.Rivals.yourValue(s), r0 * 0.75);
  assert.above(w.Personal.netWorth(s), nw0 * 0.75);
  T.noNaN({ v: w.Engine.valuation(s), o: w.Engine.operatingValue(s), a: w.Engine.avgProfit(s), n: w.Personal.netWorth(s) });
});
