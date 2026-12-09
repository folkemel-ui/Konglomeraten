// Fase 38: romselskapet utvides – Mars, asteroider, solkraft, månebyen, satellittoppgaver og romteknologi.
var T = require('./run');
var test = T.test, assert = T.assert;

function at(w, version) {
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e11;
  w.Space.found(s);
  s.space.version = version;
  return s;
}
function readyRocket(w, s) {
  w.Space.current(s).parts.forEach(function (p) { s.space.parts[p.id] = { q: 1 }; });
  s.space.rocket = { ready: true };
}
function days(w, s, n) { for (var i = 0; i < n; i++) { s.day += 1; w.Space.tick(s, function () { return 0.5; }); } }

test('Fase 38: Mars kan bare skytes opp i vinduet, hvert annet år', function () {
  var w = T.world();
  var s = at(w, 5);
  assert.equal(w.Space.current(s).id, 'v6');
  readyRocket(w, s);
  s.day = 100;
  assert.ok(/oppskytingsvinduet/.test(w.Space.problem(s, 'launch')));
  assert.equal(w.Space.windowIn(100), 441);
  assert.ok(w.Space.windowOpen(541) && w.Space.windowOpen(630) && !w.Space.windowOpen(631));
  assert.ok(w.Space.windowOpen(541 + 720), 'neste vindu to år senere');
  s.day = 560;
  assert.equal(w.Space.problem(s, 'launch'), null);
});

test('Fase 38: Mars-ferden gir inntekt og verdi først når den er fram', function () {
  var w = T.world();
  var s = at(w, 5);
  readyRocket(w, s);
  s.day = 541;
  var before = w.Space.monthlyIncome(s), vf = w.Space.valuationFactor(s);
  assert.ok(w.Space.launch(s, function () { return 0; }));
  assert.equal(s.space.version, 6);
  assert.ok(s.space.voyage && s.space.voyage.id === 'v6');
  assert.equal(w.Space.monthlyIncome(s), before, 'ingen inntekt på reisen');
  assert.ok(!w.Space.reached(s, 'v6'));
  // Neste versjon kan utvikles, men ikke skytes opp før ferden er fram.
  assert.equal(w.Space.current(s).id, 'v7');
  assert.ok(w.Space.develop(s, 'kapsel'));
  readyRocket(w, s);
  assert.ok(/kommet fram/.test(w.Space.problem(s, 'launch')));
  days(w, s, 200);
  assert.equal(s.space.voyage, null);
  assert.ok(w.Space.reached(s, 'v6'));
  assert.equal(w.Space.monthlyIncome(s), before + w.Config.space.versions[5].income);
  assert.ok(w.Space.valuationFactor(s) > vf);
  assert.ok(s.timeline.seen['arrive:v6'] && s.timeline.list.some(function (e) { return e.big && /fram på Mars/.test(e.text); }), 'stort øyeblikk i tidslinjen');
  T.noNaN(s.space, 'rom');
});

test('Fase 38: satellittene har oppgaver og hjelper sin sektor', function () {
  var w = T.world();
  var s = at(w, 2);
  var sub = { sector: 'rederi' }, other = { sector: 'bank' };
  assert.equal(w.Frontier.subFactor(s, sub), 1);
  for (var i = 0; i < 5; i++) assert.ok(w.SpaceBiz.act(s, 'satellite', 'nav'));
  assert.ok(w.SpaceBiz.act(s, 'satellite', 'obs'));
  assert.equal(s.space.ventures.roles.nav, 5);
  assert.near(w.Frontier.subFactor(s, sub), 1.02, 1e-9);
  assert.equal(w.Frontier.subFactor(s, other), 1);
  // Gamle lagringer: satellittene regnes som kommunikasjon
  var old = at(w, 2);
  old.space.ventures = { sats: 4, satsLost: 0, tourism: 0, paused: 0, base: { stage: 0, daysLeft: 0 } };
  assert.equal(w.SpaceBiz.state(old).roles.kom, 4);
});

test('Fase 38: asteroider – sonden finner, gruveskipet henter, og prisen faller', function () {
  var w = T.world();
  var s = at(w, 2);
  assert.ok(w.Frontier.problem(s, 'probe'), 'krever den gjenbrukbare raketten');
  s.space.version = 3;
  assert.equal(w.Frontier.problem(s, 'probe'), null);
  var a = w.Frontier.state(s).asteroids;
  a.targets.push({ id: 99, name: 'Test', size: 200 });
  a.nextId = 100;
  var money = s.money;
  assert.ok(w.Frontier.act(s, 'mine', 99));
  assert.equal(money - s.money, w.Config.space.frontier.asteroids.ship.cost);
  assert.ok(!w.Frontier.act(s, 'mine', 99), 'asteroiden er tatt');
  var price = a.price;
  money = s.money;
  for (var i = 0; i < w.Config.space.frontier.asteroids.ship.days; i++) { s.day += 1; w.Frontier.tick(s); }
  assert.equal(a.ships.length, 0);
  if (a.lost === 0) {
    assert.ok(a.mined > 0 && a.earned > 0);
    assert.ok(a.price < price, 'prisen falt');
    assert.ok(s.money - money >= a.earned * 0.99);
    assert.ok(s.recordBoard.asteroid, 'rekord');
  }
  // Mange sonder over tid finner noe
  for (var k = 0; k < 20; k++) { a.probes.push({ daysLeft: 1 }); s.day += 1; w.Frontier.tick(s); }
  assert.ok(a.targets.length > 3 && a.targets.length < 20);
  // Prisen henter seg inn
  a.price = 0.5;
  for (var m = 0; m < 12; m++) { s.day = (Math.floor(s.day / 30) + 1) * 30; w.Frontier.tick(s); }
  assert.ok(a.price > 0.7 && a.price < 1);
});

