// Fase 119: daglig leder sier hvorfor en pris som tjente litt mer, likevel forkastes (under trial.keepGain).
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

test('Leder 119: litt mer, men under terskelen, gir «For lite til å være sikker»', function () {
  var w = T.world(), M = w.Manager;
  var s = hired(w);
  var p0 = s.business.price, cost = w.Engine.unitCost(s);
  week(w, s, 1000);
  var p1 = s.business.price;
  // Akkurat så mange kunder at fortjenesten blir litt høyere, men under keepGain (1 %).
  var base = 1000 * (p0 - cost), n = Math.ceil(base * 1.002 / (p1 - cost));
  assert.ok(n * (p1 - cost) > base && n * (p1 - cost) < base * (1 + w.Config.manager.trial.keepGain), 'oppsettet treffer mellom 0 og 1 %');
  week(w, s, n);
  var l = M.trialStatus(s).lesson;
  assert.ok(!l.kept, l.text);
  assert.equal(s.business.price, p0);
  var t = l.text.replace(/[\u00a0\u202f]/g, ' ');
  assert.ok(/^Prøvde \d+ kr: \d+ færre kunder om dagen, men \+[\d ]+ kr\/dag\. For lite til å være sikker\. Går tilbake til \d+ kr\./.test(t), t);
});

test('Leder 119: et tap sier ikke «For lite til å være sikker»', function () {
  var w = T.world(), M = w.Manager;
  var s = hired(w);
  week(w, s, 100);
  week(w, s, 70);
  var t = M.trialStatus(s).lesson.text.replace(/[\u00a0\u202f]/g, ' ');
  assert.ok(/om dagen, −[\d ]+ kr\/dag\. Går tilbake til/.test(t), t);
  assert.ok(t.indexOf('For lite') < 0, t);
});
