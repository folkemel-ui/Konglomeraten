// Fase 30: kredittvurdering, forsikring, veldedighet og årsrapport.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) { return w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg'); }

test('Kreditt: nytt spill starter på BBB og vanlig rente', function () {
  var w = T.world();
  var s = game(w);
  assert.equal(s.credit.grade, 'BBB');
  assert.equal(w.Credit.rateFactor(s), 1);
  assert.equal(w.Engine.loanRate(s, 'bank'), w.Config.loanTypes[0].annualRate);
});

test('Kreditt: gjeld og purringer senker karakteren, og renta på nye lån stiger', function () {
  var w = T.world();
  var s = game(w);
  var before = w.Credit.calc(s).score;
  assert.ok(w.Engine.takeLoan(s, 30000, 'bank'));
  var withDebt = w.Credit.calc(s).score;
  assert.below(withDebt, before, 'gjeld');
  for (var i = 0; i < 4; i++) { w.Credit.noteLate(s); s.day += 1; }   // fase 116: purringer teller per dag
  assert.equal(w.Credit.lateCount(s), 4);
  assert.ok(s.credit.dirty, 'regnes ut ved dagens slutt');
  w.Credit.daily(s);
  assert.ok(!s.credit.dirty);
  var g = w.Credit.grade(s);
  assert.above(g.rate, 1, 'dårligere karakter: ' + g.id);
  assert.above(w.Engine.loanRate(s, 'bank'), w.Config.loanTypes[0].annualRate);
  // Nytt lån får den høyere renta og et større avdrag.
  s.money = 0;
  var cheap = w.Engine.loanPayment(10000, 'bank');
  assert.ok(w.Engine.takeLoan(s, 10000, 'bank'));
  var loan = s.loans[s.loans.length - 1];
  assert.equal(loan.grade, g.id);
  assert.above(loan.payment, cheap);
  // Purringene glemmes etter et år.
  s.day += w.Config.credit.lateMemoryDays + 1;
  assert.equal(w.Credit.lateCount(s), 0);
});

test('Kreditt: god margin og ren historikk gir bedre karakter enn BBB', function () {
  var w = T.world();
  var s = game(w);
  for (var i = 0; i < 12; i++) s.monthHistory.push({ endDay: 30 * (i + 1), revenue: 100000, profit: 25000, cost: 75000 });
  w.Credit.monthly(s);
  assert.ok(['A', 'AA', 'AAA'].indexOf(s.credit.grade) >= 0, 'fikk ' + s.credit.grade);
  assert.below(w.Credit.rateFactor(s), 1);
  assert.equal(s.credit.history.length, 1);
});

test('Kreditt: ubetalte regninger i spillet blir registrert', function () {
  var w = T.world();
  var s = game(w);
  s.money = -1000;
  w.Engine.addBill(s, 'other', 'Test', 5000, s.day);
  T.run(w, s, 1);
  assert.above(w.Credit.lateCount(s), 0);
});

test('Forsikring: premien betales ved månedsslutt og dekker det meste av skaden', function () {
  var w = T.world();
  var s = game(w);
  assert.equal(w.Credit.calc(s).parts.find(function (p) { return p.id === 'insured'; }).points, 0);   // fase 62: raden står alltid
  w.Insurance.setActive(s, 'property', true);
  assert.ok(w.Insurance.has(s, 'property'));
  var prem = w.Insurance.premium(s, 'property');
  assert.above(prem, 0);
  var bills = s.bills.length;
  w.Insurance.monthly(s);
  assert.equal(s.bills.length, bills + 1);
  assert.equal(s.insurance.paid, prem);
  assert.equal(s.month.costs.forsikring, prem);
  // En skade på 40 000: du betaler egenandel + 15 %.
  var pay = w.Insurance.cover(s, 'property', 40000, 'Brannskader');
  assert.equal(pay, w.Config.insurance.deductible + 6000);
  assert.equal(s.insurance.covered, 40000 - pay);
  assert.equal(s.insurance.claims.length, 1);
  // Uten forsikring betaler du alt.
  assert.equal(w.Insurance.cover(s, 'theft', 40000), 40000);
  // Små skader under egenandelen dekkes ikke.
  assert.equal(w.Insurance.cover(s, 'property', 1500), 1500);
});

test('Forsikring: alle tre gir bonus i kredittvurderingen og en prestasjon', function () {
  var w = T.world();
  var s = game(w);
  w.Config.insurance.types.forEach(function (t) { w.Insurance.setActive(s, t.id, true); });
  assert.equal(w.Insurance.activeCount(s), 3);
  assert.equal(w.Credit.calc(s).parts.find(function (p) { return p.id === 'insured'; }).points, w.Config.credit.insuredBonus);
  w.Achievements.check(s);
  assert.ok(s.achievements.insured);
});

