// Fase 104: en ny by bygd fra bunnen – låst til megaprosjektene, etapper, venting på penger, forsinkelser og budsjettsprekk.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w, money) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.money = money || 50e9;
  return s;
}
function allMega(w, s) { w.Config.megaprojects.forEach(function (p) { s.megaprojects[p.id] = 1; }); }
function noEvents(w) { w.Config.newCity.sites.forEach(function (x) { x.risk = 0; }); }
function forceEvent(w, kind) { w.Config.newCity.sites.forEach(function (x) { x.risk = 1; }); w.Config.newCity.delayShare = kind === 'delay' ? 1 : 0; }
// Spiller dag for dag til dagen er nådd (uten resten av spillet).
function days(w, s, n) { for (var i = 0; i < n; i++) { s.day += 1; w.NewCity.tick(s); } }

test('By 104: låst til alle megaprosjektene er bygget, og planen sier hva første etappe koster', function () {
  var w = T.world(), C = w.NewCity;
  var s = game(w);
  assert.ok(/Bygg alle megaprosjektene først \(0 av 9\)/.test(C.foundPlan(s, 'prerie', 'Bergby').problem), C.foundPlan(s, 'prerie', 'Bergby').problem);
  allMega(w, s);
  var p = C.foundPlan(s, 'prerie', 'Bergby');
  assert.equal(p.problem, null);
  assert.equal(p.first, C.stageCost('prerie', 0));
  assert.equal(p.budget, w.Config.newCity.stages.reduce(function (a, st) { return a + st.cost; }, 0));   // prærien har kostnad 1
  assert.ok(C.budget('orken') > C.budget('kyst'), 'stedet betyr noe for prisen');
  assert.ok(/navn/.test(C.foundPlan(s, 'prerie', '  ').problem));
  assert.ok(/Velg et sted/.test(C.foundPlan(s, 'mars', 'X').problem));
  s.money = 1e6;
  assert.ok(/^Mangler .+ første etappe/.test(C.foundPlan(s, 'prerie', 'Bergby').problem));
  assert.equal(C.suggestName(s, 'fjord'), 'Bergvik');
});

test('By 104: grunnleggelsen betaler første etappe, og etappene går av seg selv til byen står ferdig', function () {
  var w = T.world(), C = w.NewCity;
  noEvents(w);
  var s = game(w); allMega(w, s);
  var m0 = s.money, v0 = w.Engine.operatingValue(s);
  assert.ok(C.found(s, 'prerie', 'Bergby'));
  assert.ok(!C.found(s, 'kyst', 'Igjen'), 'bare én by');
  assert.equal(s.money, m0 - C.stageCost('prerie', 0));
  assert.equal(s.month.invest, C.stageCost('prerie', 0));
  assert.ok(w.Engine.operatingValue(s) > v0, 'byen teller i verdien');
  assert.ok(s.timeline.seen['city-found']);
  var total = C.plannedDays();
  days(w, s, total + 5);
  var c = s.newCity;
  assert.ok(c.done, 'ferdig');
  assert.equal(c.spent, C.budget('prerie'));
  assert.equal(c.history.length, w.Config.newCity.stages.length);
  assert.equal(C.progress(s).pct, 100);
  assert.ok(s.log.some(function (l) { return /Bergby står ferdig etter/.test(l.text); }));
  assert.equal(C.assetValue(s), c.spent);
  T.noNaN(C.progress(s));
});

test('By 104: en etappe venter når kassa er for liten, og starter når pengene kommer', function () {
  var w = T.world(), C = w.NewCity;
  noEvents(w);
  var s = game(w, 1e9); allMega(w, s);
  assert.ok(C.found(s, 'prerie', 'Bergby'));
  days(w, s, w.Config.newCity.stages[0].days + 1);
  var c = s.newCity;
  assert.ok(c.waiting && c.stage === 1, 'venter på etappe 2');
  assert.ok(C.progress(s).need > s.money);
  assert.ok(s.log.some(function (l) { return /venter: veier, vann og strøm koster/.test(l.text); }));
  days(w, s, 10);
  assert.ok(c.waiting, 'fortsatt for lite');
  s.money = 10e9;
  days(w, s, 1);
  assert.ok(!c.waiting && c.stageEnd > s.day, 'i gang');
});

