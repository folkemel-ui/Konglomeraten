// Fase 54: første ledige lagringsplass er forslaget når en lagring hentes inn.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Lagring 54: firstFree gir første tomme plass, og null når alle er brukt', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar');
  for (var i = 1; i <= w.Save.SLOTS; i++) w.Save.clear(i);
  assert.equal(w.Save.firstFree(), 1);
  w.Save.save(s, 1);
  assert.equal(w.Save.firstFree(), 2);
  w.Save.save(s, 3);
  assert.equal(w.Save.firstFree(), 2);
  w.Save.save(s, 2);
  assert.equal(w.Save.firstFree(), null);
  w.Save.clear(1);
  assert.equal(w.Save.firstFree(), 1);
  for (var j = 1; j <= w.Save.SLOTS; j++) w.Save.clear(j);
});
