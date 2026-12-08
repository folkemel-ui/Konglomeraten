// Fase 32: franchise, kundeklubb og tilbakekjøp av aksjer.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) { return w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg'); }
function ready(w, s) {
  s.business.outlets = 3;
  s.reputation = 70;
  s.brand = 30;
  s.money = 500000;
}

test('Franchise: krever tre utsalgssteder, omdømme og merkevare', function () {
  var w = T.world();
  var s = game(w);
  assert.ok(w.Franchise.problem(s), 'nytt spill kan ikke selge franchise');
  assert.equal(w.Franchise.sell(s), null);
  ready(w, s);
  assert.equal(w.Franchise.problem(s), null);
  assert.equal(w.Franchise.limit(s), 6);
});

test('Franchise: salget gir engangssum, og taket følger antall utsalgssteder', function () {
  var w = T.world();
  var s = game(w);
  ready(w, s);
  var money = s.money, rev = s.month.revenue;
  var f = w.Franchise.sell(s);
  assert.ok(f, 'solgt');
  assert.equal(s.money - money, w.Franchise.fee(s));
  assert.equal(s.month.revenue - rev, w.Franchise.fee(s));
  assert.ok(f.quality >= 0.55 && f.quality <= 1.25, 'kvalitet ' + f.quality);
  assert.ok(s.timeline.seen['franchise-1'], 'tidslinjen');
  for (var i = 0; i < 5; i++) assert.ok(w.Franchise.sell(s));
  assert.equal(w.Franchise.count(s), 6);
  assert.equal(w.Franchise.sell(s), null, 'taket er nådd');
  var towns = s.franchise.list.map(function (x) { return x.town; });
  assert.equal(new Set(towns).size, 6, 'hver by én gang');
});

test('Franchise: royalty ved månedsslutt, mer papirarbeid og litt færre kunder hjemme', function () {
  var w = T.world();
  var s = game(w);
  ready(w, s);
  var demand = w.Engine.expectedDemand(s), admin = w.Engine.adminNeeded(s);
  w.Franchise.sell(s);
  w.Franchise.sell(s);
  assert.below(w.Engine.expectedDemand(s), demand);
  assert.above(w.Engine.adminNeeded(s), admin);
  for (var d = 0; d < 30; d++) w.Franchise.tick(s);
  var expected = s.franchise.list.reduce(function (sum, f) { return sum + f.month; }, 0) * w.Config.franchise.royalty;
  var royalty = w.Franchise.monthly(s);
  assert.equal(royalty, Math.round(expected));
  assert.above(royalty, 0);
  assert.equal(s.franchise.royalties, royalty);
  assert.ok(s.franchise.list.every(function (f) { return f.month === 0 && f.total > 0; }));
});

test('Franchise: dårlige franchisetakere kan skade omdømmet, og avtalen kan sies opp', function () {
  var w = T.world();
  var s = game(w);
  ready(w, s);
  var f = w.Franchise.sell(s);
  f.quality = 0.55;
  w.Config.franchise.badChance = 100;   // sikkert treff
  var rep = s.reputation;
  w.Franchise.monthly(s);
  assert.below(s.reputation, rep);
  assert.equal(f.trouble, 1);
  var money = s.money;
  assert.ok(w.Franchise.terminate(s, f.id));
  assert.equal(money - s.money, w.Franchise.buyoutCost(s));
  assert.equal(w.Franchise.count(s), 0);
});

test('Franchise: spillet går et år med franchiser uten feil, og hovedstrømmen av tilfeldige tall er uendret', function () {
  var w1 = T.world(), w2 = T.world();
  var a = game(w1);
  game(w2);
  ready(w1, a);
  w1.Franchise.sell(a);
  w1.Franchise.tick(a);
  w1.Franchise.monthly(a);
  assert.equal(w1.rand(), w2.rand(), 'franchisen bruker egen tilfeldighet');
  T.run(w1, a, 360);
  T.noNaN(a);
  T.noNaN(a.franchise.list[0]);
  assert.above(a.franchise.royalties, 0);
});
