// Fase 65: megaprosjektene – nytten i kroner.
var T = require('./run');
var test = T.test, assert = T.assert;

function group(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 5e8;
  w.Group.establish(s, 'kaffebar', 'norge');
  w.Group.establish(s, 'bakeri', 'sverige');
  w.Group.establish(s, 'hotell', 'japan');
  s.lastMonthProfit = 300000;
  return s;
}

test('Fase 65: grå «Bygg» sier hvorfor', function () {
  var w = T.world();
  var s = group(w);
  assert.equal(w.Projects.buildProblem(s, 'hovedkontor'), null);
  s.money = 10e6;
  assert.ok(/^Mangler 15\s000\s000 kr$/.test(w.Projects.buildProblem(s, 'hovedkontor')), w.Projects.buildProblem(s, 'hovedkontor'));
  s.money = 5e8;
  w.Projects.build(s, 'hovedkontor');
  assert.equal(w.Projects.buildProblem(s, 'hovedkontor'), 'Bygges nå');
});

test('Fase 65: verdien stemmer før og etter bygging', function () {
  var w = T.world();
  var s = group(w);
  var V = w.Engine.operatingValue(s), g = w.Projects.gain(s, 'hovedkontor');
  assert.near(g.value, V * 0.1, 1);
  w.Projects.build(s, 'hovedkontor'); w.Projects.finish(s, 'hovedkontor');
  var V2 = w.Engine.operatingValue(s);
  assert.ok(V2 - V >= g.value - 1, 'minst 10 % (omdømmet gir litt ekstra)');
  assert.near(w.Projects.gain(s, 'hovedkontor').value, V2 - V2 / 1.1, 1);
  T.noNaN(w.Projects.gain(s, 'skyskraper'));
  assert.equal(w.Projects.gain(s, 'skyskraper').monthly, 1500000);
});

test('Fase 65: forskningssenteret – kroner som stemmer med omsetningen', function () {
  var w = T.world();
  var s = group(w);
  var rev = function () { return s.subsidiaries.reduce(function (a, x) { return a + w.Group.expected(s, x).revenue; }, 0) * w.Config.monthLength; };
  var before = rev(), g = w.Projects.gain(s, 'forskning');
  assert.equal(g.applies.n, 3);
  assert.above(g.monthly, 0);
  assert.below(g.monthly, before * 0.1 + 1);
  assert.near(g.payback, 75e6 / g.monthly, 0.001);
  w.Projects.build(s, 'forskning'); w.Projects.finish(s, 'forskning');
  assert.near(rev() - before, before * 0.1, before * 0.001);
  assert.near(w.Projects.gain(s, 'forskning').monthly, g.monthly, g.monthly * 0.01);
});

test('Fase 65: havn og akademi gjelder bare noen selskaper', function () {
  var w = T.world();
  var s = group(w);
  var h = w.Projects.gain(s, 'havn');
  assert.equal(h.applies.n, 2); assert.equal(h.applies.total, 3);
  var a = w.Projects.gain(s, 'akademi');
  assert.equal(a.applies.n, 0); assert.equal(a.monthly, 0);
  s.subsidiaries[0].management = 'director';
  s.subsidiaries[0].director = { id: 1, name: 'Test', skill: 3, personality: Object.keys(w.Config.personalities)[0], salary: 20000 };
  a = w.Projects.gain(s, 'akademi');
  assert.equal(a.applies.n, 1); assert.above(a.monthly, 0);
});

test('Fase 65: logistikk, mediehus, datasenter og stiftelse', function () {
  var w = T.world();
  var s = group(w);
  s.monthHistory.push({ costs: { varer: 100000, markedsforing: 40000 } });
  var l = w.Projects.gain(s, 'logistikk');
  assert.above(l.monthly, 20000 - 1);
  assert.equal(w.Projects.gain(s, 'mediehus').monthly, 20000);
  assert.near(w.Projects.gain(s, 'datasenter').hours, w.Engine.adminNeeded(s) * 0.4, 0.06);
  var st = w.Projects.gain(s, 'stiftelse');
  assert.equal(st.heir.children, 0);
  ['hovedkontor', 'logistikk', 'mediehus', 'forskning', 'stiftelse', 'akademi', 'datasenter', 'havn', 'skyskraper'].forEach(function (id) {
    T.noNaN(w.Projects.gain(s, id));
  });
});
