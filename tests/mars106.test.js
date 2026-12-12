// Fase 106: Mars som marked – åpner med kolonien, egen risiko (støvstorm), frakt med egne raketter, og hva som passer der.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w, version) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  s.money = 30e9;
  w.Space.found(s);
  s.space.version = version;
  s.space.voyage = null;
  return s;
}

test('Mars 106: Mars er et marked først når kolonien har landet, og ikke når romfarten er skrudd av', function () {
  var w = T.world(), M = w.Mars;
  var s = game(w, 7);
  assert.ok(!M.open(s));
  w.Mars.tick(s);
  assert.ok(!s.mars || !s.mars.opened);
  s.space.version = 8;
  s.space.voyage = { id: 'v8' };
  assert.ok(!M.open(s), 'kolonien er fortsatt på vei');
  s.space.voyage = null;
  assert.ok(M.open(s));
  w.Focus.set(s, 'space', false);
  assert.ok(!M.open(s), 'romfarten skrudd av');
});

test('Mars 106: åpningen logges og står i tidslinjen én gang', function () {
  var w = T.world();
  var s = game(w, 8);
  w.Mars.tick(s);
  assert.equal(s.mars.opened, s.day);
  assert.ok(s.timeline.seen['mars-market']);
  assert.ok(s.log.some(function (l) { return /Mars er et marked/.test(l.text) && l.area === 'konsern'; }));
  var n = s.log.length;
  s.day += 1; w.Mars.tick(s);
  assert.equal(s.log.length, n);
});

test('Mars 106: World.market gir Mars, men landene på jorda er de samme', function () {
  var w = T.world();
  var m = w.World.market('mars');
  assert.equal(m.name, 'Mars');
  assert.ok(!w.Config.markets.some(function (x) { return x.id === 'mars'; }));
  assert.equal(w.World.fx(game(w, 8), 'mars'), 1);
  assert.equal(w.World.culture(m, 'energi'), w.Config.mars.culture.energi);
});

test('Mars 106: bransjene sortert etter hvor godt de passer, med en grunn', function () {
  var w = T.world();
  var f = w.Mars.fits();
  assert.equal(f.length, Object.keys(w.Config.sectors).length);
  assert.equal(f[0].id, 'energi');
  for (var i = 1; i < f.length; i++) assert.ok(f[i - 1].fit >= f[i].fit);
  f.forEach(function (x) { assert.ok(x.why.length > 5, x.id); });
});

test('Mars 106: frakten følger oppskytingsvinduene', function () {
  var w = T.world();
  var s = game(w, 8);
  var t = w.Mars.transport(s);
  assert.equal(t.share, w.Config.mars.freight);
  assert.equal(t.months, 24);
  assert.equal(t.next, w.Space.windowIn(s.day));
  s.day = w.Config.space.mars.offset + 5;
  t = w.Mars.transport(s);
  assert.ok(t.open && t.left > 0 && t.next === 0);
});

test('Mars 106: støvstormer kommer ved månedsslutt med egen tilfeldighet, og går over', function () {
  var w = T.world();
  w.Config.mars.risk.storm = 1;
  var s = game(w, 8);
  w.Mars.tick(s);   // åpner
  s.day = 30;
  var before = JSON.stringify(s.rngState || null);
  w.Mars.tick(s);
  var mm = s.marketModifiers.mars;
  assert.ok(mm && mm.storm && mm.mult === w.Config.mars.storm.mult);
  assert.ok(w.Mars.stormNow(s));
  assert.equal(JSON.stringify(s.rngState || null), before, 'hovedstrømmen er urørt');
  assert.ok(s.news.list.some(function (n) { return /Støvstorm/.test(n.head || ''); }));
  T.run(w, s, w.Config.mars.storm.days + 2);
  assert.equal(s.mars.storms >= 1, true);
  w.Config.mars.risk.storm = 0;
  var s2 = game(w, 8); w.Mars.tick(s2); s2.day = 30; w.Mars.tick(s2);
  assert.ok(!s2.marketModifiers.mars);
  assert.near(w.Mars.stormsPerYear(), 0, 1e-9);
});
