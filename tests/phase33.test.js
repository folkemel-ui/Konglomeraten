// Fase 33: fotballklubb.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.personalWealth = 5e7;
  s.money = 1e7;
  return s;
}
function owner(w, id) {
  var s = game(w);
  assert.ok(w.Football.buy(s, id || 'sentrum'), 'kjøpt');
  return s;
}

test('Fotball: tre klubber i 4. divisjon, kjøpes med privat formue', function () {
  var w = T.world();
  var s = game(w);
  var list = w.Football.offers(s);
  assert.equal(list.length, 3);
  s.personalWealth = 1000;
  assert.ok(w.Football.buyProblem(s, 'fjellstad'));
  assert.ok(!w.Football.buy(s, 'fjellstad'));
  s.personalWealth = 5e7;
  var price = list.find(function (x) { return x.id === 'fjellstad'; }).price;
  assert.ok(w.Football.buy(s, 'fjellstad'));
  assert.equal(s.personalWealth, 5e7 - price);
  assert.equal(s.football.div, 0);
  assert.equal(s.football.season.table.length, 14);
  assert.equal(w.Football.buyProblem(s, 'sentrum'), 'Du eier allerede en klubb');
  assert.ok(s.football.coaches.length === 3, 'trenerkandidater');
});

test('Fotball: hovedsponsor for byens lag gir rabatt og flere supportere', function () {
  var w = T.world();
  var s = game(w);
  var before = w.Football.offers(s).find(function (x) { return x.sponsor; });
  s.stats.sponsorDays = 360;
  var after = w.Football.offers(s).find(function (x) { return x.sponsor; });
  assert.near(after.price, before.price * 0.7, 1000);
  assert.above(after.fans, before.fans);
  // Programmet teller dagene
  w.Marketing.setProgram(s, 'hovedsponsor', true);
  s.stats.sponsorDays = 0;
  T.run(w, s, 5);
  assert.equal(s.stats.sponsorDays, 5);
});

test('Fotball: budsjett, trener og stjerner gir høyere lagstyrke', function () {
  var w = T.world();
  var s = owner(w);
  var base = w.Football.target(s);
  assert.ok(w.Football.setBudget(s, 400000));
  assert.above(w.Football.target(s), base + 15, 'budsjett');
  var withBudget = w.Football.target(s);
  assert.ok(w.Football.hireCoach(s, s.football.coaches[0].id));
  assert.above(w.Football.target(s), withBudget, 'trener');
  s.football.stars.push({ id: 1, name: 'X', boost: 5, wage: 1000 });
  assert.near(w.Football.parts(s).stars, 5, 1e-9);
  // Styrken nærmer seg målet uke for uke
  var str = s.football.str;
  T.run(w, s, 70);
  assert.above(s.football.str, str + 5);
});

test('Fotball: en hel sesong gir 26 seriekamper, tabell og sesongoppgjør', function () {
  var w = T.world();
  var s = owner(w);
  T.run(w, s, 360, function (d) { return d.type === 'football-coach' ? 'keep' : d.choices[d.choices.length - 1].id; });
  var c = s.football, h = c.history[0];
  assert.ok(h, 'historikk');
  assert.equal(h.year, 1);
  var rows = c.history.length && c.season.year === 2 ? null : c.season.table;
  assert.ok(h.pos >= 1 && h.pos <= 14);
  T.noNaN(c);
  // Alle lag har spilt 26 kamper i fjorårets tabell: sjekk ved å spille en ny sesong og stoppe ved oppgjøret
  var w2 = T.world(), s2 = owner(w2);
  T.run(w2, s2, 330, function (d) { return d.type === 'football-coach' ? 'keep' : d.choices[d.choices.length - 1].id; });
  assert.ok(s2.football.season.done, 'oppgjør ved slutten av november');
  s2.football.season.table.forEach(function (t) { assert.equal(t.p, 26, t.name); });
  var pts = s2.football.season.table.reduce(function (a, t) { return a + t.pts; }, 0);
  assert.ok(pts >= 26 * 7 * 2 && pts <= 26 * 7 * 3, 'poeng i alt ' + pts);
});

test('Fotball: opprykk og nedrykk ved sesongslutt', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  c.season.table.forEach(function (t) { t.pts = t.me ? 80 : 10; });
  var fans = c.fans;
  w.Football.finalize(s);
  assert.equal(c.div, 1, 'opp');
  assert.above(c.fans, fans);
  assert.equal(s.footballStats.promotions, 1);
  assert.ok(c.trophies.some(function (t) { return t.name === 'Vant 4. divisjon'; }));
  c.season = null;
  s.day += 360;
  w.Football.tick(s);
  assert.equal(c.season.div, 1);
  c.season.table.forEach(function (t) { t.pts = t.me ? 0 : 50; });
  w.Football.finalize(s);
  assert.equal(c.div, 0, 'ned');
});

