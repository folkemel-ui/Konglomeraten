// Fase 89: færre tankestreker og «≈» i spillteksten. Tankestrek er greit i sitater («…» – navn), kampresultater og ruter (Oslo – Paris).
var T = require('./run');
var test = T.test, assert = T.assert;

function allowed(text) {
  return /» – /.test(text) || /\d+ – \d+/.test(text) || /⚽|🔥 Derby|✈️|🛫|🌏/.test(text);
}

test('Tekst 89: loggen bruker sjelden tankestrek eller «≈»', function () {
  var w = T.world();
  ['kaffebar', 'bakeri', 'verksted'].forEach(function (ind) {
    var s = w.Engine.newGame(ind, 'Testfirma', 'Kari Berg');
    T.run(w, s, 200);
    var lines = s.log.map(function (l) { return l.text; });
    var dash = lines.filter(function (t) { return / – /.test(t) && !allowed(t); });
    var approx = lines.filter(function (t) { return /≈/.test(t); });
    assert.ok(dash.length <= Math.max(2, lines.length * 0.03), ind + ': ' + dash.slice(0, 3).join(' | '));
    assert.equal(approx.length, 0, approx.slice(0, 2).join(' | '));
  });
});

test('Tekst 89: tekstene i Config har ikke «X – Y»-setninger', function () {
  var w = T.world();
  var bad = [];
  // Alle felt som heter text eller description, i hele Config (sitater og kampresultat unntatt).
  (function walk(o, path) {
    if (!o || typeof o !== 'object') return;
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (typeof v === 'string' && (k === 'text' || k === 'description') && / – /.test(v) && !allowed(v)) bad.push(path + k + ': ' + v);
      else if (typeof v === 'object') walk(v, path + k + '.');
    });
  })(w.Config, '');
  assert.equal(bad.length, 0, bad.join(' | '));
});
