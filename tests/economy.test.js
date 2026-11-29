// Grunnøkonomi: nytt spill, dager, regninger, konkurs, papirarbeid, lån og investor.
var T = require('./run');
var test = T.test, assert = T.assert;

['kaffebar', 'klesmerke'].forEach(function (ind) {
  test('Nytt spill (' + ind + ') har riktig utgangspunkt', function () {
    var w = T.world();
    var s = w.Engine.newGame(ind, 'Testfirma', 'Test Person');
    assert.equal(s.day, 1);
    assert.equal(s.money, w.Config.startMoney);
    assert.equal(s.business.name, 'Testfirma');
    assert.equal(s.person.name, 'Test Person');
    assert.equal(s.industry, ind);
    assert.ok(s.ui && s.ui.unlocked.drift, 'Drift-fanen er åpen');
    assert.ok(!s.ui.unlocked.konsern, 'Konsern er låst i et nytt spill');
    assert.above(s.supply.rawStock, 0, 'starter med råvarer');
  });

  test('Ett år (' + ind + ') går uten feil og uten ugyldige tall', function () {
    var w = T.world();
    var s = w.Engine.newGame(ind);
    T.run(w, s, 360);
    assert.ok(s.day > 300 || s.gameOver, 'dagene går');
    T.noNaN(s, 'state');
    T.noNaN(s.business, 'business');
    T.noNaN(s.person, 'person');
    assert.equal(s.history.length, Math.min(w.Config.historyLength, s.day), 'pengehistorikk for hver dag');
  });
});

test('Samme frø gir samme resultat (forutsigbare tester)', function () {
  var a = T.world({ seed: 7 }), b = T.world({ seed: 7 });
  var sa = T.run(a, a.Engine.newGame('kaffebar'), 200);
  var sb = T.run(b, b.Engine.newGame('kaffebar'), 200);
  assert.equal(sa.money, sb.money);
});

test('Husleie blir en regning på dag 30 og betales når det er penger', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 29);
  var before = s.money;
  w.Engine.tick(s, w.rand);
  assert.equal(s.today.day, 30);
  assert.ok(s.today.billsPaid >= w.Config.industries.kaffebar.rent, 'husleia ble betalt');
  assert.ok(!s.bills.some(function (b) { return b.kind === 'rent'; }), 'ingen ubetalt husleie');
  assert.ok(s.money < before + s.today.revenue, 'pengene gikk ned');
});

test('Ubetalt regning gir purregebyr og konkurs etter fristen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 29);
  s.money = 0;
  s.business.price = 5000;      // ingen kunder
  s.supply.rawStock = 0;
  s.supply.auto = false;
  w.Engine.tick(s, w.rand);     // dag 30: husleie forfaller
  var rent = s.bills.find(function (b) { return b.kind === 'rent'; });
  assert.ok(rent && rent.overdue, 'husleia er forfalt');
  assert.above(rent.amount, w.Config.industries.kaffebar.rent, 'gebyr er lagt til');
  T.run(w, s, w.Config.graceDays + 1);
  assert.ok(s.gameOver, 'spillet er over');
  assert.equal(s.gameOverKind, 'bankrupt');
});

test('Uten tid til administrasjon hoper papirarbeidet seg opp', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.hours.admin = 0;
  T.run(w, s, 3);
  assert.ok(!w.Engine.adminOk(s), 'papirarbeidet er etter');
  s.hours.admin = 8;
  T.run(w, s, 5);
  assert.ok(w.Engine.adminOk(s), 'og tas igjen med nok timer');
});

test('Timer kan ikke overstige døgnet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  w.Engine.setHours(s, 'sales', 50);
  assert.equal(w.Engine.hoursUsed(s), w.Config.hoursPerDay);
});

test('Banklån gir penger, månedlige avdrag og har en grense', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var money = s.money;
  assert.ok(w.Engine.takeLoan(s, 10000));
  assert.equal(s.money, money + 10000);
  assert.ok(!w.Engine.canTakeLoan(s, 1e9), 'kan ikke låne en milliard');
  T.run(w, s, 31);
  assert.equal(s.loans[0].paymentsLeft, w.Config.loan.months - 1, 'ett avdrag er betalt');
  assert.below(s.loans[0].remaining, 10000);
});

test('Investor gir tilbud og tar 25 % av selskapet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.equal(w.Engine.investorOffer(s), null, 'ingen tilbud dag 1');
  T.run(w, s, w.Config.investor.firstOfferDay);
  var offer = w.Engine.investorOffer(s);
  assert.ok(offer, 'tilbud etter første periode');
  var money = s.money;
  w.Engine.acceptInvestor(s);
  assert.equal(s.ownership, 75);
  assert.equal(s.money, money + offer.amount);
  assert.equal(w.Engine.investorOffer(s), null, 'ikke nytt tilbud med en gang');
});

test('Valg fra hendelser legges i køen og løses', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 50000;
  w.Events.trigger(s, 'supplier-deal', w.rand);
  assert.equal(s.decisions.length, 1);
  var d = s.decisions[0];
  w.Engine.resolveDecision(s, d.id, 'accept');
  assert.equal(s.decisions.length, 0);
  assert.equal(s.money, 42000);
  assert.ok(s.modifiers.some(function (m) { return m.costMult < 1; }), 'billigere råvarer');
});

test('Første salg gir prestasjon', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 2);
  assert.ok(s.achievements['first-sale']);
});

test('Delbetaling av forfalt regning gir ny frist i stedet for konkurs', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 0;
  w.Engine.addBill(s, 'salary', 'Lønn til ansatte', 80000, s.day);
  T.run(w, s, 5);
  var bill = s.bills.find(function (b) { return b.text === 'Lønn til ansatte'; });
  assert.ok(bill && bill.overdue, 'regningen er forfalt');
  s.money = 60000;
  T.run(w, s, 1);
  bill = s.bills.find(function (b) { return b.text === 'Lønn til ansatte'; });
  assert.ok(bill, 'resten står igjen');
  assert.below(bill.amount, 40000);
  assert.ok(s.log.some(function (l) { return /Kreditor venter/.test(l.text); }));
  T.run(w, s, 12);
  assert.ok(!s.gameOver || !/Lønn/.test(s.gameOverReason), 'ingen konkurs på grunn av den delbetalte lønna');
});
