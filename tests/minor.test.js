// Rettinger: Mars hører til en region, råd om ledige private penger, og flyutregningen gir samme tall raskere.
var T = require('./run');
var test = T.test, assert = T.assert;

test('Retting: Mars styres fra Norden, så regiondirektøren kan ta selskapene der', function () {
  var w = T.world();
  assert.equal(w.Group.regionOf('mars'), 'norden');
});

test('Retting: råd i Privat når store summer står ledig, men ikke når mer står i fond', function () {
  var w = T.world();
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  w.DevTools.apply(s, 'unlock');
  var rule = function () { var r = w.Advisor.tabStatus(s, 'privat'); return r && r.topic === 'idle-private' ? r : null; };
  s.personalWealth = 1e6;
  assert.ok(!rule(), 'lite penger');
  s.personalWealth = 5e8;
  var r = rule();
  assert.ok(r && /står ledig privat/.test(r.text), JSON.stringify(r));
  Object.keys(s.investments.funds).forEach(function (k) { s.investments.funds[k] = { value: 0, paid: 0 }; });
  s.investments.funds.indeks = { value: 6e8, paid: 6e8 };
  assert.ok(!rule(), 'mer i fond enn ledig');
  s.investments.funds.indeks = { value: 0, paid: 0 };
  w.Focus.set(s, 'investments', false);
  assert.ok(!rule(), 'investeringene er skrudd av');
});

test('Retting: bestPrice og week gir samme tall som etterspørselen regnet hver gang', function () {
  var w = T.world(), A = w.Airline;
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  w.DevTools.apply(s, 'unlock');
  var r = { to: 'uk', type: 'regional', weekly: 3, price: 1500 };
  var wk = A.week(s, r);
  assert.ok(Math.abs(wk.want - A.demand(s, 'uk', 1500)) < 1e-6, 'want ' + wk.want);
  var bp = A.bestPrice(s, 'uk', 'regional', 3);
  // Samme søk som bestPrice, men med etterspørselen regnet på nytt for hver pris.
  var fair = A.fairPrice('uk'), f = w.Config.airline.fare, best = fair, top = -Infinity;
  for (var m = f.min; m <= f.max + 1e-9; m += 0.05) {
    var p = Math.round(fair * m / 10) * 10, x = A.week(s, { to: 'uk', type: 'regional', weekly: 3, price: p });
    if (x.profit > top + 1e-6) { top = x.profit; best = p; }
  }
  assert.equal(bp, best);
});
