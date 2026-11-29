// Drift: forsyningskjede, ansatte, markedsføring og konkurrenter.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Produksjon bruker råvarer fra lageret', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.supply.auto = false;
  var raw = s.supply.rawStock;
  w.Engine.tick(s, w.rand);
  assert.equal(s.supply.rawStock, raw - s.today.produced);
  assert.equal(s.today.produced, s.business.production);
});

test('Tomt råvarelager stopper produksjonen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.supply.auto = false;
  s.supply.rawStock = 5;
  w.Engine.tick(s, w.rand);
  assert.equal(s.today.produced, 5);
  assert.ok(s.today.limited);
});

test('Bestilling: betales, kommer fram etter leveringstiden', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.supply.auto = false;
  var sup = w.Supply.supplier(s, 'grossist');
  var money = s.money;
  var never = function () { return 0; }; // aldri forsinket
  assert.ok(w.Supply.order(s, 'grossist', 100, false, never));
  assert.equal(s.money, money - 100 * sup.price);
  // Bestilt dag 1 med 3 dagers leveringstid: kommer om morgenen dag 4.
  for (var i = 0; i < sup.leadDays; i++) w.Engine.tick(s, never);
  assert.equal(s.supply.orders.length, 1, 'ikke kommet før dag 4');
  var raw = s.supply.rawStock;
  w.Engine.tick(s, never);
  assert.equal(s.supply.orders.length, 0, 'leveransen er kommet');
  assert.equal(s.supply.rawStock, raw + 100 - s.today.produced, 'lageret fikk påfyll');
});

test('Bestilling avvises uten penger, under minstekvantum eller uten plass', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.ok(w.Supply.orderProblem(s, 'import', 10), 'under minstekvantum');
  assert.ok(w.Supply.orderProblem(s, 'grossist', 99999), 'ikke plass');
  s.money = 0;
  assert.ok(w.Supply.orderProblem(s, 'grossist', 100), 'ikke penger');
  assert.equal(w.Supply.order(s, 'grossist', 100, false), false);
});

test('Automatisk bestilling holder lageret i gang', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var limitedDays = 0;
  for (var i = 0; i < 120; i++) { T.run(w, s, 1); if (s.today.limited) limitedDays++; }
  assert.below(limitedDays, 10, 'lageret var sjelden tomt (' + limitedDays + ' dager)');
  assert.ok(s.totals.sold > 120 * 15, 'har solgt jevnt (' + s.totals.sold + ')');
});

test('Klesmerket tar stoff på kreditt (regning til leverandøren)', function () {
  var w = T.world();
  var s = w.Engine.newGame('klesmerke');
  s.supply.rawStock = 0;
  assert.ok(w.Supply.order(s, 'europa', 40, false, function () { return 0; }));
  assert.ok(s.bills.some(function (b) { return b.kind === 'supplier'; }), 'leverandørregning');
  assert.equal(s.money, w.Config.startMoney, 'ingen kontantbetaling');
});

test('Ansette og si opp endrer papirarbeid og lønn', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var admin = w.Engine.adminNeeded(s);
  var c = s.candidates[0];
  assert.ok(w.Staff.hire(s, c.id));
  assert.equal(s.employees.length, 1);
  assert.near(w.Engine.adminNeeded(s), admin + w.Config.staff.adminPerEmployee, 0.001);
  assert.above(w.Staff.hours(s, c.role), 0, 'den ansatte bidrar med timer');
  T.run(w, s, 29);
  assert.near(w.Staff.monthEndSalary(s), c.salary, c.salary * 0.05, 'nesten full månedslønn');
  w.Staff.fire(s, c.id);
  assert.equal(s.employees.length, 0);
});

test('Markedsføring koster penger og gir flere kunder', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var before = w.Engine.expectedDemand(s);
  var money = s.money;
  assert.ok(w.Marketing.start(s, 'plakater'));
  assert.equal(s.money, money - 1500);
  assert.above(w.Engine.expectedDemand(s), before);
  assert.ok(!w.Marketing.canStart(s, 'plakater'), 'samme kampanje kan ikke kjøre to ganger');
});

test('Konkurrenter tar kunder, og kan kjøpes og slås sammen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 2);
  assert.ok(s.competitors.length >= 1, 'premiumkonkurrenten er på plass');
  assert.below(w.Competitors.demandMult(s), 1);
  s.money = 10000000;
  var comp = s.competitors[0];
  var demand = w.Engine.expectedDemand(s);
  assert.ok(w.Group.buyCompetitor(s, comp.id, true));
  assert.equal(s.competitors.length, 0);
  assert.above(s.upgrades.marketBoost, 0);
  assert.above(w.Engine.expectedDemand(s), demand, 'flere kunder etter fusjonen');
});

test('Holdingselskapet kan ikke kjøpes', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.competitors.push({ id: 999, strategy: 'holding', name: 'X', price: 45, reputation: 55, size: 1, cash: 1e6, campaignDays: 0, aggressiveDays: 0, monthProfit: 0 });
  assert.equal(w.Group.competitorPrice(s, s.competitors[0]), null);
});
