// Fase 28: kartet lever – tidsreise (land per år) og byklynger.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari');
  s.money = 1e8;
  return s;
}

test('Tidsreise: årsoppgjøret lagrer antall selskaper per land', function () {
  var w = T.world();
  var s = game(w);
  w.Group.establish(s, 'kaffebar', 'sverige');
  T.run(w, s, 365);
  var y1 = s.yearHistory.find(function (y) { return y.year === 1; });
  assert.ok(y1 && y1.markets, 'år 1 har land');
  assert.equal(y1.markets.sverige, 1);
  var line = w.World.mapTimeline(s);
  assert.equal(line.length, 2);
  assert.equal(line[0].guessed, false);
  assert.equal(line[0].markets.sverige, 1);
});

test('Tidsreise: gamle lagringer gjettes ut fra når selskapene ble startet', function () {
  var w = T.world();
  var s = game(w);
  w.Group.establish(s, 'kaffebar', 'sverige');
  s.day = 400;   // år 2
  w.Group.establish(s, 'kaffebar', 'usa');
  s.day = 800;   // år 3
  s.yearHistory = [];
  var line = w.World.mapTimeline(s);
  assert.equal(line.length, 3);
  assert.ok(line[0].guessed);
  assert.equal(line[0].markets.sverige, 1);
  assert.ok(!line[0].markets.usa, 'USA kom i år 2');
  assert.equal(line[1].markets.usa, 1);
  assert.equal(line[2].guessed, false, 'året nå er levende');
});

test('Klynger: byene i et land samles med midtpunkt og antall', function () {
  var w = T.world();
  var s = game(w);
  for (var i = 0; i < 4; i++) w.Group.establish(s, 'kaffebar', 'usa');
  var groups = w.World.cityGroups(s);
  var usa = groups.find(function (g) { return g.market === 'usa'; });
  assert.ok(usa, 'USA har byer utenom hovedbyen');
  assert.ok(usa.cities.length >= 2, 'flere byer');
  assert.equal(usa.count, usa.cities.reduce(function (a, c) { return a + c.count; }, 0));
  var lons = usa.cities.map(function (c) { return c.lon; });
  assert.ok(usa.lon >= Math.min.apply(null, lons) && usa.lon <= Math.max.apply(null, lons), 'midtpunktet ligger mellom byene');
  T.noNaN(usa);
});
