// Fase 35: fotballklubben lever – alder, skader, anlegg, derby, sesongkort, supporterklubb, navnerett, verdikjede og kampdag.
var T = require('./run');
var test = T.test, assert = T.assert;

function owner(w, id) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.personalWealth = 5e7;
  s.money = 1e8;
  assert.ok(w.Football.buy(s, id || 'sentrum'), 'kjøpt');
  return s;
}
// Bare klubben, dag for dag (raskere enn hele spillet).
function days(w, s, n) { for (var i = 0; i < n; i++) { s.day++; s.money = 1e8; w.Football.tick(s); } }

test('Fotball 35: rivalen står i tabellen, og derbyet er merket', function () {
  var w = T.world();
  var s = owner(w, 'sentrum');
  var c = s.football;
  assert.equal(c.rival, 'Elvebakken SK');
  var row = c.season.table.find(function (t) { return t.rival; });
  assert.ok(row && row.name === 'Elvebakken SK', 'rivalen i tabellen');
  assert.equal(c.season.table.length, 14);
  var list = w.Football.fixtures(s, 30);
  assert.ok(list.some(function (f) { return f.derby; }), 'derby i kampprogrammet');
  // Fjellstad har Sentrum som rival
  var s2 = owner(w, 'fjellstad');
  assert.equal(s2.football.rival, 'Sentrum IL');
});

test('Fotball 35: kampprogrammet viser serie og cup i riktig rekkefølge', function () {
  var w = T.world();
  var s = owner(w);
  var list = w.Football.fixtures(s, 5);
  assert.equal(list.length, 5);
  for (var i = 1; i < list.length; i++) assert.above(list[i].day, list[i - 1].day);
  assert.ok(list.every(function (f) { return ['serie', 'cup', 'europa'].indexOf(f.kind) >= 0; }));
  // Spill frem til første serie-søndag: neste seriekamp i listen er det som faktisk spilles.
  var first = list.find(function (f) { return f.kind === 'serie'; });
  days(w, s, first.day - s.day);
  assert.equal(s.football.season.results[s.football.season.results.length - 1].opp, first.opp);
});

test('Fotball 35: kampreferatet har like mange mål som resultatet', function () {
  var w = T.world();
  var s = owner(w);
  days(w, s, 200);
  var m = s.football.lastMatch;
  assert.ok(m, 'en kamp er spilt');
  assert.equal(m.goals.filter(function (g) { return g.mine; }).length, m.gf);
  assert.equal(m.goals.filter(function (g) { return !g.mine; }).length, m.ga);
  for (var i = 1; i < m.goals.length; i++) assert.ok(m.goals[i].min >= m.goals[i - 1].min, 'minuttene i rekkefølge');
  m.goals.forEach(function (g) { assert.ok(g.min >= 1 && g.min <= 90); if (g.mine) assert.ok(g.who, 'målscorer'); });
});

test('Fotball 35: stjerner blir eldre, vokser, faller og legger opp', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  w.Football.refreshMarket(s);
  c.market.forEach(function (x) { assert.ok(x.age >= 21 && x.age <= 31 && x.retire > x.age, 'alder på markedet'); });
  c.stars = [
    { id: 1, name: 'Ung', boost: 3, wage: 1000, age: 19, retire: 35 },
    { id: 2, name: 'Gammel', boost: 6, wage: 1000, age: 31, retire: 35 },
    { id: 3, name: 'Ferdig', boost: 5, wage: 1000, age: 34, retire: 35 }
  ];
  c.season.done = false;
  w.Football.finalize(s);
  var names = c.stars.map(function (x) { return x.name; });
  assert.ok(names.indexOf('Ferdig') < 0, 'la opp');
  var old = c.stars.find(function (x) { return x.name === 'Gammel'; });
  assert.equal(old.age, 32);
  assert.equal(old.boost, 5, 'eldre faller');
  assert.equal(c.stars.find(function (x) { return x.name === 'Ung'; }).age, 20);
  // Unge er verdt mer enn eldre med samme styrke
  assert.above(w.Football.starValue(c, { boost: 5, age: 21 }), w.Football.starValue(c, { boost: 5, age: 32 }));
  assert.equal(w.Football.seasonsLeft({ age: 30, retire: 34 }), 4);
});

