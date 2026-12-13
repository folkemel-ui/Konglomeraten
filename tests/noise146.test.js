// Fase 146: frøene til Investments.dayNoise står med navn i Noise.SEEDS (js/noise.js).
var fs = require('fs'), path = require('path');
var T = require('./run');
var test = T.test, assert = T.assert;

// Tallene fra før registeret. Endres et av dem, gir gamle og nye spill andre tall.
var OLD = {
  fundIdle: 0, marketStart: 5, marketPeriod: 50, buildDelay: 300, insuranceDamage: 301, collectHold: 500, collectSale: 700,
  collectLots: 900, rivalGrowth: 1300, fxRisk: 1600, marketRisk: 1700, satellites: 1900, frontier: 1950, newsMonth: 2400,
  newsVoice: 2500, franchiseApplicants: 3200, franchiseHome: 3300, franchiseAbroadSale: 3400, franchiseAbroad: 3500,
  football: 5000, footballLeague: 5100, footballInjury: 5200, footballMatch: 5300, footballEvents: 5400, reviews: 7000,
  election: 7100, scandal: 7200, prize: 7200, airFuel: 7400, airGround: 7450, airLowCost: 7500, rivalAnswer: 9800,
  rivalCities: 9900, newCity: 10400, marsStorm: 10600, marsPressure: 10700, aurora: 13600
};
var JS = path.join(__dirname, '..', 'js');
function sources() {
  return fs.readdirSync(JS).filter(function (f) { return /\.js$/.test(f); }).map(function (f) { return { f: f, text: fs.readFileSync(path.join(JS, f), 'utf8') }; });
}

test('Støy 146: ingen frø er endret', function () {
  var w = T.world(), S = w.Noise.SEEDS;
  assert.equal(Object.keys(S).sort().join(','), Object.keys(OLD).sort().join(','), 'samme navn');
  Object.keys(OLD).forEach(function (k) { assert.equal(S[k].base, OLD[k], k); assert.ok(S[k].span >= 1 && S[k].text, k); });
});

test('Støy 146: områdene overlapper ikke, bortsett fra de kjente fra før', function () {
  var w = T.world(), S = w.Noise.SEEDS, names = Object.keys(S);
  var shared = {};
  w.Noise.SHARED.forEach(function (p) {
    assert.ok(S[p[0]] && S[p[1]] && p[2], 'kjent overlapp ' + p.join(' / '));
    shared[p[0] + '|' + p[1]] = shared[p[1] + '|' + p[0]] = true;
  });
  var found = [];
  names.forEach(function (a, i) {
    names.slice(i + 1).forEach(function (b) {
      var A = S[a], B = S[b];
      if (A.base < B.base + B.span && B.base < A.base + A.span) {
        found.push(a + '|' + b);
        assert.ok(shared[a + '|' + b], 'nytt overlapp: ' + a + ' (' + A.base + '+' + A.span + ') og ' + b + ' (' + B.base + '+' + B.span + ')');
      }
    });
  });
  assert.equal(found.length, w.Noise.SHARED.length, 'hvert kjent overlapp finnes faktisk: ' + found.join(', '));
});

test('Støy 146: koden bruker navnene, og alle navnene er i bruk', function () {
  var all = sources(), code = all.filter(function (x) { return x.f !== 'noise.js'; }).map(function (x) { return x.text; }).join('\n');
  all.forEach(function (x) {
    if (x.f === 'noise.js') return;
    var hits = (x.text.match(/dayNoise\([^)]*\d/g) || []).filter(function (h) { return !/function dayNoise/.test(h); });
    assert.equal(hits.length, 0, x.f + ': ' + hits.join(' | '));
  });
  var w = T.world();
  Object.keys(w.Noise.SEEDS).forEach(function (k) {
    assert.ok(new RegExp("Noise\\.day\\([^;]*'" + k + "'").test(code), 'i bruk: ' + k);
  });
});

test('Støy 146: Noise.day gir samme tall som det gamle kallet, og ukjente navn feiler', function () {
  var w = T.world();
  [['airGround', 0, 7450], ['buildDelay', 42, 342], ['newsVoice', 996, 3496], ['football', 6, 5006]].forEach(function (c) {
    var a = w.Noise.day(123, c[0], c[1]), b = w.Investments.dayNoise(123, c[2]);
    for (var i = 0; i < 5; i++) assert.equal(a(), b(), c[0]);
  });
  var threw = false;
  try { w.Noise.seed('finnesIkke'); } catch (e) { threw = /Ukjent frø/.test(e.message); }
  assert.ok(threw, 'ukjent navn');
});
