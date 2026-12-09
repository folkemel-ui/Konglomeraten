// Fase 8: kalender, månedsrapport, råd og faner som låses opp ved milepæler.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Kalender: dag 1 er mandag 1. januar år 1', function () {
  var w = T.world();
  var c = w.Engine.calendar(1);
  assert.equal(c.year, 1);
  assert.equal(c.month, 0);
  assert.equal(c.dayOfMonth, 1);
  assert.equal(c.weekday, 'mandag');
  assert.equal(w.Engine.dateText(1), '1. januar, år 1');
});

test('Kalender: månedsskifte og nyttår', function () {
  var w = T.world();
  assert.equal(w.Engine.dateText(30), '30. januar, år 1');
  assert.equal(w.Engine.dateText(31), '1. februar, år 1');
  assert.equal(w.Engine.dateText(360), '30. desember, år 1');
  assert.equal(w.Engine.dateText(361), '1. januar, år 2');
  assert.equal(w.Engine.dateText(61, true), '1. mars år 1');
  assert.equal(w.Engine.dateText(31, true), '1. feb. år 1');
});

test('Kalenderåret følger alderen din', function () {
  var w = T.world();
  assert.equal(w.Config.monthLength * 12, w.Config.person.daysPerYear);
});

test('Tregere dager: 1x tar 2,5 sekunder', function () {
  var w = T.world();
  assert.equal(w.Config.speeds[1], 2500);
  assert.equal(w.Config.speeds[20], 125);
});

test('Månedsrapport etter første måned', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.equal(w.Advisor.monthReport(s), null, 'ingen rapport før første måned');
  T.run(w, s, 29);
  assert.ok(!w.Advisor.monthJustEnded(s));
  T.run(w, s, 1);
  assert.ok(w.Advisor.monthJustEnded(s), 'dag 30 er siste dag i måneden');
  var r = w.Advisor.monthReport(s);
  assert.equal(r.title, 'Januar år 1');
  assert.equal(r.profit, s.lastMonthProfit);
  assert.equal(r.prevProfit, null);
  assert.ok(typeof r.advice === 'string' && r.advice.length > 10);
  assert.ok(r.events.every(function (e) { return !/overskudd|underskudd/.test(e.text) || !/år 1:/.test(e.text); }), 'månedssummen er ikke med som hendelse');
  T.run(w, s, 30);
  assert.equal(w.Advisor.monthReport(s).title, 'Februar år 1');
  assert.ok(w.Advisor.monthReport(s).prevProfit !== null);
});

test('Råd: forfalte regninger kommer først', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.bills.push({ id: 1, kind: 'rent', text: 'Husleie', amount: 7000, dueDay: 1, overdue: true });
  s.hours.admin = 0; s.adminBacklog = 20;
  assert.ok(/forfalt/.test(w.Advisor.advice(s)));
});

test('Råd: tips om å ansette når det går bra', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 100000;
  s.lastMonthProfit = 20000;
  s.today = { day: 30, demand: 30, sold: 30, lostCustomers: 0, produced: 30, wasted: 0 };
  assert.ok(/ansette/.test(w.Advisor.advice(s)), w.Advisor.advice(s));
});

test('Faner: Marked etter første måned, Ansatte etter en måned med overskudd', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 29);
  w.Advisor.unlockTabs(s);
  assert.ok(!s.ui.unlocked.marked, 'ikke før måneden er ferdig');
  T.run(w, s, 1);
  var fresh = w.Advisor.unlockTabs(s);
  assert.ok(s.ui.unlocked.marked);
  assert.equal(fresh.join(), 'marked', 'fase 51: én fane om gangen');
  assert.ok(s.ui.newTabs.marked, 'merket «Ny!»');
  assert.ok(!s.ui.unlocked.ansatte && !s.ui.unlocked.oversikt, 'ikke samme dag');
  assert.equal(w.Advisor.unlockTabs(s).length, 0, 'låses bare opp én gang');
  T.run(w, s, w.Advisor.UNLOCK_GAP);
  w.Advisor.unlockTabs(s);
  assert.equal(s.monthHistory.some(function (m) { return m.profit > 0; }) || s.employees.length > 0, !!s.ui.unlocked.ansatte, 'Ansatte følger overskuddet');
  assert.ok(!s.ui.unlocked.oversikt, 'Oversikt først etter to måneder');
});

test('Faner: Konsern ved 250 000 kr, Privatliv etter et halvt år', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 249999;
  w.Advisor.unlockTabs(s);
  assert.ok(!s.ui.unlocked.konsern);
  s.money = 250000;
  w.Advisor.unlockTabs(s);
  assert.ok(s.ui.unlocked.konsern);
  assert.ok(!s.ui.unlocked.privat);
  s.day = 181;
  w.Advisor.unlockTabs(s);
  assert.ok(s.ui.unlocked.privat);
});
