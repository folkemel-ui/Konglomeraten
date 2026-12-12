// Fase 131: stadion som passer klubben – større trinn og nytt stadion som sluttprosjekt.
var T = require('./run');
var test = T.test, assert = T.assert;

function owner(w, day) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.personalWealth = 5e7;
  s.money = 1e8;
  if (day) s.day = day;
  assert.ok(w.Football.buy(s, 'sentrum'), 'kjøpt');
  return s;
}

test('Fotball 131: fullt utbygd gamle stadion har rundt 30 000 plasser', function () {
  var w = T.world(), F = w.Football, lv = w.Config.football.stadium.levels;
  var top = F.capacityAt(lv);
  assert.ok(top >= 28000 && top <= 32000, 'trinn ' + lv + ': ' + top);
  assert.ok(F.capacityAt(2) < 1000, 'en liten klubb starter fortsatt smått: ' + F.capacityAt(2));
});

test('Fotball 131: nytt stadion krever fullt utbygd gammelt stadion og penger', function () {
  var w = T.world(), F = w.Football, s = owner(w, 1), c = s.football, A = w.Config.football.arena;
  c.account = 2e9;
  assert.ok(/gamle stadionet først/.test(F.arenaProblem(s, 40000)));
  assert.ok(!F.buildArena(s, 40000));
  c.stadium = w.Config.football.stadium.levels;
  assert.equal(F.arenaProblem(s, 40000), null);
  assert.ok(/Ukjent/.test(F.arenaProblem(s, 12345)));
  c.account = 1000;
  assert.ok(/Mangler/.test(F.arenaProblem(s, 40000)));
  c.account = 2e9;
  var plan = F.arenaPlan(s, 60000);
  assert.equal(plan.cost, A.sizes[2].cost);
  T.noNaN(plan);
});

test('Fotball 131: byggingen tar tid, så flytter klubben inn med flere plasser og dyrere billetter', function () {
  var w = T.world(), F = w.Football, s = owner(w, 1), c = s.football, A = w.Config.football.arena;
  c.stadium = w.Config.football.stadium.levels;
  c.account = 2e9;
  c.fans = 200000;
  var before = F.capacity(c), ticket0 = F.ticketPrice(c), events0 = F.eventIncome(c);
  var z = A.sizes[1];
  assert.ok(F.buildArena(s, z.seats), 'startet');
  assert.equal(c.account, 2e9 - z.cost);
  assert.ok(/bygges nå/.test(F.arenaProblem(s, z.seats)));
  assert.equal(F.capacity(c), before, 'det gamle stadionet brukes mens det nye bygges');
  var p = F.arenaProgress(s);
  assert.equal(p.daysLeft, z.days);
  assert.ok(s.timeline.seen['football-arena-start'], 'tidslinjen');
  T.run(w, s, z.days + 1);
  assert.ok(c.arena && !c.arenaBuild, 'ferdig');
  assert.equal(F.capacity(c), z.seats);
  assert.ok(F.ticketPrice(c) > ticket0, 'dyrere billetter');
  assert.ok(F.eventIncome(c) > events0, 'flere konserter');
  assert.equal(F.arenaName(s), c.arena.name);
  var withArena = F.value(s), keep = c.arena; c.arena = null;
  assert.ok(withArena > F.value(s), 'det nye stadionet gir høyere klubbverdi');
  c.arena = keep;
  var t = s.timeline.list.find(function (e) { return /flyttet inn/.test(e.text); });
  assert.ok(s.timeline.seen['football-arena'] && t && t.big, 'stort øyeblikk i tidslinjen');
  assert.ok(/alt bygd/.test(F.arenaProblem(s, z.seats)));
  T.noNaN(c);
});

test('Fotball 131: navneretten er mer verdt på det nye stadionet', function () {
  var w = T.world(), F = w.Football, s = owner(w, 1), c = s.football;
  assert.ok(F.setNaming(s, 'home'));
  var fee0 = F.namingFee(c);
  c.arena = { seats: 40000, name: 'Nye Sentrum stadion', day: 1, cost: 1 };
  assert.equal(F.namingFee(c), fee0 * w.Config.football.arena.naming);
  assert.ok(/Arena$/.test(F.arenaName(s)), 'navneretten gir fortsatt navnet');
  F.setNaming(s, null);
  assert.equal(F.arenaName(s), 'Nye Sentrum stadion');
});

test('Fotball 131: gamle lagringer får feltene', function () {
  var w = T.world(), s = owner(w, 1);
  delete s.football.arena; delete s.football.arenaBuild;
  w.Engine.ensureFields(s);
  w.Football.club(s);
  assert.equal(s.football.arena, null);
  assert.equal(s.football.arenaBuild, null);
});