test('Fotball 35: skader trekker fra lagstyrken med en gang, og spilleren kommer tilbake', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  c.stars = [{ id: 1, name: 'Stjerne', boost: 6, wage: 1000, age: 25, retire: 34 }];
  var before = w.Football.strength(s);
  c.stars[0].out = 3; c.stars[0].outKind = 'skade';
  assert.near(w.Football.strength(s), before - 6, 1e-9);
  assert.equal(w.Football.parts(s).injuries, -6);
  c.injured.push({ name: 'X', days: 2, kind: 'skade' });
  assert.near(w.Football.strength(s), before - 6 - 1.5, 1e-9);
  days(w, s, 3);
  assert.ok(!c.stars[0].out, 'tilbake');
  assert.equal(c.injured.length, 0);
});

test('Fotball 35: medisinsk senter gir færre skader', function () {
  function count(med) {
    var w = T.world();
    var s = owner(w);
    s.football.fac.medical = med;
    var n = 0, orig = w.Engine.log;
    days(w, s, 360 * 3);
    s.log.forEach(function (l) { if (l.text.indexOf('🩹') >= 0) n++; });
    return n;
  }
  var none = count(0), full = count(3);
  assert.above(none, full, 'færre skader med senteret (' + none + ' mot ' + full + ')');
  assert.above(none, 3, 'skader skjer');
});

test('Fotball 35: treningsanlegget bygges over tid og gir lagstyrke', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  c.account = 1e7;
  var base = w.Football.target(s), cost = w.Football.facilityCost(c, 'training');
  assert.ok(w.Football.buildFacility(s, 'training'));
  assert.equal(c.account, 1e7 - cost);
  assert.ok(!w.Football.buildFacility(s, 'medical'), 'ett anlegg om gangen');
  assert.equal(c.fac.training, 0);
  days(w, s, w.Config.football.facilities.training.days);
  assert.equal(c.fac.training, 1);
  assert.equal(c.facBuild, null);
  assert.near(w.Football.target(s), base + w.Config.football.facilities.training.strength, 1e-9);
  assert.above(w.Football.monthlyPlan(s).cost.anlegg, 0);
});

test('Fotball 35: sesongkort selges ved sesongstart og fyller plasser på hjemmekamper', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  // Ny sesong i januar neste år
  s.day = 361;
  c.inc = {};
  w.Football.newSeason(s);
  assert.above(c.seasonTickets, 0);
  assert.above(c.inc.sesongkort, 0);
  assert.equal(c.inc.sesongkort, c.seasonTickets * w.Football.seasonTicketPrice(c));
  assert.ok(w.Football.attendance(s) >= Math.min(c.seasonTickets, w.Football.capacity(c)));
});

test('Fotball 35: supporterklubben får medlemmer som betaler og gir flere sesongkort', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  c.account = 1e6;
  var demand = w.Football.seasonTicketDemand(s);
  assert.ok(w.Football.setSupporters(s, true));
  assert.equal(c.account, 1e6 - w.Config.football.supporters.start);
  days(w, s, 120);
  assert.above(c.supporters.members, 50);
  assert.above(w.Football.monthlyPlan(s).income.medlemmer, 0);
  assert.above(w.Football.seasonTicketDemand(s), demand);
  w.Football.setSupporters(s, false);
  var m = c.supporters.members;
  days(w, s, 10);
  assert.ok(c.supporters.members < m, 'medlemmene forsvinner');
});

