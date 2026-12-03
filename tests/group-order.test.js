// Fase 15: konserntabellen viser problemene først.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Konsern: uten leder først, så underskudd (verst øverst), så de beste', function () {
  var w = T.world();
  var subs = [
    { id: 1, management: 'director', lastMonthProfit: 500 },
    { id: 2, management: 'director', lastMonthProfit: -100 },
    { id: 3, management: 'none', lastMonthProfit: 900 },
    { id: 4, management: 'manual', lastMonthProfit: -900 },
    { id: 5, management: 'director', lastMonthProfit: 2000 }
  ];
  var order = w.Group.problemOrder(subs).map(function (s) { return s.id; }).join();
  assert.equal(order, '3,4,2,5,1');
  assert.equal(subs[0].id, 1, 'listen selv er ikke endret');
});

test('Konsern: beste direktørkandidat og ansettelse rett på raden', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e7;
  w.DevTools.apply(s, 'subsidiary', null, w.rand);
  T.run(w, s, 40);
  if (!s.directorCandidates.length) return;   // ingen kandidater i dette spillet
  var best = w.Group.bestDirector(s);
  s.directorCandidates.forEach(function (d) { assert.ok(d.skill <= best.skill); });
  var sub = s.subsidiaries[0];
  sub.management = 'none'; sub.director = null;
  assert.ok(w.Group.hireDirector(s, best.id, sub.id));
  assert.equal(sub.management, 'director');
  assert.equal(sub.director.id, best.id);
});
