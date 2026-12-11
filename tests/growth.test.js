// Fase 10 runde A: skatt, låntyper, rente, vekst hjemme, konsernkostnader og megaprosjekter.
var T = require('./run');
var test = T.test, assert = T.assert;

// Kjører siste dag i måneden med kjente tall (månedsslutt skjer når day % 30 === 0).
function monthEnd(w, s, revenue, cost, subNet, subTax) {
  s.day = w.Config.monthLength;
  s.month = { revenue: revenue, cost: cost, startCash: s.money, subNet: subNet || 0, subTax: subTax || 0 };
  w.Engine.tick(s, function () { return 0.5; });
  return s.monthHistory[s.monthHistory.length - 1];
}
function homeTax(s) {
  return s.bills.filter(function (b) { return b.text === 'Skatt i Norge'; }).reduce(function (x, b) { return x + b.amount; }, 0);
}

test('Skatt i Norge på overskudd, med fradrag for underskudd', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 0;
  monthEnd(w, s, 1000000, 0);
  var tax = homeTax(s);
  assert.above(tax, 0.15 * 1000000, 'skatt på rundt 22 % av overskuddet');
  assert.below(tax, 0.23 * 1000000);

  var s2 = w.Engine.newGame('kaffebar');
  s2.money = 0;
  s2.taxLossCarry = 2000000;
  monthEnd(w, s2, 1000000, 0);
  assert.equal(homeTax(s2), 0, 'ingen skatt med stort fremførbart underskudd');
  assert.below(s2.taxLossCarry, 1100001, 'underskuddet brukes');

  var s3 = w.Engine.newGame('kaffebar');
  s3.money = 0;
  monthEnd(w, s3, 0, 50000);
  assert.above(s3.taxLossCarry, 49999, 'underskudd tas med videre');
});

test('Datterselskaper skattes ikke på nytt i Norge', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 0;
  // Hele månedens overskudd kom fra et datterselskap som allerede er skattet i sitt land.
  monthEnd(w, s, 500000, 100000, 500000, 100000);
  assert.equal(homeTax(s), 0, 'ingen norsk skatt på datterselskapenes overskudd');
});

test('Rente på penger i kassa ved månedsslutt', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1200000;
  var report = monthEnd(w, s, 0, 0);
  assert.ok(report, 'månedsrapport finnes');
  assert.above(report.revenue, 1999, 'rente på 2 % i året');
});

test('Låntyper: gründerlån har grense og utløper, investeringslån krever verdi', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.ok(w.Engine.takeLoan(s, 50000, 'grunder'));
  assert.equal(s.loans[0].type, 'grunder');
  assert.equal(s.loans[0].paymentsLeft, 36);
  assert.below(w.Engine.loanPayment(50000, 'grunder'), w.Engine.loanPayment(50000, 'bank'), 'lavere avdrag');
  assert.ok(!w.Engine.canTakeLoan(s, 60000, 'grunder'), 'høyst 100 000 kr totalt');
  assert.ok(!w.Engine.canTakeLoan(s, 10000, 'invest'), 'investeringslån krever verdi på 1 mill');
  s.day = 400;
  assert.ok(w.Engine.loanTypeBlocked(s, 'grunder'), 'gründerlån bare første år');
  s.loans = [];
  assert.ok(w.Engine.takeLoan(s, 10000), 'vanlig banklån er standard');
  assert.equal(s.loans[0].type, 'bank');
  T.run(w, s, 31);
  T.noNaN(s, 'state');
});

test('Gamle lån uten type virker fortsatt', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.loans.push({ id: 999, principal: 10000, remaining: 10000, payment: 900, paymentsLeft: 12, nextDueDay: 30 });
  T.run(w, s, 31);
  T.noNaN(s.loans[0] || {}, 'lån');
});

test('Nytt utsalgssted gir flere kunder, mer husleie og papirarbeid', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var d0 = w.Engine.expectedDemand(s), rent0 = w.Engine.monthlyRent(s), admin0 = w.Engine.adminNeeded(s);
  s.money = 1e6;
  assert.ok(w.Engine.openOutlet(s));
  assert.equal(s.business.outlets, 2);
  assert.above(w.Engine.expectedDemand(s), d0 * 1.5);
  assert.above(w.Engine.monthlyRent(s), rent0);
  assert.above(w.Engine.adminNeeded(s), admin0);
  s.money = 0;
  assert.ok(!w.Engine.openOutlet(s), 'koster penger');
});

