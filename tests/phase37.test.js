// Fase 37: romfarten tegnet på nytt. Det meste er visning (testes i tests/ui.html); her er det som endret logikken.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fase 37: en vellykket oppskyting er et stort øyeblikk i tidslinjen', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Rom AS', 'Rut Rom');
  w.Engine.ensureFields(s);
  s.money = 1e10;
  assert.ok(w.Space.found(s));
  w.Config.space.versions[0].parts.forEach(function (p) { s.space.parts[p.id] = { q: 1 }; });
  s.space.rocket = { ready: true };
  assert.ok(w.Space.launch(s, function () { return 0; }), 'vellykket');
  var e = s.timeline.list.find(function (x) { return x.text === 'Testrakett ble skutt opp.'; });
  assert.ok(e && e.big, 'stort øyeblikk');
});