test('Fase 38: salget av metall gir mindre når prisen er lav', function () {
  var w = T.world();
  var s = at(w, 3);
  var full = w.Frontier.saleValue(s, 100);
  w.Frontier.state(s).asteroids.price = 0.5;
  assert.ok(w.Frontier.saleValue(s, 100) < full * 0.55);
  assert.ok(w.Frontier.saleValue(s, 200) < 2 * w.Frontier.saleValue(s, 100), 'store laster presser prisen');
});

test('Fase 38: solkraft gir inntekt og billigere drift for energiselskapene', function () {
  var w = T.world();
  var s = at(w, 3);
  assert.ok(w.Frontier.problem(s, 'solar'));
  s.space.version = 4;
  assert.ok(w.Frontier.act(s, 'solar'));
  assert.ok(!w.Frontier.act(s, 'solar'), 'ett om gangen');
  for (var i = 0; i < w.Config.space.frontier.solar.days; i++) { s.day += 1; w.Frontier.tick(s); }
  assert.equal(w.Frontier.state(s).solar.plants, 1);
  assert.near(w.Frontier.costFactor(s, { sector: 'energi' }), 0.95, 1e-9);
  assert.equal(w.Frontier.costFactor(s, { sector: 'bank' }), 1);
  assert.equal(w.Frontier.solarIncome(s), w.Config.space.frontier.solar.income);
  var sub = { sector: 'energi' };
  assert.near(w.Group.varCostRate(s, Object.assign({ market: 'norge', level: 1 }, sub)) / w.Config.sectors.energi.varCost,
    0.95 * w.Group.chainFactor(s, 'energi', 'cost'), 1e-6);
});

test('Fase 38: månebasen vokser til en by med navn', function () {
  var w = T.world();
  var s = at(w, 5);
  assert.ok(/månebase/.test(w.Frontier.problem(s, 'city', 'lab')));
  s.space.ventures = { sats: 0, satsLost: 0, tourism: 0, paused: 0, base: { stage: 3, daysLeft: 0 } };
  var vf = w.Space.valuationFactor(s);
  ['lab', 'helium', 'turist'].forEach(function (id) {
    assert.ok(w.Frontier.act(s, 'city', id), id);
    var e = w.Frontier.extra(id);
    for (var i = 0; i < e.days; i++) { s.day += 1; w.Frontier.tick(s); }
    assert.ok(w.Frontier.has(s, id));
  });
  assert.ok(w.Frontier.cityDone(s));
  assert.ok(/^Nye /.test(s.space.frontier.city.name));
  assert.near(w.Space.valuationFactor(s) - vf, w.Config.space.frontier.city.value, 1e-9);
  assert.equal(w.Frontier.qualityBonus(s), w.Config.space.frontier.city.extras[0].quality);
  assert.equal(w.Frontier.cityIncome(s), 130000000);
  assert.ok(s.timeline.seen.mooncity);
  assert.ok(/månebyen/.test(w.Score.calc(s).parts.find(function (p) { return p.id === 'space'; }).detail));
});

test('Fase 38: romteknologi gir felles forskning og patenter', function () {
  var w = T.world();
  var s = at(w, 2);
  assert.equal(w.Frontier.techLevel(s), 0);
  assert.equal(w.Frontier.patentCandidates(s).length, 0);
  s.space.version = 5;   // 5 poeng → nivå 1
  assert.equal(w.Frontier.techLevel(s), 1);
  assert.near(w.Frontier.techFactor(s, 'verksted'), 1.02, 1e-9);
  assert.equal(w.Frontier.techFactor(s, 'bank'), 1);
  var c = w.Patents.candidates(s).filter(function (x) { return x.kind === 'space'; });
  assert.equal(c.length, 3);
  var med = c.find(function (x) { return /medisin/.test(x.key); });
  assert.ok(w.Patents.file(s, med.key));
  assert.ok(!w.Patents.setMode(s, med.key, 'eksklusiv'), 'medisin kan bare lisensieres');
  var mat = c.find(function (x) { return /materialer/.test(x.key); });
  assert.ok(w.Patents.file(s, mat.key));
  assert.ok(w.Patents.setMode(s, mat.key, 'eksklusiv'));
  assert.ok(w.Patents.subFactor(s, { sector: 'verksted' }) > 1);
  assert.equal(w.Patents.subFactor(s, { sector: 'bank' }), 1);
  assert.equal(w.Patents.candidates(s).filter(function (x) { return x.kind === 'space'; }).length, 1);
});

test('Fase 38: alle åtte versjonene og prestasjonen for månen', function () {
  var w = T.world();
  var s = at(w, 5);
  w.Achievements.check(s);
  assert.ok(s.achievements['space-moon']);
  assert.equal(w.Space.versions().length, 8);
  assert.ok(!w.Space.finished(s));
});
