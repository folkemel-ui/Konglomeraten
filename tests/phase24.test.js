// Fase 24: nye sektorer, verdikjeden, byer, avisen og musikk-stemningen.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w, money) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari');
  s.money = money || 1e8;
  return s;
}

test('Sektorer: de seks nye kan startes, gir overskudd og har navn', function () {
  var w = T.world();
  var s = game(w);
  ['rederi', 'energi', 'media', 'bank', 'eiendom', 'dagligvare'].forEach(function (id) {
    assert.ok(w.Config.sectors[id], id);
    assert.ok(w.Group.COMPANY[id].length >= 4, id + ' har firmanavn');
    assert.ok(w.Group.establish(s, id, 'norge'), 'kan starte ' + id);
    // Som i visningen: et selskap du leder selv, på nivå 1.
    var preview = { sector: id, market: 'norge', level: 1, management: 'manual', reputation: 50, boostDays: 0 };
    assert.ok(w.Group.expectedMonthlyProfit(s, preview) > 0, id + ' går med overskudd på nivå 1: ' + Math.round(w.Group.expectedMonthlyProfit(s, preview)));
  });
  T.run(w, s, 90);
  T.noNaN(s);
});

test('Sektorer: rederiet følger konjunkturene, dagligvare tåler kriser', function () {
  var w = T.world();
  var s = game(w);
  w.Group.establish(s, 'rederi', 'norge');
  w.Group.establish(s, 'dagligvare', 'norge');
  var rederi = s.subsidiaries[0], dagl = s.subsidiaries[1];
  var mk = s.investments.market;
  mk.pos = 0.1;   // oppgang
  assert.equal(w.Investments.marketPhase(s).id, 'opp');
  var up = w.Group.expected(s, rederi).revenue;
  mk.pos = Math.PI + 0.1;   // nedgang
  assert.equal(w.Investments.marketPhase(s).id, 'ned');
  var down = w.Group.expected(s, rederi).revenue;
  assert.ok(up > down * 1.5, 'rederiet tjener mye mer i oppgang');
  var d0 = w.Group.expected(s, dagl).revenue;
  s.modifiers.push({ id: 'test', days: 30, demandMult: 0.6, costMult: 1 });
  var d1 = w.Group.expected(s, dagl).revenue;
  assert.ok(d1 / d0 > 0.85, 'dagligvare merker lite av krisen: ' + (d1 / d0));
});

test('Sektorer: eiendom stiger i verdi hver måned', function () {
  var w = T.world();
  var s = game(w);
  w.Group.establish(s, 'eiendom', 'norge');
  var sub = s.subsidiaries[0];
  var v0 = w.Group.assetValue(sub);
  T.run(w, s, 60);
  assert.ok(sub.appreciation > 0);
  assert.ok(w.Group.assetValue(sub) > v0);
});

test('Verdikjede: bakeri gir kaffebarer og hjemmebedriften billigere varer', function () {
  var w = T.world();
  var s = game(w);
  w.Group.establish(s, 'kaffebar', 'sverige');
  var cafe = s.subsidiaries[0];
  var rate0 = w.Group.varCostRate(s, cafe), price0 = w.Supply.price(s, 'grossist');
  w.Group.establish(s, 'bakeri', 'norge');
  var bakery = s.subsidiaries[1];
  bakery.level = 10;
  assert.equal(w.Group.chainStrength(s, w.Config.group.chains[0]), 1);
  assert.ok(w.Group.varCostRate(s, cafe) < rate0, 'kaffebaren får billigere varer');
  assert.ok(w.Supply.price(s, 'grossist') < price0, 'hjemmebedriften (kaffebar) også');
  assert.equal(w.Group.varCostRate(s, bakery), w.Group.varCostRate(s, { sector: 'bakeri' }), 'bakeriet leverer ikke til seg selv');
  var row = w.Group.chains(s).find(function (r) { return r.chain.id === 'bakst'; });
  assert.ok(row.home && row.users === 1 && row.strength === 1);
});

test('Verdikjede: egen bank gir billigere lån, mediehus gir omdømme', function () {
  var w = T.world();
  var s = game(w, 0);
  s.money = 5e6;
  var t = w.Config.loanTypes[0];
  w.Group.establish(s, 'bank', 'norge');
  s.subsidiaries[0].level = 10;
  s.money = 0;
  assert.ok(w.Engine.takeLoan(s, 50000, t.id));
  assert.ok(s.loans[s.loans.length - 1].rate < t.annualRate, 'lavere rente');
  s.money = 1e6;
  w.Group.establish(s, 'media', 'norge');
  s.subsidiaries[1].level = 10;
  s.reputation = 50;
  assert.ok(w.Group.mediaBoost(s) > 0);
  assert.ok(s.reputation > 50);
});

test('Byer: datterselskapene fordeles på byene, og gamle lagringer får by', function () {
  var w = T.world();
  var s = game(w);
  for (var i = 0; i < 4; i++) w.Group.establish(s, 'kaffebar', 'norge');
  var cities = s.subsidiaries.map(function (x) { return x.city; });
  assert.equal(cities.join(), 'Oslo,Bergen,Trondheim,Stavanger');
  assert.ok(/Bergen/.test(s.subsidiaries[1].name));
  s.subsidiaries.forEach(function (x) { delete x.city; });
  w.Engine.ensureFields(s);
  assert.equal(s.subsidiaries.map(function (x) { return x.city; }).join(), cities.join(), 'byen finnes fra navnet');
  w.Config.markets.forEach(function (m) {
    w.World.cities(m.id).forEach(function (c) { assert.ok(isFinite(c.lon) && isFinite(c.lat), m.id + ' ' + c.name); });
  });
});

test('Avis: månedlige nyheter, nyheter fra tidslinjen og fra landene', function () {
  var w = T.world();
  var s = game(w);
  T.run(w, s, 120);
  T.noNaN(s);
  assert.ok(s.news.list.length >= 4, 'nyheter hver måned: ' + s.news.list.length);
  assert.ok(s.news.list.length <= w.Config.news.max);
  assert.ok(s.news.list.some(function (n) { return n.tag === 'Bønna'; }), 'tidslinjen gir nyheter om deg');
  // Ingen småsak gjentas blant de siste
  var fill = s.news.list.filter(function (n) { return n.filler !== undefined; }).map(function (n) { return n.filler; });
  assert.equal(new Set(fill).size, fill.length);
  // Valutakrise i et land blir en nyhet med landet
  var m = w.Config.markets.find(function (x) { return x.risk; });
  w.News.add(s, 'Test fra ' + m.name, { market: m.id, icon: '💱', tone: 'bad' });
  assert.equal(w.News.latestFor(s, m.id, 30).head, 'Test fra ' + m.name);
  var f = w.News.front(s, 5);
  assert.ok(f.lead && f.rest.length <= 5);
});

test('Avis: gamle lagringer får en tom avis, og forsiden har alltid en hovedsak', function () {
  var w = T.world();
  var s = game(w);
  delete s.news;
  w.Engine.ensureFields(s);
  assert.equal(s.news.list.length, 0);
  assert.ok(w.News.front(s).lead.head.indexOf('Bønna') === 0);
});
