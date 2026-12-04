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
