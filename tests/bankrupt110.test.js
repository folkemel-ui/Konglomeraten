// Fase 110: konkurs bare én gang per dag, og grunnen er regningen som har vært ubetalt lengst.
var T = require('./run');
var test = T.test, assert = T.assert;

function broke(w) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.day = 100;
  s.money = 0;
  return s;
}

test('Konkurs 110: flere for gamle regninger samme dag gir én konkurs, med den eldste som grunn', function () {
  var w = T.world(), E = w.Engine, g = w.Config.graceDays;
  var s = broke(w);
  // Lagt inn i rekkefølge som ikke er etter alder
  E.addBill(s, 'supplier', 'Regning fra bakeren', 50000, s.day - g - 1);
  E.addBill(s, 'rent', 'Husleie', 80000, s.day - g - 9);
  E.addBill(s, 'loan', 'Banklån: avdrag og renter', 30000, s.day - g - 3);
  E.tick(s);
  assert.ok(s.gameOver);
  assert.equal(s.gameOverKind, 'bankrupt');
  assert.ok(/^Husleie har vært ubetalt i \d+ dager/.test(s.gameOverReason), s.gameOverReason);
  var logs = s.log.filter(function (l) { return /^Konkurs!/.test(l.text); });
  assert.equal(logs.length, 1, 'én logglinje om konkursen');
  var ends = s.timeline.list.filter(function (x) { return x.key === 'end'; });
  assert.ok(ends.length <= 1, 'ett sluttøyeblikk i tidslinjen');
  assert.ok(ends.length === 0 || /^Husleie/.test(ends[0].text));
  assert.equal(s.bills.length, 3, 'regningene blir stående');
});

test('Konkurs 110: regninger innenfor fristen gir ikke konkurs, og én over fristen gjør det', function () {
  var w = T.world(), E = w.Engine, g = w.Config.graceDays;
  var s = broke(w);
  E.addBill(s, 'supplier', 'Regning fra bakeren', 50000, s.day - g + 2);
  E.addBill(s, 'rent', 'Husleie', 80000, s.day - 1);
  E.tick(s);
  assert.ok(!s.gameOver);
  var s2 = broke(w);
  E.addBill(s2, 'supplier', 'Regning fra bakeren', 50000, s2.day - g + 1);
  E.addBill(s2, 'rent', 'Husleie', 80000, s2.day - 1);
  E.tick(s2);
  assert.ok(!s2.gameOver, 'en dag igjen av fristen (dagen telles etter regningene)');
  E.tick(s2);
  assert.ok(s2.gameOver, 'fristen gikk ut i dag');
  assert.ok(/^Regning fra bakeren har vært ubetalt i 14 dager/.test(s2.gameOverReason), s2.gameOverReason);
});
