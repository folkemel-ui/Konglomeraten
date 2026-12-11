// Fase 22: mer å bygge – beliggenhet for utsalgssteder m.m.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Beliggenhet: sentrum gir flere kunder og dyrere husleie enn forstad', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e6;
  var rent0 = w.Engine.monthlyRent(s);
  assert.ok(w.Engine.openOutlet(s, 'sentrum'));
  assert.equal(s.business.outletList.join(), 'sentrum');
  var b = w.Engine.industry(s), L = w.Config.growth.locations;
  var sentrum = L.find(function (l) { return l.id === 'sentrum'; }), forstad = L.find(function (l) { return l.id === 'forstad'; });
  assert.equal(w.Engine.monthlyRent(s) - rent0, Math.round(b.outletRent * sentrum.rent));
  s.day = 3;   // onsdag
  var dSentrum = w.Engine.expectedDemand(s);
  s.business.outletList = ['forstad'];
  var dForstad = w.Engine.expectedDemand(s);
  assert.ok(dSentrum > dForstad, 'sentrum gir flere kunder på en hverdag');
  assert.ok(w.Engine.outletCost(s, 'sentrum') > w.Engine.outletCost(s, 'forstad'));
  assert.ok(sentrum.rent > forstad.rent);
});

test('Beliggenhet: kjøpesenteret er best i helgene og i desember', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.day = 3;
  var weekday = w.Engine.locationWeight(s, 'kjopesenter');
  s.day = 6;   // lørdag
  assert.ok(w.Engine.isWeekend(6));
  assert.ok(w.Engine.locationWeight(s, 'kjopesenter') > weekday);
  assert.ok(w.Engine.locationWeight(s, 'sentrum') < w.Engine.locationWeight({ day: 3 }, 'sentrum'));
  s.day = 11 * 30 + 3;   // desember
  assert.ok(w.Engine.locationWeight(s, 'kjopesenter') > weekday);
});

test('Beliggenhet: gamle lagringer får nabolag for utsalgsstedene de har', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.business.outlets = 3;
  delete s.business.outletList;
  w.Engine.ensureFields(s);
  assert.equal(w.Engine.outletList(s).join(), 'nabolag,nabolag');
  var b = w.Engine.industry(s);
  assert.equal(w.Engine.monthlyRent(s), Math.round(b.rent * w.Engine.premises(s).rentMult + 2 * b.outletRent));
  s.money = 1e6;
  assert.ok(w.Engine.openOutlet(s));
  assert.equal(s.business.outletList.join(), 'nabolag,nabolag,nabolag', 'uten valg: nabolag');
});

test('Markedsføring: faste programmer bygger seg opp, koster hver måned og faller når de stoppes', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e6;
  var d0 = w.Marketing.demandBonus(s);
  assert.ok(w.Marketing.setProgram(s, 'folgere', true));
  assert.ok(!w.Marketing.setProgram(s, 'folgere', true), 'kjører allerede');
  var cost0 = s.month.costs.markedsforing || 0;
  T.run(w, s, 30);
  var lv30 = w.Marketing.programLevel(s, 'folgere');
  assert.ok(lv30 > 0.2 && lv30 < 0.5, 'bygges opp gradvis: ' + lv30);
  T.run(w, s, 60);
  assert.ok(w.Marketing.programLevel(s, 'folgere') > lv30);
  assert.ok(w.Marketing.demandBonus(s) > d0);
  assert.ok(w.Marketing.setProgram(s, 'folgere', false));
  var lvStop = w.Marketing.programLevel(s, 'folgere');
  T.run(w, s, 20);
  assert.ok(w.Marketing.programLevel(s, 'folgere') < lvStop, 'faller etter stopp');
  assert.ok(w.Marketing.programLevel(s, 'folgere') > 0, 'men ikke med en gang');
  T.noNaN(s.programs, 'programmer');
});

