// Fase 128: «Kjøp opp til 49 %» – beløpet som tar deg opp til taket for aksjer i en rival.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Privat 128: maxBuy tar deg opp til taket, og ikke over', function () {
  var w = T.world(), R = w.Rivals, k = w.Config.rivals.stakes;
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  R.ensure(s);
  var id = w.Config.rivals.list[0].id;
  var top = R.maxBuy(s, id);
  assert.ok(top > k.min, 'beløpet ' + top);
  s.personalWealth = top + 1e6;
  var p = R.buyPlan(s, id, top);
  assert.ok(!p.problem, p.problem);
  assert.ok(p.after <= k.maxShare + 1e-9 && p.after > k.maxShare - 0.001, 'andel ' + p.after);
  assert.ok(R.buyStake(s, id, top));
  assert.ok(R.maxBuy(s, id) < k.min, 'ingenting igjen: ' + R.maxBuy(s, id));
  assert.ok(R.buyPlan(s, id, k.min).problem, 'ingen kjøp over taket');   // rundet ned til hele tusen: litt under taket
});

test('Privat 128: med for lite privat formue sier planen hvor mye som mangler', function () {
  var w = T.world(), R = w.Rivals;
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  R.ensure(s);
  var id = w.Config.rivals.list[0].id, top = R.maxBuy(s, id);
  s.personalWealth = 1000;
  assert.ok(/^Mangler /.test(R.buyPlan(s, id, top).problem));
});
