// Fase 67: romselskapet – prosenten stemmer med dagene.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Fase 67: framdriften er 0 % rett etter start og stemmer med dagene', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 5e8;
  w.Space.found(s);
  var part = w.Space.current(s).parts[0];
  assert.equal(w.Space.partProgress(s, part.id), null);
  assert.ok(w.Space.develop(s, part.id));
  var pr = w.Space.partProgress(s, part.id);
  assert.equal(pr.pct, 0);
  assert.equal(pr.daysLeft, part.days);
  assert.equal(pr.total, part.days);
  s.space.parts[part.id].daysLeft = 1;
  assert.equal(w.Space.partProgress(s, part.id).pct, Math.min(99, Math.floor((part.days - 1) / part.days * 100)));
  assert.ok(w.Space.partProgress(s, part.id).pct < 100);
  s.space.parts[part.id].daysLeft = Math.ceil(part.days / 2);
  var half = w.Space.partProgress(s, part.id);
  assert.equal(half.pct, Math.floor((part.days - half.daysLeft) / part.days * 100));
});
