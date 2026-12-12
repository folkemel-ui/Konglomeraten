// Fase 44: timer per rolle, lønn de selv ba om, søkernes timer og hva lønnsøkning koster.
var T = require('./run');
var test = T.test, assert = T.assert;

function hireAs(w, s, role, skill, salary) {
  var c = { id: s.nextId++, name: 'Test ' + s.nextId, role: role, skill: skill, salary: salary };
  s.candidates.push(c);
  w.Staff.hire(s, c.id);
  return s.employees[s.employees.length - 1];
}

test('Fase 44: for mange i administrasjon gir et varsel med kostnad', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.ui.unlocked.ansatte = 1;
  for (var i = 0; i < 3; i++) hireAs(w, s, 'admin', 3, 30000);
  var admin = w.Staff.roleBalance(s).filter(function (r) { return r.role === 'admin'; })[0];
  assert.ok(admin.have > admin.need + 7.5, 'mye mer enn behovet');
  assert.ok(admin.people >= 1 && admin.cost > 0);
  var idle = w.Staff.idleRole(s);
  assert.equal(idle.role, 'admin');
  assert.equal(w.Advisor.tabStatus(s, 'ansatte').topic, 'idle-staff');
  // Fase 101: varselet kommer først når det har vært for mange hver dag i to uker
  for (var d = 0; d < w.Config.staff.idleDays; d++) w.Staff.noteIdle(s);
  assert.ok(w.Advisor.alerts(s).some(function (a) { return a.topic === 'idle-staff' && a.tab === 'ansatte'; }));
});

test('Fase 44: lønnen de ba om regnes ikke som for lav – før de tar kurs', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var market = w.Staff.marketSalary(2);
  var e = hireAs(w, s, 'production', 2, market - 2000);
  assert.ok(!w.Staff.underpaid(e), 'lønnen de ba om');
  e.skill = 3;   // etter kurs gjelder markedslønnen
  assert.ok(w.Staff.underpaid(e));
  var old = { id: 99, role: 'sales', skill: 2, salary: market - 2000 };   // gamle lagringer uten «asked»
  assert.ok(w.Staff.underpaid(old));
});

test('Fase 44: søkerens timer og lønnsøkningen stemmer med det som skjer', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var e = hireAs(w, s, 'production', 3, 30000);
  assert.ok(Math.abs(w.Staff.startHours(3) - w.Staff.hours(s, 'production')) < 1e-9);
  var cost = w.Staff.raiseCost(e), total = w.Staff.raiseAllCost(s);
  assert.equal(total, cost);
  w.Staff.giveRaise(s, e.id);
  assert.equal(e.salary, 30000 + cost);
});