test('Fotball 35: navnerett gir stadionnavn, flere kunder og betales av selskapet', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  var f0 = w.Football.homeFactor(s);
  assert.ok(w.Football.setNaming(s, 'home'));
  assert.equal(w.Football.arenaName(s), 'Bønna Arena');
  assert.above(w.Football.homeFactor(s), f0);
  w.Football.setShirt(s, 'home');
  var both = w.Football.homeFactor(s) - 1, ex = w.Football.exposureFor(s, 'home');
  assert.near(both, ex, 1e-9);
  assert.near(ex, w.Football.exposure(s) * (1 + w.Config.football.naming.exposure), 1e-9);
  assert.ok(!w.Football.setNaming(s, '999999'), 'ukjent selskap');
  var acc = c.account, money = s.money;
  s.day = 30 * Math.ceil(s.day / 30) - 1;
  s.money = money;
  s.day++;
  w.Football.tick(s);
  assert.equal(c.lastMonth.inc.navnerett, w.Football.namingFee(c));
});

test('Fotball 35: medieselskap og klesmerke i konsernet gir mer TV og flere drakter', function () {
  var w = T.world();
  var s = owner(w);
  var p0 = w.Football.monthlyPlan(s);
  s.football.div = 2;
  var base = w.Football.monthlyPlan(s);
  assert.equal(base.group.tv, 0);
  s.subsidiaries.push({ id: 1, sector: 'media', level: 10, name: 'Avisa' });
  s.subsidiaries.push({ id: 2, sector: 'klesmerke', level: 5, name: 'Klær' });
  var plan = w.Football.monthlyPlan(s);
  assert.equal(plan.group.tv, Math.round(base.income.tv * w.Config.football.group.tv));
  assert.above(plan.group.drakter, 0);
  assert.equal(plan.income.tv, base.income.tv + plan.group.tv);
  assert.ok(p0.group, 'gruppa er alltid med');
});

test('Fotball 35: gamle lagringer får de nye feltene', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  ['fac', 'facBuild', 'injured', 'supporters', 'naming', 'seasonTickets', 'lastMatch', 'rival'].forEach(function (k) { delete c[k]; });
  c.stars = [{ id: 1, name: 'X', boost: 4, wage: 1000 }];
  w.Football.ensure(s);
  assert.equal(c.fac.training, 0);
  assert.equal(c.rival, 'Elvebakken SK');
  assert.equal(c.stars[0].age, 26);
  days(w, s, 60);
  T.noNaN(c);
});

test('Fotball 35: supporterbasen har et tak per divisjon', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  c.fans = 50000;
  s.day = 29;
  days(w, s, 1);
  assert.ok(c.fans < 50000 && c.fans > w.Config.football.divisions[0].fanCap, 'trekkes mot taket');
});

// Punkt 22: en eier som satser fornuftig, tjener på klubben over tid; en gjerrig eier taper ikke mye.
test('Fotball 35: balanse – klubben kan lønne seg over tid', function () {
  function play(plan) {
    var w = T.world();
    var s = owner(w, 'sentrum');
    s.personalWealth = 3e8;
    var start = s.personalWealth + s.football.paid, c = s.football;
    for (var d = 0; d < 360 * 8; d++) {
      if (s.day % 30 === 1) {
        w.Football.setBudget(s, plan.budgets[c.div]);
        if (!c.coach && c.coaches.length) w.Football.hireCoach(s, c.coaches[c.coaches.length - 1].id);
        if (plan.build) {
          if (!c.building && w.Football.attendance(s) > w.Football.capacity(c) * 0.85) w.Football.buildStadium(s);
          if (!c.facBuild && c.fac.training < 3) w.Football.buildFacility(s, 'training');
          if (!c.supporters.on && c.div >= 1) w.Football.setSupporters(s, true);
          if (!c.naming) w.Football.setNaming(s, 'home');
        }
        if (c.account < 0) w.Football.deposit(s, 1e6);
      }
      days(w, s, 1);
    }
    return { div: c.div, gain: s.personalWealth + w.Football.netWorth(s) - start };
  }
  var smart = play({ budgets: [150000, 300000, 600000, 1500000, 4000000], build: true });
  var cheap = play({ budgets: [30000, 60000, 150000, 500000, 1500000], build: false });
  assert.ok(smart.div >= 3, 'satsing gir opprykk (divisjon ' + smart.div + ')');
  assert.above(smart.gain, 0, 'satsingen lønner seg');
  assert.above(cheap.gain, -5e6, 'en gjerrig eier taper ikke mye');
});