test('By 104: forsinkelse – godta gir flere dager, flere folk koster penger', function () {
  var w = T.world(), C = w.NewCity;
  forceEvent(w, 'delay');
  var s = game(w); allMega(w, s);
  C.found(s, 'fjord', 'Bergvik');
  var c = s.newCity, end = c.stageEnd;
  assert.equal(c.event.kind, 'delay');
  days(w, s, c.event.day - s.day);
  var d = s.decisions.find(function (x) { return x.type === 'city-delay'; });
  assert.ok(d, 'valget kommer');
  assert.equal(d.choices.length, 2);
  days(w, s, end - s.day + 3);
  assert.ok(!c.history.length, 'etappen blir ikke ferdig mens valget står');
  w.Engine.resolveDecision(s, d.id, 'accept');
  assert.equal(c.stageEnd, end + d.data.days);
  // Ny by: ta igjen forsinkelsen
  var w2 = T.world(); forceEvent(w2, 'delay');
  var s2 = game(w2); allMega(w2, s2);
  w2.NewCity.found(s2, 'fjord', 'Bergvik');
  var c2 = s2.newCity, end2 = c2.stageEnd, spent2 = c2.spent;
  days(w2, s2, c2.event.day - s2.day);
  var d2 = s2.decisions.find(function (x) { return x.type === 'city-delay'; });
  w2.Engine.resolveDecision(s2, d2.id, 'rush');
  assert.equal(c2.stageEnd, end2);
  assert.equal(c2.spent, spent2 + d2.data.cost);
  assert.equal(s2.log[0].area, 'konsern');
});

test('By 104: budsjettsprekk – betal, kutt i standarden eller vent og forhandle', function () {
  ['pay', 'cut', 'pause'].forEach(function (pick) {
    var w = T.world(), C = w.NewCity;
    forceEvent(w, 'overrun');
    var s = game(w); allMega(w, s);
    C.found(s, 'orken', 'Bergby');
    var c = s.newCity, end = c.stageEnd, spent = c.spent;
    days(w, s, c.event.day - s.day);
    var d = s.decisions.find(function (x) { return x.type === 'city-overrun'; });
    assert.ok(d && d.choices.length === 3, pick);
    w.Engine.resolveDecision(s, d.id, pick);
    if (pick === 'pay') { assert.equal(c.spent, spent + d.data.extra); assert.equal(c.quality, 1); }
    if (pick === 'cut') { assert.equal(c.spent, spent); assert.equal(c.quality, 1 - w.Config.newCity.cutQuality); }
    if (pick === 'pause') { assert.equal(c.spent, spent + Math.round(d.data.extra / 2)); assert.equal(c.stageEnd, end + w.Config.newCity.pauseDays); }
  });
  // Uten penger til å betale: standarden kuttes
  var w3 = T.world(); forceEvent(w3, 'overrun');
  var s3 = game(w3); allMega(w3, s3);
  w3.NewCity.found(s3, 'orken', 'Bergby');
  days(w3, s3, s3.newCity.event.day - s3.day);
  s3.money = 0;
  var d3 = s3.decisions.find(function (x) { return x.type === 'city-overrun'; });
  w3.Engine.resolveDecision(s3, d3.id, 'pay');
  assert.ok(s3.newCity.quality < 1);
});

test('By 104: et helt spill med byen gir ingen NaN, og lagringen tåler den', function () {
  var w = T.world(), C = w.NewCity;
  var s = game(w); allMega(w, s);
  C.found(s, 'kyst', 'Bergby');
  T.run(w, s, 400);
  T.noNaN(s.newCity);
  var back = w.Engine.ensureFields(JSON.parse(JSON.stringify(s)));
  assert.equal(back.newCity.name, 'Bergby');
  var fresh = w.Engine.ensureFields(JSON.parse(JSON.stringify(w.Engine.newGame('kaffebar'))));
  assert.equal(fresh.newCity, null);
});
