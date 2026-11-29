// Fase 12: poengsum og dynastitavle.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Poengsum: formue, prestasjoner, generasjoner og år', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Testfirma', 'Kari Nordmann');
  T.run(w, s, 400);
  var sc = w.Score.calc(s);
  var sum = sc.parts.reduce(function (a, p) { return a + p.points; }, 0);
  assert.equal(sc.total, sum, 'delene summerer til totalen');
  assert.above(sc.total, 0);
  assert.equal(sc.parts.find(function (p) { return p.id === 'years'; }).points, 20, 'ett helt år');
  assert.equal(sc.parts.find(function (p) { return p.id === 'achievements'; }).points, Object.keys(s.achievements).length * 100);
});

test('Sluttmåten påvirker poengsummen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e8;
  var base = w.Score.calc(s).total;
  s.gameOver = true; s.gameOverKind = 'retired';
  assert.above(w.Score.calc(s).total, base);
  s.gameOverKind = 'bankrupt';
  assert.below(w.Score.calc(s).total, base);
  s.gameOverKind = 'sold';
  assert.near(w.Score.calc(s).total, base, 5, 'solgt: ingen bonus eller trekk (selskapet teller ikke lenger)');
});

test('Dynastitavlen holder de beste og sier hvilken plass du fikk', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Testfirma', 'Kari Nordmann');
  var row = w.Score.entry(s, '1.1.2026');
  assert.equal(row.family, 'Familien Nordmann');
  w.Save.clearHall();
  assert.equal(w.Save.hall().length, 0);
  assert.equal(w.Save.addToHall({ score: 100, family: 'A' }), 1);
  assert.equal(w.Save.addToHall({ score: 300, family: 'B' }), 1);
  assert.equal(w.Save.addToHall({ score: 200, family: 'C' }), 2);
  assert.equal(w.Save.hall().map(function (r) { return r.family; }).join(), 'B,C,A');
  for (var i = 0; i < 25; i++) w.Save.addToHall({ score: 1000 + i, family: 'X' + i });
  assert.equal(w.Save.hall().length, w.Config.score.hallSize, 'tavla har et tak');
  assert.equal(w.Save.addToHall({ score: 1, family: 'Lav' }), null, 'for lav til å komme på tavla');
});

test('Dynastikortet har nøkkeltall og generasjoner', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kortfirma', 'Kari Nordmann');
  T.run(w, s, 100);
  var c = w.Score.card(s);
  assert.equal(c.title, 'Familien Nordmann');
  assert.equal(c.stats.length, 6);
  assert.equal(c.generations.length, 1);
  assert.ok(/leder nå/.test(c.generations[0].text));
  var text = w.Score.cardText(s, 'https://eksempel.test/');
  assert.ok(/Familien Nordmann/.test(text) && /Poengsum/.test(text) && /Spill selv: https:\/\/eksempel.test\//.test(text));
});
