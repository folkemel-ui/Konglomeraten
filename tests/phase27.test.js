// Fase 27: et kart som ser riktig ut – ekte kartdata, projeksjon, prikker midt i landet, Europa-utsnitt, navn og fargeskala.
var T = require('./run');
var test = T.test, assert = T.assert;

// Punkt i flate (strålekast), i lengde- og breddegrad.
function inside(pt, poly) {
  var c = false;
  for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    var a = poly[i], b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

test('Kart: ekte kartdata for hele verden, og alle markeder har en flate', function () {
  var w = T.world();
  assert.ok(w.World.WORLD.length > 150, 'mange land');
  w.Config.markets.forEach(function (m) {
    assert.ok(w.MapData.codes[m.id], m.id + ' har landkode');
    assert.ok(w.World.COUNTRIES[m.id] && w.World.COUNTRIES[m.id].length, m.id + ' har flater');
  });
});

test('Kart: prikken står inni landet', function () {
  var w = T.world();
  w.Config.markets.forEach(function (m) {
    var l = w.MapData.labels[m.id];
    assert.ok(l, m.id + ' har midtpunkt');
    assert.ok(w.World.COUNTRIES[m.id].some(function (poly) { return inside(l, poly); }), m.id + ': midtpunktet ligger i landet');
  });
});

test('Kart: projeksjonen holder seg innenfor kartet', function () {
  var w = T.world(), M = w.World.MAP;
  [[-180, 85], [180, -60], [0, 0], [10.7, 59.9], [151.2, -33.9], [-180, 0], [180, 0]].forEach(function (p) {
    var q = w.World.project(p[0], p[1]);
    assert.ok(q.x >= -0.01 && q.x <= M.width + 0.01 && q.y >= -0.01 && q.y <= M.height + 0.01, p.join(',') + ' innenfor');
    T.noNaN(q);
  });
  // Nord er opp, øst er til høyre.
  assert.ok(w.World.project(0, 60).y < w.World.project(0, 0).y);
  assert.ok(w.World.project(30, 0).x > w.World.project(0, 0).x);
});

test('Kart: Europa-utsnittet viser fra Storbritannia til Tyrkia, med kartets forhold', function () {
  var w = T.world(), v = w.World.viewBox('europa'), M = w.World.MAP;
  ['uk', 'norge', 'sverige', 'tyskland'].forEach(function (id) {
    var p = w.World.anchor(id);
    assert.ok(p.x > v.x && p.x < v.x + v.w && p.y > v.y && p.y < v.y + v.h, id + ' er med');
  });
  var tr = w.World.project(32.9, 39.9);   // Ankara
  assert.ok(tr.x < v.x + v.w && tr.y < v.y + v.h, 'Tyrkia er med');
  assert.ok(Math.abs(v.h / v.w - M.height / M.width) < 0.01, 'samme forhold som kartet');
  var full = w.World.viewBox('verden');
  assert.equal(full.w, M.width);
});

test('Kart: store land får navnet inni, ellers med strek når det er trangt', function () {
  var w = T.world();
  var out = w.World.layoutLabels([{ id: 'a', x: 100, y: 100, r: 5, size: 10, text: 'Stort', inside: true, prio: 1 }], { x: 0, y: 0, w: 300, h: 300 });
  assert.ok(out.a.inside, 'navnet inni');
  // Ni prikker tett i tett: noen må få navnet lenger unna, med strek.
  var items = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return { id: 'p' + i, x: 150 + (i % 3) * 6, y: 150 + Math.floor(i / 3) * 6, r: 3, size: 10, text: 'Landnavn', prio: 9 - i }; });
  var spots = w.World.layoutLabels(items, { x: 0, y: 0, w: 300, h: 300 });
  assert.ok(items.some(function (it) { return spots[it.id] && spots[it.id].lead; }), 'minst ett navn med strek');
});

test('Kart: fargeskala i trinn og nøytral rundt null', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari');
  s.money = 1e8;
  w.Group.establish(s, 'kaffebar', 'sverige');
  w.Group.establish(s, 'kaffebar', 'tyskland');
  s.subsidiaries[0].lastMonthProfit = 100000;
  s.subsidiaries[1].lastMonthProfit = 1000;
  s.subsidiaries.forEach(function (x) { x.profitHistory = [x.lastMonthProfit]; });
  var se = w.World.mapValue(s, 'sverige', 'profit'), de = w.World.mapValue(s, 'tyskland', 'profit');
  assert.equal(se.level, 'good');
  assert.ok([0.25, 0.5, 0.75, 1].indexOf(se.t) >= 0, 'trinn: ' + se.t);
  assert.equal(de.level, 'neutral');
});
