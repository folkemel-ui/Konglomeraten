// Fase 10 runde B: kvalitet og faste avtaler hos leverandører, opplæring og personalledere.
var T = require('./run');
var test = T.test, assert = T.assert;

function employ(w, s, n, role, skill) {
  for (var i = 0; i < n; i++) {
    s.employees.push({ id: s.nextId++, name: 'Test ' + i, role: role, skill: skill || 3, salary: w.Staff.marketSalary(skill || 3),
      motivation: 70, loyalty: 50, hiredDay: s.day, sickDays: 0 });
  }
}

test('Kvalitet på råvarene påvirker kundene', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var d0 = w.Engine.expectedDemand(s);
  assert.equal(w.Supply.quality(s), 1);
  // Lageret blandes: like mye høy kvalitet som vanlig gir snittet
  s.supply.orders.push({ id: 1, supplierId: 'brenner', qty: s.supply.rawStock, unitPrice: 18, eta: s.day, arrival: s.day });
  w.Supply.deliver(s);
  assert.near(w.Supply.quality(s), 1.05, 0.001);
  assert.above(w.Engine.expectedDemand(s), d0 * 1.04);
});

test('Fast avtale: ukentlige leveranser med rabatt, og gebyr ved oppsigelse', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 100000;
  s.supply.auto = false;
  assert.ok(w.Supply.signContract(s, 'grossist', 70));
  assert.ok(!w.Supply.signContract(s, 'brenner', 70), 'bare én avtale om gangen');
  assert.below(s.supply.contract.unitPrice, w.Supply.price(s, 'grossist'));
  var ordered = s.supply.orderedTotal;
  T.run(w, s, 15);
  assert.above(s.supply.orderedTotal, ordered, 'det er levert etter avtalen');
  var fee = w.Supply.cancelFee(s);
  assert.above(fee, 0);
  var money = s.money;
  assert.ok(w.Supply.cancelContract(s));
  assert.equal(s.supply.contract, null);
  assert.near(s.money, money - fee, 1);
});

test('Fast avtale utløper av seg selv', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e6;
  w.Supply.signContract(s, 'grossist', 50);
  T.run(w, s, w.Config.supply.contract.days + 2);
  assert.equal(s.supply.contract, null);
  T.noNaN(s, 'state');
});

test('Opplæring gir høyere ferdighet etter en tid borte', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e6;
  employ(w, s, 1, 'production', 2);
  var e = s.employees[0];
  var hours = w.Staff.hours(s, 'production');
  assert.ok(w.Staff.train(s, e.id));
  assert.equal(w.Staff.hours(s, 'production'), 0, 'borte mens kurset varer');
  assert.ok(!w.Staff.train(s, e.id), 'kan ikke ta to kurs samtidig');
  T.run(w, s, w.Config.staff.trainingDays + 1);
  assert.equal(e.skill, 3);
  assert.above(w.Staff.hours(s, 'production'), hours);
});

test('Personalleder halverer papirarbeidet for ansatte og løfter motivasjonen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  employ(w, s, 8, 'production');
  var admin0 = w.Staff.adminLoad(s);
  employ(w, s, 1, 'leader');
  assert.equal(w.Staff.ledCount(s), 8);
  assert.below(w.Staff.adminLoad(s), admin0, 'mindre papirarbeid selv med en ansatt til');
  s.employees.forEach(function (e) { e.motivation = 60; });
  w.Staff.tick(s, function () { return 0.99; });
  assert.above(s.employees[0].motivation, s.employees[8].motivation, 'de som har leder blir mer motivert');
});

test('Søkere kommer aldri som personalledere', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  for (var i = 0; i < 20; i++) w.Staff.refreshCandidates(s);
  T.run(w, s, 100);
  assert.ok(s.candidates.every(function (c) { return c.role !== 'leader'; }));
});

test('Lønnsøkning til alle', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  employ(w, s, 3, 'sales');
  var sum = w.Staff.monthlySalaries(s);
  assert.ok(w.Staff.giveRaiseAll(s));
  assert.above(w.Staff.monthlySalaries(s), sum * 1.09);
});
