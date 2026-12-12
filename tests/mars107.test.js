// Fase 107: datterselskaper på Mars – bestilling med raketten, utvidelser som venter på vinduet, ulykker,
// frakt og faste kostnader som faller med romteknologien, og Mars i verdi, rangering og poeng.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.money = 30e9;
  w.Space.found(s);
  s.space.version = 8;
  s.space.voyage = null;
  w.Mars.tick(s);   // Mars åpner
  return s;
}
function days(w, s, n) { for (var i = 0; i < n; i++) { s.day += 1; w.Mars.tick(s); } }

test('Mars 107: et selskap bestilles, betales nå og åpner når raketten er fram', function () {
  var w = T.world(), M = w.Mars;
  var s = game(w);
  assert.ok(/Mars er ikke et marked/.test(M.orderPlan(w.Engine.newGame('kaffebar'), 'energi').problem));
  var p = M.orderPlan(s, 'energi');
  assert.equal(p.problem, null);
  assert.equal(p.cost, w.Group.setupCost('energi', 'mars'));
  assert.equal(p.days, w.Space.windowIn(s.day) + w.Config.mars.travel, 'vinduet er stengt: venter på det');
  var m0 = s.money;
  assert.ok(M.order(s, 'energi'));
  assert.equal(s.money, m0 - p.cost);
  assert.equal(s.subsidiaries.length, 0);
  days(w, s, p.days - 1);
  assert.equal(s.subsidiaries.length, 0, 'ikke fram ennå');
  days(w, s, 1);
  assert.equal(s.subsidiaries.length, 1);
  assert.equal(s.subsidiaries[0].market, 'mars');
  assert.ok(s.timeline.list.some(function (e) { return e.big && /Første selskap på Mars/.test(e.text); }));
  s.money = 0;
  assert.ok(/^Mangler/.test(M.orderPlan(s, 'energi').problem));
});

test('Mars 107: i vinduet tar det bare reisen, og en utvidelse kommer med raketten', function () {
  var w = T.world(), M = w.Mars, G = w.Group;
  var s = game(w);
  s.day = w.Config.space.mars.offset + 3;
  var p = M.orderPlan(s, 'eiendom');
  assert.equal(p.days, w.Config.mars.travel);
  assert.ok(!p.waits);
  M.order(s, 'eiendom');
  days(w, s, p.days);
  var sub = s.subsidiaries[0];
  var cost = G.upgradeCost(sub), m0 = s.money;
  assert.ok(G.upgrade(s, sub.id));
  assert.equal(sub.level, 1, 'nivået venter på raketten');
  assert.equal(s.money, m0 - cost);
  assert.ok(!G.upgrade(s, sub.id), 'bare én utvidelse om gangen');
  assert.ok(G.subTags(s, sub).some(function (t) { return t.id === 'mars-upgrade'; }));
  days(w, s, M.orders(s)[0].arrive - s.day);
  assert.equal(sub.level, 2);
});

test('Mars 107: kolonistene betaler mye, frakten trekkes fra, og romteknologien gjør det billigere', function () {
  var w = T.world(), G = w.Group;
  var s = game(w);
  var mars = { sector: 'energi', market: 'mars', level: 3, management: 'manual', reputation: 50, boostDays: 0 };
  var norge = Object.assign({}, mars, { market: 'norge' });
  assert.ok(G.expected(s, mars).revenue > G.expected(s, norge).revenue * 1.5, 'store inntekter');
  var lv = 0;
  w.Frontier.techLevel = function () { return lv; };
  var p0 = G.expectedMonthlyProfit(s, mars);
  lv = 4;
  var p4 = G.expectedMonthlyProfit(s, mars);
  assert.ok(p4 > p0 * 1.2, 'romteknologien: ' + p0 + ' → ' + p4);
  assert.near(w.Mars.freightRate(s, mars), w.Config.mars.freight * Math.max(w.Config.mars.tech.min, 1 - 4 * w.Config.mars.tech.freight), 1e-9);
  assert.equal(w.Mars.freightRate(s, norge), 0);
  assert.equal(w.Mars.fixedFactor(s, norge), 1);
  assert.ok(G.subFactors(s, mars).some(function (f) { return f.label === 'Kolonistene betaler mye'; }));
});

test('Mars 107: trykkfall stenger et selskap i noen dager, med egen tilfeldighet', function () {
  var w = T.world(), G = w.Group;
  w.Config.mars.accident.chance = 1;
  var s = game(w);
  s.day = w.Config.space.mars.offset + 1;
  w.Mars.order(s, 'verksted');
  days(w, s, w.Config.mars.travel);
  var sub = s.subsidiaries[0];
  while (s.day % 30 !== 29) days(w, s, 1);
  days(w, s, 1);
  assert.equal(sub.marsDown, w.Config.mars.accident.days);
  assert.equal(G.expected(s, sub).revenue, 0);
  assert.ok(G.subTags(s, sub).some(function (t) { return t.id === 'mars-down'; }));
  assert.ok(s.log.some(function (l) { return /trykkfall i modulen/.test(l.text); }));
  days(w, s, w.Config.mars.accident.days);
  assert.ok(!(sub.marsDown > 0));
});

test('Mars 107: Mars-selskapene teller i verdien, rangeringen og poengsummen', function () {
  var w = T.world(), G = w.Group;
  var s = game(w);
  var score0 = w.Score.calc(s).total, v0 = w.Engine.operatingValue(s);
  var sub = G.addSubsidiary(s, { name: 'Energi Kolonien', sector: 'energi', market: 'mars' });
  sub.level = 4;
  var part = w.Score.calc(s).parts.find(function (p) { return p.id === 'mars'; });
  assert.ok(part && part.points === 4 * w.Config.score.perMarsLevel, JSON.stringify(part));
  assert.ok(w.Score.calc(s).total > score0);
  assert.ok(w.Engine.operatingValue(s) > v0, 'eiendelen teller i verdien');
  T.run(w, s, 65);
  T.noNaN(sub);
  assert.ok(s.ranking && s.ranking.values, 'rangeringen regnes med Mars-selskapet');
});