test('Forsikring: brann gir skade og færre kunder, og forsikringen tar det meste', function () {
  var w = T.world();
  var s = game(w);
  s.day = 200;
  w.Config.insurance.fire.chance = 1;
  var bills = s.bills.length;
  w.Insurance.tick(s);
  assert.equal(s.bills.length, bills + 1);
  var full = s.bills[s.bills.length - 1].amount;
  assert.ok(s.modifiers.some(function (m) { return m.label === 'Etter brannen'; }));
  assert.equal(s.insurance.incidents.length, 1);
  w.Insurance.setActive(s, 'property', true);
  w.Insurance.tick(s);
  assert.below(s.bills[s.bills.length - 1].amount, full / 2);
  w.Config.insurance.fire.chance = 0; w.Config.insurance.theft.chance = 1;
  w.Insurance.tick(s);
  assert.equal(s.insurance.incidents[0].type, 'theft');
});

test('Forsikring: egen tilfeldighet endrer ikke hovedstrømmen før første skade', function () {
  var w = T.world(), w2 = T.world();
  var a = game(w), b = game(w2);
  w2.Config.insurance.fire.chance = 0; w2.Config.insurance.theft.chance = 0;
  T.run(w, a, 40); T.run(w2, b, 40);   // før dag 45 kan ingenting skje
  assert.equal(a.money, b.money);
});

test('Veldedighet: gaver gir omdømme etter formålet', function () {
  var w = T.world();
  var s = game(w);
  s.personalWealth = 1000000;
  var lead = s.person.leaderRep, rep = s.reputation;
  assert.ok(w.Charity.give(s, 'utdanning', 100000));
  assert.equal(s.personalWealth, 900000);
  assert.above(s.person.leaderRep, lead);
  assert.equal(s.charity.given, 100000);
  assert.equal(s.charity.byCause.utdanning, 100000);
  assert.equal(s.stats.donated, 100000);
  assert.ok(s.reputation >= rep);
  assert.ok(!w.Charity.give(s, 'lokal', 5000), 'for liten gave');
  assert.ok(!w.Charity.give(s, 'lokal', 5e6), 'mer enn du har');
  // Gave rett etter en annen gir mindre.
  assert.below(w.Charity.gain(s, 100000), 3);
  // Den gamle knappen går via Charity.
  assert.ok(w.Personal.donate(s));
  assert.ok(s.charity.byCause.lokal > 0);
});

test('Stiftelse: deler ut hvert år, teller i poengsummen og overlever generasjonene', function () {
  var w = T.world();
  var s = game(w);
  s.personalWealth = 5e6;
  assert.ok(!w.Charity.fund(s, 500000, 'helse'), 'for lite til å starte');
  var score = w.Score.calc(s).total;
  assert.ok(w.Charity.fund(s, 2e6, 'helse'));
  var f = s.charity.foundation;
  assert.equal(f.name, 'Berg-stiftelsen');
  assert.equal(f.capital, 2e6);
  assert.ok(s.timeline.list.some(function (e) { return /stiftelsen/.test(e.text); }));
  w.Achievements.check(s);
  assert.ok(s.achievements.foundation);
  var out = w.Charity.monthly(s);
  assert.above(out, 7000);
  assert.equal(s.charity.byCause.helse, out);
  assert.equal(f.paidOut, out);
  // Kapitalen teller som formue, og gitt bort teller ekstra.
  assert.ok(w.Score.calc(s).parts.some(function (p) { return p.id === 'charity'; }));
  assert.ok(w.Score.calc(s).total >= score - 1, 'ikke straffet for å gi');
  assert.ok(w.Charity.setCause(s, 'klima'));
  assert.equal(f.cause, 'klima');
  // Spillet går videre: stiftelsen deler ut ved hver månedsslutt.
  var paid = f.paidOut;
  T.run(w, s, 60);
  assert.above(f.paidOut, paid);
  T.noNaN(s, 'state');
});

test('Årsrapport: tall, måneder, høydepunkter og sammenligning med året før', function () {
  var w = T.world();
  var s = game(w);
  T.run(w, s, 720);
  assert.ok(s.yearHistory.length >= 2);
  var r = w.Advisor.yearReport(s);
  assert.equal(r.year, 2);
  assert.ok(r.prev && r.prev.year === 1);
  assert.equal(r.months.length, 12);
  assert.ok(r.best && r.worst && r.best.profit >= r.worst.profit);
  assert.ok(typeof r.summary === 'string' && r.summary.length > 10);
  assert.ok(r.now.credit, 'kredittkarakter i årsoppgjøret');
  assert.ok(r.given !== null);
  assert.equal(r.years.join(','), '1,2');
  var r1 = w.Advisor.yearReport(s, 1);
  assert.equal(r1.year, 1);
  assert.equal(r1.prev, null);
  assert.ok(r1.highlights.length >= 1, 'grunnleggelsen står i tidslinjen');
  assert.equal(w.Advisor.yearReport(s, 9), null);
});

test('Gamle lagringer får kreditt, forsikring og veldedighet', function () {
  var w = T.world();
  var s = game(w);
  delete s.credit; delete s.insurance; delete s.charity;
  s.stats.donated = 250000;
  w.Engine.ensureFields(s);
  assert.ok(s.credit.grade);
  assert.equal(s.charity.given, 250000);
  assert.equal(w.Insurance.activeCount(s), 0);
});
