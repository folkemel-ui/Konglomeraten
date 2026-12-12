// Fase 105: den ferdige byen – leie, flere kunder i landet, prestisje, feiring og vekst hvert år.
var T = require('./run');
var test = T.test, assert = T.assert;

function built(w, siteId) {
  w.Config.newCity.sites.forEach(function (x) { x.risk = 0; });
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.money = 50e9;
  w.Config.megaprojects.forEach(function (p) { s.megaprojects[p.id] = 1; });
  w.NewCity.found(s, siteId || 'prerie', 'Bergby');
  for (var i = 0; i < w.NewCity.plannedDays() + 2 && !s.newCity.done; i++) { s.day += 1; w.NewCity.tick(s); }
  return s;
}

test('By 105: ingen leie, kunder eller prestisje før byen står ferdig', function () {
  var w = T.world(), C = w.NewCity;
  w.Config.newCity.sites.forEach(function (x) { x.risk = 0; });
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.money = 50e9;
  w.Config.megaprojects.forEach(function (p) { s.megaprojects[p.id] = 1; });
  C.found(s, 'prerie', 'Bergby');
  assert.equal(C.rentMonthly(s), 0);
  assert.equal(C.prestige(s), 0);
  assert.equal(C.subFactor(s, { market: 'usa' }), 1);
});

test('By 105: den ferdige byen gir leie, prestisje og flere kunder bare i sitt land', function () {
  var w = T.world(), C = w.NewCity;
  var s = built(w);
  var c = s.newCity, L = w.Config.newCity.live;
  assert.ok(c.done);
  assert.equal(c.people, L.people);
  assert.near(C.rentMonthly(s), c.spent * L.rentYear / 12, 1000);
  assert.equal(C.prestige(s), L.prestige);
  assert.near(C.subFactor(s, { market: 'usa' }), 1 + L.boost, 1e-9);
  assert.equal(C.subFactor(s, { market: 'norge' }), 1);
  var e = s.timeline.list.find(function (x) { return x.key === 'city-done' || /Bergby sto ferdig/.test(x.text); });
  assert.ok(e && e.big, 'stort øyeblikk i tidslinjen (feiring)');
  assert.ok(s.news && s.news.list.some(function (n) { return /Bergby sto ferdig/.test(n.head || n.text || ''); }), 'avisen skriver om det');
  assert.ok(s.log.some(function (l) { return /Bergby står ferdig etter .+ i leie i måneden/.test(l.text); }));
});

test('By 105: leia kommer ved månedsslutt, og prestisjen er med i Personal', function () {
  var w = T.world(), C = w.NewCity;
  var s = built(w);
  var p0 = w.Personal.prestige(s);
  s.newCity.done = null;
  assert.near(p0 - w.Personal.prestige(s), w.Config.newCity.live.prestige, 1e-9);
  s.newCity.done = s.day;
  s.day = Math.ceil(s.day / 30) * 30;
  s.money = 50e9;
  var rev0 = s.month.revenue;
  w.Engine.tick(s);
  var last = s.monthHistory[s.monthHistory.length - 1];
  assert.ok(last.revenue >= rev0 + C.rentMonthly(s) - 1, 'leia er med i månedens inntekt: ' + last.revenue + ' / ' + C.rentMonthly(s));
});

test('By 105: byen vokser hvert år til den er fullt utbygd, og standarden teller', function () {
  var w = T.world(), C = w.NewCity;
  var s = built(w);
  var c = s.newCity, L = w.Config.newCity.live, rent0 = C.rentMonthly(s), v0 = C.assetValue(s);
  for (var i = 0; i < 360; i++) { s.day += 1; C.tick(s); }
  assert.near(c.size, 1 + L.growth, 1e-9);
  assert.ok(c.people > L.people && C.rentMonthly(s) > rent0 && C.assetValue(s) > v0);
  assert.ok(s.log.some(function (l) { return /Bergby er 1 år og har .+ innbyggere \(\+/.test(l.text); }));
  for (i = 0; i < 360 * 30; i++) { s.day += 1; C.tick(s); }
  assert.equal(c.size, L.maxSize);
  assert.ok(s.news.list.some(function (n) { return /Bergby fyller 5 år/.test(n.head || n.text || ''); }));
  // En by med kuttet standard gir mindre
  var w2 = T.world(); var s2 = built(w2);
  s2.newCity.quality = 0.8;
  assert.ok(w2.NewCity.rentMonthly(s2) < w.Config.newCity.live.rentYear * s2.newCity.spent / 12);
  assert.ok(w2.NewCity.subFactor(s2, { market: 'usa' }) < 1 + w2.Config.newCity.live.boost);
});

test('By 105: datterselskap i landet selger mer når byen står ferdig', function () {
  var w = T.world();
  var s = built(w);
  var sub = { market: 'usa', sector: Object.keys(w.Config.sectors)[0], reputation: 50, level: 1, boostDays: 0 };
  var f = w.Group.subFactors(s, sub).find(function (x) { return x.label === 'Bergby'; });
  assert.ok(f, 'byen står på selskapssiden');
  assert.near(f.f, 1 + w.Config.newCity.live.boost, 1e-9);
  sub.market = 'norge';
  assert.ok(!w.Group.subFactors(s, sub).some(function (x) { return x.label === 'Bergby'; }));
});