test('Markedsføring: lojalitetsprogrammet koster en andel av salget og beskytter mot konkurrentene', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e6;
  w.Marketing.setProgram(s, 'lojalitet', true);
  s.programs.lojalitet.level = 1;
  var c = { size: 1, price: 40, reputation: 60, campaignDays: 0 };
  var withLoyalty = w.Competitors.steal(s, c);
  s.programs.lojalitet.level = 0;
  assert.ok(withLoyalty < w.Competitors.steal(s, c), 'beskytter: ' + withLoyalty);
  s.programs.lojalitet.level = 0.5;
  var before = s.month.costs.markedsforing || 0;
  T.run(w, s, 1);
  assert.ok(Math.abs((s.month.costs.markedsforing - before) - s.today.revenue * 0.03) < 1e-6, '3 % av salget');
  assert.equal(w.Marketing.programMonthly(s, 'lojalitet'), 0);
  // Sponsing: omdømmet blir høyere enn uten
  var a = w.Engine.newGame('kaffebar'), b = JSON.parse(JSON.stringify(a));
  a.money = b.money = 1e6;
  w.Marketing.setProgram(a, 'hovedsponsor', true);
  a.programs.hovedsponsor.level = 1;
  for (var i = 0; i < 30; i++) { w.Marketing.tick(a, { demand: 0, revenue: 0 }); w.Marketing.tick(b, { demand: 0, revenue: 0 }); }
  assert.ok(a.reputation > b.reputation + 1, 'omdømme ' + b.reputation + ' → ' + a.reputation);
});

test('Nye land: valutakrise og politisk uro rammer bare landene med risiko', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e8;
  w.DevTools.apply(s, 'unlock');
  ['nigeria', 'argentina', 'sorafrika', 'emiratene'].forEach(function (id) {
    assert.ok(w.World.market(id).risk, id + ' har risiko');
    assert.ok(w.Group.establish(s, 'kaffebar', id), 'kan etablere i ' + id);
  });
  var crises = 0, unrest = 0, safeHit = false;
  for (var m = 1; m <= 240; m++) {
    s.day = m * 30;
    s.marketModifiers = {};
    var before = JSON.stringify(s.fx);
    var n0 = s.log.length;
    w.World.risks(s);
    s.log.slice(0, s.log.length - n0).forEach(function (l) {
      if (/Valutakrise/.test(l.text)) crises++;
      if (/Politisk uro/.test(l.text)) unrest++;
    });
    if (s.marketModifiers.norge || s.marketModifiers.sverige) safeHit = true;
    ['nigeria', 'argentina'].forEach(function (id) { assert.ok(w.World.fx(s, id) >= w.World.market(id).fxFloor - 1e-9, 'gulv'); });
  }
  assert.ok(crises > 5, 'valutakriser over 20 år: ' + crises);
  assert.ok(unrest > 5, 'uro over 20 år: ' + unrest);
  assert.ok(!safeHit, 'de trygge landene rammes ikke');
  T.noNaN(s.fx, 'valuta');
});

test('Nye land: valutaen svinger uten å endre hovedstrømmen av tilfeldige tall', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  var calls = 0, rand = function () { calls++; return 0.5; };
  w.World.tick(s, rand);
  var withRisk = w.Config.markets.filter(function (m) { return m.fxVolatility && !m.risk; }).length;
  assert.equal(calls, withRisk, 'bare de gamle landene bruker rand()');
});

test('Megaprosjekter: akademi, datasenter, havn og landemerke gir hver sin varige fordel', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e9;
  w.DevTools.apply(s, 'unlock');
  w.Group.establish(s, 'kaffebar', 'norge');
  w.Group.establish(s, 'kaffebar', 'sverige');
  var no = s.subsidiaries[0], se = s.subsidiaries[1];
  no.director = { name: 'X', skill: 3, personality: Object.keys(w.Config.personalities)[0], salary: 1 };
  no.management = 'director';
  var mf = w.Group.managementFactor(no, s), admin = w.Engine.adminNeeded(s), val = w.Engine.operatingValue(s);
  var rNo = w.Group.expected(s, no).revenue, rSe = w.Group.expected(s, se).revenue;
  ['akademi', 'datasenter', 'havn', 'skyskraper'].forEach(function (id) { assert.ok(w.Projects.build(s, id), id); w.Projects.finish(s, id); });
  assert.near(w.Group.managementFactor(no, s) - mf, 0.06, 1e-9, 'akademiet');
  assert.near(w.Engine.adminNeeded(s), admin * 0.6, 1e-9, 'datasenteret');
  assert.near(w.Group.expected(s, se).revenue / rSe, 1.08, 1e-9, 'havna gjelder utlandet');
  assert.ok(w.Group.expected(s, no).revenue / rNo > 1.05, 'norsk selskap med direktør får bare akademiet');
  assert.above(w.Engine.operatingValue(s), val * 1.14);
  var rev = s.month.revenue;
  s.day = 30;
  w.Engine.tick(s, w.rand);
  assert.ok(s.monthHistory[s.monthHistory.length - 1].revenue >= rev + 1500000, 'leieinntekter i måneden');
});

