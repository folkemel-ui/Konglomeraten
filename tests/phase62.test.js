// Fase 62: forsikring og kreditt – tallene som trengs for å velge.
var T = require('./run');
var test = T.test, assert = T.assert;

function game(w) { return w.Engine.newGame('kaffebar', 'Bønna', 'Kari Berg'); }

test('Fase 62: hver forsikring viser hvor ofte det skjer og hva det koster', function () {
  var w = T.world();
  var s = game(w);
  w.Config.insurance.types.forEach(function (t) {
    var r = w.Insurance.risk(s, t.id);
    assert.ok(r.items.length >= 1, t.id);
    assert.ok(r.items.every(function (x) { return x.perYear > 0 && x.amount > 0; }), t.id);
    assert.ok(/hvert (\d+\. )?år|\d+ \S+ i året|sjelden/.test(r.text) && !/≈/.test(r.text), r.text);   // fase 88: uten ≈
    assert.above(r.expected, 0);
    assert.ok(r.covered > 0 && r.covered < r.expected, t.id + ' ' + r.covered + ' ' + r.expected);
    T.noNaN(r);
  });
  // Brann: sjansen per dag gir under én i året, med halv drift i 7 dager
  var fire = w.Insurance.risk(s, 'property');
  assert.ok(/brann hvert \d+\. år \(15\s000 kr \+ 7 dager halv drift\)/.test(fire.text), fire.text);
  assert.ok(/reparasjon/.test(fire.text) && /storm/.test(fire.text), fire.text);
  assert.ok(/rettssak.*–/.test(w.Insurance.risk(s, 'liability').text), w.Insurance.risk(s, 'liability').text);
});

test('Fase 62: skaden følger omsetningen', function () {
  var w = T.world();
  var s = game(w);
  var before = w.Insurance.risk(s, 'property').items[0].amount;
  w.Engine.addIncome(s, 200000, 'salg');   // fase 121: skaden følger salget
  assert.above(w.Insurance.risk(s, 'property').items[0].amount, before);
});

test('Fase 62: hendelsene ventes et rimelig antall ganger i året', function () {
  var w = T.world();
  var s = game(w);
  var all = w.Events.EVENTS.filter(function (e) { return !e.when || e.when(s); })
    .reduce(function (sum, e) { return sum + w.Events.perYear(s, e.id); }, 0);
  assert.ok(all > 15 && all < 25, all);
  assert.equal(w.Events.perYear(s, 'finnes-ikke'), 0);
});

test('Fase 62: kreditten summerer fra utgangspunktet, og «Forsikret» står alltid', function () {
  var w = T.world();
  var s = game(w);
  var c = w.Credit.calc(s);
  assert.equal(c.base, w.Config.credit.base);
  assert.equal(c.sum, c.base + c.parts.reduce(function (t, p) { return t + p.points; }, 0));
  assert.equal(c.score, Math.max(0, Math.min(100, c.sum)));
  var ins = c.parts.find(function (p) { return p.id === 'insured'; });
  assert.equal(ins.points, 0);
  assert.ok(/0 av 3 → \+3 med alle/.test(ins.text), ins.text);
  w.Insurance.setActive(s, 'property', true);
  assert.ok(/1 av 3/.test(w.Credit.calc(s).parts.find(function (p) { return p.id === 'insured'; }).text));
  // Betalinger med 0 poeng forklarer seg selv
  var hist = c.parts.find(function (p) { return p.id === 'history'; });
  assert.equal(hist.points, 0);
  assert.ok(/purring/.test(hist.text), hist.text);
});

test('Fase 62: kreditten viser hva karakteren sparer på et lån', function () {
  var w = T.world();
  var s = game(w);
  var sv = w.Credit.savings(s);
  assert.ok(sv.length >= 1);
  assert.equal(sv[0].id, 'bank');
  assert.equal(sv[0].perYear, 0);   // BBB: vanlig rente
  s.credit.grade = 'AA';
  sv = w.Credit.savings(s);
  assert.equal(sv[0].perYear, Math.round(0.09 * 0.2 * 1e6 / 100) * 100);   // 0,8 av 9 %: 18 000 kr i året på 1 mill.
  assert.ok(sv[0].rate < sv[0].normal);
  s.credit.grade = 'C';
  assert.below(w.Credit.savings(s)[0].perYear, 0);
  // Gründerlånet forsvinner etter det første året
  s.day = 400;
  assert.ok(!w.Credit.savings(s).some(function (x) { return x.id === 'grunder'; }));
});