test('Fotball: Europa for topp tre i Eliteserien, og kampene gir penger', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  c.div = 4;
  c.season.table.forEach(function (t) { t.pts = t.me ? 80 : 10; });
  w.Football.finalize(s);
  assert.ok(c.europeNext);
  assert.ok(c.trophies.some(function (t) { return t.name === 'Seriemester'; }));
  s.day += 360 - (s.day - 1) % 360;   // første dag neste år
  w.Football.tick(s);
  assert.ok(c.season.europe, 'Europa denne sesongen');
  var acc = c.account;
  T.run(w, s, 330, function (d) { return d.type === 'football-coach' ? 'keep' : d.choices[d.choices.length - 1].id; });
  assert.equal(c.history[c.history.length - 1].europe !== null, true);
  assert.equal(s.footballStats.europe, 1);
});

test('Fotball: cupen spilles på onsdager og gir premier', function () {
  var w = T.world();
  var s = owner(w, 'elvebakken');
  w.Football.setBudget(s, 2000000);
  s.football.str = 80;
  T.run(w, s, 300, function (d) { return d.type === 'football-coach' ? 'keep' : d.choices[d.choices.length - 1].id; });
  var c = s.football;
  assert.ok(c.season.cupRound >= 1, 'videre i cupen: ' + c.season.cupRound);
});

test('Fotball: klubbkontoen – sett inn, ta ut, og eieren dekker underskudd', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football, wealth = s.personalWealth, acc = c.account;
  assert.ok(w.Football.deposit(s, 1000000));
  assert.equal(c.account, acc + 1000000);
  assert.equal(s.personalWealth, wealth - 1000000);
  assert.ok(!w.Football.withdraw(s, c.account + 1));
  assert.ok(w.Football.withdraw(s, 500000));
  assert.equal(s.personalWealth, wealth - 500000);
  // Underskudd ved månedsslutt dekkes fra formuen
  c.account = -200000;
  s.day = 30;
  w.Football.tick(s);
  assert.ok(c.account >= 0, 'dekket: ' + c.account);
  assert.ok(c.lastMonth && c.lastMonth.cost > 0);
  // Uten formue halveres budsjettet
  w.Football.setBudget(s, 200000);
  c.account = -1e9; s.personalWealth = 0;
  s.day = 60;
  w.Football.tick(s);
  assert.equal(c.budget, 100000);
});

test('Fotball: stadion bygges ut i 25 trinn med byggetid', function () {
  var w = T.world();
  var s = owner(w, 'fjellstad');
  var c = s.football;
  c.account = 1e10;
  var cap = w.Football.capacity(c);
  assert.ok(w.Football.buildStadium(s));
  assert.ok(!w.Football.buildStadium(s), 'én om gangen');
  s.day = c.building.done;
  w.Football.tick(s);
  assert.equal(c.stadium, 1);
  assert.above(w.Football.capacity(c), cap);
  c.stadium = 25;
  assert.equal(w.Football.stadiumCost(c), null, 'ferdig utbygd');
  assert.above(w.Football.capacityAt(25), 15000);
});

test('Fotball: trener kan sparkes, akademiet gir talenter, og overgangsvinduet er åpent i januar og juli', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  c.account = 1e9;
  w.Football.hireCoach(s, c.coaches[0].id);
  var pay = w.Football.severance(c), acc = c.account;
  assert.ok(w.Football.fireCoach(s));
  assert.equal(acc - c.account, pay);
  assert.ok(w.Football.upgradeAcademy(s));
  assert.equal(c.academy, 1);
  // Vinduet
  s.day = 1;
  assert.ok(w.Football.windowOpen(s));
  w.Football.refreshMarket(s);
  assert.equal(c.market.length, 3);
  assert.ok(w.Football.buyStar(s, c.market[0].id));
  assert.equal(c.stars.length, 1);
  assert.ok(w.Football.sellStar(s, c.stars[0].id));
  s.day = 61;   // mars
  assert.ok(!w.Football.windowOpen(s));
  w.Football.refreshMarket(s);
  assert.ok(!w.Football.buyStar(s, c.market[0].id), 'stengt vindu');
  // Talent fra akademiet ved sesongslutt
  c.academy = 5;
  w.Config.football.academy.talentChance = 1;
  w.Football.finalize(s);
  assert.ok(c.stars.some(function (x) { return x.youth; }), 'talent');
});

