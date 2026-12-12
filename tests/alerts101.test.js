// Fase 101: varsler som stod halve året – for mange ansatte og børspress venter til det er noe å gjøre.
var T = require('./run');
var test = T.test, assert = T.assert;

function hireAs(w, s, role, skill, salary) {
  var c = { id: s.nextId++, name: 'Test ' + s.nextId, role: role, skill: skill, salary: salary };
  s.candidates.push(c);
  w.Staff.hire(s, c.id);
}
function has(w, s, id) { return w.Advisor.alerts(s).some(function (a) { return a.id === id; }); }

test('Varsel 101: for mange ansatte krever overskudd hver dag i to uker', function () {
  var w = T.world(), n = w.Config.staff.idleDays;
  var s = w.Engine.newGame('kaffebar');
  s.ui.unlocked.ansatte = 1;
  for (var i = 0; i < 3; i++) hireAs(w, s, 'admin', 3, 30000);
  assert.ok(w.Staff.idleRole(s), 'for mange i dag');
  for (var d = 0; d < n - 1; d++) w.Staff.noteIdle(s);
  assert.ok(!has(w, s, 'idle-staff'), 'ikke før det har gått to uker');
  w.Staff.noteIdle(s);
  var a = w.Advisor.alerts(s).find(function (x) { return x.id === 'idle-staff'; });
  assert.ok(a, 'varsel etter to uker');
  assert.ok(/minst \d+ ansatte? for mye hver dag de siste 14 dagene/.test(a.text), a.text);
  // Én travel dag i perioden (ingen for mye) holder varselet unna
  s.staffIdle[3] = {};
  assert.ok(!has(w, s, 'idle-staff'), 'én dag uten overskudd');
  // Antallet er det minste i perioden
  s.staffIdle = s.staffIdle.map(function () { return { admin: 2 }; });
  s.staffIdle[0] = { admin: 1 };
  assert.equal(w.Staff.steadyIdle(s).people, Math.min(1, w.Staff.idleRole(s).people));
  assert.equal(s.staffIdle.length, n);
});

test('Varsel 101: Staff.tick fører listen, og den blir aldri lengre enn idleDays', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 20);
  assert.equal(s.staffIdle.length, w.Config.staff.idleDays);
  T.noNaN(s.staffIdle);
});

test('Varsel 101: børspresset venter når kvartalet ligger an til å slå forventningene', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.stock.listed = true;
  s.stock.pressure = 2;
  var real = w.Stock.quarterProgress;
  w.Stock.quarterProgress = function () { return { onTrack: true }; };
  assert.ok(!has(w, s, 'stock-pressure'), 'i rute: ingen varsel');
  w.Stock.quarterProgress = function () { return { onTrack: false }; };
  assert.ok(has(w, s, 'stock-pressure'), 'bak: varsel');
  w.Stock.quarterProgress = function () { return { onTrack: null }; };
  assert.ok(has(w, s, 'stock-pressure'), 'uten mål ennå: varsel');
  w.Stock.quarterProgress = real;
});
