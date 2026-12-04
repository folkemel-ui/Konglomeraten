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
