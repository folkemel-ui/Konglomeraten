// Fase 97: rivalenes vekst følger størrelsen og markedssyklusen, og de største kan tape verdi.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) {
  var s = w.Engine.newGame('kaffebar', 'Testbar', 'Kari Berg');
  w.DevTools.apply(s, 'unlock');
  s.money = 1e8;
  w.Rivals.ensure(s);
  return s;
}
function setCycle(s, sin) { s.investments.market.pos = Math.asin(sin); }

test('Rivaler 97: store konsern vokser saktere, og de største krymper over tid', function () {
  var w = T.world();
  var tinde = w.Rivals.rival('tinde'), nordlys = w.Rivals.rival('nordlys');
  assert.equal(w.Rivals.trend(tinde, 5e6), tinde.growth, 'små konsern: full vekst');
  assert.ok(w.Rivals.trend(tinde, 1e11) < tinde.growth * 0.6, 'samme konsern stort: mye mindre');
  assert.ok(w.Rivals.trend(nordlys, 4e11) < 0, 'den største krymper: ' + w.Rivals.trend(nordlys, 4e11));
  assert.ok(w.Rivals.beta(4e11) > w.Rivals.beta(1e7), 'de store følger markedet mer');
});

test('Rivaler 97: veksten følger markedssyklusen og krisene', function () {
  var w = T.world();
  var s = game(w);
  setCycle(s, 1);
  var up = w.Rivals.growthNow(s, 'nordlys');
  setCycle(s, -1);
  var down = w.Rivals.growthNow(s, 'nordlys');
  assert.ok(up > 0.05 && down < -0.1, 'oppgang ' + up + ', nedgang ' + down);
  s.modifiers.push({ label: 'Finanskrise', days: 30, demand: 1 });
  assert.ok(w.Rivals.growthNow(s, 'nordlys') < down - 0.1, 'krisen trekker mer');
  s.modifiers.pop();
  // Profilen viser veksten nå, og den kan være negativ
  var p = w.Rivals.profile(s, 'nordlys');
  assert.ok(p.growth < 0 && p.trend < 0, JSON.stringify({ g: p.growth, t: p.trend }));
});

test('Rivaler 97: i dårlige år taper de største verdi', function () {
  var w = T.world();
  var s = game(w);
  var before = s.ranking.values.nordlys;
  for (var m = 1; m <= 12; m++) { setCycle(s, -1); s.day = m * 30; w.Rivals.monthly(s); }
  assert.ok(s.ranking.values.nordlys < before * 0.95, (before / 1e9).toFixed(0) + ' → ' + (s.ranking.values.nordlys / 1e9).toFixed(0) + ' mrd.');
  assert.ok(s.ranking.values.nordlys >= w.Rivals.rival('nordlys').value * w.Config.rivals.floor, 'aldri under gulvet');
});

test('Rivaler 97: over 40 år ender toppen innen rekkevidde (under 300 mrd.), men ikke under gulvet', function () {
  var w = T.world();
  var s = game(w);
  var mk = s.investments.market;
  for (var m = 1; m <= 480; m++) {
    mk.pos += 2 * Math.PI / 96;   // en syklus på åtte år
    s.day = m * 30;
    w.Rivals.monthly(s);
  }
  var vals = w.Config.rivals.list.map(function (r) { return s.ranking.values[r.id]; });
  var top = Math.max.apply(null, vals);
  assert.ok(top < 3e11 && top > 3e10, 'toppen: ' + (top / 1e9).toFixed(0) + ' mrd.');
  T.noNaN(s.ranking.values);
  // De små har vokst
  assert.ok(s.ranking.values.tinde > w.Rivals.rival('tinde').value * 10, 'Tinde: ' + (s.ranking.values.tinde / 1e6).toFixed(0) + ' mill.');
});

test('Rivaler 97: «går forbi om» sier ingenting over 30 år', function () {
  var w = T.world();
  var s = game(w);
  s.monthHistory = [1e6, 1.01e6, 1.02e6, 1.03e6].map(function (v) { return { valuation: v }; });
  setCycle(s, 0);
  var p = w.Rivals.profile(s, 'nordlys');
  assert.equal(p.monthsToPass, null);
});
