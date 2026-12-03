// Utviklerverktøyene (F9-panelet).
var T = require('./run');
var test = T.test, assert = T.assert;

test('Utviklerpanel: spole fram stopper når en hendelse krever valg', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 50000;
  w.Events.trigger(s, 'supplier-deal', w.rand); // et valg venter allerede
  var msg = w.DevTools.apply(s, 'days', 30, w.rand);
  assert.equal(s.day, 1, 'ingen dager når et valg venter');
  assert.ok(/valg/.test(msg));
  w.Engine.resolveDecision(s, s.decisions[0].id, 'decline');
  w.DevTools.apply(s, 'days', 30, function () { return 0.99; }); // ingen tilfeldige hendelser
  assert.equal(s.day, 31);
  assert.ok(s.stats.devUsed, 'spillet er merket som testet');
});

test('Utviklerpanel: klar for børs gjør børsnotering mulig', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  w.DevTools.apply(s, 'ipoReady', null, w.rand);
  assert.ok(s.subsidiaries.length >= w.Config.stock.minSubsidiaries);
  assert.ok(w.Stock.canIpo(s));
});

test('Utviklerpanel: lås opp faner, alder og voksent barn', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  w.DevTools.apply(s, 'unlock');
  ['marked', 'ansatte', 'konsern', 'privat'].forEach(function (t) { assert.ok(s.ui.unlocked[t], t); });
  w.DevTools.apply(s, 'age', 35);
  assert.equal(Math.floor(w.Personal.age(s)), 60);
  w.DevTools.apply(s, 'child');
  assert.equal(w.Personal.adultChildren(s).length, 1);
  assert.ok(w.Personal.retire(s), 'kan nå pensjonere seg');
});

test('Utviklerpanel: alle hendelser kan utløses uten feil', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.money = 1e7;
  w.DevTools.apply(s, 'subsidiary', null, w.rand);
  w.Staff.hire(s, s.candidates[0].id);
  w.Supply.order(s, 'grossist', 100, false, w.rand);
  w.Events.EVENTS.forEach(function (e) { w.DevTools.apply(s, 'event', e.id, w.rand); });
  assert.ok(s.decisions.length > 0, 'noen hendelser ga valg');
  T.noNaN(s, 'state');
});

test('Utviklerpanel: hendelse som ikke passer, gir beskjed i stedet for feil', function () {
  var w = T.world();
  var s = w.Engine.newGame('app');
  var msg = w.DevTools.apply(s, 'event', 'sick', w.rand);   // ingen ansatte
  assert.ok(/passer ikke/.test(msg), msg);
  w.Events.EVENTS.forEach(function (e) { w.DevTools.apply(s, 'event', e.id, w.rand); });
  T.noNaN(s, 'state');
});
