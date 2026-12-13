// Retting: daglig leder sammenligner testuka med målingen på like vilkår (hendelser, helger og sesong regnes bort),
// og regnestykket for «langt unna» bruker ukas snitt, ikke bare dagen i dag.
var T = require('./run');
var test = T.test, assert = T.assert;

function hired(w) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.money = 1e6;
  w.Manager.hire(s);
  return s;
}
function week(w, s, customers) {
  for (var i = 0; i < w.Config.manager.priceEvery; i++) w.Manager.record(s, { demand: customers, sold: customers });
}

test('Leder (uke): en dårlig uke av andre grunner gjør ikke en god pris til et tap', function () {
  var w = T.world(), M = w.Manager, E = w.Engine;
  var s = hired(w);
  var p0 = s.business.price, cost = E.unitCost(s);
  week(w, s, 100);
  var p1 = s.business.price;
  assert.equal(p1, Math.round(p0 * 1.05));
  // Testprisen ville tjent mer i en vanlig uke, men uka har 40 % færre kunder av andre grunner (en hendelse).
  var fewer = Math.floor(100 * (p0 - cost) / (p1 - cost)) + 2;
  var real = E.expectedDemand;
  E.expectedDemand = function (st) { return real(st) * 0.6; };
  try { week(w, s, Math.round(fewer * 0.6)); } finally { E.expectedDemand = real; }
  var l = M.trialStatus(s).lesson;
  assert.ok(l.kept, l.text);
  assert.ok(/regnet om fordi uka hadde færre kunder av andre grunner/.test(l.text), l.text);
  assert.equal(s.business.price, p1);
});

test('Leder (uke): «langt unna» bruker ukas snitt, så én enkelt dag ikke flytter prisen', function () {
  var w = T.world(), M = w.Manager, E = w.Engine;
  var s = hired(w);
  var p0 = s.business.price, real = E.expectedDemand, n = 0;
  // Siste dag i målingen (når regnestykket kjøres) er en travel dag: dobbelt så mange kunder.
  E.expectedDemand = function (st) { return real(st) * (n >= w.Config.manager.priceEvery ? 2 : 1); };
  try {
    for (var i = 0; i < w.Config.manager.priceEvery; i++) { n = i + 1 === w.Config.manager.priceEvery ? 99 : i; M.record(s, { demand: 100, sold: 100 }); }
  } finally { E.expectedDemand = real; }
  assert.ok(!/langt unna/.test((M.trialStatus(s).lesson || {}).text || ''), (M.trialStatus(s).lesson || {}).text);
  assert.equal(s.business.price, Math.round(p0 * 1.05), 'vanlig test, ikke et hopp');
});
