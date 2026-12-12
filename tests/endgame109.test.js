// Fase 109: sluttspillet – kassa som ligger stille, de store målene og utbytte til deg selv.
var T = require('./run');
var test = T.test, assert = T.assert;

// Et spill med 14 måneder historikk: 200 mill. i resultat hver måned og en kasse som har vokst.
function game(w, money) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.monthHistory = [];
  for (var i = 0; i < 14; i++) s.monthHistory.push({ month: i, endDay: (i + 1) * 30, revenue: 5e8, cost: 3e8, profit: 2e8, cash: 20e9 + i * 1e9, operating: 2e8 });
  s.day = 14 * 30 + 5;
  s.money = money;
  return s;
}

test('Sluttspill 109: årsresultat, hvor mange år kassa er, og når den ligger stille', function () {
  var w = T.world(), E = w.Endgame;
  var s = game(w, 30e9);
  assert.equal(E.yearProfit(s), 2.4e9);
  assert.near(E.cashYears(s), 12.5, 1e-9);
  assert.ok(E.idle(s));
  s.money = 10e9;
  assert.ok(!E.idle(s), 'fire års resultat er ikke stille');
  s.money = 30e9; s.monthHistory.forEach(function (m) { m.profit = -1e8; });
  assert.equal(E.cashYears(s), null);
  assert.ok(!E.idle(s), 'uten overskudd gir ikke rådet mening');
  var fresh = w.Engine.newGame('kaffebar', 'Ny', 'Per');
  fresh.money = 5e9;
  assert.equal(E.yearProfit(fresh), null);
  assert.ok(!E.idle(fresh));
  assert.ok(!E.show(fresh), 'kortet venter til det finnes et halvt år å regne på');
});

test('Sluttspill 109: kassa siste år og de store målene i riktig rekkefølge', function () {
  var w = T.world(), E = w.Endgame;
  var s = game(w, 30e9);
  var g = E.cashGrowth(s);
  assert.equal(g.months, 12);
  assert.equal(g.before, 21e9);
  assert.equal(g.change, 9e9);
  var ids = E.goals(s).map(function (x) { return x.id; });
  assert.equal(ids[0], 'mega', 'byen krever megaprosjektene først');
  assert.ok(ids.indexOf('rival') > 0);
  assert.equal(ids[ids.length - 1], 'dividend');
  assert.equal(E.next(s).id, 'mega');
  // Alle megaprosjektene: nå er byen målet
  w.Config.megaprojects.forEach(function (p) { s.megaprojects[p.id] = true; });
  assert.equal(E.goals(s)[0].id, 'city');
  s.newCity = { name: 'Bergby' };
  assert.ok(!E.goals(s).some(function (x) { return x.id === 'city' || x.id === 'mega'; }), 'byen bygges: ikke et mål lenger');
  // Rivalen: det største konsernet du har råd til
  var r = E.goals(s).filter(function (x) { return x.id === 'rival'; })[0];
  assert.ok(r.can && r.cost <= s.money);
  // Flaggskip når et selskap er på nivå 20
  var sub = w.Group.addSubsidiary(s, { name: 'Energi Berlin', sector: 'energi', market: 'tyskland' });
  sub.level = 20;
  assert.ok(E.goals(s).some(function (x) { return x.id === 'flagship' && x.cost === w.Group.flagshipCost(sub); }));
});

test('Sluttspill 109: rådgiveren peker på neste mål når kassa ligger stille', function () {
  var w = T.world(), s = game(w, 30e9);
  w.DevTools.apply(s, 'unlock');
  var a = w.Endgame.advice(s);
  assert.ok(a && a.topic === 'idle-cash');
  assert.ok(/Kassa er 30 mrd\. kr, mer enn 12 års resultat/.test(a.text), a.text);
  assert.equal(a.action.focus, 'megaprojects');
  assert.ok(w.Advisor.todo(s, 10).some(function (x) { return x.topic === 'idle-cash'; }));
  s.money = 5e9;
  assert.ok(!w.Advisor.todo(s, 10).some(function (x) { return x.topic === 'idle-cash'; }));
});

test('Sluttspill 109: utbytte til deg selv – reserven blir stående, skatten trekkes, ikke på børs', function () {
  var w = T.world(), E = w.Endgame, c = w.Config.endgame;
  var s = game(w, 30e9);
  var p = E.ownerPlan(s, 0.25);
  assert.equal(p.reserve, 2.4e9 * c.reserveYears);
  assert.equal(p.amount, Math.floor((30e9 - p.reserve) * 0.25 / 1e6) * 1e6);
  assert.equal(p.yours, p.amount - Math.round(p.amount * c.dividendTax));
  var pw = s.personalWealth;
  assert.ok(E.ownerDividend(s, 0.25));
  assert.equal(s.money, 30e9 - p.amount);
  assert.equal(s.personalWealth, pw + p.yours);
  assert.equal(s.ownerPaid, p.amount);
  assert.ok(s.log.some(function (l) { return /^Utbytte til deg: /.test(l.text); }));
  s.money = 4e9;
  assert.ok(E.ownerPlan(s, 0.5).problem, 'bare reserven igjen');
  assert.ok(!E.ownerDividend(s, 0.5));
  s.money = 30e9; s.stock.listed = true;
  assert.ok(/børs/.test(E.ownerPlan(s, 0.1).problem));
  assert.equal(E.goals(s).filter(function (x) { return x.id === 'dividend'; })[0].focus, 'stock-panel');
});
