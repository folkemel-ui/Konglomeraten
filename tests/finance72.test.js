// Fase 72: refinansiering, obligasjoner, aksjer i rivalene og stiftelsen som aktør.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fase 72: refinansiering når renta blir lavere', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 1e6;
  s.loans.push({ id: 801, type: 'bank', label: 'Banklån', rate: 0.15, principal: 200000, remaining: 200000, payment: 18000, paymentsLeft: 12, nextDueDay: s.day + 30 });
  var p = w.Engine.refinancePlan(s, 801);
  assert.below(p.newRate, 0.15);
  assert.above(p.saving, 0);
  assert.equal(p.problem, null);
  var money = s.money;
  assert.ok(w.Engine.refinance(s, 801));
  var l = s.loans.find(function (x) { return x.id === 801; });
  assert.equal(l.rate, p.newRate);
  assert.equal(l.payment, p.newPayment);
  assert.equal(money - s.money, p.fee);
  assert.ok(/ikke lavere/.test(w.Engine.refinancePlan(s, 801).problem), 'en gang til gir ingenting');
});

function big(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 0;
  s.lastMonthProfit = 1e7; s.lastMonthOperating = 1e7;
  return s;
}

test('Fase 72: obligasjoner – bare renter, hele beløpet til slutt, egen grense', function () {
  var w = T.world();
  var small = w.Engine.newGame('kaffebar', 'Liten');
  assert.ok(/minst/.test(w.Engine.bondPlan(small, 1e6).problem));
  var s = big(w);
  var opts = w.Engine.bondOptions(s);
  assert.ok(opts.length >= 2);
  var p = opts[0];
  assert.equal(p.problem, null);
  var bankRoom = w.Engine.maxDebt(s) - w.Engine.bankDebt(s);
  assert.ok(w.Engine.issueBond(s, p.amount));
  assert.equal(s.money, p.net);
  assert.equal(w.Engine.bondDebt(s), p.amount);
  assert.equal(w.Engine.maxDebt(s) - w.Engine.bankDebt(s) >= bankRoom - 1, true, 'banklån er ikke brukt opp');
  var bond = s.loans.find(function (l) { return l.bullet; });
  // Første forfall: bare renter
  s.day = bond.nextDueDay; s.money = 1e9;
  w.Engine.tick(s, w.rand);
  assert.equal(bond.remaining, p.amount);
  // Siste forfall: hele beløpet
  bond.paymentsLeft = 1; bond.nextDueDay = s.day;
  var billsBefore = s.bills.length;
  w.Engine.tick(s, w.rand);
  assert.ok(!s.loans.some(function (l) { return l.id === bond.id; }), 'innfridd');
  T.noNaN(w.Credit.calc(s));
});

test('Fase 72: aksjer i rivalene – kjøp, verdi, utbytte og salg', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  w.Rivals.ensure(s);
  s.personalWealth = 5e6;
  var nw = w.Personal.netWorth(s);
  assert.ok(/Minst/.test(w.Rivals.buyPlan(s, 'tinde', 5000).problem));
  assert.ok(w.Rivals.buyStake(s, 'tinde', 1e6));
  var st = w.Rivals.stake(s, 'tinde');
  assert.near(st.share, 1e6 * 0.99 / s.ranking.values.tinde, 1e-9);
  assert.near(w.Personal.netWorth(s), nw - 1e4, 2, 'formuen faller bare med kurtasjen');
  // Over 10 %: styreplass i avisen
  assert.ok(st.share >= 0.1);
  assert.ok(s.news && s.news.list.some(function (n) { return /styret/.test(n.head); }));
  // Taket på 49 %
  assert.ok(/Høyst|så mye/.test(w.Rivals.buyPlan(s, 'tinde', 4e6).problem));
  // Verdien følger rivalen
  s.ranking.values.tinde *= 1.5;
  assert.near(w.Rivals.stakeValue(s, 'tinde'), st.share * s.ranking.values.tinde, 1);
  var pw = s.personalWealth;
  s.day = 30; w.Rivals.monthly(s);
  assert.above(s.personalWealth, pw, 'utbytte');
  var got = w.Rivals.sellStake(s, 'tinde');
  assert.above(got, 1e6, 'solgt med gevinst');
  assert.equal(w.Rivals.stake(s, 'tinde'), null);
});

test('Fase 72: stiftelsen deler ut en pris i desember og bygger noe synlig', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren', 'Kari Berg');
  s.personalWealth = 1e8;
  assert.equal(w.Charity.buildProblem(s, 'park'), 'Opprett en stiftelse først');
  assert.ok(w.Charity.fund(s, 3e7, 'utdanning'));
  assert.ok(w.Charity.setPrize(s, true));
  assert.equal(w.Charity.prizeName(s), 'Berg-prisen');
  var f = w.Charity.foundation(s), rep = s.person.leaderRep;
  s.day = 360;
  w.Charity.monthly(s);
  assert.ok(f.lastPrize && f.lastPrize.amount >= 100000, 'prisen er delt ut');
  assert.above(s.person.leaderRep, rep);
  // Bygg
  assert.ok(/mangler/.test(w.Charity.buildProblem(s, 'sykehus')));
  var cap = f.capital;
  assert.ok(w.Charity.build(s, 'bibliotek'));
  assert.equal(cap - f.capital, 25e6);
  assert.ok(/bygger/.test(w.Charity.buildProblem(s, 'park')));
  assert.equal(w.Charity.buildingProgress(s).name, 'Berg-biblioteket');
  var given = s.charity.given;
  s.day = f.building.end;
  w.Charity.tick(s);
  assert.equal(f.building, null);
  assert.equal(f.built.join(), 'bibliotek');
  assert.ok(s.timeline.list.some(function (e) { return /Berg-biblioteket ble åpnet/.test(e.text); }));
  assert.equal(w.Charity.buildProblem(s, 'bibliotek'), 'Allerede bygget');
  assert.equal(s.charity.given, given);
});
