// Konsern og børs: datterselskaper, ledelse, skatt, oppkjøp, børsnotering og aksjonærer.
var T = require('./run');
var test = T.test, assert = T.assert;

function rich(w, ind) {
  var s = w.Engine.newGame(ind || 'kaffebar');
  s.money = 10000000;
  return s;
}

test('Starte datterselskap koster penger og krever en leder', function () {
  var w = T.world();
  var s = rich(w);
  var cost = w.Group.setupCost('kaffebar', 'sverige');
  var money = s.money;
  assert.ok(w.Group.establish(s, 'kaffebar', 'sverige'));
  assert.equal(s.money, money - cost);
  var sub = s.subsidiaries[0];
  assert.equal(sub.management, 'none', 'ingen ledige timer, så ingen leder');
  assert.ok(!w.Group.setManagement(s, sub.id, 'manual'), 'kan ikke lede selv uten ledige timer');
  s.hours.sales -= 2;
  assert.ok(w.Group.setManagement(s, sub.id, 'manual'));
  assert.equal(w.Engine.freeHours(s), 0, 'timene går med til å lede');
  assert.above(w.Group.managementFactor(sub, s), w.Config.group.unmanagedFactor);
});

test('Direktør kan ansettes og gir lønn som kostnad', function () {
  var w = T.world();
  var s = rich(w);
  w.Group.establish(s, 'verksted', 'tyskland');
  T.run(w, s, 1); // kandidater lages første dag
  var sub = s.subsidiaries[0];
  var d = s.directorCandidates[0];
  var fixed = w.Group.expected(s, sub).cost;
  assert.ok(w.Group.hireDirector(s, d.id, sub.id));
  assert.equal(sub.management, 'director');
  assert.above(w.Group.expected(s, sub).cost, fixed - 1, 'direktørlønn kommer i tillegg');
});

test('Utvidelse øker nivå og blir dyrere for hvert nivå', function () {
  var w = T.world();
  var s = rich(w);
  w.Group.establish(s, 'bakeri', 'danmark');
  var sub = s.subsidiaries[0];
  var c1 = w.Group.upgradeCost(sub);
  assert.ok(w.Group.upgrade(s, sub.id));
  assert.equal(sub.level, 2);
  assert.above(w.Group.upgradeCost(sub), c1);
  assert.above(w.Group.employees(sub), w.Config.sectors.bakeri.employees);
});

test('Overskudd i utlandet gir skatteregning ved månedsslutt', function () {
  var w = T.world();
  var s = rich(w);
  w.Group.establish(s, 'kaffebar', 'sverige');
  var sub = s.subsidiaries[0];
  sub.level = 6; sub.management = 'director';
  sub.director = { id: 1, name: 'A B', skill: 5, personality: 'lojal', salary: 10000 };
  T.run(w, s, 30);
  assert.above(sub.lastMonthProfit, 0, 'selskapet tjente penger');
  var tax = s.bills.find(function (b) { return b.kind === 'tax'; });
  assert.ok(tax, 'skatteregning');
  assert.near(tax.amount, sub.lastMonthProfit * w.World.market('sverige').tax, 2);
});

test('Selskaper til salgs kan kjøpes', function () {
  var w = T.world();
  var s = rich(w);
  T.run(w, s, 1);
  assert.ok(s.forSale.length > 0);
  var c = s.forSale[0];
  assert.ok(w.Group.buy(s, c.id));
  assert.equal(s.subsidiaries.length, 1);
  assert.equal(s.stats.acquisitions, 1);
  assert.ok(s.subsidiaries[0].acquired);
});

test('Selge datterselskap gir penger', function () {
  var w = T.world();
  var s = rich(w);
  w.Group.establish(s, 'matbil', 'norge');
  var money = s.money;
  w.Group.sell(s, s.subsidiaries[0].id);
  assert.equal(s.subsidiaries.length, 0);
  assert.above(s.money, money);
});

test('Børsnotering krever verdi og datterselskaper', function () {
  var w = T.world();
  var s = rich(w);
  assert.ok(!w.Stock.canIpo(s));
  w.Group.establish(s, 'kaffebar', 'sverige');
  w.Group.establish(s, 'bakeri', 'danmark');
  s.lastMonthProfit = 300000;
  assert.ok(w.Stock.canIpo(s));
  var money = s.money;
  var admin = w.Engine.adminNeeded(s);
  assert.ok(w.Stock.ipo(s, 0.3));
  assert.ok(s.stock.listed);
  assert.near(s.ownership, 70, 0.001);
  assert.above(s.money, money);
  assert.equal(w.Engine.investorOffer(s), null, 'ingen private investorer etter børsnotering');
  assert.near(w.Engine.adminNeeded(s), admin + w.Config.stock.adminHours, 0.001, 'børs gir mer papirarbeid');
});

function listed(w) {
  var s = rich(w);
  w.Group.establish(s, 'kaffebar', 'sverige');
  w.Group.establish(s, 'bakeri', 'danmark');
  s.lastMonthProfit = 300000;
  w.Stock.ipo(s, 0.3);
  return s;
}

test('Bom på kvartalet gir aksjonærpress og lavere kurs', function () {
  var w = T.world();
  var s = listed(w);
  var price = s.stock.price;
  s.stock.lastQuarterProfit = 1e9;
  s.stock.nextQuarterDay = s.day;
  w.Engine.tick(s, w.rand);
  assert.equal(s.stock.pressure, 1);
  assert.below(s.stock.price, price);
});

test('Aksjonærer med flertall sparker deg etter for mange bom', function () {
  var w = T.world();
  var s = listed(w);
  s.ownership = 40;
  s.stock.pressure = w.Config.stock.pressureLimit;
  s.stock.lastQuarterProfit = 1e9;
  s.stock.nextQuarterDay = s.day;
  w.Engine.tick(s, w.rand);
  assert.ok(s.gameOver);
  assert.equal(s.gameOverKind, 'fired');
});

test('Utbytte går delvis til din private formue', function () {
  var w = T.world();
  var s = listed(w);
  var wealth = s.personalWealth;
  assert.ok(w.Stock.payDividend(s, 100000));
  assert.near(s.personalWealth - wealth, 100000 * s.ownership / 100, 1);
});

test('Fiendtlig oppkjøp: salg avslutter spillet med utbetaling', function () {
  var w = T.world();
  var s = rich(w);
  var holding = { id: 77, strategy: 'holding', name: 'Holding', price: 45, reputation: 55, size: 1, cash: 1e9, campaignDays: 0, aggressiveDays: 0, monthProfit: 0 };
  s.competitors.push(holding);
  w.Competitors.offerTakeover(s, holding, 1000000);
  var d = s.decisions[0];
  assert.equal(d.type, 'takeover');
  w.Engine.resolveDecision(s, d.id, 'sell');
  assert.ok(s.gameOver);
  assert.equal(s.gameOverKind, 'sold');
});

test('Fem år med konsern går uten feil', function () {
  var w = T.world({ seed: 3 });
  var s = w.Engine.newGame('kaffebar');
  for (var day = 0; day < 1800 && !s.gameOver; day++) {
    if (day === 200) { s.money += 2000000; w.Group.establish(s, 'kaffebar', 'sverige'); w.Group.establish(s, 'app', 'usa'); }
    T.run(w, s, 1);
  }
  T.noNaN(s, 'state');
  assert.ok(isFinite(w.Engine.valuation(s)));
  s.subsidiaries.forEach(function (sub) { T.noNaN(sub, 'sub'); });
});
