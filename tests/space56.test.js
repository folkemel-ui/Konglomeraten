// Fase 56: kø for delene i romselskapet, og hva resten av raketten koster og tar.
var T = require('./run');
var test = T.test, assert = T.assert;

function spaceGame(w) {
  var s = w.Engine.newGame('kaffebar');
  s.money = 5e9;
  assert.ok(w.Space.found(s), 'grunnlagt');
  return s;
}

test('Rom 56: en del i kø starter av seg selv når en plass blir ledig', function () {
  var w = T.world();
  var s = spaceGame(w);
  var parts = w.Space.current(s).parts;
  assert.ok(parts.length >= 3, 'minst tre deler');
  w.Space.develop(s, parts[0].id);
  w.Space.develop(s, parts[1].id);
  assert.ok(w.Space.problem(s, 'develop', parts[2].id), 'fullt');
  assert.ok(w.Space.enqueue(s, parts[2].id), 'i kø');
  assert.equal(w.Space.partStatus(s, parts[2].id), 'none');
  assert.ok(w.Space.queueProblem(s, parts[2].id), 'ikke to ganger');
  var first = Math.min(parts[0].days, parts[1].days);
  for (var d = 0; d < first; d++) { s.money = 5e9; w.Space.tick(s, w.rand); }
  assert.equal(w.Space.partStatus(s, parts[2].id), 'working', 'startet da en plass ble ledig');
  assert.equal(w.Space.queue(s).length, 0);
});

test('Rom 56: køen venter når kassa ikke rekker, og kan tas ut', function () {
  var w = T.world();
  var s = spaceGame(w);
  var parts = w.Space.current(s).parts;
  s.money = 0;
  assert.ok(w.Space.enqueue(s, parts[0].id));
  assert.equal(w.Space.partStatus(s, parts[0].id), 'none', 'venter på penger');
  s.money = 5e9;
  assert.equal(w.Space.startQueued(s), 1);
  assert.equal(w.Space.partStatus(s, parts[0].id), 'working');
  assert.ok(w.Space.enqueue(s, parts[1].id) && w.Space.partStatus(s, parts[1].id) === 'working', 'ledig plass: starter med en gang');
  assert.ok(w.Space.enqueue(s, parts[2].id));
  assert.ok(w.Space.unqueue(s, parts[2].id));
  assert.equal(w.Space.queue(s).length, 0);
});

test('Rom 56: plan gir kostnad og dager for resten av raketten', function () {
  var w = T.world();
  var s = spaceGame(w);
  var v = w.Space.current(s), p = w.Space.plan(s);
  var cost = v.parts.reduce(function (t, x) { return t + x.cost; }, 0) + v.build.cost;
  assert.equal(p.cost, cost);
  var longest = Math.max.apply(null, v.parts.map(function (x) { return x.days; }));
  var all = v.parts.reduce(function (t, x) { return t + x.days; }, 0);
  assert.ok(p.days >= longest + v.build.days && p.days <= all + v.build.days, p.days);
  assert.equal(p.started, false);
  w.Space.develop(s, v.parts[0].id);
  var p2 = w.Space.plan(s);
  assert.equal(p2.cost, cost - v.parts[0].cost);
  assert.ok(p2.started);
});
