// Fase 99: patentene – velg det beste for alle.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.money = 1e7;
  w.Group.establish(s, 'hotell', 'sverige'); w.Group.establish(s, 'hotell', 'tyskland');
  return s;
}
function rd(key, sector, income, mode) { return { key: key, kind: 'rd', sector: sector, label: key, income: income, mode: mode, until: 1e9, earned: 0 }; }

test('Patent 99: planen bytter forskningspatentene som står feil, og endrer ingenting selv', function () {
  var w = T.world(), P = w.Patents;
  var s = game(w);
  var hold = rd('rd:hotell:1', 'hotell', 1000, 'lisens');        // lite i lisens, mye eksklusivt
  var sell = rd('rd:bank:1', 'bank', 50000, 'eksklusiv');        // ingen banker: lisensen er best
  var ok = rd('rd:hotell:2', 'hotell', 1000, 'eksklusiv');       // står allerede riktig
  var med = { key: 'space:med', kind: 'space', sectors: null, label: 'Medisin', income: 9000, mode: 'lisens', until: 1e9, earned: 0 };
  s.patents = [hold, sell, ok, med];
  assert.equal(P.compare(s, hold).best, 'eksklusiv');
  var before = JSON.stringify(s.patents);
  var plan = P.bestPlan(s);
  assert.equal(JSON.stringify(s.patents), before, 'planen endrer ikke patentene');
  assert.equal(plan.total, 4);
  var keys = plan.changes.map(function (x) { return x.key + '>' + x.to; }).sort();
  assert.equal(keys.join(','), 'rd:bank:1>lisens,rd:hotell:1>eksklusiv');
  var want = P.compare(s, hold).diff + P.compare(s, sell).diff;
  assert.near(plan.gain, want, 1);
  T.noNaN(plan);
});

test('Patent 99: «Velg det beste» bytter, logger summen og står riktig etterpå', function () {
  var w = T.world(), P = w.Patents;
  var s = game(w);
  s.patents = [rd('rd:hotell:1', 'hotell', 1000, 'lisens'), rd('rd:bank:1', 'bank', 50000, 'eksklusiv')];
  var plan = P.applyBest(s);
  assert.equal(plan.changes.length, 2);
  assert.equal(s.patents[0].mode, 'eksklusiv');
  assert.equal(s.patents[1].mode, 'lisens');
  assert.ok(/2 patenter byttet til det beste valget: rundt .+ mer i måneden/.test(s.log[0].text), s.log[0].text);
  assert.equal(s.log[0].area, 'konsern');
  var again = P.bestPlan(s);
  assert.equal(again.changes.length, 0);
  assert.equal(again.gain, 0);
  var n = s.log.length;
  P.applyBest(s);
  assert.equal(s.log.length, n, 'ingen logglinje når alt står riktig');
});

test('Patent 99: produktpatentene deler kapasiteten og byttes ett om gangen', function () {
  var w = T.world(), P = w.Patents;
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.money = 1e7;
  w.Config.products.kaffebar.slice(0, 3).forEach(function (p) { s.research.done[p.id] = 1; P.file(s, 'p:' + p.id); });
  s.patents.forEach(function (p) { p.income = 0; });   // lisensen gir ingenting
  // Plass til akkurat litt flere kunder: bare noen av patentene lønner seg eksklusivt
  var room = w.Engine.walkInDemand(s) * 1.035;
  w.Engine.capacity = function () { return room; };
  var plan = P.bestPlan(s);
  assert.ok(plan.changes.length >= 1 && plan.changes.length < 3, 'ikke alle tre: ' + plan.changes.length);
  plan.changes.forEach(function (x) { assert.equal(x.to, 'eksklusiv'); assert.above(x.gain, 0); });
  // Etter byttet anbefaler planen ingenting mer
  P.applyBest(s);
  assert.equal(P.bestPlan(s).changes.length, 0);
  // Med god plass lønner alle seg
  w.Engine.capacity = function () { return 1e6; };
  s.patents.forEach(function (p) { p.mode = 'lisens'; });
  assert.equal(P.bestPlan(s).changes.length, 3);
});