test('Større lokale gir mer produksjon og høyere husleie', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var cap0 = w.Engine.capacity(s), rent0 = w.Engine.monthlyRent(s);
  s.money = 1e6;
  assert.ok(w.Engine.upgradePremises(s));
  assert.ok(w.Engine.capacity(s) >= Math.floor(cap0 * 1.2));
  assert.above(w.Engine.monthlyRent(s), rent0);
  assert.ok(w.Engine.upgradePremises(s));
  assert.ok(!w.Engine.upgradePremises(s), 'ingen flere lokaler');
});

test('Konsernadministrasjon koster mer jo flere selskaper', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.equal(w.Engine.groupOverhead(s), 0);
  s.subsidiaries = [{}, {}];
  assert.equal(w.Engine.groupOverhead(s), 0, 'to selskaper er gratis');
  s.subsidiaries = [{}, {}, {}, {}];
  var two = w.Engine.groupOverhead(s);
  s.subsidiaries = new Array(10).fill({});
  assert.above(w.Engine.groupOverhead(s), two * 5, 'vokser raskere enn antallet');
});

test('Megaprosjekter koster penger og gir varige fordeler', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.ok(!w.Projects.build(s, 'hovedkontor'), 'for dyrt i starten');
  s.money = 3e8;
  var val = w.Engine.operatingValue(s), unit = w.Supply.unitCost(s), camp = w.Marketing.cost(s, w.Config.marketing.channels[0].id);
  ['hovedkontor', 'logistikk', 'mediehus', 'forskning', 'stiftelse'].forEach(function (id) {
    assert.ok(w.Projects.build(s, id), id);
  });
  assert.ok(!w.Projects.build(s, 'hovedkontor'), 'bare én gang');
  assert.equal(w.Engine.operatingValue(s) > val, false, 'ingen effekt før bygget står ferdig');
  ['hovedkontor', 'logistikk', 'mediehus', 'forskning', 'stiftelse'].forEach(function (id) { w.Projects.finish(s, id); });
  assert.above(w.Engine.operatingValue(s), val);
  assert.below(w.Supply.unitCost(s), unit);
  assert.below(w.Marketing.cost(s, w.Config.marketing.channels[0].id), camp);
  T.run(w, s, 40);
  T.noNaN(s, 'state');
});

test('Gamle lagringer får feltene for vekst og skatt', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  delete s.business.outlets; delete s.business.premises; delete s.megaprojects; delete s.taxLossCarry;
  delete s.month.subNet;
  w.Engine.ensureFields(s);
  assert.equal(s.business.outlets, 1);
  assert.equal(s.business.premises, 0);
  assert.equal(s.taxLossCarry, 0);
  assert.ok(s.megaprojects);
});

test('Lokalet og utsalgsstedene har begrenset plass til timer', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  for (var i = 0; i < 6; i++) s.employees.push({ id: 900 + i, name: 'S ' + i, role: 'sales', skill: 3, salary: 13500, motivation: 100, loyalty: 50, hiredDay: 1, sickDays: 0 });
  var hours = w.Engine.totalHours(s, 'sales');
  assert.above(hours, w.Engine.salesRoom(s));
  assert.below(w.Engine.effectiveSalesHours(s), hours * 0.75, 'timer over plassen gir lite');
  var d1 = w.Engine.expectedDemand(s);
  s.money = 1e6;
  w.Engine.openOutlet(s);
  assert.equal(w.Engine.effectiveSalesHours(s), hours, 'nytt utsalgssted gir plass');
  assert.above(w.Engine.expectedDemand(s), d1);
  assert.equal(w.Advisor.tabStatus(s, 'ansatte') && /plass/.test(w.Advisor.tabStatus(s, 'ansatte').text), false);
  s.business.outlets = 1;
  assert.ok(/plass til/.test(w.Advisor.tabStatus(s, 'ansatte').text));
});
