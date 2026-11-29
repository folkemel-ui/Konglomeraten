// Fase 12: zoom og panorering på kartet (ren matematikk i World).
var T = require('./run');
var test = T.test, assert = T.assert;

test('Kartet kan zoomes inn og ut rundt et punkt, men ikke forbi grensene', function () {
  var w = T.world();
  var W = w.World, M = W.MAP;
  var v = W.viewBox('verden');
  var z = W.zoomView(v, 0.5, 500, 200);
  assert.near(z.w, v.w * 0.5, 0.01);
  assert.near(z.h / z.w, v.h / v.w, 0.001, 'samme forhold');
  // Punktet du zoomer rundt, blir liggende på samme sted i utsnittet
  assert.near((500 - z.x) / z.w, (500 - v.x) / v.w, 0.001);
  for (var i = 0; i < 30; i++) z = W.zoomView(z, 0.5);
  assert.near(z.w, W.MIN_WIDTH, 0.01, 'ikke mer enn maks zoom');
  for (i = 0; i < 30; i++) z = W.zoomView(z, 2);
  assert.ok(z.w <= M.width + 0.01 && z.h <= M.height + 0.01, 'ikke større enn kartet');
});

test('Kartet kan dras, men holder seg innenfor', function () {
  var w = T.world();
  var W = w.World, M = W.MAP;
  var v = W.zoomView(W.viewBox('verden'), 0.3);
  var p = W.panView(v, 1e6, 1e6);
  assert.near(p.x + p.w, M.width, 0.01);
  assert.near(p.y + p.h, M.height, 0.01);
  p = W.panView(v, -1e6, -1e6);
  assert.equal(p.x, 0);
  assert.equal(p.y, 0);
});
