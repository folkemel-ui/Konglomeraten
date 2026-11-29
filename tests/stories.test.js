// Fase 10 runde C: sesonger, faste dager, hendelser som henger sammen, og privatliv med mer historie.
var T = require('./run');
var test = T.test, assert = T.assert;

function dayOf(w, month, dayOfMonth) { return month * w.Config.monthLength + dayOfMonth; }   // år 1

test('Sesong: snittet over året er 1, og julen er travlere enn sommeren for klær', function () {
  var w = T.world();
  var s = w.Engine.newGame('klesmerke');
  var sum = 0;
  for (var m = 0; m < 12; m++) { s.day = dayOf(w, m, 2); sum += w.Engine.seasonFactor(s); }
  assert.near(sum / 12, 1, 0.03);
  s.day = dayOf(w, 6, 25); var july = w.Engine.seasonFactor(s);
  s.day = dayOf(w, 11, 15); var dec = w.Engine.seasonFactor(s);
  assert.above(dec, july * 1.3);
});

test('Black Friday gjelder klesmerket, 17. mai kaffebaren', function () {
  var w = T.world();
  var s = w.Engine.newGame('klesmerke');
  s.day = dayOf(w, 10, 25);
  assert.equal(w.Engine.calendarDay(s).label, 'Black Friday');
  s.industry = 'kaffebar';
  assert.equal(w.Engine.calendarDay(s), null);
  s.day = dayOf(w, 4, 17);
  assert.equal(w.Engine.calendarDay(s).label, '17. mai');
});

test('Faste dager varsles i loggen', function () {
  var w = T.world();
  var s = w.Engine.newGame('klesmerke');
  s.day = dayOf(w, 10, 23);
  T.run(w, s, 2);
  assert.ok(s.log.some(function (l) { return /Black Friday/.test(l.text); }));
});

test('Rettssak: gå til retten gir dom senere', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.day = 100;
  w.Events.trigger(s, 'lawsuit', function () { return 0.5; });
  var d = s.decisions.find(function (x) { return x.type === 'lawsuit'; });
  assert.ok(d, 'valget dukker opp');
  w.Engine.resolveDecision(s, d.id, 'fight');
  assert.equal(s.pendingEvents.length, 1);
  assert.equal(s.pendingEvents[0].id, 'court-verdict');
  var bills = s.bills.length;
  T.run(w, s, 61);
  assert.equal(s.pendingEvents.filter(function (p) { return p.id === 'court-verdict'; }).length, 0, 'dommen er falt');
  assert.ok(s.log.some(function (l) { return /rettssaken/.test(l.text); }));
});

test('Storkunde: mer salg nå, og en vurdering etter 60 dager', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.day = 100;
  var d0 = w.Engine.expectedDemand(s);
  w.Events.trigger(s, 'big-customer', function () { return 0.1; });
  var d = s.decisions.find(function (x) { return x.type === 'big-customer'; });
  w.Engine.resolveDecision(s, d.id, 'yes');
  assert.above(w.Engine.expectedDemand(s), d0 * 1.3);
  assert.ok(s.pendingEvents.some(function (p) { return p.id === 'big-customer-review' && p.day === 160; }));
  T.run(w, s, 61);
  assert.ok(s.log.some(function (l) { return /fornyer|avslutter samarbeidet/.test(l.text); }));
});

test('Skattekontroll med rot i papirene får oppfølging', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.adminBacklog = 100;
  s.hours.admin = 0;
  assert.ok(!w.Engine.adminOk(s), 'rot i papirene');
  w.Events.trigger(s, 'tax-audit');
  assert.ok(s.pendingEvents.some(function (p) { return p.id === 'audit-followup'; }));
});

test('Nye hendelser kan utløses uten feil', function () {
  var w = T.world();
  ['kaffebar', 'klesmerke'].forEach(function (ind) {
    var s = w.Engine.newGame(ind);
    ['heatwave', 'barista-champion', 'viral-design', 'counterfeit', 'lawsuit', 'big-customer'].forEach(function (id) {
      w.Events.trigger(s, id, function () { return 0.3; });
    });
    T.run(w, s, 120);
    T.noNaN(s, 'state');
  });
});

test('Barn får personlighet, også i gamle lagringer', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.person.children.push({ id: 7, name: 'Liv Berg', birthDay: 1, talent: 3, trainee: false, interest: 'kaffebar' });
  w.Engine.ensureFields(s);
  assert.ok(w.Config.childTraits[s.person.children[0].trait]);
});

test('Sosiale arvinger starter med bedre omdømme enn avslappede', function () {
  var w = T.world();
  function heirRep(trait) {
    var s = w.Engine.newGame('kaffebar');
    s.person.children.push({ id: 7, name: 'Liv Berg', birthDay: -360 * 30, talent: 3, trainee: false, interest: 'kaffebar', trait: trait });
    w.Personal.resolveSuccession(s, 'child:7', {});
    return s.person.leaderRep;
  }
  assert.above(heirRep('sosial'), heirRep('lat') + 10);
});

test('Hendelser i privatlivet: eiendeler og barn', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 1e9;
  ['hytte', 'sportsbil', 'kunst', 'villa', 'yacht'].forEach(function (id) { w.Personal.buy(s, id); });
  s.person.partner = { name: 'Sam', happiness: 50, sinceDay: -1000 };
  ['ambisios', 'kreativ', 'lat', 'sosial'].forEach(function (t, i) {
    s.person.children.push({ id: 100 + i, name: 'Barn ' + t, birthDay: s.day - 360 * 14, talent: 3, trainee: false, interest: 'kaffebar', trait: t });
  });
  w.Personal.LIFE_EVENTS.forEach(function (e) {
    assert.ok(e.when(s), e.id + ' kan skje');
    w.Personal.triggerLifeEvent(s, e.id, function () { return 0.3; });
  });
  T.noNaN(s.person, 'person');
  T.run(w, s, 360);
  T.noNaN(s, 'state');
});
