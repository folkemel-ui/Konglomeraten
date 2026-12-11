// Fase 14: romselskapet.
var T = require('./run');
var test = T.test, assert = T.assert;

function rich(w) {
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e10;
  return s;
}
function finishParts(w, s, rand) {
  var v = w.Space.current(s);
  for (var i = 0; i < 1000 && !w.Space.allPartsDone(s); i++) {
    v.parts.forEach(function (p) { if (w.Space.partStatus(s, p.id) === 'none') w.Space.develop(s, p.id); });
    w.Space.tick(s, rand);
  }
  assert.ok(w.Space.allPartsDone(s), 'alle delene ferdige');
}

test('Romselskap: koster penger å starte, og krever nok i kassa', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  assert.ok(!w.Space.founded(s));
  assert.ok(w.Space.problem(s, 'found'));
  assert.ok(!w.Space.found(s));
  s.money = 6e7;
  assert.ok(w.Space.found(s));
  assert.equal(s.money, 6e7 - w.Config.space.foundCost);
  assert.ok(!w.Space.found(s), 'bare ett romselskap');
});

test('Romselskap: deler utvikles over tid, høyst to om gangen, og får kvalitet', function () {
  var w = T.world();
  var s = rich(w);
  w.Space.found(s);
  var v = w.Space.current(s);
  assert.equal(v.id, 'v1');
  assert.ok(w.Space.develop(s, 'motor'));
  assert.ok(w.Space.develop(s, 'tank'));
  assert.ok(!w.Space.develop(s, 'skrog'), 'bare to samtidig');
  assert.equal(w.Space.partStatus(s, 'motor'), 'working');
  for (var i = 0; i < 35; i++) w.Space.tick(s, function () { return 0.5; });
  assert.equal(w.Space.partStatus(s, 'tank'), 'done');
  assert.near(s.space.parts.tank.q, 0.775, 0.001);
  assert.ok(w.Space.develop(s, 'skrog'), 'plass til en ny del');
  assert.ok(!w.Space.build(s), 'raketten krever alle delene');
});

test('Romselskap: test på nytt gjør delen bedre', function () {
  var w = T.world();
  var s = rich(w);
  w.Space.found(s);
  finishParts(w, s, function () { return 0; });
  var q = s.space.parts.motor.q;
  assert.near(q, w.Config.space.qualityMin, 0.001);
  var money = s.money;
  assert.ok(w.Space.retest(s, 'motor'));
  assert.equal(money - s.money, w.Space.retestCost(w.Space.current(s).parts[0]));
  assert.equal(w.Space.partStatus(s, 'motor'), 'retest');
  for (var i = 0; i < 30; i++) w.Space.tick(s, Math.random);
  assert.near(s.space.parts.motor.q, q + (1 - q) * 0.5, 0.001);
});

test('Romselskap: bedre deler gir bedre sjanse for å lykkes', function () {
  var w = T.world();
  var s = rich(w);
  w.Space.found(s);
  finishParts(w, s, function () { return 0; });
  var low = w.Space.chance(s);
  w.Space.current(s).parts.forEach(function (p) { s.space.parts[p.id].q = 1; });
  var high = w.Space.chance(s);
  assert.above(high, low);
  assert.ok(high <= w.Config.space.chanceMax);
});

test('Romselskap: mislykket oppskyting – raketten må bygges på nytt, den svakeste delen blir bedre', function () {
  var w = T.world();
  var s = rich(w);
  w.Space.found(s);
  finishParts(w, s, function () { return 0.5; });
  s.space.parts.styring.q = 0.6;
  assert.ok(w.Space.build(s));
  assert.ok(w.Space.problem(s, 'launch'), 'ikke klar mens den bygges');
  for (var i = 0; i < 45; i++) w.Space.tick(s, Math.random);
  assert.ok(s.space.rocket.ready);
  assert.equal(w.Space.launch(s, function () { return 0.999; }), false);
  assert.equal(s.space.version, 0);
  assert.equal(s.space.rocket, null);
  assert.near(s.space.parts.styring.q, 0.7, 0.001);
  assert.ok(w.Space.build(s), 'kan bygges igjen uten nye deler');
});

