// Fase 66: datterselskapene – forklarte tall og en side per selskap.
var T = require('./run');
var test = T.test, assert = T.assert;

function group(w) {
  var s = w.Engine.newGame('kaffebar', 'Kaffebaren');
  s.money = 5e7;
  w.Group.establish(s, 'kaffebar', 'sverige');
  w.Group.establish(s, 'bakeri', 'danmark');
  return s;
}

test('Fase 66: merkelapper for problemer', function () {
  var w = T.world();
  var s = group(w), sub = s.subsidiaries[1];
  sub.management = 'none';
  sub.profitHistory = [5000, -2000, -3000, -1000];
  sub.lastMonthProfit = -1000;
  s.fx[sub.market] = 0.8;
  var tags = w.Group.subTags(s, sub).map(function (t) { return t.text; });
  assert.ok(tags.indexOf('ingen leder') >= 0, tags.join());
  assert.ok(tags.indexOf('taper 3 mnd på rad') >= 0, tags.join());
  assert.ok(tags.indexOf('svak valuta') >= 0, tags.join());
  sub.profitHistory = [5000, -1000];
  assert.ok(w.Group.subTags(s, sub).some(function (t) { return t.text === 'underskudd forrige mnd'; }));
});

test('Fase 66: sprik mellom forrige måned og forventet får en grunn', function () {
  var w = T.world();
  var s = group(w);
  s.day = 45;   // forrige måned = dag 1–30
  var sub = s.subsidiaries[0];
  sub.foundedDay = 21; sub.lastMonthProfit = 0;
  var exp = w.Group.expectedOwn(s, sub);
  if (Math.abs(exp) > 10000) assert.ok(/^nytt selskap, var bare med 10 dager/.test(w.Group.profitGap(s, sub).text), w.Group.profitGap(s, sub).text);
  sub.foundedDay = 1; sub.lastMonthProfit = exp;
  assert.equal(w.Group.profitGap(s, sub), null, 'likt gir ingen forklaring');
  w.Group.upgrade(s, sub.id);
  sub.lastMonthProfit = exp - Math.max(50000, Math.abs(exp));
  assert.ok(/^utvidet til nivå 2 etter forrige måned$/.test(w.Group.profitGap(s, sub).text), w.Group.profitGap(s, sub).text);
  sub.upgradedDay = 0; sub.management = 'manual';
  w.Group.setManagement(s, sub.id, 'none');
  assert.equal(w.Group.profitGap(s, sub).text, 'har mistet lederen siden forrige måned');
});

test('Fase 66: siden for et selskap', function () {
  var w = T.world();
  var s = group(w), sub = s.subsidiaries[0];
  w.Group.setManagement(s, sub.id, 'none');
  var p = w.Group.subPage(s, sub);
  assert.above(p.value, 0);
  assert.ok(p.events.length >= 1, 'hendelsene med selskapsnavnet');
  assert.ok(p.factors.some(function (f) { return f.label === 'Ledelse' && f.f < 1; }), 'uten leder drar ned');
  T.noNaN({ value: p.value, expected: p.expected, assets: p.assets });
});

test('Fase 66: «Deg selv» – ledige timer', function () {
  var w = T.world();
  var s = group(w);
  var mi = w.Group.manualInfo(s);
  assert.equal(mi.count, w.Group.manualCount(s));
  assert.near(mi.free, w.Engine.freeHours(s), 0.001);
  assert.equal(mi.can, mi.free >= mi.hours);
});
