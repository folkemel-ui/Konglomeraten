// Fase 47: ikoner som vises i Windows (ingen flagg), og kjøp i Privat går gjennom samme handlinger som før.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fase 47: samfunnsrollene har ikke flagg-ikoner (vises som bokstaver i Windows)', function () {
  var w = T.world();
  w.Config.society.roles.forEach(function (r) {
    assert.ok(!/[\uD83C][\uDDE6-\uDDFF]/.test(r.icon), r.label + ' har flagg: ' + r.icon);
  });
  assert.equal(w.Society.role('storting').icon, '🗳️');
});

test('Fase 47: kjøp av eiendel trekker fra formuen og kan legges tilbake fra en kopi', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  s.personalWealth = 5e6;
  var snap = JSON.stringify(s);
  assert.ok(w.Personal.buy(s, 'sportsbil'));
  assert.equal(s.personalWealth, 3.5e6);
  var back = w.Engine.ensureFields(JSON.parse(snap));   // slik angre virker i main.js
  assert.equal(back.personalWealth, 5e6);
  assert.ok(!back.person.possessions.sportsbil);
});
