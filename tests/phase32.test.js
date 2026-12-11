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
  var bid = w.Franchise.applicants(s)[0].bid;   // fase 77: budet fra søkeren
  var f = w.Franchise.sell(s);
  assert.ok(f, 'solgt');
  assert.equal(s.money - money, bid);
  assert.equal(s.month.revenue - rev, bid);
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

// ---------- Kundeklubb ----------

test('Kundeklubb: medlemmene vokser mot taket og gir kunder som kommer jevnt', function () {
  var w = T.world();
  var s = game(w);
  s.money = 1e6;
  var walk = w.Engine.walkInDemand(s);
  assert.equal(w.Engine.expectedDemand(s), walk, 'ingen medlemmer ennå');
  assert.ok(w.Marketing.setProgram(s, 'lojalitet', true));
  s.programs.lojalitet.level = 1;
  for (var d = 0; d < 400; d++) w.Club.tick(s, { sold: 60, demand: 60, lostCustomers: 0 });
  var cl = s.club;
  assert.above(cl.members, cl.cap * 0.5, 'nær taket: ' + cl.members + ' av ' + cl.cap);
  assert.ok(cl.members <= cl.cap, 'ikke over taket');
  assert.near(w.Engine.expectedDemand(s) - walk, cl.members * w.Config.club.visitRate, 1e-9);
});

test('Kundeklubb: tomme hyller, høy pris og stopp får medlemmene til å gå', function () {
  var w = T.world();
  var s = game(w);
  s.money = 1e6;
  w.Marketing.setProgram(s, 'lojalitet', true);
  s.club.members = 200;
  s.club.cap = 300;
  w.Club.tick(s, { sold: 0, demand: 100, lostCustomers: 0 });
  var calm = 200 - s.club.members;
  s.club.members = 200;
  w.Club.tick(s, { sold: 50, demand: 100, lostCustomers: 50 });
  var empty = 200 - s.club.members + 50 * 0.03 * s.programs.lojalitet.level;
  assert.above(empty, calm * 5, 'tomme hyller: ' + empty + ' mot ' + calm);
  s.club.members = 200;
  s.business.price = w.Config.industries.kaffebar.referencePrice * 2;
  w.Club.tick(s, { sold: 0, demand: 100, lostCustomers: 0 });
  assert.above(200 - s.club.members, calm, 'høy pris');
  s.business.price = w.Config.industries.kaffebar.referencePrice;
  w.Marketing.setProgram(s, 'lojalitet', false);
  s.club.members = 200;
  w.Club.tick(s, { sold: 0, demand: 100, lostCustomers: 0 });
  assert.near(s.club.members, 200 * (1 - w.Config.club.offDecay), 1e-9, 'uten programmet');
});

test('Kundeklubb: et år med klubben gir medlemmer og tusen-milepæl i tidslinjen når den nås', function () {
  var w = T.world();
  var s = game(w);
  s.money = 1e6;
  w.Marketing.setProgram(s, 'lojalitet', true);
  T.run(w, s, 360);
  T.noNaN(s.club);
  assert.above(s.club.members, 5, 'medlemmer: ' + s.club.members);
  s.club.members = 999.9;
  w.Engine.walkInDemand = function () { return 2000; };   // plass til mange
  w.Club.tick(s, { sold: 100, demand: 100, lostCustomers: 0 });
  assert.ok(s.timeline.seen['club-1000']);
});

// ---------- Tilbakekjøp av aksjer ----------

function listed(w) {
  var s = game(w);
  s.money = 5e7;
  s.stock.listed = true;
  s.stock.shares = 100000;
  s.stock.price = 200;
  s.stock.ipoPrice = 100;
  s.ownership = 60;
  w.Stock.ensure(s);
  return s;
}

test('Tilbakekjøp: færre aksjer, høyere eierandel og kurs, pengene går ut', function () {
  var w = T.world();
  var s = listed(w);
  var plan = w.Stock.buybackPlan(s);
  assert.equal(plan.problem, null);
  assert.equal(plan.shares, 5000);
  assert.equal(plan.cost, Math.round(5000 * 200 * 1.03));
  var money = s.money;
  assert.ok(w.Stock.buyback(s));
  assert.equal(s.stock.shares, 95000);
  assert.near(s.ownership, 60000 / 95000 * 100, 1e-9);
  assert.near(s.stock.price, 204, 1e-9);
  assert.equal(money - s.money, plan.cost);
  assert.equal(s.stock.events[s.stock.events.length - 1].kind, 'buyback');
});

test('Tilbakekjøp: krever penger, børsnotering og at minst 10 % er igjen på børsen', function () {
  var w = T.world();
  var s = game(w);
  assert.equal(w.Stock.buybackPlan(s), null, 'ikke børsnotert');
  assert.ok(!w.Stock.buyback(s));
  s = listed(w);
  s.money = 1000;
  assert.equal(w.Stock.buybackPlan(s).problem, 'Ikke nok penger');
  assert.ok(!w.Stock.buyback(s));
  s.money = 1e9;
  for (var i = 0; i < 40 && w.Stock.buyback(s); i++);
  assert.near(100 - s.ownership, 10, 0.5, 'stopper ved 10 % på børsen');
  assert.ok(w.Stock.buybackPlan(s).problem);
});
