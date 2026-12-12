// Fase 114: du blir ikke leder i det stille, regiondirektøren kan ta over selskaper du leder, og timebudsjettet summerer til 10.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.hours.production = 3; s.hours.sales = 2; s.hours.admin = 1;
  return s;
}

test('Timer 114: kjøp uten direktør gjør deg til leder, og det står i loggen', function () {
  var w = T.world(), G = w.Group;
  var s = game(w);
  var sub = G.addSubsidiary(s, { name: 'Kronebanken Oslo', sector: 'bank', market: 'norge', acquired: true });
  assert.equal(sub.management, 'manual');
  assert.ok(/^Du leder Kronebanken Oslo selv: \d+(,\d)? t om dagen\. En direktør gir deg timene tilbake\.$/.test(s.log[0].text), s.log[0].text);
  // Uten ledige timer blir du ikke leder, og ingenting står i loggen
  s.hours.production = 8; s.hours.sales = 1; s.hours.admin = 1;
  var n = s.log.length;
  var sub2 = G.addSubsidiary(s, { name: 'Bakeri Bergen', sector: 'bakeri', market: 'norge' });
  assert.equal(sub2.management, 'none');
  assert.equal(s.log.length, n);
});

test('Timer 114: oppstart sier det i én linje, ikke to', function () {
  var w = T.world(), s = game(w);
  s.money = 1e8;
  assert.ok(w.Group.establish(s, 'bakeri', 'norge'));
  var lines = s.log.filter(function (l) { return /leder .* selv|Du leder det selv/.test(l.text); });
  assert.equal(lines.length, 1);
  assert.ok(/^Startet .* Du leder det selv: \d+(,\d)? t om dagen\.$/.test(s.log[0].text), s.log[0].text);
});

test('Timer 114: timebudsjettet tar med datterselskaper og samfunnsroller, og summerer til 10', function () {
  var w = T.world(), E = w.Engine, G = w.Group, s = game(w);
  s.hours.admin = 0;   // 5 t egne oppgaver + 2 selskaper + 0,5 t samfunn
  G.addSubsidiary(s, { name: 'A', sector: 'bakeri', market: 'norge' });
  G.addSubsidiary(s, { name: 'B', sector: 'bakeri', market: 'sverige' });
  s.person.roles.push({ id: 'naering', since: 1 });
  var bud = E.hoursBudget(s), per = G.manualHours(s);
  var by = {}; bud.parts.forEach(function (p) { by[p.key] = p; });
  assert.equal(by.subs.count, 2);
  assert.near(by.subs.hours, 2 * per, 1e-9);
  assert.equal(by.society.hours, 0.5);
  assert.equal(by.society.focus, 'society-card');
  assert.near(bud.used + bud.free, w.Config.hoursPerDay, 1e-9);
  assert.near(bud.free, E.freeHours(s), 1e-9, 'samme som freeHours');
  s.hours.production = 7;   // lovet bort mer enn du har
  bud = E.hoursBudget(s);
  assert.equal(bud.free, 0);
  assert.ok(bud.over > 0);
});

test('Timer 114: regiondirektøren tar over selskaper du leder bare når du har valgt det', function () {
  var w = T.world(), G = w.Group, s = game(w);
  s.money = 1e9;
  s.hours.production = 0; s.hours.sales = 0; s.hours.admin = 0;
  var subs = ['norge', 'sverige', 'danmark'].map(function (m, i) { return G.addSubsidiary(s, { name: 'S' + i, sector: 'bakeri', market: m }); });
  subs.forEach(function (x) { assert.equal(x.management, 'manual'); });
  var region = G.regionOf(subs[0].market);
  var list = G.regionList(s).filter(function (r) { return r.id === region; })[0];
  assert.equal(list.mine, 3);
  assert.near(list.mineHours, 3 * G.manualHours(s), 1e-9);
  s.directorCandidates = [1, 2, 3, 4].map(function (i) { return { id: 900 + i, name: 'Dir ' + i, skill: 4, personality: 'lojal', salary: 1000 }; });
  assert.ok(G.appointRegion(s, region, 'candidate', 901));
  assert.equal(s.regions[region].auto.mine, false, 'av som standard');
  s.day = 30;
  G.regionMonthly(s);
  assert.equal(subs.filter(function (x) { return x.management === 'manual'; }).length, 3, 'uten valget: ingenting skjer');
  assert.ok(G.setRegionAuto(s, region, 'mine', true));
  G.regionMonthly(s);
  assert.equal(subs.filter(function (x) { return x.management === 'director'; }).length, 3);
  assert.equal(G.manualCount(s), 0);
});
