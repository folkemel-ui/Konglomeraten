// Fase 14: daglig leder for hjemmebedriften.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Daglig leder: ansettes, frigjør timene dine og fordeler sine egne', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 500000;
  assert.ok(!w.Manager.has(s));
  assert.ok(w.Manager.hire(s));
  assert.ok(w.Manager.has(s));
  assert.equal(w.Engine.hoursUsed(s), 0, 'dine timer er frigjort');
  var m = w.Manager.get(s);
  assert.equal(m.hours.production + m.hours.sales + m.hours.admin, w.Config.manager.hours);
  assert.above(w.Engine.totalHours(s, 'sales'), 0);
  assert.ok(!w.Manager.hire(s), 'bare én daglig leder');
});

test('Daglig leder: krever en månedslønn i kassa', function () {
  var w = T.world();
  var s = w.Engine.newGame('klesmerke');
  s.money = 1000;
  assert.ok(w.Manager.problem(s, 'hire'));
  assert.ok(!w.Manager.hire(s));
});

test('Daglig leder: slår på automatikk, holder papirarbeidet à jour og får lønn hver måned', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 500000;
  w.Manager.hire(s);
  T.run(w, s, 60);
  assert.ok(s.business.autoProduction);
  assert.ok(s.supply.auto);
  assert.ok(w.Engine.adminOk(s), 'papirarbeidet er under kontroll');
  var before = s.bills.length;
  s.day = 90;
  w.Manager.tick(s);
  var bill = s.bills.slice(before).find(function (b) { return b.text === 'Lønn til daglig leder'; });
  assert.ok(bill && bill.amount === w.Manager.salary(s), 'lønn hver måned');
  assert.ok(s.log.some(function (l) { return /daglig leder/.test(l.text); }));
  T.noNaN(s, 'state');
});

test('Daglig leder: styrer bedre enn starttimene dine (lønnen holdt utenfor)', function () {
  function play(ind, outlets, withManager) {
    var w = T.world();
    w.Config.manager.salaryBase = 0;
    w.Config.manager.salaryPerOutlet = 0;
    var s = w.Engine.newGame(ind);
    s.money = 2000000;
    s.business.outlets = outlets;
    if (withManager) w.Manager.hire(s);
    T.run(w, s, 180);
    return s.money - s.bills.reduce(function (a, b) { return a + b.amount; }, 0);
  }
  [['kaffebar', 1], ['kaffebar', 6], ['klesmerke', 1]].forEach(function (c) {
    assert.above(play(c[0], c[1], true), play(c[0], c[1], false), c.join(' '));
  });
});

test('Daglig leder: prisen justeres mot det som gir mest', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 500000;
  w.Manager.hire(s);
  s.business.price = Math.round(s.business.price * 3);   // altfor dyrt
  var before = w.Manager.dayValue(s), p0 = s.business.price;
  w.Manager.tunePrice(s);
  assert.ok(s.business.price < p0, 'senker en altfor høy pris');
  assert.ok(w.Manager.dayValue(s) >= before);
});

test('Daglig leder: oppsigelse gir deg styringen tilbake, og gamle lagringer får feltet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 500000;
  w.Manager.hire(s);
  assert.ok(w.Manager.fire(s));
  assert.ok(!w.Manager.has(s));
  assert.equal(w.Manager.hours(s, 'sales'), 0);
  delete s.business.manager;
  w.Engine.ensureFields(s);
  assert.equal(s.business.manager, null);
});

test('Daglig leder: lønn for dagene lederen jobber, også ved oppsigelse', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e7;
  // Tell lønnsregningene når de lages (de kan bli betalt samme dag).
  var billed = [], addBill = w.Engine.addBill;
  w.Engine.addBill = function (st, kind, text, amount, due) { if (/daglig leder/.test(text)) billed.push(amount); return addBill.apply(null, arguments); };
  var sum = function () { return billed.reduce(function (t, x) { return t + x; }, 0); };
  // Ansatt dag 1, sagt opp dag 29: skal likevel få lønn (før ble den aldri betalt).
  w.Manager.hire(s);
  T.run(w, s, 28);
  billed = [];
  w.Manager.fire(s);
  assert.ok(sum() > 0, 'sluttlønn ved oppsigelse');
  // Ansatt siste dag i måneden: betaler bare for én dag.
  billed = [];
  T.run(w, s, 30 - (s.day % 30) - 1);   // dagen før månedsslutt
  w.Manager.hire(s);
  var full = w.Manager.salary(s);
  T.run(w, s, 3);   // over månedsskiftet
  assert.ok(sum() > 0 && sum() < full / 5, 'bare dagene lederen har jobbet: ' + sum() + ' av ' + full);
});

test('Daglig leder og romselskap er med i kontantstrømmen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e9;
  w.Manager.hire(s);
  w.Space.found(s);
  var texts = w.Engine.upcoming(s, 30).map(function (i) { return i.text; }).join('|');
  assert.ok(/daglig leder/.test(texts), texts);
  assert.ok(/Romfart/.test(texts), texts);
});
