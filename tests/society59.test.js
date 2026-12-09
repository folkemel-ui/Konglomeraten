// Fase 59: samfunnsroller og veldedighet – synlige effekter og pene tall.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w, wealth) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  w.Engine.ensureFields(s);
  s.personalWealth = wealth || 1e7;
  return s;
}

test('Samfunn 59: gavebeløpene er pene tall med prosent', function () {
  var w = T.world();
  assert.equal(w.Charity.nice(99000), 50000);
  assert.equal(w.Charity.nice(495000), 200000);
  assert.equal(w.Charity.nice(990000), 500000);
  assert.equal(w.Charity.nice(1e6), 1e6);
  var s = game(w, 9.9e6);
  var opts = w.Charity.options(s);
  assert.equal(opts.map(function (o) { return o.amount; }).join(), "50000,200000,500000");
  opts.forEach(function (o) { assert.ok(o.ok && Math.abs(o.pct - o.amount / s.personalWealth) < 1e-9); });
  var poor = game(w, 50000);
  var o2 = w.Charity.options(poor);
  assert.ok(o2.length >= 1 && o2[0].amount === w.Config.charity.minGift, 'minstegaven, ikke like beløp');
});

test('Samfunn 59: gaven sier hva den gir, og halv effekt rett etter', function () {
  var w = T.world();
  var s = game(w);
  var e = w.Charity.giftEffect(s, 'utdanning', 1e6), c = w.Charity.cause('utdanning');
  assert.ok(e.leader > 0 && e.company > 0 && !e.half);
  assert.ok(Math.abs(e.leader / e.company - c.leader / c.company) < 1e-9);
  var rep = s.person.leaderRep;
  assert.ok(w.Charity.give(s, 'utdanning', 1e6));
  assert.ok(Math.abs(s.person.leaderRep - rep - Math.min(e.leader, 100 - rep)) < 1e-6, 'effekten stemmer med det som ble vist');
  assert.equal(w.Charity.cooldownLeft(s), w.Config.charity.cooldownDays);
  var e2 = w.Charity.giftEffect(s, 'utdanning', 1e6);
  assert.ok(e2.half && Math.abs(e2.leader - e.leader / 2) < 1e-9);
  s.day += 10;
  assert.equal(w.Charity.cooldownLeft(s), w.Config.charity.cooldownDays - 10);
});

test('Samfunn 59: låste verv sier hvordan du kommer dit', function () {
  var w = T.world();
  var s = game(w);
  s.person.leaderRep = 70;
  assert.ok(/næringsforeningen gir \+1 i måneden/.test(w.Society.path(s, 'bystyre')), w.Society.path(s, 'bystyre'));
  assert.equal(w.Society.path(s, 'storting'), null, 'problem() sier allerede at bystyret trengs først');
  s.person.roles.push({ id: 'naering', since: s.day });
  s.person.influence = 3;
  assert.equal(w.Society.path(s, 'bystyre'), 'Leder i næringsforeningen gir +1 i måneden → om ca. 3 mnd');
  s.person.influence = 6;
  assert.equal(w.Society.path(s, 'bystyre'), null);
  var ch = w.Society.electionChance(s, 'bystyre');
  assert.ok(ch > 0.1 && ch < 0.95, 'sjansen kan regnes før valgkampen');
});