test('Romvirksomhet: låses opp versjon for versjon og gir inntekt', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e10;
  assert.ok(w.Space.found(s));
  assert.ok(/Krever/.test(w.SpaceBiz.problem(s, 'satellite')), 'låst før bæreraketten');
  s.space.version = 2;   // testrakett og bærerakett er skutt opp
  assert.equal(w.SpaceBiz.problem(s, 'satellite'), null);
  assert.ok(w.SpaceBiz.problem(s, 'tourism'), 'turisme krever romstasjonen');
  var c = w.Config.space.ventures;
  for (var i = 0; i < 3; i++) assert.ok(w.SpaceBiz.act(s, 'satellite'));
  assert.near(w.SpaceBiz.satIncome(s), 3 * c.satellites.income * (1 + 2 * c.satellites.network), 1e-6, 'nettverkseffekt');
  s.space.version = 4;
  assert.ok(w.SpaceBiz.act(s, 'tourism'));
  assert.equal(w.SpaceBiz.tourismIncome(s), c.tourism.levels[0].income);
  s.space.version = 5;
  var val = w.Space.valuationFactor(s);
  c.moonbase.stages.forEach(function (st, i) {
    assert.ok(w.SpaceBiz.act(s, 'base'), 'trinn ' + i);
    assert.ok(!w.SpaceBiz.act(s, 'base'), 'ett trinn om gangen');
    for (var d = 0; d < st.days; d++) w.SpaceBiz.tick(s);
  });
  assert.ok(w.SpaceBiz.baseDone(s));
  assert.near(w.Space.valuationFactor(s) - val, c.moonbase.value, 1e-9);
  assert.equal(w.SpaceBiz.monthlyIncome(s), w.SpaceBiz.satIncome(s) + c.tourism.levels[0].income + c.moonbase.income);
  assert.ok(w.Score.calc(s).parts.some(function (p) { return p.id === 'space' && /månebase/.test(p.detail); }));
  T.noNaN(s.space, 'rom');
});

test('Romvirksomhet: romskrot og ulykker skjer av og til', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e10;
  w.Space.found(s);
  s.space.version = 4;
  for (var i = 0; i < 20; i++) w.SpaceBiz.act(s, 'satellite');
  w.SpaceBiz.act(s, 'tourism');
  var paused = 0;
  for (var m = 1; m <= 300; m++) { s.day = m * 30; w.SpaceBiz.monthly(s); if (s.space.ventures.paused > 0) paused++; }
  assert.ok(s.space.ventures.satsLost > 0, 'mistet satellitter');
  assert.equal(s.space.ventures.sats + s.space.ventures.satsLost, 20);
  assert.ok(paused > 0, 'turismen ble stanset minst én gang');
});

test('Eiendeler: kunst, yacht og privatfly gir hver sin varige fordel', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e8;
  s.personalWealth = 1e9;
  w.DevTools.apply(s, 'unlock');
  var hours = w.Group.manualHours(s), free = w.Engine.freeHours(s);
  var fs = { price: 1000000 };
  assert.equal(w.Group.forSalePrice(s, fs), 1000000);
  ['kunst', 'yacht', 'privatfly'].forEach(function (id) { assert.ok(w.Personal.buy(s, id), id); });
  assert.equal(w.Personal.perk(s, 'reputation'), 5, 'kunsten løfter omdømmet');
  assert.near(w.Personal.repBonus(s), (s.person.leaderRep - 50) * 0.2 + 5, 1e-9);
  assert.equal(w.Group.forSalePrice(s, fs), 900000, 'yachten gir billigere oppkjøp');
  assert.near(w.Group.manualHours(s), hours * 0.6, 1e-9, 'privatflyet sparer reisetid');
  w.Group.establish(s, 'kaffebar', 'sverige');
  s.subsidiaries[0].management = 'manual';
  assert.near(w.Engine.freeHours(s), free - hours * 0.6, 1e-9, 'ett selskap tar 60 % av timene');
  // Kjøp til nedsatt pris
  s.forSale = [{ id: 999, name: 'Test', sector: 'kaffebar', market: 'norge', level: 1, director: null, reputation: 50, price: 500000 }];
  var money = s.money;
  assert.ok(w.Group.buy(s, 999));
  assert.equal(money - s.money, 450000);
});