test('Romselskap: vellykket oppskyting gir neste versjon, verdi og inntekt', function () {
  var w = T.world();
  var s = rich(w);
  w.Space.found(s);
  var v0 = w.Engine.operatingValue(s);
  [0, 1].forEach(function (n) {
    finishParts(w, s, function () { return 0.9; });
    assert.ok(w.Space.build(s));
    for (var i = 0; i < 200 && !s.space.rocket.ready; i++) w.Space.tick(s, Math.random);
    assert.equal(w.Space.launch(s, function () { return 0; }), true);
    assert.equal(s.space.version, n + 1);
  });
  assert.equal(w.Space.current(s).id, 'v3');
  assert.equal(w.Space.monthlyIncome(s), w.Config.space.versions[1].income);
  assert.above(w.Engine.operatingValue(s), v0 * 1.07);
  w.Achievements.check(s);
  assert.ok(s.achievements['space-launch']);
  var sc = w.Score.calc(s).parts.find(function (p) { return p.id === 'space'; });
  assert.equal(sc.points, 2 * w.Config.score.perSpaceVersion);
});

test('Romselskap: alle versjonene til månen, i et helt spill uten feil', function () {
  var w = T.world();
  var s = rich(w);
  s.money = 1e11;
  assert.ok(w.Space.found(s));
  // Fase 38: Mars tar mange år – hold helsa oppe, så spillet ikke slutter underveis.
  function run(days) { s.person.health = 100; s.person.stress = 10; T.run(w, s, days); }
  var n = w.Space.versions().length;
  for (var k = 0; k < n; k++) {
    var v = w.Space.current(s);
    v.parts.forEach(function (p) { w.Space.develop(s, p.id); });
    for (var d = 0; d < 1000 && !(s.space.rocket && s.space.rocket.ready); d++) {
      v.parts.forEach(function (p) { w.Space.develop(s, p.id); });
      if (w.Space.allPartsDone(s) && !s.space.rocket) assert.ok(w.Space.build(s));
      run(1);
      s.decisions = [];
    }
    var guard = 0;
    while (s.space.version === k && guard++ < 50) {
      // Fase 38: Mars venter på oppskytingsvinduet og på at forrige ferd er fram.
      for (var q = 0; q < 900 && s.space.rocket && s.space.rocket.ready && w.Space.problem(s, 'launch'); q++) { run(1); s.decisions = []; }
      if (!w.Space.launch(s)) {
        w.Space.build(s); for (var j = 0; j < 200 && !s.space.rocket.ready; j++) run(1); }
    }
    assert.equal(s.space.version, k + 1, 'versjon ' + v.id);
  }
  assert.ok(w.Space.finished(s));
  for (var r = 0; r < 300 && s.space.voyage; r++) run(1);
  assert.equal(w.Space.doneVersions(s).length, n, 'alle er fram');
  w.Achievements.check(s);
  assert.ok(s.achievements['space-moon'], 'prestasjon');
  assert.ok(w.Space.problem(s, 'develop', 'motor'));
  T.noNaN(s, 'state');
});

test('Romselskap: drift koster hver måned og føres som regning', function () {
  var w = T.world();
  var s = rich(w);
  w.Space.found(s);
  var before = s.bills.length;
  s.day = 30;
  w.Space.tick(s, Math.random);
  var bill = s.bills.slice(before).find(function (b) { return /Romfart/.test(b.text); });
  assert.ok(bill);
  assert.equal(bill.amount, w.Config.space.monthlyBase);
});

test('Romselskap: gamle lagringer får romselskap-feltet', function () {
  var w = T.world();
  var s = w.Engine.newGame('klesmerke');
  delete s.space;
  w.Engine.ensureFields(s);
  assert.ok(s.space && !w.Space.founded(s));
});
