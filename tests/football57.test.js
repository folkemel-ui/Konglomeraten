// Fase 57: fotballklubben – trygge overganger og tydelige tall.
var T = require('./run');
var test = T.test, assert = T.assert;

function owner(w, day) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.personalWealth = 5e7;
  s.money = 1e8;
  if (day) s.day = day;
  assert.ok(w.Football.buy(s, 'sentrum'), 'kjøpt');
  return s;
}

test('Fotball 57: markedet fylles når klubben kjøpes i et åpent vindu', function () {
  var w = T.world();
  var s = owner(w, 5);                       // januar: vinduet er åpent
  assert.ok(w.Football.windowOpen(s));
  assert.equal(s.football.market.length, w.Config.football.transfers.offers);
  assert.equal(w.Football.marketNote(s), '');
  var s2 = owner(w, 100);                     // april: stengt
  assert.equal(s2.football.market.length, 0);
  assert.ok(/juli/.test(w.Football.marketNote(s2)), w.Football.marketNote(s2));
});

test('Fotball 57: kjøp og salg av stjerner sier hvorfor de ikke går', function () {
  var w = T.world();
  var s = owner(w, 5), c = s.football, x = c.market[0];
  c.account = x.price - 1000;
  assert.ok(/For lite på klubbkontoen/.test(w.Football.buyStarProblem(s, x.id)));
  assert.ok(!w.Football.buyStar(s, x.id));
  c.account = 1e8;
  for (var i = 0; i < w.Config.football.transfers.maxStars; i++) c.stars.push({ id: 900 + i, name: 'S' + i, boost: 3, wage: 1000, age: 25, retire: 33 });
  assert.ok(/Full tropp/.test(w.Football.buyStarProblem(s, x.id)));
  c.stars = [];
  assert.equal(w.Football.buyStarProblem(s, x.id), null);
  s.day = 100;
  assert.ok(/stengt.*juli/.test(w.Football.buyStarProblem(s, x.id)));
  assert.ok(/stengt/.test(w.Football.sellStarProblem(s)));
  s.day = 200;                                // juli
  assert.equal(w.Football.sellStarProblem(s), null);
  assert.equal(w.Football.nextWindow(s), 'januar');
});

test('Fotball 57: stadionutbyggingen viser hva den gir når tribunen er full', function () {
  var w = T.world();
  var s = owner(w, 100), c = s.football;
  c.fans = 50000;                             // langt flere enn det er plass til
  var g = w.Football.stadiumGain(s);
  assert.ok(g.full, 'full tribune');
  assert.equal(g.extra, w.Football.capacityAt(c.stadium + 1) - w.Football.capacity(c));
  assert.equal(g.perMatch, g.extra * w.Config.football.divisions[0].ticket);
  assert.ok(g.months > 0 && g.cost === w.Football.stadiumCost(c), JSON.stringify(g));
  c.fans = 100;                               // tom tribune: ingen ekstra billetter, men konsertene (fase 73) gir fortsatt mer
  var g2 = w.Football.stadiumGain(s);
  assert.ok(!g2.full && g2.extra === 0 && g2.perMatch === 0 && g2.events > 0 && g2.months > g.months, JSON.stringify(g2));
  T.noNaN(g);
});
