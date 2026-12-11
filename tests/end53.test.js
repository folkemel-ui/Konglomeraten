// Fase 53: poeng på valgene som avslutter spillet, og riktige høydepunkter i årsrapporten.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Slutt 53: endPreview gir poengsummen uten å endre spillet', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 40);
  var wealth = s.personalWealth;
  var p = w.Score.endPreview(s, 'sold', 1e6);
  assert.ok(p > 0, 'poeng: ' + p);
  assert.equal(s.gameOver, false);
  assert.equal(s.personalWealth, wealth);
  assert.ok(w.Score.endPreview(s, 'sold', 1e6) > w.Score.endPreview(s, 'sold', 0), 'salget teller');
  // Det samme som calc gir når spillet faktisk slutter slik.
  s.gameOver = true; s.gameOverKind = 'retired';
  var real = w.Score.calc(s).total;
  s.gameOver = false; s.gameOverKind = null;
  assert.equal(w.Score.endPreview(s, 'retired', 0), real);
});

test('Slutt 53: valgene i arvefølgen som avslutter spillet, viser poeng og er merket', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 10);
  s.person.startAge = 70;
  assert.ok(w.Personal.retire(s), 'stafettvalget kom');
  var d = s.decisions[s.decisions.length - 1];
  var ext = d.choices.filter(function (c) { return c.id === 'external'; })[0];
  var sell = d.choices.filter(function (c) { return c.id === 'sell'; })[0];
  var cont = d.choices.filter(function (c) { return c.id === 'continue'; })[0];
  assert.ok(ext.ends && sell.ends && !cont.ends);
  assert.ok(/ender på [\d  ]+ poeng/.test(ext.hint), ext.hint);
  assert.ok(/ender på [\d  ]+ poeng/.test(sell.hint), sell.hint);
});

test('Slutt 53: årsrapporten tar ikke med prestasjonslinjer eller kalenderpåminnelser', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 360);
  s.log.unshift({ day: 300, type: 'good', text: '📅 17. mai: flere kunder enn vanlig. Har du nok på lager?' });
  s.log.unshift({ day: 301, type: 'good', text: '🏆 Prestasjon låst opp: Test!' });
  var r = w.Advisor.yearReport(s, 1);
  assert.ok(r, 'årsrapport');
  r.events.forEach(function (e) { assert.ok(!/^📅|Prestasjon låst opp/.test(e.text), e.text); });
});

test('Slutt 53: sammendraget sier «minst tap» når beste måned er negativ', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  T.run(w, s, 360);
  s.monthHistory.forEach(function (m, i) { if (m.endDay <= 360) m.profit = -1000 * (i + 1); });
  var r = w.Advisor.yearReport(s, 1);
  assert.ok(r.best.profit < 0);
  assert.ok(/Minst tap var i/.test(r.summary), r.summary);
});
