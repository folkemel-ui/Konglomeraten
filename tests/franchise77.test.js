// Fase 77: franchisen – søkere med hint og bud, skjult kvalitet, kurs og inspeksjon.
var T = require('./run');
var test = T.test, assert = T.assert;

function ready(w) {
  var s = w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg');
  s.business.outlets = 3; s.reputation = 70; s.brand = 30; s.money = 500000;
  return s;
}

test('Franchise 77: tre søkere med hint og bud – de svake byr mest, og søkerne står til noen får avtalen', function () {
  var w = T.world(), F = w.Franchise;
  var s = ready(w);
  var a = F.applicants(s);
  assert.equal(a.length, 3);
  assert.ok(a[0].bid >= a[1].bid && a[1].bid >= a[2].bid, 'sortert etter bud');
  a.forEach(function (x) {
    assert.ok(x.bid >= F.fee(s));
    assert.near(x.bid, Math.round(F.fee(s) * (1 + 0.8 * Math.max(0, 1 - x.quality)) / 1000) * 1000, 1);
    assert.ok(/Erfaren|Solid|Ny, men ivrig/.test(x.hint));
  });
  var view = F.applicantView(s);
  assert.ok(view.every(function (x) { return x.quality === undefined; }), 'kvaliteten vises ikke');
  s.day += 5;
  assert.equal(F.applicants(s), a, 'samme søkere når du venter');
  var pick = a[2], f = F.sell(s, 3);
  assert.equal(f.quality, pick.quality);
  assert.equal(f.known, false);
  assert.ok(F.applicants(s) !== a, 'nye søkere etter avtalen');
  // hintet er stort sett riktig: over mange runder er «Erfaren» bedre i snitt enn «Ny, men ivrig»
  var sum = {}, n = {};
  for (var d = 0; d < 300; d++) {
    s.franchise.applicants = null; s.day = d;
    F.applicants(s).forEach(function (x) { sum[x.hint] = (sum[x.hint] || 0) + x.quality; n[x.hint] = (n[x.hint] || 0) + 1; });
  }
  assert.above(sum['Erfaren fra bransjen'] / n['Erfaren fra bransjen'], sum['Ny, men ivrig'] / n['Ny, men ivrig'] + 0.2);
});

test('Franchise 77: kvaliteten er ukjent til første måned er over', function () {
  var w = T.world(), F = w.Franchise;
  var s = ready(w);
  var f = F.sell(s, 1);
  assert.equal(f.known, false);
  assert.ok(/Vent/.test(F.courseProblem(s, f.id)));
  assert.ok(/Vent/.test(F.inspectProblem(s, f.id)));
  F.monthly(s);
  assert.equal(f.known, true);
  assert.ok(s.log.some(function (l) { return /Første måned i/.test(l.text); }));
});

test('Franchise 77: kurs hever kvaliteten over tid, inspeksjon gir lavere risiko', function () {
  var w = T.world(), F = w.Franchise;
  var s = ready(w);
  var f = F.sell(s, 1);
  F.monthly(s);
  f.quality = 0.6;
  var money = s.money;
  assert.equal(F.courseProblem(s, f.id), null);
  assert.ok(F.course(s, f.id));
  assert.equal(money - s.money, F.courseCost(s));
  assert.ok(/i gang/.test(F.courseProblem(s, f.id)));
  for (var i = 0; i < 5; i++) F.monthly(s);
  assert.near(f.quality, 0.8, 1e-9);
  assert.equal(f.course, 0);
  f.quality = 0.6;
  var r0 = F.badRisk(f);
  assert.ok(F.inspect(s, f.id));
  assert.near(F.badRisk(f), r0 * 0.4, 1e-9);
  for (var j = 0; j < 3; j++) F.monthly(s);
  assert.near(F.badRisk(f), r0, 1e-9);
  T.noNaN(s.franchise);
});

test('Franchise 77: gamle lagringer viser kvaliteten som før', function () {
  var w = T.world(), F = w.Franchise;
  var s = ready(w);
  var f = F.sell(s, 1);
  delete f.known; delete s.franchise.applicants;
  w.Engine.ensureFields(s);
  assert.equal(f.known, true);
});
