// Fase 26: verdenskartet – landkonturer, tall per land, kartmodus, valutahistorikk og navn som ikke kolliderer.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w, money) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari');
  s.money = money || 1e8;
  return s;
}

test('Kart: alle land har en kontur som ligger rundt hovedbyen', function () {
  var w = T.world();
  w.Config.markets.forEach(function (m) {
    var polys = w.World.COUNTRIES[m.id];
    assert.ok(polys && polys.length, m.id + ' har kontur');
    var pts = [].concat.apply([], polys);
    var lons = pts.map(function (p) { return p[0]; }), lats = pts.map(function (p) { return p[1]; });
    assert.ok(m.lon >= Math.min.apply(null, lons) - 1 && m.lon <= Math.max.apply(null, lons) + 1, m.id + ': lengdegrad');
    assert.ok(m.lat >= Math.min.apply(null, lats) - 1 && m.lat <= Math.max.apply(null, lats) + 1, m.id + ': breddegrad');
  });
});

test('Kart: tall per land summerer selskapene og historikken', function () {
  var w = T.world();
  var s = game(w);
  w.Group.establish(s, 'kaffebar', 'sverige');
  w.Group.establish(s, 'klesmerke', 'sverige');
  T.run(w, s, 95);
  var st = w.World.marketStats(s, 'sverige');
  assert.equal(st.count, 2);
  assert.equal(st.profit, s.subsidiaries[0].lastMonthProfit + s.subsidiaries[1].lastMonthProfit);
  assert.ok(st.history.length >= 3, 'historikk: ' + st.history.length);
  assert.equal(st.history[st.history.length - 1], s.subsidiaries[0].profitHistory.slice(-1)[0] + s.subsidiaries[1].profitHistory.slice(-1)[0]);
  assert.equal(w.World.marketStats(s, 'japan').count, 0);
  T.noNaN(s);
});

test('Kart: valutakursen lagres hver måned, høyst 12', function () {
  var w = T.world();
  var s = game(w);
  T.run(w, s, 30 * 14);
  assert.equal(s.fxHistory.usa.length, 12);
  assert.ok(!s.fxHistory.norge, 'kronen har ingen kurs mot seg selv');
  assert.equal(s.fxHistory.usa[11], Math.round(w.World.fx(s, 'usa') * 1000) / 1000);
});

test('Kart: kartmodusene gir farge og tekst for alle land', function () {
  var w = T.world();
  var s = game(w);
  w.Group.establish(s, 'kaffebar', 'tyskland');
  T.run(w, s, 35);
  w.World.MAP_MODES.forEach(function (mode) {
    w.Config.markets.forEach(function (m) {
      var v = w.World.mapValue(s, m.id, mode.id, 'kaffebar');
      assert.ok(['good', 'warn', 'bad', 'none'].indexOf(v.level) >= 0, mode.id + '/' + m.id);
      assert.ok(v.t >= 0 && v.t <= 1, mode.id + '/' + m.id + ' styrke');
    });
  });
  assert.equal(w.World.mapValue(s, 'japan', 'count').level, 'none');
  assert.equal(w.World.mapValue(s, 'tyskland', 'count').level, 'good');
  assert.equal(w.World.mapValue(s, 'emiratene', 'tax').level, 'good');
  assert.equal(w.World.mapValue(s, 'argentina', 'risk').level, 'bad');
});

test('Kart: navnene kolliderer ikke, og de viktigste får plass først', function () {
  var w = T.world();
  var items = [
    { id: 'a', x: 100, y: 100, r: 5, text: 'Storbritannia', size: 10, prio: 1 },
    { id: 'b', x: 104, y: 100, r: 5, text: 'Tyskland', size: 10, prio: 3 },
    { id: 'c', x: 102, y: 104, r: 5, text: 'Danmark', size: 10, prio: 2 },
    { id: 'd', x: 300, y: 300, r: 5, text: 'Japan', size: 10, prio: 0 }
  ];
  var out = w.World.layoutLabels(items);
  assert.ok(out.b, 'den viktigste får plass');
  assert.ok(out.d, 'navn langt unna får plass');
  var boxes = items.filter(function (it) { return out[it.id]; }).map(function (it) {
    var p = out[it.id], wdt = it.text.length * it.size * 0.56;
    var x = p.anchor === 'middle' ? p.x - wdt / 2 : p.anchor === 'end' ? p.x - wdt : p.x;
    return { x: x, y: p.y - it.size, w: wdt, h: it.size };
  });
  for (var i = 0; i < boxes.length; i++) for (var j = i + 1; j < boxes.length; j++) {
    var a = boxes[i], b = boxes[j];
    assert.ok(!(a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5 && a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5), 'navn ' + i + ' og ' + j + ' overlapper');
  }
});