test('Fotball: mange tap på rad gir et valg om treneren', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  w.Football.hireCoach(s, c.coaches[0].id);
  c.streak = 5;
  w.Football.leagueRound(s, false);   // kan vinne – tving tapsrekka videre
  c.streak = 5; c.asked = false;
  c.form.push('T');
  // afterMatch kaller coachPressure; kjør en tapt kamp direkte
  c.str = 1;
  for (var i = 0; i < 6 && !s.decisions.length; i++) { c.streak = 5; c.asked = false; w.Football.leagueRound(s, false); }
  assert.ok(s.decisions.some(function (d) { return d.type === 'football-coach'; }), 'valg');
  var d = s.decisions.find(function (x) { return x.type === 'football-coach'; });
  w.Engine.resolveDecision(s, d.id, 'fire');
  assert.equal(c.coach, null);
});

test('Fotball: omdømme, draktreklame, styreleder, salg og formue', function () {
  var w = T.world();
  var s = owner(w);
  var c = s.football;
  var rep = s.person.leaderRep, company = s.reputation;
  c.season.table.forEach(function (t) { t.pts = t.me ? 80 : 10; });
  w.Football.finalize(s);
  assert.above(s.person.leaderRep, rep);
  assert.above(s.reputation, company);
  assert.above(w.Football.prestige(s), 0);
  // Draktreklame
  var d0 = w.Engine.walkInDemand(s);
  assert.ok(w.Football.setShirt(s, 'home'));
  assert.above(w.Engine.walkInDemand(s), d0);
  assert.ok(!w.Football.setShirt(s, '999'), 'ukjent datterselskap');
  var money = s.money;
  c.account = 1e6;
  s.day = 30;
  w.Football.tick(s);
  assert.equal(money - s.money >= w.Config.football.divisions[c.div].shirtFee, true, 'selskapet betaler');
  // Styreleder: voksent barn med riktig egenskap
  s.person.children.push({ id: 991, name: 'Ida Berg', birthDay: s.day - 360 * 25, talent: 3, trait: 'sosial' });
  s.person.children.push({ id: 992, name: 'Per Berg', birthDay: s.day - 360 * 25, talent: 3, trait: 'lat' });
  assert.equal(w.Football.chairCandidates(s).length, 1);
  assert.ok(!w.Football.setChair(s, 992));
  assert.ok(w.Football.setChair(s, 991));
  assert.equal(w.Football.parts(s).chair, w.Config.football.chairBonus);
  // Formue og salg
  var nw = w.Personal.netWorth(s), value = w.Football.value(s), wealth = s.personalWealth, acc = c.account;
  assert.above(value, 0);
  assert.ok(w.Football.sell(s));
  assert.equal(s.football, null);
  assert.near(s.personalWealth, wealth + value + Math.max(0, acc), 1);
  assert.near(w.Personal.netWorth(s), nw, 1);
});

test('Fotball: klubben følger med i arven', function () {
  var w = T.world();
  var s = owner(w);
  s.person.children.push({ id: 993, name: 'Ola Berg', birthDay: s.day - 360 * 30, talent: 3, trait: 'sosial', trainee: false });
  w.Personal.resolveSuccession(s, 'child:993', { voluntary: true });
  assert.equal(s.person.name, 'Ola Berg');
  assert.ok(s.football, 'klubben er der fortsatt');
  T.run(w, s, 10);
  T.noNaN(s.football);
});

test('Fotball: egen tilfeldighet – hovedstrømmen er uendret', function () {
  var w1 = T.world(), w2 = T.world();
  var a = owner(w1);
  game(w2);
  for (var d = 0; d < 120; d++) { a.day++; w1.Football.tick(a); }
  assert.equal(w1.rand(), w2.rand());
});

test('Fotball: prestasjoner', function () {
  var w = T.world();
  var s = owner(w);
  w.Achievements.check(s);
  assert.ok(s.achievements['football-owner'], 'Eier');
  s.footballStats.promotions = 1; s.footballStats.cups = 1; s.footballStats.titles = 1; s.footballStats.europe = 1;
  w.Achievements.check(s);
  ['football-promoted', 'football-cup', 'football-champion', 'football-europe'].forEach(function (id) { assert.ok(s.achievements[id], id); });
});
