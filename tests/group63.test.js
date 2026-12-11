// Fase 63: oppkjøp og direktører – trygge kjøp og riktige anslag.
var T = require('./run');
var test = T.test, assert = T.assert;

function rich(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 5e8;
  return s;
}
function dir(w, id, name, skill, salary) {
  return { id: id, name: name, skill: skill, personality: Object.keys(w.Config.personalities)[0], salary: salary };
}

test('Fase 63: «med direktør» bruker kandidaten som gir best resultat for selskapet, ikke den dyreste', function () {
  var w = T.world();
  var s = rich(w);
  var c = { id: 900, name: 'Liten kaffebar', sector: 'kafe', market: 'norge', level: 1, director: null, reputation: 50, price: 1e5 };
  if (!w.Config.sectors.kafe) c.sector = Object.keys(w.Config.sectors)[0];
  s.directorCandidates = [dir(w, 1, 'Dyr Stjerne', 5, 60000), dir(w, 2, 'Billig Ok', 2, 13000)];
  var fp = w.Group.forSaleProfit(s, c);
  // Den beste må være minst like god som hver av kandidatene og en vanlig direktør
  s.directorCandidates.forEach(function (d) {
    var v = w.Group.expectedMonthlyProfit(s, { sector: c.sector, market: c.market, level: 1, reputation: 50, boostDays: 0, management: 'director', director: d });
    assert.ok(fp.director >= v - 1, d.name);
  });
  assert.ok(fp.name !== 'Dyr Stjerne', 'den dyre stjerna lønner seg ikke for et lite selskap: ' + fp.name);
  assert.equal(fp.worth, fp.director > fp.none);
  T.noNaN(fp);
});

test('Fase 63: «lønner seg ikke» når selskapet tjener mer uten direktør', function () {
  var w = T.world();
  var s = rich(w);
  s.directorCandidates = [];
  w.Config.group.directorBaseSalary = 5e6;   // alle direktører er alt for dyre
  var c = { id: 900, name: 'X', sector: Object.keys(w.Config.sectors)[0], market: 'norge', level: 1, director: null, reputation: 50, price: 1e5 };
  var fp = w.Group.forSaleProfit(s, c);
  assert.equal(fp.worth, false);
  assert.below(fp.director, fp.none);
});

test('Fase 63: kjøp uten direktøren som følger med', function () {
  var w = T.world();
  var s = rich(w);
  var c = { id: 950, name: 'Med Sjef', sector: 'hotell', market: 'japan', city: 'Tokyo', level: 2, director: dir(w, 951, 'Ines Becker', 3, 30000), reputation: 50, price: 1e6 };
  s.forSale.push(c);
  var fp = w.Group.forSaleProfit(s, c);
  assert.ok(fp.own);
  assert.equal(fp.withoutOwn, fp.none);
  assert.ok(w.Group.buy(s, 950, true));
  var sub = s.subsidiaries[s.subsidiaries.length - 1];
  assert.equal(sub.director, null);
  assert.equal(sub.management, 'none');
  // Vanlig kjøp tar med direktøren
  var s2 = rich(w);
  s2.forSale.push(JSON.parse(JSON.stringify(c)));
  assert.ok(w.Group.buy(s2, 950));
  assert.equal(s2.subsidiaries[s2.subsidiaries.length - 1].director.name, 'Ines Becker');
});

test('Fase 63: grå knapper sier hva som mangler, og store kjøp spør', function () {
  var w = T.world();
  var s = rich(w);
  s.money = 100000;
  assert.ok(/^Mangler 20\s000 kr$/.test(w.Group.buyProblem(s, 120000)), w.Group.buyProblem(s, 120000));
  assert.equal(w.Group.buyProblem(s, 50000), null);
  assert.ok(w.Group.bigBuy(s, 50000));
  assert.ok(!w.Group.bigBuy(s, 20000));
});

test('Fase 63: oppkjøperen kan kjøpes når konsernet er stort nok, til dobbel pris', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var h = { id: 999, strategy: 'holding', name: 'Nordlys Holding', price: 45, reputation: 55, size: 1, cash: 1e6, campaignDays: 0, aggressiveDays: 0, monthProfit: 0 };
  s.competitors.push(h);
  var need = w.Group.holdingNeed(s, h);
  assert.ok(need && need.need === w.Config.group.holdingTakeover.minValue && need.now < need.need);
  assert.equal(w.Group.competitorPrice(s, h), null);
  assert.equal(w.Group.competitorPlan(s, h).need.need, need.need);
  w.Config.group.holdingTakeover.minValue = 0;
  var price = w.Group.competitorPrice(s, h);
  assert.equal(price, Math.round((120000 * 2 + 1e6 * 0.5) / 1000) * 1000);
  s.money = price + 1;
  assert.ok(w.Group.buyCompetitor(s, 999, false));
  assert.ok(!s.competitors.some(function (c) { return c.strategy === 'holding'; }));
  assert.ok(s.timeline.seen['holding-bought'] && s.timeline.list.some(function (e) { return /Nordlys Holding/.test(e.text); }));
});

test('Fase 63: «som datterselskap» viser nivå og resultat', function () {
  var w = T.world();
  var s = rich(w);
  var comp = { id: 998, strategy: 'lavpris', name: 'KaffeKupp', price: 30, reputation: 45, size: 1.4, cash: 50000, campaignDays: 0, aggressiveDays: 0, monthProfit: 0 };
  var p = w.Group.competitorPlan(s, comp);
  assert.equal(p.keep.level, 2);
  assert.equal(p.customers, 17);
  assert.equal(p.problem, null);
  assert.equal(p.price, w.Group.competitorPrice(s, comp));
  T.noNaN(p);
});
